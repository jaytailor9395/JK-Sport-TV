package com.nova.starter

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.EaseInOutCubic
import androidx.compose.animation.core.EaseOutBack
import androidx.compose.animation.core.EaseOutCubic
import androidx.compose.animation.core.Easing
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.Email
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextField
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlinx.coroutines.launch

/*
 * One continuous "layered waves" flow for the whole first run:
 *
 *   stage 0   Welcome        stage 1-3  Onboarding slides
 *   stage 4   Permissions    stage 5    Login  <->  Sign up
 *
 * The wave header, the dark card with the wavy top edge and the NOVA brand are shared by every
 * stage. Moving between stages morphs the waves (shape + header height), swaps the emblem in the
 * header and re-staggers the card content, so nothing ever "cuts" from one screen to the next.
 *
 * Palette (Ink / Violet = gold / Aqua = cream / Muted) lives in MainActivity.kt.
 */

private val CardColor = Color(0xFF0B0F1A)

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

private fun seg(t: Float, a: Float, b: Float, e: Easing = LinearEasing): Float =
    e.transform(((t - a) / (b - a)).coerceIn(0f, 1f))

private fun mix(a: Float, b: Float, t: Float): Float = a + (b - a) * t

/** Header height as a fraction of the screen, per stage (0..5). */
private val headerFrac = floatArrayOf(.60f, .50f, .50f, .50f, .44f, .43f)

/**
 * Y (px) where the header ends and the card begins.
 * [t] intro progress, [p] stage position (animated 0..5), [m] login/sign-up morph.
 */
private fun headerBottom(t: Float, p: Float, m: Float, h: Float): Float {
    val i = floor(p).toInt().coerceIn(0, 4)
    val f = (p - i).coerceIn(0f, 1f)
    val frac = mix(headerFrac[i], headerFrac[i + 1], f) + .08f * m
    return mix(h, h * frac, seg(t, .55f, .92f, EaseInOutCubic))
}

private class WaveLayer(
    val color: Color,
    val l: Float, val r: Float,      // left/right edge height, login state
    val ls: Float, val rs: Float,    // same, sign-up state
    val bend: Float,
)

private val waveLayers = listOf(
    WaveLayer(Color(0xFF3A2610), .16f, -.04f, .06f, .12f, .12f),
    WaveLayer(Color(0xFF8C5A1B), .34f, .12f, .26f, .24f, .10f),
    WaveLayer(Color(0xFFD6A64B), .50f, .26f, .44f, .34f, .12f),
    WaveLayer(Color(0xFFFFE3A3), .60f, .40f, .56f, .46f, .08f),
    WaveLayer(Color(0xFF24180A), .70f, .58f, .66f, .62f, .10f),
    WaveLayer(Color(0xFF05070B), .80f, .72f, .78f, .74f, .08f),
)

// ---------------------------------------------------------------------------
// flow
// ---------------------------------------------------------------------------

