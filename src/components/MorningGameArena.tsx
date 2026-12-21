import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlarmClock,
  BarChart3,
  BellRing,
  BookOpen,
  Brain,
  Calendar,
  Check,
  Clock,
  Crosshair,
  Feather,
  Flag,
  Flame,
  Gift,
  ListChecks,
  Lock,
  Menu,
  Play,
  ScrollText,
  Share2,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Sunrise,
  Target,
  Timer,
  Trophy,
  X,
} from 'lucide-react';
import type {
  AffirmationItem,
  DailyLog,
  GoalLevel10,
  JournalEntry,
  MorningPactItem,
  MorningTask,
  ShareableAchievement,
  UserProfile,
  WidgetId,
} from '../types/miracle';
import {
  WAKE_UP_STEPS,
  buildConsistencySeries,
  buildHorizonTimelineSeries,
  computeAscendingTimelinePoints,
  computeLevelFromXp,
  evaluateContextualReminder,
  getChallengePhase,
  getLocalIsoDate,
  getRecentDates,
  isMorningStreakTask,
} from '../utils/miracleRules';
import { SAVER_LABELS } from '../utils/themes';
import {
  GOLD_REWARDS,
  GOLD_SHOP_ITEMS,
  RARITY_META,
  STREAK_CALENDAR_REWARDS,
  getStreakCalendarCycleState,
  getStreakCalendarRewardForDay,
  normalizeGoldWallet,
} from '../utils/goldShopCatalog';
import { showNativeNotification, subscribeToWebPush } from '../lib/pushClient';
import { fetchWeeklyAiInsights, type WeeklyAiCoachResponse } from '../lib/api';
import { shouldShowEveningAvatarCall } from '../utils/eveningJournalReminder';
import { evaluateDailyQuests, type DailyQuestId } from '../utils/dailyQuests';
import { triggerHaptic } from '../utils/haptics';
import { acquireBodyScrollLock } from '../utils/scrollLock';
import { Avatar2D3D, getAvatarCollarRatio } from './Avatar2D3D';
import { GoldNuggetIcon } from './CelebrationOverlay';
import { FriendStreakPanel } from './FriendStreakPanel';
import { CompanionDockCard } from './CompanionDockCard';

type HorizonMode = 'day' | 'week' | 'month';
type GamePanelId =
  | 'savers_progress'
  | 'nma_wake'
  | 'motivational_coach'
  | 'weekly_consistency'
  | 'challenge_30d'
  | 'reading_pace';

type AvatarPlayState =
  | { mode: 'resting' }
  | {
      mode: 'grabbed';
      pinchX: number;
      pinchY: number;
      swingDeg: number;
      hoverIndex: number;
    }
  | {
      mode: 'landing_hop';
      nodeIndex: number;
      offsetY: number;
    }
  | {
      mode: 'step_hops';
      currentX: number;
      currentY: number;
      targetIndex: number;
      stepNum: number;
      totalSteps: number;
    }
  | {
      mode: 'elevator';
      stage: 'arrive' | 'riding' | 'exit';
      currentX: number;
      currentY: number;
      targetIndex: number;
    };

interface MorningGameArenaProps {
  user: UserProfile;
  tasks: MorningTask[];
  goals: GoalLevel10[];
  affirmations: AffirmationItem[];
  logs: DailyLog[];
  journals: JournalEntry[];
  todayLog: DailyLog;
  shareableAchievements: ShareableAchievement[];
  onToggleTask: (taskId: string, date: string) => Promise<void>;
  onToggleWakeStep: (step: number, date: string) => Promise<void>;
  onChangeRoutineMode: (mode: 'full' | 'six_min') => Promise<void>;
  onStartRunner: () => void;
  onStartRunnerWithScope?: (scope: 'morning' | 'daily') => void;
  onOpenJournal: (date?: string) => void;
  onOpenTasksTab: () => void;
  onShareAchievement: (achievementKey: string) => Promise<void>;
  onUpdateTask?: (id: string, payload: Partial<MorningTask>) => Promise<void>;
  onOpenVisionBoard?: (editMode?: boolean) => void;
  onOpenShopTab?: () => void;
  onClaimCalendarReward?: (cycleDay: number) => Promise<void>;
  onClaimDailyQuest?: (questId: DailyQuestId) => Promise<void>;
  onClaimDailyQuestChest?: () => Promise<void>;
  morningPacts?: MorningPactItem[];
  onCreatePact?: () => Promise<{ inviteCode: string } | void>;
  onJoinPact?: (inviteCode: string) => Promise<void>;
  onNudgePact?: (pactId: string) => Promise<void>;
  onClaimPactMilestone?: (pactId: string) => Promise<void>;
  onOpenDailyWelcome?: () => void;
  onOpenWeeklySummary?: () => void;
}

interface ArenaNode {
  id: string;
  kind: 'wake' | 'task' | 'summit' | 'day';
  shortLabel: string;
  subLabel?: string;
  title: string;
  subtitle: string;
  completed: boolean;
  partial?: boolean;
  isFuture?: boolean;
  date?: string;
  task?: MorningTask;
}

