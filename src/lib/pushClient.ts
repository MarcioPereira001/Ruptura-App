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

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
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

  const vapidRes = await apiFetch<{ publicKey: string; enabled: boolean }>('/api/push/vapid-public-key');
  if (!vapidRes.enabled || !vapidRes.publicKey) {
    return {
      ok: false,
      permission,
      message: 'Chave VAPID indisponível no servidor.',
    };
  }

  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidRes.publicKey) as BufferSource,
    });
  }

  const json = sub.toJSON();
  const endpoint = json.endpoint;
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!endpoint || !p256dh || !auth) {
    return {
      ok: false,
      permission,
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
    permission,
    message: 'Notificações Push em segundo plano ativadas neste dispositivo.',
  };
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
