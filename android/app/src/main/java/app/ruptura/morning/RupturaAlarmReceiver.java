package app.ruptura.morning;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

public class RupturaAlarmReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "ruptura_alarm_channel_v2";
    public static final String ACTION_DISMISS_ALARM = "app.ruptura.morning.ACTION_DISMISS_ALARM";
    public static final int ALARM_NOTIFICATION_ID = 9901;
    private static final int DISMISS_REQUEST_CODE = 9902;

    private static Ringtone activeRingtone = null;
    private static MediaPlayer activeMediaPlayer = null;
    private static MediaPlayer previewMediaPlayer = null;
    private static Vibrator activeVibrator = null;
    private static volatile boolean alarmCurrentlyRinging = false;

    public static synchronized boolean isAlarmRinging() {
        return alarmCurrentlyRinging;
    }

    public static synchronized void dismissAlarmCompletely(Context context) {
        stopNativeAlarm(context);
        RupturaAlarmScheduler.cancelSnooze(context);
    }

    public static Notification buildAlarmNotification(
            Context context,
            String alarmId,
            String label,
            String phrase
    ) {
        if (label == null || label.isEmpty()) label = "Alarme Ruptura";
        if (phrase == null || phrase.isEmpty()) phrase = "Levanta agora e vença a sabotagem!";

        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Alarme Ruptura (Tela Cheia)",
                    NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("Dispara o despertador anti-sabotagem em tela cheia acordando o celular.");
            channel.setBypassDnd(true);
            channel.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
            channel.enableVibration(false);
            channel.setSound(null, null);
            nm.createNotificationChannel(channel);
        }

        Intent fullScreenIntent = new Intent(context, MainActivity.class);
        if (alarmId != null && !alarmId.isEmpty()) {
            fullScreenIntent.putExtra(RupturaAlarmScheduler.EXTRA_ALARM_ID, alarmId);
        }
        fullScreenIntent.addFlags(
                Intent.FLAG_ACTIVITY_NEW_TASK
                        | Intent.FLAG_ACTIVITY_CLEAR_TOP
                        | Intent.FLAG_ACTIVITY_SINGLE_TOP
                        | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
        );

        PendingIntent fullScreenPi = PendingIntent.getActivity(
                context,
                ALARM_NOTIFICATION_ID,
                fullScreenIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent dismissIntent = new Intent(context, RupturaAlarmReceiver.class);
        dismissIntent.setAction(ACTION_DISMISS_ALARM);
        PendingIntent dismissPi = PendingIntent.getBroadcast(
                context,
                DISMISS_REQUEST_CODE,
                dismissIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        return new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("⏰ " + label)
                .setContentText(phrase)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setAutoCancel(false)
                .setContentIntent(fullScreenPi)
                .setFullScreenIntent(fullScreenPi, true)
                .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Parar Alarme", dismissPi)
                .build();
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent != null && ACTION_DISMISS_ALARM.equals(intent.getAction())) {
            dismissAlarmCompletely(context);
            return;
        }

        String alarmId = intent != null ? intent.getStringExtra(RupturaAlarmScheduler.EXTRA_ALARM_ID) : null;
        String label = intent != null ? intent.getStringExtra(RupturaAlarmScheduler.EXTRA_ALARM_LABEL) : null;
        String phrase = intent != null ? intent.getStringExtra(RupturaAlarmScheduler.EXTRA_ALARM_PHRASE) : null;
        String soundPreset = intent != null ? intent.getStringExtra(RupturaAlarmScheduler.EXTRA_ALARM_SOUND) : null;

        if (label == null || label.isEmpty()) label = "Alarme Ruptura";
        if (phrase == null || phrase.isEmpty()) phrase = "Levanta agora e vença a sabotagem!";

        // 1) Acorda a tela bloqueada do Android imediatamente
        try {
            PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                @SuppressWarnings("deprecation")
                PowerManager.WakeLock wl = pm.newWakeLock(
                        PowerManager.FULL_WAKE_LOCK
                                | PowerManager.ACQUIRE_CAUSES_WAKEUP
                                | PowerManager.ON_AFTER_RELEASE,
                        "ruptura:alarm_wakeup"
                );
                wl.acquire(15_000L);
            }
        } catch (Exception ignored) {
            // ignore wakelock errors
        }

        // 2) Toca som nativo customizado em res/raw (ou padrão) no canal USAGE_ALARM + vibração forte
        startNativeRingtoneAndVibration(context, soundPreset);

        // 3) Inicia ForegroundService para manter áudio vivo no Android 12..15 + FullScreenIntent com botão "Parar Alarme"
        Notification notification = buildAlarmNotification(context, alarmId, label, phrase);
        boolean serviceStarted = false;
        try {
            Intent serviceIntent = new Intent(context, RupturaAlarmService.class);
            serviceIntent.setAction(RupturaAlarmService.ACTION_START_ALARM);
            serviceIntent.putExtra(RupturaAlarmScheduler.EXTRA_ALARM_ID, alarmId);
            serviceIntent.putExtra(RupturaAlarmScheduler.EXTRA_ALARM_LABEL, label);
            serviceIntent.putExtra(RupturaAlarmScheduler.EXTRA_ALARM_PHRASE, phrase);
            ContextCompat.startForegroundService(context, serviceIntent);
            serviceStarted = true;
        } catch (Exception ignored) {
            serviceStarted = false;
        }

        if (!serviceStarted) {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                try {
                    nm.notify(ALARM_NOTIFICATION_ID, notification);
                } catch (Exception ignored) {
                    // ignore notification permission errors so alarm still reschedules
                }
            }
        }

        // Se o usuário concedeu permissão de sobreposição (SYSTEM_ALERT_WINDOW), abre a Activity direto
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M
                    || android.provider.Settings.canDrawOverlays(context)) {
                Intent fullScreenIntent = new Intent(context, MainActivity.class);
                fullScreenIntent.putExtra(RupturaAlarmScheduler.EXTRA_ALARM_ID, alarmId);
                fullScreenIntent.addFlags(
                        Intent.FLAG_ACTIVITY_NEW_TASK
                                | Intent.FLAG_ACTIVITY_CLEAR_TOP
                                | Intent.FLAG_ACTIVITY_SINGLE_TOP
                                | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT
                );
                context.startActivity(fullScreenIntent);
            }
        } catch (Exception ignored) {
            // FullScreenIntent já cobre a exibição
        }

        // 4) Reagenda a próxima ocorrência semanal automaticamente
        RupturaAlarmScheduler.rescheduleAllFromStorage(context);

        // 5) Garante soneca real automático de 3 em 3 minutos pelo sistema operacional
        // Mesmo que o usuário não toque em nenhum botão ou desligue a tela, o alarme volta a tocar em 3 min
        // até que o usuário confirme "Sim! Eu vou vencer." (que chama cancelSnooze).
        RupturaAlarmScheduler.scheduleSnooze(context, alarmId, label, phrase, soundPreset, 3);
    }

    public static synchronized void startPreviewSound(Context context, String uriString) {
        if (activeMediaPlayer != null) {
            try {
                if (activeMediaPlayer.isPlaying()) return;
            } catch (Exception ignored) {
                // ignore
            }
        }
        stopPreviewSound();
        MediaPlayer mp = null;
        try {
            Uri targetUri = (uriString != null && !uriString.isEmpty())
                    ? Uri.parse(uriString)
                    : RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
            if (targetUri == null) {
                targetUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
            }
            if (targetUri == null) return;
            mp = new MediaPlayer();
            mp.setAudioAttributes(
                    new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_ALARM)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                            .build()
            );
            mp.setDataSource(context, targetUri);
            mp.setLooping(true);
            mp.prepare();
            mp.start();
            previewMediaPlayer = mp;
            mp = null;
        } catch (Exception ignored) {
            if (mp != null) {
                try {
                    mp.release();
                } catch (Exception ignored2) {
                    // ignore
                }
            }
        }
    }

    public static synchronized void stopPreviewSound() {
        try {
            if (previewMediaPlayer != null) {
                if (previewMediaPlayer.isPlaying()) {
                    previewMediaPlayer.stop();
                }
                previewMediaPlayer.release();
                previewMediaPlayer = null;
            }
        } catch (Exception ignored) {
            previewMediaPlayer = null;
        }
    }

    private static synchronized void startNativeRingtoneAndVibration(Context context, String soundPreset) {
        stopPreviewSound();
        stopNativeAlarm(context);
        alarmCurrentlyRinging = true;
        boolean startedCustom = false;
        MediaPlayer mp = null;
        try {
            Uri targetUri = null;
            if (soundPreset != null && (soundPreset.startsWith("content://") || soundPreset.startsWith("file://") || soundPreset.startsWith("android.resource://"))) {
                targetUri = Uri.parse(soundPreset);
            } else if (soundPreset != null && !soundPreset.isEmpty()) {
                // Mapeia presets do app para os 4 sons reais embutidos em res/raw/ (paridade total com iOS)
                String presetLower = soundPreset.toLowerCase(java.util.Locale.ROOT);
                String rawName;
                if (presetLower.contains("sirene") || presetLower.contains("urgente") || presetLower.contains("alerta") || presetLower.contains("militar") || presetLower.contains("metal") || presetLower.contains("navio")) {
                    rawName = "alarm_siren";
                } else if (presetLower.contains("pulso") || presetLower.contains("energia") || presetLower.contains("batida") || presetLower.contains("foco") || presetLower.contains("turbo") || presetLower.contains("laser")) {
                    rawName = "alarm_pulse";
                } else if (presetLower.contains("zen") || presetLower.contains("brisa") || presetLower.contains("suave") || presetLower.contains("harpa") || presetLower.contains("flauta") || presetLower.contains("cristal")) {
                    rawName = "alarm_zen";
                } else {
                    rawName = "alarm_aurora";
                }
                int resId = context.getResources().getIdentifier(rawName, "raw", context.getPackageName());
                if (resId != 0) {
                    targetUri = Uri.parse("android.resource://" + context.getPackageName() + "/" + resId);
                }
            }
            if (targetUri == null) {
                targetUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
            }
            if (targetUri == null) {
                targetUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_RINGTONE);
            }
            if (targetUri != null) {
                mp = new MediaPlayer();
                mp.setAudioAttributes(
                        new AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_ALARM)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                                .build()
                );
                mp.setDataSource(context, targetUri);
                mp.setLooping(true);
                mp.prepare();
                mp.start();
                activeMediaPlayer = mp;
                mp = null;
                startedCustom = true;
            }
        } catch (Exception ignored) {
            startedCustom = false;
            if (mp != null) {
                try {
                    mp.release();
                } catch (Exception ignored2) {
                    // ignore
                }
            }
        }

        if (!startedCustom) {
            try {
                Uri alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM);
                if (alarmUri == null) {
                    alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
                }
                if (alarmUri != null) {
                    Ringtone ringtone = RingtoneManager.getRingtone(context, alarmUri);
                    if (ringtone != null) {
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                            ringtone.setAudioAttributes(
                                    new AudioAttributes.Builder()
                                            .setUsage(AudioAttributes.USAGE_ALARM)
                                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                                            .build()
                            );
                        }
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                            ringtone.setLooping(true);
                        }
                        ringtone.play();
                        activeRingtone = ringtone;
                    }
                }
            } catch (Exception ignored) {
                // ignore ringtone errors
            }
        }

        try {
            Vibrator vibrator = (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
            if (vibrator != null && vibrator.hasVibrator()) {
                long[] pattern = new long[]{0, 600, 300, 600, 300};
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    vibrator.vibrate(VibrationEffect.createWaveform(pattern, 0));
                } else {
                    @SuppressWarnings("deprecation")
                    int repeat = 0;
                    vibrator.vibrate(pattern, repeat);
                }
                activeVibrator = vibrator;
            }
        } catch (Exception ignored) {
            // ignore vibration errors
        }
    }

    public static synchronized void stopNativeAlarm(Context context) {
        alarmCurrentlyRinging = false;
        stopPreviewSound();
        try {
            Intent stopServiceIntent = new Intent(context, RupturaAlarmService.class);
            context.stopService(stopServiceIntent);
        } catch (Exception ignored) {
            // ignore
        }
        try {
            if (activeMediaPlayer != null) {
                if (activeMediaPlayer.isPlaying()) {
                    activeMediaPlayer.stop();
                }
                activeMediaPlayer.release();
                activeMediaPlayer = null;
            }
        } catch (Exception ignored) {
            activeMediaPlayer = null;
        }
        try {
            if (activeRingtone != null) {
                if (activeRingtone.isPlaying()) {
                    activeRingtone.stop();
                }
                activeRingtone = null;
            }
        } catch (Exception ignored) {
            activeRingtone = null;
        }
        try {
            if (activeVibrator != null) {
                activeVibrator.cancel();
                activeVibrator = null;
            }
        } catch (Exception ignored) {
            activeVibrator = null;
        }
        try {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.cancel(ALARM_NOTIFICATION_ID);
            }
        } catch (Exception ignored) {
            // ignore
        }
    }
}