@Composable
fun NovaFlow(onNotify: () -> Unit, initialStage: Int = 0, onOnboardingComplete: () -> Unit = {},
    onGoogleSignIn: suspend () -> Unit, isAuthLoading: Boolean, authError: String?) {
    val focus = LocalFocusManager.current

    val intro = remember { Animatable(0f) }   // logo + waves + card rise (first launch)
    val pos = remember { Animatable(0f) }     // animated stage position 0..5
    var stage by remember { mutableIntStateOf(initialStage) }
    var googleSignInRequested by remember { mutableStateOf(false) }

    // Keep sign-in work in the stable parent; the animated card can be disposed
    // while Android opens the Google account chooser.
    LaunchedEffect(googleSignInRequested) {
        if (googleSignInRequested) {
            try {
                onGoogleSignIn()
            } finally {
                googleSignInRequested = false
            }
        }
    }

    LaunchedEffect(Unit) { intro.animateTo(1f, tween(if (initialStage == 0) 3200 else 900, easing = LinearEasing)) }
    LaunchedEffect(stage) { pos.animateTo(stage.toFloat(), tween(900, easing = EaseInOutCubic)) }

    val drift by rememberInfiniteTransition(label = "wave-drift")
        .animateFloat(0f, 1f, infiniteRepeatable(tween(9000, easing = LinearEasing), RepeatMode.Restart), label = "drift")

    fun goTo(s: Int) {
        if (intro.value < .95f || s == stage) return
        focus.clearFocus()
        stage = s
    }

    BackHandler(enabled = stage in 1..4) { goTo(stage - 1) }

    BoxWithConstraints(Modifier.fillMaxSize()) {
        val density = LocalDensity.current
        val hPx = with(density) { maxHeight.toPx() }
        val topInset = WindowInsets.statusBars.getTop(density)

        val t = intro.value
        val p = pos.value
        val m = 0f
        val top = headerBottom(t, p, m, hPx)

        // 1) waves
        Canvas(Modifier.fillMaxSize()) { drawWaves(t, p, m, drift, top) }

        // 2) brand: logo + NOVA (top-left after the intro)
        Brand(t, m, topInset)

        // 3) emblem in the header (orb / slide mark / shield), swaps per stage
        val emblemP = seg(t, .80f, .95f, EaseOutCubic)
        Box(
            Modifier
                .fillMaxWidth()
                .layout { meas, c ->
                    val pl = meas.measure(c.copy(minWidth = 0, minHeight = 0))
                    val startY = topInset + 60.dp.toPx()
                    val endY = top - 26.dp.toPx()
                    val avail = (endY - startY).coerceAtLeast(1f)
                    val cy = startY + avail / 2f
                    val s = min(1f, avail / pl.height.toFloat())
                    layout(c.maxWidth, c.maxHeight) {
                        pl.placeWithLayer(
                            (c.maxWidth - pl.width) / 2,
                            (cy - pl.height / 2f).roundToInt(),
                        ) {
                            scaleX = s
                            scaleY = s
                            alpha = emblemP
                        }
                    }
                },
        ) {
            AnimatedContent(
                targetState = stage,
                transitionSpec = {
                    (fadeIn(tween(500, delayMillis = 250)) + scaleIn(tween(500, delayMillis = 250), initialScale = .85f)) togetherWith
                        fadeOut(tween(250))
                },
                label = "emblem",
            ) { s ->
                Box(Modifier.size(240.dp), contentAlignment = Alignment.Center) {
                    when (s) {
                        0 -> Orb()
                        in 1..3 -> SlideEmblem(slides[s - 1].mark)
                        4 -> PermissionEmblem()
                        else -> Spacer(Modifier.size(1.dp))
                    }
                }
            }
        }

        // 4) Skip (onboarding only)
        AnimatedVisibility(
            visible = stage in 1..3,
            modifier = Modifier.align(Alignment.TopEnd),
            enter = fadeIn(),
            exit = fadeOut(),
        ) {
            Text(
                "Skip",
                color = Muted,
                fontSize = 13.sp,
                modifier = Modifier
                    .statusBarsPadding()
                    .padding(end = 12.dp, top = 6.dp)
                    .clip(CircleShape)
                    .clickable { goTo(4) }
                    .padding(12.dp),
            )
        }

        // 5) Google sign-in title sits in the header after onboarding.
        AnimatedVisibility(
            visible = stage == 5,
            enter = fadeIn(tween(500, delayMillis = 350)),
            exit = fadeOut(tween(150)),
        ) {
            Box(Modifier.fillMaxWidth().layout { meas, c ->
                val pl = meas.measure(c.copy(minHeight = 0))
                val y = top - pl.height - 38.dp.toPx()
                layout(c.maxWidth, c.maxHeight) { pl.place(0, y.roundToInt()) }
            }.padding(horizontal = 24.dp)) { AuthTitle() }
        }

        // 6) card with wavy top edge + per-stage content
        Box(
            Modifier
                .fillMaxSize()
                .layout { meas, c ->
                    val topPx = (top - 30.dp.toPx()).roundToInt()
                    val hh = (c.maxHeight - topPx).coerceAtLeast(0)
                    val pl = meas.measure(c.copy(minHeight = hh, maxHeight = hh))
                    layout(c.maxWidth, c.maxHeight) { pl.place(0, topPx) }
                }
                .drawBehind { drawCard(m) },
        ) {
            if (t >= .86f) {
                Column(
                    Modifier
                        .fillMaxSize()
                        .imePadding()
                        .verticalScroll(rememberScrollState())
                        .padding(start = 24.dp, end = 24.dp, top = 46.dp)
                        .navigationBarsPadding(),
                ) {
                    AnimatedContent(
                        targetState = stage,
                        transitionSpec = {
                            val fwd = targetState > initialState
                            (fadeIn(tween(420, delayMillis = 120)) +
                                slideInHorizontally(tween(420, delayMillis = 120)) { if (fwd) it / 6 else -it / 6 }) togetherWith
                                (fadeOut(tween(160)) + slideOutHorizontally(tween(160)) { if (fwd) -it / 8 else it / 8 })
                        },
                        label = "flow-card",
                    ) { s ->
                        when (s) {
                            0 -> WelcomeCard { goTo(1) }
                            in 1..3 -> OnboardCard(s - 1) { goTo(if (s == 3) 4 else s + 1) }
                            4 -> PermissionCard(
                                onEnable = { onNotify(); onOnboardingComplete(); goTo(5) },
                                onSkip = { onOnboardingComplete(); goTo(5) },
                            )
                            else -> GoogleSignInCard(onSignInClick = { if (!isAuthLoading && !googleSignInRequested) googleSignInRequested = true }, isLoading = isAuthLoading || googleSignInRequested, error = authError)
                        }
                    }
                    Spacer(Modifier.height(16.dp))
                }
            }
        }
    }
}

