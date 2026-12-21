import type {
  AchievementMedal,
  AvatarConfig,
  CareProfile,
  DailyLog,
  FeedPost,
  GoalLevel10,
  MorningTask,
  SaverType,
  ShareableAchievement,
  SmartAlarm,
  UserPreferences,
  UserProfile,
} from '../types/miracle';
import {
  DEFAULT_MESSAGE_PREFERENCES,
  normalizeDailyMessagePreferences,
} from './dailyMessageCatalog';

export const DEFAULT_AVATAR: AvatarConfig = {
  gender: 'male',
  bodyType: 'athletic',
  avatarScale: 1,
  skinTone: '#F5D0B5',
  faceShape: 'round',
  eyeStyle: 'sparkle',
  eyeColor: '#1E293B',
  eyebrowStyle: 'soft',
  noseStyle: 'button',
  earStyle: 'round',
  mouthStyle: 'smile',
  expressionLines: 'blush',
  hairStyle: 'short',
  hairColor: '#1E293B',
  facialHair: 'none',
  expression: 'radiant',
  outfit: 'executive',
  outfitColor: '#D97706',
  pantsColor: '#1E293B',
  shoeStyle: 'sneakers',
  shoeColor: '#D97706',
  accessory: 'watch',
  accessoryColor: '#F59E0B',
  accessory2: 'none',
  accessory2Color: '#38BDF8',
  aura: 'dawn',
};

export const DEFAULT_SMART_ALARMS: SmartAlarm[] = [
  {
    id: 'alarm-wake-default',
    label: 'Hora de levantar!',
    time: '07:00',
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    enabled: true,
    sound: 'despertar_suave',
    angryPhrase: 'Hey, vamos levantar! Nada de soneca hoje — você merece um dia inteiro pela frente!',
    category: 'wake',
    antiSnoozeEnabled: true,
  },
  {
    id: 'alarm-meds-default',
    label: 'Cuidado & Remédio',
    time: '08:00',
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    enabled: false,
    sound: 'pulso_matinal',
    angryPhrase: 'Bora tomar o remédio agora! Cuidar de você não é opcional, é amor próprio!',
    category: 'medication',
    antiSnoozeEnabled: true,
  },
];

export const DEFAULT_CARE_PROFILE: CareProfile = {
  careSetupDone: false,
  careSetupVersion: 0,
  userNickname: '',
  userBirthday: '',
  city: '',
  region: '',
  country: 'Brasil',
  lovedOnes: [],
  wakeUpStartTime: '07:00',
  wakeUpGoalTime: '05:30',
  notificationSound: 'brisa_suave',
  alarmSound: 'despertar_suave',
  aiNudgesEnabled: true,
  aiCheckInFrequency: 'equilibrado',
  quietHoursStart: '23:00',
  quietHoursEnd: '05:30',
  alarms: DEFAULT_SMART_ALARMS,
  messagePreferences: [...DEFAULT_MESSAGE_PREFERENCES],
  customBeliefTopic: '',
};

