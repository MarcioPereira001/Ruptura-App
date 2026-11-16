import Database from 'better-sqlite3';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AccountabilityGroup,
  AchievementMedal,
  AdminUserFullDetail,
  AdminUserSummary,
  AffirmationItem,
  AvatarConfig,
  ChallengeType,
  CommunityChallenge,
  DailyLog,
  FeedbackCategory,
  FeedbackStatus,
  FeedPost,
  GoalLevel10,
  JournalEntry,
  LifeArea,
  MorningTask,
  PublicProfileData,
  SocialConnection,
  SystemLogEntry,
  SystemLogLevel,
  UserFeedbackItem,
  UserPreferences,
  UserProfile,
  ValidatedReleaseInfo,
} from '../types/miracle';
import {
  DEFAULT_AVATAR,
  DEFAULT_PREFERENCES,
  MEDAL_CATALOG,
  computeLevelFromXp,
  evaluateUnlockedMedals,
  getLocalIsoDate,
} from '../utils/miracleRules';
import { hashPassword } from './auth';
import { isValidUuid } from './serverUtils';
import type {
  CommunitySupabaseSnapshot,
  HydratedSupabaseUser,
  PublicProfileSnapshot,
} from './supabaseAdapter';
import {
  buildDefaultAffirmation,
  buildDefaultBookTasks,
  buildDefaultGoal,
} from './seedDefaults';

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'miracle.db');
if (!fs.existsSync(DB_PATH) || fs.statSync(DB_PATH).size === 0) {
  for (const suffix of ['-wal', '-shm']) {
    const sidecar = `${DB_PATH}${suffix}`;
    if (fs.existsSync(sidecar)) {
      try {
        fs.unlinkSync(sidecar);
      } catch {
        // Ignore orphan WAL/SHM cleanup error
      }
    }
  }
}
export const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      bio TEXT NOT NULL DEFAULT '',
      xp INTEGER NOT NULL DEFAULT 0,
      streak INTEGER NOT NULL DEFAULT 0,
      best_streak INTEGER NOT NULL DEFAULT 0,
      total_completed_days INTEGER NOT NULL DEFAULT 0,
      total_pages_read INTEGER NOT NULL DEFAULT 0,
      total_journal_entries INTEGER NOT NULL DEFAULT 0,
      avatar_json TEXT NOT NULL,
      preferences_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS goals_level10 (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      life_area TEXT NOT NULL,
      current_score INTEGER NOT NULL DEFAULT 5,
      target_score INTEGER NOT NULL DEFAULT 10,
      deep_why TEXT NOT NULL DEFAULT '',
      identity_commitment TEXT NOT NULL DEFAULT '',
      committed_action TEXT NOT NULL DEFAULT '',
      frequency_label TEXT NOT NULL DEFAULT 'Diário',
      target_date TEXT NOT NULL,
      progress_pct INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active'
    );

    CREATE TABLE IF NOT EXISTS morning_tasks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      goal_id TEXT REFERENCES goals_level10(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      saver_type TEXT NOT NULL,
      fiee TEXT NOT NULL,
      life_area TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL DEFAULT 10,
      six_min_duration_seconds INTEGER NOT NULL DEFAULT 60,
      scheduled_time TEXT NOT NULL DEFAULT '05:30',
      priority TEXT NOT NULL DEFAULT 'essencial',
      target_metric_label TEXT NOT NULL DEFAULT 'minutos',
      target_metric_value INTEGER NOT NULL DEFAULT 10,
      days_of_week_json TEXT NOT NULL DEFAULT '[0,1,2,3,4,5,6]',
      subtasks_json TEXT NOT NULL DEFAULT '[]',
      sort_order INTEGER NOT NULL DEFAULT 1,
      is_default_book_task INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS affirmations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      life_area TEXT NOT NULL,
      what_i_want TEXT NOT NULL,
      why_i_want_it TEXT NOT NULL,
      who_i_commit_to_be TEXT NOT NULL,
      what_i_commit_to_do TEXT NOT NULL,
      inspiring_quote TEXT NOT NULL DEFAULT '',
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS daily_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      log_date TEXT NOT NULL,
      completed_task_ids_json TEXT NOT NULL DEFAULT '[]',
      wake_steps_json TEXT NOT NULL DEFAULT '[]',
      nma_score INTEGER NOT NULL DEFAULT 1,
      minutes_focused INTEGER NOT NULL DEFAULT 0,
      pages_read_today INTEGER NOT NULL DEFAULT 0,
      routine_completed INTEGER NOT NULL DEFAULT 0,
      UNIQUE(user_id, log_date)
    );

    CREATE TABLE IF NOT EXISTS journal_entries (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      entry_date TEXT NOT NULL,
      gratitude TEXT NOT NULL DEFAULT '',
      accomplishments TEXT NOT NULL DEFAULT '',
      improvements TEXT NOT NULL DEFAULT '',
      commitments TEXT NOT NULL DEFAULT '',
      daily_synopsis TEXT NOT NULL DEFAULT '',
      dominant_feeling TEXT NOT NULL DEFAULT '',
      what_i_did TEXT NOT NULL DEFAULT '',
      liked_most TEXT NOT NULL DEFAULT '',
      disliked_most TEXT NOT NULL DEFAULT '',
      feelings_notes TEXT NOT NULL DEFAULT '',
      private_diary_text TEXT NOT NULL DEFAULT '',
      mood_score INTEGER NOT NULL DEFAULT 8,
      energy_score INTEGER NOT NULL DEFAULT 8,
      pages_read INTEGER NOT NULL DEFAULT 0,
      book_title TEXT NOT NULL DEFAULT '',
      shared_to_feed INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      UNIQUE(user_id, entry_date)
    );

    CREATE TABLE IF NOT EXISTS user_medals (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      medal_code TEXT NOT NULL,
      unlocked_at TEXT NOT NULL,
      PRIMARY KEY (user_id, medal_code)
    );

    CREATE TABLE IF NOT EXISTS community_posts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      post_type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      badge_label TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS post_likes (
      post_id TEXT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (post_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS accountability_groups (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      focus_area TEXT NOT NULL,
      description TEXT NOT NULL,
      wake_up_window TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS group_members (
      group_id TEXT NOT NULL REFERENCES accountability_groups(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (group_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS push_subscriptions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      endpoint TEXT UNIQUE NOT NULL,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      timezone_offset_minutes INTEGER NOT NULL DEFAULT 180,
      last_sent_date TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS user_follows (
      follower_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      following_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (follower_id, following_id)
    );

    CREATE TABLE IF NOT EXISTS community_challenges (
      id TEXT PRIMARY KEY,
      creator_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      challenge_type TEXT NOT NULL DEFAULT 'shared_goal',
      life_area TEXT NOT NULL DEFAULT 'MENTALIDADE',
      target_value INTEGER NOT NULL DEFAULT 30,
      metric_label TEXT NOT NULL DEFAULT 'dias',
      target_date TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS challenge_participants (
      challenge_id TEXT NOT NULL REFERENCES community_challenges(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      contribution_value INTEGER NOT NULL DEFAULT 0,
      joined_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (challenge_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS user_feedbacks (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      category TEXT NOT NULL DEFAULT 'sugestao',
      rating INTEGER NOT NULL DEFAULT 5,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'novo',
      admin_notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_releases (
      id TEXT PRIMARY KEY,
      version_tag TEXT UNIQUE NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      validated_by TEXT NOT NULL DEFAULT 'auroran10miracle@gmail.com',
      is_active INTEGER NOT NULL DEFAULT 1,
      validated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS system_logs (
      id TEXT PRIMARY KEY,
      level TEXT NOT NULL DEFAULT 'INFO',
      method TEXT NOT NULL DEFAULT '',
      path TEXT NOT NULL DEFAULT '',
      status_code INTEGER NOT NULL DEFAULT 200,
      latency_ms INTEGER NOT NULL DEFAULT 0,
      user_id TEXT,
      message TEXT NOT NULL DEFAULT '',
      meta_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );
  `);

  seedCommunityIfEmpty();
  ensureSeedGenderAndUuidConsistency();
  seedSocialChallengesIfEmpty();
}

function ensureSeedGenderAndUuidConsistency(): void {
  // Safe idempotent migration for pre-existing local SQLite databases
  for (const id of ['seed-marina', 'seed-camila']) {
    const row = db.prepare('SELECT avatar_json FROM users WHERE id = ?').get(id) as
      | { avatar_json: string }
      | undefined;
    if (row) {
      const av = JSON.parse(row.avatar_json || '{}') as Record<string, unknown>;
      if (av.gender !== 'female') {
        av.gender = 'female';
        db.prepare('UPDATE users SET avatar_json = ? WHERE id = ?').run(JSON.stringify(av), id);
      }
    }
  }

  // Migrate legacy non-UUID accountability group IDs if a pre-existing SQLite DB has them
  const legacyMap: Array<[string, string]> = [
    ['grp-5am-club', '00000000-0000-4000-a000-000000000001'],
    ['grp-30d-challenge', '00000000-0000-4000-a000-000000000002'],
    ['grp-6min-readers', '00000000-0000-4000-a000-000000000003'],
  ];

  const migrateGroups = db.transaction(() => {
    for (const [legacyId, uuidId] of legacyMap) {
      const legacyRow = db
        .prepare('SELECT name, focus_area, description, wake_up_window FROM accountability_groups WHERE id = ?')
        .get(legacyId) as
        | { name: string; focus_area: string; description: string; wake_up_window: string }
        | undefined;
      if (!legacyRow) continue;

      db.prepare(
        'INSERT OR IGNORE INTO accountability_groups (id, name, focus_area, description, wake_up_window) VALUES (?, ?, ?, ?, ?)'
      ).run(uuidId, legacyRow.name, legacyRow.focus_area, legacyRow.description, legacyRow.wake_up_window);

      db.prepare('INSERT OR IGNORE INTO group_members (group_id, user_id, joined_at) SELECT ?, user_id, joined_at FROM group_members WHERE group_id = ?').run(
        uuidId,
        legacyId
      );
      db.prepare('DELETE FROM group_members WHERE group_id = ?').run(legacyId);
      db.prepare('DELETE FROM accountability_groups WHERE id = ?').run(legacyId);
    }
  });
  migrateGroups();

  const journalCols = new Set(
    (db.prepare('PRAGMA table_info(journal_entries)').all() as Array<{ name: string }>).map(
      (c) => c.name
    )
  );
  const newJournalCols = [
    'dominant_feeling',
    'what_i_did',
    'liked_most',
    'disliked_most',
    'feelings_notes',
    'private_diary_text',
  ];
  for (const col of newJournalCols) {
    if (!journalCols.has(col)) {
      db.exec(`ALTER TABLE journal_entries ADD COLUMN ${col} TEXT NOT NULL DEFAULT ''`);
    }
  }

  const groupCols = new Set(
    (db.prepare('PRAGMA table_info(accountability_groups)').all() as Array<{ name: string }>).map(
      (c) => c.name
    )
  );
  if (!groupCols.has('creator_id')) {
    db.exec('ALTER TABLE accountability_groups ADD COLUMN creator_id TEXT REFERENCES users(id) ON DELETE SET NULL');
  }
}

function seedSocialChallengesIfEmpty(): void {
  const challengeCount = db.prepare('SELECT COUNT(*) as c FROM community_challenges').get() as { c: number };
  if (challengeCount.c > 0) return;

  const nowIso = new Date().toISOString();
  const targetDt = new Date();
  targetDt.setDate(targetDt.getDate() + 30);
  const targetDateIso = getLocalIsoDate(targetDt);

  const initialChallenges = [
    {
      id: '00000000-0000-4000-b000-000000000001',
      title: 'Esquadrão 30 Dias Irrefreáveis',
      description: 'Somar 30 dias de ofensiva coletiva concluindo os 6 Salvadores antes das 07h.',
      challengeType: 'streak_squad',
      lifeArea: 'SAUDE',
      targetValue: 30,
      metricLabel: 'dias de ofensiva',
      targetDate: targetDateIso,
    },
    {
      id: '00000000-0000-4000-b000-000000000002',
      title: 'Meta Coletiva Nível 10 · 500 Páginas',
      description: 'Ler 10+ páginas por manhã em equipe para acelerar nossa evolução intelectual.',
      challengeType: 'reading_sprint',
      lifeArea: 'MENTALIDADE',
      targetValue: 500,
      metricLabel: 'páginas lidas',
      targetDate: targetDateIso,
    },
    {
      id: '00000000-0000-4000-b000-000000000003',
      title: 'Pacto Zero Soneca · NMA 6 em Dupla/Grupo',
      description: 'Acumular 50 despertares sem tocar no botão soneca entre os parceiros da meta.',
      challengeType: 'shared_goal',
      lifeArea: 'CARREIRA',
      targetValue: 50,
      metricLabel: 'manhãs sem soneca',
      targetDate: targetDateIso,
    },
  ];

  const tx = db.transaction(() => {
    for (const ch of initialChallenges) {
      db.prepare(`
        INSERT OR IGNORE INTO community_challenges (id, creator_id, title, description, challenge_type, life_area, target_value, metric_label, target_date, created_at)
        VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(ch.id, ch.title, ch.description, ch.challengeType, ch.lifeArea, ch.targetValue, ch.metricLabel, ch.targetDate, nowIso);
    }

    const seedParticipants: Array<[string, string, number]> = [
      ['00000000-0000-4000-b000-000000000001', 'seed-marina', 12],
      ['00000000-0000-4000-b000-000000000001', 'seed-camila', 11],
      ['00000000-0000-4000-b000-000000000001', 'seed-demo', 5],
      ['00000000-0000-4000-b000-000000000002', 'seed-rafael', 140],
      ['00000000-0000-4000-b000-000000000002', 'seed-marina', 180],
      ['00000000-0000-4000-b000-000000000003', 'seed-camila', 22],
      ['00000000-0000-4000-b000-000000000003', 'seed-rafael', 14],
    ];
    for (const [cid, uid, val] of seedParticipants) {
      const userExists = db.prepare('SELECT id FROM users WHERE id = ?').get(uid);
      if (userExists) {
        db.prepare(`
          INSERT OR IGNORE INTO challenge_participants (challenge_id, user_id, contribution_value, joined_at, updated_at)
          VALUES (?, ?, ?, ?, ?)
        `).run(cid, uid, val, nowIso, nowIso);
      }
    }

    const seedFollows: Array<[string, string]> = [
      ['seed-demo', 'seed-marina'],
      ['seed-marina', 'seed-demo'],
      ['seed-demo', 'seed-camila'],
      ['seed-camila', 'seed-marina'],
      ['seed-rafael', 'seed-demo'],
    ];
    for (const [f1, f2] of seedFollows) {
      const u1 = db.prepare('SELECT id FROM users WHERE id = ?').get(f1);
      const u2 = db.prepare('SELECT id FROM users WHERE id = ?').get(f2);
      if (u1 && u2) {
        db.prepare('INSERT OR IGNORE INTO user_follows (follower_id, following_id, created_at) VALUES (?, ?, ?)').run(
          f1,
          f2,
          nowIso
        );
      }
    }
  });
  tx();
}

export function createUserStarterData(userId: string): {
  goal: GoalLevel10;
  tasks: MorningTask[];
  affirmation: AffirmationItem;
} {
  const goalId = crypto.randomUUID();
  const goalBase = buildDefaultGoal(userId);
  const goal: GoalLevel10 = { id: goalId, ...goalBase };
  db.prepare(`
    INSERT INTO goals_level10 (id, user_id, title, life_area, current_score, target_score, deep_why, identity_commitment, committed_action, frequency_label, target_date, progress_pct, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    goal.id,
    goal.userId,
    goal.title,
    goal.lifeArea,
    goal.currentScore,
    goal.targetScore,
    goal.deepWhy,
    goal.identityCommitment,
    goal.committedAction,
    goal.frequencyLabel,
    goal.targetDate,
    goal.progressPct,
    goal.status
  );

  const tasksBase = buildDefaultBookTasks(userId, goalId);
  const tasks: MorningTask[] = tasksBase.map((t) => ({ id: crypto.randomUUID(), ...t }));
  const insertTask = db.prepare(`
    INSERT INTO morning_tasks (id, user_id, goal_id, title, description, saver_type, fiee, life_area, duration_minutes, six_min_duration_seconds, scheduled_time, priority, target_metric_label, target_metric_value, days_of_week_json, subtasks_json, sort_order, is_default_book_task, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const t of tasks) {
    insertTask.run(
      t.id,
      t.userId,
      t.goalId,
      t.title,
      t.description,
      t.saverType,
      t.fiee,
      t.lifeArea,
      t.durationMinutes,
      t.sixMinDurationSeconds,
      t.scheduledTime,
      t.priority,
      t.targetMetricLabel,
      t.targetMetricValue,
      JSON.stringify(t.daysOfWeek),
      JSON.stringify(t.subtasks),
      t.sortOrder,
      t.isDefaultBookTask ? 1 : 0,
      t.active ? 1 : 0
    );
  }

  const affBase = buildDefaultAffirmation(userId);
  const affirmation: AffirmationItem = { id: crypto.randomUUID(), ...affBase };
  db.prepare(`
    INSERT INTO affirmations (id, user_id, life_area, what_i_want, why_i_want_it, who_i_commit_to_be, what_i_commit_to_do, inspiring_quote, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    affirmation.id,
    affirmation.userId,
    affirmation.lifeArea,
    affirmation.whatIWant,
    affirmation.whyIWantIt,
    affirmation.whoICommitToBe,
    affirmation.whatICommitToDo,
    affirmation.inspiringQuote,
    affirmation.active ? 1 : 0
  );

  return { goal, tasks, affirmation };
}

function seedCommunityIfEmpty(): void {
  const countRow = db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number };
  if (countRow.c > 0) return;

  const now = new Date();
  const demoPassHash = hashPassword('aurora123');

  const seedUsers: Array<{
    id: string;
    username: string;
    email: string;
    fullName: string;
    bio: string;
    xp: number;
    streak: number;
    bestStreak: number;
    totalCompletedDays: number;
    totalPagesRead: number;
    totalJournalEntries: number;
    avatar: AvatarConfig;
    medals: string[];
  }> = [
    {
      id: 'seed-marina',
      username: 'marina.nivel10',
      email: 'marina@auroranivel10.app',
      fullName: 'Marina Vasconcelos',
      bio: 'Arquiteta de produto · Fase 3 Irrefreável no Desafio de 30 Dias. Acordando às 05:20 com foco em clareza e leitura.',
      xp: 1680,
      streak: 24,
      bestStreak: 24,
      totalCompletedDays: 24,
      totalPagesRead: 240,
      totalJournalEntries: 22,
      avatar: {
        gender: 'female',
        bodyType: 'slim',
        skinTone: '#F5D0B5',
        hairStyle: 'bun',
        hairColor: '#3B2314',
        facialHair: 'none',
        expression: 'radiant',
        outfit: 'executive',
        outfitColor: '#0F766E',
        accessory: 'glasses',
        aura: 'vital',
      },
      medals: ['FIRST_DAWN', 'NO_SNOOZE', 'PHASE_1_10D', 'PHASE_2_20D', 'READER_100P', 'SCRIBE_7', 'TRIBE_MENTOR'],
    },
    {
      id: 'seed-rafael',
      username: 'rafael.mendes',
      email: 'rafael@auroranivel10.app',
      fullName: 'Rafael Mendes',
      bio: 'Engenheiro & corredor matinal · Substituí a soneca por 20min de corrida e diário de gratidão antes das 7h.',
      xp: 1120,
      streak: 14,
      bestStreak: 16,
      totalCompletedDays: 16,
      totalPagesRead: 145,
      totalJournalEntries: 15,
      avatar: {
        gender: 'male',
        bodyType: 'athletic',
        skinTone: '#C6865C',
        hairStyle: 'fade',
        hairColor: '#111827',
        facialHair: 'stubble',
        expression: 'radiant',
        outfit: 'athlete',
        outfitColor: '#D97706',
        accessory: 'headband',
        aura: 'dawn',
      },
      medals: ['FIRST_DAWN', 'NO_SNOOZE', 'PHASE_1_10D', 'READER_100P', 'SCRIBE_7', 'TRIBE_MENTOR'],
    },
    {
      id: 'seed-camila',
      username: 'camila.nogueira',
      email: 'camila@auroranivel10.app',
      fullName: 'Camila Nogueira',
      bio: 'Médica residente · Usando o Milagre da Manhã de 6 Minutos nos dias de plantão para manter o eixo F.I.E.E.',
      xp: 2350,
      streak: 33,
      bestStreak: 33,
      totalCompletedDays: 33,
      totalPagesRead: 310,
      totalJournalEntries: 30,
      avatar: {
        gender: 'female',
        bodyType: 'executive',
        skinTone: '#D9A077',
        hairStyle: 'wavy',
        hairColor: '#1F1B18',
        facialHair: 'none',
        expression: 'radiant',
        outfit: 'zen',
        outfitColor: '#2563EB',
        accessory: 'watch',
        aura: 'master',
      },
      medals: [
        'FIRST_DAWN',
        'NO_SNOOZE',
        'PHASE_1_10D',
        'PHASE_2_20D',
        'UNSTOPPABLE_30D',
        'READER_100P',
        'SCRIBE_7',
        'TRIBE_MENTOR',
      ],
    },
    {
      id: 'seed-demo',
      username: 'alex.despertar',
      email: 'alex@auroranivel10.app',
      fullName: 'Alexandro Costa',
      bio: 'Empreendedor · Construindo meu hábito matinal de 30 dias com os 6 Salvadores de Vida antes das 8h.',
      xp: 480,
      streak: 5,
      bestStreak: 7,
      totalCompletedDays: 7,
      totalPagesRead: 68,
      totalJournalEntries: 5,
      avatar: { ...DEFAULT_AVATAR },
      medals: ['FIRST_DAWN', 'NO_SNOOZE', 'TRIBE_MENTOR'],
    },
  ];

  const insertUser = db.prepare(`
    INSERT INTO users (id, username, email, password_hash, full_name, bio, xp, streak, best_streak, total_completed_days, total_pages_read, total_journal_entries, avatar_json, preferences_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const u of seedUsers) {
    insertUser.run(
      u.id,
      u.username,
      u.email,
      demoPassHash,
      u.fullName,
      u.bio,
      u.xp,
      u.streak,
      u.bestStreak,
      u.totalCompletedDays,
      u.totalPagesRead,
      u.totalJournalEntries,
      JSON.stringify(u.avatar),
      JSON.stringify(DEFAULT_PREFERENCES),
      now.toISOString()
    );
    createUserStarterData(u.id);
    for (const code of u.medals) {
      db.prepare('INSERT INTO user_medals (user_id, medal_code, unlocked_at) VALUES (?, ?, ?)').run(
        u.id,
        code,
        now.toISOString()
      );
    }
  }

  // Seed 6 days of history for demo account alex@auroranivel10.app so charts & calendar feel alive immediately
  const demoTasks = db
    .prepare('SELECT id FROM morning_tasks WHERE user_id = ? ORDER BY sort_order ASC')
    .all('seed-demo') as Array<{ id: string }>;
  const demoTaskIds = demoTasks.map((t) => t.id);

  for (let offset = 6; offset >= 1; offset--) {
    const dt = new Date();
    dt.setDate(dt.getDate() - offset);
    const iso = getLocalIsoDate(dt);
    const isPartial = offset === 3;
    const completed = isPartial ? demoTaskIds.slice(0, 4) : demoTaskIds;
    db.prepare(`
      INSERT INTO daily_logs (id, user_id, log_date, completed_task_ids_json, wake_steps_json, nma_score, minutes_focused, pages_read_today, routine_completed)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      crypto.randomUUID(),
      'seed-demo',
      iso,
      JSON.stringify(completed),
      JSON.stringify([1, 2, 3, 4, 5]),
      6,
      isPartial ? 35 : 60,
      10,
      isPartial ? 0 : 1
    );

    if (offset !== 3) {
      db.prepare(`
        INSERT INTO journal_entries (
          id, user_id, entry_date, gratitude, accomplishments, improvements, commitments,
          daily_synopsis, dominant_feeling, what_i_did, liked_most, disliked_most,
          feelings_notes, private_diary_text, mood_score, energy_score, pages_read,
          book_title, shared_to_feed, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        crypto.randomUUID(),
        'seed-demo',
        iso,
        'Pelo silêncio antes das 6h e pela clareza para conduzir meus projetos sem pressa.',
        'Mantive o celular fora do quarto e concluí a leitura de 10 páginas sem interrupções.',
        'Iniciar os exercícios imediatamente após a visualização sem checar mensagens.',
        'Revisar minhas afirmações em voz alta com postura ereta e foco total.',
        `Dia ${7 - offset} do desafio: energia elevada e mente centrada desde o primeiro copo de água.`,
        'Sereno',
        'Realizei os 6 Salvadores logo cedo, foquei no trabalho profundo pela manhã e caminhei no fim da tarde.',
        'Ler 10 páginas em silêncio tomando café sem olhar o celular.',
        'Me distraí por alguns minutos com notificações após o almoço.',
        'Senti paz e firmeza nas decisões importantes do dia.',
        'Espaço reservado para minhas reflexões íntimas: percebo que quando cuido da minha primeira hora, todo o resto do dia flui com leveza.',
        8,
        9,
        10,
        'O Milagre da Manhã — Hal Elrod',
        0,
        dt.toISOString()
      );
    }
  }

  // Seed Accountability Groups (deterministic UUIDs matching supabase/schema.sql)
  const groups = [
    {
      id: '00000000-0000-4000-a000-000000000001',
      name: 'Clube das 5h · Foco & Carreira',
      focusArea: 'CARREIRA',
      description:
        'Parceiros de responsabilização comprometidos com os 6 Salvadores de Vida entre 05:00 e 06:30 antes de abrir e-mails.',
      wakeUpWindow: '05:00 - 06:30',
    },
    {
      id: '00000000-0000-4000-a000-000000000002',
      name: 'Desafio 30 Dias · Nível 10',
      focusArea: 'SAUDE',
      description:
        'Apoio mútuo para atravessar as 3 fases (Insuportável, Desconfortável e Irrefreável) sem pular dois dias seguidos.',
      wakeUpWindow: '05:30 - 07:30',
    },
    {
      id: '00000000-0000-4000-a000-000000000003',
      name: 'Leitores & Milagre de 6 Minutos',
      focusArea: 'MENTALIDADE',
      description:
        'Para profissionais com rotinas intensas que mantêm consistência inabalável de leitura e diário estruturado.',
      wakeUpWindow: '06:00 - 08:00',
    },
  ];
  for (const g of groups) {
    db.prepare(
      'INSERT INTO accountability_groups (id, name, focus_area, description, wake_up_window) VALUES (?, ?, ?, ?, ?)'
    ).run(g.id, g.name, g.focusArea, g.description, g.wakeUpWindow);
  }

  db.prepare('INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').run(
    '00000000-0000-4000-a000-000000000001',
    'seed-marina',
    now.toISOString()
  );
  db.prepare('INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').run(
    '00000000-0000-4000-a000-000000000001',
    'seed-demo',
    now.toISOString()
  );
  db.prepare('INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').run(
    '00000000-0000-4000-a000-000000000002',
    'seed-rafael',
    now.toISOString()
  );
  db.prepare('INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').run(
    '00000000-0000-4000-a000-000000000002',
    'seed-camila',
    now.toISOString()
  );

  // Seed Community Feed Posts
  const feedSeeds = [
    {
      id: 'post-camila-33',
      userId: 'seed-camila',
      postType: 'medal_unlocked',
      title: 'Conquistou a medalha Irrefreável Nível 10',
      message:
        '33 dias consecutivos! Mesmo após plantões longos, a versão de 6 minutos salvou minha consistência.',
      badgeLabel: 'Platina · 30+ Dias',
      minutesAgo: 38,
    },
    {
      id: 'post-marina-24',
      userId: 'seed-marina',
      postType: 'routine_completed',
      title: 'Completou todos os 6 Salvadores antes das 06:30',
      message:
        'Fase 3 Irrefreável em andamento. 15 páginas lidas hoje e NMA 6/6 sem tocar no botão soneca.',
      badgeLabel: 'Ofensiva 24d',
      minutesAgo: 95,
    },
    {
      id: 'post-rafael-14',
      userId: 'seed-rafael',
      postType: 'custom_win',
      title: 'Superou a Fase 1 (Insuportável) e avançou na corrida matinal',
      message:
        'Deixar o tênis ao lado da água na noite anterior reduziu minha resistência ao acordar a zero.',
      badgeLabel: 'NMA 6/6',
      minutesAgo: 210,
    },
  ];
  for (const p of feedSeeds) {
    const ts = new Date(Date.now() - p.minutesAgo * 60000).toISOString();
    db.prepare(
      'INSERT INTO community_posts (id, user_id, post_type, title, message, badge_label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(p.id, p.userId, p.postType, p.title, p.message, p.badgeLabel, ts);
  }
  db.prepare('INSERT INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)').run(
    'post-camila-33',
    'seed-marina',
    now.toISOString()
  );
  db.prepare('INSERT INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)').run(
    'post-camila-33',
    'seed-rafael',
    now.toISOString()
  );
  db.prepare('INSERT INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)').run(
    'post-marina-24',
    'seed-camila',
    now.toISOString()
  );
}

export function mapUserRow(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row.id),
    username: String(row.username),
    email: String(row.email),
    fullName: String(row.full_name),
    bio: String(row.bio ?? ''),
    xp: Number(row.xp ?? 0),
    streak: Number(row.streak ?? 0),
    bestStreak: Number(row.best_streak ?? 0),
    totalCompletedDays: Number(row.total_completed_days ?? 0),
    totalPagesRead: Number(row.total_pages_read ?? 0),
    totalJournalEntries: Number(row.total_journal_entries ?? 0),
    avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(row.avatar_json || '{}')) },
    preferences: { ...DEFAULT_PREFERENCES, ...JSON.parse(String(row.preferences_json || '{}')) },
    createdAt: String(row.created_at),
  };
}

export function getUserMedals(userId: string): AchievementMedal[] {
  const rows = db
    .prepare('SELECT medal_code, unlocked_at FROM user_medals WHERE user_id = ?')
    .all(userId) as Array<{ medal_code: string; unlocked_at: string }>;
  const map = new Map(rows.map((r) => [r.medal_code, r.unlocked_at]));
  return MEDAL_CATALOG.map((m) => ({
    ...m,
    unlockedAt: map.get(m.code) ?? null,
  }));
}

export function syncUserMedals(userId: string): string[] {
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
    | Record<string, unknown>
    | undefined;
  if (!userRow) return [];
  const user = mapUserRow(userRow);
  const maxNmaRow = db
    .prepare('SELECT COALESCE(MAX(nma_score), 1) as m FROM daily_logs WHERE user_id = ?')
    .get(userId) as { m: number };
  const groupCountRow = db
    .prepare('SELECT COUNT(*) as c FROM group_members WHERE user_id = ?')
    .get(userId) as { c: number };
  const postCountRow = db
    .prepare('SELECT COUNT(*) as c FROM community_posts WHERE user_id = ?')
    .get(userId) as { c: number };

  const shouldHave = evaluateUnlockedMedals({
    totalCompletedDays: user.totalCompletedDays,
    bestStreak: user.bestStreak,
    maxNmaScore: maxNmaRow.m,
    totalPagesRead: user.totalPagesRead,
    totalJournalEntries: user.totalJournalEntries,
    hasSharedOrJoinedGroup: groupCountRow.c > 0 || postCountRow.c > 0,
  });

  const existing = new Set(
    (
      db.prepare('SELECT medal_code FROM user_medals WHERE user_id = ?').all(userId) as Array<{
        medal_code: string;
      }>
    ).map((r) => r.medal_code)
  );

  const newlyUnlocked: string[] = [];
  const now = new Date().toISOString();
  for (const code of shouldHave) {
    if (!existing.has(code)) {
      db.prepare('INSERT INTO user_medals (user_id, medal_code, unlocked_at) VALUES (?, ?, ?)').run(
        userId,
        code,
        now
      );
      newlyUnlocked.push(code);
    }
  }
  return newlyUnlocked;
}

export function getUserWorkspace(userId: string): {
  user: UserProfile;
  tasks: MorningTask[];
  goals: GoalLevel10[];
  affirmations: AffirmationItem[];
  logs: DailyLog[];
  journals: JournalEntry[];
  medals: AchievementMedal[];
} | null {
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
    | Record<string, unknown>
    | undefined;
  if (!userRow) return null;

  const user = mapUserRow(userRow);
  const taskRows = db
    .prepare('SELECT * FROM morning_tasks WHERE user_id = ? ORDER BY sort_order ASC, rowid ASC')
    .all(userId) as Array<Record<string, unknown>>;
  const tasks: MorningTask[] = taskRows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    goalId: r.goal_id ? String(r.goal_id) : null,
    title: String(r.title),
    description: String(r.description),
    saverType: r.saver_type as MorningTask['saverType'],
    fiee: r.fiee as MorningTask['fiee'],
    lifeArea: r.life_area as MorningTask['lifeArea'],
    durationMinutes: Number(r.duration_minutes),
    sixMinDurationSeconds: Number(r.six_min_duration_seconds),
    scheduledTime: String(r.scheduled_time),
    priority: r.priority as MorningTask['priority'],
    targetMetricLabel: String(r.target_metric_label),
    targetMetricValue: Number(r.target_metric_value),
    daysOfWeek: JSON.parse(String(r.days_of_week_json || '[0,1,2,3,4,5,6]')),
    subtasks: JSON.parse(String(r.subtasks_json || '[]')),
    sortOrder: Number(r.sort_order),
    isDefaultBookTask: Boolean(r.is_default_book_task),
    active: Boolean(r.active),
  }));

  const goalRows = db
    .prepare('SELECT * FROM goals_level10 WHERE user_id = ? ORDER BY rowid DESC')
    .all(userId) as Array<Record<string, unknown>>;
  const goals: GoalLevel10[] = goalRows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    title: String(r.title),
    lifeArea: r.life_area as GoalLevel10['lifeArea'],
    currentScore: Number(r.current_score),
    targetScore: Number(r.target_score),
    deepWhy: String(r.deep_why),
    identityCommitment: String(r.identity_commitment),
    committedAction: String(r.committed_action),
    frequencyLabel: String(r.frequency_label),
    targetDate: String(r.target_date),
    progressPct: Number(r.progress_pct),
    status: r.status as GoalLevel10['status'],
  }));

  const affRows = db
    .prepare('SELECT * FROM affirmations WHERE user_id = ? ORDER BY rowid DESC')
    .all(userId) as Array<Record<string, unknown>>;
  const affirmations: AffirmationItem[] = affRows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    lifeArea: r.life_area as AffirmationItem['lifeArea'],
    whatIWant: String(r.what_i_want),
    whyIWantIt: String(r.why_i_want_it),
    whoICommitToBe: String(r.who_i_commit_to_be),
    whatICommitToDo: String(r.what_i_commit_to_do),
    inspiringQuote: String(r.inspiring_quote),
    active: Boolean(r.active),
  }));

  const logRows = db
    .prepare('SELECT * FROM daily_logs WHERE user_id = ? ORDER BY log_date DESC LIMIT 365')
    .all(userId) as Array<Record<string, unknown>>;
  const logs: DailyLog[] = logRows.map((r) => ({
    date: String(r.log_date),
    completedTaskIds: JSON.parse(String(r.completed_task_ids_json || '[]')),
    wakeStepsCompleted: JSON.parse(String(r.wake_steps_json || '[]')),
    nmaScore: Number(r.nma_score ?? 1),
    minutesFocused: Number(r.minutes_focused ?? 0),
    pagesReadToday: Number(r.pages_read_today ?? 0),
    routineCompleted: Boolean(r.routine_completed),
  }));

  const journalRows = db
    .prepare('SELECT * FROM journal_entries WHERE user_id = ? ORDER BY entry_date DESC LIMIT 365')
    .all(userId) as Array<Record<string, unknown>>;
  const journals: JournalEntry[] = journalRows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    date: String(r.entry_date),
    gratitude: String(r.gratitude ?? ''),
    accomplishments: String(r.accomplishments ?? ''),
    improvements: String(r.improvements ?? ''),
    commitments: String(r.commitments ?? ''),
    dailySynopsis: String(r.daily_synopsis ?? ''),
    dominantFeeling: String(r.dominant_feeling ?? ''),
    whatIDid: String(r.what_i_did ?? ''),
    likedMost: String(r.liked_most ?? ''),
    dislikedMost: String(r.disliked_most ?? ''),
    feelingsNotes: String(r.feelings_notes ?? ''),
    privateDiaryText: String(r.private_diary_text ?? ''),
    moodScore: Number(r.mood_score),
    energyScore: Number(r.energy_score),
    pagesRead: Number(r.pages_read),
    bookTitle: String(r.book_title),
    sharedToFeed: Boolean(r.shared_to_feed),
    updatedAt: String(r.updated_at),
  }));

  const medals = getUserMedals(userId);
  return { user, tasks, goals, affirmations, logs, journals, medals };
}

