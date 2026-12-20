# MedTrack Android

MedTrack is a local-first medicine tracker built with **React, Vite, Tailwind CSS 4, and Capacitor**. Plan prescriptions for any date range, record daily doses, track cabinet stock, log expenses and follow-up visits, and export Excel reports or JSON backups—all stored locally on your device.

## Download APK

> **Android APK:** [Download MedTrack APK (Google Drive)](YOUR_GOOGLE_DRIVE_APK_LINK)

*(Replace `YOUR_GOOGLE_DRIVE_APK_LINK` above with your public Google Drive share link once uploaded.)*

### How to install on Android
1. Download the `.apk` file from the link above.
2. Open it on your Android phone.
3. If prompted, allow **Install unknown apps** for your browser/files app.
4. Tap **Install** and open **MedTrack**.

## Run locally (Android emulator)

Prerequisites: **Node.js 22.12+**, **Android Studio** (with Android SDK & an emulator), and `ANDROID_HOME` / `JAVA_HOME` configured.

```sh
npm ci
npm run android:sync
npx cap run android
```

*(On Windows PowerShell, use `npm.cmd` and `npx.cmd` if script execution is disabled.)*

To open the native Android project in Android Studio:

```sh
npm run android:open
```

To preview the UI in a browser while developing:

```sh
npm run dev
```

## Features

- **Prescriptions & dose tracking** — Plan prescriptions for any date range with morning, afternoon, and evening slots, weekly dosing, half-tablet support, and custom instructions.
- **Medicine cabinet & stock tracking** — Automatically calculates remaining stock from purchases and logged doses (including undo and manual adjustments).
- **Health journal & Care summary** — Track daily pain, balance, energy, side effects, and notes, and export Excel (`.xlsx`) reports.
- **Expenses** — Log medicine purchases and hospital spending with charts and Excel exports.
- **Follow-up visits** — Track appointments with reminders and `.ics` calendar export.
- **Native Android features** — Local notifications, Android share sheet for exports/backups, hardware back button handling, edge-to-edge safe-area support, splash screen, and status bar theming.
- **Local-first & private** — All records stay on your device. Use **Settings → Export backup** / **Import backup** to move data between devices.

## Play Store publishing

See [PLAY_STORE.md](PLAY_STORE.md) for step-by-step instructions to generate a signed `.aab` bundle and publish MedTrack to the Google Play Console.

## Development scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite dev server for browser preview |
| `npm run build` | Build the web bundle into `dist/` |
| `npm run android:sync` | Build `dist/` and sync into `android/` |
| `npm run android:open` | Open `android/` in Android Studio |
| `npm test` | Run the Node.js unit tests |
| `npm run lint` | Check code with ESLint |
| `npm run format` | Format code with Prettier |
