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
    label: 'Brisa Suave (Estéreo)',
    description: 'Acorde Maj9 envolvente em estéreo quente estilo smartphone.',
  },
  {
    id: 'gota_cristal',
    label: 'Gota de Cristal',
    description: 'Celesta cristalina com eco ping-pong esquerda ↔ direita.',
  },
  {
    id: 'harpa_amanhecer',
    label: 'Harpa do Amanhecer',
    description: 'Arpejo panorâmico doce que percorre o campo estéreo.',
  },
  {
    id: 'sino_zen',
    label: 'Sino Zen Binaural',
    description: 'Tigela tibetana estéreo com harmônicos suaves.',
  },
  {
    id: 'passaros_manha',
    label: 'Pássaros da Manhã',
    description: 'Gorjeio estéreo L/R que lembra luz entrando pela janela.',
  },
  {
    id: 'pulso_calmo',
    label: 'Pulso Calmo 528Hz',
    description: 'Pad harmônico 528Hz limpo e espacial.',
  },
];

export const ALARM_SOUND_CATALOG: SoundOption<AlarmSoundPreset>[] = [
  {
    id: 'despertar_suave',
    label: 'Despertar Suave (Marimba)',
    description: 'Marimba estéreo crescente estilo iPhone, firme e agradável.',
    intensity: 'suave',
  },
  {
    id: 'pulso_matinal',
    label: 'Pulso Matinal (Smartphone)',
    description: 'Toque moderno estéreo com baixo quente e brilho cristalino.',
    intensity: 'suave',
  },
  {
    id: 'energia_crescente',
    label: 'Energia Crescente',
    description: 'Arpejo pop estéreo com acordes vibrantes que sobem de energia.',
    intensity: 'forte',
  },
  {
    id: 'alarme_classico',
    label: 'Despertador Digital Estéreo',
    description: 'Pulsos digitais duplos em estéreo para levantar já.',
    intensity: 'forte',
  },
  {
    id: 'sino_firme',
    label: 'Sino Firme de Chamada',
    description: 'Sinos harmônicos em estéreo com presença clara.',
    intensity: 'forte',
  },
  {
    id: 'despertador_metal',
    label: 'Campainha Metálica Antiga',
    description: 'Martelo duplo estéreo estilo despertador analógico barulhento.',
    intensity: 'extremo',
  },
  {
    id: 'sirene_militar',
    label: 'Sirene de Alerta Máximo',
    description: 'Varredura estéreo intensa com chorus para sono pesado.',
    intensity: 'extremo',
  },
  {
    id: 'buzina_navio',
    label: 'Buzina de Navio Grave',
    description: 'Acorde grave estéreo potentíssimo e impossível de ignorar.',
    intensity: 'extremo',
  },
  {
    id: 'turbo_eletrico',
    label: 'Turbo Elétrico',
    description: 'Synth estéreo acelerado com impacto eletrônico.',
    intensity: 'extremo',
  },
  {
    id: 'tambores_guerra',
    label: 'Tambores de Guerra',
    description: 'Percussão épica estéreo com sub-bass e ataque firme.',
    intensity: 'forte',
  },
  {
    id: 'gongo_imperial',
    label: 'Gongo Imperial',
    description: 'Impacto metálico profundo com cauda estéreo ampla.',
    intensity: 'forte',
  },
  {
    id: 'sino_igreja',
    label: 'Sinos da Catedral',
    description: 'Badaladas polifônicas solenes em harmônicos estéreo.',
    intensity: 'forte',
  },
  {
    id: 'laser_futurista',
    label: 'Laser Futurista',
    description: 'Disparos sci-fi panorâmicos L/R rápidos e vibrantes.',
    intensity: 'extremo',
  },
  {
    id: 'gaita_festa',
    label: 'Fanfarra do Campeão',
    description: 'Metais triunfais em acorde estéreo para começar vencendo!',
    intensity: 'forte',
  },
  {
    id: 'despertador_galo',
    label: 'Amanhecer na Fazenda',
    description: 'Melodia vibrante com chamado matinal em estéreo.',
    intensity: 'forte',
  },
  {
    id: 'sirene_bombeiro',
    label: 'Sirene de Emergência Dupla',
    description: 'Alternância Hi-Lo estéreo contínua e penetrante.',
    intensity: 'extremo',
  },
  {
    id: 'sino_boxe',
    label: 'Gongo de Ringue 3x',
    description: 'Três batidas metálicas estéreo estilo início de luta.',
    intensity: 'extremo',
  },
  {
    id: 'corneta_exercito',
    label: 'Toque de Alvorada Militar',
    description: 'Clarim estéreo harmonizado para levantar imediatamente.',
    intensity: 'extremo',
  },
  {
    id: 'radar_submarino',
    label: 'Sonar de Submarino',
    description: 'Ping cristalino com eco estéreo espacial profundo.',
    intensity: 'forte',
  },
  {
    id: 'alarme_banco',
    label: 'Alarme de Cofre Metálico',
    description: 'Disparo industrial estéreo impossível de dormir junto.',
    intensity: 'extremo',
  },
  {
    id: 'guitarra_rock',
    label: 'Riff Elétrico Acorda Já',
    description: 'Power chords estéreo L/R em ritmo empolgante.',
    intensity: 'forte',
  },
  {
    id: 'batida_eletronica',
    label: 'Drop Eletrônico 140 BPM',
    description: 'Kick encorpado + synth arp estéreo estilo festival.',
    intensity: 'forte',
  },
  {
    id: 'cristal_tibetano',
    label: 'Tigela Tibetana Firme',
    description: 'Vibração harmônica binaural contínua e envolvente.',
    intensity: 'suave',
  },
  {
    id: 'chuva_trovao',
    label: 'Impacto de Trovão',
    description: 'Estrondo estéreo realista + raio energético.',
    intensity: 'extremo',
  },
];

