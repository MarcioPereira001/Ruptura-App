package app.ruptura.morning;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.core.app.NotificationCompat;

public class RupturaPreAlarmReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "ruptura_pre_alarm_12h_v1";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String label = intent.getStringExtra(RupturaAlarmScheduler.EXTRA_ALARM_LABEL);
        String time = intent.getStringExtra(RupturaAlarmScheduler.EXTRA_ALARM_TIME);
        if (label == null || label.isEmpty()) label = "Despertar Matinal";
        if (time == null || time.isEmpty()) time = "06:00";

        NotificationManager nm =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Aviso 12h Antes do Despertador",
                    NotificationManager.IMPORTANCE_DEFAULT
            );
            channel.setDescription("Aviso minimalista 12 horas antes do seu despertador programado.");
            nm.createNotificationChannel(channel);
        }

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(
                context,
                8812000 + Math.abs(time.hashCode() % 1000),
                openIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("⏰ Despertador às " + time)
                .setContentText(label + " · programado para amanhã")
                .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                .setAutoCancel(true)
                .setContentIntent(pi);

        try {
            nm.notify(8812000 + Math.abs((label + time).hashCode() % 900), builder.build());
        } catch (Exception ignored) {
            // ignore notification permission errors
        }
    }
}
