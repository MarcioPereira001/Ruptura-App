package app.ruptura.morning;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;

/**
 * Foreground Service dedicado e 100% isolado para a notificação fixa do Guia Matinal / Diário.
 * - Canal prioritário SILENCIOSO (nunca emite som do sistema nas atualizações do cronômetro).
 * - Notificação realmente fixa (ongoing + NO_CLEAR) e sempre expandida (BigTextStyle + botões + progresso).
 * - Cronômetro nativo de 1s para manter o tempo correndo mesmo com app minimizado ou tela desligada.
 * - Auto-fechamento após 10 minutos pausado sem retomar.
 * - Mantém PARTIAL_WAKE_LOCK e sinaliza MainActivity.keepWebViewAudioAlive para o áudio do YouTube continuar em 2º plano.
 */
public class RupturaGuideForegroundService extends Service {
    public static final String CHANNEL_ID = "ruptura_guide_live_fgs_v3";
    public static final String NOTIFICATION_GROUP_KEY = "ruptura_guide_live_isolated";
    public static final int NOTIFICATION_ID = 880100;
    private static final long PAUSED_AUTO_CLOSE_MS = 10L * 60L * 1000L; // 10 minutos

    public static final String ACTION_UPDATE = "app.ruptura.morning.GUIDE_FGS_UPDATE";
    public static final String ACTION_REPOST = "app.ruptura.morning.GUIDE_FGS_REPOST";
    public static final String ACTION_STOP = "app.ruptura.morning.GUIDE_FGS_STOP";

    /** True exclusivamente enquanto um Guia (Matinal ou Diário) estiver aberto e em Play. */
    public static volatile boolean isGuideActivelyPlaying = false;

    public static final String EXTRA_GUIDE_SCOPE = "guideScope";
    public static final String EXTRA_TASK_ID = "taskId";
    public static final String EXTRA_TASK_TITLE = "taskTitle";
    public static final String EXTRA_TASK_FORMAT = "taskFormat";
    public static final String EXTRA_STEP_INDEX = "stepIndex";
    public static final String EXTRA_TOTAL_STEPS = "totalSteps";
    public static final String EXTRA_SECONDS_LEFT = "secondsLeft";
    public static final String EXTRA_TOTAL_SECONDS = "totalSeconds";
    public static final String EXTRA_RUNNING = "running";
    public static final String EXTRA_IS_YOUTUBE_AUDIO = "isYoutubeAudio";

    private final Handler handler = new Handler(Looper.getMainLooper());
    private PowerManager.WakeLock wakeLock;
    private AudioManager audioManager;
    private AudioFocusRequest audioFocusRequest;
    private final AudioManager.OnAudioFocusChangeListener audioFocusChangeListener = focusChange -> {
        // Mantém o foco de mídia sem pausar o guia em interrupções transitórias
    };

    private String guideScope = "morning";
    private String taskId = "";
    private String taskTitle = "Guia Matinal";
    private String taskFormat = "standard";
    private int stepIndex = 0;
    private int totalSteps = 1;
    private int secondsLeft = 60;
    private int totalSeconds = 60;
    private boolean running = false;
    private boolean isYoutubeAudio = false;
    private long pausedSinceMs = 0L;

    private final Runnable tickRunnable = new Runnable() {
        @Override
        public void run() {
            if (!running) return;
            if (secondsLeft > 0) {
                secondsLeft -= 1;
            }
            if (secondsLeft <= 0) {
                running = false;
                isGuideActivelyPlaying = false;
                MainActivity.keepWebViewAudioAlive = false;
                abandonMediaAudioFocus();
                releasePartialWakeLock();
                pausedSinceMs = System.currentTimeMillis();
                updateNotification();
                handler.removeCallbacks(pausedAutoCloseRunnable);
                handler.postDelayed(pausedAutoCloseRunnable, PAUSED_AUTO_CLOSE_MS);
                return;
            }
            updateNotification();
            handler.postDelayed(this, 1000L);
        }
    };

    private final Runnable pausedAutoCloseRunnable = this::stopSelfCleanly;

    public static void ensureNotificationChannel(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Guia Matinal & Diário (Fixo ao Vivo)",
                    NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("Notificação fixa e prioritária com cronômetro em tempo real e controles enquanto o Guia estiver aberto.");
            // 100% silenciosa no canal para NUNCA tocar som de notificação do sistema a cada segundo
            channel.setSound(null, null);
            channel.enableVibration(false);
            channel.enableLights(false);
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            channel.setShowBadge(false);
            nm.createNotificationChannel(channel);
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        ensureNotificationChannel(this);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || ACTION_STOP.equals(intent.getAction())) {
            stopSelfCleanly();
            return START_NOT_STICKY;
        }

