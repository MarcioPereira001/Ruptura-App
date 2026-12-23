import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import * as webpush from 'web-push';
import { WebSocket, WebSocketServer } from 'ws';
import type { DailyMessagePreferenceId } from './src/types/miracle';
import { CARE_SETUP_CURRENT_VERSION, DAILY_MESSAGE_PREFERENCES } from './src/utils/dailyMessageCatalog';
import {
  extractAdminTokenFromRequest,
  extractTokenFromRequest,
  hashPassword,
  isAdminConfigured,
  revokeSessionToken,
  signAdminToken,
  signSessionToken,
  verifyAdminCredentials,
  verifyAdminToken,
  verifyPassword,
  verifySessionToken,
} from './src/server/auth';
import {
  addWeeklyLeagueXp,
  advanceMorningPactsOnRoutineComplete,
  buildSocialConnectionItem,
  bumpUserTokenVersion,
  canAccessAccountabilityGroup,
  clearSystemLogs,
  createMorningPact,
  createUserFeedback,
  createUserStarterData,
  db,
  deletePushSubscription,
  deletePushSubscriptionByEndpoint,
  deleteUserAccountLocal,
  endMorningPact,
  ensureUserInWeeklyLeague,
  exportUserArchive,
  findUsersByEmails,
  generateGroupInviteCode,
  getAccountabilityGroups,
  getActiveValidatedRelease,
  getAdminUserFullDetail,
  getAdminUsersSummaryList,
  getAllFeedbacksForAdmin,
  getAllPushSubscriptionsForScheduler,
  getAllUsersForCareScheduler,
  getCommunityChallenges,
  getCommunityFeed,
  getGroupBoard,
  getGroupVisibilityAndMembers,
  getLastCareNotificationIso,
  getLeaderboard,
  getLeagueBucketPeerUserIds,
  getMorningPactById,
  getMorningPactsForUser,
  getOrCreateAppSetting,
  getPregeneratedAiMessage,
  getPublicProfile,
  getSocialConnections,
  getSystemLogs,
  getUserFeedbacks,
  getUserHistoryRange,
  getUserPushSubscriptions,
  getUserRecentJournalsForAi,
  getUserTokenVersion,
  getUserWorkspace,
  getViewerFollowSnapshot,
  getWeeklyLeagueBoardForUser,
  grantAlarmAntiSabotageXp,
  hasCareNotificationSentRecently,
  initDatabase,
  insertGroupMessage,
  insertSystemLog,
  joinAccountabilityGroupByCode,
  joinMorningPactByCode,
  mapUserRow,
  markPactMilestone7Claimed,
  markPreviousLeagueRewardClaimed,
  markPushSubscriptionSentDate,
  mergeCommunitySnapshotIntoSqlite,
  mergeLeaguesAndPactsIntoSqlite,
  mergePagedCommunityPostsIntoSqlite,
  mergePublicProfileSnapshotIntoSqlite,
  mergeUserHistoryRangeIntoSqlite,
  pruneOldCareNotificationLogs,
  pruneOldPregeneratedAiMessages,
  recordCareNotificationLog,
  recordPactNudge,
  savePregeneratedAiMessage,
  setActiveValidatedRelease,
  syncUserMedals,
  touchUserLastActive,
  updateFeedbackAdmin,
  upsertHydratedUserFromSupabase,
  upsertPushSubscription,
} from './src/server/db';
import {
  detectContextualEvents,
  generateAiAffirmationFromGoal,
  generateAiCareNotification,
  generateDailyVisionPhrase,
  generateDailyWelcomeMessage,
  generateWeeklyAiCoachInsights,
  isGeminiCareConfigured,
  isWithinQuietHours,
  type AiCareUserContext,
  type CareNotificationTrigger,
} from './src/server/aiCareEngine';
import {
  buildDailyLogSupabasePayload,
  computeLocalTimeAtOffset,
  createRateLimiter,
  isAllowedPushEndpoint,
  isValidUuid,
  safeJsonParse,
} from './src/server/serverUtils';
import {
  clearSupabaseSystemLogs,
  deactivateOtherReleasesInSupabase,
  deleteAuthUserFromSupabase,
  deleteRecordFromSupabase,
  deleteVisionBoardObjectsFromSupabase,
  extractVisionBoardStoragePath,
  fetchCommunitySnapshotFromSupabase,
  fetchLeaguesAndPactsFromSupabase,
  fetchMoreCommunityPostsFromSupabase,
  fetchProfilesByEmailsFromSupabase,
  fetchPublicProfileSnapshotFromSupabase,
  fetchUserHistoryRangeFromSupabase,
  hydrateUserFromSupabaseById,
  hydrateUserFromSupabaseLogin,
  isSupabaseConfigured,
  pruneOperationalLogsInSupabase,
  sendSupabasePasswordRecoveryEmail,
  setSupabaseErrorReporter,
  subscribeToSupabaseCommunityRealtime,
  syncRecordToSupabase,
  syncRegisterToSupabase,
  fetchActiveReleaseFromSupabase,
  fetchPregeneratedAiMessageFromSupabase,
  hasCareNotificationInSupabase,
  syncStarterDataToSupabase,
  updateAuthUserCredentialsInSupabase,
  uploadVisionBoardImageToSupabase,
  verifySupabaseRecoveryAccessToken,
  verifySupabaseUserPassword,
} from './src/server/supabaseAdapter';
import type { FeedbackCategory, FeedbackStatus, SystemLogLevel } from './src/types/miracle';
import {
  DEFAULT_AVATAR,
  DEFAULT_PREFERENCES,
  MEDAL_CATALOG,
  buildShareableAchievements,
  calculateNmaScore,
  deterministicAchievementUuid,
  evaluateContextualReminder,
  extractYouTubeVideoId,
  getLocalIsoDate,
  getScheduledActiveTasksForDate,
  normalizeCareProfile,
  normalizeVisionBoard,
  shouldFireScheduledReminder,
} from './src/utils/miracleRules';
import {
  searchCuratedVisionImages,
  translateVisionQueryToEnglish,
  type VisionCategoryId,
  type VisionLibraryImage,
} from './src/utils/visionBoardCatalog';
import { normalizeAvatarConfig } from './src/utils/avatarCatalog';
import { evaluateDailyQuests, type DailyQuestId } from './src/utils/dailyQuests';
import { PACT_MILESTONE_7_GOLD, PACT_MILESTONE_7_XP } from './src/utils/socialCompetition';
import { computeWeeklyCorrelationMetrics } from './src/utils/companionEngine';
import {
  GOLD_REWARDS,
  GOLD_SHOP_ITEMS,
  STREAK_CALENDAR_REWARDS,
  awardGoldOnce,
  computeGoalGoldReward,
  getStreakCalendarClaimKey,
  getStreakCalendarCycleState,
  getStreakCalendarRewardForDay,
  normalizeGoldWallet,
  sanitizeAvatarAgainstWallet,
  unlockStreakMilestoneItemOnce,
} from './src/utils/goldShopCatalog';
import { deduplicateContacts, MAX_CONTACT_LOOKUP_BATCH } from './src/utils/contactParser';
import { evaluatePasswordPolicy } from './src/utils/passwordPolicy';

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
  const rawSubject = process.env.VAPID_SUBJECT?.trim() || 'mailto:admin@ruptura.app';
  const subject =
    rawSubject.startsWith('mailto:') || rawSubject.startsWith('https://')
      ? rawSubject
      : `mailto:${rawSubject}`;

  if (envPublic && envPrivate) {
    return { publicKey: envPublic, privateKey: envPrivate, subject };
  }

  if (process.env.NODE_ENV === 'production') {
    console.error(
      '[WebPush][CRITICAL] VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY ausentes em produção! Chaves geradas em SQLite efêmero serão perdidas no próximo restart.'
    );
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
let vapidReady = false;
try {
  webpush.setVapidDetails(vapidConfig.subject, vapidConfig.publicKey, vapidConfig.privateKey);
  vapidReady = true;
} catch (err) {
  console.error('[WebPush] Falha ao configurar chaves VAPID:', err);
}

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

function asyncHandler<Req extends Request = Request>(
  fn: (req: Req, res: Response, next: NextFunction) => Promise<void> | void
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      Promise.resolve(fn(req as Req, res, next)).catch(next);
    } catch (err) {
      next(err);
    }
  };
}

// Express 4 não encaminha automaticamente rejeições de handlers async para next(err).
// Envolve todos os handlers registrados em app.get/post/patch/put/delete com asyncHandler.
for (const method of ['get', 'post', 'patch', 'put', 'delete'] as const) {
  const original = app[method].bind(app) as (...args: unknown[]) => unknown;
  (app as unknown as Record<string, unknown>)[method] = (
    pathArg: unknown,
    ...handlers: unknown[]
  ) => {
    if (method === 'get' && handlers.length === 0) {
      return original(pathArg);
    }
    const wrapped = handlers.map((h) =>
      typeof h === 'function' && h.length < 4
        ? asyncHandler(h as (req: Request, res: Response, next: NextFunction) => Promise<void> | void)
        : h
    );
    return original(pathArg, ...wrapped);
  };
}

const CAPACITOR_NATIVE_ORIGINS = new Set(
  process.env.NODE_ENV === 'production'
    ? ['https://localhost', 'capacitor://localhost']
    : ['https://localhost', 'http://localhost', 'capacitor://localhost']
);

app.use((req, res, next) => {
  const origin = req.headers.origin;
  const isAdminPath = req.path.startsWith('/api/admin');
  if (origin && CAPACITOR_NATIVE_ORIGINS.has(origin) && !isAdminPath) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'unsafe-inline'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' data: https://fonts.gstatic.com",
        "img-src 'self' data: blob: https:",
        "media-src 'self' data: blob: https:",
        "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com",
        "connect-src 'self' https: wss:",
        "worker-src 'self' blob:",
        "frame-ancestors 'none'",
        "base-uri 'self'",
      ].join('; ')
    );
  }
  next();
});
app.use(express.json({ limit: '2mb' }));

const ALLOWED_SAVER_TYPES = new Set([
  'SILENCE',
  'AFFIRMATIONS',
  'VISUALIZATION',
  'EXERCISE',
  'READING',
  'SCRIBING',
  'CUSTOM',
]);
const ALLOWED_FIEE = new Set(['FISICA', 'INTELECTUAL', 'EMOCIONAL', 'ESPIRITUAL']);
const ALLOWED_LIFE_AREAS = new Set([
  'SAUDE',
  'FINANCAS',
  'CARREIRA',
  'RELACIONAMENTOS',
  'MENTALIDADE',
  'ESPIRITUALIDADE',
]);
const ALLOWED_PRIORITIES = new Set(['essencial', 'alta', 'media']);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function sanitizeIsoDate(raw?: unknown): string {
  if (typeof raw === 'string' && ISO_DATE_RE.test(raw.trim())) {
    return raw.trim();
  }
  return getLocalIsoDate();
}

function isWithinRewardDateWindow(isoDate: string): boolean {
  const parsedMs = Date.parse(`${isoDate}T12:00:00Z`);
  if (!Number.isFinite(parsedMs)) return false;
  return Math.abs(parsedMs - Date.now()) <= 48 * 60 * 60_000;
}

function recordCareLogAndSync(params: {
  userId: string;
  triggerType: string;
  eventKey: string;
  title: string;
  body: string;
  source: string;
}): void {
  const saved = recordCareNotificationLog(params);
  if (isValidUuid(params.userId)) {
    void syncRecordToSupabase('ai_care_log', {
      id: saved.id,
      user_id: params.userId,
      trigger_type: params.triggerType,
      event_key: params.eventKey,
      title: params.title,
      body: params.body,
      source: params.source,
      created_at: saved.createdAt,
    });
  }
}

const lastActiveSyncMap = new Map<string, number>();
function syncLastActiveThrottled(userId: string, preferences: unknown): void {
  if (!isValidUuid(userId)) return;
  const now = Date.now();
  const prev = lastActiveSyncMap.get(userId) ?? 0;
  if (now - prev < 15 * 60_000) return;
  lastActiveSyncMap.set(userId, now);
  if (lastActiveSyncMap.size > 2000) {
    const oldest = lastActiveSyncMap.keys().next().value;
    if (oldest) lastActiveSyncMap.delete(oldest);
  }
  void syncRecordToSupabase('profiles', {
    id: userId,
    preferences,
    updated_at: new Date(now).toISOString(),
  });
}

const inviteCodeLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, maxRequests: 12 });
const feedbackRateLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, maxRequests: 5 });
const challengeProgressLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, maxRequests: 25 });

function resolveServerBuildId(): string {
  if (process.env.RENDER_GIT_COMMIT) {
    return process.env.RENDER_GIT_COMMIT.slice(0, 7);
  }
  if (process.env.APP_BUILD_ID) {
    return process.env.APP_BUILD_ID.trim().slice(0, 32);
  }
  try {
    const metaPath = path.resolve(process.cwd(), 'dist', 'build-meta.json');
    if (fs.existsSync(metaPath)) {
      const parsed = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as { buildId?: string };
      if (parsed.buildId && typeof parsed.buildId === 'string' && parsed.buildId.trim()) {
        return parsed.buildId.trim().slice(0, 32);
      }
    }
  } catch {
    // Ignora falha de leitura e usa identificador estável
  }
  return 'v10-stable';
}

const SERVER_BUILD_ID = resolveServerBuildId();

const latencyWindow: number[] = [];
let totalHttpRequests = 0;
let totalHttpErrors = 0;
let lastLatencyMs = 1;

function logSystemEvent(params: {
  level: SystemLogLevel;
  method?: string;
  path?: string;
  statusCode?: number;
  latencyMs?: number;
  userId?: string | null;
  message: string;
  meta?: Record<string, unknown>;
  persistRemote?: boolean;
}): void {
  const entry = insertSystemLog(params);
  if (
    params.persistRemote ||
    params.level === 'ERROR' ||
    params.level === 'ADMIN' ||
    params.level === 'DEPLOY'
  ) {
    void syncRecordToSupabase('system_logs', {
      id: entry.id,
      level: entry.level,
      method: entry.method,
      path: entry.path,
      status_code: entry.statusCode,
      latency_ms: entry.latencyMs,
      user_id: entry.userId && isValidUuid(entry.userId) ? entry.userId : null,
      message: entry.message,
      meta: entry.meta,
      created_at: entry.createdAt,
    });
  }
}

// Registra automaticamente falhas de sincronização com Supabase nos logs do Painel ADM (sem loop em system_logs)
setSupabaseErrorReporter((op, table, errorMessage) => {
  logSystemEvent({
    level: 'ERROR',
    method: 'SUPABASE',
    path: `supabase:${table}`,
    statusCode: 502,
    message: `[Supabase ${op}] ${errorMessage.slice(0, 260)}`,
    persistRemote: false,
  });
});

app.use((req, res, next) => {
  if (!req.originalUrl.startsWith('/api')) {
    next();
    return;
  }
  const startHr = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Math.max(1, Math.round(Number(process.hrtime.bigint() - startHr) / 1_000_000));
    const status = res.statusCode;
    const isSilentCheck =
      status < 400 &&
      (req.originalUrl.startsWith('/api/health') ||
        req.originalUrl.startsWith('/api/ping') ||
        req.originalUrl.startsWith('/api/cron/keep-alive') ||
        req.originalUrl.startsWith('/api/admin/overview'));

    if (!isSilentCheck) {
      totalHttpRequests += 1;
      lastLatencyMs = durationMs;
      latencyWindow.push(durationMs);
      if (latencyWindow.length > 300) {
        latencyWindow.shift();
      }
    }
    if (status >= 400) {
      totalHttpErrors += 1;
    }

    if (!isSilentCheck) {
      const authedReq = req as AuthedRequest;
      const isSlowRequest = status < 400 && durationMs >= 2500;
      const level: SystemLogLevel =
        status >= 500
          ? 'ERROR'
          : status >= 400 || isSlowRequest
            ? 'WARN'
            : req.originalUrl.startsWith('/api/admin')
              ? 'ADMIN'
              : req.originalUrl.startsWith('/api/auth')
                ? 'AUTH'
                : 'INFO';
      const cleanPath = req.originalUrl.split('?')[0];
      logSystemEvent({
        level,
        method: req.method,
        path: cleanPath,
        statusCode: status,
        latencyMs: durationMs,
        userId: authedReq.userId ?? null,
        message: isSlowRequest
          ? `[SLOW API] ${req.method} ${cleanPath} -> ${status} (${durationMs}ms)`
          : `${req.method} ${cleanPath} -> ${status} (${durationMs}ms)`,
        persistRemote: status >= 500 || isSlowRequest,
      });
    }
  });
  next();
});

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 25,
});

function rateLimitAuth(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const result = authRateLimiter.check(`auth:${ip}`);
  if (!result.allowed) {
    logSystemEvent({
      level: 'WARN',
      method: req.method,
      path: req.originalUrl.split('?')[0],
      statusCode: 429,
      message: `[RATE LIMIT] Bloqueio temporário em ${req.originalUrl.split('?')[0]} (retry ${result.retryAfterSeconds}s)`,
      persistRemote: true,
    });
    res.setHeader('Retry-After', String(result.retryAfterSeconds));
    res.status(429).json({
      error: `Muitas tentativas de acesso. Aguarde ${result.retryAfterSeconds}s e tente novamente.`,
    });
    return;
  }
  next();
}

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024 });

const PUBLIC_WS_EVENT_TYPES = new Set(['presence:count', 'app:update-available']);
const recentLocalWriteByUser = new Map<string, number>();

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function markLocalUserWrite(userId: string): void {
  if (!userId) return;
  recentLocalWriteByUser.set(userId, Date.now());
  if (recentLocalWriteByUser.size > 1000) {
    const cutoff = Date.now() - 60_000;
    for (const [k, ts] of recentLocalWriteByUser.entries()) {
      if (ts < cutoff) recentLocalWriteByUser.delete(k);
    }
  }
}

function savePregeneratedAndSync(params: {
  cacheKey: string;
  userId: string;
  triggerType: string;
  title: string;
  body: string;
  angryPhrase?: string;
  source: 'gemini' | 'fallback';
}): void {
  savePregeneratedAiMessage(params);
  void syncRecordToSupabase(
    'ai_pregenerated_queue',
    {
      cache_key: params.cacheKey,
      user_id: params.userId,
      trigger_type: params.triggerType,
      title: params.title,
      body: params.body,
      angry_phrase: params.angryPhrase ?? '',
      source: params.source,
      created_at: new Date().toISOString(),
    },
    'cache_key'
  );
}

function broadcastWs(payload: Record<string, unknown>): void {
  const serialized = JSON.stringify(payload);
  const isPublicEvent = PUBLIC_WS_EVENT_TYPES.has(String(payload.type || ''));
  for (const client of wss.clients) {
    const hb = client as HeartbeatWebSocket;
    if (hb.readyState === WebSocket.OPEN && (isPublicEvent || Boolean(hb.userId))) {
      try {
        hb.send(serialized);
      } catch {
        // Ignore individual broken socket
      }
    }
  }
}

function broadcastToUser(userId: string, payload: Record<string, unknown>): void {
  if (!userId) return;
  const serialized = JSON.stringify(payload);
  for (const client of wss.clients) {
    const hb = client as HeartbeatWebSocket;
    if (hb.readyState === WebSocket.OPEN && hb.userId === userId) {
      try {
        hb.send(serialized);
      } catch {
        // Ignore individual broken socket
      }
    }
  }
}

function broadcastToUsers(userIds: Iterable<string>, payload: Record<string, unknown>): void {
  const targetSet = new Set(userIds);
  if (targetSet.size === 0) return;
  const serialized = JSON.stringify(payload);
  for (const client of wss.clients) {
    const hb = client as HeartbeatWebSocket;
    if (hb.readyState === WebSocket.OPEN && hb.userId && targetSet.has(hb.userId)) {
      try {
        hb.send(serialized);
      } catch {
        // Ignore individual broken socket
      }
    }
  }
}

function broadcastGroupUpdate(groupId?: string | null): void {
  if (!groupId) {
    broadcastWs({ type: 'group:updated' });
    return;
  }
  const info = getGroupVisibilityAndMembers(groupId);
  if (info && info.visibility === 'private') {
    broadcastToUsers(info.memberIds, { type: 'group:updated', groupId });
    return;
  }
  broadcastWs({ type: 'group:updated', groupId });
}

async function notifyUserInAppAndPush(params: {
  targetUserId: string;
  title: string;
  body: string;
  category: 'medal' | 'motivation' | 'social' | 'update' | 'goal' | 'care';
  tag?: string;
  alarmId?: string;
  angryPhrase?: string;
  soundPreset?: string;
}): Promise<void> {
  if (!params.targetUserId) return;

  if (params.alarmId) {
    broadcastToUser(params.targetUserId, {
      type: 'alarm:trigger',
      alarmId: params.alarmId,
      title: params.title,
      body: params.body,
      angryPhrase: params.angryPhrase || params.body,
    });
  } else {
    broadcastToUser(params.targetUserId, {
      type: 'social:notification',
      notification: {
        id: crypto.randomUUID(),
        title: params.title,
        body: params.body,
        category: params.category,
        createdAt: new Date().toISOString(),
        alarmId: params.alarmId,
      },
    });
  }

  const subs = getUserPushSubscriptions(params.targetUserId);
  if (!vapidReady || subs.length === 0) return;

  const pushPayload = JSON.stringify({
    title: params.title,
    body: params.body,
    url: params.alarmId ? `/?alarmId=${encodeURIComponent(params.alarmId)}&snooze=1` : '/',
    tag: params.tag || `ruptura-${params.category}-${Date.now()}`,
    alarmId: params.alarmId || null,
    angryPhrase: params.angryPhrase || null,
    soundPreset: params.soundPreset || 'brisa_suave',
  });

  await Promise.allSettled(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          pushPayload,
          { timeout: 8000 }
        );
      } catch (err: unknown) {
        const statusCode = (err as { statusCode?: number })?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          deletePushSubscriptionByEndpoint(sub.endpoint);
          void deleteRecordFromSupabase('push_subscriptions', { endpoint: sub.endpoint });
        }
      }
    })
  );
}

function buildStreakPartnerMorningMessages(
  senderName: string,
  partnerName: string,
  streakDays: number
): { title: string; body: string } {
  const safeStreak = Math.max(1, Math.round(streakDays || 1));
  const variant = (safeStreak - 1) % 4;
  switch (variant) {
    case 0:
      return {
        title: `🔥 ${senderName} já venceu o dia!`,
        body: `Ei, ${partnerName}! Já venci o meu dia — bora manter nossa ofensiva firme e cumprir nossos objetivos hoje!`,
      };
    case 1:
      return {
        title: `🌅 Guia Matinal concluído por ${senderName}!`,
        body: `${partnerName}, acabei de finalizar o meu Guia Matinal! Sua vez de entrar em ação para protegermos nossa ofensiva e conquistar o dia!`,
      };
    case 2:
      return {
        title: `💪 Missão matinal cumprida (${safeStreak} dias)!`,
        body: `Bora pra cima, ${partnerName}! Já garanti a minha parte da nossa ofensiva de hoje — vamos juntos rumo aos nossos objetivos!`,
      };
    default:
      return {
        title: `🏆 Chama da ofensiva acesa por ${senderName}!`,
        body: `Ei, ${partnerName}, já venci minha manhã por aqui! Agora só falta você para mantermos nossa sequência invicta hoje!`,
      };
  }
}

function notifyStreakPartnersOnMorningComplete(
  actorUserId: string,
  targetDate: string
): void {
  const actorRow = db
    .prepare('SELECT full_name, streak FROM users WHERE id = ?')
    .get(actorUserId) as { full_name: string; streak: number } | undefined;
  if (!actorRow) return;

  const actorStreak = Math.max(0, Number(actorRow.streak ?? 0));
  const senderName = String(actorRow.full_name || 'Seu parceiro').split(' ')[0];

  // 1) Amigos mútuos (seguem um ao outro) com ofensiva ativa (ambos com streak >= 1)
  const mutualRows =
    actorStreak >= 1
      ? (db
          .prepare(
            `SELECT u.id, u.full_name, u.streak
             FROM user_follows f1
             INNER JOIN user_follows f2
               ON f2.follower_id = f1.following_id
              AND f2.following_id = f1.follower_id
             INNER JOIN users u ON u.id = f1.following_id
             WHERE f1.follower_id = ?
               AND u.id <> ?
               AND u.streak >= 1
             ORDER BY u.streak DESC
             LIMIT 25`
          )
          .all(actorUserId, actorUserId) as Array<{ id: string; full_name: string; streak: number }>)
      : [];

  // 2) Parceiros em desafios ativos de ofensiva (Pacto Matinal 1v1 ou Esquadrão dentro de grupo)
  const pactRows = db
    .prepare(
      `SELECT DISTINCT u.id, u.full_name, u.streak
       FROM challenge_participants cp_me
       INNER JOIN community_challenges c
         ON c.id = cp_me.challenge_id
        AND (
          c.challenge_type = 'morning_pact_1v1'
          OR (c.challenge_type = 'streak_squad' AND c.group_id IS NOT NULL)
        )
        AND (c.target_date = '' OR c.target_date >= ?)
       INNER JOIN challenge_participants cp_other
         ON cp_other.challenge_id = cp_me.challenge_id
        AND cp_other.user_id <> cp_me.user_id
       INNER JOIN users u ON u.id = cp_other.user_id
       WHERE cp_me.user_id = ?
       LIMIT 25`
    )
    .all(targetDate, actorUserId) as Array<{ id: string; full_name: string; streak: number }>;

  const partnersMap = new Map<string, { id: string; full_name: string; streak: number }>();
  for (const row of [...mutualRows, ...pactRows]) {
    if (row.id && row.id !== actorUserId && !partnersMap.has(row.id)) {
      partnersMap.set(row.id, row);
    }
  }

  if (partnersMap.size === 0) return;

  for (const partner of partnersMap.values()) {
    const dedupKey = `partner-streak-morning:${actorUserId}:${targetDate}`;
    if (hasCareNotificationSentRecently(partner.id, dedupKey, 20 * 60)) continue;

    const partnerName = String(partner.full_name || 'Amigo').split(' ')[0];
    const sharedDays = Math.max(1, Math.min(actorStreak || 1, Number(partner.streak ?? 0) || actorStreak || 1));
    const msg = buildStreakPartnerMorningMessages(senderName, partnerName, sharedDays);

    recordCareLogAndSync({
      userId: partner.id,
      triggerType: 'partner_streak_nudge',
      eventKey: dedupKey,
      title: msg.title,
      body: msg.body,
      source: 'fallback',
    });

    void notifyUserInAppAndPush({
      targetUserId: partner.id,
      title: msg.title,
      body: msg.body,
      category: 'social',
      tag: `ruptura-streak-partner-${actorUserId}-${targetDate}`,
    });
  }
}

function notifyFollowersOfUser(
  actorUserId: string,
  title: string,
  body: string,
  category: 'social' | 'goal' | 'medal' = 'social'
): void {
  // Limita fan-out a 200 seguidores mais recentes em lotes de 15 para manter estabilidade sob milhares de usuários
  const followerRows = db
    .prepare(
      'SELECT follower_id FROM user_follows WHERE following_id = ? ORDER BY created_at DESC LIMIT 200'
    )
    .all(actorUserId) as Array<{ follower_id: string }>;
  const targets = followerRows
    .map((r) => r.follower_id)
    .filter((id): id is string => Boolean(id && id !== actorUserId));
  if (targets.length === 0) return;

  void (async () => {
    const BATCH_SIZE = 15;
    for (let i = 0; i < targets.length; i += BATCH_SIZE) {
      const batch = targets.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map((targetUserId) =>
          notifyUserInAppAndPush({
            targetUserId,
            title,
            body,
            category,
          })
        )
      );
    }
  })();
}

const MAX_WS_CONNECTIONS_PER_IP = 20;
const wsConnectionsByIp = new Map<string, number>();
let presenceBroadcastTimer: ReturnType<typeof setTimeout> | null = null;

function schedulePresenceBroadcast(): void {
  if (presenceBroadcastTimer) return;
  presenceBroadcastTimer = setTimeout(() => {
    presenceBroadcastTimer = null;
    broadcastWs({ type: 'presence:count', onlineCount: wss.clients.size });
  }, 500);
  presenceBroadcastTimer.unref?.();
}

function authenticateWsToken(token: string | null): string | null {
  const payload = verifySessionToken(token);
  if (!payload?.userId) return null;
  const currentVersion = getUserTokenVersion(payload.userId);
  const tokenVer = typeof payload.v === 'number' ? payload.v : 0;
  if (tokenVer < currentVersion) return null;
  return payload.userId;
}

wss.on('connection', (socket: HeartbeatWebSocket, req) => {
  if (process.env.NODE_ENV === 'production' && req.headers.origin) {
    const allowedOrigins = new Set<string>(CAPACITOR_NATIVE_ORIGINS);
    for (const candidate of [process.env.APP_URL, process.env.RENDER_EXTERNAL_URL]) {
      if (candidate) {
        try {
          allowedOrigins.add(new URL(candidate).origin);
        } catch {
          // ignore malformed env url
        }
      }
    }
    const hostHeader = req.headers.host;
    if (hostHeader) {
      allowedOrigins.add(`https://${hostHeader}`);
      allowedOrigins.add(`http://${hostHeader}`);
    }
    if (allowedOrigins.size > 0 && !allowedOrigins.has(req.headers.origin)) {
      socket.close(1008, 'Origin not allowed');
      return;
    }
  }

  const forwardedFor = req.headers['x-forwarded-for'];
  const clientIp =
    (typeof forwardedFor === 'string' ? forwardedFor.split(',')[0]?.trim() : '') ||
    req.socket.remoteAddress ||
    'unknown';
  const currentIpCount = wsConnectionsByIp.get(clientIp) ?? 0;
  if (currentIpCount >= MAX_WS_CONNECTIONS_PER_IP) {
    socket.close(1008, 'Too many connections');
    return;
  }
  wsConnectionsByIp.set(clientIp, currentIpCount + 1);

  socket.isAlive = true;
  try {
    // Autentica via cookie HttpOnly no handshake (não aceita mais ?token= em query string)
    const token = extractTokenFromRequest(req as unknown as Request);
    const authedUserId = authenticateWsToken(token);
    if (authedUserId) {
      socket.userId = authedUserId;
    }
  } catch {
    // Allow anonymous presence connection while omitting private workspace sync
  }

  // Suporta autenticação pós-open via primeiro frame { type: 'auth', token } (usado pelo Capacitor nativo)
  socket.on('message', (rawData) => {
    if (socket.userId) return;
    try {
      const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
      if (text.length > 2048) return;
      const msg = JSON.parse(text) as { type?: string; token?: string };
      if (msg?.type === 'auth' && typeof msg.token === 'string') {
        const authedUserId = authenticateWsToken(msg.token.trim());
        if (authedUserId) {
          socket.userId = authedUserId;
        }
      }
    } catch {
      // Ignore invalid auth frame
    }
  });

  socket.on('pong', () => {
    socket.isAlive = true;
  });
  schedulePresenceBroadcast();
  socket.on('close', () => {
    const remaining = (wsConnectionsByIp.get(clientIp) ?? 1) - 1;
    if (remaining <= 0) {
      wsConnectionsByIp.delete(clientIp);
    } else {
      wsConnectionsByIp.set(clientIp, remaining);
    }
    schedulePresenceBroadcast();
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
      const socialComp = await fetchLeaguesAndPactsFromSupabase();
      if (socialComp) {
        mergeLeaguesAndPactsIntoSqlite(socialComp);
      }
    } finally {
      inflightCommunitySync = null;
    }
  })();
  return inflightCommunitySync;
}

