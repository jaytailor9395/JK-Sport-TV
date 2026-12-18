package com.jksporttv.nativeapp.ui

import android.net.Uri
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
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.FolderOpen
import androidx.compose.material.icons.rounded.LiveTv
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.PlaylistAdd
import androidx.compose.material.icons.rounded.PlaylistPlay
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material.icons.rounded.StarBorder
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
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
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import coil.compose.AsyncImage
import com.jksporttv.nativeapp.model.OttChannel
import com.jksporttv.nativeapp.model.OttPlaylist

@Composable
fun OttPlaylistsTabScreen(
    playlists: List<OttPlaylist>,
    activePlaylistId: String,
    loading: Boolean,
    error: String?,
    search: String,
    selectedGroup: String,
    favoriteChannelIds: Set<String>,
    recentChannelIds: List<String>,
    onSearchChange: (String) -> Unit,
    onSelectGroup: (String) -> Unit,
    onSelectPlaylist: (String) -> Unit,
    onDeletePlaylist: (String) -> Unit,
    onToggleFavorite: (String) -> Unit,
    onImportM3uUrl: (name: String, url: String, onDone: (Boolean, String?) -> Unit) -> Unit,
    onImportXtream: (name: String, server: String, user: String, pass: String, onDone: (Boolean, String?) -> Unit) -> Unit,
    onImportLocalText: (name: String, rawText: String, onDone: (Boolean, String?) -> Unit) -> Unit,
    onOpenChannel: (OttChannel) -> Unit,
    onLaunchVoiceSearch: () -> Unit
) {
    var showAddDialog by rememberSaveable { mutableStateOf(false) }

    val activePlaylist = remember(playlists, activePlaylistId) {
        playlists.find { it.id == activePlaylistId } ?: playlists.firstOrNull()
    }

    val channels = activePlaylist?.channels ?: emptyList()

    val groups = remember(channels) {
        channels.groupBy { it.group.ifBlank { "General" } }
            .entries
            .sortedByDescending { it.value.size }
            .map { it.key to it.value }
    }

    val filteredChannels = remember(channels, search, selectedGroup, favoriteChannelIds, recentChannelIds) {
        val q = search.trim().lowercase()
        val recentSet = recentChannelIds.toSet()
        channels.filter { ch ->
            val groupOk = when (selectedGroup) {
                "All", "Categories" -> true
                "Favorites" -> favoriteChannelIds.contains(ch.id)
                "Recent" -> recentSet.contains(ch.id)
                else -> ch.group.equals(selectedGroup, ignoreCase = true)
            }
            val qOk = q.isEmpty() ||
                ch.name.lowercase().contains(q) ||
                ch.group.lowercase().contains(q) ||
                ch.number.toString().contains(q)
            groupOk && qOk
        }.let { list ->
            if (selectedGroup == "Recent") {
                val orderMap = recentChannelIds.withIndex().associate { it.value to it.index }
                list.sortedBy { orderMap[it.id] ?: Int.MAX_VALUE }
            } else {
                list.sortedWith(compareByDescending<OttChannel> { favoriteChannelIds.contains(it.id) }.thenBy { it.number })
            }
        }
    }

    var visibleCategoriesCount by remember(activePlaylist?.id) { mutableStateOf(6) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // 1. Clean OTT Playlists Header Card
        item {
            Card(
                shape = RoundedCornerShape(22.dp),
                colors = CardDefaults.cardColors(containerColor = Color(0xFF0B1428)),
                modifier = Modifier
                    .fillMaxWidth()
                    .border(1.dp, BrandCyan.copy(alpha = 0.25f), RoundedCornerShape(22.dp))
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(
                            Brush.linearGradient(
                                listOf(Color(0xFF102042), Color(0xFF091226), Color(0xFF060913))
                            )
                        )
                        .padding(16.dp)
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Icon(Icons.Rounded.Lock, contentDescription = null, tint = EmeraldAccent, modifier = Modifier.size(13.dp))
                                Text(
                                    text = "E2EE TV PLAYLISTS",
                                    color = BrandCyan,
                                    fontWeight = FontWeight.ExtraBold,
                                    fontSize = 11.sp
                                )
                            }
                            Surface(
                                color = BrandCyan,
                                shape = RoundedCornerShape(10.dp),
                                modifier = Modifier.clickable { showAddDialog = true }
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                                ) {
                                    Icon(Icons.Rounded.Add, contentDescription = null, tint = OnAccentDark, modifier = Modifier.size(15.dp))
                                    Text("Add Playlist", color = OnAccentDark, fontWeight = FontWeight.ExtraBold, fontSize = 11.sp)
                                }
                            }
                        }

                        Text(
                            text = activePlaylist?.name ?: "OTT Playlists",
                            color = Color.White,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 21.sp,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                        Text(
                            text = if (activePlaylist != null) {
                                "${channels.size} channels · ${groups.size} categories · In-App TV Player"
                            } else {
                                "Import M3U / M3U8 URLs, Xtream Portals, or local files"
                            },
                            color = Color(0xFF94A3B8),
                            fontSize = 12.sp
                        )
                    }
                }
            }
        }

        // 2. Playlist Switcher Row
        if (playlists.isNotEmpty()) {
            item {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    items(playlists, key = { it.id }) { pl ->
                        val selected = pl.id == activePlaylist?.id
                        Surface(
                            color = if (selected) BrandCyan else MaterialTheme.colorScheme.surfaceVariant,
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.clickable { onSelectPlaylist(pl.id) }
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(6.dp)
                            ) {
                                Icon(
                                    Icons.Rounded.PlaylistPlay,
                                    contentDescription = null,
                                    tint = if (selected) OnAccentDark else BrandCyan,
                                    modifier = Modifier.size(16.dp)
                                )
                                Text(
                                    text = "${pl.name} (${pl.channels.size})",
                                    color = if (selected) OnAccentDark else MaterialTheme.colorScheme.onSurface,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp,
                                    maxLines = 1
                                )
                                Icon(
                                    Icons.Rounded.Delete,
                                    contentDescription = "Delete playlist",
                                    tint = if (selected) OnAccentDark.copy(alpha = 0.75f) else CrimsonLive,
                                    modifier = Modifier
                                        .size(15.dp)
                                        .clickable { onDeletePlaylist(pl.id) }
                                )
                            }
                        }
                    }
                }
            }
        }

        // 3. Search Bar + Voice
        item {
            OutlinedTextField(
                value = search,
                onValueChange = onSearchChange,
                singleLine = true,
                placeholder = { Text("Search channel or category...", fontSize = 13.sp) },
                leadingIcon = { Icon(Icons.Rounded.Search, contentDescription = null) },
                trailingIcon = {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (search.isNotEmpty()) {
                            IconButton(onClick = { onSearchChange("") }) {
                                Icon(Icons.Rounded.Close, contentDescription = "Clear")
                            }
                        }
                        IconButton(onClick = onLaunchVoiceSearch) {
                            Icon(Icons.Rounded.Mic, contentDescription = "Voice Search", tint = BrandCyan)
                        }
                    }
                },
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth()
            )
        }

        // 4. Category Selector Rail
        if (channels.isNotEmpty()) {
            item {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    item {
                        OttFilterChip("By Category", selectedGroup == "All") {
                            onSelectGroup("All")
                        }
                    }
                    item {
                        OttFilterChip("All Categories (${groups.size})", selectedGroup == "Categories") {
                            onSelectGroup("Categories")
                        }
                    }
                    item {
                        OttFilterChip("★ Starred (${favoriteChannelIds.size})", selectedGroup == "Favorites") {
                            onSelectGroup("Favorites")
                        }
                    }
                    if (recentChannelIds.isNotEmpty()) {
                        item {
                            OttFilterChip("Recent", selectedGroup == "Recent") {
                                onSelectGroup("Recent")
                            }
                        }
                    }
                    items(groups.take(20), key = { "grp-${it.first}" }) { (grp, grpList) ->
                        OttFilterChip("$grp (${grpList.size})", selectedGroup == grp) {
                            onSelectGroup(grp)
                        }
                    }
                }
            }
        }

        // 5. Loading / Error / Empty / Category-Wise Channel List
        when {
            loading && channels.isEmpty() -> {
                item {
                    Box(modifier = Modifier.fillMaxWidth().height(180.dp), contentAlignment = Alignment.Center) {
                        CircularProgressIndicator(color = BrandCyan)
                    }
                }
            }

            error != null && channels.isEmpty() -> {
                item {
                    Card(
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        shape = RoundedCornerShape(18.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.fillMaxWidth().padding(22.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Text(error, color = MaterialTheme.colorScheme.onSurface, fontSize = 13.sp)
                            Button(onClick = { showAddDialog = true }, colors = ButtonDefaults.buttonColors(containerColor = BrandCyan)) {
                                Text("Import M3U / Xtream", color = OnAccentDark, fontWeight = FontWeight.Bold)
                            }
                        }
                    }
                }
            }

            filteredChannels.isEmpty() -> {
                item {
                    Card(
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        shape = RoundedCornerShape(18.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.fillMaxWidth().padding(24.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            Icon(Icons.Rounded.PlaylistAdd, contentDescription = null, tint = BrandCyan, modifier = Modifier.size(34.dp))
                            Text(
                                text = "No channels in this view",
                                fontWeight = FontWeight.Bold,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            Button(onClick = { showAddDialog = true }, colors = ButtonDefaults.buttonColors(containerColor = BrandCyan)) {
                                Text("Add M3U / Xtream Playlist", color = OnAccentDark, fontWeight = FontWeight.ExtraBold)
                            }
                        }
                    }
                }
            }

            selectedGroup == "Categories" && search.isBlank() -> {
                items(groups, key = { "catcard-${it.first}" }) { (grp, grpList) ->
                    Card(
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .border(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.25f), RoundedCornerShape(16.dp))
                            .clickable { onSelectGroup(grp) }
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 14.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(grp, fontWeight = FontWeight.Bold, fontSize = 15.sp, color = MaterialTheme.colorScheme.onSurface)
                                Text("${grpList.size} channels", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                            Text("Open →", color = BrandCyan, fontWeight = FontWeight.Bold, fontSize = 12.sp)
                        }
                    }
                }
            }

            selectedGroup == "All" && search.isBlank() -> {
                val visibleGroups = groups.take(visibleCategoriesCount)
                visibleGroups.forEach { (grp, grpList) ->
                    item(key = "sechdr-$grp") {
                        Row(
                            modifier = Modifier.fillMaxWidth().padding(top = 6.dp, bottom = 2.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "$grp (${grpList.size})",
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 16.sp,
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            if (grpList.size > 4) {
                                Text(
                                    text = "View all →",
                                    color = BrandCyan,
                                    fontWeight = FontWeight.Bold,
                                    fontSize = 12.sp,
                                    modifier = Modifier.clickable { onSelectGroup(grp) }
                                )
                            }
                        }
                    }
                    items(grpList.take(4), key = { "sec-${grp}-${it.id}" }) { ch ->
                        OttChannelRowCard(
                            ch = ch,
                            isFav = favoriteChannelIds.contains(ch.id),
                            onToggleFavorite = { onToggleFavorite(ch.id) },
                            onClick = { onOpenChannel(ch) }
                        )
                    }
                }
                if (visibleCategoriesCount < groups.size) {
                    item(key = "more-cats") {
                        Button(
                            onClick = { visibleCategoriesCount += 8 },
                            colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.surfaceVariant),
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth().height(44.dp)
                        ) {
                            Text(
                                text = "Show More Categories (${groups.size - visibleCategoriesCount} more)",
                                color = BrandCyan,
                                fontWeight = FontWeight.Bold
                            )
                        }
                    }
                }
            }

            else -> {
                items(filteredChannels, key = { it.id }) { ch ->
                    OttChannelRowCard(
                        ch = ch,
                        isFav = favoriteChannelIds.contains(ch.id),
                        onToggleFavorite = { onToggleFavorite(ch.id) },
                        onClick = { onOpenChannel(ch) }
                    )
                }
            }
        }
    }

    if (showAddDialog) {
        AddPlaylistDialog(
            onDismiss = { showAddDialog = false },
            onImportM3uUrl = onImportM3uUrl,
            onImportXtream = onImportXtream,
            onImportLocalText = onImportLocalText
        )
    }
}

