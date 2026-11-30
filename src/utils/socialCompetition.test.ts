import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDuoStreakAdvance,
  computeLeagueStandings,
  computeNextWeekTierAndReward,
  getIsoWeekKey,
} from './socialCompetition';

test('getIsoWeekKey returns stable ISO week keys across week boundaries', () => {
  // 2026-01-01 is Thursday of 2026-W01
  assert.equal(getIsoWeekKey(new Date('2026-01-01T10:00:00Z')), '2026-W01');
  // 2026-01-05 is Monday of 2026-W02
  assert.equal(getIsoWeekKey(new Date('2026-01-05T00:00:00Z')), '2026-W02');
});

test('computeLeagueStandings ranks members and computes promotion/relegation zones accurately', () => {
  const members = Array.from({ length: 14 }, (_, idx) => ({
    userId: `u-${idx + 1}`,
    weeklyXp: (idx + 1) * 20,
    joinedAt: `2026-01-01T00:0${String(idx).padStart(2, '0')}:00Z`,
  }));

  const board = computeLeagueStandings(members, 'silver', 'u-8');
  assert.equal(board.promotionCutoff, 5);
  assert.equal(board.relegationStartRank, 10);
  assert.equal(board.ranked[0].userId, 'u-14');
  assert.equal(board.ranked[0].zone, 'promotion');
  assert.equal(board.ranked[4].zone, 'promotion');
  assert.equal(board.ranked[5].zone, 'safe');
  assert.equal(board.ranked[9].zone, 'relegation');

  // u-8 has 160 XP (rank 7 -> safe), rank 5 has 200 XP -> needs 41 XP
  assert.equal(board.myRank, 7);
  assert.equal(board.myZone, 'safe');
  assert.equal(board.xpToPromotion, 41);
  assert.equal(board.xpToSafety, 0);

  // Bronze never relegates
  const bronzeBoard = computeLeagueStandings(members, 'bronze', 'u-1');
  assert.equal(bronzeBoard.relegationStartRank, null);
  assert.equal(bronzeBoard.myZone, 'safe');
});

test('computeNextWeekTierAndReward handles promotion, podium reward, and relegation', () => {
  const promotedTop1 = computeNextWeekTierAndReward({
    previousTier: 'bronze',
    previousRank: 1,
    previousBucketSize: 12,
    previousWeeklyXp: 420,
  });
  assert.equal(promotedTop1.nextTier, 'silver');
  assert.equal(promotedTop1.promoted, true);
  assert.equal(promotedTop1.rewardGold, 80);

  const relegated = computeNextWeekTierAndReward({
    previousTier: 'gold',
    previousRank: 12,
    previousBucketSize: 12,
    previousWeeklyXp: 40,
  });
  assert.equal(relegated.nextTier, 'silver');
  assert.equal(relegated.relegated, true);
  assert.equal(relegated.rewardGold, 0);
});

test('computeDuoStreakAdvance increments consecutively, deduplicates same day, and resets after gap', () => {
  const day1 = computeDuoStreakAdvance({
    currentDuoStreak: 0,
    bestDuoStreak: 0,
    lastBothCompletedDate: null,
    todayIso: '2026-04-10',
    yesterdayIso: '2026-04-09',
  });
  assert.equal(day1.duoStreak, 1);
  assert.equal(day1.bestDuoStreak, 1);
  assert.equal(day1.changed, true);

  const sameDay = computeDuoStreakAdvance({
    currentDuoStreak: 1,
    bestDuoStreak: 1,
    lastBothCompletedDate: '2026-04-10',
    todayIso: '2026-04-10',
    yesterdayIso: '2026-04-09',
  });
  assert.equal(sameDay.duoStreak, 1);
  assert.equal(sameDay.changed, false);

  const day2 = computeDuoStreakAdvance({
    currentDuoStreak: 6,
    bestDuoStreak: 6,
    lastBothCompletedDate: '2026-04-10',
    todayIso: '2026-04-11',
    yesterdayIso: '2026-04-10',
  });
  assert.equal(day2.duoStreak, 7);
  assert.equal(day2.bestDuoStreak, 7);
  assert.equal(day2.changed, true);

  const afterGap = computeDuoStreakAdvance({
    currentDuoStreak: 7,
    bestDuoStreak: 7,
    lastBothCompletedDate: '2026-04-11',
    todayIso: '2026-04-14',
    yesterdayIso: '2026-04-13',
  });
  assert.equal(afterGap.duoStreak, 1);
  assert.equal(afterGap.bestDuoStreak, 7);
  assert.equal(afterGap.changed, true);
});
