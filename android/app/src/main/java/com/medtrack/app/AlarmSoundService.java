package com.medtrack.app;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import java.io.File;

public class AlarmSoundService extends Service {

    public static final String ACTION_PLAY = "com.medtrack.app.ACTION_ALARM_PLAY";
    public static final String ACTION_STOP = "com.medtrack.app.ACTION_ALARM_STOP";
    public static final String EXTRA_ID = "id";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_BODY = "body";
    public static final String EXTRA_TONE_FILE = "toneFile";
    public static final String EXTRA_KEEP_NOTIFICATION = "keepNotification";

    private static final long MAX_RING_MS = 60_000L;
    private static final long VOICE_REPEAT_GAP_MS = 1_500L;

    public static volatile boolean isRinging = false;

    private final Handler handler = new Handler(Looper.getMainLooper());
    private MediaPlayer mediaPlayer;
    private PowerManager.WakeLock wakeLock;
    private AudioManager audioManager;
    private AudioFocusRequest audioFocusRequest;
    private int activeNotificationId = -1;
    private boolean usingCustomTone = false;

    private final Runnable autoStopRunnable = () -> stopAlarmPlayback(true);
    private final Runnable replayRunnable = () -> {
        if (mediaPlayer != null && isRinging) {
            try {
                mediaPlayer.seekTo(0);
                mediaPlayer.start();
            } catch (Exception ignored) {
                stopAlarmPlayback(true);
            }
        }
    };

    public static void stopIfRinging(Context context) {
        if (!isRinging || context == null) return;
        try {
            Intent stopIntent = new Intent(context, AlarmSoundService.class);
            stopIntent.setAction(ACTION_STOP);
            stopIntent.putExtra(EXTRA_KEEP_NOTIFICATION, false);
            context.startService(stopIntent);
        } catch (Exception ignored) {}
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) {
            stopAlarmPlayback(false);
            return START_NOT_STICKY;
        }

        String action = intent.getAction();
        if (ACTION_STOP.equals(action)) {
            boolean keepNotification = intent.getBooleanExtra(EXTRA_KEEP_NOTIFICATION, false);
            stopAlarmPlayback(keepNotification);
            return START_NOT_STICKY;
        }

        int id = intent.getIntExtra(EXTRA_ID, (int) (System.currentTimeMillis() % 100000));
        String title = intent.getStringExtra(EXTRA_TITLE);
        String body = intent.getStringExtra(EXTRA_BODY);
        String toneFile = intent.getStringExtra(EXTRA_TONE_FILE);

        if (title == null || title.isEmpty()) title = "Medication reminder";
        if (body == null || body.isEmpty()) body = "Time to take your dose.";

