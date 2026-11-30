import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  addWeeklyLeagueXp,
  createMorningPact,
  db,
  deleteUserAccountLocal,
  endMorningPact,
  getAdminUserFullDetail,
  getLeagueBucketPeerUserIds,
  getMorningPactsForUser,
  getWeeklyLeagueBoardForUser,
  initDatabase,
  joinMorningPactByCode,
  recordPactNudge,
} from './db';
import { DEFAULT_AVATAR, DEFAULT_PREFERENCES, buildShareableAchievements } from '../utils/miracleRules';
import { hashPassword } from './auth';

initDatabase();

function createTestUser(prefix: string, xp = 300, streak = 4): string {
  const id = crypto.randomUUID();
  const suffix = id.slice(0, 8);
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO users (
      id, username, email, password_hash, full_name, bio,
      xp, streak, best_streak, total_completed_days, total_pages_read, total_journal_entries,
      avatar_json, preferences_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 4, 20, 2, ?, ?, ?)
  `).run(
    id,
    `${prefix}_${suffix}`,
    `${prefix}_${suffix}@test.ruptura.local`,
    hashPassword('StrongP@ss1!'),
    `Teste ${prefix}`,
    'Bio teste',
    xp,
    streak,
    streak,
    JSON.stringify(DEFAULT_AVATAR),
    JSON.stringify({
      ...DEFAULT_PREFERENCES,
      careProfile: { ...DEFAULT_PREFERENCES.careProfile, lastActiveAt: nowIso },
    }),
    nowIso
  );
  return id;
}

test('SQLite Leagues & Pacts queries execute cleanly without missing columns and return valid peers/partners', () => {
  const userA = createTestUser('alpha', 550, 7);
  const userB = createTestUser('beta', 320, 3);
  const todayIso = '2026-11-30';

  try {
    // 1) Ligas Semanais (valida correção de last_active_at, full_name, xp, streak)
    addWeeklyLeagueXp(userA, 85);
    addWeeklyLeagueXp(userB, 40);

    const boardA = getWeeklyLeagueBoardForUser(userA);
    assert.ok(boardA.standings.length >= 1);
    const selfEntry = boardA.standings.find((s) => s.userId === userA);
    assert.ok(selfEntry);
    assert.equal(selfEntry.name, 'Teste alpha');
    assert.equal(selfEntry.weeklyXp, 85);
    assert.equal(selfEntry.level, 3); // 550 XP -> level 3
    assert.equal(selfEntry.streakDays, 7);
    assert.ok(boardA.standings.every((s) => !s.userId.startsWith('seed-')));

    const peers = getLeagueBucketPeerUserIds(userA);
    assert.ok(peers.includes(userA));

    // 2) Pactos Matinais 1v1 (create, join, list, nudge, end)
    const created = createMorningPact(userA);
    assert.match(created.invite_code, /^RUP-[A-Z0-9]{6}$/);

    const joined = joinMorningPactByCode(userB, created.invite_code);
    assert.equal(joined.status, 'joined');
    assert.ok(joined.pact);

    const pactsA = getMorningPactsForUser(userA, todayIso);
    const activePact = pactsA.find((p) => p.id === created.id);
    assert.ok(activePact);
    assert.equal(activePact.status, 'active');
    assert.ok(activePact.partner);
    assert.equal(activePact.partner.name, 'Teste beta');
    assert.equal(activePact.partner.level, 2); // 320 XP -> level 2
    assert.equal(activePact.partner.streakDays, 3);

    const nudged = recordPactNudge(created.id, userA, todayIso);
    assert.equal(nudged?.last_nudge_by, userA);

    const ended = endMorningPact(created.id, userB);
    assert.equal(ended?.status, 'ended');
  } finally {
    deleteUserAccountLocal(userA);
    deleteUserAccountLocal(userB);
  }
});

test('getAdminUserFullDetail redacts personal journal text fields while keeping operational metrics', () => {
  const uid = createTestUser('privacy', 120, 2);
  try {
    db.prepare(`
      INSERT INTO journal_entries (
        id, user_id, entry_date, gratitude, accomplishments, improvements, commitments,
        daily_synopsis, dominant_feeling, what_i_did, liked_most, disliked_most,
        feelings_notes, private_diary_text, mood_score, energy_score, pages_read, book_title,
        reading_insights, morning_checkin_json, shared_to_feed, updated_at
      ) VALUES (?, ?, '2026-11-30', 'Gratidão secreta', 'Conquista pessoal', '', '',
        'Resumo íntimo', 'Sereno', 'Detalhes privados', '', '',
        'Notas pessoais', 'Diário confidencial', 9, 8, 12, 'O Milagre da Manhã',
        'Insight privado', '{"sleepNotes":"Dormi agitado","morningNote":"Nota confidencial","sleepQuality":"agitado"}',
        0, ?)
    `).run(crypto.randomUUID(), uid, new Date().toISOString());

    const detail = getAdminUserFullDetail(uid);
    assert.ok(detail);
    assert.equal(detail.journals.length, 1);
    const j = detail.journals[0];
    assert.equal(j.moodScore, 9);
    assert.equal(j.pagesRead, 12);
    assert.match(j.gratitude, /^\[Confidencial/);
    assert.match(j.privateDiaryText, /^\[Confidencial/);
    assert.match(j.feelingsNotes, /^\[Confidencial/);
    assert.match(j.morningCheckIn?.sleepNotes || '', /^\[Confidencial/);
    assert.equal(j.morningCheckIn?.sleepQuality, 'agitado');
  } finally {
    deleteUserAccountLocal(uid);
  }
});

test('buildShareableAchievements includes goals achieved ahead of a future targetDate', () => {
  const list = buildShareableAchievements({
    user: { id: 'u-early', xp: 400, streak: 5, totalCompletedDays: 10 },
    medals: [],
    tasks: [],
    goals: [
      {
        id: 'g-future',
        userId: 'u-early',
        title: 'Correr 10km',
        lifeArea: 'SAUDE',
        currentScore: 10,
        targetScore: 10,
        deepWhy: '',
        identityCommitment: '',
        committedAction: 'Treinar 4x por semana',
        frequencyLabel: 'Semanal',
        targetDate: '2026-12-31',
        progressPct: 100,
        status: 'achieved',
      },
    ],
    logs: [],
    existingFeedPosts: [],
    referenceDate: '2026-11-30',
  });
  const sharedGoal = list.find((it) => it.goalId === 'g-future');
  assert.ok(sharedGoal);
  assert.equal(sharedGoal.alreadyShared, false);
  assert.equal(sharedGoal.monthKey, '2026-11');
});
