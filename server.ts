import 'dotenv/config';
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import * as webpush from 'web-push';
import { WebSocket, WebSocketServer } from 'ws';
import {
  extractTokenFromRequest,
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './src/server/auth';
import {
  createUserStarterData,
  db,
  deletePushSubscription,
  deletePushSubscriptionByEndpoint,
  deleteUserAccountLocal,
  exportUserArchive,
  getAccountabilityGroups,
  getAllPushSubscriptionsForScheduler,
  getCommunityChallenges,
  getCommunityFeed,
  getLeaderboard,
  getOrCreateAppSetting,
  getPublicProfile,
  getSocialConnections,
  getUserHistoryRange,
  getUserPushSubscriptions,
  getUserWorkspace,
  initDatabase,
  mapUserRow,
  markPushSubscriptionSentDate,
  mergeCommunitySnapshotIntoSqlite,
  mergePublicProfileSnapshotIntoSqlite,
  mergeUserHistoryRangeIntoSqlite,
  syncUserMedals,
  upsertHydratedUserFromSupabase,
  upsertPushSubscription,
} from './src/server/db';
import {
  buildDailyLogSupabasePayload,
  computeLocalTimeAtOffset,
  createRateLimiter,
  isValidUuid,
} from './src/server/serverUtils';
import {
  deleteAuthUserFromSupabase,
  deleteRecordFromSupabase,
  fetchCommunitySnapshotFromSupabase,
  fetchPublicProfileSnapshotFromSupabase,
  fetchUserHistoryRangeFromSupabase,
  hydrateUserFromSupabaseById,
  hydrateUserFromSupabaseLogin,
  isSupabaseConfigured,
  subscribeToSupabaseCommunityRealtime,
  syncRecordToSupabase,
  syncRegisterToSupabase,
  syncStarterDataToSupabase,
} from './src/server/supabaseAdapter';
import {
  DEFAULT_AVATAR,
  DEFAULT_PREFERENCES,
  MEDAL_CATALOG,
  buildShareableAchievements,
  calculateNmaScore,
  deterministicAchievementUuid,
  evaluateContextualReminder,
  getLocalIsoDate,
  shouldFireScheduledReminder,
} from './src/utils/miracleRules';
import { normalizeAvatarConfig } from './src/utils/avatarCatalog';

interface AuthedRequest extends Request {
  userId?: string;
}

interface HeartbeatWebSocket extends WebSocket {
  isAlive?: boolean;
  userId?: string;
}

initDatabase();

function resolveVapidConfig(): { publicKey: string; privateKey: string; subject: string } {
  const envPublic = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  const rawSubject = process.env.VAPID_SUBJECT?.trim() || 'mailto:auroran10miracle@gmail.com';
  const subject =
    rawSubject.startsWith('mailto:') || rawSubject.startsWith('https://')
      ? rawSubject
      : `mailto:${rawSubject}`;

  if (envPublic && envPrivate) {
    return { publicKey: envPublic, privateKey: envPrivate, subject };
  }

  let cachedGenerated: { publicKey: string; privateKey: string } | null = null;
  const ensureGenerated = () => {
    if (!cachedGenerated) {
      cachedGenerated = webpush.generateVAPIDKeys();
    }
    return cachedGenerated;
  };

  const publicKey = getOrCreateAppSetting('vapid_public_key', () => ensureGenerated().publicKey);
  const privateKey = getOrCreateAppSetting('vapid_private_key', () => ensureGenerated().privateKey);
  return { publicKey, privateKey, subject };
}

const vapidConfig = resolveVapidConfig();
try {
  webpush.setVapidDetails(vapidConfig.subject, vapidConfig.publicKey, vapidConfig.privateKey);
} catch (err) {
  console.error('[WebPush] Falha ao configurar chaves VAPID:', err);
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 25,
});

function rateLimitAuth(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const result = authRateLimiter.check(`auth:${ip}`);
  if (!result.allowed) {
    res.setHeader('Retry-After', String(result.retryAfterSeconds));
    res.status(429).json({
      error: `Muitas tentativas de acesso. Aguarde ${result.retryAfterSeconds}s e tente novamente.`,
    });
    return;
  }
  next();
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcastWs(payload: Record<string, unknown>): void {
  const serialized = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(serialized);
    }
  }
}

function broadcastToUser(userId: string, payload: Record<string, unknown>): void {
  if (!userId) return;
  const serialized = JSON.stringify(payload);
  for (const client of wss.clients) {
    const hb = client as HeartbeatWebSocket;
    if (hb.readyState === WebSocket.OPEN && hb.userId === userId) {
      hb.send(serialized);
    }
  }
}

wss.on('connection', (socket: HeartbeatWebSocket, req) => {
  socket.isAlive = true;
  try {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const queryToken = url.searchParams.get('token');
    const token = queryToken || extractTokenFromRequest(req as unknown as Request);
    const payload = verifySessionToken(token);
    if (payload?.userId) {
      socket.userId = payload.userId;
    }
  } catch {
    // Allow anonymous presence connection while omitting private workspace sync
  }
  socket.on('pong', () => {
    socket.isAlive = true;
  });
  broadcastWs({ type: 'presence:count', onlineCount: wss.clients.size });
  socket.on('close', () => {
    broadcastWs({ type: 'presence:count', onlineCount: wss.clients.size });
  });
});

const wsHeartbeatInterval = setInterval(() => {
  for (const client of wss.clients) {
    const hbClient = client as HeartbeatWebSocket;
    if (hbClient.isAlive === false) {
      hbClient.terminate();
      continue;
    }
    hbClient.isAlive = false;
    hbClient.ping();
  }
}, 25000);
wsHeartbeatInterval.unref?.();

wss.on('close', () => {
  clearInterval(wsHeartbeatInterval);
});

let lastCommunitySyncAt = 0;
let inflightCommunitySync: Promise<void> | null = null;

async function syncCommunityFromSupabase(force = false): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const now = Date.now();
  if (!force && now - lastCommunitySyncAt < 5000) {
    return;
  }
  if (inflightCommunitySync) {
    return inflightCommunitySync;
  }
  inflightCommunitySync = (async () => {
    try {
      const snapshot = await fetchCommunitySnapshotFromSupabase();
      if (snapshot) {
        mergeCommunitySnapshotIntoSqlite(snapshot);
        lastCommunitySyncAt = Date.now();
      }
    } finally {
      inflightCommunitySync = null;
    }
  })();
  return inflightCommunitySync;
}

function setAuthCookie(res: Response, token: string): void {
  res.cookie('an10_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 1000 * 60 * 60 * 24 * 30,
  });
}

async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractTokenFromRequest(req);
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'Sessão expirada ou não autenticada.' });
      return;
    }
    let userExists = db.prepare('SELECT id FROM users WHERE id = ?').get(payload.userId) as
      | { id: string }
      | undefined;

    if (!userExists && isSupabaseConfigured() && isValidUuid(payload.userId)) {
      const hydrated = await hydrateUserFromSupabaseById(payload.userId);
      if (hydrated) {
        upsertHydratedUserFromSupabase(hydrated);
        userExists = { id: hydrated.uid };
      }
    }

    if (!userExists) {
      res.status(401).json({ error: 'Usuário não encontrado.' });
      return;
    }
    req.userId = payload.userId;
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    res.status(500).json({ error: 'Erro ao validar sessão.' });
  }
}

