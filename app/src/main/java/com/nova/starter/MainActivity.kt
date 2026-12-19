package com.nova.starter

import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.SharedTransitionLayout
import androidx.compose.animation.scaleIn
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.PlayCircle
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.drawscope.*
import androidx.compose.animation.SharedTransitionScope
import androidx.compose.animation.AnimatedVisibilityScope
import androidx.compose.animation.rememberSharedContentState
import androidx.compose.animation.sharedElement

import android.Manifest
import android.content.pm.PackageManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Intent
import android.content.Context
import android.provider.Settings
import android.widget.Toast
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.animation.core.*
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ArrowBack
import androidx.compose.material.icons.rounded.ArrowForward
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.preferencesDataStore
import androidx.credentials.CredentialManager
import androidx.credentials.CustomCredential
import androidx.credentials.GetCredentialRequest
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.*
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

internal val Ink = Color(0xFF05070B)
internal val Violet = Color(0xFFD6A64B)
internal val Aqua = Color(0xFFFFE3A3)
internal val Muted = Color(0xFFB8AE9C)
private const val NOTIFICATION_CHANNEL_ID = "nova_updates"

private val Context.dataStore by preferencesDataStore(name = "nova_preferences")
private val ONBOARDING_COMPLETE = booleanPreferencesKey("onboarding_complete")

class MainActivity : ComponentActivity() {
    private val askNotifications = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) postEnabledNotification()
        else Toast.makeText(this, "Notifications are still off. You can enable them in Android Settings.", Toast.LENGTH_LONG).show()
    }
    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(NOTIFICATION_CHANNEL_ID, "Important updates", NotificationManager.IMPORTANCE_DEFAULT)
                .apply { description = "Helpful updates from NOVA" }
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }
    private fun postEnabledNotification() {
        if (!NotificationManagerCompat.from(this).areNotificationsEnabled()) {
            startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName)); return
        }
        try {
            val notification = NotificationCompat.Builder(this, NOTIFICATION_CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_dialog_info).setContentTitle("NOVA notifications enabled")
                .setContentText("You're all set. Important updates can reach you here.")
                .setPriority(NotificationCompat.PRIORITY_DEFAULT).setAutoCancel(true).build()
            NotificationManagerCompat.from(this).notify(1001, notification)
            Toast.makeText(this, "Notifications enabled", Toast.LENGTH_SHORT).show()
        } catch (_: SecurityException) { Toast.makeText(this, "Please allow notifications in Android Settings.", Toast.LENGTH_LONG).show() }
    }
    private suspend fun signInWithGoogle() {
        val option = GetGoogleIdOption.Builder().setFilterByAuthorizedAccounts(false)
            .setServerClientId(getString(R.string.default_web_client_id)).setAutoSelectEnabled(false).build()
        val request = GetCredentialRequest.Builder().addCredentialOption(option).build()
        val credential = CredentialManager.create(this).getCredential(this, request).credential
        if (credential is CustomCredential && credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL) {
            val token = GoogleIdTokenCredential.createFrom(credential.data)
            FirebaseAuth.getInstance().signInWithCredential(GoogleAuthProvider.getCredential(token.idToken, null)).await()
        } else throw IllegalStateException("Google did not return a valid sign-in credential.")
    }
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen(); super.onCreate(savedInstanceState); FirebaseApp.initializeApp(this)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.statusBarColor = android.graphics.Color.rgb(5,7,11); window.navigationBarColor = android.graphics.Color.rgb(8,11,22)
        WindowInsetsControllerCompat(window, window.decorView).apply { isAppearanceLightStatusBars = false; isAppearanceLightNavigationBars = false }
        createNotificationChannel()
        setContent {
            val auth = remember { FirebaseAuth.getInstance() }
            var currentUser by remember { mutableStateOf(auth.currentUser) }
            DisposableEffect(auth) {
                val listener = FirebaseAuth.AuthStateListener { currentUser = it.currentUser }
                auth.addAuthStateListener(listener); onDispose { auth.removeAuthStateListener(listener) }
            }
            val onboarding by remember { dataStore.data.map { it[ONBOARDING_COMPLETE] ?: false } }.collectAsState(initial = null)
            val appScope = rememberCoroutineScope()
            var loading by remember { mutableStateOf(false) }
            var error by remember { mutableStateOf<String?>(null) }
            MaterialTheme {
                if (onboarding == null) Box(Modifier.fillMaxSize().background(Ink))
                else Experience(
                    onNotify = {
                        if (Build.VERSION.SDK_INT >= 33 && ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
                            askNotifications.launch(Manifest.permission.POST_NOTIFICATIONS) else postEnabledNotification()
                    },
                    initialStage = if (onboarding == true) 5 else 0,
                    onOnboardingComplete = { appScope.launch { dataStore.edit { it[ONBOARDING_COMPLETE] = true } } },
                    onGoogleSignIn = {
                        loading = true; error = null
                        try { signInWithGoogle() }
                        catch (e: Exception) { error = e.localizedMessage?.takeIf { it.isNotBlank() } ?: "Google sign-in could not be completed. Please try again." }
                        finally { loading = false }
                    },
                    isAuthLoading = loading, authError = error, user = currentUser, onLogout = { auth.signOut() },
                )
            }
        }
    }
}

