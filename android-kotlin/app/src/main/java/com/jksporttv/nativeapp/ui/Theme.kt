package com.jksporttv.nativeapp.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val ObsidianBg = Color(0xFF080B10)
val ObsidianSurface = Color(0xFF111722)
val ObsidianSurfaceAlt = Color(0xFF18202F)
val EmeraldAccent = Color(0xFF10B981)
val CrimsonLive = Color(0xFFEF4444)
val AmberStar = Color(0xFFF59E0B)

private val DarkPalette = darkColorScheme(
    primary = EmeraldAccent,
    onPrimary = Color(0xFF042218),
    secondary = Color(0xFF34D399),
    background = ObsidianBg,
    onBackground = Color(0xFFF3F5F8),
    surface = ObsidianSurface,
    onSurface = Color(0xFFF3F5F8),
    surfaceVariant = ObsidianSurfaceAlt,
    onSurfaceVariant = Color(0xFF94A3B8),
    error = CrimsonLive
)

private val LightPalette = lightColorScheme(
    primary = Color(0xFF059669),
    onPrimary = Color.White,
    secondary = EmeraldAccent,
    background = Color(0xFFF1F5F9),
    onBackground = Color(0xFF0F172A),
    surface = Color.White,
    onSurface = Color(0xFF0F172A),
    surfaceVariant = Color(0xFFE2E8F0),
    onSurfaceVariant = Color(0xFF475569),
    error = CrimsonLive
)

@Composable
fun JKSportTheme(
    darkTheme: Boolean = true,
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = if (darkTheme) DarkPalette else LightPalette,
        content = content
    )
}
