package app.ruptura.morning;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

public final class RupturaAlarmScheduler {
    public static final String PREFS_NAME = "ruptura_native_alarms_v1";
    public static final String KEY_ALARMS_JSON = "alarms_json";
    public static final String KEY_SCHEDULED_CODES = "scheduled_codes_json";
    public static final String EXTRA_ALARM_ID = "ruptura_alarm_id";
    public static final String EXTRA_ALARM_LABEL = "ruptura_alarm_label";
    public static final String EXTRA_ALARM_PHRASE = "ruptura_alarm_phrase";
    public static final String EXTRA_ALARM_TIME = "ruptura_alarm_time";
    public static final String EXTRA_ALARM_SOUND = "ruptura_alarm_sound";
    private static final int SNOOZE_REQ_CODE = 9900001;
    private static final int PRE_NOTIFY_OFFSET = 250000;
    private static final long TWELVE_HOURS_MS = 12L * 60L * 60L * 1000L;

    private RupturaAlarmScheduler() {}

    public static boolean scheduleSnooze(
            Context context,
            String alarmId,
            String label,
            String angryPhrase,
            String soundPreset,
            int delayMinutes
    ) {
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return false;

        int safeMinutes = Math.max(1, Math.min(60, delayMinutes));
        long triggerAtMillis = System.currentTimeMillis() + (safeMinutes * 60_000L);

        Intent intent = new Intent(context, RupturaAlarmReceiver.class);
        intent.putExtra(EXTRA_ALARM_ID, alarmId != null ? alarmId : "snooze");
        intent.putExtra(EXTRA_ALARM_LABEL, label != null ? label : "Alarme Ruptura");
        intent.putExtra(EXTRA_ALARM_PHRASE, angryPhrase != null ? angryPhrase : "Levanta agora e vença a sabotagem!");
        intent.putExtra(EXTRA_ALARM_SOUND, soundPreset != null && !soundPreset.isEmpty() ? soundPreset : "alvorada_epica");

        PendingIntent operation = PendingIntent.getBroadcast(
                context,
                SNOOZE_REQ_CODE,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Intent showIntent = new Intent(context, MainActivity.class);
        showIntent.putExtra(EXTRA_ALARM_ID, alarmId != null ? alarmId : "snooze");
        showIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent showPi = PendingIntent.getActivity(
                context,
                SNOOZE_REQ_CODE + 1,
                showIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        try {
            boolean canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S
                    || alarmManager.canScheduleExactAlarms();
            if (canExact) {
                AlarmManager.AlarmClockInfo clockInfo =
                        new AlarmManager.AlarmClockInfo(triggerAtMillis, showPi);
                alarmManager.setAlarmClock(clockInfo, operation);
            } else {
                alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, operation);
            }
            return true;
        } catch (SecurityException ignored) {
            alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, operation);
            return true;
        } catch (Exception ignored) {
            return false;
        }
    }

