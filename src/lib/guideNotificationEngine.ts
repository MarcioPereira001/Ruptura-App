import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { MorningTask, TaskFormat } from '../types/miracle';

const LIVE_GUIDE_NOTIF_ID = 880100;
const LIVE_GUIDE_ACTION_TYPE_ID = 'RUPTURA_GUIDE_LIVE';
const TASK_REMINDER_ID_BASE = 870000;
const TASK_REMINDER_ID_MAX = 879999;

let nativeGuideActionRegistered = false;
let nativeGuideListenerAttached = false;
let lastWebTickUpdateMs = 0;

export interface LiveGuideNotificationState {
  guideScope: 'morning' | 'daily';
  taskId: string;
  taskTitle: string;
  taskFormat: TaskFormat;
  stepIndex: number;
  totalSteps: number;
  secondsLeft: number;
  totalSeconds: number;
  running: boolean;
  isYoutubeAudio: boolean;
  /** Force immediate alert/sound (e.g. stage start or finish) */
  forceAlert?: boolean;
}

const FORMAT_BADGE_LABEL: Record<TaskFormat, string> = {
  standard: 'Prática guiada',
  timer_exercise: 'Exercício · Cronômetro',
  video_youtube: 'Áudio/Vídeo YouTube',
  reading: 'Leitura focada',
  writing: 'Escrita & Reflexão',
  affirmation: 'Afirmação',
  checklist: 'Checklist',
};

function formatMMSS(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Sons personalizados via Web Audio API de acordo com o tipo de tarefa e evento
 * (início da etapa, aviso de fim, conclusão ou lembrete estilo alarme suave).
 */
export function playGuideTaskSound(
  taskFormat: TaskFormat | undefined,
  event: 'start' | 'finish' | 'complete' | 'reminder'
): void {
  if (typeof window === 'undefined') return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const scheduleTone = (
      freq: number,
      startOffset: number,
      duration: number,
      type: OscillatorType = 'sine',
      peakGain = 0.14
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.0001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + startOffset + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.03);
    };

    if (event === 'reminder') {
      // Toque parecido com alarme leve (3 pulsos melódicos claros)
      scheduleTone(659.25, 0, 0.22, 'triangle', 0.18);
      scheduleTone(880, 0.24, 0.22, 'triangle', 0.18);
      scheduleTone(1046.5, 0.48, 0.36, 'sine', 0.2);
      scheduleTone(880, 0.9, 0.24, 'triangle', 0.16);
      scheduleTone(1046.5, 1.16, 0.4, 'sine', 0.2);
      window.setTimeout(() => void ctx.close().catch(() => {}), 2000);
      return;
    }

    if (event === 'complete') {
      // Acorde vitorioso rápido
      scheduleTone(523.25, 0, 0.16, 'sine', 0.14);
      scheduleTone(659.25, 0.12, 0.18, 'sine', 0.15);
      scheduleTone(783.99, 0.24, 0.3, 'sine', 0.16);
      window.setTimeout(() => void ctx.close().catch(() => {}), 900);
      return;
    }

    if (event === 'finish') {
      // Sino de encerramento de cronômetro por formato
      if (taskFormat === 'timer_exercise') {
        scheduleTone(880, 0, 0.14, 'square', 0.1);
        scheduleTone(880, 0.18, 0.14, 'square', 0.1);
        scheduleTone(1174.66, 0.36, 0.32, 'triangle', 0.16);
      } else if (taskFormat === 'video_youtube') {
        // Sino tibetano suave
        scheduleTone(432, 0, 0.75, 'sine', 0.14);
        scheduleTone(648, 0.1, 0.65, 'sine', 0.08);
      } else {
        scheduleTone(587.33, 0, 0.24, 'sine', 0.14);
        scheduleTone(880, 0.22, 0.42, 'sine', 0.16);
      }
      window.setTimeout(() => void ctx.close().catch(() => {}), 1200);
      return;
    }

    // event === 'start'
    if (taskFormat === 'timer_exercise') {
      scheduleTone(440, 0, 0.1, 'triangle', 0.12);
      scheduleTone(659.25, 0.12, 0.18, 'triangle', 0.14);
    } else if (taskFormat === 'video_youtube') {
      scheduleTone(528, 0, 0.35, 'sine', 0.11);
    } else {
      scheduleTone(523.25, 0, 0.16, 'sine', 0.11);
      scheduleTone(659.25, 0.14, 0.2, 'sine', 0.11);
    }
    window.setTimeout(() => void ctx.close().catch(() => {}), 800);
  } catch {
    // autoplay blocked or unsupported
  }
}