@Composable
private fun OttChannelRowCard(
    ch: OttChannel,
    isFav: Boolean,
    onToggleFavorite: () -> Unit,
    onClick: () -> Unit
) {
    val badgeLabel = when {
        ch.isDash -> "DASH"
        ch.isHls -> "HLS"
        else -> "TV"
    }
    Card(
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, MaterialTheme.colorScheme.outline.copy(alpha = 0.30f), RoundedCornerShape(16.dp))
            .clickable(onClick = onClick)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 11.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text(
                text = ch.number.toString().padStart(3, '0'),
                color = BrandCyan,
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.ExtraBold,
                fontSize = 12.sp,
                modifier = Modifier.width(32.dp)
            )

            Box(
                modifier = Modifier
                    .size(44.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(ObsidianBg)
                    .border(1.dp, Color.White.copy(alpha = 0.08f), RoundedCornerShape(12.dp)),
                contentAlignment = Alignment.Center
            ) {
                if (ch.logo.isNotBlank()) {
                    AsyncImage(
                        model = ch.logo,
                        contentDescription = ch.name,
                        contentScale = ContentScale.Fit,
                        modifier = Modifier.fillMaxSize().padding(5.dp)
                    )
                } else {
                    Icon(Icons.Rounded.LiveTv, contentDescription = null, tint = BrandCyan, modifier = Modifier.size(20.dp))
                }
            }

            Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(
                    text = ch.name,
                    color = MaterialTheme.colorScheme.onSurface,
                    fontWeight = FontWeight.Bold,
                    fontSize = 14.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(
                        text = ch.group,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        fontSize = 11.sp,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f, fill = false)
                    )
                    Surface(
                        color = BrandCyan.copy(alpha = 0.14f),
                        shape = RoundedCornerShape(6.dp)
                    ) {
                        Text(
                            text = badgeLabel,
                            color = BrandCyan,
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 9.sp,
                            modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                        )
                    }
                }
            }

            IconButton(
                onClick = onToggleFavorite,
                modifier = Modifier.size(34.dp)
            ) {
                Icon(
                    imageVector = if (isFav) Icons.Rounded.Star else Icons.Rounded.StarBorder,
                    contentDescription = "Favorite",
                    tint = if (isFav) BrandGold else MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.size(19.dp)
                )
            }

            Surface(
                color = BrandCyan,
                shape = RoundedCornerShape(10.dp)
            ) {
                Icon(
                    Icons.Rounded.PlayArrow,
                    contentDescription = "Play",
                    tint = OnAccentDark,
                    modifier = Modifier.padding(7.dp).size(16.dp)
                )
            }
        }
    }
}

