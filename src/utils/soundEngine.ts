import type { AlarmSoundPreset, NotificationSoundPreset } from '../types/miracle';

export interface SoundOption<T extends string> {
  id: T;
  label: string;
  description: string;
  intensity?: 'suave' | 'forte' | 'extremo';
}

export const NOTIFICATION_SOUND_CATALOG: SoundOption<NotificationSoundPreset>[] = [
  {
    id: 'brisa_suave',
    label: 'Brisa Suave (Padrão)',
    description: 'Acorde quente e macio para acolher sem assustar.',
  },
  {
    id: 'gota_cristal',
    label: 'Gota de Cristal',
    description: 'Duas notas cristalinas leves e puras.',
  },
  {
    id: 'harpa_amanhecer',
    label: 'Harpa do Amanhecer',
    description: 'Arpejo doce e sereno de 3 notas.',
  },
  {
    id: 'sino_zen',
    label: 'Sino Zen',
    description: 'Ressonância suave estilo tigela tibetana.',
  },
  {
    id: 'passaros_manha',
    label: 'Pássaros da Manhã',
    description: 'Gorjeio delicado que lembra luz entrando pela janela.',
  },
  {
    id: 'pulso_calmo',
    label: 'Pulso Calmo 528Hz',
    description: 'Toque minimalista e relaxante em baixa intensidade.',
  },
];

export const ALARM_SOUND_CATALOG: SoundOption<AlarmSoundPreset>[] = [
  {
    id: 'despertar_suave',
    label: 'Despertar Suave',
    description: 'Melodia crescente e firme, sem choque brusco.',
    intensity: 'suave',
  },
  {
    id: 'pulso_matinal',
    label: 'Pulso Matinal (Celular)',
    description: 'Toque moderno de smartphone com cadência constante.',
    intensity: 'suave',
  },
  {
    id: 'energia_crescente',
    label: 'Energia Crescente',
    description: 'Arpejo enérgico que ganha presença a cada ciclo.',
    intensity: 'forte',
  },
  {
    id: 'alarme_classico',
    label: 'Despertador Clássico',
    description: 'Bipe clássico agudo e incisivo para levantar já.',
    intensity: 'forte',
  },
  {
    id: 'sino_firme',
    label: 'Sino Firme',
    description: 'Campainha clara e persistente de chamada à ação.',
    intensity: 'forte',
  },
  {
    id: 'despertador_metal',
    label: 'Campainha Metálica Antiga',
    description: 'Martelo duplo acelerado estilo despertador analógico barulhento.',
    intensity: 'extremo',
  },
  {
    id: 'sirene_militar',
    label: 'Sirene de Alerta Máximo',
    description: 'Varredura aguda intensa estilo sirene para sono pesado.',
    intensity: 'extremo',
  },
  {
    id: 'buzina_navio',
    label: 'Buzina de Navio Grave',
    description: 'Acorde grave potentíssimo e impossível de ignorar.',
    intensity: 'extremo',
  },
  {
    id: 'turbo_eletrico',
    label: 'Turbo Elétrico',
    description: 'Pulsos eletrônicos rápidos em alta frequência.',
    intensity: 'extremo',
  },
  {
    id: 'tambores_guerra',
    label: 'Tambores de Guerra',
    description: 'Batida tribal forte e ritmada que desperta o corpo.',
    intensity: 'forte',
  },
  {
    id: 'gongo_imperial',
    label: 'Gongo Imperial',
    description: 'Impacto metálico profundo com ressonância longa.',
    intensity: 'forte',
  },
  {
    id: 'sino_igreja',
    label: 'Sinos da Catedral',
    description: 'Badaladas amplas e solenes em harmônicos graves.',
    intensity: 'forte',
  },
  {
    id: 'laser_futurista',
    label: 'Laser Futurista',
    description: 'Disparos sci-fi rápidos e vibrantes.',
    intensity: 'extremo',
  },
  {
    id: 'gaita_festa',
    label: 'Fanfarra do Campeão',
    description: 'Toque de corneta alegre e alto para começar vencendo!',
    intensity: 'forte',
  },
];

