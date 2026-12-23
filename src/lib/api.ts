import type {
  AccountabilityGroup,
  AchievementMedal,
  AffirmationItem,
  CommunityChallenge,
  ContactInputItem,
  ContactMatchResponse,
  DailyLog,
  FeedbackCategory,
  FeedPost,
  GoalLevel10,
  GroupBoardData,
  GroupMessage,
  GroupMessageType,
  JournalEntry,
  MorningPactItem,
  MorningTask,
  PublicProfileData,
  SocialConnection,
  UserFeedbackItem,
  UserProfile,
  ValidatedReleaseInfo,
  WeeklyLeagueBoard,
} from '../types/miracle';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const TOKEN_STORAGE_KEY = 'ruptura_session_token';
const ADMIN_TOKEN_STORAGE_KEY = 'ruptura_admin_session_token';

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export interface LeaderboardEntry {
  id: string;
  fullName: string;
  username: string;
  xp: number;
  level: number;
  streak: number;
  totalCompletedDays: number;
  avatar: UserProfile['avatar'];
}

export interface WorkspacePayload {
  user: UserProfile;
  tasks: MorningTask[];
  goals: GoalLevel10[];
  affirmations: AffirmationItem[];
  logs: DailyLog[];
  journals: JournalEntry[];
  medals: AchievementMedal[];
  communityFeed: FeedPost[];
  communityFeedHasMore?: boolean;
  leaderboard: LeaderboardEntry[];
  groups: AccountabilityGroup[];
  socialConnections?: SocialConnection[];
  challenges?: CommunityChallenge[];
  myFeedbacks?: UserFeedbackItem[];
  validatedRelease?: ValidatedReleaseInfo | null;
  currentBuildId?: string;
  onlineCount?: number;
  newlyUnlockedMedals?: string[];
}

import { isNativePlatformApp } from './nativeAlarmBridge';
import { reportClientTelemetry } from './clientTelemetry';

const DEFAULT_NATIVE_API_ORIGIN =
  (typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL) ||
  'https://ruptura-app.onrender.com';

export function resolveApiUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  if (isNativePlatformApp()) {
    const base = DEFAULT_NATIVE_API_ORIGIN.replace(/\/$/, '');
    return `${base}${url.startsWith('/') ? url : `/${url}`}`;
  }
  return url;
}

const DEFAULT_FETCH_TIMEOUT_MS = 25_000;

async function fetchWithTimeout(url: string, options: RequestInit): Promise<Response> {
  const resolvedUrl = resolveApiUrl(url);
  if (options.signal) {
    return fetch(resolvedUrl, options);
  }
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), DEFAULT_FETCH_TIMEOUT_MS);
  try {
    return await fetch(resolvedUrl, { ...options, signal: controller.signal });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (!url.includes('/api/client-error')) {
        reportClientTelemetry({
          level: 'WARN',
          source: 'api.timeout',
          message: `Timeout (${DEFAULT_FETCH_TIMEOUT_MS}ms) em ${url.split('?')[0]}`,
        });
      }
      throw new ApiError('Tempo limite de conexão esgotado. Tente novamente.', 408);
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetchWithTimeout(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    if (res.status >= 500 && !url.includes('/api/client-error')) {
      reportClientTelemetry({
        level: 'ERROR',
        source: 'api.http_5xx',
        message: `HTTP ${res.status} em ${url.split('?')[0]}: ${data.error || 'Erro no servidor'}`,
      });
    }
    throw new ApiError(data.error || `Erro na requisição (${res.status}).`, res.status);
  }
  return data;
}

export async function fetchPublicProfile(userId: string): Promise<PublicProfileData> {
  const data = await apiFetch<{ profile: PublicProfileData }>(`/api/users/${userId}/public`);
  return data.profile;
}

export async function matchContactsByEmail(
  contacts: ContactInputItem[]
): Promise<ContactMatchResponse> {
  return apiFetch<ContactMatchResponse>('/api/social/contacts/match', {
    method: 'POST',
    body: JSON.stringify({ contacts }),
  });
}