let sharedAudioCtx: AudioContext | null = null;
let stereoBusInput: GainNode | null = null;
let noiseBufferCache: AudioBuffer | null = null;

let activeAlarmTimer: ReturnType<typeof setInterval> | null = null;
let activeAlarmStopping = false;
let alarmRunId = 0;
let alarmResumePending = false;
let pendingNotificationPreset: NotificationSoundPreset | null = null;
let pendingNotificationOnEnded: (() => void) | undefined = undefined;
let notificationResumePending = false;
let unlockListenersAttached = false;

interface TrackedAudioNode {
  stop: () => void;
  disconnect: () => void;
}
const activeAlarmNodes = new Set<TrackedAudioNode>();
const activeNotificationNodes = new Set<TrackedAudioNode>();
let notifAutoStopTimer: ReturnType<typeof setTimeout> | null = null;
let idleSuspendTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleAudioIdleSuspend(delayMs = 18_000): void {
  if (idleSuspendTimer) {
    globalThis.clearTimeout(idleSuspendTimer);
    idleSuspendTimer = null;
  }
  idleSuspendTimer = globalThis.setTimeout(() => {
    idleSuspendTimer = null;
    if (
      sharedAudioCtx &&
      sharedAudioCtx.state === 'running' &&
      activeAlarmNodes.size === 0 &&
      activeNotificationNodes.size === 0 &&
      activeAlarmTimer === null
    ) {
      void sharedAudioCtx.suspend().catch(() => {});
    }
  }, delayMs);
}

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

function buildStereoMasterBus(ctx: AudioContext): GainNode {
  const input = ctx.createGain();
  input.gain.value = 0.92;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 18;
  compressor.ratio.value = 4.5;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.18;

  // Dry path
  input.connect(compressor);

  // Subtle Stereo Ping-Pong Delay/Space (gives lush modern smartphone tone)
  try {
    const delayL = ctx.createDelay(0.5);
    const delayR = ctx.createDelay(0.5);
    delayL.delayTime.value = 0.14;
    delayR.delayTime.value = 0.21;

    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.value = 0.22;
    fbR.gain.value = 0.2;

    const wetFilter = ctx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 3400;

    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.22;

    input.connect(wetFilter);
    wetFilter.connect(delayL);
    wetFilter.connect(delayR);

    delayL.connect(fbL);
    fbL.connect(delayR);
    delayR.connect(fbR);
    fbR.connect(delayL);

    if (typeof ctx.createStereoPanner === 'function') {
      const panL = ctx.createStereoPanner();
      const panR = ctx.createStereoPanner();
      panL.pan.value = -0.68;
      panR.pan.value = 0.68;
      delayL.connect(panL);
      delayR.connect(panR);
      panL.connect(wetGain);
      panR.connect(wetGain);
    } else {
      delayL.connect(wetGain);
      delayR.connect(wetGain);
    }
    wetGain.connect(compressor);
  } catch {
    // Fallback to dry compressor path
  }

  compressor.connect(ctx.destination);
  return input;
}