let sharedAudioCtx: AudioContext | null = null;
let activeAlarmTimer: ReturnType<typeof setInterval> | null = null;
let activeAlarmStopping = false;
let alarmRunId = 0;
let alarmResumePending = false;
let pendingNotificationPreset: NotificationSoundPreset | null = null;
let pendingNotificationOnEnded: (() => void) | undefined = undefined;
let notificationResumePending = false;
let unlockListenersAttached = false;
const activeAlarmNodes = new Set<{ osc: OscillatorNode; gain: GainNode }>();
const activeNotificationNodes = new Set<{ osc: OscillatorNode; gain: GainNode }>();
let notifAutoStopTimer: ReturnType<typeof setTimeout> | null = null;

function playSilentUnlockSample(ctx: AudioContext): void {
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // ignore silent unlock errors
  }
}

function detachUnlockListeners(): void {
  if (!unlockListenersAttached || typeof window === 'undefined') return;
  unlockListenersAttached = false;
  window.removeEventListener('touchend', handleGlobalUnlockGesture);
  window.removeEventListener('click', handleGlobalUnlockGesture);
  window.removeEventListener('pointerdown', handleGlobalUnlockGesture);
  window.removeEventListener('keydown', handleGlobalUnlockGesture);
}

function attachUnlockListeners(): void {
  if (unlockListenersAttached || typeof window === 'undefined') return;
  unlockListenersAttached = true;
  window.addEventListener('touchend', handleGlobalUnlockGesture, { passive: true });
  window.addEventListener('click', handleGlobalUnlockGesture, { passive: true });
  window.addEventListener('pointerdown', handleGlobalUnlockGesture, { passive: true });
  window.addEventListener('keydown', handleGlobalUnlockGesture, { passive: true });
}

function handleGlobalUnlockGesture(): void {
  void unlockAudioContext().then((running) => {
    if (running) {
      detachUnlockListeners();
    }
  });
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctx();
    try {
      sharedAudioCtx.addEventListener('statechange', () => {
        const st = sharedAudioCtx?.state as string | undefined;
        if (st === 'running') {
          detachUnlockListeners();
        } else if (st === 'suspended' || st === 'interrupted') {
          attachUnlockListeners();
        }
      });
    } catch {
      // ignore older Safari statechange limitations
    }
  }
  return sharedAudioCtx;
}

export function isAudioContextRunning(): boolean {
  return Boolean(sharedAudioCtx && sharedAudioCtx.state === 'running');
}

