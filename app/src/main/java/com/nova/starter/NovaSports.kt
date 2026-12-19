package com.nova.starter

import android.util.Log
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountCircle
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.google.firebase.auth.FirebaseUser
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.coroutines.launch
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.Normalizer
import java.util.Locale

private enum class EventState { LIVE, UPCOMING, COMPLETED }
private data class SportsEvent(
    val id: String,
    val title: String,
    val sport: String,
    val state: EventState,
    val startAt: Long,
    val source: String,
    val score: String = "",
    val image: String = "",
    val participants: String = "",
    val hasStream: Boolean = false
)

private object NovaSportsRepository {
    private val categoryUrls = listOf(
        "Tennis" to "https://livelive24.com/api/categories/Tennis.json",
        "Soccer" to "https://livelive24.com/api/categories/Soccer.json",
        "Basketball" to "https://livelive24.com/api/categories/Basketball.json",
        "American Football" to "https://livelive24.com/api/categories/American_Football.json",
        "Snooker" to "https://livelive24.com/api/categories/Snooker.json",
        "Table Tennis" to "https://livelive24.com/api/categories/Table_Tennis.json",
        "Baseball" to "https://livelive24.com/api/categories/Baseball.json",
        "Volleyball" to "https://livelive24.com/api/categories/Volleyball.json",
        "Ice Hockey" to "https://livelive24.com/api/categories/Ice_Hockey.json"
    )

    suspend fun load(): List<SportsEvent> = withContext(Dispatchers.IO) {
        // These LiveLive24 endpoints were verified to return JSON event arrays.
        // Keep this first pass focused on the known-working provider; an unverified
        // secondary provider must not hold the entire Home screen hostage.
        val feeds = buildList {
            add("Featured" to "https://livelive24.com/api/matches.json")
            add("Boxing" to "https://livelive24.com/api/boxing.json")
            addAll(categoryUrls)
        }
        val results = feeds.map { (sport, address) ->
            async {
                withTimeoutOrNull(8_000L) {
                    runCatching {
                        val body = withContext(Dispatchers.IO) { fetch(address) }
                        val parsed = parse(body, sport, "LiveLive24")
                        Log.i("NOVA_API", "$sport: parsed ${parsed.size} events")
                        parsed
                    }.onFailure {
                        Log.e("NOVA_API", "$sport feed failed: $address", it)
                    }.getOrDefault(emptyList())
                } ?: run {
                    Log.w("NOVA_API", "$sport feed timed out")
                    emptyList()
                }
            }
        }.awaitAll()

        val all = results.flatten()
        Log.i("NOVA_API", "LiveLive24 total parsed events: ${all.size}")
        val merged = mutableListOf<SportsEvent>()
        all.sortedByDescending { completeness(it) }.forEach { incoming ->
            val matchIndex = merged.indexOfFirst { existing -> isSameEvent(existing, incoming) }
            if (matchIndex < 0) merged += incoming
            else merged[matchIndex] = mergeEvents(merged[matchIndex], incoming)
        }
        Log.i("NOVA_API", "Unique events after merge: ${merged.size}")
        merged.sortedWith(compareBy<SportsEvent> { it.state.ordinal }.thenBy { it.startAt })
    }

    private fun completeness(e: SportsEvent): Int =
        (if (e.score.isNotBlank()) 2 else 0) + (if (e.image.isNotBlank()) 2 else 0) +
            (if (e.participants.isNotBlank()) 2 else 0) + (if (e.hasStream) 1 else 0) +
            (if (e.startAt > 0L) 1 else 0)

