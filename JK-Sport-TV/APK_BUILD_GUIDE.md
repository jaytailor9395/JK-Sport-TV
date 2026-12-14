# JK Sport TV — Android APK Build Guide

This ZIP contains the full **JK Sport TV** source code, Capacitor config (`capacitor.config.json`), automated GitHub APK builder, and one-click build scripts.

## Option 1: Free Cloud APK Build (No Android Studio Needed)
1. Unzip `JK-Sport-TV-APK-Kit.zip` (or upload the files to a new GitHub repository).
2. Open the **Actions** tab on GitHub and run **Build JK Sport TV Android APK**.
3. Wait ~2 minutes and download `JK-Sport-TV-debug.apk` from Artifacts directly to your phone!

## Option 2: Build APK on Your PC (Windows / Mac / Linux)
Requirements: **Node.js 20+**, **Java JDK 21**, and **Android Studio / Android SDK**.

- **Windows**: Double-click `build-apk.bat`
- **Mac / Linux**: Run `chmod +x build-apk.sh && ./build-apk.sh`

Your compiled APK will be generated at:
`android/app/build/outputs/apk/debug/app-debug.apk`
