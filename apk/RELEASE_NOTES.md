## JK Sport TV v2.0.1 (Build 201)

- **Signed Release APK:** `JK-Sport-TV-v2.0.1.apk`
- **Latest Direct APK in Repo:** `apk/JK-Sport-TV-latest.apk`
- **APK SHA-256:** `83026fea49e117a372e4171da6efd8507de93bbf0ad86bd079b9483b61b31267`
- **Update Compatibility:** Persistent 4096-bit RSA certificate (`745689F2...CA7CD9A4`) — installs smoothly over previous builds without uninstalling.

# JK Sport TV — Changelog

## v2.0.x (Native Kotlin Signed Pro Release)

### Security & Update Integrity
- **Persistent 4096-bit RSA Release Signing**: Consistent signing certificate across every build so older versions update smoothly to newer versions without uninstalling or losing saved data.
- **Full R8 / ProGuard Obfuscation**: Class repackaging, aggressive optimization, resource shrinking, and full removal of debug logs (`android.util.Log` / console output) from release APKs.
- **Anti-Tamper & Runtime Protection (`SecurityGuard`)**: Verifies APK signing certificate SHA-256 at startup, blocks active debuggers and `TracerPid` ptrace/Frida inspection on release builds.
- **Encrypted Local Storage**: Favorites, reminders, pinned Multi-View streams, and settings stored in AES-256 `EncryptedSharedPreferences` backed by Android Keystore.
- **MITM & WebView Hardening**: Enforces system-only CA trust (`network_security_config.xml`), disables ADB/cloud backup (`allowBackup="false"`), disables WebView file/content access, and validates stream URLs against unsafe schemes or private network SSRF.

### Video Player & Multi-View
- **Media3 ExoPlayer HLS + Ad-Blocked Fallback**: Smooth native HLS streaming with automatic server failover and ad-domain filtering for embed feeds.
- **Pro Touch Gestures**: Vertical drag on the left adjusts brightness, right adjusts media volume, double-tap left toggles mute, double-tap right toggles fullscreen landscape.
- **Quality & Audio Controls**: Manual bitrate cap selector (`Auto`, `1080p`, `720p`, `480p`, `360p`), `Data Saver`, `Audio-Only` commentary mode, Picture-in-Picture (`PiP`), and external `VLC / MX Player` launch.
- **Simultaneous Live Multi-View Wall**: Watch 1, 2, or 4 live matches together with instant 1-tap audio switching and live scoreboard HUD overlays.

### Match Discovery, TV & Alerts
- **17 Live Sports + Tournament Grouping**: Expandable league/tournament sections with real-time period breakdowns and serving/batting indicators.
- **Pro Match Suggestions & Quick Picks**: Ranks favorite stars, major tournaments, and live thrillers right above the match list.
- **Voice Search & Live TV Filters**: Built-in Android speech search across matches and 440+ global sports TV channels with country chips and favorite channel pinning.
- **Native Match Kickoff Reminders**: Push notifications 5 minutes before kickoff or immediately when a match goes live, plus 1-tap WhatsApp/system score sharing.

---

## v1.0.0 (Pure Native Kotlin Rewrite)
- Replaced web/PWA/Capacitor shells with a 100% native Kotlin, Jetpack Compose Material 3, OkHttp, Coil, and Media3 ExoPlayer Android architecture.
- Organized Settings cleanly into 4 sub-tabs: Player, Sports, Alerts, and App.