function setAuthCookie(res: Response, token: string): void {
  res.cookie('ruptura_token', token, {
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
    const currentTokenVersion = getUserTokenVersion(payload.userId);
    const payloadVersion = typeof payload.v === 'number' ? payload.v : 0;
    if (payloadVersion < currentTokenVersion) {
      res.status(401).json({ error: 'Sessão encerrada após alteração de segurança. Entre novamente.' });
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

  // Sempre ancora o streak e o consumo de Escudo de Gelo na data ATUAL real do usuário
  // (só aceita referenceDate se estiver dentro de ±1 dia de hoje para respeitar fuso local do cliente)
  const subRow = db
    .prepare('SELECT timezone_offset_minutes FROM push_subscriptions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1')
    .get(userId) as { timezone_offset_minutes?: number } | undefined;
  const tzOffset = Number.isFinite(Number(subRow?.timezone_offset_minutes))
    ? Number(subRow?.timezone_offset_minutes)
    : 180;
  const serverLocalToday = computeLocalTimeAtOffset(new Date(), tzOffset).isoDate;
  let validRef = serverLocalToday;
  if (typeof referenceDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(referenceDate)) {
    const diffDays = Math.abs(
      (Date.parse(`${referenceDate}T12:00:00Z`) - Date.parse(`${serverLocalToday}T12:00:00Z`)) / 86_400_000
    );
    if (Number.isFinite(diffDays) && diffDays <= 1) {
      validRef = referenceDate;
    }
  }
  const anchorDate = new Date(`${validRef}T12:00:00`);
  const today = getLocalIsoDate(anchorDate);
  const yesterdayDt = new Date(anchorDate);
  yesterdayDt.setDate(yesterdayDt.getDate() - 1);
  const yesterday = getLocalIsoDate(yesterdayDt);

  const userPrefRow = db
    .prepare('SELECT best_streak, preferences_json, xp, total_completed_days FROM users WHERE id = ?')
    .get(userId) as
    | { best_streak: number; preferences_json?: string; xp?: number; total_completed_days?: number }
    | undefined;

  let parsedPrefs: Record<string, unknown> = {};
  try {
    parsedPrefs = userPrefRow?.preferences_json ? JSON.parse(userPrefRow.preferences_json) : {};
  } catch {
    parsedPrefs = {};
  }
  const wallet = normalizeGoldWallet(
    parsedPrefs.goldWallet as Parameters<typeof normalizeGoldWallet>[0],
    {
      xp: Number(userPrefRow?.xp ?? 0),
      totalCompletedDays,
    }
  );
  const frozenSet = new Set<string>(wallet.streakFreezeUsedDates ?? []);
  let freezeConsumed = false;

  const dayBeforeYesterdayDt = new Date(yesterdayDt);
  dayBeforeYesterdayDt.setDate(dayBeforeYesterdayDt.getDate() - 1);
  const dayBeforeYesterday = getLocalIsoDate(dayBeforeYesterdayDt);

  // Escudo de Gelo automático: se faltou ontem, mas tinha sequência ativa anteontem e possui escudo, protege ontem
  if (
    !completedSet.has(yesterday) &&
    !frozenSet.has(yesterday) &&
    completedSet.has(dayBeforeYesterday) &&
    (wallet.streakFreezeCount ?? 0) > 0
  ) {
    frozenSet.add(yesterday);
    wallet.streakFreezeCount = Math.max(0, (wallet.streakFreezeCount ?? 0) - 1);
    wallet.streakFreezeUsedDates = Array.from(frozenSet).slice(-60);
    freezeConsumed = true;
  }

  let streak = 0;
  let cursor: Date | null = null;
  if (completedSet.has(today)) {
    cursor = new Date(anchorDate);
  } else if (completedSet.has(yesterday) || frozenSet.has(yesterday)) {
    cursor = yesterdayDt;
  }

  while (cursor) {
    const iso = getLocalIsoDate(cursor);
    if (completedSet.has(iso)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else if (frozenSet.has(iso)) {
      // Dia protegido pelo Escudo de Gelo mantém a sequência viva sem somar dia falso
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  let nextPrefsToSync: Record<string, unknown> | null = null;
  if (freezeConsumed) {
    const nextPrefs = { ...parsedPrefs, goldWallet: wallet };
    nextPrefsToSync = nextPrefs;
    markLocalUserWrite(userId);
    db.prepare('UPDATE users SET preferences_json = ? WHERE id = ?').run(
      JSON.stringify(nextPrefs),
      userId
    );
  }

  const userRow = userPrefRow;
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
    ...(nextPrefsToSync ? { preferences: nextPrefsToSync } : {}),
    updated_at: new Date().toISOString(),
  });
}

function refreshUserStreakIfStale(userId: string): void {
  const row = db
    .prepare('SELECT streak, best_streak, preferences_json, xp, total_completed_days FROM users WHERE id = ?')
    .get(userId) as
    | { streak: number; best_streak: number; preferences_json?: string; xp?: number; total_completed_days?: number }
    | undefined;
  if (!row) return;
  const completedRows = db
    .prepare('SELECT log_date FROM daily_logs WHERE user_id = ? AND routine_completed = 1')
    .all(userId) as Array<{ log_date: string }>;
  const completedSet = new Set(completedRows.map((r) => r.log_date));

  let parsedPrefs: Record<string, unknown> = {};
  try {
    parsedPrefs = row.preferences_json ? JSON.parse(row.preferences_json) : {};
  } catch {
    parsedPrefs = {};
  }
  const wallet = normalizeGoldWallet(
    parsedPrefs.goldWallet as Parameters<typeof normalizeGoldWallet>[0],
    {
      xp: Number(row.xp ?? 0),
      totalCompletedDays: completedSet.size,
    }
  );
  const frozenSet = new Set<string>(wallet.streakFreezeUsedDates ?? []);

  // Usa o fuso horário real do usuário (via push_subscriptions ou padrão Brasil UTC-3 = 180 min) para nunca zerar às 21h BRT em servidores UTC
  const tzRow = db
    .prepare('SELECT timezone_offset_minutes FROM push_subscriptions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1')
    .get(userId) as { timezone_offset_minutes?: number } | undefined;
  const tzOffset = typeof tzRow?.timezone_offset_minutes === 'number' ? tzRow.timezone_offset_minutes : 180;
  const { isoDate: today } = computeLocalTimeAtOffset(new Date(), tzOffset);
  const anchorDate = new Date(`${today}T12:00:00Z`);
  const yesterdayDt = new Date(anchorDate);
  yesterdayDt.setUTCDate(yesterdayDt.getUTCDate() - 1);
  const yesterday = yesterdayDt.toISOString().slice(0, 10);
  const dayBeforeDt = new Date(yesterdayDt);
  dayBeforeDt.setUTCDate(dayBeforeDt.getUTCDate() - 1);
  const dayBefore = dayBeforeDt.toISOString().slice(0, 10);

  // Se faltou ontem mas tem Escudo de Gelo disponível e completou anteontem, delega para recomputeUserConsistencyStats consumir o escudo
  if (
    !completedSet.has(yesterday) &&
    !frozenSet.has(yesterday) &&
    completedSet.has(dayBefore) &&
    (wallet.streakFreezeCount ?? 0) > 0
  ) {
    recomputeUserConsistencyStats(userId, today);
    return;
  }

  let computedStreak = 0;
  let cursor: Date | null = null;
  if (completedSet.has(today)) {
    cursor = new Date(anchorDate);
  } else if (completedSet.has(yesterday) || frozenSet.has(yesterday)) {
    cursor = yesterdayDt;
  }
  while (cursor) {
    const iso = cursor.toISOString().slice(0, 10);
    if (completedSet.has(iso)) {
      computedStreak += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    } else if (frozenSet.has(iso)) {
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    } else {
      break;
    }
  }
  if (Number(row.streak ?? 0) !== computedStreak) {
    recomputeUserConsistencyStats(userId, today);
  }
}

function grantUserGold(
  userId: string,
  awards: Array<{ key: string; amount: number }>
): number {
  if (awards.length === 0) return 0;
  const row = db
    .prepare('SELECT xp, total_completed_days, preferences_json FROM users WHERE id = ?')
    .get(userId) as
    | { xp: number; total_completed_days: number; preferences_json: string }
    | undefined;
  if (!row) return 0;

  const rawPrefs = {
    ...DEFAULT_PREFERENCES,
    ...JSON.parse(String(row.preferences_json || '{}')),
  };
  let wallet = normalizeGoldWallet(rawPrefs.goldWallet, {
    xp: Number(row.xp ?? 0),
    totalCompletedDays: Number(row.total_completed_days ?? 0),
  });

  let totalAwarded = 0;
  for (const item of awards) {
    const res = awardGoldOnce(wallet, item.key, item.amount);
    wallet = res.wallet;
    totalAwarded += res.awarded;
  }

  if (totalAwarded > 0 || !rawPrefs.goldWallet?.initialized) {
    markLocalUserWrite(userId);
    const nextPrefs = {
      ...rawPrefs,
      goldWallet: wallet,
    };
    db.prepare('UPDATE users SET preferences_json = ? WHERE id = ?').run(
      JSON.stringify(nextPrefs),
      userId
    );
    void syncRecordToSupabase('profiles', {
      id: userId,
      preferences: nextPrefs,
      updated_at: new Date().toISOString(),
    });
  }

  return totalAwarded;
}

function awardMedalsAndNotify(userId: string, allowAutoShare: boolean): string[] {
  const newMedals = syncUserMedals(userId);
  if (newMedals.length > 0) {
    const unlockedIso = new Date().toISOString();
    const medalGoldAwards: Array<{ key: string; amount: number }> = [];
    for (const code of newMedals) {
      void syncRecordToSupabase(
        'user_medals',
        { user_id: userId, medal_code: code, unlocked_at: unlockedIso },
        'user_id,medal_code'
      );
      const medalInfo = MEDAL_CATALOG.find((m) => m.code === code);
      const tierGold =
        medalInfo?.tier === 'platina'
          ? GOLD_REWARDS.MEDAL_PLATINUM
          : medalInfo?.tier === 'ouro'
            ? GOLD_REWARDS.MEDAL_GOLD
            : medalInfo?.tier === 'prata'
              ? GOLD_REWARDS.MEDAL_SILVER
              : GOLD_REWARDS.MEDAL_BRONZE;
      medalGoldAwards.push({ key: `medal:${code}`, amount: tierGold });
    }
    grantUserGold(userId, medalGoldAwards);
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
  if (delta === 0 || !Number.isFinite(delta) || challengeTypes.length === 0) return;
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
  res.setHeader('Access-Control-Allow-Origin', '*');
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
    service: 'ruptura-ritual-matinal',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    memoryRssMb: Math.round((process.memoryUsage().rss / 1024 / 1024) * 10) / 10,
    sqliteOk,
    onlineClients: wss.clients.size,
    supabaseConfigured: isSupabaseConfigured(),
  });
}

let remoteApkCheckCache: { checkedAt: number; available: boolean; url: string } = {
  checkedAt: 0,
  available: false,
  url: '',
};

app.get('/api/downloads/android-apk', async (_req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  const remoteUrl =
    (process.env.ANDROID_APK_DOWNLOAD_URL || '').trim() ||
    'https://github.com/MarcioPereira001/Ruptura-App/releases/latest/download/Ruptura-Android.apk';

  // Prioriza o APK mais novo compilado automaticamente pelo GitHub Actions (com cache de 60s)
  if (Date.now() - remoteApkCheckCache.checkedAt > 60_000 || remoteApkCheckCache.url !== remoteUrl) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const headRes = await fetch(remoteUrl, {
        method: 'HEAD',
        redirect: 'manual',
        signal: controller.signal,
      });
      clearTimeout(timer);
      remoteApkCheckCache = {
        checkedAt: Date.now(),
        available: headRes.status === 200 || headRes.status === 301 || headRes.status === 302,
        url: remoteUrl,
      };
    } catch {
      remoteApkCheckCache = { checkedAt: Date.now(), available: false, url: remoteUrl };
    }
  }

  if (remoteApkCheckCache.available) {
    res.redirect(302, remoteUrl);
    return;
  }

  // Fallback imediato para o APK local embutido no deploy
  const localCandidates = [
    path.resolve(process.cwd(), 'public', 'downloads', 'Ruptura-Android.apk'),
    path.resolve(process.cwd(), 'Ruptura-Android.apk'),
  ];
  for (const candidate of localCandidates) {
    if (fs.existsSync(candidate)) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', 'attachment; filename="Ruptura-Android.apk"');
      res.sendFile(candidate);
      return;
    }
  }
  res.redirect(302, remoteUrl);
});

app.options(['/api/health', '/api/ping'], (_req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.status(204).end();
});
app.get(['/api/health', '/api/cron/keep-alive', '/api/ping'], handleKeepAlive);
app.head(['/api/health', '/api/cron/keep-alive', '/api/ping'], (_req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.status(200).end();
});

// Public active validated release check (runs before app boot so users lock on mandatory update when Admin publishes)
const releaseCheckLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 60 });
let lastRemoteReleaseCheckAt = 0;

app.get('/api/release/active', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!releaseCheckLimiter.check(`release:${clientIp}`).allowed) {
    res.json({
      validatedRelease: getActiveValidatedRelease(),
      currentBuildId: SERVER_BUILD_ID,
    });
    return;
  }
  try {
    if (isSupabaseConfigured() && Date.now() - lastRemoteReleaseCheckAt >= 5000) {
      lastRemoteReleaseCheckAt = Date.now();
      const remoteRelease = await fetchActiveReleaseFromSupabase();
      if (remoteRelease) {
        const localRelease = getActiveValidatedRelease();
        if (!localRelease || localRelease.versionTag !== remoteRelease.versionTag) {
          setActiveValidatedRelease(remoteRelease);
        }
      }
    }
  } catch {
    // Use local SQLite active release cache if Supabase is temporarily unreachable
  }
  res.json({
    validatedRelease: getActiveValidatedRelease(),
    currentBuildId: SERVER_BUILD_ID,
  });
});

function buildFullWorkspace(userId: string) {
  const workspace = getUserWorkspace(userId);
  if (!workspace) return null;
  const feedSlice = getCommunityFeed(userId, 21);
  return {
    ...workspace,
    communityFeed: feedSlice.slice(0, 20),
    communityFeedHasMore: feedSlice.length > 20,
    leaderboard: getLeaderboard(12, userId),
    groups: getAccountabilityGroups(userId),
    socialConnections: getSocialConnections(userId),
    challenges: getCommunityChallenges(userId),
    myFeedbacks: getUserFeedbacks(userId),
    validatedRelease: getActiveValidatedRelease(),
    currentBuildId: SERVER_BUILD_ID,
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

    const currentTokenVersion = getUserTokenVersion(payload.userId);
    const payloadVersion = typeof payload.v === 'number' ? payload.v : 0;
    if (payloadVersion < currentTokenVersion) {
      res.json({ authenticated: false });
      return;
    }

    refreshUserStreakIfStale(payload.userId);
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
    const { fullName, username, email, password, confirmPassword } = req.body as {
      fullName?: string;
      username?: string;
      email?: string;
      password?: string;
      confirmPassword?: string;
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
    if (typeof password !== 'string') {
      res.status(400).json({ error: 'Informe uma senha válida.' });
      return;
    }
    const passwordCheck = evaluatePasswordPolicy(password, {
      email: cleanEmail,
      username: cleanUsername,
      fullName: cleanName,
    });
    if (!passwordCheck.isValid) {
      res.status(400).json({ error: passwordCheck.firstError || 'Escolha uma senha forte.' });
      return;
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      res.status(400).json({ error: 'As senhas informadas não coincidem.' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM users WHERE LOWER(email) = ? OR LOWER(username) = ?')
      .get(cleanEmail, cleanUsername) as { id: string } | undefined;
    if (existing) {
      res.status(409).json({ error: 'E-mail ou nome de usuário já está em uso.' });
      return;
    }

    const defaultBio = 'Em jornada de 30 dias · Ritual Matinal & Protocolo de Ativação.';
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
      const isConflict = /already|exists|uso|registered/i.test(sbResult.error);
      res.status(isConflict ? 409 : 400).json({
        error: isConflict
          ? 'E-mail ou nome de usuário já está em uso.'
          : 'Não foi possível concluir o cadastro no momento. Verifique os dados informados.',
      });
      return;
    }

    const userId = sbResult.uid || crypto.randomUUID();
    const passHash = hashPassword(password);
    const nowIso = new Date().toISOString();

    try {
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
    } catch (insertErr) {
      if (sbResult.uid) {
        await deleteAuthUserFromSupabase(sbResult.uid).catch(() => {});
      }
      throw insertErr;
    }

    const starter = createUserStarterData(userId);
    void syncStarterDataToSupabase({
      userId,
      goal: starter.goal,
      tasks: starter.tasks,
      affirmation: starter.affirmation,
    });

    const token = signSessionToken(userId, cleanUsername, 0);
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

    if (isSupabaseConfigured() && (!row || isValidUuid(String(row.id)))) {
      // Quando Supabase Auth está ativo, ele é sempre a Fonte da Verdade da senha (evita bypass via hash antigo em SQLite)
      const hydrated = await hydrateUserFromSupabaseLogin(rawId, password);
      if (!hydrated) {
        res.status(401).json({ error: 'Credenciais inválidas. Confira usuário e senha.' });
        return;
      }
      upsertHydratedUserFromSupabase(hydrated, password);
      row = db.prepare('SELECT * FROM users WHERE id = ?').get(hydrated.uid) as
        | Record<string, unknown>
        | undefined;
    }

    if (!row || !verifyPassword(password, String(row.password_hash))) {
      res.status(401).json({ error: 'Credenciais inválidas. Confira usuário e senha.' });
      return;
    }

    await syncCommunityFromSupabase();

    const userId = String(row.id);
    const username = String(row.username);
    const tokenVersion = getUserTokenVersion(userId);
    const token = signSessionToken(userId, username, tokenVersion);
    setAuthCookie(res, token);
    refreshUserStreakIfStale(userId);
    const workspace = buildFullWorkspace(userId);
    res.json({ token, workspace });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Erro interno ao entrar.' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  const token = extractTokenFromRequest(req);
  if (token) {
    revokeSessionToken(token);
  }
  res.clearCookie('ruptura_token', {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
  res.json({ ok: true });
});

// Change own password (authenticated user)
const changePasswordLimiter = createRateLimiter({ windowMs: 15 * 60_000, maxRequests: 10 });
app.patch('/api/auth/password', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const rl = changePasswordLimiter.check(`pwd:${userId}`);
  if (!rl.allowed) {
    res.status(429).json({
      error: `Muitas tentativas de alteração de senha. Aguarde ${rl.retryAfterSeconds}s.`,
    });
    return;
  }

  const { currentPassword, newPassword } = req.body as {
    currentPassword?: string;
    newPassword?: string;
  };
  const curr = String(currentPassword || '');
  const next = String(newPassword || '');
  if (!curr || !next) {
    res.status(400).json({ error: 'Informe a senha atual e a nova senha.' });
    return;
  }

  const row = db
    .prepare('SELECT id, username, email, full_name, password_hash FROM users WHERE id = ?')
    .get(userId) as
    | { id: string; username: string; email: string; full_name: string; password_hash: string }
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Conta não encontrada.' });
    return;
  }
  let currentPasswordOk = verifyPassword(curr, row.password_hash);
  if (!currentPasswordOk && isSupabaseConfigured() && isValidUuid(userId)) {
    currentPasswordOk = await verifySupabaseUserPassword(row.email, curr);
  }
  if (!currentPasswordOk) {
    res.status(401).json({ error: 'Senha atual incorreta.' });
    return;
  }
  if (curr === next) {
    res.status(400).json({ error: 'A nova senha deve ser diferente da senha atual.' });
    return;
  }

  const policy = evaluatePasswordPolicy(next, {
    email: row.email,
    username: row.username,
    fullName: row.full_name,
  });
  if (!policy.isValid) {
    res.status(400).json({ error: policy.firstError || 'A nova senha não atende aos critérios de segurança.' });
    return;
  }

  if (isSupabaseConfigured() && isValidUuid(userId)) {
    const supaRes = await updateAuthUserCredentialsInSupabase(userId, { password: next });
    if (!supaRes.ok) {
      res.status(502).json({
        error: supaRes.error || 'Falha ao atualizar senha no serviço de autenticação.',
      });
      return;
    }
  }

  const nextHash = hashPassword(next);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(nextHash, userId);

  const { nextVersion, updatedPreferences } = bumpUserTokenVersion(userId);
  if (updatedPreferences) {
    void syncRecordToSupabase('profiles', {
      id: userId,
      preferences: updatedPreferences,
      updated_at: new Date().toISOString(),
    });
  }

  const freshToken = signSessionToken(userId, row.username, nextVersion);
  setAuthCookie(res, freshToken);

  logSystemEvent({
    level: 'AUTH',
    method: 'PATCH',
    path: '/api/auth/password',
    statusCode: 200,
    userId,
    message: 'Senha alterada pelo próprio usuário (sessões anteriores revogadas).',
    meta: { changedBy: 'self', tokenVersion: nextVersion },
    persistRemote: true,
  });

  res.json({ ok: true, token: freshToken });
});

const passwordRecoveryLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 6 });

app.post('/api/auth/forgot-password', async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  const rl = passwordRecoveryLimiter.check(`forgot:${clientIp}`);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSeconds));
    res.status(429).json({ error: 'Muitas tentativas. Aguarde alguns minutos antes de solicitar novamente.' });
    return;
  }

  const rawIdentifier = String((req.body as { identifier?: unknown })?.identifier ?? '')
    .trim()
    .toLowerCase();
  if (!rawIdentifier || rawIdentifier.length < 3 || rawIdentifier.length > 120) {
    res.status(400).json({ error: 'Informe seu e-mail ou nome de usuário cadastrado.' });
    return;
  }

  if (!isSupabaseConfigured()) {
    res.status(503).json({
      error: 'Recuperação automática por e-mail indisponível neste ambiente. Entre em contato com o administrador.',
    });
    return;
  }

  const publicBaseUrl = (process.env.PUBLIC_APP_URL || 'https://ruptura-app.onrender.com').replace(/\/+$/, '');
  await sendSupabasePasswordRecoveryEmail(rawIdentifier, `${publicBaseUrl}/`);

  res.status(200).json({
    ok: true,
    message: 'Se a conta estiver cadastrada, enviamos um link seguro de redefinição para o e-mail vinculado.',
  });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  const rl = passwordRecoveryLimiter.check(`reset:${clientIp}`);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSeconds));
    res.status(429).json({ error: 'Muitas tentativas. Aguarde alguns minutos e tente novamente.' });
    return;
  }

  const { accessToken, newPassword, confirmPassword } = (req.body || {}) as {
    accessToken?: string;
    newPassword?: string;
    confirmPassword?: string;
  };
  const tokenStr = typeof accessToken === 'string' ? accessToken.trim() : '';
  const nextPass = typeof newPassword === 'string' ? newPassword : '';

  if (!tokenStr) {
    res.status(400).json({ error: 'Token de recuperação ausente ou expirado. Solicite um novo link.' });
    return;
  }
  if (!nextPass) {
    res.status(400).json({ error: 'Informe a nova senha.' });
    return;
  }
  if (confirmPassword !== undefined && nextPass !== confirmPassword) {
    res.status(400).json({ error: 'A confirmação da nova senha não coincide.' });
    return;
  }

  const verified = await verifySupabaseRecoveryAccessToken(tokenStr);
  if (!verified) {
    res.status(401).json({ error: 'Link de recuperação inválido ou expirado. Solicite um novo e-mail.' });
    return;
  }

  let localRow = db
    .prepare('SELECT id, username, email, full_name FROM users WHERE id = ?')
    .get(verified.uid) as
    | { id: string; username: string; email: string; full_name: string }
    | undefined;

  if (!localRow) {
    const hydrated = await hydrateUserFromSupabaseById(verified.uid);
    if (hydrated) {
      upsertHydratedUserFromSupabase(hydrated);
      localRow = db
        .prepare('SELECT id, username, email, full_name FROM users WHERE id = ?')
        .get(verified.uid) as
        | { id: string; username: string; email: string; full_name: string }
        | undefined;
    }
  }

  if (!localRow) {
    res.status(404).json({ error: 'Conta associada não encontrada.' });
    return;
  }

  const policy = evaluatePasswordPolicy(nextPass, {
    email: localRow.email,
    username: localRow.username,
    fullName: localRow.full_name,
  });
  if (!policy.isValid) {
    res.status(400).json({ error: policy.firstError || 'Escolha uma senha forte.' });
    return;
  }

  const supaUpdate = await updateAuthUserCredentialsInSupabase(verified.uid, { password: nextPass });
  if (!supaUpdate.ok) {
    res.status(502).json({ error: supaUpdate.error || 'Falha ao redefinir senha na nuvem.' });
    return;
  }

  const nextHash = hashPassword(nextPass);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(nextHash, verified.uid);

  const { nextVersion, updatedPreferences } = bumpUserTokenVersion(verified.uid);
  if (updatedPreferences) {
    void syncRecordToSupabase('profiles', {
      id: verified.uid,
      preferences: updatedPreferences,
      updated_at: new Date().toISOString(),
    });
  }

  const freshSessionToken = signSessionToken(verified.uid, localRow.username, nextVersion);
  setAuthCookie(res, freshSessionToken);

  logSystemEvent({
    level: 'AUTH',
    method: 'POST',
    path: '/api/auth/reset-password',
    statusCode: 200,
    userId: verified.uid,
    message: 'Senha redefinida via link seguro de recuperação (sessões antigas revogadas).',
    meta: { tokenVersion: nextVersion },
    persistRemote: true,
  });

  refreshUserStreakIfStale(verified.uid);
  const workspace = buildFullWorkspace(verified.uid);
  res.status(200).json({ ok: true, token: freshSessionToken, workspace });
});

// Full authenticated workspace snapshot
app.get('/api/workspace', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  if (isSupabaseConfigured()) {
    await syncCommunityFromSupabase();
  }
  refreshUserStreakIfStale(userId);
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

  const nextFullName = typeof fullName === 'string' && fullName.trim().length >= 2 ? fullName.trim().slice(0, 80) : current.fullName;
  const nextBio = typeof bio === 'string' ? bio.trim().slice(0, 320) : current.bio;
  const currentWallet = normalizeGoldWallet(current.preferences.goldWallet, {
    xp: current.xp,
    totalCompletedDays: current.totalCompletedDays,
  });
  const rawNextAvatar = avatar ? normalizeAvatarConfig({ ...current.avatar, ...avatar }) : current.avatar;
  const nextAvatar = sanitizeAvatarAgainstWallet(
    rawNextAvatar,
    current.avatar,
    currentWallet.ownedItemIds
  );
  const nextPrefs = (() => {
    if (!preferences || typeof preferences !== 'object') return current.preferences;
    const p = preferences as Record<string, unknown>;
    const merged = { ...current.preferences };
    if (typeof p.theme === 'string' && p.theme.trim()) merged.theme = p.theme.trim().slice(0, 40) as typeof merged.theme;
    if (typeof p.accent === 'string' && p.accent.trim()) merged.accent = p.accent.trim().slice(0, 40) as typeof merged.accent;
    if (Array.isArray(p.widgets)) {
      merged.widgets = p.widgets.filter((w): w is typeof merged.widgets[number] => typeof w === 'string').slice(0, 20);
    }
    if (p.routineMode === 'full' || p.routineMode === 'six_min') merged.routineMode = p.routineMode;
    if (typeof p.reminderTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(p.reminderTime)) {
      merged.reminderTime = p.reminderTime;
    }
    if (typeof p.wakeUpTarget === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(p.wakeUpTarget)) {
      merged.wakeUpTarget = p.wakeUpTarget;
    }
    if (typeof p.reminderEnabled === 'boolean') merged.reminderEnabled = p.reminderEnabled;
    if (typeof p.shareAchievements === 'boolean') merged.shareAchievements = p.shareAchievements;
    if (typeof p.avatarSetupDone === 'boolean') merged.avatarSetupDone = p.avatarSetupDone;
    if (typeof p.onboardingCompleted === 'boolean') merged.onboardingCompleted = p.onboardingCompleted;
    if (
      typeof p.primaryFocus === 'string' &&
      ['energy', 'focus', 'peace', 'discipline'].includes(p.primaryFocus)
    ) {
      merged.primaryFocus = p.primaryFocus as typeof merged.primaryFocus;
    }
    if (p.careProfile && typeof p.careProfile === 'object') {
      const normalizedCare = normalizeCareProfile({
        ...current.preferences.careProfile,
        ...(p.careProfile as Record<string, unknown>),
      });
      // Preserva lastActiveAt controlado pelo servidor para impedir NaN no motor de IA
      normalizedCare.lastActiveAt = current.preferences.careProfile?.lastActiveAt || new Date().toISOString();
      merged.careProfile = normalizedCare;
    }
    if (p.visionBoard && typeof p.visionBoard === 'object') {
      const normalizedVb = normalizeVisionBoard(p.visionBoard as typeof merged.visionBoard);
      const prevItems = current.preferences.visionBoard?.items ?? [];
      const nextPaths = new Set(
        normalizedVb.items
          .map((it) => extractVisionBoardStoragePath(userId, it))
          .filter((sp): sp is string => Boolean(sp))
      );
      const removedPaths = prevItems
        .map((it) => extractVisionBoardStoragePath(userId, it))
        .filter((sp): sp is string => typeof sp === 'string' && !nextPaths.has(sp));
      if (removedPaths.length > 0) {
        void deleteVisionBoardObjectsFromSupabase(userId, removedPaths);
      }
      merged.visionBoard = normalizedVb;
    }
    if (p.goldWallet && typeof p.goldWallet === 'object') {
      const gw = p.goldWallet as { equippedCelebration?: string };
      if (typeof gw.equippedCelebration === 'string') {
        const nextCel = gw.equippedCelebration;
        const shopCel = GOLD_SHOP_ITEMS.find((i) => i.celebrationId === nextCel);
        if (
          nextCel === 'classic' ||
          (shopCel && currentWallet.ownedItemIds.includes(shopCel.id))
        ) {
          currentWallet.equippedCelebration = nextCel as typeof currentWallet.equippedCelebration;
        }
      }
      merged.goldWallet = currentWallet;
    }
    return merged;
  })();

  markLocalUserWrite(userId);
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

  const updatedRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
  if (!updatedRow) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }
  const updatedUser = mapUserRow(updatedRow);
  broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });
  broadcastToUser(userId, { type: 'workspace:sync', table: 'profiles' });
  res.json({ user: updatedUser });
});

