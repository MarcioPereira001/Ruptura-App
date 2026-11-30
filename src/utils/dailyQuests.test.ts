import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_CHEST_REWARD,
  evaluateDailyQuests,
  getDailyChestRewardKey,
  getDailyQuestRewardKey,
} from './dailyQuests';

test('evaluateDailyQuests computes real progress, claim state, and unlocks daily chest at 3/3', () => {
  const dateIso = '2026-11-29';
  const tasks = [
    { id: 't1', active: true },
    { id: 't2', active: true },
    { id: 't3', active: true },
  ];

  // Estado inicial (nada feito)
  const empty = evaluateDailyQuests({
    dateIso,
    tasks,
    todayLog: null,
    todayJournal: null,
    rewardedKeys: [],
  });
  assert.equal(empty.quests.length, 3);
  assert.equal(empty.quests[0].completed, false);
  assert.equal(empty.quests[1].completed, false);
  assert.equal(empty.quests[2].completed, false);
  assert.equal(empty.chestUnlocked, false);

  // 2 tarefas + 3 passos de ignição -> 2 missões prontas
  const partial = evaluateDailyQuests({
    dateIso,
    tasks,
    todayLog: {
      completedTaskIds: ['t1', 't2'],
      wakeStepsCompleted: [1, 2, 3],
      routineCompleted: false,
    },
    todayJournal: null,
    rewardedKeys: [getDailyQuestRewardKey(dateIso, 'morning_steps')],
  });
  assert.equal(partial.quests[0].completed, true);
  assert.equal(partial.quests[0].claimed, true);
  assert.equal(partial.quests[1].completed, true);
  assert.equal(partial.quests[1].claimed, false);
  assert.equal(partial.quests[2].completed, false);
  assert.equal(partial.claimedCount, 1);
  assert.equal(partial.chestUnlocked, false);

  // Todas concluídas e 3/3 resgatadas -> Baú Diário desbloqueado
  const allClaimed = evaluateDailyQuests({
    dateIso,
    tasks,
    todayLog: {
      completedTaskIds: ['t1', 't2', 't3'],
      wakeStepsCompleted: [1, 2, 3],
      routineCompleted: true,
    },
    todayJournal: { gratitude: 'Grato pela saúde' },
    rewardedKeys: [
      getDailyQuestRewardKey(dateIso, 'morning_steps'),
      getDailyQuestRewardKey(dateIso, 'mind_checkin'),
      getDailyQuestRewardKey(dateIso, 'full_protocol'),
    ],
  });
  assert.equal(allClaimed.claimedCount, 3);
  assert.equal(allClaimed.chestUnlocked, true);
  assert.equal(allClaimed.chestClaimed, false);
  assert.equal(allClaimed.chestRewardGold, DAILY_CHEST_REWARD.gold);

  // Após abrir o baú
  const chestDone = evaluateDailyQuests({
    dateIso,
    tasks,
    todayLog: {
      completedTaskIds: ['t1', 't2', 't3'],
      wakeStepsCompleted: [1, 2, 3],
      routineCompleted: true,
    },
    todayJournal: { gratitude: 'Grato pela saúde' },
    rewardedKeys: [
      getDailyQuestRewardKey(dateIso, 'morning_steps'),
      getDailyQuestRewardKey(dateIso, 'mind_checkin'),
      getDailyQuestRewardKey(dateIso, 'full_protocol'),
      getDailyChestRewardKey(dateIso),
    ],
  });
  assert.equal(chestDone.chestClaimed, true);
});
