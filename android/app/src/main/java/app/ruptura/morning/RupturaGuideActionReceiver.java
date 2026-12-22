package app.ruptura.morning;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Recebe cliques nos botões ("Concluir", "Não farei", "Parar") da notificação fixa
 * do Guia Matinal / Diário e repassa para o app sem precisar abrir a tela.
 */
public class RupturaGuideActionReceiver extends BroadcastReceiver {
    public static final String ACTION_GUIDE_BUTTON = "app.ruptura.morning.ACTION_GUIDE_BUTTON";
    public static final String EXTRA_ACTION = "action";
    public static final String EXTRA_TASK_ID = "taskId";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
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
