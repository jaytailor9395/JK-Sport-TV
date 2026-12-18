package com.jksporttv.nativeapp.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.jksporttv.nativeapp.data.PlaylistParser
import com.jksporttv.nativeapp.data.SportsRepository
import com.jksporttv.nativeapp.model.ALL_17_SPORTS
import com.jksporttv.nativeapp.model.AppSettings
import com.jksporttv.nativeapp.model.AppTab
import com.jksporttv.nativeapp.model.MatchDetail
import com.jksporttv.nativeapp.model.MatchItem
import com.jksporttv.nativeapp.model.MatchReminder
import com.jksporttv.nativeapp.model.MatchStatus
import com.jksporttv.nativeapp.model.OttChannel
import com.jksporttv.nativeapp.model.OttPlaylist
import com.jksporttv.nativeapp.model.PlayerSession
import com.jksporttv.nativeapp.model.PlaylistSourceType
import com.jksporttv.nativeapp.model.ScheduleFilter
import com.jksporttv.nativeapp.model.SportCategory
import com.jksporttv.nativeapp.model.StreamServer
import com.jksporttv.nativeapp.model.VideoQualityPreset
import com.jksporttv.nativeapp.notifications.NativeActions
import com.jksporttv.nativeapp.security.SecurityGuard
import com.jksporttv.nativeapp.security.SecurityVault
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

    val repo = SportsRepository(application)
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

    // OTT Navigator Playlists State
    private val _playlists = MutableStateFlow<List<OttPlaylist>>(loadPlaylists())
    val playlists: StateFlow<List<OttPlaylist>> = _playlists.asStateFlow()

    private val _activePlaylistId = MutableStateFlow(
        prefs.getString("active_playlist_id", _playlists.value.firstOrNull()?.id ?: "")
            ?: ""
    )
    val activePlaylistId: StateFlow<String> = _activePlaylistId.asStateFlow()

    private val _loadingPlaylist = MutableStateFlow(false)
    val loadingPlaylist: StateFlow<Boolean> = _loadingPlaylist.asStateFlow()

    private val _playlistError = MutableStateFlow<String?>(null)
    val playlistError: StateFlow<String?> = _playlistError.asStateFlow()

    private val _playlistSearch = MutableStateFlow("")
    val playlistSearch: StateFlow<String> = _playlistSearch.asStateFlow()

    private val _selectedPlaylistGroup = MutableStateFlow("All")
    val selectedPlaylistGroup: StateFlow<String> = _selectedPlaylistGroup.asStateFlow()

    private val _favoriteChannelIds = MutableStateFlow(loadStringList("favorite_ott_ids", emptyList()).toSet())
    val favoriteChannelIds: StateFlow<Set<String>> = _favoriteChannelIds.asStateFlow()

    private val _recentChannelIds = MutableStateFlow(loadStringList("recent_ott_ids", emptyList()))
    val recentChannelIds: StateFlow<List<String>> = _recentChannelIds.asStateFlow()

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

    // App Biometric + Salted SHA-256 PIN Lock State
    private val _hasPinLock = MutableStateFlow(
        !prefs.getString("pin_hash_sha256", null).isNullOrBlank()
    )
    val hasPinLock: StateFlow<Boolean> = _hasPinLock.asStateFlow()

    private val _isVaultLocked = MutableStateFlow(
        _settings.value.fingerprintLockEnabled || _hasPinLock.value
    )
    val isVaultLocked: StateFlow<Boolean> = _isVaultLocked.asStateFlow()

    private val _pinLockError = MutableStateFlow<String?>(null)
    val pinLockError: StateFlow<String?> = _pinLockError.asStateFlow()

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
    private var backgroundEnteredAtMs: Long = 0L

    init {
        refreshMatches()
        viewModelScope.launch {
            delay(350L)
            refreshSportsCounts()
        }
        restartAutoSyncLoop()
        startReminderWatcher()
    }

    fun refreshNotificationPermissionState() {
        _hasNotifPermission.value = NativeActions.hasNotificationPermission(getApplication())
    }

    fun setActiveTab(tab: AppTab) {
        _activeTab.value = tab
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

    fun setPlaylistSearch(q: String) {
        _playlistSearch.value = q
    }

    fun setSelectedPlaylistGroup(group: String) {
        _selectedPlaylistGroup.value = group
    }

    fun selectPlaylist(playlistId: String) {
        _activePlaylistId.value = playlistId
        _selectedPlaylistGroup.value = "All"
        prefs.edit().putString("active_playlist_id", playlistId).apply()
    }

    fun toggleFavoriteChannel(channelId: String) {
        val next = _favoriteChannelIds.value.toMutableSet()
        if (next.contains(channelId)) next.remove(channelId) else next.add(channelId)
        _favoriteChannelIds.value = next
        saveStringList("favorite_ott_ids", next.toList())
    }

    fun importM3uUrl(name: String, url: String, onDone: (Boolean, String?) -> Unit) {
        viewModelScope.launch {
            _loadingPlaylist.value = true
            _playlistError.value = null
            val plId = "m3u_${System.currentTimeMillis()}"
            runCatching { repo.importM3uPlaylist(url, plId) }
                .onSuccess { channels ->
                    val playlist = OttPlaylist(
                        id = plId,
                        name = name.trim().ifBlank { "M3U Playlist" },
                        sourceType = PlaylistSourceType.M3U_URL,
                        sourceLabel = "Encrypted Link Import",
                        serverInfo = "${channels.size} Channels",
                        channels = channels
                    )
                    upsertPlaylist(playlist)
                    _loadingPlaylist.value = false
                    onDone(true, null)
                }
                .onFailure { err ->
                    _loadingPlaylist.value = false
                    onDone(false, err.message ?: "Failed to load M3U URL")
                }
        }
    }

    fun importXtream(
        name: String,
        serverUrl: String,
        username: String,
        password: String,
        onDone: (Boolean, String?) -> Unit
    ) {
        viewModelScope.launch {
            _loadingPlaylist.value = true
            _playlistError.value = null
            val plId = "xt_${System.currentTimeMillis()}"
            runCatching { repo.importXtreamPlaylist(serverUrl, username, password, plId) }
                .onSuccess { res ->
                    val playlist = OttPlaylist(
                        id = plId,
                        name = name.trim().ifBlank { res.playlistName },
                        sourceType = PlaylistSourceType.XTREAM,
                        sourceLabel = "Xtream Encrypted Portal",
                        serverInfo = res.serverInfo,
                        channels = res.channels
                    )
                    upsertPlaylist(playlist)
                    _loadingPlaylist.value = false
                    onDone(true, null)
                }
                .onFailure { err ->
                    _loadingPlaylist.value = false
                    onDone(false, err.message ?: "Xtream login failed")
                }
        }
    }

    fun importLocalM3uText(name: String, rawText: String, onDone: (Boolean, String?) -> Unit) {
        val plId = "loc_${System.currentTimeMillis()}"
        val channels = PlaylistParser.parseM3u(rawText, plId)
        if (channels.isEmpty()) {
            onDone(false, "No valid http/https stream links found inside M3U text or file.")
            return
        }
        val playlist = OttPlaylist(
            id = plId,
            name = name.trim().ifBlank { "Local Playlist" },
            sourceType = PlaylistSourceType.LOCAL,
            sourceLabel = "Local File / Text",
            serverInfo = "${channels.size} Channels",
            channels = channels
        )
        upsertPlaylist(playlist)
        onDone(true, null)
    }

    fun deletePlaylist(playlistId: String) {
        val remaining = _playlists.value.filterNot { it.id == playlistId }
        _playlists.value = remaining
        savePlaylists(remaining)
        if (_activePlaylistId.value == playlistId) {
            val fallbackId = remaining.firstOrNull()?.id ?: ""
            _activePlaylistId.value = fallbackId
            _selectedPlaylistGroup.value = "All"
            prefs.edit().putString("active_playlist_id", fallbackId).apply()
        }
    }

    private fun upsertPlaylist(playlist: OttPlaylist) {
        val current = _playlists.value.toMutableList()
        val idx = current.indexOfFirst { it.id == playlist.id }
        if (idx >= 0) current[idx] = playlist else current.add(0, playlist)
        _playlists.value = current
        savePlaylists(current)
        selectPlaylist(playlist.id)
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
            val allowFallback = !_settings.value.e2eeStrictMode
            runCatching { repo.fetchSportsCounts(allowFallback) }.onSuccess { list ->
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
            val allowFallback = !_settings.value.e2eeStrictMode
            runCatching {
                if (scope == "all") {
                    repo.fetchMatchesForSports(enabled, allowFallback)
                } else {
                    repo.fetchMatchesForSport(scope, allowFallback)
                }
            }.onSuccess { list ->
                _matches.value = list
                _lastSyncLabel.value = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date())
                checkRemindersNow(list)
            }.onFailure {
                _matchesError.value = "Unable to load live matches via encrypted tunnel. Tap Retry."
            }
            _loadingMatches.value = false
        }
    }

    fun setupSecurityPin(pin: String, enableBiometric: Boolean): Boolean {
        val clean = pin.filter { it.isDigit() }
        if (clean.length !in 4..6) return false
        val salt = SecurityVault.generateSaltHex()
        val digest = SecurityVault.derivePinDigestHex(clean, salt)
        prefs.edit()
            .putString("pin_salt_hex", salt)
            .putString("pin_hash_sha256", digest)
            .apply()
        _hasPinLock.value = true
        _pinLockError.value = null
        updateSettings { it.copy(fingerprintLockEnabled = enableBiometric) }
        return true
    }

    fun removeSecurityLock() {
        prefs.edit()
            .remove("pin_salt_hex")
            .remove("pin_hash_sha256")
            .apply()
        _hasPinLock.value = false
        _isVaultLocked.value = false
        _pinLockError.value = null
        updateSettings { it.copy(fingerprintLockEnabled = false) }
    }

    fun verifyPinAndUnlock(pin: String): Boolean {
        val salt = prefs.getString("pin_salt_hex", "").orEmpty()
        val expected = prefs.getString("pin_hash_sha256", "").orEmpty()
        return if (SecurityVault.verifySaltedPin(pin, salt, expected)) {
            _isVaultLocked.value = false
            _pinLockError.value = null
            true
        } else {
            _pinLockError.value = "Incorrect PIN. Try again."
            false
        }
    }

    fun unlockViaBiometric() {
        _isVaultLocked.value = false
        _pinLockError.value = null
    }

    fun clearPinLockError() {
        _pinLockError.value = null
    }

    fun lockVaultNow() {
        if (_settings.value.fingerprintLockEnabled || _hasPinLock.value) {
            _isVaultLocked.value = true
            _pinLockError.value = null
        }
    }

    fun onAppMovedToBackground() {
        backgroundEnteredAtMs = System.currentTimeMillis()
    }

    fun onAppReturnedFromBackground() {
        if (backgroundEnteredAtMs == 0L) return
        val elapsedMs = System.currentTimeMillis() - backgroundEnteredAtMs
        backgroundEnteredAtMs = 0L
        val lockConfigured = _settings.value.fingerprintLockEnabled || _hasPinLock.value
        val thresholdMs = _settings.value.lockTimeoutSec * 1000L
        if (lockConfigured && elapsedMs >= thresholdMs) {
            _isVaultLocked.value = true
            _pinLockError.value = null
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
            subtitle = "${match.sportLabel} · ${match.tournament}",
            matchId = match.id,
            sportId = match.sportId,
            initialMatch = match,
            servers = match.fallbackServers
        )
        startDetailPolling(match.id)
    }

    fun openOttChannel(channel: OttChannel) {
        detailPollJob?.cancel()
        _activeMatchDetail.value = null
        _loadingDetail.value = false

        val rec = listOf(channel.id) + _recentChannelIds.value.filterNot { it == channel.id }.take(19)
        _recentChannelIds.value = rec
        saveStringList("recent_ott_ids", rec)

        _playerSession.value = PlayerSession(
            isMatch = false,
            title = channel.name,
            subtitle = "${channel.group}${if (channel.country.isNotBlank()) " · ${channel.country}" else ""}",
            servers = listOf(
                StreamServer(
                    id = channel.id,
                    label = "JK TV Player",
                    quality = when {
                        channel.isDash -> "DASH"
                        channel.isHls -> "HLS"
                        else -> "TV"
                    },
                    isHls = channel.isHls,
                    playbackUrl = channel.streamUrl,
                    isDash = channel.isDash,
                    licenseUrl = channel.licenseUrl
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
                val allowFallback = !_settings.value.e2eeStrictMode
                runCatching { repo.fetchMatchDetail(matchId, allowFallback) }.onSuccess { detail ->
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
                if (_activeTab.value == AppTab.MATCHES && _playerSession.value == null && !_isVaultLocked.value) {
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

    private fun loadPlaylists(): List<OttPlaylist> {
        val raw = prefs.getString("ott_playlists_json_v1", null) ?: return emptyList()
        return runCatching {
            val arr = JSONArray(raw)
            (0 until arr.length()).mapNotNull { idx ->
                val pObj = arr.optJSONObject(idx) ?: return@mapNotNull null
                val plId = pObj.optString("id", "pl-$idx")
                val srcName = pObj.optString("sourceType", PlaylistSourceType.M3U_URL.name)
                val srcType = PlaylistSourceType.entries.find { it.name == srcName } ?: PlaylistSourceType.M3U_URL
                if (plId == "starter-sports" || plId == "starter-sports-pack" || srcType == PlaylistSourceType.STARTER) {
                    return@mapNotNull null
                }
                val chArr = pObj.optJSONArray("channels") ?: JSONArray()
                val channels = (0 until chArr.length()).mapNotNull { cIdx ->
                    val cObj = chArr.optJSONObject(cIdx) ?: return@mapNotNull null
                    val streamUrl = SecurityVault.resolveUrl(cObj.optString("streamUrl", ""))
                    if (!SecurityGuard.isSafeStreamUrl(streamUrl)) return@mapNotNull null
                    OttChannel(
                        id = cObj.optString("id", "${plId}_ch_$cIdx"),
                        number = cObj.optInt("number", cIdx + 1),
                        name = cObj.optString("name", "Channel ${cIdx + 1}"),
                        group = cObj.optString("group", "General"),
                        logo = SecurityVault.resolveUrl(cObj.optString("logo", "")),
                        tvgId = cObj.optString("tvgId", ""),
                        country = cObj.optString("country", ""),
                        streamUrl = streamUrl,
                        isHls = cObj.optBoolean("isHls", true),
                        playlistId = plId
                    )
                }
                OttPlaylist(
                    id = plId,
                    name = pObj.optString("name", "Playlist ${idx + 1}"),
                    sourceType = srcType,
                    sourceLabel = pObj.optString("sourceLabel", srcType.label),
                    serverInfo = pObj.optString("serverInfo", "${channels.size} Channels"),
                    addedAt = pObj.optLong("addedAt", System.currentTimeMillis()),
                    channels = channels
                )
            }
        }.getOrDefault(emptyList())
    }

    private fun savePlaylists(playlists: List<OttPlaylist>) {
        val arr = JSONArray()
        playlists.take(15).forEach { pl ->
            val chArr = JSONArray()
            pl.channels.take(6000).forEach { ch ->
                chArr.put(
                    JSONObject().apply {
                        put("id", ch.id)
                        put("number", ch.number)
                        put("name", ch.name)
                        put("group", ch.group)
                        put("logo", ch.logo)
                        put("tvgId", ch.tvgId)
                        put("country", ch.country)
                        put("streamUrl", ch.streamUrl)
                        put("isHls", ch.isHls)
                    }
                )
            }
            arr.put(
                JSONObject().apply {
                    put("id", pl.id)
                    put("name", pl.name)
                    put("sourceType", pl.sourceType.name)
                    put("sourceLabel", pl.sourceLabel)
                    put("serverInfo", pl.serverInfo)
                    put("addedAt", pl.addedAt)
                    put("channels", chArr)
                }
            )
        }
        prefs.edit().putString("ott_playlists_json_v1", arr.toString()).apply()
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
            syncIntervalSec = prefs.getInt("sync_interval", 30),
            fingerprintLockEnabled = prefs.getBoolean("fingerprint_lock_enabled", false),
            screenShieldEnabled = prefs.getBoolean("screen_shield_enabled", true),
            e2eeStrictMode = prefs.getBoolean("e2ee_strict_mode", true),
            lockTimeoutSec = prefs.getInt("lock_timeout_sec", 0)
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
            .putBoolean("fingerprint_lock_enabled", s.fingerprintLockEnabled)
            .putBoolean("screen_shield_enabled", s.screenShieldEnabled)
            .putBoolean("e2ee_strict_mode", s.e2eeStrictMode)
            .putInt("lock_timeout_sec", s.lockTimeoutSec)
            .apply()
    }
}
