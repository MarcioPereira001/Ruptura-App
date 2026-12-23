import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlarmClock,
  Bell,
  CalendarDays,
  CheckSquare,
  Heart,
  LogOut,
  ShoppingBag,
  Sparkles,
  Sunrise,
  User,
  Users,
  X,
  Zap,
} from 'lucide-react';
import type {
  AffirmationItem,
  AvatarConfig,
  CelebrationEvent,
  GoalLevel10,
  InAppNotificationToast,
  MorningJournalCheckIn,
  MorningPactItem,
  MorningTask,
  SmartAlarm,
  UserPreferences,
  ValidatedReleaseInfo,
  VictoryCelebrationStyle,
  WeeklyLeagueBoard,
} from './types/miracle';
import type { BulkTaskDraftPayload, WorkspacePayload } from './lib/api';
import {
  ApiError,
  apiFetch,
  claimDailyQuest,
  claimDailyQuestChest,
  claimLeagueReward,
  claimPactMilestone,
  claimStreakCalendarReward,
  completeQuickOnboarding,
  createMorningPact,
  createTasksBulk,
  endMorningPact,
  fetchActiveRelease,
  fetchCurrentLeague,
  fetchHistoryRange,
  fetchMoreCommunityFeed,
  fetchMorningPacts,
  joinMorningPact,
  nudgeMorningPact,
  purchaseGoldShopItem,
  reorderMorningTasks,
  setStoredToken,
} from './lib/api';
import {
  ensurePushSubscriptionSynced,
  resetPushSyncState,
  showNativeNotification,
  unsubscribeFromWebPush,
} from './lib/pushClient';
import {
  addNativeAlarmNotificationListener,
  cancelNativeMorningGuideReminders,
  cancelNativeSnooze,
  consumePendingNativeAlarmLaunch,
  consumePendingNativeOpenRunner,
  exitNativeApp,
  getNativeAlarmPermissions,
  getNativePlatformName,
  hasMissingCriticalNativePermissions,
  isNativePlatformApp,
  notifyNativeAppUpdate,
  scheduleNativeMorningGuideReminders,
  scheduleNativeSnooze,
  stopNativeAlarmSound,
  stopNativePreviewSound,
  syncAlarmsWithNativeDevice,
  syncNativeEveningJournalReminders,
  syncNativeWidgetState,
} from './lib/nativeAlarmBridge';
import {
  EVENING_JOURNAL_REMINDER_HOURS,
  hasCompletedEveningJournal,
} from './utils/eveningJournalReminder';
import {
  buildMorningGuideReminderSteps,
  isMorningGuideTriggerAlarm,
  loadPostWakeReminderState,
  savePostWakeReminderState,
  type MorningGuideReminderStep,
} from './utils/morningGuideReminders';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useRealtimeSync } from './hooks/useRealtimeSync';
import { triggerHaptic } from './utils/haptics';
import type { DailyQuestId } from './utils/dailyQuests';
import {
  buildMilestoneMotivationalAlert,
  buildShareableAchievements,
  evaluateContextualReminder,
  getLocalIsoDate,
  getScheduledActiveTasksForDate,
  MEDAL_CATALOG,
  normalizeCareProfile,
  normalizeVisionBoard,
  shouldFireScheduledReminder,
} from './utils/miracleRules';
import { playNotificationSound } from './utils/soundEngine';
import {
  playGuideTaskSound,
  suspendNativeTaskReminders,
  syncNativeTaskReminders,
} from './lib/guideNotificationEngine';
import { isDarkTheme } from './utils/themes';
import { AtmosphereBackground } from './components/AtmosphereBackground';
import {
  AlarmPermissionsModal,
  shouldPromptAlarmPermissions,
} from './components/AlarmPermissionsModal';
import { AntiSabotageAlarmOverlay } from './components/AntiSabotageAlarmOverlay';
import { Avatar2D3D } from './components/Avatar2D3D';
import { AuthView } from './components/AuthView';
import { CelebrationOverlay, GoldNuggetIcon } from './components/CelebrationOverlay';
import {
  RewardCelebrationOverlay,
  type RewardCelebrationPayload,
} from './components/RewardCelebrationOverlay';
import { MorningGameArena } from './components/MorningGameArena';
import { QuickOnboardingModal } from './components/QuickOnboardingModal';
import { MorningGuideReminderBanner } from './components/MorningGuideReminderBanner';
import { MorningRunnerModal } from './components/MorningRunnerModal';
import { VisionBoardModal } from './components/VisionBoardModal';
import { WeeklySummaryModal } from './components/WeeklySummaryModal';
import { DailyStreakIntroOverlay } from './components/DailyStreakIntroOverlay';
import { DailyWelcomeMessageOverlay } from './components/DailyWelcomeMessageOverlay';
import { MandatoryUpdateOverlay } from './components/MandatoryUpdateOverlay';
import { OfflineIndicator, PWAFloatingInstallPrompt } from './components/PWAControls';

const AvatarBuilderStudio = lazy(() =>
  import('./components/AvatarBuilderStudio').then((m) => ({ default: m.AvatarBuilderStudio }))
);
const CareAndAlarmsPanel = lazy(() =>
  import('./components/CareAndAlarmsPanel').then((m) => ({ default: m.CareAndAlarmsPanel }))
);
const GoldShopView = lazy(() =>
  import('./components/GoldShopView').then((m) => ({ default: m.GoldShopView }))
);
const TasksGoalsManager = lazy(() =>
  import('./components/TasksGoalsManager').then((m) => ({ default: m.TasksGoalsManager }))
);
const JournalCalendarView = lazy(() =>
  import('./components/JournalCalendarView').then((m) => ({ default: m.JournalCalendarView }))
);
const CommunityHubView = lazy(() =>
  import('./components/CommunityHubView').then((m) => ({ default: m.CommunityHubView }))
);
const ProfileCustomizerView = lazy(() =>
  import('./components/ProfileCustomizerView').then((m) => ({ default: m.ProfileCustomizerView }))
);
const AdminPortalView = lazy(() =>
  import('./components/AdminPortalView').then((m) => ({ default: m.AdminPortalView }))
);
import { computeLevelFromXp } from './utils/miracleRules';
import { normalizeAvatarConfig } from './utils/avatarCatalog';
import { GOLD_REWARDS, normalizeGoldWallet } from './utils/goldShopCatalog';
import { CARE_SETUP_CURRENT_VERSION } from './utils/dailyMessageCatalog';

declare const __APP_BUILD_ID__: string;

type AppTab = 'today' | 'tasks' | 'care' | 'journal' | 'community' | 'shop' | 'profile';

const INSTALLED_RELEASE_KEY = 'ruptura_installed_release';
const CLIENT_BUILD_ID = typeof __APP_BUILD_ID__ === 'string' ? __APP_BUILD_ID__ : '';

