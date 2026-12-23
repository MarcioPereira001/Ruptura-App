package app.ruptura.morning;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

/**
 * Recebe cliques nos botões ("Concluir", "Não farei", "Parar") da notificação fixa
 * do Guia Matinal / Diário e repassa para o app sem precisar abrir a tela.
 * Também trata ACTION_GUIDE_REPOST (deleteIntent no Android 14+) para bloquear descarte durante Play.
 */
public class RupturaGuideActionReceiver extends BroadcastReceiver {
    public static final String ACTION_GUIDE_BUTTON = "app.ruptura.morning.ACTION_GUIDE_BUTTON";
    public static final String ACTION_GUIDE_REPOST = "app.ruptura.morning.ACTION_GUIDE_REPOST";
    public static final String EXTRA_ACTION = "action";
    public static final String EXTRA_TASK_ID = "taskId";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;

        if (ACTION_GUIDE_REPOST.equals(intent.getAction())) {
            if (RupturaGuideForegroundService.isGuideActivelyPlaying) {
                Intent repostIntent = new Intent(context, RupturaGuideForegroundService.class);
                repostIntent.setAction(RupturaGuideForegroundService.ACTION_REPOST);
                try {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        context.startForegroundService(repostIntent);
                    } else {
                        context.startService(repostIntent);
                    }
                } catch (Exception ignored) {
                    // ignore
                }
            }
            return;
        }

        String action = intent.getStringExtra(EXTRA_ACTION);
        String taskId = intent.getStringExtra(EXTRA_TASK_ID);
        if (action == null || action.isEmpty()) return;

        if ("stop".equals(action)) {
            Intent stopIntent = new Intent(context, RupturaGuideForegroundService.class);
            stopIntent.setAction(RupturaGuideForegroundService.ACTION_STOP);
            try {
                context.startService(stopIntent);
            } catch (Exception ignored) {
                context.stopService(stopIntent);
            }
        }

        MainActivity.dispatchGuideNotificationAction(action, taskId != null ? taskId : "");
    }
}
