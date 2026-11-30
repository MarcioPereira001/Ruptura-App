/**
 * Reference-counted body scroll lock (Web + Desktop + iOS Safari / Capacitor PWA).
 * Prevents stacked modals/overlays from prematurely unlocking or permanently locking scroll,
 * and handles iOS Safari touch-overscroll via position:fixed + scrollY restoration.
 */
let activeLocks = 0;
let savedBodyOverflow = '';
let savedHtmlOverflow = '';
let savedBodyPosition = '';
let savedBodyTop = '';
let savedBodyWidth = '';
let savedScrollY = 0;

function isIosTouchDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/i.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints ?? 0) > 1)
  );
}

export function acquireBodyScrollLock(): () => void {
  if (typeof document === 'undefined') return () => {};

  if (activeLocks === 0) {
    savedBodyOverflow = document.body.style.overflow;
    savedHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    if (isIosTouchDevice()) {
      savedScrollY = window.scrollY || window.pageYOffset || 0;
      savedBodyPosition = document.body.style.position;
      savedBodyTop = document.body.style.top;
      savedBodyWidth = document.body.style.width;
      document.body.style.position = 'fixed';
      document.body.style.top = `-${savedScrollY}px`;
      document.body.style.width = '100%';
    }
  }
  activeLocks += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeLocks = Math.max(0, activeLocks - 1);
    if (activeLocks === 0) {
      document.body.style.overflow = savedBodyOverflow;
      document.documentElement.style.overflow = savedHtmlOverflow;
      if (isIosTouchDevice()) {
        document.body.style.position = savedBodyPosition;
        document.body.style.top = savedBodyTop;
        document.body.style.width = savedBodyWidth;
        window.scrollTo(0, savedScrollY);
      }
    }
  };
}
