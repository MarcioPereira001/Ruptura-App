import crypto from 'node:crypto';
import type { Request } from 'express';

const DEV_FALLBACK_SECRET = 'ruptura-ritual-matinal-dev-secret-change-in-prod';

function resolveAuthSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (process.env.NODE_ENV === 'production') {
    if (!configured || configured.length < 16 || configured === DEV_FALLBACK_SECRET) {
      throw new Error(
        'FATAL: AUTH_SECRET deve estar configurado com ao menos 16 caracteres em produção (NODE_ENV=production).'
      );
    }
    return configured;
  }
  return configured || DEV_FALLBACK_SECRET;
}

const AUTH_SECRET = resolveAuthSecret();

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export interface TokenPayload {
  userId: string;
  username: string;
  exp: number;
  v?: number;
}

const MAX_REVOKED_TOKENS = 10_000;
const revokedTokenExpiries = new Map<string, number>();

function hashTokenForRevocation(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function pruneRevokedTokens(now: number): void {
  if (revokedTokenExpiries.size <= MAX_REVOKED_TOKENS) return;
  for (const [k, exp] of revokedTokenExpiries.entries()) {
    if (exp <= now) {
      revokedTokenExpiries.delete(k);
    }
  }
  if (revokedTokenExpiries.size > MAX_REVOKED_TOKENS) {
    const oldest = revokedTokenExpiries.keys().next().value;
    if (oldest !== undefined) {
      revokedTokenExpiries.delete(oldest);
    }
  }
}

export function revokeSessionToken(token: string | undefined | null): void {
  if (!token || typeof token !== 'string') return;
  const parsed = verifySessionToken(token);
  const exp = parsed?.exp ?? Date.now() + 1000 * 60 * 60 * 24 * 30;
  const now = Date.now();
  pruneRevokedTokens(now);
  revokedTokenExpiries.set(hashTokenForRevocation(token), exp);
}

export function isSessionTokenRevoked(token: string): boolean {
  const hash = hashTokenForRevocation(token);
  const exp = revokedTokenExpiries.get(hash);
  if (exp === undefined) return false;
  if (exp <= Date.now()) {
    revokedTokenExpiries.delete(hash);
    return false;
  }
  return true;
}

export function signSessionToken(userId: string, username: string, tokenVersion = 0): string {
  const payload: TokenPayload = {
    userId,
    username,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30, // 30 days
    v: Number.isFinite(tokenVersion) && tokenVersion >= 0 ? Math.floor(tokenVersion) : 0,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): TokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  if (isSessionTokenRevoked(token)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.userId || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractTokenFromRequest(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const cookies = cookieHeader.split(';').map((c) => c.trim());
    for (const c of cookies) {
      if (c.startsWith('ruptura_token=')) {
        try {
          return decodeURIComponent(c.slice('ruptura_token='.length));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function safeStringEqual(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

export function isAdminConfigured(): boolean {
  const email = (process.env.ADMIN_EMAIL || '').trim();
  const pass = process.env.ADMIN_PASSWORD || '';
  return email.length > 3 && pass.length >= 8;
}

export function verifyAdminCredentials(email: string, password: string): boolean {
  const targetEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const targetPass = process.env.ADMIN_PASSWORD || '';
  if (!targetEmail || targetPass.length < 8) {
    // Fail-closed: login /admin permanece bloqueado se ADMIN_EMAIL ou ADMIN_PASSWORD não estiverem no ambiente
    return false;
  }
  const cleanEmail = (email || '').trim().toLowerCase();
  const emailOk = safeStringEqual(cleanEmail, targetEmail);
  const passOk = safeStringEqual(password || '', targetPass);
  return emailOk && passOk;
}

export interface AdminTokenPayload {
  role: 'admin';
  email: string;
  exp: number;
}

export function signAdminToken(email: string): string {
  const payload: AdminTokenPayload = {
    role: 'admin',
    email: email.trim().toLowerCase(),
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', `${AUTH_SECRET}:admin`)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminToken(token: string | undefined | null): AdminTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto
    .createHmac('sha256', `${AUTH_SECRET}:admin`)
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expected);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminTokenPayload;
    if (parsed.role !== 'admin' || !parsed.email || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractAdminTokenFromRequest(req: Request): string | null {
  const headerToken = req.headers['x-admin-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    const cookies = cookieHeader.split(';').map((c) => c.trim());
    for (const c of cookies) {
      if (c.startsWith('ruptura_admin_token=')) {
        try {
          return decodeURIComponent(c.slice('ruptura_admin_token='.length));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}