function recomputeUserConsistencyStats(userId: string, referenceDate?: string): void {
  const completedRows = db
    .prepare('SELECT log_date FROM daily_logs WHERE user_id = ? AND routine_completed = 1 ORDER BY log_date DESC')
    .all(userId) as Array<{ log_date: string }>;

  const completedSet = new Set(completedRows.map((r) => r.log_date));
  const totalCompletedDays = completedSet.size;

  const validRef =
    typeof referenceDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(referenceDate)
      ? referenceDate
      : getLocalIsoDate(new Date());
  const anchorDate = new Date(`${validRef}T12:00:00`);
  const today = getLocalIsoDate(anchorDate);
  const yesterdayDt = new Date(anchorDate);
  yesterdayDt.setDate(yesterdayDt.getDate() - 1);
  const yesterday = getLocalIsoDate(yesterdayDt);

  let streak = 0;
  let cursor: Date | null = null;
  if (completedSet.has(today)) {
    cursor = new Date(anchorDate);
  } else if (completedSet.has(yesterday)) {
    cursor = yesterdayDt;
  }

  while (cursor) {
    const iso = getLocalIsoDate(cursor);
    if (completedSet.has(iso)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  const userRow = db.prepare('SELECT best_streak FROM users WHERE id = ?').get(userId) as {
    best_streak: number;
  };
  const bestStreak = Math.max(Number(userRow?.best_streak ?? 0), streak, totalCompletedDays > 0 ? 1 : 0);

  const pagesFromJournals = db
    .prepare('SELECT COALESCE(SUM(pages_read), 0) as p FROM journal_entries WHERE user_id = ?')
    .get(userId) as { p: number };
  const pagesFromLogs = db
    .prepare('SELECT COALESCE(SUM(pages_read_today), 0) as p FROM daily_logs WHERE user_id = ?')
    .get(userId) as { p: number };
  const journalCountRow = db
    .prepare('SELECT COUNT(*) as c FROM journal_entries WHERE user_id = ?')
    .get(userId) as { c: number };

  const totalPagesRead = Math.max(Number(pagesFromJournals.p ?? 0), Number(pagesFromLogs.p ?? 0));

  db.prepare(`
    UPDATE users
    SET streak = ?, best_streak = ?, total_completed_days = ?, total_pages_read = ?, total_journal_entries = ?
    WHERE id = ?
  `).run(
    streak,
    bestStreak,
    totalCompletedDays,
    totalPagesRead,
    Number(journalCountRow.c ?? 0),
    userId
  );

  const statsRow = db
    .prepare('SELECT xp FROM users WHERE id = ?')
    .get(userId) as { xp: number } | undefined;
  void syncRecordToSupabase('profiles', {
    id: userId,
    xp: Number(statsRow?.xp ?? 0),
    streak,
    best_streak: bestStreak,
    total_completed_days: totalCompletedDays,
    total_pages_read: totalPagesRead,
    total_journal_entries: Number(journalCountRow.c ?? 0),
    updated_at: new Date().toISOString(),
  });
}

function awardMedalsAndNotify(userId: string, allowAutoShare: boolean): string[] {
  const newMedals = syncUserMedals(userId);
  if (newMedals.length > 0) {
    const unlockedIso = new Date().toISOString();
    for (const code of newMedals) {
      void syncRecordToSupabase(
        'user_medals',
        { user_id: userId, medal_code: code, unlocked_at: unlockedIso },
        'user_id,medal_code'
      );
    }
  }
  if (newMedals.length > 0 && allowAutoShare) {
    for (const code of newMedals) {
      const medalInfo = MEDAL_CATALOG.find((m) => m.code === code);
      if (!medalInfo) continue;
      const postId = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const title = `Conquistou a medalha ${medalInfo.title}`;
      const message = medalInfo.description;
      const badgeLabel = `Medalha · ${medalInfo.tier.toUpperCase()}`;
      db.prepare(
        'INSERT INTO community_posts (id, user_id, post_type, title, message, badge_label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(postId, userId, 'medal_unlocked', title, message, badgeLabel, nowIso);

      void syncRecordToSupabase('community_posts', {
        id: postId,
        user_id: userId,
        post_type: 'medal_unlocked',
        title,
        message,
        badge_label: badgeLabel,
        created_at: nowIso,
      });

      const post = getCommunityFeed(userId).find((p) => p.id === postId);
      if (post) {
        broadcastWs({ type: 'feed:new', post });
      }
    }
  }
  return newMedals;
}

function autoAdvanceUserChallenges(
  userId: string,
  challengeTypes: string[],
  delta: number
): void {
  if (delta <= 0 || challengeTypes.length === 0) return;
  const nowIso = new Date().toISOString();
  const placeholders = challengeTypes.map(() => '?').join(', ');
  const rows = db
    .prepare(`
      SELECT cp.challenge_id, cp.contribution_value, cp.joined_at
      FROM challenge_participants cp
      JOIN community_challenges cc ON cc.id = cp.challenge_id
      WHERE cp.user_id = ? AND cc.challenge_type IN (${placeholders})
    `)
    .all(userId, ...challengeTypes) as Array<{
    challenge_id: string;
    contribution_value: number;
    joined_at: string;
  }>;

  for (const r of rows) {
    const nextVal = Math.max(0, Number(r.contribution_value ?? 0) + delta);
    db.prepare(
      'UPDATE challenge_participants SET contribution_value = ?, updated_at = ? WHERE challenge_id = ? AND user_id = ?'
    ).run(nextVal, nowIso, r.challenge_id, userId);

    void syncRecordToSupabase(
      'challenge_participants',
      {
        challenge_id: r.challenge_id,
        user_id: userId,
        contribution_value: nextVal,
        joined_at: r.joined_at || nowIso,
        updated_at: nowIso,
      },
      'challenge_id,user_id'
    );
  }
}

// Health check & Cron-Job Keep-Alive endpoints (prevents Render free/MVP spin-down)
function handleKeepAlive(_req: Request, res: Response): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  let sqliteOk = false;
  try {
    const row = db.prepare('SELECT 1 as ok').get() as { ok: number } | undefined;
    sqliteOk = row?.ok === 1;
  } catch {
    sqliteOk = false;
  }

  res.status(200).json({
    status: 'ok',
    alive: true,
    service: 'aurora-nivel-10',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    memoryRssMb: Math.round((process.memoryUsage().rss / 1024 / 1024) * 10) / 10,
    sqliteOk,
    onlineClients: wss.clients.size,
    supabaseConfigured: isSupabaseConfigured(),
  });
}

app.get(['/api/health', '/api/cron/keep-alive', '/api/ping'], handleKeepAlive);
app.head(['/api/health', '/api/cron/keep-alive', '/api/ping'], (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.status(200).end();
});

function buildFullWorkspace(userId: string) {
  const workspace = getUserWorkspace(userId);
  if (!workspace) return null;
  const feedSlice = getCommunityFeed(userId, 21);
  return {
    ...workspace,
    communityFeed: feedSlice.slice(0, 20),
    communityFeedHasMore: feedSlice.length > 20,
    leaderboard: getLeaderboard(12),
    groups: getAccountabilityGroups(userId),
    socialConnections: getSocialConnections(userId),
    challenges: getCommunityChallenges(userId),
    onlineCount: wss.clients.size,
  };
}

// Non-failing session check on boot (avoids 401 console errors when logged out)
app.get('/api/auth/session', async (req, res) => {
  try {
    const token = extractTokenFromRequest(req);
    const payload = verifySessionToken(token);
    if (!payload) {
      res.json({ authenticated: false });
      return;
    }

    if (isSupabaseConfigured() && isValidUuid(payload.userId)) {
      const hydrated = await hydrateUserFromSupabaseById(payload.userId);
      if (hydrated) {
        upsertHydratedUserFromSupabase(hydrated);
      }
      await syncCommunityFromSupabase();
    }

    const workspace = buildFullWorkspace(payload.userId);
    if (!workspace) {
      res.json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true, workspace });
  } catch (err) {
    console.error('Session restore error:', err);
    res.json({ authenticated: false });
  }
});

// Auth: instant registration without email confirmation
app.post('/api/auth/register', rateLimitAuth, async (req, res) => {
  try {
    const { fullName, username, email, password } = req.body as {
      fullName?: string;
      username?: string;
      email?: string;
      password?: string;
    };

    const cleanName = (fullName || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanUsername = (username || cleanEmail.split('@')[0] || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '');

    if (cleanName.length < 2) {
      res.status(400).json({ error: 'Informe seu nome completo (mínimo 2 caracteres).' });
      return;
    }
    if (!cleanEmail.includes('@') || cleanEmail.length < 5) {
      res.status(400).json({ error: 'Informe um e-mail válido.' });
      return;
    }
    if (!cleanUsername || cleanUsername.length < 3) {
      res.status(400).json({ error: 'Nome de usuário precisa ter ao menos 3 caracteres válidos.' });
      return;
    }
    if (!password || password.length < 6) {
      res.status(400).json({ error: 'A senha deve ter no mínimo 6 caracteres.' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = ? OR LOWER(username) = ?')
      .get(cleanEmail, cleanUsername) as { id: string } | undefined;
    if (existing) {
      res.status(409).json({ error: 'E-mail ou nome de usuário já está em uso.' });
      return;
    }

    const defaultBio = 'Em jornada no Desafio de 30 Dias · O Milagre da Manhã.';
    const initialPreferences = { ...DEFAULT_PREFERENCES, avatarSetupDone: false };
    const sbResult = await syncRegisterToSupabase({
      email: cleanEmail,
      password,
      username: cleanUsername,
      fullName: cleanName,
      bio: defaultBio,
      avatar: DEFAULT_AVATAR,
      preferences: initialPreferences,
    });
    if (isSupabaseConfigured() && !sbResult.uid && sbResult.error) {
      res.status(409).json({ error: 'Não foi possível criar usuário no Supabase: ' + sbResult.error });
      return;
    }

    const userId = sbResult.uid || crypto.randomUUID();
    const passHash = hashPassword(password);
    const nowIso = new Date().toISOString();

    db.prepare(`
      INSERT INTO users (id, username, email, password_hash, full_name, bio, xp, streak, best_streak, total_completed_days, total_pages_read, total_journal_entries, avatar_json, preferences_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0, 0, 0, 0, ?, ?, ?)
    `).run(
      userId,
      cleanUsername,
      cleanEmail,
      passHash,
      cleanName,
      defaultBio,
      JSON.stringify(DEFAULT_AVATAR),
      JSON.stringify(initialPreferences),
      nowIso
    );

    const starter = createUserStarterData(userId);
    void syncStarterDataToSupabase({
      userId,
      goal: starter.goal,
      tasks: starter.tasks,
      affirmation: starter.affirmation,
    });

    const token = signSessionToken(userId, cleanUsername);
    setAuthCookie(res, token);

    const workspace = buildFullWorkspace(userId);
    res.status(201).json({ token, workspace });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Erro interno ao criar conta.' });
  }
});

// Auth: Login with email OR username (falls back to Supabase Auth hydration if container restarted)
app.post('/api/auth/login', rateLimitAuth, async (req, res) => {
  try {
    const { identifier, email, password } = req.body as {
      identifier?: string;
      email?: string;
      password?: string;
    };
    const rawId = (identifier || email || '').trim().toLowerCase();
    if (!rawId || !password) {
      res.status(400).json({ error: 'Informe seu usuário/e-mail e senha.' });
      return;
    }

    let row = db
      .prepare('SELECT * FROM users WHERE LOWER(email) = ? OR LOWER(username) = ?')
      .get(rawId, rawId) as Record<string, unknown> | undefined;

    const localPasswordValid = Boolean(row && verifyPassword(password, String(row.password_hash)));

    if (!localPasswordValid && isSupabaseConfigured()) {
      const hydrated = await hydrateUserFromSupabaseLogin(rawId, password);
      if (hydrated) {
        upsertHydratedUserFromSupabase(hydrated, password);
        row = db.prepare('SELECT * FROM users WHERE id = ?').get(hydrated.uid) as
          | Record<string, unknown>
          | undefined;
      }
    } else if (localPasswordValid && row && isSupabaseConfigured() && isValidUuid(String(row.id))) {
      const hydrated = await hydrateUserFromSupabaseById(String(row.id));
      if (hydrated) {
        upsertHydratedUserFromSupabase(hydrated, password);
      }
    }

    if (!row || !verifyPassword(password, String(row.password_hash))) {
      res.status(401).json({ error: 'Credenciais inválidas. Confira usuário e senha.' });
      return;
    }

    await syncCommunityFromSupabase();

    const userId = String(row.id);
    const username = String(row.username);
    const token = signSessionToken(userId, username);
    setAuthCookie(res, token);
    const workspace = buildFullWorkspace(userId);
    res.json({ token, workspace });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Erro interno ao entrar.' });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie('an10_token', {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
  res.json({ ok: true });
});

// Full authenticated workspace snapshot
app.get('/api/workspace', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  if (isSupabaseConfigured()) {
    await syncCommunityFromSupabase();
  }
  const workspace = buildFullWorkspace(userId);
  if (!workspace) {
    res.status(404).json({ error: 'Perfil não encontrado.' });
    return;
  }
  res.json(workspace);
});

// Extended historical range (calendar months & 90d+ consistency charts)
app.get('/api/history/range', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const start = String(req.query.start || '').trim();
  const end = String(req.query.end || '').trim();
  const isoPattern = /^\d{4}-\d{2}-\d{2}$/;
  if (!isoPattern.test(start) || !isoPattern.test(end) || start > end) {
    res.status(400).json({ error: 'Informe start e end válidos no formato YYYY-MM-DD.' });
    return;
  }

  if (isSupabaseConfigured() && isValidUuid(userId)) {
    const remote = await fetchUserHistoryRangeFromSupabase(userId, start, end);
    if (remote) {
      mergeUserHistoryRangeIntoSqlite(userId, remote.logs, remote.journals);
    }
  }

  const rangeData = getUserHistoryRange(userId, start, end);
  res.json(rangeData);
});

// Profile, Avatar & Preferences customization
app.patch('/api/profile', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }
  const current = mapUserRow(row);
  const { fullName, bio, avatar, preferences } = req.body as {
    fullName?: string;
    bio?: string;
    avatar?: Record<string, unknown>;
    preferences?: Record<string, unknown>;
  };

  const nextFullName = typeof fullName === 'string' && fullName.trim().length >= 2 ? fullName.trim() : current.fullName;
  const nextBio = typeof bio === 'string' ? bio.trim().slice(0, 320) : current.bio;
  const nextAvatar = avatar ? normalizeAvatarConfig({ ...current.avatar, ...avatar }) : current.avatar;
  const nextPrefs = preferences ? { ...current.preferences, ...preferences } : current.preferences;

  db.prepare('UPDATE users SET full_name = ?, bio = ?, avatar_json = ?, preferences_json = ? WHERE id = ?').run(
    nextFullName,
    nextBio,
    JSON.stringify(nextAvatar),
    JSON.stringify(nextPrefs),
    userId
  );

  await syncRecordToSupabase('profiles', {
    id: userId,
    username: current.username,
    email: current.email,
    full_name: nextFullName,
    bio: nextBio,
    avatar_config: nextAvatar,
    preferences: nextPrefs,
    share_achievements: nextPrefs.shareAchievements,
    updated_at: new Date().toISOString(),
  });

  const updatedRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
  const updatedUser = mapUserRow(updatedRow);
  broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });
  broadcastToUser(userId, { type: 'workspace:sync', table: 'profiles' });
  res.json({ user: updatedUser });
});

