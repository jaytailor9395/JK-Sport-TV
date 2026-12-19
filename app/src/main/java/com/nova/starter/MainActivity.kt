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
import androidx.compose.ui.graphics.*
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val Ink = Color(0xFF080B16)
private val Violet = Color(0xFF806BFF)
private val Aqua = Color(0xFF5CE1E6)
private val Muted = Color(0xFF9CA6C4)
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
        window.statusBarColor = android.graphics.Color.rgb(8,11,22)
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

private data class Intro(val tag:String,val title:String,val body:String,val mark:String)
private val slides = listOf(
    Intro("A FRESH START","A clearer way\nto get things done.","A thoughtfully designed space that keeps your everyday experience simple and beautiful.","✦"),
    Intro("MADE TO FLOW","Everything feels\nnaturally connected.","Enjoy fluid movement, delightful details and an interface that responds to your touch.","◈"),
    Intro("YOUR SPACE","Built around\nyou and your choices.","You stay in control. Choose what to enable, and change your preferences whenever you like.","◎")
)

@Composable private fun Experience(onNotify:()->Unit) {
    var stage by remember { mutableIntStateOf(0) }
    Box(Modifier.fillMaxSize().background(Ink)) {
        Atmosphere()
        Box(Modifier.fillMaxSize().safeDrawingPadding()) {
        AnimatedContent(stage, transitionSpec = {
            (fadeIn(tween(380))+slideInHorizontally(tween(380)){it/9}) togetherWith
                (fadeOut(tween(240))+slideOutHorizontally(tween(240)) {-it/12})
        }, label="first-run-flow") { s ->
            when(s) {
                0 -> Welcome { stage=1 }
                in 1..3 -> Onboarding(s-1, back={stage=s-1}, next={stage=if(s==3)4 else s+1}, skip={stage=4})
                else -> Permissions(onNotify=onNotify, finish={stage=4})
            }
        }
        }
    }
}

@Composable private fun Atmosphere() {
    val t= rememberInfiniteTransition(label="ambient")
    val drift by t.animateFloat(-22f,22f,infiniteRepeatable(tween(5000),RepeatMode.Reverse),label="drift")
    Canvas(Modifier.fillMaxSize()) {
        drawCircle(Brush.radialGradient(listOf(Violet.copy(alpha=.26f),Color.Transparent)),size.minDimension*.58f,androidx.compose.ui.geometry.Offset(size.width*.84f,size.height*.2f+drift))
        drawCircle(Brush.radialGradient(listOf(Aqua.copy(alpha=.13f),Color.Transparent)),size.minDimension*.46f,androidx.compose.ui.geometry.Offset(size.width*.02f,size.height*.8f-drift))
        repeat(36) { i ->
            val x=((i*73)%997)/997f*size.width; val y=((i*137)%991)/991f*size.height
            drawCircle(Color.White.copy(alpha=.22f+(i%4)*.11f),if(i%5==0)1.8f else 1f,androidx.compose.ui.geometry.Offset(x,y+drift*(i%3)*.12f))
        }
    }
}

@Composable private fun Orb() {
    val t=rememberInfiniteTransition(label="orb-motion")
    val bob by t.animateFloat(-9f,9f,infiniteRepeatable(tween(2500,easing=FastOutSlowInEasing),RepeatMode.Reverse),label="bob")
    Box(Modifier.size(218.dp).offset(y=bob.dp),contentAlignment=Alignment.Center) {
        Box(Modifier.size(202.dp).blur(30.dp).background(Violet.copy(alpha=.28f),CircleShape))
        Canvas(Modifier.size(190.dp)) {
            drawCircle(Brush.radialGradient(listOf(Color(0xFFE0DCFF),Color(0xFF8C7BFF),Color(0xFF342A79),Color(0xFF10172D))))
            drawCircle(Brush.linearGradient(listOf(Color.White.copy(alpha=.6f),Color.Transparent)),radius=size.minDimension*.43f,center=androidx.compose.ui.geometry.Offset(size.width*.34f,size.height*.25f),style=androidx.compose.ui.graphics.drawscope.Stroke(3.dp.toPx()))
            drawCircle(Color.White.copy(alpha=.18f),radius=size.minDimension*.49f,style=androidx.compose.ui.graphics.drawscope.Stroke(1.dp.toPx()))
        }
        Text("N",color=Color.White,fontSize=66.sp,fontWeight=FontWeight.Light)
        Box(Modifier.align(Alignment.TopEnd).offset(x=(-14).dp,y=25.dp).size(14.dp).background(Aqua,CircleShape))
        Box(Modifier.align(Alignment.BottomStart).offset(x=18.dp,y=(-30).dp).size(9.dp).background(Color.White,CircleShape))
    }
}

