package app.ruptura.morning;

import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static String pendingAlarmId = null;

    public static synchronized String consumePendingAlarmId() {
        String value = pendingAlarmId;
        pendingAlarmId = null;
        return value;
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(RupturaAlarmPlugin.class);
        super.onCreate(savedInstanceState);
        enableWakeAndShowWhenLocked();
        captureAlarmIntent(getIntent());

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null) {
                    getBridge().triggerWindowJSEvent("ruptura:hardware-back");
                }
            }
        });
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        enableWakeAndShowWhenLocked();
        captureAlarmIntent(intent);
    }

    private void enableWakeAndShowWhenLocked() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
            KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
            if (km != null) {
                km.requestDismissKeyguard(this, null);
            }
        } else {
            @SuppressWarnings("deprecation")
            int flags = WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                    | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON
                    | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                    | WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD;
            getWindow().addFlags(flags);
        }
    }

    private void captureAlarmIntent(Intent intent) {
        if (intent == null) return;
        String alarmId = intent.getStringExtra(RupturaAlarmScheduler.EXTRA_ALARM_ID);
        if (alarmId != null && !alarmId.isEmpty()) {
            synchronized (MainActivity.class) {
                pendingAlarmId = alarmId;
            }
            if (getBridge() != null) {
                String safeId = alarmId.replace("\\", "\\\\").replace("\"", "\\\"");
                getBridge().triggerWindowJSEvent("ruptura:native-alarm-launch", "{\"alarmId\":\"" + safeId + "\"}");
            }
        }
    }
}
