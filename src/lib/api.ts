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
  MorningTask,
  PublicProfileData,
  SocialConnection,
  UserFeedbackItem,
  UserProfile,
  ValidatedReleaseInfo,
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
