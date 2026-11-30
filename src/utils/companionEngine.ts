import type { AvatarPet, DailyLog, JournalEntry } from '../types/miracle';
import { getLocalIsoDate } from './miracleRules';

export type PetEvolutionStageId = 'hatchling' | 'guardian' | 'legendary';

export interface PetEvolutionInfo {
  stage: PetEvolutionStageId;
  stageNumber: 1 | 2 | 3;
  label: string;
  emoji: string;
  accentColor: string;
  nextStageLabel: string | null;
  progressPct: number;
  requirementHint: string;
}

export type CompanionMoodMode =
  | 'victory'
  | 'rescue'
  | 'night_calm'
  | 'morning_hype'
  | 'afternoon_focus';

export interface CompanionLiveState {
  mode: CompanionMoodMode;
  badge: string;
  headline: string;
  message: string;
  rescueRecommended: boolean;
  rescueReason: string | null;
  pose: 'idle' | 'victory' | 'flex' | 'journal_call';
  moodOverride?: 'angry' | 'sad';
  petEvolution: PetEvolutionInfo;
}

const PET_NAMES: Record<AvatarPet, string> = {
  none: 'Companheiro',
  dog_golden: 'Golden Dourado',
  cat_mystic: 'Gato Místico',
  dino_rex: 'Dino Rex',
  bird_phoenix: 'Fênix Solar',
  dragon_baby: 'Dragão Bebê',
  fox_spirit: 'Raposa Espiritual',
  panda_zen: 'Panda Zen',
  robo_buddy: 'Robô Buddy',
};

export function getPetDisplayName(pet?: AvatarPet): string {
  if (!pet) return PET_NAMES.none;
  return PET_NAMES[pet] ?? PET_NAMES.none;
}

export function computePetEvolution(xp: number, streakDays: number): PetEvolutionInfo {
  const safeXp = Math.max(0, Math.round(xp));
  const safeStreak = Math.max(0, Math.round(streakDays));

  if (safeXp >= 1500 || safeStreak >= 21) {
    return {
      stage: 'legendary',
      stageNumber: 3,
      label: 'Lendário',
      emoji: '👑',
      accentColor: '#facc15',
      nextStageLabel: null,
      progressPct: 100,
      requirementHint: 'Estágio máximo desbloqueado!',
    };
  }

  if (safeXp >= 400 || safeStreak >= 7) {
    const xpPct = Math.min(100, Math.round(((safeXp - 400) / (1500 - 400)) * 100));
    const streakPct = Math.min(100, Math.round((safeStreak / 21) * 100));
    return {
      stage: 'guardian',
      stageNumber: 2,
      label: 'Guardião',
      emoji: '🛡️',
      accentColor: '#38bdf8',
      nextStageLabel: 'Lendário',
      progressPct: Math.max(5, Math.max(xpPct, streakPct)),
      requirementHint: 'Alcance 1.500 XP ou 21 dias de ofensiva para evoluir',
    };
  }

  const xpPct = Math.min(100, Math.round((safeXp / 400) * 100));
  const streakPct = Math.min(100, Math.round((safeStreak / 7) * 100));
  return {
    stage: 'hatchling',
    stageNumber: 1,
    label: 'Filhote',
    emoji: '🌱',
    accentColor: '#34d399',
    nextStageLabel: 'Guardião',
    progressPct: Math.max(5, Math.max(xpPct, streakPct)),
    requirementHint: 'Alcance 400 XP ou 7 dias de ofensiva para evoluir',
  };
}

