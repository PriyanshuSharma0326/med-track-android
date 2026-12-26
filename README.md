# MedTrack Android

MedTrack is a local-first medicine tracker built with **React, Vite, Tailwind CSS 4, and Capacitor**. Plan prescriptions for any date range, record daily doses, track cabinet stock, log expenses and follow-up visits, and export Excel reports or JSON backups—all stored locally on your device.

## Download APK

### Latest version
- **[MedTrack v1.2.0 APK (Google Drive)](https://drive.google.com/file/d/1t8vqPXLu_1p5Ka3t8hQDRv3eeDhlHTIQ/view?usp=sharing)** — Custom notification tones (audio file picker & native voice recording), reliable `setAlarmClock` + `AlarmSoundService` lock-screen playback, Stop button, live next-alarm status, and 10s test alarm.

### Previous versions
- [MedTrack v1.1.3 APK (Google Drive)](https://drive.google.com/file/d/1hnVJjI5LJtE2sWBXekJtGZdBLMiIvkLg/view?usp=sharing) — Fixed blank gap above the keyboard when focusing input fields.
- [MedTrack v1.1.1 APK (Google Drive)](https://drive.google.com/file/d/1mX4IXhwm-1G5C2asG_UdpmYYawa62lBi/view?usp=sharing) — Fixed Android status bar and navigation bar overlap.
- [MedTrack v1.1.0 APK (Google Drive)](https://drive.google.com/file/d/1cm-IOaKNnfawNd_PNKRPwYSbmd0fNRW7/view?usp=sharing) — Added background alarms that fire even when the app is closed.
- [MedTrack v1.0.0 APK (Google Drive)](https://drive.google.com/file/d/1YMgHO9wSf_oQbtIXmhWl_OMJNYUdS-g8/view?usp=sharing) — Initial Android release.

## Changelog

### v1.2.0 (2026-12-26)
- Added custom notification tones: pick any audio file from your phone or record a voice reminder (up to 15s) directly in **Settings → Dose reminders** using native Android `MediaRecorder`, with `MediaPlayer` preview and reset to default.
- Added native **`AlarmManager.setAlarmClock` + `AlarmReceiver` + `BootReceiver` + `AlarmSoundService`** engine so alarms wake the screen and play your exact custom/recorded tone via `MediaPlayer` (`USAGE_ALARM`) even when minimized, swiped from recents, locked in Doze, or after reboot.
- Added **Stop** button on the lock-screen notification, swipe-to-dismiss, open-app-to-stop, gentle 1.5s voice repeat gap, and 60s auto-stop.
- Fixed edited reminder times not rescheduling by keying delivery on `day/slot/time`, clearing stale delivered entries on edit, and showing a live **next alarm** status in Settings.
- Added **Unrestricted battery** shortcut and **Test alarm (10s)** button (plays your exact active tone).

### v1.1.3 (2026-12-22)
- Fixed duplicate keyboard padding that caused a blank gap above the keyboard when focusing input fields.

### v1.1.1 (2026-12-20)
- Fixed edge-to-edge layout overlap on Android so the app header and sidebar sit cleanly below the status bar and above the 3-button / gesture navigation bar (and resize cleanly with the keyboard).

### v1.1.0 (2026-12-20)
- Added true background-scheduled Android alarms using `@capacitor/local-notifications` (`allowWhileIdle: true`) so dose and follow-up visit reminders fire even when MedTrack is completely closed.
- Added rolling 14-day dose alarm scheduling with real medicine names (automatically skips taken doses and respects prescription dates/weekdays).
- Added Android `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`, and `WAKE_LOCK` permissions plus an **Allow exact timing** button in Settings on Android 12+.

### v1.0.0 (2026-12-20)
- Initial Android release wrapped with Capacitor (offline-first, no login).
- Prescriptions, half-tablet support, cabinet stock tracking, health journal, expenses, Excel exports, JSON backups, and native share sheet.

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
