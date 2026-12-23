import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AffirmationItem,
  AvatarConfig,
  DailyLog,
  FeedPost,
  GoalLevel10,
  JournalEntry,
  MorningTask,
  UserPreferences,
} from '../types/miracle';
import { DEFAULT_AVATAR, DEFAULT_PREFERENCES } from '../utils/miracleRules';
import { normalizeGoldWallet } from '../utils/goldShopCatalog';
import { computeRetryDelayMs, hasNonUuidKeys, isValidUuid } from './serverUtils';

let supabaseAdmin: SupabaseClient | null = null;
let supabasePublic: SupabaseClient | null = null;

const MAX_SYNC_RETRIES = 3;
const MAX_RETRY_QUEUE_SIZE = 200;
let activeRetryQueueCount = 0;

export interface HydratedPushSubscription {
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

export interface HydratedSupabaseUser {
  uid: string;
  email: string;
  username: string;
  fullName: string;
  bio: string;
  xp: number;
  streak: number;
  bestStreak: number;
  totalCompletedDays: number;
  totalPagesRead: number;
  totalJournalEntries: number;
  avatar: AvatarConfig;
  preferences: UserPreferences;
  createdAt: string;
  goals: GoalLevel10[];
  tasks: MorningTask[];
  affirmations: AffirmationItem[];
  logs: DailyLog[];
  journals: JournalEntry[];
  medalCodes: Array<{ code: string; unlockedAt: string }>;
  groupIds: string[];
  followingIds?: string[];
  challengeParticipations?: Array<{
    challengeId: string;
    contributionValue: number;
    joinedAt: string;
    updatedAt: string;
  }>;
  pushSubscriptions: HydratedPushSubscription[];
}

export interface CommunitySupabaseSnapshot {
  profiles: Array<{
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
    preferences: UserPreferences;
    createdAt: string;
  }>;
  groups: Array<{
    id: string;
    creatorId?: string | null;
    name: string;
    focusArea: string;
    description: string;
    wakeUpWindow: string;
    visibility: 'open' | 'private';
    inviteCode: string | null;
  }>;
  memberships: Array<{
    groupId: string;
    userId: string;
    joinedAt: string;
  }>;
  groupMessages?: Array<{
    id: string;
    groupId: string;
    userId: string;
    messageType: 'checkin' | 'encouragement' | 'goal_update' | 'milestone';
    content: string;
    createdAt: string;
  }>;
  follows?: Array<{
    followerId: string;
    followingId: string;
    createdAt: string;
  }>;
  challenges?: Array<{
    id: string;
    creatorId: string | null;
    groupId: string | null;
    title: string;
    description: string;
    challengeType: string;
    lifeArea: string;
    targetValue: number;
    metricLabel: string;
    targetDate: string;
    createdAt: string;
  }>;
  challengeParticipants?: Array<{
    challengeId: string;
    userId: string;
    contributionValue: number;
    joinedAt: string;
    updatedAt: string;
  }>;
  posts: Array<{
    id: string;
    userId: string;
    postType: FeedPost['postType'];
    title: string;
    message: string;
    badgeLabel: string;
    createdAt: string;
  }>;
  likes: Array<{
    postId: string;
    userId: string;
    createdAt: string;
  }>;
  medals: Array<{
    userId: string;
    code: string;
    unlockedAt: string;
  }>;
  pushSubscriptions: HydratedPushSubscription[];
  feedbacks?: Array<{
    id: string;
    userId: string;
    category: string;
    rating: number;
    message: string;
    status: string;
    adminNotes: string;
    createdAt: string;
    updatedAt: string;
  }>;
  activeRelease?: {
    id: string;
    versionTag: string;
    notes: string;
    validatedBy: string;
    validatedAt: string;
  } | null;
  systemLogs?: Array<{
    id: string;
    level: string;
    method: string;
    path: string;
    statusCode: number;
    latencyMs: number;
    userId: string | null;
    message: string;
    meta: Record<string, unknown>;
    createdAt: string;
  }>;
  aiCareLogs?: Array<{
    id: string;
    userId: string;
    triggerType: string;
    eventKey: string;
    title: string;
    body: string;
    source: string;
    createdAt: string;
  }>;
  aiPregeneratedQueue?: Array<{
    cacheKey: string;
    userId: string;
    triggerType: string;
    title: string;
    body: string;
    angryPhrase: string;
    source: string;
    createdAt: string;
  }>;
  fetchedFullPostList: boolean;
}

export interface PublicProfileSnapshot {
  profile: CommunitySupabaseSnapshot['profiles'][number];
  medals: Array<{ code: string; unlockedAt: string }>;
  posts: CommunitySupabaseSnapshot['posts'];
  likes: CommunitySupabaseSnapshot['likes'];
}

export interface SupabaseRealtimeChange {
  table:
    | 'community_posts'
    | 'post_likes'
    | 'group_members'
    | 'group_messages'
    | 'accountability_groups'
    | 'user_follows'
    | 'community_challenges'
    | 'challenge_participants'
    | 'profiles'
    | 'user_medals'
    | 'daily_logs'
    | 'journal_entries'
    | 'morning_tasks'
    | 'goals_level10'
    | 'affirmations'
    | 'user_feedbacks'
    | 'app_releases'
    | 'weekly_league_members'
    | 'morning_pacts';
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  newRow: Record<string, unknown> | null;
  oldRow: Record<string, unknown> | null;
}

function normalizeSupabaseUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    return new URL(raw.trim()).origin;
  } catch {
    return null;
  }
}