// Morning Tasks CRUD
app.post('/api/tasks', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const body = req.body as Record<string, unknown>;
  const title = String(body.title || '').trim();
  if (!title) {
    res.status(400).json({ error: 'Informe o título da tarefa matinal.' });
    return;
  }

  const maxSort = db
    .prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM morning_tasks WHERE user_id = ?')
    .get(userId) as { m: number };

  const id = crypto.randomUUID();
  const daysOfWeek = Array.isArray(body.daysOfWeek) ? body.daysOfWeek : [0, 1, 2, 3, 4, 5, 6];
  const subtasks = Array.isArray(body.subtasks) ? body.subtasks : [];

  db.prepare(`
    INSERT INTO morning_tasks (
      id, user_id, goal_id, title, description, saver_type, fiee, life_area,
      duration_minutes, six_min_duration_seconds, scheduled_time, priority,
      target_metric_label, target_metric_value, days_of_week_json, subtasks_json,
      sort_order, is_default_book_task, active
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1)
  `).run(
    id,
    userId,
    body.goalId ? String(body.goalId) : null,
    title,
    String(body.description || ''),
    String(body.saverType || 'CUSTOM'),
    String(body.fiee || 'INTELECTUAL'),
    String(body.lifeArea || 'MENTALIDADE'),
    Math.max(1, Number(body.durationMinutes ?? 10)),
    Math.max(15, Number(body.sixMinDurationSeconds ?? 60)),
    String(body.scheduledTime || '06:35'),
    String(body.priority || 'alta'),
    String(body.targetMetricLabel || 'minutos'),
    Math.max(1, Number(body.targetMetricValue ?? 10)),
    JSON.stringify(daysOfWeek),
    JSON.stringify(subtasks),
    Number(maxSort.m) + 1
  );

  void syncRecordToSupabase('morning_tasks', {
    id,
    user_id: userId,
    goal_id: body.goalId ? String(body.goalId) : null,
    title,
    description: String(body.description || ''),
    saver_type: String(body.saverType || 'CUSTOM'),
    fiee: String(body.fiee || 'INTELECTUAL'),
    life_area: String(body.lifeArea || 'MENTALIDADE'),
    duration_minutes: Math.max(1, Number(body.durationMinutes ?? 10)),
    six_min_duration_seconds: Math.max(15, Number(body.sixMinDurationSeconds ?? 60)),
    scheduled_time: String(body.scheduledTime || '06:35'),
    priority: String(body.priority || 'alta'),
    target_metric_label: String(body.targetMetricLabel || 'minutos'),
    target_metric_value: Math.max(1, Number(body.targetMetricValue ?? 10)),
    days_of_week: daysOfWeek,
    subtasks,
    sort_order: Number(maxSort.m) + 1,
    is_default_book_task: false,
    active: true,
  });

  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'morning_tasks' });
  res.status(201).json({ tasks: workspace?.tasks ?? [] });
});

app.patch('/api/tasks/:id', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const taskId = req.params.id;
  const existing = db
    .prepare('SELECT * FROM morning_tasks WHERE id = ? AND user_id = ?')
    .get(taskId, userId) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Tarefa não encontrada.' });
    return;
  }
  const b = req.body as Record<string, unknown>;
  const updatedGoalId = b.goalId !== undefined ? (b.goalId ? String(b.goalId) : null) : existing.goal_id;
  const updatedTitle = b.title !== undefined ? String(b.title).trim() : String(existing.title);
  const updatedDesc = b.description !== undefined ? String(b.description) : String(existing.description);
  const updatedSaver = b.saverType !== undefined ? String(b.saverType) : String(existing.saver_type);
  const updatedFiee = b.fiee !== undefined ? String(b.fiee) : String(existing.fiee);
  const updatedArea = b.lifeArea !== undefined ? String(b.lifeArea) : String(existing.life_area);
  const updatedDur = b.durationMinutes !== undefined ? Math.max(1, Number(b.durationMinutes)) : Number(existing.duration_minutes);
  const updated6Min = b.sixMinDurationSeconds !== undefined ? Math.max(15, Number(b.sixMinDurationSeconds)) : Number(existing.six_min_duration_seconds);
  const updatedTime = b.scheduledTime !== undefined ? String(b.scheduledTime) : String(existing.scheduled_time);
  const updatedPrio = b.priority !== undefined ? String(b.priority) : String(existing.priority);
  const updatedMetricLbl = b.targetMetricLabel !== undefined ? String(b.targetMetricLabel) : String(existing.target_metric_label);
  const updatedMetricVal = b.targetMetricValue !== undefined ? Math.max(1, Number(b.targetMetricValue)) : Number(existing.target_metric_value);
  const updatedDays = b.daysOfWeek !== undefined ? b.daysOfWeek : JSON.parse(String(existing.days_of_week_json || '[0,1,2,3,4,5,6]'));
  const updatedSubs = b.subtasks !== undefined ? b.subtasks : JSON.parse(String(existing.subtasks_json || '[]'));
  const updatedOrder = b.sortOrder !== undefined ? Number(b.sortOrder) : Number(existing.sort_order);
  const updatedActive = b.active !== undefined ? Boolean(b.active) : Boolean(existing.active);

  db.prepare(`
    UPDATE morning_tasks SET
      goal_id = ?, title = ?, description = ?, saver_type = ?, fiee = ?, life_area = ?,
      duration_minutes = ?, six_min_duration_seconds = ?, scheduled_time = ?, priority = ?,
      target_metric_label = ?, target_metric_value = ?, days_of_week_json = ?, subtasks_json = ?,
      sort_order = ?, active = ?
    WHERE id = ? AND user_id = ?
  `).run(
    updatedGoalId,
    updatedTitle,
    updatedDesc,
    updatedSaver,
    updatedFiee,
    updatedArea,
    updatedDur,
    updated6Min,
    updatedTime,
    updatedPrio,
    updatedMetricLbl,
    updatedMetricVal,
    JSON.stringify(updatedDays),
    JSON.stringify(updatedSubs),
    updatedOrder,
    updatedActive ? 1 : 0,
    taskId,
    userId
  );

  void syncRecordToSupabase('morning_tasks', {
    id: taskId,
    user_id: userId,
    goal_id: updatedGoalId,
    title: updatedTitle,
    description: updatedDesc,
    saver_type: updatedSaver,
    fiee: updatedFiee,
    life_area: updatedArea,
    duration_minutes: updatedDur,
    six_min_duration_seconds: updated6Min,
    scheduled_time: updatedTime,
    priority: updatedPrio,
    target_metric_label: updatedMetricLbl,
    target_metric_value: updatedMetricVal,
    days_of_week: updatedDays,
    subtasks: updatedSubs,
    sort_order: updatedOrder,
    active: updatedActive,
  });

  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'morning_tasks' });
  res.json({ tasks: workspace?.tasks ?? [] });
});

app.delete('/api/tasks/:id', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  db.prepare('DELETE FROM morning_tasks WHERE id = ? AND user_id = ?').run(req.params.id, userId);
  void deleteRecordFromSupabase('morning_tasks', { id: req.params.id, user_id: userId });
  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'morning_tasks' });
  res.json({ tasks: workspace?.tasks ?? [] });
});

