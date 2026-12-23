import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { MorningTask, TaskFormat } from '../types/miracle';
import { reportClientTelemetry } from './clientTelemetry';

interface RupturaGuideNativePlugin {
  startOrUpdateGuideForeground(options: {
    guideScope: 'morning' | 'daily';
    taskId: string;
    taskTitle: string;
    taskFormat: string;
    stepIndex: number;
    totalSteps: number;
    secondsLeft: number;
    totalSeconds: number;
    running: boolean;
    isYoutubeAudio: boolean;
  }): Promise<{ started: boolean }>;
  stopGuideForeground(): Promise<{ stopped: boolean }>;
  openGuideChannelSettings(): Promise<{ opened: boolean }>;
}

const RupturaGuideNative = registerPlugin<RupturaGuideNativePlugin>('RupturaAlarm');

const LIVE_GUIDE_NOTIF_ID = 880100;
const LIVE_GUIDE_CHANNEL_ID = 'ruptura_guide_live_fgs_v3';
const LIVE_GUIDE_WEB_TAG = 'ruptura-guide-live-sticky';
const LIVE_GUIDE_ACTION_TYPE_ID = 'RUPTURA_GUIDE_LIVE';
const PAUSED_AUTO_DISMISS_MS = 10 * 60 * 1000; // 10 minutos pausado -> fecha notificação fixa
const TASK_REMINDER_ID_BASE = 870000;
const TASK_REMINDER_ID_MAX = 879999;

let nativeGuideInitPromise: Promise<void> | null = null;
let sharedGuideAudioCtx: AudioContext | null = null;
let taskReminderSyncSeq = 0;
let lastWebTickUpdateMs = 0;
let lastNativeSyncMs = 0;
let lastNativeSyncSig = '';
let pausedAutoCloseTimer: number | null = null;
let pausedSinceMs: number | null = null;

/**
 * Regra exata de avisos sonoros durante o Guia (sem loop e sem sobrepor YouTube):
 * - Nos últimos 5 minutos (300s..60s): 1 aviso discreto a cada minuto exato (5m, 4m, 3m, 2m, 1m).
 * - Nos últimos 30 segundos (30s..10s): 1 aviso discreto a cada 10 segundos (30s, 20s, 10s).
 * Nunca toca no instante inicial exato da tarefa (secondsLeft === totalSeconds).
 */
export function shouldPlayGuideCountdownCue(secondsLeft: number, totalSeconds: number): boolean {
  if (!Number.isFinite(secondsLeft) || !Number.isFinite(totalSeconds)) return false;
  const sec = Math.floor(secondsLeft);
  if (sec <= 0 || sec >= totalSeconds) return false;
  if (sec <= 300 && sec >= 60 && sec % 60 === 0) return true;
  if (sec <= 30 && sec >= 10 && sec % 10 === 0) return true;
  return false;
}

export async function openNativeGuideChannelSettings(): Promise<boolean> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return false;
  try {
    const res = await RupturaGuideNative.openGuideChannelSettings();
    return Boolean(res?.opened);
  } catch {
    return false;
  }
}

function cancelPausedAutoCloseTimer(): void {
  if (pausedAutoCloseTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(pausedAutoCloseTimer);
  }
  pausedAutoCloseTimer = null;
  pausedSinceMs = null;
}

function armPausedAutoCloseTimer(): void {
  if (typeof window === 'undefined') return;
  if (pausedSinceMs === null) {
    pausedSinceMs = Date.now();
  }
  const remaining = PAUSED_AUTO_DISMISS_MS - (Date.now() - pausedSinceMs);
  if (remaining <= 0) {
    void clearLiveGuideNotification();
    return;
  }
  if (pausedAutoCloseTimer !== null) {
    window.clearTimeout(pausedAutoCloseTimer);
  }
  pausedAutoCloseTimer = window.setTimeout(() => {
    pausedAutoCloseTimer = null;
    pausedSinceMs = null;
    void clearLiveGuideNotification();
  }, remaining);
}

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
  /** Force immediate silent update (e.g. when pausing) */
  forceSilentUpdate?: boolean;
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

function getSharedGuideAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  try {
    if (!sharedGuideAudioCtx || sharedGuideAudioCtx.state === 'closed') {
      sharedGuideAudioCtx = new AudioCtx();
    }
    if (sharedGuideAudioCtx.state === 'suspended') {
      void sharedGuideAudioCtx.resume().catch(() => {});
    }
    return sharedGuideAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Sons personalizados via Web Audio API (com AudioContext singleton) de acordo com o tipo de tarefa
 * e evento (início da etapa, aviso de fim, conclusão ou lembrete estilo alarme suave).
 */
export function playGuideTaskSound(
  taskFormat: TaskFormat | undefined,
  event: 'start' | 'countdown_cue' | 'finish' | 'complete' | 'reminder'
): void {
  const ctx = getSharedGuideAudioContext();
  if (!ctx) return;

  try {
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

    if (event === 'countdown_cue') {
      // Aviso curto e suave para marcos de 5m..1m e 30s/20s/10s (não atrapalha áudio do YouTube)
      scheduleTone(783.99, 0, 0.14, 'sine', 0.09);
      scheduleTone(1046.5, 0.12, 0.18, 'sine', 0.08);
      return;
    }

    if (event === 'reminder') {
      scheduleTone(659.25, 0, 0.22, 'triangle', 0.18);
      scheduleTone(880, 0.24, 0.22, 'triangle', 0.18);
      scheduleTone(1046.5, 0.48, 0.36, 'sine', 0.2);
      scheduleTone(880, 0.9, 0.24, 'triangle', 0.16);
      scheduleTone(1046.5, 1.16, 0.4, 'sine', 0.2);
      return;
    }

    if (event === 'complete') {
      scheduleTone(523.25, 0, 0.16, 'sine', 0.14);
      scheduleTone(659.25, 0.12, 0.18, 'sine', 0.15);
      scheduleTone(783.99, 0.24, 0.3, 'sine', 0.16);
      return;
    }

    if (event === 'finish') {
      if (taskFormat === 'timer_exercise') {
        scheduleTone(880, 0, 0.14, 'square', 0.1);
        scheduleTone(880, 0.18, 0.14, 'square', 0.1);
        scheduleTone(1174.66, 0.36, 0.32, 'triangle', 0.16);
      } else if (taskFormat === 'video_youtube') {
        scheduleTone(432, 0, 0.75, 'sine', 0.14);
        scheduleTone(648, 0.1, 0.65, 'sine', 0.08);
      } else {
        scheduleTone(587.33, 0, 0.24, 'sine', 0.14);
        scheduleTone(880, 0.22, 0.42, 'sine', 0.16);
      }
      return;
    }

    if (taskFormat === 'timer_exercise') {
      scheduleTone(440, 0, 0.1, 'triangle', 0.12);
      scheduleTone(659.25, 0.12, 0.18, 'triangle', 0.14);
    } else if (taskFormat === 'video_youtube') {
      scheduleTone(528, 0, 0.35, 'sine', 0.11);
    } else {
      scheduleTone(523.25, 0, 0.16, 'sine', 0.11);
      scheduleTone(659.25, 0.14, 0.2, 'sine', 0.11);
    }
  } catch {
    // autoplay blocked or unsupported
  }
}

async function ensureNativeGuideActionTypes(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  if (nativeGuideInitPromise) return nativeGuideInitPromise;
  nativeGuideInitPromise = (async () => {
    // No Android, o canal silencioso prioritário (ruptura_guide_live_fgs_v3) é criado exclusivamente
    // pelo RupturaGuideForegroundService para garantir IMPORTANCE_HIGH + setSound(null, null) imutáveis.
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: LIVE_GUIDE_ACTION_TYPE_ID,
          actions: [
            { id: 'guide-complete', title: '✅ Concluir', foreground: false },
            { id: 'guide-skip', title: '⏭️ Não farei', foreground: false },
            { id: 'guide-stop', title: '⏹️ Parar Guia', foreground: false, destructive: true },
          ],
        },
      ],
    });
    await LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
      const actionId = event.actionId;
      const extra = (event.notification?.extra || {}) as {
        kind?: string;
        taskId?: string;
        guideScope?: 'morning' | 'daily';
      };
      if (extra.kind === 'live_guide') {
        if (actionId === 'guide-complete' || actionId === 'guide-skip' || actionId === 'guide-stop') {
          const mappedAction =
            actionId === 'guide-complete'
              ? 'complete'
              : actionId === 'guide-skip'
                ? 'skip'
                : 'stop';
          if (mappedAction === 'stop') {
            void clearLiveGuideNotification();
          }
          window.dispatchEvent(
            new CustomEvent('ruptura:guide-notification-action', {
              detail: {
                action: mappedAction,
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
  })().catch(() => {
    nativeGuideInitPromise = null;
  });
  return nativeGuideInitPromise;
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
        { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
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
 * em canal/tag 100% isolado das demais notificações do app.
 * - Permanece fixa (não descartável) enquanto o Guia estiver aberto.
 * - Se pausado por 10 minutos consecutivos, fecha automaticamente.
 * - Ao dar Stop ou fechar o Guia, é removida imediatamente via clearLiveGuideNotification().
 */
export async function syncLiveGuideNotification(state: LiveGuideNotificationState): Promise<void> {
  if (state.running) {
    cancelPausedAutoCloseTimer();
  } else {
    armPausedAutoCloseTimer();
    // Se já estourou 10 minutos pausado, não republica a notificação
    if (pausedSinceMs !== null && Date.now() - pausedSinceMs >= PAUSED_AUTO_DISMISS_MS) {
      await clearLiveGuideNotification();
      return;
    }
  }

  const now = Date.now();
  const isExplicitPlay = state.running && Boolean(state.forceSilentUpdate);
  if (isExplicitPlay) {
    // Garante que dar Play SEMPRE republica a notificação fixa, mesmo se o usuário a tiver dispensado antes
    lastNativeSyncSig = '';
    lastNativeSyncMs = 0;
    lastWebTickUpdateMs = 0;
  }
  const syncSig = `${state.guideScope}|${state.taskId}|${state.stepIndex}|${state.running ? '1' : '0'}|${state.isYoutubeAudio ? '1' : '0'}`;
  const stateChanged = syncSig !== lastNativeSyncSig;

  // 1. Android Nativo: Foreground Service dedicado (prioritário, 100% silencioso no canal, realmente fixo, sempre expandido e com cronômetro nativo de 1s)
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android') {
    // No Android, o Foreground Service já decrementa 1s nativamente — reenviamos imediatamente em qualquer mudança de estado/etapa, ou a cada 15s para resync
    if (!state.forceAlert && !state.forceSilentUpdate && !stateChanged && now - lastNativeSyncMs < 15000) {
      return;
    }
    lastNativeSyncSig = syncSig;
    lastNativeSyncMs = now;
    try {
      const fgsRes = await RupturaGuideNative.startOrUpdateGuideForeground({
        guideScope: state.guideScope,
        taskId: state.taskId,
        taskTitle: state.taskTitle,
        taskFormat: state.taskFormat,
        stepIndex: state.stepIndex,
        totalSteps: state.totalSteps,
        secondsLeft: Math.max(0, Math.floor(state.secondsLeft)),
        totalSeconds: Math.max(1, Math.floor(state.totalSeconds)),
        running: state.running,
        isYoutubeAudio: state.isYoutubeAudio,
      });
      if (fgsRes && fgsRes.started === false) {
        reportClientTelemetry({
          level: 'WARN',
          source: 'guide.android_fgs',
          message: 'ForegroundService do Guia retornou started=false no Android',
          meta: { guideScope: state.guideScope, running: state.running, isYoutubeAudio: state.isYoutubeAudio },
        });
      }
    } catch (err) {
      reportClientTelemetry({
        level: 'ERROR',
        source: 'guide.android_fgs',
        message: err instanceof Error ? err.message : 'Falha ao iniciar ForegroundService do Guia',
        meta: { guideScope: state.guideScope, running: state.running },
      });
    }
    return;
  }

  // Evita spam excessivo no OS Web/iOS: atualiza imediatamente se mudou etapa/estado, ou a cada 5s nos ticks normais
  if (!state.forceAlert && !state.forceSilentUpdate && !stateChanged && now - lastWebTickUpdateMs < 4800) {
    return;
  }
  lastWebTickUpdateMs = now;
  lastNativeSyncSig = syncSig;

  const timerText = formatMMSS(state.secondsLeft);
  const guideLabel = state.guideScope === 'daily' ? 'Guia Diário' : 'Guia Matinal';
  const formatLabel = FORMAT_BADGE_LABEL[state.taskFormat] || 'Tarefa';
  const statusTag = state.running
    ? 'Em andamento'
    : 'Pausado (some em 10 min se não retomar)';
  const title = `⏱️ ${timerText} · ${state.taskTitle}`;
  const body = `${guideLabel} (${state.stepIndex + 1}/${state.totalSteps}) · ${formatLabel} · ${statusTag}${
    state.isYoutubeAudio ? ' · 🎧 Modo Som YouTube' : ''
  }`;

  // 2. iOS Nativo via Capacitor LocalNotifications (100% silencioso nas atualizações para nunca tocar em loop)
  if (Capacitor.isNativePlatform()) {
    if (!state.forceAlert && !state.forceSilentUpdate && !stateChanged) {
      return;
    }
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
            ongoing: true,
            autoCancel: false,
            silent: true,
            actionTypeId: LIVE_GUIDE_ACTION_TYPE_ID,
            extra: {
              kind: 'live_guide',
              channel: LIVE_GUIDE_CHANNEL_ID,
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

  // 3. Web / PWA via Service Worker (tag isolada + fixa requireInteraction + sempre SILENCIOSA para nunca tocar em loop)
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'default' && isExplicitPlay) {
    try {
      await Notification.requestPermission();
    } catch {
      // noop
    }
  }
  if (Notification.permission !== 'granted') {
    if (isExplicitPlay && Notification.permission === 'denied') {
      reportClientTelemetry({
        level: 'WARN',
        source: 'guide.web_notif_denied',
        message: 'Permissão de notificação negada no navegador ao iniciar Guia',
        meta: { guideScope: state.guideScope },
      });
    }
    return;
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        if (isExplicitPlay) {
          try {
            const existing = await reg.getNotifications({ tag: LIVE_GUIDE_WEB_TAG });
            for (const n of existing) n.close();
          } catch {
            // noop
          }
        }
        const options: NotificationOptions & {
          actions?: Array<{ action: string; title: string }>;
          renotify?: boolean;
        } = {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: LIVE_GUIDE_WEB_TAG,
          requireInteraction: true,
          silent: true,
          renotify: isExplicitPlay,
          data: {
            kind: 'live_guide',
            channel: LIVE_GUIDE_CHANNEL_ID,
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
      icon: '/pwa-192x192.png',
      tag: LIVE_GUIDE_WEB_TAG,
      requireInteraction: true,
      silent: true,
    });
  } catch {
    // noop
  }
}

export async function clearLiveGuideNotification(): Promise<void> {
  cancelPausedAutoCloseTimer();
  lastWebTickUpdateMs = 0;
  lastNativeSyncMs = 0;
  lastNativeSyncSig = '';
  clearGuideMediaSession();

  if (Capacitor.isNativePlatform()) {
    if (Capacitor.getPlatform() === 'android') {
      try {
        await RupturaGuideNative.stopGuideForeground();
      } catch {
        // noop
      }
    }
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
      const list = await reg.getNotifications({ tag: LIVE_GUIDE_WEB_TAG });
      for (const n of list) n.close();
    } catch {
      // noop
    }
  }
}

/**
 * Suspende temporariamente os lembretes nativos de outras tarefas enquanto um Guia (Matinal ou Diário)
 * estiver ativamente em Play, evitando interrupções paralelas.
 */
export async function suspendNativeTaskReminders(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const seqToken = ++taskReminderSyncSeq;
  try {
    const pending = await LocalNotifications.getPending();
    if (seqToken !== taskReminderSyncSeq) return;
    const toCancel = pending.notifications
      .filter((n) => n.id >= TASK_REMINDER_ID_BASE && n.id <= TASK_REMINDER_ID_MAX)
      .map((n) => ({ id: n.id }));
    if (toCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: toCancel });
    }
  } catch {
    // noop
  }
}

/**
 * Agenda lembretes sonoros nativos (estilo alarme com notificação + som) no Android/iOS
 * para todas as tarefas com `reminderEnabled === true` e `reminderTime`.
 */
export async function syncNativeTaskReminders(tasks: MorningTask[]): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const seqToken = ++taskReminderSyncSeq;
  try {
    await ensureNativeGuideActionTypes();
    if (seqToken !== taskReminderSyncSeq) return;
    const perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted' || seqToken !== taskReminderSyncSeq) return;

    const pending = await LocalNotifications.getPending();
    if (seqToken !== taskReminderSyncSeq) return;
    const toCancel = pending.notifications
      .filter((n) => n.id >= TASK_REMINDER_ID_BASE && n.id <= TASK_REMINDER_ID_MAX)
      .map((n) => ({ id: n.id }));
    if (toCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: toCancel });
    }
    if (seqToken !== taskReminderSyncSeq) return;

    // Respeita teto coordenado de 64 notificações no iOS (32 alarmes + 16 lembretes de tarefas + 16 reservados)
    const maxSlots = Capacitor.getPlatform() === 'ios' ? 16 : 60;
    const toSchedule: Parameters<typeof LocalNotifications.schedule>[0]['notifications'] = [];
    let seq = 0;

    for (const task of tasks) {
      if (!task.active || !task.reminderEnabled) continue;
      const timeStr = (task.reminderTime || task.scheduledTime || '').trim();
      const m = timeStr.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
      if (!m) continue;
      const hour = Number(m[1]);
      const minute = Number(m[2]);
      const rawDays =
        Array.isArray(task.daysOfWeek) && task.daysOfWeek.length > 0
          ? Array.from(
              new Set(
                task.daysOfWeek
                  .map((d) => Math.round(Number(d)))
                  .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
              )
            )
          : [0, 1, 2, 3, 4, 5, 6];
      const days = rawDays.length > 0 ? rawDays : [0, 1, 2, 3, 4, 5, 6];

      for (const day of days) {
        if (seq >= maxSlots) break;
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

    if (toSchedule.length > 0 && seqToken === taskReminderSyncSeq) {
      await LocalNotifications.schedule({ notifications: toSchedule });
    }
  } catch {
    // noop
  }
}
