package com.jksporttv.nativeapp.security

import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.MessageDigest
import java.security.SecureRandom
import java.security.spec.ECGenParameterSpec
import java.security.spec.X509EncodedKeySpec
import java.util.concurrent.locks.ReentrantLock
import javax.crypto.Cipher
import javax.crypto.KeyAgreement
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import kotlin.concurrent.withLock

object SecurityVault {

    private val K = intArrayOf(0x4a, 0x7b, 0x19, 0xc3, 0x5e, 0x91, 0x2d, 0xa8, 0x63, 0xf4, 0x17, 0x8c)

    private val B_HOST = intArrayOf(
        192, 99, 15, 46, 219, 45, 84, 113, 201, 126, 8, 115, 216, 101, 30, 115, 222, 118, 2, 46, 207, 37,
        3, 36, 199, 118, 9, 39, 207, 111, 8, 109, 220, 99, 10, 107, 206, 120, 86, 102, 145, 34, 78, 109,
        159, 39, 77, 102, 154, 34, 75, 112, 201, 100, 18, 63, 133, 114, 26, 45, 220, 38, 85, 44, 221,
        121, 85, 63, 216, 103
    )
    private val P_HS = intArrayOf(135, 118, 11, 55, 135, 114, 73, 59, 205, 56, 19, 63, 198, 115, 8, 54, 201, 124, 30)
    private val P_RPC = intArrayOf(135, 118, 11, 55, 135, 114, 73, 59, 205, 56, 9, 46, 203)
    private val P_SP = intArrayOf(135, 118, 11, 55, 135, 100, 11, 49, 218, 99, 8)
    private val P_MS = intArrayOf(135, 118, 11, 55, 135, 122, 26, 42, 203, 127, 30, 45, 135)
    private val P_MA = intArrayOf(135, 118, 11, 55, 135, 122, 26, 42, 203, 127, 30, 45, 135, 118, 23, 50, 151, 100, 11, 49, 218, 99, 8, 99)
    private val P_MD = intArrayOf(135, 118, 11, 55, 135, 122, 26, 42, 203, 127, 84)
    private val P_PL_ST = intArrayOf(135, 118, 11, 55, 135, 103, 23, 63, 209, 123, 18, 45, 220, 100, 84, 45, 220, 118, 9, 42, 205, 101)
    private val HKDF_INFO = intArrayOf(226, 92, 40, 14, 231, 69, 47, 1, 237, 37, 62, 27, 247, 65, 73)

    private fun decode(enc: IntArray): String {
        val out = ByteArray(enc.size)
        for (i in enc.indices) {
            out[i] = (enc[i] xor K[(i * 3 + 7) % K.size]).toByte()
        }
        return String(out, Charsets.UTF_8)
    }

    fun apiBase(): String = decode(B_HOST).trimEnd('/')
    fun handshakePath(): String = decode(P_HS)
    fun rpcPath(): String = decode(P_RPC)
    fun sportsPath(): String = decode(P_SP)
    fun matchesBasePath(): String = decode(P_MS)
    fun matchesAllPrefixPath(): String = decode(P_MA)
    fun matchDetailBasePath(): String = decode(P_MD)
    fun starterPlaylistPath(): String = decode(P_PL_ST)

    fun resolveUrl(rawUrl: String): String {
        val trimmed = rawUrl.trim()
        return when {
            trimmed.startsWith("//") -> "https:$trimmed"
            trimmed.startsWith("/") -> "${apiBase()}$trimmed"
            else -> trimmed
        }
    }

    private data class ActiveSession(
        val id: String,
        val aesKey: ByteArray,
        val expiresAtMs: Long,
        var clientSeq: Long = 0L,
        var serverSeq: Long = 0L
    )

    private val sessionLock = ReentrantLock()
    private val rng = SecureRandom()

    @Volatile
    private var activeSession: ActiveSession? = null