// Level 10 Goals CRUD
app.post('/api/goals', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const b = req.body as Record<string, unknown>;
  const title = String(b.title || '').trim();
  if (!title) {
    res.status(400).json({ error: 'Informe o título da Meta Nível 10.' });
    return;
  }
  const id = crypto.randomUUID();
  const currentScore = Math.min(10, Math.max(1, Number(b.currentScore ?? 5)));
  const targetScore = Math.min(10, Math.max(1, Number(b.targetScore ?? 10)));
  const progressPct = Math.min(100, Math.max(0, Number(b.progressPct ?? Math.round((currentScore / targetScore) * 100))));
  const status = progressPct >= 100 ? 'achieved' : 'active';
  const targetDate = String(b.targetDate || getLocalIsoDate());

  db.prepare(`
    INSERT INTO goals_level10 (
      id, user_id, title, life_area, current_score, target_score, deep_why,
      identity_commitment, committed_action, frequency_label, target_date, progress_pct, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    userId,
    title,
    String(b.lifeArea || 'CARREIRA'),
    currentScore,
    targetScore,
    String(b.deepWhy || ''),
    String(b.identityCommitment || ''),
    String(b.committedAction || ''),
    String(b.frequencyLabel || 'Diário'),
    targetDate,
    progressPct,
    status
  );

  void syncRecordToSupabase('goals_level10', {
    id,
    user_id: userId,
    title,
    life_area: String(b.lifeArea || 'CARREIRA'),
    current_score: currentScore,
    target_score: targetScore,
    deep_why: String(b.deepWhy || ''),
    identity_commitment: String(b.identityCommitment || ''),
    committed_action: String(b.committedAction || ''),
    frequency_label: String(b.frequencyLabel || 'Diário'),
    target_date: targetDate,
    progress_pct: progressPct,
    status,
  });

  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'goals_level10' });
  res.status(201).json({ goals: workspace?.goals ?? [] });
});

app.patch('/api/goals/:id', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const existing = db
    .prepare('SELECT * FROM goals_level10 WHERE id = ? AND user_id = ?')
    .get(req.params.id, userId) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Meta não encontrada.' });
    return;
  }
  const b = req.body as Record<string, unknown>;
  const nextTitle = b.title !== undefined ? String(b.title).trim() : String(existing.title);
  const nextArea = b.lifeArea !== undefined ? String(b.lifeArea) : String(existing.life_area);
  const nextCurrent = b.currentScore !== undefined ? Number(b.currentScore) : Number(existing.current_score);
  const nextTarget = b.targetScore !== undefined ? Number(b.targetScore) : Number(existing.target_score);
  const nextWhy = b.deepWhy !== undefined ? String(b.deepWhy) : String(existing.deep_why);
  const nextIdentity = b.identityCommitment !== undefined ? String(b.identityCommitment) : String(existing.identity_commitment);
  const nextAction = b.committedAction !== undefined ? String(b.committedAction) : String(existing.committed_action);
  const nextFreq = b.frequencyLabel !== undefined ? String(b.frequencyLabel) : String(existing.frequency_label);
  const nextDate = b.targetDate !== undefined ? String(b.targetDate) : String(existing.target_date);
  const nextProgress = b.progressPct !== undefined ? Math.min(100, Math.max(0, Number(b.progressPct))) : Number(existing.progress_pct);
  const nextStatus = b.status !== undefined ? String(b.status) : nextProgress >= 100 ? 'achieved' : String(existing.status);

  db.prepare(`
    UPDATE goals_level10 SET
      title = ?, life_area = ?, current_score = ?, target_score = ?, deep_why = ?,
      identity_commitment = ?, committed_action = ?, frequency_label = ?, target_date = ?,
      progress_pct = ?, status = ?
    WHERE id = ? AND user_id = ?
  `).run(
    nextTitle,
    nextArea,
    nextCurrent,
    nextTarget,
    nextWhy,
    nextIdentity,
    nextAction,
    nextFreq,
    nextDate,
    nextProgress,
    nextStatus,
    req.params.id,
    userId
  );

  void syncRecordToSupabase('goals_level10', {
    id: req.params.id,
    user_id: userId,
    title: nextTitle,
    life_area: nextArea,
    current_score: nextCurrent,
    target_score: nextTarget,
    deep_why: nextWhy,
    identity_commitment: nextIdentity,
    committed_action: nextAction,
    frequency_label: nextFreq,
    target_date: nextDate,
    progress_pct: nextProgress,
    status: nextStatus,
  });

  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'goals_level10' });
  res.json({ goals: workspace?.goals ?? [] });
});

app.delete('/api/goals/:id', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  db.prepare('DELETE FROM goals_level10 WHERE id = ? AND user_id = ?').run(req.params.id, userId);
  void deleteRecordFromSupabase('goals_level10', { id: req.params.id, user_id: userId });
  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'goals_level10' });
  res.json({ goals: workspace?.goals ?? [] });
});

// 5-Step Affirmations CRUD
app.post('/api/affirmations', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const b = req.body as Record<string, unknown>;
  const whatIWant = String(b.whatIWant || '').trim();
  if (!whatIWant) {
    res.status(400).json({ error: 'Preencha o Passo 1 (O que você realmente quer).' });
    return;
  }
  const id = crypto.randomUUID();
  db.prepare(`
    INSERT INTO affirmations (id, user_id, life_area, what_i_want, why_i_want_it, who_i_commit_to_be, what_i_commit_to_do, inspiring_quote, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
  `).run(
    id,
    userId,
    String(b.lifeArea || 'MENTALIDADE'),
    whatIWant,
    String(b.whyIWantIt || ''),
    String(b.whoICommitToBe || ''),
    String(b.whatICommitToDo || ''),
    String(b.inspiringQuote || '')
  );

  void syncRecordToSupabase('affirmations', {
    id,
    user_id: userId,
    life_area: String(b.lifeArea || 'MENTALIDADE'),
    what_i_want: whatIWant,
    why_i_want_it: String(b.whyIWantIt || ''),
    who_i_commit_to_be: String(b.whoICommitToBe || ''),
    what_i_commit_to_do: String(b.whatICommitToDo || ''),
    inspiring_quote: String(b.inspiringQuote || ''),
    active: true,
  });

  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'affirmations' });
  res.status(201).json({ affirmations: workspace?.affirmations ?? [] });
});

app.patch('/api/affirmations/:id', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const existing = db
    .prepare('SELECT * FROM affirmations WHERE id = ? AND user_id = ?')
    .get(req.params.id, userId) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Afirmação não encontrada.' });
    return;
  }
  const b = req.body as Record<string, unknown>;
  const nextArea = b.lifeArea !== undefined ? String(b.lifeArea) : String(existing.life_area);
  const nextWant = b.whatIWant !== undefined ? String(b.whatIWant) : String(existing.what_i_want);
  const nextWhy = b.whyIWantIt !== undefined ? String(b.whyIWantIt) : String(existing.why_i_want_it);
  const nextBe = b.whoICommitToBe !== undefined ? String(b.whoICommitToBe) : String(existing.who_i_commit_to_be);
  const nextDo = b.whatICommitToDo !== undefined ? String(b.whatICommitToDo) : String(existing.what_i_commit_to_do);
  const nextQuote = b.inspiringQuote !== undefined ? String(b.inspiringQuote) : String(existing.inspiring_quote);
  const nextActive = b.active !== undefined ? Boolean(b.active) : Boolean(existing.active);

  db.prepare(`
    UPDATE affirmations SET
      life_area = ?, what_i_want = ?, why_i_want_it = ?, who_i_commit_to_be = ?,
      what_i_commit_to_do = ?, inspiring_quote = ?, active = ?
    WHERE id = ? AND user_id = ?
  `).run(nextArea, nextWant, nextWhy, nextBe, nextDo, nextQuote, nextActive ? 1 : 0, req.params.id, userId);

  void syncRecordToSupabase('affirmations', {
    id: req.params.id,
    user_id: userId,
    life_area: nextArea,
    what_i_want: nextWant,
    why_i_want_it: nextWhy,
    who_i_commit_to_be: nextBe,
    what_i_commit_to_do: nextDo,
    inspiring_quote: nextQuote,
    active: nextActive,
  });

  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'affirmations' });
  res.json({ affirmations: workspace?.affirmations ?? [] });
});

app.delete('/api/affirmations/:id', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  db.prepare('DELETE FROM affirmations WHERE id = ? AND user_id = ?').run(req.params.id, userId);
  void deleteRecordFromSupabase('affirmations', { id: req.params.id, user_id: userId });
  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'affirmations' });
  res.json({ affirmations: workspace?.affirmations ?? [] });
});

// Toggle a task for a specific date + XP + Streak + Medals + Optional Live Community Feed Broadcast
app.post('/api/daily-logs/toggle-task', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const { taskId, date, completed, addedMinutes } = req.body as {
    taskId?: string;
    date?: string;
    completed?: boolean;
    addedMinutes?: number;
  };
  if (!taskId) {
    res.status(400).json({ error: 'taskId obrigatório.' });
    return;
  }
  const targetDate = date || getLocalIsoDate();

  const taskRow = db
    .prepare('SELECT id, duration_minutes, saver_type, target_metric_label, target_metric_value FROM morning_tasks WHERE id = ? AND user_id = ?')
    .get(taskId, userId) as
    | { id: string; duration_minutes: number; saver_type: string; target_metric_label: string; target_metric_value: number }
    | undefined;
  if (!taskRow) {
    res.status(404).json({ error: 'Tarefa não pertence ao usuário.' });
    return;
  }

  let logRow = db
    .prepare('SELECT * FROM daily_logs WHERE user_id = ? AND log_date = ?')
    .get(userId, targetDate) as Record<string, unknown> | undefined;

  if (!logRow) {
    const newId = crypto.randomUUID();
    db.prepare(
      'INSERT INTO daily_logs (id, user_id, log_date, completed_task_ids_json, wake_steps_json, nma_score, minutes_focused, pages_read_today, routine_completed) VALUES (?, ?, ?, ?, ?, 1, 0, 0, 0)'
    ).run(newId, userId, targetDate, '[]', '[]');
    logRow = db.prepare('SELECT * FROM daily_logs WHERE id = ?').get(newId) as Record<string, unknown>;
  }

  const prevIds = new Set<string>(JSON.parse(String(logRow.completed_task_ids_json || '[]')));
  const wasCompleted = prevIds.has(taskId);
  const shouldComplete = typeof completed === 'boolean' ? completed : !wasCompleted;

  if (shouldComplete) {
    prevIds.add(taskId);
  } else {
    prevIds.delete(taskId);
  }

  const activeTasks = db
    .prepare('SELECT id FROM morning_tasks WHERE user_id = ? AND active = 1')
    .all(userId) as Array<{ id: string }>;
  const activeSet = new Set(activeTasks.map((t) => t.id));
  const completedActiveCount = Array.from(prevIds).filter((id) => activeSet.has(id)).length;
  const wasRoutineDone = Boolean(logRow.routine_completed);
  const isRoutineDoneNow = activeSet.size > 0 && completedActiveCount >= activeSet.size;

  let xpDelta = 0;
  if (!wasCompleted && shouldComplete) xpDelta += 20;
  if (wasCompleted && !shouldComplete) xpDelta -= 20;
  if (!wasRoutineDone && isRoutineDoneNow) xpDelta += 60;
  if (wasRoutineDone && !isRoutineDoneNow) xpDelta -= 60;

  const nextMinutes = Math.max(
    0,
    Number(logRow.minutes_focused ?? 0) +
      (typeof addedMinutes === 'number'
        ? addedMinutes
        : !wasCompleted && shouldComplete
          ? taskRow.duration_minutes
          : 0)
  );

  let nextPages = Number(logRow.pages_read_today ?? 0);
  if (taskRow.saver_type === 'READING' && !wasCompleted && shouldComplete && nextPages === 0) {
    nextPages = Number(taskRow.target_metric_value || 10);
  }

  db.prepare(`
    UPDATE daily_logs
    SET completed_task_ids_json = ?, minutes_focused = ?, pages_read_today = ?, routine_completed = ?
    WHERE user_id = ? AND log_date = ?
  `).run(
    JSON.stringify(Array.from(prevIds)),
    nextMinutes,
    nextPages,
    isRoutineDoneNow ? 1 : 0,
    userId,
    targetDate
  );

  db.prepare('UPDATE users SET xp = MAX(0, xp + ?) WHERE id = ?').run(xpDelta, userId);
  recomputeUserConsistencyStats(userId, targetDate);

  if (!wasRoutineDone && isRoutineDoneNow) {
    autoAdvanceUserChallenges(userId, ['streak_squad', 'savers_30d'], 1);
  }
  if (taskRow.saver_type === 'READING' && !wasCompleted && shouldComplete) {
    autoAdvanceUserChallenges(userId, ['reading_sprint'], Number(taskRow.target_metric_value || 10));
  }

  const newMedals = awardMedalsAndNotify(userId, false);
  broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });

  const wakeSteps = JSON.parse(String(logRow.wake_steps_json || '[]')) as number[];
  const currentNma = Number(logRow.nma_score ?? 1);
  void syncRecordToSupabase(
    'daily_logs',
    buildDailyLogSupabasePayload({
      userId,
      logDate: targetDate,
      completedTaskIds: Array.from(prevIds),
      wakeStepsCompleted: wakeSteps,
      nmaScore: currentNma,
      minutesFocused: nextMinutes,
      pagesReadToday: nextPages,
      routineCompleted: isRoutineDoneNow,
    }),
    'user_id,log_date'
  );

  const workspace = buildFullWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'daily_logs' });
  res.json({
    ...workspace,
    newlyUnlockedMedals: newMedals,
  });
});

// Toggle one of the 5 Snooze-Proof Wake-Up Steps (NMA 1..6)
app.post('/api/daily-logs/wake-step', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const { step, date } = req.body as { step?: number; date?: string };
  if (!step || step < 1 || step > 5) {
    res.status(400).json({ error: 'Passo NMA inválido (1 a 5).' });
    return;
  }
  const targetDate = date || getLocalIsoDate();

  let logRow = db
    .prepare('SELECT * FROM daily_logs WHERE user_id = ? AND log_date = ?')
    .get(userId, targetDate) as Record<string, unknown> | undefined;

  if (!logRow) {
    const newId = crypto.randomUUID();
    db.prepare(
      'INSERT INTO daily_logs (id, user_id, log_date, completed_task_ids_json, wake_steps_json, nma_score, minutes_focused, pages_read_today, routine_completed) VALUES (?, ?, ?, ?, ?, 1, 0, 0, 0)'
    ).run(newId, userId, targetDate, '[]', '[]');
    logRow = db.prepare('SELECT * FROM daily_logs WHERE id = ?').get(newId) as Record<string, unknown>;
  }

  const steps = new Set<number>(JSON.parse(String(logRow.wake_steps_json || '[]')));
  const had = steps.has(step);
  if (had) {
    steps.delete(step);
  } else {
    steps.add(step);
  }
  const sortedSteps = Array.from(steps).sort((a, b) => a - b);
  const nmaScore = calculateNmaScore(sortedSteps);

  db.prepare('UPDATE daily_logs SET wake_steps_json = ?, nma_score = ? WHERE user_id = ? AND log_date = ?').run(
    JSON.stringify(sortedSteps),
    nmaScore,
    userId,
    targetDate
  );

  if (!had) {
    db.prepare('UPDATE users SET xp = xp + 10 WHERE id = ?').run(userId);
    if (nmaScore === 6) {
      autoAdvanceUserChallenges(userId, ['shared_goal'], 1);
    }
  } else {
    db.prepare('UPDATE users SET xp = MAX(0, xp - 10) WHERE id = ?').run(userId);
  }

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
  const user = mapUserRow(userRow);
  const newMedals = awardMedalsAndNotify(userId, false);
  broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });

  const completedTaskIds = JSON.parse(String(logRow.completed_task_ids_json || '[]')) as string[];
  void syncRecordToSupabase(
    'daily_logs',
    buildDailyLogSupabasePayload({
      userId,
      logDate: targetDate,
      completedTaskIds,
      wakeStepsCompleted: sortedSteps,
      nmaScore,
      minutesFocused: Number(logRow.minutes_focused ?? 0),
      pagesReadToday: Number(logRow.pages_read_today ?? 0),
      routineCompleted: Boolean(logRow.routine_completed),
    }),
    'user_id,log_date'
  );
  void syncRecordToSupabase('profiles', { id: userId, xp: user.xp, updated_at: new Date().toISOString() });

  const workspace = buildFullWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'daily_logs' });
  res.json({ ...workspace, newlyUnlockedMedals: newMedals });
});

// Save or Update Structured Morning Journal + Private Personal Diary
app.post('/api/journal', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const b = req.body as {
    date?: string;
    gratitude?: string;
    accomplishments?: string;
    improvements?: string;
    commitments?: string;
    dailySynopsis?: string;
    dominantFeeling?: string;
    whatIDid?: string;
    likedMost?: string;
    dislikedMost?: string;
    feelingsNotes?: string;
    privateDiaryText?: string;
    moodScore?: number;
    energyScore?: number;
    pagesRead?: number;
    bookTitle?: string;
    sharedToFeed?: boolean;
  };

  const targetDate = b.date || getLocalIsoDate();
  const existing = db
    .prepare('SELECT * FROM journal_entries WHERE user_id = ? AND entry_date = ?')
    .get(userId, targetDate) as Record<string, unknown> | undefined;

  const nowIso = new Date().toISOString();
  const pagesRead = Math.max(0, Number(b.pagesRead ?? 0));
  const moodScore = Math.min(10, Math.max(1, Number(b.moodScore ?? 8)));
  const energyScore = Math.min(10, Math.max(1, Number(b.energyScore ?? 8)));
  const sharedToFeed = Boolean(b.sharedToFeed);

  const dominantFeeling = String(b.dominantFeeling ?? '');
  const whatIDid = String(b.whatIDid ?? '');
  const likedMost = String(b.likedMost ?? '');
  const dislikedMost = String(b.dislikedMost ?? '');
  const feelingsNotes = String(b.feelingsNotes ?? '');
  const privateDiaryText = String(b.privateDiaryText ?? '');

  const journalId = existing ? String(existing.id) : crypto.randomUUID();

  if (existing) {
    db.prepare(`
      UPDATE journal_entries SET
        gratitude = ?, accomplishments = ?, improvements = ?, commitments = ?,
        daily_synopsis = ?, dominant_feeling = ?, what_i_did = ?, liked_most = ?,
        disliked_most = ?, feelings_notes = ?, private_diary_text = ?,
        mood_score = ?, energy_score = ?, pages_read = ?,
        book_title = ?, shared_to_feed = ?, updated_at = ?
      WHERE id = ?
    `).run(
      String(b.gratitude ?? ''),
      String(b.accomplishments ?? ''),
      String(b.improvements ?? ''),
      String(b.commitments ?? ''),
      String(b.dailySynopsis ?? ''),
      dominantFeeling,
      whatIDid,
      likedMost,
      dislikedMost,
      feelingsNotes,
      privateDiaryText,
      moodScore,
      energyScore,
      pagesRead,
      String(b.bookTitle ?? ''),
      sharedToFeed ? 1 : 0,
      nowIso,
      journalId
    );
  } else {
    db.prepare(`
      INSERT INTO journal_entries (
        id, user_id, entry_date, gratitude, accomplishments, improvements, commitments,
        daily_synopsis, dominant_feeling, what_i_did, liked_most, disliked_most,
        feelings_notes, private_diary_text, mood_score, energy_score, pages_read,
        book_title, shared_to_feed, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      journalId,
      userId,
      targetDate,
      String(b.gratitude ?? ''),
      String(b.accomplishments ?? ''),
      String(b.improvements ?? ''),
      String(b.commitments ?? ''),
      String(b.dailySynopsis ?? ''),
      dominantFeeling,
      whatIDid,
      likedMost,
      dislikedMost,
      feelingsNotes,
      privateDiaryText,
      moodScore,
      energyScore,
      pagesRead,
      String(b.bookTitle ?? ''),
      sharedToFeed ? 1 : 0,
      nowIso
    );
    db.prepare('UPDATE users SET xp = xp + 25 WHERE id = ?').run(userId);
  }

  // Ensure daily_logs pages_read_today stays synced locally and in Supabase
  const logRow = db
    .prepare('SELECT * FROM daily_logs WHERE user_id = ? AND log_date = ?')
    .get(userId, targetDate) as Record<string, unknown> | undefined;
  if (logRow) {
    const nextLogPages = Math.max(Number(logRow.pages_read_today ?? 0), pagesRead);
    db.prepare('UPDATE daily_logs SET pages_read_today = ? WHERE id = ?').run(
      nextLogPages,
      String(logRow.id)
    );
    void syncRecordToSupabase(
      'daily_logs',
      buildDailyLogSupabasePayload({
        userId,
        logDate: targetDate,
        completedTaskIds: JSON.parse(String(logRow.completed_task_ids_json || '[]')) as string[],
        wakeStepsCompleted: JSON.parse(String(logRow.wake_steps_json || '[]')) as number[],
        nmaScore: Number(logRow.nma_score ?? 1),
        minutesFocused: Number(logRow.minutes_focused ?? 0),
        pagesReadToday: nextLogPages,
        routineCompleted: Boolean(logRow.routine_completed),
        updatedAt: nowIso,
      }),
      'user_id,log_date'
    );
  }

  const prevJournalPages = existing ? Number(existing.pages_read ?? 0) : 0;
  if (pagesRead > prevJournalPages) {
    autoAdvanceUserChallenges(userId, ['reading_sprint'], pagesRead - prevJournalPages);
  }

  recomputeUserConsistencyStats(userId, targetDate);
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
  const user = mapUserRow(userRow);

  if (sharedToFeed && user.preferences.shareAchievements) {
    const postId = crypto.randomUUID();
    const snippet = (b.dailySynopsis || b.gratitude || 'Mais uma manhã registrada com foco e gratidão.').slice(0, 180);
    const jTitle = `Reflexão do Diário · ${targetDate.split('-').reverse().join('/')}`;
    const jBadge = pagesRead > 0 ? `${pagesRead} págs lidas` : `Energia ${energyScore}/10`;
    db.prepare(
      'INSERT INTO community_posts (id, user_id, post_type, title, message, badge_label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(postId, userId, 'journal_milestone', jTitle, snippet, jBadge, nowIso);
    void syncRecordToSupabase('community_posts', {
      id: postId,
      user_id: userId,
      post_type: 'journal_milestone',
      title: jTitle,
      message: snippet,
      badge_label: jBadge,
      created_at: nowIso,
    });
    const post = getCommunityFeed(userId).find((p) => p.id === postId);
    if (post) broadcastWs({ type: 'feed:new', post });
  }

  const newMedals = awardMedalsAndNotify(userId, false);
  broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });

  void syncRecordToSupabase(
    'journal_entries',
    {
      id: journalId,
      user_id: userId,
      entry_date: targetDate,
      gratitude: String(b.gratitude ?? ''),
      accomplishments: String(b.accomplishments ?? ''),
      improvements: String(b.improvements ?? ''),
      commitments: String(b.commitments ?? ''),
      daily_synopsis: String(b.dailySynopsis ?? ''),
      dominant_feeling: dominantFeeling,
      what_i_did: whatIDid,
      liked_most: likedMost,
      disliked_most: dislikedMost,
      feelings_notes: feelingsNotes,
      private_diary_text: privateDiaryText,
      mood_score: moodScore,
      energy_score: energyScore,
      pages_read: pagesRead,
      book_title: String(b.bookTitle ?? ''),
      shared_to_feed: sharedToFeed,
      updated_at: nowIso,
    },
    'user_id,entry_date'
  );

  const workspace = buildFullWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'journal_entries' });
  res.json({
    ...workspace,
    newlyUnlockedMedals: newMedals,
  });
});

