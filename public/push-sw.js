/* Ruptura — Web Push & Notification Click Service Worker Extension */

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Ruptura — Hora do seu Ritual Matinal',
    body: 'Seu Protocolo de Ativação (Mente e Corpo) está pronto para elevar seu dia.',
    url: '/',
    tag: 'ruptura-morning-reminder',
    alarmId: null,
    angryPhrase: null,
    soundPreset: 'brisa_suave',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          ...payload,
          ...parsed,
          title:
            typeof parsed.title === 'string' && parsed.title.trim()
              ? parsed.title
              : payload.title,
          body:
            typeof parsed.body === 'string' && parsed.body.trim()
              ? parsed.body
              : payload.body,
        };
      }
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  const isAlarm = Boolean(payload.alarmId);
  const notificationOptions = {
    body: payload.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: payload.tag || (isAlarm ? `ruptura-alarm-${payload.alarmId}` : 'ruptura-morning-reminder'),
    renotify: true,
    requireInteraction: isAlarm,
    vibrate: isAlarm ? [400, 150, 400, 150, 500] : [140, 70, 140],
    data: {
      url: payload.url || (isAlarm ? `/?alarmId=${encodeURIComponent(payload.alarmId)}&snooze=1` : '/'),
      alarmId: payload.alarmId || null,
      angryPhrase: payload.angryPhrase || null,
      soundPreset: payload.soundPreset || 'brisa_suave',
    },
  };

  if (isAlarm) {
    notificationOptions.actions = [
      { action: 'snooze', title: '⏰ Soneca' },
      { action: 'open', title: '✨ Abrir agora' },
    ];
  }

  event.waitUntil(self.registration.showNotification(payload.title, notificationOptions));
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = (event.notification && event.notification.data) || {};

  // Ações rápidas da notificação fixa do Guia Matinal / Diário ("Concluir", "Não farei" ou "Parar Guia")
  if (
    data.kind === 'live_guide' &&
    (event.action === 'guide-complete' || event.action === 'guide-skip' || event.action === 'guide-stop')
  ) {
    const mappedAction =
      event.action === 'guide-complete'
        ? 'complete'
        : event.action === 'guide-skip'
          ? 'skip'
          : 'stop';
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
        for (const client of clientList) {
          client.postMessage({
            type: 'RUPTURA_GUIDE_ACTION',
            action: mappedAction,
            taskId: data.taskId || null,
            guideScope: data.guideScope || 'morning',
          });
        }
      })
    );
    return;
  }

  // No iOS Safari Web Push não existem action buttons (event.action === '');
  // só ativa modo "soneca/bravo" se o usuário clicou explicitamente em 'snooze'.
  const isSnoozeTrap = Boolean(data.alarmId) && event.action === 'snooze';
  const alarmQuery = data.alarmId
    ? `/?alarmId=${encodeURIComponent(data.alarmId)}${isSnoozeTrap ? '&snooze=1' : ''}`
    : null;
  const targetUrl = alarmQuery || data.url || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        let isAdminTab = false;
        try {
          isAdminTab = new URL(client.url).pathname.startsWith('/admin');
        } catch {
          isAdminTab = false;
        }
        if (isAdminTab) continue;
        if ('focus' in client) {
          if (data.alarmId) {
            client.postMessage({
              type: 'RUPTURA_TRIGGER_ALARM',
              alarmId: data.alarmId,
              fromSnooze: isSnoozeTrap,
              angryPhrase: data.angryPhrase || null,
            });
          } else if (typeof targetUrl === 'string' && targetUrl.includes('openRunner=1')) {
            client.postMessage({ type: 'RUPTURA_OPEN_RUNNER' });
          } else if (typeof targetUrl === 'string' && targetUrl.includes('openJournal=1')) {
            client.postMessage({ type: 'RUPTURA_OPEN_JOURNAL' });
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
