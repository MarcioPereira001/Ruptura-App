import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDailyLogSupabasePayload,
  computeRetryDelayMs,
  createRateLimiter,
  hasNonUuidKeys,
  isAllowedPushEndpoint,
  isValidUuid,
  safeJsonParse,
} from './serverUtils';

test('isValidUuid accepts RFC 4122 UUIDs and rejects legacy seed IDs', () => {
  assert.equal(isValidUuid('00000000-0000-4000-a000-000000000001'), true);
  assert.equal(isValidUuid('550e8400-e29b-41d4-a716-446655440000'), true);
  assert.equal(isValidUuid('seed-demo'), false);
  assert.equal(isValidUuid('post-camila-33'), false);
  assert.equal(isValidUuid(''), false);
  assert.equal(isValidUuid(null), false);
});

test('hasNonUuidKeys detects non-UUID foreign/primary keys while allowing null optional FKs', () => {
  assert.equal(
    hasNonUuidKeys(
      { id: '550e8400-e29b-41d4-a716-446655440000', user_id: 'seed-demo', goal_id: null },
      ['id', 'user_id'],
      ['goal_id']
    ),
    true
  );
  assert.equal(
    hasNonUuidKeys(
      {
        id: '550e8400-e29b-41d4-a716-446655440000',
        user_id: '550e8400-e29b-41d4-a716-446655440001',
        goal_id: null,
      },
      ['id', 'user_id'],
      ['goal_id']
    ),
    false
  );
});

test('createRateLimiter enforces window limits and resets after expiry', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 3 });
  const t0 = 1_000_000;

  assert.equal(limiter.check('1.2.3.4', t0).allowed, true);
  assert.equal(limiter.check('1.2.3.4', t0 + 1000).remaining, 1);
  assert.equal(limiter.check('1.2.3.4', t0 + 2000).allowed, true);

  const blocked = limiter.check('1.2.3.4', t0 + 3000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSeconds >= 57);

  // Different key stays independent
  assert.equal(limiter.check('5.6.7.8', t0 + 3000).allowed, true);

  // Window expires cleanly
  const afterWindow = limiter.check('1.2.3.4', t0 + 61_000);
  assert.equal(afterWindow.allowed, true);
  assert.equal(afterWindow.remaining, 2);
});

test('computeRetryDelayMs applies bounded exponential backoff', () => {
  assert.equal(computeRetryDelayMs(0, 2000, 30000), 2000);
  assert.equal(computeRetryDelayMs(1, 2000, 30000), 4000);
  assert.equal(computeRetryDelayMs(2, 2000, 30000), 8000);
  assert.equal(computeRetryDelayMs(10, 2000, 30000), 30000);
});

test('buildDailyLogSupabasePayload always outputs complete normalized daily_logs columns', () => {
  const payload = buildDailyLogSupabasePayload({
    userId: '550e8400-e29b-41d4-a716-446655440000',
    logDate: '2026-11-15',
    completedTaskIds: ['t1', 't2'],
    wakeStepsCompleted: [1, 2, 3],
    nmaScore: 4,
    minutesFocused: 35,
    pagesReadToday: 12,
    routineCompleted: false,
    updatedAt: '2026-11-15T06:30:00.000Z',
  });

  assert.deepEqual(payload, {
    user_id: '550e8400-e29b-41d4-a716-446655440000',
    log_date: '2026-11-15',
    completed_task_ids: ['t1', 't2'],
    wake_steps_completed: [1, 2, 3],
    nma_score: 4,
    minutes_focused: 35,
    pages_read_today: 12,
    routine_completed: false,
    updated_at: '2026-11-15T06:30:00.000Z',
  });
});

test('computeLocalTimeAtOffset converts UTC timestamp into user local date and HH:MM', async () => {
  const { computeLocalTimeAtOffset } = await import('./serverUtils');
  // 2026-11-15T08:35:00Z in Sao Paulo (UTC-3 => getTimezoneOffset = +180) is 05:35 on 2026-11-15 (Sunday = 0)
  const br = computeLocalTimeAtOffset(new Date('2026-11-15T08:35:00.000Z'), 180);
  assert.deepEqual(br, { hhmm: '05:35', isoDate: '2026-11-15', dayOfWeek: 0 });

  // Crossing midnight backward (02:10 UTC at UTC-3 = 23:10 previous day, Saturday = 6)
  const prevDay = computeLocalTimeAtOffset(new Date('2026-11-15T02:10:00.000Z'), 180);
  assert.deepEqual(prevDay, { hhmm: '23:10', isoDate: '2026-11-14', dayOfWeek: 6 });
});