// Community Hub: Publish a real earned achievement from the current month (requires opt-in shareAchievements)
app.post('/api/community/posts', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
  const user = mapUserRow(userRow);
  if (!user.preferences.shareAchievements) {
    res.status(403).json({ error: 'Ative o compartilhamento de vitórias no seu Perfil para publicar no Hub.' });
    return;
  }
  const { achievementKey } = req.body as { achievementKey?: string };
  const cleanKey = typeof achievementKey === 'string' ? achievementKey.trim() : '';
  if (!cleanKey) {
    res.status(400).json({ error: 'Selecione uma conquista realizada do seu perfil ou tarefas para compartilhar.' });
    return;
  }

  const workspace = getUserWorkspace(userId);
  if (!workspace) {
    res.status(404).json({ error: 'Workspace não encontrado.' });
    return;
  }

  const todayIso = getLocalIsoDate();
  const currentMonth = todayIso.slice(0, 7);
  const existingFeed = getCommunityFeed(userId);
  const shareables = buildShareableAchievements({
    user: workspace.user,
    medals: workspace.medals,
    tasks: workspace.tasks,
    goals: workspace.goals,
    logs: workspace.logs,
    existingFeedPosts: existingFeed,
    referenceDate: todayIso,
  });

  const achievement = shareables.find((item) => item.key === cleanKey);
  if (!achievement || achievement.monthKey !== currentMonth) {
    res.status(400).json({ error: 'Esta conquista não está disponível ou não pertence ao mês atual.' });
    return;
  }
  if (achievement.alreadyShared) {
    res.status(409).json({ error: 'Você já compartilhou esta conquista no Hub neste mês.' });
    return;
  }

  const postId = deterministicAchievementUuid(userId, achievement.key);
  const nowIso = new Date().toISOString();
  db.prepare(
    'INSERT INTO community_posts (id, user_id, post_type, title, message, badge_label, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(
    postId,
    userId,
    achievement.postType,
    achievement.title,
    achievement.message,
    achievement.badgeLabel,
    nowIso
  );

  void syncRecordToSupabase('community_posts', {
    id: postId,
    user_id: userId,
    post_type: achievement.postType,
    title: achievement.title,
    message: achievement.message,
    badge_label: achievement.badgeLabel,
    created_at: nowIso,
  });

  const newMedals = awardMedalsAndNotify(userId, false);
  const updatedFeed = getCommunityFeed(userId);
  const post = updatedFeed.find((p) => p.id === postId);
  if (post) broadcastWs({ type: 'feed:new', post });
  res.status(201).json({
    post,
    communityFeed: updatedFeed,
    medals: getUserWorkspace(userId)?.medals ?? workspace.medals,
    newlyUnlockedMedals: newMedals,
  });
});

