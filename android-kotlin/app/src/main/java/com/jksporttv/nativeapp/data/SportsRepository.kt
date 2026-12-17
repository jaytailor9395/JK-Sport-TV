package com.jksporttv.nativeapp.data

import com.jksporttv.nativeapp.BuildConfig
import com.jksporttv.nativeapp.model.ALL_17_SPORTS
import com.jksporttv.nativeapp.model.MatchDetail
import com.jksporttv.nativeapp.model.MatchItem
import com.jksporttv.nativeapp.model.MatchPeriod
import com.jksporttv.nativeapp.model.MatchStatus
import com.jksporttv.nativeapp.model.SportCategory
import com.jksporttv.nativeapp.model.StreamServer
import com.jksporttv.nativeapp.model.TvChannel
import com.jksporttv.nativeapp.security.SecurityGuard
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

class SportsRepository {

    private val apiBase = BuildConfig.AI_STUDIO_API_BASE.trimEnd('/')

    private val client = OkHttpClient.Builder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(15, TimeUnit.SECONDS)
        .followRedirects(true)
        .build()

    @Volatile
    private var cachedTvChannels: List<TvChannel> = emptyList()

    private val userAgent =
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"

    private suspend fun getString(url: String, retries: Int = 1): String = withContext(Dispatchers.IO) {
        var lastError: Throwable? = null
        for (attempt in 0..retries) {
            try {
                val req = Request.Builder()
                    .url(url)
                    .header("User-Agent", userAgent)
                    .header("Referer", "https://livelive24.com/")
                    .header("Origin", "https://livelive24.com")
                    .header("Accept", "application/json, text/plain, */*")
                    .build()
                return@withContext client.newCall(req).execute().use { res ->
                    if (!res.isSuccessful) throw IllegalStateException("HTTP ${res.code}")
                    res.body?.string() ?: throw IllegalStateException("Empty body")
                }
            } catch (err: Throwable) {
                lastError = err
                if (attempt < retries) Thread.sleep(450L)
            }
        }
        throw (lastError ?: IllegalStateException("Request failed"))
    }

    private suspend fun getApiJson(path: String, retries: Int = 1): String = withContext(Dispatchers.IO) {
        var lastError: Throwable? = null
        for (attempt in 0..retries) {
            try {
                val req = Request.Builder()
                    .url("$apiBase$path")
                    .header("User-Agent", "JKSportTV-Android/${BuildConfig.VERSION_NAME}")
                    .header("Accept", "application/json")
                    .build()
                return@withContext client.newCall(req).execute().use { res ->
                    if (!res.isSuccessful) throw IllegalStateException("Backend HTTP ${res.code}")
                    res.body?.string() ?: throw IllegalStateException("Empty backend body")
                }
            } catch (err: Throwable) {
                lastError = err
                if (attempt < retries) Thread.sleep(450L)
            }
        }
        throw (lastError ?: IllegalStateException("Backend request failed"))
    }

    private fun resolvePlaybackUrl(rawUrl: String): String {
        val trimmed = rawUrl.trim()
        return if (trimmed.startsWith("/")) "$apiBase$trimmed" else trimmed
    }

