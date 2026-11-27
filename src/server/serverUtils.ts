const UUID_V1_TO_V5_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_V1_TO_V5_REGEX.test(value.trim());
}

export function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw.trim()) return fallback;
  try {
    const parsed = JSON.parse(raw) as T;
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch {
    return fallback;
  }
}

const ALLOWED_PUSH_HOST_EXACT = new Set([
  'fcm.googleapis.com',
  'android.googleapis.com',
  'updates.push.services.mozilla.com',
  'push.services.mozilla.com',
  'web.push.apple.com',
]);

const ALLOWED_PUSH_HOST_SUFFIXES = [
  '.push.apple.com',
  '.notify.windows.com',
  '.push.samsungosp.com',
  '.push.services.mozilla.com',
];

export function isAllowedPushEndpoint(rawEndpoint: string): boolean {
  if (!rawEndpoint || typeof rawEndpoint !== 'string' || rawEndpoint.length > 2048) {
    return false;
  }
  let parsed: URL;
  try {
    parsed = new URL(rawEndpoint.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.includes(':') || // blocks IPv6 literals ([::1], [fc00::], [::ffff:127.0.0.1])
    /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || // blocks raw IPv4 literals
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return false;
  }
  if (ALLOWED_PUSH_HOST_EXACT.has(host)) {
    return true;
  }
  return ALLOWED_PUSH_HOST_SUFFIXES.some(
    (suffix) => host.endsWith(suffix) && host.length > suffix.length
  );
}

export function computeRetryDelayMs(
  attempt: number,
  baseMs = 2000,
  maxMs = 30000
): number {
  const safeAttempt = Math.max(0, Math.floor(attempt));
  return Math.min(maxMs, baseMs * Math.pow(2, safeAttempt));
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimiter {
  check(key: string, now?: number): RateLimitResult;
  reset(key?: string): void;
  size(): number;
}

export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  maxEntries?: number;
}): RateLimiter {
  const windowMs = Math.max(1000, options.windowMs);
  const maxRequests = Math.max(1, options.maxRequests);
  const maxEntries = Math.max(100, options.maxEntries ?? 5000);
  const buckets = new Map<string, { count: number; resetAt: number }>();

  function pruneExpired(now: number): void {
    if (buckets.size <= maxEntries) return;
    for (const [k, entry] of buckets.entries()) {
      if (entry.resetAt <= now) {
        buckets.delete(k);
      }
    }
    if (buckets.size > maxEntries) {
      const oldestKey = buckets.keys().next().value;
      if (oldestKey !== undefined) {
        buckets.delete(oldestKey);
      }
    }
  }

  return {
    check(key: string, now = Date.now()): RateLimitResult {
      const current = buckets.get(key);
      if (!current || current.resetAt <= now) {
        pruneExpired(now);
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return {
          allowed: true,
          remaining: Math.max(0, maxRequests - 1),
          retryAfterSeconds: 0,
        };
      }

      if (current.count >= maxRequests) {
        const retryAfterSeconds = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds,
        };
      }

      current.count += 1;
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - current.count),
        retryAfterSeconds: 0,
      };
    },
    reset(key?: string): void {
      if (key) {
        buckets.delete(key);
      } else {
        buckets.clear();
      }
    },
    size(): number {
      return buckets.size;
    },
  };
}

export function buildDailyLogSupabasePayload(params: {
  userId: string;
  logDate: string;
  completedTaskIds: string[];
  wakeStepsCompleted: number[];
  nmaScore: number;
  minutesFocused: number;
  pagesReadToday: number;
  routineCompleted: boolean;
  updatedAt?: string;
}): {
  user_id: string;
  log_date: string;
  completed_task_ids: string[];
  wake_steps_completed: number[];
  nma_score: number;
  minutes_focused: number;
  pages_read_today: number;
  routine_completed: boolean;
  updated_at: string;
} {
  return {
    user_id: params.userId,
    log_date: params.logDate,
    completed_task_ids: params.completedTaskIds,
    wake_steps_completed: params.wakeStepsCompleted,
    nma_score: Math.min(6, Math.max(1, Math.round(params.nmaScore))),
    minutes_focused: Math.max(0, Math.round(params.minutesFocused)),
    pages_read_today: Math.max(0, Math.round(params.pagesReadToday)),
    routine_completed: Boolean(params.routineCompleted),
    updated_at: params.updatedAt ?? new Date().toISOString(),
  };
}

export function hasNonUuidKeys(
  payload: Record<string, unknown>,
  requiredUuidKeys: string[],
  optionalUuidKeys: string[] = []
): boolean {
  for (const key of requiredUuidKeys) {
    if (key in payload && !isValidUuid(payload[key])) {
      return true;
    }
  }
  for (const key of optionalUuidKeys) {
    const val = payload[key];
    if (val !== undefined && val !== null && val !== '' && !isValidUuid(val)) {
      return true;
    }
  }
  return false;
}

export function computeLocalTimeAtOffset(
  now: Date,
  timezoneOffsetMinutes: number
): { hhmm: string; isoDate: string; dayOfWeek: number } {
  const safeOffset = Number.isFinite(timezoneOffsetMinutes)
    ? Math.max(-840, Math.min(840, Math.round(timezoneOffsetMinutes)))
    : 180;
  // JS getTimezoneOffset() is (UTC - local) in minutes, so local = UTC - offset
  const localMs = now.getTime() - safeOffset * 60_000;
  const local = new Date(localMs);
  const yyyy = local.getUTCFullYear();
  const mm = String(local.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(local.getUTCDate()).padStart(2, '0');
  const hh = String(local.getUTCHours()).padStart(2, '0');
  const min = String(local.getUTCMinutes()).padStart(2, '0');
  return {
    hhmm: `${hh}:${min}`,
    isoDate: `${yyyy}-${mm}-${dd}`,
    dayOfWeek: local.getUTCDay(),
  };
}