const VALID_HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isSafeVisionImageUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('data:')) {
    return (
      /^data:image\/(jpeg|jpg|png|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(trimmed) &&
      trimmed.length <= 2_000_000
    );
  }
  if (trimmed.length > 2048) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeCareProfile(raw?: Partial<CareProfile> | null): CareProfile {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_CARE_PROFILE,
      lovedOnes: [],
      alarms: DEFAULT_SMART_ALARMS.map((a) => ({ ...a, daysOfWeek: [...a.daysOfWeek] })),
    };
  }
  const hasExplicitAlarms = Array.isArray(raw.alarms);
  return {
    careSetupDone: Boolean(raw.careSetupDone),
    careSetupVersion:
      typeof raw.careSetupVersion === 'number' && Number.isFinite(raw.careSetupVersion)
        ? Math.max(0, Math.floor(raw.careSetupVersion))
        : 0,
    userNickname: typeof raw.userNickname === 'string' ? raw.userNickname.trim().slice(0, 60) : '',
    userBirthday: typeof raw.userBirthday === 'string' ? raw.userBirthday.trim().slice(0, 20) : '',
    city: typeof raw.city === 'string' ? raw.city.trim().slice(0, 80) : '',
    region: typeof raw.region === 'string' ? raw.region.trim().slice(0, 80) : '',
    country: typeof raw.country === 'string' && raw.country.trim() ? raw.country.trim().slice(0, 60) : 'Brasil',
    lovedOnes: Array.isArray(raw.lovedOnes)
      ? raw.lovedOnes
          .filter((l): l is NonNullable<CareProfile['lovedOnes']>[number] => Boolean(l && typeof l === 'object'))
          .slice(0, 20)
          .map((l) => ({
            ...l,
            name: typeof l.name === 'string' ? l.name.trim().slice(0, 80) : '',
            isPublic: Boolean(l.isPublic),
          }))
      : [],
    wakeUpStartTime:
      typeof raw.wakeUpStartTime === 'string' && VALID_HHMM_RE.test(raw.wakeUpStartTime)
        ? raw.wakeUpStartTime
        : '07:00',
    wakeUpGoalTime:
      typeof raw.wakeUpGoalTime === 'string' && VALID_HHMM_RE.test(raw.wakeUpGoalTime)
        ? raw.wakeUpGoalTime
        : '05:30',
    notificationSound: raw.notificationSound || 'brisa_suave',
    alarmSound: raw.alarmSound || 'despertar_suave',
    nativeAlarmSoundUri:
      typeof raw.nativeAlarmSoundUri === 'string' && raw.nativeAlarmSoundUri.trim()
        ? raw.nativeAlarmSoundUri.trim().slice(0, 500)
        : undefined,
    nativeAlarmSoundTitle:
      typeof raw.nativeAlarmSoundTitle === 'string' && raw.nativeAlarmSoundTitle.trim()
        ? raw.nativeAlarmSoundTitle.trim().slice(0, 120)
        : undefined,
    aiNudgesEnabled: raw.aiNudgesEnabled !== false,
    aiCheckInFrequency: raw.aiCheckInFrequency || 'equilibrado',
    quietHoursStart:
      typeof raw.quietHoursStart === 'string' && VALID_HHMM_RE.test(raw.quietHoursStart)
        ? raw.quietHoursStart
        : '23:00',
    quietHoursEnd:
      typeof raw.quietHoursEnd === 'string' && VALID_HHMM_RE.test(raw.quietHoursEnd)
        ? raw.quietHoursEnd
        : '05:30',
    alarms: hasExplicitAlarms
      ? (raw.alarms ?? [])
          .filter((a): a is NonNullable<CareProfile['alarms']>[number] => Boolean(a && typeof a === 'object'))
          .slice(0, 15)
          .map((a, idx) => ({
            ...a,
            id: typeof a.id === 'string' && a.id.trim() ? a.id.trim().slice(0, 64) : `alarm-${idx}`,
            label: typeof a.label === 'string' ? a.label.trim().slice(0, 80) : 'Alarme',
            time: typeof a.time === 'string' && VALID_HHMM_RE.test(a.time) ? a.time : '06:00',
            antiSnoozeEnabled: a.antiSnoozeEnabled !== false,
            nativeSoundUri:
              typeof a.nativeSoundUri === 'string' && a.nativeSoundUri.trim()
                ? a.nativeSoundUri.trim().slice(0, 500)
                : undefined,
            nativeSoundTitle:
              typeof a.nativeSoundTitle === 'string' && a.nativeSoundTitle.trim()
                ? a.nativeSoundTitle.trim().slice(0, 120)
                : undefined,
            triggersMorningGuide:
              typeof a.triggersMorningGuide === 'boolean' ? a.triggersMorningGuide : undefined,
            daysOfWeek: Array.isArray(a.daysOfWeek)
              ? a.daysOfWeek.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
              : [0, 1, 2, 3, 4, 5, 6],
          }))
      : DEFAULT_SMART_ALARMS.map((a) => ({ ...a, daysOfWeek: [...a.daysOfWeek] })),
    lastActiveAt: raw.lastActiveAt,
    showBirthdayPublic: Boolean(raw.showBirthdayPublic),
    showCityPublic: Boolean(raw.showCityPublic),
    showPublicGroups: raw.showPublicGroups !== false,
    messagePreferences: normalizeDailyMessagePreferences(raw.messagePreferences),
    customBeliefTopic:
      typeof raw.customBeliefTopic === 'string'
        ? raw.customBeliefTopic.trim().slice(0, 120)
        : '',
  };
}

export function normalizeVisionBoard(
  raw?: UserPreferences['visionBoard'] | null
): { configured: boolean; title: string; items: NonNullable<UserPreferences['visionBoard']>['items'] } {
  if (!raw || typeof raw !== 'object') {
    return { configured: false, title: 'Meu Quadro dos Sonhos', items: [] };
  }
  const safeItems = Array.isArray(raw.items)
    ? raw.items
        .filter((it) => it && typeof it === 'object' && isSafeVisionImageUrl(it.url))
        .slice(0, 10)
        .map((it, idx) => {
          const cleanUrl = it.url.trim();
          const cleanThumb =
            typeof it.thumbUrl === 'string' && isSafeVisionImageUrl(it.thumbUrl)
              ? it.thumbUrl.trim()
              : cleanUrl.startsWith('data:')
                ? ''
                : cleanUrl;
          const cleanStoragePath =
            typeof it.storagePath === 'string' &&
            it.storagePath.trim() &&
            !it.storagePath.includes('..') &&
            /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+$/.test(it.storagePath.trim())
              ? it.storagePath.trim().slice(0, 200)
              : undefined;
          return {
            id: typeof it.id === 'string' && it.id.trim() ? it.id.trim().slice(0, 64) : `vb-item-${idx}`,
            url: cleanUrl,
            thumbUrl: cleanThumb,
            title: typeof it.title === 'string' ? it.title.trim().slice(0, 80) : 'Sonho',
            category: typeof it.category === 'string' ? it.category.trim().slice(0, 40) : 'Sonhos',
            caption: typeof it.caption === 'string' ? it.caption.trim().slice(0, 120) : '',
            source:
              it.source === 'wikimedia' || it.source === 'openverse' || it.source === 'upload'
                ? it.source
                : ('curated' as const),
            ...(cleanStoragePath ? { storagePath: cleanStoragePath } : {}),
          };
        })
    : [];
  return {
    configured: Boolean(raw.configured && safeItems.length > 0),
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 60) : 'Meu Quadro dos Sonhos',
    items: safeItems,
  };
}

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'auroral-dark',
  accent: 'amber',
  widgets: [
    'nma_wake',
    'savers_progress',
    'challenge_30d',
    'motivational_coach',
    'reading_pace',
    'weekly_consistency',
  ],
  routineMode: 'full',
  wakeUpTarget: '05:30',
  reminderEnabled: true,
  reminderTime: '05:35',
  shareAchievements: true,
  avatarSetupDone: true,
  careProfile: DEFAULT_CARE_PROFILE,
};