    private fun parseNormalizedMatches(itemsArr: JSONArray): List<MatchItem> {
        val out = ArrayList<MatchItem>(itemsArr.length())
        for (i in 0 until itemsArr.length()) {
            val obj = itemsArr.optJSONObject(i) ?: continue
            val id = obj.optString("id", "")
            if (id.isBlank()) continue
            val periodsArr = obj.optJSONArray("periods") ?: JSONArray()
            val periods = ArrayList<MatchPeriod>(periodsArr.length())
            for (p in 0 until periodsArr.length()) {
                val pObj = periodsArr.optJSONObject(p) ?: continue
                periods.add(
                    MatchPeriod(
                        period = pObj.optString("period", "${p + 1}"),
                        home = pObj.optString("home", "–"),
                        away = pObj.optString("away", "–")
                    )
                )
            }

            val fbArr = obj.optJSONArray("fallbackServers") ?: JSONArray()
            val fallbackServers = ArrayList<StreamServer>(fbArr.length())
            for (s in 0 until fbArr.length()) {
                val sObj = fbArr.optJSONObject(s) ?: continue
                val resolvedUrl = resolvePlaybackUrl(sObj.optString("playbackUrl", ""))
                if (SecurityGuard.isSafeStreamUrl(resolvedUrl)) {
                    fallbackServers.add(
                        StreamServer(
                            id = sObj.optString("id", "fb-$s"),
                            label = sObj.optString("label", "Server ${s + 1}"),
                            quality = sObj.optString("quality", "HD"),
                            isHls = sObj.optBoolean("isHls", resolvedUrl.contains(".m3u8", ignoreCase = true)),
                            playbackUrl = resolvedUrl
                        )
                    )
                }
            }

            val servingRaw = if (obj.isNull("servingTeam")) null else obj.optString("servingTeam", "").takeIf { it.isNotBlank() }

            out.add(
                MatchItem(
                    id = id,
                    numericId = obj.optLong("numericId", id.toLongOrNull() ?: 0L),
                    sportId = obj.optString("sportId", "tennis"),
                    sportLabel = obj.optString("sportLabel", "Sports"),
                    tournament = obj.optString("tournament", "Live Match"),
                    title = obj.optString("title", "Live Match"),
                    homeName = obj.optString("homeName", "Home"),
                    awayName = obj.optString("awayName", "Away"),
                    homeLogo = obj.optString("homeLogo", ""),
                    awayLogo = obj.optString("awayLogo", ""),
                    homeScore = obj.optString("homeScore", "–"),
                    awayScore = obj.optString("awayScore", "–"),
                    setsHome = obj.optString("setsHome", ""),
                    setsAway = obj.optString("setsAway", ""),
                    gameHome = obj.optString("gameHome", ""),
                    gameAway = obj.optString("gameAway", ""),
                    servingTeam = servingRaw,
                    status = normalizeStatus(obj.optString("status")),
                    startIso = obj.optString("startIso", ""),
                    clockLabel = obj.optString("clockLabel", ""),
                    periods = periods,
                    fallbackServers = fallbackServers
                )
            )
        }
        return out
    }

    suspend fun fetchMatchesForSport(sportId: String): List<MatchItem> = withContext(Dispatchers.IO) {
        val encodedSport = URLEncoder.encode(sportId, "UTF-8")

        // 1. Primary: AI Studio backend (includes SportPlus + LiveLive24 category fallbacks)
        val backendList = runCatching {
            val raw = getApiJson("/api/matches/$encodedSport")
            val root = JSONObject(raw)
            val items = root.optJSONArray("items") ?: JSONArray()
            parseNormalizedMatches(items)
        }.getOrNull()
        if (!backendList.isNullOrEmpty()) return@withContext backendList

        // 2. Direct upstream fallback
        val sportLabel = ALL_17_SPORTS.find { it.id == sportId }?.label ?: sportId
        val raw = getString("https://api.sportplustv.live/v5/matches/index?sport_id=$encodedSport&lang=en&offset=3600")
        val root = JSONObject(raw)
        val tournaments = root.optJSONObject("resolve")?.optJSONObject("mapTournaments")
        val itemsArr = root.optJSONArray("items") ?: JSONArray()

        val result = ArrayList<MatchItem>(itemsArr.length())
        for (i in 0 until itemsArr.length()) {
            val obj = itemsArr.optJSONObject(i) ?: continue
            val idLong = obj.optLong("id", 0L)
            val homeObj = obj.optJSONObject("home")
            val awayObj = obj.optJSONObject("away")
            val homeName = homeObj?.optString("name")?.takeIf { it.isNotBlank() } ?: "Home"
            val awayName = awayObj?.optString("name")?.takeIf { it.isNotBlank() } ?: "Away"
            val homePk = homeObj?.optLong("pk_id", 0L) ?: 0L
            val awayPk = awayObj?.optLong("pk_id", 0L) ?: 0L
            val tournamentId = obj.optString("tournament_id", "")
            val tournamentName = tournaments?.optJSONObject(tournamentId)?.optString("name")
                ?.takeIf { it.isNotBlank() } ?: "$sportLabel Match"

            val scoreData = extractScore(homePk, awayPk, obj.optJSONArray("score"))
            val status = normalizeStatus(obj.optString("status"))
            val timeSec = obj.optInt("time_sec", 0)
            val clockLabel = when {
                status == MatchStatus.LIVE && sportId == "tennis" && scoreData.periods.isNotEmpty() ->
                    "Set ${scoreData.periods.size}"
                status == MatchStatus.LIVE && timeSec > 0 -> "${timeSec / 60}'"
                status == MatchStatus.LIVE -> "LIVE"
                else -> ""
            }

            result.add(
                MatchItem(
                    id = idLong.toString(),
                    numericId = idLong,
                    sportId = sportId,
                    sportLabel = sportLabel,
                    tournament = tournamentName,
                    title = "$homeName vs $awayName",
                    homeName = homeName,
                    awayName = awayName,
                    homeLogo = if (homePk > 0L) "https://cdn2.ovbstdn.com/onexbet/pk$homePk.png" else "",
                    awayLogo = if (awayPk > 0L) "https://cdn2.ovbstdn.com/onexbet/pk$awayPk.png" else "",
                    homeScore = scoreData.homeScore,
                    awayScore = scoreData.awayScore,
                    setsHome = scoreData.setsHome,
                    setsAway = scoreData.setsAway,
                    gameHome = scoreData.gameHome,
                    gameAway = scoreData.gameAway,
                    servingTeam = scoreData.servingTeam,
                    status = status,
                    startIso = obj.optString("start", ""),
                    clockLabel = clockLabel,
                    periods = scoreData.periods
                )
            )
        }

        result.sortedWith(compareBy<MatchItem> {
            when (it.status) {
                MatchStatus.LIVE -> 0
                MatchStatus.UPCOMING -> 1
                MatchStatus.ENDED -> 2
            }
        }.thenBy { it.startIso })
    }

