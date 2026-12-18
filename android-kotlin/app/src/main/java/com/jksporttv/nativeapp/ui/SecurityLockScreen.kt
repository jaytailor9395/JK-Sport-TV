package com.jksporttv.nativeapp.ui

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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Backspace
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Fingerprint
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog

@Composable
fun FingerprintVaultLockScreen(
    fingerprintEnabled: Boolean,
    hasPinLock: Boolean,
    canUseBiometrics: Boolean,
    pinError: String?,
    onClearError: () -> Unit,
    onSubmitPin: (String) -> Boolean,
    onTriggerBiometric: (onSuccess: () -> Unit, onError: (String) -> Unit) -> Unit,
    onBiometricUnlocked: () -> Unit
) {
    var pinInput by remember { mutableStateOf("") }
    var bioStatusMsg by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(fingerprintEnabled, canUseBiometrics) {
        if (fingerprintEnabled && canUseBiometrics) {
            onTriggerBiometric(
                { onBiometricUnlocked() },
                { msg -> bioStatusMsg = msg }
            )
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    listOf(Color(0xFF070D1D), Color(0xFF040710))
                )
            )
            .systemBarsPadding()
            .padding(20.dp),
        contentAlignment = Alignment.Center
    ) {
        Card(
            colors = CardDefaults.cardColors(containerColor = Color(0xFF0B1428)),
            shape = RoundedCornerShape(26.dp),
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, BrandCyan.copy(alpha = 0.28f), RoundedCornerShape(26.dp))
        ) {
            Column(
                modifier = Modifier.padding(22.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(64.dp)
                        .clip(CircleShape)
                        .background(BrandCyan.copy(alpha = 0.14f))
                        .border(1.5.dp, BrandCyan.copy(alpha = 0.5f), CircleShape),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(
                        imageVector = if (fingerprintEnabled && canUseBiometrics) Icons.Rounded.Fingerprint else Icons.Rounded.Lock,
                        contentDescription = null,
                        tint = BrandCyan,
                        modifier = Modifier.size(34.dp)
                    )
                }

                Text(
                    text = "JK Sport TV Vault Locked",
                    color = Color.White,
                    fontWeight = FontWeight.ExtraBold,
                    fontSize = 20.sp,
                    textAlign = TextAlign.Center
                )

                Text(
                    text = "End-to-End Encrypted Session • SHA-256 Protected",
                    color = BrandCyan,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    textAlign = TextAlign.Center
                )

                val displayError = pinError ?: bioStatusMsg
                if (displayError != null) {
                    Text(
                        text = displayError,
                        color = CrimsonLive,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        textAlign = TextAlign.Center
                    )
                }

                if (fingerprintEnabled && canUseBiometrics) {
                    Button(
                        onClick = {
                            bioStatusMsg = null
                            onClearError()
                            onTriggerBiometric(
                                { onBiometricUnlocked() },
                                { msg -> bioStatusMsg = msg }
                            )
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = BrandCyan),
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().height(48.dp)
                    ) {
                        Icon(Icons.Rounded.Fingerprint, contentDescription = null, tint = OnAccentDark)
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Unlock with Fingerprint", color = OnAccentDark, fontWeight = FontWeight.ExtraBold)
                    }
                }

                if (hasPinLock) {
                    // PIN Dots Indicator (4–6 digits)
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        repeat(6) { idx ->
                            val filled = idx < pinInput.length
                            Box(
                                modifier = Modifier
                                    .size(if (filled) 13.dp else 11.dp)
                                    .clip(CircleShape)
                                    .background(if (filled) BrandCyan else Color.White.copy(alpha = 0.2f))
                            )
                        }
                    }

                    PinKeypad(
                        onDigit = { digit ->
                            onClearError()
                            bioStatusMsg = null
                            if (pinInput.length < 6) {
                                val next = pinInput + digit
                                pinInput = next
                                if (next.length >= 4 && onSubmitPin(next)) {
                                    pinInput = ""
                                }
                            }
                        },
                        onBackspace = {
                            onClearError()
                            if (pinInput.isNotEmpty()) pinInput = pinInput.dropLast(1)
                        },
                        onUnlock = {
                            if (pinInput.length >= 4) {
                                val ok = onSubmitPin(pinInput)
                                if (ok) pinInput = ""
                            }
                        },
                        unlockEnabled = pinInput.length >= 4
                    )
                }
            }
        }
    }
}

