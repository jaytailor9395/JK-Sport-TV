## JK Sport TV v2.0.4 (Build 204)

- **Signed Release APK:** `JK-Sport-TV-v2.0.4.apk`
- **Latest Direct APK in Repo:** `apk/JK-Sport-TV-latest.apk`
- **APK SHA-256:** `1fed0f3137b70e3ab3094717d103f27cb55102aab3b56ed1a91102a6d6e51ca0`
- **Update Compatibility:** Persistent 4096-bit RSA certificate (`745689F2...CA7CD9A4`) — installs smoothly over previous builds without uninstalling.

# JK Sport TV — Changelog

## v2.0.x (Native Kotlin Signed Pro Release)
- **3D Physics Animated Splash & Launcher Icon**: Added a 2.6-second 120Hz 3D spring-physics splash screen with 4-corner silk waves, 4-color animated Play-Triangle logo, and 4-color loading progress bar, plus matching Android adaptive icon & in-app logo.
- **Zero Auto-Stream on Install/Launch**: Multi-View Wall and Spotlight auto-streams default to **Off** after install or launch so streams only play when you tap a match or TV channel.

### Security & Update Integrity
- **Persistent 4096-bit RSA Release Signing**: Consistent signing certificate across every build so older versions update smoothly to newer versions without uninstalling or losing saved data.
- **Full R8 / ProGuard Obfuscation**: Class repackaging, aggressive optimization, resource shrinking, and full removal of debug logs (`android.util.Log` / console output) from release APKs.
- **Anti-Tamper & Runtime Protection (`SecurityGuard`)**: Verifies APK signing certificate SHA-256 at startup, blocks active debuggers and `TracerPid` ptrace/Frida inspection on release builds.
- **Encrypted Local Storage**: Favorites, reminders, pinned Multi-View streams, and settings stored in AES-256 `EncryptedSharedPreferences` backed by Android Keystore.
- **MITM & WebView Hardening**: Enforces system-only CA trust (`network_security_config.xml`), disables ADB/cloud backup (`allowBackup="false"`), disables WebView file/content access, and validates stream URLs against unsafe schemes or private network SSRF.

### Display, Safe-Area & 120Hz Smoothness (A-to-Z Android)
- **Top & Bottom System Bar / Cutout Limits**: Strict `statusBars`, `navigationBars`, and `displayCutout` insets keep time, battery, camera punch-holes, and navigation bars completely clear of the player header, controls, HUD, and scorecard across Android 7–15+.
- **Native 120Hz / 120fps Smooth Engine**: Selects the display's maximum supported refresh rate (`90Hz / 120Hz / 144Hz`) at full resolution and prevents Media3 playback from throttling UI refresh rates.
- **Broad Hardware & Codec Support**: Hardware acceleration, decoder software fallback (`setEnableDecoderFallback`), audio focus handling, predictive back, and responsive stage sizing for phones, tablets, foldables, and Android TVs.

### Video Player & Multi-View
- **Media3 ExoPlayer HLS + Ad-Blocked Fallback**: Smooth native HLS streaming with tuned low-latency live buffering, automatic server failover, and ad-domain filtering for embed feeds.
- **Pro Touch Gestures**: Vertical drag on the left adjusts brightness (auto-restores on exit), right adjusts media volume, double-tap left toggles mute, double-tap right toggles fullscreen landscape.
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