// Community Hub: Toggle Like ("Incentivar")
app.post('/api/community/posts/:id/like', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const postId = req.params.id;
  const postExists = db.prepare('SELECT id FROM community_posts WHERE id = ?').get(postId) as { id: string } | undefined;
  if (!postExists) {
    res.status(404).json({ error: 'Publicação não encontrada.' });
    return;
  }
  const existingLike = db
    .prepare('SELECT post_id FROM post_likes WHERE post_id = ? AND user_id = ?')
    .get(postId, userId) as { post_id: string } | undefined;

  if (existingLike) {
    db.prepare('DELETE FROM post_likes WHERE post_id = ? AND user_id = ?').run(postId, userId);
    void deleteRecordFromSupabase('post_likes', { post_id: postId, user_id: userId });
  } else {
    const nowIso = new Date().toISOString();
    db.prepare('INSERT INTO post_likes (post_id, user_id, created_at) VALUES (?, ?, ?)').run(
      postId,
      userId,
      nowIso
    );
    void syncRecordToSupabase(
      'post_likes',
      { post_id: postId, user_id: userId, created_at: nowIso },
      'post_id,user_id'
    );
  }
  const countRow = db
    .prepare('SELECT COUNT(*) as c FROM post_likes WHERE post_id = ?')
    .get(postId) as { c: number };
  const likesCount = Number(countRow.c ?? 0);
  broadcastWs({ type: 'feed:liked', postId, likesCount });
  res.json({ postId, likesCount, likedByMe: !existingLike });
});

// Community Hub: Join / Leave Accountability Group
app.post('/api/community/groups/:id/join', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const groupId = req.params.id;
  const groupExists = db.prepare('SELECT id FROM accountability_groups WHERE id = ?').get(groupId) as { id: string } | undefined;
  if (!groupExists) {
    res.status(404).json({ error: 'Grupo não encontrado.' });
    return;
  }
  const existing = db
    .prepare('SELECT group_id FROM group_members WHERE group_id = ? AND user_id = ?')
    .get(groupId, userId) as { group_id: string } | undefined;

  if (existing) {
    db.prepare('DELETE FROM group_members WHERE group_id = ? AND user_id = ?').run(groupId, userId);
    void deleteRecordFromSupabase('group_members', { group_id: groupId, user_id: userId });
  } else {
    const nowIso = new Date().toISOString();
    db.prepare('INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').run(
      groupId,
      userId,
      nowIso
    );
    void syncRecordToSupabase(
      'group_members',
      { group_id: groupId, user_id: userId, joined_at: nowIso },
      'group_id,user_id'
    );
  }

  const newMedals = awardMedalsAndNotify(userId, false);
  const groups = getAccountabilityGroups(userId);
  broadcastWs({ type: 'group:updated', groupId });
  res.json({ groups, newlyUnlockedMedals: newMedals, medals: getUserWorkspace(userId)?.medals ?? [] });
});

// Community Hub: Create a new Accountability Group with multi-user avatars & collective streak
app.post('/api/community/groups', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const b = req.body as {
    name?: string;
    focusArea?: string;
    description?: string;
    wakeUpWindow?: string;
  };
  const name = String(b.name || '').trim().slice(0, 80);
  if (name.length < 3) {
    res.status(400).json({ error: 'Informe um nome com pelo menos 3 caracteres para o grupo.' });
    return;
  }
  const focusArea = String(b.focusArea || 'MENTALIDADE').trim();
  const description =
    String(b.description || '').trim().slice(0, 280) ||
    'Tribo matinal comprometida com consistência diária e evolução Nível 10.';
  const wakeUpWindow = String(b.wakeUpWindow || '05:30 - 07:00').trim().slice(0, 40);

  const groupId = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  db.prepare(
    'INSERT INTO accountability_groups (id, creator_id, name, focus_area, description, wake_up_window) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(groupId, userId, name, focusArea, description, wakeUpWindow);

  db.prepare('INSERT INTO group_members (group_id, user_id, joined_at) VALUES (?, ?, ?)').run(
    groupId,
    userId,
    nowIso
  );

  void syncRecordToSupabase('accountability_groups', {
    id: groupId,
    creator_id: isValidUuid(userId) ? userId : null,
    name,
    focus_area: focusArea,
    description,
    wake_up_window: wakeUpWindow,
    created_at: nowIso,
  });

  void syncRecordToSupabase(
    'group_members',
    { group_id: groupId, user_id: userId, joined_at: nowIso },
    'group_id,user_id'
  );

  const newMedals = awardMedalsAndNotify(userId, false);
  const groups = getAccountabilityGroups(userId);
  broadcastWs({ type: 'group:updated', groupId });
  res.status(201).json({
    groups,
    newlyUnlockedMedals: newMedals,
    medals: getUserWorkspace(userId)?.medals ?? [],
  });
});

