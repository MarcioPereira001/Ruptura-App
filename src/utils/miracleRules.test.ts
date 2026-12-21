import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildConsistencySeries,
  buildHorizonTimelineSeries,
  buildMilestoneMotivationalAlert,
  buildShareableAchievements,
  calculateNmaScore,
  computeAscendingTimelinePoints,
  computeDayStatus,
  computeLevelFromXp,
  deterministicAchievementUuid,
  evaluateContextualReminder,
  evaluateUnlockedMedals,
  extractYouTubeVideoId,
  getChallengePhase,
  getMonthRangeIso,
  getScheduledActiveTasksForDate,
  isMorningStreakTask,
  normalizeCareProfile,
  shouldFireScheduledReminder,
} from './miracleRules';
import {
  CARE_SETUP_CURRENT_VERSION,
  DAILY_MESSAGE_PREFERENCES,
  buildLocalDailyWelcomeMessage,
  computeNumerologyProfile,
  computeZodiacSign,
  selectDailyPreferenceForDate,
} from './dailyMessageCatalog';
import type { AchievementMedal, DailyLog, FeedPost, GoalLevel10, MorningTask } from '../types/miracle';
import {
  ACCESSORY_OPTIONS,
  AURA_OPTIONS,
  BODY_TYPE_OPTIONS,
  EAR_STYLE_OPTIONS,
  EXPRESSION_LINE_OPTIONS,
  EYEBROW_STYLE_OPTIONS,
  EYE_STYLE_OPTIONS,
  FACE_SHAPE_OPTIONS,
  FACIAL_HAIR_OPTIONS,
  HAIR_STYLE_OPTIONS,
  MOUTH_STYLE_OPTIONS,
  NOSE_STYLE_OPTIONS,
  OUTFIT_STYLE_OPTIONS,
  PET_OPTIONS,
  SECONDARY_ACCESSORY_OPTIONS,
  SHOE_STYLE_OPTIONS,
  VEHICLE_OPTIONS,
  clampAvatarScale,
  mapExpressionToMouth,
  normalizeAvatarConfig,
  randomizeAvatarConfig,
} from './avatarCatalog';
import {
  GOLD_REWARDS,
  GOLD_SHOP_ITEMS,
  awardGoldOnce,
  computeGoalGoldReward,
  getItemVisualEffectDescription,
  getStreakCalendarRewardForDay,
  mergeGoldWallets,
  normalizeGoldWallet,
  sanitizeAvatarAgainstWallet,
  unlockStreakMilestoneItemOnce,
} from './goldShopCatalog';

test('computeLevelFromXp calculates level, title and progress accurately', () => {
  const lvl1 = computeLevelFromXp(0);
  assert.equal(lvl1.level, 1);
  assert.equal(lvl1.title, 'Despertando');
  assert.equal(lvl1.progressPct, 0);

  const lvl2 = computeLevelFromXp(375);
  assert.equal(lvl2.level, 2);
  assert.equal(lvl2.title, 'Consistente');
  assert.equal(lvl2.currentLevelXp, 125);
  assert.equal(lvl2.progressPct, 50);
});

test('getChallengePhase maps 30-day behavioral consolidation phases accurately', () => {
  assert.equal(getChallengePhase(1).phaseNumber, 1);
  assert.equal(getChallengePhase(10).phaseNumber, 1);
  assert.equal(getChallengePhase(11).phaseNumber, 2);
  assert.equal(getChallengePhase(20).phaseNumber, 2);
  assert.equal(getChallengePhase(25).phaseNumber, 3);
  assert.equal(getChallengePhase(30).phaseNumber, 4);
});

test('calculateNmaScore starts at 1 and scales to 6 with unique valid steps', () => {
  assert.equal(calculateNmaScore([]), 1);
  assert.equal(calculateNmaScore([1, 2, 2, 99]), 3);
  assert.equal(calculateNmaScore([1, 2, 3, 4, 5]), 6);
});

test('evaluateContextualReminder returns appropriate tone for 0%, partial, and 100%', () => {
  const start = evaluateContextualReminder({
    userName: 'Ana Silva',
    completedCount: 0,
    totalCount: 6,
    nmaScore: 2,
    streak: 0,
    nextPendingTitle: 'Silêncio',
  });
  assert.equal(start.tone, 'calm');

  const mid = evaluateContextualReminder({
    userName: 'Ana Silva',
    completedCount: 3,
    totalCount: 6,
    nmaScore: 5,
    streak: 4,
    nextPendingTitle: 'Leitura',
  });
  assert.equal(mid.tone, 'momentum');
  assert.match(mid.headline, /50%/);

  const done = evaluateContextualReminder({
    userName: 'Ana Silva',
    completedCount: 6,
    totalCount: 6,
    nmaScore: 6,
    streak: 5,
  });
  assert.equal(done.tone, 'victory');
});