    public static void cancelSnooze(Context context) {
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return;
        try {
            Intent intent = new Intent(context, RupturaAlarmReceiver.class);
            PendingIntent operation = PendingIntent.getBroadcast(
                    context,
                    SNOOZE_REQ_CODE,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            alarmManager.cancel(operation);
        } catch (Exception ignored) {
            // ignore
        }
    }

    private static SharedPreferences getAlarmSharedPreferences(Context context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            Context dpContext = context.isDeviceProtectedStorage()
                    ? context
                    : context.createDeviceProtectedStorageContext();
            try {
                if (!context.isDeviceProtectedStorage()) {
                    dpContext.moveSharedPreferencesFrom(context, PREFS_NAME);
                }
            } catch (Exception ignored) {
                // Ignora se ainda bloqueado durante Direct Boot
            }
            return dpContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        }
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static int saveAndScheduleAll(Context context, JSONArray alarmsArray) {
        SharedPreferences prefs = getAlarmSharedPreferences(context);
        cancelPreviouslyScheduled(context, prefs);

        prefs.edit().putString(KEY_ALARMS_JSON, alarmsArray.toString()).apply();
        int count = scheduleFromJsonArray(context, prefs, alarmsArray);
        if (count == 0) {
            cancelSnooze(context);
        }
        return count;
    }

    public static int rescheduleAllFromStorage(Context context) {
        try {
            SharedPreferences prefs = getAlarmSharedPreferences(context);
            String raw = prefs.getString(KEY_ALARMS_JSON, "[]");
            JSONArray arr = new JSONArray(raw);
            cancelPreviouslyScheduled(context, prefs);
            return scheduleFromJsonArray(context, prefs, arr);
        } catch (Exception ignored) {
            return 0;
        }
    }

    private static void cancelPreviouslyScheduled(Context context, SharedPreferences prefs) {
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return;
        String rawCodes = prefs.getString(KEY_SCHEDULED_CODES, "[]");
        try {
            JSONArray codes = new JSONArray(rawCodes);
            for (int i = 0; i < codes.length(); i++) {
                int reqCode = codes.optInt(i, -1);
                if (reqCode < 0) continue;
                Intent intent = new Intent(context, RupturaAlarmReceiver.class);
                PendingIntent pi = PendingIntent.getBroadcast(
                        context,
                        reqCode,
                        intent,
                        PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
                );
                if (pi != null) {
                    alarmManager.cancel(pi);
                    pi.cancel();
                }

                Intent preIntent = new Intent(context, RupturaPreAlarmReceiver.class);
                PendingIntent prePi = PendingIntent.getBroadcast(
                        context,
                        reqCode + PRE_NOTIFY_OFFSET,
                        preIntent,
                        PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
                );
                if (prePi != null) {
                    alarmManager.cancel(prePi);
                    prePi.cancel();
                }
            }
        } catch (Exception ignored) {
            // ignore
        }
    }

    private static int scheduleFromJsonArray(Context context, SharedPreferences prefs, JSONArray alarmsArray) {
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return 0;

        JSONArray newCodes = new JSONArray();
        int scheduledCount = 0;

        for (int i = 0; i < alarmsArray.length(); i++) {
            JSONObject alarm = alarmsArray.optJSONObject(i);
            if (alarm == null || !alarm.optBoolean("enabled", false)) continue;

            String id = alarm.optString("id", "");
            String label = alarm.optString("label", "Alarme Ruptura");
            String time = alarm.optString("time", "06:00");
            String sound = alarm.optString("sound", "alvorada_epica");
            String angryPhrase = alarm.optString("angryPhrase", "Levanta agora e vença a sabotagem!");
            JSONArray days = alarm.optJSONArray("daysOfWeek");
            if (id.isEmpty() || days == null || days.length() == 0) continue;

            String[] parts = time.split(":");
            if (parts.length != 2) continue;
            int hour;
            int minute;
            try {
                hour = Integer.parseInt(parts[0]);
                minute = Integer.parseInt(parts[1]);
            } catch (NumberFormatException ignored) {
                continue;
            }

            for (int d = 0; d < days.length(); d++) {
                int jsDay = days.optInt(d, -1); // 0=Dom..6=Sáb
                if (jsDay < 0 || jsDay > 6) continue;
                int calDay = jsDay + 1; // Calendar.SUNDAY=1..Calendar.SATURDAY=7

                long triggerAtMillis = computeNextTriggerMillis(calDay, hour, minute);
                int reqCode = (((id + ":" + jsDay).hashCode() & 0x0FFFFFFF) % 100000) + 1000;

                Intent intent = new Intent(context, RupturaAlarmReceiver.class);
                intent.putExtra(EXTRA_ALARM_ID, id);
                intent.putExtra(EXTRA_ALARM_LABEL, label);
                intent.putExtra(EXTRA_ALARM_PHRASE, angryPhrase);
                intent.putExtra(EXTRA_ALARM_TIME, time);
                intent.putExtra(EXTRA_ALARM_SOUND, sound);

                PendingIntent operation = PendingIntent.getBroadcast(
                        context,
                        reqCode,
                        intent,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );

                Intent showIntent = new Intent(context, MainActivity.class);
                showIntent.putExtra(EXTRA_ALARM_ID, id);
                showIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
                PendingIntent showPi = PendingIntent.getActivity(
                        context,
                        reqCode + 500000,
                        showIntent,
                        PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );

                try {
                    boolean canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S
                            || alarmManager.canScheduleExactAlarms();
                    if (canExact) {
                        AlarmManager.AlarmClockInfo clockInfo =
                                new AlarmManager.AlarmClockInfo(triggerAtMillis, showPi);
                        alarmManager.setAlarmClock(clockInfo, operation);
                    } else {
                        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, operation);
                    }
                    newCodes.put(reqCode);
                    scheduledCount++;

                    // Agenda notificação minimalista 12 horas antes do despertador
                    long preTriggerAt = triggerAtMillis - TWELVE_HOURS_MS;
                    if (preTriggerAt > System.currentTimeMillis() + 60_000L) {
                        Intent preIntent = new Intent(context, RupturaPreAlarmReceiver.class);
                        preIntent.putExtra(EXTRA_ALARM_LABEL, label);
                        preIntent.putExtra(EXTRA_ALARM_TIME, time);
                        PendingIntent prePi = PendingIntent.getBroadcast(
                                context,
                                reqCode + PRE_NOTIFY_OFFSET,
                                preIntent,
                                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                        );
                        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, preTriggerAt, prePi);
                    }
                } catch (SecurityException ignored) {
                    alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMillis, operation);
                    newCodes.put(reqCode);
                    scheduledCount++;
                }
            }
        }

        prefs.edit().putString(KEY_SCHEDULED_CODES, newCodes.toString()).apply();
        return scheduledCount;
    }

    private static long computeNextTriggerMillis(int calendarDayOfWeek, int hour, int minute) {
        Calendar now = Calendar.getInstance();
        Calendar target = Calendar.getInstance();
        target.set(Calendar.DAY_OF_WEEK, calendarDayOfWeek);
        target.set(Calendar.HOUR_OF_DAY, hour);
        target.set(Calendar.MINUTE, minute);
        target.set(Calendar.SECOND, 0);
        target.set(Calendar.MILLISECOND, 0);

        // Se já passou (com margem de 5s), agenda para a próxima semana
        if (target.getTimeInMillis() <= now.getTimeInMillis() + 5000L) {
            target.add(Calendar.WEEK_OF_YEAR, 1);
        }
        return target.getTimeInMillis();
    }
}