test('verifyAdminCredentials and signAdminToken/verifyAdminToken enforce fail-closed root admin security', async () => {
  const { signAdminToken, verifyAdminCredentials, verifyAdminToken } = await import('./auth');
  const prevEmail = process.env.ADMIN_EMAIL;
  const prevPass = process.env.ADMIN_PASSWORD;

  try {
    // Fail-closed when env vars are unset
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASSWORD;
    assert.equal(verifyAdminCredentials('test-admin@example.test', 'TestSecret#999!'), false);

    process.env.ADMIN_EMAIL = 'test-admin@example.test';
    process.env.ADMIN_PASSWORD = 'TestSecret#999!';
    assert.equal(verifyAdminCredentials('test-admin@example.test', 'TestSecret#999!'), true);
    assert.equal(verifyAdminCredentials('TEST-ADMIN@EXAMPLE.TEST ', 'TestSecret#999!'), true);
    assert.equal(verifyAdminCredentials('test-admin@example.test', 'wrongpass'), false);
    assert.equal(verifyAdminCredentials('other@example.test', 'TestSecret#999!'), false);

    const token = signAdminToken('test-admin@example.test');
    const verified = verifyAdminToken(token);
    assert.ok(verified);
    assert.equal(verified?.role, 'admin');
    assert.equal(verified?.email, 'test-admin@example.test');
    assert.equal(verifyAdminToken('invalid.token'), null);
  } finally {
    if (prevEmail === undefined) delete process.env.ADMIN_EMAIL;
    else process.env.ADMIN_EMAIL = prevEmail;
    if (prevPass === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = prevPass;
  }
});

test('safeJsonParse returns fallback on malformed or empty JSON', () => {
  assert.deepEqual(safeJsonParse('{"a":1}', { a: 0 }), { a: 1 });
  assert.deepEqual(safeJsonParse('{corrupted', { a: 0 }), { a: 0 });
  assert.deepEqual(safeJsonParse('', { a: 0 }), { a: 0 });
  assert.deepEqual(safeJsonParse(null, { a: 0 }), { a: 0 });
});

test('isAllowedPushEndpoint enforces official Web Push allowlist and blocks SSRF targets', () => {
  assert.equal(isAllowedPushEndpoint('https://fcm.googleapis.com/fcm/send/abc123'), true);
  assert.equal(isAllowedPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/xyz'), true);
  assert.equal(isAllowedPushEndpoint('https://web.push.apple.com/QAbc123'), true);
  assert.equal(isAllowedPushEndpoint('https://wns2-bl2p.notify.windows.com/w/?token=123'), true);

  assert.equal(isAllowedPushEndpoint('http://fcm.googleapis.com/fcm/send/abc'), false);
  assert.equal(isAllowedPushEndpoint('https://localhost/internal'), false);
  assert.equal(isAllowedPushEndpoint('https://127.0.0.1/admin'), false);
  assert.equal(isAllowedPushEndpoint('https://169.254.169.254/latest/meta-data/'), false);
  assert.equal(isAllowedPushEndpoint('https://[::1]/secret'), false);
  assert.equal(isAllowedPushEndpoint('https://[fc00::1]/secret'), false);
  assert.equal(isAllowedPushEndpoint('https://127.0.0.1.nip.io/hook'), false);
  assert.equal(isAllowedPushEndpoint('https://attacker.com/exfil'), false);
  assert.equal(isAllowedPushEndpoint('https://user:pass@fcm.googleapis.com/fcm/send/abc'), false);
});

test('signSessionToken supports tokenVersion and revokeSessionToken immediately invalidates token', async () => {
  const { revokeSessionToken, signSessionToken, verifySessionToken } = await import('./auth');
  const token = signSessionToken('550e8400-e29b-41d4-a716-446655440000', 'tester', 3);
  const parsed = verifySessionToken(token);
  assert.ok(parsed);
  assert.equal(parsed?.v, 3);

  revokeSessionToken(token);
  assert.equal(verifySessionToken(token), null);
});