// Morning Tasks CRUD
const taskWriteLimiter = createRateLimiter({ maxRequests: 60, windowMs: 60_000 });
app.post('/api/tasks', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const rl = taskWriteLimiter.check(`task-create:${userId}`);
  if (!rl.allowed) {
    res.status(429).json({ error: 'Muitas operações em sequência. Aguarde alguns segundos.' });
    return;
  }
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
  const rawDaysOfWeek = Array.isArray(body.daysOfWeek)
    ? Array.from(
        new Set(
          body.daysOfWeek
            .map((d) => Math.round(Number(d)))
            .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        )
      )
    : [0, 1, 2, 3, 4, 5, 6];
  const daysOfWeek = rawDaysOfWeek.length > 0 ? rawDaysOfWeek : [0, 1, 2, 3, 4, 5, 6];
  const subtasks = Array.isArray(body.subtasks)
    ? body.subtasks.slice(0, 25).map((s, idx) => {
        const obj = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
        return {
          id: String(obj.id || `st-${idx + 1}`).slice(0, 64),
          label: String(obj.label || '').trim().slice(0, 160),
          done: Boolean(obj.done),
        };
      }).filter((s) => s.label.length > 0)
    : [];
  const saverType = ALLOWED_SAVER_TYPES.has(String(body.saverType)) ? String(body.saverType) : 'CUSTOM';
  const fiee = ALLOWED_FIEE.has(String(body.fiee)) ? String(body.fiee) : 'INTELECTUAL';
  const lifeArea = ALLOWED_LIFE_AREAS.has(String(body.lifeArea)) ? String(body.lifeArea) : 'MENTALIDADE';
  const priority = ALLOWED_PRIORITIES.has(String(body.priority)) ? String(body.priority) : 'alta';

  let validGoalId: string | null = null;
  if (body.goalId) {
    const candidateGoalId = String(body.goalId);
    const ownedGoal = db
      .prepare('SELECT id FROM goals_level10 WHERE id = ? AND user_id = ?')
      .get(candidateGoalId, userId) as { id: string } | undefined;
    validGoalId = ownedGoal ? ownedGoal.id : null;
  }

  markLocalUserWrite(userId);
  const durMinutes = clampInt(body.durationMinutes, 1, 180, 10);
  const sixMinSecs = clampInt(body.sixMinDurationSeconds, 15, 300, 60);
  const targetVal = clampInt(body.targetMetricValue, 1, 10000, 10);
  const sortOrderVal = Number(maxSort.m) + 1;
  const ALLOWED_TASK_FORMATS = new Set([
    'standard',
    'timer_exercise',
    'video_youtube',
    'reading',
    'writing',
    'affirmation',
    'checklist',
  ]);
  const routineScope = body.routineScope === 'morning' ? 'morning' : 'daily';
  const taskFormat = ALLOWED_TASK_FORMATS.has(String(body.taskFormat))
    ? String(body.taskFormat)
    : 'standard';
  const youtubeUrl = typeof body.youtubeUrl === 'string' ? body.youtubeUrl.trim().slice(0, 300) : '';
  const youtubeVideoId =
    taskFormat === 'video_youtube' || youtubeUrl
      ? extractYouTubeVideoId(youtubeUrl || (typeof body.youtubeVideoId === 'string' ? body.youtubeVideoId : ''))
      : '';
  const reminderEnabled = Boolean(body.reminderEnabled);
  const reminderTime =
    typeof body.reminderTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(body.reminderTime.trim())
      ? body.reminderTime.trim()
      : '';

  db.prepare(`
    INSERT INTO morning_tasks (
      id, user_id, goal_id, title, description, saver_type, fiee, life_area,
      duration_minutes, six_min_duration_seconds, scheduled_time, priority,
      target_metric_label, target_metric_value, days_of_week_json, subtasks_json,
      sort_order, is_default_book_task, active,
      routine_scope, task_format, youtube_url, youtube_video_id, reminder_enabled, reminder_time
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    userId,
    validGoalId,
    title.slice(0, 140),
    String(body.description || '').slice(0, 1000),
    saverType,
    fiee,
    lifeArea,
    durMinutes,
    sixMinSecs,
    String(body.scheduledTime || '06:35').slice(0, 10),
    priority,
    String(body.targetMetricLabel || 'minutos').slice(0, 40),
    targetVal,
    JSON.stringify(daysOfWeek),
    JSON.stringify(subtasks),
    sortOrderVal,
    routineScope,
    taskFormat,
    youtubeUrl,
    youtubeVideoId,
    reminderEnabled ? 1 : 0,
    reminderTime
  );

  void syncRecordToSupabase('morning_tasks', {
    id,
    user_id: userId,
    goal_id: validGoalId,
    title: title.slice(0, 140),
    description: String(body.description || '').slice(0, 1000),
    saver_type: saverType,
    fiee,
    life_area: lifeArea,
    duration_minutes: durMinutes,
    six_min_duration_seconds: sixMinSecs,
    scheduled_time: String(body.scheduledTime || '06:35').slice(0, 10),
    priority,
    target_metric_label: String(body.targetMetricLabel || 'minutos').slice(0, 40),
    target_metric_value: targetVal,
    days_of_week: daysOfWeek,
    subtasks,
    sort_order: sortOrderVal,
    is_default_book_task: false,
    active: true,
    routine_scope: routineScope,
    task_format: taskFormat,
    youtube_url: youtubeUrl,
    youtube_video_id: youtubeVideoId,
    reminder_enabled: reminderEnabled,
    reminder_time: reminderTime,
  });

  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'morning_tasks' });
  res.status(201).json({ tasks: workspace?.tasks ?? [] });
});

app.post('/api/tasks/reorder', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const orderedIds = Array.isArray((req.body as { orderedIds?: unknown })?.orderedIds)
    ? ((req.body as { orderedIds: unknown[] }).orderedIds)
        .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        .slice(0, 200)
    : [];
  if (orderedIds.length === 0) {
    res.status(400).json({ error: 'Informe a lista ordenada de tarefas.' });
    return;
  }

  markLocalUserWrite(userId);
  const updateStmt = db.prepare('UPDATE morning_tasks SET sort_order = ? WHERE id = ? AND user_id = ?');
  const runReorder = db.transaction(() => {
    orderedIds.forEach((tid, idx) => {
      updateStmt.run(idx + 1, tid, userId);
    });
  });
  runReorder();

  const workspace = getUserWorkspace(userId);
  const updatedTasks = workspace?.tasks ?? [];
  for (const t of updatedTasks) {
    if (orderedIds.includes(t.id)) {
      void syncRecordToSupabase('morning_tasks', {
        id: t.id,
        user_id: userId,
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
        routine_scope: t.routineScope ?? 'morning',
        task_format: t.taskFormat ?? 'standard',
        youtube_url: t.youtubeUrl ?? '',
        youtube_video_id: t.youtubeVideoId ?? '',
        reminder_enabled: Boolean(t.reminderEnabled),
        reminder_time: t.reminderTime ?? '',
      });
    }
  }

  broadcastToUser(userId, { type: 'workspace:sync', table: 'morning_tasks' });
  res.json({ tasks: updatedTasks });
});

app.post('/api/tasks/bulk', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const rl = taskWriteLimiter.check(`task-bulk:${userId}`);
  if (!rl.allowed) {
    res.status(429).json({ error: 'Muitas operações em sequência. Aguarde alguns segundos.' });
    return;
  }

  const rawItems = Array.isArray((req.body as { items?: unknown })?.items)
    ? ((req.body as { items: unknown[] }).items).slice(0, 30)
    : [];
  if (rawItems.length === 0) {
    res.status(400).json({ error: 'Adicione pelo menos uma tarefa para criar em massa.' });
    return;
  }

  const ALLOWED_TASK_FORMATS = new Set([
    'standard',
    'timer_exercise',
    'video_youtube',
    'reading',
    'writing',
    'affirmation',
    'checklist',
  ]);

  const maxSortRow = db
    .prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM morning_tasks WHERE user_id = ?')
    .get(userId) as { m: number };
  let nextSortOrder = Number(maxSortRow.m) + 1;

  const createdRecords: Array<Record<string, unknown>> = [];
  let updatedCount = 0;
  const alarmsToCreate: Array<{ label: string; time: string; daysOfWeek: number[] }> = [];

  const existingTaskRows = db
    .prepare('SELECT id, goal_id, subtasks_json, is_default_book_task, sort_order FROM morning_tasks WHERE user_id = ?')
    .all(userId) as Array<{
    id: string;
    goal_id: string | null;
    subtasks_json: string;
    is_default_book_task: number;
    sort_order: number;
  }>;
  const existingTaskMap = new Map(existingTaskRows.map((r) => [r.id, r]));

  const insertStmt = db.prepare(`
    INSERT INTO morning_tasks (
      id, user_id, goal_id, title, description, saver_type, fiee, life_area,
      duration_minutes, six_min_duration_seconds, scheduled_time, priority,
      target_metric_label, target_metric_value, days_of_week_json, subtasks_json,
      sort_order, is_default_book_task, active,
      routine_scope, task_format, youtube_url, youtube_video_id, reminder_enabled, reminder_time
    ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '[]', ?, 0, 1, ?, ?, ?, ?, ?, ?)
  `);

  const updateExistingStmt = db.prepare(`
    UPDATE morning_tasks SET
      title = ?,
      description = ?,
      saver_type = ?,
      fiee = ?,
      life_area = ?,
      duration_minutes = ?,
      six_min_duration_seconds = ?,
      scheduled_time = ?,
      priority = ?,
      target_metric_label = ?,
      target_metric_value = ?,
      days_of_week_json = ?,
      active = 1,
      routine_scope = ?,
      task_format = ?,
      youtube_url = ?,
      youtube_video_id = ?,
      reminder_enabled = ?,
      reminder_time = ?
    WHERE id = ? AND user_id = ?
  `);

  markLocalUserWrite(userId);
  const runBulk = db.transaction(() => {
    for (const raw of rawItems) {
      if (!raw || typeof raw !== 'object') continue;
      const b = raw as Record<string, unknown>;
      const title = String(b.title || '').trim().slice(0, 140);
      if (!title) continue;

      const taskFormat = ALLOWED_TASK_FORMATS.has(String(b.taskFormat))
        ? String(b.taskFormat)
        : 'standard';
      const routineScope = b.routineScope === 'morning' ? 'morning' : 'daily';
      const defaultSaverByFormat: Record<string, string> = {
        timer_exercise: 'EXERCISE',
        video_youtube: 'SILENCE',
        reading: 'READING',
        writing: 'SCRIBING',
        affirmation: 'AFFIRMATIONS',
        checklist: 'CUSTOM',
        standard: 'CUSTOM',
      };
      const saverType = ALLOWED_SAVER_TYPES.has(String(b.saverType))
        ? String(b.saverType)
        : (defaultSaverByFormat[taskFormat] || 'CUSTOM');
      const fiee = ALLOWED_FIEE.has(String(b.fiee))
        ? String(b.fiee)
        : saverType === 'EXERCISE'
          ? 'FISICA'
          : saverType === 'SILENCE'
            ? 'ESPIRITUAL'
            : 'INTELECTUAL';
      const lifeArea = ALLOWED_LIFE_AREAS.has(String(b.lifeArea)) ? String(b.lifeArea) : 'MENTALIDADE';
      const priority = ALLOWED_PRIORITIES.has(String(b.priority)) ? String(b.priority) : 'media';
      const durMinutes = clampInt(b.durationMinutes, 1, 180, taskFormat === 'checklist' ? 5 : 10);
      const sixMinSecs = clampInt(b.sixMinDurationSeconds, 15, 300, 60);
      const targetVal = clampInt(b.targetMetricValue, 1, 10000, durMinutes);
      const targetLbl = String(
        b.targetMetricLabel || (taskFormat === 'reading' ? 'páginas' : 'minutos')
      ).slice(0, 40);
      const rawDays = Array.isArray(b.daysOfWeek)
        ? Array.from(
            new Set(
              b.daysOfWeek
                .map((d) => Math.round(Number(d)))
                .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
            )
          )
        : [0, 1, 2, 3, 4, 5, 6];
      const daysOfWeek = rawDays.length > 0 ? rawDays : [0, 1, 2, 3, 4, 5, 6];
      const scheduledTime =
        typeof b.scheduledTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.scheduledTime.trim())
          ? b.scheduledTime.trim()
          : '08:00';
      const youtubeUrl = typeof b.youtubeUrl === 'string' ? b.youtubeUrl.trim().slice(0, 300) : '';
      const rawYtId = typeof b.youtubeVideoId === 'string' ? b.youtubeVideoId.trim() : '';
      const youtubeVideoId =
        taskFormat === 'video_youtube' || youtubeUrl || rawYtId
          ? extractYouTubeVideoId(youtubeUrl || rawYtId)
          : '';
      const reminderEnabled = Boolean(b.reminderEnabled);
      const reminderTime =
        typeof b.reminderTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.reminderTime.trim())
          ? b.reminderTime.trim()
          : reminderEnabled
            ? scheduledTime
            : '';

      const mergeTargetId =
        typeof b.mergeTargetTaskId === 'string' && existingTaskMap.has(b.mergeTargetTaskId.trim())
          ? b.mergeTargetTaskId.trim()
          : null;
      const existingTarget = mergeTargetId ? existingTaskMap.get(mergeTargetId) : undefined;
      const description = String(b.description || '').slice(0, 1000);

      if (existingTarget && mergeTargetId) {
        const finalScope = existingTarget.is_default_book_task ? 'morning' : routineScope;
        updateExistingStmt.run(
          title,
          description,
          saverType,
          fiee,
          lifeArea,
          durMinutes,
          sixMinSecs,
          scheduledTime,
          priority,
          targetLbl,
          targetVal,
          JSON.stringify(daysOfWeek),
          finalScope,
          taskFormat,
          youtubeUrl,
          youtubeVideoId,
          reminderEnabled ? 1 : 0,
          reminderTime,
          mergeTargetId,
          userId
        );
        updatedCount += 1;
        createdRecords.push({
          id: mergeTargetId,
          user_id: userId,
          goal_id: existingTarget.goal_id ?? null,
          title,
          description,
          saver_type: saverType,
          fiee,
          life_area: lifeArea,
          duration_minutes: durMinutes,
          six_min_duration_seconds: sixMinSecs,
          scheduled_time: scheduledTime,
          priority,
          target_metric_label: targetLbl,
          target_metric_value: targetVal,
          days_of_week: daysOfWeek,
          subtasks: safeJsonParse(existingTarget.subtasks_json, []),
          sort_order: existingTarget.sort_order,
          is_default_book_task: Boolean(existingTarget.is_default_book_task),
          active: true,
          routine_scope: finalScope,
          task_format: taskFormat,
          youtube_url: youtubeUrl,
          youtube_video_id: youtubeVideoId,
          reminder_enabled: reminderEnabled,
          reminder_time: reminderTime,
        });
      } else {
        const id = crypto.randomUUID();
        const sortOrderVal = nextSortOrder++;

        insertStmt.run(
          id,
          userId,
          title,
          description,
          saverType,
          fiee,
          lifeArea,
          durMinutes,
          sixMinSecs,
          scheduledTime,
          priority,
          targetLbl,
          targetVal,
          JSON.stringify(daysOfWeek),
          sortOrderVal,
          routineScope,
          taskFormat,
          youtubeUrl,
          youtubeVideoId,
          reminderEnabled ? 1 : 0,
          reminderTime
        );

        createdRecords.push({
          id,
          user_id: userId,
          goal_id: null,
          title,
          description,
          saver_type: saverType,
          fiee,
          life_area: lifeArea,
          duration_minutes: durMinutes,
          six_min_duration_seconds: sixMinSecs,
          scheduled_time: scheduledTime,
          priority,
          target_metric_label: targetLbl,
          target_metric_value: targetVal,
          days_of_week: daysOfWeek,
          subtasks: [],
          sort_order: sortOrderVal,
          is_default_book_task: false,
          active: true,
          routine_scope: routineScope,
          task_format: taskFormat,
          youtube_url: youtubeUrl,
          youtube_video_id: youtubeVideoId,
          reminder_enabled: reminderEnabled,
          reminder_time: reminderTime,
        });
      }

      if (Boolean(b.createSmartAlarm) && reminderTime) {
        alarmsToCreate.push({ label: title.slice(0, 60), time: reminderTime, daysOfWeek });
      }
    }
  });
  runBulk();

  const dedupedRecordsById = new Map<string, Record<string, unknown>>();
  for (const rec of createdRecords) {
    dedupedRecordsById.set(String(rec.id), rec);
  }
  for (const rec of dedupedRecordsById.values()) {
    void syncRecordToSupabase('morning_tasks', rec);
  }

  let updatedUser = null;
  let actualCreatedAlarmsCount = 0;
  if (alarmsToCreate.length > 0) {
    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
    if (userRow) {
      const current = mapUserRow(userRow);
      const care = normalizeCareProfile(current.preferences.careProfile);
      const nextAlarms = [...care.alarms];
      for (const a of alarmsToCreate) {
        if (nextAlarms.length >= 15) break;
        const already = nextAlarms.some(
          (ex) => ex.time === a.time && ex.label.toLowerCase() === a.label.toLowerCase()
        );
        if (already) continue;
        nextAlarms.push({
          id: `alarm-task-${crypto.randomUUID().slice(0, 8)}`,
          label: a.label,
          time: a.time,
          daysOfWeek: a.daysOfWeek,
          enabled: true,
          sound: care.alarmSound || 'despertar_suave',
          angryPhrase: `Hora da sua tarefa: ${a.label}! Sem procrastinar!`,
          category: 'routine',
          antiSnoozeEnabled: true,
        });
        actualCreatedAlarmsCount += 1;
      }
      if (actualCreatedAlarmsCount > 0) {
        const nextPrefs = {
          ...current.preferences,
          careProfile: { ...care, alarms: nextAlarms },
        };
        db.prepare('UPDATE users SET preferences_json = ? WHERE id = ?').run(JSON.stringify(nextPrefs), userId);
        await syncRecordToSupabase('profiles', {
          id: userId,
          preferences: nextPrefs,
          updated_at: new Date().toISOString(),
        });
        const refreshed = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
        if (refreshed) updatedUser = mapUserRow(refreshed);
      }
    }
  }

  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'morning_tasks' });
  if (actualCreatedAlarmsCount > 0) {
    broadcastToUser(userId, { type: 'workspace:sync', table: 'profiles' });
  }
  res.status(201).json({
    createdCount: Math.max(0, dedupedRecordsById.size - updatedCount),
    updatedCount,
    createdAlarmsCount: actualCreatedAlarmsCount,
    tasks: workspace?.tasks ?? [],
    ...(updatedUser ? { user: updatedUser } : {}),
  });
});

const youtubeMetaRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: 25,
});
const youtubeMetaCache = new Map<
  string,
  { expiresAt: number; payload: { videoId: string; title: string; authorName: string; thumbnailUrl: string } }
>();

app.get('/api/youtube/meta', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const rl = youtubeMetaRateLimiter.check(`yt-meta:${userId}`);
  if (!rl.allowed) {
    res.status(429).json({ error: 'Muitas consultas de vídeo em sequência. Aguarde alguns segundos.' });
    return;
  }
  const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
  const videoId = extractYouTubeVideoId(rawUrl);
  if (!videoId) {
    res.status(400).json({ error: 'Link do YouTube inválido.' });
    return;
  }
  const cached = youtubeMetaCache.get(videoId);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.payload);
    return;
  }
  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const fallbackThumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (resp.ok) {
      const data = (await resp.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
      const safeThumb =
        typeof data.thumbnail_url === 'string' && /^https:\/\//i.test(data.thumbnail_url)
          ? data.thumbnail_url.slice(0, 300)
          : fallbackThumb;
      const payload = {
        videoId,
        title: String(data.title || '').slice(0, 120),
        authorName: String(data.author_name || '').slice(0, 80),
        thumbnailUrl: safeThumb,
      };
      if (youtubeMetaCache.size >= 200) {
        const firstKey = youtubeMetaCache.keys().next().value;
        if (firstKey) youtubeMetaCache.delete(firstKey);
      }
      youtubeMetaCache.set(videoId, { expiresAt: Date.now() + 30 * 60 * 1000, payload });
      res.json(payload);
      return;
    }
  } catch {
    // Fallback sem oembed
  }
  res.json({
    videoId,
    title: '',
    authorName: '',
    thumbnailUrl: fallbackThumb,
  });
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
  let updatedGoalId: unknown = existing.goal_id;
  if (b.goalId !== undefined) {
    if (!b.goalId) {
      updatedGoalId = null;
    } else {
      const ownedGoal = db
        .prepare('SELECT id FROM goals_level10 WHERE id = ? AND user_id = ?')
        .get(String(b.goalId), userId) as { id: string } | undefined;
      updatedGoalId = ownedGoal ? ownedGoal.id : null;
    }
  }
  markLocalUserWrite(userId);
  const rawPatchedTitle = b.title !== undefined ? String(b.title).trim().slice(0, 140) : '';
  const updatedTitle = rawPatchedTitle || String(existing.title);
  const updatedDesc = b.description !== undefined ? String(b.description).slice(0, 1000) : String(existing.description);
  const updatedSaver = b.saverType !== undefined && ALLOWED_SAVER_TYPES.has(String(b.saverType)) ? String(b.saverType) : String(existing.saver_type);
  const updatedFiee = b.fiee !== undefined && ALLOWED_FIEE.has(String(b.fiee)) ? String(b.fiee) : String(existing.fiee);
  const updatedArea = b.lifeArea !== undefined && ALLOWED_LIFE_AREAS.has(String(b.lifeArea)) ? String(b.lifeArea) : String(existing.life_area);
  const updatedDur = b.durationMinutes !== undefined ? clampInt(b.durationMinutes, 1, 180, Number(existing.duration_minutes) || 10) : clampInt(existing.duration_minutes, 1, 180, 10);
  const updated6Min = b.sixMinDurationSeconds !== undefined ? clampInt(b.sixMinDurationSeconds, 15, 300, Number(existing.six_min_duration_seconds) || 60) : clampInt(existing.six_min_duration_seconds, 15, 300, 60);
  const updatedTime = b.scheduledTime !== undefined ? String(b.scheduledTime).slice(0, 10) : String(existing.scheduled_time);
  const updatedPrio = b.priority !== undefined && ALLOWED_PRIORITIES.has(String(b.priority)) ? String(b.priority) : String(existing.priority);
  const updatedMetricLbl = b.targetMetricLabel !== undefined ? String(b.targetMetricLabel).slice(0, 40) : String(existing.target_metric_label);
  const updatedMetricVal = b.targetMetricValue !== undefined ? clampInt(b.targetMetricValue, 1, 10000, Number(existing.target_metric_value) || 10) : clampInt(existing.target_metric_value, 1, 10000, 10);
  const rawUpdatedDays = Array.isArray(b.daysOfWeek)
    ? Array.from(
        new Set(
          b.daysOfWeek
            .map((d) => Math.round(Number(d)))
            .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        )
      )
    : safeJsonParse<number[]>(String(existing.days_of_week_json || '[0,1,2,3,4,5,6]'), [0, 1, 2, 3, 4, 5, 6]);
  const updatedDays = rawUpdatedDays.length > 0 ? rawUpdatedDays : [0, 1, 2, 3, 4, 5, 6];
  const updatedSubs = Array.isArray(b.subtasks)
    ? b.subtasks
        .filter((s) => s && typeof s === 'object')
        .slice(0, 30)
        .map((s, idx) => {
          const obj = s as Record<string, unknown>;
          return {
            id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 64) : `sub-${idx + 1}`,
            label: String(obj.label || '').trim().slice(0, 140),
            done: Boolean(obj.done),
          };
        })
        .filter((s) => s.label.length > 0)
    : safeJsonParse(String(existing.subtasks_json || '[]'), []);
  const updatedOrder = b.sortOrder !== undefined ? clampInt(b.sortOrder, 0, 1000, Number(existing.sort_order) || 0) : Number(existing.sort_order);
  const updatedActive = b.active !== undefined ? Boolean(b.active) : Boolean(existing.active);
  const ALLOWED_TASK_FORMATS_PATCH = new Set([
    'standard',
    'timer_exercise',
    'video_youtube',
    'reading',
    'writing',
    'affirmation',
    'checklist',
  ]);
  const updatedScope = Boolean(existing.is_default_book_task)
    ? 'morning'
    : b.routineScope === 'morning' || b.routineScope === 'daily'
      ? b.routineScope
      : String(existing.routine_scope || 'morning');
  const updatedFormat =
    b.taskFormat !== undefined && ALLOWED_TASK_FORMATS_PATCH.has(String(b.taskFormat))
      ? String(b.taskFormat)
      : String(existing.task_format || 'standard');
  const updatedYtUrl =
    b.youtubeUrl !== undefined
      ? String(b.youtubeUrl || '').trim().slice(0, 300)
      : String(existing.youtube_url || '');
  const updatedYtId =
    b.youtubeUrl !== undefined || b.youtubeVideoId !== undefined
      ? extractYouTubeVideoId(
          updatedYtUrl || (typeof b.youtubeVideoId === 'string' ? b.youtubeVideoId : '')
        )
      : String(existing.youtube_video_id || '');
  const updatedReminderEnabled =
    b.reminderEnabled !== undefined ? Boolean(b.reminderEnabled) : Boolean(existing.reminder_enabled);
  const updatedReminderTime =
    b.reminderTime !== undefined
      ? typeof b.reminderTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.reminderTime.trim())
        ? b.reminderTime.trim()
        : ''
      : String(existing.reminder_time || '');

  db.prepare(`
    UPDATE morning_tasks SET
      goal_id = ?, title = ?, description = ?, saver_type = ?, fiee = ?, life_area = ?,
      duration_minutes = ?, six_min_duration_seconds = ?, scheduled_time = ?, priority = ?,
      target_metric_label = ?, target_metric_value = ?, days_of_week_json = ?, subtasks_json = ?,
      sort_order = ?, active = ?,
      routine_scope = ?, task_format = ?, youtube_url = ?, youtube_video_id = ?,
      reminder_enabled = ?, reminder_time = ?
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
    updatedScope,
    updatedFormat,
    updatedYtUrl,
    updatedYtId,
    updatedReminderEnabled ? 1 : 0,
    updatedReminderTime,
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
    is_default_book_task: Boolean(existing.is_default_book_task),
    active: updatedActive,
    routine_scope: updatedScope,
    task_format: updatedFormat,
    youtube_url: updatedYtUrl,
    youtube_video_id: updatedYtId,
    reminder_enabled: updatedReminderEnabled,
    reminder_time: updatedReminderTime,
  });

  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'morning_tasks' });
  res.json({ tasks: workspace?.tasks ?? [] });
});

app.delete('/api/tasks/:id', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  markLocalUserWrite(userId);
  db.prepare('DELETE FROM morning_tasks WHERE id = ? AND user_id = ?').run(req.params.id, userId);
  void deleteRecordFromSupabase('morning_tasks', { id: req.params.id, user_id: userId });
  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'morning_tasks' });
  res.json({ tasks: workspace?.tasks ?? [] });
});

// Goals CRUD
app.post('/api/goals', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  markLocalUserWrite(userId);
  const b = req.body as Record<string, unknown>;
  const title = String(b.title || '').trim();
  if (!title) {
    res.status(400).json({ error: 'Informe o título da Meta de Ápice.' });
    return;
  }
  const id = crypto.randomUUID();
  const lifeArea = ALLOWED_LIFE_AREAS.has(String(b.lifeArea)) ? String(b.lifeArea) : 'CARREIRA';
  const currentScore = clampInt(b.currentScore, 1, 10, 5);
  const targetScore = clampInt(b.targetScore, 1, 10, 10);
  const progressPct = clampInt(b.progressPct, 0, 100, Math.round((currentScore / targetScore) * 100));
  const status = progressPct >= 100 ? 'achieved' : 'active';
  const targetDate = sanitizeIsoDate(b.targetDate);

  const createdAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO goals_level10 (
      id, user_id, title, life_area, current_score, target_score, deep_why,
      identity_commitment, committed_action, frequency_label, target_date, progress_pct, status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    userId,
    title.slice(0, 160),
    lifeArea,
    currentScore,
    targetScore,
    String(b.deepWhy || '').slice(0, 1000),
    String(b.identityCommitment || '').slice(0, 1000),
    String(b.committedAction || '').slice(0, 1000),
    String(b.frequencyLabel || 'Diário').slice(0, 60),
    targetDate,
    progressPct,
    status,
    createdAt
  );

  void syncRecordToSupabase('goals_level10', {
    id,
    user_id: userId,
    title: title.slice(0, 160),
    life_area: lifeArea,
    current_score: currentScore,
    target_score: targetScore,
    deep_why: String(b.deepWhy || '').slice(0, 1000),
    identity_commitment: String(b.identityCommitment || '').slice(0, 1000),
    committed_action: String(b.committedAction || '').slice(0, 1000),
    frequency_label: String(b.frequencyLabel || 'Diário').slice(0, 60),
    target_date: targetDate,
    progress_pct: progressPct,
    status,
    created_at: createdAt,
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
  const nextTitle = b.title !== undefined ? String(b.title).trim().slice(0, 160) : String(existing.title);
  const nextArea = b.lifeArea !== undefined && ALLOWED_LIFE_AREAS.has(String(b.lifeArea)) ? String(b.lifeArea) : String(existing.life_area);
  const nextCurrent = b.currentScore !== undefined ? clampInt(b.currentScore, 1, 10, Number(existing.current_score)) : Number(existing.current_score);
  const nextTarget = b.targetScore !== undefined ? clampInt(b.targetScore, 1, 10, Number(existing.target_score)) : Number(existing.target_score);
  const nextWhy = b.deepWhy !== undefined ? String(b.deepWhy).slice(0, 1000) : String(existing.deep_why);
  const nextIdentity = b.identityCommitment !== undefined ? String(b.identityCommitment).slice(0, 1000) : String(existing.identity_commitment);
  const nextAction = b.committedAction !== undefined ? String(b.committedAction).slice(0, 1000) : String(existing.committed_action);
  const nextFreq = b.frequencyLabel !== undefined ? String(b.frequencyLabel).slice(0, 60) : String(existing.frequency_label);
  const nextDate = b.targetDate !== undefined ? sanitizeIsoDate(b.targetDate) : String(existing.target_date);
  const nextProgress = b.progressPct !== undefined ? clampInt(b.progressPct, 0, 100, Number(existing.progress_pct)) : Number(existing.progress_pct);
  const rawStatus = b.status !== undefined ? String(b.status) : nextProgress >= 100 ? 'achieved' : String(existing.status);
  const nextStatus = rawStatus === 'achieved' ? 'achieved' : 'active';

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

  let goldGain = 0;
  let goalMonths = 1;
  markLocalUserWrite(userId);
  const wasAchieved = String(existing.status) === 'achieved' || Number(existing.progress_pct ?? 0) >= 100;
  if (!wasAchieved && (nextStatus === 'achieved' || nextProgress >= 100)) {
    const createdAtMs = existing.created_at ? Date.parse(String(existing.created_at)) : 0;
    const maturedEnough = !createdAtMs || Date.now() - createdAtMs >= 60_000;
    const todayKey = getLocalIsoDate();
    const userPrefRow = db.prepare('SELECT preferences_json FROM users WHERE id = ?').get(userId) as
      | { preferences_json?: string }
      | undefined;
    const parsedPrefs = userPrefRow?.preferences_json ? JSON.parse(userPrefRow.preferences_json) : {};
    const existingKeys: string[] = Array.isArray(parsedPrefs?.goldWallet?.rewardedKeys)
      ? parsedPrefs.goldWallet.rewardedKeys
      : [];
    const goalsRewardedToday = existingKeys.filter((k) =>
      String(k).startsWith(`goal_day:${todayKey}:`)
    ).length;

    if (maturedEnough && goalsRewardedToday < 3) {
      const reward = computeGoalGoldReward({
        targetDate: nextDate,
        frequencyLabel: nextFreq,
        title: nextTitle,
      });
      goalMonths = reward.months;
      goldGain = grantUserGold(userId, [
        { key: `goal:${req.params.id}`, amount: reward.gold },
        { key: `goal_day:${todayKey}:${req.params.id}`, amount: 0 },
      ]);
    }
  }

  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'goals_level10' });
  res.json({
    goals: workspace?.goals ?? [],
    user: workspace?.user,
    goldGain,
    goalMonths,
  });
});

app.delete('/api/goals/:id', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  markLocalUserWrite(userId);
  db.prepare('DELETE FROM goals_level10 WHERE id = ? AND user_id = ?').run(req.params.id, userId);
  void deleteRecordFromSupabase('goals_level10', { id: req.params.id, user_id: userId });
  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'goals_level10' });
  res.json({ goals: workspace?.goals ?? [] });
});

// 5-Step Affirmations CRUD
app.post('/api/affirmations', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  markLocalUserWrite(userId);
  const b = req.body as Record<string, unknown>;
  const whatIWant = String(b.whatIWant || '').trim().slice(0, 600);
  if (!whatIWant) {
    res.status(400).json({ error: 'Preencha o Passo 1 (O que você realmente quer).' });
    return;
  }
  const id = crypto.randomUUID();
  const safeArea = ALLOWED_LIFE_AREAS.has(String(b.lifeArea)) ? String(b.lifeArea) : 'MENTALIDADE';
  const safeWhy = String(b.whyIWantIt || '').trim().slice(0, 600);
  const safeBe = String(b.whoICommitToBe || '').trim().slice(0, 600);
  const safeDo = String(b.whatICommitToDo || '').trim().slice(0, 600);
  const safeQuote = String(b.inspiringQuote || '').trim().slice(0, 400);
  db.prepare(`
    INSERT INTO affirmations (id, user_id, life_area, what_i_want, why_i_want_it, who_i_commit_to_be, what_i_commit_to_do, inspiring_quote, active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
  `).run(
    id,
    userId,
    safeArea,
    whatIWant,
    safeWhy,
    safeBe,
    safeDo,
    safeQuote
  );

  void syncRecordToSupabase('affirmations', {
    id,
    user_id: userId,
    life_area: safeArea,
    what_i_want: whatIWant,
    why_i_want_it: safeWhy,
    who_i_commit_to_be: safeBe,
    what_i_commit_to_do: safeDo,
    inspiring_quote: safeQuote,
    active: true,
  });

  const workspace = getUserWorkspace(userId);
  broadcastToUser(userId, { type: 'workspace:sync', table: 'affirmations' });
  res.status(201).json({ affirmations: workspace?.affirmations ?? [] });
});