export const WAKE_UP_STEPS = [
  {
    step: 1,
    title: 'Programar intenção noturna antes de dormir',
    detail: 'Defina um propósito claro ao deitar para despertar com direção imediata e expectativa ativa.',
    nmaGain: '+1 IDA',
  },
  {
    step: 2,
    title: 'Alarme fora do alcance da cama',
    detail: 'O deslocamento físico imediato interrompe a inércia postural e ativa o estado de alerta.',
    nmaGain: '+1 IDA',
  },
  {
    step: 3,
    title: 'Higiene bucal e estímulo térmico no rosto',
    detail: 'Ativação sensorial rápida para reduzir a sonolência residual nos primeiros minutos.',
    nmaGain: '+1 IDA',
  },
  {
    step: 4,
    title: 'Hidratação celular imediata (copo de água)',
    detail: 'Repõe líquidos após o jejum noturno, oxigenando o cérebro e restaurando a disposição.',
    nmaGain: '+1 IDA',
  },
  {
    step: 5,
    title: 'Vestir traje de movimento ou iniciar banho ativo',
    detail: 'Sinaliza fisicamente para o sistema nervoso que o Ritual Matinal já começou.',
    nmaGain: '+1 IDA',
  },
] as const;

export const MEDAL_CATALOG: Array<Omit<AchievementMedal, 'unlockedAt'>> = [
  {
    id: 'medal-first-dawn',
    code: 'FIRST_DAWN',
    title: 'Primeira Ruptura',
    description: 'Concluiu 100% do Protocolo de Ativação (Mente e Corpo) em um dia.',
    tier: 'bronze',
    iconName: 'Sunrise',
  },
  {
    id: 'medal-no-snooze',
    code: 'NO_SNOOZE',
    title: 'Ignição Máxima',
    description: 'Alcançou IDA Nível 6 completando os 5 passos do Protocolo de Ignição ao despertar.',
    tier: 'bronze',
    iconName: 'AlarmClockCheck',
  },
  {
    id: 'medal-phase-1',
    code: 'PHASE_1_10D',
    title: 'Inércia Rompida',
    description: 'Completou 10 dias consistentes vencendo a Fase 1 da Jornada de 30 Dias.',
    tier: 'prata',
    iconName: 'Flame',
  },
  {
    id: 'medal-phase-2',
    code: 'PHASE_2_20D',
    title: 'Tração Neural',
    description: 'Completou 20 dias de consistência consolidando a Fase 2.',
    tier: 'ouro',
    iconName: 'ShieldCheck',
  },
  {
    id: 'medal-phase-3',
    code: 'UNSTOPPABLE_30D',
    title: 'Ápice Consolidado',
    description: 'Completou os 30 dias da Jornada de Consolidação de Hábitos.',
    tier: 'platina',
    iconName: 'Crown',
  },
  {
    id: 'medal-reader-100',
    code: 'READER_100P',
    title: 'Mente Expansiva',
    description: 'Acumulou 100+ páginas lidas durante o Ritual Matinal.',
    tier: 'prata',
    iconName: 'BookOpen',
  },
  {
    id: 'medal-scribe-7',
    code: 'SCRIBE_7',
    title: 'Clareza & Registro',
    description: 'Registrou 7 ou mais entradas estruturadas no Diário Matinal.',
    tier: 'ouro',
    iconName: 'Feather',
  },
  {
    id: 'medal-tribe-mentor',
    code: 'TRIBE_MENTOR',
    title: 'Pilar da Comunidade',
    description: 'Compartilhou conquistas e participa ativamente de um grupo de evolução.',
    tier: 'ouro',
    iconName: 'Users',
  },
];

const LEVEL_TITLES = [
  'Despertando',
  'Consistente',
  'Disciplinado',
  'Alinhado',
  'Equilíbrio Vital',
  'Catalisador',
  'Inabalável',
  'Alta Performance',
  'Arquiteto do Dia',
  'Mestre do Ápice',
];

