package com.jksporttv.nativeapp.data

import android.content.Context
import com.jksporttv.nativeapp.BuildConfig
import com.jksporttv.nativeapp.model.ALL_17_SPORTS
import com.jksporttv.nativeapp.model.MatchDetail
import com.jksporttv.nativeapp.model.MatchItem
import com.jksporttv.nativeapp.model.MatchPeriod
import com.jksporttv.nativeapp.model.MatchStatus
import com.jksporttv.nativeapp.model.OttChannel
import com.jksporttv.nativeapp.model.SportCategory
import com.jksporttv.nativeapp.model.StreamServer
import com.jksporttv.nativeapp.security.SecurityGuard
import com.jksporttv.nativeapp.security.SecurityVault
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

class SportsRepository(private val appContext: Context? = null) {

    private val certSha256: String by lazy {
        appContext?.let { SecurityGuard.getPrimaryCertSha256(it) }.orEmpty()
    }

    private val client = OkHttpClient.Builder()
        .connectTimeout(12, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .followRedirects(true)
        .build()

    private suspend fun getApiJson(path: String, retries: Int = 1): String = withContext(Dispatchers.IO) {
        var lastError: Throwable? = null
        for (attempt in 0..retries) {
            try {
                val req = Request.Builder()
                    .url("${SecurityVault.apiBase()}$path")
                    .header("User-Agent", "JKSportTV-Android/${BuildConfig.VERSION_NAME}")
                    .header("Accept", "application/json")
                    .build()
                return@withContext client.newCall(req).execute().use { res ->
                    if (!res.isSuccessful) throw IllegalStateException("Backend HTTP ${res.code}")
                    res.body?.string() ?: throw IllegalStateException("Empty backend body")
                }
            } catch (err: Throwable) {
                lastError = err
                if (attempt < retries) Thread.sleep(400L)
            }
        }
        throw (lastError ?: IllegalStateException("Backend request failed"))
    }

    private fun resolveMediaUrl(rawUrl: String): String {
        val resolved = SecurityVault.resolveUrl(rawUrl)
        return if (SecurityGuard.isSafeStreamUrl(resolved)) resolved else ""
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
                val resolvedUrl = resolveMediaUrl(sObj.optString("playbackUrl", ""))
                if (resolvedUrl.isNotBlank()) {
                    fallbackServers.add(
                        StreamServer(
                            id = sObj.optString("id", "fb-$s"),
                            label = sObj.optString("label", "Server ${s + 1}"),
                            quality = sObj.optString("quality", "HD"),
                            isHls = sObj.optBoolean("isHls", true),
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
                    homeLogo = resolveMediaUrl(obj.optString("homeLogo", "")),
                    awayLogo = resolveMediaUrl(obj.optString("awayLogo", "")),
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

    suspend fun fetchMatchesForSport(sportId: String, allowE2eeFallback: Boolean = true): List<MatchItem> =
        withContext(Dispatchers.IO) {
            val e2eeList = runCatching {
                val params = JSONObject().apply { put("sportId", sportId) }
                val data = SecurityVault.rpcCall(client, certSha256, "matches", params)
                parseNormalizedMatches(data.optJSONArray("items") ?: JSONArray())
            }.getOrNull()
            if (e2eeList != null) return@withContext e2eeList

            if (!allowE2eeFallback) throw IllegalStateException("Encrypted matches RPC unavailable")

            val encodedSport = URLEncoder.encode(sportId, "UTF-8")
            val raw = getApiJson("${SecurityVault.matchesBasePath()}$encodedSport")
            val root = JSONObject(raw)
            parseNormalizedMatches(root.optJSONArray("items") ?: JSONArray())
        }

    suspend fun fetchMatchesForSports(sportIds: List<String>, allowE2eeFallback: Boolean = true): List<MatchItem> =
        withContext(Dispatchers.IO) {
            val joinedRaw = sportIds.joinToString(",")
            val e2eeList = runCatching {
                val params = JSONObject().apply { put("sports", joinedRaw) }
                val data = SecurityVault.rpcCall(client, certSha256, "matches", params)
                parseNormalizedMatches(data.optJSONArray("items") ?: JSONArray())
            }.getOrNull()
            if (e2eeList != null) return@withContext e2eeList

            if (!allowE2eeFallback) throw IllegalStateException("Encrypted multi-sport RPC unavailable")

            val encodedJoined = URLEncoder.encode(joinedRaw, "UTF-8")
            val raw = getApiJson("${SecurityVault.matchesAllPrefixPath()}$encodedJoined")
            val root = JSONObject(raw)
            parseNormalizedMatches(root.optJSONArray("items") ?: JSONArray())
        }

    suspend fun fetchSportsCounts(allowE2eeFallback: Boolean = true): List<SportCategory> =
        withContext(Dispatchers.IO) {
            val parseCats: (JSONArray) -> List<SportCategory> = { arr ->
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
            }

            val e2eeCats = runCatching {
                val data = SecurityVault.rpcCall(client, certSha256, "sports")
                parseCats(data.optJSONArray("categories") ?: JSONArray())
            }.getOrNull()
            if (!e2eeCats.isNullOrEmpty()) return@withContext e2eeCats

            if (!allowE2eeFallback) return@withContext ALL_17_SPORTS

            runCatching {
                val raw = getApiJson(SecurityVault.sportsPath())
                val root = JSONObject(raw)
                parseCats(root.optJSONArray("categories") ?: JSONArray())
            }.getOrNull()?.takeIf { it.isNotEmpty() } ?: ALL_17_SPORTS
        }

    suspend fun fetchMatchDetail(matchId: String, allowE2eeFallback: Boolean = true): MatchDetail =
        withContext(Dispatchers.IO) {
            val parseDetail: (JSONObject) -> MatchDetail = { root ->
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
                    val resolvedUrl = resolveMediaUrl(sObj.optString("playbackUrl", ""))
                    if (resolvedUrl.isNotBlank()) {
                        servers.add(
                            StreamServer(
                                id = sObj.optString("id", "srv-${s + 1}"),
                                label = sObj.optString("label", "Server ${s + 1}"),
                                quality = sObj.optString("quality", "HD"),
                                isHls = sObj.optBoolean("isHls", true),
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
                    homeLogo = resolveMediaUrl(root.optString("homeLogo", "")),
                    awayLogo = resolveMediaUrl(root.optString("awayLogo", "")),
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
            }

            val e2eeDetail = runCatching {
                val params = JSONObject().apply { put("id", matchId) }
                val data = SecurityVault.rpcCall(client, certSha256, "match_detail", params)
                parseDetail(data)
            }.getOrNull()
            if (e2eeDetail != null) return@withContext e2eeDetail

            if (!allowE2eeFallback) throw IllegalStateException("Encrypted match detail unavailable")

            val encoded = URLEncoder.encode(matchId, "UTF-8")
            val raw = getApiJson("${SecurityVault.matchDetailBasePath()}$encoded")
            parseDetail(JSONObject(raw))
        }

    private fun parseOttChannelsArray(arr: JSONArray, playlistId: String): List<OttChannel> {
        val list = ArrayList<OttChannel>(arr.length())
        for (i in 0 until arr.length()) {
            val obj = arr.optJSONObject(i) ?: continue
            val url = resolveMediaUrl(obj.optString("streamUrl", obj.optString("playbackUrl", "")))
            if (url.isBlank()) continue
            val rawGrp = obj.optString("group", obj.optString("category", "General")).ifBlank { "General" }
            val licRaw = obj.optString("licenseUrl", "")
            val resolvedLic = if (licRaw.isNotBlank()) resolveMediaUrl(licRaw) else ""
            list.add(
                OttChannel(
                    id = obj.optString("id", "${playlistId}_ch_${i + 1}"),
                    number = obj.optInt("number", i + 1),
                    name = obj.optString("name", "Channel ${i + 1}"),
                    group = PlaylistParser.normalizeCategoryName(rawGrp),
                    logo = resolveMediaUrl(obj.optString("logo", obj.optString("image", ""))),
                    tvgId = obj.optString("tvgId", ""),
                    country = obj.optString("country", ""),
                    streamUrl = url,
                    isHls = obj.optBoolean("isHls", true),
                    playlistId = playlistId,
                    isDash = obj.optBoolean("isDash", false),
                    licenseUrl = resolvedLic
                )
            )
        }
        return list
    }

    suspend fun importM3uPlaylist(url: String, playlistId: String): List<OttChannel> =
        withContext(Dispatchers.IO) {
            val params = JSONObject().apply { put("url", url.trim()) }
            val data = SecurityVault.rpcCall(client, certSha256, "import_m3u", params)
            val arr = data.optJSONArray("channels") ?: JSONArray()
            val channels = parseOttChannelsArray(arr, playlistId)
            if (channels.isEmpty()) throw IllegalStateException("No playable channels found in M3U URL")
            channels
        }

    data class XtreamResult(
        val playlistName: String,
        val serverInfo: String,
        val channels: List<OttChannel>
    )

    suspend fun importXtreamPlaylist(
        serverUrl: String,
        username: String,
        password: String,
        playlistId: String
    ): XtreamResult = withContext(Dispatchers.IO) {
        val params = JSONObject().apply {
            put("serverUrl", serverUrl.trim())
            put("username", username.trim())
            put("password", password)
        }
        val data = SecurityVault.rpcCall(client, certSha256, "import_xtream", params)
        val arr = data.optJSONArray("channels") ?: JSONArray()
        val channels = parseOttChannelsArray(arr, playlistId)
        if (channels.isEmpty()) throw IllegalStateException("Xtream portal returned no live streams")
        XtreamResult(
            playlistName = data.optString("playlistName", "Xtream Portal"),
            serverInfo = data.optString("serverInfo", "Active Portal"),
            channels = channels
        )
    }

    private fun normalizeStatus(status: String?): MatchStatus {
        return when (status?.lowercase()) {
            "live", "inprogress", "in_progress" -> MatchStatus.LIVE
            "ended", "finished", "closed" -> MatchStatus.ENDED
            else -> MatchStatus.UPCOMING
        }
    }
}
