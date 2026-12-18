package com.jksporttv.nativeapp.data

import com.jksporttv.nativeapp.model.OttChannel
import com.jksporttv.nativeapp.security.SecurityGuard
import java.text.Normalizer

object PlaylistParser {

    private val ATTR_REGEX = Regex("([a-zA-Z0-9_-]+)=\"([^\"]*)\"")

    private fun decodeFancyChar(cp: Int): String? {
        return when {
            // Squared Latin Capital Letters (🅰 -> A)
            cp in 0x1F130..0x1F149 -> (0x41 + (cp - 0x1F130)).toChar().toString()
            // Negative Squared Latin Capital Letters (🅰 -> A)
            cp in 0x1F170..0x1F189 -> (0x41 + (cp - 0x1F170)).toChar().toString()
            // Circled Latin Letters
            cp in 0x24B6..0x24CF -> (0x41 + (cp - 0x24B6)).toChar().toString()
            cp in 0x24D0..0x24E9 -> (0x61 + (cp - 0x24D0)).toChar().toString()
            else -> null
        }
    }

    fun normalizeCategoryName(raw: String): String {
        val sb = StringBuilder()
        var i = 0
        while (i < raw.length) {
            val cp = raw.codePointAt(i)
            val charCount = Character.charCount(cp)
            val fancy = decodeFancyChar(cp)
            if (fancy != null) {
                sb.append(fancy)
            } else {
                val piece = String(Character.toChars(cp))
                val nfkd = Normalizer.normalize(piece, Normalizer.Form.NFKD)
                for (ch in nfkd) {
                    val code = ch.code
                    if (code in 0x20..0x7E || Character.isLetterOrDigit(ch)) {
                        sb.append(ch)
                    } else if (Character.isWhitespace(ch) || ch == '-' || ch == '|' || ch == '/' || ch == ':') {
                        sb.append(' ')
                    }
                }
            }
            i += charCount
        }
        val cleaned = sb.toString()
            .replace(Regex("[|\\/_•·]+"), " · ")
            .replace(Regex("(?<=\\p{Ll})(?=\\p{Lu})"), " ")
            .replace(Regex("\\b(jio|disney\\+?)?\\s*hotstar\\b", RegexOption.IGNORE_CASE), "Star OTT")
            .replace(Regex("\\s+"), " ")
            .trim()
            .trim('·', '-', ' ')
        return cleaned.ifBlank { "General" }
    }

    fun parseM3u(rawText: String, playlistId: String): List<OttChannel> {
        val lines = rawText.replace("\r\n", "\n").replace("\r", "\n").split("\n")
        val channels = ArrayList<OttChannel>()
        val seenUrls = HashSet<String>()

        var pendingName = ""
        var pendingGroup = "General"
        var pendingLogo = ""
        var pendingTvgId = ""
        var pendingCountry = ""
        var pendingLicenseUrl = ""

        for (rawLine in lines) {
            val line = rawLine.trim()
            if (line.isEmpty()) continue

            if (line.startsWith("#EXTINF:", ignoreCase = true)) {
                val commaIdx = line.lastIndexOf(',')
                val headerPart = if (commaIdx >= 0) line.substring(0, commaIdx) else line
                pendingName = if (commaIdx >= 0) line.substring(commaIdx + 1).trim() else ""

                val attrs = HashMap<String, String>()
                ATTR_REGEX.findAll(headerPart).forEach { m ->
                    attrs[m.groupValues[1].lowercase()] = m.groupValues[2].trim()
                }
                pendingGroup = normalizeCategoryName(attrs["group-title"]?.ifBlank { null } ?: "General")
                pendingLogo = attrs["tvg-logo"]?.takeIf { SecurityGuard.isSafeStreamUrl(it) } ?: ""
                pendingTvgId = attrs["tvg-id"] ?: ""
                pendingCountry = attrs["tvg-country"] ?: ""
                pendingLicenseUrl = ""
                if (pendingName.isBlank()) {
                    pendingName = attrs["tvg-name"] ?: "Channel ${channels.size + 1}"
                }
                continue
            }

            if (line.startsWith("#EXTGRP:", ignoreCase = true)) {
                val g = line.substringAfter("#EXTGRP:").trim()
                if (g.isNotBlank()) pendingGroup = normalizeCategoryName(g)
                continue
            }

            if (line.startsWith("#KODIPROP:", ignoreCase = true)) {
                val prop = line.substringAfter("#KODIPROP:").trim()
                if (prop.startsWith("inputstream.adaptive.license_key=", ignoreCase = true)) {
                    val v = prop.substringAfter("=").trim()
                    if (v.isNotBlank()) pendingLicenseUrl = v
                }
                continue
            }

            if (line.startsWith("#")) continue

            val cleanUrl = line.substringBefore("|").trim()
            if (!SecurityGuard.isSafeStreamUrl(cleanUrl)) {
                pendingName = ""
                pendingLogo = ""
                pendingLicenseUrl = ""
                continue
            }
            if (!seenUrls.add(cleanUrl)) {
                pendingName = ""
                pendingLogo = ""
                pendingLicenseUrl = ""
                continue
            }

            val lowerUrl = cleanUrl.lowercase()
            val isDash = lowerUrl.contains(".mpd") || lowerUrl.contains("format=mpd") || lowerUrl.contains("/dash/")
            val isHls = !isDash && (lowerUrl.contains(".m3u8") || lowerUrl.contains("format=m3u8") || lowerUrl.contains("type=m3u8") || lowerUrl.contains("/hls/"))
            val chNum = channels.size + 1
            val finalName = pendingName.ifBlank { "Channel $chNum" }

            channels.add(
                OttChannel(
                    id = "${playlistId}_ch_$chNum",
                    number = chNum,
                    name = finalName,
                    group = pendingGroup.ifBlank { "General" },
                    logo = pendingLogo,
                    tvgId = pendingTvgId,
                    country = pendingCountry,
                    streamUrl = cleanUrl,
                    isHls = isHls,
                    playlistId = playlistId,
                    isDash = isDash,
                    licenseUrl = pendingLicenseUrl
                )
            )

            pendingName = ""
            pendingLogo = ""
            pendingTvgId = ""
            pendingCountry = ""
            pendingLicenseUrl = ""
            if (channels.size >= 6000) break
        }
        return channels
    }
}
