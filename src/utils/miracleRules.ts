import type {
  AchievementMedal,
  AvatarConfig,
  DailyLog,
  FeedPost,
  GoalLevel10,
  MorningTask,
  SaverType,
  ShareableAchievement,
  UserPreferences,
  UserProfile,
} from '../types/miracle';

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
};

export const WAKE_UP_STEPS = [
  {
    step: 1,
    title: 'Definir intenção antes de dormir',
    detail: 'Seu primeiro pensamento ao acordar é o último antes de deitar. Crie expectativa positiva.',
    nmaGain: '+1 NMA',
  },
  {
    step: 2,
    title: 'Despertador longe da cama',
    detail: 'Movimento gera energia. Levante-se fisicamente para desligar o alarme.',
    nmaGain: '+1 NMA',
  },
  {
    step: 3,
    title: 'Escovar os dentes e lavar o rosto',
    detail: 'Estímulo sensorial imediato para sair do estado de inércia do sono.',
    nmaGain: '+1 NMA',
  },
  {
    step: 4,
    title: 'Beber um copo cheio de água',
    detail: 'Reidrata o cérebro e o corpo após 6–8h sem ingestão líquida, combatendo a fadiga.',
    nmaGain: '+1 NMA',
  },
  {
    step: 5,
    title: 'Vestir roupas de treino',
    detail: 'Prepare-se para ativar a circulação e conquistar o seu banho matinal.',
    nmaGain: '+1 NMA',
  },
] as const;

export const MEDAL_CATALOG: Array<Omit<AchievementMedal, 'unlockedAt'>> = [
  {
    id: 'medal-first-dawn',
    code: 'FIRST_DAWN',
    title: 'Primeiro Amanhecer',
    description: 'Concluiu 100% dos Salvadores de Vida em um dia.',
    tier: 'bronze',
    iconName: 'Sunrise',
  },
  {
    id: 'medal-no-snooze',
    code: 'NO_SNOOZE',
    title: 'À Prova de Soneca',
    description: 'Alcançou NMA Nível 6 completando os 5 passos ao despertar.',
    tier: 'bronze',
    iconName: 'AlarmClockCheck',
  },
  {
    id: 'medal-phase-1',
    code: 'PHASE_1_10D',
    title: 'Insuportável Superado',
    description: 'Completou 10 dias consistentes vencendo a Fase 1 do Desafio de 30 Dias.',
    tier: 'prata',
    iconName: 'Flame',
  },
  {
    id: 'medal-phase-2',
    code: 'PHASE_2_20D',
    title: 'Força no Desconforto',
    description: 'Completou 20 dias de consistência vencendo a Fase 2.',
    tier: 'ouro',
    iconName: 'ShieldCheck',
  },
  {
    id: 'medal-phase-3',
    code: 'UNSTOPPABLE_30D',
    title: 'Irrefreável Nível 10',
    description: 'Completou os 30 dias do Desafio de Transformação de Vida.',
    tier: 'platina',
    iconName: 'Crown',
  },
  {
    id: 'medal-reader-100',
    code: 'READER_100P',
    title: 'Mente Expansiva',
    description: 'Acumulou 100+ páginas lidas durante as manhãs.',
    tier: 'prata',
    iconName: 'BookOpen',
  },
  {
    id: 'medal-scribe-7',
    code: 'SCRIBE_7',
    title: 'Gratidão 2.0',
    description: 'Registrou 7 ou mais entradas estruturadas no Diário Matinal.',
    tier: 'ouro',
    iconName: 'Feather',
  },
  {
    id: 'medal-tribe-mentor',
    code: 'TRIBE_MENTOR',
    title: 'Pilar da Comunidade',
    description: 'Compartilhou conquistas e participa ativamente de um grupo de responsabilização.',
    tier: 'ouro',
    iconName: 'Users',
  },
];

const LEVEL_TITLES = [
  'Despertando',
  'Consistente',
  'Disciplinado',
  'Alinhado',
  'Construtor F.I.E.E.',
  'Catalisador',
  'Irrefreável',
  'Alta Performance',
  'Arquiteto do Dia',
  'Mestre Nível 10',
];

