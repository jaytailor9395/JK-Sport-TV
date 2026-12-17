package com.jksporttv.nativeapp.ui

import android.app.Application
import android.content.Context
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.jksporttv.nativeapp.data.SportsRepository
import com.jksporttv.nativeapp.model.ALL_17_SPORTS
import com.jksporttv.nativeapp.model.AppSettings
import com.jksporttv.nativeapp.model.AppTab
import com.jksporttv.nativeapp.model.MatchDetail
import com.jksporttv.nativeapp.model.MatchItem
import com.jksporttv.nativeapp.model.MatchReminder
import com.jksporttv.nativeapp.model.MatchStatus
import com.jksporttv.nativeapp.model.PlayerSession
import com.jksporttv.nativeapp.model.ScheduleFilter
import com.jksporttv.nativeapp.model.SportCategory
import com.jksporttv.nativeapp.model.StreamServer
import com.jksporttv.nativeapp.model.TvChannel
import com.jksporttv.nativeapp.model.VideoQualityPreset
import com.jksporttv.nativeapp.notifications.NativeActions
import com.jksporttv.nativeapp.security.SecurityGuard
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

class MainViewModel(application: Application) : AndroidViewModel(application) {

    val repo = SportsRepository()
    private val prefs = SecurityGuard.createSecurePrefs(application)

    private val _activeTab = MutableStateFlow(AppTab.MATCHES)
    val activeTab: StateFlow<AppTab> = _activeTab.asStateFlow()

    private val _sports = MutableStateFlow(ALL_17_SPORTS)
    val sports: StateFlow<List<SportCategory>> = _sports.asStateFlow()

    private val _enabledSports = MutableStateFlow(loadStringList("enabled_sports", listOf("tennis")))
    val enabledSports: StateFlow<List<String>> = _enabledSports.asStateFlow()

    private val _selectedSport = MutableStateFlow(
        prefs.getString("default_sport", "tennis") ?: "tennis"
    )
    val selectedSport: StateFlow<String> = _selectedSport.asStateFlow()

    private val _defaultSport = MutableStateFlow(
        prefs.getString("default_sport", "tennis") ?: "tennis"
    )
    val defaultSport: StateFlow<String> = _defaultSport.asStateFlow()

    private val _scheduleFilter = MutableStateFlow(ScheduleFilter.ALL)
    val scheduleFilter: StateFlow<ScheduleFilter> = _scheduleFilter.asStateFlow()

    private val _searchQuery = MutableStateFlow("")
    val searchQuery: StateFlow<String> = _searchQuery.asStateFlow()

    private val _matches = MutableStateFlow<List<MatchItem>>(emptyList())
    val matches: StateFlow<List<MatchItem>> = _matches.asStateFlow()

    private val _loadingMatches = MutableStateFlow(false)
    val loadingMatches: StateFlow<Boolean> = _loadingMatches.asStateFlow()

    private val _matchesError = MutableStateFlow<String?>(null)
    val matchesError: StateFlow<String?> = _matchesError.asStateFlow()

    private val _tvChannels = MutableStateFlow<List<TvChannel>>(loadCachedTvChannels())
    val tvChannels: StateFlow<List<TvChannel>> = _tvChannels.asStateFlow()

    private val _loadingTv = MutableStateFlow(false)
    val loadingTv: StateFlow<Boolean> = _loadingTv.asStateFlow()

    private val _tvError = MutableStateFlow<String?>(null)
    val tvError: StateFlow<String?> = _tvError.asStateFlow()

    private val _tvSearch = MutableStateFlow("")
    val tvSearch: StateFlow<String> = _tvSearch.asStateFlow()

    private val _selectedTvCountry = MutableStateFlow("All")
    val selectedTvCountry: StateFlow<String> = _selectedTvCountry.asStateFlow()

    private val _favoriteTvIds = MutableStateFlow(loadStringList("favorite_tv_ids", emptyList()).toSet())
    val favoriteTvIds: StateFlow<Set<String>> = _favoriteTvIds.asStateFlow()

    private val _savedIds = MutableStateFlow(loadStringList("saved_ids", emptyList()).toSet())
    val savedIds: StateFlow<Set<String>> = _savedIds.asStateFlow()

    private val _pinnedMultiViewIds = MutableStateFlow(loadStringList("pinned_mv_ids", emptyList()))
    val pinnedMultiViewIds: StateFlow<List<String>> = _pinnedMultiViewIds.asStateFlow()

