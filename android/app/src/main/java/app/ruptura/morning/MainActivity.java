package app.ruptura.morning;

import android.app.KeyguardManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    public static volatile boolean keepWebViewAudioAlive = false;
    private static MainActivity activeInstance = null;
    private static String pendingAlarmId = null;
    private static boolean pendingOpenRunner = false;

    public static void dispatchGuideNotificationAction(String action, String taskId) {
        MainActivity inst = activeInstance;
        if (inst == null) return;
        inst.runOnUiThread(() -> {
            try {
                if (inst.getBridge() != null) {
                    String safeAction = action.replace("\\", "\\\\").replace("\"", "\\\"");
                    String safeTaskId = taskId.replace("\\", "\\\\").replace("\"", "\\\"");
                    inst.getBridge().triggerWindowJSEvent(
                            "ruptura:guide-notification-action",
                            "{\"detail\":{\"action\":\"" + safeAction + "\",\"taskId\":\"" + safeTaskId + "\"}}"
                    );
                }
            } catch (Exception ignored) {
                // ignore
            }
        });
    }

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
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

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
        activeInstance = this;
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
        activeInstance = this;
        hideNativeWebViewScrollbars();
    }

    @Override
    public void onPause() {
        super.onPause();
        // Quando o Guia Matinal/Diário está rodando (ex.: áudio do YouTube), impede o WebView de pausar o som em 2º plano / tela desligada
        keepAudioWebViewAlive();
    }

    @Override
    public void onStop() {
        super.onStop();
        keepAudioWebViewAlive();
    }

    private void keepAudioWebViewAlive() {
        if (!keepWebViewAudioAlive) return;
        resumeWebViewForBackgroundAudio(false);
        // YouTube embed pausa ~150-450ms após visibilitychange: hidden; reforça onResume e dispara retomada no JS
        mainHandler.postDelayed(() -> {
            if (keepWebViewAudioAlive) {
                resumeWebViewForBackgroundAudio(true);
            }
        }, 160L);
        mainHandler.postDelayed(() -> {
            if (keepWebViewAudioAlive) {
                resumeWebViewForBackgroundAudio(true);
            }
        }, 520L);
    }

    private void resumeWebViewForBackgroundAudio(boolean notifyJs) {
        if (getBridge() == null || getBridge().getWebView() == null) return;
        try {
            WebView webView = getBridge().getWebView();
            webView.onResume();
            webView.resumeTimers();
            if (notifyJs) {
                getBridge().triggerWindowJSEvent("ruptura:force-resume-media", "{\"detail\":{}}");
            }
        } catch (Exception ignored) {
            // ignore
        }
    }

    @Override
    public void onDestroy() {
        mainHandler.removeCallbacksAndMessages(null);
        if (activeInstance == this) {
            activeInstance = null;
        }
        super.onDestroy();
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
