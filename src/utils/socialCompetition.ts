export type LeagueTierId =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'sapphire'
  | 'ruby'
  | 'emerald'
  | 'obsidian'
  | 'apex';

export interface LeagueTierMeta {
  id: LeagueTierId;
  order: number;
  name: string;
  emoji: string;
  color: string;
  accentBg: string;
  promotionRewardGold: number;
  top1RewardGold: number;
}

export const LEAGUE_TIERS: readonly LeagueTierMeta[] = [
  {
    id: 'bronze',
    order: 0,
    name: 'Bronze',
    emoji: '🥉',
    color: '#cd7f32',
    accentBg: 'rgba(205, 127, 50, 0.16)',
    promotionRewardGold: 40,
    top1RewardGold: 80,
  },
  {
    id: 'silver',
    order: 1,
    name: 'Prata',
    emoji: '🥈',
    color: '#cbd5e1',
    accentBg: 'rgba(203, 213, 225, 0.16)',
    promotionRewardGold: 55,
    top1RewardGold: 110,
  },
  {
    id: 'gold',
    order: 2,
    name: 'Ouro',
    emoji: '🥇',
    color: '#f59e0b',
    accentBg: 'rgba(245, 158, 11, 0.16)',
    promotionRewardGold: 75,
    top1RewardGold: 150,
  },
  {
    id: 'sapphire',
    order: 3,
    name: 'Safira',
    emoji: '💎',
    color: '#38bdf8',
    accentBg: 'rgba(56, 189, 248, 0.16)',
    promotionRewardGold: 95,
    top1RewardGold: 190,
  },
  {
    id: 'ruby',
    order: 4,
    name: 'Rubi',
    emoji: '❤️‍🔥',
    color: '#f43f5e',
    accentBg: 'rgba(244, 63, 94, 0.16)',
    promotionRewardGold: 120,
    top1RewardGold: 240,
  },
  {
    id: 'emerald',
    order: 5,
    name: 'Esmeralda',
    emoji: '💚',
    color: '#10b981',
    accentBg: 'rgba(16, 185, 129, 0.16)',
    promotionRewardGold: 150,
    top1RewardGold: 300,
  },
  {
    id: 'obsidian',
    order: 6,
    name: 'Obsidiana',
    emoji: '🖤',
    color: '#a855f7',
    accentBg: 'rgba(168, 85, 247, 0.18)',
    promotionRewardGold: 185,
    top1RewardGold: 370,
  },
  {
    id: 'apex',
    order: 7,
    name: 'Ápice',
    emoji: '👑',
    color: '#facc15',
    accentBg: 'rgba(250, 204, 21, 0.18)',
    promotionRewardGold: 220,
    top1RewardGold: 500,
  },
] as const;

export const LEAGUE_BUCKET_SIZE = 25;
export const PACT_MILESTONE_7_GOLD = 100;
export const PACT_MILESTONE_7_XP = 60;

export function getLeagueTierMeta(tier: string): LeagueTierMeta {
  const found = LEAGUE_TIERS.find((item) => item.id === tier);
  return found ?? LEAGUE_TIERS[0];
}

export function getNextLeagueTier(tier: LeagueTierId): LeagueTierId {
  const current = getLeagueTierMeta(tier);
  const next = LEAGUE_TIERS[current.order + 1];
  return next ? next.id : current.id;
}

export function getPreviousLeagueTier(tier: LeagueTierId): LeagueTierId {
  const current = getLeagueTierMeta(tier);
  const prev = LEAGUE_TIERS[current.order - 1];
  return prev ? prev.id : current.id;
}

/**
 * Returns ISO week key in UTC (e.g. "2026-W49"), resetting Monday 00:00 UTC.
 */
export function getIsoWeekKey(date: Date = new Date()): string {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = utc.getUTCDay() || 7; // Mon=1 .. Sun=7
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getPreviousIsoWeekKey(date: Date = new Date()): string {
  const prev = new Date(date.getTime() - 7 * 86400000);
  return getIsoWeekKey(prev);
}

/**
 * Returns remaining time until Sunday 23:59:59 UTC of the current ISO week.
 */
export function getWeekRemainingMs(now: Date = new Date()): number {
  const utcDay = now.getUTCDay() || 7; // Mon=1..Sun=7
  const daysUntilSunday = 7 - utcDay;
  const endOfWeek = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + daysUntilSunday,
    23,
    59,
    59,
    999
  );
  return Math.max(0, endOfWeek - now.getTime());
}

export function formatRemainingCountdown(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60000));
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export type LeagueZone = 'promotion' | 'safe' | 'relegation';

export interface LeagueStandingInput {
  userId: string;
  weeklyXp: number;
  joinedAt: string;
}

export interface LeagueStandingResult<T extends LeagueStandingInput> {
  ranked: Array<T & { rank: number; zone: LeagueZone }>;
  promotionCutoff: number;
  relegationStartRank: number | null;
  myRank: number | null;
  myZone: LeagueZone;
  xpToPromotion: number;
  xpToSafety: number;
}