    suspend fun fetchMatchesForSports(sportIds: List<String>): List<MatchItem> = coroutineScope {
        val joined = URLEncoder.encode(sportIds.joinToString(","), "UTF-8")
        val backendMulti = runCatching {
            val raw = getApiJson("/api/matches/all?sports=$joined")
            val root = JSONObject(raw)
            parseNormalizedMatches(root.optJSONArray("items") ?: JSONArray())
        }.getOrNull()
        if (!backendMulti.isNullOrEmpty()) return@coroutineScope backendMulti

        val deferred = sportIds.map { id ->
            async {
                runCatching { fetchMatchesForSport(id) }.getOrDefault(emptyList())
            }
        }
        deferred.awaitAll().flatten().sortedWith(compareBy<MatchItem> {
            when (it.status) {
                MatchStatus.LIVE -> 0
                MatchStatus.UPCOMING -> 1
                MatchStatus.ENDED -> 2
            }
        }.thenBy { it.startIso })
    }

    suspend fun fetchSportsCounts(): List<SportCategory> = coroutineScope {
        val backendCounts = runCatching {
            val raw = getApiJson("/api/sports")
            val root = JSONObject(raw)
            val arr = root.optJSONArray("categories") ?: JSONArray()
            val out = ArrayList<SportCategory>(arr.length())
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val id = obj.optString("id", "")
                if (id.isBlank()) continue
                out.add(
                    SportCategory(
                        id = id,
                        label = obj.optString("label", id),
                        group = obj.optString("group", "popular"),
                        totalCount = obj.optInt("totalCount", 0),
                        liveCount = obj.optInt("liveCount", 0)
                    )
                )
            }
            out
        }.getOrNull()
        if (!backendCounts.isNullOrEmpty()) return@coroutineScope backendCounts