export function MorningGameArena({
  user,
  tasks,
  goals,
  affirmations,
  logs,
  journals,
  todayLog,
  shareableAchievements,
  onToggleTask,
  onToggleWakeStep,
  onChangeRoutineMode,
  onStartRunner,
  onStartRunnerWithScope,
  onOpenJournal,
  onOpenTasksTab,
  onShareAchievement,
  onUpdateTask,
  onOpenVisionBoard,
  onOpenShopTab,
  onClaimCalendarReward,
  onClaimDailyQuest,
  onClaimDailyQuestChest,
  morningPacts = [],
  onCreatePact,
  onJoinPact,
  onNudgePact,
  onClaimPactMilestone,
  onOpenDailyWelcome,
  onOpenWeeklySummary,
}: MorningGameArenaProps) {
  const today = getLocalIsoDate();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const filterRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const prefersReducedMotion = useReducedMotion();

  const [horizon, setHorizon] = useState<HorizonMode>('day');
  const [climbScope, setClimbScope] = useState<'morning' | 'daily'>('morning');
  const [onlyPending, setOnlyPending] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [claimingDay, setClaimingDay] = useState<number | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimingQuestKey, setClaimingQuestKey] = useState<string | null>(null);
  const [questClaimError, setQuestClaimError] = useState<string | null>(null);
  const [activePanel, setActivePanel] = useState<GamePanelId | null>(null);
  const [stageConfirmOpen, setStageConfirmOpen] = useState(false);
  const [streakCalendarOpen, setStreakCalendarOpen] = useState(false);
  const [arenaOptionsOpen, setArenaOptionsOpen] = useState(false);
  const [dailyQuestsModalOpen, setDailyQuestsModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [homeAiInsights, setHomeAiInsights] = useState<WeeklyAiCoachResponse | null>(null);
  const [insightClockTick, setInsightClockTick] = useState(() => Date.now());

  useEffect(() => {
    let cancelled = false;
    void fetchWeeklyAiInsights(today)
      .then((res) => {
        if (!cancelled) setHomeAiInsights(res);
      })
      .catch(() => {});
    const clockId = window.setInterval(() => setInsightClockTick(Date.now()), 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(clockId);
    };
  }, [today, user.id]);
  const [eveningClockTick, setEveningClockTick] = useState(() => Math.floor(Date.now() / 60_000));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setEveningClockTick(Math.floor(Date.now() / 60_000));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const todayJournalEntry = useMemo(
    () => journals.find((j) => j.date === todayLog.date),
    [journals, todayLog.date]
  );

  const dailyQuestsState = useMemo(() => {
    const wallet = normalizeGoldWallet(user.preferences.goldWallet, {
      xp: user.xp,
      totalCompletedDays: user.totalCompletedDays,
      streak: user.streak,
      bestStreak: user.bestStreak,
    });
    return evaluateDailyQuests({
      dateIso: today,
      tasks,
      todayLog,
      todayJournal: todayJournalEntry ?? null,
      rewardedKeys: wallet.rewardedKeys,
    });
  }, [today, tasks, todayLog, todayJournalEntry, user]);
  const showEveningJournalPrompt = useMemo(() => {
    void eveningClockTick;
    return shouldShowEveningAvatarCall(todayJournalEntry, new Date());
  }, [todayJournalEntry, eveningClockTick]);

  useEffect(() => {
    const onCloseTopModal = (ev: Event) => {
      if (shareModalOpen) {
        ev.preventDefault();
        setShareModalOpen(false);
        return;
      }
      if (dailyQuestsModalOpen) {
        ev.preventDefault();
        setDailyQuestsModalOpen(false);
        return;
      }
      if (stageConfirmOpen) {
        ev.preventDefault();
        setStageConfirmOpen(false);
        return;
      }
      if (streakCalendarOpen) {
        ev.preventDefault();
        setStreakCalendarOpen(false);
        return;
      }
      if (activePanel) {
        ev.preventDefault();
        setActivePanel(null);
        return;
      }
      if (arenaOptionsOpen) {
        ev.preventDefault();
        setArenaOptionsOpen(false);
        return;
      }
      if (filterOpen) {
        ev.preventDefault();
        setFilterOpen(false);
      }
    };
    window.addEventListener('ruptura:close-top-modal', onCloseTopModal);
    return () => window.removeEventListener('ruptura:close-top-modal', onCloseTopModal);
  }, [shareModalOpen, dailyQuestsModalOpen, stageConfirmOpen, streakCalendarOpen, activePanel, arenaOptionsOpen, filterOpen]);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [isAvatarMoving, setIsAvatarMoving] = useState(false);
  const [playState, setPlayState] = useState<AvatarPlayState>({ mode: 'resting' });

  const sequenceTokenRef = useRef(0);
  const grabPhysicsRef = useRef<{
    active: boolean;
    pointerId: number | null;
    clientX: number;
    clientY: number;
    lastPinchX: number;
    pinchX: number;
    pinchY: number;
    angle: number;
    angularVel: number;
    hoverIndex: number;
    rafId: number;
  }>({
    active: false,
    pointerId: null,
    clientX: 0,
    clientY: 0,
    lastPinchX: 0,
    pinchX: 0,
    pinchY: 0,
    angle: 0,
    angularVel: 0,
    hoverIndex: 0,
    rafId: 0,
  });

  const activeTasks = useMemo(
    () =>
      [...tasks]
        .filter((t) => t.active && (climbScope === 'daily' ? true : isMorningStreakTask(t)))
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [tasks, climbScope]
  );
  const completedSet = useMemo(
    () => new Set(todayLog.completedTaskIds),
    [todayLog.completedTaskIds]
  );
  const morningStreakTasks = useMemo(
    () => tasks.filter((t) => t.active && isMorningStreakTask(t)),
    [tasks]
  );
  const completedCount = activeTasks.filter((t) => completedSet.has(t.id)).length;
  const allTasksDone = activeTasks.length > 0 && completedCount >= activeTasks.length;
  const allMorningTasksDone =
    morningStreakTasks.length > 0 &&
    morningStreakTasks.every((t) => completedSet.has(t.id));
  const completionPct =
    activeTasks.length > 0 ? Math.round((completedCount / activeTasks.length) * 100) : 0;
  const totalFullMinutes = useMemo(
    () => activeTasks.reduce((acc, t) => acc + t.durationMinutes, 0),
    [activeTasks]
  );

  const levelInfo = computeLevelFromXp(user.xp);
  const phaseInfo = getChallengePhase(user.streak);
  const firstName = user.fullName.split(' ')[0] || 'Praticante';
  const hasTodayJournal = useMemo(
    () => journals.some((j) => j.date === today),
    [journals, today]
  );

  const currentMonthLabel = useMemo(() => {
    const label = new Intl.DateTimeFormat('pt-BR', {
      month: 'long',
      year: 'numeric',
    }).format(new Date());
    return label.charAt(0).toUpperCase() + label.slice(1);
  }, []);

  const currentMonthShort = useMemo(() => {
    const label = new Intl.DateTimeFormat('pt-BR', { month: 'short' })
      .format(new Date())
      .replace('.', '');
    return label.charAt(0).toUpperCase() + label.slice(1);
  }, []);

  const nextPendingTask = activeTasks.find((t) => !completedSet.has(t.id));
  const reminder = evaluateContextualReminder({
    userName: user.fullName,
    completedCount,
    totalCount: activeTasks.length,
    nmaScore: todayLog.nmaScore,
    streak: user.streak,
    nextPendingTitle: nextPendingTask?.title,
  });

  const recent14 = useMemo(() => getRecentDates(14), [today]);
  const consistency14 = useMemo(
    () => buildConsistencySeries(logs, tasks, recent14, climbScope === 'daily' ? 'all' : 'morning'),
    [logs, tasks, recent14, climbScope]
  );
  const completed14Count = consistency14.filter((d) => d.status === 'completed').length;

  const journalDates = useMemo(() => journals.map((j) => j.date), [journals]);

  // Build nodes dynamically according to Day / Current Week / Current Month horizon
  const nodes: ArenaNode[] = useMemo(() => {
    if (horizon === 'day') {
      const wakeNode: ArenaNode = {
        id: 'node-wake',
        kind: 'wake',
        shortLabel: 'Ignição',
        title: `Protocolo de Ignição Matinal (IDA ${todayLog.nmaScore}/6)`,
        subtitle: `${todayLog.wakeStepsCompleted.length}/5 passos ao acordar`,
        completed: todayLog.wakeStepsCompleted.length >= 3,
      };

      const visibleTasks = onlyPending
        ? activeTasks.filter((t) => !completedSet.has(t.id))
        : activeTasks;

      const stripLeadingTimePrefix = (rawTitle: string): string =>
        rawTitle
          .replace(
            /^\s*(?:\d{1,2}:\d{2}|\d{1,2}h\d{2}|\d{1,2}h(?=\s*[-–—:·àa]))(?:\s*(?:-|–|—|às|as|a)\s*(?:\d{1,2}:\d{2}|\d{1,2}h\d{0,2}))?\s*[-–—:·]?\s*/i,
            ''
          )
          .trim();

      const getCompactTaskLabel = (t: MorningTask): string => {
        const cleaned = stripLeadingTimePrefix(t.title);
        if (!cleaned) return (SAVER_LABELS[t.saverType] ?? SAVER_LABELS.CUSTOM).title.split(' ')[0];
        return cleaned.length > 14 ? `${cleaned.slice(0, 13).trim()}…` : cleaned;
      };

      const taskNodes: ArenaNode[] = visibleTasks.map((t) => {
        const dur =
          user.preferences.routineMode === 'six_min'
            ? `${t.sixMinDurationSeconds}s`
            : `${t.durationMinutes} min`;
        return {
          id: `node-task-${t.id}`,
          kind: 'task',
          shortLabel: getCompactTaskLabel(t),
          subLabel: t.scheduledTime,
          title: t.title,
          subtitle: `${t.scheduledTime} · ${dur} · ${t.targetMetricValue} ${t.targetMetricLabel}`,
          completed: completedSet.has(t.id),
          task: t,
        };
      });

      const summitNode: ArenaNode = {
        id: 'node-summit',
        kind: 'summit',
        shortLabel: 'Ápice',
        title:
          climbScope === 'daily'
            ? `Dia Completo · Fase ${phaseInfo.phaseNumber}`
            : `Ritual Concluído · Fase ${phaseInfo.phaseNumber}`,
        subtitle: allTasksDone
          ? `${Math.min(30, user.streak)}/30 dias seguidos`
          : `${completedCount}/${activeTasks.length} práticas concluídas hoje`,
        completed: allTasksDone,
      };

      return [wakeNode, ...taskNodes, summitNode];
    }

    const horizonDays = buildHorizonTimelineSeries({
      horizon,
      logs,
      tasks,
      journalDates,
      scope: climbScope === 'daily' ? 'all' : 'morning',
    });

    return horizonDays.map((day) => ({
      id: `node-${horizon}-${day.date}`,
      kind: 'day',
      shortLabel: day.shortLabel,
      subLabel: day.isFuture ? 'Previsto' : day.pct > 0 ? `${day.pct}%` : undefined,
      title: day.title,
      subtitle: day.subtitle,
      completed: day.status === 'completed',
      partial: day.status === 'partial',
      isFuture: day.isFuture,
      date: day.date,
    }));
  }, [
    activeTasks,
    allTasksDone,
    climbScope,
    completedCount,
    completedSet,
    horizon,
    journalDates,
    logs,
    onlyPending,
    phaseInfo.phaseNumber,
    tasks,
    todayLog.nmaScore,
    todayLog.wakeStepsCompleted.length,
    user.preferences.routineMode,
    user.streak,
  ]);

  // Avatar stands on next pending step (Day) or on Today (Week/Month)
  const avatarNodeIndex = useMemo(() => {
    if (nodes.length === 0) return 0;
    if (horizon === 'day') {
      if (allTasksDone) return nodes.length - 1;
      const idx = nodes.findIndex((n) => n.kind === 'task' && !n.completed);
      return idx >= 0 ? idx : 0;
    }
    const todayIdx = nodes.findIndex((n) => n.date === today);
    return todayIdx >= 0 ? todayIdx : nodes.length - 1;
  }, [allTasksDone, horizon, nodes, today]);

  const [selectedIndex, setSelectedIndex] = useState<number>(avatarNodeIndex);

  useEffect(() => {
    setSelectedIndex(avatarNodeIndex);
  }, [avatarNodeIndex, horizon, onlyPending, climbScope]);

  const [containerWidth, setContainerWidth] = useState(() =>
    typeof window !== 'undefined' ? Math.max(320, Math.min(1152, window.innerWidth - 32)) : 960
  );

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0) {
        setContainerWidth(el.clientWidth);
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Close animated pop-out dialog or corner filter menu on Escape / outside click + lock body scroll on modals
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        if (shareModalOpen) setShareModalOpen(false);
        else if (dailyQuestsModalOpen) setDailyQuestsModalOpen(false);
        else if (stageConfirmOpen) setStageConfirmOpen(false);
        else if (streakCalendarOpen) setStreakCalendarOpen(false);
        else if (arenaOptionsOpen) setArenaOptionsOpen(false);
        else if (filterOpen) setFilterOpen(false);
        else if (activePanel) setActivePanel(null);
      }
    }
    function onDocPointerDown(e: PointerEvent) {
      if (filterOpen && filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onDocPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onDocPointerDown);
    };
  }, [activePanel, arenaOptionsOpen, dailyQuestsModalOpen, filterOpen, shareModalOpen, stageConfirmOpen, streakCalendarOpen]);

  useEffect(() => {
    const hasModalOpen = Boolean(
      activePanel ||
        arenaOptionsOpen ||
        dailyQuestsModalOpen ||
        shareModalOpen ||
        stageConfirmOpen ||
        streakCalendarOpen
    );
    if (!hasModalOpen) return;
    return acquireBodyScrollLock();
  }, [activePanel, arenaOptionsOpen, dailyQuestsModalOpen, shareModalOpen, stageConfirmOpen, streakCalendarOpen]);

  // Mouse drag-to-pan without visible scrollbars (touch uses native kinetic swipe)
  useEffect(() => {
    if (!isDragging) return;
    function onMove(e: PointerEvent) {
      const state = dragStateRef.current;
      const el = scrollRef.current;
      if (!state.active || !el) return;
      const dx = e.clientX - state.startX;
      if (Math.abs(dx) > 5) {
        state.moved = true;
      }
      el.scrollLeft = state.startScrollLeft - dx;
    }
    function onEnd() {
      dragStateRef.current.active = false;
      setIsDragging(false);
      window.setTimeout(() => {
        dragStateRef.current.moved = false;
      }, 0);
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
  }, [isDragging]);

  const isMobileViewport = containerWidth < 640;
  const minStepSpacing = horizon === 'month' ? (isMobileViewport ? 62 : 66) : isMobileViewport ? 106 : 114;
  const stageWidth = Math.max(containerWidth, nodes.length * minStepSpacing);
  const stageHeight = isMobileViewport ? 358 : 374;
  const footOffset = horizon === 'month' ? 18 : 25;

  const points = useMemo(
    () => computeAscendingTimelinePoints(nodes.length, stageWidth, stageHeight),
    [nodes.length, stageHeight, stageWidth]
  );

  // Câmera inteligente da Escalada do Dia:
  // Degrau 0 -> posição inicial exata; sobe 2 degraus (0 -> 1 -> 2) normalmente;
  // a partir do 3º degrau (index >= 2), os degraus se movem sob os pés mantendo o Avatar centralizado na mesma altura!
  const dayCameraShiftY = useMemo(() => {
    if (horizon !== 'day' || avatarNodeIndex < 2) return 0;
    const anchorPt = points[2];
    const currentPt = points[avatarNodeIndex];
    if (!anchorPt || !currentPt) return 0;
    return Math.round(anchorPt.y - currentPt.y);
  }, [horizon, avatarNodeIndex, points]);

  const stagePadRight = horizon === 'day' ? Math.round(containerWidth * 0.48) : 0;

  const prevHorizonRef = useRef<HorizonMode>(horizon);
  const prevAvatarIdxRef = useRef<number>(avatarNodeIndex);

  useEffect(() => {
    if (prevAvatarIdxRef.current !== avatarNodeIndex) {
      prevAvatarIdxRef.current = avatarNodeIndex;
      setIsAvatarMoving(true);
      const t = window.setTimeout(() => setIsAvatarMoving(false), 820);
      return () => window.clearTimeout(t);
    }
  }, [avatarNodeIndex]);

  const activeGrabCleanupRef = useRef<(() => void) | null>(null);

  const cancelAvatarSequences = useCallback(() => {
    sequenceTokenRef.current += 1;
    if (grabPhysicsRef.current.rafId) {
      window.cancelAnimationFrame(grabPhysicsRef.current.rafId);
      grabPhysicsRef.current.rafId = 0;
    }
    if (activeGrabCleanupRef.current) {
      activeGrabCleanupRef.current();
      activeGrabCleanupRef.current = null;
    }
    grabPhysicsRef.current.active = false;
    grabPhysicsRef.current.pointerId = null;
  }, []);

  useEffect(() => {
    cancelAvatarSequences();
    setPlayState({ mode: 'resting' });
  }, [avatarNodeIndex, cancelAvatarSequences, climbScope, horizon, onlyPending]);

  useEffect(() => {
    return () => {
      cancelAvatarSequences();
    };
  }, [cancelAvatarSequences]);

  const findNearestNodeIndex = useCallback(
    (stageX: number, stageY: number) => {
      if (points.length === 0) return 0;
      let bestIdx = 0;
      let bestDist = Number.POSITIVE_INFINITY;
      for (let i = 0; i < points.length; i++) {
        const dx = points[i].x - stageX;
        const dy = points[i].y - stageY;
        const dist = dx * dx + dy * dy;
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
      return bestIdx;
    },
    [points]
  );

  const followScrollToX = useCallback((stageX: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const viewLeft = el.scrollLeft;
    const viewRight = viewLeft + el.clientWidth;
    const margin = Math.min(96, el.clientWidth * 0.22);
    if (stageX < viewLeft + margin) {
      el.scrollLeft = Math.max(0, stageX - margin);
    } else if (stageX > viewRight - margin) {
      el.scrollLeft = Math.max(0, stageX - el.clientWidth + margin);
    }
  }, []);

  const runAvatarReturnSequence = useCallback(
    async (dropIdx: number, startPinchX: number, startPinchY: number) => {
      const destIdx = avatarNodeIndex;
      const dropPt = points[dropIdx];
      const destPt = points[destIdx];
      if (!dropPt || !destPt) {
        setPlayState({ mode: 'resting' });
        return;
      }

      const token = ++sequenceTokenRef.current;
      const isCancelled = () => sequenceTokenRef.current !== token;

      const animateSegment = (
        durationMs: number,
        onFrame: (t: number) => void
      ): Promise<boolean> =>
        new Promise((resolve) => {
          if (prefersReducedMotion || durationMs <= 0) {
            onFrame(1);
            resolve(!isCancelled());
            return;
          }
          const startTs = performance.now();
          const tick = (now: number) => {
            if (isCancelled()) {
              resolve(false);
              return;
            }
            const t = Math.min(1, (now - startTs) / durationMs);
            onFrame(t);
            if (t < 1) {
              window.requestAnimationFrame(tick);
            } else {
              resolve(true);
            }
          };
          window.requestAnimationFrame(tick);
        });

      const waitMs = (ms: number): Promise<boolean> =>
        new Promise((resolve) => {
          window.setTimeout(() => resolve(!isCancelled()), prefersReducedMotion ? 20 : ms);
        });

      const GRAB_FINGER_OFFSET_Y = 28;
      const collarRatio = getAvatarCollarRatio(user.avatar.avatarScale);
      const startFootY = startPinchY + GRAB_FINGER_OFFSET_Y + Math.round((1 - collarRatio.yRatio) * 64);
      const dropFootX = dropPt.x;
      const dropFootY = dropPt.y - footOffset;

      // 1. Pouso no degrau escolhido + pulo comemorativo ao chegar lá
      const okDrop = await animateSegment(160, (t) => {
        const ease = 1 - Math.pow(1 - t, 3);
        const cx = startPinchX + (dropFootX - startPinchX) * ease;
        const cy = startFootY + (dropFootY - startFootY) * ease;
        setPlayState({
          mode: 'step_hops',
          currentX: cx,
          currentY: cy,
          targetIndex: destIdx,
          stepNum: 0,
          totalSteps: Math.abs(destIdx - dropIdx),
        });
      });
      if (!okDrop) return;

      // Pulo alegre ao pousar no degrau escolhido
      const okLandHop = await animateSegment(280, (t) => {
        const arc = Math.sin(t * Math.PI) * 34;
        setPlayState({
          mode: 'landing_hop',
          nodeIndex: dropIdx,
          offsetY: -arc,
        });
      });
      if (!okLandHop) return;

      const distance = Math.abs(destIdx - dropIdx);
      if (distance === 0) {
        setPlayState({ mode: 'resting' });
        return;
      }

      // 2A. Até 3 degraus de distância: volta pulando de parte em parte (degrau por degrau)
      if (distance <= 3) {
        const dir = destIdx > dropIdx ? 1 : -1;
        let currentIdx = dropIdx;
        for (let step = 1; step <= distance; step++) {
          const nextIdx = currentIdx + dir;
          const pA = points[currentIdx];
          const pB = points[nextIdx];
          if (!pA || !pB) break;

          const yA = pA.y - footOffset;
          const yB = pB.y - footOffset;
          const okStep = await animateSegment(330, (t) => {
            const easeX = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
            const cx = pA.x + (pB.x - pA.x) * easeX;
            const cy = yA + (yB - yA) * t - Math.sin(t * Math.PI) * 44;
            followScrollToX(cx);
            setPlayState({
              mode: 'step_hops',
              currentX: cx,
              currentY: cy,
              targetIndex: destIdx,
              stepNum: step,
              totalSteps: distance,
            });
          });
          if (!okStep) return;

          currentIdx = nextIdx;
          if (step < distance) {
            const okPause = await waitMs(65);
            if (!okPause) return;
          }
        }
        setPlayState({ mode: 'resting' });
        return;
      }

      // 2B. Mais de 3 degraus: aparece um Elevador Express que embarca e leva o avatar de volta
      const fromY = dropPt.y - footOffset;
      const destY = destPt.y - footOffset;

      setPlayState({
        mode: 'elevator',
        stage: 'arrive',
        currentX: dropPt.x,
        currentY: fromY,
        targetIndex: destIdx,
      });
      if (!(await waitMs(380))) return;

      const rideDuration = Math.min(1450, 820 + distance * 42);
      const okRide = await animateSegment(rideDuration, (t) => {
        const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        const cx = dropPt.x + (destPt.x - dropPt.x) * ease;
        // Sobe levemente em arco suave acima da rota dos nós durante o trajeto de elevador
        const lift = Math.sin(t * Math.PI) * 28;
        const cy = fromY + (destY - fromY) * ease - lift;
        followScrollToX(cx);
        setPlayState({
          mode: 'elevator',
          stage: 'riding',
          currentX: cx,
          currentY: cy,
          targetIndex: destIdx,
        });
      });
      if (!okRide) return;

      setPlayState({
        mode: 'elevator',
        stage: 'exit',
        currentX: destPt.x,
        currentY: destY,
        targetIndex: destIdx,
      });
      if (!(await waitMs(320))) return;

      setPlayState({ mode: 'resting' });
    },
    [avatarNodeIndex, followScrollToX, footOffset, points, prefersReducedMotion, user.avatar.avatarScale]
  );

  function handleAvatarPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.stopPropagation();
    const stageEl = stageRef.current;
    if (!stageEl || points.length === 0) return;

    e.preventDefault();
    cancelAvatarSequences();

    try {
      stageEl.setPointerCapture(e.pointerId);
    } catch {
      // Some synthetic environments ignore pointer capture
    }

    const GRAB_FINGER_OFFSET_Y = 28;
    const maxPinchY = Math.max(40, stageHeight - 92);
    const rect = stageEl.getBoundingClientRect();
    const pinchX = Math.max(28, Math.min(stageWidth - 28, e.clientX - rect.left));
    const pinchY = Math.max(36, Math.min(maxPinchY, e.clientY - rect.top));
    const collarRatio = getAvatarCollarRatio(user.avatar.avatarScale);
    const estFootY = pinchY + GRAB_FINGER_OFFSET_Y + Math.round((1 - collarRatio.yRatio) * 64);
    const hoverIndex = findNearestNodeIndex(pinchX, estFootY);

    grabPhysicsRef.current = {
      active: true,
      pointerId: e.pointerId,
      clientX: e.clientX,
      clientY: e.clientY,
      lastPinchX: pinchX,
      pinchX,
      pinchY,
      angle: 0,
      angularVel: 0,
      hoverIndex,
      rafId: 0,
    };

    setPlayState({
      mode: 'grabbed',
      pinchX,
      pinchY,
      swingDeg: 0,
      hoverIndex,
    });

    const stepPhysics = () => {
      const phys = grabPhysicsRef.current;
      const curStage = stageRef.current;
      if (!phys.active || !curStage) return;

      // Auto-pan suave quando arrasta o avatar próximo às bordas horizontalmente (mobile e desktop)
      const scrollEl = scrollRef.current;
      if (scrollEl) {
        const sRect = scrollEl.getBoundingClientRect();
        const edgeThreshold = Math.min(54, sRect.width * 0.14);
        if (phys.clientX < sRect.left + edgeThreshold && scrollEl.scrollLeft > 0) {
          scrollEl.scrollLeft = Math.max(0, scrollEl.scrollLeft - 7);
        } else if (
          phys.clientX > sRect.right - edgeThreshold &&
          scrollEl.scrollLeft < scrollEl.scrollWidth - scrollEl.clientWidth
        ) {
          scrollEl.scrollLeft = Math.min(
            scrollEl.scrollWidth - scrollEl.clientWidth,
            scrollEl.scrollLeft + 7
          );
        }
      }

      const stRect = curStage.getBoundingClientRect();
      const targetX = Math.max(28, Math.min(stageWidth - 28, phys.clientX - stRect.left));
      const targetY = Math.max(36, Math.min(maxPinchY, phys.clientY - stRect.top));

      const vx = targetX - phys.lastPinchX;
      phys.lastPinchX = targetX;
      phys.pinchX = targetX;
      phys.pinchY = targetY;

      // Pêndulo real pivotado na ponta da camisa: puxa pra trás proporcionalmente à velocidade horizontal
      const clampedVx = Math.max(-42, Math.min(42, vx));
      const accel = -0.15 * phys.angle - 0.18 * phys.angularVel - clampedVx * 0.24;
      phys.angularVel += accel;
      phys.angle = Math.max(-36, Math.min(36, phys.angle + phys.angularVel));

      const footEstimateY = targetY + GRAB_FINGER_OFFSET_Y + Math.round((1 - collarRatio.yRatio) * 64);
      const nextHover = findNearestNodeIndex(targetX, footEstimateY);
      phys.hoverIndex = nextHover;

      setPlayState({
        mode: 'grabbed',
        pinchX: targetX,
        pinchY: targetY,
        swingDeg: phys.angle,
        hoverIndex: nextHover,
      });

      phys.rafId = window.requestAnimationFrame(stepPhysics);
    };

    grabPhysicsRef.current.rafId = window.requestAnimationFrame(stepPhysics);

    const onWindowMove = (ev: PointerEvent) => {
      if (!grabPhysicsRef.current.active) return;
      if (grabPhysicsRef.current.pointerId !== null && ev.pointerId !== grabPhysicsRef.current.pointerId) {
        return;
      }
      grabPhysicsRef.current.clientX = ev.clientX;
      grabPhysicsRef.current.clientY = ev.clientY;
    };

    const cleanupListeners = () => {
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', finishGrab);
      window.removeEventListener('pointercancel', finishGrab);
    };

    const finishGrab = (ev: PointerEvent) => {
      if (!grabPhysicsRef.current.active) {
        cleanupListeners();
        return;
      }
      if (grabPhysicsRef.current.pointerId !== null && ev.pointerId !== grabPhysicsRef.current.pointerId) {
        return;
      }
      cleanupListeners();
      activeGrabCleanupRef.current = null;

      const finalHover = grabPhysicsRef.current.hoverIndex;
      const finalPinchX = grabPhysicsRef.current.pinchX;
      const finalPinchY = grabPhysicsRef.current.pinchY;

      cancelAvatarSequences();
      void runAvatarReturnSequence(finalHover, finalPinchX, finalPinchY);
    };

    activeGrabCleanupRef.current = cleanupListeners;
    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', finishGrab);
    window.addEventListener('pointercancel', finishGrab);
  }

  function centerTimelineOnAvatar(instant = false) {
    const el = scrollRef.current;
    const pt = points[avatarNodeIndex];
    if (!el || !pt) return;
    // Na escalada do dia: degraus 0 e 1 mantêm o enquadramento inicial exato;
    // a partir do 3º degrau (index >= 2), os degraus deslizam mantendo o Avatar centralizado no meio até o topo!
    const targetLeft =
      horizon === 'day' && avatarNodeIndex < 2
        ? 0
        : Math.max(0, pt.x - el.clientWidth / 2);
    el.scrollTo({
      left: targetLeft,
      behavior: instant || prefersReducedMotion ? 'auto' : 'smooth',
    });
  }

  // Focus scroll viewport around Avatar node (snap immediately on horizon switch)
  useEffect(() => {
    const horizonChanged = prevHorizonRef.current !== horizon;
    prevHorizonRef.current = horizon;
    centerTimelineOnAvatar(horizonChanged);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avatarNodeIndex, horizon, points, prefersReducedMotion]);

  const selectedNode = nodes[Math.min(selectedIndex, nodes.length - 1)] ?? nodes[0];
  const avatarPoint = points[avatarNodeIndex] ?? points[0];

  const nodeShareable = useMemo(() => {
    if (!selectedNode || horizon !== 'day') return undefined;
    if (selectedNode.kind === 'task' && selectedNode.task) {
      return shareableAchievements.find((a) => a.taskId === selectedNode.task?.id);
    }
    if (selectedNode.kind === 'summit' && allTasksDone) {
      return shareableAchievements.find((a) => a.key === `routine:${today}`);
    }
    return undefined;
  }, [allTasksDone, horizon, selectedNode, shareableAchievements, today]);

  async function handleQuickToggle(task: MorningTask) {
    setBusyKey(task.id);
    setShareFeedback(null);
    try {
      await onToggleTask(task.id, today);
    } catch {
      setShareFeedback('Não foi possível sincronizar a etapa. Tente novamente.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleWakeClick(step: number) {
    setBusyKey(`wake-${step}`);
    try {
      await onToggleWakeStep(step, today);
    } catch {
      setShareFeedback('Não foi possível sincronizar o passo de ignição. Tente novamente.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handlePrimaryStageAction() {
    if (horizon === 'day') {
      if (selectedNode?.kind === 'task' && selectedNode.task) {
        await handleQuickToggle(selectedNode.task);
        return;
      }
      if (selectedNode?.kind === 'wake') {
        const nextStep = WAKE_UP_STEPS.find(
          (w) => !todayLog.wakeStepsCompleted.includes(w.step)
        );
        if (nextStep) {
          await handleWakeClick(nextStep.step);
          return;
        }
        if (nextPendingTask) {
          await handleQuickToggle(nextPendingTask);
          return;
        }
      }
      if (!allTasksDone && nextPendingTask) {
        await handleQuickToggle(nextPendingTask);
        return;
      }
      onOpenJournal(today);
      return;
    }

    if (selectedNode?.isFuture) {
      setHorizon('day');
      return;
    }

    if (selectedNode?.date === today && nextPendingTask) {
      await handleQuickToggle(nextPendingTask);
      return;
    }

    onOpenJournal(selectedNode?.date ?? today);
  }

  function handleConcluirButtonClick() {
    // Se for uma etapa pendente de conclusão, exige confirmação explícita ("Sim" conclui, "Não" pula sem concluir)
    if (primaryActionState.requiresConfirmation) {
      setStageConfirmOpen(true);
      return;
    }
    void handlePrimaryStageAction();
  }

  function handleSkipSelectedStage() {
    setStageConfirmOpen(false);
    if (nodes.length <= 1) return;
    // Avança para a próxima etapa da trilha sem marcar a atual como concluída
    let nextIdx = selectedIndex + 1;
    if (nextIdx >= nodes.length) {
      const anotherPending = nodes.findIndex((n, idx) => idx !== selectedIndex && !n.completed);
      nextIdx = anotherPending >= 0 ? anotherPending : Math.max(0, nodes.length - 1);
    }
    setSelectedIndex(nextIdx);
    const nextPt = points[nextIdx];
    if (nextPt) {
      followScrollToX(nextPt.x);
    }
  }

  const primaryActionState = useMemo(() => {
    if (horizon === 'day') {
      if (selectedNode?.kind === 'task' && selectedNode.task) {
        return {
          label: selectedNode.completed ? 'Etapa Concluída' : 'Concluir Etapa',
          isDone: selectedNode.completed,
          busy: busyKey === selectedNode.task.id,
          icon: 'check' as const,
          requiresConfirmation: !selectedNode.completed,
        };
      }
      if (selectedNode?.kind === 'wake') {
        const nextStep = WAKE_UP_STEPS.find(
          (w) => !todayLog.wakeStepsCompleted.includes(w.step)
        );
        if (nextStep) {
          return {
            label: 'Concluir Etapa',
            isDone: false,
            busy: busyKey === `wake-${nextStep.step}`,
            icon: 'check' as const,
            requiresConfirmation: true,
          };
        }
        if (nextPendingTask) {
          return {
            label: 'Concluir Etapa',
            isDone: false,
            busy: busyKey === nextPendingTask.id,
            icon: 'check' as const,
            requiresConfirmation: true,
          };
        }
        return {
          label: 'Despertar Concluído',
          isDone: true,
          busy: false,
          icon: 'check' as const,
          requiresConfirmation: false,
        };
      }
      if (!allTasksDone && nextPendingTask) {
        return {
          label: 'Concluir Etapa',
          isDone: false,
          busy: busyKey === nextPendingTask.id,
          icon: 'check' as const,
          requiresConfirmation: true,
        };
      }
      return {
        label: 'Abrir Diário de Hoje',
        isDone: false,
        busy: false,
        icon: 'journal' as const,
        requiresConfirmation: false,
      };
    }

    if (selectedNode?.isFuture) {
      return {
        label: 'Voltar para Hoje',
        isDone: false,
        busy: false,
        icon: 'check' as const,
        requiresConfirmation: false,
      };
    }

    if (selectedNode?.date === today && nextPendingTask) {
      return {
        label: 'Concluir Etapa',
        isDone: false,
        busy: busyKey === nextPendingTask.id,
        icon: 'check' as const,
        requiresConfirmation: true,
      };
    }

    return {
      label:
        selectedNode?.date && selectedNode.date !== today
          ? 'Abrir Diário deste dia'
          : 'Abrir Diário de Hoje',
      isDone: false,
      busy: false,
      icon: 'journal' as const,
      requiresConfirmation: false,
    };
  }, [
    allTasksDone,
    busyKey,
    horizon,
    nextPendingTask,
    selectedNode,
    today,
    todayLog.wakeStepsCompleted,
  ]);

  async function handleQuickShare(key: string) {
    setBusyKey(`share-${key}`);
    setShareFeedback(null);
    try {
      await onShareAchievement(key);
      setShareFeedback('Conquista compartilhada no Hub da Comunidade!');
    } catch (err) {
      setShareFeedback(
        err instanceof Error ? err.message : 'Não foi possível compartilhar agora.'
      );
    } finally {
      setBusyKey(null);
    }
  }

  async function handleTriggerReminderNotification() {
    if (!('Notification' in window)) {
      setNotifFeedback(`Lembrete ativo no painel: ${reminder.headline}`);
      return;
    }
    if (Notification.permission === 'granted') {
      await subscribeToWebPush().catch(() => {});
      await showNativeNotification(
        `Ruptura · ${reminder.headline}`,
        reminder.body,
        'ruptura-arena-reminder'
      );
      setNotifFeedback('Lembrete motivacional enviado e Push em segundo plano sincronizado!');
      return;
    }
    const pushRes = await subscribeToWebPush();
    if (pushRes.permission === 'granted') {
      await showNativeNotification(
        `Ruptura · ${reminder.headline}`,
        reminder.body,
        'ruptura-arena-reminder'
      );
      setNotifFeedback('Notificações em segundo plano autorizadas e lembrete disparado!');
    } else {
      setNotifFeedback('Permissão de navegador recusada — lembretes continuam visíveis aqui.');
    }
  }

  const fullCurvePath = useMemo(() => {
    if (points.length < 2) return '';
    return points
      .map((pt, idx) => {
        if (idx === 0) return `M ${pt.x} ${pt.y}`;
        const prev = points[idx - 1];
        const dx = pt.x - prev.x;
        return `C ${prev.x + dx * 0.45} ${prev.y}, ${pt.x - dx * 0.45} ${pt.y}, ${pt.x} ${pt.y}`;
      })
      .join(' ');
  }, [points]);

  const areaFillPath = useMemo(() => {
    if (points.length < 2 || !fullCurvePath) return '';
    const last = points[points.length - 1];
    const first = points[0];
    return `${fullCurvePath} L ${last.x} ${stageHeight} L ${first.x} ${stageHeight} Z`;
  }, [fullCurvePath, points, stageHeight]);

  const enabledWidgets = user.preferences.widgets;
  const showWidget = (id: WidgetId) => enabledWidgets.includes(id);

  const hudOptions: Array<{
    id: GamePanelId;
    label: string;
    metric: string;
    sub: string;
    Icon: typeof ListChecks;
  }> = [
    {
      id: 'savers_progress',
      label: 'Protocolo Diário',
      metric: `${completedCount}/${activeTasks.length}`,
      sub: `${completionPct}% Ativação`,
      Icon: ListChecks,
    },
    {
      id: 'nma_wake',
      label: 'Ignição (IDA)',
      metric: `Nível ${todayLog.nmaScore}/6`,
      sub: `${todayLog.wakeStepsCompleted.length}/5 passos`,
      Icon: AlarmClock,
    },
    {
      id: 'motivational_coach',
      label: 'Lembrete & Coach',
      metric: user.preferences.reminderTime,
      sub: reminder.tone === 'victory' ? 'Dia vencido' : 'Mensagem ativa',
      Icon: Sparkles,
    },
    {
      id: 'weekly_consistency',
      label: 'Avanço 14 Dias',
      metric: `${completed14Count}/14`,
      sub: 'Consistência recente',
      Icon: BarChart3,
    },
    {
      id: 'challenge_30d',
      label: 'Jornada 30 Dias',
      metric: `${Math.min(30, user.streak)}/30`,
      sub: `Fase ${phaseInfo.phaseNumber} · Seguidos`,
      Icon: Trophy,
    },
    {
      id: 'reading_pace',
      label: 'Leitura & Metas',
      metric: `${user.totalPagesRead} págs`,
      sub: `${goals.length} Metas de Ápice`,
      Icon: BookOpen,
    },
  ];

  const visibleHudOptions = hudOptions.filter((opt) => showWidget(opt.id));

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - completionPct / 100);

  const filterButtonSummary = `${
    horizon === 'day' ? 'Dia' : horizon === 'week' ? 'Semana' : currentMonthShort
  } · ${user.preferences.routineMode === 'six_min' ? '6m' : `${totalFullMinutes}m`}`;

  return (
    <div className="relative space-y-6 pb-4">
      {/* 1. Top Greeting & Today's Intention (Clean, Centered, Frameless) */}
      <section aria-label="Saudação e Intenção Matinal" className="pt-1 text-center">
        <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl lg:text-4xl">
          Seu Ritual Matinal, {firstName}!
        </h1>
        <p className="mx-auto mt-1.5 max-w-2xl text-xs leading-relaxed opacity-80 sm:text-sm">
          {affirmations[0]?.whatIWant
            ? `Intenção de hoje: “${affirmations[0].whatIWant}”`
            : 'Transforme cada manhã em um protocolo real de foco, disciplina e performance.'}
        </p>
      </section>

      {/* 2. Centralized Game-Style Climbing Timeline + Corner Filter + Action Buttons */}
      <section aria-label="Linha do tempo interativa da escalada" className="relative mx-auto w-full">
        {/* Status summary above climb */}
        <div className="mb-1.5 px-2 text-center">
          <p className="font-mono-tabular text-[11px] opacity-75">
            {horizon === 'day'
              ? `Hoje · ${completedCount}/${activeTasks.length} concluídas · segure o avatar pela camisa para mover`
              : horizon === 'week'
                ? 'Semana atual · arraste o mapa ou segure o avatar'
                : `${currentMonthLabel} · mês atual · segure o avatar`}
          </p>
        </div>

        {/* Mobile (<640px): barra compacta D/S/M + Matinal/Diária fora do overlay para evitar colisão em 360px */}
        <div className="mb-2 flex flex-wrap items-center justify-center gap-2 px-2 sm:hidden">
          <div className="flex items-center gap-1" role="group" aria-label="Horizonte da escalada (mobile)">
            {(
              [
                { id: 'day', short: 'D', title: 'Dia' },
                { id: 'week', short: 'S', title: 'Semana' },
                { id: 'month', short: 'M', title: 'Mês' },
              ] as const
            ).map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => setHorizon(h.id)}
                aria-pressed={horizon === h.id}
                className={`inline-flex h-7 w-7 items-center justify-center rounded-xl border font-mono-tabular text-[11px] font-black shadow-sm transition active:scale-95 ${
                  horizon === h.id ? 'accent-glow-btn border-transparent' : 'opacity-80'
                }`}
                style={
                  horizon !== h.id
                    ? { borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }
                    : undefined
                }
              >
                {h.short}
              </button>
            ))}
          </div>
          <div
            className="grid grid-cols-2 gap-1 rounded-xl border p-0.5 shadow-sm"
            style={{ borderColor: 'var(--border-strong)', backgroundColor: 'var(--bg-surface)' }}
            role="group"
            aria-label="Escopo da escalada (mobile)"
          >
            <button
              type="button"
              onClick={() => setClimbScope('morning')}
              aria-pressed={climbScope === 'morning'}
              className={`inline-flex min-h-[24px] items-center justify-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold transition ${
                climbScope === 'morning' ? 'accent-glow-btn' : 'opacity-70'
              }`}
            >
              <Sunrise className="h-3 w-3 shrink-0" />
              Matinal
            </button>
            <button
              type="button"
              onClick={() => setClimbScope('daily')}
              aria-pressed={climbScope === 'daily'}
              className={`inline-flex min-h-[24px] items-center justify-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold transition ${
                climbScope === 'daily' ? 'accent-glow-btn' : 'opacity-70'
              }`}
            >
              <ListChecks className="h-3 w-3 shrink-0" />
              Diária
            </button>
          </div>
        </div>

        {/* Wrapper exclusivo da área da escalada: Topo Esquerdo [Mini Calendário de Ofensiva & Gold] + Topo Direito [Botão Filtrar] + [Mini Quadro Visual 3D] */}
        <div className="relative">
          {/* Topo Esquerdo: Pergaminho (Mensagem do Dia) acima do Mini Calendário Flutuante de Ofensiva & Gold */}
          {(() => {
            const walletMini = normalizeGoldWallet(user.preferences.goldWallet, {
              xp: user.xp,
              totalCompletedDays: user.totalCompletedDays,
              streak: user.streak,
              bestStreak: user.bestStreak,
            });
            const cycleStateMini = getStreakCalendarCycleState({
              streak: user.streak,
              totalCompletedDays: user.totalCompletedDays,
              rewardedKeys: walletMini.rewardedKeys,
            });
            const activeTargetDay = allMorningTasksDone
              ? Math.max(1, cycleStateMini.completedInCycle || 1)
              : Math.min(14, cycleStateMini.completedInCycle + 1);
            const activeSpec = getStreakCalendarRewardForDay(activeTargetDay);
            const completedCycleDays = cycleStateMini.completedInCycle;
            const unclaimedCount = cycleStateMini.claimableDays.length;
            const weekStartDay = activeSpec.weekNumber === 1 ? 1 : 8;

            return (
              <div className="pointer-events-none absolute top-1.5 left-1 z-30 flex flex-col items-start gap-2.5 sm:top-2.5 sm:left-2">
                {/* Ícone pequeno de Pergaminho acima do calendário para rever a Mensagem do Dia */}
                {onOpenDailyWelcome && (
                  <button
                    type="button"
                    onClick={onOpenDailyWelcome}
                    aria-label="Rever Mensagem do Dia"
                    title="Rever Mensagem do Dia"
                    className="group pointer-events-auto inline-flex min-h-[30px] items-center gap-1 rounded-full border border-amber-300/55 px-2.5 py-1 text-[10px] font-extrabold text-amber-200 shadow-[0_6px_16px_rgba(0,0,0,0.45)] backdrop-blur-md transition hover:scale-105 hover:border-amber-300 active:scale-95 sm:min-h-[32px] sm:px-3"
                    style={{
                      background:
                        'linear-gradient(135deg, rgba(245,158,11,0.28) 0%, rgba(15,23,42,0.92) 100%)',
                    }}
                  >
                    <ScrollText className="h-3.5 w-3.5 shrink-0 text-amber-300 transition group-hover:rotate-[-8deg]" />
                    <span className="leading-none">Mensagem</span>
                  </button>
                )}

                {onOpenWeeklySummary && (
                  <button
                    type="button"
                    onClick={onOpenWeeklySummary}
                    aria-label="Abrir Resumo da Semana"
                    title="Resumo da sua Semana (Card Compartilhável)"
                    className="group pointer-events-auto inline-flex min-h-[30px] items-center gap-1 rounded-full border border-sky-300/50 px-2.5 py-1 text-[10px] font-extrabold text-sky-200 shadow-[0_6px_16px_rgba(0,0,0,0.45)] backdrop-blur-md transition hover:scale-105 hover:border-sky-300 active:scale-95 sm:min-h-[32px] sm:px-3"
                    style={{
                      background:
                        'linear-gradient(135deg, rgba(56,189,248,0.26) 0%, rgba(15,23,42,0.92) 100%)',
                    }}
                  >
                    <span aria-hidden="true">📊</span>
                    <span className="leading-none">Semana</span>
                  </button>
                )}

                {(walletMini.streakFreezeCount ?? 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => onOpenShopTab?.()}
                    title="Escudo de Gelo ativo — protege sua ofensiva em 1 dia de imprevisto"
                    className="pointer-events-auto inline-flex min-h-[26px] items-center gap-1 rounded-full border border-cyan-300/55 bg-slate-950/90 px-2.5 py-0.5 font-mono-tabular text-[10px] font-extrabold text-cyan-200 shadow-md backdrop-blur-md"
                  >
                    <span>❄️</span>
                    <span>{walletMini.streakFreezeCount}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setClaimError(null);
                    setStreakCalendarOpen(true);
                  }}
                  aria-label="Abrir Calendário de Recompensas de Ofensiva e Gold"
                  title="Calendário de 14 Dias — Clique para riscar seus dias e sacar recompensas!"
                  className="group pointer-events-auto relative flex shrink-0 flex-col items-center transition-transform duration-200 hover:scale-105 active:scale-95"
                >
                  {unclaimedCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 z-20 flex h-5 min-w-[20px] animate-bounce items-center justify-center rounded-full border border-white/60 bg-emerald-400 px-1 font-mono-tabular text-[10px] font-black text-slate-950 shadow-[0_0_12px_rgba(52,211,153,0.85)]">
                      +{unclaimedCount}
                    </span>
                  )}

                  {/* Mini 3D Calendar Card */}
                  <div
                    className="relative flex h-[54px] w-[76px] flex-col justify-between overflow-hidden rounded-xl p-1 ring-2 ring-amber-400/60 shadow-[0_12px_26px_rgba(0,0,0,0.5),inset_0_1px_2px_rgba(255,255,255,0.3)] sm:h-[68px] sm:w-[94px] sm:p-1.5"
                    style={{
                      background: 'linear-gradient(155deg, #1e293b 0%, #0f172a 60%, #090d16 100%)',
                      border: '1.5px solid #f59e0b',
                    }}
                  >
                    {/* Top 3D Calendar Spiral Rings */}
                    <span
                      aria-hidden="true"
                      className="absolute -top-1 left-3 h-2 w-1.5 rounded-full bg-amber-300 shadow"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -top-1 right-3 h-2 w-1.5 rounded-full bg-amber-300 shadow"
                    />

                    {/* Calendar Top Header Ribbon */}
                    <div className="flex items-center justify-between rounded-[5px] bg-gradient-to-r from-amber-500 to-amber-600 px-1 py-0.5 text-[7px] font-black tracking-tight text-slate-950 uppercase sm:text-[8px]">
                      <span>14 DIAS</span>
                      <span>{completedCycleDays}/14</span>
                    </div>

                    {/* Today's / Next Streak Reward Highlight */}
                    <div className="flex items-center justify-center gap-1 px-0.5">
                      <GoldNuggetIcon className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                      <span className="font-mono-tabular truncate text-[9px] font-black text-amber-300 sm:text-[10px]">
                        {unclaimedCount > 0 ? 'Sacar!' : activeSpec.shortBadge}
                      </span>
                    </div>

                    {/* 7-Day Mini Progress Dots */}
                    <div className="grid grid-cols-7 gap-0.5 px-0.5">
                      {[0, 1, 2, 3, 4, 5, 6].map((offset) => {
                        const cDay = weekStartDay + offset;
                        const isDone = completedCycleDays >= cDay;
                        const isCurrentTarget = !allTasksDone && activeSpec.cycleDay === cDay;
                        const isSpecialDay = offset === 3 || offset === 6;
                        return (
                          <span
                            key={cDay}
                            className={`h-1.5 rounded-[2px] sm:h-2 ${
                              isDone
                                ? 'bg-emerald-400 shadow-[0_0_4px_rgba(52,211,153,0.8)]'
                                : isCurrentTarget
                                  ? 'animate-pulse bg-amber-400 ring-1 ring-white'
                                  : isSpecialDay
                                    ? 'bg-purple-400/55'
                                    : 'bg-white/20'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <span
                    className="mt-1 inline-flex items-center gap-1 rounded-full border border-amber-400/50 px-2 py-0.5 text-[9px] font-bold tracking-tight text-amber-200 shadow-md backdrop-blur-md"
                    style={{
                      backgroundColor: 'rgba(15, 23, 42, 0.86)',
                    }}
                  >
                    <Flame className="h-2.5 w-2.5 text-amber-400" />
                    {unclaimedCount > 0 ? 'Resgatar Gold' : 'Calendário'}
                  </span>
                </button>
              </div>
            );
          })()}

          <div
            className={`pointer-events-none absolute top-1.5 right-1 flex items-start gap-2 sm:top-2.5 sm:right-2 ${
              filterOpen ? 'z-40' : 'z-30'
            }`}
          >
            {/* Floating Loose D / S / M Buttons + Mini Frame (Matinal | Diária) + Options Popover */}
            <div ref={filterRef} className="pointer-events-auto relative flex shrink-0 flex-col items-end gap-1.5">
              {/* Row 1: 3 loose floating buttons D, S, M (sm+) + compact settings button */}
              <div className="flex items-center gap-1" role="group" aria-label="Horizonte da escalada">
                {(
                  [
                    { id: 'day', short: 'D', title: 'Visualização do Dia' },
                    { id: 'week', short: 'S', title: 'Visualização da Semana' },
                    { id: 'month', short: 'M', title: `Visualização do Mês (${currentMonthShort})` },
                  ] as const
                ).map((h) => {
                  const active = horizon === h.id;
                  return (
                    <button
                      key={h.id}
                      type="button"
                      onClick={() => setHorizon(h.id)}
                      title={h.title}
                      aria-label={h.title}
                      aria-pressed={active}
                      className={`hidden h-7 w-7 items-center justify-center rounded-xl border font-mono-tabular text-[11px] font-black shadow-md backdrop-blur-md transition active:scale-95 sm:inline-flex sm:h-8 sm:w-8 sm:text-xs ${
                        active
                          ? 'accent-glow-btn border-transparent'
                          : 'hover:border-[var(--accent)] hover:bg-white/10'
                      }`}
                      style={
                        !active
                          ? {
                              borderColor: 'var(--border-subtle)',
                              backgroundColor: 'var(--bg-surface)',
                            }
                          : undefined
                      }
                    >
                      {h.short}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setFilterOpen((prev) => !prev)}
                  aria-expanded={filterOpen}
                  aria-label="Mais opções da escalada"
                  title={`Mais opções (${filterButtonSummary})`}
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-xl border shadow-md backdrop-blur-md transition active:scale-95 sm:h-8 sm:w-8 ${
                    filterOpen
                      ? 'border-accent-glow bg-accent-soft text-accent'
                      : 'hover:border-[var(--accent)] hover:bg-white/10'
                  }`}
                  style={
                    !filterOpen
                      ? {
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--bg-surface)',
                        }
                      : undefined
                  }
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-accent" />
                </button>
              </div>

              {/* Row 2: Mini floating frame with 2 escalation view buttons: Matinal (left) | Diária (right) — visible on sm+ */}
              <div
                className="hidden grid-cols-2 gap-1 rounded-xl border p-0.5 shadow-lg backdrop-blur-md sm:grid"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                }}
                role="group"
                aria-label="Escopo da escalada"
              >
                <button
                  type="button"
                  onClick={() => setClimbScope('morning')}
                  aria-pressed={climbScope === 'morning'}
                  title="Escalada Matinal (rituais da ofensiva)"
                  className={`inline-flex min-h-[24px] items-center justify-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold transition sm:min-h-[26px] sm:px-2.5 sm:text-[11px] ${
                    climbScope === 'morning'
                      ? 'accent-glow-btn'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  <Sunrise className="h-3 w-3 shrink-0" />
                  Matinal
                </button>
                <button
                  type="button"
                  onClick={() => setClimbScope('daily')}
                  aria-pressed={climbScope === 'daily'}
                  title="Escalada Diária (todas as tarefas do dia)"
                  className={`inline-flex min-h-[24px] items-center justify-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold transition sm:min-h-[26px] sm:px-2.5 sm:text-[11px] ${
                    climbScope === 'daily'
                      ? 'accent-glow-btn'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                >
                  <ListChecks className="h-3 w-3 shrink-0" />
                  Diária
                </button>
              </div>

              <AnimatePresence>
                {filterOpen && (
                  <motion.div
                    initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.94, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: -4 }}
                    transition={{ duration: 0.14 }}
                    className={`surface-elevated absolute top-full z-40 mt-2 w-[min(17.5rem,calc(100vw-1.5rem))] space-y-3 rounded-2xl border p-3.5 shadow-2xl sm:right-0 sm:w-72 ${
                      onOpenVisionBoard ? '-right-[84px]' : 'right-0'
                    }`}
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    <div>
                      <p className="mb-1.5 font-mono-tabular text-[10px] font-semibold tracking-wider uppercase opacity-70">
                        Progresso da Escalada
                      </p>
                      <div
                        className="grid grid-cols-3 rounded-xl border p-1"
                        style={{ borderColor: 'var(--border-subtle)' }}
                        role="group"
                        aria-label="Horizonte da linha do tempo"
                      >
                        {(
                          [
                            { id: 'day', label: 'Dia' },
                            { id: 'week', label: 'Semana' },
                            { id: 'month', label: 'Mês' },
                          ] as const
                        ).map((h) => (
                          <button
                            key={h.id}
                            type="button"
                            onClick={() => {
                              setHorizon(h.id);
                              setFilterOpen(false);
                            }}
                            className={`min-h-[32px] rounded-lg px-2 py-1 text-xs font-semibold transition ${
                              horizon === h.id ? 'accent-glow-btn' : 'opacity-75 hover:opacity-100'
                            }`}
                          >
                            {h.label}
                          </button>
                        ))}
                      </div>
                      <p className="mt-1 text-[10px] opacity-65">
                        {horizon === 'month'
                          ? `Exibindo todo o mês atual (${currentMonthLabel}).`
                          : horizon === 'week'
                            ? 'Exibindo todos os dias da semana atual.'
                            : climbScope === 'daily'
                              ? 'Exibindo todas as tarefas da sua rotina diária de hoje.'
                              : 'Exibindo as etapas da sua manhã de hoje.'}
                      </p>
                    </div>

                    <div>
                      <p className="mb-1.5 font-mono-tabular text-[10px] font-semibold tracking-wider uppercase opacity-70">
                        Modo da Rotina
                      </p>
                      <div
                        className="grid grid-cols-2 rounded-xl border p-1"
                        style={{ borderColor: 'var(--border-subtle)' }}
                        role="group"
                        aria-label="Modo da rotina matinal"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            void onChangeRoutineMode('full');
                            setFilterOpen(false);
                          }}
                          className={`min-h-[32px] rounded-lg px-2 py-1 text-xs font-semibold transition ${
                            user.preferences.routineMode === 'full'
                              ? 'accent-glow-btn'
                              : 'opacity-75 hover:opacity-100'
                          }`}
                        >
                          Completa ({totalFullMinutes}m)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void onChangeRoutineMode('six_min');
                            setFilterOpen(false);
                          }}
                          className={`min-h-[32px] rounded-lg px-2 py-1 text-xs font-semibold transition ${
                            user.preferences.routineMode === 'six_min'
                              ? 'accent-glow-btn'
                              : 'opacity-75 hover:opacity-100'
                          }`}
                        >
                          6 Minutos
                        </button>
                      </div>
                    </div>

                    {horizon === 'day' && (
                      <label
                        className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <span className="font-medium">Ocultar concluídas</span>
                        <input
                          type="checkbox"
                          checked={onlyPending}
                          onChange={(e) => setOnlyPending(e.target.checked)}
                          className="h-4 w-4 accent-[var(--accent)]"
                        />
                      </label>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedIndex(avatarNodeIndex);
                        centerTimelineOnAvatar(false);
                        setFilterOpen(false);
                      }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition hover:bg-white/5"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <Crosshair className="h-3.5 w-3.5 text-accent" />
                      Centralizar no Avatar
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Floating 3D Mini Vision Board + Chamativo Opções da Arena Button */}
            <div className="pointer-events-none flex shrink-0 flex-col items-end gap-2">
            {onOpenVisionBoard && (
              <button
                type="button"
                onClick={() => onOpenVisionBoard(false)}
                aria-label="Abrir Quadro de Visualizações dos Sonhos"
                title="Quadro de Visualizações dos Sonhos"
                className="group pointer-events-auto flex shrink-0 flex-col items-center transition-transform duration-200 hover:scale-105 active:scale-95"
              >
                {/* Mini 3D Wooden Corkboard Frame */}
                <div
                  className="relative h-[54px] w-[76px] rounded-xl p-1 ring-2 ring-amber-400/55 shadow-[0_12px_26px_rgba(0,0,0,0.5),inset_0_1px_2px_rgba(255,255,255,0.3)] sm:h-[68px] sm:w-[94px]"
                  style={{
                    background: 'linear-gradient(145deg, #8b542c 0%, #5c3418 55%, #3f220e 100%)',
                    border: '1.5px solid #c58451',
                  }}
                >
                  {/* Top 3D hanging pin */}
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full shadow"
                    style={{ background: 'radial-gradient(circle at 35% 30%, #fff, #f59e0b 50%, #78350f 100%)' }}
                  />
                  {/* Inner board */}
                  <div
                    className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-md p-0.5"
                    style={{
                      background: 'linear-gradient(160deg, #2d2219 0%, #1c1510 100%)',
                    }}
                  >
                    {user.preferences.visionBoard?.items && user.preferences.visionBoard.items.length > 0 ? (
                      <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-0.5">
                        {user.preferences.visionBoard.items.slice(0, 4).map((it) => (
                          <img
                            key={it.id}
                            src={it.thumbUrl || it.url}
                            alt=""
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className="h-full w-full rounded-[2px] object-cover"
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center text-amber-300">
                        <Sparkles className="h-3.5 w-3.5" />
                        <span className="mt-0.5 text-[7px] font-bold tracking-wide uppercase">Sonhos</span>
                      </div>
                    )}
                  </div>
                </div>
                <span
                  className="mt-1 rounded-full border border-amber-400/50 px-2 py-0.5 text-[9px] font-bold tracking-tight text-amber-200 shadow-md backdrop-blur-md"
                  style={{
                    backgroundColor: 'rgba(15, 23, 42, 0.82)',
                  }}
                >
                  Quadro Visual
                </span>
              </button>
            )}

              {/* Botão Discreto Laranja: Opções da Arena (abaixo do Quadro Visual) */}
              <button
                type="button"
                onClick={() => setArenaOptionsOpen(true)}
                aria-label="Abrir Opções da Arena"
                title="Opções da Arena (Diário, Protocolo, Metas e Mais)"
                className="pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-xl border border-amber-300/80 text-slate-950 shadow-[0_8px_22px_rgba(245,158,11,0.45)] transition hover:scale-105 active:scale-95"
                style={{
                  background: 'linear-gradient(135deg, #fbbf24 0%, #f59e0b 55%, #f97316 100%)',
                }}
              >
                <Menu className="h-4 w-4 stroke-[2.5]" />
              </button>

              {/* Botão Flutuante: Missões / Tarefas Diárias (logo abaixo do Menu da Arena) */}
              {(() => {
                const readyCount =
                  dailyQuestsState.quests.filter((q) => q.completed && !q.claimed).length +
                  (dailyQuestsState.chestUnlocked && !dailyQuestsState.chestClaimed ? 1 : 0);
                return (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setDailyQuestsModalOpen(true);
                    }}
                    aria-label="Abrir Missões Diárias e Baú do Dia"
                    title={`Missões do Dia (${dailyQuestsState.claimedCount}/${dailyQuestsState.totalCount})`}
                    className="relative pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/55 bg-slate-950/75 text-amber-300 shadow-[0_8px_22px_rgba(0,0,0,0.4)] backdrop-blur-md transition hover:scale-105 hover:border-amber-300 hover:bg-slate-900 active:scale-95"
                  >
                    <Gift className={`h-4 w-4 ${readyCount > 0 ? 'animate-bounce' : ''}`} />
                    {readyCount > 0 ? (
                      <span className="font-mono-tabular absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-400 px-1 text-[9px] font-black text-slate-950 shadow">
                        {readyCount}
                      </span>
                    ) : (
                      <span className="font-mono-tabular absolute -right-1 -bottom-1 rounded-full bg-amber-500/90 px-1 text-[8px] font-black text-slate-950">
                        {dailyQuestsState.claimedCount}/{dailyQuestsState.totalCount}
                      </span>
                    )}
                  </button>
                );
              })()}
            </div>
          </div>

          {/* Open-background scrollbar-free draggable SVG climb */}
          <div
            ref={scrollRef}
          onPointerDown={(e) => {
            if (e.pointerType !== 'mouse' || e.button !== 0 || !scrollRef.current) return;
            dragStateRef.current = {
              active: true,
              startX: e.clientX,
              startScrollLeft: scrollRef.current.scrollLeft,
              moved: false,
            };
            setIsDragging(true);
          }}
          onClickCapture={(e) => {
            if (dragStateRef.current.moved) {
              e.preventDefault();
              e.stopPropagation();
            }
          }}
          className={`no-scrollbar relative overflow-x-auto overflow-y-hidden select-none ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{ touchAction: playState.mode === 'grabbed' ? 'none' : 'pan-x pan-y' }}
        >
          <div style={{ width: `${stageWidth + stagePadRight}px`, height: `${stageHeight}px` }}>
          <div
            ref={stageRef}
            className="relative select-none"
            style={{
              width: `${stageWidth}px`,
              height: `${stageHeight}px`,
              transform: dayCameraShiftY !== 0 ? `translateY(${dayCameraShiftY}px)` : undefined,
              transition: prefersReducedMotion
                ? undefined
                : 'transform 0.65s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <svg
              width={stageWidth}
              height={stageHeight}
              viewBox={`0 0 ${stageWidth} ${stageHeight}`}
              className="pointer-events-none absolute inset-0"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="arenaClimbArea" x1="0" y1="1" x2="1" y2="0">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.02" />
                  <stop offset="60%" stopColor="var(--accent)" stopOpacity="0.11" />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.22" />
                </linearGradient>
                <linearGradient id="arenaClimbStroke" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.72" />
                  <stop offset="100%" stopColor="var(--accent)" stopOpacity="1" />
                </linearGradient>
              </defs>

              {[0.28, 0.54, 0.78].map((ratio) => {
                const y = Math.round(stageHeight * ratio);
                return (
                  <line
                    key={ratio}
                    x1={0}
                    y1={y}
                    x2={stageWidth}
                    y2={y}
                    stroke="currentColor"
                    strokeOpacity="0.07"
                    strokeDasharray="4 7"
                  />
                );
              })}

              {areaFillPath && <path d={areaFillPath} fill="url(#arenaClimbArea)" />}

              {points.slice(0, -1).map((pt, idx) => {
                const next = points[idx + 1];
                const dx = next.x - pt.x;
                const d = `M ${pt.x} ${pt.y} C ${pt.x + dx * 0.45} ${pt.y}, ${next.x - dx * 0.45} ${next.y}, ${next.x} ${next.y}`;
                const segmentDone =
                  horizon === 'day'
                    ? idx < avatarNodeIndex || allTasksDone
                    : !nodes[idx].isFuture && (nodes[idx].completed || Boolean(nodes[idx].partial));
                return (
                  <g key={`${nodes[idx].id}-seg`}>
                    {segmentDone && (
                      <path
                        d={d}
                        fill="none"
                        stroke="var(--accent)"
                        strokeOpacity="0.24"
                        strokeWidth="12"
                        strokeLinecap="round"
                      />
                    )}
                    <path
                      d={d}
                      fill="none"
                      stroke={segmentDone ? 'url(#arenaClimbStroke)' : 'currentColor'}
                      strokeOpacity={segmentDone ? 1 : 0.22}
                      strokeWidth={segmentDone ? 4.5 : 3}
                      strokeDasharray={segmentDone ? undefined : '7 7'}
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}
            </svg>

            {/* Interactive Milestone Nodes Along the Upward Path */}
            {nodes.map((node, idx) => {
              const pt = points[idx];
              if (!pt) return null;
              const isAvatarHere = idx === avatarNodeIndex;
              const isDropHover = playState.mode === 'grabbed' && playState.hoverIndex === idx;
              const isSelected = idx === selectedIndex;
              const isMonthCompact = horizon === 'month';
              const showCaption =
                !isMonthCompact ||
                idx === 0 ||
                idx === nodes.length - 1 ||
                idx % 3 === 0 ||
                isAvatarHere ||
                isSelected;

              return (
                <div
                  key={node.id}
                  className="absolute"
                  style={{
                    left: `${pt.x}px`,
                    top: `${pt.y}px`,
                    transform: 'translate(-50%, -50%)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedIndex(idx)}
                    aria-label={`Etapa ${idx + 1}: ${node.title}`}
                    aria-pressed={isSelected}
                    className={`group relative flex items-center justify-center border-2 transition-transform duration-200 ${
                      isMonthCompact ? 'h-8 w-8 rounded-xl' : 'h-12 w-12 rounded-2xl'
                    } ${
                      node.completed
                        ? 'accent-glow-btn border-transparent shadow-md'
                        : node.partial
                          ? 'border-sky-400/70 bg-[var(--bg-elevated)] text-sky-400 shadow-md'
                          : isAvatarHere
                            ? 'border-[var(--accent)] bg-[var(--bg-elevated)] text-accent shadow-lg'
                            : node.isFuture
                              ? 'border-dashed bg-[var(--bg-elevated)] opacity-55 hover:opacity-85'
                              : 'bg-[var(--bg-elevated)] opacity-90 hover:opacity-100'
                    } ${isDropHover ? 'scale-125 border-[var(--accent)] ring-4 ring-[var(--accent)]/40 shadow-2xl' : isSelected ? 'scale-110 ring-4 ring-[var(--accent-soft)]' : 'hover:scale-105'}`}
                    style={
                      !node.completed && !node.partial && !isAvatarHere
                        ? { borderColor: 'var(--border-strong)' }
                        : undefined
                    }
                  >
                    {isAvatarHere && (
                      <span
                        aria-hidden="true"
                        className={`node-pulse-ring pointer-events-none absolute inset-0 border-2 border-[var(--accent)] ${
                          isMonthCompact ? 'rounded-xl' : 'rounded-2xl'
                        }`}
                      />
                    )}
                    {node.completed ? (
                      <Check className={isMonthCompact ? 'h-4 w-4 stroke-[2.5]' : 'h-5 w-5 stroke-[2.5]'} />
                    ) : node.kind === 'wake' ? (
                      <Sunrise className="h-5 w-5" />
                    ) : node.kind === 'summit' ? (
                      <Flag className="h-5 w-5" />
                    ) : node.kind === 'day' ? (
                      <span
                        className={`font-mono-tabular font-bold ${
                          isMonthCompact ? 'text-[9px]' : 'text-[10px]'
                        }`}
                      >
                        {node.isFuture ? '•' : node.subLabel ?? '0%'}
                      </span>
                    ) : (
                      <span className="font-mono-tabular text-sm font-bold">
                        {(() => {
                          const t = node.task;
                          if (!t) return '•';
                          if (t.taskFormat === 'video_youtube') return '▶';
                          if (t.taskFormat === 'timer_exercise') return '⏱';
                          if (t.taskFormat === 'reading') return '📖';
                          if (t.taskFormat === 'writing') return '✎';
                          if (t.taskFormat === 'checklist') return <ListChecks className="h-4 w-4" />;
                          const cleaned = t.title
                            .replace(
                              /^\s*(?:\d{1,2}:\d{2}|\d{1,2}h\d{2}|\d{1,2}h(?=\s*[-–—:·àa]))(?:\s*(?:-|–|—|às|as|a)\s*(?:\d{1,2}:\d{2}|\d{1,2}h\d{0,2}))?\s*[-–—:·]?\s*/i,
                              ''
                            )
                            .trim();
                          const firstLetter = cleaned.match(/[A-Za-zÀ-ÿ0-9]/)?.[0]?.toUpperCase();
                          return firstLetter || (SAVER_LABELS[t.saverType] ?? SAVER_LABELS.CUSTOM).letter;
                        })()}
                      </span>
                    )}
                  </button>

                  {showCaption && (
                    <div
                      className={`pointer-events-none absolute left-1/2 -translate-x-1/2 text-center ${
                        isMonthCompact ? 'top-10 w-16' : 'top-14 w-24'
                      }`}
                    >
                      <p
                        className={`truncate font-semibold ${
                          isMonthCompact ? 'text-[10px]' : 'text-[11px]'
                        } ${isAvatarHere || isSelected ? 'text-accent' : 'opacity-85'}`}
                      >
                        {node.shortLabel}
                      </p>
                      {node.subLabel && node.kind !== 'day' && (
                        <p className="font-mono-tabular text-[10px] opacity-65">{node.subLabel}</p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Target Drop Preview Guide While Grabbing Avatar by Shirt */}
            {playState.mode === 'grabbed' && points[playState.hoverIndex] && (
              <div
                className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full"
                style={{
                  left: `${points[playState.hoverIndex].x}px`,
                  top: `${Math.max(28, points[playState.hoverIndex].y - footOffset - 6)}px`,
                }}
              >
                <span className="surface-elevated border-accent-glow inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold whitespace-nowrap text-accent shadow-lg">
                  {Math.abs(avatarNodeIndex - playState.hoverIndex) === 0
                    ? 'Soltar aqui'
                    : Math.abs(avatarNodeIndex - playState.hoverIndex) <= 3
                      ? `Soltar · volta pulando (${Math.abs(avatarNodeIndex - playState.hoverIndex)} degraus)`
                      : `Soltar · pega elevador (${Math.abs(avatarNodeIndex - playState.hoverIndex)} degraus)`}
                </span>
              </div>
            )}

            {/* User Avatar (Fixed Position Anchor + Grab-by-Shirt Pendulum + Step Hops + Express Elevator) */}
            {avatarPoint &&
              (() => {
                const restX = avatarPoint.x;
                const restY = avatarPoint.y - footOffset;
                const collarRatio = getAvatarCollarRatio(user.avatar.avatarScale);

                if (playState.mode === 'grabbed') {
                  return (
                    <div
                      key={`avatar-grabbed-${horizon}`}
                      onPointerDown={handleAvatarPointerDown}
                      className="pointer-events-auto absolute z-30 h-0 w-0 cursor-grabbing select-none"
                      style={{
                        left: `${playState.pinchX}px`,
                        // Posiciona o avatar abaixo do dedo para parecer pendurado pela gola da camisa por trás
                        top: `${playState.pinchY + 28}px`,
                        touchAction: 'none',
                      }}
                    >
                      {/* Elo sutil de "pegada pela gola das costas" acima do avatar */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-3 left-1/2 h-3.5 w-2.5 -translate-x-1/2 rounded-full border border-amber-300/70 bg-slate-900/80 shadow"
                      />
                      <div
                        style={{
                          width: '50px',
                          height: '64px',
                          transform: `translate(${-collarRatio.xRatio * 100}%, -8%) rotate(${playState.swingDeg.toFixed(2)}deg)`,
                          transformOrigin: '50% 6%',
                        }}
                      >
                        <Avatar2D3D
                          config={user.avatar}
                          size="sm"
                          pose="hanging"
                          motionMode="hang"
                          lowerBodySwingDeg={playState.swingDeg * 0.58}
                        />
                      </div>
                    </div>
                  );
                }

                if (playState.mode === 'elevator') {
                  const elevX = playState.currentX;
                  const elevY = playState.currentY;
                  const isArriving = playState.stage === 'arrive';
                  const isExiting = playState.stage === 'exit';
                  return (
                    <div
                      key={`avatar-elevator-${horizon}`}
                      className="pointer-events-none absolute z-30 h-0 w-0 select-none"
                      style={{
                        left: `${elevX}px`,
                        top: `${elevY}px`,
                      }}
                    >
                      {/* Cabo superior do elevador até o topo da arena */}
                      <svg
                        width="32"
                        height={Math.max(40, Math.round(elevY))}
                        viewBox={`0 0 32 ${Math.max(40, Math.round(elevY))}`}
                        className="absolute bottom-0 left-0 -translate-x-1/2 overflow-visible"
                        aria-hidden="true"
                      >
                        <line
                          x1="10"
                          y1="0"
                          x2="10"
                          y2={Math.max(40, Math.round(elevY))}
                          stroke="var(--accent)"
                          strokeOpacity="0.55"
                          strokeWidth="2"
                          strokeDasharray="6 6"
                          className="elevator-cable-anim"
                        />
                        <line
                          x1="22"
                          y1="0"
                          x2="22"
                          y2={Math.max(40, Math.round(elevY))}
                          stroke="var(--accent)"
                          strokeOpacity="0.55"
                          strokeWidth="2"
                          strokeDasharray="6 6"
                          className="elevator-cable-anim"
                        />
                      </svg>

                      {/* Cabine Panorâmica do Elevador Express com o Avatar dentro */}
                      <div className="relative z-10 w-max -translate-x-1/2 -translate-y-full">
                        <motion.div
                          initial={isArriving ? { opacity: 0, scale: 0.72, y: -22 } : false}
                          animate={
                            isExiting
                              ? { opacity: 0, scale: 0.85, y: -14 }
                              : { opacity: 1, scale: 1, y: 0 }
                          }
                          transition={{ type: 'spring', stiffness: 280, damping: 22 }}
                          className="surface-elevated border-accent-glow relative flex flex-col items-center rounded-2xl border-2 px-2.5 pt-2.5 pb-1 shadow-2xl backdrop-blur-md"
                        >
                          <span className="mb-0.5 rounded-full bg-[var(--accent)] px-2 py-0.5 font-mono-tabular text-[8px] font-extrabold tracking-wider text-[var(--accent-contrast)] uppercase">
                            Elevador Express
                          </span>
                          <div className="relative flex items-end justify-center rounded-xl border border-white/15 bg-black/25 px-1.5 pt-1">
                            <Avatar2D3D
                              config={user.avatar}
                              size="sm"
                              pose={isExiting ? 'victory' : 'idle'}
                              motionMode={isExiting ? 'celebrate' : 'none'}
                            />
                          </div>
                        </motion.div>
                      </div>
                    </div>
                  );
                }

                // Modo step_hops, landing_hop ou resting normal (ancorado exatamente pelos pés em left/top sem conflito de transform!)
                const activeX =
                  playState.mode === 'step_hops'
                    ? playState.currentX
                    : playState.mode === 'landing_hop'
                      ? (points[playState.nodeIndex]?.x ?? restX)
                      : restX;
                const activeY =
                  playState.mode === 'step_hops'
                    ? playState.currentY
                    : playState.mode === 'landing_hop'
                      ? (points[playState.nodeIndex]?.y ?? avatarPoint.y) - footOffset + playState.offsetY
                      : restY;

                const isCustomMotion = playState.mode === 'step_hops' || playState.mode === 'landing_hop';

                return (
                  <motion.div
                    key={`avatar-${horizon}`}
                    initial={false}
                    animate={{
                      left: activeX,
                      top: activeY,
                      opacity: 1,
                    }}
                    transition={
                      isCustomMotion || !isAvatarMoving || prefersReducedMotion
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 190, damping: 20, mass: 0.85 }
                    }
                    className={`pointer-events-none absolute h-0 w-0 ${
                      showEveningJournalPrompt ? 'z-[35]' : 'z-20'
                    }`}
                  >
                    <div
                      onPointerDown={handleAvatarPointerDown}
                      role="button"
                      tabIndex={0}
                      aria-label="Segurar avatar pela camisa para mover pela escalada"
                      className="pointer-events-auto relative flex w-max -translate-x-1/2 -translate-y-full cursor-grab flex-col items-center select-none active:cursor-grabbing"
                      style={{ touchAction: 'none' }}
                    >
                      {showEveningJournalPrompt && (
                        <motion.button
                          type="button"
                          initial={{ opacity: 0, y: 6, scale: 0.92 }}
                          animate={{ opacity: 1, y: [0, -3, 0], scale: 1 }}
                          transition={{
                            opacity: { duration: 0.25 },
                            y: { duration: 2.2, repeat: Infinity, ease: 'easeInOut' },
                          }}
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenJournal(todayLog.date);
                          }}
                          className={`relative mb-1.5 flex items-center gap-1.5 rounded-2xl border border-amber-300/80 bg-gradient-to-r from-amber-400 via-orange-400 to-amber-300 px-3 py-1.5 text-[11px] font-extrabold whitespace-nowrap text-slate-950 shadow-[0_8px_24px_rgba(245,158,11,0.45)] transition hover:scale-105 active:scale-95 ${
                            avatarNodeIndex >= Math.max(0, nodes.length - 2) ? '-translate-x-8' : ''
                          }`}
                        >
                          <Feather className="h-3.5 w-3.5 shrink-0" />
                          <span>Ei, vamos escrever no diário!</span>
                          <span
                            aria-hidden="true"
                            className="absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-r border-b border-amber-300/80 bg-orange-400"
                          />
                        </motion.button>
                      )}
                      {!showEveningJournalPrompt && (
                        <span className="mb-0.5 font-mono-tabular text-[10px] font-bold tracking-tight whitespace-nowrap text-accent">
                          {horizon === 'day' && allTasksDone ? '🏆 Ápice Concluído' : firstName}
                        </span>
                      )}
                      <motion.div
                        animate={{
                          scale:
                            playState.mode === 'landing_hop'
                              ? 1.07
                              : isAvatarMoving || playState.mode === 'step_hops'
                                ? 1.06
                                : 1,
                        }}
                        transition={{ duration: 0.16 }}
                        style={{ transformOrigin: 'center bottom' }}
                      >
                        <Avatar2D3D
                          config={user.avatar}
                          size="sm"
                          pose={showEveningJournalPrompt ? 'journal_call' : 'victory'}
                          motionMode={
                            isAvatarMoving ||
                            playState.mode === 'step_hops' ||
                            playState.mode === 'landing_hop'
                              ? 'climb'
                              : showEveningJournalPrompt
                                ? 'float'
                                : horizon === 'day' && allTasksDone
                                  ? 'celebrate'
                                  : 'float'
                          }
                        />
                      </motion.div>
                    </div>
                  </motion.div>
                );
              })()}
          </div>
          </div>
        </div>
        </div>

        {/* Centered Stage Context + Primary (Iniciar Guia Matinal) & Secondary (Concluir Etapa) Buttons */}
        <div className="mt-2 flex flex-col items-center gap-3 text-center">
          {selectedNode && (
            <div className="max-w-xl space-y-0.5 px-2">
              <p className="font-mono-tabular text-[11px] font-semibold text-accent uppercase">
                {horizon === 'day'
                  ? `Etapa ${Math.min(selectedIndex, Math.max(0, nodes.length - 1)) + 1} de ${nodes.length} · ${
                      selectedNode.completed ? 'Concluída' : 'Etapa atual'
                    }`
                  : horizon === 'week'
                    ? `Semana atual · Dia ${Math.min(selectedIndex, Math.max(0, nodes.length - 1)) + 1} de ${nodes.length}`
                    : `${currentMonthLabel} · Dia ${Math.min(selectedIndex, Math.max(0, nodes.length - 1)) + 1} de ${nodes.length}`}
              </p>
              <h2 className="font-display text-base font-semibold sm:text-lg">
                {selectedNode.title}
              </h2>
              <p className="text-xs opacity-75">{selectedNode.subtitle}</p>
              {shareFeedback && <p className="pt-1 text-xs font-medium text-accent">{shareFeedback}</p>}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                onStartRunnerWithScope ? onStartRunnerWithScope(climbScope) : onStartRunner()
              }
              className="accent-glow-btn flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold whitespace-nowrap transition-transform active:scale-[0.98]"
            >
              <Play className="h-4 w-4 fill-current" />
              {climbScope === 'daily' ? 'Iniciar Guia Diário' : 'Iniciar Guia Matinal'}
            </button>

            <button
              type="button"
              disabled={primaryActionState.busy}
              onClick={handleConcluirButtonClick}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold whitespace-nowrap backdrop-blur-md transition-transform active:scale-[0.98] sm:text-sm ${
                primaryActionState.isDone
                  ? 'border-accent-glow bg-accent-soft text-accent'
                  : 'hover:border-[var(--accent)] hover:bg-white/5'
              }`}
              style={
                !primaryActionState.isDone
                  ? {
                      borderColor: 'var(--border-strong)',
                      backgroundColor: 'var(--bg-surface)',
                    }
                  : undefined
              }
            >
              {primaryActionState.icon === 'journal' ? (
                <Feather className="h-4 w-4 text-accent" />
              ) : (
                <Check className="h-4 w-4 stroke-[2.5] text-accent" />
              )}
              {primaryActionState.label}
            </button>

            {horizon === 'day' && selectedNode?.task && (
              <button
                type="button"
                onClick={onOpenTasksTab}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition hover:border-[var(--accent)] hover:bg-white/5 active:scale-[0.98]"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-accent" />
                {selectedNode.task.saverType === 'AFFIRMATIONS'
                  ? 'Mudar minhas afirmações'
                  : 'Configurar etapa'}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setShareModalOpen(true);
              }}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition hover:border-[var(--accent)] hover:bg-white/5 active:scale-[0.98]"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <Share2 className="h-3.5 w-3.5 text-accent" />
              <span>Compartilhar</span>
              {shareableAchievements.filter((a) => !a.alreadyShared).length > 0 && (
                <span className="font-mono-tabular rounded-full bg-accent-soft px-1.5 py-0.5 text-[10px] font-extrabold text-accent">
                  {shareableAchievements.filter((a) => !a.alreadyShared).length}
                </span>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* ⚡ Modal Flutuante: Missões Diárias Reais + Baú Diário (aberto pelo botão flutuante abaixo do Menu da Arena) */}
      <AnimatePresence>
        {dailyQuestsModalOpen && (
          <motion.div
            key="daily-quests-modal-backdrop"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setDailyQuestsModalOpen(false);
            }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-md sm:items-center sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-label="Missões Diárias e Baú do Dia"
          >
            <motion.section
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="surface-card mobile-sheet-pad max-h-[86dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border p-4 shadow-2xl sm:rounded-3xl sm:p-6"
              style={{ borderColor: 'var(--border-strong)' }}
              aria-label="Missões Diárias e Baú do Dia"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-base">
                    ⚡
                  </span>
                  <div>
                    <h3 className="font-display text-sm font-extrabold sm:text-base">
                      Missões do Dia
                    </h3>
                    <p className="text-[11px] opacity-70">
                      Complete as 3 metas diárias para destravar o Baú de +{dailyQuestsState.chestRewardGold} Gold &amp; +{dailyQuestsState.chestRewardXp} XP
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDailyQuestsModalOpen(false)}
                  aria-label="Fechar Missões Diárias"
                  className="rounded-xl border p-2 opacity-75 transition hover:opacity-100"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">

          <div className="flex items-center gap-2">
            <span className="font-mono-tabular rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-extrabold text-amber-300">
              {dailyQuestsState.claimedCount}/{dailyQuestsState.totalCount} resgatadas
            </span>
            {dailyQuestsState.chestClaimed ? (
              <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-extrabold text-emerald-300">
                <Check className="h-3.5 w-3.5" /> Baú Aberto
              </span>
            ) : (
              <button
                type="button"
                disabled={
                  !dailyQuestsState.chestUnlocked ||
                  Boolean(claimingQuestKey) ||
                  !onClaimDailyQuestChest
                }
                onClick={async () => {
                  if (!onClaimDailyQuestChest || claimingQuestKey) return;
                  setQuestClaimError(null);
                  setClaimingQuestKey('chest');
                  triggerHaptic('medium');
                  try {
                    await onClaimDailyQuestChest();
                  } catch (err) {
                    setQuestClaimError(
                      err instanceof Error ? err.message : 'Não foi possível abrir o baú agora.'
                    );
                  } finally {
                    setClaimingQuestKey(null);
                  }
                }}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-extrabold transition active:scale-95 disabled:opacity-55 ${
                  dailyQuestsState.chestUnlocked
                    ? 'accent-glow-btn animate-pulse'
                    : 'border opacity-70'
                }`}
                style={!dailyQuestsState.chestUnlocked ? { borderColor: 'var(--border-subtle)' } : undefined}
              >
                <Gift className="h-3.5 w-3.5" />
                {claimingQuestKey === 'chest'
                  ? 'Abrindo...'
                  : dailyQuestsState.chestUnlocked
                    ? `Abrir Baú (+${dailyQuestsState.chestRewardGold} Gold)`
                    : 'Baú 3/3'}
              </button>
            )}
          </div>
        </div>

        {questClaimError && (
          <p className="mt-2 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {questClaimError}
          </p>
        )}

        <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
          {dailyQuestsState.quests.map((q) => {
            const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
            const canClaim = q.completed && !q.claimed;
            const isClaimingThis = claimingQuestKey === q.id;
            return (
              <div
                key={q.id}
                className={`flex flex-col justify-between gap-2.5 rounded-2xl border p-3 transition ${
                  q.claimed
                    ? 'border-emerald-500/35 bg-emerald-500/[0.06]'
                    : canClaim
                      ? 'border-amber-400/55 bg-amber-500/[0.08]'
                      : ''
                }`}
                style={
                  !q.claimed && !canClaim
                    ? { borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }
                    : undefined
                }
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-base leading-none">{q.emoji}</span>
                      <p className="truncate text-xs font-extrabold">{q.title}</p>
                    </div>
                    <span className="font-mono-tabular shrink-0 rounded-lg bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                      +{q.rewardGold}G
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] opacity-70">{q.subtitle}</p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-bold">
                    <span className="font-mono-tabular opacity-75">
                      {q.progress}/{q.target} · +{q.rewardXp} XP
                    </span>
                    <span className={q.claimed ? 'text-emerald-400' : canClaim ? 'text-amber-300' : 'opacity-65'}>
                      {q.claimed ? 'Resgatada ✓' : canClaim ? 'Pronta!' : `${pct}%`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        q.claimed
                          ? 'bg-emerald-400'
                          : 'bg-gradient-to-r from-amber-400 to-emerald-400'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {canClaim && onClaimDailyQuest && (
                    <button
                      type="button"
                      disabled={Boolean(claimingQuestKey)}
                      onClick={async () => {
                        if (claimingQuestKey) return;
                        setQuestClaimError(null);
                        setClaimingQuestKey(q.id);
                        triggerHaptic('medium');
                        try {
                          await onClaimDailyQuest(q.id);
                        } catch (err) {
                          setQuestClaimError(
                            err instanceof Error ? err.message : 'Erro ao resgatar missão.'
                          );
                        } finally {
                          setClaimingQuestKey(null);
                        }
                      }}
                      className="accent-glow-btn mt-1 flex min-h-[34px] w-full items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-black transition active:scale-95 disabled:opacity-60"
                    >
                      <GoldNuggetIcon className="h-3.5 w-3.5" />
                      {isClaimingThis ? 'Resgatando...' : `Resgatar +${q.rewardGold} Gold`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
              {/* Companheiro Vivo ("Foco da Tarde" / "Manhã Viva" / Modo Resgate IA) integrado ao menu flutuante de Tarefas do Dia */}
              <div className="mt-4">
                <CompanionDockCard
                  user={user}
                  tasks={tasks}
                  todayLog={todayLog}
                  journals={journals}
                  onActivateExpressRescue={async () => {
                    setDailyQuestsModalOpen(false);
                    try {
                      await onChangeRoutineMode('six_min');
                    } finally {
                      onStartRunner();
                    }
                  }}
                  onOpenWeeklyCoach={onOpenWeeklySummary}
                />
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Insights IA (Ciclo automático de 3 em 3 dias — sem botão de gerar novo; cronômetro em dias ou horas quando <= 6h) */}
      {homeAiInsights && (
        <section
          className="surface-card mt-3 rounded-3xl border p-4 sm:p-5"
          style={{
            borderColor: 'rgba(129, 140, 248, 0.35)',
            background:
              'linear-gradient(135deg, rgba(99, 102, 241, 0.10), color-mix(in srgb, var(--bg-surface) 92%, transparent))',
          }}
          aria-label="Insights IA da sua jornada"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-indigo-500/20 text-indigo-300">
                <Brain className="h-4 w-4" />
              </span>
              <span className="text-[11px] font-extrabold tracking-wider text-indigo-300 uppercase">
                Insights IA · Sua Evolução
              </span>
            </div>
            {homeAiInsights.nextRefreshAt && (
              <span className="font-mono-tabular inline-flex items-center gap-1 rounded-full border border-indigo-400/35 bg-indigo-500/15 px-2.5 py-0.5 text-[10px] font-bold text-indigo-200">
                <Clock className="h-3 w-3" />
                {(() => {
                  const remMs = Math.max(
                    0,
                    new Date(homeAiInsights.nextRefreshAt).getTime() - insightClockTick
                  );
                  const remHours = remMs / 3_600_000;
                  if (remHours <= 6) {
                    const h = Math.floor(remHours);
                    const m = Math.max(0, Math.floor((remMs % 3_600_000) / 60_000));
                    return `Novo insight em ${h}h ${String(m).padStart(2, '0')}m`;
                  }
                  const days = Math.ceil(remHours / 24);
                  return `Novo insight em ${days} ${days === 1 ? 'dia' : 'dias'}`;
                })()}
              </span>
            )}
          </div>

          <p className="font-display mt-2 text-sm font-extrabold">
            {homeAiInsights.summaryHeadline}
          </p>

          <ul className="mt-2 space-y-1.5 text-xs leading-relaxed opacity-85">
            {homeAiInsights.insights.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="mt-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
            <strong>Foco prático para amanhã:</strong> {homeAiInsights.tomorrowMicroAction}
          </div>
        </section>
      )}

      {/* Fase 2: Mini-card compacto da Ofensiva em Dupla Ativa (só aparece se houver Pacto 1v1 ativo) */}
      {morningPacts.some((p) => p.status === 'active') &&
        onCreatePact &&
        onJoinPact &&
        onNudgePact &&
        onClaimPactMilestone && (
          <div className="mt-3">
            <FriendStreakPanel
              currentUser={user}
              pacts={morningPacts}
              compact
              onCreatePact={onCreatePact}
              onJoinPact={onJoinPact}
              onNudgePact={onNudgePact}
              onClaimPactMilestone={onClaimPactMilestone}
            />
          </div>
        )}

      {/* Modal Seletor de Vitórias para Compartilhar */}
      <AnimatePresence>
        {shareModalOpen && (
          <motion.div
            key="share-victories-modal-backdrop"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setShareModalOpen(false);
            }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-md sm:items-center sm:p-5"
            role="dialog"
            aria-modal="true"
            aria-label="Compartilhar Vitórias"
          >
            <motion.div
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.96 }}
              transition={{ duration: 0.2 }}
              className="surface-card mobile-sheet-pad max-h-[82dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Trophy className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-base font-extrabold">
                      Compartilhar Vitória
                    </h2>
                    <p className="text-[11px] opacity-70">
                      Escolha qual conquista publicar no Hub da Comunidade
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShareModalOpen(false)}
                  aria-label="Fechar modal de compartilhamento"
                  className="rounded-xl border p-2 opacity-75 transition hover:opacity-100"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {!user.preferences.shareAchievements ? (
                <div className="mt-5 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 text-center">
                  <p className="text-xs font-bold text-amber-300">
                    Compartilhamento desativado no seu perfil
                  </p>
                  <p className="mt-1 text-[11px] opacity-80">
                    Ative &ldquo;Compartilhar Conquistas&rdquo; na aba Perfil para publicar suas vitórias no Hub.
                  </p>
                </div>
              ) : shareableAchievements.length === 0 ? (
                <div
                  className="mt-5 rounded-2xl border border-dashed p-6 text-center"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <Trophy className="mx-auto mb-2.5 h-8 w-8 text-amber-400 opacity-75" />
                  <p className="text-sm font-extrabold">
                    Você ainda não tem vitórias para compartilhar!
                  </p>
                  <p className="mt-1 text-xs opacity-75">
                    Conclua uma etapa do seu Protocolo Matinal, uma meta ou sua rotina de hoje para desbloquear sua primeira vitória compartilhável.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShareModalOpen(false);
                      onStartRunner();
                    }}
                    className="accent-glow-btn mt-4 inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Iniciar Guia Matinal</span>
                  </button>
                </div>
              ) : (
                <div className="mt-4 space-y-2.5">
                  {shareableAchievements.map((ach) => {
                    const isSharingThis = busyKey === `share-${ach.key}`;
                    return (
                      <div
                        key={ach.key}
                        className="flex items-center justify-between gap-3 rounded-2xl border p-3.5"
                        style={{
                          borderColor: ach.alreadyShared
                            ? 'rgba(52, 211, 153, 0.35)'
                            : 'var(--border-subtle)',
                          backgroundColor: 'color-mix(in srgb, var(--bg-surface) 80%, transparent)',
                        }}
                      >
                        <div className="min-w-0 flex-1">
                          <span className="inline-block rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-extrabold text-accent">
                            {ach.badgeLabel}
                          </span>
                          <p className="mt-1 truncate text-xs font-extrabold">{ach.title}</p>
                          <p className="mt-0.5 line-clamp-2 text-[11px] opacity-75">{ach.message}</p>
                        </div>
                        <button
                          type="button"
                          disabled={ach.alreadyShared || isSharingThis}
                          onClick={async () => {
                            triggerHaptic('success');
                            await handleQuickShare(ach.key);
                          }}
                          className={`shrink-0 rounded-xl px-3 py-2 text-[11px] font-extrabold transition active:scale-95 disabled:opacity-60 ${
                            ach.alreadyShared
                              ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                              : 'accent-glow-btn'
                          }`}
                        >
                          {ach.alreadyShared
                            ? 'Publicada ✓'
                            : isSharingThis
                              ? 'Enviando...'
                              : 'Publicar'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Flutuante: Opções da Arena (mantém a tela inicial limpa estilo jogo sem rolagem) */}
      <AnimatePresence>
        {arenaOptionsOpen && (
          <motion.div
            key="arena-options-modal-backdrop"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setArenaOptionsOpen(false);
            }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Opções da Arena"
          >
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 24 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 20 }}
              transition={{ type: 'spring', damping: 24, stiffness: 320 }}
              className="surface-elevated mobile-sheet-pad max-h-[86dvh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl sm:p-6"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display flex items-center gap-2 text-lg font-extrabold sm:text-xl">
                    <Sparkles className="h-5 w-5 text-accent" />
                    Opções da Arena
                  </h2>
                  <p className="mt-0.5 text-xs opacity-75">
                    Escolha um painel interativo ou abra seu Diário Pessoal.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setArenaOptionsOpen(false)}
                  aria-label="Fechar opções da arena"
                  className="rounded-xl border p-2 opacity-75 transition hover:opacity-100"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setArenaOptionsOpen(false);
                    onOpenJournal(today);
                  }}
                  className="group flex min-h-[70px] items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition hover:border-[var(--accent)]"
                  style={{
                    borderColor: hasTodayJournal ? 'var(--accent-glow)' : 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent transition-transform group-hover:scale-105">
                    <Feather className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold sm:text-sm">Diário Pessoal</p>
                    <p className="font-mono-tabular truncate text-[11px] text-accent">
                      {hasTodayJournal ? 'Registrado hoje ✓' : 'Escrever hoje'}
                    </p>
                  </div>
                </button>

                {visibleHudOptions.map((opt) => {
                  const Icon = opt.Icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setArenaOptionsOpen(false);
                        setActivePanel(opt.id);
                      }}
                      className="group flex min-h-[70px] items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition hover:border-[var(--accent)]"
                      style={{
                        borderColor: 'var(--border-subtle)',
                        backgroundColor: 'var(--bg-surface)',
                      }}
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent transition-transform group-hover:scale-105">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold sm:text-sm">{opt.label}</p>
                        <p className="font-mono-tabular truncate text-[11px] font-semibold text-accent">
                          {opt.metric}
                        </p>
                        <p className="truncate text-[10px] opacity-65">{opt.sub}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex justify-end border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <button
                  type="button"
                  onClick={() => {
                    setArenaOptionsOpen(false);
                    onOpenTasksTab();
                  }}
                  className="text-xs font-bold text-accent hover:underline"
                >
                  Gerenciar Rotina &amp; Metas →
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4. Animated Pop-Out Panels (Open & Close Springs via motion/react) */}
      <AnimatePresence>
        {activePanel && (
          <motion.div
            key="arena-panel-backdrop"
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setActivePanel(null);
            }}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Painel interativo da rotina matinal"
          >
            <motion.div
              key={activePanel}
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.92, y: 28 }
              }
              animate={
                prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.94, y: 22 }
              }
              transition={{ type: 'spring', damping: 24, stiffness: 320 }}
              className="surface-elevated mobile-sheet-pad max-h-[88dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl p-5 sm:rounded-3xl sm:p-6"
            >
              {/* Pop-Out Modal Header */}
              <div
                className="flex items-center justify-between gap-3 border-b pb-4"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    {activePanel === 'savers_progress' && <ListChecks className="h-5 w-5" />}
                    {activePanel === 'nma_wake' && <AlarmClock className="h-5 w-5" />}
                    {activePanel === 'motivational_coach' && <Sparkles className="h-5 w-5" />}
                    {activePanel === 'weekly_consistency' && <BarChart3 className="h-5 w-5" />}
                    {activePanel === 'challenge_30d' && <Trophy className="h-5 w-5" />}
                    {activePanel === 'reading_pace' && <BookOpen className="h-5 w-5" />}
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-semibold sm:text-xl">
                      {activePanel === 'savers_progress' && 'Protocolo de Ativação de Hoje'}
                      {activePanel === 'nma_wake' && 'Protocolo de Ignição Matinal (IDA)'}
                      {activePanel === 'motivational_coach' && 'Lembrete Motivacional Adaptativo'}
                      {activePanel === 'weekly_consistency' && 'Consistência dos Últimos 14 Dias'}
                      {activePanel === 'challenge_30d' && 'Jornada de 30 Dias'}
                      {activePanel === 'reading_pace' && 'Leitura & Metas de Ápice'}
                    </h2>
                    <p className="font-mono-tabular text-[11px] opacity-70">
                      {activePanel === 'savers_progress' &&
                        `${completedCount} de ${activeTasks.length} práticas concluídas · ${user.xp} XP`}
                      {activePanel === 'nma_wake' &&
                        `Índice de Despertar Ativo: ${todayLog.nmaScore}/6`}
                      {activePanel === 'motivational_coach' &&
                        `Alarme diário: ${user.preferences.reminderTime} · ${user.streak}d ofensiva`}
                      {activePanel === 'weekly_consistency' &&
                        `${completed14Count} dias 100% completos nas últimas duas semanas`}
                      {activePanel === 'challenge_30d' &&
                        `${Math.min(30, user.streak)}/30 dias seguidos · ${phaseInfo.phaseName}`}
                      {activePanel === 'reading_pace' &&
                        `${user.totalPagesRead} páginas lidas acumuladas`}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePanel(null)}
                  aria-label="Fechar painel"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border hover:bg-white/5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Pop-Out Content by Panel */}
              {activePanel === 'savers_progress' && (
                <div className="mt-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
                        <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100">
                          <circle
                            cx="50"
                            cy="50"
                            r={ringRadius}
                            fill="none"
                            stroke="currentColor"
                            strokeOpacity="0.12"
                            strokeWidth="8"
                          />
                          <circle
                            cx="50"
                            cy="50"
                            r={ringRadius}
                            fill="none"
                            stroke="var(--accent)"
                            strokeWidth="8"
                            strokeLinecap="round"
                            strokeDasharray={ringCircumference}
                            strokeDashoffset={ringDashOffset}
                            className="transition-all duration-500"
                          />
                        </svg>
                        <span className="font-mono-tabular absolute text-base font-bold">
                          {completionPct}%
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed opacity-80 sm:text-sm">
                        Marque suas práticas conforme concluir ou inicie o cronômetro guiado.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setActivePanel(null);
                          onOpenJournal(today);
                        }}
                        className="rounded-xl border px-3 py-1.5 text-xs font-semibold hover:bg-white/5"
                        style={{ borderColor: 'var(--border-strong)' }}
                      >
                        Abrir Diário
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActivePanel(null);
                          onOpenTasksTab();
                        }}
                        className="rounded-xl border px-3 py-1.5 text-xs font-semibold hover:bg-white/5"
                        style={{ borderColor: 'var(--border-strong)' }}
                      >
                        Editar Tarefas
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {activeTasks.map((task) => {
                      const done = completedSet.has(task.id);
                      const saverInfo = SAVER_LABELS[task.saverType];
                      const durationLabel =
                        user.preferences.routineMode === 'six_min'
                          ? `${task.sixMinDurationSeconds}s`
                          : `${task.durationMinutes} min`;
                      const shareItem = done
                        ? shareableAchievements.find((a) => a.taskId === task.id)
                        : undefined;

                      return (
                        <div
                          key={task.id}
                          className={`rounded-2xl border p-3.5 transition ${
                            done ? 'border-accent-glow bg-accent-soft' : 'hover:bg-white/[0.03]'
                          }`}
                          style={!done ? { borderColor: 'var(--border-subtle)' } : undefined}
                        >
                          <button
                            type="button"
                            disabled={busyKey === task.id}
                            onClick={() => handleQuickToggle(task)}
                            className="flex w-full items-start gap-3 text-left"
                          >
                            <span
                              className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition ${
                                done
                                  ? 'border-transparent bg-[var(--accent)] text-[var(--accent-contrast)]'
                                  : ''
                              }`}
                              style={!done ? { borderColor: 'var(--border-strong)' } : undefined}
                            >
                              {done ? (
                                <Check className="h-4 w-4 stroke-[2.5]" />
                              ) : (
                                <span className="font-mono-tabular text-xs font-bold">
                                  {saverInfo.letter}
                                </span>
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <span
                                  className={`text-sm font-semibold ${done ? 'line-through opacity-75' : ''}`}
                                >
                                  {task.saverType === 'SILENCE' && /sil[êe]ncio/i.test(task.title)
                                    ? 'Meditação Matinal'
                                    : task.title}
                                </span>
                                <span className="font-mono-tabular text-xs font-semibold text-accent">
                                  {done
                                    ? '+20 XP'
                                    : `${task.targetMetricValue} ${task.targetMetricLabel}`}
                                </span>
                              </div>
                              <p className="font-mono-tabular mt-0.5 text-[11px] opacity-65">
                                {saverInfo.title} · {task.scheduledTime} · {durationLabel}
                              </p>
                              <p className="mt-1 text-xs opacity-75">{task.description}</p>
                            </div>
                          </button>

                          {task.subtasks && task.subtasks.length > 0 && (
                            <div
                              className="mt-2.5 space-y-1.5 border-t pt-2.5 pl-9"
                              style={{ borderColor: 'var(--border-subtle)' }}
                            >
                              {task.subtasks.map((sub) => (
                                <button
                                  key={sub.id}
                                  type="button"
                                  disabled={!onUpdateTask || busyKey === `sub-${sub.id}`}
                                  onClick={async () => {
                                    if (!onUpdateTask) return;
                                    setBusyKey(`sub-${sub.id}`);
                                    try {
                                      const nextSubs = task.subtasks.map((s) =>
                                        s.id === sub.id ? { ...s, done: !s.done } : s
                                      );
                                      await onUpdateTask(task.id, { subtasks: nextSubs });
                                    } finally {
                                      setBusyKey(null);
                                    }
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-left text-xs transition hover:bg-white/5"
                                >
                                  <span
                                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                                      sub.done
                                        ? 'border-transparent bg-[var(--accent)] text-[var(--accent-contrast)]'
                                        : 'opacity-70'
                                    }`}
                                    style={!sub.done ? { borderColor: 'var(--border-strong)' } : undefined}
                                  >
                                    {sub.done && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                                  </span>
                                  <span className={sub.done ? 'line-through opacity-60' : 'opacity-90'}>
                                    {sub.label}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}

                          {shareItem && user.preferences.shareAchievements && (
                            <div
                              className="mt-2.5 flex justify-end border-t pt-2"
                              style={{ borderColor: 'var(--border-subtle)' }}
                            >
                              {shareItem.alreadyShared ? (
                                <span className="font-mono-tabular inline-flex items-center gap-1 text-[11px] font-semibold text-accent">
                                  <Check className="h-3.5 w-3.5" />
                                  Compartilhada este mês
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busyKey === `share-${shareItem.key}`}
                                  onClick={() => handleQuickShare(shareItem.key)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold hover:bg-white/5"
                                  style={{ borderColor: 'var(--border-strong)' }}
                                >
                                  <Share2 className="h-3 w-3 text-accent" />
                                  {busyKey === `share-${shareItem.key}`
                                    ? 'Compartilhando...'
                                    : 'Compartilhar conquista'}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activePanel === 'nma_wake' && (
                <div className="mt-4 space-y-2.5">
                  <p className="text-xs leading-relaxed opacity-80">
                    5 passos práticos de ignição ao despertar para romper a inércia do sono antes do Protocolo de Ativação.
                  </p>
                  {WAKE_UP_STEPS.map((item) => {
                    const checked = todayLog.wakeStepsCompleted.includes(item.step);
                    return (
                      <button
                        key={item.step}
                        type="button"
                        disabled={busyKey === `wake-${item.step}`}
                        onClick={() => handleWakeClick(item.step)}
                        className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition ${
                          checked ? 'border-accent-glow bg-accent-soft' : 'hover:bg-white/[0.03]'
                        }`}
                        style={!checked ? { borderColor: 'var(--border-subtle)' } : undefined}
                      >
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border text-[11px] font-bold ${
                            checked
                              ? 'border-transparent bg-[var(--accent)] text-[var(--accent-contrast)]'
                              : ''
                          }`}
                          style={!checked ? { borderColor: 'var(--border-strong)' } : undefined}
                        >
                          {checked ? <Check className="h-3.5 w-3.5" /> : item.step}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold sm:text-sm">{item.title}</span>
                            <span className="font-mono-tabular text-[11px] text-accent">
                              {item.nmaGain}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs opacity-70">{item.detail}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {activePanel === 'motivational_coach' && (
                <div className="mt-4 space-y-4">
                  <div className="space-y-2 rounded-2xl border p-4" style={{ borderColor: 'var(--border-subtle)' }}>
                    <p className="text-base font-semibold">{reminder.headline}</p>
                    <p className="text-sm leading-relaxed opacity-80">{reminder.body}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="font-mono-tabular text-xs opacity-75">
                      <Timer className="mr-1 inline h-3.5 w-3.5 text-accent" />
                      Alarme configurado: {user.preferences.reminderTime}
                    </span>
                    <button
                      type="button"
                      onClick={handleTriggerReminderNotification}
                      className="accent-glow-btn flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold"
                    >
                      <BellRing className="h-3.5 w-3.5" />
                      Disparar Lembrete Agora
                    </button>
                  </div>
                  {notifFeedback && <p className="text-xs font-medium text-accent">{notifFeedback}</p>}
                </div>
              )}

              {activePanel === 'weekly_consistency' && (
                <div className="mt-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs opacity-80">
                    <span>Clique em qualquer barra para abrir o Diário daquele dia.</span>
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-[var(--accent)]" /> Concluído
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-sky-400/75" /> Parcial
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm bg-white/15" /> Sem registro
                      </span>
                    </div>
                  </div>
                  <svg
                    viewBox="0 0 560 132"
                    className="h-40 w-full overflow-visible"
                    role="img"
                    aria-label="Gráfico de consistência dos últimos 14 dias"
                  >
                    {consistency14.map((day, idx) => {
                      const colWidth = 560 / consistency14.length;
                      const barWidth = 22;
                      const x = idx * colWidth + (colWidth - barWidth) / 2;
                      const maxH = 88;
                      const barH =
                        day.status === 'missed'
                          ? 10
                          : Math.max(16, Math.round((day.pct / 100) * maxH));
                      const y = 98 - barH;
                      const fill =
                        day.status === 'completed'
                          ? 'var(--accent)'
                          : day.status === 'partial'
                            ? 'rgba(56, 189, 248, 0.78)'
                            : 'rgba(148, 163, 184, 0.24)';
                      return (
                        <g
                          key={day.date}
                          className="cursor-pointer"
                          onClick={() => {
                            setActivePanel(null);
                            onOpenJournal(day.date);
                          }}
                        >
                          <title>{`${day.label}: ${day.completedCount}/${day.totalCount} (${day.pct}%)`}</title>
                          <rect x={x} y={y} width={barWidth} height={barH} rx="6" fill={fill} />
                          <text
                            x={x + barWidth / 2}
                            y="118"
                            textAnchor="middle"
                            className="fill-current opacity-70"
                            fontSize="9.5"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {day.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}

              {activePanel === 'challenge_30d' && (
                <div className="mt-4 space-y-4">
                  <p className="text-sm leading-relaxed opacity-85">{phaseInfo.guidance}</p>
                  <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                    Regra dos 30 Dias Seguidos: as fases acompanham sua ofensiva atual ({user.streak}{' '}
                    {user.streak === 1 ? 'dia seguido' : 'dias seguidos'}). Se a ofensiva zerar, a jornada reinicia na Fase 1.
                  </p>
                  <div className="grid grid-cols-3 gap-2.5 text-center">
                    {[
                      { num: 1, label: 'Dias 1–10', sub: 'Ruptura de Inércia' },
                      { num: 2, label: 'Dias 11–20', sub: 'Tração Neural' },
                      { num: 3, label: 'Dias 21–30', sub: 'Identidade Consolidada' },
                    ].map((ph) => {
                      const active = phaseInfo.phaseNumber >= ph.num;
                      return (
                        <div
                          key={ph.num}
                          className={`rounded-2xl border p-3 ${
                            active ? 'border-accent-glow bg-accent-soft' : 'opacity-60'
                          }`}
                          style={!active ? { borderColor: 'var(--border-subtle)' } : undefined}
                        >
                          <p className="font-mono-tabular text-xs font-bold">{ph.label}</p>
                          <p className="mt-1 text-xs font-semibold sm:text-sm">{ph.sub}</p>
                        </div>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setHorizon('month');
                      setActivePanel(null);
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold hover:bg-white/5"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    <Calendar className="h-4 w-4 text-accent" />
                    Ver Jornada de 30 Dias na Linha do Tempo
                  </button>
                </div>
              )}

              {activePanel === 'reading_pace' && (
                <div className="mt-4 space-y-4">
                  <p className="text-xs leading-relaxed opacity-80 sm:text-sm">
                    Ritmo recomendado: 10 páginas/dia = 3.650 páginas por ano (~18 livros de desenvolvimento e alta performance).
                  </p>
                  <div className="space-y-3">
                    {goals.map((g) => (
                      <div
                        key={g.id}
                        className="space-y-1.5 rounded-2xl border p-3.5"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="flex items-center justify-between text-xs sm:text-sm">
                          <span className="inline-flex items-center gap-1.5 font-semibold">
                            <Target className="h-3.5 w-3.5 text-accent" />
                            {g.title}
                          </span>
                          <span className="font-mono-tabular font-semibold text-accent">
                            {g.currentScore}/10 → {g.targetScore}/10
                          </span>
                        </div>
                        <div
                          className="h-2 w-full overflow-hidden rounded-full"
                          style={{ backgroundColor: 'var(--border-subtle)' }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${g.progressPct}%`, backgroundColor: 'var(--accent)' }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal de Confirmação de Etapa: "Você realizou a etapa?" */}
      <AnimatePresence>
        {stageConfirmOpen && (
          <motion.div
            key="stage-confirm-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setStageConfirmOpen(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Confirmação de conclusão da etapa"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="surface-elevated mobile-sheet-pad w-full max-w-md rounded-t-3xl p-5 shadow-2xl sm:rounded-3xl sm:p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-glow bg-accent-soft px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-accent uppercase">
                    <Check className="h-3 w-3" />
                    Check-in de Integridade
                  </span>
                  <h3 className="font-display mt-2 text-lg font-semibold sm:text-xl">
                    Você realizou a etapa?
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setStageConfirmOpen(false)}
                  aria-label="Cancelar"
                  className="rounded-xl border p-2 opacity-75 transition hover:opacity-100"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {selectedNode && (
                <div
                  className="mt-3 rounded-2xl border p-3.5"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <p className="text-xs font-semibold text-accent">{selectedNode.title}</p>
                  <p className="mt-0.5 text-xs opacity-75">{selectedNode.subtitle}</p>
                </div>
              )}

              <p className="mt-3 text-xs leading-relaxed opacity-80">
                Se você respondeu <strong>Sim</strong>, a etapa será marcada como concluída e somará XP.
                Se escolher <strong>Não</strong>, pularemos para a próxima etapa deixando esta pendente.
              </p>

              <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={primaryActionState.busy}
                  onClick={() => {
                    setStageConfirmOpen(false);
                    void handlePrimaryStageAction();
                  }}
                  className="accent-glow-btn flex min-h-[46px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition active:scale-[0.98]"
                >
                  <Check className="h-4 w-4 stroke-[2.5]" />
                  Sim, realizei
                </button>
                <button
                  type="button"
                  onClick={handleSkipSelectedStage}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition hover:bg-white/5 active:scale-[0.98]"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <SkipForward className="h-4 w-4 text-accent" />
                  Não, pular etapa
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal do Calendário de 14 Dias (Dia 01 ao Dia 14) via Portal — 100% centralizado na viewport Mobile & Desktop */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {streakCalendarOpen &&
              (() => {
                const wallet = normalizeGoldWallet(user.preferences.goldWallet, {
                  xp: user.xp,
                  totalCompletedDays: user.totalCompletedDays,
                  streak: user.streak,
                  bestStreak: user.bestStreak,
                });
                const cycleState = getStreakCalendarCycleState({
                  streak: user.streak,
                  totalCompletedDays: user.totalCompletedDays,
                  rewardedKeys: wallet.rewardedKeys,
                });
                const nextTargetCycleDay = allTasksDone
                  ? cycleState.completedInCycle
                  : Math.min(14, cycleState.completedInCycle + 1);

                return (
                  <motion.div
                    key="streak-calendar-backdrop"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setStreakCalendarOpen(false)}
                    className="fixed inset-0 z-[105] flex items-center justify-center bg-black/85 p-2.5 backdrop-blur-md sm:p-4"
                    style={{
                      paddingTop: 'max(0.65rem, env(safe-area-inset-top))',
                      paddingBottom: 'max(0.65rem, env(safe-area-inset-bottom))',
                    }}
                    role="dialog"
                    aria-modal="true"
                    aria-label="Calendário de 14 Dias — Ofensiva e Recompensas"
                  >
                    <motion.div
                      initial={{ opacity: 0, scale: 0.94, y: 12 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96, y: 8 }}
                      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                      onClick={(e) => e.stopPropagation()}
                      className="surface-elevated flex max-h-[88dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border shadow-2xl sm:rounded-3xl"
                      style={{ borderColor: 'var(--border-strong)' }}
                    >
                      {/* Header Compacto */}
                      <div
                        className="flex items-start justify-between gap-2 border-b px-3.5 py-2.5 sm:px-5 sm:py-3.5"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="min-w-0">
                          <div className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[9px] font-extrabold text-amber-400 uppercase sm:text-[10px]">
                            <Calendar className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                            <span>Ciclo #{cycleState.cycleNumber} · Dias 1 a 14</span>
                          </div>
                          <h2 className="font-display mt-0.5 text-base font-extrabold leading-tight sm:text-xl">
                            Calendário de Premiação
                          </h2>
                          <p className="mt-0.5 text-[10px] leading-snug opacity-75 sm:text-xs">
                            Feche 100% da rotina para riscar o dia e toque em{' '}
                            <strong className="text-amber-300">Receber</strong> para sacar Gold e itens raros.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setStreakCalendarOpen(false)}
                          aria-label="Fechar calendário de ofensiva"
                          className="shrink-0 rounded-xl border p-1.5 opacity-80 transition hover:opacity-100 sm:p-2"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>

                      {/* Top Status Strip Compacta */}
                      <div
                        className="flex flex-wrap items-center justify-between gap-1.5 border-b px-3.5 py-2 sm:px-5"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          backgroundColor: 'var(--bg-surface)',
                        }}
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 text-[10px] font-extrabold text-amber-400 sm:px-2.5 sm:py-1 sm:text-xs">
                            <Flame className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                            {user.streak}d
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2 py-0.5 text-[10px] font-extrabold text-amber-300 sm:px-2.5 sm:py-1 sm:text-xs">
                            <GoldNuggetIcon className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                            {wallet.balance.toLocaleString('pt-BR')}
                          </span>
                          <span
                            className="rounded-lg border px-2 py-0.5 text-[10px] font-semibold opacity-80 sm:px-2.5 sm:py-1 sm:text-xs"
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            {cycleState.completedInCycle}/14 dias
                          </span>
                        </div>

                        {cycleState.claimableDays.length > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300 sm:px-2.5 sm:py-1">
                            <Gift className="h-3 w-3" />
                            {cycleState.claimableDays.length}{' '}
                            {cycleState.claimableDays.length === 1 ? 'pronto' : 'prontos'}
                          </span>
                        )}
                      </div>

                      {/* 14-Day Calendar Grid (3 cols mobile, 4 sm, 7 desktop) */}
                      <div className="flex-1 overflow-y-auto p-2.5 sm:p-4">
                        {claimError && (
                          <div className="mb-2.5 rounded-xl border border-rose-400/45 bg-rose-500/15 px-3 py-1.5 text-[11px] font-semibold text-rose-300">
                            {claimError}
                          </div>
                        )}

                        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 sm:gap-2.5 md:grid-cols-7">
                          {STREAK_CALENDAR_REWARDS.map((spec, idx) => {
                            const shopItem = spec.bonusItemId
                              ? GOLD_SHOP_ITEMS.find((i) => i.id === spec.bonusItemId)
                              : undefined;
                            const isCompleted = spec.cycleDay <= cycleState.completedInCycle;
                            const isClaimed = cycleState.claimedDays.has(spec.cycleDay);
                            const canClaim = isCompleted && !isClaimed;
                            const isTodayTarget = !allTasksDone && nextTargetCycleDay === spec.cycleDay;
                            const isBusy = claimingDay === spec.cycleDay;
                            const anyClaimBusy = claimingDay !== null;
                            const rarity = RARITY_META[spec.rarity];

                            const previewAvatar = shopItem
                              ? {
                                  ...user.avatar,
                                  ...(shopItem.accessoryId ? { accessory: shopItem.accessoryId } : {}),
                                  ...(shopItem.defaultAccessoryColor
                                    ? { accessoryColor: shopItem.defaultAccessoryColor }
                                    : {}),
                                  ...(shopItem.petId ? { pet: shopItem.petId } : {}),
                                }
                              : user.avatar;

                            return (
                              <div
                                key={spec.cycleDay}
                                className={`relative flex flex-col justify-between overflow-hidden rounded-xl border p-1.5 text-center transition sm:rounded-2xl sm:p-2 ${
                                  canClaim
                                    ? 'border-amber-400 bg-amber-500/15 ring-1 ring-amber-400/60 shadow-[0_0_18px_rgba(245,158,11,0.22)]'
                                    : isClaimed
                                      ? 'border-emerald-500/50 bg-emerald-500/12'
                                      : isTodayTarget
                                        ? 'border-sky-400/70 bg-sky-500/10 ring-1 ring-sky-400/40'
                                        : 'opacity-85'
                                }`}
                                style={
                                  !canClaim && !isClaimed && !isTodayTarget
                                    ? {
                                        borderColor: 'var(--border-subtle)',
                                        backgroundColor: 'var(--bg-card)',
                                      }
                                    : undefined
                                }
                              >
                                {/* Calendar Day Number Header + Animated Strike-through */}
                                <div className="flex items-center justify-between gap-0.5">
                                  <div className="relative inline-flex items-center">
                                    <span
                                      className={`font-mono-tabular text-[10px] font-black sm:text-[11px] ${
                                        isCompleted ? 'text-emerald-300' : 'opacity-85'
                                      }`}
                                    >
                                      D{String(spec.cycleDay).padStart(2, '0')}
                                    </span>
                                    {isCompleted && (
                                      <svg
                                        viewBox="0 0 32 14"
                                        className="pointer-events-none absolute -inset-x-0.5 top-1/2 h-3.5 w-[calc(100%+4px)] -translate-y-1/2 overflow-visible"
                                        aria-hidden="true"
                                      >
                                        <motion.path
                                          d="M 1 10 Q 16 3 31 5"
                                          fill="none"
                                          stroke={isClaimed ? '#34d399' : '#fbbf24'}
                                          strokeWidth="2.4"
                                          strokeLinecap="round"
                                          initial={{ pathLength: 0, opacity: 0 }}
                                          animate={{ pathLength: 1, opacity: 1 }}
                                          transition={{
                                            duration: 0.42,
                                            delay: Math.min(0.6, idx * 0.04),
                                            ease: 'easeOut',
                                          }}
                                        />
                                      </svg>
                                    )}
                                  </div>

                                  <span
                                    className={`rounded-full border px-1 py-0.2 text-[7px] font-extrabold uppercase sm:px-1.5 sm:text-[8px] ${rarity.textClass} ${rarity.borderClass} ${rarity.bgClass}`}
                                  >
                                    {spec.bonusItemId ? 'Item' : 'Gold'}
                                  </span>
                                </div>

                                {/* Compact Visual Preview */}
                                <div className="relative my-1.5 flex min-h-[46px] flex-col items-center justify-center rounded-lg border border-white/10 bg-black/25 p-1 sm:min-h-[56px] sm:rounded-xl">
                                  {shopItem && (shopItem.accessoryId || shopItem.petId) ? (
                                    <Avatar2D3D
                                      config={previewAvatar}
                                      size="tile"
                                      focusPart={shopItem.petId ? 'pet' : 'accessory'}
                                      className="h-11 w-11 sm:h-14 sm:w-14"
                                    />
                                  ) : shopItem && shopItem.celebrationId ? (
                                    <div className="flex flex-col items-center gap-0.5">
                                      <div className="flex items-center gap-0.5">
                                        <GoldNuggetIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                                        <Sparkles className="h-3.5 w-3.5 text-amber-300 sm:h-4 sm:w-4" />
                                      </div>
                                      <span className="text-[8px] font-extrabold text-amber-300 sm:text-[9px]">
                                        Chuva Ouro
                                      </span>
                                    </div>
                                  ) : (
                                    <div className="flex flex-col items-center gap-0.5">
                                      <GoldNuggetIcon
                                        className={
                                          spec.goldAmount >= 160
                                            ? 'h-5 w-5 drop-shadow sm:h-6 sm:w-6'
                                            : 'h-4 w-4 sm:h-5 sm:w-5'
                                        }
                                      />
                                      <span className="font-mono-tabular text-[11px] font-black text-amber-400 sm:text-xs">
                                        +{spec.goldAmount}
                                      </span>
                                    </div>
                                  )}

                                  {/* Animated Check Badge */}
                                  {isCompleted && (
                                    <motion.span
                                      initial={{ scale: 0, rotate: -18 }}
                                      animate={{ scale: 1, rotate: 0 }}
                                      transition={{
                                        type: 'spring',
                                        stiffness: 420,
                                        damping: 20,
                                        delay: Math.min(0.65, idx * 0.04 + 0.1),
                                      }}
                                      className={`absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border shadow sm:h-4.5 sm:w-4.5 ${
                                        isClaimed
                                          ? 'border-emerald-300 bg-emerald-500 text-slate-950'
                                          : 'border-amber-200 bg-amber-400 text-slate-950'
                                      }`}
                                      title={
                                        isClaimed
                                          ? 'Dia cumprido e sacado'
                                          : 'Dia cumprido — pronto para sacar'
                                      }
                                    >
                                      <svg viewBox="0 0 16 16" className="h-2.5 w-2.5" aria-hidden="true">
                                        <motion.path
                                          d="M 3 8.5 L 6.5 12 L 13 4.5"
                                          fill="none"
                                          stroke="currentColor"
                                          strokeWidth="2.6"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          initial={{ pathLength: 0 }}
                                          animate={{ pathLength: 1 }}
                                          transition={{
                                            duration: 0.32,
                                            delay: Math.min(0.7, idx * 0.04 + 0.16),
                                          }}
                                        />
                                      </svg>
                                    </motion.span>
                                  )}
                                </div>

                                {/* Label & Action */}
                                <div>
                                  <p className="line-clamp-2 min-h-[22px] text-[9px] font-extrabold leading-tight sm:text-[10px]">
                                    {spec.bonusItemName || `+${spec.goldAmount} Gold`}
                                  </p>
                                  {spec.bonusItemId && (
                                    <p className="text-[8px] font-semibold text-amber-300 sm:text-[9px]">
                                      +{spec.goldAmount} Gold
                                    </p>
                                  )}

                                  <div className="mt-1.5">
                                    {canClaim ? (
                                      <button
                                        type="button"
                                        disabled={anyClaimBusy || !onClaimCalendarReward}
                                        onClick={async () => {
                                          if (!onClaimCalendarReward || anyClaimBusy) return;
                                          setClaimError(null);
                                          setClaimingDay(spec.cycleDay);
                                          try {
                                            await onClaimCalendarReward(spec.cycleDay);
                                          } catch (err) {
                                            setClaimError(
                                              err instanceof Error
                                                ? err.message
                                                : 'Não foi possível sacar esta recompensa agora.'
                                            );
                                          } finally {
                                            setClaimingDay(null);
                                          }
                                        }}
                                        className="accent-glow-btn inline-flex min-h-[26px] w-full items-center justify-center gap-0.5 rounded-lg px-1.5 py-0.5 text-[9px] font-black transition active:scale-95 disabled:opacity-60 sm:min-h-[28px] sm:text-[10px]"
                                      >
                                        <Gift className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                                        {isBusy ? '...' : 'Receber'}
                                      </button>
                                    ) : isClaimed ? (
                                      <span className="inline-flex min-h-[24px] w-full items-center justify-center gap-0.5 rounded-lg bg-emerald-500/25 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-300 sm:min-h-[26px] sm:text-[10px]">
                                        <Check className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                                        Sacado
                                      </span>
                                    ) : isTodayTarget ? (
                                      <span className="inline-flex min-h-[24px] w-full items-center justify-center gap-0.5 rounded-lg bg-sky-400/20 px-1.5 py-0.5 text-[9px] font-black text-sky-300 sm:min-h-[26px] sm:text-[10px]">
                                        <Flame className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                                        Hoje
                                      </span>
                                    ) : (
                                      <span className="inline-flex min-h-[24px] w-full items-center justify-center gap-0.5 rounded-lg border border-white/10 px-1.5 py-0.5 text-[9px] font-semibold opacity-60 sm:min-h-[26px] sm:text-[10px]">
                                        <Lock className="h-2.5 w-2.5" />
                                        Dia {spec.cycleDay}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Footer Compacto */}
                      <div
                        className="flex items-center justify-between gap-2 border-t px-3.5 py-2.5 sm:px-5 sm:py-3"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        {onOpenShopTab ? (
                          <button
                            type="button"
                            onClick={() => {
                              setStreakCalendarOpen(false);
                              onOpenShopTab();
                            }}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3 py-1.5 text-[11px] font-extrabold text-amber-300 transition hover:bg-amber-500/25 sm:min-h-[40px] sm:px-4 sm:text-xs"
                          >
                            <GoldNuggetIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                            Loja Gold
                          </button>
                        ) : (
                          <span />
                        )}
                        <button
                          type="button"
                          onClick={() => setStreakCalendarOpen(false)}
                          className="accent-glow-btn min-h-[36px] rounded-xl px-4 py-1.5 text-[11px] font-extrabold sm:min-h-[40px] sm:px-5 sm:text-xs"
                        >
                          Continuar
                        </button>
                      </div>
                    </motion.div>
                  </motion.div>
                );
              })()}
          </AnimatePresence>,
          document.body
        )}
    </div>
  );
}