export function getUserHistoryRange(
  userId: string,
  startDate: string,
  endDate: string
): { logs: DailyLog[]; journals: JournalEntry[] } {
  const logRows = db
    .prepare(
      'SELECT * FROM daily_logs WHERE user_id = ? AND log_date >= ? AND log_date <= ? ORDER BY log_date DESC'
    )
    .all(userId, startDate, endDate) as Array<Record<string, unknown>>;

  const journalRows = db
    .prepare(
      'SELECT * FROM journal_entries WHERE user_id = ? AND entry_date >= ? AND entry_date <= ? ORDER BY entry_date DESC'
    )
    .all(userId, startDate, endDate) as Array<Record<string, unknown>>;

  return {
    logs: logRows.map((r) => ({
      date: String(r.log_date),
      completedTaskIds: JSON.parse(String(r.completed_task_ids_json || '[]')),
      wakeStepsCompleted: JSON.parse(String(r.wake_steps_json || '[]')),
      nmaScore: Number(r.nma_score ?? 1),
      minutesFocused: Number(r.minutes_focused ?? 0),
      pagesReadToday: Number(r.pages_read_today ?? 0),
      routineCompleted: Boolean(r.routine_completed),
    })),
    journals: journalRows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      date: String(r.entry_date),
      gratitude: String(r.gratitude ?? ''),
      accomplishments: String(r.accomplishments ?? ''),
      improvements: String(r.improvements ?? ''),
      commitments: String(r.commitments ?? ''),
      dailySynopsis: String(r.daily_synopsis ?? ''),
      dominantFeeling: String(r.dominant_feeling ?? ''),
      whatIDid: String(r.what_i_did ?? ''),
      likedMost: String(r.liked_most ?? ''),
      dislikedMost: String(r.disliked_most ?? ''),
      feelingsNotes: String(r.feelings_notes ?? ''),
      privateDiaryText: String(r.private_diary_text ?? ''),
      moodScore: Number(r.mood_score),
      energyScore: Number(r.energy_score),
      pagesRead: Number(r.pages_read),
      bookTitle: String(r.book_title),
      sharedToFeed: Boolean(r.shared_to_feed),
      updatedAt: String(r.updated_at),
    })),
  };
}