function configurePlaybackAudioSession(): void {
  if (typeof navigator === 'undefined') return;
  try {
    const navWithSession = navigator as unknown as { audioSession?: { type: string } };
    if (navWithSession.audioSession && navWithSession.audioSession.type !== 'playback') {
      // No iOS 17+ WebKit, 'playback' permite que o alarme/áudio toque mesmo com a chave física de silencioso ativa
      navWithSession.audioSession.type = 'playback';
    }
  } catch {
    // ignore unsupported browsers
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  configurePlaybackAudioSession();
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctx();
    stereoBusInput = buildStereoMasterBus(sharedAudioCtx);
    noiseBufferCache = null;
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

function getMasterDestination(ctx: AudioContext): AudioNode {
  if (!stereoBusInput || stereoBusInput.context !== ctx) {
    stereoBusInput = buildStereoMasterBus(ctx);
  }
  return stereoBusInput;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const length = Math.floor(ctx.sampleRate * 1.2);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Pink-ish warmth
      last = (last + 0.08 * white) / 1.08;
      data[i] = last * 2.4;
    }
  }
  noiseBufferCache = buffer;
  return buffer;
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

interface StereoVoiceOptions {
  freq: number;
  endFreq?: number;
  startOffset: number;
  duration: number;
  gainPeak: number;
  type?: OscillatorType;
  pan?: number; // -1..1
  spread?: number; // stereo detune width in cents (e.g. 6..14)
  filterFreq?: number; // lowpass cutoff for warm phone-like polish
  attack?: number;
  harmonicRatio?: number; // e.g. 2 for octave shimmer, 0.5 for sub-bass
  harmonicGain?: number;
  trackForAlarm?: boolean;
}

function scheduleStereoVoice(ctx: AudioContext, opts: StereoVoiceOptions): void {
  const now = ctx.currentTime + opts.startOffset;
  const dest = getMasterDestination(ctx);
  const basePan = opts.pan ?? 0;
  const spreadCents = opts.spread ?? 7;
  const layers: Array<{ detune: number; pan: number; ratio: number; gainMult: number }> =
    spreadCents > 0
      ? [
          { detune: -spreadCents, pan: Math.max(-0.95, basePan - 0.42), ratio: 1, gainMult: 0.62 },
          { detune: spreadCents, pan: Math.min(0.95, basePan + 0.42), ratio: 1, gainMult: 0.62 },
        ]
      : [{ detune: 0, pan: basePan, ratio: 1, gainMult: 1 }];

  if (opts.harmonicRatio && opts.harmonicRatio > 0) {
    layers.push({
      detune: 0,
      pan: -basePan * 0.5,
      ratio: opts.harmonicRatio,
      gainMult: opts.harmonicGain ?? 0.32,
    });
  }

  const attackTime = Math.min(opts.attack ?? 0.025, opts.duration * 0.25);

  for (const layer of layers) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const startCut = opts.filterFreq ?? (opts.type === 'square' || opts.type === 'sawtooth' ? 3200 : 6500);
    filter.frequency.setValueAtTime(startCut, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(400, startCut * 0.48), now + opts.duration);

    osc.type = opts.type ?? 'triangle';
    const f0 = Math.max(35, opts.freq * layer.ratio);
    osc.frequency.setValueAtTime(f0, now);
    if (opts.endFreq && opts.endFreq !== opts.freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(35, opts.endFreq * layer.ratio), now + opts.duration);
    }
    osc.detune.setValueAtTime(layer.detune, now);

    const peak = Math.max(0.001, opts.gainPeak * layer.gainMult);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + attackTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

    let panner: StereoPannerNode | null = null;
    osc.connect(filter);
    filter.connect(gain);
    if (typeof ctx.createStereoPanner === 'function') {
      panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(layer.pan, now);
      gain.connect(panner);
      panner.connect(dest);
    } else {
      gain.connect(dest);
    }

    const entry: TrackedAudioNode = {
      stop: () => osc.stop(),
      disconnect: () => {
        osc.disconnect();
        filter.disconnect();
        gain.disconnect();
        panner?.disconnect();
      },
    };
    const bucket = opts.trackForAlarm ? activeAlarmNodes : activeNotificationNodes;
    bucket.add(entry);
    osc.onended = () => {
      bucket.delete(entry);
      try {
        entry.disconnect();
      } catch {
        // ignore disconnect errors
      }
    };

    osc.start(now);
    osc.stop(now + opts.duration + 0.04);
  }
}

function scheduleStereoNoiseBurst(
  ctx: AudioContext,
  opts: {
    startOffset: number;
    duration: number;
    gainPeak: number;
    filterType?: BiquadFilterType;
    filterFreq?: number;
    pan?: number;
    trackForAlarm?: boolean;
  }
): void {
  const now = ctx.currentTime + opts.startOffset;
  const dest = getMasterDestination(ctx);
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType ?? 'bandpass';
  filter.frequency.setValueAtTime(opts.filterFreq ?? 1200, now);
  filter.Q.value = 0.9;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(opts.gainPeak, now + Math.min(0.02, opts.duration * 0.15));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  let panner: StereoPannerNode | null = null;
  src.connect(filter);
  filter.connect(gain);
  if (typeof ctx.createStereoPanner === 'function') {
    panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(opts.pan ?? 0, now);
    gain.connect(panner);
    panner.connect(dest);
  } else {
    gain.connect(dest);
  }

  const entry: TrackedAudioNode = {
    stop: () => src.stop(),
    disconnect: () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
      panner?.disconnect();
    },
  };
  const bucket = opts.trackForAlarm ? activeAlarmNodes : activeNotificationNodes;
  bucket.add(entry);
  src.onended = () => {
    bucket.delete(entry);
    try {
      entry.disconnect();
    } catch {
      // ignore
    }
  };
  src.start(now);
  src.stop(now + opts.duration + 0.04);
}

function scheduleStereoChord(
  ctx: AudioContext,
  freqs: number[],
  opts: Omit<StereoVoiceOptions, 'freq' | 'pan'> & { panStart?: number; panEnd?: number; strum?: number }
): void {
  const count = Math.max(1, freqs.length);
  const pStart = opts.panStart ?? -0.5;
  const pEnd = opts.panEnd ?? 0.5;
  const strum = opts.strum ?? 0.03;
  freqs.forEach((f, idx) => {
    const ratio = count === 1 ? 0.5 : idx / (count - 1);
    scheduleStereoVoice(ctx, {
      ...opts,
      freq: f,
      pan: pStart + (pEnd - pStart) * ratio,
      startOffset: opts.startOffset + idx * strum,
    });
  });
}

