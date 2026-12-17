package com.jksporttv.nativeapp.ui

import android.app.Activity
import android.content.Intent
import android.speech.RecognizerIntent
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.BookmarkBorder
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ExpandLess
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.GridView
import androidx.compose.material.icons.rounded.LiveTv
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.NotificationsNone
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.SportsTennis
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material.icons.rounded.StarBorder
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.jksporttv.nativeapp.BuildConfig
import com.jksporttv.nativeapp.data.SportsRepository
import com.jksporttv.nativeapp.model.AppSettings
import com.jksporttv.nativeapp.model.AppTab
import com.jksporttv.nativeapp.model.MatchItem
import com.jksporttv.nativeapp.model.MatchReminder
import com.jksporttv.nativeapp.model.MatchStatus
import com.jksporttv.nativeapp.model.ScheduleFilter
import com.jksporttv.nativeapp.model.SettingsSubTab
import com.jksporttv.nativeapp.model.SportCategory
import com.jksporttv.nativeapp.model.TvChannel
import com.jksporttv.nativeapp.model.VideoQualityPreset
import com.jksporttv.nativeapp.notifications.NativeActions
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import java.util.TimeZone

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun JKSportAppRoot(
    viewModel: MainViewModel,
    inPipMode: Boolean,
    isLandscapeFullscreen: Boolean,
    onToggleLandscape: (Boolean) -> Unit,
    onEnterPip: () -> Unit,
    onRequestNotificationPermission: () -> Unit
) {
    val activeTab by viewModel.activeTab.collectAsState()
    val sports by viewModel.sports.collectAsState()
    val enabledSports by viewModel.enabledSports.collectAsState()
    val selectedSport by viewModel.selectedSport.collectAsState()
    val defaultSport by viewModel.defaultSport.collectAsState()
    val scheduleFilter by viewModel.scheduleFilter.collectAsState()
    val searchQuery by viewModel.searchQuery.collectAsState()
    val matches by viewModel.matches.collectAsState()
    val loadingMatches by viewModel.loadingMatches.collectAsState()
    val matchesError by viewModel.matchesError.collectAsState()
    val tvChannels by viewModel.tvChannels.collectAsState()
    val loadingTv by viewModel.loadingTv.collectAsState()
    val tvError by viewModel.tvError.collectAsState()
    val tvSearch by viewModel.tvSearch.collectAsState()
    val selectedTvCountry by viewModel.selectedTvCountry.collectAsState()
    val favoriteTvIds by viewModel.favoriteTvIds.collectAsState()
    val savedIds by viewModel.savedIds.collectAsState()
    val pinnedMultiViewIds by viewModel.pinnedMultiViewIds.collectAsState()
    val favoriteNames by viewModel.favoriteNames.collectAsState()
    val reminders by viewModel.reminders.collectAsState()
    val activeAlertBanner by viewModel.activeAlertBanner.collectAsState()
    val hasNotifPermission by viewModel.hasNotifPermission.collectAsState()
    val settings by viewModel.settings.collectAsState()
    val playerSession by viewModel.playerSession.collectAsState()
    val activeMatchDetail by viewModel.activeMatchDetail.collectAsState()
    val loadingDetail by viewModel.loadingDetail.collectAsState()
    val lastSyncLabel by viewModel.lastSyncLabel.collectAsState()
    var showSplash by rememberSaveable { mutableStateOf(true) }

    JKSportTheme(darkTheme = settings.darkTheme) {
        if (showSplash) {
            JkSplashScreen(onFinished = { showSplash = false })
            return@JKSportTheme
        }

        val activeSession = playerSession
        if (activeSession != null) {
            PlayerScreen(
                session = activeSession,
                detail = activeMatchDetail,
                loadingDetail = loadingDetail,
                settings = settings,
                inPipMode = inPipMode,
                isLandscapeFullscreen = isLandscapeFullscreen,
                onToggleLandscape = onToggleLandscape,
                onSelectQuality = { preset ->
                    viewModel.updateSettings { it.copy(preferredQuality = preset) }
                },
                onToggleAudioOnly = {
                    viewModel.updateSettings { it.copy(audioOnly = !it.audioOnly) }
                },
                onToggleScoreHud = {
                    viewModel.updateSettings { it.copy(showScoreHud = !it.showScoreHud) }
                },
                onEnterPip = onEnterPip,
                onRetry = {
                    val m = activeSession.initialMatch
                    if (m != null) viewModel.openMatchPlayer(m)
                },
                onClose = { viewModel.closePlayer() }
            )
            return@JKSportTheme
        }

        Scaffold(
            containerColor = MaterialTheme.colorScheme.background,
            contentWindowInsets = WindowInsets.safeDrawing,
            topBar = {
                Column {
                    TopAppBar(
                        colors = TopAppBarDefaults.topAppBarColors(
                            containerColor = MaterialTheme.colorScheme.surface,
                            titleContentColor = MaterialTheme.colorScheme.onSurface
                        ),
                        title = {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                JkPlayTriangleLogo(
                                    modifier = Modifier.size(36.dp),
                                    showFrame = true
                                )
                                Spacer(modifier = Modifier.width(10.dp))
                                Column {
                                    Text("JK Sport TV", fontWeight = FontWeight.Bold, fontSize = 18.sp)
                                    val liveTotal = matches.count { it.status == MatchStatus.LIVE }
                                    Text(
                                        text = if (lastSyncLabel.isNotBlank()) "$liveTotal Live · Synced $lastSyncLabel" else "$liveTotal Live Now",
                                        color = BrandCyan,
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.SemiBold
                                    )
                                }
                            }
                        },
                        actions = {
                            IconButton(onClick = {
                                when (activeTab) {
                                    AppTab.TV -> viewModel.refreshTvChannels()
                                    else -> {
                                        viewModel.refreshMatches()
                                        viewModel.refreshSportsCounts()
                                    }
                                }
                            }) {
                                Icon(Icons.Rounded.Refresh, contentDescription = "Refresh")
                            }
                        }
                    )
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(2.dp)
                            .background(
                                Brush.horizontalGradient(
                                    listOf(BrandCyan, BrandBlue, BrandRed, BrandGold, BrandGreen)
                                )
                            )
                    )
                }
            },
            bottomBar = {
                NavigationBar(
                    containerColor = if (settings.darkTheme) Color(0xFF091022) else MaterialTheme.colorScheme.surface,
                    tonalElevation = 8.dp
                ) {
                    AppTab.entries.forEach { tab ->
                        val selected = activeTab == tab
                        val icon = when (tab) {
                            AppTab.MATCHES -> Icons.Rounded.SportsTennis
                            AppTab.TV -> Icons.Rounded.LiveTv
                            AppTab.SAVED -> Icons.Rounded.Bookmark
                            AppTab.SETTINGS -> Icons.Rounded.Settings
                        }
                        NavigationBarItem(
                            selected = selected,
                            onClick = { viewModel.setActiveTab(tab) },
                            icon = { Icon(icon, contentDescription = tab.label) },
                            label = {
                                Text(
                                    text = tab.label,
                                    fontSize = 11.sp,
                                    fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                                    maxLines = 1
                                )
                            },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = BrandCyan,
                                selectedTextColor = BrandCyan,
                                indicatorColor = BrandCyan.copy(alpha = 0.16f),
                                unselectedIconColor = MaterialTheme.colorScheme.onSurfaceVariant,
                                unselectedTextColor = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        )
                    }
                }
            }
        ) { innerPadding ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                val alert = activeAlertBanner
                if (alert != null) {
                    Card(
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 6.dp)
                            .border(1.dp, EmeraldAccent, RoundedCornerShape(14.dp))
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                                Icon(Icons.Rounded.NotificationsActive, contentDescription = null, tint = EmeraldAccent, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(8.dp))
                                Column {
                                    Text(
                                        text = "Match Alert: ${alert.title}",
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 12.sp,
                                        color = MaterialTheme.colorScheme.onSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "${alert.sportLabel} · Ready to watch",
                                        fontSize = 10.sp,
                                        color = EmeraldAccent
                                    )
                                }
                            }
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                                Surface(
                                    color = EmeraldAccent,
                                    shape = RoundedCornerShape(8.dp),
                                    modifier = Modifier.clickable {
                                        val m = matches.find { it.id == alert.matchId }
                                        if (m != null) viewModel.openMatchPlayer(m)
                                        viewModel.dismissAlertBanner()
                                    }
                                ) {
                                    Text(
                                        text = "Watch",
                                        color = OnAccentDark,
                                        fontWeight = FontWeight.Bold,
                                        fontSize = 11.sp,
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp)
                                    )
                                }
                                IconButton(
                                    onClick = viewModel::dismissAlertBanner,
                                    modifier = Modifier.size(28.dp)
                                ) {
                                    Icon(Icons.Rounded.Close, contentDescription = "Dismiss", modifier = Modifier.size(16.dp))
                                }
                            }
                        }
                    }
                }

                Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                    when (activeTab) {
                        AppTab.MATCHES -> MatchesTabScreen(
                            sports = sports.filter { enabledSports.contains(it.id) },
                            selectedSport = selectedSport,
                            scheduleFilter = scheduleFilter,
                            searchQuery = searchQuery,
                            matches = matches,
                            loading = loadingMatches,
                            error = matchesError,
                            savedIds = savedIds,
                            pinnedMultiViewIds = pinnedMultiViewIds,
                            reminderIds = reminders.map { it.matchId }.toSet(),
                            favoriteNames = favoriteNames,
                            settings = settings,
                            repo = viewModel.repo,
                            onSelectSport = viewModel::setSelectedSport,
                            onSelectFilter = viewModel::setScheduleFilter,
                            onSearchChange = viewModel::setSearchQuery,
                            onRetry = viewModel::refreshMatches,
                            onToggleSaved = viewModel::toggleSavedMatch,
                            onToggleReminder = viewModel::toggleReminder,
                            onToggleMultiViewPin = viewModel::toggleMultiViewPin,
                            onChangeMultiViewLimit = { limit ->
                                viewModel.updateSettings { it.copy(multiViewLimit = limit) }
                            },
                            onClearMultiViewPins = viewModel::clearMultiViewPins,
                            onOpenMatch = viewModel::openMatchPlayer,
                            onOpenSettings = { viewModel.setActiveTab(AppTab.SETTINGS) }
                        )

                        AppTab.TV -> LiveTvTabScreen(
                            channels = tvChannels,
                            loading = loadingTv,
                            error = tvError,
                            search = tvSearch,
                            selectedCountry = selectedTvCountry,
                            favoriteTvIds = favoriteTvIds,
                            onSearchChange = viewModel::setTvSearch,
                            onSelectCountry = viewModel::setSelectedTvCountry,
                            onToggleFavoriteTv = viewModel::toggleFavoriteTv,
                            onRetry = viewModel::refreshTvChannels,
                            onOpenChannel = viewModel::openTvPlayer
                        )

                        AppTab.SAVED -> SavedTabScreen(
                            matches = matches.filter { savedIds.contains(it.id) },
                            favoriteNames = favoriteNames,
                            reminders = reminders,
                            favoriteChannels = tvChannels.filter { favoriteTvIds.contains(it.id) },
                            onOpenMatch = viewModel::openMatchPlayer,
                            onOpenChannel = viewModel::openTvPlayer,
                            onRemoveSaved = viewModel::toggleSavedMatch,
                            onRemoveFavorite = viewModel::toggleFavoriteName,
                            onRemoveReminder = viewModel::removeReminder,
                            onBrowseMatches = { viewModel.setActiveTab(AppTab.MATCHES) }
                        )

                        AppTab.SETTINGS -> SettingsTabScreen(
                            settings = settings,
                            sports = sports,
                            enabledSports = enabledSports,
                            defaultSport = defaultSport,
                            favoriteNames = favoriteNames,
                            reminders = reminders,
                            hasNotifPermission = hasNotifPermission,
                            onUpdateSettings = viewModel::updateSettings,
                            onResetDefaults = viewModel::resetSettings,
                            onToggleSport = viewModel::toggleSportEnabled,
                            onApplyPreset = viewModel::applySportsPreset,
                            onChangeDefaultSport = viewModel::setDefaultSport,
                            onToggleFavorite = viewModel::toggleFavoriteName,
                            onClearFavorites = viewModel::clearFavorites,
                            onRemoveReminder = viewModel::removeReminder,
                            onClearReminders = viewModel::clearReminders,
                            onRequestNotifPermission = onRequestNotificationPermission,
                            onViewMatches = { viewModel.setActiveTab(AppTab.MATCHES) }
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun rememberVoiceInputLauncher(onResultText: (String) -> Unit): () -> Unit {
    val context = LocalContext.current
    val launcher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { res ->
        if (res.resultCode == Activity.RESULT_OK) {
            val list = res.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
            val spoken = list?.firstOrNull()?.trim()
            if (!spoken.isNullOrEmpty()) {
                onResultText(spoken)
            }
        }
    }
    return {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak team, player, league or TV channel")
        }
        runCatching {
            launcher.launch(intent)
        }.onFailure {
            Toast.makeText(context, "Voice search unavailable on this device", Toast.LENGTH_SHORT).show()
        }
    }
}

@Composable
private fun MatchesTabScreen(
    sports: List<SportCategory>,
    selectedSport: String,
    scheduleFilter: ScheduleFilter,
    searchQuery: String,
    matches: List<MatchItem>,
    loading: Boolean,
    error: String?,
    savedIds: Set<String>,
    pinnedMultiViewIds: List<String>,
    reminderIds: Set<String>,
    favoriteNames: List<String>,
    settings: AppSettings,
    repo: SportsRepository,
    onSelectSport: (String) -> Unit,
    onSelectFilter: (ScheduleFilter) -> Unit,
    onSearchChange: (String) -> Unit,
    onRetry: () -> Unit,
    onToggleSaved: (String) -> Unit,
    onToggleReminder: (MatchItem) -> Unit,
    onToggleMultiViewPin: (String) -> Unit,
    onChangeMultiViewLimit: (Int) -> Unit,
    onClearMultiViewPins: () -> Unit,
    onOpenMatch: (MatchItem) -> Unit,
    onOpenSettings: () -> Unit
) {
    val launchVoiceSearch = rememberVoiceInputLauncher(onSearchChange)

    val filtered = remember(matches, scheduleFilter, searchQuery) {
        val q = searchQuery.trim().lowercase()
        matches.filter { m ->
            val dateOk = when (scheduleFilter) {
                ScheduleFilter.ALL -> true
                ScheduleFilter.LIVE -> m.status == MatchStatus.LIVE
                ScheduleFilter.TODAY -> isSameDayOffset(m.startIso, 0)
                ScheduleFilter.TOMORROW -> isSameDayOffset(m.startIso, 1)
            }
            val qOk = q.isEmpty() ||
                m.title.lowercase().contains(q) ||
                m.tournament.lowercase().contains(q) ||
                m.sportLabel.lowercase().contains(q)
            dateOk && qOk
        }
    }

    val quickPicks = remember(matches, favoriteNames) {
        val out = LinkedHashSet<String>()
        favoriteNames.take(3).forEach { out.add(it) }
        matches.filter { it.status == MatchStatus.LIVE }.forEach { m ->
            if (out.size < 6 && m.tournament.length in 3..26) {
                out.add(m.tournament)
            }
        }
        out.take(6)
    }

    val liveMatchesAll = remember(matches) {
        matches.filter { it.status == MatchStatus.LIVE }
    }

    val multiViewMatches = remember(settings.multiViewLimit, liveMatchesAll, pinnedMultiViewIds, scheduleFilter) {
        if (settings.multiViewLimit <= 0 || scheduleFilter == ScheduleFilter.TOMORROW) {
            emptyList()
        } else if (pinnedMultiViewIds.isNotEmpty()) {
            val map = liveMatchesAll.associateBy { it.id }
            val pinned = pinnedMultiViewIds.mapNotNull { map[it] }.take(4)
            pinned.ifEmpty { liveMatchesAll.take(settings.multiViewLimit) }
        } else {
            liveMatchesAll.take(settings.multiViewLimit)
        }
    }

    val suggested = remember(filtered, favoriteNames, savedIds) {
        val majorRegex = Regex("grand slam|atp|wta|wimbledon|us open|ipl|icc|world cup|t20|premier league|champions league|nba|ufc", RegexOption.IGNORE_CASE)
        filtered
            .filter { it.status != MatchStatus.ENDED }
            .map { m ->
                val isFav = favoriteNames.any { m.title.contains(it, ignoreCase = true) }
                val isMajor = majorRegex.containsMatchIn("${m.tournament} ${m.title}")
                val isSaved = savedIds.contains(m.id)
                val reason = when {
                    isFav -> "Favorite"
                    isSaved -> "Saved Pick"
                    isMajor && m.status == MatchStatus.LIVE -> "Big Live Match"
                    m.status == MatchStatus.LIVE -> "Live Now"
                    isMajor -> "Top Event"
                    else -> "Top Pick"
                }
                val score = (if (isFav) 120 else 0) +
                    (if (isSaved) 80 else 0) +
                    (if (m.status == MatchStatus.LIVE) 65 else 20) +
                    (if (isMajor) 40 else 0)
                Triple(m, reason, score)
            }
            .sortedByDescending { it.third }
            .take(8)
    }

    val tournamentGroups = remember(filtered) {
        filtered.groupBy { "${it.sportLabel} · ${it.tournament}" }
            .entries
            .sortedWith(compareByDescending<Map.Entry<String, List<MatchItem>>> { entry ->
                entry.value.any { it.status == MatchStatus.LIVE }
            }.thenByDescending { it.value.size })
            .map { it.key to it.value }
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Search Bar + Voice Search Mic
        item {
            OutlinedTextField(
                value = searchQuery,
                onValueChange = onSearchChange,
                singleLine = true,
                placeholder = { Text("Search players, teams, tournaments...", fontSize = 13.sp) },
                leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                trailingIcon = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (searchQuery.isNotEmpty()) {
                            IconButton(onClick = { onSearchChange("") }) {
                                Icon(Icons.Rounded.Close, contentDescription = "Clear")
                            }
                        }
                        IconButton(onClick = launchVoiceSearch) {
                            Icon(Icons.Rounded.Mic, contentDescription = "Voice Search", tint = EmeraldAccent)
                        }
                    }
                },
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )
        }

        // Smart Quick Picks Pills
        if (quickPicks.isNotEmpty()) {
            item {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    item {
                        Text(
                            text = "QUICK PICKS",
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold
                        )
                    }
                    items(quickPicks, key = { "qp-$it" }) { term ->
                        val active = searchQuery.equals(term, ignoreCase = true)
                        ChipPill(
                            label = term,
                            selected = active,
                            onClick = { onSearchChange(if (active) "" else term) }
                        )
                    }
                }
            }
        }

        if (sports.size > 1) {
            item {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    item {
                        ChipPill(
                            label = "All (${sports.sumOf { it.liveCount }})",
                            selected = selectedSport == "all",
                            onClick = { onSelectSport("all") }
                        )
                    }
                    items(sports, key = { it.id }) { sp ->
                        ChipPill(
                            label = if (sp.liveCount > 0) "${sp.label} (${sp.liveCount})" else sp.label,
                            selected = selectedSport == sp.id,
                            onClick = { onSelectSport(sp.id) }
                        )
                    }
                }
            }
        }

        // Schedule Filter + Native Multi-View Count Selector
        item {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    ScheduleFilter.entries.forEach { f ->
                        ChipPill(
                            label = f.label,
                            selected = scheduleFilter == f,
                            onClick = { onSelectFilter(f) }
                        )
                    }
                    Spacer(modifier = Modifier.width(4.dp))
                    ChipPill(
                        label = "+ Sports (${sports.size})",
                        selected = false,
                        onClick = onOpenSettings
                    )
                }

                if (liveMatchesAll.isNotEmpty()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "MULTI-VIEW",
                            color = EmeraldAccent,
                            fontSize = 10.sp,
                            fontWeight = FontWeight.ExtraBold
                        )
                        listOf(0 to "Off", 1 to "1 Live", 2 to "2 Live", 4 to "4 Live").forEach { (limit, label) ->
                            ChipPill(
                                label = label,
                                selected = settings.multiViewLimit == limit,
                                onClick = { onChangeMultiViewLimit(limit) }
                            )
                        }
                        if (pinnedMultiViewIds.isNotEmpty()) {
                            ChipPill(
                                label = "Auto Order",
                                selected = false,
                                onClick = onClearMultiViewPins
                            )
                        }
                    }
                }
            }
        }

        // Simultaneous Native Multi-View ExoPlayer Wall
        if (multiViewMatches.isNotEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "Live Multi-View (${multiViewMatches.size} / ${liveMatchesAll.size} Live)",
                        color = MaterialTheme.colorScheme.onSurface,
                        fontWeight = FontWeight.Bold,
                        fontSize = 16.sp
                    )
                    MultiViewWall(
                        matches = multiViewMatches,
                        repo = repo,
                        dataSaver = settings.dataSaver,
                        showHud = settings.showScoreHud,
                        isPinnedMode = pinnedMultiViewIds.isNotEmpty(),
                        onExpandMatch = onOpenMatch,
                        onUnpinMatch = onToggleMultiViewPin
                    )
                }
            }
        }

        // Pro Suggested Matches Strip
        if (suggested.isNotEmpty()) {
            item {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Suggested For You",
                            color = MaterialTheme.colorScheme.onSurface,
                            fontWeight = FontWeight.Bold,
                            fontSize = 16.sp
                        )
                        Text(
                            text = "Top ${suggested.size} Pro Picks",
                            color = EmeraldAccent,
                            fontWeight = FontWeight.Bold,
                            fontSize = 11.sp
                        )
                    }
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        items(suggested, key = { "sug-${it.first.id}" }) { (m, reason, _) ->
                            Card(
                                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                shape = RoundedCornerShape(16.dp),
                                modifier = Modifier
                                    .width(248.dp)
                                    .clickable { onOpenMatch(m) }
                            ) {
                                Column(
                                    modifier = Modifier.padding(12.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        horizontalArrangement = Arrangement.SpaceBetween,
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Surface(
                                            color = EmeraldAccent.copy(alpha = 0.18f),
                                            shape = RoundedCornerShape(6.dp)
                                        ) {
                                            Text(
                                                text = reason.uppercase(),
                                                color = EmeraldAccent,
                                                fontWeight = FontWeight.Bold,
                                                fontSize = 10.sp,
                                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                            )
                                        }
                                        Text(
                                            text = m.clockLabel.ifBlank { m.sportLabel },
                                            color = if (m.status == MatchStatus.LIVE) CrimsonLive else MaterialTheme.colorScheme.onSurfaceVariant,
                                            fontWeight = FontWeight.Bold,
                                            fontSize = 10.sp
                                        )
                                    }
                                    Text(
                                        text = "${m.sportLabel} · ${m.tournament}",
                                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                                        fontSize = 11.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    TeamScoreLine(m.homeName, m.homeLogo, m.homeScore, m.servingTeam == "home")
                                    TeamScoreLine(m.awayName, m.awayLogo, m.awayScore, m.servingTeam == "away")
                                }
                            }
                        }
                    }
                }
            }
        }

        when {
            loading && matches.isEmpty() -> {
                item {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = 48.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator(color = EmeraldAccent)
                    }
                }
            }

            error != null && matches.isEmpty() -> {
                item {
                    Card(
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(20.dp),
                            horizontalAlignment = Alignment.CenterHorizontally
                        ) {
                            Text(error, color = MaterialTheme.colorScheme.onSurface)
                            Spacer(modifier = Modifier.height(10.dp))
                            Button(
                                onClick = onRetry,
                                colors = ButtonDefaults.buttonColors(containerColor = EmeraldAccent)
                            ) {
                                Text("Retry", color = OnAccentDark, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }

            tournamentGroups.isEmpty() -> {
                item {
                    Card(
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = "No matches found for this filter.",
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.padding(20.dp)
                        )
                    }
                }
            }

            else -> {
                item {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "Tournament Schedule",
                            color = MaterialTheme.colorScheme.onSurface,
                            fontWeight = FontWeight.Bold,
                            fontSize = 16.sp
                        )
                        Text(
                            text = "${tournamentGroups.size} leagues · ${filtered.size} matches",
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            fontSize = 11.sp
                        )
                    }
                }

                items(tournamentGroups, key = { it.first }) { (groupTitle, groupMatches) ->
                    TournamentGroupCard(
                        groupTitle = groupTitle,
                        matches = groupMatches,
                        savedIds = savedIds,
                        pinnedIds = pinnedMultiViewIds.toSet(),
                        reminderIds = reminderIds,
                        favoriteNames = favoriteNames,
                        tvMode = settings.tvMode,
                        onToggleSaved = onToggleSaved,
                        onToggleReminder = onToggleReminder,
                        onToggleMultiViewPin = onToggleMultiViewPin,
                        onOpenMatch = onOpenMatch
                    )
                }
            }
        }
    }
}