export function computeLevelFromXp(xp: number): {
  level: number;
  title: string;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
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
  const days = Math.max(0, completedDays);
  if (days <= 10) {
    return {
      phaseNumber: 1,
      phaseName: 'Fase 1 · Insuportável (Dias 1–10)',
      dayInCycle: Math.max(1, days),
      cycleProgressPct: Math.min(100, Math.round((days / 30) * 100)),
      guidance:
        'Sua mente e corpo resistem à novidade. Lembre-se: essa fricção é temporária e forma sua nova identidade.',
    };
  }
  if (days <= 20) {
    return {
      phaseNumber: 2,
      phaseName: 'Fase 2 · Desconfortável (Dias 11–20)',
      dayInCycle: days,
      cycleProgressPct: Math.min(100, Math.round((days / 30) * 100)),
      guidance:
        'A resistência diminui e você já percebe clareza mental. Não negocie com a soneca — mantenha a cadência.',
    };
  }
  if (days < 30) {
    return {
      phaseNumber: 3,
      phaseName: 'Fase 3 · Irrefreável (Dias 21–30)',
      dayInCycle: days,
      cycleProgressPct: Math.min(100, Math.round((days / 30) * 100)),
      guidance:
        'O hábito já integra quem você é. Associe orgulho e prazer à sua manhã antes das 8h.',
    };
  }
  return {
    phaseNumber: 4,
    phaseName: 'Mestre Nível 10 (30+ Dias)',
    dayInCycle: days,
    cycleProgressPct: 100,
    guidance:
      'Você superou a estatística dos 95% e transformou os Salvadores de Vida em estilo de vida.',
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
      headline: `Manhã Nível 10 concluída, ${firstName}.`,
      body: `Você completou ${params.completedCount} de ${params.totalCount} práticas e sustenta ${params.streak} dia(s) de ofensiva. Seu mundo interior acabou de elevar o seu dia inteiro.`,
      tone: 'victory',
    };
  }

  if (params.completedCount === 0) {
    return {
      headline: `Comece pela primeira vitória, ${firstName}.`,
      body:
        params.nmaScore < 4
          ? 'Eleve seu NMA com os 5 passos à prova de soneca (água e movimento primeiro) e inicie pelo Silêncio intencional.'
          : `Seu NMA já está em ${params.nmaScore}/6. Dê o primeiro passo em "${params.nextPendingTitle ?? 'Silêncio'}" — mesmo a versão de 6 minutos transforma o dia.`,
      tone: 'calm',
    };
  }

  const remaining = Math.max(0, params.totalCount - params.completedCount);
  const pct = Math.round(ratio * 100);
  return {
    headline: `${pct}% da rotina concluída · Faltam ${remaining} etapa(s).`,
    body: `Excelente tração! Próxima prática recomendada: "${params.nextPendingTitle ?? 'Continuar Salvadores'}". Quem você está se tornando vale mais do que a velocidade.`,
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

export function buildConsistencySeries(
  logs: DailyLog[],
  tasks: MorningTask[],
  dates: string[]
): Array<{
  date: string;
  label: string;
  completedCount: number;
  totalCount: number;
  pct: number;
  status: 'completed' | 'partial' | 'missed';
}> {
  const activeTaskIds = new Set(tasks.filter((t) => t.active).map((t) => t.id));
  const totalCount = Math.max(1, activeTaskIds.size);
  const logMap = new Map(logs.map((l) => [l.date, l]));

  return dates.map((date) => {
    const log = logMap.get(date);
    const completedCount = log
      ? log.completedTaskIds.filter((id) => activeTaskIds.has(id)).length
      : 0;
    const status = log?.routineCompleted
      ? 'completed'
      : computeDayStatus(completedCount, totalCount);
    const pct = log?.routineCompleted
      ? 100
      : Math.min(100, Math.round((completedCount / totalCount) * 100));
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
  for (let i = days - 1; i >= 0; i--) {
    const dt = new Date(endDate);
    dt.setDate(endDate.getDate() - i);
    result.push(getLocalIsoDate(dt));
  }
  return result;
}

const SAVER_SHORT_NAMES: Record<SaverType, string> = {
  SILENCE: 'Silêncio',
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

  const userMonthPosts = params.existingFeedPosts.filter(
    (p) => p.userId === params.user.id && p.createdAt.slice(0, 7) === currentMonth
  );
  const sharedIds = new Set(userMonthPosts.map((p) => p.id));
  const sharedTitles = new Set(userMonthPosts.map((p) => p.title));

  const isShared = (key: string, title: string) => {
    const detId = deterministicAchievementUuid(params.user.id, key);
    return sharedIds.has(detId) || sharedTitles.has(title);
  };

  const items: ShareableAchievement[] = [];

  // 1. Perfil: Medalhas desbloqueadas neste mês
  for (const m of params.medals) {
    if (!m.unlockedAt) continue;
    const achievedDate = m.unlockedAt.slice(0, 10);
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

  // 3. Tarefas: Dias com os Salvadores de Vida 100% concluídos neste mês (até 5 mais recentes)
  for (const log of completedMonthLogs.slice(0, 5)) {
    const dm = formatDayMonth(log.date);
    const key = `routine:${log.date}`;
    const title = `Concluiu os Salvadores de Vida (${dm})`;
    items.push({
      key,
      source: 'tasks',
      postType: 'routine_completed',
      title,
      message: `Rotina matinal 100% realizada com ${log.minutesFocused} min de foco e NMA ${log.nmaScore}/6.`,
      badgeLabel: `Rotina 100% · ${dm}`,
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
      alreadyShared: isShared(key, title),
      taskId: task.id,
    });
  }

  // 5. Tarefas/Metas: Metas Nível 10 alcançadas dentro do mês atual
  for (const goal of params.goals) {
    if (goal.status !== 'achieved') continue;
    const goalMonth = goal.targetDate ? goal.targetDate.slice(0, 7) : currentMonth;
    if (goalMonth !== currentMonth) continue;
    const key = `goal:${goal.id}:${currentMonth}`;
    const title = `Atingiu a Meta Nível 10: ${goal.title}`;
    items.push({
      key,
      source: 'tasks',
      postType: 'goal_achieved',
      title,
      message: `Meta de ${goal.lifeArea} concluída em 100%${goal.committedAction ? ` (${goal.committedAction})` : ''}.`,
      badgeLabel: 'Meta Nível 10',
      achievedDate: goal.targetDate || refDate,
      monthKey: currentMonth,
      alreadyShared: isShared(key, title),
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
}): HorizonDayNode[] {
  const baseDate = params.endDate ?? new Date();
  const dates =
    params.horizon === 'week' ? getCurrentWeekDates(baseDate) : getCurrentMonthDates(baseDate);
  const todayIso = getLocalIsoDate(baseDate);
  const series = buildConsistencySeries(params.logs, params.tasks, dates);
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
        : `${item.completedCount}/${item.totalCount} práticas · NMA ${nmaScore}/6 · ${minutesFocused} min${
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
  const targetMatch = /^(\d{2}):(\d{2})$/.exec(params.reminderTime.trim());
  const nowMatch = /^(\d{2}):(\d{2})$/.exec(params.currentTimeHHMM.trim());
  if (!targetMatch || !nowMatch) return false;

  const targetMins = Number(targetMatch[1]) * 60 + Number(targetMatch[2]);
  const nowMins = Number(nowMatch[1]) * 60 + Number(nowMatch[2]);
  return nowMins >= targetMins;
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
      title: `Meta Nível 10 Alcançada, ${firstName}!`,
      body: `Você levou "${params.goalJustAchievedTitle}" a 100%. Que tal registrar esse marco no seu Diário ou compartilhar sua vitória?`,
    };
  }

  if (params.totalTasks <= 0 || params.nextCompletedCount <= params.prevCompletedCount) {
    return null;
  }

  if (params.nextCompletedCount >= params.totalTasks && params.prevCompletedCount < params.totalTasks) {
    return {
      title: `Manhã Nível 10 completa, ${firstName}!`,
      body: `Todos os ${params.totalTasks} Salvadores de Vida concluídos (${params.streak}d de ofensiva). Seu dia já começou em vitória.`,
    };
  }

  const prevPct = Math.floor((params.prevCompletedCount / params.totalTasks) * 100);
  const nextPct = Math.floor((params.nextCompletedCount / params.totalTasks) * 100);
  if (prevPct < 50 && nextPct >= 50) {
    return {
      title: `Metade da escalada matinal vencida (${nextPct}%)!`,
      body: `Excelente cadência, ${firstName}. Faltam apenas ${params.totalTasks - params.nextCompletedCount} prática(s) para fechar sua manhã.`,
    };
  }

  return null;
}


