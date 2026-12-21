import type { DailyLog, JournalEntry, MorningTask } from '../types/miracle';
import { getScheduledActiveTasksForDate } from './miracleRules';

export type DailyQuestId = 'morning_steps' | 'mind_checkin' | 'full_protocol';

export interface DailyQuestItem {
  id: DailyQuestId;
  title: string;
  subtitle: string;
  emoji: string;
  tier: 'easy' | 'medium' | 'challenge';
  progress: number;
  target: number;
  completed: boolean;
  claimed: boolean;
  rewardGold: number;
  rewardXp: number;
  rewardKey: string;
}

export interface DailyQuestsSnapshot {
  date: string;
  quests: DailyQuestItem[];
  claimedCount: number;
  totalCount: number;
  chestRewardKey: string;
  chestRewardGold: number;
  chestRewardXp: number;
  chestUnlocked: boolean;
  chestClaimed: boolean;
}

export const DAILY_CHEST_REWARD = {
  gold: 50,
  xp: 30,
} as const;

export function getDailyQuestRewardKey(dateIso: string, questId: DailyQuestId): string {
  return `quest:${dateIso}:${questId}`;
}

export function getDailyChestRewardKey(dateIso: string): string {
  return `quest_chest:${dateIso}`;
}

export function evaluateDailyQuests(params: {
  dateIso: string;
  tasks: Array<
    Pick<MorningTask, 'id' | 'active'> & {
      daysOfWeek?: readonly number[] | null;
      routineScope?: MorningTask['routineScope'];
      isDefaultBookTask?: boolean;
    }
  >;
  todayLog?: Pick<DailyLog, 'completedTaskIds' | 'wakeStepsCompleted' | 'routineCompleted'> | null;
  todayJournal?: Partial<
    Pick<
      JournalEntry,
      'gratitude' | 'accomplishments' | 'dailySynopsis' | 'privateDiaryText' | 'pagesRead' | 'morningCheckIn'
    >
  > | null;
  rewardedKeys: readonly string[];
}): DailyQuestsSnapshot {
  const { dateIso, tasks, todayLog, todayJournal, rewardedKeys } = params;
  const rewardedSet = new Set(rewardedKeys);

  const activeTasks = getScheduledActiveTasksForDate(tasks, dateIso);
  const completedIds = new Set(todayLog?.completedTaskIds ?? []);
  const completedTaskCount = activeTasks.filter((t) => completedIds.has(t.id)).length;
  const wakeStepsCount = new Set(
    (todayLog?.wakeStepsCompleted ?? []).filter((n) => Number.isInteger(n) && n >= 1 && n <= 5)
  ).size;
  const routineDone =
    Boolean(todayLog?.routineCompleted) ||
    (activeTasks.length > 0 && completedTaskCount >= activeTasks.length);

  const stepTarget = Math.max(1, Math.min(2, activeTasks.length || 2));
  const stepProgress = Math.min(stepTarget, completedTaskCount);

  const hasJournalActivity = Boolean(
    todayJournal &&
      (todayJournal.gratitude?.trim() ||
        todayJournal.accomplishments?.trim() ||
        todayJournal.dailySynopsis?.trim() ||
        todayJournal.privateDiaryText?.trim() ||
        (todayJournal.pagesRead ?? 0) > 0 ||
        todayJournal.morningCheckIn?.completedAt)
  );
  const mindDone = hasJournalActivity || wakeStepsCount >= 3;

  const q1Key = getDailyQuestRewardKey(dateIso, 'morning_steps');
  const q2Key = getDailyQuestRewardKey(dateIso, 'mind_checkin');
  const q3Key = getDailyQuestRewardKey(dateIso, 'full_protocol');

  const quests: DailyQuestItem[] = [
    {
      id: 'morning_steps',
      title: `Concluir ${stepTarget} ${stepTarget === 1 ? 'etapa' : 'etapas'} do Protocolo`,
      subtitle: 'Comece quebrando a inércia logo cedo',
      emoji: '⚡',
      tier: 'easy',
      progress: stepProgress,
      target: stepTarget,
      completed: stepProgress >= stepTarget,
      claimed: rewardedSet.has(q1Key),
      rewardGold: 25,
      rewardXp: 15,
      rewardKey: q1Key,
    },
    {
      id: 'mind_checkin',
      title: 'Diário Express ou 3 passos de Ignição',
      subtitle: 'Registre 1 gratidão/leitura ou ative seu despertar',
      emoji: '🧠',
      tier: 'medium',
      progress: mindDone ? 1 : 0,
      target: 1,
      completed: mindDone,
      claimed: rewardedSet.has(q2Key),
      rewardGold: 40,
      rewardXp: 20,
      rewardKey: q2Key,
    },
    {
      id: 'full_protocol',
      title: 'Fechar 100% da Rotina Matinal',
      subtitle: 'Complete todas as tarefas ativas de hoje',
      emoji: '👑',
      tier: 'challenge',
      progress: routineDone ? 1 : 0,
      target: 1,
      completed: routineDone,
      claimed: rewardedSet.has(q3Key),
      rewardGold: 75,
      rewardXp: 40,
      rewardKey: q3Key,
    },
  ];

  const claimedCount = quests.filter((q) => q.claimed).length;
  const chestRewardKey = getDailyChestRewardKey(dateIso);
  const chestClaimed = rewardedSet.has(chestRewardKey);
  const chestUnlocked = claimedCount === quests.length;

  return {
    date: dateIso,
    quests,
    claimedCount,
    totalCount: quests.length,
    chestRewardKey,
    chestRewardGold: DAILY_CHEST_REWARD.gold,
    chestRewardXp: DAILY_CHEST_REWARD.xp,
    chestUnlocked,
    chestClaimed,
  };
}
