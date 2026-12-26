package com.medtrack.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.content.FileProvider;
import java.io.File;
import org.json.JSONArray;
import org.json.JSONObject;

public final class AlarmScheduler {

    public static final String PREFS_NAME = "medtrack_native_alarms";
    public static final String KEY_ALARMS = "alarms_json";
    public static final String DEFAULT_CHANNEL_ID = "medtrack-alarms-v2";
    public static final String SILENT_ALARM_CHANNEL_ID = "medtrack-alarms-silent-v3";

    private AlarmScheduler() {}

    public static void ensureSilentAlarmChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager =
            (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        if (manager.getNotificationChannel(SILENT_ALARM_CHANNEL_ID) != null) return;

        NotificationChannel channel = new NotificationChannel(
            SILENT_ALARM_CHANNEL_ID,
            "MedTrack Alarms (Active Sound)",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Plays your exact custom or default alarm tone");
        channel.enableVibration(true);
        channel.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        channel.setBypassDnd(true);
        channel.setSound(null, null);
        manager.createNotificationChannel(channel);
    }

    public static void ensureDefaultAlarmChannel(Context context) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager =
            (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        if (manager.getNotificationChannel(DEFAULT_CHANNEL_ID) != null) return;

        Uri soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (soundUri == null) {
            soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        }

        AudioAttributes attrs = new AudioAttributes.Builder()
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .setUsage(AudioAttributes.USAGE_ALARM)
            .build();

        NotificationChannel channel = new NotificationChannel(
            DEFAULT_CHANNEL_ID,
            "MedTrack Alarms",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Exact dose and follow-up visit alarms");
        channel.enableVibration(true);
        channel.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        channel.setBypassDnd(true);
        channel.setSound(soundUri, attrs);
        manager.createNotificationChannel(channel);
    }

    public static void createCustomAlarmChannel(
        Context context,
        String channelId,
        String channelName,
        File audioFile
    ) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager manager =
            (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) {
            throw new IllegalStateException("NotificationManager unavailable");
        }

        cleanupOldCustomChannels(manager, channelId);

        Uri contentUri = FileProvider.getUriForFile(
            context,
            context.getPackageName() + ".fileprovider",
            audioFile
        );

        try {
            context.grantUriPermission(
                "com.android.systemui",
                contentUri,
                Intent.FLAG_GRANT_READ_URI_PERMISSION
            );
        } catch (Exception ignored) {
            // Some OEM builds restrict explicit grant; FileProvider flags still apply.
        }

        AudioAttributes attrs = new AudioAttributes.Builder()
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .setUsage(AudioAttributes.USAGE_ALARM)
            .build();

        NotificationChannel channel = new NotificationChannel(
            channelId,
            channelName,
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Exact dose and follow-up visit alarms (custom tone)");
        channel.enableVibration(true);
        channel.setLockscreenVisibility(android.app.Notification.VISIBILITY_PUBLIC);
        channel.setBypassDnd(true);
        channel.setSound(contentUri, attrs);
        manager.createNotificationChannel(channel);
    }

    public static void cleanupOldCustomChannels(NotificationManager manager, String keepChannelId) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || manager == null) return;
        for (NotificationChannel existing : manager.getNotificationChannels()) {
            if (existing.getId().startsWith("medtrack-reminders-custom-")
                && !existing.getId().equals(keepChannelId)) {
                manager.deleteNotificationChannel(existing.getId());
            }
        }
    }

    private static PendingIntent alarmPendingIntent(
        Context context,
        int id,
        String title,
        String body,
        String channelId,
        String toneFile
    ) {
        Intent intent = new Intent(context, AlarmReceiver.class);
        intent.setAction("com.medtrack.app.ACTION_ALARM_" + id);
        intent.putExtra("id", id);
        intent.putExtra("title", title);
        intent.putExtra("body", body);
        intent.putExtra("channelId", channelId);
        intent.putExtra("toneFile", toneFile == null ? "" : toneFile);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getBroadcast(context, id, intent, flags);
    }

    private static PendingIntent showAppPendingIntent(Context context, int id) {
        Intent showIntent = new Intent(context, MainActivity.class);
        showIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        return PendingIntent.getActivity(context, id, showIntent, flags);
    }

    public static void scheduleOne(
        Context context,
        int id,
        long triggerAtMs,
        String title,
        String body,
        String channelId,
        String toneFile
    ) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        String resolvedChannel =
            (channelId == null || channelId.isEmpty() || "medtrack-reminders".equals(channelId))
                ? DEFAULT_CHANNEL_ID
                : channelId;

        PendingIntent operation = alarmPendingIntent(context, id, title, body, resolvedChannel, toneFile);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
            boolean canUseAlarmClock = true;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                canUseAlarmClock = am.canScheduleExactAlarms();
            }
            if (canUseAlarmClock) {
                AlarmManager.AlarmClockInfo info =
                    new AlarmManager.AlarmClockInfo(triggerAtMs, showAppPendingIntent(context, id));
                am.setAlarmClock(info, operation);
                return;
            }
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, operation);
        } else {
            am.set(AlarmManager.RTC_WAKEUP, triggerAtMs, operation);
        }
    }

    public static void cancelAllSaved(Context context) {
        AlarmManager am = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_ALARMS, "[]");
        if (am != null) {
            try {
                JSONArray array = new JSONArray(raw);
                for (int i = 0; i < array.length(); i++) {
                    JSONObject item = array.optJSONObject(i);
                    if (item == null) continue;
                    int id = item.optInt("id", -1);
                    if (id < 0) continue;
                    PendingIntent pi = alarmPendingIntent(
                        context,
                        id,
                        item.optString("title", ""),
                        item.optString("body", ""),
                        item.optString("channelId", DEFAULT_CHANNEL_ID),
                        item.optString("toneFile", "")
                    );
                    am.cancel(pi);
                }
            } catch (Exception ignored) {}
        }
    }

    public static void replaceAll(Context context, JSONArray alarms) {
        ensureDefaultAlarmChannel(context);
        ensureSilentAlarmChannel(context);
        cancelAllSaved(context);

        long now = System.currentTimeMillis();
        JSONArray kept = new JSONArray();
        for (int i = 0; i < alarms.length(); i++) {
            JSONObject item = alarms.optJSONObject(i);
            if (item == null) continue;
            long triggerAt = item.optLong("triggerAt", 0L);
            if (triggerAt <= now) continue;
            int id = item.optInt("id", i + 100000);
            String title = item.optString("title", "Medication reminder");
            String body = item.optString("body", "Time to take your dose.");
            String channelId = item.optString("channelId", DEFAULT_CHANNEL_ID);
            String toneFile = item.optString("toneFile", "");
            if ("medtrack-reminders".equals(channelId) || channelId.isEmpty()) {
                channelId = DEFAULT_CHANNEL_ID;
            }
            scheduleOne(context, id, triggerAt, title, body, channelId, toneFile);
            kept.put(item);
        }

        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(KEY_ALARMS, kept.toString()).apply();
    }

    public static void restoreSaved(Context context) {
        ensureDefaultAlarmChannel(context);
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String raw = prefs.getString(KEY_ALARMS, "[]");
        try {
            JSONArray array = new JSONArray(raw);
            replaceAll(context, array);
        } catch (Exception ignored) {}
    }
}
