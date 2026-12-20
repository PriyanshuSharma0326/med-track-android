# Publishing MedTrack to Google Play

This project (`med-track-android`) wraps the MedTrack React + Vite + Tailwind app in [Capacitor](https://capacitorjs.com/) so you can build, test, and publish a real native Android app (`.aab` / `.apk`) to the Google Play Store.

The original PWA in `med-tracker` is untouched.

## What was adapted for Android

- **Capacitor config (`capacitor.config.json`)** — App ID `com.medtrack.app`, App Name `MedTrack`, bundled web output from `dist/`.
- **Hash routing (`src/main.jsx`) & relative base (`vite.config.js`)** — Ensures all routes and assets load reliably from Android WebView storage.
- **Native Android bridge (`src/lib/native.js`)** — Falls back cleanly to browser APIs during `npm run dev` / `npm test`, and uses native Capacitor plugins inside the Android app:
  - `@capacitor/local-notifications` for real Android dose & follow-up reminders (`POST_NOTIFICATIONS` permission).
  - `@capacitor/filesystem` + `@capacitor/share` for exporting JSON backups, `.ics` calendar visits, and `.xlsx` Excel reports through the Android share/save sheet.
  - `@capacitor/status-bar` & `@capacitor/splash-screen` for polished native chrome matching the MedTrack theme.
  - `@capacitor/app` for Android hardware back button handling (closes open dialogs first, then navigates back).
- **Safe-area insets (`index.html`, `src/index.css`)** — Respects status bars, camera cutouts, and gesture navigation bars on modern edge-to-edge Android devices.
- **App icons** — Generated from `public/medtrack-icon-512-v2.png` across all Android mipmap densities (`mdpi` through `xxxhdpi`).

## Prerequisites (one-time setup)

Java and Android Studio were not detected on this machine yet. To compile an APK/AAB:

1. Download and install **Android Studio** from https://developer.android.com/studio.
2. During setup, install the **Android SDK**, **Android SDK Platform**, and **Android Virtual Device** (if you want an emulator). Android Studio bundles the required JDK automatically.
3. Optional: add Android Studio's `jbr\bin` and SDK `platform-tools` to your Windows `PATH` if you want to run `gradle` or `adb` from the terminal.

## Daily development workflow

```sh
# 1. Run web preview in browser
npm.cmd run dev

# 2. Run unit tests & lint
npm.cmd test
npm.cmd run lint

# 3. Build web bundle and sync into the Android project
npm.cmd run build
npx.cmd cap sync android

# 4. Open in Android Studio
npx.cmd cap open android
```

In Android Studio, wait for Gradle sync to finish, then click **Run** to launch MedTrack on an emulator or a USB-connected Android phone (with Developer Options & USB debugging enabled).

## Before publishing to the Play Store

1. **Change your App ID (recommended):**
   If you want a unique package name for Play Store, update `appId` in `capacitor.config.json` and `applicationId` / `namespace` in `android/app/build.gradle` (e.g. `in.yourname.medtrack`). Note that once published on Google Play, the package name cannot be changed.

2. **Bump version for each release:**
   In `android/app/build.gradle`:
   - Increment `versionCode` by 1 for every Play Store upload (e.g. `1` -> `2`).
   - Update `versionName` for users (e.g. `"1.0.0"` -> `"1.0.1"`).

3. **Create a signed Android App Bundle (`.aab`):**
   Google Play requires `.aab` bundles signed with an upload key.
   - Open `android/` in Android Studio.
   - Go to **Build -> Generate Signed App Bundle / APK...**
   - Choose **Android App Bundle**.
   - Click **Create new...** to create a keystore file (store this file and its passwords safely — back it up offline!).
   - Select **release** build variant and click **Create**.
   - Output file: `android/app/release/app-release.aab`.

4. **Google Play Console checklist:**
   - Create a developer account at https://play.google.com/console ($25 one-time fee).
   - Create a new app -> upload `app-release.aab` to **Internal testing** first to verify on real phones.
   - Complete the required store listing assets:
     - App icon (512x512 PNG — `public/medtrack-icon-512-v2.png` is ready).
     - Feature graphic (1024x500 PNG).
     - Phone screenshots (at least 2).
   - Fill out **Data safety** (MedTrack is local-first: all data stays on the user's device; no backend server or analytics).
   - Provide a **Privacy Policy URL** (required by Play Store, especially for health-related apps).
   - Review the **Health apps** declaration in Play Console.
   - Once tested, promote the release to Closed testing / Production.

## Useful scripts added to `package.json`

| Command | Purpose |
| --- | --- |
| `npm.cmd run android:sync` | Build Vite bundle and sync into `android/` |
| `npm.cmd run android:open` | Open `android/` in Android Studio |
| `npm.cmd run test` | Run Node.js unit tests |
| `npm.cmd run lint` | Run ESLint checks |
