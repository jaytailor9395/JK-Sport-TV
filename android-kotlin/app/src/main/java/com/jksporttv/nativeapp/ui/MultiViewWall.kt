package com.jksporttv.nativeapp.ui

import android.view.ViewGroup
import androidx.annotation.OptIn
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Fullscreen
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.VolumeOff
import androidx.compose.material.icons.rounded.VolumeUp
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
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
import com.jksporttv.nativeapp.data.SportsRepository
import com.jksporttv.nativeapp.model.MatchDetail
import com.jksporttv.nativeapp.model.MatchItem

@Composable
fun MultiViewWall(
    matches: List<MatchItem>,
    repo: SportsRepository,
    dataSaver: Boolean,
    showHud: Boolean,
    isPinnedMode: Boolean,
    onExpandMatch: (MatchItem) -> Unit,
    onUnpinMatch: (String) -> Unit
) {
    var unmutedId by remember { mutableStateOf<String?>(null) }

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        matches.forEachIndexed { idx, match ->
            MultiViewTile(
                match = match,
                slotNum = idx + 1,
                repo = repo,
                dataSaver = dataSaver,
                showHud = showHud,
                isUnmuted = unmutedId == match.id,
                isPinned = isPinnedMode,
                onToggleUnmute = {
                    unmutedId = if (unmutedId == match.id) null else match.id
                },
                onExpand = { onExpandMatch(match) },
                onUnpin = { onUnpinMatch(match.id) }
            )
        }
    }
}

