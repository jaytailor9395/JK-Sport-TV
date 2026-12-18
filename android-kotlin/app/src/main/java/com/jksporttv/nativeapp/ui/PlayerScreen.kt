package com.jksporttv.nativeapp.ui

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.media.AudioManager
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.annotation.OptIn
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.displayCutout
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.BrightnessHigh
import androidx.compose.material.icons.rounded.Fullscreen
import androidx.compose.material.icons.rounded.FullscreenExit
import androidx.compose.material.icons.rounded.GraphicEq
import androidx.compose.material.icons.rounded.Headphones
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.PictureInPictureAlt
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material.icons.rounded.VolumeOff
import androidx.compose.material.icons.rounded.VolumeUp
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.exoplayer.trackselection.DefaultTrackSelector
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.PlayerView
import com.jksporttv.nativeapp.model.AppSettings
import com.jksporttv.nativeapp.model.MatchDetail
import com.jksporttv.nativeapp.model.PlayerSession
import com.jksporttv.nativeapp.model.StreamServer
import com.jksporttv.nativeapp.model.VideoQualityPreset
import com.jksporttv.nativeapp.notifications.NativeActions
import com.jksporttv.nativeapp.security.SecurityGuard
import kotlinx.coroutines.delay
import java.io.ByteArrayInputStream
import kotlin.math.roundToInt

private val AD_BLOCK_HOSTS = listOf(
    "doubleclick.net",
    "googlesyndication.com",
    "adservice.google",
    "popads.net",
    "popcash.net",
    "propellerads.com",
    "adsterra.com",
    "exoclick.com",
    "hilltopads.net",
    "onclickalgo.com"
)

private tailrec fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}