test('evaluateUnlockedMedals unlocks earned badges deterministically', () => {
  const medals = evaluateUnlockedMedals({
    totalCompletedDays: 12,
    bestStreak: 12,
    maxNmaScore: 6,
    totalPagesRead: 120,
    totalJournalEntries: 7,
    hasSharedOrJoinedGroup: true,
  });
  assert.ok(medals.includes('FIRST_DAWN'));
  assert.ok(medals.includes('NO_SNOOZE'));
  assert.ok(medals.includes('PHASE_1_10D'));
  assert.ok(!medals.includes('PHASE_2_20D'));
  assert.ok(medals.includes('READER_100P'));
  assert.ok(medals.includes('SCRIBE_7'));
  assert.ok(medals.includes('TRIBE_MENTOR'));
});

test('buildConsistencySeries aligns completed, partial, and missed days', () => {
  const tasks: MorningTask[] = [
    {
      id: 't1',
      userId: 'u1',
      title: 'Silêncio',
      description: '',
      saverType: 'SILENCE',
      fiee: 'ESPIRITUAL',
      lifeArea: 'ESPIRITUALIDADE',
      goalId: null,
      durationMinutes: 5,
      sixMinDurationSeconds: 60,
      scheduledTime: '05:30',
      priority: 'essencial',
      targetMetricLabel: 'min',
      targetMetricValue: 5,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [],
      sortOrder: 1,
      isDefaultBookTask: true,
      active: true,
    },
    {
      id: 't2',
      userId: 'u1',
      title: 'Leitura',
      description: '',
      saverType: 'READING',
      fiee: 'INTELECTUAL',
      lifeArea: 'MENTALIDADE',
      goalId: null,
      durationMinutes: 20,
      sixMinDurationSeconds: 60,
      scheduledTime: '06:00',
      priority: 'alta',
      targetMetricLabel: 'páginas',
      targetMetricValue: 10,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [],
      sortOrder: 2,
      isDefaultBookTask: true,
      active: true,
    },
  ];
  const logs: DailyLog[] = [
    {
      date: '2026-11-12',
      completedTaskIds: ['t1', 't2'],
      wakeStepsCompleted: [1, 2, 3, 4, 5],
      nmaScore: 6,
      minutesFocused: 25,
      pagesReadToday: 10,
      routineCompleted: true,
    },
    {
      date: '2026-11-13',
      completedTaskIds: ['t1'],
      wakeStepsCompleted: [1, 2],
      nmaScore: 3,
      minutesFocused: 5,
      pagesReadToday: 0,
      routineCompleted: false,
    },
  ];
  const series = buildConsistencySeries(logs, tasks, ['2026-11-12', '2026-11-13', '2026-11-14']);
  assert.equal(series[0].status, 'completed');
  assert.equal(series[0].pct, 100);
  assert.equal(series[1].status, 'partial');
  assert.equal(series[1].pct, 50);
  assert.equal(series[2].status, 'missed');
  assert.equal(computeDayStatus(0, 2), 'missed');
});

