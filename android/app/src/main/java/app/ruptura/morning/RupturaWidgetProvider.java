package app.ruptura.morning;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;

public class RupturaWidgetProvider extends AppWidgetProvider {
    public static final String WIDGET_PREFS = "ruptura_home_widget_v1";
    public static final String KEY_STREAK = "streak";
    public static final String KEY_NEXT_ALARM = "next_alarm";
    public static final String KEY_USER_NAME = "user_name";
    public static final String EXTRA_OPEN_RUNNER = "ruptura_open_runner";

    public static void saveAndRefresh(Context context, int streak, String nextAlarm, String userName) {
        SharedPreferences prefs = context.getSharedPreferences(WIDGET_PREFS, Context.MODE_PRIVATE);
        prefs.edit()
                .putInt(KEY_STREAK, Math.max(0, streak))
                .putString(KEY_NEXT_ALARM, nextAlarm != null && !nextAlarm.isEmpty() ? nextAlarm : "--:--")
                .putString(KEY_USER_NAME, userName != null && !userName.isEmpty() ? userName : "Ruptura")
                .apply();

        AppWidgetManager mgr = AppWidgetManager.getInstance(context);
        ComponentName cn = new ComponentName(context, RupturaWidgetProvider.class);
        int[] ids = mgr.getAppWidgetIds(cn);
        if (ids != null && ids.length > 0) {
            for (int id : ids) {
                updateSingleWidget(context, mgr, id);
            }
        }
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateSingleWidget(context, appWidgetManager, appWidgetId);
        }
    }

    private static void updateSingleWidget(Context context, AppWidgetManager mgr, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(WIDGET_PREFS, Context.MODE_PRIVATE);
        int streak = prefs.getInt(KEY_STREAK, 0);
        String nextAlarm = prefs.getString(KEY_NEXT_ALARM, "--:--");
        String userName = prefs.getString(KEY_USER_NAME, "Ruptura");

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.ruptura_home_widget);
        views.setTextViewText(R.id.widget_title, "🌅 " + userName);
        views.setTextViewText(R.id.widget_streak, "🔥 " + streak + (streak == 1 ? " dia" : " dias"));
        views.setTextViewText(R.id.widget_alarm, "⏰ " + nextAlarm);

        Intent openRunnerIntent = new Intent(context, MainActivity.class);
        openRunnerIntent.putExtra(EXTRA_OPEN_RUNNER, true);
        openRunnerIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent runnerPi = PendingIntent.getActivity(
                context,
                9944100,
                openRunnerIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_btn_guide, runnerPi);

        Intent openAppIntent = new Intent(context, MainActivity.class);
        openAppIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent appPi = PendingIntent.getActivity(
                context,
                9944101,
                openAppIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        views.setOnClickPendingIntent(R.id.widget_root, appPi);

        mgr.updateAppWidget(appWidgetId, views);
    }
}