export async function fetchHistoryRange(
  start: string,
  end: string
): Promise<{ logs: DailyLog[]; journals: JournalEntry[] }> {
  const params = new URLSearchParams({ start, end });
  return apiFetch<{ logs: DailyLog[]; journals: JournalEntry[] }>(`/api/history/range?${params.toString()}`);
}

export async function fetchMoreCommunityFeed(
  before: string,
  limit = 20
): Promise<{ posts: FeedPost[]; hasMore: boolean }> {
  const params = new URLSearchParams({ before, limit: String(limit) });
  return apiFetch<{ posts: FeedPost[]; hasMore: boolean }>(`/api/community/feed?${params.toString()}`);
}

export async function joinGroupByInviteCode(inviteCode: string): Promise<{
  status: 'already_member' | 'joined';
  groupId: string;
  groups: AccountabilityGroup[];
  medals: AchievementMedal[];
  newlyUnlockedMedals?: string[];
}> {
  return apiFetch('/api/community/groups/join-by-code', {
    method: 'POST',
    body: JSON.stringify({ inviteCode }),
  });
}

export async function fetchGroupBoard(groupId: string): Promise<GroupBoardData> {
  const res = await apiFetch<{ board: GroupBoardData }>(`/api/community/groups/${groupId}/board`);
  return res.board;
}