test('buildShareableAchievements filters strictly to current month and marks already shared items', () => {
  const user = { id: 'u1', xp: 520, streak: 4, totalCompletedDays: 8 };
  const medals: AchievementMedal[] = [
    {
      id: 'm1',
      code: 'FIRST_DAWN',
      title: 'Primeira Ruptura',
      description: 'Concluiu 100% do Protocolo de Ativação em um dia.',
      tier: 'bronze',
      iconName: 'Sunrise',
      unlockedAt: '2026-11-10T06:30:00.000Z',
    },
    {
      id: 'm2',
      code: 'NO_SNOOZE',
      title: 'Ignição Máxima',
      description: 'IDA Nível 6',
      tier: 'bronze',
      iconName: 'AlarmClockCheck',
      unlockedAt: '2026-10-28T06:30:00.000Z', // previous month — must be excluded!
    },
  ];
  const tasks: MorningTask[] = [
    {
      id: 't1',
      userId: 'u1',
      title: 'Silêncio Intencional',
      description: '',
      saverType: 'SILENCE',
      fiee: 'ESPIRITUAL',
      lifeArea: 'ESPIRITUALIDADE',
      goalId: null,
      durationMinutes: 5,
      sixMinDurationSeconds: 60,
      scheduledTime: '05:30',
      priority: 'essencial',
      targetMetricLabel: 'min',
      targetMetricValue: 5,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [],
      sortOrder: 1,
      isDefaultBookTask: true,
      active: true,
    },
  ];
  const goals: GoalLevel10[] = [
    {
      id: 'g1',
      userId: 'u1',
      title: 'Ler 1 livro no mês',
      lifeArea: 'MENTALIDADE',
      currentScore: 10,
      targetScore: 10,
      deepWhy: '',
      identityCommitment: '',
      committedAction: '',
      frequencyLabel: 'Diário',
      targetDate: '2026-11-14',
      progressPct: 100,
      status: 'achieved',
    },
  ];
  const logs: DailyLog[] = [
    {
      date: '2026-11-13',
      completedTaskIds: ['t1'],
      wakeStepsCompleted: [1, 2, 3, 4, 5],
      nmaScore: 6,
      minutesFocused: 5,
      pagesReadToday: 0,
      routineCompleted: true,
    },
    {
      date: '2026-10-29',
      completedTaskIds: ['t1'],
      wakeStepsCompleted: [1, 2, 3],
      nmaScore: 4,
      minutesFocused: 5,
      pagesReadToday: 0,
      routineCompleted: true,
    },
  ];

  const sharedKey = 'medal:FIRST_DAWN:2026-11';
  const existingFeedPosts: FeedPost[] = [
    {
      id: deterministicAchievementUuid('u1', sharedKey),
      userId: 'u1',
      authorName: 'Ana',
      authorUsername: 'ana',
      authorAvatar: {
        bodyType: 'athletic',
        skinTone: '#F5D0B5',
        hairStyle: 'short',
        hairColor: '#111',
        facialHair: 'none',
        expression: 'radiant',
        outfit: 'zen',
        outfitColor: '#000',
        accessory: 'none',
        aura: 'none',
      },
      authorLevel: 3,
      authorStreak: 4,
      postType: 'medal_unlocked',
      title: 'Conquistou a medalha Primeira Ruptura',
      message: 'Desc',
      badgeLabel: 'Medalha · BRONZE',
      likesCount: 0,
      likedByMe: false,
      createdAt: '2026-11-10T07:00:00.000Z',
    },
  ];

  const list = buildShareableAchievements({
    user,
    medals,
    tasks,
    goals,
    logs,
    existingFeedPosts,
    referenceDate: '2026-11-14',
  });

  // Must NOT include October medal or October log
  assert.ok(list.every((item) => item.monthKey === '2026-11'));
  assert.ok(!list.some((item) => item.medalCode === 'NO_SNOOZE'));
  assert.ok(!list.some((item) => item.key === 'routine:2026-10-29'));

  const sharedMedal = list.find((item) => item.key === sharedKey);
  assert.ok(sharedMedal);
  assert.equal(sharedMedal.alreadyShared, true);

  const unsharedRoutine = list.find((item) => item.key === 'routine:2026-11-13');
  assert.ok(unsharedRoutine);
  assert.equal(unsharedRoutine.alreadyShared, false);
  assert.equal(unsharedRoutine.source, 'tasks');

  // UUID must match RFC 4122 format
  assert.match(
    deterministicAchievementUuid('u1', sharedKey),
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
  );
});

test('computeAscendingTimelinePoints rises monotonically from left to right', () => {
  const pts = computeAscendingTimelinePoints(8, 960, 380);
  assert.equal(pts.length, 8);
  for (let i = 1; i < pts.length; i++) {
    assert.ok(pts[i].x > pts[i - 1].x, 'x must increase left to right');
    assert.ok(pts[i].y < pts[i - 1].y, 'y must decrease (rise vertically upward) at every step');
  }
});