async function ensureNativeGuideActionTypes(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    if (!nativeGuideActionRegistered) {
      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: LIVE_GUIDE_ACTION_TYPE_ID,
            actions: [
              { id: 'guide-complete', title: '✅ Concluir', foreground: false },
              { id: 'guide-skip', title: '⏭️ Não farei', foreground: false, destructive: true },
            ],
          },
        ],
      });
      nativeGuideActionRegistered = true;
    }
    if (!nativeGuideListenerAttached) {
      await LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
        const actionId = event.actionId;
        const extra = (event.notification?.extra || {}) as {
          kind?: string;
          taskId?: string;
          guideScope?: 'morning' | 'daily';
        };
        if (extra.kind === 'live_guide') {
          if (actionId === 'guide-complete' || actionId === 'guide-skip') {
            window.dispatchEvent(
              new CustomEvent('ruptura:guide-notification-action', {
                detail: {
                  action: actionId === 'guide-complete' ? 'complete' : 'skip',
                  taskId: extra.taskId,
                },
              })
            );
          }
        } else if (extra.kind === 'task_reminder' && extra.taskId) {
          window.dispatchEvent(
            new CustomEvent('ruptura:task-reminder-open', {
              detail: {
                taskId: extra.taskId,
                guideScope: extra.guideScope || 'daily',
              },
            })
          );
        }
      });
      nativeGuideListenerAttached = true;
    }
  } catch {
    // noop
  }
}

/**
 * Atualiza a Media Session do dispositivo (tela de bloqueio / central de mídia Android, iOS e Desktop).
 */
export function syncGuideMediaSession(
  state: LiveGuideNotificationState,
  handlers: {
    onPlay: () => void;
    onPause: () => void;
    onComplete: () => void;
    onSkip: () => void;
  }
): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    const ms = navigator.mediaSession;
    const guideLabel = state.guideScope === 'daily' ? 'Guia Diário' : 'Guia Matinal';
    ms.metadata = new MediaMetadata({
      title: `${formatMMSS(state.secondsLeft)} · ${state.taskTitle}`,
      artist: `Ruptura · ${guideLabel} (${state.stepIndex + 1}/${state.totalSteps})`,
      album: FORMAT_BADGE_LABEL[state.taskFormat] || 'Rotina Guiada',
      artwork: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      ],
    });
    ms.playbackState = state.running ? 'playing' : 'paused';

    if (typeof ms.setPositionState === 'function' && state.totalSeconds > 0) {
      const elapsed = Math.max(0, Math.min(state.totalSeconds, state.totalSeconds - state.secondsLeft));
      ms.setPositionState({
        duration: state.totalSeconds,
        playbackRate: state.running ? 1 : 0,
        position: elapsed,
      });
    }

    ms.setActionHandler('play', handlers.onPlay);
    ms.setActionHandler('pause', handlers.onPause);
    ms.setActionHandler('nexttrack', handlers.onSkip);
    ms.setActionHandler('stop', handlers.onComplete);
  } catch {
    // browser may not support all MediaSession handlers
  }
}

export function clearGuideMediaSession(): void {
  if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
  try {
    navigator.mediaSession.playbackState = 'none';
    navigator.mediaSession.metadata = null;
  } catch {
    // noop
  }
}

/**
 * Atualiza a notificação fixa dinâmica do Guia (Matinal ou Diário) com cronômetro em tempo real
 * e botões de ação ("Concluir" / "Não farei").
 */