        AlarmScheduler.ensureSilentAlarmChannel(this);
        activeNotificationId = id;
        Notification notification = buildAlarmNotification(id, title, body);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                id,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
            );
        } else {
            startForeground(id, notification);
        }

        acquireWakeLock();
        requestAlarmAudioFocus();
        startPlayback(toneFile);

        handler.removeCallbacks(autoStopRunnable);
        handler.postDelayed(autoStopRunnable, MAX_RING_MS);

        return START_NOT_STICKY;
    }

    private Notification buildAlarmNotification(int id, String title, String body) {
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            piFlags |= PendingIntent.FLAG_IMMUTABLE;
        }

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(this, id, openIntent, piFlags);

        Intent stopIntent = new Intent(this, AlarmSoundService.class);
        stopIntent.setAction(ACTION_STOP);
        stopIntent.putExtra(EXTRA_KEEP_NOTIFICATION, false);
        PendingIntent stopPendingIntent = PendingIntent.getService(this, id + 500000, stopIntent, piFlags);

        return new NotificationCompat.Builder(this, AlarmScheduler.SILENT_ALARM_CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setOnlyAlertOnce(false)
            .setDefaults(Notification.DEFAULT_VIBRATE)
            .setContentIntent(contentIntent)
            .setDeleteIntent(stopPendingIntent)
            .setFullScreenIntent(contentIntent, true)
            .addAction(0, "Stop", stopPendingIntent)
            .build();
    }

    private void startPlayback(String toneFile) {
        releaseMediaPlayer();
        handler.removeCallbacks(replayRunnable);
        isRinging = true;
        usingCustomTone = false;

        if (toneFile != null && !toneFile.isEmpty()) {
            File audioFile = new File(getFilesDir(), toneFile);
            if (audioFile.exists() && audioFile.length() > 0) {
                if (tryPlayFile(audioFile)) {
                    usingCustomTone = true;
                    return;
                }
            }
        }

        playDefaultAlarm();
    }

    private AudioAttributes alarmAudioAttributes() {
        return new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
    }

    private boolean tryPlayFile(File audioFile) {
        try {
            MediaPlayer mp = new MediaPlayer();
            mp.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
            mp.setAudioAttributes(alarmAudioAttributes());
            mp.setDataSource(audioFile.getAbsolutePath());
            mp.setLooping(false);
            mp.setOnCompletionListener(player -> {
                if (isRinging && usingCustomTone) {
                    handler.removeCallbacks(replayRunnable);
                    handler.postDelayed(replayRunnable, VOICE_REPEAT_GAP_MS);
                }
            });
            mp.setOnErrorListener((player, what, extra) -> {
                releaseMediaPlayer();
                if (isRinging) playDefaultAlarm();
                return true;
            });
            mp.prepare();
            mp.start();
            mediaPlayer = mp;
            return true;
        } catch (Exception ignored) {
            releaseMediaPlayer();
            return false;
        }
    }

    private void playDefaultAlarm() {
        usingCustomTone = false;
        Uri uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        if (uri == null) uri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        if (uri == null) return;

        try {
            MediaPlayer mp = new MediaPlayer();
            mp.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
            mp.setAudioAttributes(alarmAudioAttributes());
            mp.setDataSource(this, uri);
            mp.setLooping(true);
            mp.setOnErrorListener((player, what, extra) -> {
                stopAlarmPlayback(true);
                return true;
            });
            mp.prepare();
            mp.start();
            mediaPlayer = mp;
        } catch (Exception ignored) {
            releaseMediaPlayer();
        }
    }

    private void acquireWakeLock() {
        releaseWakeLock();
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
            int flags = PowerManager.PARTIAL_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP;
            wakeLock = pm.newWakeLock(flags, "medtrack:alarmSoundWakeLock");
            wakeLock.acquire(MAX_RING_MS + 10_000L);
        }
    }

    private void releaseWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (Exception ignored) {}
        }
        wakeLock = null;
    }

    private void requestAlarmAudioFocus() {
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                AudioFocusRequest req = new AudioFocusRequest.Builder(
                    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
                )
                    .setAudioAttributes(alarmAudioAttributes())
                    .setOnAudioFocusChangeListener(change -> {})
                    .build();
                audioFocusRequest = req;
                audioManager.requestAudioFocus(req);
            } else {
                audioManager.requestAudioFocus(
                    null,
                    AudioManager.STREAM_ALARM,
                    AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK
                );
            }
        } catch (Exception ignored) {}
    }

    private void abandonAlarmAudioFocus() {
        if (audioManager == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && audioFocusRequest != null) {
                audioManager.abandonAudioFocusRequest(audioFocusRequest);
                audioFocusRequest = null;
            } else {
                audioManager.abandonAudioFocus(null);
            }
        } catch (Exception ignored) {}
    }

    private void releaseMediaPlayer() {
        if (mediaPlayer != null) {
            try {
                if (mediaPlayer.isPlaying()) mediaPlayer.stop();
            } catch (Exception ignored) {}
            try {
                mediaPlayer.release();
            } catch (Exception ignored) {}
            mediaPlayer = null;
        }
    }

    private void stopAlarmPlayback(boolean keepNotification) {
        isRinging = false;
        handler.removeCallbacks(autoStopRunnable);
        handler.removeCallbacks(replayRunnable);
        releaseMediaPlayer();
        abandonAlarmAudioFocus();
        releaseWakeLock();

        if (keepNotification) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_DETACH);
            } else {
                stopForeground(false);
            }
        } else {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                stopForeground(true);
            }
            if (activeNotificationId >= 0) {
                NotificationManager manager =
                    (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (manager != null) manager.cancel(activeNotificationId);
            }
        }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        isRinging = false;
        handler.removeCallbacks(autoStopRunnable);
        handler.removeCallbacks(replayRunnable);
        releaseMediaPlayer();
        abandonAlarmAudioFocus();
        releaseWakeLock();
        super.onDestroy();
    }
}
