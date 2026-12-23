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
  GroupBoardData,
  GroupMessage,
  GroupMessageType,
  GroupVisibility,
  JournalEntry,
  LeagueTier,
  LifeArea,
  MorningPactItem,
  MorningTask,
  PreviousWeekLeagueReward,
  PublicProfileData,
  SocialConnection,
  SystemLogEntry,
  SystemLogLevel,
  UserFeedbackItem,
  UserPreferences,
  UserProfile,
  ValidatedReleaseInfo,
  WeeklyLeagueBoard,
} from '../types/miracle';
import {
  LEAGUE_BUCKET_SIZE,
  computeDuoStreakAdvance,
  computeLeagueStandings,
  computeNextWeekTierAndReward,
  getIsoWeekKey,
  getPreviousIsoWeekKey,
  getWeekRemainingMs,
  type LeagueTierId,
} from '../utils/socialCompetition';
import { normalizeAvatarConfig } from '../utils/avatarCatalog';
import {
  DEFAULT_AVATAR,
  DEFAULT_PREFERENCES,
  MEDAL_CATALOG,
  computeLevelFromXp,
  evaluateUnlockedMedals,
  getLocalIsoDate,
  normalizeCareProfile,
} from '../utils/miracleRules';
import { mergeGoldWallets, normalizeGoldWallet } from '../utils/goldShopCatalog';
import { hashPassword } from './auth';
import { isValidUuid, safeJsonParse } from './serverUtils';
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
      token_version INTEGER NOT NULL DEFAULT 0,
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
      status TEXT NOT NULL DEFAULT 'active',
      created_at TEXT NOT NULL DEFAULT ''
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
      active INTEGER NOT NULL DEFAULT 1,
      routine_scope TEXT NOT NULL DEFAULT 'morning',
      task_format TEXT NOT NULL DEFAULT 'standard',
      youtube_url TEXT NOT NULL DEFAULT '',
      youtube_video_id TEXT NOT NULL DEFAULT '',
      reminder_enabled INTEGER NOT NULL DEFAULT 0,
      reminder_time TEXT NOT NULL DEFAULT ''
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
      creator_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      focus_area TEXT NOT NULL,
      description TEXT NOT NULL,
      wake_up_window TEXT NOT NULL,
      visibility TEXT NOT NULL DEFAULT 'open',
      invite_code TEXT
    );

    CREATE TABLE IF NOT EXISTS group_members (
      group_id TEXT NOT NULL REFERENCES accountability_groups(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      joined_at TEXT NOT NULL,
      PRIMARY KEY (group_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS group_messages (
      id TEXT PRIMARY KEY,
      group_id TEXT NOT NULL REFERENCES accountability_groups(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message_type TEXT NOT NULL DEFAULT 'checkin',
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_group_messages_group_created
      ON group_messages(group_id, created_at DESC);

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
      group_id TEXT REFERENCES accountability_groups(id) ON DELETE CASCADE,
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
      validated_by TEXT NOT NULL DEFAULT 'admin@ruptura.app',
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

    CREATE TABLE IF NOT EXISTS ai_care_log (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      trigger_type TEXT NOT NULL,
      event_key TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'fallback',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_ai_care_log_user_event
      ON ai_care_log(user_id, event_key, created_at DESC);

    CREATE TABLE IF NOT EXISTS ai_pregenerated_queue (
      cache_key TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      trigger_type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      angry_phrase TEXT,
      source TEXT NOT NULL DEFAULT 'gemini',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_ai_pregen_created
      ON ai_pregenerated_queue(created_at DESC);

    CREATE TABLE IF NOT EXISTS weekly_league_members (
      id TEXT PRIMARY KEY,
      week_key TEXT NOT NULL,
      tier TEXT NOT NULL DEFAULT 'bronze',
      bucket_index INTEGER NOT NULL DEFAULT 0,
      user_id TEXT NOT NULL,
      weekly_xp INTEGER NOT NULL DEFAULT 0,
      promoted INTEGER NOT NULL DEFAULT 0,
      relegated INTEGER NOT NULL DEFAULT 0,
      reward_claimed INTEGER NOT NULL DEFAULT 0,
      joined_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      UNIQUE(week_key, user_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_weekly_league_bucket
      ON weekly_league_members(week_key, tier, bucket_index, weekly_xp DESC);

    CREATE INDEX IF NOT EXISTS idx_weekly_league_user
      ON weekly_league_members(user_id, week_key DESC);

    CREATE TABLE IF NOT EXISTS morning_pacts (
      id TEXT PRIMARY KEY,
      invite_code TEXT NOT NULL UNIQUE,
      creator_id TEXT NOT NULL,
      partner_id TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      duo_streak INTEGER NOT NULL DEFAULT 0,
      best_duo_streak INTEGER NOT NULL DEFAULT 0,
      last_both_completed_date TEXT,
      last_nudge_by TEXT,
      last_nudge_date TEXT,
      milestone_7_claimed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (partner_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_morning_pacts_creator
      ON morning_pacts(creator_id, status);

    CREATE INDEX IF NOT EXISTS idx_morning_pacts_partner
      ON morning_pacts(partner_id, status);
  `);

  // Migração idempotente para bancos SQLite legados sem community_challenges.group_id
  const challengeCols = (
    db.prepare('PRAGMA table_info(community_challenges)').all() as Array<{ name: string }>
  ).map((c) => c.name);
  if (!challengeCols.includes('group_id')) {
    db.exec('ALTER TABLE community_challenges ADD COLUMN group_id TEXT REFERENCES accountability_groups(id) ON DELETE CASCADE;');
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_community_challenges_group_id ON community_challenges(group_id);');

  // Migração idempotente Fase 5: routine_scope, task_format, YouTube e lembretes por tarefa
  const taskCols = new Set(
    (db.prepare('PRAGMA table_info(morning_tasks)').all() as Array<{ name: string }>).map((c) => c.name)
  );
  if (!taskCols.has('routine_scope')) {
    db.exec("ALTER TABLE morning_tasks ADD COLUMN routine_scope TEXT NOT NULL DEFAULT 'morning';");
  }
  if (!taskCols.has('task_format')) {
    db.exec("ALTER TABLE morning_tasks ADD COLUMN task_format TEXT NOT NULL DEFAULT 'standard';");
  }
  if (!taskCols.has('youtube_url')) {
    db.exec("ALTER TABLE morning_tasks ADD COLUMN youtube_url TEXT NOT NULL DEFAULT '';");
  }
  if (!taskCols.has('youtube_video_id')) {
    db.exec("ALTER TABLE morning_tasks ADD COLUMN youtube_video_id TEXT NOT NULL DEFAULT '';");
  }
  if (!taskCols.has('reminder_enabled')) {
    db.exec('ALTER TABLE morning_tasks ADD COLUMN reminder_enabled INTEGER NOT NULL DEFAULT 0;');
  }
  if (!taskCols.has('reminder_time')) {
    db.exec("ALTER TABLE morning_tasks ADD COLUMN reminder_time TEXT NOT NULL DEFAULT '';");
  }
  db.exec(
    'CREATE INDEX IF NOT EXISTS idx_tasks_user_scope_sort ON morning_tasks(user_id, routine_scope, active, sort_order);'
  );

  ensureSeedGenderAndUuidConsistency();
  seedCommunityIfEmpty();
  seedSocialChallengesIfEmpty();
}

function ensureSeedGenderAndUuidConsistency(): void {
  // Garante coluna token_version em users (revogação de sessões em troca/reset de senha)
  try {
    const userCols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>;
    if (!userCols.some((c) => c.name === 'token_version')) {
      db.exec('ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0');
    }
  } catch {
    // ignore pragma/alter errors on fresh DB
  }

  // Garante coluna created_at em goals_level10 em bancos SQLite pré-existentes (trava anti-farm)
  try {
    const goalCols = db.prepare('PRAGMA table_info(goals_level10)').all() as Array<{ name: string }>;
    if (!goalCols.some((c) => c.name === 'created_at')) {
      db.exec("ALTER TABLE goals_level10 ADD COLUMN created_at TEXT NOT NULL DEFAULT ''");
    }
  } catch {
    // ignore pragma/alter errors on fresh DB
  }

  // Purge legacy fictional NPC/bot profiles and posts from pre-existing local SQLite databases
  const legacyFictionalUserIds = ['seed-marina', 'seed-rafael', 'seed-camila'];
  const purgeLegacyFictional = db.transaction(() => {
    for (const botId of legacyFictionalUserIds) {
      db.prepare('DELETE FROM post_likes WHERE user_id = ?').run(botId);
      db.prepare('DELETE FROM community_posts WHERE user_id = ?').run(botId);
      db.prepare('DELETE FROM group_members WHERE user_id = ?').run(botId);
      db.prepare('DELETE FROM challenge_participants WHERE user_id = ?').run(botId);
      db.prepare('DELETE FROM user_follows WHERE follower_id = ? OR following_id = ?').run(botId, botId);
      db.prepare('DELETE FROM user_medals WHERE user_id = ?').run(botId);
      db.prepare('DELETE FROM users WHERE id = ?').run(botId);
    }
    for (const postId of ['post-camila-33', 'post-marina-24', 'post-rafael-14']) {
      db.prepare('DELETE FROM post_likes WHERE post_id = ?').run(postId);
      db.prepare('DELETE FROM community_posts WHERE id = ?').run(postId);
    }
  });
  purgeLegacyFictional();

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
    'reading_insights',
    'morning_checkin_json',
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
  if (!groupCols.has('visibility')) {
    db.exec("ALTER TABLE accountability_groups ADD COLUMN visibility TEXT NOT NULL DEFAULT 'open'");
  }
  if (!groupCols.has('invite_code')) {
    db.exec('ALTER TABLE accountability_groups ADD COLUMN invite_code TEXT');
  }
  db.exec(
    'CREATE UNIQUE INDEX IF NOT EXISTS idx_accountability_groups_invite_code ON accountability_groups(UPPER(invite_code)) WHERE invite_code IS NOT NULL'
  );

  const challengeCols = new Set(
    (db.prepare('PRAGMA table_info(community_challenges)').all() as Array<{ name: string }>).map(
      (c) => c.name
    )
  );
  if (!challengeCols.has('group_id')) {
    db.exec(
      'ALTER TABLE community_challenges ADD COLUMN group_id TEXT REFERENCES accountability_groups(id) ON DELETE CASCADE'
    );
  }
  db.exec('CREATE INDEX IF NOT EXISTS idx_community_challenges_group_id ON community_challenges(group_id)');

  // Ensure open starter groups exist even on migrated databases without touching user-created groups
  const openStarterGroups = [
    {
      id: '00000000-0000-4000-a000-000000000001',
      name: 'Clube das 5h · Foco & Carreira',
      focusArea: 'CARREIRA',
      description:
        'Parceiros de evolução comprometidos com o Protocolo de Ativação (Mente e Corpo) entre 05:00 e 06:30 antes de abrir e-mails.',
      wakeUpWindow: '05:00 - 06:30',
    },
    {
      id: '00000000-0000-4000-a000-000000000002',
      name: 'Jornada 30 Dias · Alta Performance',
      focusArea: 'SAUDE',
      description:
        'Apoio mútuo para atravessar as 3 fases (Ruptura de Inércia, Tração Neural e Identidade Consolidada) sem falhar dois dias seguidos.',
      wakeUpWindow: '05:30 - 07:30',
    },
    {
      id: '00000000-0000-4000-a000-000000000003',
      name: 'Leitores & Ritual Express (6 Min)',
      focusArea: 'MENTALIDADE',
      description:
        'Para profissionais com rotinas intensas que mantêm consistência inabalável de leitura e diário estruturado.',
      wakeUpWindow: '06:00 - 08:00',
    },
  ];
  for (const g of openStarterGroups) {
    db.prepare(
      "INSERT OR IGNORE INTO accountability_groups (id, name, focus_area, description, wake_up_window, visibility) VALUES (?, ?, ?, ?, ?, 'open')"
    ).run(g.id, g.name, g.focusArea, g.description, g.wakeUpWindow);
  }

  // Purga eventual conta demo legada (seed-demo) em bancos SQLite pré-existentes
  deleteUserAccountLocal('seed-demo');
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
      title: 'Esquadrão 30 Dias de Ruptura',
      description: 'Somar 30 dias de ofensiva coletiva concluindo o Protocolo de Ativação antes das 07h.',
      challengeType: 'streak_squad',
      lifeArea: 'SAUDE',
      targetValue: 30,
      metricLabel: 'dias de ofensiva',
      targetDate: targetDateIso,
    },
    {
      id: '00000000-0000-4000-b000-000000000002',
      title: 'Meta Coletiva de Ápice · 500 Páginas',
      description: 'Ler 10+ páginas por manhã em equipe para acelerar nossa evolução intelectual.',
      challengeType: 'reading_sprint',
      lifeArea: 'MENTALIDADE',
      targetValue: 500,
      metricLabel: 'páginas lidas',
      targetDate: targetDateIso,
    },
    {
      id: '00000000-0000-4000-b000-000000000003',
      title: 'Pacto Ignição Máxima · IDA 6 em Dupla/Grupo',
      description: 'Acumular 50 despertares com protocolo completo entre os parceiros da meta.',
      challengeType: 'shared_goal',
      lifeArea: 'CARREIRA',
      targetValue: 50,
      metricLabel: 'manhãs com ignição total',
      targetDate: targetDateIso,
    },
  ];

  const tx = db.transaction(() => {
    for (const ch of initialChallenges) {
      db.prepare(`
        INSERT OR IGNORE INTO community_challenges (id, creator_id, group_id, title, description, challenge_type, life_area, target_value, metric_label, target_date, created_at)
        VALUES (?, NULL, NULL, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(ch.id, ch.title, ch.description, ch.challengeType, ch.lifeArea, ch.targetValue, ch.metricLabel, ch.targetDate, nowIso);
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
  // Conta demo eliminada por política de segurança/produção; manter apenas grupos comunitários oficiais.
  // Seed Accountability Groups (deterministic UUIDs matching supabase/schema.sql)
  const groups = [
    {
      id: '00000000-0000-4000-a000-000000000001',
      name: 'Clube das 5h · Foco & Carreira',
      focusArea: 'CARREIRA',
      description:
        'Parceiros de evolução comprometidos com o Protocolo de Ativação (Mente e Corpo) entre 05:00 e 06:30 antes de abrir e-mails.',
      wakeUpWindow: '05:00 - 06:30',
    },
    {
      id: '00000000-0000-4000-a000-000000000002',
      name: 'Jornada 30 Dias · Alta Performance',
      focusArea: 'SAUDE',
      description:
        'Apoio mútuo para atravessar as 3 fases (Ruptura de Inércia, Tração Neural e Identidade Consolidada) sem falhar dois dias seguidos.',
      wakeUpWindow: '05:30 - 07:30',
    },
    {
      id: '00000000-0000-4000-a000-000000000003',
      name: 'Leitores & Ritual Express (6 Min)',
      focusArea: 'MENTALIDADE',
      description:
        'Para profissionais com rotinas intensas que mantêm consistência inabalável de leitura e diário estruturado.',
      wakeUpWindow: '06:00 - 08:00',
    },
  ];
  for (const g of groups) {
    db.prepare(
      "INSERT OR IGNORE INTO accountability_groups (id, name, focus_area, description, wake_up_window, visibility) VALUES (?, ?, ?, ?, ?, 'open')"
    ).run(g.id, g.name, g.focusArea, g.description, g.wakeUpWindow);
  }
}

export function mapUserRow(row: Record<string, unknown>): UserProfile {
  const xp = Number(row.xp ?? 0);
  const streak = Number(row.streak ?? 0);
  const bestStreak = Number(row.best_streak ?? 0);
  const totalCompletedDays = Number(row.total_completed_days ?? 0);
  const rawPrefs = {
    ...DEFAULT_PREFERENCES,
    ...safeJsonParse<Partial<UserPreferences>>(row.preferences_json, {}),
  } as UserPreferences;
  const goldWallet = normalizeGoldWallet(rawPrefs.goldWallet, {
    xp,
    totalCompletedDays,
    streak,
    bestStreak,
  });
  const preferences: UserPreferences = {
    ...rawPrefs,
    goldWallet,
  };
  return {
    id: String(row.id),
    username: String(row.username),
    email: String(row.email),
    fullName: String(row.full_name),
    bio: String(row.bio ?? ''),
    xp,
    gold: goldWallet.balance,
    streak,
    bestStreak,
    totalCompletedDays,
    totalPagesRead: Number(row.total_pages_read ?? 0),
    totalJournalEntries: Number(row.total_journal_entries ?? 0),
    avatar: { ...DEFAULT_AVATAR, ...safeJsonParse<Partial<AvatarConfig>>(row.avatar_json, {}) },
    preferences,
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
    routineScope: r.routine_scope === 'daily' ? 'daily' : 'morning',
    taskFormat: (typeof r.task_format === 'string' && r.task_format ? r.task_format : 'standard') as MorningTask['taskFormat'],
    youtubeUrl: String(r.youtube_url ?? ''),
    youtubeVideoId: String(r.youtube_video_id ?? ''),
    reminderEnabled: Boolean(r.reminder_enabled),
    reminderTime: String(r.reminder_time ?? ''),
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
    readingInsights: String(r.reading_insights ?? ''),
    morningCheckIn: (() => {
      try {
        const raw = r.morning_checkin_json ? JSON.parse(String(r.morning_checkin_json)) : null;
        return raw && typeof raw === 'object' && Object.keys(raw).length > 0 ? raw : undefined;
      } catch {
        return undefined;
      }
    })(),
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
      readingInsights: String(r.reading_insights ?? ''),
      morningCheckIn: (() => {
        try {
          const raw = r.morning_checkin_json ? JSON.parse(String(r.morning_checkin_json)) : null;
          return raw && typeof raw === 'object' && Object.keys(raw).length > 0 ? raw : undefined;
        } catch {
          return undefined;
        }
      })(),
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
          book_title, reading_insights, morning_checkin_json, shared_to_feed, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
        j.readingInsights ?? '',
        j.morningCheckIn ? JSON.stringify(j.morningCheckIn) : '{}',
        j.sharedToFeed ? 1 : 0,
        j.updatedAt
      );
    }
  });
  tx();
}

function userVisibilityClause(viewerUserId?: string, alias = 'u'): string {
  return viewerUserId === 'seed-demo'
    ? `(${alias}.id NOT LIKE 'seed-%' OR ${alias}.id = 'seed-demo')`
    : `${alias}.id NOT LIKE 'seed-%'`;
}

export function generateGroupInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (let attempt = 0; attempt < 25; attempt += 1) {
    let code = '';
    for (let i = 0; i < 8; i += 1) {
      code += alphabet[crypto.randomInt(0, alphabet.length)];
    }
    const existing = db
      .prepare('SELECT id FROM accountability_groups WHERE UPPER(invite_code) = UPPER(?)')
      .get(code) as { id: string } | undefined;
    if (!existing) return code;
  }
  return crypto.randomUUID().slice(0, 8).toUpperCase();
}

export function getCommunityFeed(viewerUserId: string, limit = 40, before?: string): FeedPost[] {
  const safeLimit = Math.min(60, Math.max(1, limit));
  const visClause = userVisibilityClause(viewerUserId, 'u');
  const query = before
    ? `
      SELECT
        p.id, p.user_id, p.post_type, p.title, p.message, p.badge_label, p.created_at,
        u.full_name, u.username, u.avatar_json, u.xp, u.streak,
        (SELECT COUNT(*) FROM post_likes pl WHERE pl.post_id = p.id) as likes_count,
        (SELECT COUNT(*) FROM post_likes pl2 WHERE pl2.post_id = p.id AND pl2.user_id = ?) as liked_by_me
      FROM community_posts p
      JOIN users u ON u.id = p.user_id
      WHERE ${visClause} AND p.created_at < ?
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
      WHERE ${visClause}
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

export function getLeaderboard(
  limit = 10,
  viewerUserId?: string
): Array<{
  id: string;
  fullName: string;
  username: string;
  xp: number;
  level: number;
  streak: number;
  totalCompletedDays: number;
  avatar: AvatarConfig;
}> {
  const visClause = userVisibilityClause(viewerUserId, 'u');
  const rows = db
    .prepare(
      `SELECT u.id, u.full_name, u.username, u.xp, u.streak, u.total_completed_days, u.avatar_json
       FROM users u
       WHERE ${visClause}
       ORDER BY u.xp DESC
       LIMIT ?`
    )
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

function getGroupMembersDetailed(groupId: string, viewerUserId: string) {
  const visClause = userVisibilityClause(viewerUserId, 'u');
  return db
    .prepare(`
      SELECT
        u.id, u.full_name, u.username, u.bio, u.xp, u.streak, u.best_streak,
        u.total_completed_days, u.avatar_json, gm.joined_at
      FROM group_members gm
      JOIN users u ON u.id = gm.user_id
      WHERE gm.group_id = ? AND ${visClause}
      ORDER BY u.streak DESC, u.xp DESC
    `)
    .all(groupId) as Array<Record<string, unknown>>;
}

function buildAccountabilityGroupItem(
  g: Record<string, unknown>,
  viewerUserId: string
): { group: AccountabilityGroup; canView: boolean } {
  const groupId = String(g.id);
  const creatorId = g.creator_id ? String(g.creator_id) : null;
  const visibility: GroupVisibility =
    String(g.visibility || 'open') === 'private' ? 'private' : 'open';
  const members = getGroupMembersDetailed(groupId, viewerUserId);
  const joinedByMe = members.some((m) => String(m.id) === viewerUserId);
  const canView = visibility === 'open' || creatorId === viewerUserId || joinedByMe;
  const collectiveStreak = members.reduce((sum, m) => sum + Number(m.streak ?? 0), 0);

  return {
    canView,
    group: {
      id: groupId,
      creatorId,
      name: String(g.name),
      focusArea: String(g.focus_area),
      description: String(g.description),
      wakeUpWindow: String(g.wake_up_window),
      visibility,
      inviteCode:
        visibility === 'private' && (joinedByMe || creatorId === viewerUserId) && g.invite_code
          ? String(g.invite_code)
          : null,
      memberCount: members.length,
      collectiveStreak,
      joinedByMe,
      membersPreview: members.slice(0, 12).map((m) => ({
        id: String(m.id),
        fullName: String(m.full_name),
        username: String(m.username),
        streak: Number(m.streak ?? 0),
        avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(m.avatar_json || '{}')) },
      })),
    },
  };
}

export function getAccountabilityGroups(viewerUserId: string): AccountabilityGroup[] {
  const groupRows = db
    .prepare('SELECT * FROM accountability_groups ORDER BY rowid ASC')
    .all() as Array<Record<string, unknown>>;

  const visibleGroups: AccountabilityGroup[] = [];
  for (const g of groupRows) {
    const mapped = buildAccountabilityGroupItem(g, viewerUserId);
    if (mapped.canView) {
      visibleGroups.push(mapped.group);
    }
  }
  return visibleGroups;
}

export function canAccessAccountabilityGroup(
  groupId: string,
  viewerUserId: string
): {
  exists: boolean;
  visibility: GroupVisibility;
  creatorId: string | null;
  isMember: boolean;
  canView: boolean;
  inviteCode: string | null;
  name: string;
} {
  const row = db
    .prepare('SELECT id, creator_id, visibility, invite_code, name FROM accountability_groups WHERE id = ?')
    .get(groupId) as
    | { id: string; creator_id: string | null; visibility: string | null; invite_code: string | null; name: string }
    | undefined;
  if (!row) {
    return {
      exists: false,
      visibility: 'open',
      creatorId: null,
      isMember: false,
      canView: false,
      inviteCode: null,
      name: '',
    };
  }
  const membership = db
    .prepare('SELECT 1 as ok FROM group_members WHERE group_id = ? AND user_id = ?')
    .get(groupId, viewerUserId) as { ok: number } | undefined;
  const isMember = Boolean(membership);
  const visibility: GroupVisibility = row.visibility === 'private' ? 'private' : 'open';
  const creatorId = row.creator_id ?? null;
  return {
    exists: true,
    visibility,
    creatorId,
    isMember,
    canView: visibility === 'open' || creatorId === viewerUserId || isMember,
    inviteCode: row.invite_code ?? null,
    name: row.name,
  };
}

export function getGroupMessages(groupId: string, viewerUserId: string, limit = 60): GroupMessage[] {
  const safeLimit = Math.min(100, Math.max(1, limit));
  const visClause = userVisibilityClause(viewerUserId, 'u');
  const rows = db
    .prepare(`
      SELECT
        gm.id, gm.group_id, gm.user_id, gm.message_type, gm.content, gm.created_at,
        u.full_name, u.username, u.streak, u.avatar_json
      FROM group_messages gm
      JOIN users u ON u.id = gm.user_id
      WHERE gm.group_id = ? AND ${visClause}
      ORDER BY gm.created_at DESC
      LIMIT ?
    `)
    .all(groupId, safeLimit) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    groupId: String(r.group_id),
    userId: String(r.user_id),
    fullName: String(r.full_name),
    username: String(r.username),
    streak: Number(r.streak ?? 0),
    avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(r.avatar_json || '{}')) },
    messageType: (String(r.message_type || 'checkin') as GroupMessageType),
    content: String(r.content),
    createdAt: String(r.created_at),
  }));
}

export function getGroupBoard(groupId: string, viewerUserId: string): GroupBoardData | null {
  const row = db
    .prepare('SELECT * FROM accountability_groups WHERE id = ?')
    .get(groupId) as Record<string, unknown> | undefined;
  if (!row) return null;

  const built = buildAccountabilityGroupItem(row, viewerUserId);
  if (!built.canView) return null;

  const detailedMembers = getGroupMembersDetailed(groupId, viewerUserId).map((m) => ({
    userId: String(m.id),
    fullName: String(m.full_name),
    username: String(m.username),
    bio: String(m.bio ?? ''),
    xp: Number(m.xp ?? 0),
    level: computeLevelFromXp(Number(m.xp ?? 0)).level,
    streak: Number(m.streak ?? 0),
    bestStreak: Number(m.best_streak ?? 0),
    totalCompletedDays: Number(m.total_completed_days ?? 0),
    joinedAt: String(m.joined_at || new Date().toISOString()),
    avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(m.avatar_json || '{}')) },
  }));

  return {
    group: built.group,
    members: detailedMembers,
    messages: getGroupMessages(groupId, viewerUserId, 60),
    challenges: getCommunityChallenges(viewerUserId, groupId),
  };
}

export function joinAccountabilityGroupByCode(
  userId: string,
  inviteCode: string
): {
  status: 'not_found' | 'already_member' | 'joined';
  groupId?: string;
  groupName?: string;
  creatorId?: string | null;
  joinedAt?: string;
} {
  const normalized = inviteCode.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!normalized) return { status: 'not_found' };

  const groupRow = db
    .prepare('SELECT id, name, creator_id FROM accountability_groups WHERE UPPER(invite_code) = ?')
    .get(normalized) as { id: string; name: string; creator_id: string | null } | undefined;
  if (!groupRow) return { status: 'not_found' };

  const existing = db
    .prepare('SELECT 1 as ok FROM group_members WHERE group_id = ? AND user_id = ?')
    .get(groupRow.id, userId) as { ok: number } | undefined;
  if (existing) {
    return {
      status: 'already_member',
      groupId: groupRow.id,
      groupName: groupRow.name,
      creatorId: groupRow.creator_id,
    };
  }

  const joinedAt = new Date().toISOString();
  db.prepare('INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').run(
    groupRow.id,
    userId,
    joinedAt
  );
  return {
    status: 'joined',
    groupId: groupRow.id,
    groupName: groupRow.name,
    creatorId: groupRow.creator_id,
    joinedAt,
  };
}

export function insertGroupMessage(params: {
  id: string;
  groupId: string;
  userId: string;
  messageType: GroupMessageType;
  content: string;
  createdAt: string;
}): GroupMessage | null {
  db.prepare(
    'INSERT INTO group_messages (id, group_id, user_id, message_type, content, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(params.id, params.groupId, params.userId, params.messageType, params.content, params.createdAt);

  const userRow = db
    .prepare('SELECT full_name, username, streak, avatar_json FROM users WHERE id = ?')
    .get(params.userId) as
    | { full_name: string; username: string; streak: number; avatar_json: string }
    | undefined;
  if (!userRow) return null;

  return {
    id: params.id,
    groupId: params.groupId,
    userId: params.userId,
    fullName: String(userRow.full_name),
    username: String(userRow.username),
    streak: Number(userRow.streak ?? 0),
    avatar: { ...DEFAULT_AVATAR, ...JSON.parse(String(userRow.avatar_json || '{}')) },
    messageType: params.messageType,
    content: params.content,
    createdAt: params.createdAt,
  };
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
  const visClause = userVisibilityClause(viewerUserId, 'u');

  const rows = db
    .prepare(
      `SELECT u.id, u.full_name, u.username, u.bio, u.xp, u.streak, u.total_completed_days, u.avatar_json
       FROM users u
       WHERE u.id != ? AND ${visClause}
       ORDER BY u.xp DESC
       LIMIT 40`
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
  const visClause = userVisibilityClause(viewerUserId, 'u');
  const placeholders = cleanEmails.map(() => '?').join(',');
  const rows = db
    .prepare(
      `SELECT u.id, u.email, u.full_name, u.username, u.bio, u.xp, u.streak, u.total_completed_days, u.avatar_json
       FROM users u
       WHERE u.id != ? AND ${visClause} AND LOWER(u.email) IN (${placeholders})
       ORDER BY u.xp DESC`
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

export function getCommunityChallenges(
  viewerUserId: string,
  groupIdFilter?: string
): CommunityChallenge[] {
  const visClause = userVisibilityClause(viewerUserId, 'u');
  const myGroupIds = new Set(
    (
      db
        .prepare('SELECT group_id FROM group_members WHERE user_id = ?')
        .all(viewerUserId) as Array<{ group_id: string }>
    ).map((r) => String(r.group_id))
  );

  const challengeRows = (
    groupIdFilter
      ? db
          .prepare(`
            SELECT ch.*, ag.name as group_name, ag.visibility as group_visibility, ag.creator_id as group_creator_id
            FROM community_challenges ch
            LEFT JOIN accountability_groups ag ON ag.id = ch.group_id
            WHERE ch.group_id = ?
            ORDER BY ch.created_at DESC, ch.rowid ASC
          `)
          .all(groupIdFilter)
      : db
          .prepare(`
            SELECT ch.*, ag.name as group_name, ag.visibility as group_visibility, ag.creator_id as group_creator_id
            FROM community_challenges ch
            LEFT JOIN accountability_groups ag ON ag.id = ch.group_id
            ORDER BY ch.created_at DESC, ch.rowid ASC
          `)
          .all()
  ) as Array<Record<string, unknown>>;

  return challengeRows
    .filter((ch) => {
      const gid = ch.group_id ? String(ch.group_id) : null;
      if (!gid) return true;
      const groupVisibility = String(ch.group_visibility || 'open');
      if (groupVisibility !== 'private') return true;
      const groupCreatorId = ch.group_creator_id ? String(ch.group_creator_id) : null;
      return groupCreatorId === viewerUserId || myGroupIds.has(gid);
    })
    .map((ch) => {
      const challengeId = String(ch.id);
      const challengeType = (ch.challenge_type as ChallengeType) || 'shared_goal';
      const targetValue = Math.max(1, Number(ch.target_value ?? 30));

      const partRows = db
        .prepare(`
          SELECT cp.user_id, cp.contribution_value, u.full_name, u.username, u.streak, u.avatar_json
          FROM challenge_participants cp
          JOIN users u ON u.id = cp.user_id
          WHERE cp.challenge_id = ? AND ${visClause}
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
        groupId: ch.group_id ? String(ch.group_id) : null,
        groupName: ch.group_name ? String(ch.group_name) : null,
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
  if (targetUserId.startsWith('seed-') && viewerUserId !== targetUserId) {
    return null;
  }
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

  // Privacidade granular (opt-in): só expõe no perfil público o que o usuário explicitamente marcou como público
  const care = normalizeCareProfile(user.preferences.careProfile);
  const publicBirthday = care.showBirthdayPublic && care.userBirthday ? care.userBirthday : null;
  const cityParts = [care.city, care.region].filter((s) => Boolean(s && s.trim()));
  const publicCity = care.showCityPublic && cityParts.length > 0 ? cityParts.join(' · ') : null;
  const publicLovedOnes = care.lovedOnes
    .filter((lo) => Boolean(lo.isPublic))
    .map((lo) => ({
      id: lo.id,
      name: lo.name,
      nickname: lo.nickname && lo.nickname !== lo.name ? lo.nickname : undefined,
      relationship: lo.relationship,
      birthday: lo.birthday || undefined,
    }));

  // Apenas grupos PÚBLICOS ('open') — grupos privados NUNCA aparecem no perfil público
  const publicGroups =
    care.showPublicGroups !== false
      ? (
          db
            .prepare(`
              SELECT
                ag.id,
                ag.name,
                ag.focus_area,
                (SELECT COUNT(*) FROM group_members gm2 WHERE gm2.group_id = ag.id) as members_count
              FROM group_members gm
              JOIN accountability_groups ag ON ag.id = gm.group_id
              WHERE gm.user_id = ? AND COALESCE(ag.visibility, 'open') = 'open'
              ORDER BY members_count DESC, ag.name ASC
              LIMIT 12
            `)
            .all(targetUserId) as Array<{
            id: string;
            name: string;
            focus_area: string;
            members_count: number;
          }>
        ).map((g) => ({
          id: String(g.id),
          name: String(g.name),
          focusArea: (g.focus_area as LifeArea) || 'MENTALIDADE',
          membersCount: Number(g.members_count ?? 1),
        }))
      : [];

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
    sharedStreakWithMe: Math.min(user.streak, Number(viewerRow?.streak ?? 0)),
    publicBirthday,
    publicCity,
    publicLovedOnes,
    publicGroups,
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
    .prepare('SELECT password_hash, preferences_json FROM users WHERE id = ?')
    .get(hydrated.uid) as { password_hash: string; preferences_json?: string } | undefined;

  const passHash =
    typeof rawPassword === 'string' && rawPassword.length > 0
      ? hashPassword(rawPassword)
      : existingRow?.password_hash || SUPABASE_MANAGED_PASSWORD_SENTINEL;

  const localPrefs = existingRow?.preferences_json
    ? (JSON.parse(String(existingRow.preferences_json || '{}')) as Partial<UserPreferences>)
    : undefined;
  const mergedPreferences: UserPreferences = {
    ...hydrated.preferences,
    goldWallet: mergeGoldWallets(
      localPrefs?.goldWallet,
      hydrated.preferences.goldWallet,
      {
        xp: hydrated.xp,
        totalCompletedDays: hydrated.totalCompletedDays,
        streak: hydrated.streak,
        bestStreak: hydrated.bestStreak,
      }
    ),
  };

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
      JSON.stringify(mergedPreferences),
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
      const existingGoal = db
        .prepare('SELECT created_at FROM goals_level10 WHERE id = ?')
        .get(g.id) as { created_at?: string } | undefined;
      const preservedCreatedAt = g.createdAt || existingGoal?.created_at || '';
      db.prepare(`
        INSERT OR REPLACE INTO goals_level10 (id, user_id, title, life_area, current_score, target_score, deep_why, identity_commitment, committed_action, frequency_label, target_date, progress_pct, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
        g.status,
        preservedCreatedAt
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
      const safeGoalId = t.goalId && goalIds.has(t.goalId) ? t.goalId : null;
      db.prepare(`
        INSERT OR REPLACE INTO morning_tasks (
          id, user_id, goal_id, title, description, saver_type, fiee, life_area,
          duration_minutes, six_min_duration_seconds, scheduled_time, priority,
          target_metric_label, target_metric_value, days_of_week_json, subtasks_json,
          sort_order, is_default_book_task, active,
          routine_scope, task_format, youtube_url, youtube_video_id, reminder_enabled, reminder_time
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        t.id,
        hydrated.uid,
        safeGoalId,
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
        t.active ? 1 : 0,
        t.routineScope === 'daily' ? 'daily' : 'morning',
        t.taskFormat || 'standard',
        t.youtubeUrl || '',
        t.youtubeVideoId || '',
        t.reminderEnabled ? 1 : 0,
        t.reminderTime || ''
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
          book_title, reading_insights, morning_checkin_json, shared_to_feed, updated_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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
        j.readingInsights ?? '',
        j.morningCheckIn ? JSON.stringify(j.morningCheckIn) : '{}',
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
      const grpExists = db.prepare('SELECT id FROM accountability_groups WHERE id = ?').get(gid);
      if (!grpExists) continue;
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
        // Evita conflito duplo de PK (id) vs UNIQUE(endpoint)
        db.prepare('DELETE FROM push_subscriptions WHERE id = ? OR endpoint = ?').run(
          ps.id,
          ps.endpoint
        );
        db.prepare(`
          INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, timezone_offset_minutes, last_sent_date, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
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
  const existingRow = db
    .prepare('SELECT preferences_json FROM users WHERE id = ?')
    .get(p.id) as { preferences_json?: string } | undefined;
  const localPrefs = existingRow?.preferences_json
    ? (JSON.parse(String(existingRow.preferences_json || '{}')) as Partial<UserPreferences>)
    : undefined;
  const mergedPreferences: UserPreferences = {
    ...p.preferences,
    goldWallet: mergeGoldWallets(
      localPrefs?.goldWallet,
      p.preferences.goldWallet,
      {
        xp: p.xp,
        totalCompletedDays: p.totalCompletedDays,
        streak: p.streak,
        bestStreak: p.bestStreak,
      }
    ),
  };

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
    JSON.stringify(mergedPreferences),
    p.createdAt
  );
}

export function mergeCommunitySnapshotIntoSqlite(snapshot: CommunitySupabaseSnapshot): void {
  const tx = db.transaction(() => {
    const loadedProfileIds = new Set<string>();
    for (const p of snapshot.profiles) {
      upsertCommunityProfileRow(p);
      loadedProfileIds.add(p.id);
    }

    const loadedGroupIds = new Set<string>(
      (db.prepare('SELECT id FROM accountability_groups').all() as Array<{ id: string }>).map((r) => r.id)
    );
    for (const g of snapshot.groups) {
      const validCreator = g.creatorId && loadedProfileIds.has(g.creatorId) ? g.creatorId : null;
      db.prepare(`
        INSERT INTO accountability_groups (id, creator_id, name, focus_area, description, wake_up_window, visibility, invite_code)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          creator_id = excluded.creator_id,
          name = excluded.name,
          focus_area = excluded.focus_area,
          description = excluded.description,
          wake_up_window = excluded.wake_up_window,
          visibility = excluded.visibility,
          invite_code = excluded.invite_code
      `).run(
        g.id,
        validCreator,
        g.name,
        g.focusArea,
        g.description,
        g.wakeUpWindow,
        g.visibility ?? 'open',
        g.inviteCode ?? null
      );
      loadedGroupIds.add(g.id);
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
      if (loadedProfileIds.has(m.userId) && loadedGroupIds.has(m.groupId)) {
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
    const loadedChallengeIds = new Set<string>(
      (db.prepare('SELECT id FROM community_challenges').all() as Array<{ id: string }>).map((r) => r.id)
    );
    if (Array.isArray(snapshot.challenges)) {
      for (const ch of snapshot.challenges) {
        const validCreator = ch.creatorId && loadedProfileIds.has(ch.creatorId) ? ch.creatorId : null;
        const validGroupId = ch.groupId && loadedGroupIds.has(ch.groupId) ? ch.groupId : null;
        db.prepare(`
          INSERT INTO community_challenges (id, creator_id, group_id, title, description, challenge_type, life_area, target_value, metric_label, target_date, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            creator_id = excluded.creator_id,
            group_id = excluded.group_id,
            title = excluded.title,
            description = excluded.description,
            challenge_type = excluded.challenge_type,
            life_area = excluded.life_area,
            target_value = excluded.target_value,
            metric_label = excluded.metric_label,
            target_date = excluded.target_date
        `).run(
          ch.id,
          validCreator,
          validGroupId,
          ch.title,
          ch.description,
          ch.challengeType,
          ch.lifeArea,
          ch.targetValue,
          ch.metricLabel,
          ch.targetDate,
          ch.createdAt
        );
        loadedChallengeIds.add(ch.id);
      }
    }

    if (Array.isArray(snapshot.groupMessages)) {
      for (const gm of snapshot.groupMessages) {
        if (loadedProfileIds.has(gm.userId) && loadedGroupIds.has(gm.groupId)) {
          db.prepare(`
            INSERT OR REPLACE INTO group_messages (id, group_id, user_id, message_type, content, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
          `).run(gm.id, gm.groupId, gm.userId, gm.messageType, gm.content, gm.createdAt);
        }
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
        if (loadedProfileIds.has(cp.userId) && loadedChallengeIds.has(cp.challengeId)) {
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

    if (Array.isArray(snapshot.aiCareLogs)) {
      for (const cl of snapshot.aiCareLogs) {
        db.prepare(`
          INSERT OR IGNORE INTO ai_care_log (id, user_id, trigger_type, event_key, title, body, source, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          cl.id,
          cl.userId,
          cl.triggerType,
          cl.eventKey,
          cl.title,
          cl.body,
          cl.source,
          cl.createdAt
        );
      }
    }

    if (Array.isArray(snapshot.aiPregeneratedQueue)) {
      for (const pq of snapshot.aiPregeneratedQueue) {
        db.prepare(`
          INSERT OR REPLACE INTO ai_pregenerated_queue (cache_key, user_id, trigger_type, title, body, angry_phrase, source, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          pq.cacheKey,
          pq.userId,
          pq.triggerType,
          pq.title,
          pq.body,
          pq.angryPhrase,
          pq.source,
          pq.createdAt
        );
      }
    }

    // Reconcile push_subscriptions for fetched Supabase users so background scheduler survives stateless restarts
    if (Array.isArray(snapshot.pushSubscriptions)) {
      for (const ps of snapshot.pushSubscriptions) {
        if (loadedProfileIds.has(ps.userId)) {
          const existingPush = db
            .prepare('SELECT last_sent_date FROM push_subscriptions WHERE id = ? OR endpoint = ? LIMIT 1')
            .get(ps.id, ps.endpoint) as { last_sent_date?: string | null } | undefined;
          const preservedLastSent = ps.lastSentDate ?? existingPush?.last_sent_date ?? null;
          db.prepare('DELETE FROM push_subscriptions WHERE id = ? OR endpoint = ?').run(ps.id, ps.endpoint);
          db.prepare(`
            INSERT INTO push_subscriptions (id, user_id, endpoint, p256dh, auth, timezone_offset_minutes, last_sent_date, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            ps.id,
            ps.userId,
            ps.endpoint,
            ps.p256dh,
            ps.auth,
            ps.timezoneOffsetMinutes,
            preservedLastSent,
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
        INSERT INTO community_posts (id, user_id, post_type, title, message, badge_label, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          post_type = excluded.post_type,
          title = excluded.title,
          message = excluded.message,
          badge_label = excluded.badge_label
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
        INSERT INTO community_posts (id, user_id, post_type, title, message, badge_label, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          post_type = excluded.post_type,
          title = excluded.title,
          message = excluded.message,
          badge_label = excluded.badge_label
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

export function mergePagedCommunityPostsIntoSqlite(page: {
  profiles: CommunitySupabaseSnapshot['profiles'];
  posts: CommunitySupabaseSnapshot['posts'];
  likes: CommunitySupabaseSnapshot['likes'];
}): void {
  const tx = db.transaction(() => {
    for (const p of page.profiles) {
      upsertCommunityProfileRow(p);
    }
    for (const post of page.posts) {
      const authorExists = db.prepare('SELECT id FROM users WHERE id = ?').get(post.userId);
      if (!authorExists) continue;
      db.prepare(`
        INSERT INTO community_posts (id, user_id, post_type, title, message, badge_label, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          post_type = excluded.post_type,
          title = excluded.title,
          message = excluded.message,
          badge_label = excluded.badge_label
      `).run(post.id, post.userId, post.postType, post.title, post.message, post.badgeLabel, post.createdAt);
    }
    for (const like of page.likes) {
      const authorExists = db.prepare('SELECT id FROM users WHERE id = ?').get(like.userId);
      if (!authorExists) continue;
      db.prepare(
        'INSERT OR IGNORE INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)'
      ).run(like.postId, like.userId, like.createdAt);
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
      ORDER BY ps.updated_at DESC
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

export function hasCareNotificationSentRecently(
  userId: string,
  eventKey: string,
  withinMinutes: number
): boolean {
  const cutoffIso = new Date(Date.now() - withinMinutes * 60_000).toISOString();
  const row = db
    .prepare(
      'SELECT id FROM ai_care_log WHERE user_id = ? AND event_key = ? AND created_at >= ? LIMIT 1'
    )
    .get(userId, eventKey, cutoffIso);
  return Boolean(row);
}

export function getLastCareNotificationIso(userId: string, triggerTypes: string[]): string | null {
  if (triggerTypes.length === 0) return null;
  const placeholders = triggerTypes.map(() => '?').join(', ');
  const row = db
    .prepare(
      `SELECT created_at FROM ai_care_log WHERE user_id = ? AND trigger_type IN (${placeholders}) ORDER BY created_at DESC LIMIT 1`
    )
    .get(userId, ...triggerTypes) as { created_at: string } | undefined;
  return row?.created_at ?? null;
}

export function recordCareNotificationLog(params: {
  userId: string;
  triggerType: string;
  eventKey: string;
  title: string;
  body: string;
  source: string;
}): { id: string; createdAt: string } {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  db.prepare(
    'INSERT INTO ai_care_log (id, user_id, trigger_type, event_key, title, body, source, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(
    id,
    params.userId,
    params.triggerType,
    params.eventKey,
    params.title,
    params.body,
    params.source,
    createdAt
  );
  return { id, createdAt };
}

export function pruneOldCareNotificationLogs(daysToKeep = 30): void {
  const cutoffIso = new Date(Date.now() - daysToKeep * 24 * 60 * 60_000).toISOString();
  db.prepare('DELETE FROM ai_care_log WHERE created_at < ?').run(cutoffIso);
}

export interface PregeneratedAiMessage {
  cacheKey: string;
  userId: string;
  triggerType: string;
  title: string;
  body: string;
  angryPhrase?: string;
  source: 'gemini' | 'fallback';
  createdAt: string;
}

export function getPregeneratedAiMessage(cacheKey: string): PregeneratedAiMessage | null {
  const row = db
    .prepare('SELECT * FROM ai_pregenerated_queue WHERE cache_key = ?')
    .get(cacheKey) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    cacheKey: String(row.cache_key),
    userId: String(row.user_id),
    triggerType: String(row.trigger_type),
    title: String(row.title),
    body: String(row.body),
    angryPhrase: row.angry_phrase ? String(row.angry_phrase) : undefined,
    source: String(row.source) === 'gemini' ? 'gemini' : 'fallback',
    createdAt: String(row.created_at),
  };
}

export function savePregeneratedAiMessage(params: {
  cacheKey: string;
  userId: string;
  triggerType: string;
  title: string;
  body: string;
  angryPhrase?: string;
  source: 'gemini' | 'fallback';
}): void {
  db.prepare(`
    INSERT OR REPLACE INTO ai_pregenerated_queue (cache_key, user_id, trigger_type, title, body, angry_phrase, source, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    params.cacheKey,
    params.userId,
    params.triggerType,
    params.title,
    params.body,
    params.angryPhrase ?? null,
    params.source,
    new Date().toISOString()
  );
}

export function pruneOldPregeneratedAiMessages(daysToKeep = 2): void {
  const cutoffIso = new Date(Date.now() - daysToKeep * 24 * 60 * 60_000).toISOString();
  db.prepare('DELETE FROM ai_pregenerated_queue WHERE created_at < ?').run(cutoffIso);
}

export function getUserRecentJournalsForAi(
  userId: string,
  limit = 3
): Array<{
  date: string;
  dominantFeeling: string;
  moodScore: number;
  energyScore: number;
  gratitude: string;
  privateDiaryText: string;
}> {
  const rows = db
    .prepare(
      'SELECT entry_date, dominant_feeling, mood_score, energy_score, gratitude, private_diary_text FROM journal_entries WHERE user_id = ? ORDER BY entry_date DESC LIMIT ?'
    )
    .all(userId, limit) as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    date: String(r.entry_date || ''),
    dominantFeeling: String(r.dominant_feeling || ''),
    moodScore: Number(r.mood_score ?? 7),
    energyScore: Number(r.energy_score ?? 7),
    gratitude: String(r.gratitude || ''),
    privateDiaryText: String(r.private_diary_text || ''),
  }));
}

export function touchUserLastActive(userId: string): { lastActiveAt: string; preferences: UserPreferences } | null {
  const row = db
    .prepare('SELECT xp, streak, best_streak, total_completed_days, preferences_json FROM users WHERE id = ?')
    .get(userId) as
    | { xp?: number; streak?: number; best_streak?: number; total_completed_days?: number; preferences_json?: string }
    | undefined;
  if (!row) return null;
  const nowIso = new Date().toISOString();
  try {
    const parsed = JSON.parse(String(row.preferences_json || '{}')) as UserPreferences;
    const nextPrefs: UserPreferences = {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      goldWallet: normalizeGoldWallet(parsed.goldWallet, {
        xp: Number(row.xp ?? 0),
        totalCompletedDays: Number(row.total_completed_days ?? 0),
        streak: Number(row.streak ?? 0),
        bestStreak: Number(row.best_streak ?? 0),
      }),
      careProfile: {
        ...(DEFAULT_PREFERENCES.careProfile!),
        ...(parsed.careProfile || {}),
        lastActiveAt: nowIso,
      },
    };
    db.prepare('UPDATE users SET preferences_json = ? WHERE id = ?').run(
      JSON.stringify(nextPrefs),
      userId
    );
    return { lastActiveAt: nowIso, preferences: nextPrefs };
  } catch {
    return null;
  }
}

export function grantAlarmAntiSabotageXp(userId: string, xpGain = 15): { xp: number } | null {
  const row = db.prepare('SELECT xp FROM users WHERE id = ?').get(userId) as { xp: number } | undefined;
  if (!row) return null;
  const nextXp = Number(row.xp || 0) + xpGain;
  db.prepare('UPDATE users SET xp = ? WHERE id = ?').run(nextXp, userId);
  return { xp: nextXp };
}

export function getAllUsersForCareScheduler(): Array<{
  userId: string;
  fullName: string;
  streak: number;
  createdAt: string;
  preferences: UserPreferences;
}> {
  const rows = db
    .prepare('SELECT id, full_name, streak, created_at, preferences_json FROM users')
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    userId: String(r.id),
    fullName: String(r.full_name || 'Praticante'),
    streak: Number(r.streak ?? 0),
    createdAt: String(r.created_at || new Date().toISOString()),
    preferences: {
      ...DEFAULT_PREFERENCES,
      ...JSON.parse(String(r.preferences_json || '{}')),
    },
  }));
}

export function exportUserArchive(userId: string): Record<string, unknown> | null {
  const ws = getUserWorkspace(userId);
  if (!ws) return null;
  const allRange = getUserHistoryRange(userId, '1970-01-01', '2999-12-31');
  return {
    exportedAt: new Date().toISOString(),
    service: 'Ruptura — Ritual Matinal, Hábitos & Performance',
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
  const tx = db.transaction(() => {
    db.prepare('DELETE FROM ai_care_log WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM ai_pregenerated_queue WHERE user_id = ?').run(userId);
    db.prepare('UPDATE system_logs SET user_id = NULL WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  });
  tx();
}

let systemLogInsertCounter = 0;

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

    // Keep circular buffer of most recent 1500 logs in SQLite (pruned every 100 writes to avoid WAL contention)
    systemLogInsertCounter += 1;
    if (systemLogInsertCounter % 100 === 0) {
      db.prepare(`
        DELETE FROM system_logs
        WHERE id NOT IN (
          SELECT id FROM system_logs ORDER BY created_at DESC LIMIT 1500
        )
      `).run();
    }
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

export function clearSystemLogs(): number {
  try {
    const info = db.prepare('DELETE FROM system_logs').run();
    return Number(info.changes ?? 0);
  } catch {
    return 0;
  }
}

export function getSystemLogs(params?: {
  limit?: number;
  level?: string;
  search?: string;
}): SystemLogEntry[] {
  const safeLimit = Math.min(400, Math.max(10, Number(params?.limit ?? 150)));
  const level = (params?.level || '').trim().toUpperCase();
  const search = (params?.search || '').trim().toLowerCase();

  const conditions: string[] = [];
  const sqlArgs: Array<string | number> = [];
  if (level && level !== 'ALL' && level !== 'TODOS') {
    conditions.push('level = ?');
    sqlArgs.push(level);
  }
  if (search) {
    const likePattern = `%${search}%`;
    conditions.push(
      '(LOWER(level) LIKE ? OR LOWER(method) LIKE ? OR LOWER(path) LIKE ? OR LOWER(message) LIKE ? OR LOWER(COALESCE(user_id, \'\')) LIKE ?)'
    );
    sqlArgs.push(likePattern, likePattern, likePattern, likePattern, likePattern);
  }
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  sqlArgs.push(safeLimit);

  const rows = db
    .prepare(`SELECT * FROM system_logs ${whereClause} ORDER BY created_at DESC LIMIT ?`)
    .all(...sqlArgs) as Array<Record<string, unknown>>;

  return rows.map((r) => ({
    id: String(r.id),
    level: (String(r.level) as SystemLogLevel) || 'INFO',
    method: String(r.method || ''),
    path: String(r.path || ''),
    statusCode: Number(r.status_code ?? 200),
    latencyMs: Number(r.latency_ms ?? 0),
    userId: r.user_id ? String(r.user_id) : null,
    message: String(r.message || ''),
    meta: safeJsonParse<Record<string, unknown>>(r.meta_json, {}),
    createdAt: String(r.created_at),
  }));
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
    validatedBy: String(row.validated_by ?? 'admin@ruptura.app'),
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
      gold: user.gold,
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
  const pushRows = db
    .prepare(
      'SELECT id, timezone_offset_minutes, last_sent_date, updated_at FROM push_subscriptions WHERE user_id = ? ORDER BY updated_at DESC'
    )
    .all(userId) as Array<{
    id: string;
    timezone_offset_minutes: number;
    last_sent_date: string | null;
    updated_at: string;
  }>;
  const redactText = (val?: string | null): string =>
    val && val.trim()
      ? `[Confidencial · ${val.length} caracteres protegidos — visível apenas ao usuário]`
      : '';
  const redactedJournals = fullHistory.journals.map((j) => ({
    ...j,
    gratitude: redactText(j.gratitude),
    accomplishments: redactText(j.accomplishments),
    improvements: redactText(j.improvements),
    commitments: redactText(j.commitments),
    dailySynopsis: redactText(j.dailySynopsis),
    dominantFeeling: redactText(j.dominantFeeling),
    whatIDid: redactText(j.whatIDid),
    likedMost: redactText(j.likedMost),
    dislikedMost: redactText(j.dislikedMost),
    feelingsNotes: redactText(j.feelingsNotes),
    readingInsights: j.readingInsights ? redactText(j.readingInsights) : undefined,
    privateDiaryText: redactText(j.privateDiaryText),
    morningCheckIn: j.morningCheckIn
      ? {
          ...j.morningCheckIn,
          dominantFeeling: j.morningCheckIn.dominantFeeling
            ? redactText(j.morningCheckIn.dominantFeeling)
            : undefined,
          sleepNotes: j.morningCheckIn.sleepNotes
            ? redactText(j.morningCheckIn.sleepNotes)
            : undefined,
          morningNote: j.morningCheckIn.morningNote
            ? redactText(j.morningCheckIn.morningNote)
            : undefined,
        }
      : undefined,
  }));
  return {
    user: ws.user,
    tasks: ws.tasks,
    goals: ws.goals,
    affirmations: ws.affirmations,
    logs: fullHistory.logs,
    journals: redactedJournals,
    medals: ws.medals,
    feedbacks,
    pushDevices: pushRows.map((p) => ({
      id: String(p.id),
      timezoneOffsetMinutes: Number(p.timezone_offset_minutes ?? 180),
      lastSentDate: p.last_sent_date ? String(p.last_sent_date) : null,
      updatedAt: String(p.updated_at || ''),
    })),
  };
}

export function getUserTokenVersion(userId: string): number {
  const row = db
    .prepare('SELECT token_version, preferences_json FROM users WHERE id = ?')
    .get(userId) as { token_version?: number; preferences_json?: string } | undefined;
  if (!row) return 0;
  const colVersion = Number(row.token_version ?? 0);
  const prefs = safeJsonParse<Record<string, unknown>>(row.preferences_json, {});
  const prefVersion = Number(prefs._sessionVersion ?? 0);
  return Math.max(
    Number.isFinite(colVersion) ? Math.floor(colVersion) : 0,
    Number.isFinite(prefVersion) ? Math.floor(prefVersion) : 0
  );
}

export function bumpUserTokenVersion(userId: string): { nextVersion: number; updatedPreferences: Record<string, unknown> | null } {
  const row = db
    .prepare('SELECT token_version, preferences_json FROM users WHERE id = ?')
    .get(userId) as { token_version?: number; preferences_json?: string } | undefined;
  if (!row) return { nextVersion: 1, updatedPreferences: null };
  const current = getUserTokenVersion(userId);
  const nextVersion = current + 1;
  const prefs = safeJsonParse<Record<string, unknown>>(row.preferences_json, {});
  const updatedPreferences = { ...prefs, _sessionVersion: nextVersion };
  db.prepare('UPDATE users SET token_version = ?, preferences_json = ? WHERE id = ?').run(
    nextVersion,
    JSON.stringify(updatedPreferences),
    userId
  );
  return { nextVersion, updatedPreferences };
}

export function getGroupVisibilityAndMembers(
  groupId: string
): { visibility: 'open' | 'private'; memberIds: string[] } | null {
  if (!groupId) return null;
  const grp = db
    .prepare('SELECT visibility, creator_id FROM accountability_groups WHERE id = ?')
    .get(groupId) as { visibility?: string; creator_id?: string | null } | undefined;
  if (!grp) return null;
  const visibility: 'open' | 'private' = grp.visibility === 'private' ? 'private' : 'open';
  const members = db
    .prepare('SELECT user_id FROM group_members WHERE group_id = ?')
    .all(groupId) as Array<{ user_id: string }>;
  const memberSet = new Set(members.map((m) => String(m.user_id)));
  if (grp.creator_id) {
    memberSet.add(String(grp.creator_id));
  }
  return { visibility, memberIds: Array.from(memberSet) };
}

// ── Fase 2: Ligas Semanais (8 Divisões) & Ofensiva em Dupla (Morning Pacts 1v1) ──

interface WeeklyLeagueRow {
  id: string;
  week_key: string;
  tier: string;
  bucket_index: number;
  user_id: string;
  weekly_xp: number;
  promoted: number;
  relegated: number;
  reward_claimed: number;
  joined_at: string;
  updated_at: string;
}

function resolvePreviousWeekOutcome(userId: string, prevWeekKey: string): {
  nextTier: LeagueTierId;
  prevRow: WeeklyLeagueRow | null;
  prevRank: number;
  promoted: boolean;
  relegated: boolean;
  rewardGold: number;
} {
  const prevRow = db
    .prepare('SELECT * FROM weekly_league_members WHERE user_id = ? AND week_key = ?')
    .get(userId, prevWeekKey) as WeeklyLeagueRow | undefined;

  if (!prevRow) {
    // Herda a última liga conhecida do usuário (caso ficou uma semana fora) ou começa em Bronze
    const latest = db
      .prepare('SELECT tier FROM weekly_league_members WHERE user_id = ? ORDER BY week_key DESC LIMIT 1')
      .get(userId) as { tier?: string } | undefined;
    const inheritedTier = (latest?.tier as LeagueTierId | undefined) ?? 'bronze';
    return {
      nextTier: inheritedTier,
      prevRow: null,
      prevRank: 0,
      promoted: false,
      relegated: false,
      rewardGold: 0,
    };
  }

  const bucketRows = db
    .prepare(
      'SELECT user_id, weekly_xp, joined_at FROM weekly_league_members WHERE week_key = ? AND tier = ? AND bucket_index = ?'
    )
    .all(prevRow.week_key, prevRow.tier, prevRow.bucket_index) as Array<{
    user_id: string;
    weekly_xp: number;
    joined_at: string;
  }>;

  const standings = computeLeagueStandings(
    bucketRows.map((r) => ({
      userId: r.user_id,
      weeklyXp: Number(r.weekly_xp ?? 0),
      joinedAt: r.joined_at,
    })),
    prevRow.tier as LeagueTierId,
    userId
  );

  const prevRank = standings.myRank ?? bucketRows.length;
  const outcome = computeNextWeekTierAndReward({
    previousTier: prevRow.tier as LeagueTierId,
    previousRank: prevRank,
    previousBucketSize: bucketRows.length,
    previousWeeklyXp: Number(prevRow.weekly_xp ?? 0),
  });

  if (prevRow.promoted !== (outcome.promoted ? 1 : 0) || prevRow.relegated !== (outcome.relegated ? 1 : 0)) {
    db.prepare('UPDATE weekly_league_members SET promoted = ?, relegated = ?, updated_at = ? WHERE id = ?').run(
      outcome.promoted ? 1 : 0,
      outcome.relegated ? 1 : 0,
      new Date().toISOString(),
      prevRow.id
    );
  }

  return {
    nextTier: outcome.nextTier,
    prevRow,
    prevRank,
    promoted: outcome.promoted,
    relegated: outcome.relegated,
    rewardGold: outcome.rewardGold,
  };
}

export function ensureUserInWeeklyLeague(userId: string, now: Date = new Date()): WeeklyLeagueRow {
  const weekKey = getIsoWeekKey(now);
  const existing = db
    .prepare('SELECT * FROM weekly_league_members WHERE week_key = ? AND user_id = ?')
    .get(weekKey, userId) as WeeklyLeagueRow | undefined;

  if (existing) return existing;

  const prevWeekKey = getPreviousIsoWeekKey(now);
  const { nextTier } = resolvePreviousWeekOutcome(userId, prevWeekKey);

  // Encontra o primeiro bucket com espaço (< LEAGUE_BUCKET_SIZE) nessa divisão/semana
  const bucketCounts = db
    .prepare(
      `SELECT bucket_index, COUNT(*) AS cnt
       FROM weekly_league_members
       WHERE week_key = ? AND tier = ?
       GROUP BY bucket_index
       ORDER BY bucket_index ASC`
    )
    .all(weekKey, nextTier) as Array<{ bucket_index: number; cnt: number }>;

  let chosenBucket = 0;
  for (const b of bucketCounts) {
    if (Number(b.cnt) < LEAGUE_BUCKET_SIZE) {
      chosenBucket = Number(b.bucket_index);
      break;
    }
    chosenBucket = Number(b.bucket_index) + 1;
  }

  const nowIso = now.toISOString();
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT OR IGNORE INTO weekly_league_members
      (id, week_key, tier, bucket_index, user_id, weekly_xp, promoted, relegated, reward_claimed, joined_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, 0, 0, 0, ?, ?)`
  ).run(id, weekKey, nextTier, chosenBucket, userId, nowIso, nowIso);

  return db
    .prepare('SELECT * FROM weekly_league_members WHERE week_key = ? AND user_id = ?')
    .get(weekKey, userId) as WeeklyLeagueRow;
}

export function addWeeklyLeagueXp(userId: string, xpDelta: number, now: Date = new Date()): WeeklyLeagueRow | null {
  const delta = Math.round(xpDelta);
  if (!Number.isFinite(delta) || delta === 0) return null;
  const row = ensureUserInWeeklyLeague(userId, now);
  const nowIso = now.toISOString();
  db.prepare(
    'UPDATE weekly_league_members SET weekly_xp = MAX(0, weekly_xp + ?), updated_at = ? WHERE id = ?'
  ).run(delta, nowIso, row.id);
  return db.prepare('SELECT * FROM weekly_league_members WHERE id = ?').get(row.id) as WeeklyLeagueRow;
}

export function getLeagueBucketPeerUserIds(userId: string, now: Date = new Date()): string[] {
  const weekKey = getIsoWeekKey(now);
  const myRow = db
    .prepare('SELECT week_key, tier, bucket_index FROM weekly_league_members WHERE week_key = ? AND user_id = ?')
    .get(weekKey, userId) as { week_key: string; tier: string; bucket_index: number } | undefined;
  if (!myRow) return [];
  const peers = db
    .prepare(
      'SELECT user_id FROM weekly_league_members WHERE week_key = ? AND tier = ? AND bucket_index = ?'
    )
    .all(myRow.week_key, myRow.tier, myRow.bucket_index) as Array<{ user_id: string }>;
  return peers.map((p) => String(p.user_id));
}

export function getWeeklyLeagueBoardForUser(userId: string, now: Date = new Date()): WeeklyLeagueBoard {
  const myRow = ensureUserInWeeklyLeague(userId, now);
  const weekKey = myRow.week_key;
  const tier = myRow.tier as LeagueTier;

  // Popula suavemente outros usuários ativos reais que ainda não entraram na semana atual (mantém chave viva)
  const bucketSizeRow = db
    .prepare(
      'SELECT COUNT(*) AS cnt FROM weekly_league_members WHERE week_key = ? AND tier = ? AND bucket_index = ?'
    )
    .get(weekKey, tier, myRow.bucket_index) as { cnt: number };

  // Popula suavemente outros usuários ativos reais apenas na liga Bronze (nunca mistura novatos em divisões superiores)
  if (tier === 'bronze' && Number(bucketSizeRow?.cnt ?? 0) < LEAGUE_BUCKET_SIZE) {
    const spotsLeft = LEAGUE_BUCKET_SIZE - Number(bucketSizeRow?.cnt ?? 0);
    const activePeers = db
      .prepare(
        `SELECT id, xp FROM users
         WHERE id != ?
           AND id NOT LIKE 'seed-%'
           AND id NOT IN (SELECT user_id FROM weekly_league_members WHERE week_key = ?)
         ORDER BY COALESCE(json_extract(preferences_json, '$.careProfile.lastActiveAt'), created_at) DESC, xp DESC
         LIMIT ?`
      )
      .all(userId, weekKey, spotsLeft) as Array<{ id: string; xp: number }>;

    const nowIso = now.toISOString();
    const insertStmt = db.prepare(
      `INSERT OR IGNORE INTO weekly_league_members
        (id, week_key, tier, bucket_index, user_id, weekly_xp, promoted, relegated, reward_claimed, joined_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 0, 0, 0, 0, ?, ?)`
    );
    for (const peer of activePeers) {
      insertStmt.run(crypto.randomUUID(), weekKey, tier, myRow.bucket_index, peer.id, nowIso, nowIso);
    }
  }

  const members = db
    .prepare(
      `SELECT m.user_id, m.weekly_xp, m.joined_at, u.full_name, u.avatar_json, u.xp, u.streak
       FROM weekly_league_members m
       JOIN users u ON u.id = m.user_id
       WHERE m.week_key = ? AND m.tier = ? AND m.bucket_index = ?`
    )
    .all(weekKey, tier, myRow.bucket_index) as Array<{
    user_id: string;
    weekly_xp: number;
    joined_at: string;
    full_name: string;
    avatar_json: string;
    xp: number;
    streak: number;
  }>;

  const standingsResult = computeLeagueStandings(
    members.map((m) => ({
      userId: m.user_id,
      weeklyXp: Number(m.weekly_xp ?? 0),
      joinedAt: m.joined_at,
      name: m.full_name || 'Praticante',
      avatar: normalizeAvatarConfig(safeJsonParse(m.avatar_json, DEFAULT_AVATAR)),
      level: computeLevelFromXp(Number(m.xp ?? 0)).level,
      streakDays: Number(m.streak ?? 0),
    })),
    tier,
    userId
  );

  // Verifica recompensa pendente da semana anterior
  const prevWeekKey = getPreviousIsoWeekKey(now);
  const prevOutcome = resolvePreviousWeekOutcome(userId, prevWeekKey);
  let previousReward: PreviousWeekLeagueReward | null = null;
  if (prevOutcome.prevRow && prevOutcome.rewardGold > 0) {
    previousReward = {
      weekKey: prevWeekKey,
      tier: prevOutcome.prevRow.tier as LeagueTier,
      rank: prevOutcome.prevRank,
      promoted: prevOutcome.promoted,
      relegated: prevOutcome.relegated,
      rewardGold: prevOutcome.rewardGold,
      claimed: Boolean(prevOutcome.prevRow.reward_claimed),
    };
  }

  return {
    weekKey,
    tier,
    bucketIndex: Number(myRow.bucket_index),
    remainingMs: getWeekRemainingMs(now),
    promotionCutoff: standingsResult.promotionCutoff,
    relegationStartRank: standingsResult.relegationStartRank,
    myRank: standingsResult.myRank,
    myZone: standingsResult.myZone,
    myWeeklyXp: Number(myRow.weekly_xp ?? 0),
    xpToPromotion: standingsResult.xpToPromotion,
    xpToSafety: standingsResult.xpToSafety,
    standings: standingsResult.ranked.map((item) => ({
      userId: item.userId,
      name: item.name,
      avatar: item.avatar,
      level: item.level,
      streakDays: item.streakDays,
      weeklyXp: item.weeklyXp,
      rank: item.rank,
      zone: item.zone,
      isCurrentUser: item.userId === userId,
    })),
    previousReward,
  };
}

export function markPreviousLeagueRewardClaimed(userId: string, weekKey: string): WeeklyLeagueRow | null {
  const row = db
    .prepare('SELECT * FROM weekly_league_members WHERE user_id = ? AND week_key = ?')
    .get(userId, weekKey) as WeeklyLeagueRow | undefined;
  if (!row) return null;
  db.prepare('UPDATE weekly_league_members SET reward_claimed = 1, updated_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    row.id
  );
  return db.prepare('SELECT * FROM weekly_league_members WHERE id = ?').get(row.id) as WeeklyLeagueRow;
}

export interface MorningPactRow {
  id: string;
  invite_code: string;
  creator_id: string;
  partner_id: string | null;
  status: string;
  duo_streak: number;
  best_duo_streak: number;
  last_both_completed_date: string | null;
  last_nudge_by: string | null;
  last_nudge_date: string | null;
  milestone_7_claimed: number;
  created_at: string;
  updated_at: string;
}

export function generatePactInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `RUP-${suffix}`;
}

export function createMorningPact(creatorId: string): MorningPactRow {
  const nowIso = new Date().toISOString();
  const id = crypto.randomUUID();
  let inviteCode = generatePactInviteCode();
  for (let tries = 0; tries < 5; tries += 1) {
    const exists = db.prepare('SELECT 1 FROM morning_pacts WHERE invite_code = ?').get(inviteCode);
    if (!exists) break;
    inviteCode = generatePactInviteCode();
  }
  db.prepare(
    `INSERT INTO morning_pacts
      (id, invite_code, creator_id, partner_id, status, duo_streak, best_duo_streak, last_both_completed_date, last_nudge_by, last_nudge_date, milestone_7_claimed, created_at, updated_at)
     VALUES (?, ?, ?, NULL, 'pending', 0, 0, NULL, NULL, NULL, 0, ?, ?)`
  ).run(id, inviteCode, creatorId, nowIso, nowIso);
  return db.prepare('SELECT * FROM morning_pacts WHERE id = ?').get(id) as MorningPactRow;
}

export function joinMorningPactByCode(
  userId: string,
  rawCode: string
): { status: 'joined' | 'already_member' | 'not_found' | 'self_invite' | 'full'; pact: MorningPactRow | null } {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { status: 'not_found', pact: null };

  const pact = db
    .prepare("SELECT * FROM morning_pacts WHERE UPPER(invite_code) = ? AND status != 'ended'")
    .get(code) as MorningPactRow | undefined;
  if (!pact) return { status: 'not_found', pact: null };
  if (pact.creator_id === userId) return { status: 'self_invite', pact };
  if (pact.partner_id === userId) return { status: 'already_member', pact };
  if (pact.partner_id && pact.partner_id !== userId) return { status: 'full', pact: null };

  const nowIso = new Date().toISOString();
  db.prepare(
    "UPDATE morning_pacts SET partner_id = ?, status = 'active', updated_at = ? WHERE id = ?"
  ).run(userId, nowIso, pact.id);

  const updated = db.prepare('SELECT * FROM morning_pacts WHERE id = ?').get(pact.id) as MorningPactRow;
  return { status: 'joined', pact: updated };
}

function hasUserCompletedRoutineOnDate(userId: string, dateIso: string): boolean {
  const log = db
    .prepare('SELECT routine_completed FROM daily_logs WHERE user_id = ? AND log_date = ?')
    .get(userId, dateIso) as { routine_completed?: number } | undefined;
  return Boolean(log?.routine_completed);
}

export function getMorningPactsForUser(userId: string, todayIso: string): MorningPactItem[] {
  const rows = db
    .prepare(
      `SELECT * FROM morning_pacts
       WHERE (creator_id = ? OR partner_id = ?) AND status != 'ended'
       ORDER BY CASE status WHEN 'active' THEN 0 ELSE 1 END, updated_at DESC`
    )
    .all(userId, userId) as MorningPactRow[];

  const myCompletedToday = hasUserCompletedRoutineOnDate(userId, todayIso);
  const myUserRow = db
    .prepare('SELECT preferences_json FROM users WHERE id = ?')
    .get(userId) as { preferences_json?: string } | undefined;
  const myPrefs = safeJsonParse<Record<string, unknown>>(myUserRow?.preferences_json, {});
  const myRewardedKeys = new Set<string>(
    Array.isArray((myPrefs.goldWallet as { rewardedKeys?: unknown } | undefined)?.rewardedKeys)
      ? ((myPrefs.goldWallet as { rewardedKeys: string[] }).rewardedKeys)
      : []
  );

  return rows.map((row) => {
    const isCreator = row.creator_id === userId;
    const partnerId = isCreator ? row.partner_id : row.creator_id;
    let partner: MorningPactItem['partner'] = null;

    if (partnerId) {
      const pRow = db
        .prepare('SELECT id, full_name, avatar_json, xp, streak FROM users WHERE id = ?')
        .get(partnerId) as
        | { id: string; full_name: string; avatar_json: string; xp: number; streak: number }
        | undefined;
      if (pRow) {
        partner = {
          id: pRow.id,
          name: pRow.full_name || 'Parceiro',
          avatar: normalizeAvatarConfig(safeJsonParse(pRow.avatar_json, DEFAULT_AVATAR)),
          level: computeLevelFromXp(Number(pRow.xp ?? 0)).level,
          streakDays: Number(pRow.streak ?? 0),
          completedToday: hasUserCompletedRoutineOnDate(pRow.id, todayIso),
        };
      }
    }

    const nudgedTodayByMe = row.last_nudge_date === todayIso && row.last_nudge_by === userId;
    const nudgedTodayByPartner =
      row.last_nudge_date === todayIso && Boolean(partnerId) && row.last_nudge_by === partnerId;

    const canNudgeToday =
      row.status === 'active' &&
      Boolean(partner) &&
      !partner!.completedToday &&
      !nudgedTodayByMe;

    const duoStreak = Number(row.duo_streak ?? 0);
    // Verifica resgate individual do usuário (permite que ambos os parceiros resgatem +100 Gold!)
    const milestone7Claimed = myRewardedKeys.has(`pact_milestone_7:${row.id}`);

    return {
      id: row.id,
      inviteCode: row.invite_code,
      status: (row.status as MorningPactItem['status']) ?? 'pending',
      isCreator,
      duoStreak,
      bestDuoStreak: Number(row.best_duo_streak ?? 0),
      lastBothCompletedDate: row.last_both_completed_date ?? null,
      myCompletedToday,
      partner,
      canNudgeToday,
      nudgedTodayByMe,
      nudgedTodayByPartner,
      milestone7Eligible: duoStreak >= 7 && !milestone7Claimed,
      milestone7Claimed,
      createdAt: row.created_at,
    };
  });
}

export function getMorningPactById(pactId: string): MorningPactRow | null {
  const row = db.prepare('SELECT * FROM morning_pacts WHERE id = ?').get(pactId) as MorningPactRow | undefined;
  return row ?? null;
}

export function recordPactNudge(pactId: string, senderId: string, todayIso: string): MorningPactRow | null {
  const pact = getMorningPactById(pactId);
  if (!pact || pact.status !== 'active') return null;
  db.prepare(
    'UPDATE morning_pacts SET last_nudge_by = ?, last_nudge_date = ?, updated_at = ? WHERE id = ?'
  ).run(senderId, todayIso, new Date().toISOString(), pactId);
  return getMorningPactById(pactId);
}

export function advanceMorningPactsOnRoutineComplete(userId: string, todayIso: string): MorningPactRow[] {
  const activePacts = db
    .prepare(
      "SELECT * FROM morning_pacts WHERE (creator_id = ? OR partner_id = ?) AND status = 'active' AND partner_id IS NOT NULL"
    )
    .all(userId, userId) as MorningPactRow[];

  if (activePacts.length === 0) return [];

  const [y, m, d] = todayIso.split('-').map(Number);
  const yesterdayDate = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) - 1));
  const yesterdayIso = yesterdayDate.toISOString().slice(0, 10);

  const updatedRows: MorningPactRow[] = [];
  for (const pact of activePacts) {
    const partnerId = pact.creator_id === userId ? pact.partner_id : pact.creator_id;
    if (!partnerId) continue;
    if (!hasUserCompletedRoutineOnDate(partnerId, todayIso)) continue;

    const advance = computeDuoStreakAdvance({
      currentDuoStreak: Number(pact.duo_streak ?? 0),
      bestDuoStreak: Number(pact.best_duo_streak ?? 0),
      lastBothCompletedDate: pact.last_both_completed_date ?? null,
      todayIso,
      yesterdayIso,
    });

    if (advance.changed) {
      db.prepare(
        `UPDATE morning_pacts
         SET duo_streak = ?, best_duo_streak = ?, last_both_completed_date = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        advance.duoStreak,
        advance.bestDuoStreak,
        advance.lastBothCompletedDate,
        new Date().toISOString(),
        pact.id
      );
      const refreshed = getMorningPactById(pact.id);
      if (refreshed) updatedRows.push(refreshed);
    }
  }
  return updatedRows;
}

export function markPactMilestone7Claimed(pactId: string): MorningPactRow | null {
  db.prepare('UPDATE morning_pacts SET milestone_7_claimed = 1, updated_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    pactId
  );
  return getMorningPactById(pactId);
}

export function endMorningPact(pactId: string, userId: string): MorningPactRow | null {
  const pact = getMorningPactById(pactId);
  if (!pact || (pact.creator_id !== userId && pact.partner_id !== userId)) return null;
  db.prepare("UPDATE morning_pacts SET status = 'ended', updated_at = ? WHERE id = ?").run(
    new Date().toISOString(),
    pactId
  );
  return getMorningPactById(pactId);
}

export function mergeLeaguesAndPactsIntoSqlite(payload: {
  leagues: Array<{
    id: string;
    week_key: string;
    tier: string;
    bucket_index: number;
    user_id: string;
    weekly_xp: number;
    promoted: boolean;
    relegated: boolean;
    reward_claimed: boolean;
    joined_at: string;
    updated_at: string;
  }>;
  pacts: Array<{
    id: string;
    invite_code: string;
    creator_id: string;
    partner_id: string | null;
    status: string;
    duo_streak: number;
    best_duo_streak: number;
    last_both_completed_date: string | null;
    last_nudge_by: string | null;
    last_nudge_date: string | null;
    milestone_7_claimed: boolean;
    created_at: string;
    updated_at: string;
  }>;
}): void {
  const knownUsers = new Set(
    (db.prepare('SELECT id FROM users').all() as Array<{ id: string }>).map((u) => u.id)
  );
  const upsertLeague = db.prepare(`
    INSERT INTO weekly_league_members
      (id, week_key, tier, bucket_index, user_id, weekly_xp, promoted, relegated, reward_claimed, joined_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(week_key, user_id) DO UPDATE SET
      tier = excluded.tier,
      bucket_index = excluded.bucket_index,
      weekly_xp = MAX(weekly_league_members.weekly_xp, excluded.weekly_xp),
      promoted = MAX(weekly_league_members.promoted, excluded.promoted),
      relegated = MAX(weekly_league_members.relegated, excluded.relegated),
      reward_claimed = MAX(weekly_league_members.reward_claimed, excluded.reward_claimed),
      updated_at = excluded.updated_at
  `);
  const upsertPact = db.prepare(`
    INSERT INTO morning_pacts
      (id, invite_code, creator_id, partner_id, status, duo_streak, best_duo_streak, last_both_completed_date, last_nudge_by, last_nudge_date, milestone_7_claimed, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      partner_id = COALESCE(excluded.partner_id, morning_pacts.partner_id),
      status = excluded.status,
      duo_streak = MAX(morning_pacts.duo_streak, excluded.duo_streak),
      best_duo_streak = MAX(morning_pacts.best_duo_streak, excluded.best_duo_streak),
      last_both_completed_date = COALESCE(excluded.last_both_completed_date, morning_pacts.last_both_completed_date),
      last_nudge_by = COALESCE(excluded.last_nudge_by, morning_pacts.last_nudge_by),
      last_nudge_date = COALESCE(excluded.last_nudge_date, morning_pacts.last_nudge_date),
      milestone_7_claimed = MAX(morning_pacts.milestone_7_claimed, excluded.milestone_7_claimed),
      updated_at = excluded.updated_at
  `);

  const runTx = db.transaction(() => {
    for (const l of payload.leagues) {
      if (!knownUsers.has(l.user_id)) continue;
      upsertLeague.run(
        l.id,
        l.week_key,
        l.tier,
        l.bucket_index,
        l.user_id,
        l.weekly_xp,
        l.promoted ? 1 : 0,
        l.relegated ? 1 : 0,
        l.reward_claimed ? 1 : 0,
        l.joined_at,
        l.updated_at
      );
    }
    for (const p of payload.pacts) {
      if (!knownUsers.has(p.creator_id)) continue;
      if (p.partner_id && !knownUsers.has(p.partner_id)) continue;
      upsertPact.run(
        p.id,
        p.invite_code,
        p.creator_id,
        p.partner_id,
        p.status,
        p.duo_streak,
        p.best_duo_streak,
        p.last_both_completed_date,
        p.last_nudge_by,
        p.last_nudge_date,
        p.milestone_7_claimed ? 1 : 0,
        p.created_at,
        p.updated_at
      );
    }
  });
  runTx();
}