export function computeLevelFromXp(xp: number): {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const safeXp = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  const xpPerLevel = 250;
  const level = Math.floor(safeXp / xpPerLevel) + 1;
  const currentLevelXp = safeXp % xpPerLevel;
  const nextLevelXp = xpPerLevel;
  const progressPct = Math.min(100, Math.round((currentLevelXp / nextLevelXp) * 100));
  const title = LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];
  return { level, title, currentLevelXp, nextLevelXp, progressPct };
}

export function getChallengePhase(completedDays: number): {
  phaseNumber: 1 | 2 | 3 | 4;
  phaseName: string;
  dayInCycle: number;
  cycleProgressPct: number;
  guidance: string;
} {
  const days = Number.isFinite(completedDays) ? Math.max(0, Math.floor(completedDays)) : 0;
  if (days <= 10) {
    return {
      phaseNumber: 1,
      phaseName: 'Fase 1 · Ruptura de Inércia (Dias 1–10)',
      dayInCycle: Math.max(1, days),
      cycleProgressPct: Math.min(100, Math.round((days / 30) * 100)),
      guidance:
        'Os primeiros dias exigem esforço consciente para quebrar o padrão antigo. A repetição diária está criando novas conexões.',
    };
  }
  if (days <= 20) {
    return {
      phaseNumber: 2,
      phaseName: 'Fase 2 · Tração Neural (Dias 11–20)',
      dayInCycle: days,
      cycleProgressPct: Math.min(100, Math.round((days / 30) * 100)),
      guidance:
        'O atrito inicial diminui e o foco matinal começa a fluir. Mantenha o ritmo do seu Protocolo de Ativação.',
    };
  }
  if (days < 30) {
    return {
      phaseNumber: 3,
      phaseName: 'Fase 3 · Identidade Consolidada (Dias 21–30)',
      dayInCycle: days,
      cycleProgressPct: Math.min(100, Math.round((days / 30) * 100)),
      guidance:
        'O Ritual Matinal já faz parte de quem você é. Conecte disciplina, energia e orgulho a cada manhã concluída.',
    };
  }
  return {
    phaseNumber: 4,
    phaseName: 'Mestre do Ápice (30+ Dias)',
    dayInCycle: days,
    cycleProgressPct: 100,
    guidance:
      'Você consolidou o ciclo de 30 dias e transformou o Protocolo de Ativação (Mente e Corpo) em estilo de vida.',
  };
}

export function calculateNmaScore(wakeStepsCompleted: number[]): number {
  const uniqueValid = new Set(
    wakeStepsCompleted.filter((n) => Number.isInteger(n) && n >= 1 && n <= 5)
  );
  return Math.min(6, 1 + uniqueValid.size);
}

export function evaluateContextualReminder(params: {
  userName: string;
  completedCount: number;
  totalCount: number;
  nmaScore: number;
  streak: number;
  nextPendingTitle?: string;
}): { headline: string; body: string; tone: 'calm' | 'momentum' | 'victory' } {
  const firstName = params.userName.split(' ')[0] || 'Praticante';
  const ratio = params.totalCount > 0 ? params.completedCount / params.totalCount : 0;

  if (params.totalCount > 0 && params.completedCount >= params.totalCount) {
    return {
      headline: `Ritual Matinal concluído, ${firstName}.`,
      body: `Você completou ${params.completedCount} de ${params.totalCount} práticas e sustenta ${params.streak} dia(s) de ofensiva. Sua preparação matinal já elevou sua performance de hoje.`,
      tone: 'victory',
    };
  }

  if (params.completedCount === 0) {
    return {
      headline: `Comece pela primeira conquista, ${firstName}.`,
      body:
        params.nmaScore < 4
          ? 'Eleve seu IDA com os 5 passos de Ignição Matinal (água e movimento primeiro) e inicie pelo Silêncio intencional.'
          : `Seu IDA já está em ${params.nmaScore}/6. Dê o primeiro passo em "${params.nextPendingTitle ?? 'Silêncio'}" — mesmo o Modo Express de 6 minutos transforma o dia.`,
      tone: 'calm',
    };
  }

  const remaining = Math.max(0, params.totalCount - params.completedCount);
  const pct = Math.round(ratio * 100);
  return {
    headline: `${pct}% do ritual concluído · Faltam ${remaining} etapa(s).`,
    body: `Excelente tração! Próxima prática recomendada: "${params.nextPendingTitle ?? 'Continuar Protocolo'}". Consistência diária supera velocidade.`,
    tone: 'momentum',
  };
}

export function evaluateUnlockedMedals(stats: {
  totalCompletedDays: number;
  bestStreak: number;
  maxNmaScore: number;
  totalPagesRead: number;
  totalJournalEntries: number;
  hasSharedOrJoinedGroup: boolean;
}): string[] {
  const unlocked: string[] = [];
  if (stats.totalCompletedDays >= 1) unlocked.push('FIRST_DAWN');
  if (stats.maxNmaScore >= 6) unlocked.push('NO_SNOOZE');
  if (stats.bestStreak >= 10 || stats.totalCompletedDays >= 10) unlocked.push('PHASE_1_10D');
  if (stats.bestStreak >= 20 || stats.totalCompletedDays >= 20) unlocked.push('PHASE_2_20D');
  if (stats.bestStreak >= 30 || stats.totalCompletedDays >= 30) unlocked.push('UNSTOPPABLE_30D');
  if (stats.totalPagesRead >= 100) unlocked.push('READER_100P');
  if (stats.totalJournalEntries >= 7) unlocked.push('SCRIBE_7');
  if (stats.hasSharedOrJoinedGroup) unlocked.push('TRIBE_MENTOR');
  return unlocked;
}

