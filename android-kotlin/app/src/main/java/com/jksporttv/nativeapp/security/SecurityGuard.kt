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

    private val K = intArrayOf(0x4a, 0x7b, 0x19, 0xc3, 0x5e, 0x91, 0x2d, 0xa8, 0x63, 0xf4, 0x17, 0x8c)
    private val SIG_1 = intArrayOf(206, 101, 18, 58, 201)
    private val SIG_2 = intArrayOf(208, 103, 20, 45, 205, 115)
    private val SIG_3 = intArrayOf(196, 100, 11, 49, 219, 114, 31)
    private val SIG_4 = intArrayOf(219, 98, 25, 45, 220, 101, 26, 42, 205)
    private val SIG_5 = intArrayOf(210, 110, 28, 55, 219, 124)
    private val SIG_6 = intArrayOf(218, 126, 9, 43)

    private fun decSig(enc: IntArray): String {
        val out = ByteArray(enc.size)
        for (i in enc.indices) {
            out[i] = (enc[i] xor K[(i * 3 + 7) % K.size]).toByte()
        }
        return String(out, Charsets.UTF_8)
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

        // 3. Check TracerPid & loaded memory maps for instrumentation frameworks
        if (hasTracerPid() || hasHookArtifacts()) {
            return "Security check failed: Runtime memory inspection detected."
        }

        // 4. Reject MITM proxy interception environments in Release mode
        if (!System.getProperty("http.proxyHost").isNullOrBlank() ||
            !System.getProperty("https.proxyHost").isNullOrBlank()
        ) {
            return "Security check failed: Network interception proxy detected."
        }

        // 5. Verify APK Signing Certificate SHA-256 against genuine release signature
        val expected = BuildConfig.EXPECTED_CERT_SHA256.trim().uppercase()
        if (expected.isNotBlank()) {
            val actualCerts = getSigningCertSha256List(context)
            if (actualCerts.isNotEmpty() && !actualCerts.contains(expected)) {
                return "App integrity verification failed: Invalid or tampered APK signature."
            }
        }

        return null
    }

    fun getPrimaryCertSha256(context: Context): String {
        return getSigningCertSha256List(context).firstOrNull().orEmpty()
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

    private fun hasHookArtifacts(): Boolean {
        val needles = listOf(
            decSig(SIG_1),
            decSig(SIG_2),
            decSig(SIG_3),
            decSig(SIG_4),
            decSig(SIG_5),
            decSig(SIG_6)
        )
        return runCatching {
            val mapsFile = File("/proc/self/maps")
            if (!mapsFile.exists()) return@runCatching false
            mapsFile.useLines { lines ->
                lines.any { line ->
                    val lower = line.lowercase()
                    needles.any { n -> lower.contains(n) }
                }
            }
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