    fun sha256Hex(bytes: ByteArray): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
        val sb = StringBuilder(digest.size * 2)
        for (b in digest) {
            sb.append("%02x".format(b))
        }
        return sb.toString()
    }

    fun sha256Hex(text: String): String = sha256Hex(text.toByteArray(Charsets.UTF_8))

    fun generateSaltHex(): String {
        val bytes = ByteArray(16)
        rng.nextBytes(bytes)
        return bytes.joinToString("") { "%02x".format(it) }
    }

    fun derivePinDigestHex(pin: String, saltHex: String): String {
        var acc = "$saltHex:JKPIN_V2:$pin".toByteArray(Charsets.UTF_8)
        val md = MessageDigest.getInstance("SHA-256")
        repeat(4096) {
            md.reset()
            acc = md.digest(acc)
        }
        return acc.joinToString("") { "%02x".format(it) }
    }

    fun verifySaltedPin(pin: String, saltHex: String, expectedHex: String): Boolean {
        if (pin.length !in 4..8 || saltHex.isBlank() || expectedHex.isBlank()) return false
        val actual = derivePinDigestHex(pin, saltHex)
        return MessageDigest.isEqual(
            actual.toByteArray(Charsets.UTF_8),
            expectedHex.lowercase().toByteArray(Charsets.UTF_8)
        )
    }

    private fun hmacSha256(key: ByteArray, data: ByteArray): ByteArray {
        val mac = Mac.getInstance("HmacSHA256")
        mac.init(SecretKeySpec(key, "HmacSHA256"))
        return mac.doFinal(data)
    }

    private fun hkdfSha25632(ikm: ByteArray, salt: ByteArray, info: ByteArray): ByteArray {
        val prk = hmacSha256(salt, ikm)
        val blockInput = ByteArray(info.size + 1)
        System.arraycopy(info, 0, blockInput, 0, info.size)
        blockInput[info.size] = 0x01
        return hmacSha256(prk, blockInput)
    }

    fun invalidateSession() {
        sessionLock.withLock {
            activeSession = null
        }
    }

    private fun ensureSession(client: OkHttpClient, certSha256: String): ActiveSession {
        sessionLock.withLock {
            val current = activeSession
            if (current != null && System.currentTimeMillis() < current.expiresAtMs - 60_000L) {
                return current
            }
        }

        val kpg = KeyPairGenerator.getInstance("EC")
        kpg.initialize(ECGenParameterSpec("secp256r1"))
        val kp = kpg.generateKeyPair()
        val clientPubB64 = Base64.encodeToString(kp.public.encoded, Base64.NO_WRAP)

        val clientNonce = ByteArray(16)
        rng.nextBytes(clientNonce)
        val clientNonceB64 = Base64.encodeToString(clientNonce, Base64.NO_WRAP)

        val bodyJson = JSONObject().apply {
            put("clientPubKey", clientPubB64)
            put("clientNonce", clientNonceB64)
            put("clientType", "android")
            if (certSha256.isNotBlank()) put("certSha256", certSha256)
        }

        val req = Request.Builder()
            .url("${apiBase()}${handshakePath()}")
            .post(bodyJson.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
            .header("Accept", "application/json")
            .build()

        val respRaw = client.newCall(req).execute().use { res ->
            if (!res.isSuccessful) throw IllegalStateException("E2EE Handshake HTTP ${res.code}")
            res.body?.string() ?: throw IllegalStateException("Empty handshake body")
        }

        val root = JSONObject(respRaw)
        val sessionId = root.getString("sessionId")
        val serverPubB64 = root.getString("serverPubKeySpkiB64")
        val serverNonceB64 = root.getString("serverNonceB64")
        val serverProof = root.getString("proofSha256")
        val expiresInSec = root.optLong("expiresInSec", 1800L)

        val serverPubDer = Base64.decode(serverPubB64, Base64.DEFAULT)
        val serverNonce = Base64.decode(serverNonceB64, Base64.DEFAULT)
        val serverPubKey = KeyFactory.getInstance("EC").generatePublic(X509EncodedKeySpec(serverPubDer))

        val ka = KeyAgreement.getInstance("ECDH")
        ka.init(kp.private)
        ka.doPhase(serverPubKey, true)
        val sharedSecret = ka.generateSecret()

        val salt = ByteArray(clientNonce.size + serverNonce.size)
        System.arraycopy(clientNonce, 0, salt, 0, clientNonce.size)
        System.arraycopy(serverNonce, 0, salt, clientNonce.size, serverNonce.size)

        val aesKey = hkdfSha25632(
            ikm = sharedSecret,
            salt = salt,
            info = decode(HKDF_INFO).toByteArray(Charsets.UTF_8)
        )

        val sessionIdBytes = sessionId.toByteArray(Charsets.UTF_8)
        val proofInput = ByteArray(aesKey.size + clientNonce.size + serverNonce.size + sessionIdBytes.size)
        var offset = 0
        System.arraycopy(aesKey, 0, proofInput, offset, aesKey.size); offset += aesKey.size
        System.arraycopy(clientNonce, 0, proofInput, offset, clientNonce.size); offset += clientNonce.size
        System.arraycopy(serverNonce, 0, proofInput, offset, serverNonce.size); offset += serverNonce.size
        System.arraycopy(sessionIdBytes, 0, proofInput, offset, sessionIdBytes.size)

        if (!sha256Hex(proofInput).equals(serverProof, ignoreCase = true)) {
            throw SecurityException("Server E2EE proof verification failed")
        }

        val fresh = ActiveSession(
            id = sessionId,
            aesKey = aesKey,
            expiresAtMs = System.currentTimeMillis() + expiresInSec * 1000L
        )
        sessionLock.withLock {
            activeSession = fresh
        }
        return fresh
    }

    suspend fun rpcCall(
        client: OkHttpClient,
        certSha256: String,
        action: String,
        params: JSONObject = JSONObject(),
        allowRetry: Boolean = true
    ): JSONObject = withContext(Dispatchers.IO) {
        val session = ensureSession(client, certSha256)

        val seq: Long
        val ts = System.currentTimeMillis()
        val iv = ByteArray(12)
        val cipherPart: ByteArray
        val tagPart: ByteArray
        val reqSha: String

        sessionLock.withLock {
            session.clientSeq += 1L
            seq = session.clientSeq
        }
        rng.nextBytes(iv)

        val payloadBytes = JSONObject().apply {
            put("action", action)
            put("params", params)
        }.toString().toByteArray(Charsets.UTF_8)

        val aad = "${session.id}:$seq:$ts".toByteArray(Charsets.UTF_8)
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(Cipher.ENCRYPT_MODE, SecretKeySpec(session.aesKey, "AES"), GCMParameterSpec(128, iv))
        cipher.updateAAD(aad)
        val encrypted = cipher.doFinal(payloadBytes)
        if (encrypted.size < 16) throw IllegalStateException("GCM encryption failed")
        cipherPart = encrypted.copyOfRange(0, encrypted.size - 16)
        tagPart = encrypted.copyOfRange(encrypted.size - 16, encrypted.size)
        reqSha = sha256Hex(cipherPart)

        val envelope = JSONObject().apply {
            put("iv", Base64.encodeToString(iv, Base64.NO_WRAP))
            put("tag", Base64.encodeToString(tagPart, Base64.NO_WRAP))
            put("cipher", Base64.encodeToString(cipherPart, Base64.NO_WRAP))
            put("ts", ts)
            put("seq", seq)
        }

        val req = Request.Builder()
            .url("${apiBase()}${rpcPath()}")
            .post(envelope.toString().toRequestBody("application/json; charset=utf-8".toMediaType()))
            .header("Accept", "application/json")
            .header("X-JK-Session", session.id)
            .header("X-JK-Sha256", reqSha)
            .build()

        val (statusCode, respBody, headerSha) = client.newCall(req).execute().use { res ->
            Triple(res.code, res.body?.string().orEmpty(), res.header("X-JK-Sha256"))
        }

        if (statusCode == 401 && allowRetry) {
            invalidateSession()
            return@withContext rpcCall(client, certSha256, action, params, allowRetry = false)
        }

        val envResp = runCatching { JSONObject(respBody) }.getOrNull()
        if (envResp == null || !envResp.has("cipher")) {
            val msg = envResp?.optString("error")?.takeIf { it.isNotBlank() } ?: "RPC HTTP $statusCode"
            throw IllegalStateException(msg)
        }

        val rIv = Base64.decode(envResp.getString("iv"), Base64.DEFAULT)
        val rTag = Base64.decode(envResp.getString("tag"), Base64.DEFAULT)
        val rCipher = Base64.decode(envResp.getString("cipher"), Base64.DEFAULT)
        val rSha = envResp.optString("sha256", "")
        val rSeq = envResp.getLong("seq")
        val rTs = envResp.getLong("ts")

        val actualSha = sha256Hex(rCipher)
        if ((rSha.isNotBlank() && !rSha.equals(actualSha, ignoreCase = true)) ||
            (!headerSha.isNullOrBlank() && !headerSha.equals(actualSha, ignoreCase = true))
        ) {
            throw SecurityException("Encrypted response SHA-256 verification failed")
        }

        if (kotlin.math.abs(System.currentTimeMillis() - rTs) > 5 * 60_000L) {
            throw SecurityException("Encrypted response timestamp expired")
        }

        sessionLock.withLock {
            if (rSeq <= session.serverSeq) {
                throw SecurityException("Encrypted response replay detected")
            }
            session.serverSeq = rSeq
        }

        val combined = ByteArray(rCipher.size + rTag.size)
        System.arraycopy(rCipher, 0, combined, 0, rCipher.size)
        System.arraycopy(rTag, 0, combined, rCipher.size, rTag.size)

        val decCipher = Cipher.getInstance("AES/GCM/NoPadding")
        decCipher.init(
            Cipher.DECRYPT_MODE,
            SecretKeySpec(session.aesKey, "AES"),
            GCMParameterSpec(128, rIv)
        )
        decCipher.updateAAD("${session.id}:$rSeq:$rTs".toByteArray(Charsets.UTF_8))
        val plainBytes = decCipher.doFinal(combined)
        val plainObj = JSONObject(String(plainBytes, Charsets.UTF_8))

        if (!plainObj.optBoolean("ok", true)) {
            throw IllegalStateException(plainObj.optString("error", "Encrypted RPC rejected"))
        }
        return@withContext plainObj.optJSONObject("data") ?: JSONObject()
    }
}