test('buildHorizonTimelineSeries builds current calendar week and current calendar month series', () => {
  const endDate = new Date('2026-11-14T12:00:00');
  const tasks: MorningTask[] = [
    {
      id: 't1',
      userId: 'u1',
      title: 'Silêncio',
      description: '',
      saverType: 'SILENCE',
      fiee: 'ESPIRITUAL',
      lifeArea: 'ESPIRITUALIDADE',
      goalId: null,
      durationMinutes: 5,
      sixMinDurationSeconds: 60,
      scheduledTime: '05:30',
      priority: 'essencial',
      targetMetricLabel: 'min',
      targetMetricValue: 5,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      subtasks: [],
      sortOrder: 1,
      isDefaultBookTask: true,
      active: true,
    },
  ];
  const logs: DailyLog[] = [
    {
      date: '2026-11-14',
      completedTaskIds: ['t1'],
      wakeStepsCompleted: [1, 2, 3, 4, 5],
      nmaScore: 6,
      minutesFocused: 5,
      pagesReadToday: 10,
      routineCompleted: true,
    },
  ];

  const week = buildHorizonTimelineSeries({
    horizon: 'week',
    logs,
    tasks,
    journalDates: ['2026-11-14'],
    endDate,
  });
  assert.equal(week.length, 7);
  assert.equal(week[0].date, '2026-11-08'); // Sunday of that week
  assert.equal(week[6].date, '2026-11-14'); // Saturday of that week
  assert.equal(week[6].isToday, true);
  assert.equal(week[6].isFuture, false);
  assert.equal(week[6].shortLabel, 'Hoje');
  assert.equal(week[6].status, 'completed');
  assert.equal(week[6].hasJournal, true);

  const month = buildHorizonTimelineSeries({
    horizon: 'month',
    logs,
    tasks,
    journalDates: ['2026-11-14'],
    endDate,
  });
  assert.equal(month.length, 30);
  assert.equal(month[0].date, '2026-11-01');
  assert.equal(month[13].date, '2026-11-14');
  assert.equal(month[13].isToday, true);
  assert.equal(month[13].isFuture, false);
  assert.equal(month[29].date, '2026-11-30');
  assert.equal(month[29].isFuture, true);
});

test('getMonthRangeIso computes exact start and end dates including leap-year February', () => {
  assert.deepEqual(getMonthRangeIso(2024, 1), { start: '2024-02-01', end: '2024-02-29' });
  assert.deepEqual(getMonthRangeIso(2026, 10), { start: '2026-11-01', end: '2026-11-30' });
});

test('shouldFireScheduledReminder enforces enabled flag, time threshold, completion state, and daily dedup', () => {
  assert.equal(
    shouldFireScheduledReminder({
      reminderEnabled: true,
      reminderTime: '05:35',
      currentTimeHHMM: '05:34',
      todayIso: '2026-11-15',
      lastFiredDate: null,
      routineCompleted: false,
    }),
    false
  );
  assert.equal(
    shouldFireScheduledReminder({
      reminderEnabled: true,
      reminderTime: '05:35',
      currentTimeHHMM: '05:35',
      todayIso: '2026-11-15',
      lastFiredDate: null,
      routineCompleted: false,
    }),
    true
  );
  assert.equal(
    shouldFireScheduledReminder({
      reminderEnabled: true,
      reminderTime: '05:35',
      currentTimeHHMM: '06:00',
      todayIso: '2026-11-15',
      lastFiredDate: '2026-11-15',
      routineCompleted: false,
    }),
    false
  );
  assert.equal(
    shouldFireScheduledReminder({
      reminderEnabled: true,
      reminderTime: '05:35',
      currentTimeHHMM: '06:00',
      todayIso: '2026-11-15',
      lastFiredDate: null,
      routineCompleted: true,
    }),
    false
  );
});

test('buildMilestoneMotivationalAlert produces contextual alerts for 50%, 100%, and Level 10 goal achieved', () => {
  const half = buildMilestoneMotivationalAlert({
    userName: 'Marina Silva',
    prevCompletedCount: 2,
    nextCompletedCount: 3,
    totalTasks: 6,
    streak: 4,
  });
  assert.ok(half && half.title.includes('50%'));

  const full = buildMilestoneMotivationalAlert({
    userName: 'Marina Silva',
    prevCompletedCount: 5,
    nextCompletedCount: 6,
    totalTasks: 6,
    streak: 5,
  });
  assert.ok(full && full.title.includes('Ritual Matinal completo'));

  const goal = buildMilestoneMotivationalAlert({
    userName: 'Marina Silva',
    prevCompletedCount: 3,
    nextCompletedCount: 3,
    totalTasks: 6,
    streak: 5,
    goalJustAchievedTitle: 'Correr 5km sem parar',
  });
  assert.ok(goal && goal.body.includes('Correr 5km sem parar'));
});

