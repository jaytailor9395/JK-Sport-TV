package com.jksporttv.nativeapp.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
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
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.graphicsLayer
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

private val SplashNightBg = Color(0xFF060913)

@Composable
fun JkPlayTriangleLogo(
    modifier: Modifier = Modifier,
    showFrame: Boolean = false
) {
    Canvas(modifier = modifier) {
        val s = size.minDimension / 108f
        if (showFrame) {
            drawRoundRect(
                brush = Brush.linearGradient(
                    colors = listOf(Color(0xFF0F182C), Color(0xFF050811)),
                    start = Offset.Zero,
                    end = Offset(size.width, size.height)
                ),
                cornerRadius = CornerRadius(24f * s, 24f * s)
            )
            drawRoundRect(
                color = Color.White.copy(alpha = 0.14f),
                cornerRadius = CornerRadius(24f * s, 24f * s),
                style = Stroke(width = 1.8f * s)
            )
        }
        withTransform({
            scale(scaleX = s, scaleY = s, pivot = Offset.Zero)
        }) {
            drawSculptedPlayTriangle(ambientAlpha = if (showFrame) 0.18f else 0.24f)
        }
    }
}

private fun DrawScope.drawSculptedPlayTriangle(ambientAlpha: Float) {
    // Soft ambient glow behind the 3D triangle
    val ambientPath = Path().apply {
        moveTo(26f, 33f)
        cubicTo(26f, 22f, 35f, 19f, 44f, 24f)
        lineTo(82f, 47f)
        cubicTo(89f, 51f, 89f, 59f, 82f, 63f)
        lineTo(44f, 86f)
        cubicTo(35f, 91f, 26f, 88f, 26f, 77f)
        close()
    }
    drawPath(
        path = ambientPath,
        brush = Brush.radialGradient(
            colors = listOf(
                Color(0xFF00C2FF).copy(alpha = ambientAlpha),
                Color(0xFFFF3030).copy(alpha = ambientAlpha * 0.7f),
                Color.Transparent
            ),
            center = Offset(54f, 54f),
            radius = 52f
        )
    )

    // Left 3D Blue/Cyan Ribbon
    val leftArm = Path().apply {
        moveTo(27f, 31f)
        cubicTo(27f, 21f, 34f, 19f, 42f, 23f)
        lineTo(49f, 39f)
        cubicTo(45.5f, 39f, 44f, 40.5f, 44f, 43.5f)
        lineTo(44f, 64.5f)
        cubicTo(44f, 67.5f, 45.5f, 69f, 49f, 69f)
        lineTo(42f, 85f)
        cubicTo(34f, 89f, 27f, 87f, 27f, 77f)
        close()
    }
    drawPath(
        path = leftArm,
        brush = Brush.linearGradient(
            colors = listOf(
                Color(0xFF00DCFF),
                Color(0xFF1572FF),
                Color(0xFF0B46E6)
            ),
            start = Offset(28f, 22f),
            end = Offset(38f, 86f)
        )
    )

    // Left sculpted highlight bevel
    val leftHighlight = Path().apply {
        moveTo(29f, 32f)
        cubicTo(29f, 26f, 32f, 24f, 35f, 24f)
        lineTo(35f, 84f)
        cubicTo(31f, 84f, 29f, 81f, 29f, 76f)
        close()
    }
    drawPath(path = leftHighlight, color = Color.White.copy(alpha = 0.18f))

    // Bottom 3D Green -> Lime -> Sunny Yellow Ribbon
    val bottomArm = Path().apply {
        moveTo(34f, 85f)
        cubicTo(31f, 82f, 32f, 74f, 37f, 71f)
        lineTo(44f, 65f)
        cubicTo(44.5f, 68f, 46.5f, 69f, 49.5f, 67.5f)
        lineTo(65.5f, 58f)
        cubicTo(67.5f, 56.8f, 68f, 55f, 67.5f, 53f)
        lineTo(82f, 47f)
        cubicTo(89f, 51f, 89f, 57f, 82f, 61f)
        lineTo(43f, 84f)
        cubicTo(39f, 86.5f, 36f, 86.5f, 34f, 85f)
        close()
    }
    drawPath(
        path = bottomArm,
        brush = Brush.linearGradient(
            0.0f to Color(0xFF00BA58),
            0.38f to Color(0xFF29E051),
            0.72f to Color(0xFFBEEF1A),
            1.0f to Color(0xFFFFDC14),
            start = Offset(34f, 84f),
            end = Offset(84f, 53f)
        )
    )

    // Fold depth shadows beneath Top Red Ribbon
    val foldShadowRight = Path().apply {
        moveTo(65.5f, 53.5f)
        lineTo(83.5f, 47f)
        cubicTo(85f, 49f, 85.5f, 53f, 84f, 56.5f)
        lineTo(67f, 55.5f)
        close()
    }
    drawPath(path = foldShadowRight, color = Color.Black.copy(alpha = 0.28f))

    val foldShadowLeft = Path().apply {
        moveTo(29f, 31f)
        cubicTo(30f, 36.5f, 34.5f, 39.8f, 40f, 39.2f)
        lineTo(44.5f, 38.5f)
        lineTo(42.5f, 24f)
        cubicTo(35.5f, 20.5f, 30f, 24f, 29f, 31f)
        close()
    }
    drawPath(path = foldShadowLeft, color = Color.Black.copy(alpha = 0.24f))

    // Top 3D Fiery Red-Orange Ribbon
    val topArm = Path().apply {
        moveTo(29f, 29f)
        cubicTo(31f, 20f, 38f, 18f, 45f, 22f)
        lineTo(82f, 45f)
        cubicTo(88f, 48.5f, 89f, 54.5f, 83f, 57.5f)
        cubicTo(79f, 59.5f, 74f, 58f, 70f, 55.5f)
        lineTo(65.5f, 52.5f)
        cubicTo(66.5f, 51f, 66f, 49.5f, 64f, 48.5f)
        lineTo(48.5f, 39.5f)
        cubicTo(45.5f, 38f, 42.5f, 38f, 39f, 38.5f)
        cubicTo(32f, 39.5f, 27.5f, 35f, 29f, 29f)
        close()
    }
    drawPath(
        path = topArm,
        brush = Brush.linearGradient(
            0.0f to Color(0xFFFF5E1A),
            0.45f to Color(0xFFFF1F2C),
            0.80f to Color(0xFFFF571A),
            1.0f to Color(0xFFFFA812),
            start = Offset(30f, 25f),
            end = Offset(85f, 54f)
        )
    )

    // Glossy 3D top specular highlight
    val topSpecular = Path().apply {
        moveTo(34f, 23.5f)
        cubicTo(37.5f, 21f, 41.5f, 21.5f, 45.5f, 23.8f)
        lineTo(80f, 45f)
        cubicTo(82f, 46.2f, 83.5f, 48f, 83.5f, 49.5f)
        cubicTo(80f, 47.5f, 47f, 27.5f, 43f, 25.5f)
        cubicTo(39f, 23.5f, 36f, 24f, 34f, 25.5f)
        close()
    }
    drawPath(path = topSpecular, color = Color.White.copy(alpha = 0.22f))
}

