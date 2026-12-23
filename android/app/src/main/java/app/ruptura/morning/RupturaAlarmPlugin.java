package app.ruptura.morning;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;

import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONArray;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(name = "RupturaAlarm")
public class RupturaAlarmPlugin extends Plugin {

    @PluginMethod
    public void getPermissionStatus(PluginCall call) {
        Context context = getContext();
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        PowerManager powerManager = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        NotificationManager notificationManager =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);

        boolean exactAlarm = Build.VERSION.SDK_INT < Build.VERSION_CODES.S
                || (alarmManager != null && alarmManager.canScheduleExactAlarms());

        boolean overlay = Build.VERSION.SDK_INT < Build.VERSION_CODES.M
                || Settings.canDrawOverlays(context);

        boolean batteryIgnored = Build.VERSION.SDK_INT < Build.VERSION_CODES.M
                || (powerManager != null && powerManager.isIgnoringBatteryOptimizations(context.getPackageName()));

        boolean notifications = NotificationManagerCompat.from(context).areNotificationsEnabled();

        boolean fullScreenIntent = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE && notificationManager != null) {
            fullScreenIntent = notificationManager.canUseFullScreenIntent();
        }

        boolean installPackages = Build.VERSION.SDK_INT < Build.VERSION_CODES.O
                || context.getPackageManager().canRequestPackageInstalls();

        JSObject ret = new JSObject();
        ret.put("exactAlarm", exactAlarm);
        ret.put("overlay", overlay);
        ret.put("batteryOptimizationIgnored", batteryIgnored);
        ret.put("notifications", notifications);
        ret.put("fullScreenIntent", fullScreenIntent);
        ret.put("installPackages", installPackages);
        call.resolve(ret);
    }

    @PluginMethod
    public void openOverlaySettings(PluginCall call) {
        Context context = getContext();
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                intent = new Intent(
                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:" + context.getPackageName())
                );
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.parse("package:" + context.getPackageName()));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception e) {
            openAppSettings(call);
        }
    }

    @PluginMethod
    public void openBatteryOptimizationSettings(PluginCall call) {
        Context context = getContext();
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                intent.setData(Uri.parse("package:" + context.getPackageName()));
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.parse("package:" + context.getPackageName()));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception e) {
            try {
                Intent fallback = new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
                fallback.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(fallback);
                JSObject ret = new JSObject();
                ret.put("opened", true);
                call.resolve(ret);
            } catch (Exception ignored) {
                openAppSettings(call);
            }
        }
    }

    @PluginMethod
    public void openExactAlarmSettings(PluginCall call) {
        Context context = getContext();
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
                intent.setData(Uri.parse("package:" + context.getPackageName()));
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.parse("package:" + context.getPackageName()));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception e) {
            openAppSettings(call);
        }
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        Context context = getContext();
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                intent.putExtra(Settings.EXTRA_APP_PACKAGE, context.getPackageName());
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.parse("package:" + context.getPackageName()));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception e) {
            openAppSettings(call);
        }
    }

    @PluginMethod
    public void openFullScreenIntentSettings(PluginCall call) {
        Context context = getContext();
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
                intent = new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT);
                intent.setData(Uri.parse("package:" + context.getPackageName()));
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.parse("package:" + context.getPackageName()));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception e) {
            openAppSettings(call);
        }
    }

    @PluginMethod
    public void openInstallPackagesSettings(PluginCall call) {
        Context context = getContext();
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                intent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + context.getPackageName())
                );
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.parse("package:" + context.getPackageName()));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception e) {
            openAppSettings(call);
        }
    }

    @PluginMethod
    public void openDefaultAppsSettings(PluginCall call) {
        Context context = getContext();
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                intent = new Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS);
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.parse("package:" + context.getPackageName()));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception e) {
            openAppSettings(call);
        }
    }

    @PluginMethod
    public void openAppSettings(PluginCall call) {
        Context context = getContext();
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.parse("package:" + context.getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("opened", false);
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void syncAlarms(PluginCall call) {
        JSArray alarms = call.getArray("alarms");
        JSONArray jsonArray = alarms != null ? alarms : new JSONArray();
        int scheduledCount = RupturaAlarmScheduler.saveAndScheduleAll(getContext(), jsonArray);
        JSObject ret = new JSObject();
        ret.put("scheduledCount", scheduledCount);
        call.resolve(ret);
    }

    @PluginMethod
    public void stopRingingAlarm(PluginCall call) {
        RupturaAlarmReceiver.stopNativeAlarm(getContext());
        if (getActivity() != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            getActivity().runOnUiThread(() -> getActivity().setShowWhenLocked(false));
        }
        JSObject ret = new JSObject();
        ret.put("stopped", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void getPendingAlarmLaunch(PluginCall call) {
        String alarmId = MainActivity.consumePendingAlarmId();
        JSObject ret = new JSObject();
        ret.put("alarmId", alarmId);
        call.resolve(ret);
    }

    @PluginMethod
    public void getPendingOpenRunner(PluginCall call) {
        boolean openRunner = MainActivity.consumePendingOpenRunner();
        JSObject ret = new JSObject();
        ret.put("openRunner", openRunner);
        call.resolve(ret);
    }

    @PluginMethod
    public void scheduleSnooze(PluginCall call) {
        String alarmId = call.getString("alarmId", "snooze");
        String label = call.getString("label", "Alarme Ruptura");
        String angryPhrase = call.getString("angryPhrase", "Levanta agora e vença a sabotagem!");
        String sound = call.getString("sound", "alvorada_epica");
        Integer delayMinutes = call.getInt("delayMinutes", 3);
        boolean scheduled = RupturaAlarmScheduler.scheduleSnooze(
                getContext(),
                alarmId,
                label,
                angryPhrase,
                sound,
                delayMinutes != null ? delayMinutes : 3
        );
        JSObject ret = new JSObject();
        ret.put("scheduled", scheduled);
        call.resolve(ret);
    }

    @PluginMethod
    public void cancelSnooze(PluginCall call) {
        RupturaAlarmScheduler.cancelSnooze(getContext());
        JSObject ret = new JSObject();
        ret.put("cancelled", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void exitApp(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("exiting", true);
        call.resolve(ret);
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> getActivity().finish());
        }
    }

    @PluginMethod
    public void clearWebViewCache(PluginCall call) {
        if (getActivity() != null && getBridge() != null && getBridge().getWebView() != null) {
            getActivity().runOnUiThread(() -> {
                try {
                    getBridge().getWebView().clearCache(true);
                } catch (Exception ignored) {
                    // ignore
                }
                JSObject ret = new JSObject();
                ret.put("cleared", true);
                call.resolve(ret);
            });
        } else {
            JSObject ret = new JSObject();
            ret.put("cleared", false);
            call.resolve(ret);
        }
    }

    @PluginMethod
    public void updateWidgetState(PluginCall call) {
        Integer streak = call.getInt("streak", 0);
        String nextAlarm = call.getString("nextAlarm", "--:--");
        String userName = call.getString("userName", "Ruptura");
        try {
            RupturaWidgetProvider.saveAndRefresh(
                    getContext(),
                    streak != null ? streak : 0,
                    nextAlarm,
                    userName
            );
        } catch (Exception ignored) {
            // ignore widget refresh errors
        }
        JSObject ret = new JSObject();
        ret.put("updated", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void getSystemAlarmSounds(PluginCall call) {
        Context context = getContext();
        JSArray list = new JSArray();
        Uri defaultUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
        String defaultUriStr = defaultUri != null ? defaultUri.toString() : "";

        RingtoneManager manager = new RingtoneManager(context);
        manager.setType(RingtoneManager.TYPE_ALARM);
        Cursor cursor = null;
        try {
            cursor = manager.getCursor();
            int count = 0;
            while (cursor != null && cursor.moveToNext() && count < 40) {
                String title = cursor.getString(RingtoneManager.TITLE_COLUMN_INDEX);
                Uri itemUri = manager.getRingtoneUri(cursor.getPosition());
                if (itemUri == null) continue;
                String uriStr = itemUri.toString();
                JSObject obj = new JSObject();
                obj.put("title", title != null && !title.isEmpty() ? title : "Alarme do Sistema");
                obj.put("uri", uriStr);
                obj.put("isDefault", uriStr.equals(defaultUriStr));
                list.put(obj);
                count++;
            }
        } catch (Exception ignored) {
            // fallback abaixo
        } finally {
            if (cursor != null) {
                try {
                    cursor.close();
                } catch (Exception ignored) {
                    // ignore
                }
            }
        }

        if (list.length() == 0 && !defaultUriStr.isEmpty()) {
            JSObject obj = new JSObject();
            obj.put("title", "Alarme Padrão do Celular");
            obj.put("uri", defaultUriStr);
            obj.put("isDefault", true);
            list.put(obj);
        }

        JSObject ret = new JSObject();
        ret.put("sounds", list);
        ret.put("defaultUri", defaultUriStr);
        call.resolve(ret);
    }

    @PluginMethod
    public void previewSystemAlarmSound(PluginCall call) {
        String uri = call.getString("uri", "");
        RupturaAlarmReceiver.startPreviewSound(getContext(), uri);
        JSObject ret = new JSObject();
        ret.put("playing", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void stopPreviewSound(PluginCall call) {
        RupturaAlarmReceiver.stopPreviewSound();
        JSObject ret = new JSObject();
        ret.put("stopped", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void startOrUpdateGuideForeground(PluginCall call) {
        boolean isRunning = Boolean.TRUE.equals(call.getBoolean("running", false));
        // Atualiza a flag imediatamente (síncrono) antes de startForegroundService para proteger o WebView no mesmo instante
        MainActivity.keepWebViewAudioAlive = isRunning;

        Context context = getContext();
        Intent serviceIntent = new Intent(context, RupturaGuideForegroundService.class);
        serviceIntent.setAction(RupturaGuideForegroundService.ACTION_UPDATE);
        serviceIntent.putExtra(RupturaGuideForegroundService.EXTRA_GUIDE_SCOPE, call.getString("guideScope", "morning"));
        serviceIntent.putExtra(RupturaGuideForegroundService.EXTRA_TASK_ID, call.getString("taskId", ""));
        serviceIntent.putExtra(RupturaGuideForegroundService.EXTRA_TASK_TITLE, call.getString("taskTitle", "Guia Matinal"));
        serviceIntent.putExtra(RupturaGuideForegroundService.EXTRA_TASK_FORMAT, call.getString("taskFormat", "standard"));
        serviceIntent.putExtra(RupturaGuideForegroundService.EXTRA_STEP_INDEX, call.getInt("stepIndex", 0));
        serviceIntent.putExtra(RupturaGuideForegroundService.EXTRA_TOTAL_STEPS, call.getInt("totalSteps", 1));
        serviceIntent.putExtra(RupturaGuideForegroundService.EXTRA_SECONDS_LEFT, call.getInt("secondsLeft", 60));
        serviceIntent.putExtra(RupturaGuideForegroundService.EXTRA_TOTAL_SECONDS, call.getInt("totalSeconds", 60));
        serviceIntent.putExtra(RupturaGuideForegroundService.EXTRA_RUNNING, isRunning);
        serviceIntent.putExtra(RupturaGuideForegroundService.EXTRA_IS_YOUTUBE_AUDIO, Boolean.TRUE.equals(call.getBoolean("isYoutubeAudio", false)));

        boolean started = false;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(serviceIntent);
            } else {
                context.startService(serviceIntent);
            }
            started = true;
        } catch (Exception ignored) {
            started = false;
        }
        JSObject ret = new JSObject();
        ret.put("started", started);
        call.resolve(ret);
    }

    @PluginMethod
    public void stopGuideForeground(PluginCall call) {
        Context context = getContext();
        MainActivity.keepWebViewAudioAlive = false;
        Intent stopIntent = new Intent(context, RupturaGuideForegroundService.class);
        stopIntent.setAction(RupturaGuideForegroundService.ACTION_STOP);
        try {
            context.startService(stopIntent);
        } catch (Exception ignored) {
            try {
                context.stopService(stopIntent);
            } catch (Exception ignored2) {
                // ignore
            }
        }
        JSObject ret = new JSObject();
        ret.put("stopped", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void downloadAndInstallNativeApk(PluginCall call) {
        final Context context = getContext();
        final String rawUrl = call.getString("url", "https://ruptura-app.onrender.com/api/downloads/android-apk");
        final String targetUrl = (rawUrl != null && (rawUrl.startsWith("https://") || rawUrl.startsWith("http://")))
                ? rawUrl
                : "https://ruptura-app.onrender.com/api/downloads/android-apk";

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !context.getPackageManager().canRequestPackageInstalls()) {
            try {
                Intent permIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + context.getPackageName())
                );
                permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(permIntent);
            } catch (Exception ignored) {
                // fallback handled by JS prompt
            }
            JSObject ret = new JSObject();
            ret.put("status", "permission_required");
            call.resolve(ret);
            return;
        }

        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                String currentUrl = targetUrl;
                int redirects = 0;
                while (redirects < 6) {
                    URL url = new URL(currentUrl);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    conn.setRequestProperty("User-Agent", "Ruptura-Android-Updater");
                    int code = conn.getResponseCode();
                    if (code == HttpURLConnection.HTTP_MOVED_TEMP
                            || code == HttpURLConnection.HTTP_MOVED_PERM
                            || code == HttpURLConnection.HTTP_SEE_OTHER
                            || code == 307
                            || code == 308) {
                        String location = conn.getHeaderField("Location");
                        conn.disconnect();
                        if (location == null || location.isEmpty()) {
                            throw new Exception("Redirecionamento inválido ao baixar atualização.");
                        }
                        currentUrl = new URL(url, location).toString();
                        redirects++;
                        continue;
                    }
                    if (code < 200 || code >= 300) {
                        throw new Exception("Servidor retornou HTTP " + code + " ao baixar APK.");
                    }
                    break;
                }

                if (conn == null) {
                    throw new Exception("Falha de conexão ao baixar atualização.");
                }

                long contentLength = conn.getContentLengthLong();
                File updatesDir = new File(context.getCacheDir(), "updates");
                if (!updatesDir.exists() && !updatesDir.mkdirs()) {
                    throw new Exception("Não foi possível preparar pasta temporária de atualização.");
                }
                File apkFile = new File(updatesDir, "Ruptura-Android.apk");
                if (apkFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    apkFile.delete();
                }

                int lastNotifiedPct = -1;
                long downloaded = 0L;
                try (InputStream in = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream out = new FileOutputStream(apkFile)) {
                    byte[] buf = new byte[16384];
                    int read;
                    while ((read = in.read(buf)) != -1) {
                        out.write(buf, 0, read);
                        downloaded += read;
                        if (contentLength > 0) {
                            int pct = (int) Math.min(99, (downloaded * 100L) / contentLength);
                            if (pct != lastNotifiedPct && (pct - lastNotifiedPct >= 2 || pct >= 99)) {
                                lastNotifiedPct = pct;
                                JSObject ev = new JSObject();
                                ev.put("percent", pct);
                                notifyListeners("apkDownloadProgress", ev);
                            }
                        }
                    }
                    out.flush();
                } finally {
                    conn.disconnect();
                }

                // Garante integridade mínima (APK válido tem vários MBs, nunca < 100KB)
                if (!apkFile.exists() || apkFile.length() < 100_000L) {
                    throw new Exception("Arquivo APK incompleto. Tente novamente.");
                }

                JSObject doneEv = new JSObject();
                doneEv.put("percent", 100);
                notifyListeners("apkDownloadProgress", doneEv);

                Uri apkUri = FileProvider.getUriForFile(
                        context,
                        context.getPackageName() + ".fileprovider",
                        apkFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(installIntent);

                JSObject ret = new JSObject();
                ret.put("status", "installer_opened");
                call.resolve(ret);
            } catch (Exception e) {
                if (conn != null) {
                    try {
                        conn.disconnect();
                    } catch (Exception ignored) {
                        // ignore
                    }
                }
                JSObject ret = new JSObject();
                ret.put("status", "error");
                ret.put("message", e.getMessage() != null ? e.getMessage() : "Falha ao baixar atualização.");
                call.resolve(ret);
            }
        }).start();
    }

    @PluginMethod
    public void openGuideChannelSettings(PluginCall call) {
        Context context = getContext();
        RupturaGuideForegroundService.ensureNotificationChannel(context);
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                intent = new Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS);
                intent.putExtra(Settings.EXTRA_APP_PACKAGE, context.getPackageName());
                intent.putExtra(Settings.EXTRA_CHANNEL_ID, RupturaGuideForegroundService.CHANNEL_ID);
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.parse("package:" + context.getPackageName()));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
            JSObject ret = new JSObject();
            ret.put("opened", true);
            call.resolve(ret);
        } catch (Exception e) {
            JSObject ret = new JSObject();
            ret.put("opened", false);
            call.resolve(ret);
        }
    }
}