test('avatarCatalog exposes comprehensive options across all cute customization categories', () => {
  assert.equal(FACE_SHAPE_OPTIONS.length, 11);
  assert.equal(EYE_STYLE_OPTIONS.length, 13);
  assert.equal(EYEBROW_STYLE_OPTIONS.length, 11);
  assert.equal(NOSE_STYLE_OPTIONS.length, 11);
  assert.equal(EAR_STYLE_OPTIONS.length, 11);
  assert.equal(MOUTH_STYLE_OPTIONS.length, 13);
  assert.equal(EXPRESSION_LINE_OPTIONS.length, 13);
  assert.equal(HAIR_STYLE_OPTIONS.length, 27);
  assert.equal(FACIAL_HAIR_OPTIONS.length, 15);
  assert.equal(BODY_TYPE_OPTIONS.length, 6);
  assert.equal(OUTFIT_STYLE_OPTIONS.length, 27);
  assert.equal(SHOE_STYLE_OPTIONS.length, 12);
  assert.equal(ACCESSORY_OPTIONS.length, 28);
  assert.equal(SECONDARY_ACCESSORY_OPTIONS.length, 23);
  assert.equal(AURA_OPTIONS.length, 22);
  assert.equal(VEHICLE_OPTIONS.length, 9);
  assert.equal(PET_OPTIONS.length, 9);
});

test('clampAvatarScale and normalizeAvatarConfig preserve legacy configs and enforce bounds', () => {
  assert.equal(clampAvatarScale(undefined), 1);
  assert.equal(clampAvatarScale(Number.NaN), 1);
  assert.equal(clampAvatarScale(0.5), 0.82);
  assert.equal(clampAvatarScale(1.8), 1.18);
  assert.equal(clampAvatarScale(1.046), 1.05);

  assert.equal(mapExpressionToMouth('radiant'), 'big_grin');
  assert.equal(mapExpressionToMouth('determined'), 'smirk');
  assert.equal(mapExpressionToMouth('focused'), 'gentle');
  assert.equal(mapExpressionToMouth('serene'), 'smile');

  const legacyNormalized = normalizeAvatarConfig({
    gender: 'female',
    expression: 'radiant',
    outfitColor: '#EC4899',
  });
  assert.equal(legacyNormalized.gender, 'female');
  assert.equal(legacyNormalized.mouthStyle, 'big_grin');
  assert.equal(legacyNormalized.shoeColor, '#EC4899');
  assert.equal(legacyNormalized.avatarScale, 1);
  assert.equal(legacyNormalized.faceShape, 'round');
  assert.equal(legacyNormalized.accessory2, 'none');
});

test('randomizeAvatarConfig builds complete valid male and female avatars within scale bounds', () => {
  for (const gender of ['female', 'male'] as const) {
    const generated = randomizeAvatarConfig(gender);
    assert.equal(generated.gender, gender);
    assert.ok(
      typeof generated.avatarScale === 'number' &&
        generated.avatarScale >= 0.82 &&
        generated.avatarScale <= 1.18
    );
    assert.ok(FACE_SHAPE_OPTIONS.some((f) => f.id === generated.faceShape));
    assert.ok(EYE_STYLE_OPTIONS.some((e) => e.id === generated.eyeStyle));
    assert.ok(NOSE_STYLE_OPTIONS.some((n) => n.id === generated.noseStyle));
    assert.ok(EAR_STYLE_OPTIONS.some((e) => e.id === generated.earStyle));
    assert.ok(MOUTH_STYLE_OPTIONS.some((m) => m.id === generated.mouthStyle));
    assert.ok(EXPRESSION_LINE_OPTIONS.some((l) => l.id === generated.expressionLines));
    assert.ok(HAIR_STYLE_OPTIONS.some((h) => h.id === generated.hairStyle));
    assert.ok(OUTFIT_STYLE_OPTIONS.some((o) => o.id === generated.outfit));
    assert.ok(SHOE_STYLE_OPTIONS.some((s) => s.id === generated.shoeStyle));
    assert.ok(ACCESSORY_OPTIONS.some((a) => a.id === generated.accessory));
    if (gender === 'female') {
      assert.equal(generated.facialHair, 'none');
    }
  }
});

