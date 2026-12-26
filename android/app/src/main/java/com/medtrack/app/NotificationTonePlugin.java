package com.medtrack.app;

import android.Manifest;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.media.MediaPlayer;
import android.media.MediaRecorder;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import org.json.JSONArray;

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
    private boolean recordingFinalized = false;
    private MediaPlayer player;

    @PluginMethod
    public void syncNativeAlarms(PluginCall call) {
        try {
            JSArray alarms = call.getArray("alarms", new JSArray());
            JSONArray jsonArray = new JSONArray(alarms.toString());
            AlarmScheduler.replaceAll(getContext(), jsonArray);
            JSObject ret = new JSObject();
            ret.put("scheduled", jsonArray.length());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to sync native alarms: " + e.getMessage());
        }
    }

    @PluginMethod
    public void scheduleTestAlarm(PluginCall call) {
        try {
            String channelId = call.getString("channelId", AlarmScheduler.DEFAULT_CHANNEL_ID);
            String toneFile = call.getString("toneFile", "");
            if (channelId == null || channelId.isEmpty() || "medtrack-reminders".equals(channelId)) {
                channelId = AlarmScheduler.DEFAULT_CHANNEL_ID;
            }
            AlarmScheduler.ensureDefaultAlarmChannel(getContext());
            AlarmScheduler.ensureSilentAlarmChannel(getContext());
            long triggerAt = System.currentTimeMillis() + 10_000L;
            AlarmScheduler.scheduleOne(
                getContext(),
                99999,
                triggerAt,
                "MedTrack Test Alarm",
                "If you hear your chosen tone while locked, background alarms are working!",
                channelId,
                toneFile
            );
            JSObject ret = new JSObject();
            ret.put("triggerAt", triggerAt);
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to schedule test alarm: " + e.getMessage());
        }
    }

    @PluginMethod
    public void checkBatteryOptimization(PluginCall call) {
        boolean ignoring = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                ignoring = pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
            }
        }
        JSObject ret = new JSObject();
        ret.put("ignoring", ignoring);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestIgnoreBatteryOptimization(PluginCall call) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                Context context = getContext();
                PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
                if (pm != null && !pm.isIgnoringBatteryOptimizations(context.getPackageName())) {
                    Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                    intent.setData(Uri.parse("package:" + context.getPackageName()));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    context.startActivity(intent);
                }
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Could not open battery settings: " + e.getMessage());
        }
    }

    @PluginMethod
    public void setCustomChannelSound(PluginCall call) {
        try {
            String channelId = call.getString("channelId");
            String channelName = call.getString("channelName", "MedTrack Custom Tone");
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
            if (!audioFile.exists() || audioFile.length() == 0L) {
                call.reject("Audio file not found or empty");
                return;
            }

            AlarmScheduler.ensureSilentAlarmChannel(getContext());
            try {
                AlarmScheduler.createCustomAlarmChannel(getContext(), channelId, channelName, audioFile);
            } catch (Exception ignored) {
                // Fallback channel creation is best-effort; AlarmSoundService reads file directly.
            }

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
                AlarmScheduler.cleanupOldCustomChannels(manager, "");
                AlarmScheduler.ensureDefaultAlarmChannel(getContext());
            }
            JSObject ret = new JSObject();
            ret.put("channelId", AlarmScheduler.DEFAULT_CHANNEL_ID);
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
            releasePlayer();
            recordingFinalized = false;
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
            mr.setOnInfoListener((mediaRecorder, what, extra) -> {
                if (what == MediaRecorder.MEDIA_RECORDER_INFO_MAX_DURATION_REACHED) {
                    recordingFinalized = true;
                    releaseRecorder();
                }
            });
            mr.prepare();
            mr.start();
            recorder = mr;

            JSObject ret = new JSObject();
            ret.put("recording", true);
            call.resolve(ret);
        } catch (Exception e) {
            releaseRecorder();
            recordingFinalized = false;
            call.reject("Could not start recording: " + e.getMessage());
        }
    }

    @PluginMethod
    public void stopRecording(PluginCall call) {
        if (currentRecordingFile == null || (recorder == null && !recordingFinalized)) {
            call.reject("No active recording");
            return;
        }
        if (!recordingFinalized && recorder != null) {
            try {
                recorder.stop();
            } catch (RuntimeException e) {
                releaseRecorder();
                if (currentRecordingFile.exists()) {
                    currentRecordingFile.delete();
                }
                currentRecordingFile = null;
                currentRecordingName = null;
                call.reject("Recording was too short. Hold for at least a second and try again.");
                return;
            }
        }
        recordingFinalized = false;
        releaseRecorder();

        if (!currentRecordingFile.exists() || currentRecordingFile.length() == 0L) {
            if (currentRecordingFile.exists()) currentRecordingFile.delete();
            call.reject("Recorded audio was empty. Please try again.");
            return;
        }

        try {
            long ts = System.currentTimeMillis();
            String channelId = "medtrack-reminders-custom-" + ts;
            AlarmScheduler.ensureSilentAlarmChannel(getContext());
            try {
                AlarmScheduler.createCustomAlarmChannel(
                    getContext(),
                    channelId,
                    "MedTrack Custom Tone",
                    currentRecordingFile
                );
            } catch (Exception ignored) {
                // Fallback channel creation is best-effort; AlarmSoundService reads file directly.
            }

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
