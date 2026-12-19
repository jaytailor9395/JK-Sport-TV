package com.nova.starter

import android.widget.Toast
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.EaseInOutCubic
import androidx.compose.animation.core.EaseOutBack
import androidx.compose.animation.core.EaseOutCubic
import androidx.compose.animation.core.Easing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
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
import androidx.compose.material.icons.rounded.Person
import androidx.compose.material.icons.rounded.VerifiedUser
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextFieldDefaults
import androidx.compose.material3.TextField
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
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalContext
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
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlinx.coroutines.launch

/*
 * NOVA login / sign-up with the "layered waves" motion:
 *  1. logo halves fly in and snap together, brand text reveals
 *  2. gold wave layers rise from the bottom one by one
 *  3. the dark card rises, the waves squeeze into the header, brand moves top-left
 *  4. Sign up <-> Log in morphs the waves, swaps the title and re-staggers the form
 *
 * Palette (Ink / Violet(=gold) / Aqua(=cream) / Muted) is shared with MainActivity.kt.
 */

private val CardColor = Color(0xFF0B0F1A)

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

private fun seg(t: Float, a: Float, b: Float, e: Easing = LinearEasing): Float =
    e.transform(((t - a) / (b - a)).coerceIn(0f, 1f))

private fun mix(a: Float, b: Float, t: Float): Float = a + (b - a) * t

/** Y (px) where the header ends and the card begins. */
private fun headerBottom(t: Float, m: Float, h: Float): Float =
    mix(h, h * (.43f + .08f * m), seg(t, .62f, .95f, EaseInOutCubic))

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
// screen
// ---------------------------------------------------------------------------