@Composable private fun Welcome(start:()->Unit) {
    var drag by remember { mutableFloatStateOf(0f) }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal=28.dp).pointerInput(Unit){detectDragGestures{c,d->c.consume();drag=(drag+d.x/25f).coerceIn(-10f,10f)}},horizontalAlignment=Alignment.CenterHorizontally) {
        Spacer(Modifier.height(12.dp))
        Column(horizontalAlignment=Alignment.CenterHorizontally) {
            Text("N O V A",color=Color.White,fontSize=17.sp,fontWeight=FontWeight.Bold,letterSpacing=5.sp)
            Text("A NEW KIND OF EXPERIENCE",color=Muted,fontSize=9.sp,letterSpacing=2.5.sp)
        }
        Spacer(Modifier.height(20.dp))
        Orb()
        Spacer(Modifier.height(16.dp))
        Column(horizontalAlignment=Alignment.CenterHorizontally) {
            Text("Welcome to\nyour next chapter.",color=Color.White,fontSize=34.sp,lineHeight=41.sp,fontWeight=FontWeight.SemiBold,textAlign=TextAlign.Center)
            Spacer(Modifier.height(14.dp))
            Text("A fresh space. Thoughtful details.\nMade to move with you.",color=Muted,fontSize=14.sp,lineHeight=22.sp,textAlign=TextAlign.Center)
        }
        Column(Modifier.fillMaxWidth(),horizontalAlignment=Alignment.CenterHorizontally) {
            MainButton("Get started",start)
            Spacer(Modifier.height(24.dp))
            Text("DESIGNED TO FEEL DIFFERENT",color=Muted.copy(alpha=.7f),fontSize=9.sp,letterSpacing=2.sp)
            Spacer(Modifier.height(18.dp))
        }
    }
}

@Composable private fun Onboarding(index:Int,back:()->Unit,next:()->Unit,skip:()->Unit) {
    val item=slides[index]
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal=26.dp),horizontalAlignment=Alignment.CenterHorizontally) {
        Row(Modifier.fillMaxWidth().padding(top=12.dp),horizontalArrangement=Arrangement.SpaceBetween,verticalAlignment=Alignment.CenterVertically) {
            Surface(onClick=back,shape=CircleShape,color=Color.White.copy(alpha=.08f)){Icon(Icons.Rounded.ArrowBack,null,tint=Color.White,modifier=Modifier.padding(12.dp).size(20.dp))}
            Text("0${index+1}  /  03",color=Muted,fontSize=11.sp,letterSpacing=2.sp)
            Text("Skip",color=Muted,fontSize=13.sp,modifier=Modifier.clip(CircleShape).clickable{skip()}.padding(10.dp))
        }
        Spacer(Modifier.height(22.dp))
        Box(Modifier.size(220.dp),contentAlignment=Alignment.Center) {
            Box(Modifier.size(218.dp).background(Violet.copy(alpha=.09f),CircleShape))
            Box(Modifier.size(176.dp).background(Brush.linearGradient(listOf(Color(0xFF9C8FFF),Color(0xFF30276B))),RoundedCornerShape(48.dp)))
            Text(item.mark,color=Color.White,fontSize=88.sp,fontWeight=FontWeight.ExtraLight)
            Box(Modifier.align(Alignment.TopEnd).offset(x=(-28).dp,y=32.dp).size(28.dp).background(Aqua,CircleShape))
            Box(Modifier.align(Alignment.BottomStart).offset(x=22.dp,y=(-34).dp).size(13.dp).background(Color.White,CircleShape))
        }
        Spacer(Modifier.height(24.dp))
        Text(item.tag,color=Aqua,fontSize=10.sp,letterSpacing=2.5.sp,fontWeight=FontWeight.Bold)
        Spacer(Modifier.height(15.dp))
        Text(item.title,color=Color.White,fontSize=31.sp,lineHeight=38.sp,fontWeight=FontWeight.SemiBold,textAlign=TextAlign.Center)
        Spacer(Modifier.height(14.dp))
        Text(item.body,color=Muted,fontSize=14.sp,lineHeight=22.sp,textAlign=TextAlign.Center)
        Spacer(Modifier.height(32.dp))
        Row(horizontalArrangement=Arrangement.spacedBy(7.dp)){repeat(3){i->Box(Modifier.width(if(i==index)26.dp else 7.dp).height(6.dp).clip(CircleShape).background(if(i==index)Violet else Color.White.copy(alpha=.2f)))}}
        Spacer(Modifier.height(30.dp))
        MainButton(if(index==2)"Continue" else "Next",next)
        Spacer(Modifier.height(18.dp))
    }
}