@Composable
fun PinSetupDialog(
    canUseBiometrics: Boolean,
    initialBiometric: Boolean,
    onDismiss: () -> Unit,
    onSavePin: (pin: String, enableBio: Boolean) -> Unit
) {
    var pin by remember { mutableStateOf("") }
    var confirmPin by remember { mutableStateOf("") }
    var stepConfirm by remember { mutableStateOf(false) }
    var enableBio by remember { mutableStateOf(initialBiometric && canUseBiometrics) }
    var errorMsg by remember { mutableStateOf<String?>(null) }

    Dialog(onDismissRequest = onDismiss) {
        Card(
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
            shape = RoundedCornerShape(22.dp),
            modifier = Modifier
                .fillMaxWidth()
                .border(1.dp, BrandCyan.copy(alpha = 0.3f), RoundedCornerShape(22.dp))
        ) {
            Column(
                modifier = Modifier.padding(18.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Icon(Icons.Rounded.Shield, contentDescription = null, tint = BrandCyan, modifier = Modifier.size(18.dp))
                        Text(
                            text = if (stepConfirm) "Confirm 4–6 Digit PIN" else "Create App Security PIN",
                            fontWeight = FontWeight.ExtraBold,
                            fontSize = 16.sp
                        )
                    }
                    IconButton(onClick = onDismiss, modifier = Modifier.size(28.dp)) {
                        Icon(Icons.Rounded.Close, contentDescription = "Close")
                    }
                }

                val currentDigits = if (stepConfirm) confirmPin else pin
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    repeat(6) { idx ->
                        val filled = idx < currentDigits.length
                        Box(
                            modifier = Modifier
                                .size(12.dp)
                                .clip(CircleShape)
                                .background(if (filled) BrandCyan else MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.25f))
                        )
                    }
                }

                if (canUseBiometrics) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Enable Fingerprint Unlock", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                        Switch(checked = enableBio, onCheckedChange = { enableBio = it })
                    }
                }

                if (errorMsg != null) {
                    Text(errorMsg ?: "", color = CrimsonLive, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                }

                PinKeypad(
                    onDigit = { d ->
                        errorMsg = null
                        if (!stepConfirm) {
                            if (pin.length < 6) pin += d
                        } else {
                            if (confirmPin.length < 6) confirmPin += d
                        }
                    },
                    onBackspace = {
                        errorMsg = null
                        if (!stepConfirm) {
                            if (pin.isNotEmpty()) pin = pin.dropLast(1)
                        } else {
                            if (confirmPin.isNotEmpty()) confirmPin = confirmPin.dropLast(1)
                        }
                    },
                    onUnlock = {
                        if (!stepConfirm) {
                            if (pin.length in 4..6) {
                                stepConfirm = true
                            } else {
                                errorMsg = "Enter 4 to 6 digits."
                            }
                        } else {
                            if (confirmPin == pin) {
                                onSavePin(pin, enableBio)
                            } else {
                                errorMsg = "PINs did not match. Try again."
                                confirmPin = ""
                            }
                        }
                    },
                    unlockEnabled = currentDigits.length >= 4,
                    actionLabel = if (stepConfirm) "Save" else "Next"
                )
            }
        }
    }
}

@Composable
private fun PinKeypad(
    onDigit: (String) -> Unit,
    onBackspace: () -> Unit,
    onUnlock: () -> Unit,
    unlockEnabled: Boolean,
    actionLabel: String = "OK"
) {
    val rows = listOf(
        listOf("1", "2", "3"),
        listOf("4", "5", "6"),
        listOf("7", "8", "9")
    )
    Column(verticalArrangement = Arrangement.spacedBy(8.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        rows.forEach { row ->
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                row.forEach { digit ->
                    Surface(
                        color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.7f),
                        shape = CircleShape,
                        modifier = Modifier
                            .size(58.dp)
                            .clickable { onDigit(digit) }
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Text(digit, fontWeight = FontWeight.ExtraBold, fontSize = 20.sp)
                        }
                    }
                }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
            Surface(
                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.45f),
                shape = CircleShape,
                modifier = Modifier
                    .size(58.dp)
                    .clickable(onClick = onBackspace)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(Icons.Rounded.Backspace, contentDescription = "Backspace", modifier = Modifier.size(20.dp))
                }
            }
            Surface(
                color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.7f),
                shape = CircleShape,
                modifier = Modifier
                    .size(58.dp)
                    .clickable { onDigit("0") }
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Text("0", fontWeight = FontWeight.ExtraBold, fontSize = 20.sp)
                }
            }
            Surface(
                color = if (unlockEnabled) BrandCyan else MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.3f),
                shape = CircleShape,
                modifier = Modifier
                    .size(58.dp)
                    .clickable(enabled = unlockEnabled, onClick = onUnlock)
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Text(
                        text = actionLabel,
                        color = if (unlockEnabled) OnAccentDark else MaterialTheme.colorScheme.onSurfaceVariant,
                        fontWeight = FontWeight.ExtraBold,
                        fontSize = 13.sp
                    )
                }
            }
        }
    }
}