function scheduleNotificationPattern(ctx: AudioContext, preset: NotificationSoundPreset): void {
  switch (preset) {
    case 'gota_cristal':
      scheduleStereoVoice(ctx, { freq: 783.99, startOffset: 0, duration: 0.42, gainPeak: 0.13, type: 'sine', pan: -0.45, harmonicRatio: 2, harmonicGain: 0.35, attack: 0.008 });
      scheduleStereoVoice(ctx, { freq: 1174.66, startOffset: 0.13, duration: 0.58, gainPeak: 0.13, type: 'sine', pan: 0.45, harmonicRatio: 2, harmonicGain: 0.3, attack: 0.008 });
      scheduleStereoVoice(ctx, { freq: 1567.98, startOffset: 0.26, duration: 0.65, gainPeak: 0.09, type: 'triangle', pan: 0, attack: 0.01 });
      break;
    case 'harpa_amanhecer':
      scheduleStereoChord(ctx, [392.0, 493.88, 587.33, 739.99, 987.77], {
        startOffset: 0,
        strum: 0.075,
        duration: 0.72,
        gainPeak: 0.1,
        type: 'triangle',
        panStart: -0.65,
        panEnd: 0.65,
        harmonicRatio: 2,
        harmonicGain: 0.22,
        attack: 0.01,
      });
      break;
    case 'sino_zen':
      scheduleStereoVoice(ctx, { freq: 432.0, startOffset: 0, duration: 1.35, gainPeak: 0.12, type: 'sine', pan: -0.2, spread: 10, harmonicRatio: 2, harmonicGain: 0.25, attack: 0.015 });
      scheduleStereoVoice(ctx, { freq: 648.0, startOffset: 0.04, duration: 1.1, gainPeak: 0.07, type: 'triangle', pan: 0.35, spread: 6 });
      break;
    case 'passaros_manha':
      scheduleStereoVoice(ctx, { freq: 1220, endFreq: 1760, startOffset: 0, duration: 0.14, gainPeak: 0.09, type: 'sine', pan: -0.6, spread: 4, attack: 0.008 });
      scheduleStereoVoice(ctx, { freq: 1620, endFreq: 2120, startOffset: 0.16, duration: 0.16, gainPeak: 0.09, type: 'sine', pan: 0.55, spread: 4, attack: 0.008 });
      scheduleStereoVoice(ctx, { freq: 1440, endFreq: 1890, startOffset: 0.36, duration: 0.22, gainPeak: 0.085, type: 'sine', pan: -0.25, spread: 6 });
      scheduleStereoVoice(ctx, { freq: 987.77, startOffset: 0.45, duration: 0.55, gainPeak: 0.06, type: 'triangle', pan: 0.3, harmonicRatio: 2, harmonicGain: 0.2 });
      break;
    case 'pulso_calmo':
      scheduleStereoChord(ctx, [264.0, 528.0, 792.0], {
        startOffset: 0,
        strum: 0.02,
        duration: 0.55,
        gainPeak: 0.09,
        type: 'sine',
        spread: 8,
      });
      scheduleStereoChord(ctx, [396.0, 528.0, 1056.0], {
        startOffset: 0.42,
        strum: 0.02,
        duration: 0.72,
        gainPeak: 0.085,
        type: 'sine',
        spread: 10,
      });
      break;
    case 'brisa_suave':
    default:
      scheduleStereoChord(ctx, [329.63, 440.0, 554.37, 659.25, 830.61], {
        startOffset: 0,
        strum: 0.055,
        duration: 0.85,
        gainPeak: 0.095,
        type: 'triangle',
        panStart: -0.55,
        panEnd: 0.55,
        harmonicRatio: 0.5,
        harmonicGain: 0.25,
        attack: 0.015,
      });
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
      node.stop();
    } catch {
      // ignore
    }
    try {
      node.disconnect();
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
      }, 1450);
    }
  };

  if (ctx.state === 'running') {
    trigger();
    scheduleAudioIdleSuspend();
    return;
  }

  // No WebKit/iOS, ctx.resume() fora de gesto do usuário pode ficar pendente indefinidamente.
  // Usamos janela curta de 300ms e timestamp de pedido para nunca travar futuras chamadas
  // nem disparar som atrasado fora de contexto em cliques posteriores.
  pendingNotificationPreset = preset;
  pendingNotificationOnEnded = onEnded;
  const requestedAt = Date.now();
  if (notificationResumePending) {
    // Se já havia uma tentativa presa há >350ms, libera para tentar de novo dentro de gesto real
    return;
  }
  notificationResumePending = true;
  const resumeGuardTimer = globalThis.setTimeout(() => {
    notificationResumePending = false;
  }, 350);

  playSilentUnlockSample(ctx);
  void ctx
    .resume()
    .then(() => {
      globalThis.clearTimeout(resumeGuardTimer);
      notificationResumePending = false;
      const elapsed = Date.now() - requestedAt;
      const nextPreset = pendingNotificationPreset;
      const nextOnEnded = pendingNotificationOnEnded;
      pendingNotificationPreset = null;
      pendingNotificationOnEnded = undefined;
      if (nextPreset && ctx.state === 'running' && elapsed < 1200) {
        scheduleNotificationPattern(ctx, nextPreset);
        scheduleAudioIdleSuspend();
        if (nextOnEnded) {
          notifAutoStopTimer = globalThis.setTimeout(() => {
            notifAutoStopTimer = null;
            nextOnEnded();
          }, 1450);
        }
      } else {
        nextOnEnded?.();
      }
    })
    .catch(() => {
      globalThis.clearTimeout(resumeGuardTimer);
      notificationResumePending = false;
      const nextOnEnded = pendingNotificationOnEnded;
      pendingNotificationPreset = null;
      pendingNotificationOnEnded = undefined;
      nextOnEnded?.();
    });
}

// Pré-desbloqueia AudioContext no primeiro gesto do usuário (essencial no iOS Safari / Android Chrome)
if (typeof window !== 'undefined') {
  attachUnlockListeners();
}