export function computeDayStatus(
  completedCount: number,
  totalCount: number
): 'completed' | 'partial' | 'missed' {
  if (totalCount > 0 && completedCount >= totalCount) return 'completed';
  if (completedCount > 0) return 'partial';
  return 'missed';
}

export function extractYouTubeVideoId(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0] || '';
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : '';
    }
    if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const match = /\/(?:embed|shorts|live|v)\/([a-zA-Z0-9_-]{11})/.exec(parsed.pathname);
      if (match) return match[1];
    }
  } catch {
    const fallback = /(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([a-zA-Z0-9_-]{11})/.exec(trimmed);
    if (fallback) return fallback[1];
  }
  return '';
}

export function isMorningStreakTask(task: {
  routineScope?: 'morning' | 'daily' | null;
  isDefaultBookTask?: boolean;
}): boolean {
  if (task.routineScope === 'daily') return false;
  if (task.routineScope === 'morning') return true;
  return true;
}

export function isTaskScheduledForDate(
  daysOfWeek: readonly number[] | null | undefined,
  isoDate: string
): boolean {
  if (!Array.isArray(daysOfWeek) || daysOfWeek.length === 0) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return true;
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return true;
  return daysOfWeek.includes(parsed.getDay());
}

export function getScheduledActiveTasksForDate<
  T extends {
    active?: boolean;
    daysOfWeek?: readonly number[] | null;
    routineScope?: 'morning' | 'daily' | null;
    isDefaultBookTask?: boolean;
  },
>(tasks: readonly T[], isoDate: string, scope: 'morning' | 'daily' | 'all' = 'morning'): T[] {
  const activeTasks = tasks.filter((t) => {
    if (!t.active) return false;
    if (scope === 'morning') return isMorningStreakTask(t);
    if (scope === 'daily') return t.routineScope === 'daily';
    return true;
  });
  if (activeTasks.length === 0) return [];
  const scheduled = activeTasks.filter((t) => isTaskScheduledForDate(t.daysOfWeek, isoDate));
  return scheduled.length > 0 ? scheduled : activeTasks;
}

export function buildConsistencySeries(
  logs: DailyLog[],
  tasks: MorningTask[],
  dates: string[],
  scope: 'morning' | 'all' = 'morning'
): Array<{
  date: string;
  label: string;
  completedCount: number;
  totalCount: number;
  pct: number;
  status: 'completed' | 'partial' | 'missed';
}> {
  const logMap = new Map(logs.map((l) => [l.date, l]));

  return dates.map((date) => {
    const dayTasks = getScheduledActiveTasksForDate(tasks, date, scope);
    const dayTaskIds = new Set(dayTasks.map((t) => t.id));
    const totalCount = dayTaskIds.size;
    const log = logMap.get(date);
    const uniqueCompleted = log ? new Set(log.completedTaskIds) : null;
    const completedCount = uniqueCompleted
      ? Array.from(uniqueCompleted).filter((id) => dayTaskIds.has(id)).length
      : 0;
    const isCompleted =
      scope === 'morning'
        ? Boolean(log?.routineCompleted) || (totalCount > 0 && completedCount >= totalCount)
        : totalCount > 0 && completedCount >= totalCount;
    const status = isCompleted
      ? 'completed'
      : computeDayStatus(completedCount, totalCount);
    const pct = isCompleted
      ? 100
      : totalCount > 0
        ? Math.min(100, Math.round((completedCount / totalCount) * 100))
        : 0;
    const parts = date.split('-');
    const label = parts.length === 3 ? `${parts[2]}/${parts[1]}` : date;
    return { date, label, completedCount, totalCount, pct, status };
  });
}

export function getLocalIsoDate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getRecentDates(days: number, endDate = new Date()): string[] {
  const result: string[] = [];
  const y = endDate.getFullYear();
  const m = endDate.getMonth();
  const d = endDate.getDate();
  for (let i = days - 1; i >= 0; i--) {
    const dt = new Date(y, m, d - i, 12, 0, 0);
    result.push(getLocalIsoDate(dt));
  }
  return result;
}

const SAVER_SHORT_NAMES: Record<SaverType, string> = {
  SILENCE: 'Meditação Matinal',
  AFFIRMATIONS: 'Afirmações',
  VISUALIZATION: 'Visualização',
  EXERCISE: 'Exercícios',
  READING: 'Leitura',
  SCRIBING: 'Escrita',
  CUSTOM: 'Prática Personalizada',
};

