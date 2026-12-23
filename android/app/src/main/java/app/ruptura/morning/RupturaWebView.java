package app.ruptura.morning;

import android.content.Context;
import android.util.AttributeSet;
import android.view.View;

import com.getcapacitor.CapacitorWebView;

/**
 * Subclasse de CapacitorWebView que impede o Chromium e o iframe do YouTube de pausarem
 * o áudio quando o app é minimizado ou a tela do celular é desligada durante o Guia em Play.
 *
 * Sem este override, o Android envia onWindowVisibilityChanged(View.GONE) para a View,
 * fazendo o Chromium disparar visibilitychange=hidden e congelar a mídia em 2º plano.
 */
public class RupturaWebView extends CapacitorWebView {

    public RupturaWebView(Context context, AttributeSet attrs) {
        super(context, attrs);
    }

    @Override
    protected void onWindowVisibilityChanged(int visibility) {
        if (MainActivity.keepWebViewAudioAlive && visibility != View.VISIBLE) {
            super.onWindowVisibilityChanged(View.VISIBLE);
            return;
        }
        super.onWindowVisibilityChanged(visibility);
    }

    @Override
    protected void onVisibilityChanged(View changedView, int visibility) {
        if (MainActivity.keepWebViewAudioAlive && visibility != View.VISIBLE) {
            super.onVisibilityChanged(changedView, View.VISIBLE);
            return;
        }
        super.onVisibilityChanged(changedView, visibility);
    }

    @Override
    public void onPause() {
        if (MainActivity.keepWebViewAudioAlive) {
            return;
        }
        super.onPause();
    }

    @Override
    public void pauseTimers() {
        if (MainActivity.keepWebViewAudioAlive) {
            return;
        }
        super.pauseTimers();
    }
}
