package com.jksporttv.nativeapp.security

import android.content.Context
import android.content.SharedPreferences
import android.content.pm.ApplicationInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Debug
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import com.jksporttv.nativeapp.BuildConfig
import java.io.File
import java.security.MessageDigest

object SecurityGuard {

    fun createSecurePrefs(context: Context): SharedPreferences {
        return runCatching {
            val masterKey = MasterKey.Builder(context)
                .setKeyScheme(MasterKey.KeyScheme.AES256_GCM)
                .build()
            EncryptedSharedPreferences.create(
                context,
                "jksport_secure_prefs_v1",
                masterKey,
                EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
                EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM
            )
        }.getOrElse {
            context.getSharedPreferences("jksport_native_prefs", Context.MODE_PRIVATE)
        }
    }

    fun checkReleaseViolation(context: Context): String? {
        if (BuildConfig.DEBUG) return null

        // 1. Block active native/Java debugger attachment on Release APKs
        if (Debug.isDebuggerConnected() || Debug.waitingForDebugger()) {
            return "Security check failed: Active debugger detected."
        }

        // 2. Verify APK was not repackaged with android:debuggable="true"
        val isDebuggableFlag = (context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0
        if (isDebuggableFlag) {
            return "Security check failed: Modified application flags."
        }

        // 3. Check TracerPid in /proc/self/status for ptrace / Frida / GDB injection
        if (hasTracerPid()) {
            return "Security check failed: Runtime memory inspection detected."
        }

        // 4. Verify APK Signing Certificate SHA-256 against genuine release signature
        val expected = BuildConfig.EXPECTED_CERT_SHA256.trim().uppercase()
        if (expected.isNotBlank()) {
            val actualCerts = getSigningCertSha256List(context)
            if (actualCerts.isNotEmpty() && !actualCerts.contains(expected)) {
                return "App integrity verification failed: Invalid or tampered APK signature."
            }
        }

        return null
    }

    fun isSafeStreamUrl(rawUrl: String?): Boolean {
        if (rawUrl.isNullOrBlank()) return false
        val trimmed = rawUrl.trim()
        val uri = runCatching { Uri.parse(trimmed) }.getOrNull() ?: return false
        val scheme = uri.scheme?.lowercase() ?: return false
        if (scheme != "https" && scheme != "http") return false
        val host = uri.host?.lowercase() ?: return false
        if (host.isBlank()) return false

        // Prevent SSRF or local device service probing via poisoned stream URLs
        if (host == "localhost" ||
            host == "0.0.0.0" ||
            host.startsWith("127.") ||
            host.startsWith("10.") ||
            host.startsWith("169.254.") ||
            host.startsWith("192.168.") ||
            host.endsWith(".local")
        ) {
            return false
        }
        return true
    }

    private fun hasTracerPid(): Boolean {
        return runCatching {
            val statusFile = File("/proc/self/status")
            if (!statusFile.exists()) return@runCatching false
            val line = statusFile.useLines { lines ->
                lines.firstOrNull { it.startsWith("TracerPid:") }
            } ?: return@runCatching false
            val pid = line.substringAfter("TracerPid:").trim().toIntOrNull() ?: 0
            pid > 0
        }.getOrDefault(false)
    }

    private fun getSigningCertSha256List(context: Context): List<String> {
        return runCatching {
            val pm = context.packageManager
            val pkg = context.packageName
            val signatures = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                val info = pm.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES)
                val sInfo = info.signingInfo
                if (sInfo == null) {
                    emptyArray()
                } else {
                    (sInfo.apkContentsSigners?.toList().orEmpty() +
                        sInfo.signingCertificateHistory?.toList().orEmpty())
                        .distinct()
                        .toTypedArray()
                }
            } else {
                @Suppress("DEPRECATION")
                pm.getPackageInfo(pkg, PackageManager.GET_SIGNATURES).signatures ?: emptyArray()
            }

            val digest = MessageDigest.getInstance("SHA-256")
            signatures.map { sig ->
                val hash = digest.digest(sig.toByteArray())
                hash.joinToString("") { byte -> "%02X".format(byte) }
            }
        }.getOrDefault(emptyList())
    }
}
