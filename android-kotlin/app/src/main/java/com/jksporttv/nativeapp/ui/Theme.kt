package com.jksporttv.nativeapp.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

// Exact Splash & 3D 4-Color Play-Triangle Brand Palette
val ObsidianBg = Color(0xFF060913)
val ObsidianSurface = Color(0xFF0D1528)
val ObsidianSurfaceAlt = Color(0xFF15223D)

val BrandCyan = Color(0xFF00D4FF)
val BrandBlue = Color(0xFF1572FF)
val BrandRed = Color(0xFFFF2438)
val BrandGold = Color(0xFFFFD60A)
val BrandGreen = Color(0xFF00D860)
val OnAccentDark = Color(0xFF031526)

// Unified Primary Accent (Electric Cyan-Blue harmonized with the 3D logo)
val EmeraldAccent = BrandCyan
val CrimsonLive = BrandRed
val AmberStar = BrandGold

private val DarkPalette = darkColorScheme(
    primary = BrandCyan,
    onPrimary = OnAccentDark,
    secondary = BrandGreen,
    onSecondary = OnAccentDark,
    tertiary = BrandGold,
    background = ObsidianBg,
    onBackground = Color(0xFFF3F6FC),
    surface = ObsidianSurface,
    onSurface = Color(0xFFF3F6FC),
    surfaceVariant = ObsidianSurfaceAlt,
    onSurfaceVariant = Color(0xFF93A6C8),
    outline = Color(0xFF223354),
    error = BrandRed
)

private val LightPalette = lightColorScheme(
    primary = Color(0xFF0284C7),
    onPrimary = Color.White,
    secondary = Color(0xFF059669),
    onSecondary = Color.White,
    tertiary = Color(0xFFD97706),
    background = Color(0xFFF1F5FB),
    onBackground = Color(0xFF091124),
    surface = Color.White,
    onSurface = Color(0xFF091124),
    surfaceVariant = Color(0xFFE2EAF6),
    onSurfaceVariant = Color(0xFF475569),
    outline = Color(0xFFCBD5E1),
    error = BrandRed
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
