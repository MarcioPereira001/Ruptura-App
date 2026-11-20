import { apiFetch } from './api';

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
  if (!existingKey) return true;
  const view = new Uint8Array(existingKey);
  if (view.byteLength !== expected.byteLength) return false;
  for (let i = 0; i < view.byteLength; i++) {
    if (view[i] !== expected[i]) return false;
  }
  return true;
}

export function isWebPushSupported(): boolean {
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
  tag = 'ruptura-morning-reminder'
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
          data: { url: '/' },
        });
        return true;
      }
    }
  } catch {
    // Fallback to desktop Notification constructor below
  }

  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag,
    });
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
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();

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
    } catch {
      const stale = await reg.pushManager.getSubscription();
      if (stale) {
        await stale.unsubscribe().catch(() => {});
      }
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: expectedKey as BufferSource,
      });
    }
  }

  const json = sub.toJSON();
  const endpoint = json.endpoint;
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!endpoint || !p256dh || !auth) {
    return {
      ok: false,
      permission: Notification.permission,
      message: 'Falha ao extrair chaves criptográficas da inscrição push.',
    };
  }

  await apiFetch('/api/push/subscribe', {
    method: 'POST',
    body: JSON.stringify({
      endpoint,
      keys: { p256dh, auth },
      timezoneOffsetMinutes: new Date().getTimezoneOffset(),
    }),
  });

  return {
    ok: true,
    permission: Notification.permission,
    message: 'Notificações Push em segundo plano ativadas neste dispositivo.',
  };
}

export async function subscribeToWebPush(): Promise<{
  ok: boolean;
  permission: NotificationPermission;
  message: string;
}> {
  if (!isWebPushSupported()) {
    return {
      ok: false,
      permission: 'denied',
      message: 'Este navegador não suporta Web Push em segundo plano.',
    };
  }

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

  return ensureAndRegisterSubscription();
}

export async function ensurePushSubscriptionSynced(): Promise<void> {
  if (!isWebPushSupported()) return;
  if (Notification.permission !== 'granted') return;
  try {
    await ensureAndRegisterSubscription();
  } catch {
    // Non-blocking background sync
  }
}

export async function unsubscribeFromWebPush(): Promise<void> {
  const sub = await getActivePushSubscription();
  if (sub) {
    const endpoint = sub.endpoint;
    await sub.unsubscribe().catch(() => {});
    await apiFetch('/api/push/subscribe', {
      method: 'DELETE',
      body: JSON.stringify({ endpoint }),
    }).catch(() => {});
  } else {
    await apiFetch('/api/push/subscribe', {
      method: 'DELETE',
      body: JSON.stringify({}),
    }).catch(() => {});
  }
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