function fnv1a32(input: string, seedOffset: number): number {
  let hash = (0x811c9dc5 ^ seedOffset) >>> 0;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

export function deterministicAchievementUuid(userId: string, key: string): string {
  const raw = `${userId}::${key}`;
  const p1 = fnv1a32(raw, 0).toString(16).padStart(8, '0');
  const p2 = fnv1a32(raw, 0x9e3779b9).toString(16).padStart(8, '0');
  const p3 = fnv1a32(raw, 0x85ebca6b).toString(16).padStart(8, '0');
  const p4 = fnv1a32(raw, 0xc2b2ae35).toString(16).padStart(8, '0');
  const hex = `${p1}${p2}${p3}${p4}`;
  // Format as RFC-4122 v4-compatible UUID
  const variantNibble = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${variantNibble}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function formatDayMonth(isoDate: string): string {
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

export function buildShareableAchievements(params: {
  user: Pick<UserProfile, 'id' | 'xp' | 'streak' | 'totalCompletedDays'>;
  medals: AchievementMedal[];
  tasks: MorningTask[];
  goals: GoalLevel10[];
  logs: DailyLog[];
  existingFeedPosts: FeedPost[];
  referenceDate?: string;
}): ShareableAchievement[] {
  const refDate = params.referenceDate ?? getLocalIsoDate();
  const currentMonth = refDate.slice(0, 7);
  const lvl = computeLevelFromXp(params.user.xp);

  const toLocalDateStr = (raw: string): string => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      return getLocalIsoDate(parsed);
    }
    return raw.slice(0, 10);
  };

  const userMonthPosts = params.existingFeedPosts.filter(
    (p) => p.userId === params.user.id && toLocalDateStr(p.createdAt).slice(0, 7) === currentMonth
  );
  const sharedIds = new Set(userMonthPosts.map((p) => p.id));
  const sharedTitles = new Set(userMonthPosts.map((p) => p.title));

  const isShared = (key: string, title: string, matchTitle = true) => {
    const detId = deterministicAchievementUuid(params.user.id, key);
    return sharedIds.has(detId) || (matchTitle && sharedTitles.has(title));
  };

  const items: ShareableAchievement[] = [];

  // 1. Perfil: Medalhas desbloqueadas neste mês
  for (const m of params.medals) {
    if (!m.unlockedAt) continue;
    const achievedDate = toLocalDateStr(m.unlockedAt);
    if (achievedDate.slice(0, 7) !== currentMonth) continue;
    const key = `medal:${m.code}:${currentMonth}`;
    const title = `Conquistou a medalha ${m.title}`;
    items.push({
      key,
      source: 'profile',
      postType: 'medal_unlocked',
      title,
      message: `${m.description} (Nível ${lvl.level} · ${params.user.xp} XP)`,
      badgeLabel: `Medalha · ${m.tier.toUpperCase()}`,
      achievedDate,
      monthKey: currentMonth,
      alreadyShared: isShared(key, title),
      medalCode: m.code,
    });
  }

  // Logs do mês atual ordenados do mais recente ao mais antigo
  const monthLogs = [...params.logs]
    .filter((l) => l.date.slice(0, 7) === currentMonth)
    .sort((a, b) => b.date.localeCompare(a.date));

  const completedMonthLogs = monthLogs.filter((l) => l.routineCompleted);

  // 2. Perfil: Ofensiva atual neste mês
  if (params.user.streak >= 1 && completedMonthLogs.length > 0) {
    const latestCompletedDate = completedMonthLogs[0].date;
    const key = `streak:${params.user.streak}:${currentMonth}`;
    const title = `Alcançou ${params.user.streak} dia(s) de ofensiva neste mês`;
    items.push({
      key,
      source: 'profile',
      postType: 'routine_completed',
      title,
      message: `Consistência ativa com ${params.user.totalCompletedDays} manhã(s) completas e ${params.user.xp} XP acumulados.`,
      badgeLabel: `Ofensiva ${params.user.streak}d`,
      achievedDate: latestCompletedDate,
      monthKey: currentMonth,
      alreadyShared: isShared(key, title),
    });
  }

  // 3. Tarefas: Dias com o Protocolo de Ativação 100% concluído neste mês (até 5 mais recentes)
  for (const log of completedMonthLogs.slice(0, 5)) {
    const dm = formatDayMonth(log.date);
    const key = `routine:${log.date}`;
    const title = `Concluiu o Protocolo de Ativação (${dm})`;
    items.push({
      key,
      source: 'tasks',
      postType: 'routine_completed',
      title,
      message: `Ritual Matinal 100% realizado com ${log.minutesFocused} min de foco e IDA ${log.nmaScore}/6.`,
      badgeLabel: `Ritual 100% · ${dm}`,
      achievedDate: log.date,
      monthKey: currentMonth,
      alreadyShared: isShared(key, title),
    });
  }

  // 4. Tarefas: Práticas individuais concluídas no mês atual (data mais recente por tarefa)
  const taskMap = new Map(params.tasks.map((t) => [t.id, t]));
  const latestTaskDate = new Map<string, string>();
  for (const log of monthLogs) {
    for (const tid of log.completedTaskIds) {
      if (!latestTaskDate.has(tid) && taskMap.has(tid)) {
        latestTaskDate.set(tid, log.date);
      }
    }
  }
  for (const [taskId, date] of latestTaskDate.entries()) {
    const task = taskMap.get(taskId);
    if (!task) continue;
    const dm = formatDayMonth(date);
    const key = `task:${task.id}:${date}`;
    const title = `Concluiu a prática: ${task.title}`;
    const saverName = SAVER_SHORT_NAMES[task.saverType] || 'Prática';
    items.push({
      key,
      source: 'tasks',
      postType: 'custom_win',
      title,
      message: `${saverName} (${task.durationMinutes} min · Meta ${task.targetMetricValue} ${task.targetMetricLabel}) realizada em ${dm}.`,
      badgeLabel: `Tarefa · ${dm}`,
      achievedDate: date,
      monthKey: currentMonth,
      alreadyShared: isShared(key, title, false),
      taskId: task.id,
    });
  }

  // 5. Tarefas/Metas: Metas de Ápice alcançadas (inclui metas batidas antecipadamente antes do prazo final)
  const allUserPosts = params.existingFeedPosts.filter((p) => p.userId === params.user.id);
  const allSharedIds = new Set(allUserPosts.map((p) => p.id));
  const allSharedTitles = new Set(allUserPosts.map((p) => p.title));

  for (const goal of params.goals) {
    if (goal.status !== 'achieved') continue;
    const achievedDateStr = goal.achievedAt ? toLocalDateStr(goal.achievedAt) : null;
    if (achievedDateStr) {
      if (achievedDateStr.slice(0, 7) !== currentMonth) continue;
    } else {
      const goalMonth = goal.targetDate ? goal.targetDate.slice(0, 7) : currentMonth;
      if (goalMonth < currentMonth) continue;
    }
    const key = `goal:${goal.id}:${currentMonth}`;
    const permanentKey = `goal:${goal.id}`;
    const title = `Atingiu a Meta de Ápice: ${goal.title}`;
    const effectiveAchievedDate =
      achievedDateStr ||
      (goal.targetDate && goal.targetDate <= refDate ? goal.targetDate : refDate);
    const goalAlreadyShared =
      isShared(key, title) ||
      allSharedIds.has(deterministicAchievementUuid(params.user.id, permanentKey)) ||
      allSharedTitles.has(title);
    items.push({
      key,
      source: 'tasks',
      postType: 'goal_achieved',
      title,
      message: `Meta de ${goal.lifeArea} concluída em 100%${goal.committedAction ? ` (${goal.committedAction})` : ''}.`,
      badgeLabel: 'Meta de Ápice',
      achievedDate: effectiveAchievedDate,
      monthKey: currentMonth,
      alreadyShared: goalAlreadyShared,
      goalId: goal.id,
    });
  }

  return items.sort((a, b) => {
    if (a.alreadyShared !== b.alreadyShared) return a.alreadyShared ? 1 : -1;
    return b.achievedDate.localeCompare(a.achievedDate);
  });
}

export function computeAscendingTimelinePoints(
  count: number,
  width: number,
  height: number
): Array<{ x: number; y: number }> {
  if (count <= 0) return [];
  const xPad = 76;
  const yBottom = height - 70; // lowest point on left
  const yTop = 132; // highest point on right (leaves headroom for full-body avatar above peak)
  if (count === 1) {
    return [{ x: Math.round(width / 2), y: Math.round((yBottom + yTop) / 2) }];
  }
  const usableW = Math.max(200, width - xPad * 2);
  const totalRise = yBottom - yTop;
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const x = Math.round(xPad + t * usableW);
    // Monotonically ascending from left (yBottom) to right (yTop) with gentle organic undulation
    const stepAmplitude = Math.min(6, Math.max(0, (totalRise / count) * 0.2));
    const wave = i === 0 || i === count - 1 ? 0 : Math.sin(i * 1.35) * stepAmplitude;
    const y = Math.round(yBottom - t * totalRise + wave);
    return { x, y };
  });
}

