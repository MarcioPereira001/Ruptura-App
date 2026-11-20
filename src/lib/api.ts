import { createClient, type SupabaseClient } from '@supabase/supabase-js';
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

function normalizeSupabaseUrl(raw?: string): string | null {
  if (!raw) return null;
  try {
    return new URL(raw.trim()).origin;
  } catch {
    return null;
  }
}

let browserSupabase: SupabaseClient | null = null;
export function getBrowserSupabase(): SupabaseClient | null {
  const url = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL);
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  if (!browserSupabase) {
    browserSupabase = createClient(url, key);
  }
  return browserSupabase;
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

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Erro na requisição (${res.status}).`);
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

export function getStoredAdminToken(): string | null {
  try {
    return window.localStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAdminToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function adminFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredAdminToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('x-admin-token', token);
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Erro administrativo (${res.status}).`);
  }
  return data;
}