export function computeLeagueStandings<T extends LeagueStandingInput>(
  members: readonly T[],
  tier: LeagueTierId,
  currentUserId: string
): LeagueStandingResult<T> {
  const sorted = [...members].sort((a, b) => {
    if (b.weeklyXp !== a.weeklyXp) return b.weeklyXp - a.weeklyXp;
    return a.joinedAt.localeCompare(b.joinedAt);
  });

  const total = sorted.length;
  const isTopTier = tier === 'apex';
  const isBottomTier = tier === 'bronze';

  // Top 5 promote in normal buckets (>= 10 players); top 3 in smaller buckets (>= 4); top 1 in tiny buckets (>= 2).
  const promotionCutoff = isTopTier
    ? Math.min(3, total) // Top 3 podium in Apex
    : total >= 10
      ? 5
      : total >= 4
        ? 3
        : total >= 2
          ? 1
          : 0;

  // Bottom 5 relegate only when bucket has >= 12 players and not Bronze.
  const relegationCount = !isBottomTier && total >= 12 ? 5 : 0;
  const relegationStartRank = relegationCount > 0 ? total - relegationCount + 1 : null;

  const ranked = sorted.map((item, idx) => {
    const rank = idx + 1;
    let zone: LeagueZone = 'safe';
    if (promotionCutoff > 0 && rank <= promotionCutoff) {
      zone = 'promotion';
    } else if (relegationStartRank !== null && rank >= relegationStartRank) {
      zone = 'relegation';
    }
    return { ...item, rank, zone };
  });

  const me = ranked.find((item) => item.userId === currentUserId) ?? null;
  const myRank = me?.rank ?? null;
  const myZone: LeagueZone = me?.zone ?? 'safe';

  let xpToPromotion = 0;
  if (me && myZone !== 'promotion' && promotionCutoff > 0 && ranked[promotionCutoff - 1]) {
    const targetXp = ranked[promotionCutoff - 1].weeklyXp;
    xpToPromotion = Math.max(1, targetXp - me.weeklyXp + 1);
  }

  let xpToSafety = 0;
  if (me && myZone === 'relegation' && relegationStartRank !== null && ranked[relegationStartRank - 2]) {
    const safeXp = ranked[relegationStartRank - 2].weeklyXp;
    xpToSafety = Math.max(1, safeXp - me.weeklyXp + 1);
  }

  return {
    ranked,
    promotionCutoff,
    relegationStartRank,
    myRank,
    myZone,
    xpToPromotion,
    xpToSafety,
  };
}

export function computeNextWeekTierAndReward(params: {
  previousTier: LeagueTierId;
  previousRank: number;
  previousBucketSize: number;
  previousWeeklyXp: number;
}): {
  nextTier: LeagueTierId;
  promoted: boolean;
  relegated: boolean;
  rewardGold: number;
} {
  const { previousTier, previousRank, previousBucketSize, previousWeeklyXp } = params;
  const meta = getLeagueTierMeta(previousTier);

  if (previousWeeklyXp <= 0) {
    return {
      nextTier: previousTier,
      promoted: false,
      relegated: false,
      rewardGold: 0,
    };
  }

  const promotionCutoff =
    previousTier === 'apex'
      ? Math.min(3, previousBucketSize)
      : previousBucketSize >= 10
        ? 5
        : previousBucketSize >= 4
          ? 3
          : previousBucketSize >= 2
            ? 1
            : 0;

  const relegationCount = previousTier !== 'bronze' && previousBucketSize >= 12 ? 5 : 0;
  const relegationStartRank = relegationCount > 0 ? previousBucketSize - relegationCount + 1 : null;

  if (promotionCutoff > 0 && previousRank <= promotionCutoff) {
    const promoted = previousTier !== 'apex';
    const rewardGold = previousRank === 1 ? meta.top1RewardGold : meta.promotionRewardGold;
    return {
      nextTier: promoted ? getNextLeagueTier(previousTier) : previousTier,
      promoted,
      relegated: false,
      rewardGold,
    };
  }

  if (relegationStartRank !== null && previousRank >= relegationStartRank) {
    return {
      nextTier: getPreviousLeagueTier(previousTier),
      promoted: false,
      relegated: true,
      rewardGold: 0,
    };
  }

  return {
    nextTier: previousTier,
    promoted: false,
    relegated: false,
    rewardGold: 0,
  };
}

export function computeDuoStreakAdvance(params: {
  currentDuoStreak: number;
  bestDuoStreak: number;
  lastBothCompletedDate: string | null;
  todayIso: string;
  yesterdayIso: string;
}): {
  duoStreak: number;
  bestDuoStreak: number;
  lastBothCompletedDate: string;
  changed: boolean;
} {
  const { currentDuoStreak, bestDuoStreak, lastBothCompletedDate, todayIso, yesterdayIso } = params;
  if (lastBothCompletedDate && todayIso <= lastBothCompletedDate) {
    return {
      duoStreak: currentDuoStreak,
      bestDuoStreak,
      lastBothCompletedDate,
      changed: false,
    };
  }
  const nextStreak = lastBothCompletedDate === yesterdayIso ? currentDuoStreak + 1 : 1;
  const nextBest = Math.max(bestDuoStreak, nextStreak);
  return {
    duoStreak: nextStreak,
    bestDuoStreak: nextBest,
    lastBothCompletedDate: todayIso,
    changed: true,
  };
}