// ---------------------------------------------------------------------------
// drawing
// ---------------------------------------------------------------------------

private fun DrawScope.drawWaves(t: Float, p: Float, m: Float, drift: Float, band: Float) {
    val w = size.width
    val h = size.height
    val swell = sin(PI.toFloat() * (p - floor(p)))   // 0 on a stage, 1 halfway between two stages
    waveLayers.forEachIndexed { i, layer ->
        val rise = seg(t, .30f + i * .03f, .52f + i * .03f, EaseOutCubic)
        val dy = (1f - rise) * (h + 80f)
        val ph = drift * 2f * PI.toFloat() + i * 1.3f
        val sway = sin(ph) * .012f

        val yl = band * (mix(layer.l, layer.ls, m) + .07f * sin(p * 1.1f + i * .8f) + sway) + dy
        val yr = band * (mix(layer.r, layer.rs, m) + .07f * cos(p * 1.3f + i * .6f) - sway) + dy
        val bend = band * (layer.bend + .02f * cos(ph)) * (1f + .6f * swell)

        val path = Path().apply {
            moveTo(0f, yl)
            cubicTo(w * .30f, yl - bend, w * .65f, yr + bend, w, yr)
            lineTo(w, h + 200f)
            lineTo(0f, h + 200f)
            close()
        }
        drawPath(path, layer.color)
    }
}

private fun DrawScope.drawCard(m: Float) {
    val w = size.width
    val yl = 30.dp.toPx() + 6.dp.toPx() * m
    val yr = 6.dp.toPx() + 8.dp.toPx() * m
    val c1 = Offset(w * .30f, yl - 26.dp.toPx())
    val c2 = Offset(w * .68f, yr + 22.dp.toPx())

    val body = Path().apply {
        moveTo(0f, yl)
        cubicTo(c1.x, c1.y, c2.x, c2.y, w, yr)
        lineTo(w, size.height)
        lineTo(0f, size.height)
        close()
    }
    drawPath(body, CardColor)

    val edge = Path().apply {
        moveTo(0f, yl)
        cubicTo(c1.x, c1.y, c2.x, c2.y, w, yr)
    }
    drawPath(edge, Violet.copy(alpha = .38f), style = Stroke(1.dp.toPx()))
}

