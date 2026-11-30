import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computePetEvolution,
  computeWeeklyCorrelationMetrics,
  evaluateCompanionState,
  getCompanionTapReaction,
} from './companionEngine';

test('computePetEvolution maps hatchling, guardian, and legendary stages accurately', () => {
  const stage1 = computePetEvolution(120, 2);
  assert.equal(stage1.stage, 'hatchling');
  assert.equal(stage1.stageNumber, 1);

  const stage2ByStreak = computePetEvolution(200, 7);
  assert.equal(stage2ByStreak.stage, 'guardian');
  assert.equal(stage2ByStreak.stageNumber, 2);

  const stage3ByXp = computePetEvolution(1600, 5);
  assert.equal(stage3ByXp.stage, 'legendary');
  assert.equal(stage3ByXp.stageNumber, 3);
  assert.equal(stage3ByXp.progressPct, 100);
});

test('evaluateCompanionState recommends rescue mode on rough sleep or late evening risk', () => {
  const roughSleep = evaluateCompanionState({
    firstName: 'Ana',
    xp: 500,
    streakDays: 8,
    hour: 7,
    routineCompletedToday: false,
    completedTasksToday: 0,
    totalActiveTasks: 6,
    recentJournals: [
      {
        date: '2026-04-10',
        moodScore: 4,
        energyScore: 4,
        morningCheckIn: { sleepQuality: 'agitado' },
      },
    ],
    referenceDateIso: '2026-04-10',
  });
  assert.equal(roughSleep.mode, 'rescue');
  assert.equal(roughSleep.rescueRecommended, true);

  const staleJournal = evaluateCompanionState({
    firstName: 'Ana',
    xp: 500,
    streakDays: 8,
    hour: 7,
    routineCompletedToday: false,
    completedTasksToday: 0,
    totalActiveTasks: 6,
    recentJournals: [
      { date: '2026-04-01', moodScore: 3, energyScore: 3, morningCheckIn: { sleepQuality: 'agitado' } },
    ],
    referenceDateIso: '2026-04-10',
  });
  assert.equal(staleJournal.mode, 'morning_hype');

  const victory = evaluateCompanionState({
    firstName: 'Ana',
    xp: 500,
    streakDays: 8,
    hour: 8,
    routineCompletedToday: true,
    completedTasksToday: 6,
    totalActiveTasks: 6,
    recentJournals: [],
  });
  assert.equal(victory.mode, 'victory');
  assert.equal(victory.rescueRecommended, false);

  const tapMsg = getCompanionTapReaction({
    mode: 'victory',
    tapCount: 1,
    firstName: 'Ana',
    petName: 'Coruja Dourada',
    hasPet: true,
  });
  assert.ok(tapMsg.length > 10);
});

test('computeWeeklyCorrelationMetrics calculates real mood correlation with vs without routine', () => {
  const metrics = computeWeeklyCorrelationMetrics(
    [
      { date: '2026-04-10', routineCompleted: true, minutesFocused: 30, pagesReadToday: 10 },
      { date: '2026-04-09', routineCompleted: true, minutesFocused: 25, pagesReadToday: 12 },
      { date: '2026-04-08', routineCompleted: false, minutesFocused: 0, pagesReadToday: 0 },
    ],
    [
      { date: '2026-04-10', moodScore: 9, energyScore: 8 },
      { date: '2026-04-09', moodScore: 8, energyScore: 8 },
      { date: '2026-04-08', moodScore: 5, energyScore: 5, morningCheckIn: { sleepQuality: 'agitado' } },
    ]
  );

  assert.equal(metrics.completedDays, 2);
  assert.equal(metrics.avgMoodWithRoutine, 8.5);
  assert.equal(metrics.avgMoodWithoutRoutine, 5);
  assert.equal(metrics.roughSleepDays, 1);
  assert.equal(metrics.totalPagesRead, 22);
});
