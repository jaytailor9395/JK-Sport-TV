package com.jksporttv.nativeapp

import android.Manifest
import android.app.PictureInPictureParams
import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.os.Build
import android.os.Bundle
import android.util.Rational
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.jksporttv.nativeapp.notifications.NativeActions
import com.jksporttv.nativeapp.security.SecurityGuard
import com.jksporttv.nativeapp.ui.CrimsonLive
import com.jksporttv.nativeapp.ui.JKSportAppRoot
import com.jksporttv.nativeapp.ui.MainViewModel
import com.jksporttv.nativeapp.ui.ObsidianBg

class MainActivity : ComponentActivity() {

    private val viewModel: MainViewModel by viewModels()
    private var inPipMode by mutableStateOf(false)
    private var isLandscapeFullscreen by mutableStateOf(false)

    private val notifPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        viewModel.refreshNotificationPermissionState()
        Toast.makeText(
            this,
            if (granted) "Match push alerts enabled!" else "Allow notifications in Settings for match alerts",
            Toast.LENGTH_SHORT
        ).show()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        NativeActions.ensureChannel(this)

        setContent {
            val securityError = remember { SecurityGuard.checkReleaseViolation(this@MainActivity) }
            if (securityError != null) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(ObsidianBg)
                        .padding(24.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center
                    ) {
                        Text(
                            text = "JK Sport TV Security Alert",
                            color = CrimsonLive,
                            fontWeight = FontWeight.Bold,
                            fontSize = 20.sp
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(
                            text = securityError,
                            color = Color.White,
                            fontSize = 14.sp,
                            textAlign = TextAlign.Center
                        )
                    }
                }
                return@setContent
            }

            val session by viewModel.playerSession.collectAsState()

            LaunchedEffect(session) {
                if (session == null && isLandscapeFullscreen) {
                    applyLandscapeFullscreen(false)
                }
            }

            BackHandler(enabled = session != null) {
                if (isLandscapeFullscreen) {
                    applyLandscapeFullscreen(false)
                } else {
                    viewModel.closePlayer()
                }
            }

            JKSportAppRoot(
                viewModel = viewModel,
                inPipMode = inPipMode,
                isLandscapeFullscreen = isLandscapeFullscreen,
                onToggleLandscape = { next -> applyLandscapeFullscreen(next) },
                onEnterPip = { triggerPipMode() },
                onRequestNotificationPermission = { requestNotifPermission() }
            )
        }
    }

    override fun onPictureInPictureModeChanged(
        isInPictureInPictureMode: Boolean,
        newConfig: Configuration
    ) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
        inPipMode = isInPictureInPictureMode
    }

    private fun applyLandscapeFullscreen(enable: Boolean) {
        isLandscapeFullscreen = enable
        requestedOrientation = if (enable) {
            ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
        } else {
            ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        }

        val controller = WindowCompat.getInsetsController(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        if (enable) {
            controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
            controller.show(WindowInsetsCompat.Type.systemBars())
        }
    }

    private fun triggerPipMode() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
            packageManager.hasSystemFeature(android.content.pm.PackageManager.FEATURE_PICTURE_IN_PICTURE)
        ) {
            runCatching {
                val params = PictureInPictureParams.Builder()
                    .setAspectRatio(Rational(16, 9))
                    .build()
                enterPictureInPictureMode(params)
            }
        }
    }

    private fun requestNotifPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (!NativeActions.hasNotificationPermission(this)) {
                notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                return
            }
        }
        viewModel.refreshNotificationPermissionState()
        Toast.makeText(this, "Push notifications are active!", Toast.LENGTH_SHORT).show()
    }
}
