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
    platform: snapshot.platform,
    install: triggerPWAInstallPrompt,
  };
}