test('goldShopCatalog computes task/streak/goal Gold rewards and deduplicates wallet awards', () => {
  assert.equal(GOLD_REWARDS.TASK_COMPLETED, 8);
  assert.equal(GOLD_REWARDS.STREAK_DAY_COMPLETED, 80);
  assert.equal(GOLD_REWARDS.GOAL_BASE_PER_MONTH, 80);
  assert.ok(GOLD_SHOP_ITEMS.length >= 35);

  const r1m = computeGoalGoldReward({ title: 'Meta de 1 mês', frequencyLabel: 'Diário' });
  assert.equal(r1m.months, 1);
  assert.equal(r1m.gold, 80);

  const r2m = computeGoalGoldReward({ title: 'Desafio 2 meses de corrida' });
  assert.equal(r2m.months, 2);
  assert.equal(r2m.gold, 160);

  const r3m = computeGoalGoldReward({ targetDate: '2026-04-01' }, '2026-01-01');
  assert.equal(r3m.months, 3);
  assert.equal(r3m.gold, 240);

  // Anti-farm: falsos positivos de texto ("Festa de 15 anos") e datas no passado não geram bônus multiplicado
  const rFalsePos = computeGoalGoldReward({ title: 'Festa de 15 anos da minha irmã' });
  assert.equal(rFalsePos.months, 1);
  assert.equal(rFalsePos.gold, 80);

  const rPastDate = computeGoalGoldReward({ targetDate: '2024-01-01' }, '2026-01-01');
  assert.equal(rPastDate.months, 1);
  assert.equal(rPastDate.gold, 80);

  const wallet0 = normalizeGoldWallet(undefined, { xp: 100, totalCompletedDays: 2 });
  assert.equal(wallet0.balance, 2 * 80 + 20);

  const award1 = awardGoldOnce(wallet0, 'task:2026-01-01:t1', 8);
  assert.equal(award1.awarded, 8);
  assert.equal(award1.wallet.balance, wallet0.balance + 8);

  const dupAward = awardGoldOnce(award1.wallet, 'task:2026-01-01:t1', 8);
  assert.equal(dupAward.awarded, 0);
  assert.equal(dupAward.wallet.balance, award1.wallet.balance);

  // Shop ownership enforcement via sanitizeAvatarAgainstWallet
  const fallbackAvatar = normalizeAvatarConfig({ outfit: 'hoodie', vehicle: 'none', pet: 'none' });
  const spoofedCandidate = normalizeAvatarConfig({
    outfit: 'dragon_king',
    vehicle: 'skyboard',
    pet: 'bird_phoenix',
  });
  const blockedAvatar = sanitizeAvatarAgainstWallet(spoofedCandidate, fallbackAvatar, []);
  assert.equal(blockedAvatar.outfit, 'hoodie');
  assert.equal(blockedAvatar.vehicle, 'none');
  assert.equal(blockedAvatar.pet, 'none');

  const unlockedAvatar = sanitizeAvatarAgainstWallet(spoofedCandidate, fallbackAvatar, [
    'shop-outfit-dragon-king',
    'shop-vehicle-skyboard',
    'shop-pet-bird-phoenix',
  ]);
  assert.equal(unlockedAvatar.outfit, 'dragon_king');
  assert.equal(unlockedAvatar.vehicle, 'skyboard');
  assert.equal(unlockedAvatar.pet, 'bird_phoenix');

  // Wallet merge preserves union of owned items and recent local earnings
  const merged = mergeGoldWallets(
    {
      initialized: true,
      balance: 820,
      lifetimeEarned: 820,
      ownedItemIds: ['shop-pet-dog-golden'],
      rewardedKeys: ['task:2026-01-01:t1', 'task:2026-01-01:t2'],
      equippedCelebration: 'gold_rain',
    },
    {
      initialized: true,
      balance: 812,
      lifetimeEarned: 812,
      ownedItemIds: ['shop-vehicle-skateboard'],
      rewardedKeys: ['task:2026-01-01:t1'],
      equippedCelebration: 'classic',
    }
  );
  assert.equal(merged.balance, 820);
  assert.deepEqual(merged.ownedItemIds.sort(), ['shop-pet-dog-golden', 'shop-vehicle-skateboard']);
  assert.equal(merged.rewardedKeys.length, 2);

  // Anti-duplicação multi-dispositivo: compra real no remoto + ganho de tarefa no local desconta o item e soma +8
  const mergedNoExploit = mergeGoldWallets(
    {
      initialized: true,
      balance: 2008,
      lifetimeEarned: 2008,
      ownedItemIds: [],
      rewardedKeys: ['task:2026-01-01:t1'],
      equippedCelebration: 'classic',
    },
    {
      initialized: true,
      balance: 1480,
      lifetimeEarned: 2000,
      ownedItemIds: ['shop-vehicle-skateboard'],
      rewardedKeys: [],
      equippedCelebration: 'classic',
    }
  );
  assert.equal(mergedNoExploit.balance, 1488);
  assert.deepEqual(mergedNoExploit.ownedItemIds, ['shop-vehicle-skateboard']);

  // 14-Day Progressive Streak Calendar (Week 1 & Week 2)
  assert.equal(getStreakCalendarRewardForDay(1).goldAmount, 80);
  assert.equal(getStreakCalendarRewardForDay(2).goldAmount, 80);
  assert.equal(getStreakCalendarRewardForDay(3).goldAmount, 160);
  assert.equal(getStreakCalendarRewardForDay(4).bonusItemId, 'shop-acc-ruptura-bracelet');
  assert.equal(getStreakCalendarRewardForDay(5).goldAmount, 80);
  assert.equal(getStreakCalendarRewardForDay(6).goldAmount, 180);
  assert.equal(getStreakCalendarRewardForDay(7).bonusItemId, 'shop-cel-gold-rain');
  assert.equal(getStreakCalendarRewardForDay(10).goldAmount, 160);
  assert.equal(getStreakCalendarRewardForDay(11).bonusItemId, 'shop-acc-ruptura-necklace');
  assert.equal(getStreakCalendarRewardForDay(13).goldAmount, 180);
  assert.equal(getStreakCalendarRewardForDay(14).bonusItemId, 'shop-pet-dog-golden');

  const unlock1 = unlockStreakMilestoneItemOnce(
    wallet0,
    'streak_item:2026-01-04:4',
    'shop-acc-ruptura-bracelet',
    160
  );
  assert.equal(unlock1.unlockedItemId, 'shop-acc-ruptura-bracelet');
  assert.ok(unlock1.wallet.ownedItemIds.includes('shop-acc-ruptura-bracelet'));

  // Every item has a rarity-level visual effect description
  for (const item of GOLD_SHOP_ITEMS) {
    const fx = getItemVisualEffectDescription(item);
    assert.ok(fx.tierLevel >= 1 && fx.tierLevel <= 4);
    assert.ok(fx.tierTitle.length > 5);
  }
});

