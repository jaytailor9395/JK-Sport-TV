@echo off
setlocal
echo === JK Sport TV Android APK Builder ===

if "%~1"=="" (
  set "VITE_API_BASE_URL=https://ais-pre-vaypg2xzoarygxs3ttq5fo-895537068250.asia-east1.run.app"
) else (
  set "VITE_API_BASE_URL=%~1"
)

echo 1/4 Installing npm packages...
call npm install
if errorlevel 1 exit /b 1

echo 2/4 Building web bundle...
call npm run build
if errorlevel 1 exit /b 1

echo 3/4 Setting up Capacitor Android...
call npm install @capacitor/core @capacitor/cli @capacitor/android
if not exist android (
  call npx cap add android
)
call npx cap sync android

echo 4/4 Compiling Debug APK...
cd android
call gradlew.bat assembleDebug
if errorlevel 1 exit /b 1

echo.
echo APK Ready: android\app\build\outputs\apk\debug\app-debug.apk
pause