@Composable
private fun TournamentGroupCard(
    groupTitle: String,
    matches: List<MatchItem>,
    savedIds: Set<String>,
    pinnedIds: Set<String>,
    reminderIds: Set<String>,
    favoriteNames: List<String>,
    tvMode: Boolean,
    onToggleSaved: (String) -> Unit,
    onToggleReminder: (MatchItem) -> Unit,
    onToggleMultiViewPin: (String) -> Unit,
    onOpenMatch: (MatchItem) -> Unit
) {
    var expanded by remember(groupTitle) { mutableStateOf(true) }
    val liveCount = matches.count { it.status == MatchStatus.LIVE }

    Card(
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier
            .fillMaxWidth()
            .then(
                if (tvMode && liveCount > 0) Modifier.border(1.dp, EmeraldAccent.copy(alpha = 0.45f), RoundedCornerShape(16.dp))
                else Modifier
            )
    ) {
        Column {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable { expanded = !expanded }
                    .padding(horizontal = 14.dp, vertical = 12.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    if (liveCount > 0) {
                        Box(
                            modifier = Modifier
                                .size(8.dp)
                                .clip(CircleShape)
                                .background(CrimsonLive)
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                    }
                    Text(
                        text = groupTitle,
                        color = MaterialTheme.colorScheme.onSurface,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    if (liveCount > 0) {
                        Surface(
                            color = CrimsonLive.copy(alpha = 0.16f),
                            shape = RoundedCornerShape(6.dp)
                        ) {
                            Text(
                                text = "$liveCount LIVE",
                                color = CrimsonLive,
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 10.sp,
                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                            )
                        }
                    }
                    Icon(
                        imageVector = if (expanded) Icons.Rounded.ExpandLess else Icons.Rounded.ExpandMore,
                        contentDescription = if (expanded) "Collapse" else "Expand",
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }

            if (expanded) {
                matches.forEachIndexed { idx, match ->
                    HorizontalDivider(color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f))
                    val isFav = favoriteNames.any {
                        match.title.contains(it, ignoreCase = true) ||
                            match.tournament.contains(it, ignoreCase = true)
                    }
                    MatchRowInsideGroup(
                        match = match,
                        isSaved = savedIds.contains(match.id),
                        isPinned = pinnedIds.contains(match.id),
                        isReminded = reminderIds.contains(match.id),
                        isFavorite = isFav,
                        onToggleSaved = { onToggleSaved(match.id) },
                        onToggleReminder = { onToggleReminder(match) },
                        onToggleMultiViewPin = { onToggleMultiViewPin(match.id) },
                        onClick = { onOpenMatch(match) }
                    )
                }
            }
        }
    }
}

@Composable
private fun MatchRowInsideGroup(
    match: MatchItem,
    isSaved: Boolean,
    isPinned: Boolean,
    isReminded: Boolean,
    isFavorite: Boolean,
    onToggleSaved: () -> Unit,
    onToggleReminder: () -> Unit,
    onToggleMultiViewPin: () -> Unit,
    onClick: () -> Unit
) {
    val context = LocalContext.current

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 11.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Text(
                    text = match.clockLabel.ifBlank { formatShortTime(match.startIso).ifBlank { match.status.name } },
                    color = if (match.status == MatchStatus.LIVE) CrimsonLive else EmeraldAccent,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
                if (isFavorite) {
                    Icon(
                        Icons.Rounded.Star,
                        contentDescription = "Favorite",
                        tint = AmberStar,
                        modifier = Modifier.size(14.dp)
                    )
                }
            }

            Row(verticalAlignment = Alignment.CenterVertically) {
                if (match.status == MatchStatus.LIVE) {
                    IconButton(onClick = onToggleMultiViewPin, modifier = Modifier.size(30.dp)) {
                        Icon(
                            imageVector = Icons.Rounded.GridView,
                            contentDescription = "Pin to Multi-View",
                            tint = if (isPinned) EmeraldAccent else MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(16.dp)
                        )
                    }
                } else {
                    IconButton(onClick = onToggleReminder, modifier = Modifier.size(30.dp)) {
                        Icon(
                            imageVector = if (isReminded) Icons.Rounded.NotificationsActive else Icons.Rounded.NotificationsNone,
                            contentDescription = "Match Reminder",
                            tint = if (isReminded) AmberStar else MaterialTheme.colorScheme.onSurfaceVariant,
                            modifier = Modifier.size(17.dp)
                        )
                    }
                }
                IconButton(
                    onClick = { NativeActions.shareMatchScore(context, match) },
                    modifier = Modifier.size(30.dp)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Share,
                        contentDescription = "Share Score",
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(16.dp)
                    )
                }
                IconButton(onClick = onToggleSaved, modifier = Modifier.size(30.dp)) {
                    Icon(
                        imageVector = if (isSaved) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder,
                        contentDescription = "Save match",
                        tint = if (isSaved) EmeraldAccent else MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(17.dp)
                    )
                }
            }
        }

        TeamScoreLine(match.homeName, match.homeLogo, match.homeScore, match.servingTeam == "home")
        TeamScoreLine(match.awayName, match.awayLogo, match.awayScore, match.servingTeam == "away")

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            if (match.periods.isNotEmpty()) {
                Text(
                    text = match.periods.joinToString("  ") { "${it.home}-${it.away}" },
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    fontSize = 11.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
            } else {
                Spacer(modifier = Modifier.weight(1f))
            }

            Surface(
                color = EmeraldAccent,
                shape = RoundedCornerShape(8.dp)
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        Icons.Rounded.PlayArrow,
                        contentDescription = null,
                        tint = OnAccentDark,
                        modifier = Modifier.size(14.dp)
                    )
                    Spacer(modifier = Modifier.width(3.dp))
                    Text("Watch", color = OnAccentDark, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
private fun TeamScoreLine(name: String, logo: String, score: String, serving: Boolean) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
            if (logo.isNotBlank()) {
                AsyncImage(
                    model = logo,
                    contentDescription = null,
                    contentScale = ContentScale.Fit,
                    modifier = Modifier
                        .size(22.dp)
                        .clip(CircleShape)
                )
                Spacer(modifier = Modifier.width(8.dp))
            }
            if (serving) {
                Box(
                    modifier = Modifier
                        .size(6.dp)
                        .clip(CircleShape)
                        .background(EmeraldAccent)
                )
                Spacer(modifier = Modifier.width(5.dp))
            }
            Text(
                text = name,
                color = MaterialTheme.colorScheme.onSurface,
                fontWeight = FontWeight.SemiBold,
                fontSize = 14.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        Spacer(modifier = Modifier.width(8.dp))
        Text(
            text = score,
            color = MaterialTheme.colorScheme.onSurface,
            fontWeight = FontWeight.ExtraBold,
            fontSize = 15.sp
        )
    }
}

@Composable
private fun LiveTvTabScreen(
    channels: List<TvChannel>,
    loading: Boolean,
    error: String?,
    search: String,
    selectedCountry: String,
    favoriteTvIds: Set<String>,
    onSearchChange: (String) -> Unit,
    onSelectCountry: (String) -> Unit,
    onToggleFavoriteTv: (String) -> Unit,
    onRetry: () -> Unit,
    onOpenChannel: (TvChannel) -> Unit
) {
    val launchVoiceSearch = rememberVoiceInputLauncher(onSearchChange)

    val countries = remember(channels) {
        channels.groupingBy { it.country }.eachCount()
            .entries.sortedByDescending { it.value }
            .map { it.key }
    }

    val filtered = remember(channels, search, selectedCountry, favoriteTvIds) {
        val q = search.trim().lowercase()
        channels.filter { ch ->
            val countryOk = when (selectedCountry) {
                "All" -> true
                "Favorites" -> favoriteTvIds.contains(ch.id)
                else -> ch.country.equals(selectedCountry, ignoreCase = true)
            }
            val qOk = q.isEmpty() ||
                ch.name.lowercase().contains(q) ||
                ch.country.lowercase().contains(q) ||
                ch.category.lowercase().contains(q)
            countryOk && qOk
        }.sortedByDescending { favoriteTvIds.contains(it.id) }
    }

    Column(modifier = Modifier.fillMaxSize().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        OutlinedTextField(
            value = search,
            onValueChange = onSearchChange,
            singleLine = true,
            placeholder = { Text("Search ${channels.size} TV channels (Willow, Sky, Star, ESPN)...", fontSize = 13.sp) },
            leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
            trailingIcon = {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    if (search.isNotEmpty()) {
                        IconButton(onClick = { onSearchChange("") }) {
                            Icon(Icons.Rounded.Close, contentDescription = "Clear")
                        }
                    }
                    IconButton(onClick = launchVoiceSearch) {
                        Icon(Icons.Rounded.Mic, contentDescription = "Voice Search TV", tint = EmeraldAccent)
                    }
                }
            },
            shape = RoundedCornerShape(14.dp),
            modifier = Modifier.fillMaxWidth()
        )

        if (countries.isNotEmpty()) {
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                item {
                    ChipPill(
                        label = "All (${channels.size})",
                        selected = selectedCountry == "All",
                        onClick = { onSelectCountry("All") }
                    )
                }
                item {
                    ChipPill(
                        label = "Favorites (${favoriteTvIds.size})",
                        selected = selectedCountry == "Favorites",
                        onClick = { onSelectCountry("Favorites") }
                    )
                }
                items(countries.take(15), key = { "c-$it" }) { country ->
                    ChipPill(
                        label = country,
                        selected = selectedCountry == country,
                        onClick = { onSelectCountry(country) }
                    )
                }
            }
        }

        when {
            loading && channels.isEmpty() -> {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(color = EmeraldAccent)
                }
            }

            error != null && channels.isEmpty() -> {
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth().padding(24.dp)) {
                    Text(error, color = MaterialTheme.colorScheme.onSurface)
                    Spacer(modifier = Modifier.height(10.dp))
                    Button(onClick = onRetry, colors = ButtonDefaults.buttonColors(containerColor = EmeraldAccent)) {
                        Text("Retry", color = OnAccentDark, fontWeight = FontWeight.Bold)
                    }
                }
            }

            else -> {
                LazyVerticalGrid(
                    columns = GridCells.Adaptive(minSize = 155.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    modifier = Modifier.fillMaxSize()
                ) {
                    items(filtered, key = { it.id }) { ch ->
                        val isFav = favoriteTvIds.contains(ch.id)
                        Card(
                            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.clickable { onOpenChannel(ch) }
                        ) {
                            Column(
                                modifier = Modifier.padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(54.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(MaterialTheme.colorScheme.surfaceVariant),
                                    contentAlignment = Alignment.Center
                                ) {
                                    if (ch.image.isNotBlank()) {
                                        AsyncImage(
                                            model = ch.image,
                                            contentDescription = ch.name,
                                            contentScale = ContentScale.Fit,
                                            modifier = Modifier.fillMaxSize().padding(6.dp)
                                        )
                                    } else {
                                        Icon(Icons.Rounded.LiveTv, contentDescription = null, tint = EmeraldAccent)
                                    }

                                    IconButton(
                                        onClick = { onToggleFavoriteTv(ch.id) },
                                        modifier = Modifier
                                            .align(Alignment.TopEnd)
                                            .size(28.dp)
                                    ) {
                                        Icon(
                                            imageVector = if (isFav) Icons.Rounded.Star else Icons.Rounded.StarBorder,
                                            contentDescription = "Favorite Channel",
                                            tint = if (isFav) AmberStar else MaterialTheme.colorScheme.onSurfaceVariant,
                                            modifier = Modifier.size(16.dp)
                                        )
                                    }
                                }
                                Text(
                                    text = ch.name,
                                    color = MaterialTheme.colorScheme.onSurface,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${ch.category} · ${ch.country}",
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    fontSize = 11.sp,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SavedTabScreen(
    matches: List<MatchItem>,
    favoriteNames: List<String>,
    reminders: List<MatchReminder>,
    favoriteChannels: List<TvChannel>,
    onOpenMatch: (MatchItem) -> Unit,
    onOpenChannel: (TvChannel) -> Unit,
    onRemoveSaved: (String) -> Unit,
    onRemoveFavorite: (String) -> Unit,
    onRemoveReminder: (String) -> Unit,
    onBrowseMatches: () -> Unit
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        if (favoriteNames.isNotEmpty()) {
            item {
                Text(
                    text = "Favorite Teams & Players",
                    color = MaterialTheme.colorScheme.onSurface,
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp
                )
            }
            item {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(favoriteNames, key = { it }) { name ->
                        Surface(
                            color = MaterialTheme.colorScheme.surface,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.clickable { onRemoveFavorite(name) }
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(Icons.Rounded.Star, contentDescription = null, tint = AmberStar, modifier = Modifier.size(15.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(name, color = MaterialTheme.colorScheme.onSurface, fontWeight = FontWeight.SemiBold, fontSize = 12.sp)
                                Spacer(modifier = Modifier.width(6.dp))
                                Icon(Icons.Rounded.Close, contentDescription = "Remove", tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(14.dp))
                            }
                        }
                    }
                }
            }
        }

        if (favoriteChannels.isNotEmpty()) {
            item {
                Text(
                    text = "Pinned TV Channels (${favoriteChannels.size})",
                    color = MaterialTheme.colorScheme.onSurface,
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp
                )
            }
            item {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(favoriteChannels, key = { it.id }) { ch ->
                        Surface(
                            color = MaterialTheme.colorScheme.surface,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.clickable { onOpenChannel(ch) }
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(Icons.Rounded.LiveTv, contentDescription = null, tint = EmeraldAccent, modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text(ch.name, color = MaterialTheme.colorScheme.onSurface, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                            }
                        }
                    }
                }
            }
        }

        if (reminders.isNotEmpty()) {
            item {
                Text(
                    text = "Active Reminders (${reminders.size})",
                    color = MaterialTheme.colorScheme.onSurface,
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp
                )
            }
            items(reminders, key = { "rem-${it.matchId}" }) { rem ->
                Card(
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                            Icon(Icons.Rounded.NotificationsActive, contentDescription = null, tint = AmberStar, modifier = Modifier.size(17.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Column {
                                Text(rem.title, fontWeight = FontWeight.Bold, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(
                                    text = "${rem.sportLabel} · ${formatShortTime(rem.startIso)}",
                                    fontSize = 11.sp,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                        IconButton(onClick = { onRemoveReminder(rem.matchId) }) {
                            Icon(Icons.Rounded.Close, contentDescription = "Remove")
                        }
                    }
                }
            }
        }

        item {
            Text(
                text = "Saved Matches (${matches.size})",
                color = MaterialTheme.colorScheme.onSurface,
                fontWeight = FontWeight.Bold,
                fontSize = 16.sp
            )
        }

        if (matches.isEmpty()) {
            item {
                Card(
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(20.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text(
                            text = "Tap the Bookmark icon on any match to save it here.",
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            fontSize = 13.sp
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Button(
                            onClick = onBrowseMatches,
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldAccent)
                        ) {
                            Text("Browse Matches", color = OnAccentDark, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        } else {
            items(matches, key = { it.id }) { m ->
                Card(
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    MatchRowInsideGroup(
                        match = m,
                        isSaved = true,
                        isPinned = false,
                        isReminded = false,
                        isFavorite = false,
                        onToggleSaved = { onRemoveSaved(m.id) },
                        onToggleReminder = {},
                        onToggleMultiViewPin = {},
                        onClick = { onOpenMatch(m) }
                    )
                }
            }
        }
    }
}

@Composable
private fun SettingsTabScreen(
    settings: AppSettings,
    sports: List<SportCategory>,
    enabledSports: List<String>,
    defaultSport: String,
    favoriteNames: List<String>,
    reminders: List<MatchReminder>,
    hasNotifPermission: Boolean,
    onUpdateSettings: ((AppSettings) -> AppSettings) -> Unit,
    onResetDefaults: () -> Unit,
    onToggleSport: (String) -> Unit,
    onApplyPreset: (List<String>, String) -> Unit,
    onChangeDefaultSport: (String) -> Unit,
    onToggleFavorite: (String) -> Unit,
    onClearFavorites: () -> Unit,
    onRemoveReminder: (String) -> Unit,
    onClearReminders: () -> Unit,
    onRequestNotifPermission: () -> Unit,
    onViewMatches: () -> Unit
) {
    var subTab by remember { mutableStateOf(SettingsSubTab.PLAYER) }
    var favInput by remember { mutableStateOf("") }

    Column(modifier = Modifier.fillMaxSize().padding(14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "App Settings",
                color = MaterialTheme.colorScheme.onSurface,
                fontWeight = FontWeight.Bold,
                fontSize = 22.sp
            )
            Surface(
                color = MaterialTheme.colorScheme.surfaceVariant,
                shape = RoundedCornerShape(10.dp),
                modifier = Modifier.clickable(onClick = onResetDefaults)
            ) {
                Text(
                    text = "Reset",
                    color = MaterialTheme.colorScheme.onSurface,
                    fontWeight = FontWeight.Bold,
                    fontSize = 12.sp,
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp)
                )
            }
        }

        // Clean 4-tab switcher so settings never feel crowded
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(14.dp))
                .background(MaterialTheme.colorScheme.surfaceVariant)
                .padding(4.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            SettingsSubTab.entries.forEach { tab ->
                val active = subTab == tab
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(10.dp))
                        .background(if (active) EmeraldAccent else Color.Transparent)
                        .clickable { subTab = tab }
                        .padding(vertical = 10.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = tab.label,
                        color = if (active) OnAccentDark else MaterialTheme.colorScheme.onSurfaceVariant,
                        fontWeight = FontWeight.Bold,
                        fontSize = 12.sp
                    )
                }
            }
        }

        Column(
            modifier = Modifier
                .weight(1f)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            when (subTab) {
                SettingsSubTab.PLAYER -> {
                    SettingSwitchCard(
                        title = "Auto Server Failover",
                        subtitle = "Automatically switch backup stream on drop",
                        checked = settings.autoFailover,
                        onCheckedChange = { v -> onUpdateSettings { it.copy(autoFailover = v) } }
                    )
                    SettingSwitchCard(
                        title = "Swipe Gesture Controls",
                        subtitle = "Left swipe brightness, right swipe volume, double-tap fullscreen",
                        checked = settings.gestureControls,
                        onCheckedChange = { v -> onUpdateSettings { it.copy(gestureControls = v) } }
                    )
                    SettingSwitchCard(
                        title = "Data Saver Mode",
                        subtitle = "Cap HLS stream bitrate for mobile data",
                        checked = settings.dataSaver,
                        onCheckedChange = { v -> onUpdateSettings { it.copy(dataSaver = v) } }
                    )
                    SettingSwitchCard(
                        title = "Audio-Only Mode",
                        subtitle = "Play live audio commentary without video",
                        checked = settings.audioOnly,
                        onCheckedChange = { v -> onUpdateSettings { it.copy(audioOnly = v) } }
                    )
                    SettingSwitchCard(
                        title = "Picture-in-Picture (PiP)",
                        subtitle = "Allow floating mini window over other apps",
                        checked = settings.pipEnabled,
                        onCheckedChange = { v -> onUpdateSettings { it.copy(pipEnabled = v) } }
                    )
                    SettingSwitchCard(
                        title = "Scoreboard HUD Overlay",
                        subtitle = "Show live score bar inside video player",
                        checked = settings.showScoreHud,
                        onCheckedChange = { v -> onUpdateSettings { it.copy(showScoreHud = v) } }
                    )

                    Text(
                        text = "Default Stream Quality",
                        color = MaterialTheme.colorScheme.onSurface,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                        modifier = Modifier.padding(top = 4.dp)
                    )
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        VideoQualityPreset.entries.forEach { q ->
                            ChipPill(q.label, settings.preferredQuality == q) {
                                onUpdateSettings { it.copy(preferredQuality = q) }
                            }
                        }
                    }

                    Text(
                        text = "Multi-View Wall Default",
                        color = MaterialTheme.colorScheme.onSurface,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                        modifier = Modifier.padding(top = 4.dp)
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(0 to "Off", 1 to "1", 2 to "2", 3 to "3", 4 to "4").forEach { (n, label) ->
                            ChipPill(label, settings.multiViewLimit == n) {
                                onUpdateSettings { it.copy(multiViewLimit = n) }
                            }
                        }
                    }
                }

                SettingsSubTab.SPORTS -> {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.horizontalScroll(rememberScrollState())) {
                        ChipPill("Tennis Only", enabledSports == listOf("tennis")) {
                            onApplyPreset(listOf("tennis"), "tennis")
                        }
                        ChipPill("Tennis + Cricket", enabledSports.size == 2 && enabledSports.contains("tennis") && enabledSports.contains("cricket")) {
                            onApplyPreset(listOf("tennis", "cricket"), "tennis")
                        }
                        ChipPill("All 17 Sports", enabledSports.size == sports.size) {
                            onApplyPreset(sports.map { it.id }, defaultSport)
                        }
                    }

                    sports.forEach { sp ->
                        val active = enabledSports.contains(sp.id)
                        Card(
                            colors = CardDefaults.cardColors(
                                containerColor = if (active) EmeraldAccent.copy(alpha = 0.16f) else MaterialTheme.colorScheme.surface
                            ),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .then(if (active) Modifier.border(1.dp, EmeraldAccent, RoundedCornerShape(12.dp)) else Modifier)
                                .clickable { onToggleSport(sp.id) }
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text(sp.label, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurface)
                                    Text("${sp.liveCount} live now", fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    if (active && defaultSport != sp.id) {
                                        Surface(
                                            color = MaterialTheme.colorScheme.surfaceVariant,
                                            shape = RoundedCornerShape(8.dp),
                                            modifier = Modifier.clickable { onChangeDefaultSport(sp.id) }
                                        ) {
                                            Text("Set Default", fontSize = 10.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp))
                                        }
                                    } else if (defaultSport == sp.id) {
                                        Text("Default", color = EmeraldAccent, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                    }
                                    if (active) {
                                        Icon(Icons.Rounded.Check, contentDescription = null, tint = EmeraldAccent)
                                    }
                                }
                            }
                        }
                    }

                    Button(
                        onClick = onViewMatches,
                        colors = ButtonDefaults.buttonColors(containerColor = EmeraldAccent),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("View Selected Matches", color = OnAccentDark, fontWeight = FontWeight.Bold)
                    }
                }

                SettingsSubTab.ALERTS -> {
                    SettingSwitchCard(
                        title = "Match Kickoff Reminders",
                        subtitle = "Alert 5 min before start or when live",
                        checked = settings.remindersEnabled,
                        onCheckedChange = { v -> onUpdateSettings { it.copy(remindersEnabled = v) } }
                    )

                    Surface(
                        color = if (hasNotifPermission) EmeraldAccent.copy(alpha = 0.16f) else EmeraldAccent,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable(onClick = onRequestNotifPermission)
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    Icons.Rounded.Notifications,
                                    contentDescription = null,
                                    tint = if (hasNotifPermission) EmeraldAccent else OnAccentDark,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = if (hasNotifPermission) "Android Push Notifications Active" else "Enable Android Push Alerts",
                                    color = if (hasNotifPermission) EmeraldAccent else OnAccentDark,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 13.sp
                                )
                            }
                            if (hasNotifPermission) {
                                Icon(Icons.Rounded.Check, contentDescription = null, tint = EmeraldAccent, modifier = Modifier.size(18.dp))
                            }
                        }
                    }

                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(
                            value = favInput,
                            onValueChange = { favInput = it },
                            singleLine = true,
                            placeholder = { Text("Add team/player (India, Alcaraz)...", fontSize = 12.sp) },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.weight(1f)
                        )
                        Button(
                            onClick = {
                                onToggleFavorite(favInput)
                                favInput = ""
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = EmeraldAccent)
                        ) {
                            Icon(Icons.Rounded.Add, contentDescription = "Add", tint = OnAccentDark)
                        }
                    }

                    if (favoriteNames.isNotEmpty()) {
                        Text(
                            text = "Following (${favoriteNames.size})",
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp,
                            color = MaterialTheme.colorScheme.onSurface
                        )
                        favoriteNames.forEach { name ->
                            Card(
                                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(horizontal = 14.dp, vertical = 10.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(Icons.Rounded.Star, contentDescription = null, tint = AmberStar, modifier = Modifier.size(16.dp))
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Text(name, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                                    }
                                    IconButton(onClick = { onToggleFavorite(name) }) {
                                        Icon(Icons.Rounded.Close, contentDescription = "Remove")
                                    }
                                }
                            }
                        }
                        Surface(
                            color = MaterialTheme.colorScheme.surfaceVariant,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.clickable(onClick = onClearFavorites)
                        ) {
                            Text(
                                text = "Clear All Favorites",
                                color = CrimsonLive,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                            )
                        }
                    }

                    if (reminders.isNotEmpty()) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(top = 6.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("Queued Reminders (${reminders.size})", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                            Text(
                                text = "Clear All",
                                color = CrimsonLive,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                modifier = Modifier.clickable(onClick = onClearReminders)
                            )
                        }
                        reminders.forEach { rem ->
                            Card(
                                colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                                shape = RoundedCornerShape(12.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 10.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(rem.title, fontWeight = FontWeight.SemiBold, fontSize = 13.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                        Text("${rem.sportLabel} · ${formatShortTime(rem.startIso)}", fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    }
                                    IconButton(onClick = { onRemoveReminder(rem.matchId) }) {
                                        Icon(Icons.Rounded.Close, contentDescription = "Remove Reminder")
                                    }
                                }
                            }
                        }
                    }
                }

                SettingsSubTab.APP -> {
                    SettingSwitchCard(
                        title = "Dark Stadium Theme",
                        subtitle = "Obsidian dark mode (recommended for OLED)",
                        checked = settings.darkTheme,
                        onCheckedChange = { v -> onUpdateSettings { it.copy(darkTheme = v) } }
                    )
                    SettingSwitchCard(
                        title = "Android TV / Remote Focus",
                        subtitle = "Optimize focus highlights for Smart TV D-Pad",
                        checked = settings.tvMode,
                        onCheckedChange = { v -> onUpdateSettings { it.copy(tvMode = v) } }
                    )
                    Text(
                        text = "Auto-Sync Interval",
                        color = MaterialTheme.colorScheme.onSurface,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp,
                        modifier = Modifier.padding(top = 4.dp)
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        listOf(15 to "15s", 30 to "30s", 60 to "60s", 0 to "Off").forEach { (sec, label) ->
                            ChipPill(label, settings.syncIntervalSec == sec) {
                                onUpdateSettings { it.copy(syncIntervalSec = sec) }
                            }
                        }
                    }
                    Card(
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().padding(top = 6.dp)
                    ) {
                        Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(
                                text = "JK Sport TV v${BuildConfig.VERSION_NAME} (Build ${BuildConfig.VERSION_CODE})",
                                fontWeight = FontWeight.Bold,
                                fontSize = 14.sp
                            )
                            Text(
                                "Native Kotlin Pro • 120Hz / 120fps Smooth • Android 7–15+ Safe Edge-to-Edge",
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                fontSize = 12.sp
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SettingSwitchCard(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Card(
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onCheckedChange(!checked) }
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
                Text(title, fontWeight = FontWeight.Bold, fontSize = 14.sp, color = MaterialTheme.colorScheme.onSurface)
                Text(subtitle, fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            Switch(checked = checked, onCheckedChange = onCheckedChange)
        }
    }
}

@Composable
private fun ChipPill(label: String, selected: Boolean, onClick: () -> Unit) {
    Surface(
        color = if (selected) EmeraldAccent else MaterialTheme.colorScheme.surfaceVariant,
        shape = RoundedCornerShape(10.dp),
        modifier = Modifier.clickable(onClick = onClick)
    ) {
        Text(
            text = label,
            color = if (selected) OnAccentDark else MaterialTheme.colorScheme.onSurface,
            fontWeight = FontWeight.Bold,
            fontSize = 12.sp,
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
        )
    }
}

private fun parseIsoDate(iso: String): Date? {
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
            return sdf.parse(iso)
        }
    }
    return null
}

private fun isSameDayOffset(iso: String, dayOffset: Int): Boolean {
    val d = parseIsoDate(iso) ?: return dayOffset == 0
    val target = Calendar.getInstance().apply { add(Calendar.DAY_OF_YEAR, dayOffset) }
    val matchCal = Calendar.getInstance().apply { time = d }
    return target.get(Calendar.YEAR) == matchCal.get(Calendar.YEAR) &&
        target.get(Calendar.DAY_OF_YEAR) == matchCal.get(Calendar.DAY_OF_YEAR)
}

private fun formatShortTime(iso: String): String {
    val d = parseIsoDate(iso) ?: return ""
    return SimpleDateFormat("HH:mm", Locale.getDefault()).format(d)
}
