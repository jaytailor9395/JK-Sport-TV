<!--
  JK SPORT TV
  Project documentation
-->

<div align="center">

# 🏟️ JK SPORT TV

### Your sports. Your screen. Your matchday.

**A sports-focused live match and TV experience built with React, TypeScript, Vite and Capacitor.**

<br />

[![Build Android APK](https://github.com/jaytailor9395/JK-Sport-TV/actions/workflows/build-apk.yml/badge.svg)](https://github.com/jaytailor9395/JK-Sport-TV/actions/workflows/build-apk.yml)
[![Platform](https://img.shields.io/badge/Platform-Web%20%7C%20Android-16a34a?style=flat-square)](#-platforms)
[![Built with](https://img.shields.io/badge/Built%20with-React%20%2B%20TypeScript-3178c6?style=flat-square)](#-technology)

<br />

[**View source code**](https://github.com/jaytailor9395/JK-Sport-TV) · [**Build APK**](https://github.com/jaytailor9395/JK-Sport-TV/actions/workflows/build-apk.yml)

</div>

---

## ✨ About the project

JK Sport TV is a sports-oriented application designed to bring match discovery, live sports content and TV streams into one interface. The project includes a responsive web experience and an Android packaging workflow powered by Capacitor.

The app's available sports, match information and streams depend on the configured data services and the availability/permissions of the upstream providers.

## 🚀 Features

| Feature | What it offers |
| --- | --- |
| 🏆 Sports categories | Browse sports including tennis, cricket, football, basketball, hockey and more. |
| 🔴 Live match discovery | View match listings and featured events supplied by the configured data source. |
| 📺 Stream player | Open available match streams in the in-app player. |
| 🔁 Stream options | Support for multiple stream sources when provided by the data service. |
| ⭐ Favorites | Save matches for quicker access. |
| 🔔 Reminders | Keep track of matches you want to follow. |
| 🎛️ Personalization | Configure sports, preferred sport and app settings. |
| 🌙 Theme | Switch between dark and light appearance. |
| 📱 Installable web app | Progressive Web App support with automatic service-worker updates. |
| 🤖 Android APK | Build an Android debug APK through GitHub Actions. |

> **Please note:** Live streams and match data are supplied by external services. Availability, playback quality, regional access and service terms are controlled by those providers—not guaranteed by the app.

## 🖥️ Platforms

- **Web:** Run the Vite application in a modern browser.
- **PWA:** Install the web app on supported devices.
- **Android:** Package the web application as an Android app using Capacitor and the repository's GitHub Actions workflow.

Android TV, projector and remote-control behaviour can vary by device and Android version. Test navigation and playback on the target hardware before distribution.

## 🧰 Technology

- React 19
- TypeScript
- Vite 8
- Tailwind CSS
- Motion
- Lucide React
- HLS.js
- Vite PWA
- Capacitor Android (used by the APK build workflow)

## ⚙️ Run locally

### Requirements

- Node.js 22 (recommended to match the CI build)
- npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/jaytailor9395/JK-Sport-TV.git
cd JK-Sport-TV
```

### 2. Install dependencies

```bash
npm install
```

### 3. Start the development server

```bash
npm run dev
```

Open the local URL printed by Vite in your terminal.

### 4. Create a production web build

```bash
npm run build
```

The production files are generated in the `dist/` directory.

## 📦 Build the Android APK with GitHub Actions

The repository includes an automated workflow:

` .github/workflows/build-apk.yml `

1. Open the [Build Android APK workflow](https://github.com/jaytailor9395/JK-Sport-TV/actions/workflows/build-apk.yml).
2. Select **Run workflow** to start a manual build, or push a commit to the `main` branch to trigger it automatically.
3. If prompted, provide the hosted backend URL in the `api_base_url` input. Use the URL for the backend configured for your deployment.
4. Open the completed workflow run.
5. In **Artifacts**, download **JK-Sport-TV-debug.apk** (GitHub may provide it as a ZIP archive).
6. Extract the archive if needed, then install the APK on a compatible Android device.

### Build locally (Android)

After the web build, install/sync Capacitor and build the debug APK:

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug
```

If the `android/` folder already exists, skip `npx cap add android` and run `npx cap sync android`.

Expected debug APK output:

```
android/app/build/outputs/apk/debug/app-debug.apk
```

## 🔧 Configuration

The build workflow supports a `api_base_url` input and passes it to the web build as `VITE_API_BASE_URL`.

- Configure this value with the URL of your deployed backend.
- Do not commit private API keys, passwords, signing credentials or other secrets.
- Keep backend endpoints and upstream stream integrations under your control and comply with the relevant providers' terms.

## 🗂️ Project structure

```
JK-Sport-TV/
├── .github/
│   └── workflows/
│       └── build-apk.yml   # Automated Android APK build
├── src/
│   ├── components/         # App UI and player components
│   ├── hooks/              # Reusable React hooks
│   ├── utils/              # API and sports utilities
│   ├── App.tsx             # Main application
│   ├── main.tsx            # Application entry point
│   └── index.css           # Global styles
├── public/                 # Static assets and app icons
├── index.html
├── package.json
├── vite.config.ts
└── tsconfig.json
```

## 🧪 Useful commands

| Command | Purpose |
| --- | --- |
| `npm install` | Install project dependencies |
| `npm run dev` | Start local development |
| `npm run build` | Create the production web build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run the TypeScript check |

## 🛠️ Troubleshooting

- **Build fails after dependency changes:** use Node.js 22, run `npm install`, and commit both `package.json` and `package-lock.json`.
- **APK artifact is missing:** confirm that the GitHub Actions run completed successfully; failed runs do not upload the APK.
- **App opens but content is empty:** verify the configured backend URL and check that the backend/data provider is reachable.
- **A stream does not play:** try another available stream source and check device/network compatibility. Some formats or providers may not be supported on every device.

## 🔐 Privacy, content and legal

JK Sport TV is an application project. Users are responsible for configuring lawful data and streaming sources and for following the terms, copyright rules and regional requirements that apply to those sources. The project does not guarantee that any third-party stream is available or authorized in every location.

Never publish private credentials or personal data in source code, issues, screenshots or build logs.

## 🤝 Contributing

1. Fork the repository.
2. Create a feature branch.
3. Make and test your changes.
4. Open a pull request with a clear description of the changes.

## 📄 License

No license is specified in this repository yet. Unless a license is added, do not assume that the source code is available for reuse, redistribution or modification by others.

---

<div align="center">

**Made for the love of sports. 🏆**

<sub>JK SPORT TV · Project README</sub>

</div>
