import { useSyncExternalStore } from 'react';
import {
  getPWAInstallSnapshot,
  subscribePWAInstall,
  triggerPWAInstallPrompt,
} from '../lib/pwaInstallStore';

export function usePWAInstall() {
  const snapshot = useSyncExternalStore(
    subscribePWAInstall,
    getPWAInstallSnapshot,
    getPWAInstallSnapshot
  );

  return {
    isInstallable: snapshot.isInstallable,
    isInstalled: snapshot.isInstalled,
    isIOS: snapshot.isIOS,
    isApple: snapshot.isApple,
    isMacDesktop: snapshot.isMacDesktop,
    isAndroid: snapshot.isAndroid,
    isDesktop: snapshot.isDesktop,
    platform: snapshot.platform,
    osLabel: snapshot.osLabel,
    install: triggerPWAInstallPrompt,
  };
}