function scheduleAlarmPattern(ctx: AudioContext, preset: AlarmSoundPreset): number {
  switch (preset) {
    case 'alarme_classico':
      for (let i = 0; i < 4; i++) {
        scheduleStereoVoice(ctx, {
          freq: 987.77,
          startOffset: i * 0.21,
          duration: 0.14,
          gainPeak: 0.2,
          type: 'square',
          pan: i % 2 === 0 ? -0.35 : 0.35,
          spread: 9,
          filterFreq: 3600,
          harmonicRatio: 0.5,
          harmonicGain: 0.35,
          attack: 0.006,
          trackForAlarm: true,
        });
      }
      return 1500;
    case 'pulso_matinal':
      // Estilo toque moderno de smartphone (acorde quente + melodia estéreo)
      scheduleStereoChord(ctx, [293.66, 440.0, 587.33], {
        startOffset: 0,
        strum: 0.015,
        duration: 0.42,
        gainPeak: 0.14,
        type: 'triangle',
        trackForAlarm: true,
      });
      scheduleStereoVoice(ctx, { freq: 783.99, startOffset: 0.2, duration: 0.22, gainPeak: 0.18, type: 'triangle', pan: -0.45, harmonicRatio: 2, harmonicGain: 0.25, attack: 0.008, trackForAlarm: true });
      scheduleStereoVoice(ctx, { freq: 1046.5, startOffset: 0.42, duration: 0.34, gainPeak: 0.2, type: 'sine', pan: 0.45, harmonicRatio: 2, harmonicGain: 0.3, attack: 0.008, trackForAlarm: true });
      scheduleStereoChord(ctx, [392.0, 587.33, 783.99], {
        startOffset: 0.78,
        strum: 0.02,
        duration: 0.45,
        gainPeak: 0.15,
        type: 'triangle',
        trackForAlarm: true,
      });
      return 1650;
    case 'energia_crescente':
      scheduleStereoChord(ctx, [220.0, 329.63, 440.0], { startOffset: 0, strum: 0.02, duration: 0.35, gainPeak: 0.15, type: 'sawtooth', filterFreq: 2400, trackForAlarm: true });
      scheduleStereoChord(ctx, [277.18, 415.3, 554.37], { startOffset: 0.28, strum: 0.02, duration: 0.35, gainPeak: 0.17, type: 'sawtooth', filterFreq: 2800, trackForAlarm: true });
      scheduleStereoChord(ctx, [329.63, 493.88, 659.25], { startOffset: 0.56, strum: 0.02, duration: 0.38, gainPeak: 0.19, type: 'sawtooth', filterFreq: 3400, trackForAlarm: true });
      scheduleStereoChord(ctx, [440.0, 659.25, 880.0], { startOffset: 0.88, strum: 0.02, duration: 0.52, gainPeak: 0.22, type: 'triangle', harmonicRatio: 2, harmonicGain: 0.3, trackForAlarm: true });
      return 1600;
    case 'sino_firme':
      scheduleStereoChord(ctx, [370.0, 740.0, 1480.0], { startOffset: 0, strum: 0.008, duration: 0.52, gainPeak: 0.17, type: 'triangle', panStart: -0.5, panEnd: 0.5, attack: 0.006, trackForAlarm: true });
      scheduleStereoChord(ctx, [440.0, 880.0, 1760.0], { startOffset: 0.54, strum: 0.008, duration: 0.62, gainPeak: 0.18, type: 'triangle', panStart: 0.5, panEnd: -0.5, attack: 0.006, trackForAlarm: true });
      return 1550;
    case 'despertador_metal':
      for (let i = 0; i < 10; i++) {
        scheduleStereoVoice(ctx, {
          freq: i % 2 === 0 ? 1560 : 1980,
          startOffset: i * 0.085,
          duration: 0.08,
          gainPeak: 0.24,
          type: 'square',
          pan: i % 2 === 0 ? -0.65 : 0.65,
          spread: 14,
          filterFreq: 4800,
          harmonicRatio: 1.5,
          harmonicGain: 0.4,
          attack: 0.004,
          trackForAlarm: true,
        });
      }
      return 1200;
    case 'sirene_militar':
      scheduleStereoVoice(ctx, { freq: 580, endFreq: 1460, startOffset: 0, duration: 0.56, gainPeak: 0.25, type: 'sawtooth', pan: -0.3, spread: 16, filterFreq: 3800, harmonicRatio: 0.5, harmonicGain: 0.35, trackForAlarm: true });
      scheduleStereoVoice(ctx, { freq: 1460, endFreq: 580, startOffset: 0.57, duration: 0.56, gainPeak: 0.25, type: 'sawtooth', pan: 0.3, spread: 16, filterFreq: 3800, harmonicRatio: 0.5, harmonicGain: 0.35, trackForAlarm: true });
      return 1250;
    case 'buzina_navio':
      scheduleStereoChord(ctx, [110.0, 130.81, 164.81, 196.0], {
        startOffset: 0,
        strum: 0.005,
        duration: 0.92,
        gainPeak: 0.24,
        type: 'sawtooth',
        spread: 18,
        filterFreq: 1800,
        harmonicRatio: 0.5,
        harmonicGain: 0.5,
        trackForAlarm: true,
      });
      return 1400;
    case 'turbo_eletrico':
      for (let i = 0; i < 6; i++) {
        scheduleStereoVoice(ctx, {
          freq: 740 + i * 150,
          endFreq: 1080 + i * 170,
          startOffset: i * 0.14,
          duration: 0.12,
          gainPeak: 0.22,
          type: 'sawtooth',
          pan: -0.6 + i * 0.24,
          spread: 12,
          filterFreq: 4200,
          harmonicRatio: 0.5,
          harmonicGain: 0.35,
          attack: 0.005,
          trackForAlarm: true,
        });
      }
      return 1200;
    case 'tambores_guerra':
      [0, 0.26, 0.52, 0.78, 1.0].forEach((offset, idx) => {
        scheduleStereoVoice(ctx, {
          freq: idx === 3 ? 210 : 165,
          endFreq: 50,
          startOffset: offset,
          duration: 0.26,
          gainPeak: 0.3,
          type: 'triangle',
          pan: idx % 2 === 0 ? -0.4 : 0.4,
          spread: 10,
          attack: 0.005,
          trackForAlarm: true,
        });
        scheduleStereoNoiseBurst(ctx, {
          startOffset: offset,
          duration: 0.14,
          gainPeak: 0.18,
          filterType: 'bandpass',
          filterFreq: idx === 3 ? 900 : 480,
          pan: idx % 2 === 0 ? 0.35 : -0.35,
          trackForAlarm: true,
        });
      });
      return 1350;
    case 'gongo_imperial':
      scheduleStereoChord(ctx, [146.83, 220.0, 332.0, 528.0], {
        startOffset: 0,
        strum: 0.006,
        duration: 1.45,
        gainPeak: 0.22,
        type: 'triangle',
        spread: 18,
        filterFreq: 2800,
        attack: 0.008,
        trackForAlarm: true,
      });
      scheduleStereoNoiseBurst(ctx, { startOffset: 0, duration: 0.45, gainPeak: 0.16, filterType: 'highpass', filterFreq: 1800, trackForAlarm: true });
      return 1750;
    case 'sino_igreja':
      scheduleStereoChord(ctx, [146.83, 293.66, 440.0, 587.33], { startOffset: 0, strum: 0.008, duration: 0.85, gainPeak: 0.2, type: 'triangle', panStart: -0.6, panEnd: 0.6, attack: 0.01, trackForAlarm: true });
      scheduleStereoChord(ctx, [123.47, 246.94, 369.99, 493.88], { startOffset: 0.78, strum: 0.008, duration: 0.9, gainPeak: 0.2, type: 'triangle', panStart: 0.6, panEnd: -0.6, attack: 0.01, trackForAlarm: true });
      return 1850;
    case 'laser_futurista':
      for (let i = 0; i < 5; i++) {
        scheduleStereoVoice(ctx, {
          freq: 2100,
          endFreq: 240,
          startOffset: i * 0.2,
          duration: 0.17,
          gainPeak: 0.22,
          type: 'sawtooth',
          pan: i % 2 === 0 ? -0.7 : 0.7,
          spread: 10,
          filterFreq: 4500,
          attack: 0.004,
          trackForAlarm: true,
        });
      }
      return 1300;
    case 'gaita_festa':
      scheduleStereoChord(ctx, [261.63, 523.25], { startOffset: 0, duration: 0.16, gainPeak: 0.2, type: 'sawtooth', filterFreq: 3200, trackForAlarm: true });
      scheduleStereoChord(ctx, [329.63, 659.25], { startOffset: 0.18, duration: 0.16, gainPeak: 0.2, type: 'sawtooth', filterFreq: 3400, trackForAlarm: true });
      scheduleStereoChord(ctx, [392.0, 783.99], { startOffset: 0.36, duration: 0.18, gainPeak: 0.22, type: 'sawtooth', filterFreq: 3600, trackForAlarm: true });
      scheduleStereoChord(ctx, [523.25, 659.25, 783.99, 1046.5], { startOffset: 0.56, strum: 0.015, duration: 0.6, gainPeak: 0.22, type: 'sawtooth', filterFreq: 4000, trackForAlarm: true });
      return 1450;
    case 'despertador_galo':
      scheduleStereoVoice(ctx, { freq: 760, endFreq: 1320, startOffset: 0, duration: 0.18, gainPeak: 0.21, type: 'sawtooth', pan: -0.45, spread: 10, filterFreq: 3400, trackForAlarm: true });
      scheduleStereoVoice(ctx, { freq: 920, endFreq: 1480, startOffset: 0.2, duration: 0.14, gainPeak: 0.21, type: 'sawtooth', pan: 0.45, spread: 10, filterFreq: 3600, trackForAlarm: true });
      scheduleStereoVoice(ctx, { freq: 1580, endFreq: 1120, startOffset: 0.36, duration: 0.45, gainPeak: 0.23, type: 'sawtooth', pan: 0, spread: 14, filterFreq: 3800, harmonicRatio: 0.5, harmonicGain: 0.3, trackForAlarm: true });
      return 1350;
    case 'sirene_bombeiro':
      [0, 0.33, 0.66, 0.99].forEach((offset, idx) => {
        scheduleStereoVoice(ctx, {
          freq: idx % 2 === 0 ? 770 : 960,
          startOffset: offset,
          duration: 0.32,
          gainPeak: 0.25,
          type: 'sawtooth',
          pan: idx % 2 === 0 ? -0.55 : 0.55,
          spread: 14,
          filterFreq: 3600,
          harmonicRatio: 0.5,
          harmonicGain: 0.35,
          trackForAlarm: true,
        });
      });
      return 1360;
    case 'sino_boxe':
      for (let i = 0; i < 3; i++) {
        scheduleStereoChord(ctx, [590, 1180, 1770, 2360], {
          startOffset: i * 0.28,
          strum: 0.004,
          duration: 0.28,
          gainPeak: 0.22,
          type: 'square',
          panStart: -0.6,
          panEnd: 0.6,
          filterFreq: 4600,
          attack: 0.004,
          trackForAlarm: true,
        });
      }
      return 1250;
    case 'corneta_exercito':
      [
        { f: 587.33, t: 0, d: 0.14 },
        { f: 783.99, t: 0.15, d: 0.14 },
        { f: 987.77, t: 0.3, d: 0.14 },
        { f: 783.99, t: 0.45, d: 0.14 },
      ].forEach((n, i) => {
        scheduleStereoVoice(ctx, {
          freq: n.f,
          startOffset: n.t,
          duration: n.d,
          gainPeak: 0.22,
          type: 'sawtooth',
          pan: i % 2 === 0 ? -0.35 : 0.35,
          spread: 10,
          filterFreq: 3200,
          harmonicRatio: 0.5,
          harmonicGain: 0.4,
          trackForAlarm: true,
        });
      });
      scheduleStereoChord(ctx, [587.33, 880.0, 1174.66], { startOffset: 0.6, strum: 0.01, duration: 0.52, gainPeak: 0.24, type: 'sawtooth', filterFreq: 3600, trackForAlarm: true });
      return 1400;
    case 'radar_submarino':
      scheduleStereoVoice(ctx, { freq: 1320, startOffset: 0, duration: 0.55, gainPeak: 0.2, type: 'sine', pan: -0.35, spread: 8, harmonicRatio: 2, harmonicGain: 0.2, attack: 0.006, trackForAlarm: true });
      scheduleStereoVoice(ctx, { freq: 1320, startOffset: 0.48, duration: 0.42, gainPeak: 0.11, type: 'sine', pan: 0.55, spread: 12, attack: 0.008, trackForAlarm: true });
      return 1400;
    case 'alarme_banco':
      for (let i = 0; i < 8; i++) {
        scheduleStereoVoice(ctx, {
          freq: i % 2 === 0 ? 1850 : 1240,
          startOffset: i * 0.11,
          duration: 0.09,
          gainPeak: 0.25,
          type: 'square',
          pan: i % 2 === 0 ? -0.7 : 0.7,
          spread: 12,
          filterFreq: 4800,
          attack: 0.004,
          trackForAlarm: true,
        });
      }
      return 1100;
    case 'guitarra_rock':
      [
        { fs: [110, 164.81, 220], t: 0, d: 0.2 },
        { fs: [130.81, 196.0, 261.63], t: 0.22, d: 0.2 },
        { fs: [146.83, 220.0, 293.66], t: 0.44, d: 0.22 },
        { fs: [164.81, 246.94, 329.63], t: 0.68, d: 0.45 },
      ].forEach((c) => {
        scheduleStereoChord(ctx, c.fs, {
          startOffset: c.t,
          strum: 0.012,
          duration: c.d,
          gainPeak: 0.21,
          type: 'sawtooth',
          spread: 14,
          filterFreq: 2800,
          trackForAlarm: true,
        });
      });
      return 1350;
    case 'batida_eletronica':
      for (let i = 0; i < 4; i++) {
        // Punchy stereo kick
        scheduleStereoVoice(ctx, { freq: 155, endFreq: 42, startOffset: i * 0.28, duration: 0.18, gainPeak: 0.3, type: 'triangle', pan: 0, spread: 4, attack: 0.004, trackForAlarm: true });
        // Hi-hat noise
        scheduleStereoNoiseBurst(ctx, { startOffset: i * 0.28 + 0.14, duration: 0.06, gainPeak: 0.12, filterType: 'highpass', filterFreq: 5500, pan: i % 2 === 0 ? -0.5 : 0.5, trackForAlarm: true });
        // Stereo synth arp
        scheduleStereoVoice(ctx, { freq: i % 2 === 0 ? 659.25 : 880.0, startOffset: i * 0.28 + 0.14, duration: 0.13, gainPeak: 0.18, type: 'sawtooth', pan: i % 2 === 0 ? 0.55 : -0.55, spread: 12, filterFreq: 3600, attack: 0.005, trackForAlarm: true });
      }
      return 1150;
    case 'cristal_tibetano':
      scheduleStereoVoice(ctx, { freq: 264, startOffset: 0, duration: 1.5, gainPeak: 0.16, type: 'sine', pan: -0.35, spread: 10, trackForAlarm: true });
      scheduleStereoVoice(ctx, { freq: 528, startOffset: 0.02, duration: 1.45, gainPeak: 0.17, type: 'sine', pan: 0.35, spread: 12, harmonicRatio: 1.5, harmonicGain: 0.25, trackForAlarm: true });
      return 1750;
    case 'chuva_trovao':
      scheduleStereoNoiseBurst(ctx, { startOffset: 0, duration: 0.95, gainPeak: 0.26, filterType: 'lowpass', filterFreq: 520, pan: -0.35, trackForAlarm: true });
      scheduleStereoNoiseBurst(ctx, { startOffset: 0.1, duration: 0.85, gainPeak: 0.22, filterType: 'lowpass', filterFreq: 680, pan: 0.4, trackForAlarm: true });
      scheduleStereoVoice(ctx, { freq: 135, endFreq: 38, startOffset: 0, duration: 0.8, gainPeak: 0.3, type: 'sawtooth', spread: 14, filterFreq: 900, trackForAlarm: true });
      scheduleStereoVoice(ctx, { freq: 1760, endFreq: 320, startOffset: 0.06, duration: 0.18, gainPeak: 0.22, type: 'square', pan: 0.55, spread: 10, trackForAlarm: true });
      return 1450;
    case 'despertar_suave':
    default:
      // Marimba estéreo estilo iPhone/Android moderno
      [
        { f: 392.0, t: 0, p: -0.5 },
        { f: 493.88, t: 0.22, p: -0.2 },
        { f: 587.33, t: 0.44, p: 0.2 },
        { f: 783.99, t: 0.68, p: 0.5 },
        { f: 987.77, t: 0.92, p: 0 },
      ].forEach((n) => {
        scheduleStereoVoice(ctx, {
          freq: n.f,
          startOffset: n.t,
          duration: 0.46,
          gainPeak: 0.16,
          type: 'triangle',
          pan: n.p,
          spread: 8,
          harmonicRatio: 2,
          harmonicGain: 0.28,
          attack: 0.008,
          trackForAlarm: true,
        });
      });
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
    case 'alarme_banco':
      return 1100;
    case 'batida_eletronica':
      return 1150;
    case 'sirene_militar':
    case 'sino_boxe':
      return 1250;
    case 'laser_futurista':
      return 1300;
    case 'tambores_guerra':
    case 'despertador_galo':
    case 'guitarra_rock':
      return 1350;
    case 'sirene_bombeiro':
      return 1360;
    case 'buzina_navio':
    case 'corneta_exercito':
    case 'radar_submarino':
      return 1400;
    case 'gaita_festa':
    case 'chuva_trovao':
      return 1450;
    case 'gongo_imperial':
    case 'cristal_tibetano':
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
    const alarmResumeGuard = globalThis.setTimeout(() => {
      alarmResumePending = false;
    }, 350);
    playSilentUnlockSample(ctx);
    void ctx
      .resume()
      .then(() => {
        globalThis.clearTimeout(alarmResumeGuard);
        alarmResumePending = false;
        if (!activeAlarmStopping && alarmRunId === runId && ctx.state === 'running') {
          scheduleAlarmPattern(ctx, preset);
        }
      })
      .catch(() => {
        globalThis.clearTimeout(alarmResumeGuard);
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
      node.stop();
    } catch {
      // ignore already stopped oscillator
    }
    try {
      node.disconnect();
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
  scheduleAudioIdleSuspend();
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

export function playStreakVictorySound(): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;
  const triggerFanfare = () => {
    stopNotificationSound();
    // Fanfarra estéreo cinematográfica estilo vitória de jogo
    scheduleStereoVoice(ctx, { freq: 523.25, startOffset: 0.0, duration: 0.18, gainPeak: 0.16, type: 'triangle', pan: -0.45, harmonicRatio: 2, harmonicGain: 0.25, attack: 0.008 });
    scheduleStereoVoice(ctx, { freq: 659.25, startOffset: 0.12, duration: 0.18, gainPeak: 0.17, type: 'triangle', pan: -0.15, harmonicRatio: 2, harmonicGain: 0.25, attack: 0.008 });
    scheduleStereoVoice(ctx, { freq: 783.99, startOffset: 0.24, duration: 0.2, gainPeak: 0.18, type: 'triangle', pan: 0.25, harmonicRatio: 2, harmonicGain: 0.28, attack: 0.008 });
    scheduleStereoChord(ctx, [261.63, 523.25, 659.25, 783.99, 1046.5], {
      startOffset: 0.38,
      strum: 0.02,
      duration: 0.85,
      gainPeak: 0.17,
      type: 'triangle',
      panStart: -0.65,
      panEnd: 0.65,
      spread: 10,
      attack: 0.01,
    });
    scheduleAudioIdleSuspend();
  };
  if (ctx.state === 'running') {
    triggerFanfare();
    return true;
  }
  playSilentUnlockSample(ctx);
  void ctx
    .resume()
    .then(() => {
      if (ctx.state === 'running') triggerFanfare();
    })
    .catch(() => {});
  return true;
}

export function playStreakDefeatSound(): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;
  const triggerDefeat = () => {
    stopNotificationSound();
    // Acorde descendente estéreo melancólico estilo "chama apagou"
    scheduleStereoChord(ctx, [164.81, 329.63], { startOffset: 0.0, duration: 0.3, gainPeak: 0.15, type: 'triangle', panStart: -0.4, panEnd: 0.4 });
    scheduleStereoChord(ctx, [155.56, 311.13], { startOffset: 0.28, duration: 0.3, gainPeak: 0.14, type: 'triangle', panStart: -0.3, panEnd: 0.3 });
    scheduleStereoChord(ctx, [146.83, 293.66], { startOffset: 0.56, duration: 0.32, gainPeak: 0.14, type: 'triangle', panStart: -0.2, panEnd: 0.2 });
    scheduleStereoVoice(ctx, { freq: 261.63, endFreq: 185.0, startOffset: 0.86, duration: 0.82, gainPeak: 0.16, type: 'sine', spread: 12, harmonicRatio: 0.5, harmonicGain: 0.4 });
    scheduleAudioIdleSuspend();
  };
  if (ctx.state === 'running') {
    triggerDefeat();
    return true;
  }
  playSilentUnlockSample(ctx);
  void ctx
    .resume()
    .then(() => {
      if (ctx.state === 'running') triggerDefeat();
    })
    .catch(() => {});
  return true;
}
