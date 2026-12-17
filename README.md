# JK Sport TV (Native Kotlin Android App)

Ad-free live sports scoreboard, multi-server streaming player, and 440+ live sports TV channels built natively in **Kotlin + Jetpack Compose + Media3 ExoPlayer**.

## Key Features
- **17 Live Sports** with expandable tournament groups, live period scores, and serving/active indicators
- **Pro Video Player**: Media3 ExoPlayer HLS, swipe brightness/volume gestures, double-tap fullscreen/mute, quality selector (`Auto` / `1080p` / `720p` / `480p` / `360p`), Audio-Only mode, Data Saver, PiP, and external VLC/MX Player launch
- **Simultaneous Multi-View**: Watch up to 4 live matches side-by-side with 1-tap audio switching
- **Live TV Guide**: 440+ channels with country filter chips, favorite channel pinning, and voice mic search
- **Smart Alerts**: Native Android push notifications before kickoff or when matches go live
- **Signed & Hardened Release**: Persistent RSA-4096 signing for seamless old-to-new updates, full R8 obfuscation, runtime anti-tamper signature verification, and AES-256 encrypted local storage

## Automatic Signed APK Releases
Every push to `main` triggers `.github/workflows/build-kotlin-apk.yml`, which:
1. Increments `versionCode` and sets release filename `JK-Sport-TV-v2.0.<run>.apk`
2. Compiles with R8 obfuscation & resource shrinking
3. Signs with the persistent release keystore and verifies with `apksigner`
4. Commits `apk/JK-Sport-TV-v2.0.<run>.apk` + `apk/JK-Sport-TV-latest.apk` directly into the GitHub repository AND publishes the signed APK + changelog to **GitHub Releases** and **Actions Artifacts**

See [CHANGELOG.md](CHANGELOG.md) for full release details.
