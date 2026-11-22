import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';
import {initPWAInstallListener} from './lib/pwaInstallStore';

initPWAInstallListener();

// Trava nativa estilo aplicativo mobile: bloqueia pinch-to-zoom (2 dedos) e double-tap zoom
// no iOS Safari 10+ (que ignora user-scalable=no) e Android, preservando 100% da rolagem fluida com 1 dedo.
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const blockGesture = (e: Event) => {
    e.preventDefault();
  };
  document.addEventListener('gesturestart', blockGesture, { passive: false });
  document.addEventListener('gesturechange', blockGesture, { passive: false });
  document.addEventListener('gestureend', blockGesture, { passive: false });
  document.addEventListener(
    'touchmove',
    (e: TouchEvent) => {
      if (e.touches.length > 1) {
        e.preventDefault();
      }
    },
    { passive: false }
  );
  let lastTouchEndAt = 0;
  document.addEventListener(
    'touchend',
    (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const now = Date.now();
      if (now - lastTouchEndAt <= 280) {
        e.preventDefault();
      }
      lastTouchEndAt = now;
    },
    { passive: false }
  );
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const isAdminPath =
    window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/');

  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      // Apenas /admin atualiza imediatamente no deploy do Render;
      // usuários comuns permanecem na versão atual até o Admin liberar o release validado.
      if (isAdminPath) {
        void updateSW(true);
      }
    },
    onRegisterError(err) {
      console.warn('[PWA] Falha ao registrar Service Worker:', err);
    },
  });

  if (isAdminPath) {
    // Garante que /admin nunca fique preso em cache antigo após deploy
    let reloadedForAdmin = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloadedForAdmin) return;
      reloadedForAdmin = true;
      window.location.reload();
    });
    void navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((r) => {
        void r.update();
        if (r.waiting) {
          r.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      });
    });
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(<App />);
}