export function evaluateCompanionState(params: {
  firstName: string;
  xp: number;
  streakDays: number;
  hour: number;
  routineCompletedToday: boolean;
  completedTasksToday: number;
  totalActiveTasks: number;
  recentJournals: readonly Pick<JournalEntry, 'date' | 'moodScore' | 'energyScore' | 'morningCheckIn'>[];
  referenceDateIso?: string;
}): CompanionLiveState {
  const {
    firstName,
    xp,
    streakDays,
    hour,
    routineCompletedToday,
    completedTasksToday,
    totalActiveTasks,
    recentJournals,
    referenceDateIso,
  } = params;

  const petEvolution = computePetEvolution(xp, streakDays);
  const refIso = referenceDateIso ?? getLocalIsoDate();
  const refMs = Date.parse(`${refIso}T12:00:00Z`);
  const sortedJournals = [...recentJournals].sort((a, b) => b.date.localeCompare(a.date));
  const recentWindowJournals = sortedJournals.filter((j) => {
    if (!Number.isFinite(refMs) || !/^\d{4}-\d{2}-\d{2}$/.test(j.date)) return true;
    const jMs = Date.parse(`${j.date}T12:00:00Z`);
    if (!Number.isFinite(jMs)) return false;
    const diffDays = (refMs - jMs) / (1000 * 60 * 60 * 24);
    return diffDays >= -1 && diffDays <= 2;
  });
  const lastTwo = recentWindowJournals.slice(0, 2);
  const hadRoughSleepOrMood = lastTwo.some(
    (j) =>
      j.morningCheckIn?.sleepQuality === 'agitado' ||
      j.morningCheckIn?.restedAndReady === 'cansado' ||
      (typeof j.moodScore === 'number' && j.moodScore > 0 && j.moodScore <= 4)
  );

  // 1. Noite calma após vitória
  if (routineCompletedToday && hour >= 22) {
    return {
      mode: 'night_calm',
      badge: '🌙 Modo Descanso',
      headline: `Zzz... Missão cumprida, ${firstName}!`,
      message: 'Você honrou sua manhã hoje. Descanse bem para acordar leve amanhã.',
      rescueRecommended: false,
      rescueReason: null,
      pose: 'idle',
      petEvolution,
    };
  }

  // 2. Rotina 100% concluída hoje
  if (routineCompletedToday) {
    return {
      mode: 'victory',
      badge: '✨ Vitória do Dia',
      headline: `Orgulho total, ${firstName}!`,
      message:
        streakDays >= 3
          ? `Ofensiva de ${streakDays} dias blindada! Aproveite o embalo para registrar 1 gratidão no Diário.`
          : 'Protocolo 100% fechado! Cada vitória matinal reprograma sua identidade.',
      rescueRecommended: false,
      rescueReason: null,
      pose: 'victory',
      petEvolution,
    };
  }

  // 3. Modo Resgate Inteligente (noite com risco de quebra OU sono/humor difícil nos últimos 2 dias)
  const lateRisk = hour >= 18 && !routineCompletedToday;
  if (lateRisk || hadRoughSleepOrMood) {
    const rescueReason = lateRisk
      ? streakDays > 0
        ? `Faltam poucas horas para proteger sua ofensiva de ${streakDays} ${streakDays === 1 ? 'dia' : 'dias'}.`
        : 'Ainda dá tempo de fechar o dia com vitória em apenas 6 minutos.'
      : 'Percebi que seu descanso/humor recente pediu leveza. Vamos no ritmo leve sem culpa!';

    return {
      mode: 'rescue',
      badge: lateRisk ? '🔥 Ofensiva em Risco' : '🛟 Modo Resgate IA',
      headline: lateRisk
        ? `Ei ${firstName}, salva esse dia em 6 min!`
        : `Dia pesado, ${firstName}? Vai no Express 6 min!`,
      message: rescueReason,
      rescueRecommended: true,
      rescueReason,
      pose: 'idle',
      moodOverride: lateRisk && streakDays >= 2 ? 'sad' : undefined,
      petEvolution,
    };
  }

  // 4. Madrugada calma (00h–03h59)
  if (hour >= 0 && hour < 4) {
    return {
      mode: 'night_calm',
      badge: '🌙 Madrugada Calma',
      headline: `Hora de descansar, ${firstName}!`,
      message:
        completedTasksToday > 0
          ? 'Você já avançou nas etapas hoje. Priorize o sono para sustentar sua energia amanhã.'
          : 'O sono reparador prepara seu corpo e sua mente para despertar forte no horário.',
      rescueRecommended: false,
      rescueReason: null,
      pose: 'idle',
      petEvolution,
    };
  }

  // 5. Manhã ativa (04h–11h59)
  if (hour >= 4 && hour < 12) {
    const remaining = Math.max(0, totalActiveTasks - completedTasksToday);
    return {
      mode: 'morning_hype',
      badge: '☀️ Manhã Viva',
      headline:
        completedTasksToday > 0
          ? `Ritmo excelente! Faltam só ${remaining} etapas.`
          : `Bora acender o dia, ${firstName}?`,
      message:
        completedTasksToday > 0
          ? 'Continue sem quebrar o embalo para multiplicar seu combo no Guia Matinal!'
          : 'Comece pela etapa 1 ou ative o Express 6 min — a vitória pertence a quem começa.',
      rescueRecommended: false,
      rescueReason: null,
      pose: completedTasksToday > 0 ? 'flex' : 'idle',
      petEvolution,
    };
  }

  // 5. Tarde (12h–17h59)
  return {
    mode: 'afternoon_focus',
    badge: '⚡ Foco da Tarde',
    headline: `Ainda dá tempo de vencer hoje, ${firstName}!`,
    message:
      completedTasksToday > 0
        ? `Você já avançou ${completedTasksToday}/${totalActiveTasks || 6}. Um bloco rápido fecha sua ofensiva.`
        : 'Mesmo fora da manhã, concluir seu Protocolo hoje mantém sua disciplina intacta.',
    rescueRecommended: false,
    rescueReason: null,
    pose: 'idle',
    petEvolution,
  };
}

