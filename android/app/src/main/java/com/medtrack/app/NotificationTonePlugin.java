package com.medtrack.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.MediaRecorder;
import android.net.Uri;
import android.os.Build;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;

@CapacitorPlugin(
    name = "NotificationTone",
    permissions = {
        @Permission(
            alias = "microphone",
            strings = { Manifest.permission.RECORD_AUDIO }
        )
    }
)
public class NotificationTonePlugin extends Plugin {

    private MediaRecorder recorder;
    private File currentRecordingFile;
    private String currentRecordingName;
    private MediaPlayer player;

    private void cleanupOldCustomChannels(NotificationManager manager, String keepChannelId) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || manager == null) return;
        for (NotificationChannel existing : manager.getNotificationChannels()) {
            if (existing.getId().startsWith("medtrack-reminders-custom-")
                && !existing.getId().equals(keepChannelId)) {
                manager.deleteNotificationChannel(existing.getId());
            }
        }
    }

    private void applyChannelSound(Context context, String channelId, String channelName, File audioFile) {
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
            .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
            .build();

        NotificationChannel channel = new NotificationChannel(
            channelId,
            channelName,
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Dose and follow-up visit reminders");
        channel.enableVibration(true);
        channel.setSound(contentUri, attrs);
        manager.createNotificationChannel(channel);
    }

    @PluginMethod
    public void setCustomChannelSound(PluginCall call) {
        try {
            String channelId = call.getString("channelId");
            String channelName = call.getString("channelName", "MedTrack Reminders");
            String fileUri = call.getString("fileUri");

            if (channelId == null || fileUri == null) {
                call.reject("channelId and fileUri are required");
                return;
            }

            String path = Uri.parse(fileUri).getPath();
            if (path == null) {
                call.reject("Invalid fileUri");
                return;
            }

            File audioFile = new File(path);
            if (!audioFile.exists()) {
                call.reject("Audio file not found");
                return;
            }

            applyChannelSound(getContext(), channelId, channelName, audioFile);

            JSObject ret = new JSObject();
            ret.put("channelId", channelId);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to set notification sound: " + e.getMessage());
        }
    }

    @PluginMethod
    public void resetDefaultChannel(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationManager manager =
                    (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
                cleanupOldCustomChannels(manager, "");
            }
            JSObject ret = new JSObject();
            ret.put("channelId", "medtrack-reminders");
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to reset notification sound: " + e.getMessage());
        }
    }

    @PluginMethod
    public void startRecording(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "microphonePermissionCallback");
            return;
        }
        beginRecording(call);
    }

    @PermissionCallback
    private void microphonePermissionCallback(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) {
            beginRecording(call);
        } else {
            call.reject("Microphone permission denied", "PERMISSION_DENIED");
        }
    }

    private void beginRecording(PluginCall call) {
        try {
            releaseRecorder();
            Context context = getContext();
            long ts = System.currentTimeMillis();
            currentRecordingName = "medtrack_tone_" + ts + ".m4a";
            currentRecordingFile = new File(context.getFilesDir(), currentRecordingName);

            MediaRecorder mr = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S
                ? new MediaRecorder(context)
                : new MediaRecorder();
            mr.setAudioSource(MediaRecorder.AudioSource.MIC);
            mr.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            mr.setAudioEncoder(MediaRecorder.AudioEncoder.AAC);
            mr.setAudioEncodingBitRate(96000);
            mr.setAudioSamplingRate(44100);
            mr.setMaxDuration(15000);
            mr.setOutputFile(currentRecordingFile.getAbsolutePath());
            mr.prepare();
            mr.start();
            recorder = mr;

            JSObject ret = new JSObject();
            ret.put("recording", true);
            call.resolve(ret);
        } catch (Exception e) {
            releaseRecorder();
            call.reject("Could not start recording: " + e.getMessage());
        }
    }

    @PluginMethod
    public void stopRecording(PluginCall call) {
        if (recorder == null || currentRecordingFile == null) {
            call.reject("No active recording");
            return;
        }
        try {
            recorder.stop();
        } catch (RuntimeException e) {
            releaseRecorder();
            if (currentRecordingFile != null && currentRecordingFile.exists()) {
                currentRecordingFile.delete();
            }
            call.reject("Recording was too short. Hold for at least a second and try again.");
            return;
        }
        releaseRecorder();

        try {
            long ts = System.currentTimeMillis();
            String channelId = "medtrack-reminders-custom-" + ts;
            applyChannelSound(getContext(), channelId, "MedTrack Custom Tone", currentRecordingFile);

            JSObject ret = new JSObject();
            ret.put("channelId", channelId);
            ret.put("fileName", currentRecordingName);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Could not save recorded tone: " + e.getMessage());
        }
    }

    @PluginMethod
    public void playTone(PluginCall call) {
        String fileName = call.getString("fileName");
        if (fileName == null || fileName.isEmpty()) {
            call.reject("fileName is required");
            return;
        }
        try {
            releasePlayer();
            File audioFile = new File(getContext().getFilesDir(), fileName);
            if (!audioFile.exists()) {
                call.reject("Audio file not found");
                return;
            }
            MediaPlayer mp = new MediaPlayer();
            mp.setDataSource(audioFile.getAbsolutePath());
            mp.setOnCompletionListener(mediaPlayer -> releasePlayer());
            mp.setOnErrorListener((mediaPlayer, what, extra) -> {
                releasePlayer();
                return true;
            });
            mp.prepare();
            mp.start();
            player = mp;

            call.resolve();
        } catch (Exception e) {
            releasePlayer();
            call.reject("Could not play audio preview: " + e.getMessage());
        }
    }

    private void releaseRecorder() {
        if (recorder != null) {
            try {
                recorder.release();
            } catch (Exception ignored) {}
            recorder = null;
        }
    }

    private void releasePlayer() {
        if (player != null) {
            try {
                if (player.isPlaying()) player.stop();
                player.release();
            } catch (Exception ignored) {}
            player = null;
        }
    }

    @Override
    protected void handleOnDestroy() {
        releaseRecorder();
        releasePlayer();
        super.handleOnDestroy();
    }
}