// Community Hub: Follow / Unfollow another user (builds mutual streak partnerships)
app.post('/api/community/follows/:id/toggle', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const targetUserId = String(req.params.id || '').trim();
  if (!targetUserId || targetUserId === userId) {
    res.status(400).json({ error: 'Usuário inválido para seguir.' });
    return;
  }

  const targetExists = db.prepare('SELECT id FROM users WHERE id = ?').get(targetUserId) as
    | { id: string }
    | undefined;
  if (!targetExists) {
    res.status(404).json({ error: 'Praticante não encontrado.' });
    return;
  }

  const existing = db
    .prepare('SELECT 1 as ok FROM user_follows WHERE follower_id = ? AND following_id = ?')
    .get(userId, targetUserId) as { ok: number } | undefined;

  if (existing) {
    db.prepare('DELETE FROM user_follows WHERE follower_id = ? AND following_id = ?').run(
      userId,
      targetUserId
    );
    void deleteRecordFromSupabase('user_follows', {
      follower_id: userId,
      following_id: targetUserId,
    });
  } else {
    const nowIso = new Date().toISOString();
    db.prepare('INSERT INTO user_follows (follower_id, following_id, created_at) VALUES (?, ?, ?)').run(
      userId,
      targetUserId,
      nowIso
    );
    void syncRecordToSupabase(
      'user_follows',
      { follower_id: userId, following_id: targetUserId, created_at: nowIso },
      'follower_id,following_id'
    );
  }

  const socialConnections = getSocialConnections(userId);
  broadcastWs({ type: 'group:updated' });
  res.json({
    following: !existing,
    socialConnections,
  });
});