    private val _favoriteNames = MutableStateFlow(loadStringList("favorite_names", emptyList()))
    val favoriteNames: StateFlow<List<String>> = _favoriteNames.asStateFlow()

    private val _reminders = MutableStateFlow(loadReminders())
    val reminders: StateFlow<List<MatchReminder>> = _reminders.asStateFlow()

    private val _activeAlertBanner = MutableStateFlow<MatchReminder?>(null)
    val activeAlertBanner: StateFlow<MatchReminder?> = _activeAlertBanner.asStateFlow()

    private val _hasNotifPermission = MutableStateFlow(NativeActions.hasNotificationPermission(application))
    val hasNotifPermission: StateFlow<Boolean> = _hasNotifPermission.asStateFlow()

    private val _settings = MutableStateFlow(loadSettings())
    val settings: StateFlow<AppSettings> = _settings.asStateFlow()

    private val _playerSession = MutableStateFlow<PlayerSession?>(null)
    val playerSession: StateFlow<PlayerSession?> = _playerSession.asStateFlow()

    private val _activeMatchDetail = MutableStateFlow<MatchDetail?>(null)
    val activeMatchDetail: StateFlow<MatchDetail?> = _activeMatchDetail.asStateFlow()

    private val _loadingDetail = MutableStateFlow(false)
    val loadingDetail: StateFlow<Boolean> = _loadingDetail.asStateFlow()

    private val _lastSyncLabel = MutableStateFlow("")
    val lastSyncLabel: StateFlow<String> = _lastSyncLabel.asStateFlow()

    private val _privacyAccepted = MutableStateFlow(
        prefs.getBoolean("privacy_accepted_v1", false)
    )
    val privacyAccepted: StateFlow<Boolean> = _privacyAccepted.asStateFlow()

    fun acceptPrivacyPolicy() {
        prefs.edit().putBoolean("privacy_accepted_v1", true).apply()
        _privacyAccepted.value = true
    }

    private var syncJob: Job? = null
    private var detailPollJob: Job? = null
    private var reminderLoopJob: Job? = null

    private var tvFetchJob: Job? = null

    init {
        refreshMatches()
        viewModelScope.launch {
            delay(350L)
            refreshSportsCounts()
            refreshTvChannels()
        }
        restartAutoSyncLoop()
        startReminderWatcher()
    }

    fun refreshNotificationPermissionState() {
        _hasNotifPermission.value = NativeActions.hasNotificationPermission(getApplication())
    }

    fun setActiveTab(tab: AppTab) {
        _activeTab.value = tab
        if (tab == AppTab.TV && (_tvChannels.value.isEmpty() || _tvError.value != null)) {
            refreshTvChannels()
        }
    }

    fun setSelectedSport(sportId: String) {
        _selectedSport.value = sportId
        refreshMatches()
    }

    fun setScheduleFilter(filter: ScheduleFilter) {
        _scheduleFilter.value = filter
    }

    fun setSearchQuery(q: String) {
        _searchQuery.value = q
    }

    fun setTvSearch(q: String) {
        _tvSearch.value = q
    }

    fun setSelectedTvCountry(country: String) {
        _selectedTvCountry.value = country
    }

    fun toggleFavoriteTv(channelId: String) {
        val next = _favoriteTvIds.value.toMutableSet()
        if (next.contains(channelId)) next.remove(channelId) else next.add(channelId)
        _favoriteTvIds.value = next
        saveStringList("favorite_tv_ids", next.toList())
    }

    fun toggleMultiViewPin(matchId: String) {
        val next = _pinnedMultiViewIds.value.toMutableList()
        if (next.contains(matchId)) {
            next.remove(matchId)
        } else {
            next.add(0, matchId)
            if (next.size > 4) {
                next.subList(4, next.size).clear()
            }
            if (_settings.value.multiViewLimit == 0) {
                updateSettings { it.copy(multiViewLimit = 2) }
            }
        }
        _pinnedMultiViewIds.value = next
        saveStringList("pinned_mv_ids", next)
    }

    fun clearMultiViewPins() {
        _pinnedMultiViewIds.value = emptyList()
        saveStringList("pinned_mv_ids", emptyList())
    }

    fun refreshSportsCounts() {
        viewModelScope.launch {
            runCatching { repo.fetchSportsCounts() }.onSuccess { list ->
                if (list.isNotEmpty()) _sports.value = list
            }
        }
    }