@Composable
fun AuthScreen() {
    val ctx = LocalContext.current
    val focus = LocalFocusManager.current
    val scope = rememberCoroutineScope()

    val intro = remember { Animatable(0f) }   // splash -> login
    val mode = remember { Animatable(0f) }    // 0 = login, 1 = sign up
    var signup by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) { intro.animateTo(1f, tween(3400, easing = LinearEasing)) }

    val drift by rememberInfiniteTransition(label = "wave-drift")
        .animateFloat(0f, 1f, infiniteRepeatable(tween(9000, easing = LinearEasing), RepeatMode.Restart), label = "drift")

    fun switchTo(toSignup: Boolean) {
        if (intro.value < .95f || signup == toSignup) return
        focus.clearFocus()
        signup = toSignup
        scope.launch { mode.animateTo(if (toSignup) 1f else 0f, tween(800, easing = EaseInOutCubic)) }
    }

    BackHandler(enabled = signup) { switchTo(false) }

    fun toast(msg: String) = Toast.makeText(ctx, msg, Toast.LENGTH_SHORT).show()

    BoxWithConstraints(Modifier.fillMaxSize()) {
        val density = LocalDensity.current
        val hPx = with(density) { maxHeight.toPx() }
        val topInset = WindowInsets.statusBars.getTop(density)

        val t = intro.value
        val m = mode.value
        val top = headerBottom(t, m, hPx)

        // 1) waves
        Canvas(Modifier.fillMaxSize()) { drawWaves(t, m, drift, top) }

        // 2) brand: logo + NOVA
        Brand(t, m, topInset)

        // 3) back button (sign up only)
        Surface(
            onClick = { switchTo(false) },
            enabled = m > .5f,
            shape = CircleShape,
            color = Color.White.copy(alpha = .10f),
            modifier = Modifier
                .statusBarsPadding()
                .padding(start = 16.dp, top = 8.dp)
                .graphicsLayer { alpha = m },
        ) {
            Icon(Icons.Rounded.ArrowBack, null, tint = Color.White, modifier = Modifier.padding(12.dp).size(20.dp))
        }

        // 4) title (swaps between login / sign up)
        val titleP = seg(t, .80f, .95f, EaseOutCubic)
        Box(
            Modifier
                .fillMaxWidth()
                .graphicsLayer { alpha = titleP }
                .layout { meas, c ->
                    val p = meas.measure(c.copy(minHeight = 0))
                    val y = top - p.height - 38.dp.toPx() + (1f - titleP) * 16.dp.toPx()
                    layout(c.maxWidth, c.maxHeight) { p.place(0, y.roundToInt()) }
                }
                .padding(horizontal = 24.dp),
        ) {
            AnimatedContent(
                targetState = signup,
                contentAlignment = Alignment.BottomStart,
                transitionSpec = {
                    (fadeIn(tween(450)) + slideInVertically(tween(450)) { it / 4 }) togetherWith
                        (fadeOut(tween(250)) + slideOutVertically(tween(250)) { -it / 6 })
                },
                label = "auth-title",
            ) { s -> AuthTitle(s) }
        }

        // 5) card with wavy top edge + form
        Box(
            Modifier
                .fillMaxSize()
                .layout { meas, c ->
                    val topPx = (top - 30.dp.toPx()).roundToInt()
                    val hh = (c.maxHeight - topPx).coerceAtLeast(0)
                    val p = meas.measure(c.copy(minHeight = hh, maxHeight = hh))
                    layout(c.maxWidth, c.maxHeight) { p.place(0, topPx) }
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
                        targetState = signup,
                        transitionSpec = { fadeIn(tween(450)) togetherWith fadeOut(tween(200)) },
                        label = "auth-form",
                    ) { s ->
                        if (s) {
                            SignupForm(onLogin = { switchTo(false) }, onSubmit = { toast("Creating account...") })
                        } else {
                            LoginForm(onSignup = { switchTo(true) }, onSubmit = { toast("Logging in...") })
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

private fun DrawScope.drawWaves(t: Float, m: Float, drift: Float, band: Float) {
    val w = size.width
    val h = size.height
    waveLayers.forEachIndexed { i, layer ->
        val rise = seg(t, .40f + i * .035f, .62f + i * .035f, EaseOutCubic)
        val dy = (1f - rise) * (h + 80f)
        val ph = drift * 2f * PI.toFloat() + i * 1.3f
        val sway = sin(ph) * .012f

        val yl = band * (mix(layer.l, layer.ls, m) + sway) + dy
        val yr = band * (mix(layer.r, layer.rs, m) - sway) + dy
        val bend = band * (layer.bend + .02f * cos(ph))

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
    val textP = seg(t, .20f, .36f, EaseOutCubic)
    val move = seg(t, .56f, .90f, EaseInOutCubic)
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
// title + forms
// ---------------------------------------------------------------------------

@Composable
private fun AuthTitle(signup: Boolean) {
    Column {
        Text(
            if (signup) "Create\nSomething\nNew" else "Welcome Back",
            color = Color.White,
            fontSize = 34.sp,
            lineHeight = 40.sp,
            fontWeight = FontWeight.Light,
        )
        if (!signup) {
            Spacer(Modifier.height(6.dp))
            Text("Pick up right where you left off.", color = Muted, fontSize = 13.sp)
        }
    }
}

@Composable
private fun LoginForm(onSignup: () -> Unit, onSubmit: () -> Unit) {
    Column {
        Stagger(0) { AuthField("Email", Icons.Rounded.Email, keyboardType = KeyboardType.Email) }
        Stagger(1) { AuthField("Password", Icons.Rounded.Lock, password = true) }
        Stagger(2) {
            Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.CenterEnd) {
                Text(
                    "Forgot password?",
                    color = Violet,
                    fontSize = 12.sp,
                    modifier = Modifier.clip(CircleShape).clickable { }.padding(horizontal = 6.dp, vertical = 10.dp),
                )
            }
        }
        Spacer(Modifier.height(8.dp))
        Stagger(3) { MainButton("Log in", onSubmit) }
        Spacer(Modifier.height(22.dp))
        Stagger(4) { OrContinue() }
        Spacer(Modifier.height(16.dp))
        Stagger(5) { SocialRow() }
        Spacer(Modifier.height(18.dp))
        Stagger(6) { SwitchLine("New here? ", "Sign up", onSignup) }
    }
}

@Composable
private fun SignupForm(onLogin: () -> Unit, onSubmit: () -> Unit) {
    Column {
        Stagger(0) { AuthField("Full name", Icons.Rounded.Person) }
        Stagger(1) { AuthField("Email", Icons.Rounded.Email, keyboardType = KeyboardType.Email) }
        Stagger(2) { AuthField("Password", Icons.Rounded.Lock, password = true) }
        Stagger(3) { AuthField("Confirm password", Icons.Rounded.VerifiedUser, password = true) }
        Spacer(Modifier.height(22.dp))
        Stagger(4) { MainButton("Create account", onSubmit) }
        Spacer(Modifier.height(22.dp))
        Stagger(5) { OrContinue() }
        Spacer(Modifier.height(16.dp))
        Stagger(6) { SocialRow() }
        Spacer(Modifier.height(18.dp))
        Stagger(7) { SwitchLine("Already have an account? ", "Log in", onLogin) }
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

@Composable
private fun AuthField(
    label: String,
    icon: ImageVector,
    password: Boolean = false,
    keyboardType: KeyboardType = KeyboardType.Text,
) {
    var value by remember { mutableStateOf("") }
    var hidden by remember { mutableStateOf(true) }

    val trailing: (@Composable () -> Unit)? = if (password) {
        {
            IconButton(onClick = { hidden = !hidden }) {
                Icon(
                    if (hidden) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                    contentDescription = if (hidden) "Show password" else "Hide password",
                    modifier = Modifier.size(18.dp),
                )
            }
        }
    } else null

    TextField(
        value = value,
        onValueChange = { value = it },
        modifier = Modifier.fillMaxWidth(),
        singleLine = true,
        label = { Text(label, fontSize = 13.sp) },
        leadingIcon = { Icon(icon, null, Modifier.size(18.dp)) },
        trailingIcon = trailing,
        visualTransformation = if (password && hidden) PasswordVisualTransformation() else VisualTransformation.None,
        keyboardOptions = KeyboardOptions(keyboardType = if (password) KeyboardType.Password else keyboardType),
        colors = TextFieldDefaults.colors(
            focusedContainerColor = Color.Transparent,
            unfocusedContainerColor = Color.Transparent,
            focusedIndicatorColor = Violet,
            unfocusedIndicatorColor = Color.White.copy(alpha = .14f),
            cursorColor = Violet,
            focusedTextColor = Color.White,
            unfocusedTextColor = Color.White,
            focusedLabelColor = Violet,
            unfocusedLabelColor = Muted,
            focusedLeadingIconColor = Violet,
            unfocusedLeadingIconColor = Violet.copy(alpha = .8f),
            focusedTrailingIconColor = Muted,
            unfocusedTrailingIconColor = Muted,
        ),
    )
}

@Composable
private fun OrContinue() {
    Box(Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
        Text("or continue with", color = Muted.copy(alpha = .8f), fontSize = 11.sp, letterSpacing = 1.sp)
    }
}

// Monograms keep the project asset-free. Swap them for real brand icons (res/drawable) when ready.
private val socials = listOf("G", "f", "A", "D", "T")

@Composable
private fun SocialRow() {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
        socials.forEach { s ->
            val shape = RoundedCornerShape(14.dp)
            Box(
                Modifier
                    .size(width = 56.dp, height = 46.dp)
                    .clip(shape)
                    .background(Color.White.copy(alpha = .06f))
                    .border(1.dp, Color.White.copy(alpha = .12f), shape)
                    .clickable { },
                contentAlignment = Alignment.Center,
            ) {
                Text(s, color = Aqua, fontSize = 16.sp, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
private fun SwitchLine(text: String, action: String, onClick: () -> Unit) {
    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center, verticalAlignment = Alignment.CenterVertically) {
        Text(text, color = Muted, fontSize = 12.sp)
        Text(
            action,
            color = Violet,
            fontSize = 12.sp,
            fontWeight = FontWeight.Bold,
            modifier = Modifier.clip(CircleShape).clickable(onClick = onClick).padding(horizontal = 4.dp, vertical = 10.dp),
        )
    }
}