        ALL_17_SPORTS.map { cat ->
            async {
                val items = runCatching { fetchMatchesForSport(cat.id) }.getOrDefault(emptyList())
                cat.copy(
                    totalCount = items.size,
                    liveCount = items.count { it.status == MatchStatus.LIVE }
                )
            }
        }.awaitAll()
    }

    suspend fun fetchMatchDetail(matchId: String): MatchDetail = withContext(Dispatchers.IO) {
        val encoded = URLEncoder.encode(matchId, "UTF-8")

        // 1. Primary: AI Studio backend (includes /api/hls proxy resolution + multi-server parsing)
        val backendDetail = runCatching {
            val raw = getApiJson("/api/match/$encoded")
            val root = JSONObject(raw)
            val detailId = root.optString("id", "").ifBlank { throw IllegalStateException("No match payload") }
            val periodsArr = root.optJSONArray("periods") ?: JSONArray()
            val periods = ArrayList<MatchPeriod>(periodsArr.length())
            for (p in 0 until periodsArr.length()) {
                val pObj = periodsArr.optJSONObject(p) ?: continue
                periods.add(
                    MatchPeriod(
                        period = pObj.optString("period", "${p + 1}"),
                        home = pObj.optString("home", "–"),
                        away = pObj.optString("away", "–")
                    )
                )
            }
            val srvArr = root.optJSONArray("servers") ?: JSONArray()
            val servers = ArrayList<StreamServer>(srvArr.length())
            for (s in 0 until srvArr.length()) {
                val sObj = srvArr.optJSONObject(s) ?: continue
                val resolvedUrl = resolvePlaybackUrl(sObj.optString("playbackUrl", ""))
                if (SecurityGuard.isSafeStreamUrl(resolvedUrl)) {
                    servers.add(
                        StreamServer(
                            id = sObj.optString("id", "srv-${s + 1}"),
                            label = sObj.optString("label", "Server ${s + 1}"),
                            quality = sObj.optString("quality", "HD"),
                            isHls = sObj.optBoolean("isHls", resolvedUrl.contains(".m3u8", ignoreCase = true)),
                            playbackUrl = resolvedUrl
                        )
                    )
                }
            }
            val homeName = root.optString("homeName", "Home")
            val awayName = root.optString("awayName", "Away")
            val servingRaw = if (root.isNull("servingTeam")) null else root.optString("servingTeam", "").takeIf { it.isNotBlank() }

            MatchDetail(
                id = detailId,
                title = root.optString("title", "$homeName vs $awayName"),
                homeName = homeName,
                awayName = awayName,
                homeLogo = root.optString("homeLogo", ""),
                awayLogo = root.optString("awayLogo", ""),
                homeScore = root.optString("homeScore", "–"),
                awayScore = root.optString("awayScore", "–"),
                setsHome = root.optString("setsHome", ""),
                setsAway = root.optString("setsAway", ""),
                gameHome = root.optString("gameHome", ""),
                gameAway = root.optString("gameAway", ""),
                servingTeam = servingRaw,
                periods = periods,
                status = normalizeStatus(root.optString("status")),
                matchStatus = root.optString("matchStatus", ""),
                venue = root.optString("venue", ""),
                clockLabel = root.optString("clockLabel", ""),
                servers = servers
            )
        }.getOrNull()
        if (backendDetail != null && backendDetail.servers.isNotEmpty()) {
            return@withContext backendDetail
        }

        // 2. Direct upstream fallback
        val raw = getString("https://api.onsport365.live/v5/matches/view?lang=en&id=$encoded")
        val root = JSONObject(raw)
        val item = root.optJSONObject("item") ?: return@withContext (backendDetail ?: throw IllegalStateException("Match not found"))

        val homeObj = item.optJSONObject("home")
        val awayObj = item.optJSONObject("away")
        val homeName = homeObj?.optString("name")?.takeIf { it.isNotBlank() } ?: "Home"
        val awayName = awayObj?.optString("name")?.takeIf { it.isNotBlank() } ?: "Away"
        val homePk = homeObj?.optLong("pk_id", 0L) ?: 0L
        val awayPk = awayObj?.optLong("pk_id", 0L) ?: 0L
        val scoreData = extractScore(homePk, awayPk, item.optJSONArray("score"))
        val status = normalizeStatus(item.optString("status"))
        val timeSec = item.optInt("time_sec", 0)
        val clockLabel = when {
            status == MatchStatus.LIVE && timeSec > 0 -> "${timeSec / 60}'"
            status == MatchStatus.LIVE -> "LIVE"
            else -> ""
        }

        val lsArr = item.optJSONArray("ls") ?: JSONArray()
        val servers = ArrayList<StreamServer>()
        for (i in 0 until lsArr.length()) {
            val url = lsArr.optString(i, "").trim()
            if (SecurityGuard.isSafeStreamUrl(url)) {
                val isHls = url.contains(".m3u8", ignoreCase = true)
                servers.add(
                    StreamServer(
                        id = "srv-${i + 1}",
                        label = "Server ${i + 1}",
                        quality = if (i == 0) "HD" else "Backup",
                        isHls = isHls,
                        playbackUrl = url
                    )
                )
            }
        }

        MatchDetail(
            id = item.optLong("id", 0L).toString(),
            title = "$homeName vs $awayName",
            homeName = homeName,
            awayName = awayName,
            homeLogo = if (homePk > 0L) "https://cdn2.ovbstdn.com/onexbet/pk$homePk.png" else "",
            awayLogo = if (awayPk > 0L) "https://cdn2.ovbstdn.com/onexbet/pk$awayPk.png" else "",
            homeScore = scoreData.homeScore,
            awayScore = scoreData.awayScore,
            setsHome = scoreData.setsHome,
            setsAway = scoreData.setsAway,
            gameHome = scoreData.gameHome,
            gameAway = scoreData.gameAway,
            servingTeam = scoreData.servingTeam,
            periods = scoreData.periods,
            status = status,
            matchStatus = item.optString("match_status", ""),
            venue = item.optString("location", ""),
            clockLabel = clockLabel,
            servers = servers
        )
    }

    suspend fun fetchTvChannels(): List<TvChannel> = withContext(Dispatchers.IO) {
        // 1. Primary: AI Studio backend (/api/tv)
        val backendTv = runCatching {
            val raw = getApiJson("/api/tv")
            val root = JSONObject(raw)
            val arr = root.optJSONArray("channels") ?: JSONArray()
            val list = ArrayList<TvChannel>(arr.length())
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val url = resolvePlaybackUrl(obj.optString("playbackUrl", ""))
                if (!SecurityGuard.isSafeStreamUrl(url)) continue
                list.add(
                    TvChannel(
                        id = obj.optString("id", "tv-$i"),
                        name = obj.optString("name", "Channel ${i + 1}"),
                        image = obj.optString("image", ""),
                        country = obj.optString("country", "International"),
                        category = obj.optString("category", "Sports"),
                        isHls = obj.optBoolean("isHls", url.contains(".m3u8", ignoreCase = true)),
                        playbackUrl = url
                    )
                )
            }
            list
        }.getOrNull()
        if (!backendTv.isNullOrEmpty()) {
            cachedTvChannels = backendTv
            return@withContext backendTv
        }

        // 2. Direct upstream fallback
        val directList = runCatching {
            val raw = getString("https://livelive24.com/tv.json", retries = 2)
            val arr = JSONArray(raw)
            val channels = ArrayList<Pair<Boolean, TvChannel>>(arr.length())
            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                var url = obj.optString("url", "").trim()
                if (!SecurityGuard.isSafeStreamUrl(url)) continue

                val name = obj.optString("channel_name", "")
                    .ifBlank { obj.optString("name", "Channel ${i + 1}") }
                if (url.contains("livelive24.com") && url.contains("live24tv.html")) {
                    val idParam = url.substringAfter("id=", "SPT1").substringBefore("&")
                        .replace(Regex("[/\\\\.?&=]"), "")
                        .ifBlank { "SPT1" }
                    url = "https://wideiptv.top/player/${URLEncoder.encode(idParam, "UTF-8")}"
                }
                if (!SecurityGuard.isSafeStreamUrl(url)) continue

                val category = obj.optString("category", "Sports").ifBlank { "Sports" }
                val isHls = url.contains(".m3u8", ignoreCase = true)
                val isPriority = category.equals("sports", ignoreCase = true) ||
                    Regex("tennis|cricket|willow|sky|star|ten|ptv|eurosport|bein|espn", RegexOption.IGNORE_CASE)
                        .containsMatchIn(name)

                channels.add(
                    isPriority to TvChannel(
                        id = "tv-$i",
                        name = name,
                        image = obj.optString("image", "").takeIf { it.startsWith("http") } ?: "",
                        country = obj.optString("country", "International").ifBlank { "International" },
                        category = category,
                        isHls = isHls,
                        playbackUrl = url
                    )
                )
            }
            channels.sortedByDescending { it.first }.map { it.second }
        }.getOrNull()

        if (!directList.isNullOrEmpty()) {
            cachedTvChannels = directList
            return@withContext directList
        }
        if (cachedTvChannels.isNotEmpty()) return@withContext cachedTvChannels
        throw IllegalStateException("Unable to load Live TV channels")
    }

    private fun normalizeStatus(status: String?): MatchStatus {
        return when (status?.lowercase()) {
            "live", "inprogress", "in_progress" -> MatchStatus.LIVE
            "ended", "finished", "closed" -> MatchStatus.ENDED
            else -> MatchStatus.UPCOMING
        }
    }

    private data class ExtractedScore(
        val homeScore: String,
        val awayScore: String,
        val setsHome: String,
        val setsAway: String,
        val gameHome: String,
        val gameAway: String,
        val servingTeam: String?,
        val periods: List<MatchPeriod>
    )

    private fun extractScore(homePk: Long, awayPk: Long, scoreArr: JSONArray?): ExtractedScore {
        val homeId = if (homePk > 0L) homePk.toString() else ""
        val awayId = if (awayPk > 0L) awayPk.toString() else ""
        var homeScore = "–"
        var awayScore = "–"
        var setsHome = ""
        var setsAway = ""
        var gameHome = ""
        var gameAway = ""
        var servingTeam: String? = null
        val periods = ArrayList<MatchPeriod>()

        if (scoreArr != null && scoreArr.length() > 0) {
            for (i in 0 until scoreArr.length()) {
                val entry = scoreArr.optJSONObject(i) ?: continue
                if (servingTeam == null && entry.has("serving") && !entry.isNull("serving")) {
                    val srv = entry.optString("serving", "")
                    if (srv == homeId) servingTeam = "home"
                    else if (srv == awayId) servingTeam = "away"
                }

                val pVal = if (entry.has("p")) entry.optInt("p", periods.size) else periods.size
                if (pVal == 0) {
                    if (homeId.isNotEmpty() && entry.has(homeId) && !entry.isNull(homeId)) {
                        setsHome = entry.optString(homeId, "")
                    }
                    if (awayId.isNotEmpty() && entry.has(awayId) && !entry.isNull(awayId)) {
                        setsAway = entry.optString(awayId, "")
                    }
                    val ss = entry.optJSONObject("ss")
                    if (ss != null) {
                        if (homeId.isNotEmpty() && ss.has(homeId) && !ss.isNull(homeId)) {
                            gameHome = ss.optString(homeId, "")
                        }
                        if (awayId.isNotEmpty() && ss.has(awayId) && !ss.isNull(awayId)) {
                            gameAway = ss.optString(awayId, "")
                        }
                    }
                } else {
                    periods.add(
                        MatchPeriod(
                            period = pVal.toString(),
                            home = if (homeId.isNotEmpty() && entry.has(homeId)) entry.optString(homeId, "–") else "–",
                            away = if (awayId.isNotEmpty() && entry.has(awayId)) entry.optString(awayId, "–") else "–"
                        )
                    )
                }
            }

            val latest = scoreArr.optJSONObject(scoreArr.length() - 1)
            if (latest != null) {
                if (homeId.isNotEmpty() && latest.has(homeId) && !latest.isNull(homeId)) {
                    homeScore = latest.optString(homeId, "–")
                }
                if (awayId.isNotEmpty() && latest.has(awayId) && !latest.isNull(awayId)) {
                    awayScore = latest.optString(awayId, "–")
                }
            }
        }

        return ExtractedScore(
            homeScore = homeScore,
            awayScore = awayScore,
            setsHome = setsHome,
            setsAway = setsAway,
            gameHome = gameHome,
            gameAway = gameAway,
            servingTeam = servingTeam,
            periods = periods
        )
    }
}