@Composable
fun PlayerScreen(
    session: PlayerSession,
    detail: MatchDetail?,
    loadingDetail: Boolean,
    settings: AppSettings,
    inPipMode: Boolean,
    isLandscapeFullscreen: Boolean,
    onToggleLandscape: (Boolean) -> Unit,
    onSelectQuality: (VideoQualityPreset) -> Unit,
    onToggleAudioOnly: () -> Unit,
    onToggleScoreHud: () -> Unit,
    onEnterPip: () -> Unit,
    onRetry: () -> Unit,
    onClose: () -> Unit
) {
    val context = LocalContext.current
    val activity = remember(context) { context.findActivity() }
    val audioManager = remember(context) {
        context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    }

    val servers: List<StreamServer> = remember(detail, session) {
        val list = detail?.servers
        if (!list.isNullOrEmpty()) list else session.servers
    }

    var activeServerIdx by remember(session.title) { mutableIntStateOf(0) }
    var failoverNotice by remember(session.title) { mutableStateOf<String?>(null) }
    var reloadNonce by remember(session.title) { mutableIntStateOf(0) }
    var gestureHudLabel by remember { mutableStateOf<String?>(null) }
    var isMuted by remember(session.title) { mutableStateOf(false) }

    var brightnessFrac by remember {
        mutableFloatStateOf(
            activity?.window?.attributes?.screenBrightness?.takeIf { it in 0.05f..1f } ?: 0.65f
        )
    }

    LaunchedEffect(servers.size) {
        if (activeServerIdx >= servers.size) activeServerIdx = 0
    }

    LaunchedEffect(gestureHudLabel) {
        if (gestureHudLabel != null) {
            delay(1100L)
            gestureHudLabel = null
        }
    }

    val activeServer = servers.getOrNull(activeServerIdx)
    val isPlaylistSession = !session.isMatch
    val useBuiltInExoPlayer = activeServer != null && (activeServer.isHls || activeServer.isDash || isPlaylistSession)
    val config = LocalConfiguration.current
    val portraitStageHeightDp = (config.screenWidthDp * 9f / 16f)
        .coerceAtMost(config.screenHeightDp * 0.48f)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(ObsidianBg)
    ) {
        if (!inPipMode && !isLandscapeFullscreen) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(ObsidianSurface)
                    .windowInsetsPadding(
                        WindowInsets.statusBars
                            .union(WindowInsets.displayCutout)
                            .only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal)
                    )
                    .padding(horizontal = 4.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(onClick = onClose) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back", tint = Color.White)
                }
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = session.title,
                        color = Color.White,
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = session.subtitle,
                        color = Color(0xFF94A3B8),
                        fontSize = 11.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                IconButton(onClick = {
                    val m = session.initialMatch
                    if (m != null) {
                        NativeActions.shareMatchScore(context, m)
                    } else {
                        NativeActions.shareTitle(context, session.title, session.subtitle)
                    }
                }) {
                    Icon(Icons.Rounded.Share, contentDescription = "Share", tint = Color.White)
                }
                if (session.isMatch) {
                    IconButton(onClick = onToggleScoreHud) {
                        Icon(
                            imageVector = if (settings.showScoreHud) Icons.Rounded.Visibility else Icons.Rounded.VisibilityOff,
                            contentDescription = "Score HUD",
                            tint = if (settings.showScoreHud) EmeraldAccent else Color(0xFF94A3B8)
                        )
                    }
                }
                IconButton(onClick = onToggleAudioOnly) {
                    Icon(
                        imageVector = Icons.Rounded.Headphones,
                        contentDescription = "Audio Only",
                        tint = if (settings.audioOnly) EmeraldAccent else Color(0xFF94A3B8)
                    )
                }
                if (settings.pipEnabled) {
                    IconButton(onClick = onEnterPip) {
                        Icon(
                            imageVector = Icons.Rounded.PictureInPictureAlt,
                            contentDescription = "Picture in Picture",
                            tint = Color.White
                        )
                    }
                }
                IconButton(onClick = { onToggleLandscape(true) }) {
                    Icon(
                        imageVector = Icons.Rounded.Fullscreen,
                        contentDescription = "Fullscreen Landscape",
                        tint = Color.White
                    )
                }
            }
        }

        // Video Stage (supports Left Swipe Brightness, Right Swipe Volume, Double-Tap Mute/Fullscreen)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .then(
                    if (inPipMode || isLandscapeFullscreen) Modifier.fillMaxSize()
                    else Modifier.height(portraitStageHeightDp.dp)
                )
                .background(Color.Black)
                .then(
                    if (!inPipMode && settings.gestureControls && useBuiltInExoPlayer) {
                        Modifier
                            .pointerInput(isLandscapeFullscreen) {
                                detectTapGestures(
                                    onDoubleTap = { offset ->
                                        if (offset.x < size.width / 2f) {
                                            isMuted = !isMuted
                                            gestureHudLabel = if (isMuted) "Muted" else "Unmuted"
                                        } else {
                                            onToggleLandscape(!isLandscapeFullscreen)
                                        }
                                    }
                                )
                            }
                            .pointerInput(Unit) {
                                var dragLeft = true
                                detectVerticalDragGestures(
                                    onDragStart = { startOffset ->
                                        dragLeft = startOffset.x < size.width / 2f
                                    },
                                    onVerticalDrag = { change, dragAmount ->
                                        change.consume()
                                        val delta = -dragAmount / (size.height.coerceAtLeast(300) * 0.65f)
                                        if (dragLeft) {
                                            brightnessFrac = (brightnessFrac + delta).coerceIn(0.08f, 1.0f)
                                            activity?.window?.let { win ->
                                                val lp = win.attributes
                                                lp.screenBrightness = brightnessFrac
                                                win.attributes = lp
                                            }
                                            gestureHudLabel = "Brightness ${(brightnessFrac * 100).roundToInt()}%"
                                        } else {
                                            val maxVol = audioManager.getStreamMaxVolume(AudioManager.STREAM_MUSIC).coerceAtLeast(1)
                                            val curVol = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC)
                                            val curFrac = curVol.toFloat() / maxVol.toFloat()
                                            val nextFrac = (curFrac + delta).coerceIn(0f, 1f)
                                            val targetIdx = (nextFrac * maxVol).roundToInt().coerceIn(0, maxVol)
                                            audioManager.setStreamVolume(AudioManager.STREAM_MUSIC, targetIdx, 0)
                                            gestureHudLabel = "Volume ${(nextFrac * 100).roundToInt()}%"
                                        }
                                    }
                                )
                            }
                    } else {
                        Modifier
                    }
                ),
            contentAlignment = Alignment.Center
        ) {
            when {
                loadingDetail && servers.isEmpty() -> {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        CircularProgressIndicator(color = EmeraldAccent, strokeWidth = 3.dp)
                        Spacer(modifier = Modifier.height(10.dp))
                        Text("Connecting to live servers...", color = Color(0xFFCBD5E1), fontSize = 12.sp)
                    }
                }

                activeServer == null -> {
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(16.dp)) {
                        Text(
                            text = "No live broadcast feed active right now.",
                            color = Color(0xFFE2E8F0),
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Medium
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Surface(
                            color = EmeraldAccent,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.clickable { onRetry() }
                        ) {
                            Text(
                                text = "Retry Servers",
                                color = OnAccentDark,
                                fontWeight = FontWeight.Bold,
                                fontSize = 12.sp,
                                modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp)
                            )
                        }
                    }
                }

                useBuiltInExoPlayer && activeServer != null -> {
                    NativeExoHlsPlayer(
                        url = activeServer.playbackUrl,
                        isDash = activeServer.isDash,
                        licenseUrl = activeServer.licenseUrl,
                        reloadKey = reloadNonce,
                        dataSaver = settings.dataSaver,
                        audioOnly = settings.audioOnly,
                        muted = isMuted,
                        qualityPreset = settings.preferredQuality,
                        onError = {
                            if (settings.autoFailover && activeServerIdx + 1 < servers.size) {
                                val nextIdx = activeServerIdx + 1
                                failoverNotice = "Switched to ${servers[nextIdx].label}"
                                activeServerIdx = nextIdx
                            }
                        }
                    )
                }

                else -> {
                    AdBlockedEmbedWebView(url = activeServer.playbackUrl, reloadKey = reloadNonce)
                }
            }

            if (settings.audioOnly && useBuiltInExoPlayer) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(Color(0xE6080B10)),
                    contentAlignment = Alignment.Center
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Box(
                            modifier = Modifier
                                .size(56.dp)
                                .clip(CircleShape)
                                .background(EmeraldAccent.copy(alpha = 0.2f)),
                            contentAlignment = Alignment.Center
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.GraphicEq,
                                contentDescription = null,
                                tint = EmeraldAccent,
                                modifier = Modifier.size(30.dp)
                            )
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        Text("Audio Commentary Mode", color = Color.White, fontWeight = FontWeight.Bold, fontSize = 14.sp)
                        Text("Saving mobile data", color = Color(0xFF94A3B8), fontSize = 11.sp)
                    }
                }
            }

            // Live Scoreboard Overlay HUD
            if (!inPipMode && settings.showScoreHud && detail != null) {
                Surface(
                    color = Color(0xCC0B1018),
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier
                        .align(Alignment.TopStart)
                        .then(
                            if (isLandscapeFullscreen) {
                                Modifier.windowInsetsPadding(
                                    WindowInsets.displayCutout
                                        .union(WindowInsets.systemBars)
                                        .only(WindowInsetsSides.Top + WindowInsetsSides.Start)
                                )
                            } else {
                                Modifier
                            }
                        )
                        .padding(10.dp)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(7.dp)
                                .clip(CircleShape)
                                .background(CrimsonLive)
                        )
                        Text(
                            text = "${detail.homeName} ${detail.homeScore} – ${detail.awayScore} ${detail.awayName}",
                            color = Color.White,
                            fontWeight = FontWeight.Bold,
                            fontSize = 11.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }

            // Floating Landscape Exit + External Player Quick Pill (only for non-playlist web feeds)
            if (!inPipMode && isLandscapeFullscreen) {
                Row(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .windowInsetsPadding(
                            WindowInsets.displayCutout
                                .union(WindowInsets.systemBars)
                                .only(WindowInsetsSides.Top + WindowInsetsSides.End)
                        )
                        .padding(12.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    if (session.isMatch && activeServer != null) {
                        Surface(
                            color = Color(0xCC0B1018),
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.clickable {
                                NativeActions.openInExternalPlayer(
                                    context,
                                    activeServer.playbackUrl,
                                    activeServer.isHls,
                                    session.title
                                )
                            }
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.OpenInNew,
                                contentDescription = "External Player",
                                tint = Color.White,
                                modifier = Modifier.padding(9.dp).size(18.dp)
                            )
                        }
                    }
                    Surface(
                        color = EmeraldAccent,
                        shape = RoundedCornerShape(10.dp),
                        modifier = Modifier.clickable { onToggleLandscape(false) }
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.FullscreenExit,
                            contentDescription = "Exit Fullscreen",
                            tint = OnAccentDark,
                            modifier = Modifier.padding(9.dp).size(18.dp)
                        )
                    }
                }
            }

            // Brightness / Volume Gesture HUD Pill
            if (!inPipMode && gestureHudLabel != null) {
                val lbl = gestureHudLabel ?: ""
                Surface(
                    color = Color(0xDD0B1018),
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.align(Alignment.Center)
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        val icon = when {
                            lbl.startsWith("Brightness") -> Icons.Rounded.BrightnessHigh
                            lbl.startsWith("Mute") -> Icons.Rounded.VolumeOff
                            else -> Icons.Rounded.VolumeUp
                        }
                        Icon(icon, contentDescription = null, tint = EmeraldAccent, modifier = Modifier.size(18.dp))
                        Text(lbl, color = Color.White, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    }
                }
            }

            if (failoverNotice != null && !inPipMode) {
                Surface(
                    color = EmeraldAccent,
                    shape = RoundedCornerShape(8.dp),
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .then(
                            if (isLandscapeFullscreen) {
                                Modifier.windowInsetsPadding(
                                    WindowInsets.displayCutout
                                        .union(WindowInsets.systemBars)
                                        .only(WindowInsetsSides.Bottom + WindowInsetsSides.Start)
                                )
                            } else {
                                Modifier
                            }
                        )
                        .padding(10.dp)
                ) {
                    Text(
                        text = failoverNotice ?: "",
                        color = OnAccentDark,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                    )
                }
            }
        }

        if (!inPipMode && !isLandscapeFullscreen) {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .windowInsetsPadding(
                        WindowInsets.navigationBars
                            .union(WindowInsets.displayCutout)
                            .union(WindowInsets.ime)
                            .only(WindowInsetsSides.Bottom + WindowInsetsSides.Horizontal)
                    )
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                if (settings.gestureControls && useBuiltInExoPlayer) {
                    Text(
                        text = "Swipe Left: Brightness  •  Swipe Right: Volume  •  Double-Tap: Mute / Fullscreen",
                        color = Color(0xFF64748B),
                        fontSize = 11.sp
                    )
                }

                // Server Selector
                if (servers.isNotEmpty()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (isPlaylistSession) "JK TV Built-in Player" else "Stream Servers (${servers.size})",
                            color = Color.White,
                            fontWeight = FontWeight.Bold,
                            fontSize = 13.sp
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Surface(
                                color = ObsidianSurfaceAlt,
                                shape = RoundedCornerShape(8.dp),
                                modifier = Modifier.clickable { reloadNonce++ }
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(Icons.Rounded.Refresh, contentDescription = null, tint = EmeraldAccent, modifier = Modifier.size(14.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Reload", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                }
                            }
                            if (session.isMatch && activeServer != null) {
                                Surface(
                                    color = ObsidianSurfaceAlt,
                                    shape = RoundedCornerShape(8.dp),
                                    modifier = Modifier.clickable {
                                        NativeActions.openInExternalPlayer(
                                            context,
                                            activeServer.playbackUrl,
                                            activeServer.isHls,
                                            session.title
                                        )
                                    }
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Icon(Icons.Rounded.OpenInNew, contentDescription = null, tint = EmeraldAccent, modifier = Modifier.size(14.dp))
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text("VLC / MX", color = Color.White, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                                    }
                                }
                            }
                        }
                    }

                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        servers.forEachIndexed { idx, srv ->
                            val selected = idx == activeServerIdx
                            Surface(
                                color = if (selected) EmeraldAccent else ObsidianSurfaceAlt,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.clickable {
                                    activeServerIdx = idx
                                    failoverNotice = null
                                }
                            ) {
                                Text(
                                    text = "${srv.label} · ${srv.quality}",
                                    color = if (selected) OnAccentDark else Color.White,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp,
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 9.dp)
                                )
                            }
                        }
                    }
                }

                // Live Quality Selector for ExoPlayer
                if (useBuiltInExoPlayer) {
                    Text(
                        text = "Video Quality",
                        color = Color.White,
                        fontWeight = FontWeight.Bold,
                        fontSize = 13.sp
                    )
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        VideoQualityPreset.entries.forEach { preset ->
                            val selected = settings.preferredQuality == preset
                            Surface(
                                color = if (selected) EmeraldAccent else ObsidianSurfaceAlt,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.clickable { onSelectQuality(preset) }
                            ) {
                                Text(
                                    text = preset.label,
                                    color = if (selected) OnAccentDark else Color.White,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp,
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp)
                                )
                            }
                        }
                    }
                }

                // Live Match Scorecard Details
                val m = detail
                if (m != null) {
                    Surface(
                        color = ObsidianSurface,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(14.dp),
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = m.clockLabel.ifBlank { m.status.name },
                                    color = EmeraldAccent,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp
                                )
                                if (m.venue.isNotBlank()) {
                                    Text(
                                        text = m.venue,
                                        color = Color(0xFF94A3B8),
                                        fontSize = 11.sp,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }

                            ScoreRow(m.homeName, m.homeScore, m.servingTeam == "home")
                            ScoreRow(m.awayName, m.awayScore, m.servingTeam == "away")

                            if (m.periods.isNotEmpty()) {
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .horizontalScroll(rememberScrollState()),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    m.periods.forEach { p ->
                                        Surface(
                                            color = ObsidianSurfaceAlt,
                                            shape = RoundedCornerShape(8.dp)
                                        ) {
                                            Column(
                                                horizontalAlignment = Alignment.CenterHorizontally,
                                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                            ) {
                                                Text("P${p.period}", color = Color(0xFF94A3B8), fontSize = 10.sp)
                                                Text(
                                                    text = "${p.home} : ${p.away}",
                                                    color = Color.White,
                                                    fontWeight = FontWeight.Bold,
                                                    fontSize = 12.sp
                                                )
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ScoreRow(team: String, score: String, serving: Boolean) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
            if (serving) {
                Box(
                    modifier = Modifier
                        .size(7.dp)
                        .clip(CircleShape)
                        .background(EmeraldAccent)
                )
                Spacer(modifier = Modifier.width(6.dp))
            }
            Text(
                text = team,
                color = Color.White,
                fontWeight = FontWeight.SemiBold,
                fontSize = 15.sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
        Text(
            text = score,
            color = EmeraldAccent,
            fontWeight = FontWeight.ExtraBold,
            fontSize = 18.sp
        )
    }
}

@OptIn(UnstableApi::class)
@Composable
private fun NativeExoHlsPlayer(
    url: String,
    isDash: Boolean = false,
    licenseUrl: String = "",
    reloadKey: Int,
    dataSaver: Boolean,
    audioOnly: Boolean,
    muted: Boolean,
    qualityPreset: VideoQualityPreset,
    onError: () -> Unit
) {
    val context = LocalContext.current
    val trackSelector = remember(url, reloadKey) { DefaultTrackSelector(context) }

    val exoPlayer = remember(url, isDash, licenseUrl, reloadKey) {
        val httpFactory = DefaultHttpDataSource.Factory()
            .setUserAgent("OTT Navigator/1.6.9.4 (Linux; Android 13)")
            .setConnectTimeoutMs(18_000)
            .setReadTimeoutMs(22_000)
            .setAllowCrossProtocolRedirects(true)

        val renderersFactory = DefaultRenderersFactory(context)
            .setEnableDecoderFallback(true)

        val loadControl = DefaultLoadControl.Builder()
            .setBufferDurationsMs(8_000, 28_000, 1_500, 3_000)
            .setPrioritizeTimeOverSizeThresholds(true)
            .build()

        val audioAttributes = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MOVIE)
            .build()

        val itemBuilder = MediaItem.Builder().setUri(url)
        if (isDash) {
            itemBuilder.setMimeType("application/dash+xml")
            if (licenseUrl.isNotBlank() && SecurityGuard.isSafeStreamUrl(licenseUrl)) {
                itemBuilder.setDrmConfiguration(
                    MediaItem.DrmConfiguration.Builder(C.CLEARKEY_UUID)
                        .setLicenseUri(licenseUrl)
                        .build()
                )
            }
        }

        ExoPlayer.Builder(context, renderersFactory)
            .setTrackSelector(trackSelector)
            .setLoadControl(loadControl)
            .setAudioAttributes(audioAttributes, true)
            .setVideoChangeFrameRateStrategy(C.VIDEO_CHANGE_FRAME_RATE_STRATEGY_OFF)
            .setMediaSourceFactory(DefaultMediaSourceFactory(httpFactory))
            .build()
            .apply {
                setMediaItem(itemBuilder.build())
                playWhenReady = true
                prepare()
            }
    }

    LaunchedEffect(trackSelector, dataSaver, audioOnly, qualityPreset) {
        val capBitrate = if (dataSaver) {
            minOf(900_000, qualityPreset.maxBitrate)
        } else {
            qualityPreset.maxBitrate
        }
        trackSelector.setParameters(
            trackSelector.buildUponParameters()
                .setTrackTypeDisabled(C.TRACK_TYPE_VIDEO, audioOnly)
                .setMaxVideoBitrate(capBitrate)
        )
    }

    LaunchedEffect(muted) {
        exoPlayer.volume = if (muted) 0f else 1f
    }

    DisposableEffect(exoPlayer) {
        var retryCount = 0
        val listener = object : Player.Listener {
            override fun onPlayerError(error: PlaybackException) {
                if (retryCount < 2) {
                    retryCount++
                    exoPlayer.prepare()
                    exoPlayer.playWhenReady = true
                } else {
                    onError()
                }
            }
        }
        exoPlayer.addListener(listener)
        onDispose {
            exoPlayer.removeListener(listener)
            exoPlayer.release()
        }
    }

    AndroidView(
        modifier = Modifier.fillMaxSize(),
        factory = { ctx ->
            PlayerView(ctx).apply {
                useController = true
                resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
                setKeepContentOnPlayerReset(true)
                setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING)
                player = exoPlayer
                layoutParams = ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
            }
        },
        update = { view ->
            if (view.player != exoPlayer) {
                view.player = exoPlayer
            }
        }
    )
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
private fun AdBlockedEmbedWebView(url: String, reloadKey: Int) {
    AndroidView(
        modifier = Modifier.fillMaxSize(),
        factory = { ctx ->
            WebView(ctx).apply {
                layoutParams = ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
                settings.javaScriptEnabled = true
                settings.domStorageEnabled = true
                settings.allowFileAccess = false
                settings.allowContentAccess = false
                @Suppress("DEPRECATION")
                settings.saveFormData = false
                settings.mediaPlaybackRequiresUserGesture = false
                settings.mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
                settings.setSupportMultipleWindows(false)
                webChromeClient = WebChromeClient()
                webViewClient = object : WebViewClient() {
                    override fun shouldOverrideUrlLoading(
                        view: WebView?,
                        request: WebResourceRequest?
                    ): Boolean {
                        val reqUrl = request?.url?.toString() ?: return true
                        if (!SecurityGuard.isSafeStreamUrl(reqUrl)) return true
                        val host = request.url?.host?.lowercase() ?: return true
                        return AD_BLOCK_HOSTS.any { host.contains(it) }
                    }

                    override fun shouldInterceptRequest(
                        view: WebView?,
                        request: WebResourceRequest?
                    ): WebResourceResponse? {
                        val host = request?.url?.host?.lowercase() ?: return null
                        if (AD_BLOCK_HOSTS.any { host.contains(it) }) {
                            return WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
                        }
                        return null
                    }
                }
                if (SecurityGuard.isSafeStreamUrl(url)) {
                    loadUrl(url)
                }
            }
        },
        update = { webView ->
            if (SecurityGuard.isSafeStreamUrl(url) && webView.tag != "$url#$reloadKey") {
                webView.tag = "$url#$reloadKey"
                webView.loadUrl(url)
            }
        }
    )
}