export function isSupabaseConfigured(): boolean {
  return Boolean(normalizeSupabaseUrl(process.env.SUPABASE_URL) && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function getSupabaseAdmin(): SupabaseClient | null {
  const url = normalizeSupabaseUrl(process.env.SUPABASE_URL);
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  if (!supabaseAdmin) {
    supabaseAdmin = createClient(url, key, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return supabaseAdmin;
}

export function getSupabasePublic(): SupabaseClient | null {
  const url = normalizeSupabaseUrl(process.env.SUPABASE_URL);
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anonKey) return null;
  if (!supabasePublic) {
    supabasePublic = createClient(url, anonKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return supabasePublic;
}

function scheduleRetry(label: string, fn: () => Promise<boolean>, attempt = 0): void {
  if (attempt >= MAX_SYNC_RETRIES || activeRetryQueueCount >= MAX_RETRY_QUEUE_SIZE) {
    console.error(`[SupabaseSync] Desistindo após ${attempt} tentativa(s): ${label}`);
    return;
  }
  activeRetryQueueCount += 1;
  const delayMs = computeRetryDelayMs(attempt, 2000, 30000);
  const timer = setTimeout(async () => {
    activeRetryQueueCount = Math.max(0, activeRetryQueueCount - 1);
    try {
      const ok = await fn();
      if (!ok) {
        scheduleRetry(label, fn, attempt + 1);
      }
    } catch (err) {
      console.error(`[SupabaseSync] Falha na retentativa (${label}):`, err);
      scheduleRetry(label, fn, attempt + 1);
    }
  }, delayMs);
  timer.unref?.();
}

/**
 * Registers user in Supabase Auth with email_confirm: true (instant login without email verification)
 * and creates matching profile row. Returns the canonical Supabase auth UUID when configured.
 */
export async function syncRegisterToSupabase(params: {
  email: string;
  password: string;
  username: string;
  fullName: string;
  bio: string;
  avatar: AvatarConfig;
  preferences: UserPreferences;
}): Promise<{ uid: string | null; error?: string }> {
  const client = getSupabaseAdmin();
  if (!client) return { uid: null };
  try {
    // Pré-checagem de username único para evitar auth user órfão
    const normalizedUsername = params.username.trim().toLowerCase();
    const { data: existingUsername } = await client
      .from('profiles')
      .select('id')
      .eq('username', normalizedUsername)
      .maybeSingle();
    if (existingUsername?.id) {
      return { uid: null, error: 'Nome de usuário já está em uso.' };
    }

    const { data, error } = await client.auth.admin.createUser({
      email: params.email,
      password: params.password,
      email_confirm: true,
      user_metadata: { username: normalizedUsername, full_name: params.fullName },
    });
    if (error || !data.user) {
      return { uid: null, error: error?.message };
    }
    const uid = data.user.id;
    const { error: upsertError } = await client.from('profiles').upsert({
      id: uid,
      username: normalizedUsername,
      email: params.email,
      full_name: params.fullName,
      bio: params.bio,
      avatar_config: params.avatar,
      preferences: params.preferences,
      share_achievements: params.preferences.shareAchievements,
      updated_at: new Date().toISOString(),
    });
    if (upsertError) {
      console.error('[SupabaseSync] Erro ao gravar profile pós-cadastro (executando rollback):', upsertError.message);
      await client.auth.admin.deleteUser(uid).catch(() => {});
      return { uid: null, error: upsertError.message };
    }
    return { uid };
  } catch (err) {
    return { uid: null, error: err instanceof Error ? err.message : 'Supabase registration error' };
  }
}

export async function fetchFullUserWorkspaceFromSupabase(
  uid: string
): Promise<HydratedSupabaseUser | null> {
  if (!isValidUuid(uid)) return null;
  const admin = getSupabaseAdmin();
  if (!admin) return null;

  try {
    const [
      { data: profile, error: profileErr },
      { data: goals },
      { data: tasks },
      { data: affirmations },
      { data: logs },
      { data: journals },
      { data: medals },
      { data: memberships },
      { data: pushSubs },
      { data: follows },
      { data: challengeParts },
    ] = await Promise.all([
      admin.from('profiles').select('*').eq('id', uid).maybeSingle(),
      admin.from('goals_level10').select('*').eq('user_id', uid),
      admin.from('morning_tasks').select('*').eq('user_id', uid).order('sort_order', { ascending: true }),
      admin.from('affirmations').select('*').eq('user_id', uid),
      admin.from('daily_logs').select('*').eq('user_id', uid).order('log_date', { ascending: false }).limit(365),
      admin.from('journal_entries').select('*').eq('user_id', uid).order('entry_date', { ascending: false }).limit(365),
      admin.from('user_medals').select('medal_code, unlocked_at').eq('user_id', uid),
      admin.from('group_members').select('group_id').eq('user_id', uid),
      admin.from('push_subscriptions').select('*').eq('user_id', uid),
      admin.from('user_follows').select('following_id').eq('follower_id', uid),
      admin.from('challenge_participants').select('challenge_id, contribution_value, joined_at, updated_at').eq('user_id', uid),
    ]);

    if (profileErr) {
      console.error('[SupabaseSync] Erro ao hidratar perfil:', profileErr.message);
      return null;
    }
    if (!profile) return null;

    const rawPrefs = (profile.preferences as Partial<UserPreferences>) || {};
    let nextVisionBoard = rawPrefs.visionBoard;
    if (nextVisionBoard && Array.isArray(nextVisionBoard.items) && nextVisionBoard.items.length > 0) {
      const refreshedVb = await refreshVisionBoardSignedUrls(uid, nextVisionBoard);
      nextVisionBoard = refreshedVb.visionBoard;
      if (refreshedVb.refreshed) {
        void admin
          .from('profiles')
          .update({
            preferences: { ...rawPrefs, visionBoard: nextVisionBoard },
            updated_at: new Date().toISOString(),
          })
          .eq('id', uid);
      }
    }

    return {
      uid,
      email: String(profile.email),
      username: String(profile.username),
      fullName: String(profile.full_name),
      bio: String(profile.bio ?? ''),
      xp: Number(profile.xp ?? 0),
      streak: Number(profile.streak ?? 0),
      bestStreak: Number(profile.best_streak ?? 0),
      totalCompletedDays: Number(profile.total_completed_days ?? 0),
      totalPagesRead: Number(profile.total_pages_read ?? 0),
      totalJournalEntries: Number(profile.total_journal_entries ?? 0),
      avatar: { ...DEFAULT_AVATAR, ...((profile.avatar_config as Partial<AvatarConfig>) || {}) },
      preferences: {
        ...DEFAULT_PREFERENCES,
        ...rawPrefs,
        ...(nextVisionBoard ? { visionBoard: nextVisionBoard } : {}),
        goldWallet: normalizeGoldWallet(
          rawPrefs.goldWallet,
          {
            xp: Number(profile.xp ?? 0),
            totalCompletedDays: Number(profile.total_completed_days ?? 0),
            streak: Number(profile.streak ?? 0),
            bestStreak: Number(profile.best_streak ?? 0),
          }
        ),
      },
      createdAt: String(profile.created_at || new Date().toISOString()),
      goals: (goals || []).map((g) => ({
        id: String(g.id),
        userId: uid,
        title: String(g.title),
        lifeArea: g.life_area as GoalLevel10['lifeArea'],
        currentScore: Number(g.current_score),
        targetScore: Number(g.target_score),
        deepWhy: String(g.deep_why ?? ''),
        identityCommitment: String(g.identity_commitment ?? ''),
        committedAction: String(g.committed_action ?? ''),
        frequencyLabel: String(g.frequency_label ?? 'Diário'),
        targetDate: String(g.target_date ?? ''),
        progressPct: Number(g.progress_pct ?? 0),
        status: (g.status as GoalLevel10['status']) ?? 'active',
        createdAt: g.created_at ? String(g.created_at) : undefined,
      })),
      tasks: (tasks || []).map((t) => ({
        id: String(t.id),
        userId: uid,
        goalId: t.goal_id ? String(t.goal_id) : null,
        title: String(t.title),
        description: String(t.description ?? ''),
        saverType: t.saver_type as MorningTask['saverType'],
        fiee: t.fiee as MorningTask['fiee'],
        lifeArea: t.life_area as MorningTask['lifeArea'],
        durationMinutes: Number(t.duration_minutes ?? 10),
        sixMinDurationSeconds: Number(t.six_min_duration_seconds ?? 60),
        scheduledTime: String(t.scheduled_time ?? '05:30'),
        priority: (t.priority as MorningTask['priority']) ?? 'essencial',
        targetMetricLabel: String(t.target_metric_label ?? 'minutos'),
        targetMetricValue: Number(t.target_metric_value ?? 10),
        daysOfWeek: Array.isArray(t.days_of_week) ? (t.days_of_week as number[]) : [0, 1, 2, 3, 4, 5, 6],
        subtasks: Array.isArray(t.subtasks) ? (t.subtasks as MorningTask['subtasks']) : [],
        sortOrder: Number(t.sort_order ?? 1),
        isDefaultBookTask: Boolean(t.is_default_book_task),
        active: Boolean(t.active),
        routineScope: t.routine_scope === 'daily' ? ('daily' as const) : ('morning' as const),
        taskFormat: (typeof t.task_format === 'string' && t.task_format
          ? t.task_format
          : 'standard') as MorningTask['taskFormat'],
        youtubeUrl: String(t.youtube_url ?? ''),
        youtubeVideoId: String(t.youtube_video_id ?? ''),
        reminderEnabled: Boolean(t.reminder_enabled),
        reminderTime: String(t.reminder_time ?? ''),
      })),
      affirmations: (affirmations || []).map((a) => ({
        id: String(a.id),
        userId: uid,
        lifeArea: a.life_area as AffirmationItem['lifeArea'],
        whatIWant: String(a.what_i_want),
        whyIWantIt: String(a.why_i_want_it),
        whoICommitToBe: String(a.who_i_commit_to_be),
        whatICommitToDo: String(a.what_i_commit_to_do),
        inspiringQuote: String(a.inspiring_quote ?? ''),
        active: Boolean(a.active),
      })),
      logs: (logs || []).map((l) => ({
        date: String(l.log_date),
        completedTaskIds: Array.isArray(l.completed_task_ids) ? (l.completed_task_ids as string[]) : [],
        wakeStepsCompleted: Array.isArray(l.wake_steps_completed)
          ? (l.wake_steps_completed as number[])
          : [],
        nmaScore: Number(l.nma_score ?? 1),
        minutesFocused: Number(l.minutes_focused ?? 0),
        pagesReadToday: Number(l.pages_read_today ?? 0),
        routineCompleted: Boolean(l.routine_completed),
      })),
      journals: (journals || []).map((j) => ({
        id: String(j.id),
        userId: uid,
        date: String(j.entry_date),
        gratitude: String(j.gratitude ?? ''),
        accomplishments: String(j.accomplishments ?? ''),
        improvements: String(j.improvements ?? ''),
        commitments: String(j.commitments ?? ''),
        dailySynopsis: String(j.daily_synopsis ?? ''),
        dominantFeeling: String(j.dominant_feeling ?? ''),
        whatIDid: String(j.what_i_did ?? ''),
        likedMost: String(j.liked_most ?? ''),
        dislikedMost: String(j.disliked_most ?? ''),
        feelingsNotes: String(j.feelings_notes ?? ''),
        privateDiaryText: String(j.private_diary_text ?? ''),
        moodScore: Number(j.mood_score ?? 8),
        energyScore: Number(j.energy_score ?? 8),
        pagesRead: Number(j.pages_read ?? 0),
        bookTitle: String(j.book_title ?? ''),
        readingInsights: String(j.reading_insights ?? ''),
        morningCheckIn:
          j.morning_checkin && typeof j.morning_checkin === 'object' && Object.keys(j.morning_checkin as object).length > 0
            ? (j.morning_checkin as JournalEntry['morningCheckIn'])
            : undefined,
        sharedToFeed: Boolean(j.shared_to_feed),
        updatedAt: String(j.updated_at ?? new Date().toISOString()),
      })),
      medalCodes: (medals || []).map((m) => ({
        code: String(m.medal_code),
        unlockedAt: String(m.unlocked_at),
      })),
      groupIds: (memberships || []).map((g) => String(g.group_id)),
      followingIds: (follows || []).map((f) => String(f.following_id)),
      challengeParticipations: (challengeParts || []).map((cp) => ({
        challengeId: String(cp.challenge_id),
        contributionValue: Number(cp.contribution_value ?? 0),
        joinedAt: String(cp.joined_at || new Date().toISOString()),
        updatedAt: String(cp.updated_at || new Date().toISOString()),
      })),
      pushSubscriptions: (pushSubs || []).map((ps) => ({
        id: String(ps.id),
        userId: uid,
        endpoint: String(ps.endpoint),
        p256dh: String(ps.p256dh),
        auth: String(ps.auth),
        timezoneOffsetMinutes: Number(ps.timezone_offset_minutes ?? 180),
        lastSentDate: ps.last_sent_date ? String(ps.last_sent_date) : null,
        createdAt: String(ps.created_at || new Date().toISOString()),
        updatedAt: String(ps.updated_at || new Date().toISOString()),
      })),
    };
  } catch (err) {
    console.error('[SupabaseSync] Exceção ao hidratar workspace:', err);
    return null;
  }
}

/**
 * Verifies user credentials against Supabase Auth + fetches full private & profile data
 * so Render stateless restarts can seamlessly rehydrate SQLite from Supabase PostgreSQL.
 */
export async function hydrateUserFromSupabaseLogin(
  identifier: string,
  password: string
): Promise<HydratedSupabaseUser | null> {
  const admin = getSupabaseAdmin();
  const pub = getSupabasePublic();
  if (!admin || !pub) return null;

  try {
    let emailToUse = identifier;
    if (!identifier.includes('@')) {
      const { data: profLookup } = await admin
        .from('profiles')
        .select('email')
        .eq('username', identifier.trim().toLowerCase())
        .maybeSingle();
      if (!profLookup?.email) return null;
      emailToUse = String(profLookup.email);
    }

    const { data: authData, error: authError } = await pub.auth.signInWithPassword({
      email: emailToUse,
      password,
    });
    if (authError || !authData.user) return null;
    return await fetchFullUserWorkspaceFromSupabase(authData.user.id);
  } catch (err) {
    console.error('[SupabaseSync] Erro no login via Supabase:', err);
    return null;
  }
}

export async function hydrateUserFromSupabaseById(
  uid: string
): Promise<HydratedSupabaseUser | null> {
  return fetchFullUserWorkspaceFromSupabase(uid);
}

export async function fetchCommunitySnapshotFromSupabase(): Promise<CommunitySupabaseSnapshot | null> {
  const admin = getSupabaseAdmin();
  if (!admin) return null;

  try {
    const [
      { data: profileRows, error: profErr },
      { data: groupRows, error: grpErr },
      { data: memberRows },
      { data: groupMessageRows },
      { data: postRows, error: postErr },
      { data: pushSubRows },
      { data: followRows },
      { data: challengeRows },
      { data: challengePartRows },
      { data: feedbackRows },
      { data: activeReleaseRow },
      { data: systemLogRows },
      { data: aiCareLogRows },
      { data: aiPregenRows },
    ] = await Promise.all([
      admin
        .from('profiles')
        .select(
          'id, username, email, full_name, bio, xp, streak, best_streak, total_completed_days, total_pages_read, total_journal_entries, avatar_config, preferences, created_at'
        )
        .order('xp', { ascending: false })
        .limit(500),
      admin
        .from('accountability_groups')
        .select('id, creator_id, name, focus_area, description, wake_up_window, visibility, invite_code'),
      admin.from('group_members').select('group_id, user_id, joined_at'),
      admin
        .from('group_messages')
        .select('id, group_id, user_id, message_type, content, created_at')
        .order('created_at', { ascending: false })
        .limit(300),
      admin
        .from('community_posts')
        .select('id, user_id, post_type, title, message, badge_label, created_at')
        .order('created_at', { ascending: false })
        .limit(50),
      admin.from('push_subscriptions').select('*'),
      admin.from('user_follows').select('follower_id, following_id, created_at'),
      admin.from('community_challenges').select('*').order('created_at', { ascending: false }),
      admin.from('challenge_participants').select('*'),
      admin.from('user_feedbacks').select('*').order('created_at', { ascending: false }).limit(200),
      admin
        .from('app_releases')
        .select('*')
        .eq('is_active', true)
        .order('validated_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      admin.from('system_logs').select('*').order('created_at', { ascending: false }).limit(150),
      admin
        .from('ai_care_log')
        .select('*')
        .gte('created_at', new Date(Date.now() - 7 * 24 * 60 * 60_000).toISOString())
        .order('created_at', { ascending: false })
        .limit(400),
      admin
        .from('ai_pregenerated_queue')
        .select('*')
        .gte('created_at', new Date(Date.now() - 48 * 60 * 60_000).toISOString())
        .order('created_at', { ascending: false })
        .limit(400),
    ]);

    if (profErr || grpErr || postErr) {
      console.error(
        '[SupabaseSync] Erro ao buscar comunidade:',
        profErr?.message || grpErr?.message || postErr?.message
      );
      return null;
    }

    const postIds = (postRows || []).map((p) => String(p.id));
    const profileIds = Array.from(
      new Set([
        ...(profileRows || []).map((p) => String(p.id)),
        ...(groupRows || []).map((g) => (g.creator_id ? String(g.creator_id) : '')),
        ...(challengeRows || []).map((c) => (c.creator_id ? String(c.creator_id) : '')),
        ...(postRows || []).map((p) => String(p.user_id)),
        ...(memberRows || []).map((m) => String(m.user_id)),
        ...(groupMessageRows || []).map((gm) => String(gm.user_id)),
        ...(pushSubRows || []).map((ps) => String(ps.user_id)),
        ...(followRows || []).flatMap((f) => [String(f.follower_id), String(f.following_id)]),
        ...(challengePartRows || []).map((cp) => String(cp.user_id)),
        ...(feedbackRows || []).map((fb) => String(fb.user_id)),
      ].filter(Boolean))
    );

    async function fetchInChunks<T extends Record<string, unknown>>(
      ids: string[],
      chunkSize: number,
      fetcher: (chunk: string[]) => Promise<{ data: T[] | null }>
    ): Promise<T[]> {
      if (ids.length === 0) return [];
      const results: T[] = [];
      for (let i = 0; i < ids.length; i += chunkSize) {
        const chunk = ids.slice(i, i + chunkSize);
        const { data } = await fetcher(chunk);
        if (data && data.length > 0) {
          results.push(...data);
        }
      }
      return results;
    }

    const [likeRows, medalRows] = await Promise.all([
      fetchInChunks<Record<string, unknown>>(postIds, 100, async (chunk) => {
        const res = await admin.from('post_likes').select('post_id, user_id, created_at').in('post_id', chunk);
        return { data: (res.data as Record<string, unknown>[] | null) ?? null };
      }),
      fetchInChunks<Record<string, unknown>>(profileIds, 100, async (chunk) => {
        const res = await admin
          .from('user_medals')
          .select('user_id, medal_code, unlocked_at')
          .in('user_id', chunk);
        return { data: (res.data as Record<string, unknown>[] | null) ?? null };
      }),
    ]);

    // Ensure post authors, group members, or push subscribers missing from top XP profiles are also fetched
    const loadedProfileSet = new Set((profileRows || []).map((p) => String(p.id)));
    const missingProfileIds = profileIds.filter((id) => !loadedProfileSet.has(id) && isValidUuid(id));
    const extraProfiles = await fetchInChunks<Record<string, unknown>>(
      missingProfileIds,
      100,
      async (chunk) => {
        const res = await admin
          .from('profiles')
          .select(
            'id, username, email, full_name, bio, xp, streak, best_streak, total_completed_days, total_pages_read, total_journal_entries, avatar_config, preferences, created_at'
          )
          .in('id', chunk);
        return { data: (res.data as Record<string, unknown>[] | null) ?? null };
      }
    );

    const allProfiles = [...(profileRows || []), ...extraProfiles];

    return {
      profiles: allProfiles.map((p) => ({
        id: String(p.id),
        username: String(p.username),
        email: String(p.email || `${String(p.id)}@supabase.local`),
        fullName: String(p.full_name),
        bio: String(p.bio ?? ''),
        xp: Number(p.xp ?? 0),
        streak: Number(p.streak ?? 0),
        bestStreak: Number(p.best_streak ?? 0),
        totalCompletedDays: Number(p.total_completed_days ?? 0),
        totalPagesRead: Number(p.total_pages_read ?? 0),
        totalJournalEntries: Number(p.total_journal_entries ?? 0),
        avatar: { ...DEFAULT_AVATAR, ...((p.avatar_config as Partial<AvatarConfig>) || {}) },
        preferences: {
          ...DEFAULT_PREFERENCES,
          ...((p.preferences as Partial<UserPreferences>) || {}),
        },
        createdAt: String(p.created_at || new Date().toISOString()),
      })),
      groups: (groupRows || []).map((g) => ({
        id: String(g.id),
        creatorId: g.creator_id ? String(g.creator_id) : null,
        name: String(g.name),
        focusArea: String(g.focus_area),
        description: String(g.description),
        wakeUpWindow: String(g.wake_up_window),
        visibility: String(g.visibility || 'open') === 'private' ? 'private' : 'open',
        inviteCode: g.invite_code ? String(g.invite_code) : null,
      })),
      memberships: (memberRows || []).map((m) => ({
        groupId: String(m.group_id),
        userId: String(m.user_id),
        joinedAt: String(m.joined_at || new Date().toISOString()),
      })),
      groupMessages: (groupMessageRows || []).map((gm) => ({
        id: String(gm.id),
        groupId: String(gm.group_id),
        userId: String(gm.user_id),
        messageType: (String(gm.message_type || 'checkin') as 'checkin' | 'encouragement' | 'goal_update' | 'milestone'),
        content: String(gm.content),
        createdAt: String(gm.created_at || new Date().toISOString()),
      })),
      follows: (followRows || []).map((f) => ({
        followerId: String(f.follower_id),
        followingId: String(f.following_id),
        createdAt: String(f.created_at || new Date().toISOString()),
      })),
      challenges: (challengeRows || []).map((c) => ({
        id: String(c.id),
        creatorId: c.creator_id ? String(c.creator_id) : null,
        groupId: c.group_id ? String(c.group_id) : null,
        title: String(c.title),
        description: String(c.description ?? ''),
        challengeType: String(c.challenge_type || 'shared_goal'),
        lifeArea: String(c.life_area || 'MENTALIDADE'),
        targetValue: Number(c.target_value ?? 30),
        metricLabel: String(c.metric_label || 'dias'),
        targetDate: String(c.target_date || ''),
        createdAt: String(c.created_at || new Date().toISOString()),
      })),
      challengeParticipants: (challengePartRows || []).map((cp) => ({
        challengeId: String(cp.challenge_id),
        userId: String(cp.user_id),
        contributionValue: Number(cp.contribution_value ?? 0),
        joinedAt: String(cp.joined_at || new Date().toISOString()),
        updatedAt: String(cp.updated_at || new Date().toISOString()),
      })),
      posts: (postRows || []).map((p) => ({
        id: String(p.id),
        userId: String(p.user_id),
        postType: p.post_type as FeedPost['postType'],
        title: String(p.title),
        message: String(p.message),
        badgeLabel: String(p.badge_label),
        createdAt: String(p.created_at),
      })),
      likes: (likeRows || []).map((l) => ({
        postId: String(l.post_id),
        userId: String(l.user_id),
        createdAt: String(l.created_at || new Date().toISOString()),
      })),
      medals: (medalRows || []).map((m) => ({
        userId: String(m.user_id),
        code: String(m.medal_code),
        unlockedAt: String(m.unlocked_at),
      })),
      pushSubscriptions: (pushSubRows || []).map((ps) => ({
        id: String(ps.id),
        userId: String(ps.user_id),
        endpoint: String(ps.endpoint),
        p256dh: String(ps.p256dh),
        auth: String(ps.auth),
        timezoneOffsetMinutes: Number(ps.timezone_offset_minutes ?? 180),
        lastSentDate: ps.last_sent_date ? String(ps.last_sent_date) : null,
        createdAt: String(ps.created_at || new Date().toISOString()),
        updatedAt: String(ps.updated_at || new Date().toISOString()),
      })),
      feedbacks: (feedbackRows || []).map((fb) => ({
        id: String(fb.id),
        userId: String(fb.user_id),
        category: String(fb.category || 'sugestao'),
        rating: Number(fb.rating ?? 5),
        message: String(fb.message ?? ''),
        status: String(fb.status || 'novo'),
        adminNotes: String(fb.admin_notes ?? ''),
        createdAt: String(fb.created_at || new Date().toISOString()),
        updatedAt: String(fb.updated_at || new Date().toISOString()),
      })),
      activeRelease: activeReleaseRow
        ? {
            id: String(activeReleaseRow.id),
            versionTag: String(activeReleaseRow.version_tag),
            notes: String(activeReleaseRow.notes ?? ''),
            validatedBy: String(activeReleaseRow.validated_by ?? 'admin@ruptura.app'),
            validatedAt: String(activeReleaseRow.validated_at || new Date().toISOString()),
          }
        : null,
      systemLogs: (systemLogRows || []).map((sl) => ({
        id: String(sl.id),
        level: String(sl.level || 'INFO'),
        method: String(sl.method || ''),
        path: String(sl.path || ''),
        statusCode: Number(sl.status_code ?? 200),
        latencyMs: Number(sl.latency_ms ?? 0),
        userId: sl.user_id ? String(sl.user_id) : null,
        message: String(sl.message || ''),
        meta: (sl.meta as Record<string, unknown>) || {},
        createdAt: String(sl.created_at || new Date().toISOString()),
      })),
      aiCareLogs: (aiCareLogRows || []).map((cl) => ({
        id: String(cl.id),
        userId: String(cl.user_id),
        triggerType: String(cl.trigger_type || 'spontaneous_care'),
        eventKey: String(cl.event_key || ''),
        title: String(cl.title || ''),
        body: String(cl.body || ''),
        source: String(cl.source || 'fallback'),
        createdAt: String(cl.created_at || new Date().toISOString()),
      })),
      aiPregeneratedQueue: (aiPregenRows || []).map((pq) => ({
        cacheKey: String(pq.cache_key),
        userId: String(pq.user_id),
        triggerType: String(pq.trigger_type || 'alarm'),
        title: String(pq.title || ''),
        body: String(pq.body || ''),
        angryPhrase: String(pq.angry_phrase || ''),
        source: String(pq.source || 'fallback'),
        createdAt: String(pq.created_at || new Date().toISOString()),
      })),
      fetchedFullPostList: (postRows || []).length < 50,
    };
  } catch (err) {
    console.error('[SupabaseSync] Exceção ao sincronizar comunidade:', err);
    return null;
  }
}

export async function fetchUserHistoryRangeFromSupabase(
  uid: string,
  startDate: string,
  endDate: string
): Promise<{ logs: DailyLog[]; journals: JournalEntry[] } | null> {
  if (!isValidUuid(uid)) return null;
  const admin = getSupabaseAdmin();
  if (!admin) return null;

  try {
    const [{ data: logs, error: logErr }, { data: journals, error: jErr }] = await Promise.all([
      admin
        .from('daily_logs')
        .select('*')
        .eq('user_id', uid)
        .gte('log_date', startDate)
        .lte('log_date', endDate)
        .order('log_date', { ascending: false }),
      admin
        .from('journal_entries')
        .select('*')
        .eq('user_id', uid)
        .gte('entry_date', startDate)
        .lte('entry_date', endDate)
        .order('entry_date', { ascending: false }),
    ]);

    if (logErr || jErr) {
      console.error('[SupabaseSync] Erro ao buscar histórico estendido:', logErr?.message || jErr?.message);
      return null;
    }

    return {
      logs: (logs || []).map((l) => ({
        date: String(l.log_date),
        completedTaskIds: Array.isArray(l.completed_task_ids) ? (l.completed_task_ids as string[]) : [],
        wakeStepsCompleted: Array.isArray(l.wake_steps_completed)
          ? (l.wake_steps_completed as number[])
          : [],
        nmaScore: Number(l.nma_score ?? 1),
        minutesFocused: Number(l.minutes_focused ?? 0),
        pagesReadToday: Number(l.pages_read_today ?? 0),
        routineCompleted: Boolean(l.routine_completed),
      })),
      journals: (journals || []).map((j) => ({
        id: String(j.id),
        userId: uid,
        date: String(j.entry_date),
        gratitude: String(j.gratitude ?? ''),
        accomplishments: String(j.accomplishments ?? ''),
        improvements: String(j.improvements ?? ''),
        commitments: String(j.commitments ?? ''),
        dailySynopsis: String(j.daily_synopsis ?? ''),
        dominantFeeling: String(j.dominant_feeling ?? ''),
        whatIDid: String(j.what_i_did ?? ''),
        likedMost: String(j.liked_most ?? ''),
        dislikedMost: String(j.disliked_most ?? ''),
        feelingsNotes: String(j.feelings_notes ?? ''),
        privateDiaryText: String(j.private_diary_text ?? ''),
        moodScore: Number(j.mood_score ?? 8),
        energyScore: Number(j.energy_score ?? 8),
        pagesRead: Number(j.pages_read ?? 0),
        bookTitle: String(j.book_title ?? ''),
        readingInsights: String(j.reading_insights ?? ''),
        morningCheckIn:
          j.morning_checkin && typeof j.morning_checkin === 'object' && Object.keys(j.morning_checkin as object).length > 0
            ? (j.morning_checkin as JournalEntry['morningCheckIn'])
            : undefined,
        sharedToFeed: Boolean(j.shared_to_feed),
        updatedAt: String(j.updated_at ?? new Date().toISOString()),
      })),
    };
  } catch (err) {
    console.error('[SupabaseSync] Exceção ao buscar histórico estendido:', err);
    return null;
  }
}

export async function fetchPublicProfileSnapshotFromSupabase(
  userId: string
): Promise<PublicProfileSnapshot | null> {
  if (!isValidUuid(userId)) return null;
  const admin = getSupabaseAdmin();
  if (!admin) return null;

  try {
    const [{ data: profile }, { data: medals }, { data: posts }] = await Promise.all([
      admin
        .from('profiles')
        .select(
          'id, username, email, full_name, bio, xp, streak, best_streak, total_completed_days, total_pages_read, total_journal_entries, avatar_config, preferences, created_at'
        )
        .eq('id', userId)
        .maybeSingle(),
      admin.from('user_medals').select('medal_code, unlocked_at').eq('user_id', userId),
      admin
        .from('community_posts')
        .select('id, user_id, post_type, title, message, badge_label, created_at')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(8),
    ]);

    if (!profile) return null;

    const postIds = (posts || []).map((p) => String(p.id));
    const { data: likes } =
      postIds.length > 0
        ? await admin.from('post_likes').select('post_id, user_id, created_at').in('post_id', postIds)
        : { data: [] as Array<Record<string, unknown>> };

    return {
      profile: {
        id: String(profile.id),
        username: String(profile.username),
        email: String(profile.email || `${String(profile.id)}@supabase.local`),
        fullName: String(profile.full_name),
        bio: String(profile.bio ?? ''),
        xp: Number(profile.xp ?? 0),
        streak: Number(profile.streak ?? 0),
        bestStreak: Number(profile.best_streak ?? 0),
        totalCompletedDays: Number(profile.total_completed_days ?? 0),
        totalPagesRead: Number(profile.total_pages_read ?? 0),
        totalJournalEntries: Number(profile.total_journal_entries ?? 0),
        avatar: { ...DEFAULT_AVATAR, ...((profile.avatar_config as Partial<AvatarConfig>) || {}) },
        preferences: {
          ...DEFAULT_PREFERENCES,
          ...((profile.preferences as Partial<UserPreferences>) || {}),
        },
        createdAt: String(profile.created_at || new Date().toISOString()),
      },
      medals: (medals || []).map((m) => ({
        code: String(m.medal_code),
        unlockedAt: String(m.unlocked_at),
      })),
      posts: (posts || []).map((p) => ({
        id: String(p.id),
        userId: String(p.user_id),
        postType: p.post_type as FeedPost['postType'],
        title: String(p.title),
        message: String(p.message),
        badgeLabel: String(p.badge_label),
        createdAt: String(p.created_at),
      })),
      likes: (likes || []).map((l) => ({
        postId: String(l.post_id),
        userId: String(l.user_id),
        createdAt: String(l.created_at || new Date().toISOString()),
      })),
    };
  } catch (err) {
    console.error('[SupabaseSync] Erro ao buscar perfil público:', err);
    return null;
  }
}

async function executeUpsert(
  client: SupabaseClient,
  table: string,
  payload: Record<string, unknown>,
  onConflict?: string
): Promise<{ ok: boolean; errorMessage?: string }> {
  if (
    table === 'profiles' &&
    typeof payload.id === 'string' &&
    (!payload.username || !payload.email || !payload.full_name)
  ) {
    const { id, ...updateFields } = payload;
    const updRes = await client.from('profiles').update(updateFields).eq('id', id);
    if (updRes.error) {
      return { ok: false, errorMessage: updRes.error.message };
    }
    return { ok: true };
  }

  const res = onConflict
    ? await client.from(table).upsert(payload, { onConflict })
    : await client.from(table).upsert(payload);

  if (
    res.error &&
    table === 'morning_tasks' &&
    (res.error.code === '42703' || /PGRST204|column|schema cache/i.test(res.error.message || ''))
  ) {
    console.warn(
      '[SupabaseSync] Fallback morning_tasks por coluna da Fase 5 ausente no schema:',
      res.error.message
    );
    const {
      routine_scope: _rs,
      task_format: _tf,
      youtube_url: _yu,
      youtube_video_id: _yv,
      reminder_enabled: _re,
      reminder_time: _rt,
      ...legacyTaskPayload
    } = payload;
    const fallback = onConflict
      ? await client.from(table).upsert(legacyTaskPayload, { onConflict })
      : await client.from(table).upsert(legacyTaskPayload);
    if (!fallback.error) return { ok: true };
    return { ok: false, errorMessage: fallback.error.message };
  }

  if (
    res.error &&
    table === 'journal_entries' &&
    (res.error.code === '42703' || /PGRST204|column|schema cache/i.test(res.error.message || ''))
  ) {
    console.warn(
      '[SupabaseSync] Fallback journal_entries por coluna ausente no schema:',
      res.error.message
    );
    const {
      reading_insights: _ri,
      morning_checkin: _mc,
      ...withoutMorningCols
    } = payload;
    const midFallback = onConflict
      ? await client.from(table).upsert(withoutMorningCols, { onConflict })
      : await client.from(table).upsert(withoutMorningCols);
    if (!midFallback.error) return { ok: true };

    const {
      dominant_feeling: _df,
      what_i_did: _wd,
      liked_most: _lm,
      disliked_most: _dm,
      feelings_notes: _fn,
      private_diary_text: _pd,
      ...corePayload
    } = withoutMorningCols;
    const fallback = onConflict
      ? await client.from(table).upsert(corePayload, { onConflict })
      : await client.from(table).upsert(corePayload);
    if (!fallback.error) return { ok: true };
    return { ok: false, errorMessage: fallback.error.message };
  }

  if (res.error) {
    return { ok: false, errorMessage: res.error.message };
  }
  return { ok: true };
}

type SupabaseErrorReporter = (op: 'upsert' | 'delete', table: string, errorMessage: string) => void;
let supabaseErrorReporter: SupabaseErrorReporter | null = null;

export function setSupabaseErrorReporter(reporter: SupabaseErrorReporter | null): void {
  supabaseErrorReporter = reporter;
}

export async function clearSupabaseSystemLogs(): Promise<void> {
  const client = getSupabaseAdmin();
  if (!client) return;
  try {
    await client.from('system_logs').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  } catch (err) {
    console.error('[SupabaseSync] Falha ao limpar system_logs no Supabase:', err);
  }
}

export async function syncRecordToSupabase(
  table: string,
  payload: Record<string, unknown>,
  onConflict?: string
): Promise<void> {
  const client = getSupabaseAdmin();
  if (!client) return;

  // Skip local demo seed accounts/posts with non-UUID identifiers cleanly
  // Note: group_id (desafios públicos) e user_id em system_logs (eventos de sistema/admin) podem ser null.
  const requiredUuidKeys =
    table === 'system_logs'
      ? ['id', 'post_id', 'follower_id', 'following_id', 'challenge_id']
      : ['id', 'user_id', 'post_id', 'follower_id', 'following_id', 'challenge_id'];
  const optionalUuidKeys =
    table === 'system_logs'
      ? ['user_id', 'group_id', 'goal_id', 'creator_id', 'partner_id', 'last_nudge_by']
      : ['group_id', 'goal_id', 'creator_id', 'partner_id', 'last_nudge_by'];

  if (hasNonUuidKeys(payload, requiredUuidKeys, optionalUuidKeys)) {
    return;
  }

  const runOnce = async (): Promise<boolean> => {
    const result = await executeUpsert(client, table, payload, onConflict);
    if (!result.ok) {
      console.error(`[SupabaseSync] Falha em upsert (${table}):`, result.errorMessage);
      if (table !== 'system_logs') {
        supabaseErrorReporter?.('upsert', table, result.errorMessage || 'Erro desconhecido em upsert');
      }
      return false;
    }
    return true;
  };

  try {
    const ok = await runOnce();
    if (!ok) {
      scheduleRetry(`upsert:${table}`, runOnce, 0);
    }
  } catch (err) {
    console.error(`[SupabaseSync] Exceção em upsert (${table}):`, err);
    if (table !== 'system_logs') {
      supabaseErrorReporter?.('upsert', table, err instanceof Error ? err.message : String(err));
    }
    scheduleRetry(`upsert:${table}`, runOnce, 0);
  }
}

export async function deleteRecordFromSupabase(
  table: string,
  match: Record<string, unknown>
): Promise<void> {
  const client = getSupabaseAdmin();
  if (!client) return;

  if (
    hasNonUuidKeys(match, [
      'id',
      'user_id',
      'post_id',
      'group_id',
      'follower_id',
      'following_id',
      'challenge_id',
    ])
  ) {
    return;
  }

  const runOnce = async (): Promise<boolean> => {
    let query = client.from(table).delete();
    for (const [k, v] of Object.entries(match)) {
      query = query.eq(k, v);
    }
    const { error } = await query;
    if (error) {
      console.error(`[SupabaseSync] Falha em delete (${table}):`, error.message);
      return false;
    }
    return true;
  };

  try {
    const ok = await runOnce();
    if (!ok) {
      scheduleRetry(`delete:${table}`, runOnce, 0);
    }
  } catch (err) {
    console.error(`[SupabaseSync] Exceção em delete (${table}):`, err);
    scheduleRetry(`delete:${table}`, runOnce, 0);
  }
}

export async function syncStarterDataToSupabase(params: {
  userId: string;
  goal: GoalLevel10;
  tasks: MorningTask[];
  affirmation: AffirmationItem;
}): Promise<void> {
  const client = getSupabaseAdmin();
  if (!client || !isValidUuid(params.userId)) return;

  const runOnce = async (): Promise<boolean> => {
    const { error: goalErr } = await client.from('goals_level10').upsert({
      id: params.goal.id,
      user_id: params.userId,
      title: params.goal.title,
      life_area: params.goal.lifeArea,
      current_score: params.goal.currentScore,
      target_score: params.goal.targetScore,
      deep_why: params.goal.deepWhy,
      identity_commitment: params.goal.identityCommitment,
      committed_action: params.goal.committedAction,
      frequency_label: params.goal.frequencyLabel,
      target_date: params.goal.targetDate,
      progress_pct: params.goal.progressPct,
      status: params.goal.status,
    });
    if (goalErr) {
      console.error('[SupabaseSync] Erro starter goal:', goalErr.message);
      return false;
    }

    if (params.tasks.length > 0) {
      const { error: tasksErr } = await client.from('morning_tasks').upsert(
        params.tasks.map((t) => ({
          id: t.id,
          user_id: params.userId,
          goal_id: t.goalId,
          title: t.title,
          description: t.description,
          saver_type: t.saverType,
          fiee: t.fiee,
          life_area: t.lifeArea,
          duration_minutes: t.durationMinutes,
          six_min_duration_seconds: t.sixMinDurationSeconds,
          scheduled_time: t.scheduledTime,
          priority: t.priority,
          target_metric_label: t.targetMetricLabel,
          target_metric_value: t.targetMetricValue,
          days_of_week: t.daysOfWeek,
          subtasks: t.subtasks,
          sort_order: t.sortOrder,
          is_default_book_task: t.isDefaultBookTask,
          active: t.active,
        }))
      );
      if (tasksErr) {
        console.error('[SupabaseSync] Erro starter tasks:', tasksErr.message);
        return false;
      }
    }

    const { error: affErr } = await client.from('affirmations').upsert({
      id: params.affirmation.id,
      user_id: params.userId,
      life_area: params.affirmation.lifeArea,
      what_i_want: params.affirmation.whatIWant,
      why_i_want_it: params.affirmation.whyIWantIt,
      who_i_commit_to_be: params.affirmation.whoICommitToBe,
      what_i_commit_to_do: params.affirmation.whatICommitToDo,
      inspiring_quote: params.affirmation.inspiringQuote,
      active: params.affirmation.active,
    });
    if (affErr) {
      console.error('[SupabaseSync] Erro starter affirmation:', affErr.message);
      return false;
    }
    return true;
  };

  try {
    const ok = await runOnce();
    if (!ok) {
      scheduleRetry(`starter:${params.userId}`, runOnce, 0);
    }
  } catch (err) {
    console.error('[SupabaseSync] Exceção starter data:', err);
    scheduleRetry(`starter:${params.userId}`, runOnce, 0);
  }
}

export async function fetchMoreCommunityPostsFromSupabase(
  beforeIso: string,
  limit = 20
): Promise<{
  posts: CommunitySupabaseSnapshot['posts'];
  likes: CommunitySupabaseSnapshot['likes'];
  profiles: CommunitySupabaseSnapshot['profiles'];
} | null> {
  const admin = getSupabaseAdmin();
  if (!admin || !beforeIso) return null;
  try {
    const safeLimit = Math.min(50, Math.max(1, limit));
    const { data: postRows, error } = await admin
      .from('community_posts')
      .select('id, user_id, post_type, title, message, badge_label, created_at')
      .lt('created_at', beforeIso)
      .order('created_at', { ascending: false })
      .limit(safeLimit);

    if (error || !postRows || postRows.length === 0) {
      return { posts: [], likes: [], profiles: [] };
    }

    const postIds = postRows.map((p) => String(p.id));
    const authorIds = Array.from(new Set(postRows.map((p) => String(p.user_id)).filter(isValidUuid)));
    const [{ data: likeRows }, { data: profileRows }] = await Promise.all([
      admin.from('post_likes').select('post_id, user_id, created_at').in('post_id', postIds),
      authorIds.length > 0
        ? admin
            .from('profiles')
            .select(
              'id, username, email, full_name, bio, xp, streak, best_streak, total_completed_days, total_pages_read, total_journal_entries, avatar_config, preferences, created_at'
            )
            .in('id', authorIds)
        : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
    ]);

    return {
      posts: postRows.map((p) => ({
        id: String(p.id),
        userId: String(p.user_id),
        postType: p.post_type as FeedPost['postType'],
        title: String(p.title),
        message: String(p.message),
        badgeLabel: String(p.badge_label),
        createdAt: String(p.created_at),
      })),
      likes: (likeRows || []).map((l) => ({
        postId: String(l.post_id),
        userId: String(l.user_id),
        createdAt: String(l.created_at || new Date().toISOString()),
      })),
      profiles: (profileRows || []).map((p) => ({
        id: String(p.id),
        username: String(p.username),
        email: String(p.email || `${String(p.id)}@supabase.local`),
        fullName: String(p.full_name),
        bio: String(p.bio ?? ''),
        xp: Number(p.xp ?? 0),
        streak: Number(p.streak ?? 0),
        bestStreak: Number(p.best_streak ?? 0),
        totalCompletedDays: Number(p.total_completed_days ?? 0),
        totalPagesRead: Number(p.total_pages_read ?? 0),
        totalJournalEntries: Number(p.total_journal_entries ?? 0),
        avatar: { ...DEFAULT_AVATAR, ...((p.avatar_config as Partial<AvatarConfig>) || {}) },
        preferences: {
          ...DEFAULT_PREFERENCES,
          ...((p.preferences as Partial<UserPreferences>) || {}),
        },
        createdAt: String(p.created_at || new Date().toISOString()),
      })),
    };
  } catch (err) {
    console.error('[SupabaseSync] Erro ao paginar posts antigos:', err);
    return null;
  }
}

export async function deactivateOtherReleasesInSupabase(activeVersionTag: string): Promise<boolean> {
  const admin = getSupabaseAdmin();
  if (!admin) return true;
  try {
    const { error } = await admin
      .from('app_releases')
      .update({ is_active: false })
      .neq('version_tag', activeVersionTag)
      .eq('is_active', true);
    if (error) {
      console.error('[SupabaseSync] Erro ao desativar releases anteriores:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[SupabaseSync] Exceção ao desativar releases anteriores:', err);
    return false;
  }
}

export async function verifySupabaseUserPassword(email: string, password: string): Promise<boolean> {
  const pub = getSupabasePublic();
  if (!pub) return false;
  try {
    const { data, error } = await pub.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    return Boolean(!error && data?.user);
  } catch {
    return false;
  }
}

export function subscribeToSupabaseCommunityRealtime(
  onChange: (change: SupabaseRealtimeChange) => void
): () => void {
  const admin = getSupabaseAdmin();
  if (!admin) return () => {};

  const tables: SupabaseRealtimeChange['table'][] = [
    'community_posts',
    'post_likes',
    'group_members',
    'group_messages',
    'accountability_groups',
    'user_follows',
    'community_challenges',
    'challenge_participants',
    'profiles',
    'user_medals',
    'daily_logs',
    'journal_entries',
    'morning_tasks',
    'goals_level10',
    'affirmations',
    'user_feedbacks',
    'app_releases',
    'weekly_league_members',
    'morning_pacts',
  ];

  let activeChannel: RealtimeChannel | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  let reconnectAttempt = 0;

  const connect = () => {
    if (stopped) return;
    if (activeChannel) {
      void admin.removeChannel(activeChannel);
      activeChannel = null;
    }

    const channel: RealtimeChannel = admin.channel(`ruptura-server-realtime-bridge-${Date.now()}`);
    activeChannel = channel;

    for (const table of tables) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table },
        (payload) => {
          onChange({
            table,
            eventType: payload.eventType as SupabaseRealtimeChange['eventType'],
            newRow: (payload.new as Record<string, unknown>) || null,
            oldRow: (payload.old as Record<string, unknown>) || null,
          });
        }
      );
    }

    channel.subscribe((status, err) => {
      if (stopped || activeChannel !== channel) return;
      if (status === 'SUBSCRIBED') {
        reconnectAttempt = 0;
        console.log('[SupabaseRealtime] Ponte servidor inscrita em tabelas comunitárias e privadas.');
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        console.error('[SupabaseRealtime] Queda na ponte servidor, agendando reconexão:', status, err?.message);
        if (!reconnectTimer) {
          const delayMs = computeRetryDelayMs(reconnectAttempt, 3000, 30000);
          reconnectAttempt += 1;
          reconnectTimer = setTimeout(() => {
            reconnectTimer = null;
            connect();
          }, delayMs);
          reconnectTimer.unref?.();
        }
      }
    });
  };

  connect();

  return () => {
    stopped = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (activeChannel) {
      void admin.removeChannel(activeChannel);
      activeChannel = null;
    }
  };
}

export async function deleteAuthUserFromSupabase(uid: string): Promise<boolean> {
  if (!isValidUuid(uid)) return false;
  const admin = getSupabaseAdmin();
  if (!admin) return false;
  try {
    const { error } = await admin.auth.admin.deleteUser(uid);
    if (error) {
      console.error('[SupabaseSync] Erro ao excluir usuário no Auth:', error.message);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[SupabaseSync] Exceção ao excluir usuário no Auth:', err);
    return false;
  }
}

export async function updateAuthUserCredentialsInSupabase(
  uid: string,
  params: { email?: string; password?: string }
): Promise<{ ok: boolean; error?: string }> {
  if (!isValidUuid(uid)) return { ok: true };
  const admin = getSupabaseAdmin();
  if (!admin) return { ok: true };

  try {
    const attrs: { email?: string; password?: string; email_confirm?: boolean } = {};
    if (params.email) {
      attrs.email = params.email.trim().toLowerCase();
      attrs.email_confirm = true;
    }
    if (params.password) {
      attrs.password = params.password;
    }

    if (Object.keys(attrs).length > 0) {
      const { error } = await admin.auth.admin.updateUserById(uid, attrs);
      if (error) {
        return { ok: false, error: error.message };
      }
    }

    if (params.email) {
      await admin
        .from('profiles')
        .update({ email: params.email.trim().toLowerCase(), updated_at: new Date().toISOString() })
        .eq('id', uid);
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erro ao atualizar credenciais no Supabase.',
    };
  }
}

export async function fetchProfilesByEmailsFromSupabase(
  emails: string[],
  excludeUserId: string
): Promise<
  Array<{
    id: string;
    email: string;
    username: string;
    fullName: string;
    bio: string;
    xp: number;
    streak: number;
    totalCompletedDays: number;
    avatar: AvatarConfig;
  }>
> {
  const admin = getSupabaseAdmin();
  const cleanEmails = Array.from(
    new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))
  ).slice(0, 150);
  if (!admin || cleanEmails.length === 0) return [];

  try {
    const { data, error } = await admin
      .from('profiles')
      .select('id, email, username, full_name, bio, xp, streak, total_completed_days, avatar_config')
      .in('email', cleanEmails);

    if (error || !data) return [];

    return data
      .filter((row) => String(row.id) !== excludeUserId)
      .map((row) => ({
        id: String(row.id),
        email: String(row.email || '').trim().toLowerCase(),
        username: String(row.username || ''),
        fullName: String(row.full_name || ''),
        bio: String(row.bio || ''),
        xp: Number(row.xp ?? 0),
        streak: Number(row.streak ?? 0),
        totalCompletedDays: Number(row.total_completed_days ?? 0),
        avatar: {
          ...DEFAULT_AVATAR,
          ...((row.avatar_config as Partial<AvatarConfig>) || {}),
        },
      }));
  } catch {
    return [];
  }
}

export async function pruneOperationalLogsInSupabase(daysToKeep = 30): Promise<void> {
  const admin = getSupabaseAdmin();
  if (!admin) return;
  try {
    const safeDays = Math.max(7, Math.min(365, Math.round(daysToKeep)));
    const { error } = await admin.rpc('prune_old_operational_logs', { p_days: safeDays });
    if (error) {
      console.warn('[SupabaseSync] Falha ao executar prune_old_operational_logs:', error.message);
    }
  } catch (err) {
    console.warn('[SupabaseSync] Exceção ao executar prune_old_operational_logs:', err);
  }
}

export async function fetchActiveReleaseFromSupabase(): Promise<{
  versionTag: string;
  notes: string;
  validatedBy: string;
  validatedAt: string;
} | null> {
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  try {
    const { data, error } = await admin
      .from('app_releases')
      .select('version_tag, notes, validated_by, validated_at')
      .eq('is_active', true)
      .order('validated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data || !data.version_tag) return null;
    return {
      versionTag: String(data.version_tag),
      notes: String(data.notes ?? ''),
      validatedBy: String(data.validated_by ?? 'admin'),
      validatedAt: String(data.validated_at ?? new Date().toISOString()),
    };
  } catch {
    return null;
  }
}

export async function fetchPregeneratedAiMessageFromSupabase(cacheKey: string): Promise<{
  cacheKey: string;
  userId: string;
  triggerType: string;
  title: string;
  body: string;
  angryPhrase: string | null;
  source: 'gemini' | 'fallback';
  createdAt: string;
} | null> {
  const admin = getSupabaseAdmin();
  if (!admin || !cacheKey) return null;
  try {
    const { data, error } = await admin
      .from('ai_pregenerated_queue')
      .select('cache_key, user_id, trigger_type, title, body, angry_phrase, source, created_at')
      .eq('cache_key', cacheKey)
      .maybeSingle();

    if (error || !data || !data.body) return null;
    return {
      cacheKey: String(data.cache_key),
      userId: String(data.user_id),
      triggerType: String(data.trigger_type || 'daily_welcome'),
      title: String(data.title || ''),
      body: String(data.body || ''),
      angryPhrase: data.angry_phrase ? String(data.angry_phrase) : null,
      source: data.source === 'gemini' ? 'gemini' : 'fallback',
      createdAt: String(data.created_at || new Date().toISOString()),
    };
  } catch {
    return null;
  }
}

export async function hasCareNotificationInSupabase(
  userId: string,
  eventKey: string,
  withinMinutes: number
): Promise<boolean> {
  const admin = getSupabaseAdmin();
  if (!admin || !isValidUuid(userId) || !eventKey) return false;
  try {
    const cutoffIso = new Date(Date.now() - withinMinutes * 60_000).toISOString();
    const { data, error } = await admin
      .from('ai_care_log')
      .select('id')
      .eq('user_id', userId)
      .eq('event_key', eventKey)
      .gte('created_at', cutoffIso)
      .limit(1);

    if (error || !data) return false;
    return data.length > 0;
  } catch {
    return false;
  }
}

export function extractVisionBoardStoragePath(
  userId: string,
  item: { url?: string | null; storagePath?: string | null }
): string | null {
  if (!isValidUuid(userId)) return null;
  const prefix = `${userId}/`;
  if (
    typeof item.storagePath === 'string' &&
    item.storagePath.startsWith(prefix) &&
    !item.storagePath.includes('..') &&
    /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+$/.test(item.storagePath)
  ) {
    return item.storagePath;
  }
  if (typeof item.url === 'string' && item.url.includes('/storage/v1/object/sign/vision-board/')) {
    try {
      const u = new URL(item.url);
      const marker = '/storage/v1/object/sign/vision-board/';
      const idx = u.pathname.indexOf(marker);
      if (idx >= 0) {
        const candidate = decodeURIComponent(u.pathname.slice(idx + marker.length));
        if (
          candidate.startsWith(prefix) &&
          !candidate.includes('..') &&
          /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+$/.test(candidate)
        ) {
          return candidate;
        }
      }
    } catch {
      return null;
    }
  }
  return null;
}

function getSignedUrlExpiryMs(rawUrl: string): number | null {
  try {
    const u = new URL(rawUrl);
    const token = u.searchParams.get('token');
    if (!token) return null;
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const payloadJson = Buffer.from(parts[1], 'base64url').toString('utf8');
    const payload = JSON.parse(payloadJson) as { exp?: number };
    return typeof payload.exp === 'number' && Number.isFinite(payload.exp) ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export async function refreshVisionBoardSignedUrls(
  userId: string,
  visionBoard: NonNullable<UserPreferences['visionBoard']>
): Promise<{ visionBoard: NonNullable<UserPreferences['visionBoard']>; refreshed: boolean }> {
  const admin = getSupabaseAdmin();
  if (!admin || !isValidUuid(userId) || !Array.isArray(visionBoard.items) || visionBoard.items.length === 0) {
    return { visionBoard, refreshed: false };
  }

  let refreshed = false;
  const minRemainingMs = 30 * 24 * 60 * 60 * 1000; // Renova quando faltam menos de 30 dias
  const nextItems = await Promise.all(
    visionBoard.items.map(async (item) => {
      const storagePath = extractVisionBoardStoragePath(userId, item);
      if (!storagePath) return item;

      const expMs = getSignedUrlExpiryMs(item.url);
      const needsRenewal = expMs === null || expMs - Date.now() < minRemainingMs;
      if (!needsRenewal) {
        if (item.storagePath !== storagePath) {
          refreshed = true;
          return { ...item, storagePath };
        }
        return item;
      }

      try {
        const { data: signed, error } = await admin.storage
          .from('vision-board')
          .createSignedUrl(storagePath, 31_536_000);
        if (!error && signed?.signedUrl) {
          refreshed = true;
          return {
            ...item,
            url: signed.signedUrl,
            thumbUrl: signed.signedUrl,
            storagePath,
            source: 'upload' as const,
          };
        }
      } catch {
        // Mantém URL atual caso haja falha transitória de rede
      }
      return item.storagePath ? item : { ...item, storagePath };
    })
  );

  return {
    visionBoard: {
      ...visionBoard,
      items: nextItems,
    },
    refreshed,
  };
}

export async function deleteVisionBoardObjectsFromSupabase(
  userId: string,
  storagePaths: string[]
): Promise<number> {
  const admin = getSupabaseAdmin();
  if (!admin || !isValidUuid(userId) || storagePaths.length === 0) return 0;
  const prefix = `${userId}/`;
  const safePaths = Array.from(
    new Set(
      storagePaths
        .map((p) => (typeof p === 'string' ? p.trim() : ''))
        .filter(
          (p) =>
            p.startsWith(prefix) &&
            !p.includes('..') &&
            /^[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+$/.test(p)
        )
    )
  );
  if (safePaths.length === 0) return 0;
  try {
    const { data, error } = await admin.storage.from('vision-board').remove(safePaths);
    if (error) {
      console.warn('[Supabase Storage] vision-board remove skipped:', error.message);
      return 0;
    }
    return data?.length ?? 0;
  } catch {
    return 0;
  }
}

export async function sendSupabasePasswordRecoveryEmail(
  identifier: string,
  redirectTo: string
): Promise<{ ok: boolean; error?: string }> {
  const admin = getSupabaseAdmin();
  const pub = getSupabasePublic();
  if (!admin || !pub) {
    return { ok: false, error: 'Serviço de recuperação de senha em nuvem não configurado.' };
  }
  try {
    let emailToUse = identifier.trim().toLowerCase();
    if (!emailToUse.includes('@')) {
      const { data: profLookup } = await admin
        .from('profiles')
        .select('email')
        .eq('username', emailToUse)
        .maybeSingle();
      if (!profLookup?.email) {
        // Não vaza enumeração de usuários
        return { ok: true };
      }
      emailToUse = String(profLookup.email).trim().toLowerCase();
    }

    const { error } = await pub.auth.resetPasswordForEmail(emailToUse, { redirectTo });
    if (error) {
      console.warn('[SupabaseAuth] resetPasswordForEmail warning:', error.message);
    }
    return { ok: true };
  } catch (err) {
    console.warn('[SupabaseAuth] resetPasswordForEmail exception:', err);
    return { ok: true };
  }
}

export async function verifySupabaseRecoveryAccessToken(
  accessToken: string
): Promise<{ uid: string; email: string } | null> {
  const admin = getSupabaseAdmin();
  if (!admin || !accessToken || accessToken.length < 20) return null;
  try {
    const parts = accessToken.split('.');
    if (parts.length !== 3) return null;
    const payloadJson = Buffer.from(parts[1], 'base64url').toString('utf8');
    const payload = JSON.parse(payloadJson) as {
      amr?: Array<{ method?: string } | string>;
    };
    if (!Array.isArray(payload.amr) || payload.amr.length === 0) {
      return null;
    }
    const hasRecoveryMethod = payload.amr.some((entry) => {
      const m = typeof entry === 'string' ? entry : entry?.method;
      return m === 'recovery' || m === 'otp';
    });
    if (!hasRecoveryMethod) {
      return null;
    }
    const { data, error } = await admin.auth.getUser(accessToken);
    if (error || !data?.user?.id || !isValidUuid(data.user.id)) {
      return null;
    }
    return {
      uid: data.user.id,
      email: String(data.user.email || '').toLowerCase(),
    };
  } catch {
    return null;
  }
}

export async function uploadVisionBoardImageToSupabase(
  userId: string,
  dataUrl: string
): Promise<{ url: string; storagePath: string } | null> {
  const admin = getSupabaseAdmin();
  if (!admin || !isValidUuid(userId)) return null;

  const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl.trim());
  if (!match) return null;

  const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.byteLength === 0 || buffer.byteLength > 4 * 1024 * 1024) {
    return null;
  }

  const storagePath = `${userId}/${crypto.randomUUID()}.${ext}`;
  try {
    const { error: uploadErr } = await admin.storage
      .from('vision-board')
      .upload(storagePath, buffer, {
        contentType: mime,
        upsert: false,
      });

    if (uploadErr) {
      console.warn('[Supabase Storage] vision-board upload skipped:', uploadErr.message);
      return null;
    }

    // Signed URL válida por 1 ano (31536000s) para acesso privado autenticado
    const { data: signed, error: signErr } = await admin.storage
      .from('vision-board')
      .createSignedUrl(storagePath, 31_536_000);

    if (signErr || !signed?.signedUrl) {
      console.warn('[Supabase Storage] vision-board sign skipped:', signErr?.message);
      return null;
    }

    return { url: signed.signedUrl, storagePath };
  } catch (err) {
    console.warn('[Supabase Storage] vision-board exception:', err instanceof Error ? err.message : String(err));
    return null;
  }
}

export async function fetchLeaguesAndPactsFromSupabase(): Promise<{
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
} | null> {
  const admin = getSupabaseAdmin();
  if (!admin) return null;
  try {
    const [{ data: leagueRows, error: lErr }, { data: pactRows, error: pErr }] = await Promise.all([
      admin
        .from('weekly_league_members')
        .select('id, week_key, tier, bucket_index, user_id, weekly_xp, promoted, relegated, reward_claimed, joined_at, updated_at')
        .order('updated_at', { ascending: false })
        .limit(1000),
      admin
        .from('morning_pacts')
        .select('id, invite_code, creator_id, partner_id, status, duo_streak, best_duo_streak, last_both_completed_date, last_nudge_by, last_nudge_date, milestone_7_claimed, created_at, updated_at')
        .order('updated_at', { ascending: false })
        .limit(500),
    ]);

    if (lErr && pErr) return null;
    return {
      leagues: (leagueRows || []).map((r) => ({
        id: String(r.id),
        week_key: String(r.week_key),
        tier: String(r.tier || 'bronze'),
        bucket_index: Number(r.bucket_index ?? 0),
        user_id: String(r.user_id),
        weekly_xp: Number(r.weekly_xp ?? 0),
        promoted: Boolean(r.promoted),
        relegated: Boolean(r.relegated),
        reward_claimed: Boolean(r.reward_claimed),
        joined_at: String(r.joined_at || new Date().toISOString()),
        updated_at: String(r.updated_at || new Date().toISOString()),
      })),
      pacts: (pactRows || []).map((p) => ({
        id: String(p.id),
        invite_code: String(p.invite_code),
        creator_id: String(p.creator_id),
        partner_id: p.partner_id ? String(p.partner_id) : null,
        status: String(p.status || 'pending'),
        duo_streak: Number(p.duo_streak ?? 0),
        best_duo_streak: Number(p.best_duo_streak ?? 0),
        last_both_completed_date: p.last_both_completed_date ? String(p.last_both_completed_date) : null,
        last_nudge_by: p.last_nudge_by ? String(p.last_nudge_by) : null,
        last_nudge_date: p.last_nudge_date ? String(p.last_nudge_date) : null,
        milestone_7_claimed: Boolean(p.milestone_7_claimed),
        created_at: String(p.created_at || new Date().toISOString()),
        updated_at: String(p.updated_at || new Date().toISOString()),
      })),
    };
  } catch {
    return null;
  }
}