app.patch('/api/affirmations/:id', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  markLocalUserWrite(userId);
  const existing = db
    .prepare('SELECT * FROM affirmations WHERE id = ? AND user_id = ?')
    .get(req.params.id, userId) as Record<string, unknown> | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Afirmação não encontrada.' });
    return;
  }
  const b = req.body as Record<string, unknown>;
  const nextArea =
    b.lifeArea !== undefined && ALLOWED_LIFE_AREAS.has(String(b.lifeArea))
      ? String(b.lifeArea)
      : String(existing.life_area);
  const nextWant = b.whatIWant !== undefined ? String(b.whatIWant).trim().slice(0, 600) : String(existing.what_i_want);
  const nextWhy = b.whyIWantIt !== undefined ? String(b.whyIWantIt).trim().slice(0, 600) : String(existing.why_i_want_it);
  const nextBe = b.whoICommitToBe !== undefined ? String(b.whoICommitToBe).trim().slice(0, 600) : String(existing.who_i_commit_to_be);
  const nextDo = b.whatICommitToDo !== undefined ? String(b.whatICommitToDo).trim().slice(0, 600) : String(existing.what_i_commit_to_do);
  const nextQuote = b.inspiringQuote !== undefined ? String(b.inspiringQuote).trim().slice(0, 400) : String(existing.inspiring_quote);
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
  markLocalUserWrite(userId);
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
  const targetDate = sanitizeIsoDate(date);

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

  const activeTasksRaw = db
    .prepare('SELECT id, days_of_week_json, routine_scope, is_default_book_task FROM morning_tasks WHERE user_id = ? AND active = 1')
    .all(userId) as Array<{
    id: string;
    days_of_week_json?: string;
    routine_scope?: string;
    is_default_book_task?: number;
  }>;
  const scheduledTasks = getScheduledActiveTasksForDate(
    activeTasksRaw.map((t) => ({
      id: t.id,
      active: true,
      daysOfWeek: safeJsonParse<number[]>(t.days_of_week_json, [0, 1, 2, 3, 4, 5, 6]),
      routineScope: t.routine_scope === 'daily' ? ('daily' as const) : ('morning' as const),
      isDefaultBookTask: Boolean(t.is_default_book_task),
    })),
    targetDate,
    'morning'
  );
  const activeSet = new Set(scheduledTasks.map((t) => t.id));
  const completedActiveCount = Array.from(prevIds).filter((id) => activeSet.has(id)).length;
  const wasRoutineDone = Boolean(logRow.routine_completed);
  const isRoutineDoneNow = activeSet.size > 0 && completedActiveCount >= activeSet.size;

  const canRewardDate = isWithinRewardDateWindow(targetDate);
  let xpDelta = 0;
  if (canRewardDate) {
    if (!wasCompleted && shouldComplete) xpDelta += 20;
    if (wasCompleted && !shouldComplete) xpDelta -= 20;
    if (!wasRoutineDone && isRoutineDoneNow) xpDelta += 60;
    if (wasRoutineDone && !isRoutineDoneNow) xpDelta -= 60;
  }

  const safeAddedMinutes =
    typeof addedMinutes === 'number' && Number.isFinite(addedMinutes)
      ? clampInt(addedMinutes, -180, 180, 0)
      : null;
  const nextMinutes = Math.max(
    0,
    Math.min(
      1440,
      Number(logRow.minutes_focused ?? 0) +
        (safeAddedMinutes !== null
          ? safeAddedMinutes
          : !wasCompleted && shouldComplete
            ? taskRow.duration_minutes
            : wasCompleted && !shouldComplete
              ? -taskRow.duration_minutes
              : 0)
    )
  );

  let nextPages = Number(logRow.pages_read_today ?? 0);
  if (taskRow.saver_type === 'READING' && !wasCompleted && shouldComplete && nextPages === 0) {
    nextPages = Number(taskRow.target_metric_value || 10);
  }

  markLocalUserWrite(userId);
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

  if (xpDelta !== 0) {
    db.prepare('UPDATE users SET xp = MAX(0, xp + ?) WHERE id = ?').run(xpDelta, userId);
    creditWeeklyLeagueXp(userId, xpDelta);
  }
  recomputeUserConsistencyStats(userId, targetDate);

  const goldAwards: Array<{ key: string; amount: number }> = [];
  if (canRewardDate && !wasCompleted && shouldComplete) {
    goldAwards.push({
      key: `task:${targetDate}:${taskId}`,
      amount: GOLD_REWARDS.TASK_COMPLETED,
    });
  }
  const goldGain = grantUserGold(userId, goldAwards);
  const unlockedStreakItem: (typeof GOLD_SHOP_ITEMS)[number] | null = null;
  // Recompensas do Calendário de 14 Dias (Gold de Ofensiva + Itens Especiais) agora são resgatadas manualmente
  // pelo usuário clicando em "Receber Recompensa" no Calendário (POST /api/rewards/streak-calendar/claim).

  if (!wasRoutineDone && isRoutineDoneNow && canRewardDate) {
    const routineChallengeKey = `challenge-routine:${targetDate}`;
    if (!hasCareNotificationSentRecently(userId, routineChallengeKey, 24 * 60)) {
      recordCareLogAndSync({
        userId,
        triggerType: 'challenge_progress',
        eventKey: routineChallengeKey,
        title: 'Progresso diário em desafios',
        body: 'Rotina matinal 100% contabilizada',
        source: 'fallback',
      });
      autoAdvanceUserChallenges(userId, ['streak_squad', 'savers_30d', 'morning_pact_1v1'], 1);
    }
    notifyStreakPartnersOnMorningComplete(userId, targetDate);
    advanceAndSyncMorningPacts(userId, targetDate);
  }
  if (taskRow.saver_type === 'READING' && !wasCompleted && shouldComplete) {
    const readingChallengeKey = `challenge-reading:${targetDate}:${taskId}`;
    if (!hasCareNotificationSentRecently(userId, readingChallengeKey, 24 * 60)) {
      recordCareLogAndSync({
        userId,
        triggerType: 'challenge_progress',
        eventKey: readingChallengeKey,
        title: 'Progresso diário de leitura',
        body: 'Leitura contabilizada nos desafios',
        source: 'fallback',
      });
      autoAdvanceUserChallenges(userId, ['reading_sprint'], Number(taskRow.target_metric_value || 10));
    }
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
    goldGain,
    unlockedStreakItem,
  });
});

// Toggle one of the 5 Ignition Wake-Up Steps (IDA 1..6)
app.post('/api/daily-logs/wake-step', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const { step, date } = req.body as { step?: number; date?: string };
  if (typeof step !== 'number' || !Number.isInteger(step) || step < 1 || step > 5) {
    res.status(400).json({ error: 'Passo IDA inválido (inteiro de 1 a 5).' });
    return;
  }
  const targetDate = sanitizeIsoDate(date);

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

  markLocalUserWrite(userId);
  const canRewardWakeDate = isWithinRewardDateWindow(targetDate);
  let goldGain = 0;
  if (!had) {
    if (canRewardWakeDate) {
      db.prepare('UPDATE users SET xp = xp + 10 WHERE id = ?').run(userId);
      creditWeeklyLeagueXp(userId, 10);
      goldGain = grantUserGold(userId, [
        { key: `wake:${targetDate}:${step}`, amount: GOLD_REWARDS.WAKE_STEP_COMPLETED },
      ]);
    }
    if (nmaScore === 6) {
      const wakeChallengeKey = `challenge-wake:${targetDate}`;
      if (!hasCareNotificationSentRecently(userId, wakeChallengeKey, 24 * 60)) {
        recordCareLogAndSync({
          userId,
          triggerType: 'challenge_progress',
          eventKey: wakeChallengeKey,
          title: 'Progresso diário IDA 6/6',
          body: 'Despertar 6/6 contabilizado nos desafios',
          source: 'fallback',
        });
        autoAdvanceUserChallenges(userId, ['shared_goal'], 1);
      }
    }
  } else if (canRewardWakeDate) {
    db.prepare('UPDATE users SET xp = MAX(0, xp - 10) WHERE id = ?').run(userId);
    creditWeeklyLeagueXp(userId, -10);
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
  res.json({ ...workspace, newlyUnlockedMedals: newMedals, goldGain });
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
    readingInsights?: string;
    morningCheckIn?: Record<string, unknown>;
    sharedToFeed?: boolean;
  };

  const targetDate = sanitizeIsoDate(b.date);
  const existing = db
    .prepare('SELECT * FROM journal_entries WHERE user_id = ? AND entry_date = ?')
    .get(userId, targetDate) as Record<string, unknown> | undefined;

  const nowIso = new Date().toISOString();
  const pagesRead = b.pagesRead !== undefined ? clampInt(b.pagesRead, 0, 500, 0) : Number(existing?.pages_read ?? 0);
  const moodScore = b.moodScore !== undefined ? clampInt(b.moodScore, 1, 10, 8) : Number(existing?.mood_score ?? 8);
  const energyScore = b.energyScore !== undefined ? clampInt(b.energyScore, 1, 10, 8) : Number(existing?.energy_score ?? 8);
  const sharedToFeed = b.sharedToFeed !== undefined ? Boolean(b.sharedToFeed) : Boolean(existing?.shared_to_feed ?? 0);

  const gratitude = b.gratitude !== undefined ? String(b.gratitude).slice(0, 3000) : String(existing?.gratitude ?? '');
  const accomplishments = b.accomplishments !== undefined ? String(b.accomplishments).slice(0, 3000) : String(existing?.accomplishments ?? '');
  const improvements = b.improvements !== undefined ? String(b.improvements).slice(0, 3000) : String(existing?.improvements ?? '');
  const commitments = b.commitments !== undefined ? String(b.commitments).slice(0, 3000) : String(existing?.commitments ?? '');
  const dailySynopsis = b.dailySynopsis !== undefined ? String(b.dailySynopsis).slice(0, 3000) : String(existing?.daily_synopsis ?? '');
  const dominantFeeling = b.dominantFeeling !== undefined ? String(b.dominantFeeling).slice(0, 120) : String(existing?.dominant_feeling ?? '');
  const whatIDid = b.whatIDid !== undefined ? String(b.whatIDid).slice(0, 4000) : String(existing?.what_i_did ?? '');
  const likedMost = b.likedMost !== undefined ? String(b.likedMost).slice(0, 3000) : String(existing?.liked_most ?? '');
  const dislikedMost = b.dislikedMost !== undefined ? String(b.dislikedMost).slice(0, 3000) : String(existing?.disliked_most ?? '');
  const feelingsNotes = b.feelingsNotes !== undefined ? String(b.feelingsNotes).slice(0, 4000) : String(existing?.feelings_notes ?? '');
  const privateDiaryText = b.privateDiaryText !== undefined ? String(b.privateDiaryText).slice(0, 20000) : String(existing?.private_diary_text ?? '');
  const bookTitle = b.bookTitle !== undefined ? String(b.bookTitle).slice(0, 180) : String(existing?.book_title ?? '');
  const readingInsights = b.readingInsights !== undefined ? String(b.readingInsights).slice(0, 6000) : String(existing?.reading_insights ?? '');

  let existingMorning: Record<string, unknown> = {};
  try {
    if (existing?.morning_checkin_json) {
      const parsed = JSON.parse(String(existing.morning_checkin_json));
      if (parsed && typeof parsed === 'object') existingMorning = parsed as Record<string, unknown>;
    }
  } catch {
    existingMorning = {};
  }
  const mergedMorningCheckIn: Record<string, unknown> =
    b.morningCheckIn && typeof b.morningCheckIn === 'object'
      ? {
          ...existingMorning,
          ...(b.morningCheckIn.dominantFeeling !== undefined ? { dominantFeeling: String(b.morningCheckIn.dominantFeeling).slice(0, 80) } : {}),
          ...(b.morningCheckIn.moodScore !== undefined ? { moodScore: clampInt(b.morningCheckIn.moodScore, 1, 10, 8) } : {}),
          ...(b.morningCheckIn.energyScore !== undefined ? { energyScore: clampInt(b.morningCheckIn.energyScore, 1, 10, 8) } : {}),
          ...(b.morningCheckIn.sleepQuality !== undefined ? { sleepQuality: String(b.morningCheckIn.sleepQuality).slice(0, 30) } : {}),
          ...(b.morningCheckIn.sleepNotes !== undefined ? { sleepNotes: String(b.morningCheckIn.sleepNotes).slice(0, 1000) } : {}),
          ...(b.morningCheckIn.somethingBetter !== undefined ? { somethingBetter: String(b.morningCheckIn.somethingBetter).slice(0, 30) } : {}),
          ...(b.morningCheckIn.badFeelingCalmed !== undefined ? { badFeelingCalmed: String(b.morningCheckIn.badFeelingCalmed).slice(0, 30) } : {}),
          ...(b.morningCheckIn.thankedForWaking !== undefined ? { thankedForWaking: Boolean(b.morningCheckIn.thankedForWaking) } : {}),
          ...(b.morningCheckIn.restedAndReady !== undefined ? { restedAndReady: String(b.morningCheckIn.restedAndReady).slice(0, 30) } : {}),
          ...(b.morningCheckIn.morningNote !== undefined ? { morningNote: String(b.morningCheckIn.morningNote).slice(0, 3000) } : {}),
          ...(b.morningCheckIn.completedAt !== undefined ? { completedAt: String(b.morningCheckIn.completedAt).slice(0, 40) } : {}),
          ...(b.morningCheckIn.eveningCompleted !== undefined ? { eveningCompleted: Boolean(b.morningCheckIn.eveningCompleted) } : {}),
        }
      : existingMorning;
  const morningCheckInJson = JSON.stringify(mergedMorningCheckIn);

  const journalId = existing ? String(existing.id) : crypto.randomUUID();

  if (existing) {
    db.prepare(`
      UPDATE journal_entries SET
        gratitude = ?, accomplishments = ?, improvements = ?, commitments = ?,
        daily_synopsis = ?, dominant_feeling = ?, what_i_did = ?, liked_most = ?,
        disliked_most = ?, feelings_notes = ?, private_diary_text = ?,
        mood_score = ?, energy_score = ?, pages_read = ?,
        book_title = ?, reading_insights = ?, morning_checkin_json = ?, shared_to_feed = ?, updated_at = ?
      WHERE id = ?
    `).run(
      gratitude,
      accomplishments,
      improvements,
      commitments,
      dailySynopsis,
      dominantFeeling,
      whatIDid,
      likedMost,
      dislikedMost,
      feelingsNotes,
      privateDiaryText,
      moodScore,
      energyScore,
      pagesRead,
      bookTitle,
      readingInsights,
      morningCheckInJson,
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
        book_title, reading_insights, morning_checkin_json, shared_to_feed, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      journalId,
      userId,
      targetDate,
      gratitude,
      accomplishments,
      improvements,
      commitments,
      dailySynopsis,
      dominantFeeling,
      whatIDid,
      likedMost,
      dislikedMost,
      feelingsNotes,
      privateDiaryText,
      moodScore,
      energyScore,
      pagesRead,
      bookTitle,
      readingInsights,
      morningCheckInJson,
      sharedToFeed ? 1 : 0,
      nowIso
    );
    if (isWithinRewardDateWindow(targetDate)) {
      db.prepare('UPDATE users SET xp = xp + 25 WHERE id = ?').run(userId);
      creditWeeklyLeagueXp(userId, 25);
    }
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
  const pagesDelta = pagesRead - prevJournalPages;
  if (pagesDelta !== 0) {
    autoAdvanceUserChallenges(userId, ['reading_sprint'], pagesDelta);
  }

  markLocalUserWrite(userId);
  recomputeUserConsistencyStats(userId, targetDate);
  const goldGain = isWithinRewardDateWindow(targetDate)
    ? grantUserGold(userId, [
        { key: `journal:${targetDate}`, amount: GOLD_REWARDS.JOURNAL_SAVED },
      ])
    : 0;
  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
  const user = mapUserRow(userRow);

  const cleanSynopsis = dailySynopsis.trim();
  if (sharedToFeed && user.preferences.shareAchievements && cleanSynopsis.length > 0) {
    // ID determinístico por (user_id, entry_date) impede duplicação ao re-salvar o diário
    const postId = deterministicAchievementUuid(userId, `journal:${targetDate}`);
    const alreadyPosted = db.prepare('SELECT 1 FROM community_posts WHERE id = ?').get(postId);
    if (!alreadyPosted) {
      const snippet = cleanSynopsis.slice(0, 180);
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
  }

  const newMedals = awardMedalsAndNotify(userId, false);
  broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });

  void syncRecordToSupabase(
    'journal_entries',
    {
      id: journalId,
      user_id: userId,
      entry_date: targetDate,
      gratitude,
      accomplishments,
      improvements,
      commitments,
      daily_synopsis: dailySynopsis,
      dominant_feeling: dominantFeeling,
      what_i_did: whatIDid,
      liked_most: likedMost,
      disliked_most: dislikedMost,
      feelings_notes: feelingsNotes,
      private_diary_text: privateDiaryText,
      mood_score: moodScore,
      energy_score: energyScore,
      pages_read: pagesRead,
      book_title: bookTitle,
      reading_insights: readingInsights,
      morning_checkin: mergedMorningCheckIn,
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
    goldGain,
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
  const { achievementKey, clientDate } = req.body as { achievementKey?: string; clientDate?: string };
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

  const todayIso = sanitizeIsoDate(clientDate);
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
  const existingPk = db.prepare('SELECT 1 FROM community_posts WHERE id = ?').get(postId);
  if (existingPk) {
    res.status(409).json({ error: 'Você já compartilhou esta conquista no Hub neste mês.' });
    return;
  }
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

  const goldGain = grantUserGold(userId, [
    { key: `share:${cleanKey}`, amount: GOLD_REWARDS.COMMUNITY_SHARE },
  ]);
  const newMedals = awardMedalsAndNotify(userId, false);
  const updatedFeed = getCommunityFeed(userId);
  const post = updatedFeed.find((p) => p.id === postId);
  if (post) {
    broadcastWs({ type: 'feed:new', post });
    notifyFollowersOfUser(
      userId,
      `🔥 ${user.fullName.split(' ')[0]} publicou uma conquista!`,
      `${achievement.title} — Entre na Arena para incentivar e manter sua ofensiva juntos!`,
      'social'
    );
  }
  const refreshedWorkspace = getUserWorkspace(userId);
  res.status(201).json({
    post,
    communityFeed: updatedFeed,
    user: refreshedWorkspace?.user,
    medals: refreshedWorkspace?.medals ?? workspace.medals,
    newlyUnlockedMedals: newMedals,
    goldGain,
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
    const postRow = db
      .prepare('SELECT user_id, title FROM community_posts WHERE id = ?')
      .get(postId) as { user_id: string; title: string } | undefined;
    const actorRow = db
      .prepare('SELECT full_name FROM users WHERE id = ?')
      .get(userId) as { full_name: string } | undefined;
    if (postRow && postRow.user_id !== userId) {
      const actorName = (actorRow?.full_name || 'Um praticante').split(' ')[0];
      void notifyUserInAppAndPush({
        targetUserId: postRow.user_id,
        title: `❤️ ${actorName} incentivou sua conquista!`,
        body: `Sua vitória "${postRow.title}" recebeu incentivo no Hub Comunitário.`,
        category: 'social',
      });
    }
  }
  const countRow = db
    .prepare('SELECT COUNT(*) as c FROM post_likes WHERE post_id = ?')
    .get(postId) as { c: number };
  const likesCount = Number(countRow.c ?? 0);
  broadcastWs({ type: 'feed:liked', postId, likesCount });
  res.json({ postId, likesCount, likedByMe: !existingLike });
});

// Community Hub: Join / Leave Accountability Group (enforces invite code on private groups)
app.post('/api/community/groups/:id/join', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const groupId = String(req.params.id || '').trim();
  const access = canAccessAccountabilityGroup(groupId, userId);
  if (!access.exists) {
    res.status(404).json({ error: 'Grupo não encontrado.' });
    return;
  }
  if (access.visibility === 'private' && !access.canView) {
    res.status(403).json({
      error: 'Este grupo é privado. Entre utilizando o código de convite compartilhado pelo grupo.',
    });
    return;
  }

  if (access.isMember) {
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
    const actorRow = db.prepare('SELECT full_name FROM users WHERE id = ?').get(userId) as
      | { full_name: string }
      | undefined;
    const actorFirst = (actorRow?.full_name || 'Novo praticante').split(' ')[0];
    if (access.creatorId && access.creatorId !== userId) {
      void notifyUserInAppAndPush({
        targetUserId: access.creatorId,
        title: `👥 ${actorFirst} entrou no grupo "${access.name}"!`,
        body: 'Seu grupo de responsabilização matinal acaba de ficar ainda mais forte.',
        category: 'social',
      });
    }
  }

  const newMedals = awardMedalsAndNotify(userId, false);
  const groups = getAccountabilityGroups(userId);
  broadcastGroupUpdate(groupId);
  res.json({ groups, newlyUnlockedMedals: newMedals, medals: getUserWorkspace(userId)?.medals ?? [] });
});

// Community Hub: Join Private or Open Group using its real Invite Code
app.post('/api/community/groups/join-by-code', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const rl = inviteCodeLimiter.check(`invite:${userId}`);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSeconds));
    res.status(429).json({
      error: `Muitas tentativas de código de convite. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`,
    });
    return;
  }
  const b = req.body as { inviteCode?: string };
  const rawCode = String(b.inviteCode || '').trim();
  if (rawCode.length < 4) {
    res.status(400).json({ error: 'Informe um código de convite válido para entrar no grupo.' });
    return;
  }

  const result = joinAccountabilityGroupByCode(userId, rawCode);
  if (result.status === 'not_found' || !result.groupId) {
    res.status(404).json({ error: 'Nenhum grupo encontrado com esse código de convite.' });
    return;
  }

  if (result.status === 'joined' && result.joinedAt) {
    void syncRecordToSupabase(
      'group_members',
      { group_id: result.groupId, user_id: userId, joined_at: result.joinedAt },
      'group_id,user_id'
    );
    const actorRow = db.prepare('SELECT full_name FROM users WHERE id = ?').get(userId) as
      | { full_name: string }
      | undefined;
    const actorFirst = (actorRow?.full_name || 'Novo praticante').split(' ')[0];
    if (result.creatorId && result.creatorId !== userId) {
      void notifyUserInAppAndPush({
        targetUserId: result.creatorId,
        title: `🔐 ${actorFirst} entrou no grupo "${result.groupName}" via convite!`,
        body: 'Um novo parceiro acabou de desbloquear o acesso ao quadro do grupo.',
        category: 'social',
      });
    }
  }

  const newMedals = awardMedalsAndNotify(userId, false);
  const groups = getAccountabilityGroups(userId);
  broadcastGroupUpdate(result.groupId);
  res.json({
    status: result.status,
    groupId: result.groupId,
    groups,
    newlyUnlockedMedals: newMedals,
    medals: getUserWorkspace(userId)?.medals ?? [],
  });
});

// Community Hub: Open Group Board (members, real message wall, group-linked goals/challenges)
app.get('/api/community/groups/:id/board', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const groupId = String(req.params.id || '').trim();
  const access = canAccessAccountabilityGroup(groupId, userId);
  if (!access.exists) {
    res.status(404).json({ error: 'Grupo não encontrado.' });
    return;
  }
  if (!access.canView) {
    res.status(403).json({ error: 'Acesso restrito aos membros deste grupo privado.' });
    return;
  }

  const board = getGroupBoard(groupId, userId);
  if (!board) {
    res.status(404).json({ error: 'Quadro do grupo indisponível.' });
    return;
  }
  res.json({ board });
});

// Community Hub: Post a real check-in, encouragement, or goal update inside a Group Board
app.post('/api/community/groups/:id/messages', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const groupId = String(req.params.id || '').trim();
  const access = canAccessAccountabilityGroup(groupId, userId);
  if (!access.exists) {
    res.status(404).json({ error: 'Grupo não encontrado.' });
    return;
  }
  if (!access.isMember && access.creatorId !== userId) {
    res.status(403).json({ error: 'Entre no grupo para registrar atualizações no quadro.' });
    return;
  }

  const b = req.body as { content?: string; messageType?: string };
  const content = String(b.content || '').trim().slice(0, 400);
  if (content.length < 2) {
    res.status(400).json({ error: 'Escreva uma mensagem com pelo menos 2 caracteres.' });
    return;
  }

  const allowedMessageTypes = new Set(['checkin', 'encouragement', 'goal_update', 'milestone']);
  const messageType = (
    allowedMessageTypes.has(String(b.messageType)) ? String(b.messageType) : 'checkin'
  ) as 'checkin' | 'encouragement' | 'goal_update' | 'milestone';

  const messageId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const message = insertGroupMessage({
    id: messageId,
    groupId,
    userId,
    messageType,
    content,
    createdAt,
  });

  if (!message) {
    res.status(404).json({ error: 'Usuário não encontrado ao registrar mensagem.' });
    return;
  }

  void syncRecordToSupabase('group_messages', {
    id: messageId,
    group_id: groupId,
    user_id: userId,
    message_type: messageType,
    content,
    created_at: createdAt,
  });

  broadcastGroupUpdate(groupId);
  const board = getGroupBoard(groupId, userId);
  res.status(201).json({ message, board });
});

// Community Hub: Create a new Open or Private Accountability Group
app.post('/api/community/groups', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const b = req.body as {
    name?: string;
    focusArea?: string;
    description?: string;
    wakeUpWindow?: string;
    visibility?: string;
  };
  const name = String(b.name || '').trim().slice(0, 80);
  if (name.length < 3) {
    res.status(400).json({ error: 'Informe um nome com pelo menos 3 caracteres para o grupo.' });
    return;
  }
  const rawFocus = String(b.focusArea || 'MENTALIDADE').trim().toUpperCase();
  const focusArea = ALLOWED_LIFE_AREAS.has(rawFocus) ? rawFocus : 'MENTALIDADE';
  const description =
    String(b.description || '').trim().slice(0, 280) ||
    'Tribo matinal comprometida com consistência diária, hábitos e alta performance.';
  const wakeUpWindow = String(b.wakeUpWindow || '05:30 - 07:00').trim().slice(0, 40);
  const visibility = b.visibility === 'private' ? 'private' : 'open';
  const inviteCode = visibility === 'private' ? generateGroupInviteCode() : null;

  const groupId = crypto.randomUUID();
  const nowIso = new Date().toISOString();

  db.prepare(
    'INSERT INTO accountability_groups (id, creator_id, name, focus_area, description, wake_up_window, visibility, invite_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(groupId, userId, name, focusArea, description, wakeUpWindow, visibility, inviteCode);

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
    visibility,
    invite_code: inviteCode,
    created_at: nowIso,
  });

  void syncRecordToSupabase(
    'group_members',
    { group_id: groupId, user_id: userId, joined_at: nowIso },
    'group_id,user_id'
  );

  const newMedals = awardMedalsAndNotify(userId, false);
  const groups = getAccountabilityGroups(userId);
  broadcastGroupUpdate(groupId);
  res.status(201).json({
    groupId,
    visibility,
    inviteCode,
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
    const actorRow = db
      .prepare('SELECT full_name, streak FROM users WHERE id = ?')
      .get(userId) as { full_name: string; streak: number } | undefined;
    const actorName = (actorRow?.full_name || 'Um praticante').split(' ')[0];
    void notifyUserInAppAndPush({
      targetUserId,
      title: `🤝 ${actorName} começou a seguir você!`,
      body: `Vocês agora formam uma dupla de ofensiva na Comunidade Ruptura!`,
      category: 'social',
    });
  }

  const socialConnections = getSocialConnections(userId);
  broadcastWs({ type: 'group:updated' });
  res.json({
    following: !existing,
    socialConnections,
  });
});

const contactsMatchLimiter = createRateLimiter({ windowMs: 10 * 60_000, maxRequests: 5 });

// Community Hub: Find friends from user's Contacts / E-mails (Privacy-preserving: checks only submitted batch)
app.post('/api/social/contacts/match', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const rl = contactsMatchLimiter.check(`contacts:${userId}`);
  if (!rl.allowed) {
    res.status(429).json({
      error: `Muitas buscas de contatos seguidas. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`,
    });
    return;
  }

  const b = req.body as {
    contacts?: Array<{ name?: string; email?: string }>;
  };

  const rawContacts = Array.isArray(b.contacts)
    ? b.contacts
        .filter((c) => c && typeof c.email === 'string')
        .map((c) => ({
          name: typeof c.name === 'string' ? c.name.trim().slice(0, 80) : undefined,
          email: String(c.email),
        }))
    : [];

  const sanitized = deduplicateContacts(rawContacts, MAX_CONTACT_LOOKUP_BATCH);
  if (sanitized.length === 0) {
    res.status(400).json({
      error: 'Informe ou importe pelo menos 1 endereço de e-mail válido para procurar amigos.',
    });
    return;
  }

  const emails = sanitized.map((c) => c.email);
  const contactNameMap = new Map(sanitized.map((c) => [c.email, c.name]));

  const localMatches = findUsersByEmails(userId, emails);
  const byUserId = new Map<string, ReturnType<typeof buildSocialConnectionItem> & { matchedEmail: string; contactName?: string }>();

  for (const item of localMatches) {
    byUserId.set(item.userId, {
      ...item,
      contactName: contactNameMap.get(item.matchedEmail),
    });
  }

  if (isSupabaseConfigured()) {
    const remoteProfiles = await fetchProfilesByEmailsFromSupabase(emails, userId);
    if (remoteProfiles.length > 0) {
      const viewerContext = getViewerFollowSnapshot(userId);
      for (const rp of remoteProfiles) {
        if (!byUserId.has(rp.id)) {
          byUserId.set(rp.id, {
            ...buildSocialConnectionItem({
              id: rp.id,
              fullName: rp.fullName,
              username: rp.username,
              bio: rp.bio,
              xp: rp.xp,
              streak: rp.streak,
              totalCompletedDays: rp.totalCompletedDays,
              avatar: rp.avatar,
              viewerContext,
            }),
            matchedEmail: rp.email,
            contactName: contactNameMap.get(rp.email),
          });
        }
      }
    }
  }

  const matches = Array.from(byUserId.values()).sort((a, bItem) => {
    if (a.isFollowing !== bItem.isFollowing) return a.isFollowing ? 1 : -1;
    return bItem.xp - a.xp;
  });

  const matchedEmailSet = new Set(matches.map((m) => m.matchedEmail.toLowerCase()));
  const meRow = db.prepare('SELECT LOWER(email) AS email FROM users WHERE id = ?').get(userId) as
    | { email: string }
    | undefined;
  const myEmail = (meRow?.email || '').toLowerCase();

  const unmatchedContacts = sanitized.filter(
    (c) => !matchedEmailSet.has(c.email) && c.email !== myEmail
  );

  res.json({
    checkedCount: sanitized.length,
    matches,
    unmatchedContacts,
  });
});

// Community Hub: Create a Shared Challenge / Collective Goal (optionally scoped to an Open/Private Group)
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
    groupId?: string | null;
  };

  const title = String(b.title || '').trim().slice(0, 90);
  if (title.length < 3) {
    res.status(400).json({ error: 'Informe um título para o desafio ou meta coletiva.' });
    return;
  }

  const groupId = typeof b.groupId === 'string' && b.groupId.trim() ? b.groupId.trim() : null;
  if (groupId) {
    const access = canAccessAccountabilityGroup(groupId, userId);
    if (!access.exists) {
      res.status(404).json({ error: 'Grupo vinculado não encontrado.' });
      return;
    }
    if (!access.isMember && access.creatorId !== userId) {
      res.status(403).json({
        error: 'Entre no grupo antes de criar uma meta ou desafio vinculado a ele.',
      });
      return;
    }
  }

  const allowedTypes = new Set(['streak_squad', 'shared_goal', 'reading_sprint', 'savers_30d', 'morning_pact_1v1']);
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
  const targetValue = clampInt(b.targetValue, 1, 100000, 30);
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
    INSERT INTO community_challenges (id, creator_id, group_id, title, description, challenge_type, life_area, target_value, metric_label, target_date, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    challengeId,
    userId,
    groupId,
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
    group_id: groupId,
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
  broadcastGroupUpdate(groupId ?? undefined);
  res.status(201).json({ challenges });
});