test('Daily Message Preferences Catalog, Zodiac, Numerology, Equal Looping & Special Priority Override', () => {
  assert.equal(CARE_SETUP_CURRENT_VERSION, 2);
  assert.equal(DAILY_MESSAGE_PREFERENCES.length, 18);

  // Zodiac calculation
  const leo = computeZodiacSign('1994-08-15');
  assert.ok(leo);
  assert.equal(leo.sign, 'Leão');
  assert.equal(leo.element, 'Fogo');

  const capricorn = computeZodiacSign('1990-12-28');
  assert.ok(capricorn);
  assert.equal(capricorn.sign, 'Capricórnio');

  // Numerology calculation
  const num = computeNumerologyProfile('1994-08-15', '2026-11-11');
  assert.ok(num);
  assert.ok(num.lifePathNumber !== null && num.lifePathNumber >= 1 && num.lifePathNumber <= 33);
  assert.ok(num.personalDayNumber >= 1 && num.personalDayNumber <= 33);
  assert.ok(num.personalDayMeaning.length > 10);

  // Equal looping rotation on normal non-special weekdays
  const selected = ['ciencia_neurociencia', 'estoicismo', 'fisica_quantica', 'livros_sabedoria'] as const;
  const day1 = selectDailyPreferenceForDate({
    preferences: [...selected],
    todayIso: '2026-11-16', // Monday
    birthday: '1994-05-10',
  });
  const day2 = selectDailyPreferenceForDate({
    preferences: [...selected],
    todayIso: '2026-11-17', // Tuesday
    birthday: '1994-05-10',
  });
  const day3 = selectDailyPreferenceForDate({
    preferences: [...selected],
    todayIso: '2026-11-18', // Wednesday
    birthday: '1994-05-10',
  });
  const day4 = selectDailyPreferenceForDate({
    preferences: [...selected],
    todayIso: '2026-11-19', // Thursday
    birthday: '1994-05-10',
  });
  const day5 = selectDailyPreferenceForDate({
    preferences: [...selected],
    todayIso: '2026-11-20', // Friday -> loops back to day1's preference!
    birthday: '1994-05-10',
  });

  assert.equal(day1.isSpecialPriorityDay, false);
  assert.notEqual(day1.preference.id, day2.preference.id);
  assert.notEqual(day2.preference.id, day3.preference.id);
  assert.notEqual(day3.preference.id, day4.preference.id);
  assert.equal(day5.preference.id, day1.preference.id);

  // Special priority day override: Portal 11/11 prioritizes Numerologia when selected
  const portalDay = selectDailyPreferenceForDate({
    preferences: ['estoicismo', 'numerologia', 'livros_sabedoria'],
    todayIso: '2026-11-11',
    birthday: '1994-05-10',
  });
  assert.equal(portalDay.isSpecialPriorityDay, true);
  assert.equal(portalDay.preference.id, 'numerologia');

  // Special priority day override: User birthday prioritizes Horóscopo when selected
  const bdaySelection = selectDailyPreferenceForDate({
    preferences: ['ciencia_neurociencia', 'horoscopo_astrologia', 'livros_sabedoria'],
    todayIso: '2026-08-15',
    birthday: '1994-08-15',
  });
  assert.equal(bdaySelection.isSpecialPriorityDay, true);
  assert.equal(bdaySelection.preference.id, 'horoscopo_astrologia');

  // Local personalized welcome message generation
  const localMsg = buildLocalDailyWelcomeMessage({
    firstName: 'Luk',
    birthday: '1994-08-15',
    todayIso: '2026-11-16',
    preferences: ['lei_atracao_cocriacao'],
    affirmationText: 'Eu construo minha liberdade todos os dias',
    recentGratitude: 'Minha saúde e foco',
    lovedOneName: 'Melzinha',
    streak: 7,
  });
  assert.equal(localMsg.preferenceId, 'lei_atracao_cocriacao');
  assert.ok(localMsg.message.includes('Luk'));
  assert.ok(!localMsg.message.startsWith('"'), 'Message text itself is clean so UI wraps it in quotes');

  // Existing user migration check: legacy careProfile defaults to careSetupVersion 0 (< CARE_SETUP_CURRENT_VERSION)
  const legacyCare = normalizeCareProfile({ careSetupDone: true });
  assert.equal(legacyCare.careSetupVersion, 0);
  assert.ok((legacyCare.careSetupVersion ?? 0) < CARE_SETUP_CURRENT_VERSION);
});

