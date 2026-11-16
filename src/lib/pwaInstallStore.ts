export type PwaPlatform = 'ios-safari' | 'ios-chrome' | 'ios-other' | 'android' | 'desktop';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PwaInstallSnapshot {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  platform: PwaPlatform;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let initialized = false;
const listeners = new Set<() => void>();

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function detectPwaPlatform(): { isIOS: boolean; platform: PwaPlatform } {
  if (typeof window === 'undefined') {
    return { isIOS: false, platform: 'desktop' };
  }
  const ua = window.navigator.userAgent.toLowerCase();
  const isIpadOS =
    window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  const isIOS = /iphone|ipad|ipod/.test(ua) || isIpadOS;

  if (isIOS) {
    if (/crios/.test(ua)) return { isIOS: true, platform: 'ios-chrome' };
    if (/fxios|edgios|opios/.test(ua)) return { isIOS: true, platform: 'ios-other' };
    return { isIOS: true, platform: 'ios-safari' };
  }
  if (/android/.test(ua)) {
    return { isIOS: false, platform: 'android' };
  }
  return { isIOS: false, platform: 'desktop' };
}

let cachedSnapshot: PwaInstallSnapshot | null = null;

function buildSnapshot(): PwaInstallSnapshot {
  const { isIOS, platform } = detectPwaPlatform();
  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled: detectStandalone(),
    isIOS,
    platform,
  };
}

function notifyListeners(): void {
  cachedSnapshot = buildSnapshot();
  for (const listener of listeners) {
    listener();
  }
}

export function initPWAInstallListener(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notifyListeners();
  });

  const media = window.matchMedia('(display-mode: standalone)');
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', notifyListeners);
  }
}

export function subscribePWAInstall(listener: () => void): () => void {
  initPWAInstallListener();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPWAInstallSnapshot(): PwaInstallSnapshot {
  if (!cachedSnapshot) {
    cachedSnapshot = buildSnapshot();
  }
  return cachedSnapshot;
}

export async function triggerPWAInstallPrompt(): Promise<boolean> {
  if (!deferredPrompt) return false;
  try {
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      deferredPrompt = null;
      notifyListeners();
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