export default function App() {
  const prefersReducedMotion = useReducedMotion();
  const { isInstalled: isPwaInstalled } = usePWAInstall();
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    (window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/'))
  );
  const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);
  const [leagueBoard, setLeagueBoard] = useState<WeeklyLeagueBoard | null>(null);
  const [leagueLoading, setLeagueLoading] = useState(false);
  const [morningPacts, setMorningPacts] = useState<MorningPactItem[]>([]);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [bootLoading, setBootLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    try {
      const saved = window.sessionStorage.getItem('ruptura_active_tab_v1') as AppTab | null;
      if (
        saved &&
        ['today', 'tasks', 'care', 'journal', 'community', 'shop', 'profile'].includes(saved)
      ) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'today';
  });
  const [journalTargetDate, setJournalTargetDate] = useState<string | undefined>(() => {
    try {
      return window.sessionStorage.getItem('ruptura_journal_date_v1') || undefined;
    } catch {
      return undefined;
    }
  });
  const lastWorkspaceSigRef = useRef<string>('');

  useEffect(() => {
    try {
      window.sessionStorage.setItem('ruptura_active_tab_v1', activeTab);
    } catch {
      // ignore
    }
  }, [activeTab]);

  useEffect(() => {
    try {
      if (journalTargetDate) {
        window.sessionStorage.setItem('ruptura_journal_date_v1', journalTargetDate);
      } else {
        window.sessionStorage.removeItem('ruptura_journal_date_v1');
      }
    } catch {
      // ignore
    }
  }, [journalTargetDate]);
  const [runnerOpen, setRunnerOpen] = useState(false);
  const [onlineCount, setOnlineCount] = useState(1);
  const [motivationalAlert, setMotivationalAlert] = useState<{ title: string; body: string } | null>(
    null
  );
  const [toastQueue, setToastQueue] = useState<InAppNotificationToast[]>([]);
  const [celebrations, setCelebrations] = useState<CelebrationEvent[]>([]);
  const [rewardAnimation, setRewardAnimation] = useState<RewardCelebrationPayload | null>(null);
  const [runnerGuideScope, setRunnerGuideScope] = useState<'morning' | 'daily'>('morning');
  const [isGuidePlaying, setIsGuidePlaying] = useState(false);
  const isGuidePlayingRef = useRef(false);
  isGuidePlayingRef.current = isGuidePlaying;
  const [activeTaskReminder, setActiveTaskReminder] = useState<MorningTask | null>(null);
  const [pendingRelease, setPendingRelease] = useState<ValidatedReleaseInfo | null>(null);
  const [releaseCheckDone, setReleaseCheckDone] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    (window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/'))
  );
  const [onboardingAvatar, setOnboardingAvatar] = useState<AvatarConfig>(() =>
    normalizeAvatarConfig(undefined)
  );
  const [onboardingSaving, setOnboardingSaving] = useState(false);
  const [activeAlarmModal, setActiveAlarmModal] = useState<{
    alarm: SmartAlarm;
    startInAngryMode: boolean;
    customAngryPhrase?: string;
    isTest?: boolean;
  } | null>(null);
  const [visionBoardOpen, setVisionBoardOpen] = useState(false);
  const [visionBoardEditMode, setVisionBoardEditMode] = useState(false);
  const [visionBoardIntroMode, setVisionBoardIntroMode] = useState(false);
  const [dailyWelcomeOpen, setDailyWelcomeOpen] = useState(false);
  const [dailyWelcomeReviewOnly, setDailyWelcomeReviewOnly] = useState(false);
  const [streakIntroOpen, setStreakIntroOpen] = useState(false);
  const [alarmPermsOpen, setAlarmPermsOpen] = useState(false);
  const [alarmPermsMandatory, setAlarmPermsMandatory] = useState(false);
  const nativePermsSkippedSessionRef = useRef(false);
  const [weeklySummaryOpen, setWeeklySummaryOpen] = useState(false);
  const [exitBackToast, setExitBackToast] = useState(false);
  const [activeMorningGuideReminder, setActiveMorningGuideReminder] =
    useState<MorningGuideReminderStep | null>(null);
  const dailyIntroCheckedRef = useRef<string | null>(null);
  const launchedFromAlarmRef = useRef<boolean>(false);
  const snoozeTimerRef = useRef<number | null>(null);
  const lastBackPressAtRef = useRef<number>(0);
  const backGuardPushedRef = useRef<boolean>(false);

  const uiTimersRef = useRef<Set<number>>(new Set());

  const clearUiTimers = useCallback(() => {
    for (const tid of uiTimersRef.current) {
      window.clearTimeout(tid);
    }
    uiTimersRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      clearUiTimers();
      if (snoozeTimerRef.current !== null) {
        window.clearTimeout(snoozeTimerRef.current);
        snoozeTimerRef.current = null;
      }
    };
  }, [clearUiTimers]);

  // Controle global do botão Voltar (Android hardware back + Navegador):
  // Fecha qualquer modal/guia aberto ou volta para a aba inicial;
  // Só sai do app após 2 toques seguidos em Voltar estando na tela inicial sem modais.
  const handleGlobalBackRef = useRef<() => boolean>(() => false);
  handleGlobalBackRef.current = () => {
    if (isAdminRoute) return false;
    // Enquanto o alarme, atualização obrigatória ou sequência de abertura estiver ativa, o botão voltar não sai do app
    if (activeAlarmModal || pendingRelease) return true;
    if (dailyWelcomeOpen && !dailyWelcomeReviewOnly) return true;

    // 1. Tenta fechar modais/sub-overlays no topo (ex.: Fullscreen do VisionBoard, Calendário 14d, Provador, etc.)
    const closeEv = new CustomEvent('ruptura:close-top-modal', { cancelable: true });
    window.dispatchEvent(closeEv);
    if (closeEv.defaultPrevented) {
      return true;
    }

    // Bloqueia saída do app durante a sequência obrigatória de entrada diária
    if (streakIntroOpen) return true;
    if (visionBoardOpen && visionBoardIntroMode) return true;

    // 2. Modais controlados por App.tsx
    if (weeklySummaryOpen) {
      setWeeklySummaryOpen(false);
      return true;
    }
    if (runnerOpen) {
      setRunnerOpen(false);
      return true;
    }
    if (visionBoardOpen && !visionBoardIntroMode) {
      setVisionBoardOpen(false);
      return true;
    }
    if (dailyWelcomeOpen && dailyWelcomeReviewOnly) {
      setDailyWelcomeOpen(false);
      setDailyWelcomeReviewOnly(false);
      return true;
    }
    if (alarmPermsOpen) {
      setAlarmPermsOpen(false);
      return true;
    }

    // 3. Se estiver em aba secundária, volta para a tela inicial ('today') — respeitando guarda de alterações não salvas em 'care'
    if (workspace && activeTab !== 'today') {
      if (activeTab === 'profile') {
        const leaveEv = new CustomEvent('ruptura:before-leave-profile', {
          cancelable: true,
          detail: {
            proceed: () => {
              setActiveTab('today');
              window.scrollTo({ top: 0, behavior: 'auto' });
            },
          },
        });
        window.dispatchEvent(leaveEv);
        if (leaveEv.defaultPrevented) {
          return true;
        }
      }
      if (activeTab === 'care') {
        const leaveEv = new CustomEvent('ruptura:before-leave-care', {
          cancelable: true,
          detail: {
            proceed: () => {
              setActiveTab('today');
              window.scrollTo({ top: 0, behavior: 'auto' });
            },
          },
        });
        window.dispatchEvent(leaveEv);
        if (leaveEv.defaultPrevented) {
          return true;
        }
      }
      setActiveTab('today');
      window.scrollTo({ top: 0, behavior: 'auto' });
      return true;
    }

    // 4. Na tela inicial (ou login) sem modais: exige 2 cliques seguidos em Voltar dentro de 2.2s
    const now = Date.now();
    if (now - lastBackPressAtRef.current <= 2200) {
      lastBackPressAtRef.current = 0;
      setExitBackToast(false);
      void exitNativeApp();
      return false;
    }

    lastBackPressAtRef.current = now;
    setExitBackToast(true);
    const tid = window.setTimeout(() => {
      uiTimersRef.current.delete(tid);
      setExitBackToast(false);
    }, 2200);
    uiTimersRef.current.add(tid);
    return true;
  };

  useEffect(() => {
    if (isAdminRoute) return;

    // Guarda de histórico no navegador/PWA para interceptar o botão Voltar sem sair do app
    if (!backGuardPushedRef.current && !isNativePlatformApp()) {
      try {
        window.history.pushState({ rupturaBackGuard: true }, '');
        backGuardPushedRef.current = true;
      } catch {
        // ignore
      }
    }

    const onHardwareBack = () => {
      handleGlobalBackRef.current();
    };

    const onBrowserPopState = () => {
      if (window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/')) {
        return;
      }
      const consumed = handleGlobalBackRef.current();
      if (consumed) {
        try {
          window.history.pushState({ rupturaBackGuard: true }, '');
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener('ruptura:hardware-back', onHardwareBack);
    window.addEventListener('popstate', onBrowserPopState);
    return () => {
      window.removeEventListener('ruptura:hardware-back', onHardwareBack);
      window.removeEventListener('popstate', onBrowserPopState);
    };
  }, [workspace?.user.id, isAdminRoute]);

  const navigateToTab = useCallback(
    (nextTab: AppTab, scrollBehavior: ScrollBehavior = 'auto') => {
      if (activeTab === 'profile' && nextTab !== 'profile') {
        const leaveEv = new CustomEvent('ruptura:before-leave-profile', {
          cancelable: true,
          detail: {
            proceed: () => {
              setActiveTab(nextTab);
              window.scrollTo({ top: 0, behavior: scrollBehavior });
            },
          },
        });
        window.dispatchEvent(leaveEv);
        if (leaveEv.defaultPrevented) {
          return;
        }
      }
      if (activeTab === 'care' && nextTab !== 'care') {
        const leaveEv = new CustomEvent('ruptura:before-leave-care', {
          cancelable: true,
          detail: {
            proceed: () => {
              setActiveTab(nextTab);
              window.scrollTo({ top: 0, behavior: scrollBehavior });
            },
          },
        });
        window.dispatchEvent(leaveEv);
        if (leaveEv.defaultPrevented) {
          return;
        }
      }
      setActiveTab(nextTab);
      window.scrollTo({ top: 0, behavior: scrollBehavior });
    },
    [activeTab]
  );

  const dismissCelebration = useCallback((id: string) => {
    setCelebrations((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const triggerCelebration = useCallback((event: Omit<CelebrationEvent, 'id'>) => {
    const id = `cel-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const durationMs = event.durationMs ?? (event.confetti ? 7200 : 5000);
    setCelebrations((prev) => [{ ...event, id, durationMs }, ...prev].slice(0, 5));
    const tid = window.setTimeout(() => {
      uiTimersRef.current.delete(tid);
      setCelebrations((prev) => prev.filter((item) => item.id !== id));
    }, durationMs);
    uiTimersRef.current.add(tid);
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setIsAdminRoute(
        window.location.pathname === '/admin' || window.location.pathname.startsWith('/admin/')
      );
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const pushCornerToast = useCallback((toast: InAppNotificationToast) => {
    setToastQueue((prev) => {
      const next = [toast, ...prev.filter((t) => t.id !== toast.id)].slice(0, 4);
      return next;
    });
    const tid = window.setTimeout(() => {
      uiTimersRef.current.delete(tid);
      setToastQueue((prev) => prev.filter((t) => t.id !== toast.id));
    }, 8500);
    uiTimersRef.current.add(tid);
  }, []);

  const notifiedUpdateTagRef = useRef<string | null>(null);

  const triggerMandatoryReleaseLock = useCallback((release: ValidatedReleaseInfo) => {
    setPendingRelease(release);
    if (notifiedUpdateTagRef.current !== release.versionTag) {
      notifiedUpdateTagRef.current = release.versionTag;
      if (isNativePlatformApp()) {
        void notifyNativeAppUpdate(release.versionTag, release.notes);
      }
    }
  }, []);

  const evaluateValidatedRelease = useCallback(
    async (
      release?: ValidatedReleaseInfo | null,
      opts?: { forceBlock?: boolean; serverBuildId?: string }
    ) => {
      if (!release || !release.versionTag) return;
      let installed: string | null = null;
      let storageWritable = true;
      try {
        installed = window.localStorage.getItem(INSTALLED_RELEASE_KEY);
      } catch {
        storageWritable = false;
        try {
          installed = window.sessionStorage.getItem(INSTALLED_RELEASE_KEY);
        } catch {
          installed = null;
        }
      }

      // Em builds nativos Capacitor rodando bundle local (capacitor:// ou localhost), CLIENT_BUILD_ID é fixo no APK/IPA
      // e não muda com deploy do servidor — não deve causar loop infinito de atualização obrigatória.
      const isLocalNativeBundle =
        isNativePlatformApp() &&
        typeof window !== 'undefined' &&
        (window.location.protocol === 'capacitor:' || window.location.hostname === 'localhost');
      const buildMismatch =
        !isLocalNativeBundle &&
        Boolean(CLIENT_BUILD_ID) &&
        Boolean(opts?.serverBuildId) &&
        CLIENT_BUILD_ID !== opts?.serverBuildId;

      if (!installed) {
        if (!storageWritable && !opts?.forceBlock) {
          return;
        }
        let hasPendingSw = false;
        if ('serviceWorker' in navigator) {
          try {
            const regs = await navigator.serviceWorker.getRegistrations();
            hasPendingSw = regs.some((r) => Boolean(r.waiting || r.installing));
          } catch {
            hasPendingSw = false;
          }
        }
        if (!hasPendingSw && !opts?.forceBlock && !buildMismatch) {
          try {
            window.localStorage.setItem(INSTALLED_RELEASE_KEY, release.versionTag);
          } catch {
            try {
              window.sessionStorage.setItem(INSTALLED_RELEASE_KEY, release.versionTag);
            } catch {
              // ignore
            }
          }
          return;
        }
        triggerMandatoryReleaseLock(release);
        return;
      }

      // Gate estrito: trava quando o Admin liberar nova versionTag OU quando houver forceBlock explícito.
      // Divergência isolada de buildId (sem mudança de versionTag) NÃO trava mais o app (evita lock infinito).
      if (installed !== release.versionTag || opts?.forceBlock) {
        triggerMandatoryReleaseLock(release);
      }
    },
    [triggerMandatoryReleaseLock]
  );

  // Checagem prioritária de atualização validada pelo Admin antes mesmo de abrir o app,
  // com polling leve a cada 25s + focus + online + visibilitychange (iOS/Android/Desktop).
  useEffect(() => {
    if (isAdminRoute) {
      setReleaseCheckDone(true);
      return;
    }

    // Limpa eventual parâmetro ?v= usado no cache-busting pós-atualização
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('v')) {
        url.searchParams.delete('v');
        const cleanSearch = url.searchParams.toString();
        window.history.replaceState(
          {},
          '',
          `${url.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${url.hash}`
        );
      }
    } catch {
      // ignore URL errors
    }

    let active = true;
    const checkActiveRelease = async () => {
      try {
        const res = await fetchActiveRelease();
        if (!active) return;
        if (res.validatedRelease) {
          await evaluateValidatedRelease(res.validatedRelease, {
            serverBuildId: res.currentBuildId,
          });
        }
      } catch {
        // Offline ou erro transitório: segue com versão em cache
      } finally {
        if (active) setReleaseCheckDone(true);
      }
    };

    void checkActiveRelease();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkActiveRelease();
      }
    };
    const onFocusOrOnline = () => {
      void checkActiveRelease();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocusOrOnline);
    window.addEventListener('online', onFocusOrOnline);
    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkActiveRelease();
      }
    }, 25_000);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocusOrOnline);
      window.removeEventListener('online', onFocusOrOnline);
      window.clearInterval(pollTimer);
    };
  }, [isAdminRoute, evaluateValidatedRelease]);

  useEffect(() => {
    if (workspace?.user) {
      setOnboardingAvatar(normalizeAvatarConfig(workspace.user.avatar));
      if (workspace.user.preferences.reminderEnabled) {
        void ensurePushSubscriptionSynced(workspace.user.id);
      }
    }
    if (workspace?.validatedRelease) {
      void evaluateValidatedRelease(workspace.validatedRelease, {
        serverBuildId: workspace.currentBuildId,
      });
    }
  }, [
    workspace?.user.id,
    workspace?.user.preferences.reminderEnabled,
    workspace?.validatedRelease?.versionTag,
    evaluateValidatedRelease,
  ]);

  const fireMotivationalAlert = useCallback(
    (title: string, body: string) => {
      setMotivationalAlert({ title, body });
      const soundPreset = workspace?.user.preferences.careProfile?.notificationSound ?? 'brisa_suave';
      playNotificationSound(soundPreset);
      void showNativeNotification(title, body, 'ruptura-motivational-alert');
    },
    [workspace?.user.preferences.careProfile?.notificationSound]
  );

  const careProfileRef = useRef(workspace?.user.preferences.careProfile);
  careProfileRef.current = workspace?.user.preferences.careProfile;

  // Sincroniza alarmes automaticamente com o AlarmManager nativo (Android) / LocalNotifications (iOS)
  // e atualiza o Widget de Tela Inicial Android (Ofensiva + Próximo Alarme)
  useEffect(() => {
    if (!workspace?.user.id || isAdminRoute || !isNativePlatformApp()) return;
    const care = normalizeCareProfile(workspace.user.preferences.careProfile);
    void syncAlarmsWithNativeDevice(care.alarms, care.nativeAlarmSoundUri);
    const enabledAlarm = (() => {
      const nowD = new Date();
      const nowMins = nowD.getHours() * 60 + nowD.getMinutes();
      let best: { time: string; delta: number } | null = null;
      for (const a of care.alarms) {
        if (!a.enabled) continue;
        const [hh, mm] = String(a.time || '').split(':').map(Number);
        if (!Number.isFinite(hh) || !Number.isFinite(mm)) continue;
        const days = Array.isArray(a.daysOfWeek) && a.daysOfWeek.length > 0 ? a.daysOfWeek : [0, 1, 2, 3, 4, 5, 6];
        for (let offset = 0; offset < 8; offset += 1) {
          const day = (nowD.getDay() + offset) % 7;
          if (!days.includes(day)) continue;
          const delta = offset * 1440 + hh * 60 + mm - nowMins;
          if (delta <= 0) continue;
          if (!best || delta < best.delta) best = { time: a.time, delta };
          break;
        }
      }
      return best ? { time: best.time } : undefined;
    })();
    const userName =
      care.userNickname || workspace.user.fullName.split(' ')[0] || 'Ruptura';
    void syncNativeWidgetState({
      streak: workspace.user.streak,
      nextAlarm: enabledAlarm?.time || '--:--',
      userName,
    });
  }, [workspace?.user.id, workspace?.user.streak, workspace?.user.fullName, workspace?.user.preferences.careProfile, isAdminRoute]);

  // Agenda/cancela os 2 lembretes do Diário da Noite (19h e 21h no horário local do usuário)
  // tanto no Android/iOS nativo quanto no Web/PWA.
  useEffect(() => {
    if (!workspace?.user.id || isAdminRoute) return;
    const today = getLocalIsoDate();
    const todayJ = (workspace.journals ?? []).find((j) => j.date === today) ?? null;
    const doneEvening = hasCompletedEveningJournal(todayJ);
    const firstName =
      workspace.user.preferences.careProfile?.userNickname ||
      workspace.user.fullName.split(' ')[0] ||
      'Você';

    if (isNativePlatformApp()) {
      void syncNativeEveningJournalReminders(doneEvening, firstName);
    }

    if (doneEvening) return;

    const checkWebEveningJournalReminder = () => {
      if (isNativePlatformApp() || isGuidePlayingRef.current) return;
      const now = new Date();
      const iso = getLocalIsoDate(now);
      const hr = now.getHours();
      if (!EVENING_JOURNAL_REMINDER_HOURS.includes(hr as 19 | 21)) return;
      const key = `ruptura_evening_journal_reminded:${workspace.user.id}:${iso}:${hr}`;
      try {
        if (window.localStorage.getItem(key)) return;
        window.localStorage.setItem(key, '1');
      } catch {
        // ignore storage errors
      }
      const title =
        hr === 19
          ? `📓 Ei, ${firstName}, vamos escrever no diário!`
          : `🌙 Último lembrete do seu Diário, ${firstName}`;
      const body =
        'Conte como foi o seu dia para comparar como você começou de manhã e como está finalizando agora.';
      pushCornerToast({
        id: `evening-journal-${iso}-${hr}`,
        category: 'care',
        title,
        body,
        createdAt: new Date().toISOString(),
      });
      void showNativeNotification(title, body, `evening-journal-${iso}-${hr}`, '/?openJournal=1');
    };

    checkWebEveningJournalReminder();
    const timer = window.setInterval(checkWebEveningJournalReminder, 60_000);
    return () => window.clearInterval(timer);
  }, [workspace?.user.id, workspace?.user.fullName, workspace?.user.preferences.careProfile?.userNickname, workspace?.journals, isAdminRoute, pushCornerToast]);

  const openJournalDirect = useCallback(() => {
    const today = getLocalIsoDate();
    const uid = workspaceRef.current?.user.id;
    if (uid) {
      dailyIntroCheckedRef.current = `${uid}:${today}`;
    }
    setRunnerOpen(false);
    setDailyWelcomeOpen(false);
    setStreakIntroOpen(false);
    setWeeklySummaryOpen(false);
    setVisionBoardOpen(false);
    setVisionBoardIntroMode(false);
    setAlarmPermsOpen(false);
    setJournalTargetDate(today);
    setActiveTab('journal');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const cancelPostWakeGuideReminders = useCallback(() => {
    savePostWakeReminderState(null);
    setActiveMorningGuideReminder(null);
    void cancelNativeMorningGuideReminders();
  }, []);

  const openMorningGuideDirect = useCallback(() => {
    cancelPostWakeGuideReminders();
    const uid = workspaceRef.current?.user.id;
    if (uid) {
      dailyIntroCheckedRef.current = `${uid}:${getLocalIsoDate()}`;
    }
    setDailyWelcomeOpen(false);
    setStreakIntroOpen(false);
    setWeeklySummaryOpen(false);
    setVisionBoardOpen(false);
    setVisionBoardIntroMode(false);
    setActiveTab('today');
    setRunnerOpen(true);
  }, [cancelPostWakeGuideReminders]);

  const startPostWakeGuideReminders = useCallback((userId: string, firstName: string) => {
    const wakeAtMs = Date.now();
    savePostWakeReminderState({
      userId,
      wakeAtMs,
      lastShownStep: 0,
    });
    void scheduleNativeMorningGuideReminders(firstName, wakeAtMs);
  }, []);

  // Motor dos 8 avisos pós-despertar (5 em 5 min por 40 min) para iniciar o Guia Matinal
  useEffect(() => {
    const activeUserId = workspace?.user.id;
    if (!activeUserId || isAdminRoute) return;

    const todayIsoNow = getLocalIsoDate();
    const todayLogNow = workspace.logs.find((l) => l.date === todayIsoNow);
    if (runnerOpen || todayLogNow?.routineCompleted) {
      if (loadPostWakeReminderState(activeUserId)) {
        cancelPostWakeGuideReminders();
      }
      return;
    }

    const firstName =
      workspace.user.preferences.careProfile?.userNickname ||
      workspace.user.fullName.split(' ')[0] ||
      'Campeão';

    const evaluatePostWakeStep = () => {
      if (isGuidePlayingRef.current) return;
      const state = loadPostWakeReminderState(activeUserId);
      if (!state) return;
      const elapsedMinutes = (Date.now() - state.wakeAtMs) / 60_000;
      if (elapsedMinutes < 5) return;

      const steps = buildMorningGuideReminderSteps(firstName);
      // Encontra a etapa mais recente já vencida que ainda não foi exibida
      const dueSteps = steps.filter((s) => elapsedMinutes >= s.delayMinutes);
      const latestDue = dueSteps[dueSteps.length - 1];
      if (!latestDue || latestDue.step <= state.lastShownStep) {
        if (elapsedMinutes >= 42) {
          savePostWakeReminderState(null);
        }
        return;
      }

      savePostWakeReminderState({
        ...state,
        lastShownStep: latestDue.step,
      });
      setActiveMorningGuideReminder(latestDue);
      const soundPreset =
        workspace.user.preferences.careProfile?.notificationSound ?? 'brisa_suave';
      playNotificationSound(soundPreset);
      if (!isNativePlatformApp()) {
        void showNativeNotification(
          latestDue.title,
          `${latestDue.body} — Toque para fazer o Guia Matinal.`,
          `ruptura-post-wake-${latestDue.step}`,
          '/?openRunner=1'
        );
      }
    };

    evaluatePostWakeStep();
    const timer = window.setInterval(evaluatePostWakeStep, 15_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        evaluatePostWakeStep();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [
    workspace?.user.id,
    workspace?.user.fullName,
    workspace?.user.preferences.careProfile,
    workspace?.logs,
    runnerOpen,
    isAdminRoute,
    cancelPostWakeGuideReminders,
    openMorningGuideDirect,
  ]);

  // Activity ping for Absence-Rescue AI + ServiceWorker / URL Alarm Listener
  useEffect(() => {
    const activeUserId = workspace?.user.id;
    if (!activeUserId || isAdminRoute) return;

    const pingActivity = () => {
      void apiFetch('/api/care/ping', { method: 'POST' }).catch(() => {});
    };
    pingActivity();

    const checkPendingNativeAlarm = () => {
      if (!isNativePlatformApp()) return;
      void consumePendingNativeAlarmLaunch().then((nativeAlarmId) => {
        if (!nativeAlarmId) return;
        if (snoozeTimerRef.current !== null) {
          window.clearTimeout(snoozeTimerRef.current);
          snoozeTimerRef.current = null;
        }
        launchedFromAlarmRef.current = true;
        const care = normalizeCareProfile(careProfileRef.current);
        const found = care.alarms.find((a) => a.id === nativeAlarmId);
        if (found) {
          setActiveAlarmModal({
            alarm: found,
            startInAngryMode: false,
          });
        }
      });
      void consumePendingNativeOpenRunner().then((shouldOpenRunner) => {
        if (shouldOpenRunner) {
          openMorningGuideDirect();
        }
      });
    };

    const onOpenGuideGlobalEvent = () => {
      openMorningGuideDirect();
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        pingActivity();
        checkPendingNativeAlarm();
      }
    };
    const onWindowFocus = () => {
      checkPendingNativeAlarm();
    };
    const onNativeAlarmLaunchEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ alarmId?: string }>).detail;
      const alarmId = detail?.alarmId;
      if (!alarmId) {
        checkPendingNativeAlarm();
        return;
      }
      launchedFromAlarmRef.current = true;
      const care = normalizeCareProfile(careProfileRef.current);
      const found = care.alarms.find((a) => a.id === alarmId);
      if (found) {
        setActiveAlarmModal({
          alarm: found,
          startInAngryMode: false,
        });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onWindowFocus);
    window.addEventListener('ruptura:native-alarm-launch', onNativeAlarmLaunchEvent);
    window.addEventListener('ruptura:open-morning-guide', onOpenGuideGlobalEvent);
    const onTaskReminderOpen = (ev: Event) => {
      const detail = (ev as CustomEvent<{ guideScope?: 'morning' | 'daily' }>).detail;
      setRunnerGuideScope(detail?.guideScope === 'daily' ? 'daily' : 'morning');
      setRunnerOpen(true);
    };
    window.addEventListener('ruptura:task-reminder-open', onTaskReminderOpen);

    const removeNativeNotifListener = addNativeAlarmNotificationListener(
      ({ alarmId, angryPhrase }) => {
        if (snoozeTimerRef.current !== null) {
          window.clearTimeout(snoozeTimerRef.current);
          snoozeTimerRef.current = null;
        }
        launchedFromAlarmRef.current = true;
        const care = normalizeCareProfile(careProfileRef.current);
        const found = care.alarms.find((a) => a.id === alarmId);
        if (found) {
          setActiveAlarmModal({
            alarm: found,
            startInAngryMode: false,
            customAngryPhrase: angryPhrase,
          });
        }
      },
      () => {
        openMorningGuideDirect();
      },
      () => {
        openJournalDirect();
      }
    );

    // Check URL query ?alarmId=...&snooze=1 or ?openRunner=1 or ?openJournal=1
    const params = new URLSearchParams(window.location.search);
    const urlAlarmId = params.get('alarmId');
    const urlOpenRunner = params.get('openRunner') === '1';
    const urlOpenJournal = params.get('openJournal') === '1';
    if (urlOpenJournal) {
      openJournalDirect();
      params.delete('openJournal');
      window.history.replaceState({ rupturaBackGuard: true }, '', `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash}`);
    } else if (urlOpenRunner) {
      openMorningGuideDirect();
      params.delete('openRunner');
      window.history.replaceState({ rupturaBackGuard: true }, '', `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash}`);
    } else if (urlAlarmId) {
      launchedFromAlarmRef.current = true;
      const care = normalizeCareProfile(careProfileRef.current);
      const found = care.alarms.find((a) => a.id === urlAlarmId);
      if (found) {
        setActiveAlarmModal({
          alarm: found,
          startInAngryMode: params.get('snooze') === '1',
        });
      }
      params.delete('alarmId');
      params.delete('snooze');
      window.history.replaceState({ rupturaBackGuard: true }, '', `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash}`);
    } else {
      checkPendingNativeAlarm();
    }

    // Listen for ServiceWorker postMessage when clicking "Soneca" on Push while tab is open
    const onSwMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        alarmId?: string;
        fromSnooze?: boolean;
        angryPhrase?: string;
        action?: 'complete' | 'skip' | 'stop';
        taskId?: string | null;
      };
      if (data?.type === 'RUPTURA_TRIGGER_ALARM' && data.alarmId) {
        const care = normalizeCareProfile(careProfileRef.current);
        const found = care.alarms.find((a) => a.id === data.alarmId);
        if (found) {
          setActiveAlarmModal({
            alarm: found,
            startInAngryMode: Boolean(data.fromSnooze),
            customAngryPhrase: data.angryPhrase || undefined,
          });
        }
      } else if (data?.type === 'RUPTURA_OPEN_RUNNER') {
        openMorningGuideDirect();
      } else if (data?.type === 'RUPTURA_OPEN_JOURNAL') {
        openJournalDirect();
      } else if (data?.type === 'RUPTURA_GUIDE_ACTION' && data.action) {
        window.dispatchEvent(
          new CustomEvent('ruptura:guide-notification-action', {
            detail: { action: data.action, taskId: data.taskId || undefined },
          })
        );
      }
    };
    navigator.serviceWorker?.addEventListener('message', onSwMessage);

    // Client-side local alarm clock monitor (every 20s)
    // No Android/iOS nativo o agendador nativo já dispara o alarme — evita disparo duplo em foreground.
    const checkLocalAlarms = () => {
      if (isNativePlatformApp()) return;
      const care = normalizeCareProfile(careProfileRef.current);
      const now = new Date();
      const iso = getLocalIsoDate(now);
      const dayOfWeek = now.getDay();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      for (const alarm of care.alarms) {
        if (!alarm.enabled) continue;
        if (!alarm.daysOfWeek.includes(dayOfWeek)) continue;
        if (alarm.time !== hhmm) continue;

        const key = `ruptura_alarm_fired:${activeUserId}:${alarm.id}:${iso}:${hhmm}`;
        try {
          if (window.localStorage.getItem(key)) continue;
          window.localStorage.setItem(key, '1');
        } catch {
          // ignore storage errors
        }
        setActiveAlarmModal((prev) =>
          prev ?? {
            alarm,
            startInAngryMode: false,
          }
        );
        break;
      }
    };
    checkLocalAlarms();
    const alarmTimer = window.setInterval(checkLocalAlarms, 20_000);

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onWindowFocus);
      window.removeEventListener('ruptura:native-alarm-launch', onNativeAlarmLaunchEvent);
      window.removeEventListener('ruptura:open-morning-guide', onOpenGuideGlobalEvent);
      window.removeEventListener('ruptura:task-reminder-open', onTaskReminderOpen);
      removeNativeNotifListener();
      navigator.serviceWorker?.removeEventListener('message', onSwMessage);
      window.clearInterval(alarmTimer);
    };
  }, [workspace?.user.id, isAdminRoute]);

  // Sequência de Abertura ao Entrar no App (Estilo Jogo):
  // 1º Mensagem do Dia Personalizada pela IA entre "" (1ª vez que abre o app no dia) -> "Iniciar meu dia"
  // 2º Animação Isolada de Ofensivas Individuais (sempre inicia com o app) ->
  // 3º Quadro dos Sonhos flutuante (sempre inicia com o app se o usuário tiver criado seu quadro) -> Tela Inicial
  const currentLocalDateKey = getLocalIsoDate();
  useEffect(() => {
    if (!workspace || isAdminRoute || activeAlarmModal || launchedFromAlarmRef.current) return;
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('alarmId')) {
      return;
    }
    const u = workspace.user;
    const needsAvatar = u.preferences.avatarSetupDone === false;
    const normalizedCare = normalizeCareProfile(u.preferences.careProfile);
    const needsCare =
      !normalizedCare.careSetupDone ||
      (normalizedCare.careSetupVersion ?? 0) < CARE_SETUP_CURRENT_VERSION;
    if (needsAvatar || needsCare) return;

    const todayKey = currentLocalDateKey;
    const checkSig = `${u.id}:${todayKey}`;
    if (dailyIntroCheckedRef.current === checkSig) return;
    dailyIntroCheckedRef.current = checkSig;

    let seenDailyWelcomeToday = false;
    try {
      seenDailyWelcomeToday =
        window.localStorage.getItem(`ruptura_daily_welcome_seen:${u.id}:${todayKey}`) === '1';
    } catch {
      seenDailyWelcomeToday = false;
    }

    if (!seenDailyWelcomeToday) {
      setDailyWelcomeOpen(true);
    } else if (u.totalCompletedDays === 0 && !u.preferences.onboardingCompleted) {
      // Conta nova aguardando configuração inicial: vai direto para o QuickOnboardingModal
      return;
    } else {
      setStreakIntroOpen(true);
    }
  }, [workspace, isAdminRoute, activeAlarmModal, currentLocalDateKey]);

  // Auditoria automática de permissões reais no Android/iOS (detecta reinstalação, nova permissão ou revogação no SO)
  useEffect(() => {
    if (!workspace || isAdminRoute || !isNativePlatformApp()) return;
    if (dailyWelcomeOpen || streakIntroOpen || visionBoardOpen || activeAlarmModal || pendingRelease) {
      return;
    }
    const u = workspace.user;
    const needsAvatar = u.preferences.avatarSetupDone === false;
    const normalizedCare = normalizeCareProfile(u.preferences.careProfile);
    const needsCare =
      !normalizedCare.careSetupDone ||
      (normalizedCare.careSetupVersion ?? 0) < CARE_SETUP_CURRENT_VERSION;
    if (needsAvatar || needsCare) return;

    let cancelled = false;
    const verifyNativePermissions = async () => {
      try {
        const status = await getNativeAlarmPermissions();
        if (cancelled) return;
        const missing = hasMissingCriticalNativePermissions(status);
        setAlarmPermsMandatory(missing);
        if (missing && !nativePermsSkippedSessionRef.current) {
          setAlarmPermsOpen(true);
        }
      } catch {
        // ignore
      }
    };

    void verifyNativePermissions();
    const onResume = () => {
      if (document.visibilityState === 'visible') {
        void verifyNativePermissions();
      }
    };
    document.addEventListener('visibilitychange', onResume);
    window.addEventListener('focus', onResume);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onResume);
      window.removeEventListener('focus', onResume);
    };
  }, [
    workspace,
    isAdminRoute,
    dailyWelcomeOpen,
    streakIntroOpen,
    visionBoardOpen,
    activeAlarmModal,
    pendingRelease,
  ]);

  function handleDailyWelcomeStart() {
    setDailyWelcomeOpen(false);
    if (dailyWelcomeReviewOnly) {
      setDailyWelcomeReviewOnly(false);
      return;
    }
    if (workspace) {
      try {
        const todayKey = getLocalIsoDate();
        window.localStorage.setItem(
          `ruptura_daily_welcome_seen:${workspace.user.id}:${todayKey}`,
          '1'
        );
      } catch {
        // ignore storage errors
      }
    }
    setStreakIntroOpen(true);
  }

  function handleStreakIntroStart() {
    setStreakIntroOpen(false);
    setWeeklySummaryOpen(false);
    if (!workspace) return;
    const vb = normalizeVisionBoard(workspace.user.preferences.visionBoard);
    if (vb.configured && vb.items.length > 0) {
      setVisionBoardEditMode(false);
      setVisionBoardIntroMode(true);
      setVisionBoardOpen(true);
    } else if (shouldPromptAlarmPermissions()) {
      setAlarmPermsOpen(true);
    }
  }

  function markDailyIntroDone() {
    const wasIntro = visionBoardIntroMode;
    setStreakIntroOpen(false);
    setWeeklySummaryOpen(false);
    setVisionBoardIntroMode(false);
    setVisionBoardOpen(false);
    if (wasIntro && shouldPromptAlarmPermissions()) {
      setAlarmPermsOpen(true);
    }
  }

  async function handleSaveVisionBoard(nextBoard: NonNullable<UserPreferences['visionBoard']>) {
    if (!workspace) return;
    const nextPrefs: UserPreferences = {
      ...workspace.user.preferences,
      visionBoard: nextBoard,
    };
    await handleSaveProfile({ preferences: nextPrefs });
  }

  function openVisionBoardManual(editMode = false) {
    setVisionBoardIntroMode(false);
    setVisionBoardEditMode(editMode);
    setVisionBoardOpen(true);
  }

  function openJournalForDate(date?: string) {
    setJournalTargetDate(date || getLocalIsoDate());
    setActiveTab('journal');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  const OFFLINE_CACHE_KEY = 'ruptura_offline_workspace_v1';

  const persistOfflineWorkspace = useCallback((data: WorkspacePayload | null) => {
    try {
      if (!data) {
        window.localStorage.removeItem(OFFLINE_CACHE_KEY);
      } else {
        window.localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(data));
      }
    } catch {
      // Ignore quota/private mode errors
    }
  }, []);

  const workspaceReqSeqRef = useRef(0);
  const claimingCalendarRef = useRef(false);

  const loadWorkspace = useCallback(async () => {
    const seq = ++workspaceReqSeqRef.current;
    try {
      const data = await apiFetch<WorkspacePayload>('/api/workspace');
      if (seq !== workspaceReqSeqRef.current) return;
      const nextSig = JSON.stringify(data);
      if (nextSig !== lastWorkspaceSigRef.current) {
        lastWorkspaceSigRef.current = nextSig;
        setWorkspace(data);
        persistOfflineWorkspace(data);
      }
      if (typeof data.onlineCount === 'number') {
        setOnlineCount(data.onlineCount);
      }
    } catch (err) {
      if (seq !== workspaceReqSeqRef.current) return;
      if (err instanceof ApiError && err.status === 401) {
        setStoredToken(null);
        setWorkspace(null);
        persistOfflineWorkspace(null);
      }
    } finally {
      setBootLoading(false);
    }
  }, [persistOfflineWorkspace]);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      // Se o usuário chegou por um link de recuperação de senha (#access_token=...&type=recovery),
      // prioriza a tela de redefinição de senha em AuthView mesmo que já exista uma sessão anterior no navegador.
      try {
        const hash = window.location.hash.replace(/^#/, '');
        if (hash) {
          const hp = new URLSearchParams(hash);
          if (hp.get('type') === 'recovery' && hp.get('access_token')) {
            setWorkspace(null);
            setBootLoading(false);
            return;
          }
        }
      } catch {
        // ignore hash parse errors
      }
      try {
        const res = await apiFetch<{ authenticated: boolean; workspace?: WorkspacePayload }>(
          '/api/auth/session'
        );
        if (!active) return;
        if (res.authenticated && res.workspace) {
          lastWorkspaceSigRef.current = JSON.stringify(res.workspace);
          setWorkspace(res.workspace);
          persistOfflineWorkspace(res.workspace);
          if (typeof res.workspace.onlineCount === 'number') {
            setOnlineCount(res.workspace.onlineCount);
          }
        } else {
          setStoredToken(null);
          setWorkspace(null);
          persistOfflineWorkspace(null);
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          setStoredToken(null);
          setWorkspace(null);
          persistOfflineWorkspace(null);
        } else {
          // Offline / erro de rede: restaura último workspace em cache para leitura offline
          try {
            const cachedRaw = window.localStorage.getItem(OFFLINE_CACHE_KEY);
            if (cachedRaw) {
              const cached = JSON.parse(cachedRaw) as WorkspacePayload;
              if (cached?.user?.id) {
                setWorkspace(cached);
              }
            }
          } catch {
            // Ignore malformed cache
          }
        }
      } finally {
        if (active) setBootLoading(false);
      }
    }
    void restoreSession();
    return () => {
      active = false;
    };
  }, [persistOfflineWorkspace]);

  const currentTheme = workspace?.user.preferences.theme ?? 'auroral-dark';
  const currentAccent = workspace?.user.preferences.accent ?? 'amber';

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', currentTheme);
    root.setAttribute('data-accent', currentAccent);
    const dark = isDarkTheme(currentTheme);
    if (dark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', dark ? '#0b101b' : '#f8f5ef');
    }
  }, [currentTheme, currentAccent]);

  const workspaceRef = useRef<WorkspacePayload | null>(null);
  useEffect(() => {
    workspaceRef.current = workspace;
    if (workspace) {
      persistOfflineWorkspace(workspace);
    }
  }, [workspace, persistOfflineWorkspace]);

  useEffect(() => {
    if (!workspace?.user.id) return;

    const evaluateNow = () => {
      const ws = workspaceRef.current;
      if (!ws) return;
      const activeUser = ws.user;
      const now = new Date();
      const activeTasks = getScheduledActiveTasksForDate(ws.tasks, getLocalIsoDate(now));
      const todayIsoNow = getLocalIsoDate(now);
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      const currentTimeHHMM = `${hh}:${mm}`;
      const storageKey = `ruptura_reminder_fired:${activeUser.id}`;
      let lastFiredDate: string | null = null;
      try {
        lastFiredDate = window.localStorage.getItem(storageKey);
      } catch {
        lastFiredDate = null;
      }

      const todayLogNow = ws.logs.find((l) => l.date === todayIsoNow);
      const completedSet = new Set(todayLogNow?.completedTaskIds ?? []);
      const completedCount = activeTasks.filter((t) => completedSet.has(t.id)).length;
      const routineCompleted = Boolean(todayLogNow?.routineCompleted);

      if (
        shouldFireScheduledReminder({
          reminderEnabled: activeUser.preferences.reminderEnabled,
          reminderTime: activeUser.preferences.reminderTime || '05:35',
          currentTimeHHMM,
          todayIso: todayIsoNow,
          lastFiredDate,
          routineCompleted,
        })
      ) {
        const nextPending = activeTasks.find((t) => !completedSet.has(t.id));
        const reminderMsg = evaluateContextualReminder({
          userName: activeUser.fullName,
          completedCount,
          totalCount: activeTasks.length,
          nmaScore: todayLogNow?.nmaScore ?? 1,
          streak: activeUser.streak,
          nextPendingTitle: nextPending?.title,
        });
        try {
          window.localStorage.setItem(storageKey, todayIsoNow);
        } catch {
          // Ignore storage quota errors
        }
        fireMotivationalAlert(reminderMsg.headline, reminderMsg.body);
      }
    };

    evaluateNow();
    const timer = window.setInterval(evaluateNow, 30000);
    return () => window.clearInterval(timer);
  }, [
    workspace?.user.id,
    workspace?.user.preferences.reminderEnabled,
    workspace?.user.preferences.reminderTime,
    fireMotivationalAlert,
  ]);

  useRealtimeSync({
    enabled: Boolean(workspace) && !isAdminRoute,
    onFeedNew: (post) => {
      setWorkspace((prev) => {
        if (!prev) return prev;
        if (prev.communityFeed.some((p) => p.id === post.id)) return prev;
        return { ...prev, communityFeed: [post, ...prev.communityFeed] };
      });
    },
    onFeedLiked: (postId, likesCount) => {
      setWorkspace((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          communityFeed: prev.communityFeed.map((p) =>
            p.id === postId ? { ...p, likesCount } : p
          ),
        };
      });
    },
    onLeaderboardUpdate: (leaderboard) => {
      setWorkspace((prev) => (prev ? { ...prev, leaderboard } : prev));
    },
    onGroupUpdated: () => {
      void loadWorkspace();
    },
    onWorkspaceSync: () => {
      void loadWorkspace();
    },
    onPresenceCount: (count) => {
      setOnlineCount(count);
    },
    onSocialNotification: (toast) => {
      pushCornerToast(toast);
      const soundPreset = workspace?.user.preferences.careProfile?.notificationSound ?? 'brisa_suave';
      playNotificationSound(soundPreset);
      void showNativeNotification(toast.title, toast.body, `ruptura-social-${toast.id}`);
    },
    onPactNudge: ({ pactId, fromName, message }) => {
      triggerHaptic('combo');
      const soundPreset = workspace?.user.preferences.careProfile?.notificationSound ?? 'brisa_suave';
      playNotificationSound(soundPreset);
      pushCornerToast({
        id: `pact-nudge-${pactId}-${Date.now()}`,
        title: `⚡ ${fromName} te mandou energia!`,
        body: message,
        category: 'social',
        createdAt: new Date().toISOString(),
      });
      void refreshLeagueAndPacts();
    },
    onPactUpdated: () => {
      void refreshLeagueAndPacts();
    },
    onAlarmTrigger: ({ alarmId, angryPhrase }) => {
      if (!workspace) return;
      const care = normalizeCareProfile(workspace.user.preferences.careProfile);
      const found = care.alarms.find((a) => a.id === alarmId);
      if (!found) return;
      const now = new Date();
      const iso = getLocalIsoDate(now);
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const key = `ruptura_alarm_fired:${workspace.user.id}:${found.id}:${iso}:${hhmm}`;
      try {
        window.localStorage.setItem(key, '1');
      } catch {
        // ignore storage errors
      }
      setActiveAlarmModal((prev) => {
        if (prev && prev.alarm.id === found.id) {
          return prev;
        }
        return {
          alarm: found,
          startInAngryMode: false,
          customAngryPhrase: angryPhrase,
        };
      });
    },
    onAppUpdateAvailable: (release) => {
      void evaluateValidatedRelease(release, { forceBlock: true });
      if (isNativePlatformApp()) {
        void notifyNativeAppUpdate(release.versionTag, release.notes);
      } else {
        void showNativeNotification(
          `🚀 Atualização Obrigatória (${release.versionTag})`,
          release.notes,
          `ruptura-release-${release.versionTag}`
        );
      }
    },
  });

  const handleRequestHistoryRange = useCallback(async (start: string, end: string) => {
    const rangeData = await fetchHistoryRange(start, end);
    setWorkspace((prev) => {
      if (!prev) return prev;
      const logMap = new Map(prev.logs.map((l) => [l.date, l]));
      for (const l of rangeData.logs) logMap.set(l.date, l);
      const journalMap = new Map(prev.journals.map((j) => [j.date, j]));
      for (const j of rangeData.journals) journalMap.set(j.date, j);
      return {
        ...prev,
        logs: Array.from(logMap.values()).sort((a, b) => b.date.localeCompare(a.date)),
        journals: Array.from(journalMap.values()).sort((a, b) => b.date.localeCompare(a.date)),
      };
    });
  }, []);

  const handleLoadMoreFeed = useCallback(async () => {
    const lastPost = workspace?.communityFeed[workspace.communityFeed.length - 1];
    if (!lastPost) return;
    const res = await fetchMoreCommunityFeed(lastPost.createdAt, 20);
    setWorkspace((prev) => {
      if (!prev) return prev;
      const seen = new Set(prev.communityFeed.map((p) => p.id));
      const merged = [...prev.communityFeed, ...res.posts.filter((p) => !seen.has(p.id))];
      return {
        ...prev,
        communityFeed: merged,
        communityFeedHasMore: res.hasMore,
      };
    });
  }, [workspace?.communityFeed]);

  function notifyNewMedals(codes?: string[], userSnapshot?: WorkspacePayload['user']) {
    if (!codes || codes.length === 0) return;
    const activeUser = userSnapshot || workspace?.user;
    for (const code of codes) {
      const medal = MEDAL_CATALOG.find((m) => m.code === code);
      if (!medal) continue;
      triggerCelebration({
        kind: 'medal',
        title: `Medalha: ${medal.title}`,
        subtitle: medal.description,
        badgeText: `Nível ${medal.tier.toUpperCase()}`,
        medalTier: medal.tier,
        confetti: true,
        avatars: activeUser
          ? [
              {
                name: activeUser.fullName.split(' ')[0],
                avatar: activeUser.avatar,
                streak: activeUser.streak,
              },
            ]
          : undefined,
      });
    }
  }

  const resetClientSessionState = useCallback(() => {
    clearUiTimers();
    if (snoozeTimerRef.current !== null) {
      window.clearTimeout(snoozeTimerRef.current);
      snoozeTimerRef.current = null;
    }
    void cancelNativeSnooze();
    cancelPostWakeGuideReminders();
    resetPushSyncState();
    setStoredToken(null);
    persistOfflineWorkspace(null);
    lastWorkspaceSigRef.current = '';
    try {
      window.sessionStorage.removeItem('ruptura_active_tab_v1');
      window.sessionStorage.removeItem('ruptura_journal_date_v1');
      // Remove rascunhos de tarefas e diário de qualquer conta para impedir vazamento em dispositivo compartilhado
      for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
        const k = window.sessionStorage.key(i);
        if (k && k.startsWith('ruptura_tasks_manager_draft')) {
          window.sessionStorage.removeItem(k);
        }
      }
      for (let i = window.localStorage.length - 1; i >= 0; i--) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith('ruptura_journal_draft:')) {
          window.localStorage.removeItem(k);
        }
      }
    } catch {
      // ignore
    }
    setWorkspace(null);
    setToastQueue([]);
    setCelebrations([]);
    setMotivationalAlert(null);
    setActiveAlarmModal(null);
    setRunnerOpen(false);
    setVisionBoardOpen(false);
    setVisionBoardEditMode(false);
    setVisionBoardIntroMode(false);
    setDailyWelcomeOpen(false);
    setDailyWelcomeReviewOnly(false);
    setStreakIntroOpen(false);
    setWeeklySummaryOpen(false);
    setAlarmPermsOpen(false);
    setJournalTargetDate(undefined);
    dailyIntroCheckedRef.current = null;
    launchedFromAlarmRef.current = false;
    // Cancela alarmes e lembretes nativos no dispositivo ao encerrar sessão (evita vazamento entre contas)
    void syncAlarmsWithNativeDevice([], '');
    void syncNativeEveningJournalReminders(true, '', true);
    void syncNativeTaskReminders([]);
    setActiveTab('today');
  }, [clearUiTimers, persistOfflineWorkspace]);

  async function handleLogout() {
    await unsubscribeFromWebPush().catch(() => {});
    await apiFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    resetClientSessionState();
  }

  async function handleToggleTask(taskId: string, date: string, addedMinutes?: number) {
    const activeTasks = getScheduledActiveTasksForDate(workspace?.tasks ?? [], date, 'morning');
    const activeIds = new Set(activeTasks.map((t) => t.id));
    const prevLog = workspace?.logs.find((l) => l.date === date);
    const prevCompletedIds = new Set(prevLog?.completedTaskIds ?? []);
    const prevCompletedCount = Array.from(prevCompletedIds).filter((id) => activeIds.has(id)).length;
    const taskObj = activeTasks.find((t) => t.id === taskId) || workspace?.tasks.find((t) => t.id === taskId);
    const isMorningTask = activeIds.has(taskId);

    const prevXp = workspace?.user.xp ?? 0;
    workspaceReqSeqRef.current += 1;
    const updated = await apiFetch<
      WorkspacePayload & {
        goldGain?: number;
        unlockedStreakItem?: { id: string; name: string; subtitle: string; badge: string } | null;
      }
    >('/api/daily-logs/toggle-task', {
      method: 'POST',
      body: JSON.stringify({ taskId, date, addedMinutes }),
    });
    const actualXpDelta = Math.max(0, updated.user.xp - prevXp);
    setWorkspace((prev) => (prev ? { ...prev, ...updated } : updated));
    notifyNewMedals(updated.newlyUnlockedMedals, updated.user);

    const nextLog = updated.logs.find((l) => l.date === date);
    const nextCompletedSet = new Set(nextLog?.completedTaskIds ?? []);
    const nextCompletedCount = (nextLog?.completedTaskIds ?? []).filter((id) => activeIds.has(id)).length;
    const justCompletedThisTask = nextCompletedSet.has(taskId) && !prevCompletedIds.has(taskId);
    const completedAllNow =
      isMorningTask &&
      activeIds.size > 0 &&
      nextCompletedCount >= activeIds.size &&
      prevCompletedCount < activeIds.size;

    if (completedAllNow) {
      triggerCelebration({
        kind: 'victory_day',
        title: updated.unlockedStreakItem
          ? `Ofensiva + Item Desbloqueado: ${updated.unlockedStreakItem.name}! 🏆`
          : 'Ritual Matinal Concluído! 🏆',
        subtitle: updated.unlockedStreakItem
          ? `${updated.unlockedStreakItem.subtitle} — Ofensiva de ${updated.user.streak} dia(s) concluída!`
          : `Todas as ${activeIds.size} práticas do Protocolo de Ativação concluídas! Ofensiva atual: ${updated.user.streak} dia(s).`,
        badgeText: updated.unlockedStreakItem
          ? `Prêmio de Ofensiva · ${updated.unlockedStreakItem.badge}`
          : 'Ritual 100% Vencido',
        xpReward: actualXpDelta > 0 ? actualXpDelta : undefined,
        goldReward:
          typeof updated.goldGain === 'number' && updated.goldGain > 0
            ? updated.goldGain
            : undefined,
        confetti: true,
        avatars: [
          {
            name: updated.user.fullName.split(' ')[0],
            avatar: updated.user.avatar,
            streak: updated.user.streak,
          },
        ],
      });

      const prevStreak = workspace?.user.streak ?? 0;
      if (updated.user.streak > prevStreak && [3, 7, 10, 14, 20, 21, 30, 60, 100].includes(updated.user.streak)) {
        triggerCelebration({
          kind: 'streak_milestone',
          title: `Ofensiva de ${updated.user.streak} Dias! 🔥`,
          subtitle: 'Consistência inabalável — sua chama matinal está subindo de patamar!',
          badgeText: 'Marco de Ofensiva',
          confetti: true,
        });
      }
    } else if (justCompletedThisTask && taskObj) {
      triggerCelebration({
        kind: 'task_done',
        title: `Etapa Concluída: ${taskObj.title}`,
        subtitle: isMorningTask
          ? `${nextCompletedCount}/${activeIds.size} práticas matinais finalizadas (${Math.round((nextCompletedCount / Math.max(1, activeIds.size)) * 100)}%).`
          : 'Tarefa da Rotina Diária concluída (não altera sua ofensiva matinal).',
        xpReward: actualXpDelta > 0 ? actualXpDelta : undefined,
        goldReward:
          typeof updated.goldGain === 'number' && updated.goldGain > 0
            ? updated.goldGain
            : undefined,
      });
    }

    if (workspace && date === getLocalIsoDate()) {
      const milestone = buildMilestoneMotivationalAlert({
        userName: updated.user.fullName,
        prevCompletedCount,
        nextCompletedCount,
        totalTasks: activeIds.size,
        streak: updated.user.streak,
      });
      if (milestone) {
        fireMotivationalAlert(milestone.title, milestone.body);
      }
    }
  }

  async function handleToggleWakeStep(step: number, date: string) {
    const prevLog = workspace?.logs.find((l) => l.date === date);
    const hadStep = (prevLog?.wakeStepsCompleted ?? []).includes(step);
    const updated = await apiFetch<WorkspacePayload & { goldGain?: number }>('/api/daily-logs/wake-step', {
      method: 'POST',
      body: JSON.stringify({ step, date }),
    });
    setWorkspace((prev) => (prev ? { ...prev, ...updated } : updated));
    notifyNewMedals(updated.newlyUnlockedMedals, updated.user);

    const nextLog = updated.logs.find((l) => l.date === date);
    if (!hadStep) {
      const isNmaMax = (nextLog?.nmaScore ?? 1) >= 6;
      triggerCelebration({
        kind: isNmaMax ? 'streak_milestone' : 'wake_step',
        title: isNmaMax ? 'Ignição Máxima · IDA 6/6! ⚡' : `Passo de Ignição #${step}`,
        subtitle: isNmaMax
          ? 'Todos os 5 passos do Protocolo de Ignição executados com disciplina máxima!'
          : `Índice de Despertar Ativo subiu para ${nextLog?.nmaScore ?? 1}/6.`,
        xpReward: 10,
        goldReward:
          typeof updated.goldGain === 'number' && updated.goldGain > 0
            ? updated.goldGain
            : GOLD_REWARDS.WAKE_STEP_COMPLETED,
        confetti: isNmaMax,
      });
    }
  }

  async function handleSaveProfile(payload: {
    fullName?: string;
    bio?: string;
    avatar?: AvatarConfig;
    preferences?: UserPreferences;
  }) {
    const res = await apiFetch<{ user: WorkspacePayload['user'] }>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setWorkspace((prev) => (prev ? { ...prev, user: res.user } : prev));
  }

  async function handleCreateTask(payload: Partial<MorningTask>) {
    const res = await apiFetch<{ tasks: MorningTask[] }>('/api/tasks', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setWorkspace((prev) => (prev ? { ...prev, tasks: res.tasks } : prev));
    triggerCelebration({
      kind: 'task_done',
      title:
        payload.routineScope === 'morning'
          ? 'Nova Tarefa Matinal Criada'
          : 'Nova Tarefa Diária Criada',
      subtitle: payload.title ? `"${payload.title}" adicionada à sua escalada.` : 'Prática adicionada.',
    });
  }

  async function handleUpdateTask(id: string, payload: Partial<MorningTask>) {
    const res = await apiFetch<{ tasks: MorningTask[] }>(`/api/tasks/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setWorkspace((prev) => (prev ? { ...prev, tasks: res.tasks } : prev));
  }

  async function handleDeleteTask(id: string) {
    const res = await apiFetch<{ tasks: MorningTask[] }>(`/api/tasks/${id}`, {
      method: 'DELETE',
    });
    setWorkspace((prev) => (prev ? { ...prev, tasks: res.tasks } : prev));
  }

  async function handleCreateGoal(payload: Partial<GoalLevel10>) {
    const res = await apiFetch<{ goals: GoalLevel10[] }>('/api/goals', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setWorkspace((prev) => (prev ? { ...prev, goals: res.goals } : prev));
    triggerCelebration({
      kind: 'task_done',
      title: 'Meta de Ápice Registrada! 🎯',
      subtitle: payload.title ? `"${payload.title}" sincronizada com seu Ritual Matinal.` : 'Nova meta criada.',
    });
  }

  async function handleUpdateGoal(id: string, payload: Partial<GoalLevel10>) {
    const existingGoal = workspace?.goals.find((g) => g.id === id);
    const res = await apiFetch<{
      goals: GoalLevel10[];
      user?: WorkspacePayload['user'];
      goldGain?: number;
      goalMonths?: number;
    }>(`/api/goals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            goals: res.goals,
            user: res.user ?? prev.user,
          }
        : prev
    );

    const updatedGoal = res.goals.find((g) => g.id === id);
    if (
      workspace &&
      existingGoal &&
      existingGoal.status !== 'achieved' &&
      updatedGoal?.status === 'achieved'
    ) {
      const months = res.goalMonths ?? 1;
      const earnedGold =
        typeof res.goldGain === 'number' && res.goldGain > 0
          ? res.goldGain
          : months * GOLD_REWARDS.GOAL_BASE_PER_MONTH;
      triggerCelebration({
        kind: 'goal_achieved',
        title: 'Meta de Ápice Cumprida! 🚀',
        subtitle: `Você atingiu 100% em "${updatedGoal.title}" (${months} ${
          months === 1 ? 'mês' : 'meses'
        } de jornada · +${earnedGold} Gold)!`,
        badgeText: 'Meta Alcançada',
        goldReward: earnedGold,
        confetti: true,
        avatars: [
          {
            name: workspace.user.fullName.split(' ')[0],
            avatar: workspace.user.avatar,
            streak: workspace.user.streak,
          },
        ],
      });

      const milestone = buildMilestoneMotivationalAlert({
        userName: workspace.user.fullName,
        prevCompletedCount: 0,
        nextCompletedCount: 0,
        totalTasks: 0,
        streak: workspace.user.streak,
        goalJustAchievedTitle: updatedGoal.title,
      });
      if (milestone) {
        fireMotivationalAlert(milestone.title, milestone.body);
      }
    }
  }

  async function handleDeleteGoal(id: string) {
    const res = await apiFetch<{ goals: GoalLevel10[] }>(`/api/goals/${id}`, {
      method: 'DELETE',
    });
    setWorkspace((prev) => (prev ? { ...prev, goals: res.goals } : prev));
  }

  async function handleCreateAffirmation(payload: Partial<AffirmationItem>) {
    const res = await apiFetch<{ affirmations: AffirmationItem[] }>('/api/affirmations', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setWorkspace((prev) => (prev ? { ...prev, affirmations: res.affirmations } : prev));
  }

  async function handleUpdateAffirmation(id: string, payload: Partial<AffirmationItem>) {
    const res = await apiFetch<{ affirmations: AffirmationItem[] }>(`/api/affirmations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    setWorkspace((prev) => (prev ? { ...prev, affirmations: res.affirmations } : prev));
  }

  async function handleDeleteAffirmation(id: string) {
    const res = await apiFetch<{ affirmations: AffirmationItem[] }>(`/api/affirmations/${id}`, {
      method: 'DELETE',
    });
    setWorkspace((prev) => (prev ? { ...prev, affirmations: res.affirmations } : prev));
  }

  async function handleSaveJournal(payload: {
    date: string;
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
    morningCheckIn?: MorningJournalCheckIn;
    sharedToFeed?: boolean;
  }, options?: { silent?: boolean }) {
    const prevXp = workspace?.user.xp ?? 0;
    const updated = await apiFetch<WorkspacePayload & { goldGain?: number }>('/api/journal', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setWorkspace((prev) => (prev ? { ...prev, ...updated } : updated));
    notifyNewMedals(updated.newlyUnlockedMedals, updated.user);
    if (!options?.silent) {
      const actualXpDelta = Math.max(0, (updated.user?.xp ?? prevXp) - prevXp);
      triggerCelebration({
        kind: 'task_done',
        title: 'Diário Pessoal Sincronizado ✍️',
        subtitle: `Registro de ${payload.date.split('-').reverse().join('/')} salvo com criptografia e privacidade.`,
        xpReward: actualXpDelta > 0 ? actualXpDelta : undefined,
        goldReward:
          typeof updated.goldGain === 'number' && updated.goldGain > 0 ? updated.goldGain : undefined,
      });
    }
  }

  async function handleToggleLike(postId: string) {
    const res = await apiFetch<{ postId: string; likesCount: number; likedByMe: boolean }>(
      `/api/community/posts/${postId}/like`,
      { method: 'POST' }
    );
    setWorkspace((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        communityFeed: prev.communityFeed.map((p) =>
          p.id === res.postId ? { ...p, likesCount: res.likesCount, likedByMe: res.likedByMe } : p
        ),
      };
    });
  }

  async function handleShareAchievement(achievementKey: string) {
    const res = await apiFetch<{
      communityFeed: WorkspacePayload['communityFeed'];
      user?: WorkspacePayload['user'];
      medals?: WorkspacePayload['medals'];
      newlyUnlockedMedals?: string[];
      goldGain?: number;
    }>('/api/community/posts', {
      method: 'POST',
      body: JSON.stringify({ achievementKey, clientDate: getLocalIsoDate() }),
    });
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            user: res.user ?? prev.user,
            communityFeed: res.communityFeed,
            medals: res.medals ?? prev.medals,
          }
        : prev
    );
    notifyNewMedals(res.newlyUnlockedMedals);
    triggerCelebration({
      kind: 'victory_day',
      title: 'Vitória Publicada no Hub! 🌟',
      subtitle: 'Seus seguidores e parceiros de ofensiva já podem comemorar com você!',
      badgeText: 'Conquista Compartilhada',
      goldReward: typeof res.goldGain === 'number' && res.goldGain > 0 ? res.goldGain : undefined,
      confetti: true,
      avatars: workspace?.user
        ? [
            {
              name: workspace.user.fullName.split(' ')[0],
              avatar: workspace.user.avatar,
              streak: workspace.user.streak,
            },
          ]
        : undefined,
    });
  }

  async function handleToggleGroupJoin(groupId: string) {
    const wasJoined = Boolean(workspace?.groups.find((g) => g.id === groupId)?.joinedByMe);
    const res = await apiFetch<{
      groups: WorkspacePayload['groups'];
      medals: WorkspacePayload['medals'];
      newlyUnlockedMedals?: string[];
    }>(`/api/community/groups/${groupId}/join`, { method: 'POST' });
    setWorkspace((prev) =>
      prev ? { ...prev, groups: res.groups, medals: res.medals } : prev
    );
    notifyNewMedals(res.newlyUnlockedMedals);

    const targetGroup = res.groups.find((g) => g.id === groupId);
    if (!wasJoined && targetGroup) {
      triggerCelebration({
        kind: 'group_achievement',
        title: `Bem-vindo ao Grupo "${targetGroup.name}"!`,
        subtitle: `Ofensiva coletiva da tribo: ${targetGroup.collectiveStreak} dias juntos com ${targetGroup.memberCount} integrante(s).`,
        badgeText: 'Conquista em Grupo',
        confetti: true,
        avatars: targetGroup.membersPreview.slice(0, 4).map((m) => ({
          name: m.fullName.split(' ')[0],
          avatar: m.avatar,
          streak: m.streak,
        })),
      });
    }
  }

  async function handleCreateGroup(payload: {
    name: string;
    focusArea: string;
    description: string;
    wakeUpWindow: string;
    visibility?: 'open' | 'private';
  }) {
    const res = await apiFetch<{
      groupId?: string;
      visibility?: 'open' | 'private';
      inviteCode?: string | null;
      groups: WorkspacePayload['groups'];
      medals: WorkspacePayload['medals'];
      newlyUnlockedMedals?: string[];
    }>('/api/community/groups', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setWorkspace((prev) =>
      prev ? { ...prev, groups: res.groups, medals: res.medals } : prev
    );
    notifyNewMedals(res.newlyUnlockedMedals);
    const createdGroup = res.groups.find((g) => g.id === res.groupId) ?? res.groups[res.groups.length - 1];
    triggerCelebration({
      kind: 'group_achievement',
      title: `Novo Grupo ${res.visibility === 'private' ? 'Privado' : 'Aberto'} Criado: "${payload.name}"!`,
      subtitle:
        res.visibility === 'private' && res.inviteCode
          ? `Código de convite gerado: ${res.inviteCode}. Compartilhe apenas com quem você convidar!`
          : 'Convide parceiros para somarem ofensivas, metas e registros no quadro da tribo.',
      badgeText: res.visibility === 'private' ? 'Tribo Privada Ativa' : 'Tribo Aberta Ativa',
      confetti: true,
      avatars: createdGroup?.membersPreview.slice(0, 4).map((m) => ({
        name: m.fullName.split(' ')[0],
        avatar: m.avatar,
        streak: m.streak,
      })),
    });
  }

  async function handleJoinGroupByCode(inviteCode: string) {
    const res = await apiFetch<{
      status: 'already_member' | 'joined';
      groupId: string;
      groups: WorkspacePayload['groups'];
      medals: WorkspacePayload['medals'];
      newlyUnlockedMedals?: string[];
    }>('/api/community/groups/join-by-code', {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    });
    setWorkspace((prev) =>
      prev ? { ...prev, groups: res.groups, medals: res.medals } : prev
    );
    notifyNewMedals(res.newlyUnlockedMedals);

    const targetGroup = res.groups.find((g) => g.id === res.groupId);
    if (res.status === 'joined' && targetGroup) {
      triggerCelebration({
        kind: 'group_achievement',
        title: `Acesso Liberado: "${targetGroup.name}"!`,
        subtitle: `Você entrou via convite (${targetGroup.memberCount} integrante(s) ativo(s)).`,
        badgeText: 'Grupo Privado Desbloqueado',
        confetti: true,
        avatars: targetGroup.membersPreview.slice(0, 4).map((m) => ({
          name: m.fullName.split(' ')[0],
          avatar: m.avatar,
          streak: m.streak,
        })),
      });
    }
    return res;
  }

  async function handleToggleFollow(targetUserId: string) {
    const res = await apiFetch<{
      following: boolean;
      socialConnections: WorkspacePayload['socialConnections'];
    }>(`/api/community/follows/${targetUserId}/toggle`, { method: 'POST' });
    setWorkspace((prev) =>
      prev ? { ...prev, socialConnections: res.socialConnections } : prev
    );
    const partner = res.socialConnections?.find((c) => c.userId === targetUserId);
    if (res.following && partner && workspace?.user) {
      triggerCelebration({
        kind: 'duo_achievement',
        title: `Ofensiva em Dupla com ${partner.fullName.split(' ')[0]}! 🤝`,
        subtitle: `Chama combinada de ${partner.combinedStreak} dias (${partner.isMutualFriend ? 'Amizade Mútua' : 'Seguindo'}).`,
        badgeText: 'Parceria em Dupla',
        confetti: true,
        avatars: [
          {
            name: workspace.user.fullName.split(' ')[0],
            avatar: workspace.user.avatar,
            streak: workspace.user.streak,
          },
          {
            name: partner.fullName.split(' ')[0],
            avatar: partner.avatar,
            streak: partner.streak,
          },
        ],
      });
    }
  }

  async function handleCreateChallenge(payload: {
    title: string;
    description: string;
    challengeType: string;
    lifeArea: string;
    targetValue: number;
    metricLabel: string;
    targetDate: string;
    groupId?: string | null;
  }) {
    const res = await apiFetch<{
      challenges: WorkspacePayload['challenges'];
    }>('/api/community/challenges', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setWorkspace((prev) =>
      prev ? { ...prev, challenges: res.challenges } : prev
    );
    triggerCelebration({
      kind: 'group_achievement',
      title: `Meta Coletiva Lançada: ${payload.title}`,
      subtitle: `Alvo de ${payload.targetValue} ${payload.metricLabel} em equipe!`,
      badgeText: 'Novo Desafio em Equipe',
      confetti: true,
      avatars: workspace?.user
        ? [
            {
              name: workspace.user.fullName.split(' ')[0],
              avatar: workspace.user.avatar,
              streak: workspace.user.streak,
            },
          ]
        : undefined,
    });
  }

  async function handleToggleChallengeJoin(challengeId: string) {
    const wasJoined = Boolean(workspace?.challenges?.find((c) => c.id === challengeId)?.joinedByMe);
    const res = await apiFetch<{
      challenges: WorkspacePayload['challenges'];
    }>(`/api/community/challenges/${challengeId}/join`, { method: 'POST' });
    setWorkspace((prev) =>
      prev ? { ...prev, challenges: res.challenges } : prev
    );
    const ch = res.challenges?.find((c) => c.id === challengeId);
    if (!wasJoined && ch) {
      triggerCelebration({
        kind: 'group_achievement',
        title: `Você entrou em "${ch.title}"! 🎯`,
        subtitle: `Progresso da equipe: ${ch.totalProgress}/${ch.targetValue} ${ch.metricLabel} (${ch.progressPct}%).`,
        badgeText: 'Esquadrão Unido',
        confetti: true,
        avatars: ch.participants.slice(0, 4).map((p) => ({
          name: p.fullName.split(' ')[0],
          avatar: p.avatar,
          streak: p.streak,
        })),
      });
    }
  }

  async function handleContributeChallenge(challengeId: string, delta = 1) {
    const prevCh = workspace?.challenges?.find((c) => c.id === challengeId);
    const prevXp = workspace?.user.xp ?? 0;
    const res = await apiFetch<{
      challenges: WorkspacePayload['challenges'];
      user: WorkspacePayload['user'];
      leaderboard: WorkspacePayload['leaderboard'];
      goldGain?: number;
    }>(`/api/community/challenges/${challengeId}/progress`, {
      method: 'POST',
      body: JSON.stringify({ delta }),
    });
    const actualXpDelta = Math.max(0, (res.user?.xp ?? prevXp) - prevXp);
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            challenges: res.challenges,
            user: res.user,
            leaderboard: res.leaderboard,
          }
        : prev
    );
    const updatedCh = res.challenges?.find((c) => c.id === challengeId);
    if (updatedCh) {
      const completedChallengeNow = (prevCh?.progressPct ?? 0) < 100 && updatedCh.progressPct >= 100;
      triggerCelebration({
        kind: 'group_achievement',
        title: completedChallengeNow
          ? `Meta Coletiva Vencida: ${updatedCh.title}! 🏆`
          : `+${delta} ${updatedCh.metricLabel} em Equipe!`,
        subtitle: `${updatedCh.totalProgress}/${updatedCh.targetValue} ${updatedCh.metricLabel} (${updatedCh.progressPct}%) com ${updatedCh.participantCount} integrante(s).`,
        badgeText: completedChallengeNow ? 'Vitória Coletiva 100%' : 'Avanço em Grupo',
        xpReward: actualXpDelta > 0 ? actualXpDelta : undefined,
        goldReward: typeof res.goldGain === 'number' && res.goldGain > 0 ? res.goldGain : undefined,
        confetti: completedChallengeNow,
        avatars: updatedCh.participants.slice(0, 4).map((p) => ({
          name: p.fullName.split(' ')[0],
          avatar: p.avatar,
          streak: p.streak,
        })),
      });
    }
  }

  const shareableAchievements = useMemo(() => {
    if (!workspace) return [];
    return buildShareableAchievements({
      user: workspace.user,
      medals: workspace.medals,
      tasks: workspace.tasks,
      goals: workspace.goals,
      logs: workspace.logs,
      existingFeedPosts: workspace.communityFeed,
    });
  }, [workspace]);

  const lazyTabFallback = (
    <div className="flex min-h-[260px] items-center justify-center">
      <div className="flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-xs font-semibold opacity-80" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-card)' }}>
        <Sunrise className="h-4 w-4 animate-pulse text-accent" />
        Carregando módulo...
      </div>
    </div>
  );

  async function handleReorderTasks(orderedIds: string[]) {
    const res = await reorderMorningTasks(orderedIds);
    setWorkspace((prev) => (prev ? { ...prev, tasks: res.tasks } : prev));
  }

  async function handleBulkCreateTasks(items: BulkTaskDraftPayload[]) {
    const res = await createTasksBulk(items);
    setWorkspace((prev) =>
      prev
        ? {
            ...prev,
            tasks: res.tasks,
            user: res.user ?? prev.user,
          }
        : prev
    );
    const created = res.createdCount ?? 0;
    const updated = res.updatedCount ?? 0;
    const summaryTitle =
      updated > 0 && created > 0
        ? `${created} criada(s) + ${updated} reconfigurada(s)`
        : updated > 0
          ? `${updated} ${updated === 1 ? 'Tarefa Reconfigurada' : 'Tarefas Reconfiguradas'}`
          : `${created} ${created === 1 ? 'Tarefa Criada' : 'Tarefas Criadas'} em Massa`;
    triggerCelebration({
      kind: 'task_done',
      title: summaryTitle,
      subtitle:
        (res.createdAlarmsCount ?? 0) > 0
          ? `Rotina atualizada + ${res.createdAlarmsCount} alarme(s) sincronizado(s) automaticamente.`
          : 'Sua rotina foi atualizada e sincronizada na nuvem.',
      badgeText: 'Rotina Atualizada',
    });
  }

  // Sincroniza lembretes sonoros de tarefas no dispositivo nativo (Android/iOS).
  // Enquanto um Guia (Matinal ou Diário) estiver em Play, suspende lembretes nativos de outras tarefas para evitar interrupções.
  useEffect(() => {
    if (!workspace?.user?.id) return;
    if (isGuidePlaying) {
      void suspendNativeTaskReminders();
      return;
    }
    void syncNativeTaskReminders(workspace.tasks ?? []);
  }, [workspace?.user?.id, workspace?.tasks, isGuidePlaying]);

  // Motor de Lembretes Sonoros das Tarefas (estilo alarme leve com notificação + som no horário)
  useEffect(() => {
    const taskList = workspace?.tasks;
    if (!taskList || taskList.length === 0) return;

    const checkTaskReminders = () => {
      // Com Guia Matinal ou Diário em Play, não dispara lembretes de outras tarefas
      if (isGuidePlayingRef.current) return;
      const now = new Date();
      const todayKey = getLocalIsoDate(now);
      const dow = now.getDay();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const completedToday = new Set(
        workspace?.logs.find((l) => l.date === todayKey)?.completedTaskIds ?? []
      );

      for (const task of taskList) {
        if (!task.active || !task.reminderEnabled) continue;
        if (completedToday.has(task.id)) continue;
        const targetTime = (task.reminderTime || task.scheduledTime || '').trim();
        if (targetTime !== hhmm) continue;
        const days = Array.isArray(task.daysOfWeek) && task.daysOfWeek.length > 0 ? task.daysOfWeek : [0, 1, 2, 3, 4, 5, 6];
        if (!days.includes(dow)) continue;

        const dedupKey = `ruptura:task-reminder-fired:${todayKey}:${task.id}:${hhmm}`;
        try {
          if (window.localStorage.getItem(dedupKey)) continue;
          window.localStorage.setItem(dedupKey, '1');
        } catch {
          // ignore storage errors
        }

        playGuideTaskSound(task.taskFormat, 'reminder');
        triggerHaptic('combo');
        setActiveTaskReminder(task);
        if (!isNativePlatformApp()) {
          void showNativeNotification(
            `🔔 Hora da tarefa: ${task.title}`,
            `${task.durationMinutes} min · Toque para iniciar agora no ${
              task.routineScope === 'morning' ? 'Guia Matinal' : 'Guia Diário'
            }.`
          );
        }
        break;
      }
    };

    checkTaskReminders();
    const timer = window.setInterval(checkTaskReminders, 20_000);
    return () => window.clearInterval(timer);
  }, [workspace?.tasks, workspace?.logs]);

  async function handleClaimDailyQuest(questId: DailyQuestId) {
    const today = getLocalIsoDate();
    const res = await claimDailyQuest(questId, today);
    setWorkspace((prev) => (prev ? { ...prev, user: res.user } : prev));
    triggerHaptic('success');
    setRewardAnimation({
      id: `quest-${questId}-${Date.now()}`,
      kind: 'gold',
      title: 'Missão Diária Resgatada!',
      subtitle: res.chestUnlocked
        ? 'Seu Baú Diário (3/3) está desbloqueado e pronto para abrir!'
        : 'Recompensa depositada na sua carteira de Gold.',
      badgeText: 'Missão Diária',
      goldAmount: res.goldGain > 0 ? res.goldGain : undefined,
      xpAmount: res.xpGain > 0 ? res.xpGain : undefined,
      avatar: res.user.avatar,
      userName: res.user.fullName.split(' ')[0],
    });
  }

  async function handleClaimDailyQuestChest() {
    const today = getLocalIsoDate();
    const res = await claimDailyQuestChest(today);
    setWorkspace((prev) => (prev ? { ...prev, user: res.user } : prev));
    triggerHaptic('chest');
    setRewardAnimation({
      id: `chest-${today}-${Date.now()}`,
      kind: 'chest',
      title: 'Baú Diário Aberto!',
      subtitle: '3/3 Missões concluídas — bônus especial conquistado com disciplina!',
      badgeText: 'Baú Diário 3/3',
      goldAmount: res.goldGain > 0 ? res.goldGain : undefined,
      xpAmount: res.xpGain > 0 ? res.xpGain : undefined,
      avatar: res.user.avatar,
      userName: res.user.fullName.split(' ')[0],
    });
  }

  const leaguePactReqIdRef = useRef(0);
  const refreshLeagueAndPacts = useCallback(async () => {
    const reqId = ++leaguePactReqIdRef.current;
    setLeagueLoading(true);
    try {
      const today = getLocalIsoDate();
      const [leagueRes, pactsRes] = await Promise.all([
        fetchCurrentLeague().catch(() => null),
        fetchMorningPacts(today).catch(() => null),
      ]);
      if (leaguePactReqIdRef.current !== reqId) return;
      if (leagueRes) setLeagueBoard(leagueRes);
      if (pactsRes) setMorningPacts(pactsRes.pacts);
    } finally {
      if (leaguePactReqIdRef.current === reqId) {
        setLeagueLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const uid = workspace?.user?.id;
    if (!uid) {
      setLeagueBoard(null);
      setMorningPacts([]);
      return;
    }
    if (activeTab === 'today' || activeTab === 'community') {
      void refreshLeagueAndPacts();
    }
  }, [workspace?.user?.id, activeTab, refreshLeagueAndPacts]);

  // Deep-link automático /?pact=RUP-XXXXXX após autenticação
  useEffect(() => {
    const uid = workspace?.user?.id;
    if (!uid) return;
    let cancelled = false;
    try {
      const params = new URLSearchParams(window.location.search);
      const pactCode = params.get('pact')?.trim();
      if (!pactCode) return;
      params.delete('pact');
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);

      const today = getLocalIsoDate();
      void joinMorningPact(pactCode, today)
        .then((res) => {
          if (cancelled) return;
          setMorningPacts(res.pacts);
          if (res.status === 'joined') {
            triggerHaptic('success');
            triggerCelebration({
              kind: 'duo_achievement',
              title: 'Pacto Matinal 1v1 Ativado! 🔥',
              subtitle: 'Vocês agora dividem uma Ofensiva em Dupla. Completem a rotina hoje!',
              badgeText: 'Dupla Conectada',
              confetti: true,
            });
          }
        })
        .catch(() => {
          // Código expirado/próprio — mantém fluxo sem bloquear o app
        });
    } catch {
      // ignore URL parsing errors
    }
    return () => {
      cancelled = true;
    };
  }, [workspace?.user?.id]);

  async function handleRefreshLeague() {
    setLeagueLoading(true);
    try {
      const board = await fetchCurrentLeague();
      setLeagueBoard(board);
    } finally {
      setLeagueLoading(false);
    }
  }

  async function handleClaimLeagueReward() {
    const res = await claimLeagueReward();
    setWorkspace((prev) => (prev ? { ...prev, user: res.user } : prev));
    setLeagueBoard(res.board);
    triggerHaptic('chest');
    triggerCelebration({
      kind: 'victory_day',
      title: 'Prêmio de Liga Resgatado! 🏆',
      subtitle: `Você garantiu +${res.goldGain} Gold pelo seu desempenho na Liga Semanal!`,
      badgeText: `+${res.goldGain} Gold`,
      goldReward: res.goldGain > 0 ? res.goldGain : undefined,
      confetti: true,
    });
  }

  async function handleCreatePact() {
    const today = getLocalIsoDate();
    const res = await createMorningPact(today);
    setMorningPacts(res.pacts);
    return { inviteCode: res.inviteCode };
  }

  async function handleJoinPact(inviteCode: string) {
    const today = getLocalIsoDate();
    const res = await joinMorningPact(inviteCode, today);
    setMorningPacts(res.pacts);
    if (res.status === 'joined') {
      triggerHaptic('success');
      triggerCelebration({
        kind: 'duo_achievement',
        title: 'Pacto Matinal 1v1 Ativado! 🤝🔥',
        subtitle: 'Sua Ofensiva em Dupla está no ar! 7 dias juntos liberam +100 Gold para cada.',
        badgeText: 'Ofensiva em Dupla',
        confetti: true,
      });
    }
  }

  async function handleNudgePact(pactId: string) {
    const today = getLocalIsoDate();
    const res = await nudgeMorningPact(pactId, today);
    setMorningPacts(res.pacts);
  }

  async function handleClaimPactMilestone(pactId: string) {
    const today = getLocalIsoDate();
    const res = await claimPactMilestone(pactId, today);
    setWorkspace((prev) => (prev ? { ...prev, user: res.user } : prev));
    setMorningPacts(res.pacts);
    triggerHaptic('chest');
    triggerCelebration({
      kind: 'duo_achievement',
      title: '7 Dias em Dupla! 🏆🔥',
      subtitle: `Você resgatou +${res.goldGain} Gold e +${res.xpGain} XP pelo Pacto Matinal 1v1!`,
      badgeText: `Dupla 7d · +${res.goldGain} Gold`,
      goldReward: res.goldGain > 0 ? res.goldGain : undefined,
      confetti: true,
    });
  }

  async function handleEndPact(pactId: string) {
    const today = getLocalIsoDate();
    const res = await endMorningPact(pactId, today);
    setMorningPacts(res.pacts);
  }

  async function handleClaimCalendarReward(cycleDay: number) {
    if (claimingCalendarRef.current) return;
    claimingCalendarRef.current = true;
    try {
      const res = await claimStreakCalendarReward(cycleDay);
      setWorkspace((prev) => (prev ? { ...prev, user: res.user } : prev));
      triggerHaptic('success');
      const hasItem = Boolean(res.unlockedItem?.name);
      setRewardAnimation({
        id: `calendar-day-${res.cycleDay}-${Date.now()}`,
        kind: hasItem ? 'calendar_item' : 'calendar_gold',
        title: `Bônus do Dia ${String(res.cycleDay).padStart(2, '0')} Resgatado!`,
        subtitle: hasItem
          ? `Item exclusivo desbloqueado no Calendário de 14 Dias.`
          : `Recompensa de ofensiva do Dia ${res.cycleDay}/14 creditada.`,
        badgeText: `Calendário · Dia ${res.cycleDay}/14`,
        goldAmount: res.goldGain > 0 ? res.goldGain : undefined,
        itemName: res.unlockedItem?.name,
        itemBadge: res.unlockedItem?.badge,
        avatar: res.user.avatar,
        userName: res.user.fullName.split(' ')[0],
      });
    } finally {
      claimingCalendarRef.current = false;
    }
  }

  if (isAdminRoute) {
    return (
      <Suspense fallback={lazyTabFallback}>
        <AdminPortalView />
      </Suspense>
    );
  }

  if (pendingRelease && !activeAlarmModal) {
    return (
      <MandatoryUpdateOverlay
        release={pendingRelease}
        installedReleaseKey={INSTALLED_RELEASE_KEY}
      />
    );
  }

  if (bootLoading || !releaseCheckDone) {
    return (
      <div className="safe-fullscreen-overlay relative flex items-center justify-center">
        <AtmosphereBackground theme={currentTheme} accent={currentAccent} />
        <div className="relative z-10 flex flex-col items-center gap-3 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft shadow-lg">
            <Sunrise className="h-6 w-6 animate-pulse text-accent" />
          </span>
          <p className="font-display text-lg font-semibold opacity-85">
            Sincronizando seu amanhecer...
          </p>
        </div>
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="relative min-h-[100dvh] overflow-x-clip">
        <AtmosphereBackground theme={currentTheme} accent={currentAccent} />
        <PWAFloatingInstallPrompt isAuthenticated={false} />
        <AuthView
          onAuthenticated={(ws) => {
            lastWorkspaceSigRef.current = JSON.stringify(ws);
            setWorkspace(ws);
            persistOfflineWorkspace(ws);
            if (typeof ws.onlineCount === 'number') {
              setOnlineCount(ws.onlineCount);
            }
          }}
        />
      </div>
    );
  }

  const { user, tasks, goals, affirmations, logs, journals, medals, communityFeed, leaderboard, groups } =
    workspace;
  const needsAvatarOnboarding = user.preferences.avatarSetupDone === false;

  if (needsAvatarOnboarding) {
    const onboardingLevel = computeLevelFromXp(user.xp).level;
    return (
      <div
        className="relative min-h-[100dvh] pb-10"
        style={{
          backgroundColor: '#070b16',
          backgroundImage:
            'radial-gradient(circle at 20% 15%, rgba(245, 158, 11, 0.20) 0%, transparent 48%), radial-gradient(circle at 82% 78%, rgba(139, 92, 246, 0.18) 0%, transparent 48%), linear-gradient(165deg, #0c1224 0%, #070b16 100%)',
        }}
      >
        <PWAFloatingInstallPrompt isAuthenticated />

        <header
          className="safe-top-header sticky top-0 z-30 border-b backdrop-blur-2xl"
          style={{
            backgroundColor: 'rgba(11, 16, 30, 0.92)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="safe-x-pad mx-auto flex h-[56px] max-w-6xl items-center justify-between gap-3 sm:h-16">
            <span
              aria-label="Ruptura"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft shadow-sm"
            >
              <Sunrise className="h-5 w-5 shrink-0 text-accent" />
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/12 px-3 py-1.5 text-xs font-bold text-rose-300 transition hover:bg-rose-500/20 active:scale-95"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          </div>
        </header>

        <main className="relative z-10">
          <Suspense fallback={lazyTabFallback}>
          <AvatarBuilderStudio
            onboardingMode
            value={onboardingAvatar}
            onChange={setOnboardingAvatar}
            username={user.username}
            userFullName={user.fullName}
            userLevel={onboardingLevel}
            userXp={user.xp}
            userStreak={user.streak}
            saving={onboardingSaving}
            onCompleteOnboarding={async () => {
              setOnboardingSaving(true);
              try {
                await handleSaveProfile({
                  avatar: onboardingAvatar,
                  preferences: {
                    ...user.preferences,
                    avatarSetupDone: true,
                    careProfile: {
                      ...normalizeCareProfile(user.preferences.careProfile),
                      careSetupDone: false,
                    },
                  },
                });
                setActiveTab('today');
                window.scrollTo({ top: 0, behavior: 'auto' });
              } finally {
                setOnboardingSaving(false);
              }
            }}
          />
          </Suspense>
        </main>
      </div>
    );
  }

  const normalizedUserCare = normalizeCareProfile(user.preferences.careProfile);
  const needsCareOnboarding =
    !normalizedUserCare.careSetupDone ||
    (normalizedUserCare.careSetupVersion ?? 0) < CARE_SETUP_CURRENT_VERSION;
  if (needsCareOnboarding) {
    return (
      <div
        className="relative min-h-[100dvh] pb-10"
        style={{
          backgroundColor: '#070b16',
          backgroundImage:
            'radial-gradient(circle at 22% 16%, rgba(245, 158, 11, 0.20) 0%, transparent 48%), radial-gradient(circle at 82% 76%, rgba(244, 63, 94, 0.16) 0%, transparent 48%), linear-gradient(165deg, #0d1224 0%, #070b16 100%)',
        }}
      >
        <PWAFloatingInstallPrompt isAuthenticated />
        <header
          className="safe-top-header sticky top-0 z-30 border-b backdrop-blur-2xl"
          style={{
            backgroundColor: 'rgba(11, 16, 30, 0.92)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div className="safe-x-pad mx-auto flex h-[56px] max-w-6xl items-center justify-between gap-3 sm:h-16">
            <span
              aria-label="Ruptura"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft shadow-sm"
            >
              <Sunrise className="h-5 w-5 shrink-0 text-accent" />
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/12 px-3 py-1.5 text-xs font-bold text-rose-300 transition hover:bg-rose-500/20 active:scale-95"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          </div>
        </header>

        <main className="relative z-10">
          <Suspense fallback={lazyTabFallback}>
          <CareAndAlarmsPanel
            onboardingMode
            preferences={user.preferences}
            userFullName={user.fullName}
            tasks={tasks}
            goals={goals}
            onCreateTask={handleCreateTask}
            onUpdateTask={handleUpdateTask}
            onCreateGoal={handleCreateGoal}
            onSavePreferences={async (nextPrefs) => {
              await handleSaveProfile({ preferences: nextPrefs });
              const savedCare = normalizeCareProfile(nextPrefs.careProfile);
              const completedSetup =
                savedCare.careSetupDone &&
                (savedCare.careSetupVersion ?? 0) >= CARE_SETUP_CURRENT_VERSION;
              if (completedSetup) {
                try {
                  const todayKey = getLocalIsoDate();
                  window.localStorage.removeItem(
                    `ruptura_daily_welcome_seen:${user.id}:${todayKey}`
                  );
                } catch {
                  // ignore storage errors
                }
                dailyIntroCheckedRef.current = null;
                setActiveTab('today');
                window.scrollTo({ top: 0, behavior: 'auto' });
              }
            }}
            onTestAlarm={(alarm, startAngry) => {
              launchedFromAlarmRef.current = false;
              setActiveAlarmModal({ alarm, startInAngryMode: Boolean(startAngry), isTest: true });
            }}
          />
          </Suspense>
        </main>

        {activeAlarmModal && (
          <AntiSabotageAlarmOverlay
            alarm={activeAlarmModal.alarm}
            userAvatar={user.avatar}
            userName={user.fullName}
            customAngryPhrase={activeAlarmModal.customAngryPhrase}
            startInAngryMode={activeAlarmModal.startInAngryMode}
            nativeAlarmSoundUri={
              activeAlarmModal.alarm.nativeSoundUri ||
              normalizeCareProfile(user.preferences.careProfile).nativeAlarmSoundUri
            }
            launchedFromNativeReceiver={launchedFromAlarmRef.current}
            onScheduleRealSnooze={() => {
              void stopNativePreviewSound();
              void stopNativeAlarmSound();
              setActiveAlarmModal(null);
            }}
            onConfirmDone={async () => {
              void stopNativePreviewSound();
              void stopNativeAlarmSound();
              setActiveAlarmModal(null);
            }}
          />
        )}
      </div>
    );
  }

  const todayIso = getLocalIsoDate();
  const todayLog = logs.find((l) => l.date === todayIso) ?? {
    date: todayIso,
    completedTaskIds: [],
    wakeStepsCompleted: [],
    nmaScore: 1,
    minutesFocused: 0,
    pagesReadToday: 0,
    routineCompleted: false,
  };

  const armedAlarmsCount = normalizeCareProfile(user.preferences.careProfile).alarms.filter(
    (a) => a.enabled
  ).length;
  const userLevelInfo = computeLevelFromXp(user.xp);
  const userGoldWallet = normalizeGoldWallet(user.preferences.goldWallet, {
    xp: user.xp,
    totalCompletedDays: user.totalCompletedDays,
    streak: user.streak,
    bestStreak: user.bestStreak,
  });

  // Isolamento Absoluto da Página do Alarme:
  // Quando o alarme tocar, APENAS a tela do alarme é renderizada sobrepondo tudo (até com tela bloqueada).
  // A Mensagem do Dia / sequência de abertura só inicia DEPOIS que o usuário desativar o alarme.
  if (activeAlarmModal) {
    const ringingAlarm = activeAlarmModal.alarm;
    const activeCareProfile = normalizeCareProfile(user.preferences.careProfile);
    return (
      <AntiSabotageAlarmOverlay
        alarm={ringingAlarm}
        userAvatar={user.avatar}
        userName={user.fullName}
        customAngryPhrase={activeAlarmModal.customAngryPhrase}
        startInAngryMode={activeAlarmModal.startInAngryMode}
        nativeAlarmSoundUri={ringingAlarm.nativeSoundUri || activeCareProfile.nativeAlarmSoundUri}
        launchedFromNativeReceiver={launchedFromAlarmRef.current}
        onScheduleRealSnooze={(_reason, delayMinutes = 3) => {
          void stopNativePreviewSound();
          void stopNativeAlarmSound();
          if (activeAlarmModal.isTest) {
            setActiveAlarmModal(null);
            return;
          }
          void scheduleNativeSnooze(
            {
              ...ringingAlarm,
              sound:
                ringingAlarm.nativeSoundUri ||
                activeCareProfile.nativeAlarmSoundUri ||
                ringingAlarm.sound,
            },
            delayMinutes
          );
          if (snoozeTimerRef.current !== null) {
            window.clearTimeout(snoozeTimerRef.current);
            snoozeTimerRef.current = null;
          }
          // No Android nativo o scheduleNativeSnooze (AlarmManager) já reabre o alarme na hora exata;
          // no Web/PWA/iOS usamos o timer em memória como fallback.
          if (getNativePlatformName() !== 'android') {
            snoozeTimerRef.current = window.setTimeout(() => {
              snoozeTimerRef.current = null;
              setActiveAlarmModal({
                alarm: ringingAlarm,
                startInAngryMode: true,
                customAngryPhrase: activeAlarmModal.customAngryPhrase,
              });
            }, delayMinutes * 60_000);
          }
          launchedFromAlarmRef.current = true;
          setActiveAlarmModal(null);
          pushCornerToast({
            id: `snooze-${Date.now()}`,
            category: 'care',
            alarmId: ringingAlarm.id,
            title: `⏰ Soneca real ativada (${delayMinutes} min)`,
            body: `O despertador "${ringingAlarm.label}" voltará a tocar automaticamente em ${delayMinutes} minutos até você confirmar que levantou.`,
            createdAt: new Date().toISOString(),
          });
        }}
        onConfirmDone={async () => {
          void stopNativePreviewSound();
          void stopNativeAlarmSound();
          if (activeAlarmModal.isTest) {
            setActiveAlarmModal(null);
            return;
          }
          void cancelNativeSnooze();
          if (snoozeTimerRef.current !== null) {
            window.clearTimeout(snoozeTimerRef.current);
            snoozeTimerRef.current = null;
          }
          const doneAlarm = ringingAlarm;
          // Inicia a sequência de 8 avisos (5 em 5 min por 40 min) APENAS se for o primeiro alarme do dia (Guia Matinal)
          if (isMorningGuideTriggerAlarm(doneAlarm, activeCareProfile.alarms, new Date().getDay())) {
            const wakeFirstName =
              user.preferences.careProfile?.userNickname ||
              user.fullName.split(' ')[0] ||
              'Campeão';
            startPostWakeGuideReminders(user.id, wakeFirstName);
          }
          // Libera o protocolo normal de entrada (Mensagem do Dia -> Ofensiva -> Quadro dos Sonhos -> Home)
          launchedFromAlarmRef.current = false;
          dailyIntroCheckedRef.current = null;
          setActiveAlarmModal(null);

          let earnedXp = 0;
          let earnedGold = 0;
          try {
            const res = await apiFetch<{
              ok: boolean;
              xpGain: number;
              goldGain?: number;
              user?: WorkspacePayload['user'];
            }>(
              '/api/care/alarm-complete',
              {
                method: 'POST',
                body: JSON.stringify({
                  alarmId: doneAlarm.id,
                  label: doneAlarm.label,
                  clientDate: getLocalIsoDate(),
                }),
              }
            );
            earnedXp = Number(res.xpGain ?? 0);
            earnedGold = Number(res.goldGain ?? 0);
            if (res.user) {
              setWorkspace((prev) => (prev ? { ...prev, user: res.user! } : prev));
            }
          } catch {
            // ignore network errors
          }
          triggerCelebration({
            kind: 'wake_step',
            title: 'Sim! Eu vou vencer! 🔥',
            subtitle: `Você venceu o alarme "${doneAlarm.label}" e começou o seu dia!`,
            badgeText: 'Vitória Anti-Sabotagem',
            xpReward: earnedXp > 0 ? earnedXp : undefined,
            goldReward: earnedGold > 0 ? earnedGold : undefined,
            confetti: true,
            avatars: [{ name: user.fullName.split(' ')[0], avatar: user.avatar, streak: user.streak }],
          });
        }}
      />
    );
  }

  // Zero pisca-pisca na entrada (Desktop & Mobile):
  // Enquanto a sequência de abertura (Mensagem do Dia -> Ofensiva -> Quadro dos Sonhos)
  // estiver pendente ou em exibição, NÃO monta a tela inicial atrás (evita flash de 1 frame e flicker de GPU).
  const introCheckSig = `${user.id}:${todayIso}`;
  const hasUrlAlarm =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('alarmId');
  const isIntroPending =
    !activeAlarmModal &&
    !launchedFromAlarmRef.current &&
    !hasUrlAlarm &&
    dailyIntroCheckedRef.current !== introCheckSig;
  const isIntroSequenceActive =
    isIntroPending ||
    (dailyWelcomeOpen && !dailyWelcomeReviewOnly) ||
    streakIntroOpen ||
    (visionBoardOpen && visionBoardIntroMode);

  if (isIntroSequenceActive) {
    return (
      <div
        className="fixed inset-0 z-[80] overflow-hidden"
        style={{ backgroundColor: '#070b18' }}
      >
        <DailyWelcomeMessageOverlay
          open={dailyWelcomeOpen}
          reviewMode={false}
          userFirstName={
            user.preferences.careProfile?.userNickname ||
            user.fullName.split(' ')[0] ||
            'Praticante'
          }
          careProfile={normalizeCareProfile(user.preferences.careProfile)}
          affirmationText={
            affirmations.find((a) => a.active)?.whatIWant || affirmations[0]?.whatIWant
          }
          topGoalTitle={
            goals.find((g) => g.status === 'active')?.title || goals[0]?.title
          }
          recentGratitude={journals[0]?.gratitude}
          recentFeeling={journals[0]?.dominantFeeling}
          recentMoodScore={journals[0]?.moodScore}
          streak={user.streak}
          onStartMyDay={handleDailyWelcomeStart}
        />

        <DailyStreakIntroOverlay
          open={streakIntroOpen}
          avatar={user.avatar}
          userFirstName={
            user.preferences.careProfile?.userNickname ||
            user.fullName.split(' ')[0] ||
            'Praticante'
          }
          streak={user.streak}
          bestStreak={user.bestStreak}
          lostStreak={user.streak === 0 && (user.bestStreak > 0 || user.totalCompletedDays > 0)}
          onStart={handleStreakIntroStart}
        />

        <VisionBoardModal
          open={visionBoardOpen}
          visionBoard={normalizeVisionBoard(user.preferences.visionBoard)}
          introMode={visionBoardIntroMode}
          initialEditMode={visionBoardEditMode}
          userFirstName={
            user.preferences.careProfile?.userNickname ||
            user.fullName.split(' ')[0] ||
            'Praticante'
          }
          onClose={markDailyIntroDone}
          onContinueIntro={markDailyIntroDone}
          onSaveVisionBoard={handleSaveVisionBoard}
        />

        <CelebrationOverlay
          events={celebrations}
          celebrationStyle={userGoldWallet.equippedCelebration}
          onDismiss={dismissCelebration}
        />

        <MorningGuideReminderBanner
          reminder={activeMorningGuideReminder}
          userAvatar={user.avatar}
          onStartGuide={openMorningGuideDirect}
          onDismiss={() => setActiveMorningGuideReminder(null)}
        />
      </div>
    );
  }

  return (
    <div className="relative min-h-[100dvh] pb-28 md:pb-12">
      <AtmosphereBackground theme={currentTheme} accent={currentAccent} />

      {/* Top Navigation Bar (Strict 3-Zone Header Contract, edge-to-edge safe-area on iOS/Android) */}
      <header
        className="safe-top-header sticky top-0 z-30 border-b backdrop-blur-2xl"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="safe-x-pad mx-auto flex h-[54px] max-w-7xl items-center justify-between gap-1.5 sm:h-16 sm:gap-3">
          <button
            type="button"
            aria-label="Ruptura — Início"
            title="Ruptura — Início"
            onClick={() => {
              navigateToTab('today');
            }}
            className="group flex shrink-0 items-center justify-center rounded-xl transition active:scale-95"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-400/35 bg-accent-soft shadow-sm transition group-hover:scale-105 sm:h-9 sm:w-9">
              <Sunrise className="h-4.5 w-4.5 shrink-0 text-accent sm:h-5 sm:w-5" />
            </span>
          </button>

          <nav
            aria-label="Navegação principal"
            className="no-scrollbar hidden min-w-0 items-center gap-1 overflow-x-auto rounded-2xl border p-1 md:flex"
            style={{ backgroundColor: 'var(--bg-card)', borderColor: 'var(--border-subtle)' }}
          >
            {(
              [
                { id: 'today', label: 'Hoje', shortLabel: 'Hoje' },
                { id: 'tasks', label: 'Rotina & Metas', shortLabel: 'Rotina' },
                { id: 'care', label: 'Cuidado & Alarmes', shortLabel: 'Cuidado' },
                { id: 'journal', label: 'Diário Pessoal', shortLabel: 'Diário' },
                { id: 'community', label: 'Comunidade', shortLabel: 'Hub' },
                { id: 'shop', label: 'Loja Gold', shortLabel: 'Loja' },
              ] as const
            ).map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    navigateToTab(item.id);
                  }}
                  className={`relative shrink-0 rounded-xl px-2.5 py-2 text-xs font-semibold whitespace-nowrap transition lg:px-3.5 ${
                    active ? 'accent-glow-btn' : 'opacity-75 hover:bg-white/5 hover:opacity-100'
                  }`}
                >
                  <span className="xl:hidden">{item.shortLabel}</span>
                  <span className="hidden xl:inline">{item.label}</span>
                  {item.id === 'care' && armedAlarmsCount > 0 && !active && (
                    <span
                      aria-hidden="true"
                      className="ml-1.5 inline-block h-1.5 w-1.5 rounded-full bg-rose-400 align-middle"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex min-w-0 shrink-0 items-center gap-1 sm:gap-1.5">
            {/* XP & Level Top Counter (Compact Mobile Game HUD) */}
            <div
              title={`Nível ${userLevelInfo.level} · ${userLevelInfo.title}`}
              className="flex h-8 shrink-0 items-center gap-0.5 rounded-lg border px-1.5 text-[10px] font-extrabold whitespace-nowrap sm:h-10 sm:gap-1 sm:rounded-xl sm:px-2.5 sm:text-xs"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-card)',
              }}
            >
              <Zap className="h-3 w-3 shrink-0 text-sky-400 sm:h-3.5 sm:w-3.5" />
              <span className="font-mono-tabular">
                {user.xp.toLocaleString('pt-BR')}
                <span className="ml-0.5 hidden text-[10px] opacity-75 sm:inline">XP</span>
              </span>
            </div>

            {/* Gold (Pepitas de Ouro) Top Counter -> Click opens Gold Shop */}
            <button
              type="button"
              onClick={() => {
                navigateToTab('shop');
              }}
              aria-label={`Saldo de ${userGoldWallet.balance} Gold — Abrir Loja Gold`}
              title="Pepitas de Ouro (Gold) — Toque para abrir a Loja Gold"
              className={`flex h-8 shrink-0 items-center gap-0.5 rounded-lg border px-1.5 text-[10px] font-extrabold whitespace-nowrap transition active:scale-95 sm:h-10 sm:gap-1 sm:rounded-xl sm:px-2.5 sm:text-xs ${
                activeTab === 'shop'
                  ? 'border-amber-400 bg-amber-500/25 text-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.3)] dark:text-amber-200'
                  : 'border-amber-400/45 bg-amber-500/12 text-amber-500 hover:bg-amber-500/20 dark:text-amber-300'
              }`}
            >
              <GoldNuggetIcon className="h-3 w-3 sm:h-4 sm:w-4" />
              <span className="font-mono-tabular">
                {userGoldWallet.balance.toLocaleString('pt-BR')}
                <span className="ml-0.5 hidden text-[10px] font-bold sm:inline">Gold</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                navigateToTab('care');
              }}
              aria-label="Abrir Cuidado, Vínculos e Alarmes Anti-Sabotagem"
              title="Cuidado, Vínculos & Alarmes"
              className={`relative flex h-8 shrink-0 items-center gap-0.5 rounded-lg border px-1.5 text-[10px] font-semibold transition active:scale-95 md:hidden ${
                activeTab === 'care'
                  ? 'border-rose-400/60 bg-rose-500/15 text-rose-300 shadow-sm'
                  : 'opacity-90 hover:bg-white/5 hover:opacity-100'
              }`}
              style={activeTab !== 'care' ? { borderColor: 'var(--border-subtle)' } : undefined}
            >
              <AlarmClock className="h-3.5 w-3.5 text-rose-400" />
              {armedAlarmsCount > 0 && (
                <span className="flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-rose-500 px-1 font-mono-tabular text-[9px] font-bold text-white">
                  {armedAlarmsCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                navigateToTab('profile');
              }}
              aria-label="Abrir Perfil e Personalização"
              className={`flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-1 py-0.5 text-xs font-semibold whitespace-nowrap transition active:scale-95 sm:h-10 sm:gap-2 sm:rounded-xl sm:px-3 sm:py-1 ${
                activeTab === 'profile' ? 'border-accent-glow bg-accent-soft' : 'hover:bg-white/5'
              }`}
              style={activeTab !== 'profile' ? { borderColor: 'var(--border-subtle)' } : undefined}
            >
              <Avatar2D3D config={user.avatar} size="xs" />
              <span className="hidden sm:inline">{user.fullName.split(' ')[0]}</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sair da conta"
              title="Sair da conta"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-rose-400/45 bg-rose-500/15 text-rose-500 shadow-xs transition hover:bg-rose-500/25 active:scale-95 sm:h-10 sm:w-10 sm:rounded-xl dark:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>
        </div>
      </header>

      <PWAFloatingInstallPrompt isAuthenticated />

      {/* Floating Corner Notifications Stack (Non-intrusive Overlay - Zero Layout Shift) */}
      <div
        aria-live="polite"
        className={`pointer-events-none fixed right-3 z-50 flex w-[calc(100vw-1.5rem)] max-w-sm flex-col gap-2.5 sm:right-6 ${
          isPwaInstalled
            ? 'top-[calc(env(safe-area-inset-top,0px)+4.25rem)] sm:top-20'
            : 'top-[calc(env(safe-area-inset-top,0px)+6.85rem)] sm:top-[7.4rem]'
        }`}
      >
        <AnimatePresence mode="popLayout">
          {motivationalAlert && (
            <motion.div
              key="motivational-toast"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 32, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 32, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 380, damping: 26 }}
              role="status"
              className="pointer-events-auto surface-elevated border-accent-glow flex items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-xs shadow-2xl backdrop-blur-2xl"
            >
              <div className="flex items-start gap-2.5">
                <Bell className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <div>
                  <p className="font-bold text-accent">{motivationalAlert.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed opacity-90">
                    {motivationalAlert.body}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar lembrete motivacional"
                onClick={() => setMotivationalAlert(null)}
                className="rounded-lg p-1 opacity-70 transition hover:bg-white/5 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          )}

          {toastQueue.map((toast) => (
            <motion.div
              key={toast.id}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 32, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 32, scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 400, damping: 28 }}
              role="status"
              className="pointer-events-auto surface-elevated border-accent-glow flex items-start justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs shadow-2xl backdrop-blur-2xl"
            >
              <div className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <div>
                  <p className="font-bold text-accent">{toast.title}</p>
                  <p className="mt-0.5 text-[11px] leading-relaxed opacity-90">{toast.body}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar notificação"
                onClick={() =>
                  setToastQueue((prev) => prev.filter((item) => item.id !== toast.id))
                }
                className="rounded-lg p-1 opacity-70 transition hover:bg-white/5 hover:opacity-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Epic Celebrations, Confetti Canvas, Victory & Duo/Group Animated Pop-ups */}
      <CelebrationOverlay
        events={celebrations}
        celebrationStyle={userGoldWallet.equippedCelebration}
        onDismiss={dismissCelebration}
      />

      {/* Main Content Workspace with Smooth Flicker-Free Tab Transitions */}
      <main className="safe-x-pad relative mx-auto max-w-7xl py-4 sm:py-7 lg:py-8">
        <motion.div
          key={activeTab}
          initial={prefersReducedMotion ? false : { opacity: 0.01 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.14, ease: 'easeOut' }}
        >
            <Suspense fallback={lazyTabFallback}>
            {activeTab === 'today' && (
              <MorningGameArena
                user={user}
                tasks={tasks}
                goals={goals}
                affirmations={affirmations}
                logs={logs}
                journals={journals}
                todayLog={todayLog}
                shareableAchievements={shareableAchievements}
                onToggleTask={handleToggleTask}
                onToggleWakeStep={handleToggleWakeStep}
                onChangeRoutineMode={(mode) =>
                  handleSaveProfile({ preferences: { ...user.preferences, routineMode: mode } })
                }
                onStartRunner={() => {
                  setRunnerGuideScope('morning');
                  setRunnerOpen(true);
                }}
                onStartRunnerWithScope={(scope) => {
                  setRunnerGuideScope(scope);
                  setRunnerOpen(true);
                }}
                onOpenJournal={openJournalForDate}
                onOpenTasksTab={() => {
                  setActiveTab('tasks');
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
                onShareAchievement={handleShareAchievement}
                onUpdateTask={handleUpdateTask}
                onOpenVisionBoard={openVisionBoardManual}
                onOpenShopTab={() => {
                  setActiveTab('shop');
                  window.scrollTo({ top: 0, behavior: 'auto' });
                }}
                onClaimCalendarReward={handleClaimCalendarReward}
                onClaimDailyQuest={handleClaimDailyQuest}
                onClaimDailyQuestChest={handleClaimDailyQuestChest}
                morningPacts={morningPacts}
                onCreatePact={handleCreatePact}
                onJoinPact={handleJoinPact}
                onNudgePact={handleNudgePact}
                onClaimPactMilestone={handleClaimPactMilestone}
                onOpenDailyWelcome={() => {
                  setDailyWelcomeReviewOnly(true);
                  setDailyWelcomeOpen(true);
                }}
                onOpenWeeklySummary={() => setWeeklySummaryOpen(true)}
              />
            )}

            {activeTab === 'tasks' && (
              <TasksGoalsManager
                userId={user.id}
                tasks={tasks}
                goals={goals}
                affirmations={affirmations}
                shareableAchievements={shareableAchievements}
                shareEnabled={user.preferences.shareAchievements}
                onShareAchievement={handleShareAchievement}
                onCreateTask={handleCreateTask}
                onUpdateTask={handleUpdateTask}
                onDeleteTask={handleDeleteTask}
                onReorderTasks={handleReorderTasks}
                onBulkCreateTasks={handleBulkCreateTasks}
                onOpenGuide={(scope) => {
                  setRunnerGuideScope(scope);
                  setRunnerOpen(true);
                }}
                onCreateGoal={handleCreateGoal}
                onUpdateGoal={handleUpdateGoal}
                onDeleteGoal={handleDeleteGoal}
                onCreateAffirmation={handleCreateAffirmation}
                onUpdateAffirmation={handleUpdateAffirmation}
                onDeleteAffirmation={handleDeleteAffirmation}
              />
            )}

            {activeTab === 'care' && (
              <CareAndAlarmsPanel
                preferences={user.preferences}
                userFullName={user.fullName}
                onSavePreferences={async (nextPrefs) => {
                  await handleSaveProfile({ preferences: nextPrefs });
                }}
                onTestAlarm={(alarm, startAngry) => {
                  launchedFromAlarmRef.current = false;
                  setActiveAlarmModal({ alarm, startInAngryMode: Boolean(startAngry), isTest: true });
                }}
                onOpenPermissionsGuide={() => setAlarmPermsOpen(true)}
              />
            )}

            {activeTab === 'journal' && (
              <JournalCalendarView
                userId={user.id}
                logs={logs}
                tasks={tasks}
                journals={journals}
                shareEnabled={user.preferences.shareAchievements}
                initialDate={journalTargetDate}
                onRequestHistoryRange={handleRequestHistoryRange}
                onSaveJournal={handleSaveJournal}
              />
            )}

            {activeTab === 'community' && (
              <CommunityHubView
                currentUser={user}
                feed={communityFeed}
                leaderboard={leaderboard}
                groups={groups}
                socialConnections={workspace.socialConnections ?? []}
                challenges={workspace.challenges ?? []}
                shareableAchievements={shareableAchievements}
                onlineCount={onlineCount}
                hasMoreFeed={Boolean(workspace.communityFeedHasMore)}
                onLoadMoreFeed={handleLoadMoreFeed}
                onToggleLike={handleToggleLike}
                onShareAchievement={handleShareAchievement}
                onToggleGroupJoin={handleToggleGroupJoin}
                onCreateGroup={handleCreateGroup}
                onJoinGroupByCode={handleJoinGroupByCode}
                onToggleFollow={handleToggleFollow}
                onCreateChallenge={handleCreateChallenge}
                onToggleChallengeJoin={handleToggleChallengeJoin}
                onContributeChallenge={handleContributeChallenge}
                leagueBoard={leagueBoard}
                leagueLoading={leagueLoading}
                onRefreshLeague={handleRefreshLeague}
                onClaimLeagueReward={handleClaimLeagueReward}
                morningPacts={morningPacts}
                onCreatePact={handleCreatePact}
                onJoinPact={handleJoinPact}
                onNudgePact={handleNudgePact}
                onClaimPactMilestone={handleClaimPactMilestone}
                onEndPact={handleEndPact}
              />
            )}

            {activeTab === 'shop' && (
              <GoldShopView
                user={user}
                onPurchaseItem={async (itemId) => {
                  const res = await purchaseGoldShopItem(itemId);
                  setWorkspace((prev) => (prev ? { ...prev, user: res.user } : prev));
                  triggerCelebration({
                    kind: 'victory_day',
                    title:
                      res.item.id === 'shop-shield-ice-freeze'
                        ? `❄️ +1 Escudo de Gelo Adquirido!`
                        : `Novo Item Desbloqueado: ${res.item.name}! ✨`,
                    subtitle:
                      res.item.id === 'shop-shield-ice-freeze'
                        ? 'Sua ofensiva está protegida contra 1 dia de imprevisto!'
                        : 'Seu novo item exclusivo já foi equipado no seu Avatar!',
                    badgeText: 'Loja Gold',
                    confetti: true,
                    avatars: [
                      {
                        name: res.user.fullName.split(' ')[0],
                        avatar: res.user.avatar,
                        streak: res.user.streak,
                      },
                    ],
                  });
                }}
                onEquipAvatarConfig={async (nextAvatar, nextCelebration) => {
                  const nextPrefs: UserPreferences = nextCelebration
                    ? {
                        ...user.preferences,
                        goldWallet: {
                          ...userGoldWallet,
                          equippedCelebration: nextCelebration,
                        },
                      }
                    : user.preferences;
                  await handleSaveProfile({
                    avatar: nextAvatar,
                    preferences: nextCelebration ? nextPrefs : undefined,
                  });
                }}
                onPreviewCelebration={(style: VictoryCelebrationStyle, title: string) => {
                  triggerCelebration({
                    kind: 'victory_day',
                    title,
                    subtitle: 'Efeito visual de vitória ativo nas suas conquistas!',
                    badgeText: 'Comemoração Especial',
                    celebrationStyle: style,
                    confetti: true,
                    avatars: [
                      {
                        name: user.fullName.split(' ')[0],
                        avatar: user.avatar,
                        streak: user.streak,
                      },
                    ],
                  });
                }}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileCustomizerView
                user={user}
                medals={medals}
                shareableAchievements={shareableAchievements}
                myFeedbacks={workspace.myFeedbacks ?? []}
                onFeedbacksUpdated={(feedbacks) =>
                  setWorkspace((prev) => (prev ? { ...prev, myFeedbacks: feedbacks } : prev))
                }
                onShareAchievement={handleShareAchievement}
                onSaveProfile={handleSaveProfile}
                onNavigateTab={(tab) => {
                  setActiveTab(tab);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenPermissionsGuide={() => setAlarmPermsOpen(true)}
                onAccountDeleted={() => {
                  void unsubscribeFromWebPush().catch(() => {});
                  resetClientSessionState();
                }}
              />
            )}
            </Suspense>
        </motion.div>
      </main>

      <OfflineIndicator />

      {/* Fixed Mobile App Bottom Tab Bar (Mobile-First Dock with iOS/Android safe-area) */}
      <nav
        aria-label="Navegação móvel"
        className="mobile-bottom-dock fixed right-0 bottom-0 left-0 z-40 border-t pt-1.5 shadow-[0_-12px_36px_rgba(0,0,0,0.24)] backdrop-blur-2xl md:hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="mx-auto grid max-w-lg grid-cols-6 items-stretch gap-0.5">
        {(
          [
            { id: 'today', label: 'Hoje', Icon: Sunrise },
            { id: 'tasks', label: 'Rotina', Icon: CheckSquare },
            { id: 'shop', label: 'Loja', Icon: ShoppingBag },
            { id: 'journal', label: 'Diário', Icon: CalendarDays },
            { id: 'community', label: 'Hub', Icon: Users },
            { id: 'profile', label: 'Perfil', Icon: User },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                navigateToTab(id);
              }}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-2xl px-0.5 py-1 text-[10px] font-semibold transition active:scale-95 min-[375px]:px-1 min-[375px]:text-[11px] ${
                active ? 'text-accent' : 'opacity-70 hover:opacity-100'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 h-1 w-7 rounded-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
              )}
              <span
                className={`flex h-7 w-9 items-center justify-center rounded-xl transition min-[380px]:w-11 ${
                  active ? 'bg-accent-soft shadow-sm' : ''
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="leading-none">{label}</span>
            </button>
          );
        })}
        </div>
      </nav>

      {/* Interactive Morning / Daily Guided Runner Modal */}
      <MorningRunnerModal
        open={runnerOpen}
        mode={user.preferences.routineMode}
        guideScope={runnerGuideScope}
        tasks={tasks}
        completedTaskIds={todayLog?.completedTaskIds ?? []}
        affirmations={affirmations}
        goals={goals}
        visionBoard={normalizeVisionBoard(user.preferences.visionBoard)}
        userAvatar={user.avatar}
        userFirstName={user.preferences.careProfile?.userNickname || user.fullName.split(' ')[0] || 'Praticante'}
        todayJournal={journals.find((j) => j.date === todayIso) ?? null}
        onSaveJournal={(payload) => handleSaveJournal(payload, { silent: true })}
        onClose={() => setRunnerOpen(false)}
        onCompleteTask={(taskId, mins) => handleToggleTask(taskId, todayIso, mins)}
        onUpdateTask={handleUpdateTask}
        onCreateAffirmation={handleCreateAffirmation}
        onUpdateAffirmation={handleUpdateAffirmation}
        onOpenVisionBoard={openVisionBoardManual}
        onOpenJournal={() => openJournalForDate(todayIso)}
        onChangeMode={(mode) =>
          handleSaveProfile({ preferences: { ...user.preferences, routineMode: mode } })
        }
        onPlayingChange={setIsGuidePlaying}
      />

      {/* 3D Dream Vision Board Modal (Manual or Step 2 after Streak Intro when configured) */}
      <VisionBoardModal
        open={visionBoardOpen}
        visionBoard={normalizeVisionBoard(user.preferences.visionBoard)}
        introMode={visionBoardIntroMode}
        initialEditMode={visionBoardEditMode}
        userFirstName={user.preferences.careProfile?.userNickname || user.fullName.split(' ')[0] || 'Praticante'}
        onClose={markDailyIntroDone}
        onContinueIntro={markDailyIntroDone}
        onSaveVisionBoard={handleSaveVisionBoard}
      />

      {/* Isolated Frameless Game-Style Daily Personalized Welcome Message (Step 1 on 1st Open of Day -> "Iniciar meu dia") */}
      <DailyWelcomeMessageOverlay
        open={dailyWelcomeOpen}
        reviewMode={dailyWelcomeReviewOnly}
        userFirstName={
          user.preferences.careProfile?.userNickname ||
          user.fullName.split(' ')[0] ||
          'Praticante'
        }
        careProfile={normalizeCareProfile(user.preferences.careProfile)}
        affirmationText={
          affirmations.find((a) => a.active)?.whatIWant || affirmations[0]?.whatIWant
        }
        topGoalTitle={
          goals.find((g) => g.status === 'active')?.title || goals[0]?.title
        }
        recentGratitude={journals[0]?.gratitude}
        recentFeeling={journals[0]?.dominantFeeling}
        recentMoodScore={journals[0]?.moodScore}
        streak={user.streak}
        onStartMyDay={handleDailyWelcomeStart}
      />

      {/* Isolated Game-Style Daily Avatar Streak Animation Overlay (Step 2 -> "Iniciar") */}
      <DailyStreakIntroOverlay
        open={streakIntroOpen}
        avatar={user.avatar}
        userFirstName={user.preferences.careProfile?.userNickname || user.fullName.split(' ')[0] || 'Praticante'}
        streak={user.streak}
        bestStreak={user.bestStreak}
        lostStreak={user.streak === 0 && (user.bestStreak > 0 || user.totalCompletedDays > 0)}
        onStart={handleStreakIntroStart}
      />

      {/* Smart Mobile Permissions & Default Alarm Setup Assistant */}
      <AlarmPermissionsModal
        open={alarmPermsOpen}
        mandatory={alarmPermsMandatory}
        onClose={() => {
          if (alarmPermsMandatory) {
            nativePermsSkippedSessionRef.current = true;
          }
          setAlarmPermsOpen(false);
        }}
        onOpenAlarmsTab={() => {
          setActiveTab('care');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      {/* Relatório Semanal Visual Compartilhável (WhatsApp / Instagram) */}
      <WeeklySummaryModal
        open={weeklySummaryOpen}
        user={user}
        logs={logs}
        tasks={tasks}
        onClose={() => setWeeklySummaryOpen(false)}
      />

      {/* Fase 4: Onboarding Gamificado de 45s (FTUE) para novos usuários */}
      <QuickOnboardingModal
        open={
          !onboardingDismissed &&
          user.totalCompletedDays === 0 &&
          !user.preferences.onboardingCompleted &&
          !dailyWelcomeOpen &&
          !streakIntroOpen &&
          !visionBoardOpen &&
          !alarmPermsOpen &&
          !runnerOpen
        }
        user={user}
        onSkip={() => {
          setOnboardingDismissed(true);
          void handleSaveProfile({
            preferences: { ...user.preferences, onboardingCompleted: true },
          }).catch(() => {});
        }}
        onComplete={async (payload) => {
          const res = await completeQuickOnboarding(payload);
          setWorkspace((prev) => (prev ? { ...prev, user: res.user } : prev));
          setOnboardingDismissed(true);
          triggerCelebration({
            kind: 'victory_day',
            title: '1ª Vitória Conquistada! 🔥',
            subtitle: `Bem-vindo à Arena! Você ganhou +${res.goldGain} Gold e +${res.xpGain} XP pela sua 1ª respiração guiada.`,
            badgeText: `+${res.goldGain} Gold · Início Épico`,
            goldReward: res.goldGain > 0 ? res.goldGain : undefined,
            confetti: true,
          });
        }}
      />

      {/* Avisos escalonados pós-despertar (5 em 5 min por 40 min: Laranja Opaco -> Laranja -> Amarelo -> 3x Vermelho com Avatar Bravo) */}
      <MorningGuideReminderBanner
        reminder={activeMorningGuideReminder}
        userAvatar={user.avatar}
        onStartGuide={openMorningGuideDirect}
        onDismiss={() => setActiveMorningGuideReminder(null)}
      />

      {/* Animação Fullscreen de Ganhos (Ouro, Baú Diário e Calendário de 14 Dias) */}
      <RewardCelebrationOverlay
        payload={rewardAnimation}
        onClose={() => setRewardAnimation(null)}
      />

      {/* Lembrete Sonoro de Tarefa (estilo alarme com notificação + som) */}
      <AnimatePresence>
        {activeTaskReminder && (
          <motion.div
            initial={{ opacity: 0, y: -24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.96 }}
            role="alertdialog"
            aria-label={`Lembrete da tarefa ${activeTaskReminder.title}`}
            className="surface-elevated fixed top-4 left-1/2 z-[125] w-[min(94vw,26rem)] -translate-x-1/2 rounded-3xl border p-4 shadow-2xl"
            style={{
              top: 'max(1rem, env(safe-area-inset-top))',
              borderColor: 'var(--accent)',
            }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                  <AlarmClock className="h-5 w-5 animate-bounce" />
                </span>
                <div className="min-w-0">
                  <p className="font-mono-tabular text-[10px] font-extrabold tracking-wider text-accent uppercase">
                    Lembrete de Tarefa · {activeTaskReminder.reminderTime || activeTaskReminder.scheduledTime}
                  </p>
                  <h3 className="font-display text-sm font-extrabold">{activeTaskReminder.title}</h3>
                  <p className="mt-0.5 text-[11px] opacity-75">
                    {activeTaskReminder.durationMinutes} min ·{' '}
                    {activeTaskReminder.routineScope === 'morning' ? 'Guia Matinal' : 'Guia Diário'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTaskReminder(null)}
                aria-label="Fechar lembrete"
                className="flex h-8 w-8 items-center justify-center rounded-xl border opacity-70 hover:opacity-100"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const scope = activeTaskReminder.routineScope === 'morning' ? 'morning' : 'daily';
                  setActiveTaskReminder(null);
                  setRunnerGuideScope(scope);
                  setRunnerOpen(true);
                }}
                className="accent-glow-btn flex-1 rounded-xl px-3 py-2 text-xs font-extrabold"
              >
                Iniciar no Guia
              </button>
              <button
                type="button"
                onClick={() => {
                  const taskId = activeTaskReminder.id;
                  const mins = activeTaskReminder.durationMinutes;
                  setActiveTaskReminder(null);
                  void handleToggleTask(taskId, todayIso, mins);
                }}
                className="rounded-xl border px-3 py-2 text-xs font-bold opacity-85 hover:opacity-100"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                Concluir
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast discreto de duplo toque em Voltar para sair do app */}
      <AnimatePresence>
        {exitBackToast && (
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            role="status"
            className="pointer-events-none fixed bottom-24 left-1/2 z-[120] -translate-x-1/2 rounded-full border border-white/20 bg-slate-950/92 px-4 py-2 text-xs font-semibold text-white shadow-2xl backdrop-blur-md md:bottom-8"
          >
            Toque em Voltar novamente para sair do Ruptura
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