@OptIn(UnstableApi::class)
@Composable
private fun MultiViewTile(
    match: MatchItem,
    slotNum: Int,
    repo: SportsRepository,
    dataSaver: Boolean,
    showHud: Boolean,
    isUnmuted: Boolean,
    isPinned: Boolean,
    onToggleUnmute: () -> Unit,
    onExpand: () -> Unit,
    onUnpin: () -> Unit
) {
    val context = LocalContext.current
    var detail by remember(match.id) { mutableStateOf<MatchDetail?>(null) }
    var hlsUrl by remember(match.id) {
        mutableStateOf(match.fallbackServers.firstOrNull { it.isHls }?.playbackUrl)
    }
    var loading by remember(match.id) { mutableStateOf(hlsUrl == null) }
    var streamFailed by remember(match.id) { mutableStateOf(false) }

    LaunchedEffect(match.id) {
        if (hlsUrl == null) {
            loading = true
            runCatching { repo.fetchMatchDetail(match.id) }.onSuccess { d ->
                detail = d
                val hls = d.servers.firstOrNull { it.isHls }?.playbackUrl
                hlsUrl = hls
                streamFailed = (hls == null)
            }.onFailure {
                streamFailed = true
            }
            loading = false
        }
    }

    Card(
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier
            .fillMaxWidth()
            .then(
                if (isUnmuted) Modifier.border(1.5.dp, EmeraldAccent, RoundedCornerShape(16.dp))
                else Modifier
            )
    ) {
        Column {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .aspectRatio(16f / 9f)
                    .background(Color.Black),
                contentAlignment = Alignment.Center
            ) {
                val activeUrl = hlsUrl
                when {
                    loading -> {
                        CircularProgressIndicator(color = EmeraldAccent, modifier = Modifier.size(28.dp))
                    }

                    activeUrl != null && !streamFailed -> {
                        val trackSelector = remember(activeUrl) { DefaultTrackSelector(context) }
                        val exoPlayer = remember(activeUrl) {
                            val httpFactory = DefaultHttpDataSource.Factory()
                                .setUserAgent("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36")
                                .setDefaultRequestProperties(mapOf("Referer" to "https://livelive24.com/"))
                                .setAllowCrossProtocolRedirects(true)
                            val renderersFactory = DefaultRenderersFactory(context)
                                .setEnableDecoderFallback(true)
                            val loadControl = DefaultLoadControl.Builder()
                                .setBufferDurationsMs(4_000, 12_000, 1_000, 2_000)
                                .setPrioritizeTimeOverSizeThresholds(true)
                                .build()
                            trackSelector.setParameters(
                                trackSelector.buildUponParameters()
                                    .setMaxVideoBitrate(if (dataSaver) 750_000 else 1_800_000)
                            )
                            ExoPlayer.Builder(context, renderersFactory)
                                .setTrackSelector(trackSelector)
                                .setLoadControl(loadControl)
                                .setVideoChangeFrameRateStrategy(C.VIDEO_CHANGE_FRAME_RATE_STRATEGY_OFF)
                                .setMediaSourceFactory(DefaultMediaSourceFactory(httpFactory))
                                .build()
                                .apply {
                                    setMediaItem(MediaItem.fromUri(activeUrl))
                                    volume = if (isUnmuted) 1f else 0f
                                    playWhenReady = true
                                    prepare()
                                }
                        }

                        LaunchedEffect(isUnmuted) {
                            exoPlayer.volume = if (isUnmuted) 1f else 0f
                        }

                        DisposableEffect(exoPlayer) {
                            val listener = object : Player.Listener {
                                override fun onPlayerError(error: PlaybackException) {
                                    streamFailed = true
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
                                    useController = false
                                    resizeMode = AspectRatioFrameLayout.RESIZE_MODE_FIT
                                    setKeepContentOnPlayerReset(true)
                                    player = exoPlayer
                                    layoutParams = ViewGroup.LayoutParams(
                                        ViewGroup.LayoutParams.MATCH_PARENT,
                                        ViewGroup.LayoutParams.MATCH_PARENT
                                    )
                                }
                            },
                            update = { view ->
                                if (view.player != exoPlayer) view.player = exoPlayer
                            }
                        )
                    }

                    else -> {
                        Surface(
                            color = EmeraldAccent,
                            shape = RoundedCornerShape(10.dp),
                            modifier = Modifier.clickable(onClick = onExpand)
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Icon(Icons.Rounded.PlayArrow, contentDescription = null, tint = Color(0xFF042218), modifier = Modifier.size(16.dp))
                                Spacer(modifier = Modifier.width(4.dp))
                                Text("Open Live Stream", color = Color(0xFF042218), fontWeight = FontWeight.Bold, fontSize = 12.sp)
                            }
                        }
                    }
                }

                // HUD Score Overlay
                if (showHud) {
                    val d = detail
                    val homeScore = d?.homeScore ?: match.homeScore
                    val awayScore = d?.awayScore ?: match.awayScore
                    Surface(
                        color = Color(0xCC0B1018),
                        shape = RoundedCornerShape(8.dp),
                        modifier = Modifier
                            .align(Alignment.TopStart)
                            .padding(8.dp)
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(6.dp)
                                    .clip(CircleShape)
                                    .background(CrimsonLive)
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(
                                text = "${match.homeName} $homeScore–$awayScore ${match.awayName}",
                                color = Color.White,
                                fontWeight = FontWeight.Bold,
                                fontSize = 10.sp,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    }
                }

                // Quick Mute + Fullscreen Overlay Buttons
                Row(
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(8.dp),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    if (hlsUrl != null && !streamFailed) {
                        Surface(
                            color = if (isUnmuted) EmeraldAccent else Color(0xCC0B1018),
                            shape = RoundedCornerShape(8.dp),
                            modifier = Modifier.clickable(onClick = onToggleUnmute)
                        ) {
                            Icon(
                                imageVector = if (isUnmuted) Icons.Rounded.VolumeUp else Icons.Rounded.VolumeOff,
                                contentDescription = "Audio",
                                tint = if (isUnmuted) Color(0xFF042218) else Color.White,
                                modifier = Modifier.padding(7.dp).size(16.dp)
                            )
                        }
                    }
                    Surface(
                        color = Color(0xCC0B1018),
                        shape = RoundedCornerShape(8.dp),
                        modifier = Modifier.clickable(onClick = onExpand)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Fullscreen,
                            contentDescription = "Expand",
                            tint = Color.White,
                            modifier = Modifier.padding(7.dp).size(16.dp)
                        )
                    }
                }
            }

            // Tile Footer
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp, vertical = 9.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                    Text(
                        text = "#$slotNum",
                        color = EmeraldAccent,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 12.sp
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = match.title,
                            color = MaterialTheme.colorScheme.onSurface,
                            fontWeight = FontWeight.Bold,
                            fontSize = 12.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = "${match.sportLabel} · ${match.tournament}",
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            fontSize = 10.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                if (isPinned) {
                    Icon(
                        imageVector = Icons.Rounded.Close,
                        contentDescription = "Unpin",
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier
                            .clickable(onClick = onUnpin)
                            .padding(4.dp)
                            .size(16.dp)
                    )
                }
            }
        }
    }
}
