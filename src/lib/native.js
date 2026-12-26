function getCapacitor() {
    if (typeof window === 'undefined') return null;
    return window.Capacitor || null;
}

export function isNativePlatform() {
    const cap = getCapacitor();
    return Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
}

function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const result = typeof reader.result === 'string' ? reader.result : '';
            const comma = result.indexOf(',');
            resolve(comma >= 0 ? result.slice(comma + 1) : result);
        };
        reader.onerror = () => reject(reader.error || new Error('Could not read file data.'));
        reader.readAsDataURL(blob);
    });
}

export async function saveAndShareBlob(blob, filename) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
        import('@capacitor/filesystem'),
        import('@capacitor/share'),
    ]);
    const base64 = await blobToBase64(blob);
    const saved = await Filesystem.writeFile({
        path: filename,
        data: base64,
        directory: Directory.Cache,
    });
    await Share.share({
        title: filename,
        url: saved.uri,
        dialogTitle: 'Save or share ' + filename,
    });
}

export async function requestNativeNotificationPermission() {
    if (!isNativePlatform()) return 'unavailable';
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const result = await LocalNotifications.requestPermissions();
    return result.display;
}

export async function sendNativeNotification(title, body, tag) {
    if (!isNativePlatform()) return;
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const permission = await LocalNotifications.checkPermissions();
    if (permission.display !== 'granted') return;
    let id = 0;
    const source = String(tag || title);
    for (let i = 0; i < source.length; i += 1) {
        id = (id * 31 + source.charCodeAt(i)) % 2147483647;
    }
    await LocalNotifications.schedule({
        notifications: [
            {
                id: id || 1,
                title,
                body,
                channelId: 'medtrack-reminders',
                schedule: { at: new Date(Date.now() + 250) },
            },
        ],
    });
}

export async function ensureNotificationChannel() {
    if (!isNativePlatform()) return;
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    await LocalNotifications.createChannel({
        id: 'medtrack-reminders',
        name: 'MedTrack Reminders',
        description: 'Dose and follow-up visit reminders',
        importance: 5,
        visibility: 1,
        vibration: true,
    });
}

let lastScheduleSignature = '';

export async function syncScheduledNotifications(
    planned,
    channelId = 'medtrack-alarms-v2',
    toneFile = '',
) {
    if (!isNativePlatform()) return false;
    const resolvedChannel =
        !channelId || channelId === 'medtrack-reminders' ? 'medtrack-alarms-v2' : channelId;
    const resolvedTone = toneFile || '';
    const signature = JSON.stringify([
        resolvedChannel,
        resolvedTone,
        ...planned.map((item) => [item.id, item.at.getTime(), item.title, item.body]),
    ]);
    if (signature === lastScheduleSignature) return true;

    const [{ LocalNotifications }, { registerPlugin }] = await Promise.all([
        import('@capacitor/local-notifications'),
        import('@capacitor/core'),
    ]);
    const NotificationTone = registerPlugin('NotificationTone');

    const permission = await LocalNotifications.checkPermissions();
    if (permission.display !== 'granted') return false;

    // Clear any legacy Capacitor LocalNotifications alarms so they never double-ring.
    try {
        const pending = await LocalNotifications.getPending();
        const stale = pending.notifications
            .filter((n) => n.id >= 100000)
            .map((n) => ({ id: n.id }));
        if (stale.length) {
            await LocalNotifications.cancel({ notifications: stale });
        }
    } catch {
        // Non-fatal.
    }

    await NotificationTone.syncNativeAlarms({
        alarms: planned.map((item) => ({
            id: item.id,
            triggerAt: item.at.getTime(),
            title: item.title,
            body: item.body,
            channelId: resolvedChannel,
            toneFile: resolvedTone,
        })),
    });

    lastScheduleSignature = signature;
    return true;
}

export async function scheduleTestAlarm(channelId = 'medtrack-alarms-v2', toneFile = '') {
    if (!isNativePlatform()) return;
    const { registerPlugin } = await import('@capacitor/core');
    const NotificationTone = registerPlugin('NotificationTone');
    const resolvedChannel =
        !channelId || channelId === 'medtrack-reminders' ? 'medtrack-alarms-v2' : channelId;
    return NotificationTone.scheduleTestAlarm({
        channelId: resolvedChannel,
        toneFile: toneFile || '',
    });
}

