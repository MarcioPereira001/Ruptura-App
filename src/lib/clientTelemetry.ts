import { getStoredToken, resolveApiUrl } from './api';
import { getNativePlatformName } from './nativeAlarmBridge';

export type ClientTelemetryLevel = 'ERROR' | 'WARN';

export interface ClientTelemetryPayload {
  level?: ClientTelemetryLevel;
  source: string;
  message: string;
  stack?: string;
  meta?: Record<string, unknown>;
}

const recentTelemetry = new Map<string, number>();

/**
 * Envia erros, alertas e maus funcionamentos do cliente (APK Android, iOS, PWA e Desktop)
 * para o Painel ADM (`/api/client-error` -> `system_logs`) com deduplicação de 30s.
 */
export function reportClientTelemetry(payload: ClientTelemetryPayload): void {
  if (typeof window === 'undefined') return;
  const level: ClientTelemetryLevel = payload.level === 'WARN' ? 'WARN' : 'ERROR';
  const source = String(payload.source || 'client').trim().slice(0, 60);
  const cleanMsg = String(payload.message || 'Erro sem mensagem').trim().slice(0, 300);

  if (!cleanMsg || cleanMsg.includes('ResizeObserver loop')) return;

  const dedupKey = `${level}:${source}:${cleanMsg}`;
  const now = Date.now();
  const prev = recentTelemetry.get(dedupKey) ?? 0;
  if (now - prev < 30_000) return;
  if (recentTelemetry.size > 150) {
    recentTelemetry.clear();
  }
  recentTelemetry.set(dedupKey, now);

  try {
    const token = getStoredToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    void fetch(resolveApiUrl('/api/client-error'), {
      method: 'POST',
      headers,
      credentials: 'include',
      keepalive: true,
      body: JSON.stringify({
        level,
        source,
        message: cleanMsg,
        stack: payload.stack ? String(payload.stack).slice(0, 1200) : undefined,
        platform: getNativePlatformName(),
        url: window.location.pathname,
        meta: payload.meta,
      }),
    }).catch(() => {
      // Never cascade telemetry network failures
    });
  } catch {
    // ignore telemetry errors
  }
}