export function getCompanionTapReaction(params: {
  mode: CompanionMoodMode;
  tapCount: number;
  firstName: string;
  petName: string;
  hasPet: boolean;
}): string {
  const { mode, tapCount, firstName, petName, hasPet } = params;
  const subject = hasPet ? `${petName} pulou de alegria!` : 'Energia recarregada!';

  const poolByMode: Record<CompanionMoodMode, string[]> = {
    victory: [
      `${subject} "Hoje ninguém segura você, ${firstName}!"`,
      `"Vitória garantida! Amanhã a chama fica ainda mais forte 🔥"`,
      `"Orgulho de caminhar nessa jornada com você!"`,
    ],
    rescue: [
      `"Sem culpa! 6 minutinhos no Express já salvam nossa ofensiva 🛟"`,
      `${subject} "Só aperta Play comigo — eu conto o tempo com você!"`,
      `"Disciplina nos dias difíceis vale em dobro ✨"`,
    ],
    night_calm: [
      `"Zzz... Boa noite, ${firstName}. Amanhã a gente brilha de novo 🌙"`,
      `${subject} "Hora de recarregar para acordar com tudo!"`,
    ],
    morning_hype: [
      `${subject} "Bora fazer o primeiro passo juntos, ${firstName}!"`,
      `"Cada etapa seguida aumenta seu combo no Guia Matinal ⚡"`,
      `"A melhor hora do seu dia começa agora ☀️"`,
    ],
    afternoon_focus: [
      `${subject} "Tarde também é hora de vitória, ${firstName}!"`,
      `"Um bloco focado agora já acende nossa chama de hoje 🔥"`,
    ],
  };

  const list = poolByMode[mode];
  return list[Math.abs(tapCount) % list.length];
}

export interface WeeklyCorrelationMetrics {
  daysAnalyzed: number;
  completedDays: number;
  consistencyPct: number;
  totalMinutesFocused: number;
  totalPagesRead: number;
  avgMoodWithRoutine: number | null;
  avgMoodWithoutRoutine: number | null;
  roughSleepDays: number;
  bestWeekdayLabel: string | null;
}

const WEEKDAY_LABELS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export function computeWeeklyCorrelationMetrics(
  logs: readonly Pick<DailyLog, 'date' | 'routineCompleted' | 'minutesFocused' | 'pagesReadToday'>[],
  journals: readonly Pick<JournalEntry, 'date' | 'moodScore' | 'energyScore' | 'morningCheckIn'>[]
): WeeklyCorrelationMetrics {
  const recentLogs = [...logs].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);
  const journalByDate = new Map(journals.map((j) => [j.date, j]));

  let completedDays = 0;
  let totalMinutesFocused = 0;
  let totalPagesRead = 0;
  const moodsWithRoutine: number[] = [];
  const moodsWithoutRoutine: number[] = [];
  let roughSleepDays = 0;
  const weekdayCompletions = new Map<number, number>();

  for (const log of recentLogs) {
    totalMinutesFocused += Number(log.minutesFocused ?? 0);
    totalPagesRead += Number(log.pagesReadToday ?? 0);
    const j = journalByDate.get(log.date);
    if (log.routineCompleted) {
      completedDays += 1;
      const d = new Date(`${log.date}T12:00:00Z`);
      if (!Number.isNaN(d.getTime())) {
        const wd = d.getUTCDay();
        weekdayCompletions.set(wd, (weekdayCompletions.get(wd) ?? 0) + 1);
      }
      if (j && j.moodScore > 0) moodsWithRoutine.push(j.moodScore);
    } else if (j && j.moodScore > 0) {
      moodsWithoutRoutine.push(j.moodScore);
    }
    if (j?.morningCheckIn?.sleepQuality === 'agitado') {
      roughSleepDays += 1;
    }
  }

  const avg = (arr: number[]): number | null =>
    arr.length > 0 ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : null;

  let bestWeekdayLabel: string | null = null;
  let bestCount = 0;
  for (const [wd, count] of weekdayCompletions.entries()) {
    if (count > bestCount) {
      bestCount = count;
      bestWeekdayLabel = WEEKDAY_LABELS[wd] ?? null;
    }
  }

  const daysAnalyzed = Math.max(recentLogs.length, 7);
  return {
    daysAnalyzed,
    completedDays,
    consistencyPct: Math.min(100, Math.round((completedDays / Math.min(daysAnalyzed, 7)) * 100)),
    totalMinutesFocused,
    totalPagesRead,
    avgMoodWithRoutine: avg(moodsWithRoutine),
    avgMoodWithoutRoutine: avg(moodsWithoutRoutine),
    roughSleepDays,
    bestWeekdayLabel,
  };
}