test('extractYouTubeVideoId parses standard, short, embed, and shorts YouTube URLs', () => {
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ?t=12'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/embed/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://www.youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeVideoId('https://example.com/not-youtube'), '');
});

test('isMorningStreakTask separates morning streak rituals from daily non-streak tasks', () => {
  const baseTask: MorningTask = {
    id: 'm1',
    userId: 'u1',
    title: 'Silêncio',
    description: '',
    saverType: 'SILENCE',
    fiee: 'ESPIRITUAL',
    lifeArea: 'ESPIRITUALIDADE',
    goalId: null,
    durationMinutes: 5,
    sixMinDurationSeconds: 60,
    scheduledTime: '05:30',
    priority: 'essencial',
    targetMetricLabel: 'min',
    targetMetricValue: 5,
    daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
    subtasks: [],
    sortOrder: 1,
    isDefaultBookTask: true,
    active: true,
    routineScope: 'morning',
  };
  const dailyTask: MorningTask = {
    ...baseTask,
    id: 'd1',
    title: 'Yoga Vespertina',
    isDefaultBookTask: false,
    routineScope: 'daily',
    taskFormat: 'video_youtube',
  };

  assert.equal(isMorningStreakTask(baseTask), true);
  assert.equal(isMorningStreakTask(dailyTask), false);

  const morningOnly = getScheduledActiveTasksForDate([baseTask, dailyTask], '2026-11-16', 'morning');
  assert.equal(morningOnly.length, 1);
  assert.equal(morningOnly[0].id, 'm1');

  const allScheduled = getScheduledActiveTasksForDate([baseTask, dailyTask], '2026-11-16', 'all');
  assert.equal(allScheduled.length, 2);

  // 30-day challenge resets to Phase 1 when streak resets to 0
  assert.equal(getChallengePhase(0).phaseNumber, 1);
});