    fun refreshMatches() {
        viewModelScope.launch {
            _loadingMatches.value = true
            _matchesError.value = null
            val scope = _selectedSport.value
            val enabled = _enabledSports.value
            runCatching {
                if (scope == "all") {
                    repo.fetchMatchesForSports(enabled)
                } else {
                    repo.fetchMatchesForSport(scope)
                }
            }.onSuccess { list ->
                _matches.value = list
                _lastSyncLabel.value = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date())
                checkRemindersNow(list)
            }.onFailure {
                _matchesError.value = "Unable to load live matches. Tap Retry."
            }
            _loadingMatches.value = false
        }
    }

    fun refreshTvChannels() {
        if (tvFetchJob?.isActive == true) return
        tvFetchJob = viewModelScope.launch {
            _loadingTv.value = true
            _tvError.value = null
            runCatching { repo.fetchTvChannels() }
                .onSuccess { list ->
                    if (list.isNotEmpty()) {
                        _tvChannels.value = list
                        saveCachedTvChannels(list)
                    }
                }
                .onFailure {
                    if (_tvChannels.value.isEmpty()) {
                        _tvError.value = "Unable to load Live TV channels."
                    }
                }
            _loadingTv.value = false
        }
    }

    fun toggleSportEnabled(sportId: String) {
        val current = _enabledSports.value.toMutableList()
        if (current.contains(sportId)) {
            if (current.size <= 1) return
            current.remove(sportId)
        } else {
            current.add(sportId)
        }
        _enabledSports.value = current
        saveStringList("enabled_sports", current)
        if (!current.contains(_defaultSport.value)) {
            setDefaultSport(current.first())
        }
        if (_selectedSport.value != "all" && !current.contains(_selectedSport.value)) {
            _selectedSport.value = current.first()
        }
        refreshMatches()
    }

    fun applySportsPreset(ids: List<String>, nextDefault: String) {
        val safeIds = ids.ifEmpty { listOf("tennis") }
        _enabledSports.value = safeIds
        saveStringList("enabled_sports", safeIds)
        val resolvedDefault = if (safeIds.contains(nextDefault)) nextDefault else safeIds.first()
        setDefaultSport(resolvedDefault)
        _selectedSport.value = resolvedDefault
        refreshMatches()
    }

    fun setDefaultSport(sportId: String) {
        _defaultSport.value = sportId
        prefs.edit().putString("default_sport", sportId).apply()
    }

    fun toggleSavedMatch(matchId: String) {
        val next = _savedIds.value.toMutableSet()
        if (next.contains(matchId)) next.remove(matchId) else next.add(matchId)
        _savedIds.value = next
        saveStringList("saved_ids", next.toList())
    }

    fun toggleFavoriteName(name: String) {
        val clean = name.trim()
        if (clean.length < 2) return
        val next = _favoriteNames.value.toMutableList()
        val existingIdx = next.indexOfFirst { it.equals(clean, ignoreCase = true) }
        if (existingIdx >= 0) next.removeAt(existingIdx) else next.add(0, clean)
        _favoriteNames.value = next
        saveStringList("favorite_names", next)
    }

    fun clearFavorites() {
        _favoriteNames.value = emptyList()
        saveStringList("favorite_names", emptyList())
    }

    fun toggleReminder(match: MatchItem) {
        val current = _reminders.value.toMutableList()
        val idx = current.indexOfFirst { it.matchId == match.id }
        if (idx >= 0) {
            current.removeAt(idx)
        } else {
            current.add(
                0,
                MatchReminder(
                    matchId = match.id,
                    title = match.title,
                    sportLabel = match.sportLabel,
                    startIso = match.startIso,
                    notified = false
                )
            )
        }
        _reminders.value = current
        saveReminders(current)
        checkRemindersNow(_matches.value)
    }

    fun removeReminder(matchId: String) {
        val next = _reminders.value.filterNot { it.matchId == matchId }
        _reminders.value = next
        saveReminders(next)
    }

    fun clearReminders() {
        _reminders.value = emptyList()
        saveReminders(emptyList())
    }

    fun dismissAlertBanner() {
        _activeAlertBanner.value = null
    }

    fun updateSettings(transform: (AppSettings) -> AppSettings) {
        val updated = transform(_settings.value)
        val syncChanged = updated.syncIntervalSec != _settings.value.syncIntervalSec
        _settings.value = updated
        saveSettings(updated)
        if (syncChanged) restartAutoSyncLoop()
    }

    fun resetSettings() {
        val def = AppSettings()
        _settings.value = def
        saveSettings(def)
        applySportsPreset(listOf("tennis"), "tennis")
        restartAutoSyncLoop()
    }

    fun openMatchPlayer(match: MatchItem) {
        _activeMatchDetail.value = null
        _playerSession.value = PlayerSession(
            isMatch = true,
            title = match.title,
            subtitle = "${match.sportLabel} • ${match.tournament}",
            matchId = match.id,
            sportId = match.sportId,
            initialMatch = match,
            servers = match.fallbackServers
        )
        startDetailPolling(match.id)
    }

    fun openTvPlayer(channel: TvChannel) {
        detailPollJob?.cancel()
        _activeMatchDetail.value = null
        _loadingDetail.value = false
        _playerSession.value = PlayerSession(
            isMatch = false,
            title = channel.name,
            subtitle = "${channel.category} • ${channel.country}",
            servers = listOf(
                StreamServer(
                    id = channel.id,
                    label = "Live Channel",
                    quality = "HD",
                    isHls = channel.isHls,
                    playbackUrl = channel.playbackUrl
                )
            )
        )
    }

    fun closePlayer() {
        detailPollJob?.cancel()
        _playerSession.value = null
        _activeMatchDetail.value = null
    }

    private fun startDetailPolling(matchId: String) {
        detailPollJob?.cancel()
        detailPollJob = viewModelScope.launch {
            _loadingDetail.value = true
            while (isActive) {
                runCatching { repo.fetchMatchDetail(matchId) }.onSuccess { detail ->
                    _activeMatchDetail.value = detail
                    _loadingDetail.value = false
                }.onFailure {
                    _loadingDetail.value = false
                }
                delay(15_000L)
            }
        }
    }

    private fun restartAutoSyncLoop() {
        syncJob?.cancel()
        val interval = _settings.value.syncIntervalSec
        if (interval <= 0) return
        syncJob = viewModelScope.launch {
            while (isActive) {
                delay(interval * 1000L)
                if (_activeTab.value == AppTab.MATCHES && _playerSession.value == null) {
                    refreshMatches()
                }
            }
        }
    }

    private fun startReminderWatcher() {
        reminderLoopJob?.cancel()
        reminderLoopJob = viewModelScope.launch {
            while (isActive) {
                delay(20_000L)
                checkRemindersNow(_matches.value)
            }
        }
    }

    private fun checkRemindersNow(currentMatches: List<MatchItem>) {
        if (!_settings.value.remindersEnabled || _reminders.value.isEmpty()) return
        val now = System.currentTimeMillis()
        val matchById = currentMatches.associateBy { it.id }
        var changed = false

        val updated = _reminders.value.map { rem ->
            if (rem.notified) {
                rem
            } else {
                val matchObj = matchById[rem.matchId]
                val isLive = matchObj?.status == MatchStatus.LIVE
                val startMs = parseUtcMillis(rem.startIso)
                val within5Min = startMs != null &&
                    (startMs - now) <= 5 * 60_000L &&
                    (now - startMs) <= 30 * 60_000L

                if (isLive || within5Min) {
                    changed = true
                    _activeAlertBanner.value = rem
                    NativeActions.showMatchAlertNotification(getApplication(), rem, isLive)
                    rem.copy(notified = true)
                } else {
                    rem
                }
            }
        }

        if (changed) {
            _reminders.value = updated
            saveReminders(updated)
        }
    }

    private fun parseUtcMillis(iso: String): Long? {
        if (iso.isBlank()) return null
        val patterns = listOf(
            "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'",
            "yyyy-MM-dd'T'HH:mm:ss'Z'",
            "yyyy-MM-dd'T'HH:mm:ssXXX"
        )
        for (p in patterns) {
            runCatching {
                val sdf = SimpleDateFormat(p, Locale.US)
                sdf.timeZone = TimeZone.getTimeZone("UTC")
                return sdf.parse(iso)?.time
            }
        }
        return null
    }

    private fun loadStringList(key: String, fallback: List<String>): List<String> {
        val raw = prefs.getString(key, null) ?: return fallback
        if (raw.isBlank()) return emptyList()
        return raw.split("||").filter { it.isNotBlank() }.ifEmpty { fallback }
    }

    private fun saveStringList(key: String, values: List<String>) {
        prefs.edit().putString(key, values.joinToString("||")).apply()
    }

    private fun loadReminders(): List<MatchReminder> {
        val raw = prefs.getString("reminders_json", null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            (0 until arr.length()).mapNotNull { idx ->
                val obj = arr.optJSONObject(idx) ?: return@mapNotNull null
                MatchReminder(
                    matchId = obj.optString("matchId"),
                    title = obj.optString("title"),
                    sportLabel = obj.optString("sportLabel"),
                    startIso = obj.optString("startIso"),
                    notified = obj.optBoolean("notified", false)
                ).takeIf { it.matchId.isNotBlank() && it.title.isNotBlank() }
            }
        }.getOrDefault(emptyList())
    }

    private fun saveReminders(items: List<MatchReminder>) {
        val arr = JSONArray()
        items.forEach { rem ->
            arr.put(
                JSONObject().apply {
                    put("matchId", rem.matchId)
                    put("title", rem.title)
                    put("sportLabel", rem.sportLabel)
                    put("startIso", rem.startIso)
                    put("notified", rem.notified)
                }
            )
        }
        prefs.edit().putString("reminders_json", arr.toString()).apply()
    }

    private fun loadCachedTvChannels(): List<TvChannel> {
        val raw = prefs.getString("tv_channels_cache_json", null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            (0 until arr.length()).mapNotNull { idx ->
                val obj = arr.optJSONObject(idx) ?: return@mapNotNull null
                val url = obj.optString("playbackUrl", "")
                if (url.isBlank()) return@mapNotNull null
                TvChannel(
                    id = obj.optString("id", "tv-$idx"),
                    name = obj.optString("name", "Channel"),
                    image = obj.optString("image", ""),
                    country = obj.optString("country", "International"),
                    category = obj.optString("category", "Sports"),
                    isHls = obj.optBoolean("isHls", false),
                    playbackUrl = url
                )
            }
        }.getOrDefault(emptyList())
    }

    private fun saveCachedTvChannels(channels: List<TvChannel>) {
        val arr = JSONArray()
        channels.take(500).forEach { ch ->
            arr.put(
                JSONObject().apply {
                    put("id", ch.id)
                    put("name", ch.name)
                    put("image", ch.image)
                    put("country", ch.country)
                    put("category", ch.category)
                    put("isHls", ch.isHls)
                    put("playbackUrl", ch.playbackUrl)
                }
            )
        }
        prefs.edit().putString("tv_channels_cache_json", arr.toString()).apply()
    }

    private fun loadSettings(): AppSettings {
        val qualityName = prefs.getString("preferred_quality", VideoQualityPreset.AUTO.name)
            ?: VideoQualityPreset.AUTO.name
        val quality = VideoQualityPreset.entries.find { it.name == qualityName }
            ?: VideoQualityPreset.AUTO

        return AppSettings(
            darkTheme = prefs.getBoolean("dark_theme", true),
            autoFailover = prefs.getBoolean("auto_failover", true),
            dataSaver = prefs.getBoolean("data_saver", false),
            audioOnly = prefs.getBoolean("audio_only", false),
            pipEnabled = prefs.getBoolean("pip_enabled", true),
            showScoreHud = prefs.getBoolean("show_score_hud", true),
            gestureControls = prefs.getBoolean("gesture_controls", true),
            remindersEnabled = prefs.getBoolean("reminders_enabled", true),
            heroAutoSlide = prefs.getBoolean("hero_auto_slide", true),
            preferredQuality = quality,
            multiViewLimit = prefs.getInt("multi_view_limit_v2", 0),
            tvMode = prefs.getBoolean("tv_mode", false),
            syncIntervalSec = prefs.getInt("sync_interval", 30)
        )
    }

    private fun saveSettings(s: AppSettings) {
        prefs.edit()
            .putBoolean("dark_theme", s.darkTheme)
            .putBoolean("auto_failover", s.autoFailover)
            .putBoolean("data_saver", s.dataSaver)
            .putBoolean("audio_only", s.audioOnly)
            .putBoolean("pip_enabled", s.pipEnabled)
            .putBoolean("show_score_hud", s.showScoreHud)
            .putBoolean("gesture_controls", s.gestureControls)
            .putBoolean("reminders_enabled", s.remindersEnabled)
            .putBoolean("hero_auto_slide", s.heroAutoSlide)
            .putString("preferred_quality", s.preferredQuality.name)
            .putInt("multi_view_limit_v2", s.multiViewLimit)
            .putBoolean("tv_mode", s.tvMode)
            .putInt("sync_interval", s.syncIntervalSec)
            .apply()
    }
}
