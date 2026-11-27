package app.ruptura.morning;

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

public class RupturaAlarmReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "ruptura_alarm_channel_v2";
    public static final int ALARM_NOTIFICATION_ID = 9901;

    private static Ringtone activeRingtone = null;
    private static MediaPlayer activeMediaPlayer = null;
    private static MediaPlayer previewMediaPlayer = null;
    private static Vibrator activeVibrator = null;

    @Override
    public void onReceive(Context context, Intent intent) {
        String alarmId = intent.getStringExtra(RupturaAlarmScheduler.EXTRA_ALARM_ID);
        String label = intent.getStringExtra(RupturaAlarmScheduler.EXTRA_ALARM_LABEL);
        String phrase = intent.getStringExtra(RupturaAlarmScheduler.EXTRA_ALARM_PHRASE);
        String soundPreset = intent.getStringExtra(RupturaAlarmScheduler.EXTRA_ALARM_SOUND);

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

        // 3) Prepara FullScreenIntent para abrir o Ruptura por cima de qualquer app/tela bloqueada
        Intent fullScreenIntent = new Intent(context, MainActivity.class);
        fullScreenIntent.putExtra(RupturaAlarmScheduler.EXTRA_ALARM_ID, alarmId);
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

        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel channel = new NotificationChannel(
                        CHANNEL_ID,
                        "Alarme Ruptura (Tela Cheia)",
                        NotificationManager.IMPORTANCE_HIGH
                );
                channel.setDescription("Dispara o despertador anti-sabotagem em tela cheia acordando o celular.");
                channel.setBypassDnd(true);
                channel.setLockscreenVisibility(NotificationCompat.VISIBILITY_PUBLIC);
                // Som e vibração são controlados exclusivamente pelo MediaPlayer + Vibrator (evita áudio duplo)
                channel.enableVibration(false);
                channel.setSound(null, null);
                nm.createNotificationChannel(channel);
            }

            NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                    .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                    .setContentTitle("⏰ " + label)
                    .setContentText(phrase)
                    .setPriority(NotificationCompat.PRIORITY_MAX)
                    .setCategory(NotificationCompat.CATEGORY_ALARM)
                    .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                    .setOngoing(true)
                    .setAutoCancel(false)
                    .setContentIntent(fullScreenPi)
                    .setFullScreenIntent(fullScreenPi, true);

            try {
                nm.notify(ALARM_NOTIFICATION_ID, builder.build());
            } catch (Exception ignored) {
                // ignore notification permission errors so alarm still reschedules
            }
        }

        // Se o usuário concedeu permissão de sobreposição (SYSTEM_ALERT_WINDOW), abre a Activity direto
        try {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M
                    || android.provider.Settings.canDrawOverlays(context)) {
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
        boolean startedCustom = false;
        MediaPlayer mp = null;
        try {
            Uri targetUri = null;
            if (soundPreset != null && (soundPreset.startsWith("content://") || soundPreset.startsWith("file://") || soundPreset.startsWith("android.resource://"))) {
                targetUri = Uri.parse(soundPreset);
            } else if (soundPreset != null && !soundPreset.isEmpty()) {
                // Mapeia presets do app para os 4 sons reais embound em res/raw/
                String rawName = null;
                if (soundPreset.contains("sirene") || soundPreset.contains("urgente") || soundPreset.contains("alerta") || soundPreset.contains("militar")) {
                    rawName = "alarm_siren";
                } else if (soundPreset.contains("pulso") || soundPreset.contains("energia") || soundPreset.contains("batida") || soundPreset.contains("foco")) {
                    rawName = "alarm_pulse";
                } else if (soundPreset.contains("zen") || soundPreset.contains("brisa") || soundPreset.contains("suave") || soundPreset.contains("harpa") || soundPreset.contains("flauta")) {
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
        stopPreviewSound();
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