    private fun isSameEvent(a: SportsEvent, b: SportsEvent): Boolean {
        // Some feeds reuse IDs across different events; never merge on provider ID alone.
        val aTitle = normalize(a.title)
        val bTitle = normalize(b.title)
        if (a.source == b.source && a.id == b.id && aTitle == bTitle) return true
        val aSport = normalize(a.sport)
        val bSport = normalize(b.sport)
        val genericSports = setOf("", "featured", "all", "sport", "sport 1", "sport 2", "sport 3", "sport 4", "sport 5", "sport 6", "sport 7", "sport 8", "sport 9", "sport 10")
        if (aSport !in genericSports && bSport !in genericSports &&
            aSport != bSport && !aSport.contains(bSport) && !bSport.contains(aSport)) return false
        if (a.startAt > 0L && b.startAt > 0L &&
            kotlin.math.abs(a.startAt - b.startAt) > 3 * 3600L) return false
        if (aTitle == bTitle) return true
        val aTokens = aTitle.split(" ").filter { it.length > 1 }.toSet()
        val bTokens = bTitle.split(" ").filter { it.length > 1 }.toSet()
        if (aTokens.isEmpty() || bTokens.isEmpty()) return false
        val overlap = aTokens.intersect(bTokens).size.toFloat() / aTokens.union(bTokens).size
        return overlap >= 0.78f
    }

    private fun mergeEvents(a: SportsEvent, b: SportsEvent): SportsEvent {
        val preferred = if (completeness(b) > completeness(a)) b else a
        val secondary = if (preferred === a) b else a
        val state = when {
            a.state == EventState.LIVE || b.state == EventState.LIVE -> EventState.LIVE
            a.state == EventState.UPCOMING || b.state == EventState.UPCOMING -> EventState.UPCOMING
            else -> EventState.COMPLETED
        }
        return preferred.copy(
            id = preferred.id,
            title = preferred.title.ifBlank { secondary.title },
            sport = preferred.sport.ifBlank { secondary.sport },
            state = state,
            startAt = if (preferred.startAt > 0L) preferred.startAt else secondary.startAt,
            source = listOf(a.source, b.source).distinct().joinToString(" + "),
            score = preferred.score.ifBlank { secondary.score },
            image = preferred.image.ifBlank { secondary.image },
            participants = preferred.participants.ifBlank { secondary.participants },
            hasStream = a.hasStream || b.hasStream
        )
    }

    private fun fetch(address: String, sportPlus: Boolean = false): String {
        val connection = URL(address).openConnection() as HttpURLConnection
        try {
            connection.connectTimeout = 4000
            connection.readTimeout = 4000
            connection.requestMethod = "GET"
            connection.setRequestProperty("Accept", "application/json")
            connection.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36")
            if (!sportPlus) {
                connection.setRequestProperty("Referer", "https://livelive24.com/")
                connection.setRequestProperty("Origin", "https://livelive24.com")
            }
            if (connection.responseCode !in 200..299) error("HTTP ${connection.responseCode}")
            return connection.inputStream.bufferedReader().use { it.readText() }
        } finally { connection.disconnect() }
    }

