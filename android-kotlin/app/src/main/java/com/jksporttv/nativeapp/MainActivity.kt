package com.jksporttv.nativeapp

import android.Manifest
import android.app.PictureInPictureParams
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.graphics.Color as AndroidColor
import android.os.Build
import android.os.Bundle
import android.util.Rational
import android.view.WindowManager
import android.widget.Toast
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.fragment.app.FragmentActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.systemBarsPadding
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
import com.jksporttv.nativeapp.security.BiometricLockHelper
import com.jksporttv.nativeapp.security.SecurityGuard
import com.jksporttv.nativeapp.ui.CrimsonLive
import com.jksporttv.nativeapp.ui.JKSportAppRoot
import com.jksporttv.nativeapp.ui.MainViewModel
import com.jksporttv.nativeapp.ui.ObsidianBg

class MainActivity : FragmentActivity() {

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
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT)
        )
        super.onCreate(savedInstanceState)

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.attributes = window.attributes.apply {
                layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            }
        }
        enableMaxRefreshRate()
        NativeActions.ensureChannel(this)

        setContent {
            val securityError = remember { SecurityGuard.checkReleaseViolation(this@MainActivity) }
            if (securityError != null) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(ObsidianBg)
                        .systemBarsPadding()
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
            val settings by viewModel.settings.collectAsState()

            LaunchedEffect(session != null, settings.darkTheme, isLandscapeFullscreen) {
                val playerActive = session != null
                if (!playerActive && isLandscapeFullscreen) {
                    applyLandscapeFullscreen(false)
                }

                // Keep screen awake during live video playback; reset brightness & flags on exit
                if (playerActive) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
                    val lp = window.attributes
                    if (lp.screenBrightness != WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE) {
                        lp.screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE
                        window.attributes = lp
                    }
                    if (requestedOrientation != ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED) {
                        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
                    }
                }

                val darkChrome = playerActive || settings.darkTheme
                val controller = WindowCompat.getInsetsController(window, window.decorView)
                controller.isAppearanceLightStatusBars = !darkChrome
                controller.isAppearanceLightNavigationBars = !darkChrome
                controller.systemBarsBehavior =
                    WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
                if (isLandscapeFullscreen) {
                    controller.hide(WindowInsetsCompat.Type.systemBars())
                } else {
                    controller.show(WindowInsetsCompat.Type.systemBars())
                }
            }

            LaunchedEffect(settings.screenShieldEnabled) {
                if (settings.screenShieldEnabled) {
                    window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
                } else {
                    window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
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
                onRequestNotificationPermission = { requestNotifPermission() },
                onTriggerBiometric = { onSuccess, onError ->
                    BiometricLockHelper.authenticate(
                        activity = this@MainActivity,
                        onSuccess = onSuccess,
                        onError = onError
                    )
                },
                canUseBiometrics = remember { BiometricLockHelper.canUseBiometrics(this@MainActivity) }
            )
        }
    }

    override fun onStart() {
        super.onStart()
        if (!inPipMode) {
            viewModel.onAppReturnedFromBackground()
        }
    }

    override fun onStop() {
        super.onStop()
        if (!inPipMode) {
            viewModel.onAppMovedToBackground()
        }
    }

    override fun onResume() {
        super.onResume()
        enableMaxRefreshRate()
    }

    override fun onPictureInPictureModeChanged(
        isInPictureInPictureMode: Boolean,
        newConfig: Configuration
    ) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
        inPipMode = isInPictureInPictureMode
        if (!isInPictureInPictureMode && !isLandscapeFullscreen) {
            val controller = WindowCompat.getInsetsController(window, window.decorView)
            controller.show(WindowInsetsCompat.Type.systemBars())
        }
    }

    private fun enableMaxRefreshRate() {
        runCatching {
            val activeDisplay = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                display
            } else {
                @Suppress("DEPRECATION")
                windowManager.defaultDisplay
            } ?: return

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                val currentMode = activeDisplay.mode
                val bestMode = activeDisplay.supportedModes
                    .filter {
                        it.physicalWidth == currentMode.physicalWidth &&
                            it.physicalHeight == currentMode.physicalHeight
                    }
                    .maxByOrNull { it.refreshRate }
                    ?: activeDisplay.supportedModes.maxByOrNull { it.refreshRate }

                if (bestMode != null) {
                    val lp = window.attributes
                    lp.preferredDisplayModeId = bestMode.modeId
                    lp.preferredRefreshRate = bestMode.refreshRate
                    window.attributes = lp
                }
            }
        }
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
            packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)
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
