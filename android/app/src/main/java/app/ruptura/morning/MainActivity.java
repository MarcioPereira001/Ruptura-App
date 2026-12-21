package app.ruptura.morning;

import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static String pendingAlarmId = null;
    private static boolean pendingOpenRunner = false;

    public static synchronized String consumePendingAlarmId() {
        String value = pendingAlarmId;
        pendingAlarmId = null;
        return value;
    }

    public static synchronized boolean consumePendingOpenRunner() {
        boolean value = pendingOpenRunner;
        pendingOpenRunner = false;
        return value;
    }

    private boolean emergencyBridgeAttached = false;

    private final class OfflineEmergencyBridge {
        @JavascriptInterface
        public boolean isAlarmRinging() {
            return RupturaAlarmReceiver.isAlarmRinging();
        }

        @JavascriptInterface
        public void stopAlarmNow() {
            RupturaAlarmReceiver.dismissAlarmCompletely(getApplicationContext());
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
                runOnUiThread(() -> setShowWhenLocked(false));
            }
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(RupturaAlarmPlugin.class);
        super.onCreate(savedInstanceState);
        captureAlarmIntent(getIntent());
        hideNativeWebViewScrollbars();

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    String currentUrl = getBridge().getWebView().getUrl();
                    if (currentUrl != null && currentUrl.contains("offline.html")) {
                        if (RupturaAlarmReceiver.isAlarmRinging()) {
                            RupturaAlarmReceiver.dismissAlarmCompletely(getApplicationContext());
                        }
                        finish();
                        return;
                    }
                    getBridge().triggerWindowJSEvent("ruptura:hardware-back");
                } else {
                    if (RupturaAlarmReceiver.isAlarmRinging()) {
                        RupturaAlarmReceiver.dismissAlarmCompletely(getApplicationContext());
                    }
                    finish();
                }
            }
        });
    }

    @Override
    public void onStart() {
        super.onStart();
        hideNativeWebViewScrollbars();
    }

    private void hideNativeWebViewScrollbars() {
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                WebView webView = getBridge().getWebView();
                webView.setVerticalScrollBarEnabled(false);
                webView.setHorizontalScrollBarEnabled(false);
                webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
                webView.getSettings().setMediaPlaybackRequiresUserGesture(false);
                if (!emergencyBridgeAttached) {
                    webView.addJavascriptInterface(new OfflineEmergencyBridge(), "RupturaOfflineEmergency");
                    emergencyBridgeAttached = true;
                }
            }
        } catch (Exception ignored) {
            // ignore
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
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
        if (intent.getBooleanExtra(RupturaWidgetProvider.EXTRA_OPEN_RUNNER, false)) {
            synchronized (MainActivity.class) {
                pendingOpenRunner = true;
            }
            if (getBridge() != null) {
                getBridge().triggerWindowJSEvent("ruptura:open-morning-guide");
            }
        }
        String alarmId = intent.getStringExtra(RupturaAlarmScheduler.EXTRA_ALARM_ID);
        if (alarmId != null && !alarmId.isEmpty()) {
            enableWakeAndShowWhenLocked();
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
