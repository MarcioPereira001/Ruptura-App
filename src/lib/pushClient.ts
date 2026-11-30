import { apiFetch } from './api';
import { isNativePlatformApp } from './nativeAlarmBridge';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function sameServerKey(existingKey: ArrayBuffer | null | undefined, expected: Uint8Array): boolean {
  if (!existingKey) return false;
  const view = new Uint8Array(existingKey);
  if (view.byteLength !== expected.byteLength) return false;
  for (let i = 0; i < view.byteLength; i++) {
    if (view[i] !== expected[i]) return false;
  }
  return true;
}

function isIosNonStandaloneBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = (window.navigator.userAgent || '').toLowerCase();
  const isIos =
    /iphone|ipad|ipod/.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  if (!isIos) return false;
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  return !isStandalone;
}

async function getReadyServiceWorkerWithTimeout(timeoutMs = 6000): Promise<ServiceWorkerRegistration> {
  return new Promise<ServiceWorkerRegistration>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error('Service Worker indisponível ou demorou para responder. Recarregue o app e tente novamente.'));
    }, timeoutMs);
    navigator.serviceWorker.ready
      .then((reg) => {
        window.clearTimeout(timer);
        resolve(reg);
      })
      .catch((err) => {
        window.clearTimeout(timer);
        reject(err);
      });
  });
}

export function isWebPushSupported(): boolean {
  if (isNativePlatformApp()) return false;
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function showNativeNotification(
  title: string,
  body: string,
  tag = 'ruptura-morning-reminder',
  targetUrl = '/'
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag,
          data: { url: targetUrl },
        });
        return true;
      }
    }
  } catch {
    // Fallback to desktop Notification constructor below
  }

  try {
    const n = new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag,
    });
    if (targetUrl && targetUrl !== '/') {
      n.onclick = () => {
        window.focus();
        if (targetUrl.includes('openRunner=1')) {
          window.dispatchEvent(new CustomEvent('ruptura:open-morning-guide'));
        } else if (targetUrl.includes('openJournal=1')) {
          window.dispatchEvent(new CustomEvent('ruptura:open-journal'));
        }
      };
    }
    return true;
  } catch {
    return false;
  }
}

export async function getActivePushSubscription(): Promise<PushSubscription | null> {
  if (!isWebPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return null;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

async function ensureAndRegisterSubscription(): Promise<{
  ok: boolean;
  permission: NotificationPermission;
  message: string;
}> {
  const vapidRes = await apiFetch<{ publicKey: string; enabled: boolean }>('/api/push/vapid-public-key');
  if (!vapidRes.enabled || !vapidRes.publicKey) {
    return {
      ok: false,
      permission: Notification.permission,
      message: 'Chave VAPID indisponível no servidor.',
    };
  }

  const expectedKey = urlBase64ToUint8Array(vapidRes.publicKey);
  const reg = await getReadyServiceWorkerWithTimeout(6000);
  let sub = await reg.pushManager.getSubscription();
  let newlyCreated = false;

  if (sub && !sameServerKey(sub.options?.applicationServerKey, expectedKey)) {
    await sub.unsubscribe().catch(() => {});
    sub = null;
  }

  if (!sub) {
    try {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: expectedKey as BufferSource,
      });
      newlyCreated = true;
    } catch {
      const stale = await reg.pushManager.getSubscription();
      if (stale) {
        await stale.unsubscribe().catch(() => {});
      }
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: expectedKey as BufferSource,
      });
      newlyCreated = true;
    }
  }

  const json = sub.toJSON();
  const endpoint = json.endpoint;
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!endpoint || !p256dh || !auth) {
    if (newlyCreated) {
      await sub.unsubscribe().catch(() => {});
    }
    return {
      ok: false,
      permission: Notification.permission,
      message: 'Falha ao extrair chaves criptográficas da inscrição push.',
    };
  }

  try {
    await apiFetch('/api/push/subscribe', {
      method: 'POST',
      body: JSON.stringify({
        endpoint,
        keys: { p256dh, auth },
        timezoneOffsetMinutes: new Date().getTimezoneOffset(),
      }),
    });
  } catch (err) {
    if (newlyCreated) {
      await sub.unsubscribe().catch(() => {});
    }
    throw err;
  }

  return {
    ok: true,
    permission: Notification.permission,
    message: 'Notificações Push em segundo plano ativadas neste dispositivo.',
  };
}

let lastPushSyncAt = 0;
let lastPushSyncUserId: string | null = null;

export function resetPushSyncState(): void {
  lastPushSyncAt = 0;
  lastPushSyncUserId = null;
}

export async function subscribeToWebPush(userId?: string): Promise<{
  ok: boolean;
  permission: NotificationPermission;
  message: string;
}> {
  if (isIosNonStandaloneBrowser()) {
    return {
      ok: false,
      permission: 'default',
      message:
        'No iPhone/iPad, adicione o Ruptura à Tela de Início (Compartilhar → Adicionar à Tela de Início) e abra pelo ícone para ativar notificações Push.',
    };
  }

  if (!isWebPushSupported()) {
    return {
      ok: false,
      permission: 'denied',
      message: 'Este navegador não suporta Web Push em segundo plano.',
    };
  }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return {
        ok: false,
        permission,
        message:
          permission === 'denied'
            ? 'Permissão de notificação bloqueada nas configurações do navegador.'
            : 'Permissão de notificação não concedida.',
      };
    }

    const result = await ensureAndRegisterSubscription();
    if (result.ok) {
      lastPushSyncAt = Date.now();
      if (userId) lastPushSyncUserId = userId;
    }
    return result;
  } catch (err) {
    return {
      ok: false,
      permission: typeof Notification !== 'undefined' ? Notification.permission : 'default',
      message:
        err instanceof Error
          ? err.message
          : 'Não foi possível ativar as notificações Push neste momento.',
    };
  }
}

export async function ensurePushSubscriptionSynced(userId?: string): Promise<void> {
  if (!isWebPushSupported()) return;
  if (Notification.permission !== 'granted') return;
  const sameUser = !userId || lastPushSyncUserId === userId;
  if (sameUser && Date.now() - lastPushSyncAt < 5 * 60_000) return;
  try {
    const res = await ensureAndRegisterSubscription();
    if (res.ok) {
      lastPushSyncAt = Date.now();
      lastPushSyncUserId = userId ?? null;
    }
  } catch {
    // Non-blocking background sync
  }
}

export async function unsubscribeFromWebPush(): Promise<void> {
  resetPushSyncState();
  const sub = await getActivePushSubscription();
  if (!sub) return;
  const endpoint = sub.endpoint;
  await apiFetch('/api/push/subscribe', {
    method: 'DELETE',
    body: JSON.stringify({ endpoint }),
  }).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}

export async function sendTestPushNotification(): Promise<{
  sent: number;
  failed: number;
  message: string;
}> {
  return apiFetch<{ sent: number; failed: number; message: string }>('/api/push/test', {
    method: 'POST',
  });
}