@Composable
private fun OttFilterChip(label: String, selected: Boolean, onClick: () -> Unit) {
    Surface(
        color = if (selected) BrandCyan else MaterialTheme.colorScheme.surfaceVariant,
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

private enum class ImportMode(val label: String) {
    M3U("M3U URL"),
    XTREAM("Xtream API"),
    FILE("File / Text")
}

@Composable
private fun AddPlaylistDialog(
    onDismiss: () -> Unit,
    onImportM3uUrl: (name: String, url: String, onDone: (Boolean, String?) -> Unit) -> Unit,
    onImportXtream: (name: String, server: String, user: String, pass: String, onDone: (Boolean, String?) -> Unit) -> Unit,
    onImportLocalText: (name: String, rawText: String, onDone: (Boolean, String?) -> Unit) -> Unit
) {
    val context = LocalContext.current
    var mode by remember { mutableStateOf(ImportMode.M3U) }
    var name by remember { mutableStateOf("") }
    var m3uUrl by remember { mutableStateOf("") }
    var xtServer by remember { mutableStateOf("") }
    var xtUser by remember { mutableStateOf("") }
    var xtPass by remember { mutableStateOf("") }
    var localText by remember { mutableStateOf("") }
    var busy by remember { mutableStateOf(false) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    val filePicker = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            runCatching {
                context.contentResolver.openInputStream(uri)?.bufferedReader()?.use { it.readText() }.orEmpty()
            }.onSuccess { text ->
                localText = text
                if (name.isBlank()) {
                    name = uri.lastPathSegment?.substringAfterLast("/")?.substringBeforeLast(".") ?: "Local M3U"
                }
                Toast.makeText(context, "Loaded M3U file (${text.length} chars)", Toast.LENGTH_SHORT).show()
            }.onFailure {
                errorMsg = "Could not read selected file."
            }
        }
    }

    Dialog(onDismissRequest = { if (!busy) onDismiss() }) {
        Card(
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            shape = RoundedCornerShape(22.dp),
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, BrandCyan.copy(alpha = 0.3f), RoundedCornerShape(22.dp))
        ) {
            Column(
                modifier = Modifier
                    .padding(18.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Import OTT Playlist", fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                    IconButton(onClick = { if (!busy) onDismiss() }, modifier = Modifier.size(28.dp)) {
                        Icon(Icons.Rounded.Close, contentDescription = "Close")
                    }
                }

                // Mode Switcher
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(MaterialTheme.colorScheme.surfaceVariant)
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    ImportMode.entries.forEach { m ->
                        val active = mode == m
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(9.dp))
                                .background(if (active) BrandCyan else Color.Transparent)
                                .clickable {
                                    mode = m
                                    errorMsg = null
                                }
                                .padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = m.label,
                                color = if (active) OnAccentDark else MaterialTheme.colorScheme.onSurfaceVariant,
                                fontWeight = FontWeight.Bold,
                                fontSize = 11.sp
                            )
                        }
                    }
                }

                OutlinedTextField(
                    value = name,
                    onValueChange = { name = it },
                    singleLine = true,
                    label = { Text("Playlist Name (optional)") },
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth()
                )

                when (mode) {
                    ImportMode.M3U -> {
                        OutlinedTextField(
                            value = m3uUrl,
                            onValueChange = { m3uUrl = it },
                            singleLine = true,
                            label = { Text("M3U / M3U8 URL") },
                            placeholder = { Text("https://example.com/playlist.m3u8") },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    ImportMode.XTREAM -> {
                        OutlinedTextField(
                            value = xtServer,
                            onValueChange = { xtServer = it },
                            singleLine = true,
                            label = { Text("Portal Host URL") },
                            placeholder = { Text("http://panel.example.com:8080") },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = xtUser,
                            onValueChange = { xtUser = it },
                            singleLine = true,
                            label = { Text("Username") },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = xtPass,
                            onValueChange = { xtPass = it },
                            singleLine = true,
                            visualTransformation = PasswordVisualTransformation(),
                            label = { Text("Password") },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    ImportMode.FILE -> {
                        Surface(
                            color = BrandCyan.copy(alpha = 0.14f),
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { filePicker.launch(arrayOf("*/*")) }
                        ) {
                            Row(
                                modifier = Modifier.padding(12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Icon(Icons.Rounded.FolderOpen, contentDescription = null, tint = BrandCyan)
                                Text("Choose .m3u / .m3u8 / .txt file", color = BrandCyan, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                            }
                        }
                        OutlinedTextField(
                            value = localText,
                            onValueChange = { localText = it },
                            maxLines = 5,
                            label = { Text("Or Paste #EXTM3U Text") },
                            shape = RoundedCornerShape(12.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }

                if (errorMsg != null) {
                    Text(
                        text = errorMsg ?: "",
                        color = CrimsonLive,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold
                    )
                }

                Button(
                    enabled = !busy,
                    onClick = {
                        errorMsg = null
                        when (mode) {
                            ImportMode.M3U -> {
                                if (m3uUrl.isBlank()) {
                                    errorMsg = "Enter a valid M3U/M3U8 URL."
                                } else {
                                    busy = true
                                    onImportM3uUrl(name, m3uUrl) { ok, err ->
                                        busy = false
                                        if (ok) onDismiss() else errorMsg = err ?: "Failed to import M3U"
                                    }
                                }
                            }
                            ImportMode.XTREAM -> {
                                if (xtServer.isBlank() || xtUser.isBlank() || xtPass.isBlank()) {
                                    errorMsg = "Enter Server URL, Username and Password."
                                } else {
                                    busy = true
                                    onImportXtream(name, xtServer, xtUser, xtPass) { ok, err ->
                                        busy = false
                                        if (ok) onDismiss() else errorMsg = err ?: "Xtream authentication failed"
                                    }
                                }
                            }
                            ImportMode.FILE -> {
                                if (localText.isBlank()) {
                                    errorMsg = "Select a file or paste M3U text first."
                                } else {
                                    onImportLocalText(name, localText) { ok, err ->
                                        if (ok) onDismiss() else errorMsg = err ?: "Invalid M3U file content"
                                    }
                                }
                            }
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = BrandCyan),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier.fillMaxWidth().height(46.dp)
                ) {
                    if (busy) {
                        CircularProgressIndicator(color = OnAccentDark, modifier = Modifier.size(18.dp), strokeWidth = 2.dp)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Encrypting & Loading...", color = OnAccentDark, fontWeight = FontWeight.ExtraBold)
                    } else {
                        Text("Import Encrypted Playlist", color = OnAccentDark, fontWeight = FontWeight.ExtraBold)
                    }
                }
            }
        }
    }
}
