package com.nova.starter

import android.Manifest
import android.content.pm.PackageManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Intent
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

class MainActivity : ComponentActivity() {
    private val askNotifications = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) {
            postEnabledNotification()
        } else {
            Toast.makeText(this, "Notifications are still off. You can enable them in Android Settings.", Toast.LENGTH_LONG).show()
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                NOTIFICATION_CHANNEL_ID,
                "Important updates",
                NotificationManager.IMPORTANCE_DEFAULT
            ).apply { description = "Helpful updates from NOVA" }
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }

    private fun postEnabledNotification() {
        if (!NotificationManagerCompat.from(this).areNotificationsEnabled()) {
            val settingsIntent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                .putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
            startActivity(settingsIntent)
            return
        }
        try {
            val notification = NotificationCompat.Builder(this, NOTIFICATION_CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentTitle("NOVA notifications enabled")
                .setContentText("You're all set. Important updates can reach you here.")
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setAutoCancel(true)
                .build()
            NotificationManagerCompat.from(this).notify(1001, notification)
            Toast.makeText(this, "Notifications enabled", Toast.LENGTH_SHORT).show()
        } catch (_: SecurityException) {
            Toast.makeText(this, "Please allow notifications in Android Settings.", Toast.LENGTH_LONG).show()
        }
    }
    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.statusBarColor = android.graphics.Color.rgb(5,7,11)
        window.navigationBarColor = android.graphics.Color.rgb(8,11,22)
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }
        createNotificationChannel()
        setContent {
            MaterialTheme {
                Experience(onNotify = {
                    if (Build.VERSION.SDK_INT >= 33 &&
                        ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                    ) {
                        askNotifications.launch(Manifest.permission.POST_NOTIFICATIONS)
                    } else {
                        postEnabledNotification()
                    }
                })
            }
        }
    }
}

internal data class Intro(val tag:String,val title:String,val body:String,val mark:String)
internal val slides = listOf(
    Intro("WELCOME TO NOVA","Every match.\nEvery moment.","Your premium destination for live sports, entertainment and unforgettable moments.","✦"),
    Intro("LIVE THE ACTION","Feel closer\nto every game.","Discover live action with a refined viewing experience designed around you.","◈"),
    Intro("YOUR NOVA","Your screen.\nYour experience.","Stay in control of your preferences and make every visit feel yours.","◎")
)

@Composable private fun Experience(onNotify:()->Unit) {
    Box(Modifier.fillMaxSize().background(Ink)) {
        Atmosphere()
        // The whole first-run flow (welcome, onboarding, permission, login/sign up) lives in NovaFlow.kt
        NovaFlow(onNotify)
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