        // Android 14+ permite arrastar notificações FGS: se o usuário tentou fechar com o guia em Play, republica imediatamente
        if (ACTION_REPOST.equals(intent.getAction())) {
            if (!running) {
                return START_NOT_STICKY;
            }
            handler.postDelayed(() -> {
                if (!running) return;
                Notification repostNotif = buildNotification();
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                        startForeground(NOTIFICATION_ID, repostNotif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
                    } else {
                        startForeground(NOTIFICATION_ID, repostNotif);
                    }
                } catch (Exception ignored) {
                    // fallback abaixo
                }
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) nm.notify(NOTIFICATION_ID, repostNotif);
            }, 150L);
            return START_NOT_STICKY;
        }

        guideScope = nonNull(intent.getStringExtra(EXTRA_GUIDE_SCOPE), "morning");
        taskId = nonNull(intent.getStringExtra(EXTRA_TASK_ID), "");
        taskTitle = nonNull(intent.getStringExtra(EXTRA_TASK_TITLE), "Prática Guiada");
        taskFormat = nonNull(intent.getStringExtra(EXTRA_TASK_FORMAT), "standard");
        stepIndex = Math.max(0, intent.getIntExtra(EXTRA_STEP_INDEX, 0));
        totalSteps = Math.max(1, intent.getIntExtra(EXTRA_TOTAL_STEPS, 1));
        secondsLeft = Math.max(0, intent.getIntExtra(EXTRA_SECONDS_LEFT, 60));
        totalSeconds = Math.max(1, intent.getIntExtra(EXTRA_TOTAL_SECONDS, 60));
        running = intent.getBooleanExtra(EXTRA_RUNNING, false);
        isYoutubeAudio = intent.getBooleanExtra(EXTRA_IS_YOUTUBE_AUDIO, false);

        isGuideActivelyPlaying = running;
        MainActivity.keepWebViewAudioAlive = running;

        handler.removeCallbacks(tickRunnable);
        handler.removeCallbacks(pausedAutoCloseRunnable);

        if (running) {
            pausedSinceMs = 0L;
            // Requisita AudioFocus APENAS em etapas com vídeo/áudio YouTube para nunca pausar Spotify/música externa em outras tarefas
            if (isYoutubeAudio) {
                requestMediaAudioFocus();
            } else {
                abandonMediaAudioFocus();
            }
            acquirePartialWakeLock();
            handler.postDelayed(tickRunnable, 1000L);
        } else {
            abandonMediaAudioFocus();
            releasePartialWakeLock();
            if (pausedSinceMs == 0L) {
                pausedSinceMs = System.currentTimeMillis();
            }
            long remainingMs = PAUSED_AUTO_CLOSE_MS - (System.currentTimeMillis() - pausedSinceMs);
            if (remainingMs <= 0L) {
                stopSelfCleanly();
                return START_NOT_STICKY;
            }
            handler.postDelayed(pausedAutoCloseRunnable, remainingMs);
        }

        Notification notif = buildNotification();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(NOTIFICATION_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            } else {
                startForeground(NOTIFICATION_ID, notif);
            }
            // No Android 14+, força notify() explícito ao dar Play para garantir reexibição mesmo se dispensada enquanto pausada
            if (running) {
                NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm != null) nm.notify(NOTIFICATION_ID, notif);
            }
        } catch (Exception e) {
            // Se FGS for bloqueado pelo SO em Android 14+, limpa recursos e encerra sem vazar WakeLock/Service
            isGuideActivelyPlaying = false;
            MainActivity.keepWebViewAudioAlive = false;
            handler.removeCallbacks(tickRunnable);
            handler.removeCallbacks(pausedAutoCloseRunnable);
            abandonMediaAudioFocus();
            releasePartialWakeLock();
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NOTIFICATION_ID, notif);
            stopSelf();
        }

        return START_NOT_STICKY;
    }

    private void updateNotification() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            nm.notify(NOTIFICATION_ID, buildNotification());
        }
    }

    private Notification buildNotification() {
        String timerStr = formatMMSS(secondsLeft);
        String guideLabel = "daily".equals(guideScope) ? "Guia Diário" : "Guia Matinal";
        String statusLine = running
                ? (isYoutubeAudio
                    ? "🎧 Modo Som YouTube ativo (tocando em 2º plano)"
                    : "▶ Em andamento · cronômetro ao vivo")
                : "⏸ Pausado · fecha automaticamente em 10 min se não retomar";

        String title = "⏱ " + timerStr + " · " + taskTitle;
        String shortBody = guideLabel + " (" + (stepIndex + 1) + "/" + totalSteps + ") · " + statusLine;
        String expandedBody = guideLabel + " · Etapa " + (stepIndex + 1) + " de " + totalSteps + "\n" + statusLine;

        Intent openIntent = new Intent(this, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT |
                (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent contentPi = PendingIntent.getActivity(this, 880101, openIntent, piFlags);

        PendingIntent completePi = buildActionPendingIntent("complete", 880102);
        PendingIntent skipPi = buildActionPendingIntent("skip", 880103);
        PendingIntent stopPi = buildActionPendingIntent("stop", 880104);

        Intent repostIntent = new Intent(this, RupturaGuideActionReceiver.class);
        repostIntent.setAction(RupturaGuideActionReceiver.ACTION_GUIDE_REPOST);
        PendingIntent repostPi = PendingIntent.getBroadcast(this, 880105, repostIntent, piFlags);

        int elapsed = Math.max(0, Math.min(totalSeconds, totalSeconds - secondsLeft));

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle(title)
                .setContentText(shortBody)
                .setStyle(new NotificationCompat.BigTextStyle()
                        .setBigContentTitle(title)
                        .bigText(expandedBody))
                .setProgress(totalSeconds, elapsed, false)
                .setOngoing(true)
                .setAutoCancel(false)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setShowWhen(false)
                .setGroup(NOTIFICATION_GROUP_KEY)
                .setGroupSummary(false)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_PROGRESS)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
                .setContentIntent(contentPi)
                .addAction(0, "✅ Concluir", completePi)
                .addAction(0, "⏭ Não farei", skipPi)
                .addAction(0, "⏹ Parar", stopPi);

        // Enquanto o Guia estiver em Play, qualquer tentativa de arrastar/fechar a notificação (Android 14+) a republica imediatamente
        if (running) {
            builder.setDeleteIntent(repostPi);
        }

        Notification notif = builder.build();
        notif.flags |= Notification.FLAG_ONGOING_EVENT | Notification.FLAG_NO_CLEAR;
        return notif;
    }

    private PendingIntent buildActionPendingIntent(String actionName, int reqCode) {
        Intent intent = new Intent(this, RupturaGuideActionReceiver.class);
        intent.setAction(RupturaGuideActionReceiver.ACTION_GUIDE_BUTTON);
        intent.putExtra(RupturaGuideActionReceiver.EXTRA_ACTION, actionName);
        intent.putExtra(RupturaGuideActionReceiver.EXTRA_TASK_ID, taskId);
        int piFlags = PendingIntent.FLAG_UPDATE_CURRENT |
                (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M ? PendingIntent.FLAG_IMMUTABLE : 0);
        return PendingIntent.getBroadcast(this, reqCode, intent, piFlags);
    }

    private void requestMediaAudioFocus() {
        try {
            if (audioManager == null) {
                audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
            }
            if (audioManager == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (audioFocusRequest == null) {
                    AudioAttributes attrs = new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                            .build();
                    audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
                            .setAudioAttributes(attrs)
                            .setAcceptsDelayedFocusGain(true)
                            .setWillPauseWhenDucked(false)
                            .setOnAudioFocusChangeListener(audioFocusChangeListener)
                            .build();
                }
                audioManager.requestAudioFocus(audioFocusRequest);
            } else {
                @SuppressWarnings("deprecation")
                int ignored = audioManager.requestAudioFocus(
                        audioFocusChangeListener,
                        AudioManager.STREAM_MUSIC,
                        AudioManager.AUDIOFOCUS_GAIN
                );
            }
        } catch (Exception ignored) {
            // ignore
        }
    }

    private void abandonMediaAudioFocus() {
        try {
            if (audioManager == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (audioFocusRequest != null) {
                    audioManager.abandonAudioFocusRequest(audioFocusRequest);
                }
            } else {
                @SuppressWarnings("deprecation")
                int ignored = audioManager.abandonAudioFocus(audioFocusChangeListener);
            }
        } catch (Exception ignored) {
            // ignore
        }
    }

    private void acquirePartialWakeLock() {
        try {
            if (wakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Ruptura::GuideAudioWakeLock");
                    wakeLock.setReferenceCounted(false);
                }
            }
            if (wakeLock != null && !wakeLock.isHeld()) {
                // Limite máximo de segurança de 2h por etapa
                wakeLock.acquire(2L * 60L * 60L * 1000L);
            }
        } catch (Exception ignored) {
            // ignore
        }
    }

    private void releasePartialWakeLock() {
        try {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {
            // ignore
        }
    }

    private void stopSelfCleanly() {
        running = false;
        isGuideActivelyPlaying = false;
        MainActivity.keepWebViewAudioAlive = false;
        handler.removeCallbacks(tickRunnable);
        handler.removeCallbacks(pausedAutoCloseRunnable);
        abandonMediaAudioFocus();
        releasePartialWakeLock();
        try {
            stopForeground(STOP_FOREGROUND_REMOVE);
        } catch (Exception ignored) {
            // ignore
        }
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(NOTIFICATION_ID);
        stopSelf();
    }

    @Override
    public void onDestroy() {
        running = false;
        isGuideActivelyPlaying = false;
        MainActivity.keepWebViewAudioAlive = false;
        handler.removeCallbacks(tickRunnable);
        handler.removeCallbacks(pausedAutoCloseRunnable);
        abandonMediaAudioFocus();
        releasePartialWakeLock();
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    private static String formatMMSS(int sec) {
        int safe = Math.max(0, sec);
        int m = safe / 60;
        int s = safe % 60;
        return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
    }

    private static String nonNull(String val, String fallback) {
        return val != null && !val.isEmpty() ? val : fallback;
    }
}
