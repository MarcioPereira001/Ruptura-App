package app.ruptura.morning;

import android.app.Notification;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

public class RupturaAlarmService extends Service {
    public static final String ACTION_START_ALARM = "app.ruptura.morning.ACTION_START_ALARM";

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && RupturaAlarmReceiver.ACTION_DISMISS_ALARM.equals(intent.getAction())) {
            RupturaAlarmReceiver.dismissAlarmCompletely(this);
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }

        String alarmId = intent != null ? intent.getStringExtra(RupturaAlarmScheduler.EXTRA_ALARM_ID) : null;
        String label = intent != null ? intent.getStringExtra(RupturaAlarmScheduler.EXTRA_ALARM_LABEL) : "Alarme Ruptura";
        String phrase = intent != null ? intent.getStringExtra(RupturaAlarmScheduler.EXTRA_ALARM_PHRASE) : "Levanta agora e vença a sabotagem!";

        Notification notification = RupturaAlarmReceiver.buildAlarmNotification(this, alarmId, label, phrase);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(
                        RupturaAlarmReceiver.ALARM_NOTIFICATION_ID,
                        notification,
                        ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK
                );
            } else {
                startForeground(RupturaAlarmReceiver.ALARM_NOTIFICATION_ID, notification);
            }
        } catch (Exception ignored) {
            // Fallback seguro caso o SO restrinja foreground service start em background:
            // exibe a notificação diretamente e encerra o Service para evitar ForegroundServiceDidNotStartInTimeException
            try {
                android.app.NotificationManager nm =
                        (android.app.NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                if (nm != null) {
                    nm.notify(RupturaAlarmReceiver.ALARM_NOTIFICATION_ID, notification);
                }
            } catch (Exception ignored2) {
                // ignore
            }
            stopSelf();
        }

        return START_NOT_STICKY;
    }

    private void stopForegroundCompat() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                stopForeground(STOP_FOREGROUND_REMOVE);
            } else {
                @SuppressWarnings("deprecation")
                boolean remove = true;
                stopForeground(remove);
            }
        } catch (Exception ignored) {
            // ignore
        }
    }
}