export async function syncLiveGuideNotification(state: LiveGuideNotificationState): Promise<void> {
  const now = Date.now();
  // Evita spam excessivo no OS: atualiza a cada 5s durante ticks normais, ou imediatamente em transições/forceAlert
  if (!state.forceAlert && now - lastWebTickUpdateMs < 4800) {
    return;
  }
  lastWebTickUpdateMs = now;

  const timerText = formatMMSS(state.secondsLeft);
  const guideLabel = state.guideScope === 'daily' ? 'Guia Diário' : 'Guia Matinal';
  const formatLabel = FORMAT_BADGE_LABEL[state.taskFormat] || 'Tarefa';
  const statusTag = state.running ? 'Em andamento' : 'Pausado';
  const title = `⏱️ ${timerText} · ${state.taskTitle}`;
  const body = `${guideLabel} (${state.stepIndex + 1}/${state.totalSteps}) · ${formatLabel} · ${statusTag}${
    state.isYoutubeAudio ? ' · 🎧 Áudio contínuo' : ''
  }`;

  // 1. Nativo Android / iOS via Capacitor LocalNotifications (notificação fixa ongoing)
  if (Capacitor.isNativePlatform()) {
    try {
      await ensureNativeGuideActionTypes();
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return;
      await LocalNotifications.schedule({
        notifications: [
          {
            id: LIVE_GUIDE_NOTIF_ID,
            title,
            body,
            ongoing: state.running,
            autoCancel: false,
            silent: !state.forceAlert,
            actionTypeId: LIVE_GUIDE_ACTION_TYPE_ID,
            extra: {
              kind: 'live_guide',
              taskId: state.taskId,
              guideScope: state.guideScope,
            },
          },
        ],
      });
    } catch {
      // noop
    }
    return;
  }

  // 2. Web / PWA via Service Worker (suporta botões de ação) ou Notification API
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        const options: NotificationOptions & {
          actions?: Array<{ action: string; title: string }>;
          renotify?: boolean;
        } = {
          body,
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          tag: 'ruptura-live-guide',
          requireInteraction: state.running,
          silent: !state.forceAlert,
          renotify: Boolean(state.forceAlert),
          data: {
            kind: 'live_guide',
            taskId: state.taskId,
            guideScope: state.guideScope,
          },
          actions: [
            { action: 'guide-complete', title: '✅ Concluir' },
            { action: 'guide-skip', title: '⏭️ Não farei' },
          ],
        };
        await reg.showNotification(title, options);
        return;
      }
    }
  } catch {
    // Fallback para Notification direta quando SW não aceita actions
  }

  try {
    new Notification(title, {
      body,
      icon: '/icons/icon-192.png',
      tag: 'ruptura-live-guide',
      silent: !state.forceAlert,
    });
  } catch {
    // noop
  }
}

export async function clearLiveGuideNotification(): Promise<void> {
  lastWebTickUpdateMs = 0;
  clearGuideMediaSession();

  if (Capacitor.isNativePlatform()) {
    try {
      await LocalNotifications.cancel({ notifications: [{ id: LIVE_GUIDE_NOTIF_ID }] });
    } catch {
      // noop
    }
    return;
  }

  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      const list = await reg.getNotifications({ tag: 'ruptura-live-guide' });
      for (const n of list) n.close();
    } catch {
      // noop
    }
  }
}

/**
 * Agenda lembretes sonoros nativos (estilo alarme com notificação + som) no Android/iOS
 * para todas as tarefas com `reminderEnabled === true` e `reminderTime`.
 */
export async function syncNativeTaskReminders(tasks: MorningTask[]): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await ensureNativeGuideActionTypes();
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') return;

    const pending = await LocalNotifications.getPending();
    const toCancel = pending.notifications
      .filter((n) => n.id >= TASK_REMINDER_ID_BASE && n.id <= TASK_REMINDER_ID_MAX)
      .map((n) => ({ id: n.id }));
    if (toCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: toCancel });
    }

    const toSchedule: Parameters<typeof LocalNotifications.schedule>[0]['notifications'] = [];
    let seq = 0;

    for (const task of tasks) {
      if (!task.active || !task.reminderEnabled) continue;
      const timeStr = (task.reminderTime || task.scheduledTime || '').trim();
      const m = timeStr.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
      if (!m) continue;
      const hour = Number(m[1]);
      const minute = Number(m[2]);
      const days =
        Array.isArray(task.daysOfWeek) && task.daysOfWeek.length > 0
          ? task.daysOfWeek
          : [0, 1, 2, 3, 4, 5, 6];

      for (const day of days) {
        if (seq >= 60) break; // respeita limite de 64 notificações agendadas no iOS
        const notifId = TASK_REMINDER_ID_BASE + seq++;
        toSchedule.push({
          id: notifId,
          title: `🔔 Hora da tarefa: ${task.title}`,
          body: `${task.durationMinutes} min · Toque para iniciar no ${
            task.routineScope === 'morning' ? 'Guia Matinal' : 'Guia Diário'
          }`,
          schedule: {
            on: {
              weekday: day + 1, // Capacitor: 1 = Domingo .. 7 = Sábado
              hour,
              minute,
            },
            repeats: true,
            allowWhileIdle: true,
          },
          extra: {
            kind: 'task_reminder',
            taskId: task.id,
            guideScope: task.routineScope === 'morning' ? 'morning' : 'daily',
          },
        });
      }
    }

    if (toSchedule.length > 0) {
      await LocalNotifications.schedule({ notifications: toSchedule });
    }
  } catch {
    // noop
  }
}