// Community Hub: Join / Leave a Shared Challenge / Collective Goal
app.post('/api/community/challenges/:id/join', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const challengeId = String(req.params.id || '').trim();
  const exists = db
    .prepare('SELECT id, group_id FROM community_challenges WHERE id = ?')
    .get(challengeId) as { id: string; group_id: string | null } | undefined;
  if (!exists) {
    res.status(404).json({ error: 'Desafio ou meta coletiva não encontrado.' });
    return;
  }
  if (exists.group_id) {
    const access = canAccessAccountabilityGroup(exists.group_id, userId);
    if (!access.canView) {
      res.status(403).json({
        error: 'Este desafio pertence a um grupo privado. Entre no grupo antes de participar.',
      });
      return;
    }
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
    const chRow = db
      .prepare('SELECT title, creator_id FROM community_challenges WHERE id = ?')
      .get(challengeId) as { title: string; creator_id: string | null } | undefined;
    const actorRow = db.prepare('SELECT full_name FROM users WHERE id = ?').get(userId) as
      | { full_name: string }
      | undefined;
    const actorFirst = (actorRow?.full_name || 'Novo parceiro').split(' ')[0];
    if (chRow?.creator_id && chRow.creator_id !== userId) {
      void notifyUserInAppAndPush({
        targetUserId: chRow.creator_id,
        title: `🎯 ${actorFirst} entrou no seu desafio!`,
        body: `Agora vocês perseguem juntos a meta "${chRow.title}".`,
        category: 'goal',
      });
    }
  }

  const challenges = getCommunityChallenges(userId);
  broadcastWs({ type: 'group:updated' });
  res.json({ challenges });
});

// Community Hub: Contribute Progress to a Shared Challenge / Collective Goal
app.post('/api/community/challenges/:id/progress', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const rl = challengeProgressLimiter.check(`ch-prog:${userId}`);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSeconds));
    res.status(429).json({
      error: `Muitas contribuições seguidas. Aguarde ${rl.retryAfterSeconds}s e tente novamente.`,
    });
    return;
  }
  const challengeId = String(req.params.id || '').trim();
  const b = req.body as { delta?: number };
  const delta = clampInt(b.delta, 1, 500, 1);

  const exists = db
    .prepare('SELECT id, group_id FROM community_challenges WHERE id = ?')
    .get(challengeId) as { id: string; group_id: string | null } | undefined;
  if (!exists) {
    res.status(404).json({ error: 'Desafio ou meta coletiva não encontrado.' });
    return;
  }
  if (exists.group_id) {
    const access = canAccessAccountabilityGroup(exists.group_id, userId);
    if (!access.canView) {
      res.status(403).json({
        error: 'Este desafio pertence a um grupo privado. Entre no grupo antes de registrar progresso.',
      });
      return;
    }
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

  const xpEventKey = `challenge-xp:${challengeId}:${getLocalIsoDate()}`;
  const alreadyAwardedXpToday = hasCareNotificationSentRecently(userId, xpEventKey, 24 * 60);
  let goldGain = 0;
  if (!alreadyAwardedXpToday) {
    db.prepare('UPDATE users SET xp = xp + 10 WHERE id = ?').run(userId);
    creditWeeklyLeagueXp(userId, 10);
    goldGain = grantUserGold(userId, [
      { key: xpEventKey, amount: GOLD_REWARDS.CHALLENGE_CONTRIBUTION },
    ]);
    recordCareLogAndSync({
      userId,
      triggerType: 'challenge_xp',
      eventKey: xpEventKey,
      title: 'Avanço em meta coletiva',
      body: `+10 XP · +${GOLD_REWARDS.CHALLENGE_CONTRIBUTION} Gold`,
      source: 'user',
    });
  }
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
  const challengeInfo = challenges.find((c) => c.id === challengeId);
  if (challengeInfo) {
    const pushThrottleKey = `challenge-push:${challengeId}:${userId}`;
    const recentlyPushed = hasCareNotificationSentRecently(userId, pushThrottleKey, 15);
    if (!recentlyPushed) {
      recordCareLogAndSync({
        userId,
        triggerType: 'challenge_push_throttle',
        eventKey: pushThrottleKey,
        title: challengeInfo.title,
        body: `+${delta}`,
        source: 'user',
      });
      const firstName = updatedUser.fullName.split(' ')[0];
      const pushTargets = challengeInfo.participants
        .filter((p) => p.userId !== userId)
        .slice(0, 50);
      void (async () => {
        const BATCH_SIZE = 15;
        for (let i = 0; i < pushTargets.length; i += BATCH_SIZE) {
          await Promise.allSettled(
            pushTargets.slice(i, i + BATCH_SIZE).map((partUser) =>
              notifyUserInAppAndPush({
                targetUserId: partUser.userId,
                title: `⚡ ${firstName} avançou na meta coletiva!`,
                body: `+${delta} ${challengeInfo.metricLabel} em "${challengeInfo.title}" (${challengeInfo.progressPct}% concluído).`,
                category: 'goal',
              })
            )
          );
        }
      })();
    }
  }
  broadcastWs({ type: 'group:updated' });
  broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });
  res.json({
    challenges,
    user: updatedUser,
    leaderboard: getLeaderboard(12),
    goldGain,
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

  let rows = getCommunityFeed(userId, limit + 1, before || undefined);
  if (isSupabaseConfigured() && before && rows.length <= limit) {
    const remotePage = await fetchMoreCommunityPostsFromSupabase(before, limit + 1);
    if (remotePage && remotePage.posts.length > 0) {
      mergePagedCommunityPostsIntoSqlite(remotePage);
      rows = getCommunityFeed(userId, limit + 1, before || undefined);
    }
  }
  res.json({
    posts: rows.slice(0, limit),
    hasMore: rows.length > limit,
  });
});

// Web Push VAPID Public Key
app.get('/api/push/vapid-public-key', (_req, res) => {
  res.json({
    publicKey: vapidReady ? vapidConfig.publicKey : '',
    enabled: vapidReady,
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

  if (!isAllowedPushEndpoint(endpoint)) {
    res.status(400).json({
      error: 'Endpoint Web Push inválido ou fora dos provedores oficiais suportados.',
    });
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

const pushTestLimiter = createRateLimiter({ maxRequests: 5, windowMs: 10 * 60_000 });
const visionSearchLimiter = createRateLimiter({ maxRequests: 30, windowMs: 5 * 60_000 });
const visionPhraseLimiter = createRateLimiter({ maxRequests: 6, windowMs: 10 * 60_000 });

// Send immediate Web Push test notification
app.post('/api/push/test', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const limit = pushTestLimiter.check(`push-test:${userId}`);
  if (!limit.allowed) {
    res.status(429).json({ error: 'Aguarde alguns minutos antes de testar o Push novamente.' });
    return;
  }
  if (!vapidReady) {
    res.status(503).json({
      error: 'Web Push indisponível neste servidor (chaves VAPID não configuradas).',
    });
    return;
  }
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
    title: `Ruptura · Tudo pronto, ${firstName}!`,
    body: 'Notificações em segundo plano ativas. Seu lembrete matinal funcionará mesmo com o app fechado.',
    url: '/',
    tag: 'ruptura-push-test',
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

function buildUserAiCareContext(
  userId: string,
  timezoneOffsetMinutes = 180,
  alarmId?: string
): AiCareUserContext | null {
  const userRow = db
    .prepare('SELECT id, full_name, streak, preferences_json, created_at FROM users WHERE id = ?')
    .get(userId) as
    | { id: string; full_name: string; streak: number; preferences_json: string; created_at: string }
    | undefined;
  if (!userRow) return null;

  const prefs = {
    ...DEFAULT_PREFERENCES,
    ...JSON.parse(String(userRow.preferences_json || '{}')),
  };
  const careProfile = normalizeCareProfile(prefs.careProfile);

  const now = new Date();
  const { hhmm, isoDate } = computeLocalTimeAtOffset(now, timezoneOffsetMinutes);
  const localMs = now.getTime() - timezoneOffsetMinutes * 60_000;
  const localDayOfWeek = new Date(localMs).getUTCDay();

  const logRow = db
    .prepare('SELECT completed_task_ids_json FROM daily_logs WHERE user_id = ? AND log_date = ?')
    .get(userId, isoDate) as { completed_task_ids_json?: string } | undefined;
  const activeTasksRaw = db
    .prepare(
      'SELECT id, title, days_of_week_json, routine_scope, is_default_book_task FROM morning_tasks WHERE user_id = ? AND active = 1 ORDER BY sort_order ASC'
    )
    .all(userId) as Array<{
    id: string;
    title: string;
    days_of_week_json?: string;
    routine_scope?: string;
    is_default_book_task?: number;
  }>;
  const activeTasks = getScheduledActiveTasksForDate(
    activeTasksRaw.map((t) => ({
      id: t.id,
      title: t.title,
      active: true,
      daysOfWeek: safeJsonParse<number[]>(t.days_of_week_json, [0, 1, 2, 3, 4, 5, 6]),
      routineScope: t.routine_scope === 'daily' ? ('daily' as const) : ('morning' as const),
      isDefaultBookTask: Boolean(t.is_default_book_task),
    })),
    isoDate,
    'morning'
  );
  const completedIds = new Set<string>(
    logRow?.completed_task_ids_json ? (JSON.parse(logRow.completed_task_ids_json) as string[]) : []
  );
  const completedTodayCount = activeTasks.filter((t) => completedIds.has(t.id)).length;
  const nextPending = activeTasks.find((t) => !completedIds.has(t.id));

  const activeGoals = db
    .prepare('SELECT title, progress_pct FROM goals_level10 WHERE user_id = ? AND status = ? ORDER BY progress_pct DESC LIMIT 3')
    .all(userId, 'active') as Array<{ title: string; progress_pct: number }>;
  const topGoal = activeGoals[0];
  const activeGoalTitles = activeGoals.map((g) => g.title).filter(Boolean);

  const activeAffs = db
    .prepare('SELECT what_i_want, who_i_commit_to_be FROM affirmations WHERE user_id = ? AND active = 1 ORDER BY rowid DESC LIMIT 2')
    .all(userId) as Array<{ what_i_want?: string; who_i_commit_to_be?: string }>;
  const topAff = activeAffs[0];
  const topAffirmationText = topAff?.what_i_want
    ? [topAff.what_i_want, topAff.who_i_commit_to_be].filter(Boolean).join(' · ').slice(0, 180)
    : undefined;
  const identityNotes = activeAffs
    .map((a) => [a.what_i_want, a.who_i_commit_to_be].filter(Boolean).join(' · ').slice(0, 140))
    .filter(Boolean);

  const recentJournals = getUserRecentJournalsForAi(userId, 3);
  const lastActiveMs = careProfile.lastActiveAt
    ? new Date(careProfile.lastActiveAt).getTime()
    : new Date(userRow.created_at).getTime();
  const hoursSinceLastActive = Math.max(0, (Date.now() - lastActiveMs) / 3_600_000);
  const alarm = alarmId ? careProfile.alarms.find((a) => a.id === alarmId) : undefined;

  return {
    userId,
    fullName: String(userRow.full_name || 'Praticante'),
    careProfile,
    streak: Number(userRow.streak ?? 0),
    completedTodayCount,
    totalTasksCount: activeTasks.length,
    nextPendingTaskTitle: nextPending?.title,
    topGoalTitle: topGoal?.title,
    topGoalProgressPct: topGoal?.progress_pct,
    activeGoalTitles,
    topAffirmationText,
    identityNotes,
    recentJournals,
    localIsoDate: isoDate,
    localHHMM: hhmm,
    localDayOfWeek,
    hoursSinceLastActive,
    alarm,
  };
}

// Care & Emotional AI Status (no direct AI chat; invisible background engine only)
app.get('/api/care/status', requireAuth, (_req: AuthedRequest, res) => {
  res.json({
    geminiConfigured: isGeminiCareConfigured(),
    model: (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
  });
});

const dailyWelcomeRateLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 20,
});

const inFlightAiGenerations = new Map<string, Promise<unknown>>();

async function getOrFetchCachedAiMessage(cacheKey: string) {
  const local = getPregeneratedAiMessage(cacheKey);
  if (local && local.body) return local;
  if (!isSupabaseConfigured()) return null;
  const remote = await fetchPregeneratedAiMessageFromSupabase(cacheKey);
  if (remote && remote.body) {
    savePregeneratedAiMessage({
      cacheKey: remote.cacheKey,
      userId: remote.userId,
      triggerType: remote.triggerType,
      title: remote.title,
      body: remote.body,
      angryPhrase: remote.angryPhrase ?? undefined,
      source: remote.source,
    });
    return {
      title: remote.title,
      body: remote.body,
      angryPhrase: remote.angryPhrase ?? undefined,
      source: remote.source,
    };
  }
  return null;
}

// Personalized Daily Welcome Message (100% per-user synchronized via Supabase + single-flight lock across all devices)
app.get('/api/care/daily-welcome', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const limitCheck = dailyWelcomeRateLimiter.check(`daily-welcome:${userId}`);
  if (!limitCheck.allowed) {
    res.setHeader('Retry-After', String(limitCheck.retryAfterSeconds));
    res.status(429).json({
      error: `Aguarde ${limitCheck.retryAfterSeconds}s antes de solicitar outra mensagem do dia.`,
    });
    return;
  }
  const tzRaw = Number(req.query.tzOffset);
  const tz = Number.isFinite(tzRaw) ? Math.max(-840, Math.min(840, Math.round(tzRaw))) : 180;
  const fallbackLocalIso = computeLocalTimeAtOffset(new Date(), tz).isoDate;
  const hasExplicitDate = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date.trim());
  const requestedDate = hasExplicitDate ? req.query.date!.toString().trim() : fallbackLocalIso;
  const dateDiffMs = Math.abs(Date.parse(`${requestedDate}T12:00:00Z`) - Date.now());
  const dateKey =
    Number.isFinite(dateDiffMs) && dateDiffMs <= 36 * 60 * 60 * 1000
      ? requestedDate
      : fallbackLocalIso;
  const ctx = buildUserAiCareContext(userId, tz);
  if (!ctx) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }
  ctx.localIsoDate = dateKey;

  const prefsSig = crypto
    .createHash('sha1')
    .update(
      JSON.stringify({
        prefs: ctx.careProfile.messagePreferences || [],
        custom: ctx.careProfile.customBeliefTopic || '',
        bday: ctx.careProfile.userBirthday || '',
        nick: ctx.careProfile.userNickname || '',
      })
    )
    .digest('hex')
    .slice(0, 10);

  const cacheKey = `daily-welcome:v2:${userId}:${dateKey}:${prefsSig}`;

  const resolveWelcome = async () => {
    const cached = await getOrFetchCachedAiMessage(cacheKey);
    if (cached && cached.body) {
      const [
        themeEmoji = '✨',
        themeLabel = 'Mensagem do Dia',
        preferenceId = 'gratidao',
        selectionReason = 'Personalizada para você',
      ] = (cached.title || '').split('||');
      return {
        message: cached.body,
        themeEmoji,
        themeLabel,
        preferenceId,
        selectionReason,
        source: cached.source,
        date: dateKey,
      };
    }

    const generated = await generateDailyWelcomeMessage(ctx);
    // Só persiste no cache de 24h quando veio do Gemini (evita travar o dia inteiro em fallback por erro transitório)
    if (generated.source === 'gemini') {
      const titlePacked = [
        generated.themeEmoji,
        generated.themeLabel,
        generated.preferenceId,
        generated.selectionReason,
      ].join('||');
      savePregeneratedAiMessage({
        cacheKey,
        userId,
        triggerType: 'daily_welcome',
        title: titlePacked,
        body: generated.message,
        source: generated.source,
      });
      if (isValidUuid(userId)) {
        await syncRecordToSupabase(
          'ai_pregenerated_queue',
          {
            cache_key: cacheKey,
            user_id: userId,
            trigger_type: 'daily_welcome',
            title: titlePacked,
            body: generated.message,
            angry_phrase: null,
            source: generated.source,
            created_at: new Date().toISOString(),
          },
          'cache_key'
        ).catch(() => {});
      }
    }
    return generated;
  };

  let pending = inFlightAiGenerations.get(cacheKey);
  if (!pending) {
    pending = resolveWelcome().finally(() => {
      inFlightAiGenerations.delete(cacheKey);
    });
    inFlightAiGenerations.set(cacheKey, pending);
  }

  const payload = await pending;
  res.json(payload);
});

// Touch user activity timestamp so the AI knows when the user is absent and needs a warm nudge
app.post('/api/care/ping', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const touched = touchUserLastActive(userId);
  if (touched) {
    syncLastActiveThrottled(userId, touched.preferences);
  }
  res.json({ ok: true, lastActiveAt: touched?.lastActiveAt ?? null });
});

const aiPreviewRateLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 8,
});

// Generate a live AI-personalized care notification / alarm phrase (used for testing sound+AI or triggering smart alarm)
app.post('/api/care/preview-nudge', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const limitCheck = aiPreviewRateLimiter.check(`ai-preview:${userId}`);
  if (!limitCheck.allowed) {
    res.setHeader('Retry-After', String(limitCheck.retryAfterSeconds));
    res.status(429).json({
      error: `Aguarde ${limitCheck.retryAfterSeconds}s antes de gerar outro teste de notificação da IA.`,
    });
    return;
  }
  const body = (req.body || {}) as {
    trigger?: CareNotificationTrigger;
    alarmId?: string;
    timezoneOffsetMinutes?: number;
    sendPush?: boolean;
  };
  const ALLOWED_CARE_TRIGGERS = new Set<CareNotificationTrigger>([
    'scheduled_reminder',
    'pre_alarm_morning',
    'alarm',
    'spontaneous_care',
    'absence_rescue',
    'birthday_or_seasonal',
  ]);
  const trigger: CareNotificationTrigger =
    body.trigger && ALLOWED_CARE_TRIGGERS.has(body.trigger)
      ? body.trigger
      : 'spontaneous_care';
  const tz = typeof body.timezoneOffsetMinutes === 'number' ? body.timezoneOffsetMinutes : 180;
  const ctx = buildUserAiCareContext(userId, tz, body.alarmId);
  if (!ctx) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }

  const generated = await generateAiCareNotification(ctx, trigger);
  if (body.sendPush) {
    await notifyUserInAppAndPush({
      targetUserId: userId,
      title: generated.title,
      body: generated.body,
      category: 'care',
      alarmId: body.alarmId,
      angryPhrase: generated.angryPhrase,
      soundPreset: ctx.careProfile.notificationSound,
    });
  }

  res.json(generated);
});

// Anti-Sabotage Alarm completed ("Fiz e não me sabotei!")
app.post('/api/care/alarm-complete', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const body = (req.body || {}) as { alarmId?: string; label?: string; clientDate?: string };
  const dateKey = sanitizeIsoDate(body.clientDate);
  const canRewardAlarmDate = isWithinRewardDateWindow(dateKey);

  const preRow = db.prepare('SELECT preferences_json FROM users WHERE id = ?').get(userId) as
    | { preferences_json?: string }
    | undefined;
  const parsedPrefs = preRow?.preferences_json ? JSON.parse(preRow.preferences_json) : {};
  const userAlarms = normalizeCareProfile(parsedPrefs?.careProfile).alarms;
  const requestedAlarmId = typeof body.alarmId === 'string' ? body.alarmId.trim() : '';
  const alarmExists =
    requestedAlarmId.length > 0 && userAlarms.some((a) => a.id === requestedAlarmId);
  const existingKeys: string[] = Array.isArray(parsedPrefs?.goldWallet?.rewardedKeys)
    ? parsedPrefs.goldWallet.rewardedKeys
    : [];
  const alarmsRewardedToday = existingKeys.filter((k) =>
    String(k).startsWith(`alarm:${dateKey}:`)
  ).length;

  const eventKey = `alarm-done:${requestedAlarmId || 'manual'}:${dateKey}`;
  const alreadyRewarded =
    !canRewardAlarmDate ||
    !alarmExists ||
    alarmsRewardedToday >= 3 ||
    hasCareNotificationSentRecently(userId, eventKey, 24 * 60);
  const xpGain = alreadyRewarded ? 0 : 15;

  const result = xpGain > 0 ? grantAlarmAntiSabotageXp(userId, xpGain) : null;
  if (xpGain > 0 && result) {
    creditWeeklyLeagueXp(userId, xpGain);
  }
  const goldGain = alreadyRewarded
    ? 0
    : grantUserGold(userId, [
        { key: `alarm:${dateKey}:${requestedAlarmId}`, amount: GOLD_REWARDS.ALARM_VICTORY },
      ]);
  const touched = touchUserLastActive(userId);
  if (touched) {
    syncLastActiveThrottled(userId, touched.preferences);
  }

  if (!alreadyRewarded) {
    recordCareLogAndSync({
      userId,
      triggerType: 'alarm_completed',
      eventKey,
      title: body.label || 'Alarme vencido',
      body: 'Fiz e não me sabotei! (+15 XP)',
      source: 'user',
    });
  }

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
  if (!userRow) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }
  if (result && isValidUuid(userId)) {
    void syncRecordToSupabase('profiles', {
      id: userId,
      xp: result.xp,
      updated_at: new Date().toISOString(),
    });
  }

  res.json({
    ok: true,
    xpGain,
    goldGain,
    user: mapUserRow(userRow),
  });
});

// ============================================================================
// GOLD SHOP — PURCHASE & AUTO-EQUIP EXCLUSIVE AVATAR ITEMS
// ============================================================================
app.post('/api/shop/purchase', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const { itemId } = (req.body || {}) as { itemId?: string };
  const cleanId = typeof itemId === 'string' ? itemId.trim() : '';
  const shopItem = GOLD_SHOP_ITEMS.find((i) => i.id === cleanId);
  if (!shopItem) {
    res.status(404).json({ error: 'Item não encontrado no catálogo da Loja Gold.' });
    return;
  }

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }

  const current = mapUserRow(row);
  const wallet = normalizeGoldWallet(current.preferences.goldWallet, {
    xp: current.xp,
    totalCompletedDays: current.totalCompletedDays,
  });

  const isConsumableFreeze = shopItem.consumableKind === 'streak_freeze';
  const currentFreezeCount = wallet.streakFreezeCount ?? 0;
  const maxFreezeStack = shopItem.maxStack ?? 3;

  if (isConsumableFreeze) {
    if (currentFreezeCount >= maxFreezeStack) {
      res.status(409).json({
        error: `Você já atingiu o estoque máximo de ${maxFreezeStack} Escudos de Gelo no inventário.`,
      });
      return;
    }
  } else if (wallet.ownedItemIds.includes(shopItem.id)) {
    res.status(409).json({ error: 'Você já possui este item desbloqueado na sua coleção.' });
    return;
  }

  if (wallet.balance < shopItem.priceGold) {
    res.status(400).json({
      error: `Saldo insuficiente. Você tem ${wallet.balance} Gold e este item custa ${shopItem.priceGold} Gold.`,
    });
    return;
  }

  const nextWallet = {
    ...wallet,
    initialized: true,
    balance: wallet.balance - shopItem.priceGold,
    ownedItemIds: isConsumableFreeze
      ? wallet.ownedItemIds
      : [...wallet.ownedItemIds, shopItem.id],
    streakFreezeCount: isConsumableFreeze ? currentFreezeCount + 1 : currentFreezeCount,
    equippedCelebration: shopItem.celebrationId
      ? shopItem.celebrationId
      : wallet.equippedCelebration,
  };

  const updatedAvatarDraft = {
    ...current.avatar,
    ...(shopItem.outfitId ? { outfit: shopItem.outfitId } : {}),
    ...(shopItem.defaultOutfitColor ? { outfitColor: shopItem.defaultOutfitColor } : {}),
    ...(shopItem.auraId ? { aura: shopItem.auraId } : {}),
    ...(shopItem.vehicleId ? { vehicle: shopItem.vehicleId } : {}),
    ...(shopItem.petId ? { pet: shopItem.petId } : {}),
  };

  if (shopItem.accessoryId) {
    const wristSet = new Set(['watch', 'ruptura_bracelet']);
    const neckSet = new Set(['scarf', 'ruptura_necklace']);
    const targetAcc = shopItem.accessoryId;
    const isWrist = wristSet.has(targetAcc);
    const isNeck = neckSet.has(targetAcc);
    const sameZone = (existing?: string) =>
      Boolean(
        existing &&
          existing !== 'none' &&
          ((isWrist && wristSet.has(existing)) || (isNeck && neckSet.has(existing)))
      );

    if (updatedAvatarDraft.accessory === targetAcc || sameZone(updatedAvatarDraft.accessory)) {
      updatedAvatarDraft.accessory = targetAcc;
      if (shopItem.defaultAccessoryColor) updatedAvatarDraft.accessoryColor = shopItem.defaultAccessoryColor;
    } else if (updatedAvatarDraft.accessory2 === targetAcc || sameZone(updatedAvatarDraft.accessory2)) {
      updatedAvatarDraft.accessory2 = targetAcc;
      if (shopItem.defaultAccessoryColor) updatedAvatarDraft.accessory2Color = shopItem.defaultAccessoryColor;
    } else if (!updatedAvatarDraft.accessory || updatedAvatarDraft.accessory === 'none') {
      updatedAvatarDraft.accessory = targetAcc;
      if (shopItem.defaultAccessoryColor) updatedAvatarDraft.accessoryColor = shopItem.defaultAccessoryColor;
    } else if ((isWrist || isNeck) && (!updatedAvatarDraft.accessory2 || updatedAvatarDraft.accessory2 === 'none')) {
      updatedAvatarDraft.accessory2 = targetAcc;
      if (shopItem.defaultAccessoryColor) updatedAvatarDraft.accessory2Color = shopItem.defaultAccessoryColor;
    } else {
      updatedAvatarDraft.accessory = targetAcc;
      if (shopItem.defaultAccessoryColor) updatedAvatarDraft.accessoryColor = shopItem.defaultAccessoryColor;
    }
  }

  const nextAvatar = normalizeAvatarConfig(updatedAvatarDraft);

  const nextPrefs = {
    ...current.preferences,
    goldWallet: nextWallet,
  };

  markLocalUserWrite(userId);
  db.prepare('UPDATE users SET avatar_json = ?, preferences_json = ? WHERE id = ?').run(
    JSON.stringify(nextAvatar),
    JSON.stringify(nextPrefs),
    userId
  );

  await syncRecordToSupabase('profiles', {
    id: userId,
    avatar_config: nextAvatar,
    preferences: nextPrefs,
    updated_at: new Date().toISOString(),
  });

  const updatedRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
    | Record<string, unknown>
    | undefined;
  const updatedUser = updatedRow ? mapUserRow(updatedRow) : current;
  broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });
  broadcastToUser(userId, { type: 'workspace:sync', table: 'profiles' });

  res.status(201).json({
    user: updatedUser,
    item: shopItem,
  });
});

// ============================================================================
// DAILY QUESTS (3 MISSÕES DIÁRIAS REAIS + BAÚ DIÁRIO) — 100% SERVER-SIDE
// ============================================================================
const ALLOWED_DAILY_QUEST_IDS = new Set<DailyQuestId>([
  'morning_steps',
  'mind_checkin',
  'full_protocol',
]);

app.post('/api/quests/daily/claim', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const body = (req.body || {}) as { questId?: string; date?: string };
  const questId = String(body.questId || '').trim() as DailyQuestId;
  const targetDate =
    typeof body.date === 'string' && ISO_DATE_RE.test(body.date.trim())
      ? body.date.trim()
      : getLocalIsoDate();

  if (!ALLOWED_DAILY_QUEST_IDS.has(questId)) {
    res.status(400).json({ error: 'Missão diária inválida.' });
    return;
  }
  if (!isWithinRewardDateWindow(targetDate)) {
    res.status(400).json({ error: 'Só é possível resgatar missões do dia atual.' });
    return;
  }

  const ws = getUserWorkspace(userId);
  if (!ws) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }

  const wallet = normalizeGoldWallet(ws.user.preferences.goldWallet, {
    xp: ws.user.xp,
    totalCompletedDays: ws.user.totalCompletedDays,
    streak: ws.user.streak,
    bestStreak: ws.user.bestStreak,
  });

  const todayLog = ws.logs.find((l) => l.date === targetDate) ?? null;
  const todayJournal = ws.journals.find((j) => j.date === targetDate) ?? null;
  const snapshot = evaluateDailyQuests({
    dateIso: targetDate,
    tasks: ws.tasks,
    todayLog,
    todayJournal,
    rewardedKeys: wallet.rewardedKeys,
  });

  const quest = snapshot.quests.find((q) => q.id === questId);
  if (!quest) {
    res.status(404).json({ error: 'Missão não encontrada.' });
    return;
  }
  if (!quest.completed) {
    res.status(400).json({ error: 'Conclua esta missão antes de resgatar a recompensa.' });
    return;
  }
  if (quest.claimed) {
    res.status(409).json({ error: 'Recompensa desta missão já foi resgatada hoje.' });
    return;
  }

  const goldRes = awardGoldOnce(wallet, quest.rewardKey, quest.rewardGold);
  const nextPrefs = {
    ...ws.user.preferences,
    goldWallet: goldRes.wallet,
  };
  const nextXp = ws.user.xp + quest.rewardXp;

  markLocalUserWrite(userId);
  db.prepare('UPDATE users SET xp = ?, preferences_json = ? WHERE id = ?').run(
    nextXp,
    JSON.stringify(nextPrefs),
    userId
  );
  creditWeeklyLeagueXp(userId, quest.rewardXp);

  await syncRecordToSupabase('profiles', {
    id: userId,
    xp: nextXp,
    preferences: nextPrefs,
    updated_at: new Date().toISOString(),
  });

  const updatedRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
    | Record<string, unknown>
    | undefined;
  const updatedUser = updatedRow ? mapUserRow(updatedRow) : ws.user;
  const afterSnapshot = evaluateDailyQuests({
    dateIso: targetDate,
    tasks: ws.tasks,
    todayLog,
    todayJournal,
    rewardedKeys: goldRes.wallet.rewardedKeys,
  });

  broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });
  broadcastToUser(userId, { type: 'workspace:sync', table: 'profiles' });

  res.status(201).json({
    user: updatedUser,
    goldGain: goldRes.awarded,
    xpGain: quest.rewardXp,
    questId,
    chestUnlocked: afterSnapshot.chestUnlocked,
  });
});

app.post('/api/quests/daily/claim-chest', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const body = (req.body || {}) as { date?: string };
  const targetDate =
    typeof body.date === 'string' && ISO_DATE_RE.test(body.date.trim())
      ? body.date.trim()
      : getLocalIsoDate();

  if (!isWithinRewardDateWindow(targetDate)) {
    res.status(400).json({ error: 'Só é possível abrir o Baú Diário do dia atual.' });
    return;
  }

  const ws = getUserWorkspace(userId);
  if (!ws) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }

  const wallet = normalizeGoldWallet(ws.user.preferences.goldWallet, {
    xp: ws.user.xp,
    totalCompletedDays: ws.user.totalCompletedDays,
    streak: ws.user.streak,
    bestStreak: ws.user.bestStreak,
  });

  const todayLog = ws.logs.find((l) => l.date === targetDate) ?? null;
  const todayJournal = ws.journals.find((j) => j.date === targetDate) ?? null;
  const snapshot = evaluateDailyQuests({
    dateIso: targetDate,
    tasks: ws.tasks,
    todayLog,
    todayJournal,
    rewardedKeys: wallet.rewardedKeys,
  });

  if (!snapshot.chestUnlocked) {
    res.status(400).json({
      error: `Resgate todas as 3 missões de hoje (${snapshot.claimedCount}/3) para destravar o Baú Diário.`,
    });
    return;
  }
  if (snapshot.chestClaimed) {
    res.status(409).json({ error: 'O Baú Diário de hoje já foi aberto.' });
    return;
  }

  const goldRes = awardGoldOnce(wallet, snapshot.chestRewardKey, snapshot.chestRewardGold);
  const nextPrefs = {
    ...ws.user.preferences,
    goldWallet: goldRes.wallet,
  };
  const nextXp = ws.user.xp + snapshot.chestRewardXp;

  markLocalUserWrite(userId);
  db.prepare('UPDATE users SET xp = ?, preferences_json = ? WHERE id = ?').run(
    nextXp,
    JSON.stringify(nextPrefs),
    userId
  );
  creditWeeklyLeagueXp(userId, snapshot.chestRewardXp);

  await syncRecordToSupabase('profiles', {
    id: userId,
    xp: nextXp,
    preferences: nextPrefs,
    updated_at: new Date().toISOString(),
  });

  const updatedRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
    | Record<string, unknown>
    | undefined;
  const updatedUser = updatedRow ? mapUserRow(updatedRow) : ws.user;

  broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });
  broadcastToUser(userId, { type: 'workspace:sync', table: 'profiles' });

  res.status(201).json({
    user: updatedUser,
    goldGain: goldRes.awarded,
    xpGain: snapshot.chestRewardXp,
  });
});