@OptIn(ExperimentalSharedTransitionApi::class)
@Composable
private fun NovaHome(user: FirebaseUser?, onLogout: () -> Unit) {
    var selectedMatch by remember { mutableStateOf<NovaMatch?>(null) }

    SharedTransitionLayout {
        AnimatedContent(
            targetState = selectedMatch,
            transitionSpec = {
                (fadeIn(tween(260)) + scaleIn(initialScale = .96f, animationSpec = tween(420))) togetherWith
                    fadeOut(tween(180))
            },
            label = "nova-home-player"
        ) { match ->
            if (match == null) {
                NovaHomeFeed(
                    user = user,
                    onLogout = onLogout,
                    onMatchClick = { selectedMatch = it },
                    playerTransition = this
                )
            } else {
                NovaPlayerSurface(
                    match = match,
                    onBack = { selectedMatch = null },
                    playerTransition = this
                )
            }
        }
    }
}

private data class NovaMatch(
    val id: String,
    val competition: String,
    val title: String,
    val teams: String,
    val accent: Color
)

private val novaMatches = listOf(
    NovaMatch("nova-live-1", "CRICKET • INTERNATIONAL", "India vs Australia", "IND  •  AUS", Color(0xFFFFD477)),
    NovaMatch("nova-live-2", "FOOTBALL • LEAGUE", "Real Madrid vs Barcelona", "RMA  •  BAR", Color(0xFFE8B95E)),
    NovaMatch("nova-live-3", "CRICKET • T20", "Mumbai vs Chennai", "MUM  •  CHE", Color(0xFFFFE3A3))
)