export interface HorizonDayNode {
  date: string;
  shortLabel: string;
  title: string;
  subtitle: string;
  completedCount: number;
  totalCount: number;
  pct: number;
  status: 'completed' | 'partial' | 'missed';
  nmaScore: number;
  minutesFocused: number;
  hasJournal: boolean;
  isToday: boolean;
  isFuture: boolean;
}

const WEEKDAY_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function getCurrentWeekDates(baseDate = new Date()): string[] {
  const start = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  start.setDate(start.getDate() - start.getDay());
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return getLocalIsoDate(dt);
  });
}

export function getCurrentMonthDates(baseDate = new Date()): string[] {
  const year = baseDate.getFullYear();
  const month = baseDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  return Array.from({ length: daysInMonth }, (_, i) => {
    const dt = new Date(year, month, i + 1);
    return getLocalIsoDate(dt);
  });
}

export function buildHorizonTimelineSeries(params: {
  horizon: 'week' | 'month';
  logs: DailyLog[];
  tasks: MorningTask[];
  journalDates?: string[];
  endDate?: Date;
  scope?: 'morning' | 'all';
}): HorizonDayNode[] {
  const baseDate = params.endDate ?? new Date();
  const dates =
    params.horizon === 'week' ? getCurrentWeekDates(baseDate) : getCurrentMonthDates(baseDate);
  const todayIso = getLocalIsoDate(baseDate);
  const series = buildConsistencySeries(params.logs, params.tasks, dates, params.scope ?? 'morning');
  const logMap = new Map(params.logs.map((l) => [l.date, l]));
  const journalSet = new Set(params.journalDates ?? []);

  return series.map((item) => {
    const log = logMap.get(item.date);
    const isToday = item.date === todayIso;
    const isFuture = item.date > todayIso;
    const parsed = new Date(`${item.date}T12:00:00`);
    const weekday = Number.isNaN(parsed.getTime()) ? '' : WEEKDAY_SHORT_PT[parsed.getDay()];
    const shortLabel =
      isToday
        ? 'Hoje'
        : params.horizon === 'week'
          ? `${weekday} ${item.label.split('/')[0]}`
          : item.label;
    const nmaScore = log?.nmaScore ?? 1;
    const minutesFocused = log?.minutesFocused ?? 0;
    const hasJournal = journalSet.has(item.date);
    const statusLabel = isFuture
      ? 'Previsto'
      : item.status === 'completed'
        ? '100% Concluído'
        : item.status === 'partial'
          ? `Parcial (${item.pct}%)`
          : 'Sem registro';

    return {
      date: item.date,
      shortLabel,
      title: isToday
        ? `Hoje (${item.label}) · ${statusLabel}`
        : `${weekday ? `${weekday}, ` : ''}${item.label} · ${statusLabel}`,
      subtitle: isFuture
        ? `Etapa futura do ${params.horizon === 'week' ? 'ciclo semanal' : 'mês atual'}`
        : `${item.completedCount}/${item.totalCount} práticas · IDA ${nmaScore}/6 · ${minutesFocused} min${
            hasJournal ? ' · Diário registrado' : ''
          }`,
      completedCount: item.completedCount,
      totalCount: item.totalCount,
      pct: item.pct,
      status: item.status,
      nmaScore,
      minutesFocused,
      hasJournal,
      isToday,
      isFuture,
    };
  });
}

