#!/usr/bin/env bash
set -e

echo "=== JK Sport TV Android APK Builder ==="

API_URL="${1:-https://ais-pre-vaypg2xzoarygxs3ttq5fo-895537068250.asia-east1.run.app}"
export VITE_API_BASE_URL="$API_URL"

echo "1/4 Installing npm packages..."
npm install

echo "2/4 Building web bundle (API Base: $VITE_API_BASE_URL)..."
npm run build

echo "3/4 Adding Capacitor Android project..."
npm install @capacitor/core @capacitor/cli @capacitor/android
if [ ! -d "android" ]; then
  npx cap add android
fi
npx cap sync android

echo "4/4 Building Debug APK via Gradle..."
cd android
chmod +x gradlew
./gradlew assembleDebug

echo ""
echo "APK Ready! File location:"
echo "android/app/build/outputs/apk/debug/app-debug.apk"