@OptIn(ExperimentalSharedTransitionApi::class)
@Composable
private fun SharedTransitionScope.NovaHomeFeed(
    user: FirebaseUser?,
    onLogout: () -> Unit,
    onMatchClick: (NovaMatch) -> Unit,
    playerTransition: AnimatedVisibilityScope
) {
    val listState = rememberLazyListState()
    val collapseTarget by remember {
        derivedStateOf {
            if (listState.firstVisibleItemIndex > 0) 1f
            else (listState.firstVisibleItemScrollOffset / 150f).coerceIn(0f, 1f)
        }
    }
    val collapse by animateFloatAsState(
        targetValue = collapseTarget,
        animationSpec = spring(dampingRatio = .86f, stiffness = 260f),
        label = "nova-header-collapse"
    )

    Box(Modifier.fillMaxSize().background(Ink)) {
        LazyColumn(
            state = listState,
            modifier = Modifier.fillMaxSize(),
            contentPadding = PaddingValues(bottom = 36.dp)
        ) {
            item(key = "wave-header") {
                NovaHomeWaveHeader(collapse)
            }
            item(key = "welcome") {
                Column(Modifier.padding(start = 22.dp, end = 22.dp, top = 20.dp, bottom = 22.dp)) {
                    Text("YOUR NOVA EXPERIENCE", color = Aqua, fontSize = 10.sp, letterSpacing = 2.2.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(9.dp))
                    Text("Welcome home.", color = Color.White, fontSize = 30.sp, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(7.dp))
                    Text(
                        user?.displayName?.let { "Good to see you, $it." } ?: "Your next big moment starts here.",
                        color = Muted, fontSize = 14.sp
                    )
                }
            }
            item(key = "live-heading") {
                Text(
                    "LIVE NOW",
                    color = Aqua,
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = 2.2.sp,
                    modifier = Modifier.padding(start = 22.dp, end = 22.dp, top = 8.dp, bottom = 9.dp)
                )
            }
            itemsIndexed(novaMatches, key = { _, match -> match.id }) { index, match ->
                NovaStaggerRow(index) {
                    NovaMatchCard(match, playerTransition) { onMatchClick(match) }
                }
            }
            item(key = "continue-heading") {
                NovaStaggerRow(3) {
                    Text(
                        "YOUR NOVA SPACE",
                        color = Aqua,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        letterSpacing = 2.2.sp,
                        modifier = Modifier.padding(start = 22.dp, top = 26.dp, bottom = 12.dp)
                    )
                }
            }
            item(key = "account-card") {
                NovaStaggerRow(4) {
                    Surface(
                        color = Color(0xFF111923),
                        shape = RoundedCornerShape(22.dp),
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 20.dp)
                    ) {
                        Column(Modifier.padding(20.dp)) {
                            Text("Your account", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
                            Spacer(Modifier.height(7.dp))
                            Text(user?.email ?: "Signed in to NOVA", color = Muted, fontSize = 13.sp)
                            Spacer(Modifier.height(18.dp))
                            Text(
                                "LOG OUT  →",
                                color = Aqua,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                modifier = Modifier.clickable { onLogout() }
                            )
                        }
                    }
                }
            }
        }

        AnimatedVisibility(
            visible = collapse > .55f,
            enter = fadeIn(tween(180)) + slideInVertically(tween(220)) { -it / 2 },
            exit = fadeOut(tween(140)) + slideOutVertically(tween(180)) { -it / 2 },
            modifier = Modifier.align(Alignment.TopCenter)
        ) {
            Row(
                Modifier.fillMaxWidth()
                    .background(Color(0xF205070B))
                    .statusBarsPadding()
                    .padding(horizontal = 22.dp, vertical = 13.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("NOVA", color = Aqua, fontSize = 18.sp, fontWeight = FontWeight.Bold, letterSpacing = 4.sp)
                Spacer(Modifier.weight(1f))
                Icon(
                    Icons.Rounded.Search,
                    contentDescription = "Search",
                    tint = Aqua,
                    modifier = Modifier.size(25.dp).clickable { /* Search can be connected here. */ }
                )
            }
        }
    }
}

@Composable
private fun NovaHomeWaveHeader(collapse: Float) {
    val headerHeight by animateDpAsState(
        targetValue = 184.dp - 72.dp * collapse,
        animationSpec = spring(dampingRatio = .88f, stiffness = 250f),
        label = "nova-wave-height"
    )
    Box(
        Modifier.fillMaxWidth().height(headerHeight)
            .clip(RoundedCornerShape(bottomStart = 28.dp, bottomEnd = 28.dp))
            .background(Ink)
    ) {
        Canvas(Modifier.fillMaxSize()) {
            val w = size.width
            val h = size.height
            val bands = listOf(
                Triple(Color(0xFF3A2610), .36f, .08f),
                Triple(Color(0xFF8C520B), .52f, .10f),
                Triple(Color(0xFFD6A12F), .68f, .09f),
                Triple(Color(0xFFFFE3A3), .82f, .08f)
            )
            bands.forEachIndexed { index, band ->
                val y = h * (band.second - collapse * .18f)
                val bend = h * band.third
                val path = Path().apply {
                    moveTo(0f, y)
                    cubicTo(w * .28f, y - bend, w * .68f, y + bend, w, y - bend * .25f)
                    lineTo(w, h)
                    lineTo(0f, h)
                    close()
                }
                drawPath(path, band.first)
            }
        }
        Row(
            Modifier.fillMaxWidth().statusBarsPadding().padding(horizontal = 22.dp, vertical = 13.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("NOVA", color = Color(0xFFFFE3A3), fontSize = 18.sp, fontWeight = FontWeight.Bold, letterSpacing = 4.sp)
            Spacer(Modifier.weight(1f))
            Icon(Icons.Rounded.Search, contentDescription = "Search", tint = Color(0xFFFFE3A3), modifier = Modifier.size(24.dp))
        }
    }
}

@OptIn(ExperimentalSharedTransitionApi::class)
@Composable
private fun SharedTransitionScope.NovaMatchCard(
    match: NovaMatch,
    playerTransition: AnimatedVisibilityScope,
    onClick: () -> Unit
) {
    Surface(
        color = Color(0xFF111923),
        shape = RoundedCornerShape(22.dp),
        modifier = Modifier.fillMaxWidth()
            .padding(horizontal = 20.dp, vertical = 7.dp)
            .sharedElement(
                rememberSharedContentState(key = "nova-match-${match.id}"),
                animatedVisibilityScope = playerTransition
            )
            .clickable { onClick() }
    ) {
        Column(Modifier.padding(18.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(match.competition, color = Aqua, fontSize = 9.sp, letterSpacing = 1.5.sp, fontWeight = FontWeight.Bold)
                Spacer(Modifier.weight(1f))
                Text("● LIVE", color = Color(0xFFFF7777), fontSize = 10.sp, fontWeight = FontWeight.Bold)
            }
            Spacer(Modifier.height(17.dp))
            Text(match.title, color = Color.White, fontSize = 21.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(6.dp))
            Text(match.teams, color = Muted, fontSize = 12.sp, letterSpacing = 1.4.sp)
            Spacer(Modifier.height(16.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("WATCH LIVE", color = Aqua, fontSize = 11.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.4.sp)
                Spacer(Modifier.weight(1f))
                Icon(Icons.Rounded.ArrowForward, contentDescription = null, tint = Aqua, modifier = Modifier.size(18.dp))
            }
        }
    }
}

@OptIn(ExperimentalSharedTransitionApi::class)
@Composable
private fun SharedTransitionScope.NovaPlayerSurface(
    match: NovaMatch,
    onBack: () -> Unit,
    playerTransition: AnimatedVisibilityScope
) {
    Column(
        Modifier.fillMaxSize().background(Ink).statusBarsPadding().navigationBarsPadding()
    ) {
        Row(
            Modifier.fillMaxWidth().padding(horizontal = 20.dp, vertical = 16.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                Icons.Rounded.ArrowBack,
                contentDescription = "Back",
                tint = Aqua,
                modifier = Modifier.size(25.dp).clickable { onBack() }
            )
            Spacer(Modifier.width(16.dp))
            Text("NOVA PLAYER", color = Aqua, fontSize = 15.sp, fontWeight = FontWeight.Bold, letterSpacing = 2.5.sp)
        }
        Surface(
            color = Color(0xFF111923),
            shape = RoundedCornerShape(22.dp),
            modifier = Modifier.fillMaxWidth().height(235.dp).padding(horizontal = 12.dp)
                .sharedElement(
                    rememberSharedContentState(key = "nova-match-${match.id}"),
                    animatedVisibilityScope = playerTransition
                )
        ) {
            Box(contentAlignment = Alignment.Center) {
                Canvas(Modifier.fillMaxSize()) {
                    drawRect(Brush.linearGradient(listOf(Color(0xFF2A1B0C), Color(0xFF080D15))))
                    drawCircle(Aqua.copy(alpha = .10f), size.minDimension * .38f, center = center)
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Icon(Icons.Rounded.PlayCircle, contentDescription = null, tint = Aqua, modifier = Modifier.size(54.dp))
                    Spacer(Modifier.height(8.dp))
                    Text("PLAYER READY", color = Aqua, fontSize = 11.sp, fontWeight = FontWeight.Bold, letterSpacing = 2.sp)
                }
            }
        }
        Text(match.title, color = Color.White, fontSize = 23.sp, fontWeight = FontWeight.Bold, modifier = Modifier.padding(start = 22.dp, top = 22.dp, end = 22.dp))
        Text(match.competition, color = Muted, fontSize = 11.sp, letterSpacing = 1.5.sp, modifier = Modifier.padding(horizontal = 22.dp, vertical = 8.dp))
        Text("Connect your live stream source here to play this match.", color = Muted, fontSize = 13.sp, modifier = Modifier.padding(horizontal = 22.dp, vertical = 10.dp))
    }
}

@Composable
private fun NovaStaggerRow(index: Int, content: @Composable () -> Unit) {
    var visible by remember { mutableStateOf(false) }
    val offset = remember { Animatable(22f) }
    val alpha = remember { Animatable(0f) }
    LaunchedEffect(Unit) {
        kotlinx.coroutines.delay(index * 95L)
        visible = true
        launch { offset.animateTo(0f, tween(430, easing = FastOutSlowInEasing)) }
        launch { alpha.animateTo(1f, tween(380)) }
    }
    Box(Modifier.graphicsLayer { translationY = offset.value; this.alpha = alpha.value }) {
        content()
    }
}

internal data class Intro(val tag:String,val title:String,val body:String,val mark:String)
internal val slides = listOf(
    Intro("WELCOME TO NOVA","Every match.\nEvery moment.","Your premium destination for live sports, entertainment and unforgettable moments.","✦"),
    Intro("LIVE THE ACTION","Feel closer\nto every game.","Discover live action with a refined viewing experience designed around you.","◈"),
    Intro("YOUR NOVA","Your screen.\nYour experience.","Stay in control of your preferences and make every visit feel yours.","◎")
)

@Composable
private fun Experience(onNotify: () -> Unit, initialStage: Int, onOnboardingComplete: () -> Unit,
    onGoogleSignIn: suspend () -> Unit, isAuthLoading: Boolean, authError: String?, user: FirebaseUser?, onLogout: () -> Unit) {
    if (user != null) NovaHome(user, onLogout)
    else Box(Modifier.fillMaxSize().background(Ink)) {
        Atmosphere()
        NovaFlow(onNotify, initialStage, onOnboardingComplete, onGoogleSignIn, isAuthLoading, authError)
    }
}

@Composable private fun Atmosphere() {
    val t = rememberInfiniteTransition(label="ambient-motion")
    val drift by t.animateFloat(-34f, 34f, infiniteRepeatable(tween(7200, easing=LinearEasing), RepeatMode.Reverse), label="drift")
    val pulse by t.animateFloat(.55f, 1f, infiniteRepeatable(tween(2100, easing=FastOutSlowInEasing), RepeatMode.Reverse), label="pulse")
    val sweep by t.animateFloat(0f, 360f, infiniteRepeatable(tween(26000, easing=LinearEasing)), label="sweep")
    Canvas(Modifier.fillMaxSize()) {
        val w=size.width; val h=size.height
        drawCircle(Brush.radialGradient(listOf(Violet.copy(alpha=.30f*pulse),Color.Transparent)),size.minDimension*.66f,androidx.compose.ui.geometry.Offset(w*.86f,h*.18f+drift))
        drawCircle(Brush.radialGradient(listOf(Aqua.copy(alpha=.17f),Color.Transparent)),size.minDimension*.54f,androidx.compose.ui.geometry.Offset(w*.02f,h*.82f-drift))
        // Soft diagonal energy beam
        rotate(sweep, pivot=androidx.compose.ui.geometry.Offset(w*.5f, h*.5f)) {
            drawRect(Brush.linearGradient(listOf(Color.Transparent, Violet.copy(alpha=.055f), Color.Transparent)), topLeft=androidx.compose.ui.geometry.Offset(0f,h*.22f), size=androidx.compose.ui.geometry.Size(w,h*.13f))
        }
        // Multi-depth particle field with independent drift and twinkle
        repeat(58) { i ->
            val x=((i*73)%997)/997f*w
            val baseY=((i*137)%991)/991f*h
            val phase=(i%7)*.31f
            val y=baseY + drift*(.16f+(i%4)*.11f) + kotlin.math.sin((sweep/57f)+phase)* (4f+(i%5)*2f)
            val radius=if(i%9==0) 2.4f else if(i%3==0) 1.5f else .85f
            val alpha=(.15f+(i%5)*.075f)*pulse
            drawCircle(if(i%6==0) Aqua.copy(alpha=alpha) else Color.White.copy(alpha=alpha),radius,androidx.compose.ui.geometry.Offset(x,y))
        }
    }
}

@Composable internal fun Orb() {
    val t=rememberInfiniteTransition(label="orb-motion")
    val bob by t.animateFloat(-11f,11f,infiniteRepeatable(tween(2600,easing=FastOutSlowInEasing),RepeatMode.Reverse),label="bob")
    val spin by t.animateFloat(0f,360f,infiniteRepeatable(tween(14000,easing=LinearEasing)),label="spin")
    val breathe by t.animateFloat(.96f,1.035f,infiniteRepeatable(tween(2300,easing=FastOutSlowInEasing),RepeatMode.Reverse),label="breathe")
    Box(Modifier.size(238.dp).offset(y=bob.dp).graphicsLayer { scaleX=breathe; scaleY=breathe },contentAlignment=Alignment.Center) {
        Box(Modifier.size(214.dp).blur(34.dp).background(Violet.copy(alpha=.30f),CircleShape))
        Canvas(Modifier.size(230.dp)) {
            rotate(spin, pivot=androidx.compose.ui.geometry.Offset(size.width*.5f, size.height*.5f)) {
                drawOval(Color.White.copy(alpha=.48f),topLeft=androidx.compose.ui.geometry.Offset(size.width*.05f,size.height*.31f),size=androidx.compose.ui.geometry.Size(size.width*.90f,size.height*.38f),style=androidx.compose.ui.graphics.drawscope.Stroke(1.6.dp.toPx()))
                drawCircle(Aqua,radius=4.dp.toPx(),center=androidx.compose.ui.geometry.Offset(size.width*.94f,size.height*.49f))
            }
            rotate(-spin*.62f, pivot=androidx.compose.ui.geometry.Offset(size.width*.5f, size.height*.5f)) {
                drawOval(Violet.copy(alpha=.75f),topLeft=androidx.compose.ui.geometry.Offset(size.width*.13f,size.height*.20f),size=androidx.compose.ui.geometry.Size(size.width*.74f,size.height*.60f),style=androidx.compose.ui.graphics.drawscope.Stroke(1.dp.toPx()))
            }
        }
        Canvas(Modifier.size(184.dp)) {
            drawCircle(Brush.radialGradient(listOf(Color(0xFFFFF1D0),Color(0xFFE0AD55),Color(0xFF8C5A1B),Color(0xFF24180A))))
            drawCircle(Brush.linearGradient(listOf(Color.White.copy(alpha=.72f),Color.Transparent)),radius=size.minDimension*.42f,center=androidx.compose.ui.geometry.Offset(size.width*.32f,size.height*.23f),style=androidx.compose.ui.graphics.drawscope.Stroke(3.dp.toPx()))
            drawCircle(Color.White.copy(alpha=.20f),radius=size.minDimension*.49f,style=androidx.compose.ui.graphics.drawscope.Stroke(1.dp.toPx()))
        }
        Text("N",color=Color(0xFFFFF1D0),fontSize=66.sp,fontWeight=FontWeight.Light)
        Box(Modifier.align(Alignment.TopEnd).offset(x=(-17).dp,y=32.dp).size(13.dp).background(Aqua,CircleShape))
        Box(Modifier.align(Alignment.BottomStart).offset(x=18.dp,y=(-31).dp).size(9.dp).background(Color.White,CircleShape))
    }
}

@Composable internal fun MainButton(label:String,action:()->Unit) {
    Button(onClick=action,modifier=Modifier.fillMaxWidth().height(58.dp),shape=RoundedCornerShape(19.dp),colors=ButtonDefaults.buttonColors(containerColor=Color(0xFFD6A64B),contentColor=Color(0xFF171006)),elevation=ButtonDefaults.buttonElevation(defaultElevation=8.dp,pressedElevation=1.dp)) {
        Text(label,fontSize=15.sp,fontWeight=FontWeight.SemiBold); Spacer(Modifier.width(10.dp)); Icon(Icons.Rounded.ArrowForward,null,modifier=Modifier.size(18.dp))
    }
}