export async function checkBatteryOptimization() {
    if (!isNativePlatform()) return true;
    try {
        const { registerPlugin } = await import('@capacitor/core');
        const NotificationTone = registerPlugin('NotificationTone');
        const result = await NotificationTone.checkBatteryOptimization();
        return Boolean(result.ignoring);
    } catch {
        return true;
    }
}

export async function requestIgnoreBatteryOptimization() {
    if (!isNativePlatform()) return;
    const { registerPlugin } = await import('@capacitor/core');
    const NotificationTone = registerPlugin('NotificationTone');
    await NotificationTone.requestIgnoreBatteryOptimization();
}

export async function saveCustomToneBlob(blob, extension = 'm4a') {
    const cleanExt = String(extension || 'm4a').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'm4a';
    const fileName = `medtrack_tone_${Date.now()}.${cleanExt}`;
    const channelId = `medtrack-reminders-custom-${Date.now()}`;

    if (!isNativePlatform()) {
        return { channelId: 'medtrack-reminders', fileName };
    }

    const [{ Filesystem, Directory }, { registerPlugin }] = await Promise.all([
        import('@capacitor/filesystem'),
        import('@capacitor/core'),
    ]);
    const NotificationTone = registerPlugin('NotificationTone');
    const base64 = await blobToBase64(blob);
    const saved = await Filesystem.writeFile({
        path: fileName,
        data: base64,
        directory: Directory.Data,
    });

    await NotificationTone.setCustomChannelSound({
        channelId,
        channelName: 'MedTrack Custom Tone',
        fileUri: saved.uri,
    });

    lastScheduleSignature = '';
    return { channelId, fileName };
}

export async function resetCustomTone() {
    if (!isNativePlatform()) return 'medtrack-reminders';
    const { registerPlugin } = await import('@capacitor/core');
    const NotificationTone = registerPlugin('NotificationTone');
    await NotificationTone.resetDefaultChannel();
    lastScheduleSignature = '';
    return 'medtrack-reminders';
}

export async function startNativeRecording() {
    if (!isNativePlatform()) throw new Error('Native recording unavailable.');
    const { registerPlugin } = await import('@capacitor/core');
    const NotificationTone = registerPlugin('NotificationTone');
    return NotificationTone.startRecording();
}

export async function stopNativeRecording() {
    if (!isNativePlatform()) throw new Error('Native recording unavailable.');
    const { registerPlugin } = await import('@capacitor/core');
    const NotificationTone = registerPlugin('NotificationTone');
    const result = await NotificationTone.stopRecording();
    lastScheduleSignature = '';
    return result;
}

export async function playSavedTone(fileName) {
    if (!isNativePlatform() || !fileName) return;
    const { registerPlugin } = await import('@capacitor/core');
    const NotificationTone = registerPlugin('NotificationTone');
    await NotificationTone.playTone({ fileName });
}

export async function checkExactAlarms() {
    if (!isNativePlatform()) return 'granted';
    try {
        const { LocalNotifications } = await import('@capacitor/local-notifications');
        const result = await LocalNotifications.checkExactNotificationSetting();
        return result.exact_alarm;
    } catch {
        return 'granted';
    }
}

export async function openExactAlarmSettings() {
    if (!isNativePlatform()) return 'granted';
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const result = await LocalNotifications.changeExactNotificationSetting();
    return result.exact_alarm;
}

export async function syncStatusBar(color, isDark) {
    if (!isNativePlatform()) return;
    try {
        const { StatusBar, Style } = await import('@capacitor/status-bar');
        await StatusBar.setBackgroundColor({ color });
        await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
    } catch {
        // Ignore on unsupported webviews.
    }
}

export async function hideSplashScreen() {
    if (!isNativePlatform()) return;
    try {
        const { SplashScreen } = await import('@capacitor/splash-screen');
        await SplashScreen.hide();
    } catch {
        // Ignore on unsupported webviews.
    }
}

export async function registerBackButton(handler) {
    if (!isNativePlatform()) return () => {};
    const { App } = await import('@capacitor/app');
    const listener = await App.addListener('backButton', handler);
    return () => {
        listener.remove();
    };
}
