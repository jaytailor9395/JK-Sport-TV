package com.jksporttv.nativeapp.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Public
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Smartphone
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.jksporttv.nativeapp.BuildConfig
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

@Composable
fun JkPrivacyConsentOverlay(
    readOnly: Boolean = false,
    onAccept: () -> Unit,
    onClose: () -> Unit = onAccept
) {
    val density = LocalDensity.current.density
    val scope = rememberCoroutineScope()
    var acknowledged by remember { mutableStateOf(true) }

    // 3D Physics Spring Animatables for the Liquid Glass Card
    val cardAlpha = remember { Animatable(0f) }
    val cardScale = remember { Animatable(0.84f) }
    val cardRotateX = remember { Animatable(18f) }
    val cardRotateY = remember { Animatable(-7f) }
    val cardOffsetY = remember { Animatable(48f) }

    val infiniteTransition = rememberInfiniteTransition(label = "liquidConsentPhysics")
    val liquidPhase by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = (2f * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 7200, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "liquidPhase"
    )
    val shimmerPhase by infiniteTransition.animateFloat(
        initialValue = -0.5f,
        targetValue = 1.6f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 3600, delayMillis = 900, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "shimmerPhase"
    )

    LaunchedEffect(Unit) {
        launch { cardAlpha.animateTo(1f, tween(300)) }
        launch { cardScale.animateTo(1f, spring(dampingRatio = 0.62f, stiffness = 210f)) }
        launch { cardRotateX.animateTo(0f, spring(dampingRatio = 0.58f, stiffness = 170f)) }
        launch { cardRotateY.animateTo(0f, spring(dampingRatio = 0.58f, stiffness = 170f)) }
        launch { cardOffsetY.animateTo(0f, spring(dampingRatio = 0.65f, stiffness = 200f)) }
    }

    val liveFloatY = sin(liquidPhase * 1.3f) * 4f
    val liveTiltX = cos(liquidPhase * 0.9f) * 1.8f

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF040711).copy(alpha = 0.96f)),
        contentAlignment = Alignment.Center
    ) {
        // 120Hz Liquid Morphing Blobs Background
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height

            val blob1Center = Offset(
                w * (0.18f + 0.08f * sin(liquidPhase)),
                h * (0.14f + 0.06f * cos(liquidPhase * 1.2f))
            )
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(BrandCyan.copy(alpha = 0.28f), Color.Transparent),
                    center = blob1Center,
                    radius = w * 0.55f
                ),
                center = blob1Center,
                radius = w * 0.55f
            )

            val blob2Center = Offset(
                w * (0.85f + 0.07f * cos(liquidPhase * 1.1f)),
                h * (0.18f + 0.08f * sin(liquidPhase * 0.8f))
            )
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(BrandRed.copy(alpha = 0.24f), Color.Transparent),
                    center = blob2Center,
                    radius = w * 0.52f
                ),
                center = blob2Center,
                radius = w * 0.52f
            )

            val blob3Center = Offset(
                w * (0.22f + 0.08f * cos(liquidPhase * 0.9f)),
                h * (0.84f + 0.06f * sin(liquidPhase * 1.3f))
            )
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(BrandGold.copy(alpha = 0.20f), Color.Transparent),
                    center = blob3Center,
                    radius = w * 0.48f
                ),
                center = blob3Center,
                radius = w * 0.48f
            )

            val blob4Center = Offset(
                w * (0.82f + 0.07f * sin(liquidPhase * 1.15f)),
                h * (0.86f + 0.06f * cos(liquidPhase))
            )
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(BrandGreen.copy(alpha = 0.22f), Color.Transparent),
                    center = blob4Center,
                    radius = w * 0.50f
                ),
                center = blob4Center,
                radius = w * 0.50f
            )

            // Liquid sweeping silk wave across center
            val wavePath = Path().apply {
                moveTo(0f, h * (0.50f + 0.04f * sin(liquidPhase)))
                cubicTo(
                    w * 0.35f, h * (0.40f + 0.06f * cos(liquidPhase * 1.2f)),
                    w * 0.65f, h * (0.60f - 0.06f * sin(liquidPhase * 1.1f)),
                    w, h * (0.48f + 0.04f * cos(liquidPhase))
                )
                lineTo(w, h)
                lineTo(0f, h)
                close()
            }
            drawPath(
                path = wavePath,
                brush = Brush.verticalGradient(
                    colors = listOf(
                        BrandBlue.copy(alpha = 0.08f),
                        Color(0xFF060913).copy(alpha = 0.65f)
                    )
                )
            )
        }

        // Frosted 3D Spring Liquid-Glass Card
        Box(
            modifier = Modifier
                .fillMaxSize()
                .systemBarsPadding()
                .padding(horizontal = 16.dp, vertical = 18.dp),
            contentAlignment = Alignment.Center
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .graphicsLayer {
                        cameraDistance = 16f * density
                        alpha = cardAlpha.value
                        scaleX = cardScale.value
                        scaleY = cardScale.value
                        rotationX = cardRotateX.value + liveTiltX
                        rotationY = cardRotateY.value
                        translationY = cardOffsetY.value + liveFloatY
                    }
                    .clip(RoundedCornerShape(26.dp))
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(
                                Color(0xE6111C36),
                                Color(0xF00A1124),
                                Color(0xFA060913)
                            )
                        )
                    )
                    .border(
                        width = 1.2.dp,
                        brush = Brush.linearGradient(
                            colors = listOf(
                                Color.White.copy(alpha = 0.24f),
                                BrandCyan.copy(alpha = 0.22f),
                                Color.White.copy(alpha = 0.08f)
                            )
                        ),
                        shape = RoundedCornerShape(26.dp)
                    )
            ) {
                // 4-color top spectrum ribbon
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(4.dp)
                        .background(
                            Brush.horizontalGradient(
                                listOf(BrandCyan, BrandBlue, BrandRed, BrandGold, BrandGreen)
                            )
                        )
                )

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    // Header Lockup
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(54.dp)
                                .clip(RoundedCornerShape(16.dp))
                                .background(Color(0xFF070B17))
                                .border(1.dp, Color.White.copy(alpha = 0.16f), RoundedCornerShape(16.dp)),
                            contentAlignment = Alignment.Center
                        ) {
                            JkPlayTriangleLogo(modifier = Modifier.size(42.dp), showFrame = false)
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(5.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Shield,
                                    contentDescription = null,
                                    tint = BrandCyan,
                                    modifier = Modifier.size(14.dp)
                                )
                                Text(
                                    text = "Privacy Policy & Terms of Use",
                                    color = BrandCyan,
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold
                                )
                            }
                            Text(
                                text = "Welcome to JK Sport TV",
                                color = Color.White,
                                fontSize = 21.sp,
                                fontWeight = FontWeight.ExtraBold
                            )
                            Text(
                                text = "External source disclosure & app terms",
                                color = Color(0xFFB4C0D8),
                                fontSize = 11.sp
                            )
                        }
                    }

                    ConsentClauseCard(
                        icon = Icons.Rounded.Public,
                        accent = BrandCyan,
                        title = "Third-Party Sources & Custom Design",
                        body = "Live match schedules, scores, and Live TV feeds in JK Sport TV are fetched from external public third-party sources. Only the visual interface, player experience, and custom design belong to JK Sport TV."
                    )

                    ConsentClauseCard(
                        icon = Icons.Rounded.Security,
                        accent = BrandRed,
                        title = "Entertainment Purpose & Zero Liability",
                        body = "We do not host, upload, own, or manage any third-party streams or broadcasts. All streams are provided purely for personal entertainment—we carry zero responsibility or liability for external site availability or content."
                    )

                    ConsentClauseCard(
                        icon = Icons.Rounded.Smartphone,
                        accent = BrandGreen,
                        title = "Privacy Policy · On-Device Storage Only",
                        body = "No account login or personal tracking. Your saved matches, starred TV channels, reminders, and settings remain encrypted strictly on your device."
                    )

                    if (!readOnly) {
                        Surface(
                            color = Color.White.copy(alpha = 0.06f),
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .border(1.dp, Color.White.copy(alpha = 0.14f), RoundedCornerShape(16.dp))
                                .clickable { acknowledged = !acknowledged }
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 12.dp, vertical = 12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(24.dp)
                                        .clip(RoundedCornerShape(7.dp))
                                        .background(
                                            if (acknowledged) BrandCyan else Color.White.copy(alpha = 0.12f)
                                        ),
                                    contentAlignment = Alignment.Center
                                ) {
                                    if (acknowledged) {
                                        Icon(
                                            imageVector = Icons.Rounded.Check,
                                            contentDescription = "Acknowledged",
                                            tint = OnAccentDark,
                                            modifier = Modifier.size(16.dp)
                                        )
                                    }
                                }
                                Text(
                                    text = "I understand this app aggregates external streams for entertainment only with zero liability.",
                                    color = Color(0xFFEAF0FA),
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Medium,
                                    lineHeight = 16.sp,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                        }
                    }

                    // Liquid Shimmer CTA Button
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(50.dp)
                            .clip(RoundedCornerShape(16.dp))
                            .background(
                                Brush.horizontalGradient(
                                    colors = if (acknowledged || readOnly) {
                                        listOf(Color(0xFF4FE8FF), BrandCyan, Color(0xFF28B5FF))
                                    } else {
                                        listOf(Color(0xFF2B354B), Color(0xFF232C40))
                                    }
                                )
                            )
                    ) {
                        if (acknowledged || readOnly) {
                            Canvas(modifier = Modifier.fillMaxSize()) {
                                val sweepX = size.width * shimmerPhase
                                drawRect(
                                    brush = Brush.horizontalGradient(
                                        colors = listOf(
                                            Color.Transparent,
                                            Color.White.copy(alpha = 0.35f),
                                            Color.Transparent
                                        ),
                                        startX = sweepX - 90f,
                                        endX = sweepX + 90f
                                    )
                                )
                            }
                        }
                        Button(
                            onClick = {
                                if (!acknowledged && !readOnly) return@Button
                                scope.launch {
                                    launch { cardScale.animateTo(0.94f, tween(180)) }
                                    cardAlpha.animateTo(0f, tween(180))
                                    delay(30)
                                    if (readOnly) onClose() else onAccept()
                                }
                            },
                            enabled = acknowledged || readOnly,
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Color.Transparent,
                                disabledContainerColor = Color.Transparent,
                                contentColor = OnAccentDark,
                                disabledContentColor = Color.White.copy(alpha = 0.45f)
                            ),
                            shape = RoundedCornerShape(16.dp),
                            modifier = Modifier.fillMaxSize()
                        ) {
                            Text(
                                text = if (readOnly) "Close Policy & Return" else "Agree & Enter JK Sport TV",
                                fontWeight = FontWeight.ExtraBold,
                                fontSize = 14.sp
                            )
                            Spacer(modifier = Modifier.width(6.dp))
                            Icon(
                                imageVector = Icons.AutoMirrored.Rounded.ArrowForward,
                                contentDescription = null,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    }

                    Text(
                        text = "JK Sport TV · v${BuildConfig.VERSION_NAME} · Entertainment Only",
                        color = Color(0xFF98A6C2),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Medium,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            }
        }
    }
}

@Composable
private fun ConsentClauseCard(
    icon: ImageVector,
    accent: Color,
    title: String,
    body: String
) {
    Surface(
        color = Color.White.copy(alpha = 0.05f),
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier
            .fillMaxWidth()
            .border(1.dp, Color.White.copy(alpha = 0.11f), RoundedCornerShape(16.dp))
    ) {
        Row(
            modifier = Modifier.padding(13.dp),
            horizontalArrangement = Arrangement.spacedBy(11.dp),
            verticalAlignment = Alignment.Top
        ) {
            Box(
                modifier = Modifier
                    .size(34.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(accent.copy(alpha = 0.18f))
                    .border(1.dp, accent.copy(alpha = 0.35f), RoundedCornerShape(10.dp)),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = accent,
                    modifier = Modifier.size(18.dp)
                )
            }
            Column(verticalArrangement = Arrangement.spacedBy(3.dp), modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    color = Color.White,
                    fontWeight = FontWeight.Bold,
                    fontSize = 13.sp
                )
                Text(
                    text = body,
                    color = Color(0xFFBAC6DC),
                    fontSize = 11.5.sp,
                    lineHeight = 16.5.sp
                )
            }
        }
    }
}
