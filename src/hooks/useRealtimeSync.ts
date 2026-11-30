import { useEffect, useRef } from 'react';
import { getStoredToken, resolveApiUrl } from '../lib/api';
import { isNativePlatformApp } from '../lib/nativeAlarmBridge';
import type { FeedPost, InAppNotificationToast, ValidatedReleaseInfo } from '../types/miracle';
import type { LeaderboardEntry } from '../lib/api';

interface RealtimeHandlers {
  enabled: boolean;
  onFeedNew: (post: FeedPost) => void;
  onFeedLiked: (postId: string, likesCount: number) => void;
  onLeaderboardUpdate: (leaderboard: LeaderboardEntry[]) => void;
  onGroupUpdated: () => void;
  onWorkspaceSync: () => void;
  onPresenceCount: (onlineCount: number) => void;
  onSocialNotification?: (toast: InAppNotificationToast) => void;
  onAppUpdateAvailable?: (release: ValidatedReleaseInfo) => void;
  onAlarmTrigger?: (payload: { alarmId: string; title?: string; body?: string; angryPhrase?: string }) => void;
  onPactNudge?: (payload: { pactId: string; fromName: string; duoStreak: number; message: string }) => void;
  onPactUpdated?: () => void;
}

export function useRealtimeSync(handlers: RealtimeHandlers): void {
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!handlers.enabled) return;

    let socket: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    let groupRefreshTimer: number | null = null;
    let workspaceSyncTimer: number | null = null;
    let pactRefreshTimer: number | null = null;
    let connectStartedAt = 0;
    let closedByCleanup = false;

    const schedulePactRefresh = () => {
      if (pactRefreshTimer !== null) {
        window.clearTimeout(pactRefreshTimer);
      }
      pactRefreshTimer = window.setTimeout(() => {
        pactRefreshTimer = null;
        handlersRef.current.onPactUpdated?.();
      }, 250);
    };

    const scheduleGroupRefresh = () => {
      if (groupRefreshTimer !== null) {
        window.clearTimeout(groupRefreshTimer);
      }
      groupRefreshTimer = window.setTimeout(() => {
        groupRefreshTimer = null;
        handlersRef.current.onGroupUpdated();
      }, 250);
    };

    const scheduleWorkspaceSync = () => {
      if (workspaceSyncTimer !== null) {
        window.clearTimeout(workspaceSyncTimer);
      }
      if (pactRefreshTimer !== null) {
        window.clearTimeout(pactRefreshTimer);
      }
      workspaceSyncTimer = window.setTimeout(() => {
        workspaceSyncTimer = null;
        handlersRef.current.onWorkspaceSync();
      }, 200);
    };

    let reconnectAttempts = 0;

    const detachSocket = (oldSocket: WebSocket | null) => {
      if (!oldSocket) return;
      oldSocket.onopen = null;
      oldSocket.onmessage = null;
      oldSocket.onerror = null;
      oldSocket.onclose = null;
      try {
        if (oldSocket.readyState === WebSocket.OPEN || oldSocket.readyState === WebSocket.CONNECTING) {
          oldSocket.close();
        }
      } catch {
        // Ignore close errors
      }
    };

    const connect = () => {
      if (closedByCleanup) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

      detachSocket(socket);

      let wsUrl: string;
      const isNative = isNativePlatformApp();
      if (isNative) {
        const httpUrl = resolveApiUrl('/ws');
        wsUrl = httpUrl.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
      } else {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        // Autenticação via cookie HttpOnly no handshake same-origin (evita vazar token na URL/logs)
        wsUrl = `${protocol}//${window.location.host}/ws`;
      }
      let currentSocket: WebSocket;
      connectStartedAt = Date.now();
      try {
        currentSocket = new WebSocket(wsUrl);
      } catch {
        const delayMs = Math.min(30_000, 2000 * Math.pow(2, reconnectAttempts));
        reconnectAttempts = Math.min(reconnectAttempts + 1, 5);
        if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
        reconnectTimer = window.setTimeout(connect, delayMs);
        return;
      }
      socket = currentSocket;

      currentSocket.onopen = () => {
        reconnectAttempts = 0;
        if (isNative) {
          const token = getStoredToken();
          if (token) {
            try {
              currentSocket.send(JSON.stringify({ type: 'auth', token }));
            } catch {
              // ignore send error on immediate close
            }
          }
        }
      };

      currentSocket.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type: string;
            post?: FeedPost;
            postId?: string;
            likesCount?: number;
            leaderboard?: LeaderboardEntry[];
            onlineCount?: number;
            notification?: InAppNotificationToast;
            release?: ValidatedReleaseInfo;
            alarmId?: string;
            title?: string;
            body?: string;
            angryPhrase?: string;
            pactId?: string;
            fromName?: string;
            duoStreak?: number;
            message?: string;
          };
          if (msg.type === 'feed:new' && msg.post) {
            handlersRef.current.onFeedNew(msg.post);
          } else if (msg.type === 'feed:liked' && msg.postId && typeof msg.likesCount === 'number') {
            handlersRef.current.onFeedLiked(msg.postId, msg.likesCount);
          } else if (msg.type === 'leaderboard:update' && Array.isArray(msg.leaderboard)) {
            handlersRef.current.onLeaderboardUpdate(msg.leaderboard);
          } else if (msg.type === 'group:updated') {
            scheduleGroupRefresh();
          } else if (msg.type === 'workspace:sync') {
            scheduleWorkspaceSync();
          } else if (msg.type === 'presence:count' && typeof msg.onlineCount === 'number') {
            handlersRef.current.onPresenceCount(msg.onlineCount);
          } else if (msg.type === 'social:notification' && msg.notification) {
            handlersRef.current.onSocialNotification?.(msg.notification);
          } else if (msg.type === 'app:update-available' && msg.release) {
            handlersRef.current.onAppUpdateAvailable?.(msg.release);
          } else if (msg.type === 'alarm:trigger' && msg.alarmId) {
            handlersRef.current.onAlarmTrigger?.({
              alarmId: msg.alarmId,
              title: msg.title,
              body: msg.body,
              angryPhrase: msg.angryPhrase,
            });
          } else if (msg.type === 'pact:nudge' && msg.pactId) {
            handlersRef.current.onPactNudge?.({
              pactId: msg.pactId,
              fromName: msg.fromName || 'Sua dupla',
              duoStreak: Number(msg.duoStreak ?? 0),
              message: msg.message || '⚡ Sua dupla te mandou energia!',
            });
          } else if (msg.type === 'pact:updated') {
            schedulePactRefresh();
          }
        } catch {
          // Ignore malformed frame
        }
      };

      currentSocket.onclose = () => {
        if (closedByCleanup || currentSocket !== socket) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        const delayMs = Math.min(30_000, 2000 * Math.pow(2, reconnectAttempts));
        reconnectAttempts = Math.min(reconnectAttempts + 1, 5);
        if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
        reconnectTimer = window.setTimeout(connect, delayMs);
      };
    };

    connect();

    let lastVisibilitySyncAt = 0;
    const ensureConnectedAndSync = (forceSync = false) => {
      if (closedByCleanup) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      const wsOpen = Boolean(socket && socket.readyState === WebSocket.OPEN);
      const isStuckConnecting = Boolean(
        socket && socket.readyState === WebSocket.CONNECTING && Date.now() - connectStartedAt > 5000
      );
      if (
        !wsOpen &&
        (!socket ||
          socket.readyState === WebSocket.CLOSED ||
          socket.readyState === WebSocket.CLOSING ||
          isStuckConnecting)
      ) {
        if (reconnectTimer !== null) {
          window.clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        reconnectAttempts = 0;
        connect();
      }
      const now = Date.now();
      if (forceSync || !wsOpen || now - lastVisibilitySyncAt > 12_000) {
        lastVisibilitySyncAt = now;
        scheduleWorkspaceSync();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        ensureConnectedAndSync(false);
      }
    };

    const handleOnline = () => {
      ensureConnectedAndSync(true);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('online', handleOnline);

    return () => {
      closedByCleanup = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('online', handleOnline);
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      if (groupRefreshTimer !== null) {
        window.clearTimeout(groupRefreshTimer);
      }
      if (workspaceSyncTimer !== null) {
        window.clearTimeout(workspaceSyncTimer);
      }
      if (pactRefreshTimer !== null) {
        window.clearTimeout(pactRefreshTimer);
      }
      if (socket) {
        detachSocket(socket);
        socket = null;
      }
    };
  }, [handlers.enabled]);
}