@Composable private fun Permissions(onNotify:()->Unit,finish:()->Unit) {
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal=26.dp),horizontalAlignment=Alignment.CenterHorizontally) {
        Spacer(Modifier.height(16.dp))
        Box(Modifier.size(210.dp),contentAlignment=Alignment.Center) {
            Box(Modifier.size(190.dp).background(Violet.copy(alpha=.1f),CircleShape))
            Box(Modifier.size(140.dp).background(Brush.linearGradient(listOf(Color(0xFF8F7EFF),Color(0xFF28205F))),RoundedCornerShape(42.dp)),contentAlignment=Alignment.Center) {
                Icon(Icons.Rounded.Security,null,tint=Color.White,modifier=Modifier.size(76.dp))
            }
        }
        Spacer(Modifier.height(22.dp))
        Column(horizontalAlignment=Alignment.CenterHorizontally) {
            Text("YOUR PRIVACY, YOUR CHOICE",color=Aqua,fontSize=10.sp,letterSpacing=2.sp,fontWeight=FontWeight.Bold)
            Spacer(Modifier.height(16.dp))
            Text("A little permission.\nOnly when it helps.",color=Color.White,fontSize=30.sp,lineHeight=38.sp,fontWeight=FontWeight.SemiBold,textAlign=TextAlign.Center)
            Spacer(Modifier.height(14.dp))
            Text("Notifications can keep you informed about important updates. You can say no now and change this later in Android settings.",color=Muted,fontSize=14.sp,lineHeight=22.sp,textAlign=TextAlign.Center)
            Spacer(Modifier.height(22.dp))
            Surface(color=Color.White.copy(alpha=.06f),shape=RoundedCornerShape(18.dp)) {
                Row(Modifier.fillMaxWidth().padding(16.dp),verticalAlignment=Alignment.CenterVertically) {
                    Icon(Icons.Rounded.NotificationsActive,null,tint=Aqua,modifier=Modifier.size(26.dp)); Spacer(Modifier.width(14.dp))
                    Column { Text("Notifications",color=Color.White,fontWeight=FontWeight.SemiBold,fontSize=14.sp); Text("Optional · You stay in control",color=Muted,fontSize=11.sp) }
                }
            }
        }
        Column(Modifier.fillMaxWidth(),horizontalAlignment=Alignment.CenterHorizontally) {
            MainButton("Enable notifications",onNotify)
            Spacer(Modifier.height(12.dp))
            Text("Not now",color=Muted,fontSize=13.sp,modifier=Modifier.clip(CircleShape).clickable{finish()}.padding(10.dp))
            Spacer(Modifier.height(18.dp))
        }
    }
}

@Composable private fun MainButton(label:String,action:()->Unit) {
    Button(onClick=action,modifier=Modifier.fillMaxWidth().height(58.dp),shape=RoundedCornerShape(19.dp),colors=ButtonDefaults.buttonColors(containerColor=Violet,contentColor=Color.White),elevation=ButtonDefaults.buttonElevation(defaultElevation=8.dp,pressedElevation=1.dp)) {
        Text(label,fontSize=15.sp,fontWeight=FontWeight.SemiBold); Spacer(Modifier.width(10.dp)); Icon(Icons.Rounded.ArrowForward,null,modifier=Modifier.size(18.dp))
    }
}