export function mergeUserHistoryRangeIntoSqlite(
  userId: string,
  logs: DailyLog[],
  journals: JournalEntry[]
): void {
  const tx = db.transaction(() => {
    for (const l of logs) {
      db.prepare(`
        INSERT OR REPLACE INTO daily_logs (id, user_id, log_date, completed_task_ids_json, wake_steps_json, nma_score, minutes_focused, pages_read_today, routine_completed)
        VALUES (
          COALESCE((SELECT id FROM daily_logs WHERE user_id = ? AND log_date = ?), ?),
          ?, ?, ?, ?, ?, ?, ?, ?
        )
      `).run(
        userId,
        l.date,
        crypto.randomUUID(),
        userId,
        l.date,
        JSON.stringify(l.completedTaskIds),
        JSON.stringify(l.wakeStepsCompleted),
        l.nmaScore,
        l.minutesFocused,
        l.pagesReadToday,
        l.routineCompleted ? 1 : 0
      );
    }

    for (const j of journals) {
      db.prepare(`
        INSERT OR REPLACE INTO journal_entries (
          id, user_id, entry_date, gratitude, accomplishments, improvements, commitments,
          daily_synopsis, dominant_feeling, what_i_did, liked_most, disliked_most,
          feelings_notes, private_diary_text, mood_score, energy_score, pages_read,
          book_title, shared_to_feed, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        j.id,
        userId,
        j.date,
        j.gratitude,
        j.accomplishments,
        j.improvements,
        j.commitments,
        j.dailySynopsis,
        j.dominantFeeling ?? '',
        j.whatIDid ?? '',
        j.likedMost ?? '',
        j.dislikedMost ?? '',
        j.feelingsNotes ?? '',
        j.privateDiaryText ?? '',
        j.moodScore,
        j.energyScore,
        j.pagesRead,
        j.bookTitle,
        j.sharedToFeed ? 1 : 0,
        j.updatedAt
      );
    }
  });
  tx();
}

export function getCommunityFeed(viewerUserId: string, limit = 40, before?: string): FeedPost[] {
  const safeLimit = Math.min(60, Math.max(1, limit));
  const query = before
    ? `
      SELECT
        p.id, p.user_id, p.post_type, p.title, p.message, p.badge_label, p.created_at,
        u.full_name, u.username, u.avatar_json, u.xp, u.streak,
        (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) as likes_count,
        (SELECT COUNT(*) FROM post_likes pl2 WHERE pl2.post_id = p.id AND pl2.user_id = ?) as liked_by_me
      FROM community_posts p
      JOIN users u ON u.id = p.user_id
      WHERE p.created_at < ?
      ORDER BY p.created_at DESC
      LIMIT ?
    `
    : `
      SELECT
        p.id, p.user_id, p.post_type, p.title, p.message, p.badge_label, p.created_at,
        u.full_name, u.username, u.avatar_json, u.xp, u.streak,
        (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) as likes_count,
        (SELECT COUNT(*) FROM post_likes pl2 WHERE pl2.post_id = p.id AND pl2.user_id = ?) as liked_by_me
      FROM community_posts p
      JOIN users u ON u.id = p.user_id
      ORDER BY p.created_at DESC
      LIMIT ?
    `;

  const rows = (
    before
      ? db.prepare(query).all(viewerUserId, before, safeLimit)
      : db.prepare(query).all(viewerUserId, safeLimit)
  ) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    authorName: String(r.full_name),
    authorUsername: String(r.username),
    authorAvatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(r.avatar_json || '{}')) },
    authorLevel: computeLevelFromXp(Number(r.xp ?? 0)).level,
    authorStreak: Number(r.streak ?? 0),
    postType: r.post_type as FeedPost['postType'],
    title: String(r.title),
    message: String(r.message),
    badgeLabel: String(r.badge_label),
    likesCount: Number(r.likes_count ?? 0),
    likedByMe: Number(r.liked_by_me ?? 0) > 0,
    createdAt: String(r.created_at),
  }));
}

export function getLeaderboard(limit = 10): Array<{
  id: string;
  fullName: string;
  username: string;
  xp: number;
  level: number;
  streak: number;
  totalCompletedDays: number;
  avatar: AvatarConfig;
}> {
  const rows = db
    .prepare('SELECT id, full_name, username, xp, streak, total_completed_days, avatar_json FROM users ORDER BY xp DESC LIMIT ?')
    .all(limit) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    fullName: String(r.full_name),
    username: String(r.username),
    xp: Number(r.xp ?? 0),
    level: computeLevelFromXp(Number(r.xp ?? 0)).level,
    streak: Number(r.streak ?? 0),
    totalCompletedDays: Number(r.total_completed_days ?? 0),
    avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(r.avatar_json || '{}')) },
  }));
}

export function getAccountabilityGroups(viewerUserId: string): AccountabilityGroup[] {
  const groupRows = db
    .prepare('SELECT * FROM accountability_groups ORDER BY rowid ASC')
    .all() as Array<Record<string, unknown>>;

  return groupRows.map((g) => {
    const groupId = String(g.id);
    const members = db
      .prepare(`
        SELECT u.id, u.full_name, u.username, u.streak, u.avatar_json
        FROM group_members gm
        JOIN users u ON u.id = gm.user_id
        WHERE gm.group_id = ?
        ORDER BY u.streak DESC
      `)
      .all(groupId) as Array<Record<string, unknown>>;

    const collectiveStreak = members.reduce((sum, m) => sum + Number(m.streak ?? 0), 0);

    return {
      id: groupId,
      creatorId: g.creator_id ? String(g.creator_id) : null,
      name: String(g.name),
      focusArea: String(g.focus_area),
      description: String(g.description),
      wakeUpWindow: String(g.wake_up_window),
      memberCount: members.length,
      collectiveStreak,
      joinedByMe: members.some((m) => String(m.id) === viewerUserId),
      membersPreview: members.slice(0, 12).map((m) => ({
        id: String(m.id),
        fullName: String(m.full_name),
        username: String(m.username),
        streak: Number(m.streak ?? 0),
        avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(m.avatar_json || '{}')) },
      })),
    };
  });
}

function getViewerFollowContext(viewerUserId: string): {
  myStreak: number;
  followingSet: Set<string>;
  followersSet: Set<string>;
} {
  const viewerRow = db.prepare('SELECT streak FROM users WHERE id = ?').get(viewerUserId) as
    | { streak: number }
    | undefined;
  const myStreak = Number(viewerRow?.streak ?? 0);

  const followingSet = new Set(
    (
      db
        .prepare('SELECT following_id FROM user_follows WHERE follower_id = ?')
        .all(viewerUserId) as Array<{ following_id: string }>
    ).map((r) => String(r.following_id))
  );

  const followersSet = new Set(
    (
      db
        .prepare('SELECT follower_id FROM user_follows WHERE following_id = ?')
        .all(viewerUserId) as Array<{ follower_id: string }>
    ).map((r) => String(r.follower_id))
  );

  return { myStreak, followingSet, followersSet };
}

export function buildSocialConnectionItem(params: {
  id: string;
  fullName: string;
  username: string;
  bio: string;
  xp: number;
  streak: number;
  totalCompletedDays: number;
  avatar: AvatarConfig;
  viewerContext: { myStreak: number; followingSet: Set<string>; followersSet: Set<string> };
}): SocialConnection {
  const { viewerContext } = params;
  const isFollowing = viewerContext.followingSet.has(params.id);
  const followsMe = viewerContext.followersSet.has(params.id);
  return {
    userId: params.id,
    fullName: params.fullName,
    username: params.username,
    bio: params.bio,
    xp: params.xp,
    level: computeLevelFromXp(params.xp).level,
    streak: params.streak,
    totalCompletedDays: params.totalCompletedDays,
    avatar: params.avatar,
    isFollowing,
    followsMe,
    isMutualFriend: isFollowing && followsMe,
    sharedStreak: Math.min(viewerContext.myStreak, params.streak),
    combinedStreak: viewerContext.myStreak + params.streak,
  };
}

export function getSocialConnections(viewerUserId: string): SocialConnection[] {
  const viewerContext = getViewerFollowContext(viewerUserId);

  const rows = db
    .prepare(
      'SELECT id, full_name, username, bio, xp, streak, total_completed_days, avatar_json FROM users WHERE id != ? ORDER BY xp DESC LIMIT 40'
    )
    .all(viewerUserId) as Array<Record<string, unknown>>;

  return rows
    .map((r) =>
      buildSocialConnectionItem({
        id: String(r.id),
        fullName: String(r.full_name),
        username: String(r.username),
        bio: String(r.bio ?? ''),
        xp: Number(r.xp ?? 0),
        streak: Number(r.streak ?? 0),
        totalCompletedDays: Number(r.total_completed_days ?? 0),
        avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(r.avatar_json || '{}')) },
        viewerContext,
      })
    )
    .sort((a, b) => {
      if (a.isMutualFriend !== b.isMutualFriend) return a.isMutualFriend ? -1 : 1;
      if (a.isFollowing !== b.isFollowing) return a.isFollowing ? -1 : 1;
      if (a.followsMe !== b.followsMe) return a.followsMe ? -1 : 1;
      return b.xp - a.xp;
    });
}

export function findUsersByEmails(
  viewerUserId: string,
  emails: string[]
): Array<SocialConnection & { matchedEmail: string }> {
  const cleanEmails = Array.from(
    new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))
  ).slice(0, 150);
  if (cleanEmails.length === 0) return [];

  const viewerContext = getViewerFollowContext(viewerUserId);
  const placeholders = cleanEmails.map(() => '?').join(',');
  const rows = db
    .prepare(
      `SELECT id, email, full_name, username, bio, xp, streak, total_completed_days, avatar_json
       FROM users
       WHERE id != ? AND LOWER(email) IN (${placeholders})
       ORDER BY xp DESC`
    )
    .all(viewerUserId, ...cleanEmails) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    ...buildSocialConnectionItem({
      id: String(r.id),
      fullName: String(r.full_name),
      username: String(r.username),
      bio: String(r.bio ?? ''),
      xp: Number(r.xp ?? 0),
      streak: Number(r.streak ?? 0),
      totalCompletedDays: Number(r.total_completed_days ?? 0),
      avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(r.avatar_json || '{}')) },
      viewerContext,
    }),
    matchedEmail: String(r.email || '').trim().toLowerCase(),
  }));
}

export function getViewerFollowSnapshot(viewerUserId: string) {
  return getViewerFollowContext(viewerUserId);
}

export function getCommunityChallenges(viewerUserId: string): CommunityChallenge[] {
  const challengeRows = db
    .prepare('SELECT * FROM community_challenges ORDER BY created_at DESC, rowid ASC')
    .all() as Array<Record<string, unknown>>;

  return challengeRows.map((ch) => {
    const challengeId = String(ch.id);
    const challengeType = (ch.challenge_type as ChallengeType) || 'shared_goal';
    const targetValue = Math.max(1, Number(ch.target_value ?? 30));

    const partRows = db
      .prepare(`
        SELECT cp.user_id, cp.contribution_value, u.full_name, u.username, u.streak, u.avatar_json
        FROM challenge_participants cp
        JOIN users u ON u.id = cp.user_id
        WHERE cp.challenge_id = ?
        ORDER BY cp.contribution_value DESC, u.streak DESC
      `)
      .all(challengeId) as Array<Record<string, unknown>>;

    const participants = partRows.map((p) => {
      const userStreak = Number(p.streak ?? 0);
      const rawContribution = Number(p.contribution_value ?? 0);
      const effectiveContribution =
        challengeType === 'streak_squad' ? Math.max(rawContribution, userStreak) : rawContribution;
      return {
        userId: String(p.user_id),
        fullName: String(p.full_name),
        username: String(p.username),
        streak: userStreak,
        contributionValue: effectiveContribution,
        avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(p.avatar_json || '{}')) },
      };
    });

    const collectiveStreak = participants.reduce((sum, p) => sum + p.streak, 0);
    const totalProgress = participants.reduce((sum, p) => sum + p.contributionValue, 0);
    const progressPct = Math.min(100, Math.round((totalProgress / targetValue) * 100));
    const me = participants.find((p) => p.userId === viewerUserId);

    return {
      id: challengeId,
      creatorId: ch.creator_id ? String(ch.creator_id) : null,
      title: String(ch.title),
      description: String(ch.description ?? ''),
      challengeType,
      lifeArea: (ch.life_area as LifeArea) || 'MENTALIDADE',
      targetValue,
      metricLabel: String(ch.metric_label || 'dias'),
      targetDate: String(ch.target_date || ''),
      createdAt: String(ch.created_at || new Date().toISOString()),
      joinedByMe: Boolean(me),
      myContribution: me?.contributionValue ?? 0,
      totalProgress,
      progressPct,
      collectiveStreak,
      participantCount: participants.length,
      participants,
    };
  });
}

export function getPublicProfile(targetUserId: string, viewerUserId: string): PublicProfileData | null {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId) as
    | Record<string, unknown>
    | undefined;
  if (!row) return null;
  const user = mapUserRow(row);
  const lvl = computeLevelFromXp(user.xp);
  const medals = getUserMedals(user.id);
  const recentPosts = getCommunityFeed(viewerUserId).filter((p) => p.userId === user.id).slice(0, 8);

  const followersRow = db
    .prepare('SELECT COUNT(*) as c FROM user_follows WHERE following_id = ?')
    .get(targetUserId) as { c: number };
  const followingRow = db
    .prepare('SELECT COUNT(*) as c FROM user_follows WHERE follower_id = ?')
    .get(targetUserId) as { c: number };
  const isFollowedRow = db
    .prepare('SELECT 1 as ok FROM user_follows WHERE follower_id = ? AND following_id = ?')
    .get(viewerUserId, targetUserId) as { ok: number } | undefined;
  const followsMeRow = db
    .prepare('SELECT 1 as ok FROM user_follows WHERE follower_id = ? AND following_id = ?')
    .get(targetUserId, viewerUserId) as { ok: number } | undefined;
  const viewerRow = db.prepare('SELECT streak FROM users WHERE id = ?').get(viewerUserId) as
    | { streak: number }
    | undefined;

  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    bio: user.bio,
    xp: user.xp,
    level: lvl.level,
    levelTitle: lvl.title,
    streak: user.streak,
    bestStreak: user.bestStreak,
    totalCompletedDays: user.totalCompletedDays,
    totalPagesRead: user.totalPagesRead,
    avatar: user.avatar,
    medals,
    recentPosts,
    followersCount: Number(followersRow?.c ?? 0),
    followingCount: Number(followingRow?.c ?? 0),
    isFollowedByMe: Boolean(isFollowedRow),
    followsMe: Boolean(followsMeRow),
    sharedStreakWithMe: user.streak + Number(viewerRow?.streak ?? 0),
  };
}

const SUPABASE_MANAGED_PASSWORD_SENTINEL = '!supabase-auth-managed!';

function cleanupConflictingStubUser(id: string, username: string, email: string): void {
  const conflicts = db
    .prepare(
      'SELECT id, password_hash FROM users WHERE (LOWER(email) = LOWER(?) OR LOWER(username) = LOWER(?)) AND id != ?'
    )
    .all(email, username, id) as Array<{ id: string; password_hash: string }>;
  for (const c of conflicts) {
    if (c.password_hash === SUPABASE_MANAGED_PASSWORD_SENTINEL || isValidUuid(c.id)) {
      db.prepare('DELETE FROM users WHERE id = ?').run(c.id);
    }
  }
}

export function upsertHydratedUserFromSupabase(
  hydrated: HydratedSupabaseUser,
  rawPassword?: string
): void {
  const existingRow = db
    .prepare('SELECT password_hash FROM users WHERE id = ?')
    .get(hydrated.uid) as { password_hash: string } | undefined;

  const passHash =
    typeof rawPassword === 'string' && rawPassword.length > 0
      ? hashPassword(rawPassword)
      : existingRow?.password_hash || SUPABASE_MANAGED_PASSWORD_SENTINEL;

  const tx = db.transaction(() => {
    cleanupConflictingStubUser(hydrated.uid, hydrated.username, hydrated.email);

    db.prepare(`
      INSERT INTO users (id, username, email, password_hash, full_name, bio, xp, streak, best_streak, total_completed_days, total_pages_read, total_journal_entries, avatar_json, preferences_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        username = excluded.username,
        email = excluded.email,
        password_hash = excluded.password_hash,
        full_name = excluded.full_name,
        bio = excluded.bio,
        xp = excluded.xp,
        streak = excluded.streak,
        best_streak = excluded.best_streak,
        total_completed_days = excluded.total_completed_days,
        total_pages_read = excluded.total_pages_read,
        total_journal_entries = excluded.total_journal_entries,
        avatar_json = excluded.avatar_json,
        preferences_json = excluded.preferences_json
    `).run(
      hydrated.uid,
      hydrated.username,
      hydrated.email,
      passHash,
      hydrated.fullName,
      hydrated.bio,
      hydrated.xp,
      hydrated.streak,
      hydrated.bestStreak,
      hydrated.totalCompletedDays,
      hydrated.totalPagesRead,
      hydrated.totalJournalEntries,
      JSON.stringify(hydrated.avatar),
      JSON.stringify(hydrated.preferences),
      hydrated.createdAt
    );

    // Reconcile private tables cleanly so deletions on another device propagate
    const goalIds = new Set(hydrated.goals.map((g) => g.id));
    const existingGoals = db
      .prepare('SELECT id FROM goals_level10 WHERE user_id = ?')
      .all(hydrated.uid) as Array<{ id: string }>;
    for (const eg of existingGoals) {
      if (!goalIds.has(eg.id)) {
        db.prepare('DELETE FROM goals_level10 WHERE id = ? AND user_id = ?').run(eg.id, hydrated.uid);
      }
    }
    for (const g of hydrated.goals) {
      db.prepare(`
        INSERT OR REPLACE INTO goals_level10 (id, user_id, title, life_area, current_score, target_score, deep_why, identity_commitment, committed_action, frequency_label, target_date, progress_pct, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        g.id,
        hydrated.uid,
        g.title,
        g.lifeArea,
        g.currentScore,
        g.targetScore,
        g.deepWhy,
        g.identityCommitment,
        g.committedAction,
        g.frequencyLabel,
        g.targetDate,
        g.progressPct,
        g.status
      );
    }

    const taskIds = new Set(hydrated.tasks.map((t) => t.id));
    const existingTasks = db
      .prepare('SELECT id FROM morning_tasks WHERE user_id = ?')
      .all(hydrated.uid) as Array<{ id: string }>;
    for (const et of existingTasks) {
      if (!taskIds.has(et.id)) {
        db.prepare('DELETE FROM morning_tasks WHERE id = ? AND user_id = ?').run(et.id, hydrated.uid);
      }
    }
    for (const t of hydrated.tasks) {
      db.prepare(`
        INSERT OR REPLACE INTO morning_tasks (id, user_id, goal_id, title, description, saver_type, fiee, life_area, duration_minutes, six_min_duration_seconds, scheduled_time, priority, target_metric_label, target_metric_value, days_of_week_json, subtasks_json, sort_order, is_default_book_task, active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        t.id,
        hydrated.uid,
        t.goalId,
        t.title,
        t.description,
        t.saverType,
        t.fiee,
        t.lifeArea,
        t.durationMinutes,
        t.sixMinDurationSeconds,
        t.scheduledTime,
        t.priority,
        t.targetMetricLabel,
        t.targetMetricValue,
        JSON.stringify(t.daysOfWeek),
        JSON.stringify(t.subtasks),
        t.sortOrder,
        t.isDefaultBookTask ? 1 : 0,
        t.active ? 1 : 0
      );
    }

    const affIds = new Set(hydrated.affirmations.map((a) => a.id));
    const existingAffs = db
      .prepare('SELECT id FROM affirmations WHERE user_id = ?')
      .all(hydrated.uid) as Array<{ id: string }>;
    for (const ea of existingAffs) {
      if (!affIds.has(ea.id)) {
        db.prepare('DELETE FROM affirmations WHERE id = ? AND user_id = ?').run(ea.id, hydrated.uid);
      }
    }
    for (const a of hydrated.affirmations) {
      db.prepare(`
        INSERT OR REPLACE INTO affirmations (id, user_id, life_area, what_i_want, why_i_want_it, who_i_commit_to_be, what_i_commit_to_do, inspiring_quote, active)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        a.id,
        hydrated.uid,
        a.lifeArea,
        a.whatIWant,
        a.whyIWantIt,
        a.whoICommitToBe,
        a.whatICommitToDo,
        a.inspiringQuote,
        a.active ? 1 : 0
      );
    }

    for (const l of hydrated.logs) {
      db.prepare(`
        INSERT OR REPLACE INTO daily_logs (id, user_id, log_date, completed_task_ids_json, wake_steps_json, nma_score, minutes_focused, pages_read_today, routine_completed)
        VALUES (
          COALESCE((SELECT id FROM daily_logs WHERE user_id = ? AND log_date = ?), ?),
          ?, ?, ?, ?, ?, ?, ?, ?
        )
      `).run(
        hydrated.uid,
        l.date,
        crypto.randomUUID(),
        hydrated.uid,
        l.date,
        JSON.stringify(l.completedTaskIds),
        JSON.stringify(l.wakeStepsCompleted),
        l.nmaScore,
        l.minutesFocused,
        l.pagesReadToday,
        l.routineCompleted ? 1 : 0
      );
    }

    for (const j of hydrated.journals) {
      db.prepare(`
        INSERT OR REPLACE INTO journal_entries (
          id, user_id, entry_date, gratitude, accomplishments, improvements, commitments,
          daily_synopsis, dominant_feeling, what_i_did, liked_most, disliked_most,
          feelings_notes, private_diary_text, mood_score, energy_score, pages_read,
          book_title, shared_to_feed, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        j.id,
        hydrated.uid,
        j.date,
        j.gratitude,
        j.accomplishments,
        j.improvements,
        j.commitments,
        j.dailySynopsis,
        j.dominantFeeling ?? '',
        j.whatIDid ?? '',
        j.likedMost ?? '',
        j.dislikedMost ?? '',
        j.feelingsNotes ?? '',
        j.privateDiaryText ?? '',
        j.moodScore,
        j.energyScore,
        j.pagesRead,
        j.bookTitle,
        j.sharedToFeed ? 1 : 0,
        j.updatedAt
      );
    }

    for (const m of hydrated.medalCodes) {
      db.prepare('INSERT OR IGNORE INTO user_medals (user_id, medal_code, unlocked_at) VALUES (?, ?, ?)').run(
        hydrated.uid,
        m.code,
        m.unlockedAt
      );
    }

    db.prepare('DELETE FROM group_members WHERE user_id = ?').run(hydrated.uid);
    for (const gid of hydrated.groupIds) {
      db.prepare('INSERT OR IGNORE INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').run(
        gid,
        hydrated.uid,
        new Date().toISOString()
      );
    }

    if (Array.isArray(hydrated.followingIds)) {
      db.prepare('DELETE FROM user_follows WHERE follower_id = ?').run(hydrated.uid);
      const nowIso = new Date().toISOString();
      for (const targetId of hydrated.followingIds) {
        const targetExists = db.prepare('SELECT id FROM users WHERE id = ?').get(targetId);
        if (targetExists && targetId !== hydrated.uid) {
          db.prepare(
            'INSERT OR IGNORE INTO user_follows (follower_id, following_id, created_at) VALUES (?, ?, ?)'
          ).run(hydrated.uid, targetId, nowIso);
        }
      }
    }

    if (Array.isArray(hydrated.challengeParticipations)) {
      db.prepare('DELETE FROM challenge_participants WHERE user_id = ?').run(hydrated.uid);
      for (const cp of hydrated.challengeParticipations) {
        const chExists = db
          .prepare('SELECT id FROM community_challenges WHERE id = ?')
          .get(cp.challengeId);
        if (chExists) {
          db.prepare(`
            INSERT OR REPLACE INTO challenge_participants (challenge_id, user_id, contribution_value, joined_at, updated_at)
            VALUES (?, ?, ?, ?, ?)
          `).run(cp.challengeId, hydrated.uid, cp.contributionValue, cp.joinedAt, cp.updatedAt);
        }
      }
    }

    if (Array.isArray(hydrated.pushSubscriptions)) {
      const subEndpoints = new Set(hydrated.pushSubscriptions.map((ps) => ps.endpoint));
      const existingSubs = db
        .prepare('SELECT endpoint FROM push_subscriptions WHERE user_id = ?')
        .all(hydrated.uid) as Array<{ endpoint: string }>;
      for (const es of existingSubs) {
        if (!subEndpoints.has(es.endpoint)) {
          db.prepare('DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?').run(
            hydrated.uid,
            es.endpoint
          );
        }
      }
      for (const ps of hydrated.pushSubscriptions) {
        db.prepare(`
          INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, timezone_offset_minutes, last_sent_date, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(endpoint) DO UPDATE SET
            user_id = excluded.user_id,
            p256dh = excluded.p256dh,
            auth = excluded.auth,
            timezone_offset_minutes = excluded.timezone_offset_minutes,
            last_sent_date = COALESCE(excluded.last_sent_date, push_subscriptions.last_sent_date),
            updated_at = excluded.updated_at
        `).run(
          ps.id,
          hydrated.uid,
          ps.endpoint,
          ps.p256dh,
          ps.auth,
          ps.timezoneOffsetMinutes,
          ps.lastSentDate,
          ps.createdAt,
          ps.updatedAt
        );
      }
    }
  });

  tx();
}

function upsertCommunityProfileRow(
  p: CommunitySupabaseSnapshot['profiles'][number]
): void {
  cleanupConflictingStubUser(p.id, p.username, p.email);
  db.prepare(`
    INSERT INTO users (
      id, username, email, password_hash, full_name, bio, xp, streak, best_streak,
      total_completed_days, total_pages_read, total_journal_entries, avatar_json, preferences_json, created_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      username = excluded.username,
      email = excluded.email,
      full_name = excluded.full_name,
      bio = excluded.bio,
      xp = excluded.xp,
      streak = excluded.streak,
      best_streak = excluded.best_streak,
      total_completed_days = excluded.total_completed_days,
      total_pages_read = excluded.total_pages_read,
      total_journal_entries = excluded.total_journal_entries,
      avatar_json = excluded.avatar_json,
      preferences_json = excluded.preferences_json
  `).run(
    p.id,
    p.username,
    p.email,
    SUPABASE_MANAGED_PASSWORD_SENTINEL,
    p.fullName,
    p.bio,
    p.xp,
    p.streak,
    p.bestStreak,
    p.totalCompletedDays,
    p.totalPagesRead,
    p.totalJournalEntries,
    JSON.stringify(p.avatar),
    JSON.stringify(p.preferences),
    p.createdAt
  );
}

export function mergeCommunitySnapshotIntoSqlite(snapshot: CommunitySupabaseSnapshot): void {
  const tx = db.transaction(() => {
    for (const g of snapshot.groups) {
      db.prepare(`
        INSERT OR REPLACE INTO accountability_groups (id, creator_id, name, focus_area, description, wake_up_window)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(g.id, g.creatorId ?? null, g.name, g.focusArea, g.description, g.wakeUpWindow);
    }

    const loadedProfileIds = new Set<string>();
    for (const p of snapshot.profiles) {
      upsertCommunityProfileRow(p);
      loadedProfileIds.add(p.id);
    }

    // Reconcile group memberships for Supabase UUID users
    const existingMembers = db
      .prepare('SELECT group_id, user_id FROM group_members')
      .all() as Array<{ group_id: string; user_id: string }>;
    for (const em of existingMembers) {
      if (isValidUuid(em.user_id)) {
        db.prepare('DELETE FROM group_members WHERE group_id = ? AND user_id = ?').run(
          em.group_id,
          em.user_id
        );
      }
    }
    for (const m of snapshot.memberships) {
      if (loadedProfileIds.has(m.userId)) {
        db.prepare(
          'INSERT OR IGNORE INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)'
        ).run(m.groupId, m.userId, m.joinedAt);
      }
    }

    // Reconcile user_follows for Supabase UUID users
    if (Array.isArray(snapshot.follows)) {
      const existingFollows = db
        .prepare('SELECT follower_id, following_id FROM user_follows')
        .all() as Array<{ follower_id: string; following_id: string }>;
      for (const ef of existingFollows) {
        if (isValidUuid(ef.follower_id) && isValidUuid(ef.following_id)) {
          db.prepare('DELETE FROM user_follows WHERE follower_id = ? AND following_id = ?').run(
            ef.follower_id,
            ef.following_id
          );
        }
      }
      for (const f of snapshot.follows) {
        if (loadedProfileIds.has(f.followerId) && loadedProfileIds.has(f.followingId)) {
          db.prepare(
            'INSERT OR IGNORE INTO user_follows (follower_id, following_id, created_at) VALUES (?, ?, ?)'
          ).run(f.followerId, f.followingId, f.createdAt);
        }
      }
    }

    // Reconcile community_challenges & challenge_participants
    if (Array.isArray(snapshot.challenges)) {
      for (const ch of snapshot.challenges) {
        const validCreator = ch.creatorId && loadedProfileIds.has(ch.creatorId) ? ch.creatorId : null;
        db.prepare(`
          INSERT OR REPLACE INTO community_challenges (id, creator_id, title, description, challenge_type, life_area, target_value, metric_label, target_date, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          ch.id,
          validCreator,
          ch.title,
          ch.description,
          ch.challengeType,
          ch.lifeArea,
          ch.targetValue,
          ch.metricLabel,
          ch.targetDate,
          ch.createdAt
        );
      }
    }

    if (Array.isArray(snapshot.challengeParticipants)) {
      const existingParts = db
        .prepare('SELECT challenge_id, user_id FROM challenge_participants')
        .all() as Array<{ challenge_id: string; user_id: string }>;
      for (const ep of existingParts) {
        if (isValidUuid(ep.user_id)) {
          db.prepare('DELETE FROM challenge_participants WHERE challenge_id = ? AND user_id = ?').run(
            ep.challenge_id,
            ep.user_id
          );
        }
      }
      for (const cp of snapshot.challengeParticipants) {
        if (loadedProfileIds.has(cp.userId)) {
          db.prepare(`
            INSERT OR REPLACE INTO challenge_participants (challenge_id, user_id, contribution_value, joined_at, updated_at)
            VALUES (?, ?, ?, ?, ?)
          `).run(cp.challengeId, cp.userId, cp.contributionValue, cp.joinedAt, cp.updatedAt);
        }
      }
    }

    // Reconcile user_medals for fetched Supabase users
    for (const m of snapshot.medals) {
      if (loadedProfileIds.has(m.userId)) {
        db.prepare(
          'INSERT OR IGNORE INTO user_medals (user_id, medal_code, unlocked_at) VALUES (?, ?, ?)'
        ).run(m.userId, m.code, m.unlockedAt);
      }
    }

    if (Array.isArray(snapshot.feedbacks)) {
      for (const fb of snapshot.feedbacks) {
        if (loadedProfileIds.has(fb.userId)) {
          db.prepare(`
            INSERT OR REPLACE INTO user_feedbacks (id, user_id, category, rating, message, status, admin_notes, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            fb.id,
            fb.userId,
            fb.category,
            fb.rating,
            fb.message,
            fb.status,
            fb.adminNotes,
            fb.createdAt,
            fb.updatedAt
          );
        }
      }
    }

    if (snapshot.activeRelease) {
      db.prepare('UPDATE app_releases SET is_active = 0').run();
      db.prepare(`
        INSERT INTO app_releases (id, version_tag, notes, validated_by, is_active, validated_at)
        VALUES (?, ?, ?, ?, 1, ?)
        ON CONFLICT(version_tag) DO UPDATE SET
          notes = excluded.notes,
          validated_by = excluded.validated_by,
          is_active = 1,
          validated_at = excluded.validated_at
      `).run(
        snapshot.activeRelease.id,
        snapshot.activeRelease.versionTag,
        snapshot.activeRelease.notes,
        snapshot.activeRelease.validatedBy,
        snapshot.activeRelease.validatedAt
      );
    }

    if (Array.isArray(snapshot.systemLogs)) {
      for (const sl of snapshot.systemLogs) {
        db.prepare(`
          INSERT OR IGNORE INTO system_logs (id, level, method, path, status_code, latency_ms, user_id, message, meta_json, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          sl.id,
          sl.level,
          sl.method,
          sl.path,
          sl.statusCode,
          sl.latencyMs,
          sl.userId,
          sl.message,
          JSON.stringify(sl.meta || {}),
          sl.createdAt
        );
      }
    }

    // Reconcile push_subscriptions for fetched Supabase users so background scheduler survives stateless restarts
    if (Array.isArray(snapshot.pushSubscriptions)) {
      for (const ps of snapshot.pushSubscriptions) {
        if (loadedProfileIds.has(ps.userId)) {
          db.prepare(`
            INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, timezone_offset_minutes, last_sent_date, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(endpoint) DO UPDATE SET
              user_id = excluded.user_id,
              p256dh = excluded.p256dh,
              auth = excluded.auth,
              timezone_offset_minutes = excluded.timezone_offset_minutes,
              last_sent_date = COALESCE(excluded.last_sent_date, push_subscriptions.last_sent_date),
              updated_at = excluded.updated_at
          `).run(
            ps.id,
            ps.userId,
            ps.endpoint,
            ps.p256dh,
            ps.auth,
            ps.timezoneOffsetMinutes,
            ps.lastSentDate,
            ps.createdAt,
            ps.updatedAt
          );
        }
      }
    }

    // Reconcile community_posts
    const fetchedPostIds = new Set<string>();
    for (const post of snapshot.posts) {
      if (!loadedProfileIds.has(post.userId)) continue;
      fetchedPostIds.add(post.id);
      db.prepare(`
        INSERT OR REPLACE INTO community_posts (id, user_id, post_type, title, message, badge_label, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(post.id, post.userId, post.postType, post.title, post.message, post.badgeLabel, post.createdAt);
    }

    if (snapshot.fetchedFullPostList) {
      const localPosts = db.prepare('SELECT id FROM community_posts').all() as Array<{ id: string }>;
      for (const lp of localPosts) {
        if (isValidUuid(lp.id) && !fetchedPostIds.has(lp.id)) {
          db.prepare('DELETE FROM community_posts WHERE id = ?').run(lp.id);
        }
      }
    }

    // Reconcile post_likes for fetched posts
    for (const postId of fetchedPostIds) {
      db.prepare('DELETE FROM post_likes WHERE post_id = ?').run(postId);
    }
    for (const like of snapshot.likes) {
      if (fetchedPostIds.has(like.postId) && loadedProfileIds.has(like.userId)) {
        db.prepare(
          'INSERT OR IGNORE INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)'
        ).run(like.postId, like.userId, like.createdAt);
      }
    }
  });

  tx();
}

export function mergePublicProfileSnapshotIntoSqlite(snapshot: PublicProfileSnapshot): void {
  const tx = db.transaction(() => {
    upsertCommunityProfileRow(snapshot.profile);

    for (const m of snapshot.medals) {
      db.prepare(
        'INSERT OR IGNORE INTO user_medals (user_id, medal_code, unlocked_at) VALUES (?, ?, ?)'
      ).run(snapshot.profile.id, m.code, m.unlockedAt);
    }

    for (const post of snapshot.posts) {
      db.prepare(`
        INSERT OR REPLACE INTO community_posts (id, user_id, post_type, title, message, badge_label, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(post.id, post.userId, post.postType, post.title, post.message, post.badgeLabel, post.createdAt);
    }

    for (const like of snapshot.likes) {
      if (isValidUuid(like.userId)) {
        const authorExists = db.prepare('SELECT id FROM users WHERE id = ?').get(like.userId) as
          | { id: string }
          | undefined;
        if (authorExists) {
          db.prepare(
            'INSERT OR IGNORE INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)'
          ).run(like.postId, like.userId, like.createdAt);
        }
      }
    }
  });

  tx();
}

export function getOrCreateAppSetting(key: string, generator: () => string): string {
  const row = db.prepare('SELECT value FROM app_settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  if (row?.value) return row.value;
  const generated = generator();
  db.prepare('INSERT OR REPLACE INTO app_settings (key, value) VALUES (?, ?)').run(key, generated);
  return generated;
}

export interface PushSubscriptionRow {
  id: string;
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  timezoneOffsetMinutes: number;
  lastSentDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export function upsertPushSubscription(params: {
  userId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  timezoneOffsetMinutes: number;
}): PushSubscriptionRow {
  const nowIso = new Date().toISOString();
  const existing = db
    .prepare('SELECT id, created_at, last_sent_date FROM push_subscriptions WHERE endpoint = ?')
    .get(params.endpoint) as { id: string; created_at: string; last_sent_date: string | null } | undefined;

  const id = existing?.id ?? crypto.randomUUID();
  const createdAt = existing?.created_at ?? nowIso;
  const lastSentDate = existing?.last_sent_date ?? null;

  db.prepare(`
    INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, timezone_offset_minutes, last_sent_date, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET
      user_id = excluded.user_id,
      p256dh = excluded.p256dh,
      auth = excluded.auth,
      timezone_offset_minutes = excluded.timezone_offset_minutes,
      updated_at = excluded.updated_at
  `).run(
    id,
    params.userId,
    params.endpoint,
    params.p256dh,
    params.auth,
    params.timezoneOffsetMinutes,
    lastSentDate,
    createdAt,
    nowIso
  );

  return {
    id,
    userId: params.userId,
    endpoint: params.endpoint,
    p256dh: params.p256dh,
    auth: params.auth,
    timezoneOffsetMinutes: params.timezoneOffsetMinutes,
    lastSentDate,
    createdAt,
    updatedAt: nowIso,
  };
}

export function deletePushSubscription(userId: string, endpoint?: string): void {
  if (endpoint) {
    db.prepare('DELETE FROM push_subscriptions WHERE user_id = ? AND endpoint = ?').run(userId, endpoint);
  } else {
    db.prepare('DELETE FROM push_subscriptions WHERE user_id = ?').run(userId);
  }
}

export function deletePushSubscriptionByEndpoint(endpoint: string): void {
  db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
}

export function getUserPushSubscriptions(userId: string): PushSubscriptionRow[] {
  const rows = db
    .prepare('SELECT * FROM push_subscriptions WHERE user_id = ?')
    .all(userId) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    endpoint: String(r.endpoint),
    p256dh: String(r.p256dh),
    auth: String(r.auth),
    timezoneOffsetMinutes: Number(r.timezone_offset_minutes ?? 180),
    lastSentDate: r.last_sent_date ? String(r.last_sent_date) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function getAllPushSubscriptionsForScheduler(): Array<
  PushSubscriptionRow & {
    fullName: string;
    streak: number;
    preferences: UserPreferences;
  }
> {
  const rows = db
    .prepare(`
      SELECT ps.*, u.full_name, u.streak, u.preferences_json
      FROM push_subscriptions ps
      JOIN users u ON u.id = ps.user_id
    `)
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    endpoint: String(r.endpoint),
    p256dh: String(r.p256dh),
    auth: String(r.auth),
    timezoneOffsetMinutes: Number(r.timezone_offset_minutes ?? 180),
    lastSentDate: r.last_sent_date ? String(r.last_sent_date) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    fullName: String(r.full_name),
    streak: Number(r.streak ?? 0),
    preferences: {
      ...DEFAULT_PREFERENCES,
      ...JSON.parse(String(r.preferences_json || '{}')),
    },
  }));
}

export function markPushSubscriptionSentDate(id: string, isoDate: string): void {
  db.prepare('UPDATE push_subscriptions SET last_sent_date = ?, updated_at = ? WHERE id = ?').run(
    isoDate,
    new Date().toISOString(),
    id
  );
}

export function exportUserArchive(userId: string): Record<string, unknown> | null {
  const ws = getUserWorkspace(userId);
  if (!ws) return null;
  const allRange = getUserHistoryRange(userId, '1970-01-01', '2999-12-31');
  return {
    exportedAt: new Date().toISOString(),
    service: 'Aurora Nível 10 — O Milagre da Manhã',
    user: ws.user,
    tasks: ws.tasks,
    goals: ws.goals,
    affirmations: ws.affirmations,
    medals: ws.medals,
    logs: allRange.logs,
    journals: allRange.journals,
  };
}

export function deleteUserAccountLocal(userId: string): void {
  db.prepare('DELETE FROM users WHERE id = ?').run(userId);
}

export function insertSystemLog(params: {
  level: SystemLogLevel;
  method?: string;
  path?: string;
  statusCode?: number;
  latencyMs?: number;
  userId?: string | null;
  message: string;
  meta?: Record<string, unknown>;
}): SystemLogEntry {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const method = (params.method || '').slice(0, 16);
  const reqPath = (params.path || '').slice(0, 200);
  const statusCode = Number(params.statusCode ?? 200);
  const latencyMs = Math.max(0, Math.round(Number(params.latencyMs ?? 0)));
  const userId = params.userId ?? null;
  const message = String(params.message || '').slice(0, 1000);
  const meta = params.meta || {};

  try {
    db.prepare(`
      INSERT INTO system_logs (id, level, method, path, status_code, latency_ms, user_id, message, meta_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      params.level,
      method,
      reqPath,
      statusCode,
      latencyMs,
      userId,
      message,
      JSON.stringify(meta),
      createdAt
    );

    // Keep circular buffer of most recent 1500 logs in SQLite to prevent unbounded growth
    db.prepare(`
      DELETE FROM system_logs
      WHERE id NOT IN (
        SELECT id FROM system_logs ORDER BY created_at DESC LIMIT 1500
      )
    `).run();
  } catch {
    // Non-fatal logging error
  }

  return {
    id,
    level: params.level,
    method,
    path: reqPath,
    statusCode,
    latencyMs,
    userId,
    message,
    meta,
    createdAt,
  };
}

export function getSystemLogs(params?: {
  limit?: number;
  level?: string;
  search?: string;
}): SystemLogEntry[] {
  const safeLimit = Math.min(400, Math.max(10, Number(params?.limit ?? 150)));
  const level = (params?.level || '').trim().toUpperCase();
  const search = (params?.search || '').trim().toLowerCase();

  const rows = db
    .prepare('SELECT * FROM system_logs ORDER BY created_at DESC LIMIT ?')
    .all(safeLimit * 2) as Array<Record<string, unknown>>;

  return rows
    .map((r) => {
      let meta: Record<string, unknown> = {};
      try {
        meta = JSON.parse(String(r.meta_json || '{}')) as Record<string, unknown>;
      } catch {
        meta = {};
      }
      return {
        id: String(r.id),
        level: (String(r.level) as SystemLogLevel) || 'INFO',
        method: String(r.method || ''),
        path: String(r.path || ''),
        statusCode: Number(r.status_code ?? 200),
        latencyMs: Number(r.latency_ms ?? 0),
        userId: r.user_id ? String(r.user_id) : null,
        message: String(r.message || ''),
        meta,
        createdAt: String(r.created_at),
      };
    })
    .filter((entry) => {
      if (level && level !== 'ALL' && level !== 'TODOS' && entry.level !== level) return false;
      if (search) {
        const hay = `${entry.level} ${entry.method} ${entry.path} ${entry.message} ${entry.userId || ''}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    })
    .slice(0, safeLimit);
}

export function createUserFeedback(params: {
  userId: string;
  category: FeedbackCategory;
  rating: number;
  message: string;
}): UserFeedbackItem | null {
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(params.userId) as
    | Record<string, unknown>
    | undefined;
  if (!userRow) return null;
  const user = mapUserRow(userRow);
  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const rating = Math.min(5, Math.max(1, Math.round(Number(params.rating || 5))));
  const cleanMsg = String(params.message || '').trim().slice(0, 2000);

  db.prepare(`
    INSERT INTO user_feedbacks (id, user_id, category, rating, message, status, admin_notes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 'novo', '', ?, ?)
  `).run(id, params.userId, params.category, rating, cleanMsg, nowIso, nowIso);

  return {
    id,
    userId: user.id,
    userFullName: user.fullName,
    username: user.username,
    userEmail: user.email,
    userAvatar: user.avatar,
    category: params.category,
    rating,
    message: cleanMsg,
    status: 'novo',
    adminNotes: '',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function getUserFeedbacks(userId: string): UserFeedbackItem[] {
  const rows = db
    .prepare(`
      SELECT uf.*, u.full_name, u.username, u.email, u.avatar_json
      FROM user_feedbacks uf
      JOIN users u ON u.id = uf.user_id
      WHERE uf.user_id = ?
      ORDER BY uf.created_at DESC
    `)
    .all(userId) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    userFullName: String(r.full_name),
    username: String(r.username),
    userEmail: String(r.email),
    userAvatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(r.avatar_json || '{}')) },
    category: (r.category as FeedbackCategory) || 'sugestao',
    rating: Number(r.rating ?? 5),
    message: String(r.message ?? ''),
    status: (r.status as FeedbackStatus) || 'novo',
    adminNotes: String(r.admin_notes ?? ''),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function getAllFeedbacksForAdmin(): UserFeedbackItem[] {
  const rows = db
    .prepare(`
      SELECT uf.*, u.full_name, u.username, u.email, u.avatar_json
      FROM user_feedbacks uf
      JOIN users u ON u.id = uf.user_id
      ORDER BY uf.created_at DESC
    `)
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    userFullName: String(r.full_name),
    username: String(r.username),
    userEmail: String(r.email),
    userAvatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(r.avatar_json || '{}')) },
    category: (r.category as FeedbackCategory) || 'sugestao',
    rating: Number(r.rating ?? 5),
    message: String(r.message ?? ''),
    status: (r.status as FeedbackStatus) || 'novo',
    adminNotes: String(r.admin_notes ?? ''),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  }));
}

export function updateFeedbackAdmin(
  feedbackId: string,
  status: FeedbackStatus,
  adminNotes: string
): UserFeedbackItem | null {
  const nowIso = new Date().toISOString();
  db.prepare(
    'UPDATE user_feedbacks SET status = ?, admin_notes = ?, updated_at = ? WHERE id = ?'
  ).run(status, adminNotes, nowIso, feedbackId);

  const row = db
    .prepare(`
      SELECT uf.*, u.full_name, u.username, u.email, u.avatar_json
      FROM user_feedbacks uf
      JOIN users u ON u.id = uf.user_id
      WHERE uf.id = ?
    `)
    .get(feedbackId) as Record<string, unknown> | undefined;
  if (!row) return null;

  return {
    id: String(row.id),
    userId: String(row.user_id),
    userFullName: String(row.full_name),
    username: String(row.username),
    userEmail: String(row.email),
    userAvatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(row.avatar_json || '{}')) },
    category: (row.category as FeedbackCategory) || 'sugestao',
    rating: Number(row.rating ?? 5),
    message: String(row.message ?? ''),
    status: (row.status as FeedbackStatus) || 'novo',
    adminNotes: String(row.admin_notes ?? ''),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function getActiveValidatedRelease(): ValidatedReleaseInfo | null {
  const row = db
    .prepare(
      'SELECT version_tag, notes, validated_by, validated_at FROM app_releases WHERE is_active = 1 ORDER BY validated_at DESC LIMIT 1'
    )
    .get() as
    | { version_tag: string; notes: string; validated_by: string; validated_at: string }
    | undefined;
  if (!row) return null;
  return {
    versionTag: String(row.version_tag),
    notes: String(row.notes ?? ''),
    validatedBy: String(row.validated_by ?? 'auroran10miracle@gmail.com'),
    validatedAt: String(row.validated_at),
  };
}

export function setActiveValidatedRelease(params: {
  versionTag: string;
  notes: string;
  validatedBy: string;
}): ValidatedReleaseInfo & { id: string } {
  const id = crypto.randomUUID();
  const nowIso = new Date().toISOString();
  const tx = db.transaction(() => {
    db.prepare('UPDATE app_releases SET is_active = 0').run();
    db.prepare(`
      INSERT INTO app_releases (id, version_tag, notes, validated_by, is_active, validated_at)
      VALUES (?, ?, ?, ?, 1, ?)
      ON CONFLICT(version_tag) DO UPDATE SET
        notes = excluded.notes,
        validated_by = excluded.validated_by,
        is_active = 1,
        validated_at = excluded.validated_at
    `).run(id, params.versionTag, params.notes, params.validatedBy, nowIso);
  });
  tx();
  const saved = db
    .prepare('SELECT id FROM app_releases WHERE version_tag = ?')
    .get(params.versionTag) as { id: string } | undefined;
  return {
    id: saved?.id || id,
    versionTag: params.versionTag,
    notes: params.notes,
    validatedBy: params.validatedBy,
    validatedAt: nowIso,
  };
}

export function getAdminUsersSummaryList(): AdminUserSummary[] {
  const rows = db
    .prepare(`
      SELECT
        u.*,
        (SELECT COUNT(*) FROM morning_tasks mt WHERE mt.user_id = u.id) as tasks_count,
        (SELECT COUNT(*) FROM goals_level10 g WHERE g.user_id = u.id) as goals_count,
        (SELECT COUNT(*) FROM affirmations a WHERE a.user_id = u.id) as affirmations_count,
        (SELECT COUNT(*) FROM user_feedbacks uf WHERE uf.user_id = u.id) as feedbacks_count
      FROM users u
      ORDER BY u.created_at DESC, u.xp DESC
    `)
    .all() as Array<Record<string, unknown>>;

  return rows.map((r) => {
    const user = mapUserRow(r);
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      fullName: user.fullName,
      bio: user.bio,
      xp: user.xp,
      level: computeLevelFromXp(user.xp).level,
      streak: user.streak,
      bestStreak: user.bestStreak,
      totalCompletedDays: user.totalCompletedDays,
      totalPagesRead: user.totalPagesRead,
      totalJournalEntries: user.totalJournalEntries,
      tasksCount: Number(r.tasks_count ?? 0),
      goalsCount: Number(r.goals_count ?? 0),
      affirmationsCount: Number(r.affirmations_count ?? 0),
      feedbacksCount: Number(r.feedbacks_count ?? 0),
      avatar: user.avatar,
      createdAt: user.createdAt,
    };
  });
}

export function getAdminUserFullDetail(userId: string): AdminUserFullDetail | null {
  const ws = getUserWorkspace(userId);
  if (!ws) return null;
  const fullHistory = getUserHistoryRange(userId, '1970-01-01', '2999-12-31');
  const feedbacks = getUserFeedbacks(userId);
  return {
    user: ws.user,
    tasks: ws.tasks,
    goals: ws.goals,
    affirmations: ws.affirmations,
    logs: fullHistory.logs,
    journals: fullHistory.journals,
    medals: ws.medals,
    feedbacks,
  };
}


