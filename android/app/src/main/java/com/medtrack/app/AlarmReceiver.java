package com.medtrack.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

public class AlarmReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;

        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        PowerManager.WakeLock wakeLock = null;
        if (pm != null) {
            int flags = PowerManager.PARTIAL_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP;
            wakeLock = pm.newWakeLock(flags, "medtrack:alarmWakeLock");
            wakeLock.acquire(10000L);
        }

        try {
            int id = intent.getIntExtra("id", (int) (System.currentTimeMillis() % 100000));
            String title = intent.getStringExtra("title");
            String body = intent.getStringExtra("body");
            String channelId = intent.getStringExtra("channelId");
            String toneFile = intent.getStringExtra("toneFile");

            if (title == null || title.isEmpty()) title = "Medication reminder";
            if (body == null || body.isEmpty()) body = "Time to take your dose.";
            if (channelId == null || channelId.isEmpty() || "medtrack-reminders".equals(channelId)) {
                channelId = AlarmScheduler.DEFAULT_CHANNEL_ID;
            }

            // Preferred path: AlarmSoundService plays toneFile directly from internal storage
            // using MediaPlayer + USAGE_ALARM (no FileProvider/SystemUI URI or codec quirks).
            try {
                Intent serviceIntent = new Intent(context, AlarmSoundService.class);
                serviceIntent.setAction(AlarmSoundService.ACTION_PLAY);
                serviceIntent.putExtra(AlarmSoundService.EXTRA_ID, id);
                serviceIntent.putExtra(AlarmSoundService.EXTRA_TITLE, title);
                serviceIntent.putExtra(AlarmSoundService.EXTRA_BODY, body);
                serviceIntent.putExtra(AlarmSoundService.EXTRA_TONE_FILE, toneFile == null ? "" : toneFile);
                ContextCompat.startForegroundService(context, serviceIntent);
                return;
            } catch (Exception ignored) {
                // Fall back to channel-based notification if an OEM blocks foreground service start.
            }

            AlarmScheduler.ensureDefaultAlarmChannel(context);

            NotificationManager manager =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager == null) return;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && manager.getNotificationChannel(channelId) == null) {
                channelId = AlarmScheduler.DEFAULT_CHANNEL_ID;
            }

            Intent openIntent = new Intent(context, MainActivity.class);
            openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                piFlags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent contentIntent = PendingIntent.getActivity(context, id, openIntent, piFlags);

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, channelId)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(body)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setAutoCancel(true)
                .setDefaults(Notification.DEFAULT_VIBRATE)
                .setContentIntent(contentIntent)
                .setFullScreenIntent(contentIntent, true);

            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
                Uri soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
                if (soundUri != null) {
                    builder.setSound(soundUri, android.media.AudioManager.STREAM_ALARM);
                }
            }

            Notification notification = builder.build();
            notification.flags |= Notification.FLAG_INSISTENT;
            manager.notify(id, notification);
        } finally {
            if (wakeLock != null && wakeLock.isHeld()) {
                try {
                    wakeLock.release();
                } catch (Exception ignored) {}
            }
        }
    }
}