    private fun parse(raw: String, fallbackSport: String, source: String): List<SportsEvent> {
        val root = raw.trim()
        if (root.isBlank()) return emptyList()
        fun findArray(value: Any?): JSONArray? = when (value) {
            is JSONArray -> value
            is JSONObject -> {
                val keys = listOf("matches", "data", "events", "results", "items", "fixtures", "response", "list")
                keys.firstNotNullOfOrNull { key -> findArray(value.opt(key)) }
            }
            else -> null
        }
        val array = when {
            root.startsWith("[") -> JSONArray(root)
            root.startsWith("{") -> findArray(JSONObject(root)) ?: JSONArray()
            else -> JSONArray()
        }
        val now = System.currentTimeMillis() / 1000L
        return (0 until array.length()).mapNotNull { index ->
            val obj = array.optJSONObject(index) ?: return@mapNotNull null
            val title = first(obj, "name", "title", "match_name", "event_name", "fixture", "match")
            if (title.isBlank()) return@mapNotNull null

            var timestamp = first(obj, "timestamp", "start_time", "startTime", "date_time", "datetime", "kickoff").toLongOrNull() ?: 0L
            if (timestamp > 10_000_000_000L) timestamp /= 1000L
            val rawState = first(obj, "status", "state", "time", "match_status", "matchStatus").lowercase(Locale.ROOT)
            val state = when {
                listOf("live", "progress", "playing", "1st", "2nd", "half", "set", "in play").any { rawState.contains(it) } -> EventState.LIVE
                listOf("finished", "complete", "full time", "ended", "result", "ft").any { rawState.contains(it) } -> EventState.COMPLETED
                timestamp > now -> EventState.UPCOMING
                timestamp > 0L && timestamp < now - 4 * 3600L -> EventState.COMPLETED
                timestamp > 0L -> EventState.LIVE
                else -> EventState.UPCOMING
            }

            val category = first(obj, "sport", "sport_name", "sportName", "category_name", "category")
            val normalizedCategory = normalize(category)
            // In the featured feed, category is often a video quality such as HD/SD, not a sport.
            val sport = if (normalizedCategory in setOf("hd", "sd", "fhd", "uhd", "4k", "featured", "")) {
                inferSport(title, fallbackSport)
            } else category
            val streams = obj.optJSONArray("streams") ?: obj.optJSONObject("streams")?.let { JSONArray().put(it) }
            val score = first(obj, "score", "scores", "result", "current_score")
            val image = first(obj, "image", "thumbnail", "poster", "logo", "banner")
            val playing = first(obj, "playing", "players", "participants", "teams")
            SportsEvent(
                id = first(obj, "match_id", "id", "event_id", "fixture_id").ifBlank { "${source}_${index}_${normalize(title)}" },
                title = title,
                sport = sport,
                state = state,
                startAt = timestamp,
                source = source,
                score = score,
                image = image,
                participants = playing,
                hasStream = (streams?.length() ?: 0) > 0
            )
        }
    }

    private fun inferSport(title: String, fallback: String): String {
        val t = title.lowercase(Locale.ROOT)
        return when {
            listOf(" vs ", " at ").any { t.contains(it) } && listOf("fc", "united", "city", "real ", "athletic", "inter", "milan", "chelsea", "arsenal", "liverpool", "bayern").any { t.contains(it) } -> "Soccer"
            listOf("nba", "basketball", "knicks", "celtics", "lakers", "warriors", "raptors", "bulls", "heat").any { t.contains(it) } -> "Basketball"
            listOf("cricket", "ipl", "t20", "test match").any { t.contains(it) } -> "Cricket"
            listOf("tennis", "atp", "wta").any { t.contains(it) } -> "Tennis"
            listOf("boxing", "ufc", "mma").any { t.contains(it) } -> "Boxing"
            else -> fallback
        }
    }

    private fun first(obj: JSONObject, vararg keys: String): String =
        keys.firstNotNullOfOrNull { key ->
            val value = obj.opt(key)
            when (value) {
                null, JSONObject.NULL -> null
                is String -> value.takeIf { it.isNotBlank() }
                is JSONObject, is JSONArray -> value.toString()
                else -> value.toString().takeIf { it.isNotBlank() && it != "0" }
            }
        } ?: ""

    private fun normalize(value: String): String = Normalizer.normalize(value.lowercase(Locale.ROOT), Normalizer.Form.NFD)
        .replace(Regex("\\p{Mn}+"), "").replace(Regex("[^a-z0-9]+"), " ").trim()
}