@Composable
fun JkSplashScreen(
    onFinished: () -> Unit
) {
    val density = LocalDensity.current.density

    // True 3D Physics Spring Animatables
    val containerAlpha = remember { Animatable(1f) }
    val containerScale = remember { Animatable(1f) }
    val logoAlpha = remember { Animatable(0f) }
    val logoScale = remember { Animatable(0.42f) }
    val logoRotateY = remember { Animatable(-42f) }
    val logoRotateX = remember { Animatable(26f) }
    val logoOffsetY = remember { Animatable(32f) }
    val titleAlpha = remember { Animatable(0f) }
    val titleOffsetY = remember { Animatable(24f) }
    val progressAnim = remember { Animatable(0f) }

    val infiniteTransition = rememberInfiniteTransition(label = "splashPhysics")
    val wavePhase by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = (2f * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 4800, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "wavePhase"
    )
    val floatPhase by infiniteTransition.animateFloat(
        initialValue = 0f,
        targetValue = (2f * PI).toFloat(),
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 3200, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "floatPhase"
    )

    LaunchedEffect(Unit) {
        launch { logoAlpha.animateTo(1f, tween(340)) }
        launch {
            logoScale.animateTo(
                1f,
                spring(dampingRatio = 0.52f, stiffness = Spring.StiffnessMediumLow)
            )
        }
        launch {
            logoRotateY.animateTo(
                0f,
                spring(dampingRatio = 0.56f, stiffness = 175f)
            )
        }
        launch {
            logoRotateX.animateTo(
                0f,
                spring(dampingRatio = 0.58f, stiffness = 185f)
            )
        }
        launch {
            logoOffsetY.animateTo(
                0f,
                spring(dampingRatio = 0.62f, stiffness = 200f)
            )
        }
        launch {
            delay(220)
            launch { titleAlpha.animateTo(1f, tween(380)) }
            launch {
                titleOffsetY.animateTo(
                    0f,
                    spring(dampingRatio = 0.72f, stiffness = 260f)
                )
            }
        }
        launch {
            delay(180)
            progressAnim.animateTo(
                1f,
                tween(durationMillis = 2280, easing = FastOutSlowInEasing)
            )
        }

        delay(2550)
        launch { containerScale.animateTo(1.045f, tween(260)) }
        containerAlpha.animateTo(0f, tween(260))
        onFinished()
    }

    val liveFloatY = sin(floatPhase) * 6f
    val liveRotY = sin(floatPhase * 0.9f) * 6.5f
    val liveRotX = cos(floatPhase * 0.8f) * 3.5f

    Box(
        modifier = Modifier
            .fillMaxSize()
            .graphicsLayer {
                alpha = containerAlpha.value
                scaleX = containerScale.value
                scaleY = containerScale.value
            }
            .background(SplashNightBg)
    ) {
        // 120Hz Native Silk Waves matching exact 4-corner gradient ribbons
        Canvas(modifier = Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val dx1 = sin(wavePhase) * w * 0.035f
            val dy1 = cos(wavePhase) * h * 0.018f
            val dx2 = cos(wavePhase * 1.15f) * w * 0.035f
            val dy2 = sin(wavePhase * 0.9f) * h * 0.02f

            // Radial midnight backdrop depth
            drawRect(
                brush = Brush.radialGradient(
                    colors = listOf(Color(0xFF0E1B36), SplashNightBg),
                    center = Offset(w * 0.5f, h * 0.44f),
                    radius = h * 0.65f
                )
            )

            // Top-left cyan-blue silk ribbon
            val topLeftWave = Path().apply {
                moveTo(0f, 0f)
                lineTo(w * 0.62f + dx1, 0f)
                cubicTo(
                    w * 0.44f + dx1, h * 0.09f + dy1,
                    w * 0.24f, h * 0.12f - dy1,
                    0f, h * 0.25f + dy1
                )
                close()
            }
            drawPath(
                path = topLeftWave,
                brush = Brush.linearGradient(
                    colors = listOf(
                        Color(0xFF00D4FF).copy(alpha = 0.82f),
                        Color(0xFF1655FF).copy(alpha = 0.48f),
                        Color(0xFF050E26).copy(alpha = 0f)
                    ),
                    start = Offset(0f, 0f),
                    end = Offset(w * 0.46f, h * 0.22f)
                )
            )

            // Top-right crimson-red silk ribbon
            val topRightWave = Path().apply {
                moveTo(w * 0.42f + dx2, 0f)
                lineTo(w, 0f)
                lineTo(w, h * 0.25f - dy2)
                cubicTo(
                    w * 0.78f, h * 0.15f + dy2,
                    w * 0.62f - dx2, h * 0.08f,
                    w * 0.42f + dx2, 0f
                )
                close()
            }
            drawPath(
                path = topRightWave,
                brush = Brush.linearGradient(
                    colors = listOf(
                        Color(0xFFFF2424).copy(alpha = 0.88f),
                        Color(0xFFFF5916).copy(alpha = 0.46f),
                        Color(0xFF280508).copy(alpha = 0f)
                    ),
                    start = Offset(w, 0f),
                    end = Offset(w * 0.54f, h * 0.18f)
                )
            )

            // Bottom-left deep red wave
            val bottomRedWave = Path().apply {
                moveTo(0f, h * 0.73f + dy1)
                cubicTo(
                    w * 0.18f + dx1, h * 0.80f - dy2,
                    w * 0.36f, h * 0.90f,
                    w * 0.58f, h
                )
                lineTo(0f, h)
                close()
            }
            drawPath(
                path = bottomRedWave,
                brush = Brush.linearGradient(
                    colors = listOf(
                        Color(0xFFFF1A2C).copy(alpha = 0.76f),
                        Color(0xFF750817).copy(alpha = 0.35f)
                    ),
                    start = Offset(0f, h * 0.78f),
                    end = Offset(w * 0.45f, h)
                )
            )

            // Bottom-right royal blue ribbon sweeping up
            val bottomBlueWave = Path().apply {
                moveTo(w * 0.26f, h)
                cubicTo(
                    w * 0.54f + dx2, h * 0.84f + dy1,
                    w * 0.78f, h * 0.72f - dy2,
                    w, h * 0.70f
                )
                lineTo(w, h)
                close()
            }
            drawPath(
                path = bottomBlueWave,
                brush = Brush.linearGradient(
                    colors = listOf(
                        Color(0xFF0088FF).copy(alpha = 0.74f),
                        Color(0xFF1442CC).copy(alpha = 0.52f),
                        Color(0xFF061233).copy(alpha = 0.2f)
                    ),
                    start = Offset(w * 0.78f, h * 0.74f),
                    end = Offset(w * 0.42f, h)
                )
            )

            // Bottom-left warm yellow-orange wave
            val bottomYellowWave = Path().apply {
                moveTo(0f, h * 0.89f - dy2)
                cubicTo(
                    w * 0.19f + dx1, h * 0.84f + dy1,
                    w * 0.42f, h * 0.91f,
                    w * 0.62f, h
                )
                lineTo(0f, h)
                close()
            }
            drawPath(
                path = bottomYellowWave,
                brush = Brush.linearGradient(
                    colors = listOf(
                        Color(0xFFFFD60A).copy(alpha = 0.92f),
                        Color(0xFFFF7A00).copy(alpha = 0.82f)
                    ),
                    start = Offset(0f, h * 0.88f),
                    end = Offset(w * 0.56f, h)
                )
            )

            // Bottom-right vibrant emerald green foreground wave
            val bottomGreenWave = Path().apply {
                moveTo(w * 0.34f, h)
                cubicTo(
                    w * 0.56f - dx1, h * 0.91f + dy2,
                    w * 0.78f + dx2, h * 0.85f,
                    w, h * 0.90f - dy1
                )
                lineTo(w, h)
                close()
            }
            drawPath(
                path = bottomGreenWave,
                brush = Brush.linearGradient(
                    colors = listOf(
                        Color(0xFF00E065).copy(alpha = 0.90f),
                        Color(0xFF04874B).copy(alpha = 0.82f)
                    ),
                    start = Offset(w * 0.45f, h),
                    end = Offset(w, h * 0.89f)
                )
            )
        }

        // Center Hero Lockup with 3D Perspective Physics
        Column(
            modifier = Modifier
                .fillMaxSize()
                .systemBarsPadding()
                .padding(horizontal = 28.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Box(
                modifier = Modifier
                    .size(164.dp)
                    .graphicsLayer {
                        cameraDistance = 16f * density
                        alpha = logoAlpha.value
                        scaleX = logoScale.value
                        scaleY = logoScale.value
                        rotationY = logoRotateY.value + liveRotY
                        rotationX = logoRotateX.value + liveRotX
                        translationY = logoOffsetY.value + liveFloatY
                    },
                contentAlignment = Alignment.Center
            ) {
                JkPlayTriangleLogo(
                    modifier = Modifier.fillMaxSize(),
                    showFrame = false
                )
            }

            Spacer(modifier = Modifier.height(14.dp))

            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                modifier = Modifier.graphicsLayer {
                    alpha = titleAlpha.value
                    translationY = titleOffsetY.value
                }
            ) {
                Text(
                    text = "JK Sport TV",
                    color = Color.White,
                    fontSize = 36.sp,
                    fontWeight = FontWeight.ExtraBold,
                    letterSpacing = 0.3.sp,
                    textAlign = TextAlign.Center
                )
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = "Live | Sports | Movies | Shows",
                    color = Color(0xFFD2D8E6),
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Medium,
                    letterSpacing = 0.25.sp,
                    textAlign = TextAlign.Center
                )

                Spacer(modifier = Modifier.height(34.dp))

                // 4-Color Animated Progress Pill (Blue -> Red -> Yellow -> Green)
                val barProgress = progressAnim.value.coerceIn(0f, 1f)
                Box(
                    modifier = Modifier
                        .width(204.dp)
                        .height(8.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(Color(0xFF1A2234))
                ) {
                    Canvas(modifier = Modifier.fillMaxSize()) {
                        val fillWidth = size.width * barProgress
                        if (fillWidth > 1f) {
                            drawRoundRect(
                                brush = Brush.horizontalGradient(
                                    0.0f to Color(0xFF0095FF),
                                    0.28f to Color(0xFF007BFF),
                                    0.33f to Color(0xFFFF2430),
                                    0.54f to Color(0xFFFF2430),
                                    0.60f to Color(0xFFFFD814),
                                    0.78f to Color(0xFFFFD814),
                                    0.84f to Color(0xFF00D65B),
                                    1.0f to Color(0xFF00D65B),
                                    startX = 0f,
                                    endX = size.width
                                ),
                                topLeft = Offset.Zero,
                                size = Size(fillWidth, size.height),
                                cornerRadius = CornerRadius(size.height / 2f, size.height / 2f)
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))

                Text(
                    text = "Loading...",
                    color = Color(0xFF98A4BC),
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Medium
                )
            }
        }

        // Bottom App Version Footer
        Column(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .systemBarsPadding()
                .padding(bottom = 22.dp)
                .graphicsLayer { alpha = titleAlpha.value },
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(3.dp)
        ) {
            Text(
                text = "JK Sport TV  ·  v${BuildConfig.VERSION_NAME}",
                color = Color.White.copy(alpha = 0.85f),
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                letterSpacing = 0.5.sp
            )
            Text(
                text = "Powered by Hotstar Pro Engine",
                color = Color.White.copy(alpha = 0.52f),
                fontSize = 10.sp,
                fontWeight = FontWeight.Medium
            )
        }
    }
}
