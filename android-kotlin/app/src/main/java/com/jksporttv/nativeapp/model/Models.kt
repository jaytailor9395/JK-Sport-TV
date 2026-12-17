package com.jksporttv.nativeapp.model

import androidx.compose.runtime.Immutable

enum class AppTab(val label: String) {
    MATCHES("Matches"),
    TV("Live TV"),
    SAVED("Saved"),
    SETTINGS("Settings")
}

enum class ScheduleFilter(val label: String) {
    ALL("All"),
    LIVE("Live Now"),
    TODAY("Today"),
    TOMORROW("Tomorrow")
}

enum class SettingsSubTab(val label: String) {
    PLAYER("Player"),
    SPORTS("Sports"),
    ALERTS("Alerts"),
    APP("App")
}

enum class MatchStatus {
    LIVE,
    UPCOMING,
    ENDED
}

enum class VideoQualityPreset(val label: String, val maxBitrate: Int) {
    AUTO("Auto", Int.MAX_VALUE),
    HD1080("1080p", 5_500_000),
    HD720("720p", 2_500_000),
    SD480("480p", 1_100_000),
    LOW360("360p", 550_000)
}

@Immutable
data class SportCategory(
    val id: String,
    val label: String,
    val group: String,
    val totalCount: Int = 0,
    val liveCount: Int = 0
)

@Immutable
data class MatchPeriod(
    val period: String,
    val home: String,
    val away: String
)

@Immutable
data class StreamServer(
    val id: String,
    val label: String,
    val quality: String,
    val isHls: Boolean,
    val playbackUrl: String
)

@Immutable
data class MatchItem(
    val id: String,
    val numericId: Long,
    val sportId: String,
    val sportLabel: String,
    val tournament: String,
    val title: String,
    val homeName: String,
    val awayName: String,
    val homeLogo: String,
    val awayLogo: String,
    val homeScore: String,
    val awayScore: String,
    val setsHome: String,
    val setsAway: String,
    val gameHome: String,
    val gameAway: String,
    val servingTeam: String?,
    val status: MatchStatus,
    val startIso: String,
    val clockLabel: String,
    val periods: List<MatchPeriod>,
    val fallbackServers: List<StreamServer> = emptyList()
)

@Immutable
data class MatchDetail(
    val id: String,
    val title: String,
    val homeName: String,
    val awayName: String,
    val homeLogo: String,
    val awayLogo: String,
    val homeScore: String,
    val awayScore: String,
    val setsHome: String,
    val setsAway: String,
    val gameHome: String,
    val gameAway: String,
    val servingTeam: String?,
    val periods: List<MatchPeriod>,
    val status: MatchStatus,
    val matchStatus: String,
    val venue: String,
    val clockLabel: String,
    val servers: List<StreamServer>
)

@Immutable
data class MatchReminder(
    val matchId: String,
    val title: String,
    val sportLabel: String,
    val startIso: String,
    val notified: Boolean = false
)

@Immutable
data class TvChannel(
    val id: String,
    val name: String,
    val image: String,
    val country: String,
    val category: String,
    val isHls: Boolean,
    val playbackUrl: String
)

@Immutable
data class PlayerSession(
    val isMatch: Boolean,
    val title: String,
    val subtitle: String,
    val matchId: String? = null,
    val sportId: String = "tennis",
    val initialMatch: MatchItem? = null,
    val servers: List<StreamServer> = emptyList()
)

@Immutable
data class AppSettings(
    val darkTheme: Boolean = true,
    val autoFailover: Boolean = true,
    val dataSaver: Boolean = false,
    val audioOnly: Boolean = false,
    val pipEnabled: Boolean = true,
    val showScoreHud: Boolean = true,
    val gestureControls: Boolean = true,
    val remindersEnabled: Boolean = true,
    val heroAutoSlide: Boolean = true,
    val preferredQuality: VideoQualityPreset = VideoQualityPreset.AUTO,
    val multiViewLimit: Int = 0,
    val tvMode: Boolean = false,
    val syncIntervalSec: Int = 30
)

val ALL_17_SPORTS = listOf(
    SportCategory("tennis", "Tennis", "court"),
    SportCategory("cricket", "Cricket", "popular"),
    SportCategory("football", "Football", "popular"),
    SportCategory("basketball", "Basketball", "court"),
    SportCategory("volleyball", "Volleyball", "court"),
    SportCategory("hockey", "Hockey", "popular"),
    SportCategory("handball", "Handball", "court"),
    SportCategory("ufc", "UFC", "combat"),
    SportCategory("boxing", "Boxing", "combat"),
    SportCategory("snooker", "Snooker", "precision"),
    SportCategory("baseball", "Baseball", "popular"),
    SportCategory("rugby", "Rugby", "popular"),
    SportCategory("american_football", "American Football", "popular"),
    SportCategory("australian_rules", "Aussie Rules", "popular"),
    SportCategory("table_tennis", "Table Tennis", "court"),
    SportCategory("billiards", "Billiards", "precision"),
    SportCategory("darts", "Darts", "precision")
)
