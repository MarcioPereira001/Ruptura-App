import type { AlarmSoundPreset, NotificationSoundPreset } from '../types/miracle';

export interface SoundOption<T extends string> {
  id: T;
  label: string;
  description: string;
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
  },
  {
    id: 'pulso_matinal',
    label: 'Pulso Matinal (Celular)',
    description: 'Toque moderno de smartphone com cadência constante.',
  },
  {
    id: 'energia_crescente',
    label: 'Energia Crescente',
    description: 'Arpejo enérgico que ganha presença a cada ciclo.',
  },
  {
    id: 'alarme_classico',
    label: 'Despertador Clássico',
    description: 'Bipe clássico de alarme para não deixar voltar a dormir.',
  },
  {
    id: 'sino_firme',
    label: 'Sino Firme',
    description: 'Campainha clara e persistente de chamada à ação.',
  },
];

let sharedAudioCtx: AudioContext | null = null;
let activeAlarmTimer: number | null = null;
let activeAlarmStopping = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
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

  osc.start(now);
  osc.stop(now + opts.duration + 0.03);
}

export function playNotificationSound(preset: NotificationSoundPreset = 'brisa_suave'): void {
  const ctx = getAudioContext();
  if (!ctx) return;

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

function playSingleAlarmCycle(preset: AlarmSoundPreset): number {
  const ctx = getAudioContext();
  if (!ctx) return 1800;

  switch (preset) {
    case 'alarme_classico':
      scheduleTone(ctx, { freq: 880, startOffset: 0, duration: 0.14, gainPeak: 0.14, type: 'square' });
      scheduleTone(ctx, { freq: 880, startOffset: 0.2, duration: 0.14, gainPeak: 0.14, type: 'square' });
      scheduleTone(ctx, { freq: 880, startOffset: 0.4, duration: 0.14, gainPeak: 0.14, type: 'square' });
      scheduleTone(ctx, { freq: 880, startOffset: 0.6, duration: 0.14, gainPeak: 0.14, type: 'square' });
      return 1500;
    case 'pulso_matinal':
      scheduleTone(ctx, { freq: 587.33, startOffset: 0, duration: 0.18, gainPeak: 0.13, type: 'triangle' });
      scheduleTone(ctx, { freq: 783.99, startOffset: 0.22, duration: 0.18, gainPeak: 0.14, type: 'triangle' });
      scheduleTone(ctx, { freq: 1046.5, startOffset: 0.44, duration: 0.28, gainPeak: 0.15, type: 'sine' });
      scheduleTone(ctx, { freq: 783.99, startOffset: 0.78, duration: 0.22, gainPeak: 0.12, type: 'triangle' });
      return 1650;
    case 'energia_crescente':
      scheduleTone(ctx, { freq: 440, startOffset: 0, duration: 0.16, gainPeak: 0.11, type: 'triangle' });
      scheduleTone(ctx, { freq: 554.37, startOffset: 0.16, duration: 0.16, gainPeak: 0.13, type: 'triangle' });
      scheduleTone(ctx, { freq: 659.25, startOffset: 0.32, duration: 0.18, gainPeak: 0.15, type: 'triangle' });
      scheduleTone(ctx, { freq: 880, startOffset: 0.52, duration: 0.36, gainPeak: 0.17, type: 'sine' });
      return 1600;
    case 'sino_firme':
      scheduleTone(ctx, { freq: 740, startOffset: 0, duration: 0.45, gainPeak: 0.14, type: 'sine' });
      scheduleTone(ctx, { freq: 1480, startOffset: 0, duration: 0.3, gainPeak: 0.06, type: 'sine' });
      scheduleTone(ctx, { freq: 740, startOffset: 0.55, duration: 0.45, gainPeak: 0.14, type: 'sine' });
      return 1550;
    case 'despertar_suave':
    default:
      scheduleTone(ctx, { freq: 392.0, startOffset: 0, duration: 0.32, gainPeak: 0.1, type: 'sine' });
      scheduleTone(ctx, { freq: 493.88, startOffset: 0.26, duration: 0.32, gainPeak: 0.12, type: 'sine' });
      scheduleTone(ctx, { freq: 587.33, startOffset: 0.52, duration: 0.38, gainPeak: 0.13, type: 'triangle' });
      scheduleTone(ctx, { freq: 783.99, startOffset: 0.84, duration: 0.48, gainPeak: 0.14, type: 'sine' });
      return 1900;
  }
}

export function previewAlarmSound(preset: AlarmSoundPreset = 'despertar_suave'): void {
  playSingleAlarmCycle(preset);
}

export function stopActiveAlarmSound(): void {
  activeAlarmStopping = true;
  if (activeAlarmTimer !== null) {
    window.clearInterval(activeAlarmTimer);
    activeAlarmTimer = null;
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

  const triggerCycle = () => {
    if (activeAlarmStopping) return;
    playSingleAlarmCycle(preset);
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([260, 120, 260, 120, 360]);
      } catch {
        // ignore vibration errors
      }
    }
  };

  const intervalMs = playSingleAlarmCycle(preset);
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([260, 120, 260, 120, 360]);
    } catch {
      // ignore
    }
  }

  activeAlarmTimer = window.setInterval(triggerCycle, intervalMs);
  return () => stopActiveAlarmSound();
}