@Composable
internal fun NovaSportsHome(user: FirebaseUser?, onLogout: () -> Unit) {
    var events by remember { mutableStateOf<List<SportsEvent>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var selectedState by remember { mutableStateOf(EventState.LIVE) }
    var selectedSport by remember { mutableStateOf("All") }
    var selectedEvent by remember { mutableStateOf<SportsEvent?>(null) }
    var profileOpen by remember { mutableStateOf(false) }
    var settingsOpen by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf(false) }
    val uiScope = rememberCoroutineScope()

    suspend fun refresh() {
        loading = true
        error = false
        try {
            val fresh = withTimeoutOrNull(20_000L) { NovaSportsRepository.load() }
            if (fresh != null) {
                events = fresh
                error = fresh.isEmpty()
                Log.i("NOVA_HOME", "Refresh complete: ${fresh.size} events")
            } else {
                error = true
                Log.e("NOVA_HOME", "Refresh exceeded 20 second safety timeout")
            }
        } catch (e: Exception) {
            Log.e("NOVA_HOME", "Refresh failed", e)
            error = true
        } finally {
            loading = false
        }
    }
    LaunchedEffect(Unit) { refresh() }

    val sports = listOf("All", "Cricket", "Soccer", "Tennis", "Basketball", "Boxing", "American Football", "Snooker", "Table Tennis", "Baseball", "Volleyball", "Ice Hockey")
    val visible = events.filter { it.state == selectedState &&
        (selectedSport == "All" || it.sport.contains(selectedSport, true) ||
            (selectedSport == "Cricket" && it.title.contains("cricket", true))) }

    Box(Modifier.fillMaxSize().background(Ink)) {
        if (selectedEvent != null) {
            Column(Modifier.fillMaxSize().background(Ink).statusBarsPadding().navigationBarsPadding()) {
                Text("‹   BACK TO NOVA", color = Aqua, modifier = Modifier.clickable { selectedEvent = null }.padding(20.dp), fontWeight = FontWeight.Bold)
                Box(Modifier.fillMaxWidth().padding(16.dp).height(210.dp).clip(RoundedCornerShape(24.dp))
                    .background(Brush.linearGradient(listOf(Color(0xFF39250D), Color(0xFF101722)))),
                    contentAlignment = Alignment.Center) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text("NOVA MATCH CENTER", color = Aqua, letterSpacing = 2.sp, fontSize = 11.sp)
                        Spacer(Modifier.height(12.dp))
                        Text("▶", color = Aqua, fontSize = 42.sp)
                        Text(if (selectedEvent!!.hasStream) "Stream listed by source" else "Stream not available in feed", color = Muted, fontSize = 12.sp)
                    }
                }
                Text(selectedEvent!!.title, color = Color.White, fontSize = 24.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 22.dp))
                Text("${selectedEvent!!.sport}  •  ${selectedEvent!!.state.name}  •  ${selectedEvent!!.source}",
                    color = Aqua, fontSize = 11.sp, modifier = Modifier.padding(22.dp))
                Text("Score: ${selectedEvent!!.score.ifBlank { "Not supplied by source" }}", color = Muted, modifier = Modifier.padding(horizontal = 22.dp))
                Text("Player and team photos will appear when the authorized feed supplies verified image metadata.",
                    color = Muted, fontSize = 12.sp, modifier = Modifier.padding(22.dp))
            }
        } else {
            Column(Modifier.fillMaxSize().statusBarsPadding()) {
                Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column {
                        Text("NOVA", color = Aqua, fontSize = 23.sp, fontWeight = FontWeight.Black, letterSpacing = 4.sp)
                        Text("SPORTS • LIVE YOUR MOMENT", color = Muted, fontSize = 9.sp, letterSpacing = 1.4.sp)
                    }
                    Spacer(Modifier.weight(1f))
                    IconButton(onClick = { settingsOpen = true }) { Icon(Icons.Rounded.Settings, "Settings", tint = Aqua) }
                    IconButton(onClick = { profileOpen = true }) { Icon(Icons.Rounded.AccountCircle, "Profile", tint = Aqua) }
                }
                Box(Modifier.fillMaxWidth().padding(horizontal = 16.dp).clip(RoundedCornerShape(24.dp))
                    .background(Brush.linearGradient(listOf(Color(0xFF563A13), Color(0xFF17120B), Color(0xFF101722))))
                    .padding(20.dp)) {
                    Column {
                        Text("THE GAME NEVER STOPS", color = Aqua, fontSize = 10.sp, letterSpacing = 2.sp, fontWeight = FontWeight.Bold)
                        Spacer(Modifier.height(8.dp))
                        Text("Every sport.\nOne destination.", color = Color.White, fontSize = 27.sp, fontWeight = FontWeight.Bold, lineHeight = 32.sp)
                        Spacer(Modifier.height(8.dp))
                        Text("${events.size} events discovered across connected feeds", color = Muted, fontSize = 12.sp)
                    }
                }
                Row(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 14.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    EventState.values().forEach { state ->
                        FilterChip(selected = selectedState == state, onClick = { selectedState = state },
                            label = { Text(state.name) }, colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = Violet, selectedLabelColor = Ink, labelColor = Muted))
                    }
                    Spacer(Modifier.weight(1f))
                    IconButton(onClick = { uiScope.launch { refresh() } }) {
                        Icon(Icons.Rounded.Refresh, "Refresh", tint = Aqua)
                    }
                }
                androidx.compose.foundation.lazy.LazyRow(
                    contentPadding = PaddingValues(horizontal = 16.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    items(sports) { sport ->
                        FilterChip(selected = selectedSport == sport, onClick = { selectedSport = sport },
                            label = { Text(sport) }, colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = Color(0xFF3A2A12), selectedLabelColor = Aqua, labelColor = Muted))
                    }
                }
                Spacer(Modifier.height(10.dp))
                when {
                    loading && events.isEmpty() -> Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = Aqua)
                    }
                    error && events.isEmpty() -> Box(Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
                        Text("Sports feeds are temporarily unavailable. Tap refresh to try again.", color = Muted)
                    }
                    visible.isEmpty() -> Box(Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
                        Text("No ${selectedState.name.lowercase()} events found for this sport.", color = Muted)
                    }
                    else -> LazyColumn(contentPadding = PaddingValues(bottom = 30.dp)) {
                        items(visible, key = { it.id }) { event ->
                            Column(Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 6.dp)
                                .clip(RoundedCornerShape(20.dp)).background(Color(0xFF111923))
                                .clickable { selectedEvent = event }.padding(17.dp)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(event.sport.uppercase(), color = Aqua, fontSize = 9.sp, letterSpacing = 1.4.sp, fontWeight = FontWeight.Bold)
                                    Spacer(Modifier.weight(1f))
                                    Text(if (event.state == EventState.LIVE) "● LIVE" else event.state.name,
                                        color = if (event.state == EventState.LIVE) Color(0xFFFF7777) else Muted, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                                }
                                Spacer(Modifier.height(12.dp))
                                Text(event.title, color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                                if (event.score.isNotBlank()) Text(event.score, color = Aqua, fontSize = 13.sp, modifier = Modifier.padding(top = 5.dp))
                                Spacer(Modifier.height(12.dp))
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(event.source, color = Muted, fontSize = 10.sp)
                                    Spacer(Modifier.weight(1f))
                                    Text(if (event.hasStream) "DETAILS  →" else "MATCH DETAILS  →", color = Aqua, fontSize = 10.sp, fontWeight = FontWeight.Bold)
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (profileOpen) AlertDialog(onDismissRequest = { profileOpen = false }, containerColor = Color(0xFF111923),
        title = { Text("Your NOVA Profile", color = Color.White) },
        text = { Column {
            Text(user?.displayName ?: "NOVA Member", color = Aqua, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(6.dp))
            Text(user?.email ?: "Signed in", color = Muted)
            Spacer(Modifier.height(10.dp))
            Text("Favorites and match reminders are coming next.", color = Muted, fontSize = 12.sp)
        } },
        confirmButton = { TextButton(onClick = { profileOpen = false }) { Text("CLOSE", color = Aqua) } },
        dismissButton = { TextButton(onClick = { profileOpen = false; onLogout() }) { Text("LOG OUT", color = Aqua) } })
    if (settingsOpen) AlertDialog(onDismissRequest = { settingsOpen = false }, containerColor = Color(0xFF111923),
        title = { Text("Settings", color = Color.White) },
        text = { Text("NOVA Premium • Notifications and account security are managed by your device and Google account.", color = Muted) },
        confirmButton = { TextButton(onClick = { settingsOpen = false }) { Text("DONE", color = Aqua) } })
}