@Composable
private fun Brand(t: Float, m: Float, topInset: Int) {
    val logoP = seg(t, 0f, .20f, EaseOutBack)
    val textP = seg(t, .20f, .34f, EaseOutCubic)
    val move = seg(t, .50f, .86f, EaseInOutCubic)
    val logoSize = mix(60f, 28f, move).dp
    val fontSize = mix(28f, 17f, move)

    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .graphicsLayer { alpha = 1f - m }
            .layout { meas, c ->
                val p = meas.measure(c.copy(minWidth = 0, minHeight = 0))
                val x = mix((c.maxWidth - p.width) / 2f, 24.dp.toPx(), move)
                val y = mix((c.maxHeight - p.height) / 2f, topInset + 14.dp.toPx(), move)
                layout(c.maxWidth, c.maxHeight) { p.place(x.roundToInt(), y.roundToInt()) }
            },
    ) {
        LogoMark(logoP, logoSize)
        Box(
            Modifier
                .padding(start = (10f * textP).dp)
                .layout { meas, c ->
                    val p = meas.measure(c.copy(minWidth = 0, maxWidth = Constraints.Infinity))
                    layout((p.width * textP).roundToInt(), p.height) { p.place(0, 0) }
                }
                .clipToBounds(),
        ) {
            Text(
                "NOVA",
                color = Color(0xFFFFE6B0),
                fontSize = fontSize.sp,
                fontWeight = FontWeight.SemiBold,
                letterSpacing = 4.sp,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}

/** Gold disc cut by an S-curve; the two halves fly in and snap together. */
@Composable
private fun LogoMark(p: Float, dim: Dp) {
    Canvas(Modifier.size(dim)) {
        val r = size.width / 2f
        val circle = Path().apply { addOval(Rect(0f, 0f, 2 * r, 2 * r)) }

        fun region(upper: Boolean) = Path().apply {
            moveTo(0f, r)
            cubicTo(r * .7f, r * .2f, r * 1.3f, r * 1.8f, 2 * r, r)
            if (upper) {
                lineTo(2 * r, -r); lineTo(0f, -r)
            } else {
                lineTo(2 * r, 3 * r); lineTo(0f, 3 * r)
            }
            close()
        }

        val upper = Path.combine(PathOperation.Intersect, circle, region(true))
        val lower = Path.combine(PathOperation.Intersect, circle, region(false))
        val alpha = p.coerceIn(0f, 1f)
        val k = 1f - p

        fun piece(path: Path, color: Color, from: Offset, degrees: Float) {
            withTransform({
                translate(r + from.x * k, r + from.y * k)
                rotate(degrees * k, Offset.Zero)
                translate(-r, -r)
            }) { drawPath(path, color, alpha = alpha) }
        }

        piece(upper, Aqua, Offset(-r * 1.4f, -r * 1.2f), -50f)
        piece(lower, Violet, Offset(r * 1.4f, r * 1.2f), 50f)
    }
}

// ---------------------------------------------------------------------------
// header emblems
// ---------------------------------------------------------------------------

@Composable
private fun SlideEmblem(mark: String) {
    val motion = rememberInfiniteTransition(label = "slide-hero")
    val tilt by motion.animateFloat(-7f, 7f, infiniteRepeatable(tween(3200, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "tilt")
    val floatY by motion.animateFloat(-8f, 8f, infiniteRepeatable(tween(2400, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "float")
    Box(Modifier.size(220.dp), contentAlignment = Alignment.Center) {
        Box(Modifier.size(218.dp).background(Brush.radialGradient(listOf(Violet.copy(alpha = .22f), Color.Transparent)), CircleShape))
        Box(
            Modifier
                .size(176.dp)
                .offset(y = floatY.dp)
                .graphicsLayer { rotationZ = tilt; shadowElevation = 28f; cameraDistance = 18f }
                .background(
                    Brush.linearGradient(listOf(Color(0xFFFFE4A6), Color(0xFFB77A28), Color(0xFF39230B))),
                    RoundedCornerShape(48.dp),
                ),
        )
        Text(
            mark,
            color = Color.White,
            fontSize = 88.sp,
            fontWeight = FontWeight.ExtraLight,
            modifier = Modifier.offset(y = floatY.dp).graphicsLayer { rotationZ = tilt * .45f },
        )
        Canvas(Modifier.size(210.dp)) {
            rotate(tilt * 3f, pivot = Offset(size.width * .5f, size.height * .5f)) {
                drawOval(
                    Aqua.copy(alpha = .72f),
                    topLeft = Offset(size.width * .04f, size.height * .36f),
                    size = Size(size.width * .92f, size.height * .28f),
                    style = Stroke(1.5.dp.toPx()),
                )
            }
        }
        Box(Modifier.align(Alignment.TopEnd).offset(x = (-28).dp, y = 32.dp).size(28.dp).background(Aqua, CircleShape))
        Box(Modifier.align(Alignment.BottomStart).offset(x = 22.dp, y = (-34).dp).size(13.dp).background(Color.White, CircleShape))
    }
}

@Composable
private fun PermissionEmblem() {
    val motion = rememberInfiniteTransition(label = "permission-hero")
    val pulse by motion.animateFloat(.94f, 1.04f, infiniteRepeatable(tween(2100, easing = FastOutSlowInEasing), RepeatMode.Reverse), label = "pulse")
    val spin by motion.animateFloat(0f, 360f, infiniteRepeatable(tween(18000, easing = LinearEasing)), label = "spin")
    Box(Modifier.size(210.dp), contentAlignment = Alignment.Center) {
        Canvas(Modifier.size(204.dp)) {
            rotate(spin, pivot = Offset(size.width * .5f, size.height * .5f)) {
                drawCircle(Aqua.copy(alpha = .55f), radius = size.minDimension * .47f, style = Stroke(1.dp.toPx()))
                drawCircle(Violet.copy(alpha = .8f), radius = 4.dp.toPx(), center = Offset(size.width * .96f, size.height * .5f))
            }
        }
        Box(Modifier.size(190.dp).graphicsLayer { scaleX = pulse; scaleY = pulse }.background(Violet.copy(alpha = .12f), CircleShape))
        Box(
            Modifier
                .size(140.dp)
                .graphicsLayer { rotationZ = spin * .035f; scaleX = pulse; scaleY = pulse }
                .background(Brush.linearGradient(listOf(Color(0xFFFFD987), Color(0xFF4A2E0B))), RoundedCornerShape(42.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(Icons.Rounded.Security, null, tint = Color.White, modifier = Modifier.size(76.dp))
        }
    }
}

// ---------------------------------------------------------------------------
// card content: welcome, onboarding, permission
// ---------------------------------------------------------------------------

@Composable
private fun WelcomeCard(start: () -> Unit) {
    Column(Modifier.fillMaxWidth()) {
        Stagger(0) {
            Text("PREMIUM SPORTS & ENTERTAINMENT", color = Aqua, fontSize = 10.sp, letterSpacing = 2.2.sp, fontWeight = FontWeight.Bold)
        }
        Spacer(Modifier.height(14.dp))
        Stagger(1) {
            Text("Every moment.\nBigger with NOVA.", color = Color.White, fontSize = 32.sp, lineHeight = 39.sp, fontWeight = FontWeight.SemiBold)
        }
        Spacer(Modifier.height(12.dp))
        Stagger(2) {
            Text("Live sports. Premium entertainment.\nOne cinematic experience.", color = Muted, fontSize = 14.sp, lineHeight = 22.sp)
        }
        Spacer(Modifier.height(26.dp))
        Stagger(3) { MainButton("Get started", start) }
        Spacer(Modifier.height(18.dp))
        Stagger(4) {
            Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                Text("YOUR FRONT ROW STARTS HERE", color = Muted.copy(alpha = .7f), fontSize = 9.sp, letterSpacing = 2.sp)
            }
        }
    }
}

@Composable
private fun OnboardCard(index: Int, next: () -> Unit) {
    val item = slides[index]
    Column(Modifier.fillMaxWidth()) {
        Stagger(0) {
            Text("0${index + 1}  /  03", color = Muted, fontSize = 11.sp, letterSpacing = 2.sp)
        }
        Spacer(Modifier.height(10.dp))
        Stagger(1) {
            Text(item.tag, color = Aqua, fontSize = 10.sp, letterSpacing = 2.5.sp, fontWeight = FontWeight.Bold)
        }
        Spacer(Modifier.height(12.dp))
        Stagger(2) {
            Text(item.title, color = Color.White, fontSize = 30.sp, lineHeight = 37.sp, fontWeight = FontWeight.SemiBold)
        }
        Spacer(Modifier.height(12.dp))
        Stagger(3) {
            Text(item.body, color = Muted, fontSize = 14.sp, lineHeight = 22.sp)
        }
        Spacer(Modifier.height(22.dp))
        Stagger(4) {
            Row(horizontalArrangement = Arrangement.spacedBy(7.dp)) {
                repeat(3) { i ->
                    Box(
                        Modifier
                            .width(if (i == index) 26.dp else 7.dp)
                            .height(6.dp)
                            .clip(CircleShape)
                            .background(if (i == index) Violet else Color.White.copy(alpha = .2f)),
                    )
                }
            }
        }
        Spacer(Modifier.height(24.dp))
        Stagger(5) { MainButton(if (index == 2) "Continue" else "Next", next) }
    }
}

@Composable
private fun PermissionCard(onEnable: () -> Unit, onSkip: () -> Unit) {
    Column(Modifier.fillMaxWidth()) {
        Stagger(0) {
            Text("YOUR PRIVACY, YOUR CHOICE", color = Aqua, fontSize = 10.sp, letterSpacing = 2.sp, fontWeight = FontWeight.Bold)
        }
        Spacer(Modifier.height(12.dp))
        Stagger(1) {
            Text("A little permission.\nOnly when it helps.", color = Color.White, fontSize = 28.sp, lineHeight = 35.sp, fontWeight = FontWeight.SemiBold)
        }
        Spacer(Modifier.height(12.dp))
        Stagger(2) {
            Text(
                "Notifications can keep you informed about important updates. You can say no now and change this later in Android settings.",
                color = Muted, fontSize = 14.sp, lineHeight = 22.sp,
            )
        }
        Spacer(Modifier.height(18.dp))
        Stagger(3) {
            Surface(color = Color.White.copy(alpha = .06f), shape = RoundedCornerShape(18.dp)) {
                Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Rounded.NotificationsActive, null, tint = Aqua, modifier = Modifier.size(26.dp))
                    Spacer(Modifier.width(14.dp))
                    Column {
                        Text("Notifications", color = Color.White, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                        Text("Optional · You stay in control", color = Muted, fontSize = 11.sp)
                    }
                }
            }
        }
        Spacer(Modifier.height(22.dp))
        Stagger(4) { MainButton("Enable notifications", onEnable) }
        Spacer(Modifier.height(8.dp))
        Stagger(5) {
            Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                Text(
                    "Not now",
                    color = Muted,
                    fontSize = 13.sp,
                    modifier = Modifier.clip(CircleShape).clickable { onSkip() }.padding(12.dp),
                )
            }
        }
    }
}

// ---------------------------------------------------------------------------
// Google sign-in
// ---------------------------------------------------------------------------

@Composable
private fun AuthTitle() {
    Column {
        Text("Welcome to NOVA", color = Color.White, fontSize = 30.sp, lineHeight = 36.sp, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(6.dp))
        Text("One secure sign-in. Your experience, ready.", color = Muted, fontSize = 13.sp)
    }
}

@Composable
private fun GoogleSignInCard(onSignInClick: () -> Unit, isLoading: Boolean, error: String?) {
    Column(Modifier.fillMaxWidth()) {
        Stagger(0) { Text("YOUR ACCOUNT, SIMPLIFIED", color = Aqua, fontSize = 10.sp, letterSpacing = 2.sp, fontWeight = FontWeight.Bold) }
        Spacer(Modifier.height(14.dp))
        Stagger(1) { Text("Continue with Google", color = Color.White, fontSize = 27.sp, lineHeight = 34.sp, fontWeight = FontWeight.SemiBold) }
        Spacer(Modifier.height(10.dp))
        Stagger(2) { Text("Use your Google account to securely access NOVA. Your session stays active until you choose to log out.", color = Muted, fontSize = 14.sp, lineHeight = 22.sp) }
        Spacer(Modifier.height(28.dp))
        Stagger(3) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(60.dp)
                    .clip(RoundedCornerShape(18.dp))
                    .background(Brush.horizontalGradient(listOf(Color(0xFFFFE7A8), Color(0xFFD6A64B), Color(0xFFB87924))))
                    .border(1.dp, Color(0xFFFFE3A3).copy(alpha = .55f), RoundedCornerShape(18.dp))
                    .clickable(enabled = !isLoading) { onSignInClick() },
                contentAlignment = Alignment.Center,
            ) {
                if (isLoading) {
                    val shimmer by rememberInfiniteTransition(label = "google-button-shimmer")
                        .animateFloat(
                            initialValue = -120f,
                            targetValue = 420f,
                            animationSpec = infiniteRepeatable(
                                animation = tween(1050, easing = LinearEasing),
                                repeatMode = RepeatMode.Restart,
                            ),
                            label = "google-shimmer-position",
                        )
                    Box(
                        Modifier
                            .offset(x = shimmer.dp)
                            .width(92.dp)
                            .height(60.dp)
                            .background(
                                Brush.horizontalGradient(
                                    listOf(
                                        Color.Transparent,
                                        Color.White.copy(alpha = .30f),
                                        Color.Transparent,
                                    ),
                                ),
                            ),
                    )
                }
                Row(
                    Modifier.fillMaxSize().padding(horizontal = 20.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.Center,
                ) {
                    if (isLoading) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(21.dp),
                            color = Color(0xFF24180A),
                            strokeWidth = 2.5.dp,
                        )
                        Spacer(Modifier.width(12.dp))
                        Text("Signing in...", color = Color(0xFF24180A), fontSize = 15.sp, fontWeight = FontWeight.Bold)
                    } else {
                        Text("G", color = Color(0xFF4285F4), fontSize = 23.sp, fontWeight = FontWeight.Bold)
                        Spacer(Modifier.width(13.dp))
                        Text("Continue with Google", color = Color(0xFF24180A), fontSize = 15.sp, fontWeight = FontWeight.Bold)
                    }
                }
            }
        }
        if (error != null) { Spacer(Modifier.height(14.dp)); Text(error, color = Color(0xFFFF8A80), fontSize = 12.sp, lineHeight = 18.sp) }
        Spacer(Modifier.height(22.dp))
        Stagger(4) { Text("Google sign-in is protected by Firebase Authentication.", color = Muted.copy(alpha = .75f), fontSize = 11.sp, lineHeight = 17.sp) }
    }
}

/** Fade + slide-up, played once when the item first appears. */
@Composable
private fun Stagger(index: Int, content: @Composable () -> Unit) {
    val p = remember { Animatable(0f) }
    LaunchedEffect(Unit) { p.animateTo(1f, tween(380 + index * 70, easing = EaseOutCubic)) }
    Box(
        Modifier
            .fillMaxWidth()
            .graphicsLayer {
                alpha = p.value
                translationY = 18.dp.toPx() * (1f - p.value)
            },
    ) { content() }
}