// ============================================================================
// FASE 2: LIGAS SEMANAIS (8 DIVISÕES) & OFENSIVA EM DUPLA (MORNING PACTS 1v1)
// ============================================================================
function syncLeagueRowToSupabase(row: {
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
}): void {
  void syncRecordToSupabase(
    'weekly_league_members',
    {
      id: row.id,
      week_key: row.week_key,
      tier: row.tier,
      bucket_index: row.bucket_index,
      user_id: row.user_id,
      weekly_xp: row.weekly_xp,
      promoted: Boolean(row.promoted),
      relegated: Boolean(row.relegated),
      reward_claimed: Boolean(row.reward_claimed),
      joined_at: row.joined_at,
      updated_at: row.updated_at,
    },
    'week_key,user_id'
  );
}

function creditWeeklyLeagueXp(userId: string, xpDelta: number): void {
  try {
    const updated = addWeeklyLeagueXp(userId, xpDelta);
    if (updated) {
      syncLeagueRowToSupabase(updated);
      const peers = getLeagueBucketPeerUserIds(userId);
      for (const peerId of peers) {
        if (peerId !== userId && isValidUuid(peerId)) {
          broadcastToUser(peerId, { type: 'pact:updated' });
        }
      }
    }
  } catch (err) {
    console.warn('[Leagues] Failed to credit weekly XP:', err instanceof Error ? err.message : String(err));
  }
}

function syncPactRowToSupabase(row: {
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
}): void {
  void syncRecordToSupabase(
    'morning_pacts',
    {
      id: row.id,
      invite_code: row.invite_code,
      creator_id: row.creator_id,
      partner_id: row.partner_id,
      status: row.status,
      duo_streak: row.duo_streak,
      best_duo_streak: row.best_duo_streak,
      last_both_completed_date: row.last_both_completed_date,
      last_nudge_by: row.last_nudge_by,
      last_nudge_date: row.last_nudge_date,
      milestone_7_claimed: Boolean(row.milestone_7_claimed),
      created_at: row.created_at,
      updated_at: row.updated_at,
    },
    'id'
  );
}

function advanceAndSyncMorningPacts(userId: string, todayIso: string): void {
  try {
    const advanced = advanceMorningPactsOnRoutineComplete(userId, todayIso);
    for (const pact of advanced) {
      syncPactRowToSupabase(pact);
      const partnerId = pact.creator_id === userId ? pact.partner_id : pact.creator_id;
      if (partnerId) {
        broadcastToUser(partnerId, {
          type: 'pact:updated',
          pactId: pact.id,
          duoStreak: pact.duo_streak,
        });
        void notifyUserInAppAndPush({
          targetUserId: partnerId,
          title: `🔥 ${pact.duo_streak} dias juntos no Pacto!`,
          body:
            pact.duo_streak === 7
              ? 'Vocês bateram 7 dias seguidos juntos! Resgatem +100 Gold no Pacto Matinal!'
              : 'Vocês dois concluíram a rotina hoje e acenderam a chama da dupla!',
          category: 'social',
          tag: `pact-streak-${pact.id}-${todayIso}`,
        });
      }
    }
  } catch (err) {
    console.warn('[Pacts] Failed to advance duo streak:', err instanceof Error ? err.message : String(err));
  }
}

app.get('/api/leagues/current', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  await syncCommunityFromSupabase(false);
  const myLeagueRow = ensureUserInWeeklyLeague(userId);
  if (myLeagueRow) {
    syncLeagueRowToSupabase(myLeagueRow);
  }
  const board = getWeeklyLeagueBoardForUser(userId);
  res.json(board);
});

app.post('/api/leagues/claim-reward', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const board = getWeeklyLeagueBoardForUser(userId);
  const prev = board.previousReward;

  if (!prev || prev.rewardGold <= 0) {
    res.status(400).json({ error: 'Nenhuma recompensa de liga pendente para resgatar.' });
    return;
  }
  if (prev.claimed) {
    res.status(409).json({ error: 'Recompensa da liga anterior já foi resgatada.' });
    return;
  }

  const ws = getUserWorkspace(userId);
  if (!ws) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }

  const rewardKey = `league_reward:${prev.weekKey}`;
  const wallet = normalizeGoldWallet(ws.user.preferences.goldWallet, {
    xp: ws.user.xp,
    totalCompletedDays: ws.user.totalCompletedDays,
    streak: ws.user.streak,
    bestStreak: ws.user.bestStreak,
  });
  const goldRes = awardGoldOnce(wallet, rewardKey, prev.rewardGold);

  const nextPrefs = {
    ...ws.user.preferences,
    goldWallet: goldRes.wallet,
  };

  markLocalUserWrite(userId);
  db.prepare('UPDATE users SET preferences_json = ? WHERE id = ?').run(JSON.stringify(nextPrefs), userId);
  const updatedLeagueRow = markPreviousLeagueRewardClaimed(userId, prev.weekKey);
  if (updatedLeagueRow) {
    syncLeagueRowToSupabase(updatedLeagueRow);
  }

  await syncRecordToSupabase('profiles', {
    id: userId,
    preferences: nextPrefs,
    updated_at: new Date().toISOString(),
  });

  const updatedRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
    | Record<string, unknown>
    | undefined;
  const updatedUser = updatedRow ? mapUserRow(updatedRow) : ws.user;

  broadcastToUser(userId, { type: 'workspace:sync', table: 'profiles' });

  res.status(201).json({
    user: updatedUser,
    goldGain: goldRes.awarded,
    board: getWeeklyLeagueBoardForUser(userId),
  });
});

app.get('/api/pacts', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  await syncCommunityFromSupabase(false);
  const todayIso = sanitizeIsoDate(typeof req.query.date === 'string' ? req.query.date : undefined);
  const pacts = getMorningPactsForUser(userId, todayIso);
  res.json({ pacts });
});

app.post('/api/pacts/create', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const todayIso = sanitizeIsoDate((req.body as { date?: string } | undefined)?.date);

  const existing = getMorningPactsForUser(userId, todayIso);
  if (existing.length >= 5) {
    res.status(400).json({ error: 'Você atingiu o limite de 5 Pactos Matinais simultâneos.' });
    return;
  }

  const created = createMorningPact(userId);
  syncPactRowToSupabase(created);

  res.status(201).json({
    pactId: created.id,
    inviteCode: created.invite_code,
    pacts: getMorningPactsForUser(userId, todayIso),
  });
});

app.post('/api/pacts/join', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const body = (req.body || {}) as { inviteCode?: string; date?: string };
  const code = String(body.inviteCode ?? '').trim();
  const todayIso = sanitizeIsoDate(body.date);

  if (!code || code.length < 4 || code.length > 24) {
    res.status(400).json({ error: 'Código de convite do Pacto inválido.' });
    return;
  }

  const existingPacts = getMorningPactsForUser(userId, todayIso);
  if (existingPacts.length >= 5) {
    res.status(400).json({ error: 'Você atingiu o limite de 5 Pactos Matinais simultâneos.' });
    return;
  }

  const result = joinMorningPactByCode(userId, code);
  if (result.status === 'not_found') {
    res.status(404).json({ error: 'Pacto não encontrado. Verifique o código de convite.' });
    return;
  }
  if (result.status === 'self_invite') {
    res.status(400).json({ error: 'Compartilhe esse código com um amigo — você já é o criador deste Pacto.' });
    return;
  }
  if (result.status === 'full') {
    res.status(409).json({ error: 'Este Pacto 1v1 já tem uma dupla completa.' });
    return;
  }

  if (result.pact && result.status === 'joined') {
    syncPactRowToSupabase(result.pact);
    const joinerRow = db.prepare('SELECT full_name FROM users WHERE id = ?').get(userId) as
      | { full_name?: string }
      | undefined;
    const joinerName = joinerRow?.full_name || 'Seu parceiro';

    broadcastToUser(result.pact.creator_id, {
      type: 'pact:updated',
      pactId: result.pact.id,
      status: 'active',
    });
    void notifyUserInAppAndPush({
      targetUserId: result.pact.creator_id,
      title: '🤝 Pacto Matinal 1v1 Ativado!',
      body: `${joinerName} aceitou seu convite! Completem a rotina hoje para acender a ofensiva em dupla.`,
      category: 'social',
      tag: `pact-joined-${result.pact.id}`,
    });
  }

  res.status(200).json({
    status: result.status,
    pactId: result.pact?.id ?? null,
    pacts: getMorningPactsForUser(userId, todayIso),
  });
});

app.post('/api/pacts/:id/nudge', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const pactId = String(req.params.id || '').trim();
  // Usa data real do servidor (impede bypass de date injection e ping-pong no mesmo dia)
  const todayIso = getLocalIsoDate();

  const pact = getMorningPactById(pactId);
  if (!pact || pact.status !== 'active' || (pact.creator_id !== userId && pact.partner_id !== userId)) {
    res.status(404).json({ error: 'Pacto ativo não encontrado.' });
    return;
  }

  const partnerId = pact.creator_id === userId ? pact.partner_id : pact.creator_id;
  if (!partnerId) {
    res.status(400).json({ error: 'Aguardando seu parceiro aceitar o convite.' });
    return;
  }

  const nudgeEventKey = `pact-nudge:${pactId}:${todayIso}`;
  if (
    (pact.last_nudge_date === todayIso && pact.last_nudge_by === userId) ||
    hasCareNotificationSentRecently(userId, nudgeEventKey, 20 * 60)
  ) {
    res.status(429).json({ error: 'Você já mandou energia hoje! Aguarde o próximo dia.' });
    return;
  }

  recordCareLogAndSync({
    userId,
    triggerType: 'pact_nudge',
    eventKey: nudgeEventKey,
    title: 'Energia enviada ao parceiro',
    body: `Nudge enviado no pacto ${pactId}`,
    source: 'fallback',
  });

  const updated = recordPactNudge(pactId, userId, todayIso);
  if (updated) {
    syncPactRowToSupabase(updated);
  }

  const senderRow = db.prepare('SELECT full_name FROM users WHERE id = ?').get(userId) as
    | { full_name?: string }
    | undefined;
  const senderName = senderRow?.full_name || 'Sua dupla';
  const streakLabel =
    pact.duo_streak > 0
      ? `para manter nossa ofensiva de ${pact.duo_streak} ${pact.duo_streak === 1 ? 'dia' : 'dias'} juntos!`
      : 'para acendermos nossa ofensiva em dupla hoje!';

  broadcastToUser(partnerId, {
    type: 'pact:nudge',
    pactId,
    fromName: senderName,
    duoStreak: pact.duo_streak,
    message: `⚡ ${senderName} te mandou energia! Bora fechar a rotina ${streakLabel}`,
  });

  await notifyUserInAppAndPush({
    targetUserId: partnerId,
    title: `⚡ ${senderName} te mandou energia!`,
    body: `Bora concluir a rotina hoje ${streakLabel} Até o Modo Express 6 min já salva!`,
    category: 'social',
    tag: `pact-nudge-${pactId}-${todayIso}`,
  });

  res.status(200).json({
    ok: true,
    pacts: getMorningPactsForUser(userId, todayIso),
  });
});

app.post('/api/pacts/:id/claim-milestone', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const pactId = String(req.params.id || '').trim();
  const todayIso = sanitizeIsoDate((req.body as { date?: string } | undefined)?.date);

  const pact = getMorningPactById(pactId);
  if (!pact || pact.status !== 'active' || (pact.creator_id !== userId && pact.partner_id !== userId)) {
    res.status(404).json({ error: 'Pacto ativo não encontrado.' });
    return;
  }

  if (Number(pact.duo_streak ?? 0) < 7) {
    res.status(400).json({ error: 'Completem 7 dias consecutivos juntos para desbloquear +100 Gold.' });
    return;
  }

  const ws = getUserWorkspace(userId);
  if (!ws) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }

  const rewardKey = `pact_milestone_7:${pactId}`;
  const wallet = normalizeGoldWallet(ws.user.preferences.goldWallet, {
    xp: ws.user.xp,
    totalCompletedDays: ws.user.totalCompletedDays,
    streak: ws.user.streak,
    bestStreak: ws.user.bestStreak,
  });
  const goldRes = awardGoldOnce(wallet, rewardKey, PACT_MILESTONE_7_GOLD);
  if (goldRes.awarded <= 0) {
    res.status(409).json({ error: 'Recompensa de 7 dias deste Pacto já foi resgatada.' });
    return;
  }

  const nextPrefs = {
    ...ws.user.preferences,
    goldWallet: goldRes.wallet,
  };
  const nextXp = ws.user.xp + PACT_MILESTONE_7_XP;

  markLocalUserWrite(userId);
  db.prepare('UPDATE users SET xp = ?, preferences_json = ? WHERE id = ?').run(
    nextXp,
    JSON.stringify(nextPrefs),
    userId
  );
  creditWeeklyLeagueXp(userId, PACT_MILESTONE_7_XP);

  const updatedPact = markPactMilestone7Claimed(pactId);
  if (updatedPact) {
    syncPactRowToSupabase(updatedPact);
  }

  await syncRecordToSupabase('profiles', {
    id: userId,
    xp: nextXp,
    preferences: nextPrefs,
    updated_at: new Date().toISOString(),
  });

  const updatedRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
    | Record<string, unknown>
    | undefined;
  const updatedUser = updatedRow ? mapUserRow(updatedRow) : ws.user;

  broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });
  broadcastToUser(userId, { type: 'workspace:sync', table: 'profiles' });

  res.status(201).json({
    user: updatedUser,
    goldGain: goldRes.awarded,
    xpGain: PACT_MILESTONE_7_XP,
    pacts: getMorningPactsForUser(userId, todayIso),
  });
});

app.delete('/api/pacts/:id', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const pactId = String(req.params.id || '').trim();
  const todayIso = sanitizeIsoDate(typeof req.query.date === 'string' ? req.query.date : undefined);

  const ended = endMorningPact(pactId, userId);
  if (!ended) {
    res.status(404).json({ error: 'Pacto não encontrado.' });
    return;
  }
  syncPactRowToSupabase(ended);
  const partnerId = ended.creator_id === userId ? ended.partner_id : ended.creator_id;
  if (partnerId) {
    broadcastToUser(partnerId, { type: 'pact:updated', pactId, status: 'ended' });
  }
  res.json({ ok: true, pacts: getMorningPactsForUser(userId, todayIso) });
});

// ============================================================================
// FASE 3: IA COACH REAL — INSIGHTS SEMANAIS & GERADOR DE AFIRMAÇÕES
// ============================================================================
const weeklyInsightsCache = new Map<
  string,
  { expiresAt: number; payload: Record<string, unknown> }
>();
const aiCoachRateLimiter = createRateLimiter({ maxRequests: 12, windowMs: 60_000 });

const INSIGHT_CYCLE_MS = 72 * 60 * 60_000; // Ciclo fixo de 3 em 3 dias (72 horas)
app.get('/api/ai/weekly-insights', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const todayIso = getLocalIsoDate();
  const cacheKey = `weekly_insight_3d:${userId}`;

  // 1. L1 cache em RAM
  const cached = weeklyInsightsCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.payload);
    return;
  }

  // 2. L2 persistido em SQLite + Supabase (sobrevive a restarts e escala para milhares de usuários)
  try {
    const persisted = await getOrFetchCachedAiMessage(cacheKey);
    if (persisted?.body) {
      const parsed = safeJsonParse<Record<string, unknown> | null>(persisted.body, null);
      const nextRefreshMs =
        typeof parsed?.nextRefreshAt === 'string' ? Date.parse(parsed.nextRefreshAt) : 0;
      if (parsed && Number.isFinite(nextRefreshMs) && nextRefreshMs > Date.now()) {
        weeklyInsightsCache.set(cacheKey, { expiresAt: nextRefreshMs, payload: parsed });
        res.json(parsed);
        return;
      }
    }
  } catch {
    // segue para geração normal caso cache persistido esteja inválido
  }

  const weeklyRl = aiCoachRateLimiter.check(`weekly:${userId}`);
  if (!weeklyRl.allowed) {
    res.setHeader('Retry-After', String(weeklyRl.retryAfterSeconds));
    res.status(429).json({ error: 'Aguarde alguns segundos antes de carregar seus insights.' });
    return;
  }

  const ws = getUserWorkspace(userId);
  if (!ws) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }

  const metrics = computeWeeklyCorrelationMetrics(ws.logs, ws.journals);
  const topGoal = ws.goals.find((g) => g.status === 'active') ?? ws.goals[0];
  const firstName = ws.user.fullName.split(' ')[0] || 'Praticante';

  const aiResult = await generateWeeklyAiCoachInsights({
    firstName,
    streakDays: ws.user.streak,
    topGoalTitle: topGoal?.title,
    metrics,
  });

  const nowMs = Date.now();
  const nextRefreshAt = new Date(nowMs + INSIGHT_CYCLE_MS).toISOString();
  const payload = {
    date: todayIso,
    generatedAt: new Date(nowMs).toISOString(),
    nextRefreshAt,
    metrics,
    ...aiResult,
  };

  weeklyInsightsCache.set(cacheKey, {
    expiresAt: nowMs + INSIGHT_CYCLE_MS,
    payload,
  });
  if (weeklyInsightsCache.size > 500) {
    const oldestKey = weeklyInsightsCache.keys().next().value;
    if (oldestKey) weeklyInsightsCache.delete(oldestKey);
  }

  savePregeneratedAndSync({
    cacheKey,
    userId,
    triggerType: 'weekly_insight_3d',
    title: aiResult.summaryHeadline,
    body: JSON.stringify(payload),
    source: aiResult.source,
  });

  res.json(payload);
});

app.post('/api/ai/generate-affirmation', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const affRl = aiCoachRateLimiter.check(userId);
  if (!affRl.allowed) {
    res.setHeader('Retry-After', String(affRl.retryAfterSeconds));
    res.status(429).json({ error: 'Muitas gerações em sequência. Aguarde alguns segundos.' });
    return;
  }

  const ws = getUserWorkspace(userId);
  if (!ws) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }

  const body = (req.body || {}) as {
    goalId?: string;
    goalTitle?: string;
    lifeAreaLabel?: string;
    deepWhy?: string;
    identityCommitment?: string;
  };

  const matchedGoal = body.goalId ? ws.goals.find((g) => g.id === body.goalId) : undefined;
  const firstName = ws.user.fullName.split(' ')[0] || 'Praticante';

  const result = await generateAiAffirmationFromGoal({
    firstName,
    lifeAreaLabel: String(body.lifeAreaLabel || matchedGoal?.lifeArea || 'Propósito').slice(0, 80),
    goalTitle: String(body.goalTitle || matchedGoal?.title || '').slice(0, 180),
    deepWhy: String(body.deepWhy || matchedGoal?.deepWhy || '').slice(0, 300),
    identityCommitment: String(body.identityCommitment || matchedGoal?.identityCommitment || '').slice(0, 260),
  });

  res.status(200).json(result);
});

// ============================================================================
// FASE 4: ONBOARDING GAMIFICADO 45s (FTUE) & VISION BOARD SUPABASE STORAGE
// ============================================================================
app.post('/api/onboarding/complete', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const body = (req.body || {}) as {
    primaryFocus?: string;
    wakeUpTargetTime?: string;
    avatar?: Record<string, unknown>;
    userNickname?: string;
    userBirthday?: string;
    messagePreferences?: unknown;
    routineMode?: string;
    createInitialAlarm?: boolean;
  };

  const ws = getUserWorkspace(userId);
  if (!ws) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }

  const allowedFocus = new Set(['energy', 'focus', 'peace', 'discipline']);
  const primaryFocus =
    typeof body.primaryFocus === 'string' && allowedFocus.has(body.primaryFocus)
      ? body.primaryFocus
      : 'discipline';
  const wakeUpTarget =
    typeof body.wakeUpTargetTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(body.wakeUpTargetTime)
      ? body.wakeUpTargetTime
      : ws.user.preferences.wakeUpTarget || '06:00';
  const routineMode: 'full' | 'six_min' =
    body.routineMode === 'six_min' ? 'six_min' : 'full';
  const userNickname =
    typeof body.userNickname === 'string' ? body.userNickname.trim().slice(0, 40) : '';
  const userBirthday =
    typeof body.userBirthday === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.userBirthday.trim())
      ? body.userBirthday.trim()
      : '';
  const validPrefIds = new Set(DAILY_MESSAGE_PREFERENCES.map((p) => p.id));
  const messagePreferences = Array.isArray(body.messagePreferences)
    ? Array.from(
        new Set(
          body.messagePreferences
            .map((p) => String(p))
            .filter((p) => validPrefIds.has(p as DailyMessagePreferenceId))
        )
      ).slice(0, 6) as DailyMessagePreferenceId[]
    : [];

  const currentCare = normalizeCareProfile(ws.user.preferences.careProfile);
  const nextAlarms = [...currentCare.alarms];
  if (body.createInitialAlarm !== false && nextAlarms.length === 0) {
    nextAlarms.push({
      id: `alarm-wake-${crypto.randomUUID().slice(0, 8)}`,
      label: 'Despertar · Guia Matinal',
      time: wakeUpTarget,
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      enabled: true,
      sound: currentCare.alarmSound || 'despertar_suave',
      angryPhrase: `${userNickname || ws.user.fullName.split(' ')[0] || 'Campeão'}, hora de acordar e vencer a manhã!`,
      category: 'wake',
      antiSnoozeEnabled: true,
    });
  }

  const nextCareProfile = {
    ...currentCare,
    userNickname: userNickname || currentCare.userNickname,
    userBirthday: userBirthday || currentCare.userBirthday,
    messagePreferences:
      messagePreferences.length > 0 ? messagePreferences : currentCare.messagePreferences,
    wakeUpStartTime: wakeUpTarget,
    wakeUpGoalTime: wakeUpTarget,
    alarms: nextAlarms,
    careSetupDone: true,
    careSetupVersion: CARE_SETUP_CURRENT_VERSION,
  };

  const wallet = normalizeGoldWallet(ws.user.preferences.goldWallet, {
    xp: ws.user.xp,
    totalCompletedDays: ws.user.totalCompletedDays,
    streak: ws.user.streak,
    bestStreak: ws.user.bestStreak,
  });
  const goldRes = awardGoldOnce(wallet, 'onboarding_ftue', 50);
  const xpGain = goldRes.awarded > 0 ? 25 : 0;

  const nextPrefs = {
    ...ws.user.preferences,
    wakeUpTarget,
    routineMode,
    reminderEnabled: true,
    reminderTime: wakeUpTarget,
    careProfile: nextCareProfile,
    onboardingCompleted: true,
    primaryFocus,
    goldWallet: goldRes.wallet,
  };

  const nextAvatar =
    body.avatar && typeof body.avatar === 'object'
      ? sanitizeAvatarAgainstWallet(
          normalizeAvatarConfig({ ...ws.user.avatar, ...body.avatar }),
          ws.user.avatar,
          goldRes.wallet.ownedItemIds
        )
      : ws.user.avatar;

  const nextXp = ws.user.xp + xpGain;

  markLocalUserWrite(userId);
  db.prepare('UPDATE users SET xp = ?, avatar_json = ?, preferences_json = ? WHERE id = ?').run(
    nextXp,
    JSON.stringify(nextAvatar),
    JSON.stringify(nextPrefs),
    userId
  );

  if (xpGain > 0) {
    creditWeeklyLeagueXp(userId, xpGain);
  }

  await syncRecordToSupabase('profiles', {
    id: userId,
    xp: nextXp,
    avatar_config: nextAvatar,
    preferences: nextPrefs,
    updated_at: new Date().toISOString(),
  });

  const updatedRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
    | Record<string, unknown>
    | undefined;
  const updatedUser = updatedRow ? mapUserRow(updatedRow) : ws.user;

  broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });
  broadcastToUser(userId, { type: 'workspace:sync', table: 'profiles' });

  res.status(200).json({
    user: updatedUser,
    goldGain: goldRes.awarded,
    xpGain,
  });
});

app.post(
  '/api/vision-board/upload',
  express.json({ limit: '6mb' }),
  requireAuth,
  async (req: AuthedRequest, res) => {
    const userId = req.userId as string;
    const uploadRl = aiCoachRateLimiter.check(`vb:${userId}`);
    if (!uploadRl.allowed) {
      res.setHeader('Retry-After', String(uploadRl.retryAfterSeconds));
      res.status(429).json({ error: 'Muitos uploads em sequência. Aguarde alguns segundos.' });
      return;
    }

    const dataUrl = String((req.body as { dataUrl?: unknown })?.dataUrl ?? '');
    if (!dataUrl.startsWith('data:image/') || dataUrl.length > 5_500_000) {
      res.status(400).json({ error: 'Imagem inválida ou acima do limite permitido (4 MB).' });
      return;
    }

    const uploaded = await uploadVisionBoardImageToSupabase(userId, dataUrl);
    if (uploaded) {
      res.status(201).json({
        url: uploaded.url,
        storagePath: uploaded.storagePath,
        storedInCloud: true,
      });
      return;
    }

    // Fallback seguro alinhado ao teto de isSafeVisionImageUrl (2MB chars)
    if (dataUrl.length > 1_900_000) {
      res.status(413).json({ error: 'Imagem muito grande para salvamento local. Reduza o tamanho e tente novamente.' });
      return;
    }

    res.status(200).json({
      url: dataUrl,
      storagePath: null,
      storedInCloud: false,
    });
  }
);

app.delete('/api/vision-board/upload', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const rawPath = String(
    (req.body as { storagePath?: unknown } | undefined)?.storagePath ??
      (typeof req.query.storagePath === 'string' ? req.query.storagePath : '')
  ).trim();
  const safePath = extractVisionBoardStoragePath(userId, { storagePath: rawPath });
  if (!safePath) {
    res.status(400).json({ error: 'Caminho de arquivo inválido.' });
    return;
  }
  const deleted = await deleteVisionBoardObjectsFromSupabase(userId, [safePath]);
  res.status(200).json({ ok: true, deleted });
});

// ============================================================================
// STREAK CALENDAR (14 DAYS) — MANUAL REWARD CLAIM ("Receber Recompensa")
// ============================================================================
app.post('/api/rewards/streak-calendar/claim', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const rawDay = Number((req.body as { cycleDay?: unknown })?.cycleDay);
  if (!Number.isInteger(rawDay) || rawDay < 1 || rawDay > 14) {
    res.status(400).json({ error: 'Dia do calendário inválido (1 a 14).' });
    return;
  }
  const cycleDay = rawDay;

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
    | Record<string, unknown>
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }

  const current = mapUserRow(row);
  const wallet = normalizeGoldWallet(current.preferences.goldWallet, {
    xp: current.xp,
    totalCompletedDays: current.totalCompletedDays,
    streak: current.streak,
    bestStreak: current.bestStreak,
  });

  const cycleState = getStreakCalendarCycleState({
    streak: current.streak,
    totalCompletedDays: current.totalCompletedDays,
    rewardedKeys: wallet.rewardedKeys,
  });

  if (cycleState.completedInCycle <= 0 || cycleDay > cycleState.completedInCycle) {
    res.status(400).json({
      error: `Complete o Dia ${cycleDay} da sua ofensiva antes de sacar esta recompensa.`,
    });
    return;
  }

  const claimKey = getStreakCalendarClaimKey(cycleState.cycleNumber, cycleDay);
  if (wallet.rewardedKeys.includes(claimKey)) {
    res.status(409).json({ error: 'Você já recebeu a recompensa deste dia neste ciclo.' });
    return;
  }

  const spec =
    STREAK_CALENDAR_REWARDS.find((s) => s.cycleDay === cycleDay) ??
    getStreakCalendarRewardForDay(cycleDay);

  const goldRes = awardGoldOnce(wallet, claimKey, spec.goldAmount);
  let nextWallet = goldRes.wallet;
  let goldGain = goldRes.awarded;
  let unlockedItem: (typeof GOLD_SHOP_ITEMS)[number] | null = null;
  let nextAvatar = normalizeAvatarConfig(current.avatar);

  if (spec.bonusItemId) {
    const itemRes = unlockStreakMilestoneItemOnce(
      nextWallet,
      `${claimKey}:item`,
      spec.bonusItemId,
      spec.bonusItemFallbackGold ?? 160
    );
    nextWallet = itemRes.wallet;
    goldGain += itemRes.bonusGold;
    const foundItem = GOLD_SHOP_ITEMS.find((i) => i.id === spec.bonusItemId) ?? null;
    if (itemRes.unlockedItemId && foundItem) {
      unlockedItem = foundItem;
      // O item é desbloqueado no inventário para o usuário escolher vestir ou não na Loja Gold / Perfil
    }
  }

  const nextPrefs = {
    ...current.preferences,
    goldWallet: nextWallet,
  };

  markLocalUserWrite(userId);
  db.prepare('UPDATE users SET avatar_json = ?, preferences_json = ? WHERE id = ?').run(
    JSON.stringify(nextAvatar),
    JSON.stringify(nextPrefs),
    userId
  );

  await syncRecordToSupabase('profiles', {
    id: userId,
    avatar_config: nextAvatar,
    preferences: nextPrefs,
    updated_at: new Date().toISOString(),
  });

  const updatedRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
    | Record<string, unknown>
    | undefined;
  const updatedUser = updatedRow ? mapUserRow(updatedRow) : current;
  broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });
  broadcastToUser(userId, { type: 'workspace:sync', table: 'profiles' });

  res.status(200).json({
    user: updatedUser,
    goldGain,
    unlockedItem: unlockedItem
      ? {
          id: unlockedItem.id,
          name: unlockedItem.name,
          subtitle: unlockedItem.subtitle,
          badge: unlockedItem.badge,
        }
      : null,
    cycleNumber: cycleState.cycleNumber,
    cycleDay,
  });
});

// ============================================================================
// VISION BOARD — BIBLIOTECA PESQUISÁVEL (Curada + Wikimedia Commons) & FRASE DIÁRIA IA
// ============================================================================
const visionSearchCache = new Map<string, { at: number; items: VisionLibraryImage[] }>();

