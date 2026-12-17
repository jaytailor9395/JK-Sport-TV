# JK Sport TV — Native Kotlin Release Changelog

## v2.0.x (Signed Release + A-to-Z Security + Pro Features)
- **Signed Seamless Updates**: Persistent RSA-4096 PKCS#12 release signing + auto-incrementing `versionCode` for direct in-place upgrades (`old -> new`) without data loss.
- **Anti-Reverse-Engineering**: Full R8 shrinking/obfuscation, class flattening, log stripping, runtime SHA-256 signature verification, debugger/`TracerPid` checks, and AES-256 `EncryptedSharedPreferences`.
- **Network & WebView Security**: System-CA-only trust in `network_security_config.xml`, `allowBackup="false"`, disabled WebView file/content access, and stream URL sanitization.
- **Pro Player**: Swipe brightness/volume gestures, double-tap mute/landscape fullscreen, quality presets (`Auto`–`360p`), `PiP`, `Data Saver`, `Audio-Only`, and `VLC / MX Player` handoff.
- **Live Wall & Discovery**: 4-screen live ExoPlayer Multi-View, voice mic search, Quick Picks, Pro Suggested Matches, expandable tournament groups, 440+ TV channels with country/favorite filters, and Android push kickoff reminders.