export async function unlockAudioContext(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  const state = ctx.state as string;
  if (state !== 'running') {
    playSilentUnlockSample(ctx);
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  const running = ctx.state === 'running';
  if (running) {
    detachUnlockListeners();
  }
  return running;
}

function scheduleTone(
  ctx: AudioContext,
  opts: {
    freq: number;
    endFreq?: number;
    startOffset: number;
    duration: number;
    gainPeak: number;
    type?: OscillatorType;
    trackForAlarm?: boolean;
  }
): void {
  const now = ctx.currentTime + opts.startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(opts.freq, now);
  if (opts.endFreq && opts.endFreq !== opts.freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, opts.endFreq), now + opts.duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(opts.gainPeak, now + Math.min(0.04, opts.duration * 0.22));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  const entry = { osc, gain };
  if (opts.trackForAlarm) {
    activeAlarmNodes.add(entry);
  } else {
    activeNotificationNodes.add(entry);
  }
  osc.onended = () => {
    activeAlarmNodes.delete(entry);
    activeNotificationNodes.delete(entry);
    try {
      osc.disconnect();
      gain.disconnect();
    } catch {
      // ignore disconnect errors
    }
  };

  osc.start(now);
  osc.stop(now + opts.duration + 0.03);
}

function scheduleNotificationPattern(ctx: AudioContext, preset: NotificationSoundPreset): void {
  switch (preset) {
    case 'gota_cristal':
      scheduleTone(ctx, { freq: 659.25, startOffset: 0, duration: 0.28, gainPeak: 0.08, type: 'sine' });
      scheduleTone(ctx, { freq: 987.77, startOffset: 0.14, duration: 0.42, gainPeak: 0.075, type: 'sine' });
      break;
    case 'harpa_amanhecer':
      scheduleTone(ctx, { freq: 392.0, startOffset: 0, duration: 0.48, gainPeak: 0.065, type: 'triangle' });
      scheduleTone(ctx, { freq: 493.88, startOffset: 0.12, duration: 0.48, gainPeak: 0.065, type: 'triangle' });
      scheduleTone(ctx, { freq: 587.33, startOffset: 0.24, duration: 0.62, gainPeak: 0.07, type: 'sine' });
      break;
    case 'sino_zen':
      scheduleTone(ctx, { freq: 432.0, startOffset: 0, duration: 1.2, gainPeak: 0.07, type: 'sine' });
      scheduleTone(ctx, { freq: 864.0, startOffset: 0.02, duration: 0.85, gainPeak: 0.025, type: 'sine' });
      break;
    case 'passaros_manha':
      scheduleTone(ctx, { freq: 1180, endFreq: 1620, startOffset: 0, duration: 0.14, gainPeak: 0.05, type: 'sine' });
      scheduleTone(ctx, { freq: 1480, endFreq: 1960, startOffset: 0.18, duration: 0.16, gainPeak: 0.05, type: 'sine' });
      scheduleTone(ctx, { freq: 1320, endFreq: 1580, startOffset: 0.4, duration: 0.2, gainPeak: 0.045, type: 'sine' });
      break;
    case 'pulso_calmo':
      scheduleTone(ctx, { freq: 528.0, startOffset: 0, duration: 0.36, gainPeak: 0.065, type: 'sine' });
      scheduleTone(ctx, { freq: 528.0, startOffset: 0.42, duration: 0.48, gainPeak: 0.05, type: 'sine' });
      break;
    case 'brisa_suave':
    default:
      scheduleTone(ctx, { freq: 329.63, startOffset: 0, duration: 0.55, gainPeak: 0.055, type: 'sine' });
      scheduleTone(ctx, { freq: 440.0, startOffset: 0.08, duration: 0.65, gainPeak: 0.055, type: 'triangle' });
      scheduleTone(ctx, { freq: 659.25, startOffset: 0.18, duration: 0.72, gainPeak: 0.045, type: 'sine' });
      break;
  }
}

export function stopNotificationSound(): void {
  pendingNotificationPreset = null;
  pendingNotificationOnEnded = undefined;
  if (notifAutoStopTimer !== null) {
    globalThis.clearTimeout(notifAutoStopTimer);
    notifAutoStopTimer = null;
  }
  for (const node of Array.from(activeNotificationNodes)) {
    try {
      node.osc.stop();
    } catch {
      // ignore
    }
    try {
      node.osc.disconnect();
      node.gain.disconnect();
    } catch {
      // ignore
    }
    activeNotificationNodes.delete(node);
  }
}

export function playNotificationSound(
  preset: NotificationSoundPreset = 'brisa_suave',
  onEnded?: () => void
): void {
  stopNotificationSound();
  const ctx = getAudioContext();
  if (!ctx) {
    onEnded?.();
    return;
  }

  const trigger = () => {
    scheduleNotificationPattern(ctx, preset);
    if (onEnded) {
      notifAutoStopTimer = globalThis.setTimeout(() => {
        notifAutoStopTimer = null;
        onEnded();
      }, 1350);
    }
  };

  if (ctx.state === 'running') {
    trigger();
    return;
  }

  pendingNotificationPreset = preset;
  pendingNotificationOnEnded = onEnded;
  if (notificationResumePending) return;
  notificationResumePending = true;

  void ctx
    .resume()
    .then(() => {
      const nextPreset = pendingNotificationPreset;
      const nextOnEnded = pendingNotificationOnEnded;
      pendingNotificationPreset = null;
      pendingNotificationOnEnded = undefined;
      if (nextPreset && ctx.state === 'running') {
        scheduleNotificationPattern(ctx, nextPreset);
        if (nextOnEnded) {
          notifAutoStopTimer = globalThis.setTimeout(() => {
            notifAutoStopTimer = null;
            nextOnEnded();
          }, 1350);
        }
      } else {
        nextOnEnded?.();
      }
    })
    .catch(() => {
      const nextOnEnded = pendingNotificationOnEnded;
      pendingNotificationPreset = null;
      pendingNotificationOnEnded = undefined;
      nextOnEnded?.();
    })
    .finally(() => {
      notificationResumePending = false;
    });
}

// Pré-desbloqueia AudioContext no primeiro gesto do usuário (essencial no iOS Safari / Android Chrome)
if (typeof window !== 'undefined') {
  attachUnlockListeners();
}

function scheduleAlarmPattern(ctx: AudioContext, preset: AlarmSoundPreset): number {
  switch (preset) {
    case 'alarme_classico':
      scheduleTone(ctx, { freq: 880, startOffset: 0, duration: 0.14, gainPeak: 0.14, type: 'square', trackForAlarm: true });
      scheduleTone(ctx, { freq: 880, startOffset: 0.2, duration: 0.14, gainPeak: 0.14, type: 'square', trackForAlarm: true });
      scheduleTone(ctx, { freq: 880, startOffset: 0.4, duration: 0.14, gainPeak: 0.14, type: 'square', trackForAlarm: true });
      scheduleTone(ctx, { freq: 880, startOffset: 0.6, duration: 0.14, gainPeak: 0.14, type: 'square', trackForAlarm: true });
      return 1500;
    case 'pulso_matinal':
      scheduleTone(ctx, { freq: 587.33, startOffset: 0, duration: 0.18, gainPeak: 0.13, type: 'triangle', trackForAlarm: true });
      scheduleTone(ctx, { freq: 783.99, startOffset: 0.22, duration: 0.18, gainPeak: 0.14, type: 'triangle', trackForAlarm: true });
      scheduleTone(ctx, { freq: 1046.5, startOffset: 0.44, duration: 0.28, gainPeak: 0.15, type: 'sine', trackForAlarm: true });
      scheduleTone(ctx, { freq: 783.99, startOffset: 0.78, duration: 0.22, gainPeak: 0.12, type: 'triangle', trackForAlarm: true });
      return 1650;
    case 'energia_crescente':
      scheduleTone(ctx, { freq: 440, startOffset: 0, duration: 0.16, gainPeak: 0.11, type: 'triangle', trackForAlarm: true });
      scheduleTone(ctx, { freq: 554.37, startOffset: 0.16, duration: 0.16, gainPeak: 0.13, type: 'triangle', trackForAlarm: true });
      scheduleTone(ctx, { freq: 659.25, startOffset: 0.32, duration: 0.18, gainPeak: 0.15, type: 'triangle', trackForAlarm: true });
      scheduleTone(ctx, { freq: 880, startOffset: 0.52, duration: 0.36, gainPeak: 0.17, type: 'sine', trackForAlarm: true });
      return 1600;
    case 'sino_firme':
      scheduleTone(ctx, { freq: 740, startOffset: 0, duration: 0.45, gainPeak: 0.16, type: 'sine', trackForAlarm: true });
      scheduleTone(ctx, { freq: 1480, startOffset: 0, duration: 0.3, gainPeak: 0.08, type: 'sine', trackForAlarm: true });
      scheduleTone(ctx, { freq: 740, startOffset: 0.55, duration: 0.45, gainPeak: 0.16, type: 'sine', trackForAlarm: true });
      return 1550;
    case 'despertador_metal':
      for (let i = 0; i < 10; i++) {
        scheduleTone(ctx, {
          freq: i % 2 === 0 ? 1560 : 1980,
          startOffset: i * 0.085,
          duration: 0.075,
          gainPeak: 0.24,
          type: 'square',
          trackForAlarm: true,
        });
      }
      return 1200;
    case 'sirene_militar':
      scheduleTone(ctx, { freq: 620, endFreq: 1480, startOffset: 0, duration: 0.55, gainPeak: 0.24, type: 'sawtooth', trackForAlarm: true });
      scheduleTone(ctx, { freq: 1480, endFreq: 620, startOffset: 0.56, duration: 0.55, gainPeak: 0.24, type: 'sawtooth', trackForAlarm: true });
      return 1250;
    case 'buzina_navio':
      scheduleTone(ctx, { freq: 130.8, startOffset: 0, duration: 0.85, gainPeak: 0.26, type: 'sawtooth', trackForAlarm: true });
      scheduleTone(ctx, { freq: 164.8, startOffset: 0, duration: 0.85, gainPeak: 0.22, type: 'sawtooth', trackForAlarm: true });
      scheduleTone(ctx, { freq: 196.0, startOffset: 0, duration: 0.85, gainPeak: 0.18, type: 'square', trackForAlarm: true });
      return 1400;
    case 'turbo_eletrico':
      for (let i = 0; i < 6; i++) {
        scheduleTone(ctx, {
          freq: 920 + i * 140,
          endFreq: 1180 + i * 160,
          startOffset: i * 0.14,
          duration: 0.11,
          gainPeak: 0.22,
          type: 'sawtooth',
          trackForAlarm: true,
        });
      }
      return 1200;
    case 'tambores_guerra':
      scheduleTone(ctx, { freq: 170, endFreq: 58, startOffset: 0, duration: 0.24, gainPeak: 0.28, type: 'triangle', trackForAlarm: true });
      scheduleTone(ctx, { freq: 155, endFreq: 55, startOffset: 0.26, duration: 0.22, gainPeak: 0.25, type: 'triangle', trackForAlarm: true });
      scheduleTone(ctx, { freq: 195, endFreq: 62, startOffset: 0.5, duration: 0.28, gainPeak: 0.28, type: 'triangle', trackForAlarm: true });
      scheduleTone(ctx, { freq: 240, endFreq: 75, startOffset: 0.82, duration: 0.26, gainPeak: 0.26, type: 'sawtooth', trackForAlarm: true });
      return 1350;
    case 'gongo_imperial':
      scheduleTone(ctx, { freq: 220, endFreq: 195, startOffset: 0, duration: 1.35, gainPeak: 0.24, type: 'triangle', trackForAlarm: true });
      scheduleTone(ctx, { freq: 332, endFreq: 310, startOffset: 0.02, duration: 1.1, gainPeak: 0.16, type: 'sine', trackForAlarm: true });
      scheduleTone(ctx, { freq: 528, endFreq: 498, startOffset: 0.03, duration: 0.85, gainPeak: 0.12, type: 'square', trackForAlarm: true });
      return 1750;
    case 'sino_igreja':
      scheduleTone(ctx, { freq: 293.66, startOffset: 0, duration: 0.72, gainPeak: 0.22, type: 'triangle', trackForAlarm: true });
      scheduleTone(ctx, { freq: 587.33, startOffset: 0, duration: 0.55, gainPeak: 0.12, type: 'sine', trackForAlarm: true });
      scheduleTone(ctx, { freq: 246.94, startOffset: 0.78, duration: 0.78, gainPeak: 0.22, type: 'triangle', trackForAlarm: true });
      scheduleTone(ctx, { freq: 493.88, startOffset: 0.78, duration: 0.6, gainPeak: 0.12, type: 'sine', trackForAlarm: true });
      return 1850;
    case 'laser_futurista':
      for (let i = 0; i < 5; i++) {
        scheduleTone(ctx, {
          freq: 1950,
          endFreq: 280,
          startOffset: i * 0.2,
          duration: 0.16,
          gainPeak: 0.22,
          type: 'sawtooth',
          trackForAlarm: true,
        });
      }
      return 1300;
    case 'gaita_festa':
      scheduleTone(ctx, { freq: 523.25, startOffset: 0, duration: 0.16, gainPeak: 0.2, type: 'sawtooth', trackForAlarm: true });
      scheduleTone(ctx, { freq: 659.25, startOffset: 0.18, duration: 0.16, gainPeak: 0.2, type: 'sawtooth', trackForAlarm: true });
      scheduleTone(ctx, { freq: 783.99, startOffset: 0.36, duration: 0.18, gainPeak: 0.22, type: 'sawtooth', trackForAlarm: true });
      scheduleTone(ctx, { freq: 1046.5, startOffset: 0.56, duration: 0.48, gainPeak: 0.24, type: 'sawtooth', trackForAlarm: true });
      return 1450;
    case 'despertar_suave':
    default:
      scheduleTone(ctx, { freq: 392.0, startOffset: 0, duration: 0.32, gainPeak: 0.1, type: 'sine', trackForAlarm: true });
      scheduleTone(ctx, { freq: 493.88, startOffset: 0.26, duration: 0.32, gainPeak: 0.12, type: 'sine', trackForAlarm: true });
      scheduleTone(ctx, { freq: 587.33, startOffset: 0.52, duration: 0.38, gainPeak: 0.13, type: 'triangle', trackForAlarm: true });
      scheduleTone(ctx, { freq: 783.99, startOffset: 0.84, duration: 0.48, gainPeak: 0.14, type: 'sine', trackForAlarm: true });
      return 1900;
  }
}

function getAlarmCycleDurationMs(preset: AlarmSoundPreset): number {
  switch (preset) {
    case 'alarme_classico':
      return 1500;
    case 'pulso_matinal':
      return 1650;
    case 'energia_crescente':
      return 1600;
    case 'sino_firme':
      return 1550;
    case 'despertador_metal':
    case 'turbo_eletrico':
      return 1200;
    case 'sirene_militar':
      return 1250;
    case 'laser_futurista':
      return 1300;
    case 'tambores_guerra':
      return 1350;
    case 'buzina_navio':
      return 1400;
    case 'gaita_festa':
      return 1450;
    case 'gongo_imperial':
      return 1750;
    case 'sino_igreja':
      return 1850;
    case 'despertar_suave':
    default:
      return 1900;
  }
}

function playSingleAlarmCycle(preset: AlarmSoundPreset, runId: number): number {
  const ctx = getAudioContext();
  const durationMs = getAlarmCycleDurationMs(preset);
  if (!ctx) return durationMs;

  if (ctx.state === 'running') {
    return scheduleAlarmPattern(ctx, preset);
  }

  if (!alarmResumePending) {
    alarmResumePending = true;
    void ctx
      .resume()
      .then(() => {
        if (!activeAlarmStopping && alarmRunId === runId && ctx.state === 'running') {
          scheduleAlarmPattern(ctx, preset);
        }
      })
      .catch(() => {})
      .finally(() => {
        alarmResumePending = false;
      });
  }
  return durationMs;
}

export function previewAlarmSound(preset: AlarmSoundPreset = 'despertar_suave'): void {
  stopActiveAlarmSound();
  activeAlarmStopping = false;
  const runId = ++alarmRunId;
  playSingleAlarmCycle(preset, runId);
}

export function stopActiveAlarmSound(): void {
  activeAlarmStopping = true;
  alarmRunId += 1;
  alarmResumePending = false;
  if (activeAlarmTimer !== null) {
    globalThis.clearInterval(activeAlarmTimer);
    activeAlarmTimer = null;
  }
  for (const node of Array.from(activeAlarmNodes)) {
    try {
      node.osc.stop();
    } catch {
      // ignore already stopped oscillator
    }
    try {
      node.osc.disconnect();
    } catch {
      // ignore
    }
    try {
      node.gain.disconnect();
    } catch {
      // ignore
    }
    activeAlarmNodes.delete(node);
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0);
    } catch {
      // ignore vibration API restrictions
    }
  }
}

export function startAlarmLoop(preset: AlarmSoundPreset = 'despertar_suave'): () => void {
  stopActiveAlarmSound();
  activeAlarmStopping = false;
  const runId = ++alarmRunId;

  const triggerCycle = () => {
    if (activeAlarmStopping || alarmRunId !== runId) return;
    playSingleAlarmCycle(preset, runId);
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([260, 120, 260, 120, 360]);
      } catch {
        // ignore vibration errors
      }
    }
  };

  const intervalMs = playSingleAlarmCycle(preset, runId);
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([260, 120, 260, 120, 360]);
    } catch {
      // ignore
    }
  }

  activeAlarmTimer = globalThis.setInterval(triggerCycle, intervalMs);
  return () => stopActiveAlarmSound();
}