// Community Hub: Create a Shared Challenge / Collective Goal
app.post('/api/community/challenges', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const b = req.body as {
    title?: string;
    description?: string;
    challengeType?: string;
    lifeArea?: string;
    targetValue?: number;
    metricLabel?: string;
    targetDate?: string;
  };

  const title = String(b.title || '').trim().slice(0, 90);
  if (title.length < 3) {
    res.status(400).json({ error: 'Informe um título para o desafio ou meta coletiva.' });
    return;
  }

  const allowedTypes = new Set(['streak_squad', 'shared_goal', 'reading_sprint', 'savers_30d']);
  const challengeType = allowedTypes.has(String(b.challengeType))
    ? String(b.challengeType)
    : 'shared_goal';
  const allowedAreas = new Set([
    'SAUDE',
    'FINANCAS',
    'CARREIRA',
    'RELACIONAMENTOS',
    'MENTALIDADE',
    'ESPIRITUALIDADE',
  ]);
  const lifeArea = allowedAreas.has(String(b.lifeArea)) ? String(b.lifeArea) : 'MENTALIDADE';
  const targetValue = Math.min(100000, Math.max(1, Math.round(Number(b.targetValue ?? 30))));
  const metricLabel = String(b.metricLabel || 'dias').trim().slice(0, 32) || 'dias';
  const description =
    String(b.description || '').trim().slice(0, 280) ||
    'Meta coletiva criada na comunidade para evolução conjunta.';

  const defaultTargetDt = new Date();
  defaultTargetDt.setDate(defaultTargetDt.getDate() + 30);
  const targetDate =
    typeof b.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.targetDate)
      ? b.targetDate
      : getLocalIsoDate(defaultTargetDt);

  const challengeId = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  db.prepare(`
    INSERT INTO community_challenges (id, creator_id, title, description, challenge_type, life_area, target_value, metric_label, target_date, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    challengeId,
    userId,
    title,
    description,
    challengeType,
    lifeArea,
    targetValue,
    metricLabel,
    targetDate,
    nowIso
  );

  db.prepare(`
    INSERT INTO challenge_participants (challenge_id, user_id, contribution_value, joined_at, updated_at)
    VALUES (?, ?, 0, ?, ?)
  `).run(challengeId, userId, nowIso, nowIso);

  void syncRecordToSupabase('community_challenges', {
    id: challengeId,
    creator_id: isValidUuid(userId) ? userId : null,
    title,
    description,
    challenge_type: challengeType,
    life_area: lifeArea,
    target_value: targetValue,
    metric_label: metricLabel,
    target_date: targetDate,
    created_at: nowIso,
  });

  void syncRecordToSupabase(
    'challenge_participants',
    {
      challenge_id: challengeId,
      user_id: userId,
      contribution_value: 0,
      joined_at: nowIso,
      updated_at: nowIso,
    },
    'challenge_id,user_id'
  );

  const challenges = getCommunityChallenges(userId);
  broadcastWs({ type: 'group:updated' });
  res.status(201).json({ challenges });
});

// Community Hub: Join / Leave a Shared Challenge / Collective Goal
app.post('/api/community/challenges/:id/join', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const challengeId = String(req.params.id || '').trim();
  const exists = db
    .prepare('SELECT id FROM community_challenges WHERE id = ?')
    .get(challengeId) as { id: string } | undefined;
  if (!exists) {
    res.status(404).json({ error: 'Desafio ou meta coletiva não encontrado.' });
    return;
  }

  const part = db
    .prepare('SELECT challenge_id FROM challenge_participants WHERE challenge_id = ? AND user_id = ?')
    .get(challengeId, userId) as { challenge_id: string } | undefined;

  if (part) {
    db.prepare('DELETE FROM challenge_participants WHERE challenge_id = ? AND user_id = ?').run(
      challengeId,
      userId
    );
    void deleteRecordFromSupabase('challenge_participants', {
      challenge_id: challengeId,
      user_id: userId,
    });
  } else {
    const nowIso = new Date().toISOString();
    db.prepare(`
      INSERT INTO challenge_participants (challenge_id, user_id, contribution_value, joined_at, updated_at)
      VALUES (?, ?, 0, ?, ?)
    `).run(challengeId, userId, nowIso, nowIso);
    void syncRecordToSupabase(
      'challenge_participants',
      {
        challenge_id: challengeId,
        user_id: userId,
        contribution_value: 0,
        joined_at: nowIso,
        updated_at: nowIso,
      },
      'challenge_id,user_id'
    );
  }

  const challenges = getCommunityChallenges(userId);
  broadcastWs({ type: 'group:updated' });
  res.json({ challenges });
});

// Community Hub: Contribute Progress to a Shared Challenge / Collective Goal
app.post('/api/community/challenges/:id/progress', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const challengeId = String(req.params.id || '').trim();
  const b = req.body as { delta?: number };
  const delta = Math.min(500, Math.max(1, Math.round(Number(b.delta ?? 1))));

  const exists = db
    .prepare('SELECT id FROM community_challenges WHERE id = ?')
    .get(challengeId) as { id: string } | undefined;
  if (!exists) {
    res.status(404).json({ error: 'Desafio ou meta coletiva não encontrado.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const part = db
    .prepare(
      'SELECT contribution_value, joined_at FROM challenge_participants WHERE challenge_id = ? AND user_id = ?'
    )
    .get(challengeId, userId) as { contribution_value: number; joined_at: string } | undefined;

  const nextValue = (part ? Number(part.contribution_value ?? 0) : 0) + delta;
  const joinedAt = part?.joined_at || nowIso;

  db.prepare(`
    INSERT INTO challenge_participants (challenge_id, user_id, contribution_value, joined_at, updated_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(challenge_id, user_id) DO UPDATE SET
      contribution_value = excluded.contribution_value,
      updated_at = excluded.updated_at
  `).run(challengeId, userId, nextValue, joinedAt, nowIso);

  db.prepare('UPDATE users SET xp = xp + 10 WHERE id = ?').run(userId);
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
  const updatedUser = mapUserRow(userRow);

  void syncRecordToSupabase(
    'challenge_participants',
    {
      challenge_id: challengeId,
      user_id: userId,
      contribution_value: nextValue,
      joined_at: joinedAt,
      updated_at: nowIso,
    },
    'challenge_id,user_id'
  );
  void syncRecordToSupabase('profiles', {
    id: userId,
    xp: updatedUser.xp,
    updated_at: nowIso,
  });

  const challenges = getCommunityChallenges(userId);
  broadcastWs({ type: 'group:updated' });
  broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });
  res.json({
    challenges,
    user: updatedUser,
    leaderboard: getLeaderboard(12),
  });
});

// Public User Profile Modal inspection (syncs remote Supabase profile when UUID)
app.get('/api/users/:id/public', requireAuth, async (req: AuthedRequest, res) => {
  const targetId = String(req.params.id);
  if (isSupabaseConfigured() && isValidUuid(targetId)) {
    const remoteSnapshot = await fetchPublicProfileSnapshotFromSupabase(targetId);
    if (remoteSnapshot) {
      mergePublicProfileSnapshotIntoSqlite(remoteSnapshot);
    }
  }
  const profile = getPublicProfile(targetId, req.userId as string);
  if (!profile) {
    res.status(404).json({ error: 'Perfil não encontrado.' });
    return;
  }
  res.json({ profile });
});

// Community Feed Cursor Pagination
app.get('/api/community/feed', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const before = typeof req.query.before === 'string' ? req.query.before.trim() : '';
  const rawLimit = Number(req.query.limit ?? 20);
  const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, Math.floor(rawLimit))) : 20;

  if (isSupabaseConfigured() && !before) {
    await syncCommunityFromSupabase();
  }

  const rows = getCommunityFeed(userId, limit + 1, before || undefined);
  res.json({
    posts: rows.slice(0, limit),
    hasMore: rows.length > limit,
  });
});

// Web Push VAPID Public Key
app.get('/api/push/vapid-public-key', (_req, res) => {
  res.json({
    publicKey: vapidConfig.publicKey,
    enabled: Boolean(vapidConfig.publicKey && vapidConfig.privateKey),
  });
});

// Register or update Web Push subscription
app.post('/api/push/subscribe', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const body = req.body as {
    endpoint?: string;
    keys?: { p256dh?: string; auth?: string };
    timezoneOffsetMinutes?: number;
  };

  const endpoint = String(body.endpoint || '').trim();
  const p256dh = String(body.keys?.p256dh || '').trim();
  const authKey = String(body.keys?.auth || '').trim();
  const tzOffsetRaw = Number(body.timezoneOffsetMinutes);
  const timezoneOffsetMinutes = Number.isFinite(tzOffsetRaw)
    ? Math.max(-840, Math.min(840, Math.round(tzOffsetRaw)))
    : 180;

  if (!endpoint || !p256dh || !authKey) {
    res.status(400).json({ error: 'Inscrição Web Push inválida ou incompleta.' });
    return;
  }

  const saved = upsertPushSubscription({
    userId,
    endpoint,
    p256dh,
    auth: authKey,
    timezoneOffsetMinutes,
  });

  void syncRecordToSupabase(
    'push_subscriptions',
    {
      id: saved.id,
      user_id: userId,
      endpoint: saved.endpoint,
      p256dh: saved.p256dh,
      auth: saved.auth,
      timezone_offset_minutes: saved.timezoneOffsetMinutes,
      last_sent_date: saved.lastSentDate,
      created_at: saved.createdAt,
      updated_at: saved.updatedAt,
    },
    'endpoint'
  );

  res.status(201).json({ ok: true, id: saved.id });
});

// Remove Web Push subscription
app.delete('/api/push/subscribe', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const body = (req.body || {}) as { endpoint?: string };
  const endpoint = typeof body.endpoint === 'string' ? body.endpoint.trim() : undefined;

  deletePushSubscription(userId, endpoint);
  void deleteRecordFromSupabase(
    'push_subscriptions',
    endpoint ? { endpoint, user_id: userId } : { user_id: userId }
  );
  res.json({ ok: true });
});

// Send immediate Web Push test notification
app.post('/api/push/test', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const subs = getUserPushSubscriptions(userId);
  if (subs.length === 0) {
    res.json({
      sent: 0,
      failed: 0,
      message: 'Nenhum dispositivo inscrito ainda neste navegador. Ative o Push primeiro.',
    });
    return;
  }

  const userRow = db.prepare('SELECT full_name FROM users WHERE id = ?').get(userId) as
    | { full_name: string }
    | undefined;
  const firstName = (userRow?.full_name || 'Praticante').split(' ')[0];

  let sent = 0;
  let failed = 0;
  const payload = JSON.stringify({
    title: `Aurora Nível 10 · Tudo pronto, ${firstName}!`,
    body: 'Notificações em segundo plano ativas. Seu lembrete matinal funcionará mesmo com o app fechado.',
    url: '/',
    tag: 'aurora-push-test',
  });

  for (const sub of subs) {
    try {
      await webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: { p256dh: sub.p256dh, auth: sub.auth },
        },
        payload
      );
      sent += 1;
    } catch (err: unknown) {
      failed += 1;
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        deletePushSubscriptionByEndpoint(sub.endpoint);
        void deleteRecordFromSupabase('push_subscriptions', { endpoint: sub.endpoint });
      }
    }
  }

  res.json({
    sent,
    failed,
    message:
      sent > 0
        ? `Push enviado para ${sent} dispositivo(s). Confira sua central de notificações.`
        : 'Não foi possível entregar o push para a inscrição atual. Reative as notificações.',
  });
});

// LGPD: Export complete personal data archive (JSON)
app.get('/api/account/export', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const archive = exportUserArchive(userId);
  if (!archive) {
    res.status(404).json({ error: 'Conta não encontrada para exportação.' });
    return;
  }
  res.setHeader('Content-Disposition', `attachment; filename="aurora-nivel10-dados-${getLocalIsoDate()}.json"`);
  res.json(archive);
});

// LGPD: Permanently delete user account (local SQLite + Supabase Auth/Cascade)
app.delete('/api/account', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  deleteUserAccountLocal(userId);
  if (isSupabaseConfigured() && isValidUuid(userId)) {
    await deleteAuthUserFromSupabase(userId);
  }
  res.clearCookie('an10_token', {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
  broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });
  res.json({ ok: true });
});

function startPushReminderScheduler(): void {
  const runTick = async () => {
    const subs = getAllPushSubscriptionsForScheduler();
    if (subs.length === 0) return;

    const now = new Date();
    for (const sub of subs) {
      const { hhmm, isoDate } = computeLocalTimeAtOffset(now, sub.timezoneOffsetMinutes);

      const logRow = db
        .prepare('SELECT completed_task_ids_json, nma_score, routine_completed FROM daily_logs WHERE user_id = ? AND log_date = ?')
        .get(sub.userId, isoDate) as
        | { completed_task_ids_json: string; nma_score: number; routine_completed: number }
        | undefined;

      const routineCompleted = Boolean(logRow?.routine_completed);
      if (
        !shouldFireScheduledReminder({
          reminderEnabled: sub.preferences.reminderEnabled,
          reminderTime: sub.preferences.reminderTime || '05:35',
          currentTimeHHMM: hhmm,
          todayIso: isoDate,
          lastFiredDate: sub.lastSentDate,
          routineCompleted,
        })
      ) {
        continue;
      }

      const activeTasks = db
        .prepare('SELECT id, title FROM morning_tasks WHERE user_id = ? AND active = 1 ORDER BY sort_order ASC')
        .all(sub.userId) as Array<{ id: string; title: string }>;

      const completedIds = new Set<string>(
        logRow?.completed_task_ids_json ? (JSON.parse(logRow.completed_task_ids_json) as string[]) : []
      );
      const completedCount = activeTasks.filter((t) => completedIds.has(t.id)).length;
      const nextPending = activeTasks.find((t) => !completedIds.has(t.id));

      const msg = evaluateContextualReminder({
        userName: sub.fullName,
        completedCount,
        totalCount: activeTasks.length,
        nmaScore: Number(logRow?.nma_score ?? 1),
        streak: sub.streak,
        nextPendingTitle: nextPending?.title,
      });

      markPushSubscriptionSentDate(sub.id, isoDate);
      void syncRecordToSupabase(
        'push_subscriptions',
        {
          id: sub.id,
          user_id: sub.userId,
          endpoint: sub.endpoint,
          p256dh: sub.p256dh,
          auth: sub.auth,
          timezone_offset_minutes: sub.timezoneOffsetMinutes,
          last_sent_date: isoDate,
          created_at: sub.createdAt,
          updated_at: new Date().toISOString(),
        },
        'endpoint'
      );

      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          JSON.stringify({
            title: msg.headline,
            body: msg.body,
            url: '/',
            tag: `aurora-daily-${isoDate}`,
          })
        );
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          deletePushSubscriptionByEndpoint(sub.endpoint);
          void deleteRecordFromSupabase('push_subscriptions', { endpoint: sub.endpoint });
        }
      }
    }
  };

  const timer = setInterval(() => {
    void runTick();
  }, 60_000);
  timer.unref?.();
}

async function startServer(): Promise<void> {
  const isProd = process.env.NODE_ENV === 'production';
  startPushReminderScheduler();

  if (isSupabaseConfigured()) {
    void syncCommunityFromSupabase(true);
    const privateTables = new Set([
      'daily_logs',
      'journal_entries',
      'morning_tasks',
      'goals_level10',
      'affirmations',
    ]);

    subscribeToSupabaseCommunityRealtime((change) => {
      void (async () => {
        if (privateTables.has(change.table)) {
          const targetUserId = String(change.newRow?.user_id || change.oldRow?.user_id || '');
          if (isValidUuid(targetUserId)) {
            const hydrated = await hydrateUserFromSupabaseById(targetUserId);
            if (hydrated) {
              upsertHydratedUserFromSupabase(hydrated);
            }
            broadcastToUser(targetUserId, { type: 'workspace:sync', table: change.table });
          }
          return;
        }

        await syncCommunityFromSupabase(true);

        if (change.table === 'community_posts') {
          if (change.eventType === 'INSERT' && change.newRow?.id) {
            const postId = String(change.newRow.id);
            const authorId = String(change.newRow.user_id || '');
            const post = getCommunityFeed(authorId).find((p) => p.id === postId);
            if (post) {
              broadcastWs({ type: 'feed:new', post });
              return;
            }
          }
          broadcastWs({ type: 'group:updated' });
        } else if (change.table === 'post_likes') {
          const postId = String(change.newRow?.post_id || change.oldRow?.post_id || '');
          if (postId) {
            const countRow = db
              .prepare('SELECT COUNT(*) as c FROM post_likes WHERE post_id = ?')
              .get(postId) as { c: number };
            broadcastWs({ type: 'feed:liked', postId, likesCount: Number(countRow.c ?? 0) });
          } else {
            broadcastWs({ type: 'group:updated' });
          }
        } else if (change.table === 'profiles') {
          const targetUserId = String(change.newRow?.id || change.oldRow?.id || '');
          if (isValidUuid(targetUserId)) {
            broadcastToUser(targetUserId, { type: 'workspace:sync', table: 'profiles' });
          }
          broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });
        } else {
          broadcastWs({ type: 'group:updated' });
        }
      })();
    });
  }

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);
    app.use(async (req, res, next) => {
      if (req.originalUrl.startsWith('/api') || req.originalUrl.startsWith('/ws')) {
        next();
        return;
      }
      try {
        const fs = await import('node:fs');
        const indexHtmlPath = path.resolve(process.cwd(), 'index.html');
        let template = fs.readFileSync(indexHtmlPath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.originalUrl.startsWith('/api') || req.originalUrl.startsWith('/ws')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Aurora Nível 10 server running on http://0.0.0.0:${port}`);
  });
}

void startServer();