export function getMonthRangeIso(year: number, monthZeroIndexed: number): {
  start: string;
  end: string;
} {
  const first = new Date(year, monthZeroIndexed, 1);
  const last = new Date(year, monthZeroIndexed + 1, 0);
  return {
    start: getLocalIsoDate(first),
    end: getLocalIsoDate(last),
  };
}

export function shouldFireScheduledReminder(params: {
  reminderEnabled: boolean;
  reminderTime: string; // HH:MM
  currentTimeHHMM: string; // HH:MM
  todayIso: string;
  lastFiredDate: string | null;
  routineCompleted: boolean;
}): boolean {
  if (!params.reminderEnabled) return false;
  if (params.routineCompleted) return false;
  if (params.lastFiredDate === params.todayIso) return false;
  const targetMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(params.reminderTime.trim());
  const nowMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(params.currentTimeHHMM.trim());
  if (!targetMatch || !nowMatch) return false;

  const targetMins = Number(targetMatch[1]) * 60 + Number(targetMatch[2]);
  const nowMins = Number(nowMatch[1]) * 60 + Number(nowMatch[2]);
  // Janela máxima de 6h após o horário programado (evita disparar lembrete matinal às 23h)
  return nowMins >= targetMins && nowMins <= targetMins + 360;
}

export function buildMilestoneMotivationalAlert(params: {
  userName: string;
  prevCompletedCount: number;
  nextCompletedCount: number;
  totalTasks: number;
  streak: number;
  goalJustAchievedTitle?: string;
}): { title: string; body: string } | null {
  const firstName = params.userName.split(' ')[0] || 'Praticante';

  if (params.goalJustAchievedTitle) {
    return {
      title: `Meta de Ápice Alcançada, ${firstName}!`,
      body: `Você levou "${params.goalJustAchievedTitle}" a 100%. Que tal registrar esse marco no seu Diário ou compartilhar sua conquista?`,
    };
  }

  if (params.totalTasks <= 0 || params.nextCompletedCount <= params.prevCompletedCount) {
    return null;
  }

  if (params.nextCompletedCount >= params.totalTasks && params.prevCompletedCount < params.totalTasks) {
    return {
      title: `Ritual Matinal completo, ${firstName}!`,
      body: `Todas as ${params.totalTasks} práticas do Protocolo de Ativação concluídas (${params.streak}d de ofensiva). Seu dia já começou no topo.`,
    };
  }

  const prevPct = Math.floor((params.prevCompletedCount / params.totalTasks) * 100);
  const nextPct = Math.floor((params.nextCompletedCount / params.totalTasks) * 100);
  if (prevPct < 50 && nextPct >= 50) {
    return {
      title: `Metade do Protocolo de Ativação concluído (${nextPct}%)!`,
      body: `Excelente cadência, ${firstName}. Faltam apenas ${params.totalTasks - params.nextCompletedCount} prática(s) para fechar seu Ritual Matinal.`,
    };
  }

  return null;
}


