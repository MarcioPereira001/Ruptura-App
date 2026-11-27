export type PwaPlatform =
  | 'ios-safari'
  | 'ios-chrome'
  | 'ios-other'
  | 'android'
  | 'mac-safari'
  | 'desktop';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface DevicePlatformDetails {
  isIOS: boolean;
  isApple: boolean;
  isMacDesktop: boolean;
  isAndroid: boolean;
  isDesktop: boolean;
  platform: PwaPlatform;
  osLabel: string;
}

export interface PwaInstallSnapshot extends DevicePlatformDetails {
  isInstallable: boolean;
  isInstalled: boolean;
}

export function classifyDevicePlatform(
  userAgent: string,
  navPlatform = '',
  maxTouchPoints = 0
): DevicePlatformDetails {
  const ua = (userAgent || '').toLowerCase();
  const isIpadOS = navPlatform === 'MacIntel' && maxTouchPoints > 1;
  const isIOS = /iphone|ipad|ipod/.test(ua) || isIpadOS;

  if (isIOS) {
    const isIpad = /ipad/.test(ua) || isIpadOS;
    const osLabel = isIpad ? 'Apple iPadOS' : 'Apple iOS (iPhone)';
    if (/crios/.test(ua)) {
      return {
        isIOS: true,
        isApple: true,
        isMacDesktop: false,
        isAndroid: false,
        isDesktop: false,
        platform: 'ios-chrome',
        osLabel,
      };
    }
    if (/fxios|edgios|opios|instagram|fban|fbav|whatsapp|line\//.test(ua)) {
      return {
        isIOS: true,
        isApple: true,
        isMacDesktop: false,
        isAndroid: false,
        isDesktop: false,
        platform: 'ios-other',
        osLabel,
      };
    }
    return {
      isIOS: true,
      isApple: true,
      isMacDesktop: false,
      isAndroid: false,
      isDesktop: false,
      platform: 'ios-safari',
      osLabel,
    };
  }

  if (/android/.test(ua)) {
    return {
      isIOS: false,
      isApple: false,
      isMacDesktop: false,
      isAndroid: true,
      isDesktop: false,
      platform: 'android',
      osLabel: 'Android',
    };
  }

  const isMacDesktop = /macintosh|mac os x/.test(ua);
  const isSafariOnly =
    isMacDesktop &&
    /safari/.test(ua) &&
    !/chrome|chromium|crios|edg|opr|firefox|fxios/.test(ua);

  if (isMacDesktop) {
    return {
      isIOS: false,
      isApple: true,
      isMacDesktop: true,
      isAndroid: false,
      isDesktop: true,
      platform: isSafariOnly ? 'mac-safari' : 'desktop',
      osLabel: 'Apple macOS',
    };
  }

  const osLabel = /windows/.test(ua)
    ? 'Windows (PC)'
    : /linux/.test(ua)
      ? 'Linux (PC)'
      : 'Computador (PC)';

  return {
    isIOS: false,
    isApple: false,
    isMacDesktop: false,
    isAndroid: false,
    isDesktop: true,
    platform: 'desktop',
    osLabel,
  };
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedInSession = false;
let initialized = false;
const listeners = new Set<() => void>();

import { isNativePlatformApp } from './nativeAlarmBridge';

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  if (installedInSession || isNativePlatformApp()) return true;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: window-controls-overlay)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function detectPwaPlatform(): DevicePlatformDetails {
  if (typeof window === 'undefined') {
    return classifyDevicePlatform('');
  }
  return classifyDevicePlatform(
    window.navigator.userAgent,
    window.navigator.platform,
    window.navigator.maxTouchPoints
  );
}

let cachedSnapshot: PwaInstallSnapshot | null = null;

function buildSnapshot(): PwaInstallSnapshot {
  const details = detectPwaPlatform();
  return {
    ...details,
    isInstallable: Boolean(deferredPrompt),
    isInstalled: detectStandalone(),
  };
}

function notifyListeners(): void {
  const next = buildSnapshot();
  if (
    cachedSnapshot &&
    cachedSnapshot.isInstallable === next.isInstallable &&
    cachedSnapshot.isInstalled === next.isInstalled &&
    cachedSnapshot.platform === next.platform
  ) {
    return;
  }
  cachedSnapshot = next;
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
    installedInSession = true;
    notifyListeners();
  });

  const media = window.matchMedia('(display-mode: standalone)');
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', notifyListeners);
  }
  const wcoMedia = window.matchMedia('(display-mode: window-controls-overlay)');
  if (typeof wcoMedia.addEventListener === 'function') {
    wcoMedia.addEventListener('change', notifyListeners);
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
  const promptEvent = deferredPrompt;
  deferredPrompt = null;
  notifyListeners();
  try {
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    if (outcome === 'accepted') {
      installedInSession = true;
      notifyListeners();
      return true;
    }
    return false;
  } catch {
    return false;
  }
}
