package com.medtrack.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;

@CapacitorPlugin(name = "NotificationTone")
public class NotificationTonePlugin extends Plugin {

    @PluginMethod
    public void setCustomChannelSound(PluginCall call) {
        String channelId = call.getString("channelId");
        String channelName = call.getString("channelName", "MedTrack Reminders");
        String fileUri = call.getString("fileUri");

        if (channelId == null || fileUri == null) {
            call.reject("channelId and fileUri are required");
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Context context = getContext();
            NotificationManager manager =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager == null) {
                call.reject("NotificationManager unavailable");
                return;
            }

            // Remove older custom channels so Android doesn't accumulate stale channels.
            for (NotificationChannel existing : manager.getNotificationChannels()) {
                if (existing.getId().startsWith("medtrack-reminders-custom-")
                    && !existing.getId().equals(channelId)) {
                    manager.deleteNotificationChannel(existing.getId());
                }
            }

            String path = Uri.parse(fileUri).getPath();
            if (path == null) {
                call.reject("Invalid fileUri");
                return;
            }

            File audioFile = new File(path);
            if (!audioFile.exists()) {
                call.reject("Audio file not found: " + path);
                return;
            }

            Uri contentUri = FileProvider.getUriForFile(
                context,
                context.getPackageName() + ".fileprovider",
                audioFile
            );

            context.grantUriPermission(
                "com.android.systemui",
                contentUri,
                Intent.FLAG_GRANT_READ_URI_PERMISSION
            );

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

        JSObject ret = new JSObject();
        ret.put("channelId", channelId);
        call.resolve(ret);
    }

    @PluginMethod
    public void resetDefaultChannel(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager manager =
                (NotificationManager) getContext().getSystemService(Context.NOTIFICATION_SERVICE);
            if (manager != null) {
                for (NotificationChannel existing : manager.getNotificationChannels()) {
                    if (existing.getId().startsWith("medtrack-reminders-custom-")) {
                        manager.deleteNotificationChannel(existing.getId());
                    }
                }
            }
        }
        JSObject ret = new JSObject();
        ret.put("channelId", "medtrack-reminders");
        call.resolve(ret);
    }
}