async function fetchWikimediaVisionImages(query: string): Promise<VisionLibraryImage[]> {
  const clean = query.trim();
  if (clean.length < 2) return [];
  const englishQuery = translateVisionQueryToEnglish(clean) || clean;
  const searchTerm = `${englishQuery} filetype:bitmap`;
  const endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrlimit=24&gsrsearch=${encodeURIComponent(
    searchTerm
  )}&prop=imageinfo&iiprop=url|mime|dimensions&iiurlwidth=800&format=json&origin=*`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const resp = await fetch(endpoint, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'RupturaApp/1.0 (https://ruptura.app; vision-board-search)',
      },
    });
    if (!resp.ok) return [];
    const json = (await resp.json()) as {
      query?: {
        pages?: Record<
          string,
          {
            pageid?: number;
            title?: string;
            imageinfo?: Array<{
              url?: string;
              thumburl?: string;
              mime?: string;
              width?: number;
              height?: number;
            }>;
          }
        >;
      };
    };
    const pages = Object.values(json.query?.pages || {});
    const results: VisionLibraryImage[] = [];
    for (const p of pages) {
      const info = p.imageinfo?.[0];
      if (!info?.url || !info.mime) continue;
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(info.mime.toLowerCase())) continue;
      const w = Number(info.width ?? 0);
      const h = Number(info.height ?? 0);
      if (w < 320 || h < 220) continue;
      const aspect = w / Math.max(1, h);
      if (aspect < 0.45 || aspect > 2.8) continue;

      const rawTitle = String(p.title || '')
        .replace(/^File:/i, '')
        .replace(/\.[a-z0-9]+$/i, '')
        .replace(/[_-]+/g, ' ')
        .trim()
        .slice(0, 72);

      const finalUrl = info.thumburl || info.url;
      try {
        const parsedUrl = new URL(finalUrl);
        if (parsedUrl.protocol !== 'https:' || !parsedUrl.hostname.endsWith('.wikimedia.org')) {
          continue;
        }
      } catch {
        continue;
      }
      results.push({
        id: `wiki-${p.pageid || Math.random().toString(36).slice(2, 9)}`,
        title: rawTitle || clean,
        category: 'all',
        url: finalUrl,
        thumbUrl: finalUrl,
        tags: [clean.toLowerCase()],
        source: 'wikimedia',
      });
      if (results.length >= 18) break;
    }
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchOpenverseVisionImages(rawQuery: string): Promise<VisionLibraryImage[]> {
  const clean = rawQuery.trim().slice(0, 80);
  if (clean.length < 2) return [];
  const englishQuery = translateVisionQueryToEnglish(clean) || clean;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);
  try {
    const endpoint = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(
      englishQuery
    )}&page_size=20&mature=false`;
    const response = await fetch(endpoint, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'RupturaApp/1.0 (https://ruptura-app.onrender.com)',
        Accept: 'application/json',
      },
    });
    if (!response.ok) return [];
    const json = (await response.json()) as {
      results?: Array<{
        id?: string;
        title?: string;
        url?: string;
        thumbnail?: string;
        width?: number;
        height?: number;
      }>;
    };
    const results: VisionLibraryImage[] = [];
    for (const item of json.results || []) {
      const candidateUrl = item.thumbnail || item.url;
      if (!candidateUrl) continue;
      try {
        const parsed = new URL(candidateUrl);
        if (parsed.protocol !== 'https:') continue;
      } catch {
        continue;
      }
      const w = Number(item.width ?? 800);
      const h = Number(item.height ?? 600);
      if (w < 300 || h < 200) continue;
      const aspect = w / Math.max(1, h);
      if (aspect < 0.45 || aspect > 2.8) continue;

      let fullUrl = candidateUrl;
      if (item.url) {
        try {
          const parsedFull = new URL(item.url);
          if (parsedFull.protocol === 'https:') {
            fullUrl = item.url;
          }
        } catch {
          // fallback to candidateUrl
        }
      }

      results.push({
        id: `ov-${item.id || Math.random().toString(36).slice(2, 9)}`,
        title: String(item.title || clean).trim().slice(0, 72) || clean,
        category: 'all',
        url: fullUrl,
        thumbUrl: candidateUrl,
        tags: [clean.toLowerCase()],
        source: 'openverse',
      });
      if (results.length >= 16) break;
    }
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

app.get('/api/vision-board/search', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const searchLimit = visionSearchLimiter.check(`vision-search:${userId}`);
  if (!searchLimit.allowed) {
    res.status(429).json({ error: 'Muitas buscas em sequência. Aguarde um instante.' });
    return;
  }
  const q = String(req.query.q || '').trim().slice(0, 80);
  const category = (String(req.query.category || 'all').trim() as VisionCategoryId) || 'all';
  const curated = searchCuratedVisionImages(q, category);

  if (q.length < 2) {
    res.json({ items: curated, total: curated.length });
    return;
  }

  const cacheKey = `${category}:${q.toLowerCase()}`;
  const cached = visionSearchCache.get(cacheKey);
  if (cached && Date.now() - cached.at < 15 * 60_000) {
    res.json({ items: cached.items, total: cached.items.length });
    return;
  }

  const [wikiRemote, openverseRemote] = await Promise.all([
    fetchWikimediaVisionImages(q),
    fetchOpenverseVisionImages(q),
  ]);
  const seenUrls = new Set(curated.map((c) => c.url));
  const combinedRemote: VisionLibraryImage[] = [];
  for (const r of [...openverseRemote, ...wikiRemote]) {
    if (!seenUrls.has(r.url)) {
      seenUrls.add(r.url);
      combinedRemote.push(r);
    }
  }
  const merged = [...curated, ...combinedRemote].slice(0, 60);

  if (visionSearchCache.size > 150) {
    const firstKey = visionSearchCache.keys().next().value;
    if (firstKey) visionSearchCache.delete(firstKey);
  }
  visionSearchCache.set(cacheKey, { at: Date.now(), items: merged });

  res.json({ items: merged, total: merged.length });
});

const FALLBACK_VISION_PHRASES = [
  'Cada passo silencioso de hoje aproxima você da vida que desenhou neste quadro.',
  'O que você visualiza com clareza todas as manhãs começa a ganhar forma nas suas escolhas de hoje.',
  'Seus sonhos não pedem perfeição — pedem constância. Faça hoje valer a pena!',
  'Olhe para onde você está indo: disciplina hoje é liberdade amanhã.',
  'Quem você está se tornando vale cada minuto de foco que você investe nesta manhã.',
  'Grandes conquistas nascem de manhãs comuns executadas com intenção extraordinária.',
  'Seu futuro já está esperando por você — dê hoje mais um passo firme na direção dele.',
];

app.get('/api/vision-board/daily-phrase', requireAuth, async (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const requestedIso = sanitizeIsoDate(typeof req.query.date === 'string' ? req.query.date : undefined);
  // Restringe a janela de data a ±1 dia do UTC atual (cobre todos os fusos e impede abuso de cota Gemini)
  const nowUtcMs = Date.now();
  const reqMs = Date.parse(`${requestedIso}T12:00:00Z`);
  const todayIso =
    Number.isFinite(reqMs) && Math.abs(reqMs - nowUtcMs) <= 36 * 60 * 60_000
      ? requestedIso
      : new Date(nowUtcMs).toISOString().slice(0, 10);

  const cacheKey = `pregen:vision_phrase:${userId}:${todayIso}`;
  const cached = await getOrFetchCachedAiMessage(cacheKey);
  if (cached) {
    res.json({ phrase: cached.body, source: cached.source, date: todayIso });
    return;
  }

  const phraseLimit = visionPhraseLimiter.check(`vision-phrase:${userId}`);
  if (!phraseLimit.allowed) {
    res.status(429).json({ error: 'Limite de geração de frase diária atingido. Tente novamente em instantes.' });
    return;
  }

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
  const user = row ? mapUserRow(row) : null;
  const firstName = (user?.preferences.careProfile?.userNickname || user?.fullName || 'Praticante').trim().split(/\s+/)[0] || 'Praticante';
  const vb = normalizeVisionBoard(user?.preferences.visionBoard);
  const dreamTitles = vb.items
    .map((it) => it.caption || it.title)
    .filter(Boolean)
    .slice(0, 5);

  let pendingPhrase = inFlightAiGenerations.get(cacheKey) as
    | Promise<{ phrase: string; source: 'gemini' | 'fallback' }>
    | undefined;
  if (!pendingPhrase) {
    pendingPhrase = (async () => {
      const generated = await generateDailyVisionPhrase({
        firstName,
        streak: user?.streak ?? 0,
        boardTitle: vb.title,
        dreamTitles,
      });
      savePregeneratedAiMessage({
        cacheKey,
        userId,
        triggerType: 'vision_daily_phrase',
        title: 'Frase do Dia · Quadro dos Sonhos',
        body: generated.phrase,
        source: generated.source,
      });
      if (isValidUuid(userId)) {
        await syncRecordToSupabase(
          'ai_pregenerated_queue',
          {
            cache_key: cacheKey,
            user_id: userId,
            trigger_type: 'vision_daily_phrase',
            title: 'Frase do Dia · Quadro dos Sonhos',
            body: generated.phrase,
            angry_phrase: null,
            source: generated.source,
            created_at: new Date().toISOString(),
          },
          'cache_key'
        ).catch(() => {});
      }
      return generated;
    })().finally(() => {
      inFlightAiGenerations.delete(cacheKey);
    });
    inFlightAiGenerations.set(cacheKey, pendingPhrase);
  }

  const generated = await pendingPhrase;
  res.json({ phrase: generated.phrase, source: generated.source, date: todayIso });
});

// LGPD: Export complete personal data archive (JSON)
app.get('/api/account/export', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const archive = exportUserArchive(userId);
  if (!archive) {
    res.status(404).json({ error: 'Conta não encontrada para exportação.' });
    return;
  }
  res.setHeader('Content-Disposition', `attachment; filename="ruptura-dados-${getLocalIsoDate()}.json"`);
  res.json(archive);
});

// LGPD: Permanently delete user account (Supabase Auth/Cascade FIRST, then local SQLite)
app.delete('/api/account', requireAuth, async (req: AuthedRequest, res) => {
  try {
    const userId = req.userId as string;
    if (userId === 'seed-demo') {
      res.status(403).json({ error: 'A conta de demonstração não pode ser excluída.' });
      return;
    }
    if (isSupabaseConfigured() && isValidUuid(userId)) {
      const deletedRemote = await deleteAuthUserFromSupabase(userId);
      if (!deletedRemote) {
        res.status(502).json({
          error: 'Não foi possível concluir a exclusão na nuvem agora. Tente novamente em instantes.',
        });
        return;
      }
    }
    deleteUserAccountLocal(userId);
    res.clearCookie('ruptura_token', {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });
    broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });
    res.json({ ok: true });
  } catch (err) {
    console.error('[LGPD][DELETE /api/account] Falha inesperada:', err);
    res.status(500).json({ error: 'Erro interno ao excluir conta.' });
  }
});

// ============================================================================
// USER FEEDBACK ROUTES
// ============================================================================
app.get('/api/feedback', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  res.json({ feedbacks: getUserFeedbacks(userId) });
});

app.post('/api/feedback', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.userId as string;
  const rl = feedbackRateLimiter.check(`feedback:${userId}`);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSeconds));
    res.status(429).json({
      error: `Muitos envios seguidos. Aguarde ${rl.retryAfterSeconds}s antes de enviar outro feedback.`,
    });
    return;
  }
  const b = req.body as {
    category?: FeedbackCategory;
    rating?: number;
    message?: string;
  };
  const cleanMessage = String(b.message || '').trim();
  if (cleanMessage.length < 3) {
    res.status(400).json({ error: 'Escreva uma mensagem com pelo menos 3 caracteres.' });
    return;
  }
  const allowedCats = new Set(['sugestao', 'elogio', 'bug', 'duvida', 'outro']);
  const category = (allowedCats.has(String(b.category)) ? b.category : 'sugestao') as FeedbackCategory;
  const rating = clampInt(b.rating, 1, 5, 5);

  const created = createUserFeedback({
    userId,
    category,
    rating,
    message: cleanMessage,
  });
  if (!created) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }

  void syncRecordToSupabase('user_feedbacks', {
    id: created.id,
    user_id: userId,
    category: created.category,
    rating: created.rating,
    message: created.message,
    status: created.status,
    admin_notes: created.adminNotes,
    created_at: created.createdAt,
    updated_at: created.updatedAt,
  });

  logSystemEvent({
    level: 'INFO',
    method: 'POST',
    path: '/api/feedback',
    statusCode: 201,
    userId,
    message: `Novo feedback recebido (${created.category}, ${created.rating}★): ${created.message.slice(0, 120)}`,
    persistRemote: true,
  });

  res.status(201).json({
    feedback: created,
    feedbacks: getUserFeedbacks(userId),
  });
});

// ============================================================================
// EXCLUSIVE ADMIN PORTAL ROUTES (/admin -> /api/admin/* — Desktop Only Policy)
// ============================================================================
function isExplicitMobileUserAgent(req: Request): boolean {
  const ua = String(req.headers['user-agent'] || '');
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (isExplicitMobileUserAgent(req)) {
    res.status(403).json({ error: 'Modo Administrador disponível exclusivamente no Desktop.' });
    return;
  }
  const token = extractAdminTokenFromRequest(req);
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Acesso administrativo não autorizado.' });
    return;
  }
  next();
}

function computeMetricsSummary() {
  const mem = process.memoryUsage();
  const sortedLat = [...latencyWindow].sort((a, b) => a - b);
  const avgLatencyMs =
    sortedLat.length > 0
      ? Math.round((sortedLat.reduce((acc, v) => acc + v, 0) / sortedLat.length) * 10) / 10
      : 1;
  const p95Index = Math.max(0, Math.min(sortedLat.length - 1, Math.floor(sortedLat.length * 0.95)));
  const p95LatencyMs = sortedLat.length > 0 ? sortedLat[p95Index] : 1;

  return {
    onlineClients: wss.clients.size,
    uptimeSeconds: Math.floor(process.uptime()),
    memoryRssMb: Math.round((mem.rss / 1024 / 1024) * 10) / 10,
    heapUsedMb: Math.round((mem.heapUsed / 1024 / 1024) * 10) / 10,
    totalRequests: totalHttpRequests,
    errorCount: totalHttpErrors,
    avgLatencyMs,
    p95LatencyMs,
    lastLatencyMs,
    supabaseConfigured: isSupabaseConfigured(),
    currentBuildId: SERVER_BUILD_ID,
    validatedRelease: getActiveValidatedRelease(),
  };
}

app.post('/api/admin/login', rateLimitAuth, (req, res) => {
  if (isExplicitMobileUserAgent(req)) {
    res.status(403).json({ error: 'Modo Administrador disponível exclusivamente no Desktop.' });
    return;
  }
  if (!isAdminConfigured()) {
    res.status(503).json({
      error: 'Console Administrativo desativado: configure ADMIN_EMAIL e ADMIN_PASSWORD nas variáveis de ambiente.',
    });
    return;
  }
  const { email, password } = req.body as { email?: string; password?: string };
  if (!verifyAdminCredentials(email || '', password || '')) {
    logSystemEvent({
      level: 'WARN',
      method: 'POST',
      path: '/api/admin/login',
      statusCode: 401,
      message: `Tentativa de login administrativo recusada para: ${String(email || '').slice(0, 60)}`,
      persistRemote: true,
    });
    res.status(401).json({ error: 'Credenciais de administrador inválidas.' });
    return;
  }

  const cleanEmail = String(email || '').trim().toLowerCase();
  const adminToken = signAdminToken(cleanEmail);
  res.cookie('ruptura_admin_token', adminToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 1000 * 60 * 60 * 12,
  });

  logSystemEvent({
    level: 'ADMIN',
    method: 'POST',
    path: '/api/admin/login',
    statusCode: 200,
    message: `Administrador autenticado com sucesso (${cleanEmail}).`,
    persistRemote: true,
  });

  res.json({
    authenticated: true,
    adminToken,
    email: cleanEmail,
  });
});

app.get('/api/admin/session', (req, res) => {
  if (isExplicitMobileUserAgent(req)) {
    res.json({ authenticated: false });
    return;
  }
  const token = extractAdminTokenFromRequest(req);
  const payload = verifyAdminToken(token);
  if (!payload) {
    res.json({ authenticated: false });
    return;
  }
  res.json({ authenticated: true, email: payload.email });
});

app.post('/api/admin/logout', (_req, res) => {
  res.clearCookie('ruptura_admin_token', {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
  res.json({ ok: true });
});

app.get('/api/admin/overview', requireAdmin, async (req, res) => {
  if (isSupabaseConfigured()) {
    const forceSync = req.query.force === '1';
    await syncCommunityFromSupabase(forceSync);
  }
  const level = typeof req.query.level === 'string' ? req.query.level : 'TODOS';
  const search = typeof req.query.search === 'string' ? req.query.search : '';
  res.json({
    metrics: computeMetricsSummary(),
    logs: getSystemLogs({ limit: 300, level, search }),
    users: getAdminUsersSummaryList(),
    feedbacks: getAllFeedbacksForAdmin(),
  });
});

// Client-side runtime error telemetry (captures React/JS crashes on APK, iOS, PWA & Desktop into Admin Logs)
const rateLimitClientError = createRateLimiter({ windowMs: 60_000, maxRequests: 20 });
app.post('/api/client-error', (req, res) => {
  const ipKey = req.ip || 'unknown';
  if (!rateLimitClientError.check(`client-err:${ipKey}`).allowed) {
    res.status(429).json({ ok: false });
    return;
  }
  const b = (req.body || {}) as {
    level?: string;
    message?: string;
    stack?: string;
    source?: string;
    platform?: string;
    url?: string;
    meta?: Record<string, unknown>;
  };
  const level: SystemLogLevel = b.level === 'WARN' ? 'WARN' : 'ERROR';
  const msg = String(b.message || 'Erro de cliente sem mensagem').trim().slice(0, 300);
  const stack = String(b.stack || '').trim().slice(0, 1200);
  const source = String(b.source || 'window.error').trim().slice(0, 60);
  const platform = String(b.platform || 'web').trim().slice(0, 40);
  const clientUrl = String(b.url || '').trim().slice(0, 200);
  const safeExtraMeta: Record<string, unknown> = {};
  if (b.meta && typeof b.meta === 'object' && !Array.isArray(b.meta)) {
    for (const [k, v] of Object.entries(b.meta).slice(0, 6)) {
      const cleanK = String(k).slice(0, 40);
      if (typeof v === 'string') safeExtraMeta[cleanK] = v.slice(0, 200);
      else if (typeof v === 'number' || typeof v === 'boolean') safeExtraMeta[cleanK] = v;
    }
  }

  let reportedUserId: string | null = null;
  try {
    const token = extractTokenFromRequest(req);
    if (token) {
      const payload = verifySessionToken(token);
      if (payload?.userId) reportedUserId = payload.userId;
    }
  } catch {
    // optional auth
  }

  logSystemEvent({
    level,
    method: 'CLIENT',
    path: `CLIENT:${platform}`,
    statusCode: level === 'WARN' ? 400 : 500,
    userId: reportedUserId,
    message: `[${source}] ${msg}`,
    meta: {
      platform,
      url: clientUrl,
      ...safeExtraMeta,
      stack: stack || undefined,
    },
    persistRemote: true,
  });
  res.json({ ok: true });
});

app.delete('/api/admin/logs', requireAdmin, async (_req, res) => {
  const deletedLocal = clearSystemLogs();
  await clearSupabaseSystemLogs();
  logSystemEvent({
    level: 'ADMIN',
    method: 'DELETE',
    path: '/api/admin/logs',
    statusCode: 200,
    message: `Logs históricos limpos pelo ADM (${deletedLocal} registros locais removidos).`,
    persistRemote: true,
  });
  res.json({ ok: true, deletedLocal });
});

app.get('/api/admin/users/:id/full', requireAdmin, async (req, res) => {
  const targetUserId = String(req.params.id || '').trim();
  if (isSupabaseConfigured() && isValidUuid(targetUserId)) {
    try {
      const hydrated = await hydrateUserFromSupabaseById(targetUserId);
      if (hydrated) {
        upsertHydratedUserFromSupabase(hydrated);
      }
    } catch (err) {
      console.warn(
        '[Admin Inspect] Falha não-fatal ao hidratar usuário do Supabase:',
        targetUserId,
        err instanceof Error ? err.message : String(err)
      );
    }
  }
  const detail = getAdminUserFullDetail(targetUserId);
  if (!detail) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }
  res.json({ detail });
});

app.patch('/api/admin/users/:id/credentials', requireAdmin, async (req, res) => {
  const targetUserId = String(req.params.id || '').trim();
  const { email, password, fullName } = req.body as {
    email?: string;
    password?: string;
    fullName?: string;
  };

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId) as
    | Record<string, unknown>
    | undefined;
  if (!userRow) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }

  const nextEmail =
    typeof email === 'string' && email.includes('@')
      ? email.trim().toLowerCase()
      : String(userRow.email);
  const nextName =
    typeof fullName === 'string' && fullName.trim().length >= 2
      ? fullName.trim()
      : String(userRow.full_name);
  const hasNewPassword = typeof password === 'string' && password.trim().length > 0;
  if (hasNewPassword) {
    const passEval = evaluatePasswordPolicy(password, {
      email: nextEmail,
      username: String(userRow.username),
      fullName: nextName,
    });
    if (!passEval.isValid) {
      res.status(400).json({ error: passEval.firstError || 'A nova senha não atende à política de segurança (mín. 8 caracteres fortes).' });
      return;
    }
  }
  const nextPassHash = hasNewPassword ? hashPassword(password) : String(userRow.password_hash);

  // Check email uniqueness in local SQLite
  const emailConflict = db
    .prepare('SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ?')
    .get(nextEmail, targetUserId) as { id: string } | undefined;
  if (emailConflict) {
    res.status(409).json({ error: 'Este e-mail já está em uso por outra conta.' });
    return;
  }

  if (isSupabaseConfigured() && isValidUuid(targetUserId)) {
    const remoteRes = await updateAuthUserCredentialsInSupabase(targetUserId, {
      email: nextEmail !== String(userRow.email) ? nextEmail : undefined,
      password: hasNewPassword ? password : undefined,
    });
    if (!remoteRes.ok) {
      res.status(400).json({ error: remoteRes.error || 'Erro ao atualizar credenciais no Supabase Auth.' });
      return;
    }
  }

  db.prepare('UPDATE users SET email = ?, full_name = ?, password_hash = ? WHERE id = ?').run(
    nextEmail,
    nextName,
    nextPassHash,
    targetUserId
  );

  let updatedPreferences: Record<string, unknown> | null = null;
  if (hasNewPassword) {
    const bumped = bumpUserTokenVersion(targetUserId);
    updatedPreferences = bumped.updatedPreferences;
  }

  void syncRecordToSupabase('profiles', {
    id: targetUserId,
    username: String(userRow.username),
    email: nextEmail,
    full_name: nextName,
    ...(updatedPreferences ? { preferences: updatedPreferences } : {}),
    updated_at: new Date().toISOString(),
  });

  logSystemEvent({
    level: 'ADMIN',
    method: 'PATCH',
    path: `/api/admin/users/${targetUserId}/credentials`,
    statusCode: 200,
    userId: targetUserId,
    message: `Credenciais atualizadas pelo Admin para @${String(userRow.username)} (${nextEmail})${hasNewPassword ? ' [senha alterada]' : ''}.`,
    persistRemote: true,
  });

  const detail = getAdminUserFullDetail(targetUserId);
  res.json({
    ok: true,
    detail,
    users: getAdminUsersSummaryList(),
  });
});

// Admin: Adjust user economy & progress (Gold, Streak Freezes, XP, Streak) synced with Supabase + Realtime
app.post('/api/admin/users/:id/economy', requireAdmin, async (req, res) => {
  try {
    const targetUserId = String(req.params.id || '').trim();
    const b = (req.body || {}) as {
      deltaGold?: number;
      deltaStreakFreezes?: number;
      deltaXp?: number;
      setStreak?: number | null;
      reason?: string;
      notifyUser?: boolean;
    };

    const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(targetUserId) as
      | Record<string, unknown>
      | undefined;
    if (!userRow) {
      res.status(404).json({ error: 'Usuário não encontrado.' });
      return;
    }

    const deltaGold = Number.isFinite(Number(b.deltaGold))
      ? Math.max(-100000, Math.min(100000, Math.round(Number(b.deltaGold))))
      : 0;
    const deltaFreezes = Number.isFinite(Number(b.deltaStreakFreezes))
      ? Math.max(-50, Math.min(50, Math.round(Number(b.deltaStreakFreezes))))
      : 0;
    const deltaXp = Number.isFinite(Number(b.deltaXp))
      ? Math.max(-100000, Math.min(100000, Math.round(Number(b.deltaXp))))
      : 0;
    const hasSetStreak = b.setStreak !== undefined && b.setStreak !== null && String(b.setStreak).trim() !== '';
    const parsedSetStreak = Number(b.setStreak);
    if (hasSetStreak && (!Number.isFinite(parsedSetStreak) || parsedSetStreak < 0)) {
      res.status(400).json({ error: 'Valor de ofensiva (setStreak) inválido.' });
      return;
    }
    const nextStreak = hasSetStreak
      ? Math.max(0, Math.min(3650, Math.round(parsedSetStreak)))
      : Number(userRow.streak ?? 0);
    const nextBestStreak = Math.max(Number(userRow.best_streak ?? 0), nextStreak);
    const nextXp = Math.max(0, Number(userRow.xp ?? 0) + deltaXp);
    const reason = String(b.reason || 'Ajuste administrativo').trim().slice(0, 180);

    const parsedPrefs = safeJsonParse<Record<string, unknown>>(userRow.preferences_json, {});
    const currentWallet = normalizeGoldWallet(parsedPrefs.goldWallet as Record<string, unknown> | undefined, {
      xp: Number(userRow.xp ?? 0),
      totalCompletedDays: Number(userRow.total_completed_days ?? 0),
      streak: Number(userRow.streak ?? 0),
      bestStreak: Number(userRow.best_streak ?? 0),
    });

    const nextBalance = Math.max(0, currentWallet.balance + deltaGold);
    const nextLifetime =
      deltaGold > 0 ? currentWallet.lifetimeEarned + deltaGold : currentWallet.lifetimeEarned;
    const nextFreezes = Math.max(0, (currentWallet.streakFreezeCount ?? 0) + deltaFreezes);

    const nextPrefs = {
      ...parsedPrefs,
      goldWallet: {
        ...currentWallet,
        initialized: true,
        balance: nextBalance,
        lifetimeEarned: nextLifetime,
        streakFreezeCount: nextFreezes,
      },
    };

    db.prepare(
      'UPDATE users SET xp = ?, streak = ?, best_streak = ?, preferences_json = ? WHERE id = ?'
    ).run(nextXp, nextStreak, nextBestStreak, JSON.stringify(nextPrefs), targetUserId);
    markLocalUserWrite(targetUserId);

    if (isSupabaseConfigured() && isValidUuid(targetUserId)) {
      await syncRecordToSupabase('profiles', {
        id: targetUserId,
        username: String(userRow.username),
        email: String(userRow.email),
        full_name: String(userRow.full_name),
        xp: nextXp,
        gold: nextBalance,
        streak: nextStreak,
        best_streak: nextBestStreak,
        preferences: nextPrefs,
        updated_at: new Date().toISOString(),
      });
    }

    logSystemEvent({
      level: 'ADMIN',
      method: 'POST',
      path: `/api/admin/users/${targetUserId}/economy`,
      statusCode: 200,
      userId: targetUserId,
      message: `Ajuste ADM para @${String(userRow.username)}: Gold ${deltaGold >= 0 ? `+${deltaGold}` : deltaGold} (saldo ${nextBalance}), Escudos ${deltaFreezes >= 0 ? `+${deltaFreezes}` : deltaFreezes} (total ${nextFreezes}), XP ${deltaXp >= 0 ? `+${deltaXp}` : deltaXp}, Ofensiva ${nextStreak}d. Motivo: ${reason}`,
      meta: { deltaGold, nextBalance, deltaFreezes, nextFreezes, deltaXp, nextXp, nextStreak, reason },
      persistRemote: true,
    });

    broadcastToUser(targetUserId, { type: 'workspace:sync', table: 'profiles' });
    broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });

    if (b.notifyUser !== false && (deltaGold > 0 || deltaFreezes > 0 || deltaXp > 0)) {
      const parts: string[] = [];
      if (deltaGold > 0) parts.push(`+${deltaGold} Gold 🪙`);
      if (deltaFreezes > 0) parts.push(`+${deltaFreezes} Escudo(s) de Gelo 🧊`);
      if (deltaXp > 0) parts.push(`+${deltaXp} XP ⚡`);
      void notifyUserInAppAndPush({
        targetUserId,
        title: '🎁 Presente / Bônus do Administrador!',
        body: `Você recebeu ${parts.join(', ')}! ${reason ? `(${reason})` : ''}`.trim(),
        category: 'social',
      });
    }

    const detail = getAdminUserFullDetail(targetUserId);
    res.json({
      ok: true,
      detail,
      users: getAdminUsersSummaryList(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro ao atualizar economia do usuário.';
    logSystemEvent({
      level: 'ERROR',
      method: 'POST',
      path: `/api/admin/users/${String(req.params.id || '')}/economy`,
      statusCode: 500,
      message: msg,
      persistRemote: true,
    });
    res.status(500).json({ error: msg });
  }
});

// Admin: Send direct notification (Push + In-App) to a specific user
app.post('/api/admin/users/:id/notify', requireAdmin, async (req, res) => {
  const targetUserId = String(req.params.id || '').trim();
  const b = (req.body || {}) as { title?: string; body?: string };
  const title = String(b.title || '').trim().slice(0, 120);
  const body = String(b.body || '').trim().slice(0, 300);
  if (!title || !body) {
    res.status(400).json({ error: 'Informe título e mensagem para enviar a notificação.' });
    return;
  }
  const userRow = db.prepare('SELECT id, username FROM users WHERE id = ?').get(targetUserId) as
    | { id: string; username: string }
    | undefined;
  if (!userRow) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return;
  }

  await notifyUserInAppAndPush({
    targetUserId,
    title,
    body,
    category: 'social',
    tag: `ruptura-admin-direct-${Date.now()}`,
  });

  logSystemEvent({
    level: 'ADMIN',
    method: 'POST',
    path: `/api/admin/users/${targetUserId}/notify`,
    statusCode: 200,
    userId: targetUserId,
    message: `Notificação direta enviada pelo Admin para @${userRow.username}: "${title}"`,
    meta: { title, body },
    persistRemote: true,
  });

  res.json({ ok: true });
});

app.patch('/api/admin/feedbacks/:id', requireAdmin, (req, res) => {
  const feedbackId = String(req.params.id || '').trim();
  const b = req.body as { status?: FeedbackStatus; adminNotes?: string };
  const allowedStatus = new Set(['novo', 'lido', 'resolvido']);
  const status = (allowedStatus.has(String(b.status)) ? b.status : 'lido') as FeedbackStatus;
  const adminNotes = String(b.adminNotes ?? '').trim().slice(0, 1000);

  const updated = updateFeedbackAdmin(feedbackId, status, adminNotes);
  if (!updated) {
    res.status(404).json({ error: 'Feedback não encontrado.' });
    return;
  }

  void syncRecordToSupabase('user_feedbacks', {
    id: updated.id,
    user_id: updated.userId,
    category: updated.category,
    rating: updated.rating,
    message: updated.message,
    status: updated.status,
    admin_notes: updated.adminNotes,
    created_at: updated.createdAt,
    updated_at: updated.updatedAt,
  });

  broadcastToUser(updated.userId, { type: 'workspace:sync', table: 'user_feedbacks' });
  if (updated.adminNotes || updated.status === 'resolvido') {
    void notifyUserInAppAndPush({
      targetUserId: updated.userId,
      title: '💬 O Administrador respondeu seu feedback!',
      body: updated.adminNotes
        ? `"${updated.adminNotes.slice(0, 120)}"`
        : 'Seu feedback foi marcado como resolvido no painel.',
      category: 'social',
    });
  }

  res.json({
    feedback: updated,
    feedbacks: getAllFeedbacksForAdmin(),
  });
});

app.post('/api/admin/releases/validate', requireAdmin, async (req, res) => {
  const b = req.body as { versionTag?: string; notes?: string };
  const rawTag = String(b.versionTag || '').trim();
  const currentActive = getActiveValidatedRelease();
  const nowStamp = new Date().toISOString().slice(11, 19).replace(/:/g, '');
  // Se vier vazio OU igual à tag já ativa, gera automaticamente uma nova tag única vinculada ao build atual do Render
  const versionTag =
    !rawTag || (currentActive && currentActive.versionTag === rawTag)
      ? `${SERVER_BUILD_ID}-${nowStamp}`
      : rawTag;
  const notes =
    String(b.notes || '').trim() ||
    'Nova atualização validada disponível! Clique em Atualizar Agora para carregar as novidades.';

  const adminTokenPayload = verifyAdminToken(extractAdminTokenFromRequest(req));
  const release = setActiveValidatedRelease({
    versionTag,
    notes,
    validatedBy: adminTokenPayload?.email || 'admin@ruptura.app',
  });
  lastRemoteReleaseCheckAt = Date.now();

  if (isSupabaseConfigured()) {
    try {
      await deactivateOtherReleasesInSupabase(release.versionTag).catch(() => false);
      await syncRecordToSupabase(
        'app_releases',
        {
          version_tag: release.versionTag,
          notes: release.notes,
          validated_by: release.validatedBy,
          is_active: true,
          validated_at: release.validatedAt,
        },
        'version_tag'
      );
    } catch (syncErr) {
      console.warn('[AdminRelease] Falha ao sincronizar app_releases no Supabase:', syncErr);
    }
  }

  logSystemEvent({
    level: 'DEPLOY',
    method: 'POST',
    path: '/api/admin/releases/validate',
    statusCode: 201,
    message: `Deploy / Versão ${release.versionTag} validada e liberada pelo Administrador.`,
    meta: { versionTag: release.versionTag, notes: release.notes },
    persistRemote: true,
  });

  // Notify all connected WebSocket clients immediately
  broadcastWs({
    type: 'app:update-available',
    release: {
      versionTag: release.versionTag,
      notes: release.notes,
      validatedBy: release.validatedBy,
      validatedAt: release.validatedAt,
    },
  });

  // Send background Web Push notification in non-blocking batches (cleaning up expired 404/410 subscriptions)
  const allSubs = getAllPushSubscriptionsForScheduler();
  const pushPayload = JSON.stringify({
    title: `🚀 Nova Versão Validada (${release.versionTag})`,
    body: release.notes,
    url: '/',
    tag: `ruptura-release-${release.versionTag}`,
  });
  void (async () => {
    const BATCH_SIZE = 10;
    for (let i = 0; i < allSubs.length; i += BATCH_SIZE) {
      const batch = allSubs.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map(async (sub) => {
          try {
            await webpush.sendNotification(
              {
                endpoint: sub.endpoint,
                keys: { p256dh: sub.p256dh, auth: sub.auth },
              },
              pushPayload
            );
          } catch (err: unknown) {
            const statusCode = (err as { statusCode?: number })?.statusCode;
            if (statusCode === 404 || statusCode === 410) {
              deletePushSubscriptionByEndpoint(sub.endpoint);
              void deleteRecordFromSupabase('push_subscriptions', { endpoint: sub.endpoint });
            }
          }
        })
      );
    }
  })();

  res.status(201).json({
    release,
    metrics: computeMetricsSummary(),
  });
});