export async function postGroupMessage(
  groupId: string,
  payload: { content: string; messageType: GroupMessageType }
): Promise<{ message: GroupMessage; board: GroupBoardData | null }> {
  return apiFetch(`/api/community/groups/${groupId}/messages`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function exportAccountData(): Promise<Record<string, unknown>> {
  return apiFetch<Record<string, unknown>>('/api/account/export');
}

export async function deleteAccount(): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>('/api/account', { method: 'DELETE' });
}

export async function submitUserFeedback(payload: {
  category: FeedbackCategory;
  rating: number;
  message: string;
}): Promise<{ feedback: UserFeedbackItem; feedbacks: UserFeedbackItem[] }> {
  return apiFetch<{ feedback: UserFeedbackItem; feedbacks: UserFeedbackItem[] }>('/api/feedback', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

let inMemoryAdminToken: string | null = null;

export function getStoredAdminToken(): string | null {
  return inMemoryAdminToken;
}

export function setStoredAdminToken(token: string | null): void {
  inMemoryAdminToken = token;
  try {
    window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; token?: string }> {
  const res = await apiFetch<{ ok: boolean; token?: string }>('/api/auth/password', {
    method: 'PATCH',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  if (res.token) {
    setStoredToken(res.token);
  }
  return res;
}

export async function searchVisionBoardLibrary(
  query: string,
  category = 'all'
): Promise<{
  items: Array<{
    id: string;
    title: string;
    category: string;
    url: string;
    thumbUrl: string;
    tags: string[];
    source: 'curated' | 'wikimedia' | 'openverse';
  }>;
  total: number;
}> {
  const qs = new URLSearchParams({ q: query, category }).toString();
  return apiFetch(`/api/vision-board/search?${qs}`);
}

export async function fetchDailyVisionPhrase(
  date: string
): Promise<{ phrase: string; source: string; date: string }> {
  return apiFetch(`/api/vision-board/daily-phrase?date=${encodeURIComponent(date)}`);
}

export interface DailyWelcomeMessageResponse {
  message: string;
  themeLabel: string;
  themeEmoji: string;
  selectionReason: string;
  preferenceId: string;
  source: string;
  date: string;
}

export async function fetchDailyWelcomeMessage(
  date: string
): Promise<DailyWelcomeMessageResponse> {
  const tzOffset = new Date().getTimezoneOffset();
  return apiFetch(
    `/api/care/daily-welcome?date=${encodeURIComponent(date)}&tzOffset=${encodeURIComponent(String(tzOffset))}`
  );
}

export async function purchaseGoldShopItem(
  itemId: string
): Promise<{ user: UserProfile; item: { id: string; name: string; priceGold: number } }> {
  return apiFetch('/api/shop/purchase', {
    method: 'POST',
    body: JSON.stringify({ itemId }),
  });
}

export async function claimStreakCalendarReward(cycleDay: number): Promise<{
  user: UserProfile;
  goldGain: number;
  unlockedItem: { id: string; name: string; subtitle: string; badge: string } | null;
  cycleNumber: number;
  cycleDay: number;
}> {
  return apiFetch('/api/rewards/streak-calendar/claim', {
    method: 'POST',
    body: JSON.stringify({ cycleDay }),
  });
}

export async function claimDailyQuest(
  questId: 'morning_steps' | 'mind_checkin' | 'full_protocol',
  date: string
): Promise<{
  user: UserProfile;
  goldGain: number;
  xpGain: number;
  questId: string;
  chestUnlocked: boolean;
}> {
  return apiFetch('/api/quests/daily/claim', {
    method: 'POST',
    body: JSON.stringify({ questId, date }),
  });
}

export async function claimDailyQuestChest(date: string): Promise<{
  user: UserProfile;
  goldGain: number;
  xpGain: number;
}> {
  return apiFetch('/api/quests/daily/claim-chest', {
    method: 'POST',
    body: JSON.stringify({ date }),
  });
}

export async function fetchCurrentLeague(): Promise<WeeklyLeagueBoard> {
  return apiFetch('/api/leagues/current', { cache: 'no-store' });
}

export async function claimLeagueReward(): Promise<{
  user: UserProfile;
  goldGain: number;
  board: WeeklyLeagueBoard;
}> {
  return apiFetch('/api/leagues/claim-reward', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

export async function fetchMorningPacts(date: string): Promise<{ pacts: MorningPactItem[] }> {
  return apiFetch(`/api/pacts?date=${encodeURIComponent(date)}`, { cache: 'no-store' });
}

export async function createMorningPact(date: string): Promise<{
  pactId: string;
  inviteCode: string;
  pacts: MorningPactItem[];
}> {
  return apiFetch('/api/pacts/create', {
    method: 'POST',
    body: JSON.stringify({ date }),
  });
}

export async function joinMorningPact(
  inviteCode: string,
  date: string
): Promise<{
  status: 'joined' | 'already_member';
  pactId: string | null;
  pacts: MorningPactItem[];
}> {
  return apiFetch('/api/pacts/join', {
    method: 'POST',
    body: JSON.stringify({ inviteCode, date }),
  });
}

export async function nudgeMorningPact(
  pactId: string,
  date: string
): Promise<{ ok: boolean; pacts: MorningPactItem[] }> {
  return apiFetch(`/api/pacts/${encodeURIComponent(pactId)}/nudge`, {
    method: 'POST',
    body: JSON.stringify({ date }),
  });
}

export async function claimPactMilestone(
  pactId: string,
  date: string
): Promise<{
  user: UserProfile;
  goldGain: number;
  xpGain: number;
  pacts: MorningPactItem[];
}> {
  return apiFetch(`/api/pacts/${encodeURIComponent(pactId)}/claim-milestone`, {
    method: 'POST',
    body: JSON.stringify({ date }),
  });
}

export async function endMorningPact(
  pactId: string,
  date: string
): Promise<{ ok: boolean; pacts: MorningPactItem[] }> {
  return apiFetch(`/api/pacts/${encodeURIComponent(pactId)}?date=${encodeURIComponent(date)}`, {
    method: 'DELETE',
  });
}

export interface WeeklyAiCoachResponse {
  date: string;
  generatedAt?: string;
  nextRefreshAt?: string;
  summaryHeadline: string;
  insights: string[];
  tomorrowMicroAction: string;
  source: 'gemini' | 'fallback';
  metrics: {
    daysAnalyzed: number;
    completedDays: number;
    consistencyPct: number;
    totalMinutesFocused: number;
    totalPagesRead: number;
    avgMoodWithRoutine: number | null;
    avgMoodWithoutRoutine: number | null;
    roughSleepDays: number;
    bestWeekdayLabel: string | null;
  };
}

export async function fetchWeeklyAiInsights(
  date: string,
  refresh = false
): Promise<WeeklyAiCoachResponse> {
  return apiFetch(
    `/api/ai/weekly-insights?date=${encodeURIComponent(date)}${refresh ? '&refresh=1' : ''}`,
    { cache: 'no-store' }
  );
}

export interface GeneratedAffirmationResponse {
  whatIWant: string;
  whyIWantIt: string;
  whoICommitToBe: string;
  whatICommitToDo: string;
  inspiringQuote: string;
  source: 'gemini' | 'fallback';
}

export async function generateAiAffirmation(payload: {
  goalId?: string;
  goalTitle?: string;
  lifeAreaLabel?: string;
  deepWhy?: string;
  identityCommitment?: string;
}): Promise<GeneratedAffirmationResponse> {
  return apiFetch('/api/ai/generate-affirmation', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function completeQuickOnboarding(payload: {
  primaryFocus: 'energy' | 'focus' | 'peace' | 'discipline';
  wakeUpTargetTime: string;
  avatar?: Partial<UserProfile['avatar']>;
  userNickname?: string;
  userBirthday?: string;
  messagePreferences?: UserProfile['preferences']['careProfile'] extends infer C
    ? C extends { messagePreferences?: infer M }
      ? M
      : string[]
    : string[];
  routineMode?: 'full' | 'six_min';
  createInitialAlarm?: boolean;
}): Promise<{
  user: UserProfile;
  goldGain: number;
  xpGain: number;
}> {
  return apiFetch('/api/onboarding/complete', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function uploadVisionBoardImage(dataUrl: string): Promise<{
  url: string;
  storagePath: string | null;
  storedInCloud: boolean;
}> {
  return apiFetch('/api/vision-board/upload', {
    method: 'POST',
    body: JSON.stringify({ dataUrl }),
  });
}

export async function deleteVisionBoardUpload(storagePath: string): Promise<{
  ok: boolean;
  deleted: number;
}> {
  return apiFetch('/api/vision-board/upload', {
    method: 'DELETE',
    body: JSON.stringify({ storagePath }),
  });
}

export async function requestPasswordRecovery(identifier: string): Promise<{
  ok: boolean;
  message: string;
}> {
  return apiFetch('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ identifier }),
  });
}

export async function confirmPasswordRecovery(payload: {
  accessToken: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{
  ok: boolean;
  token: string;
  workspace: WorkspacePayload;
}> {
  return apiFetch('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function reorderMorningTasks(
  orderedIds: string[]
): Promise<{ tasks: MorningTask[] }> {
  return apiFetch('/api/tasks/reorder', {
    method: 'POST',
    body: JSON.stringify({ orderedIds }),
  });
}

export interface BulkTaskDraftPayload {
  title: string;
  description?: string;
  routineScope: 'morning' | 'daily';
  taskFormat: NonNullable<MorningTask['taskFormat']>;
  durationMinutes: number;
  youtubeUrl?: string;
  saverType?: MorningTask['saverType'];
  lifeArea?: MorningTask['lifeArea'];
  priority?: MorningTask['priority'];
  scheduledTime?: string;
  daysOfWeek?: number[];
  targetMetricLabel?: string;
  targetMetricValue?: number;
  reminderEnabled?: boolean;
  reminderTime?: string;
  createSmartAlarm?: boolean;
  mergeTargetTaskId?: string;
}

export async function createTasksBulk(
  items: BulkTaskDraftPayload[]
): Promise<{
  createdCount: number;
  updatedCount?: number;
  createdAlarmsCount?: number;
  tasks: MorningTask[];
  user?: UserProfile;
}> {
  return apiFetch('/api/tasks/bulk', {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
}

export async function fetchYouTubeMeta(url: string): Promise<{
  videoId: string;
  title: string;
  authorName: string;
  thumbnailUrl: string;
}> {
  return apiFetch(`/api/youtube/meta?url=${encodeURIComponent(url)}`);
}

export async function fetchActiveRelease(): Promise<{
  validatedRelease: ValidatedReleaseInfo | null;
  currentBuildId: string;
}> {
  const res = await fetchWithTimeout('/api/release/active', {
    cache: 'no-store',
    credentials: 'include',
  });
  if (!res.ok) {
    throw new ApiError('Falha ao verificar versão ativa.', res.status);
  }
  return (await res.json()) as {
    validatedRelease: ValidatedReleaseInfo | null;
    currentBuildId: string;
  };
}

export async function adminFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredAdminToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('x-admin-token', token);
  }

  const res = await fetchWithTimeout(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new ApiError(data.error || `Erro administrativo (${res.status}).`, res.status);
  }
  return data;
}
