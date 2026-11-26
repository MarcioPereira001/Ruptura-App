import type { SmartAlarm } from '../types/miracle';

export type MorningGuideReminderTier = 'orange_muted' | 'orange_vivid' | 'yellow' | 'red_angry';

/**
 * Determina se um alarme deve iniciar a sequência de 8 avisos pós-despertar (5 em 5 min) para o Guia Matinal.
 * Regra: apenas o primeiro alarme de despertar do dia (`category === 'wake'`, horário mais cedo) cobra o Guia Matinal,
 * a menos que o usuário marque/desmarque explicitamente `triggersMorningGuide`.
 * Alarmes de remédio, hidratação, rotina ou compromisso não disparam automaticamente.
 */
export function isMorningGuideTriggerAlarm(
  alarm: SmartAlarm,
  allAlarms: SmartAlarm[],
  dayOfWeek?: number
): boolean {
  if (alarm.triggersMorningGuide === false) return false;
  if (alarm.triggersMorningGuide === true) return true;
  if (alarm.category !== 'wake') return false;

  const candidates = (allAlarms || []).filter((a) => {
    if (a.category !== 'wake' || a.triggersMorningGuide === false) return false;
    if (typeof dayOfWeek === 'number' && Array.isArray(a.daysOfWeek) && a.daysOfWeek.length > 0) {
      return a.daysOfWeek.includes(dayOfWeek);
    }
    return true;
  });
  const pool = candidates.some((a) => a.enabled)
    ? candidates.filter((a) => a.enabled)
    : candidates;
  if (pool.length === 0) return true;

  const toMinutes = (hhmm: string) => {
    const [h, m] = String(hhmm || '23:59').split(':').map(Number);
    return (Number.isFinite(h) ? h : 23) * 60 + (Number.isFinite(m) ? m : 59);
  };
  const earliest = [...pool].sort((a, b) => toMinutes(a.time) - toMinutes(b.time))[0];
  return earliest ? earliest.id === alarm.id : true;
}

export interface MorningGuideReminderStep {
  step: number; // 1..8
  totalSteps: number; // 8
  delayMinutes: number; // 5, 10, 15, 20, 25, 30, 35, 40
  tier: MorningGuideReminderTier;
  hexColor: string;
  angryAvatar: boolean;
  title: string;
  body: string;
  ctaLabel: string;
}

export interface PostWakeReminderState {
  userId: string;
  wakeAtMs: number;
  lastShownStep: number;
}

export const POST_WAKE_STORAGE_KEY = 'ruptura_post_wake_guide_v1';
export const NATIVE_MORNING_GUIDE_ID_BASE = 8800000;

export function buildMorningGuideReminderSteps(firstName: string): MorningGuideReminderStep[] {
  const name = firstName.trim() || 'Campeão';
  return [
    {
      step: 1,
      totalSteps: 8,
      delayMinutes: 5,
      tier: 'orange_muted',
      hexColor: '#C2784A',
      angryAvatar: false,
      title: `🌅 Bom dia, ${name}! Hora do Guia Matinal`,
      body: 'Você venceu o despertador há 5 minutos. Aproveite o embalo e inicie seu Guia Matinal agora!',
      ctaLabel: 'Fazer o Guia Matinal',
    },
    {
      step: 2,
      totalSteps: 8,
      delayMinutes: 10,
      tier: 'orange_muted',
      hexColor: '#C2784A',
      angryAvatar: false,
      title: `☀️ 10 min acordado, ${name} — bora começar?`,
      body: 'Não deixe a distração roubar sua manhã. Um clique e você entra no seu Guia Matinal.',
      ctaLabel: 'Fazer o Guia Matinal',
    },
    {
      step: 3,
      totalSteps: 8,
      delayMinutes: 15,
      tier: 'orange_vivid',
      hexColor: '#F97316',
      angryAvatar: false,
      title: `🔥 15 min desde que acordou!`,
      body: `${name}, já passou 1/4 de hora! Comece seu Guia Matinal antes que a rotina do dia engula seu foco.`,
      ctaLabel: 'Fazer o Guia Matinal',
    },
    {
      step: 4,
      totalSteps: 8,
      delayMinutes: 20,
      tier: 'orange_vivid',
      hexColor: '#F97316',
      angryAvatar: false,
      title: `⚡ 20 min — Seu Guia Matinal está te esperando!`,
      body: `${name}, metade da janela já foi. Larga as distrações e aperta agora para fazer seu Guia Matinal.`,
      ctaLabel: 'Fazer o Guia Matinal',
    },
    {
      step: 5,
      totalSteps: 8,
      delayMinutes: 25,
      tier: 'yellow',
      hexColor: '#EAB308',
      angryAvatar: false,
      title: `⚠️ Alerta Amarelo (${name} · 25 min)`,
      body: 'Atenção! Você prometeu que ia vencer hoje. Clique abaixo e inicie seu Guia Matinal agora!',
      ctaLabel: 'Fazer o Guia Matinal',
    },
    {
      step: 6,
      totalSteps: 8,
      delayMinutes: 30,
      tier: 'red_angry',
      hexColor: '#DC2626',
      angryAvatar: true,
      title: `😡 ${name}, 30 minutos e nada do Guia Matinal?!`,
      body: 'Ei! Eu tô de olho em você! Não vai se sabotar depois de ter levantado. Começa o Guia Matinal AGORA!',
      ctaLabel: 'Fazer o Guia Matinal',
    },
    {
      step: 7,
      totalSteps: 8,
      delayMinutes: 35,
      tier: 'red_angry',
      hexColor: '#DC2626',
      angryAvatar: true,
      title: `🔥😡 ÚLTIMO AVISO SÉRIO, ${name}! (35 min)`,
      body: 'Você jurou "Sim! Eu vou vencer." — prove isso agora! Aperte o botão e faça seu Guia Matinal!',
      ctaLabel: 'Fazer o Guia Matinal',
    },
    {
      step: 8,
      totalSteps: 8,
      delayMinutes: 40,
      tier: 'red_angry',
      hexColor: '#DC2626',
      angryAvatar: true,
      title: `🚨😡 40 MINUTOS! NÃO SE SABOTE, ${name}!`,
      body: 'Última chamada da sua janela matinal! Salve sua ofensiva e comece o Guia Matinal neste exato segundo!',
      ctaLabel: 'Fazer o Guia Matinal',
    },
  ];
}

export function loadPostWakeReminderState(userId: string): PostWakeReminderState | null {
  try {
    const raw = window.localStorage.getItem(POST_WAKE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PostWakeReminderState>;
    if (
      parsed.userId !== userId ||
      typeof parsed.wakeAtMs !== 'number' ||
      !Number.isFinite(parsed.wakeAtMs)
    ) {
      return null;
    }
    // Expirou há mais de 45 minutos: limpa automaticamente
    if (Date.now() - parsed.wakeAtMs > 45 * 60_000) {
      window.localStorage.removeItem(POST_WAKE_STORAGE_KEY);
      return null;
    }
    return {
      userId: parsed.userId,
      wakeAtMs: parsed.wakeAtMs,
      lastShownStep: typeof parsed.lastShownStep === 'number' ? parsed.lastShownStep : 0,
    };
  } catch {
    return null;
  }
}

export function savePostWakeReminderState(state: PostWakeReminderState | null): void {
  try {
    if (!state) {
      window.localStorage.removeItem(POST_WAKE_STORAGE_KEY);
    } else {
      window.localStorage.setItem(POST_WAKE_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore storage errors
  }
}