function startPushReminderScheduler(): void {
  let isSchedulerTickRunning = false;
  let isPreGenRunning = false;

  async function resolvePreGeneratedOrFallback(
    cacheKey: string,
    ctx: AiCareUserContext,
    trigger: CareNotificationTrigger
  ) {
    const existing = await getOrFetchCachedAiMessage(cacheKey);
    if (existing) {
      return {
        title: existing.title,
        body: existing.body,
        angryPhrase: existing.angryPhrase,
        source: existing.source,
      };
    }

    let pending = inFlightAiGenerations.get(cacheKey) as
      | Promise<{ title: string; body: string; angryPhrase?: string; source: 'gemini' | 'fallback' }>
      | undefined;
    if (!pending) {
      pending = (async () => {
        const generated = await generateAiCareNotification(ctx, trigger);
        savePregeneratedAiMessage({
          cacheKey,
          userId: ctx.userId,
          triggerType: trigger,
          title: generated.title,
          body: generated.body,
          angryPhrase: generated.angryPhrase,
          source: generated.source,
        });
        if (isValidUuid(ctx.userId)) {
          await syncRecordToSupabase(
            'ai_pregenerated_queue',
            {
              cache_key: cacheKey,
              user_id: ctx.userId,
              trigger_type: trigger,
              title: generated.title,
              body: generated.body,
              angry_phrase: generated.angryPhrase ?? null,
              source: generated.source,
              created_at: new Date().toISOString(),
            },
            'cache_key'
          ).catch(() => {});
        }
        return generated;
      })().finally(() => {
        inFlightAiGenerations.delete(cacheKey);
      });
      inFlightAiGenerations.set(cacheKey, pending);
    }
    return pending;
  }

  // Worker Cadenciado: pré-gera mensagens da IA fora do horário de pico (máx. 2 usuários por ciclo de 2 min)
  const runAiPreGenerationBatch = async () => {
    if (isPreGenRunning || !isGeminiCareConfigured()) return;
    isPreGenRunning = true;
    try {
      const now = new Date();
      const subs = getAllPushSubscriptionsForScheduler();
      const tzByUser = new Map<string, number>();
      for (const s of subs) {
        if (!tzByUser.has(s.userId)) tzByUser.set(s.userId, s.timezoneOffsetMinutes);
      }
      const onlineUserIds = new Set<string>();
      for (const client of wss.clients) {
        const hb = client as HeartbeatWebSocket;
        if (hb.readyState === WebSocket.OPEN && hb.userId) {
          onlineUserIds.add(hb.userId);
        }
      }

      const allUsers = getAllUsersForCareScheduler();
      let generatedCount = 0;
      const MAX_PER_BATCH = 2;

      for (const u of allUsers) {
        if (generatedCount >= MAX_PER_BATCH) break;
        if (u.userId === 'seed-demo' || u.userId.startsWith('seed-')) continue;
        const isReachable = tzByUser.has(u.userId) || onlineUserIds.has(u.userId);
        if (!isReachable) continue;

        const careProfile = normalizeCareProfile(u.preferences.careProfile);
        if (!careProfile.aiNudgesEnabled) continue;

        const tz = tzByUser.get(u.userId) ?? 180;
        const { isoDate, hhmm, dayOfWeek: localDayOfWeek } = computeLocalTimeAtOffset(now, tz);

        // 1) Pré-gera lembrete matinal diário
        if (u.preferences.reminderEnabled && tzByUser.has(u.userId)) {
          const dailyKey = `pregen:daily:${u.userId}:${isoDate}`;
          if (!(await getOrFetchCachedAiMessage(dailyKey))) {
            const ctx = buildUserAiCareContext(u.userId, tz);
            if (ctx) {
              await resolvePreGeneratedOrFallback(dailyKey, ctx, 'scheduled_reminder');
              generatedCount += 1;
              if (generatedCount >= MAX_PER_BATCH) break;
            }
          }
        }

        // 2) Pré-gera alarmes ativos do dia
        for (const alarm of careProfile.alarms) {
          if (generatedCount >= MAX_PER_BATCH) break;
          if (!alarm.enabled || !alarm.daysOfWeek.includes(localDayOfWeek)) continue;
          const alarmCacheKey = `pregen:alarm:${u.userId}:${alarm.id}:${isoDate}`;
          if (!(await getOrFetchCachedAiMessage(alarmCacheKey))) {
            const ctx = buildUserAiCareContext(u.userId, tz, alarm.id);
            if (ctx) {
              await resolvePreGeneratedOrFallback(alarmCacheKey, ctx, 'alarm');
              generatedCount += 1;
            }
          }
        }
        if (generatedCount >= MAX_PER_BATCH) break;

        // 3) Pré-gera data especial / aniversário ou próximo check-in espontâneo / ausência
        const ctx = buildUserAiCareContext(u.userId, tz);
        if (!ctx) continue;
        const detected = detectContextualEvents(ctx);
        if (detected.hasBirthday || detected.isFriday13) {
          const specialKey = `pregen:special:${u.userId}:${isoDate}`;
          if (!(await getOrFetchCachedAiMessage(specialKey))) {
            await resolvePreGeneratedOrFallback(specialKey, ctx, 'birthday_or_seasonal');
            generatedCount += 1;
            continue;
          }
        }

        if (isWithinQuietHours(hhmm, careProfile.quietHoursStart, careProfile.quietHoursEnd)) {
          continue;
        }

        const cooldownHours =
          careProfile.aiCheckInFrequency === 'ativo'
            ? 3
            : careProfile.aiCheckInFrequency === 'suave'
              ? 8
              : 5;
        const slot = Math.floor(Number(hhmm.slice(0, 2)) / cooldownHours);
        const isAbsence = ctx.hoursSinceLastActive >= 18;
        const trigger: CareNotificationTrigger = isAbsence ? 'absence_rescue' : 'spontaneous_care';
        const slotKey = isAbsence
          ? `pregen:absence:${u.userId}:${isoDate}:${slot}`
          : `pregen:spontaneous:${u.userId}:${isoDate}:${slot}`;
        if (!(await getOrFetchCachedAiMessage(slotKey))) {
          await resolvePreGeneratedOrFallback(slotKey, ctx, trigger);
          generatedCount += 1;
        }
      }
    } catch (err) {
      console.warn('[AI PreGen Batch] Erro:', err instanceof Error ? err.message : String(err));
    } finally {
      isPreGenRunning = false;
    }
  };

  try {
    pruneOldCareNotificationLogs(30);
    pruneOldPregeneratedAiMessages(4);
  } catch {
    // ignore initial prune errors
  }

  const hydratedForSchedulerSet = new Set<string>();
  async function ensureUserHydratedForScheduler(userId: string): Promise<void> {
    if (!isSupabaseConfigured() || !isValidUuid(userId) || hydratedForSchedulerSet.has(userId)) {
      return;
    }
    hydratedForSchedulerSet.add(userId);
    const counts = db
      .prepare(
        `SELECT
          (SELECT COUNT(*) FROM morning_tasks WHERE user_id = ?) AS tasks_count,
          (SELECT COUNT(*) FROM daily_logs WHERE user_id = ?) AS logs_count`
      )
      .get(userId, userId) as { tasks_count?: number; logs_count?: number } | undefined;
    if ((counts?.tasks_count ?? 0) === 0 && (counts?.logs_count ?? 0) === 0) {
      const hydrated = await hydrateUserFromSupabaseById(userId);
      if (hydrated) {
        upsertHydratedUserFromSupabase(hydrated);
      }
    }
  }

  async function hasCareSentLocalOrRemote(
    userId: string,
    eventKey: string,
    withinMinutes: number
  ): Promise<boolean> {
    if (hasCareNotificationSentRecently(userId, eventKey, withinMinutes)) return true;
    if (!isSupabaseConfigured()) return false;
    return hasCareNotificationInSupabase(userId, eventKey, withinMinutes);
  }

  const runTick = async () => {
    if (isSchedulerTickRunning) return;
    isSchedulerTickRunning = true;
    try {
      const subs = getAllPushSubscriptionsForScheduler();
      const subsByUser = new Map<string, typeof subs>();
      for (const s of subs) {
        const list = subsByUser.get(s.userId) || [];
        list.push(s);
        subsByUser.set(s.userId, list);
      }

      const now = new Date();
      // 1) Scheduled Daily Reminder (100% POR USUÁRIO — gera 1 única vez e replica igualmente para todos os dispositivos do usuário)
      for (const [targetUserId, userSubs] of subsByUser.entries()) {
        try {
          if (userSubs.length === 0) continue;
          await ensureUserHydratedForScheduler(targetUserId);
          const primarySub = userSubs[0];
          const { hhmm, isoDate } = computeLocalTimeAtOffset(now, primarySub.timezoneOffsetMinutes);

          const logRow = db
            .prepare(
              'SELECT completed_task_ids_json, nma_score, routine_completed FROM daily_logs WHERE user_id = ? AND log_date = ?'
            )
            .get(targetUserId, isoDate) as
            | { completed_task_ids_json: string; nma_score: number; routine_completed: number }
            | undefined;

          const routineCompleted = Boolean(logRow?.routine_completed);
          // Filtra apenas dispositivos do usuário que ainda não receberam hoje
          const dueSubs = userSubs.filter((sub) =>
            shouldFireScheduledReminder({
              reminderEnabled: sub.preferences.reminderEnabled,
              reminderTime: sub.preferences.reminderTime || '05:35',
              currentTimeHHMM: hhmm,
              todayIso: isoDate,
              lastFiredDate: sub.lastSentDate,
              routineCompleted,
            })
          );
          if (dueSubs.length === 0) continue;

          const dailyEventKey = `daily-reminder:${isoDate}`;
          const alreadyLoggedLocal = hasCareNotificationSentRecently(targetUserId, dailyEventKey, 18 * 60);
          const alreadyLoggedRemote =
            !alreadyLoggedLocal && isSupabaseConfigured()
              ? await hasCareNotificationInSupabase(targetUserId, dailyEventKey, 18 * 60)
              : false;

          const aiCtx = buildUserAiCareContext(targetUserId, primarySub.timezoneOffsetMinutes);
          let headline = 'Ruptura — Hora do seu Ritual Matinal';
          let enrichedBody = 'Seu Protocolo de Ativação está pronto para acolher seu dia.';

          if (aiCtx && aiCtx.careProfile.aiNudgesEnabled) {
            const aiMsg = await resolvePreGeneratedOrFallback(
              `pregen:daily:${targetUserId}:${isoDate}`,
              aiCtx,
              'scheduled_reminder'
            );
            headline = aiMsg.title;
            enrichedBody = aiMsg.body;
            if (!alreadyLoggedLocal && !alreadyLoggedRemote) {
              recordCareLogAndSync({
                userId: targetUserId,
                triggerType: 'scheduled_reminder',
                eventKey: dailyEventKey,
                title: headline,
                body: enrichedBody,
                source: aiMsg.source,
              });
            }
          } else {
            const rawTaskRows = db
              .prepare(
                'SELECT id, title, days_of_week_json, routine_scope, is_default_book_task FROM morning_tasks WHERE user_id = ? AND active = 1 ORDER BY sort_order ASC'
              )
              .all(targetUserId) as Array<{
              id: string;
              title: string;
              days_of_week_json: string;
              routine_scope?: string;
              is_default_book_task?: number;
            }>;
            const activeTasks = getScheduledActiveTasksForDate(
              rawTaskRows.map((r) => ({
                id: r.id,
                title: r.title,
                active: true,
                daysOfWeek: safeJsonParse<number[]>(r.days_of_week_json, [0, 1, 2, 3, 4, 5, 6]),
                routineScope: r.routine_scope === 'daily' ? 'daily' : 'morning',
                isDefaultBookTask: Boolean(r.is_default_book_task),
              })),
              isoDate,
              'morning'
            );
            const completedIds = new Set<string>(
              safeJsonParse<string[]>(logRow?.completed_task_ids_json || '[]', [])
            );
            const completedCount = activeTasks.filter((t) => completedIds.has(t.id)).length;
            const nextPending = activeTasks.find((t) => !completedIds.has(t.id));
            const msg = evaluateContextualReminder({
              userName: primarySub.fullName,
              completedCount,
              totalCount: activeTasks.length,
              nmaScore: Number(logRow?.nma_score ?? 1),
              streak: primarySub.streak,
              nextPendingTitle: nextPending?.title,
            });
            headline = msg.headline;
            enrichedBody = msg.body;
          }

          const pushJson = JSON.stringify({
            title: headline,
            body: enrichedBody,
            url: '/',
            tag: `ruptura-daily-${isoDate}`,
            soundPreset: aiCtx?.careProfile.notificationSound || 'brisa_suave',
          });

          for (const sub of dueSubs) {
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

            if (vapidReady) {
              try {
                await webpush.sendNotification(
                  {
                    endpoint: sub.endpoint,
                    keys: { p256dh: sub.p256dh, auth: sub.auth },
                  },
                  pushJson,
                  { timeout: 8000 }
                );
              } catch (err: unknown) {
                const statusCode = (err as { statusCode?: number })?.statusCode;
                if (statusCode === 404 || statusCode === 410) {
                  deletePushSubscriptionByEndpoint(sub.endpoint);
                  void deleteRecordFromSupabase('push_subscriptions', { endpoint: sub.endpoint });
                }
              }
            }
          }
        } catch (subErr) {
          console.warn(
            '[Scheduler] Daily reminder error for user:',
            targetUserId,
            subErr instanceof Error ? subErr.message : String(subErr)
          );
        }
      }

      // 2) Smart Alarms + Invisible Gemini Care Engine (Seasonal, Birthdays, Absence Rescue & Spontaneous Check-ins)
      const onlineUserIds = new Set<string>();
      for (const client of wss.clients) {
        const hb = client as HeartbeatWebSocket;
        if (hb.readyState === WebSocket.OPEN && hb.userId) {
          onlineUserIds.add(hb.userId);
        }
      }

      const allUsers = getAllUsersForCareScheduler();
      for (const u of allUsers) {
        try {
          const userSubs = subsByUser.get(u.userId) || [];
      const isOnline = onlineUserIds.has(u.userId);
      if (userSubs.length === 0 && !isOnline) continue;

      const tz = userSubs[0]?.timezoneOffsetMinutes ?? 180;
      const careProfile = normalizeCareProfile(u.preferences.careProfile);
      const { hhmm, isoDate } = computeLocalTimeAtOffset(now, tz);
      const prevMinute = computeLocalTimeAtOffset(new Date(now.getTime() - 60_000), tz);
      const localDayOfWeek = new Date(now.getTime() - tz * 60_000).getUTCDay();

      // 2A) Configured Phone-Style Smart Alarms + Pre-Alarm Daily Message (5 min before wake alarm)
      for (const alarm of careProfile.alarms) {
        if (!alarm.enabled) continue;

        // Send Daily Personalized Message 5 minutes BEFORE the alarm rings (supports 00:00..00:04 midnight wrap-around)
        if (careProfile.aiNudgesEnabled && (alarm.category === 'wake' || alarm.category === 'routine')) {
          const [aH, aM] = alarm.time.split(':').map(Number);
          if (Number.isFinite(aH) && Number.isFinite(aM)) {
            const alarmTotalMins = aH * 60 + aM;
            const wrapsMidnight = alarmTotalMins < 5;
            const targetAlarmDayOfWeek = wrapsMidnight ? (localDayOfWeek + 1) % 7 : localDayOfWeek;
            if (alarm.daysOfWeek.includes(targetAlarmDayOfWeek)) {
              const preTotalMins = (alarmTotalMins - 5 + 1440) % 1440;
              const preHH = String(Math.floor(preTotalMins / 60)).padStart(2, '0');
              const preMM = String(preTotalMins % 60).padStart(2, '0');
              const preHHMM = `${preHH}:${preMM}`;
              if (hhmm === preHHMM || prevMinute.hhmm === preHHMM) {
                const targetAlarmIsoDate = wrapsMidnight
                  ? computeLocalTimeAtOffset(new Date(now.getTime() + 86_400_000), tz).isoDate
                  : isoDate;
                const preKey = `pre-alarm-msg:${targetAlarmIsoDate}`;
                if (!(await hasCareSentLocalOrRemote(u.userId, preKey, 18 * 60))) {
                  await ensureUserHydratedForScheduler(u.userId);
                  const preCtx = buildUserAiCareContext(u.userId, tz, alarm.id);
                  if (preCtx) {
                    preCtx.localIsoDate = targetAlarmIsoDate;
                    const preMsg = await resolvePreGeneratedOrFallback(
                      `pregen:prealarm:${u.userId}:${targetAlarmIsoDate}`,
                      preCtx,
                      'pre_alarm_morning'
                    );
                    recordCareLogAndSync({
                      userId: u.userId,
                      triggerType: 'pre_alarm_morning',
                      eventKey: preKey,
                      title: preMsg.title,
                      body: preMsg.body,
                      source: preMsg.source,
                    });
                    await notifyUserInAppAndPush({
                      targetUserId: u.userId,
                      title: preMsg.title,
                      body: preMsg.body,
                      category: 'care',
                      tag: `ruptura-prealarm-${targetAlarmIsoDate}`,
                      soundPreset: careProfile.notificationSound,
                    });
                  }
                }
              }
            }
          }
        }

        const matchedCurrentMinute = alarm.daysOfWeek.includes(localDayOfWeek) && alarm.time === hhmm;
        const matchedPrevMinute =
          alarm.daysOfWeek.includes(prevMinute.dayOfWeek) && alarm.time === prevMinute.hhmm;
        if (!matchedCurrentMinute && !matchedPrevMinute) continue;

        const effectiveIsoDate = matchedCurrentMinute ? isoDate : prevMinute.isoDate;
        const alarmEventKey = `alarm:${alarm.id}:${effectiveIsoDate}:${alarm.time}`;
        if (await hasCareSentLocalOrRemote(u.userId, alarmEventKey, 5)) continue;

        await ensureUserHydratedForScheduler(u.userId);
        const ctx = buildUserAiCareContext(u.userId, tz, alarm.id);
        if (!ctx) continue;

        const aiAlarm = careProfile.aiNudgesEnabled
          ? await resolvePreGeneratedOrFallback(
              `pregen:alarm:${u.userId}:${alarm.id}:${isoDate}`,
              ctx,
              'alarm'
            )
          : {
              title: `⏰ ${alarm.label}`,
              body: alarm.angryPhrase,
              angryPhrase: alarm.angryPhrase,
              source: 'fallback' as const,
            };

        recordCareLogAndSync({
          userId: u.userId,
          triggerType: 'alarm',
          eventKey: alarmEventKey,
          title: aiAlarm.title,
          body: aiAlarm.body,
          source: aiAlarm.source,
        });

        await notifyUserInAppAndPush({
          targetUserId: u.userId,
          title: aiAlarm.title,
          body: aiAlarm.body,
          category: 'care',
          tag: `ruptura-alarm-${alarm.id}-${isoDate}`,
          alarmId: alarm.id,
          angryPhrase: aiAlarm.angryPhrase || alarm.angryPhrase,
          soundPreset: alarm.sound,
        });
      }

      // 2B) Invisible AI Emotional Support (outside fixed schedules)
      if (!careProfile.aiNudgesEnabled) continue;
      if (isWithinQuietHours(hhmm, careProfile.quietHoursStart, careProfile.quietHoursEnd)) continue;

      const ctx = buildUserAiCareContext(u.userId, tz);
      if (!ctx) continue;

      // Special Birthday or Seasonal Date (once per day)
      const detected = detectContextualEvents(ctx);
      if (detected.hasBirthday || detected.isFriday13) {
        const specialKey = `special:${isoDate}`;
        if (!(await hasCareSentLocalOrRemote(u.userId, specialKey, 24 * 60))) {
          const specialMsg = await resolvePreGeneratedOrFallback(
            `pregen:special:${u.userId}:${isoDate}`,
            ctx,
            'birthday_or_seasonal'
          );
          recordCareLogAndSync({
            userId: u.userId,
            triggerType: 'birthday_or_seasonal',
            eventKey: specialKey,
            title: specialMsg.title,
            body: specialMsg.body,
            source: specialMsg.source,
          });
          await notifyUserInAppAndPush({
            targetUserId: u.userId,
            title: specialMsg.title,
            body: specialMsg.body,
            category: 'care',
            tag: `ruptura-special-${isoDate}`,
            soundPreset: careProfile.notificationSound,
          });
          continue;
        }
      }

      // Cooldown between spontaneous / absence AI nudges
      const cooldownHours =
        careProfile.aiCheckInFrequency === 'ativo'
          ? 3
          : careProfile.aiCheckInFrequency === 'suave'
            ? 8
            : 5;
      const lastAiIso = getLastCareNotificationIso(u.userId, [
        'spontaneous_care',
        'absence_rescue',
        'birthday_or_seasonal',
      ]);
      const hoursSinceLastAi = lastAiIso
        ? (Date.now() - new Date(lastAiIso).getTime()) / 3_600_000
        : 999;

      if (hoursSinceLastAi < cooldownHours) continue;

      // Absence Rescue if user disappeared for >= 18h (uses pre-generated queue)
      if (ctx.hoursSinceLastActive >= 18) {
        const rescueSlot = Math.floor(Number(hhmm.slice(0, 2)) / cooldownHours);
        const rescueKey = `absence:${isoDate}:${Math.floor(ctx.hoursSinceLastActive / 12)}`;
        if (!(await hasCareSentLocalOrRemote(u.userId, rescueKey, cooldownHours * 60))) {
          const rescueMsg = await resolvePreGeneratedOrFallback(
            `pregen:absence:${u.userId}:${isoDate}:${rescueSlot}`,
            ctx,
            'absence_rescue'
          );
          recordCareLogAndSync({
            userId: u.userId,
            triggerType: 'absence_rescue',
            eventKey: rescueKey,
            title: rescueMsg.title,
            body: rescueMsg.body,
            source: rescueMsg.source,
          });
          await notifyUserInAppAndPush({
            targetUserId: u.userId,
            title: rescueMsg.title,
            body: rescueMsg.body,
            category: 'care',
            tag: `ruptura-rescue-${isoDate}`,
            soundPreset: careProfile.notificationSound,
          });
        }
        continue;
      }

      // Spontaneous Care Check-in (gentle AI nudge outside configured hours — uses pre-generated message)
      const spontSlot = Math.floor(Number(hhmm.slice(0, 2)) / cooldownHours);
      const spontaneousKey = `spontaneous:${isoDate}:${spontSlot}`;
      if (!(await hasCareSentLocalOrRemote(u.userId, spontaneousKey, cooldownHours * 60))) {
        const careMsg = await resolvePreGeneratedOrFallback(
          `pregen:spontaneous:${u.userId}:${isoDate}:${spontSlot}`,
          ctx,
          'spontaneous_care'
        );
        recordCareLogAndSync({
          userId: u.userId,
          triggerType: 'spontaneous_care',
          eventKey: spontaneousKey,
          title: careMsg.title,
          body: careMsg.body,
          source: careMsg.source,
        });
        await notifyUserInAppAndPush({
          targetUserId: u.userId,
          title: careMsg.title,
          body: careMsg.body,
          category: 'care',
          tag: `ruptura-care-${isoDate}`,
          soundPreset: careProfile.notificationSound,
        });
      }
        } catch (userErr) {
          console.warn('[Scheduler] Care tick error for user:', u.userId, userErr instanceof Error ? userErr.message : String(userErr));
        }
      }
    } finally {
      isSchedulerTickRunning = false;
    }
  };

  const timer = setInterval(() => {
    void runTick();
  }, 25_000);
  timer.unref?.();

  // Pré-geração cadenciada da IA a cada 2 minutos (máx. 2 chamadas/ciclo = ~1 RPM, zero pico em disparos simultâneos)
  const initialPreGen = setTimeout(() => {
    void runAiPreGenerationBatch();
  }, 20_000);
  initialPreGen.unref?.();
  const preGenTimer = setInterval(() => {
    void runAiPreGenerationBatch();
  }, 2 * 60_000);
  preGenTimer.unref?.();

  // Prune old AI care logs once every 24h to keep SQLite & Supabase compact
  const pruneTimer = setInterval(() => {
    try {
      pruneOldCareNotificationLogs(30);
      pruneOldPregeneratedAiMessages(4);
      void pruneOperationalLogsInSupabase(30);
    } catch {
      // ignore
    }
  }, 24 * 60 * 60_000);
  pruneTimer.unref?.();

  const externalBase = (process.env.RENDER_EXTERNAL_URL || process.env.APP_URL || '').trim();
  if (externalBase.startsWith('https://')) {
    const keepAliveTimer = setInterval(() => {
      fetch(`${externalBase.replace(/\/$/, '')}/api/cron/keep-alive`).catch(() => {});
    }, 9 * 60_000);
    keepAliveTimer.unref?.();
  }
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

    let pendingRealtimeSyncTimer: ReturnType<typeof setTimeout> | null = null;
    let pendingRealtimeResolvers: Array<() => void> = [];
    const scheduleDebouncedCommunitySync = (): Promise<void> =>
      new Promise((resolve) => {
        pendingRealtimeResolvers.push(resolve);
        if (pendingRealtimeSyncTimer) {
          clearTimeout(pendingRealtimeSyncTimer);
        }
        pendingRealtimeSyncTimer = setTimeout(() => {
          pendingRealtimeSyncTimer = null;
          const waiters = pendingRealtimeResolvers;
          pendingRealtimeResolvers = [];
          void syncCommunityFromSupabase(true).finally(() => {
            for (const done of waiters) done();
          });
        }, 1200);
        pendingRealtimeSyncTimer.unref?.();
      });

    subscribeToSupabaseCommunityRealtime((change) => {
      void (async () => {
        try {
          if (privateTables.has(change.table)) {
            const targetUserId = String(change.newRow?.user_id || change.oldRow?.user_id || '');
            if (isValidUuid(targetUserId)) {
              const lastWrite = recentLocalWriteByUser.get(targetUserId) ?? 0;
              if (Date.now() - lastWrite < 3000) {
                return; // Ignora echo da própria escrita local recente (evita sobrescrita em cliques rápidos)
              }
              const hydrated = await hydrateUserFromSupabaseById(targetUserId);
              if (hydrated) {
                upsertHydratedUserFromSupabase(hydrated);
              }
              broadcastToUser(targetUserId, { type: 'workspace:sync', table: change.table });
            }
            return;
          }

          await scheduleDebouncedCommunitySync();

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
              const lastWrite = recentLocalWriteByUser.get(targetUserId) ?? 0;
              if (Date.now() - lastWrite >= 3000) {
                broadcastToUser(targetUserId, { type: 'workspace:sync', table: 'profiles' });
              }
            }
            broadcastWs({ type: 'leaderboard:update', leaderboard: getLeaderboard(12) });
          } else if (change.table === 'user_feedbacks') {
            const targetUserId = String(change.newRow?.user_id || change.oldRow?.user_id || '');
            if (isValidUuid(targetUserId)) {
              broadcastToUser(targetUserId, { type: 'workspace:sync', table: 'user_feedbacks' });
            }
          } else if (change.table === 'app_releases') {
            const activeRelease = getActiveValidatedRelease();
            if (activeRelease) {
              broadcastWs({ type: 'app:update-available', release: activeRelease });
            }
          } else if (change.table === 'group_messages') {
            const groupId = String(change.newRow?.group_id || change.oldRow?.group_id || '');
            broadcastGroupUpdate(groupId || undefined);
          } else if (change.table === 'morning_pacts') {
            const creatorId = String(change.newRow?.creator_id || change.oldRow?.creator_id || '');
            const partnerId = String(change.newRow?.partner_id || change.oldRow?.partner_id || '');
            if (isValidUuid(creatorId)) broadcastToUser(creatorId, { type: 'pact:updated' });
            if (isValidUuid(partnerId)) broadcastToUser(partnerId, { type: 'pact:updated' });
          } else if (change.table === 'weekly_league_members') {
            const memberId = String(change.newRow?.user_id || change.oldRow?.user_id || '');
            if (isValidUuid(memberId)) {
              const notifyIds = new Set<string>([memberId, ...getLeagueBucketPeerUserIds(memberId)]);
              for (const uid of notifyIds) {
                if (isValidUuid(uid)) broadcastToUser(uid, { type: 'pact:updated' });
              }
            }
          } else {
            broadcastWs({ type: 'group:updated' });
          }
        } catch (err) {
          console.error('[SupabaseRealtime] Erro ao processar evento realtime:', err);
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
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (
            filePath.endsWith('sw.js') ||
            filePath.endsWith('push-sw.js') ||
            filePath.endsWith('index.html')
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          }
        },
      })
    );
    app.get('*', (req, res, next) => {
      if (req.originalUrl.startsWith('/api') || req.originalUrl.startsWith('/ws')) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Global Express error handler so malformed payloads or unexpected async errors never crash the server
  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Erro interno do servidor.';
    console.error('[HTTP Error]', req.method, req.originalUrl, message);
    logSystemEvent({
      level: 'ERROR',
      method: req.method,
      path: req.originalUrl.split('?')[0],
      statusCode: 500,
      message: `Unhandled HTTP error: ${message.slice(0, 180)}`,
      persistRemote: true,
    });
    if (!res.headersSent) {
      res.status(500).json({ error: 'Erro interno temporário. Tente novamente em instantes.' });
    }
  });

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Ruptura server running on http://0.0.0.0:${port}`);
    logSystemEvent({
      level: 'DEPLOY',
      method: 'SERVER',
      path: '/boot',
      statusCode: 200,
      message: `Servidor iniciado (build=${SERVER_BUILD_ID}, supabase=${isSupabaseConfigured() ? 'ON' : 'OFF'}, mem=${Math.round(process.memoryUsage().rss / 1024 / 1024)}MB)`,
      persistRemote: true,
    });
  });
}

process.on('unhandledRejection', (reason) => {
  const msg = reason instanceof Error ? reason.message : String(reason);
  console.error('[Process] Unhandled Rejection:', reason);
  try {
    logSystemEvent({
      level: 'ERROR',
      method: 'PROCESS',
      path: 'unhandledRejection',
      statusCode: 500,
      message: msg.slice(0, 300),
      persistRemote: true,
    });
  } catch {
    // ignore logger failure
  }
});

process.on('uncaughtException', (err) => {
  console.error('[Process] Uncaught Exception:', err);
  try {
    logSystemEvent({
      level: 'ERROR',
      method: 'PROCESS',
      path: 'uncaughtException',
      statusCode: 500,
      message: (err?.message || String(err)).slice(0, 300),
      meta: { stack: err?.stack?.slice(0, 800) },
      persistRemote: true,
    });
  } catch {
    // ignore logger failure
  }
});

void startServer();
