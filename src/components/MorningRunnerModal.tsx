import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Edit3,
  Eye,
  Feather,
  Headphones,
  Image as ImageIcon,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Target,
  Wind,
  X,
} from 'lucide-react';
import type {
  AffirmationItem,
  AvatarConfig,
  GoalLevel10,
  JournalEntry,
  MorningJournalCheckIn,
  MorningTask,
  SaverType,
  VisionBoardConfig,
} from '../types/miracle';
import { SAVER_LABELS } from '../utils/themes';
import { getLocalIsoDate, isMorningStreakTask } from '../utils/miracleRules';
import { acquireBodyScrollLock } from '../utils/scrollLock';
import { triggerHaptic } from '../utils/haptics';
import { hasCompletedEveningJournal } from '../utils/eveningJournalReminder';
import { playNotificationSound } from '../utils/soundEngine';
import {
  clearLiveGuideNotification,
  playGuideTaskSound,
  shouldPlayGuideCountdownCue,
  syncGuideMediaSession,
  syncLiveGuideNotification,
} from '../lib/guideNotificationEngine';
import { reportClientTelemetry } from '../lib/clientTelemetry';
import { MorningAvatarStage } from './MorningAvatarStage';
import { Avatar2D3D } from './Avatar2D3D';

const MORNING_FEELING_PRESETS = [
  'Gratidão',
  'Calma',
  'Disposição',
  'Esperança',
  'Foco',
  'Alívio',
  'Sono',
  'Ansiedade',
];

const MEDITATION_VIDEO_ID = 'ADxUH3o1dHw';
const BREATHING_INTRO_CYCLES = 3;
const BREATHING_CYCLE_SECONDS = 9; // 3s inspire + 3s pausa + 3s expire
const BREATHING_INTRO_TOTAL_SECONDS = BREATHING_INTRO_CYCLES * BREATHING_CYCLE_SECONDS; // 27s

/**
 * Gera um Data URI WAV PCM silencioso de 0.5s (8kHz mono) para manter a MediaSession
 * do dispositivo (Android WebView / Chrome / iOS Safari) classificada como player ativo em 2º plano.
 */
function buildSilentKeepAliveWavUri(): string {
  if (typeof btoa !== 'function') return '';
  const sampleRate = 8000;
  const numSamples = 4000; // 0.5s
  const dataSize = numSamples * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return `data:audio/wav;base64,${btoa(binary)}`;
}

let cachedSilentKeepAliveWavUri: string | null = null;
function getSilentKeepAliveWavUri(): string {
  if (cachedSilentKeepAliveWavUri === null) {
    cachedSilentKeepAliveWavUri = buildSilentKeepAliveWavUri();
  }
  return cachedSilentKeepAliveWavUri;
}

interface MorningRunnerModalProps {
  open: boolean;
  mode: 'full' | 'six_min';
  guideScope?: 'morning' | 'daily';
  tasks: MorningTask[];
  completedTaskIds: string[];
  affirmations: AffirmationItem[];
  goals: GoalLevel10[];
  visionBoard?: VisionBoardConfig;
  userAvatar?: AvatarConfig;
  userFirstName?: string;
  todayJournal?: JournalEntry | null;
  onSaveJournal?: (payload: {
    date: string;
    gratitude?: string;
    dominantFeeling?: string;
    moodScore?: number;
    energyScore?: number;
    bookTitle?: string;
    readingInsights?: string;
    morningCheckIn?: MorningJournalCheckIn;
  }) => Promise<void>;
  onClose: () => void;
  onCompleteTask: (taskId: string, minutesFocused: number) => Promise<void>;
  onUpdateTask?: (id: string, payload: Partial<MorningTask>) => Promise<void>;
  onCreateAffirmation?: (payload: Partial<AffirmationItem>) => Promise<void>;
  onUpdateAffirmation?: (id: string, payload: Partial<AffirmationItem>) => Promise<void>;
  onOpenVisionBoard?: (editMode?: boolean) => void;
  onOpenJournal: () => void;
  onChangeMode?: (mode: 'full' | 'six_min') => Promise<void> | void;
  onPlayingChange?: (isPlaying: boolean) => void;
}

export function MorningRunnerModal({
  open,
  mode,
  guideScope = 'morning',
  tasks,
  completedTaskIds,
  affirmations,
  goals,
  visionBoard,
  userAvatar,
  userFirstName,
  todayJournal,
  onSaveJournal,
  onClose,
  onCompleteTask,
  onUpdateTask,
  onCreateAffirmation,
  onUpdateAffirmation,
  onOpenVisionBoard,
  onOpenJournal,
  onChangeMode,
  onPlayingChange,
}: MorningRunnerModalProps) {
  const activeTasks = useMemo(() => {
    const enabled = [...tasks].filter((t) => t.active).sort((a, b) => a.sortOrder - b.sortOrder);
    if (guideScope === 'morning') {
      const morningOnly = enabled.filter((t) => isMorningStreakTask(t));
      return morningOnly.length > 0 ? morningOnly : enabled;
    }
    return enabled;
  }, [tasks, guideScope]);
  const [stepIndex, setStepIndex] = useState(0);
  const [sessionCombo, setSessionCombo] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [running, setRunning] = useState(false);
  const [audioOnlyMode, setAudioOnlyMode] = useState(false);
  const [hasStartedStep, setHasStartedStep] = useState(false);
  const finishSoundPlayedRef = useRef<string | null>(null);
  const lastCueMarkRef = useRef<string | null>(null);
  const savingRef = useRef(false);
  const finishStepRef = useRef<() => Promise<void>>(async () => {});
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const [timerResetKey, setTimerResetKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [subtaskBusyId, setSubtaskBusyId] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [affirmationIdx, setAffirmationIdx] = useState(0);
  const [goalIdx, setGoalIdx] = useState(0);
  const endAtRef = useRef<number | null>(null);
  const wasRunningBeforeEditRef = useRef(false);
  const youtubeIframeRef = useRef<HTMLIFrameElement | null>(null);
  const keepAliveAudioRef = useRef<HTMLAudioElement | null>(null);
  const runningRef = useRef(false);
  const anyYoutubeVideoActiveRef = useRef(false);
  const lastAutoResumeMsRef = useRef(0);
  const silentKeepAliveSrc = useMemo(() => getSilentKeepAliveWavUri(), []);

  // Inline Pause & Edit states (saved directly to Supabase)
  const [editingTaskOpen, setEditingTaskOpen] = useState(false);
  const [editTaskTitle, setEditTaskTitle] = useState('');
  const [editTaskDesc, setEditTaskDesc] = useState('');
  const [editTaskMinutes, setEditTaskMinutes] = useState(10);
  const [editTaskMetricVal, setEditTaskMetricVal] = useState(10);
  const [editTaskMetricLabel, setEditTaskMetricLabel] = useState('minutos');
  const [savingInlineConfig, setSavingInlineConfig] = useState(false);

  const [editingAffOpen, setEditingAffOpen] = useState(false);
  const [editAffWant, setEditAffWant] = useState('');
  const [editAffIdentity, setEditAffIdentity] = useState('');
  const [editAffAction, setEditAffAction] = useState('');
  const [savingInlineAff, setSavingInlineAff] = useState(false);

  // Ativação Corporal: contagem regressiva configurável para troca de exercícios + respiro
  const [exerciseIntervalEnabled, setExerciseIntervalEnabled] = useState(true);
  const [exerciseSubStage, setExerciseSubStage] = useState<'stretch' | 'workout'>('stretch');
  const [exercisePhaseOriginSec, setExercisePhaseOriginSec] = useState(0);
  const [celebratingStep, setCelebratingStep] = useState(false);
  const [celebratingSaverType, setCelebratingSaverType] = useState<SaverType | null>(null);
  const celebrationTimerRef = useRef<number | null>(null);
  const modalSessionTokenRef = useRef(0);
  const [workSecInput, setWorkSecInput] = useState('30');
  const [restSecInput, setRestSecInput] = useState('5');
  const lastExercisePhaseKeyRef = useRef<string>('');
  const wasModalOpenRef = useRef(false);

  // Leitura Ativa: livro atual + bloco de insights/ideias/aprendizados
  const [readingBookTitle, setReadingBookTitle] = useState('');
  const [readingInsightsText, setReadingInsightsText] = useState('');
  const [readingSavedMsg, setReadingSavedMsg] = useState<string | null>(null);
  const [savingReading, setSavingReading] = useState(false);

  // Escrever no Diário (Manhã): sincronizado com o Diário do app para comparar Manhã x Fim do Dia
  const [morningFeeling, setMorningFeeling] = useState('Gratidão');
  const [morningMood, setMorningMood] = useState(8);
  const [morningEnergy, setMorningEnergy] = useState(8);
  const [sleepQuality, setSleepQuality] = useState<'otimo' | 'razoavel' | 'agitado'>('otimo');
  const [sleepNotes, setSleepNotes] = useState('');
  const [somethingBetter, setSomethingBetter] = useState<'sim' | 'em_processo' | 'dificil'>('sim');
  const [badFeelingCalmed, setBadFeelingCalmed] = useState<'sim' | 'parcialmente' | 'nao'>('sim');
  const [thankedForWaking, setThankedForWaking] = useState(true);
  const [restedAndReady, setRestedAndReady] = useState<'disposto' | 'mais_ou_menos' | 'cansado'>('disposto');
  const [morningGratitudeText, setMorningGratitudeText] = useState('');
  const [morningJournalSavedMsg, setMorningJournalSavedMsg] = useState<string | null>(null);
  const [savingMorningJournal, setSavingMorningJournal] = useState(false);

  // Hidrata Leitura Ativa e Diário da Manhã APENAS na transição de abertura do modal (false -> true)
  // para nunca apagar a mensagem verde de confirmação nem sobrescrever rascunhos ao salvar.
  useEffect(() => {
    if (!open) {
      wasModalOpenRef.current = false;
      modalSessionTokenRef.current += 1;
      if (celebrationTimerRef.current) {
        window.clearTimeout(celebrationTimerRef.current);
        celebrationTimerRef.current = null;
      }
      setCelebratingStep(false);
      setCelebratingSaverType(null);
      setExerciseSubStage('stretch');
      setExercisePhaseOriginSec(0);
      setSessionCombo(0);
      return;
    }
    if (wasModalOpenRef.current) return;
    wasModalOpenRef.current = true;
    setReadingBookTitle(todayJournal?.bookTitle || '');
    setReadingInsightsText(todayJournal?.readingInsights || '');
    setReadingSavedMsg(null);

    const mc = todayJournal?.morningCheckIn;
    setMorningFeeling(mc?.dominantFeeling || todayJournal?.dominantFeeling || 'Gratidão');
    setMorningMood(mc?.moodScore ?? todayJournal?.moodScore ?? 8);
    setMorningEnergy(mc?.energyScore ?? todayJournal?.energyScore ?? 8);
    setSleepQuality(mc?.sleepQuality || 'otimo');
    setSleepNotes(mc?.sleepNotes || '');
    setSomethingBetter(mc?.somethingBetter || 'sim');
    setBadFeelingCalmed(mc?.badFeelingCalmed || 'sim');
    setThankedForWaking(mc?.thankedForWaking ?? true);
    setRestedAndReady(mc?.restedAndReady || 'disposto');
    setMorningGratitudeText(mc?.morningNote || todayJournal?.gratitude || '');
    setMorningJournalSavedMsg(null);
  }, [open, todayJournal]);

  const safeStepIndex = activeTasks.length > 0 ? Math.min(stepIndex, activeTasks.length - 1) : 0;
  const currentTask = activeTasks[safeStepIndex];

  useEffect(() => {
    if (open) {
      setStepIndex(0);
      setStepError(null);
      setAffirmationIdx(0);
      setGoalIdx(0);
      setEditingTaskOpen(false);
      setEditingAffOpen(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !currentTask) return;
    const fullMins =
      currentTask.saverType === 'SILENCE'
        ? Math.max(5, Number(currentTask.durationMinutes || 5))
        : Math.max(1, Number(currentTask.durationMinutes || 5));
    const initialSeconds =
      mode === 'six_min' ? currentTask.sixMinDurationSeconds : fullMins * 60;
    setSecondsLeft(initialSeconds);
    endAtRef.current = null;
    lastCueMarkRef.current = null;
    finishSoundPlayedRef.current = null;
    setRunning(false);
    setHasStartedStep(false);
    setAudioOnlyMode(false);
    setStepError(null);
    setEditingTaskOpen(false);
    setEditingAffOpen(false);
  }, [open, safeStepIndex, mode, currentTask?.id]);

  useEffect(() => {
    if (!open || !running) {
      endAtRef.current = null;
      return;
    }
    if (endAtRef.current === null) {
      endAtRef.current = Date.now() + secondsLeft * 1000;
    }
    const syncRemaining = () => {
      if (endAtRef.current === null) return;
      const remaining = Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        setRunning(false);
      }
    };
    const timer = window.setInterval(syncRemaining, 1000);

    let wakeLockCancelled = false;
    let wakeLockSentinel: { release: () => Promise<void> } | null = null;
    const navWake = (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    const requestWakeLock = () => {
      if (!navWake?.request || wakeLockCancelled) return;
      void navWake
        .request('screen')
        .then((s) => {
          if (wakeLockCancelled) {
            void s.release().catch(() => {});
          } else {
            if (wakeLockSentinel && wakeLockSentinel !== s) {
              void wakeLockSentinel.release().catch(() => {});
            }
            wakeLockSentinel = s;
          }
        })
        .catch(() => {});
    };
    requestWakeLock();

    const onVis = () => {
      if (document.visibilityState === 'visible') {
        syncRemaining();
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      wakeLockCancelled = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
      void wakeLockSentinel?.release().catch(() => {});
    };
  }, [open, running, timerResetKey]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingTaskOpen) {
          setEditingTaskOpen(false);
        } else if (editingAffOpen) {
          setEditingAffOpen(false);
        } else {
          onClose();
        }
      }
    };
    const onCloseTopModal = (ev: Event) => {
      ev.preventDefault();
      if (editingTaskOpen) {
        setEditingTaskOpen(false);
        return;
      }
      if (editingAffOpen) {
        setEditingAffOpen(false);
        return;
      }
      onClose();
    };
    const releaseScrollLock = acquireBodyScrollLock();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('ruptura:close-top-modal', onCloseTopModal);
    return () => {
      releaseScrollLock();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('ruptura:close-top-modal', onCloseTopModal);
    };
  }, [open, onClose, editingTaskOpen, editingAffOpen]);

  const isCompleted = currentTask ? completedTaskIds.includes(currentTask.id) : false;
  const totalSeconds = currentTask
    ? mode === 'six_min'
      ? currentTask.sixMinDurationSeconds
      : (currentTask.saverType === 'SILENCE'
          ? Math.max(5, Number(currentTask.durationMinutes || 5))
          : Math.max(1, Number(currentTask.durationMinutes || 5))) * 60
    : 60;
  const elapsedPct = Math.min(100, Math.round(((totalSeconds - secondsLeft) / Math.max(1, totalSeconds)) * 100));

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  // 3-3-3 breathing cycle (9 seconds total) derived deterministically from real elapsed seconds
  const elapsedSeconds = Math.max(0, totalSeconds - secondsLeft);

  // Ativação Corporal: ciclo regressivo determinístico ancorado em exercisePhaseOriginSec (evita salto ao trocar 20/30/45s)
  const parsedWork = Number.parseInt(workSecInput, 10);
  const parsedRest = Number.parseInt(restSecInput, 10);
  const safeWorkSecs = Number.isFinite(parsedWork) ? Math.min(180, Math.max(5, parsedWork)) : 30;
  const safeRestSecs = Number.isFinite(parsedRest) ? Math.min(60, Math.max(0, parsedRest)) : 5;
  const exerciseCycleLen = safeWorkSecs + safeRestSecs;
  const isExerciseFinished = secondsLeft <= 0 && hasStartedStep;
  const phaseElapsed = Math.max(0, elapsedSeconds - exercisePhaseOriginSec);
  const exercisePosInCycle = phaseElapsed % Math.max(1, exerciseCycleLen);
  const exerciseRoundNumber = Math.floor(phaseElapsed / Math.max(1, exerciseCycleLen)) + 1;
  const isExerciseRestPhase = !isExerciseFinished && safeRestSecs > 0 && exercisePosInCycle >= safeWorkSecs;
  const rawPhaseRemaining = isExerciseFinished
    ? 0
    : isExerciseRestPhase
      ? Math.max(0, exerciseCycleLen - exercisePosInCycle)
      : Math.max(0, safeWorkSecs - exercisePosInCycle);
  const exercisePhaseRemaining = isExerciseFinished ? 0 : Math.min(secondsLeft, rawPhaseRemaining);
  const exercisePhaseTotal = isExerciseRestPhase ? safeRestSecs : safeWorkSecs;
  const exercisePhasePct = isExerciseFinished
    ? 100
    : Math.min(
        100,
        Math.round(((exercisePhaseTotal - exercisePhaseRemaining) / Math.max(1, exercisePhaseTotal)) * 100)
      );

  useEffect(() => {
    lastExercisePhaseKeyRef.current = '';
  }, [safeWorkSecs, safeRestSecs]);

  useEffect(() => {
    if (!open || !running || currentTask?.saverType !== 'EXERCISE' || !exerciseIntervalEnabled) {
      lastExercisePhaseKeyRef.current = '';
      return;
    }
    const phaseKey = `${exerciseRoundNumber}:${isExerciseRestPhase ? 'rest' : 'work'}`;
    if (lastExercisePhaseKeyRef.current && lastExercisePhaseKeyRef.current !== phaseKey) {
      playNotificationSound('gota_cristal');
    }
    lastExercisePhaseKeyRef.current = phaseKey;
  }, [open, running, currentTask?.saverType, exerciseIntervalEnabled, exerciseRoundNumber, isExerciseRestPhase]);

  void visionBoard;
  const breathPhaseIndex = elapsedSeconds % 9;
  const breathPhase: 'inhale' | 'hold' | 'exhale' =
    breathPhaseIndex < 3 ? 'inhale' : breathPhaseIndex < 6 ? 'hold' : 'exhale';
  const breathStepInPhase = breathPhaseIndex % 3; // 0, 1, 2
  const breathCountdown = 3 - breathStepInPhase; // 3 -> 2 -> 1

  const breathMeta =
    breathPhase === 'inhale'
      ? {
          title: 'Inspire',
          subtitle: 'Encha os pulmões devagar pelo nariz',
          fillPct: ((breathStepInPhase + 1) / 3) * 100, // 33% -> 67% -> 100%
          orbScale: 0.72 + (breathStepInPhase + 1) * 0.11, // 0.83 -> 0.94 -> 1.05
          glowOpacity: 0.25 + (breathStepInPhase + 1) * 0.15,
        }
      : breathPhase === 'hold'
        ? {
            title: 'Segure',
            subtitle: 'Mantenha o ar com calma e presença',
            fillPct: 100,
            orbScale: 1.05,
            glowOpacity: 0.7,
          }
        : {
            title: 'Expire',
            subtitle: 'Solte o ar devagar relaxando os ombros',
            fillPct: ((2 - breathStepInPhase) / 3) * 100, // 67% -> 33% -> 0%
            orbScale: 1.05 - (breathStepInPhase + 1) * 0.11, // 0.94 -> 0.83 -> 0.72
            glowOpacity: Math.max(0.15, 0.65 - (breathStepInPhase + 1) * 0.16),
          };

  const ringRadius = 54;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - breathMeta.fillPct / 100);

  const activeAffirmations = affirmations.filter((a) => a.active);
  const currentAffirmation =
    activeAffirmations.length > 0
      ? activeAffirmations[affirmationIdx % activeAffirmations.length]
      : null;

  const activeGoals = goals.filter((g) => g.status === 'active');
  const displayGoals = activeGoals.length > 0 ? activeGoals : goals;
  const currentGoal =
    displayGoals.length > 0 ? displayGoals[goalIdx % displayGoals.length] : null;

  function handleTogglePlayPause() {
    const next = !running;
    setRunning(next);

    if (next) {
      let effectiveSeconds = secondsLeft;
      if (secondsLeft <= 0) {
        effectiveSeconds = totalSeconds;
        setSecondsLeft(totalSeconds);
        endAtRef.current = Date.now() + totalSeconds * 1000;
        setTimerResetKey((k) => k + 1);
      }
      setHasStartedStep(true);
      if (currentTask) {
        // Não dispara som ao iniciar vídeo YouTube para nunca sobrepor o áudio do vídeo
        if (!anyYoutubeVideoActive) {
          playGuideTaskSound(currentTask.taskFormat, 'start');
        }
        void syncLiveGuideNotification({
          guideScope,
          taskId: currentTask.id,
          taskTitle: currentTask.title,
          taskFormat: currentTask.taskFormat || 'standard',
          stepIndex: safeStepIndex,
          totalSteps: activeTasks.length,
          secondsLeft: effectiveSeconds,
          totalSeconds,
          running: true,
          isYoutubeAudio: anyYoutubeVideoActive,
          forceSilentUpdate: true,
        });
      }
    } else if (currentTask && hasStartedStep) {
      void syncLiveGuideNotification({
        guideScope,
        taskId: currentTask.id,
        taskTitle: currentTask.title,
        taskFormat: currentTask.taskFormat || 'standard',
        stepIndex: safeStepIndex,
        totalSteps: activeTasks.length,
        secondsLeft,
        totalSeconds,
        running: false,
        isYoutubeAudio: anyYoutubeVideoActive,
        forceSilentUpdate: true,
      });
    }
  }

  function handleResetTimer() {
    setSecondsLeft(totalSeconds);
    setRunning(false);
    setHasStartedStep(false);
    endAtRef.current = null;
    lastCueMarkRef.current = null;
    finishSoundPlayedRef.current = null;
    setTimerResetKey((k) => k + 1);
  }

  const displayTaskTitle =
    currentTask?.saverType === 'SILENCE' &&
    /sil[êe]ncio/i.test(currentTask.title)
      ? 'Meditação Matinal'
      : currentTask?.title || '';

  const effectiveIntroTotal =
    totalSeconds <= 35 ? BREATHING_CYCLE_SECONDS : BREATHING_INTRO_TOTAL_SECONDS;
  const effectiveIntroCycles = Math.max(1, Math.round(effectiveIntroTotal / BREATHING_CYCLE_SECONDS));
  const breathCycleNumber = Math.min(
    effectiveIntroCycles,
    Math.floor(elapsedSeconds / BREATHING_CYCLE_SECONDS) + 1
  );
  const isCustomYoutubeTask = Boolean(
    currentTask?.taskFormat === 'video_youtube' && currentTask?.youtubeVideoId
  );
  const meditationVideoActive =
    !isCustomYoutubeTask &&
    currentTask?.saverType === 'SILENCE' &&
    hasStartedStep &&
    elapsedSeconds >= effectiveIntroTotal;
  const anyYoutubeVideoActive = isCustomYoutubeTask || meditationVideoActive;
  runningRef.current = open && running;
  anyYoutubeVideoActiveRef.current = anyYoutubeVideoActive;

  // Informa o App.tsx se um Guia está ativamente em Play (para suprimir lembretes de outras tarefas)
  useEffect(() => {
    const activelyPlaying = open && running;
    onPlayingChange?.(activelyPlaying);
    return () => {
      onPlayingChange?.(false);
    };
  }, [open, running, onPlayingChange]);

  // Mantém áudio silencioso em loop ativo APENAS durante etapas com vídeo/áudio YouTube em Play
  // (mantém MediaSession viva em 2º plano sem nunca pausar Spotify/música externa em etapas sem vídeo)
  useEffect(() => {
    const audioEl = keepAliveAudioRef.current;
    if (!audioEl || !silentKeepAliveSrc) return;
    if (open && running && anyYoutubeVideoActive) {
      audioEl.volume = 0.01;
      void audioEl.play().catch(() => {});
    } else {
      try {
        audioEl.pause();
      } catch {
        // noop
      }
    }
  }, [open, running, anyYoutubeVideoActive, silentKeepAliveSrc]);

  const sendYoutubeListeningHandshake = () => {
    try {
      youtubeIframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }),
        '*'
      );
    } catch {
      // ignore cross-origin postMessage errors
    }
  };

  const sendYoutubePlayCommand = () => {
    try {
      youtubeIframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
        '*'
      );
    } catch {
      // ignore cross-origin postMessage errors
    }
  };

  // Sincroniza Play/Pause do cronômetro com o player do YouTube via postMessage (enablejsapi=1)
  useEffect(() => {
    if (!anyYoutubeVideoActive) return;
    const iframe = youtubeIframeRef.current;
    if (!iframe?.contentWindow) return;
    sendYoutubeListeningHandshake();
    let handshakeTid: number | null = null;
    if (running) {
      handshakeTid = window.setTimeout(sendYoutubeListeningHandshake, 800);
    }
    try {
      iframe.contentWindow.postMessage(
        JSON.stringify({
          event: 'command',
          func: running ? 'playVideo' : 'pauseVideo',
          args: [],
        }),
        '*'
      );
    } catch {
      // ignore cross-origin postMessage errors
    }
    return () => {
      if (handshakeTid !== null) window.clearTimeout(handshakeTid);
    };
  }, [anyYoutubeVideoActive, running]);

  // Escuta eventos do YouTube IFrame API + minimização do app / Android MainActivity para impedir pausa em 2º plano
  useEffect(() => {
    if (!open || !anyYoutubeVideoActive || !running) return;
    const timers: number[] = [];
    const scheduleStaggeredResume = () => {
      const now = Date.now();
      if (now - lastAutoResumeMsRef.current < 120) return;
      lastAutoResumeMsRef.current = now;
      void keepAliveAudioRef.current?.play().catch(() => {});
      sendYoutubePlayCommand();
      for (const delay of [160, 520, 1150, 2500]) {
        const tid = window.setTimeout(() => {
          if (runningRef.current && anyYoutubeVideoActiveRef.current) {
            void keepAliveAudioRef.current?.play().catch(() => {});
            sendYoutubePlayCommand();
          }
        }, delay);
        timers.push(tid);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        setAudioOnlyMode(true);
        scheduleStaggeredResume();
      }
    };

    const onForceResumeMedia = () => {
      if (runningRef.current && anyYoutubeVideoActiveRef.current) {
        setAudioOnlyMode(true);
        scheduleStaggeredResume();
      }
    };

    const onYoutubeMessage = (ev: MessageEvent) => {
      if (typeof ev.origin !== 'string' || !ev.origin.includes('youtube')) return;
      if (!runningRef.current || !anyYoutubeVideoActiveRef.current) return;
      try {
        const data = typeof ev.data === 'string' ? JSON.parse(ev.data) : ev.data;
        const playerState =
          data?.event === 'onStateChange'
            ? data?.info
            : data?.event === 'infoDelivery'
              ? data?.info?.playerState
              : undefined;
        // playerState === 2 (PAUSED) disparado automaticamente pelo YouTube ao minimizar -> retoma imediatamente
        if (playerState === 2) {
          scheduleStaggeredResume();
        } else if (data?.event === 'onError') {
          reportClientTelemetry({
            level: 'ERROR',
            source: 'guide.youtube_player',
            message: `YouTube player onError (code=${String(data?.info ?? 'unknown')})`,
            meta: {
              taskId: currentTask?.id,
              youtubeVideoId: currentTask?.youtubeVideoId || MEDITATION_VIDEO_ID,
            },
          });
        }
      } catch {
        // ignore non-JSON messages
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('ruptura:force-resume-media', onForceResumeMedia);
    window.addEventListener('message', onYoutubeMessage);
    return () => {
      for (const tid of timers) window.clearTimeout(tid);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('ruptura:force-resume-media', onForceResumeMedia);
      window.removeEventListener('message', onYoutubeMessage);
    };
  }, [open, anyYoutubeVideoActive, running]);

  // Avisos sonoros pontuais (5m..1m a cada minuto + 30s/20s/10s + fim 0s) + Notificação fixa prioritária silenciosa + MediaSession
  useEffect(() => {
    if (!open || !currentTask) {
      void clearLiveGuideNotification();
      return;
    }

    const fmt = currentTask.taskFormat || 'standard';
    const finishedNow = secondsLeft === 0 && hasStartedStep;
    const finishKey = `${currentTask.id}:${timerResetKey}`;

    if (running && shouldPlayGuideCountdownCue(secondsLeft, totalSeconds)) {
      const cueKey = `${currentTask.id}:${timerResetKey}:${secondsLeft}`;
      if (lastCueMarkRef.current !== cueKey) {
        lastCueMarkRef.current = cueKey;
        playGuideTaskSound(fmt, 'countdown_cue');
        triggerHaptic('light');
      }
    }

    if (finishedNow && finishSoundPlayedRef.current !== finishKey) {
      finishSoundPlayedRef.current = finishKey;
      playGuideTaskSound(fmt, 'finish');
      triggerHaptic('success');
      void syncLiveGuideNotification({
        guideScope,
        taskId: currentTask.id,
        taskTitle: currentTask.title,
        taskFormat: fmt,
        stepIndex: safeStepIndex,
        totalSteps: activeTasks.length,
        secondsLeft: 0,
        totalSeconds,
        running: false,
        isYoutubeAudio: anyYoutubeVideoActive,
        forceSilentUpdate: true,
      });
    } else {
      // Notificação fixa ativa exclusivamente enquanto o Guia estiver aberto (rodando ou pausado por até 10 min)
      void syncLiveGuideNotification({
        guideScope,
        taskId: currentTask.id,
        taskTitle: currentTask.title,
        taskFormat: fmt,
        stepIndex: safeStepIndex,
        totalSteps: activeTasks.length,
        secondsLeft,
        totalSeconds,
        running,
        isYoutubeAudio: anyYoutubeVideoActive,
      });
    }

    syncGuideMediaSession(
      {
        guideScope,
        taskId: currentTask.id,
        taskTitle: currentTask.title,
        taskFormat: fmt,
        stepIndex: safeStepIndex,
        totalSteps: activeTasks.length,
        secondsLeft,
        totalSeconds,
        running,
        isYoutubeAudio: anyYoutubeVideoActive,
      },
      {
        onPlay: () => {
          setHasStartedStep(true);
          setRunning(true);
        },
        onPause: () => setRunning(false),
        onComplete: () => {
          void finishStepRef.current();
        },
        onSkip: () => {
          setRunning(false);
          if (safeStepIndex < activeTasks.length - 1) {
            setStepIndex(safeStepIndex + 1);
          } else {
            onCloseRef.current();
          }
        },
      }
    );
  }, [
    open,
    currentTask,
    guideScope,
    safeStepIndex,
    activeTasks.length,
    secondsLeft,
    totalSeconds,
    running,
    hasStartedStep,
    timerResetKey,
    anyYoutubeVideoActive,
  ]);

  // Limpa notificação fixa ao desmontar o modal
  useEffect(() => {
    return () => {
      void clearLiveGuideNotification();
    };
  }, []);

  // Escuta botões "Concluir", "Não farei" e "Parar Guia" disparados pela notificação fixa (Android FGS / iOS / SW)
  useEffect(() => {
    if (!open || !currentTask) return;
    const onGuideNotifAction = (ev: Event) => {
      const rawEv = ev as CustomEvent<{ action?: 'complete' | 'skip' | 'stop'; taskId?: string }> & {
        action?: 'complete' | 'skip' | 'stop';
        taskId?: string;
      };
      const detail =
        rawEv.detail?.action
          ? rawEv.detail
          : rawEv.action
            ? { action: rawEv.action, taskId: rawEv.taskId }
            : undefined;
      if (!detail?.action) return;
      if (detail.action === 'stop') {
        setRunning(false);
        void clearLiveGuideNotification();
        onCloseRef.current();
        return;
      }
      if (detail.taskId && detail.taskId !== currentTask.id) return;
      if (detail.action === 'complete') {
        void finishStepRef.current();
      } else if (detail.action === 'skip') {
        setRunning(false);
        if (safeStepIndex < activeTasks.length - 1) {
          setStepIndex(safeStepIndex + 1);
        } else {
          void clearLiveGuideNotification();
          onCloseRef.current();
        }
      }
    };
    window.addEventListener('ruptura:guide-notification-action', onGuideNotifAction);
    return () => window.removeEventListener('ruptura:guide-notification-action', onGuideNotifAction);
  }, [open, currentTask, safeStepIndex, activeTasks.length]);

  async function handleToggleSubtask(subId: string) {
    if (!onUpdateTask || !currentTask || subtaskBusyId) return;
    setSubtaskBusyId(subId);
    setStepError(null);
    try {
      const nextSubs = currentTask.subtasks.map((s) =>
        s.id === subId ? { ...s, done: !s.done } : s
      );
      await onUpdateTask(currentTask.id, { subtasks: nextSubs });
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Erro ao atualizar subtarefa.');
    } finally {
      setSubtaskBusyId(null);
    }
  }

  function openInlineTaskEditor() {
    if (!currentTask) return;
    wasRunningBeforeEditRef.current = running;
    setRunning(false);
    setEditTaskTitle(currentTask.title);
    setEditTaskDesc(currentTask.description || '');
    setEditTaskMinutes(currentTask.durationMinutes);
    setEditTaskMetricVal(currentTask.targetMetricValue);
    setEditTaskMetricLabel(currentTask.targetMetricLabel || 'minutos');
    setEditingAffOpen(false);
    setEditingTaskOpen(true);
  }

  function closeInlineTaskEditor() {
    setEditingTaskOpen(false);
    if (wasRunningBeforeEditRef.current) setRunning(true);
  }

  async function saveInlineTaskEditor() {
    if (!currentTask || !onUpdateTask || !editTaskTitle.trim()) return;
    setSavingInlineConfig(true);
    setStepError(null);
    try {
      const safeMins = Math.min(180, Math.max(1, Math.round(editTaskMinutes || 1)));
      const labelLower = (editTaskMetricLabel || '').trim().toLowerCase();
      const isMinuteMetric = labelLower === 'minutos' || labelLower === 'min' || labelLower === 'minuto';
      const safeMetric = isMinuteMetric
        ? safeMins
        : Math.max(1, Math.round(editTaskMetricVal || 1));
      await onUpdateTask(currentTask.id, {
        title: editTaskTitle.trim().slice(0, 140),
        description: editTaskDesc.trim().slice(0, 1000),
        durationMinutes: safeMins,
        targetMetricValue: safeMetric,
        targetMetricLabel: (editTaskMetricLabel.trim() || 'minutos').slice(0, 40),
      });
      if (mode === 'full' && safeMins !== currentTask.durationMinutes) {
        const nextSecs = safeMins * 60;
        setSecondsLeft(nextSecs);
        endAtRef.current = wasRunningBeforeEditRef.current ? Date.now() + nextSecs * 1000 : null;
      }
      setEditingTaskOpen(false);
      if (wasRunningBeforeEditRef.current) setRunning(true);
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Erro ao salvar configuração da etapa.');
    } finally {
      setSavingInlineConfig(false);
    }
  }

  async function saveReadingNotes(): Promise<boolean> {
    if (!onSaveJournal) return true;
    setSavingReading(true);
    setReadingSavedMsg(null);
    try {
      await onSaveJournal({
        date: getLocalIsoDate(),
        bookTitle: readingBookTitle.trim().slice(0, 180),
        readingInsights: readingInsightsText.trim().slice(0, 6000),
      });
      setReadingSavedMsg('Livro e insights salvos e sincronizados com seu Diário!');
      return true;
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Erro ao salvar anotações de leitura.');
      return false;
    } finally {
      setSavingReading(false);
    }
  }

  async function saveMorningJournalCheckIn(): Promise<boolean> {
    if (!onSaveJournal) return true;
    setSavingMorningJournal(true);
    setMorningJournalSavedMsg(null);
    try {
      const checkIn: MorningJournalCheckIn = {
        dominantFeeling: morningFeeling.trim().slice(0, 80) || 'Gratidão',
        moodScore: Math.min(10, Math.max(1, Math.round(morningMood))),
        energyScore: Math.min(10, Math.max(1, Math.round(morningEnergy))),
        sleepQuality,
        sleepNotes: sleepNotes.trim().slice(0, 1000),
        somethingBetter,
        badFeelingCalmed,
        thankedForWaking,
        restedAndReady,
        morningNote: morningGratitudeText.trim().slice(0, 3000),
        completedAt: new Date().toISOString(),
        eveningCompleted: todayJournal?.morningCheckIn?.eveningCompleted ?? false,
      };
      const eveningAlreadyDone = hasCompletedEveningJournal(todayJournal);
      await onSaveJournal({
        date: getLocalIsoDate(),
        gratitude: morningGratitudeText.trim() || todayJournal?.gratitude || '',
        dominantFeeling: eveningAlreadyDone ? todayJournal?.dominantFeeling : checkIn.dominantFeeling,
        moodScore: eveningAlreadyDone ? todayJournal?.moodScore : checkIn.moodScore,
        energyScore: eveningAlreadyDone ? todayJournal?.energyScore : checkIn.energyScore,
        morningCheckIn: checkIn,
      });
      setMorningJournalSavedMsg('Check-in da manhã salvo no seu Diário! À noite você poderá comparar como começou e como finalizou.');
      return true;
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Erro ao salvar diário da manhã.');
      return false;
    } finally {
      setSavingMorningJournal(false);
    }
  }

  function openInlineAffEditor() {
    wasRunningBeforeEditRef.current = running;
    setRunning(false);
    setEditAffWant(currentAffirmation?.whatIWant || '');
    setEditAffIdentity(currentAffirmation?.whoICommitToBe || '');
    setEditAffAction(currentAffirmation?.whatICommitToDo || '');
    setEditingTaskOpen(false);
    setEditingAffOpen(true);
  }

  function closeInlineAffEditor() {
    setEditingAffOpen(false);
    if (wasRunningBeforeEditRef.current) setRunning(true);
  }

  async function saveInlineAffEditor() {
    if (!editAffWant.trim()) return;
    setSavingInlineAff(true);
    setStepError(null);
    try {
      if (currentAffirmation && onUpdateAffirmation) {
        await onUpdateAffirmation(currentAffirmation.id, {
          whatIWant: editAffWant.trim(),
          whoICommitToBe: editAffIdentity.trim(),
          whatICommitToDo: editAffAction.trim(),
        });
      } else if (onCreateAffirmation) {
        await onCreateAffirmation({
          lifeArea: 'MENTALIDADE',
          whatIWant: editAffWant.trim(),
          whyIWantIt: 'Para evoluir todos os dias com clareza',
          whoICommitToBe: editAffIdentity.trim() || 'Uma pessoa disciplinada e presente',
          whatICommitToDo: editAffAction.trim() || 'Executar minha rotina matinal com foco',
        });
      }
      setEditingAffOpen(false);
      if (wasRunningBeforeEditRef.current) setRunning(true);
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Erro ao salvar afirmação.');
    } finally {
      setSavingInlineAff(false);
    }
  }

  async function handleFinishCurrentStep() {
    if (!currentTask || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setStepError(null);
    try {
      // Salva automaticamente anotações da Leitura Ativa ou Diário da Manhã antes de concluir a etapa.
      // Se o salvamento falhar, interrompe antes de avançar/fechar para nunca perder o texto digitado.
      if (currentTask.saverType === 'READING' && (readingBookTitle.trim() || readingInsightsText.trim())) {
        const saved = await saveReadingNotes();
        if (!saved) return;
      } else if (
        currentTask.saverType === 'SCRIBING' &&
        (morningGratitudeText.trim() || sleepNotes.trim() || morningJournalSavedMsg)
      ) {
        const saved = await saveMorningJournalCheckIn();
        if (!saved) return;
      }
      const focusedMins = Math.max(1, Math.round((totalSeconds - secondsLeft) / 60) || 1);
      if (!isCompleted) {
        playGuideTaskSound(currentTask.taskFormat, 'complete');
        await onCompleteTask(currentTask.id, focusedMins);
        setSessionCombo((c) => {
          const next = c + 1;
          triggerHaptic(next >= 2 ? 'combo' : 'success');
          return next;
        });
        // Avatar comemora no topo com balão específico da etapa concluída antes de avançar (cancelável no fechamento/unmount)
        const sessionToken = modalSessionTokenRef.current;
        setCelebratingSaverType(currentTask.saverType);
        setCelebratingStep(true);
        await new Promise<void>((resolve) => {
          if (celebrationTimerRef.current) window.clearTimeout(celebrationTimerRef.current);
          celebrationTimerRef.current = window.setTimeout(() => {
            celebrationTimerRef.current = null;
            resolve();
          }, 1450);
        });
        if (modalSessionTokenRef.current !== sessionToken) return;
        setCelebratingStep(false);
        setCelebratingSaverType(null);
      } else {
        triggerHaptic('light');
      }
      setEditingTaskOpen(false);
      setEditingAffOpen(false);
      setExerciseSubStage('stretch');
      setExercisePhaseOriginSec(0);
      if (safeStepIndex < activeTasks.length - 1) {
        setStepIndex(safeStepIndex + 1);
      } else {
        onClose();
      }
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Erro ao concluir etapa. Tente novamente.');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }
  finishStepRef.current = handleFinishCurrentStep;

  if (!open || !currentTask) return null;

  const completedStepsCount = activeTasks.filter((t) => completedTaskIds.includes(t.id)).length;
  const overallProgressPct = Math.round(
    (completedStepsCount / Math.max(1, activeTasks.length)) * 100
  );

  // Cenário temático próprio 100% opaco por etapa SAVERS (imersão total sem vazar a página inicial)
  const stageBackdropBySaver: Record<SaverType, { topGlow: string; bottomGlow: string }> = {
    SILENCE: {
      topGlow: 'rgba(99, 102, 241, 0.28)',
      bottomGlow: 'rgba(56, 189, 248, 0.14)',
    },
    AFFIRMATIONS: {
      topGlow: 'rgba(245, 158, 11, 0.28)',
      bottomGlow: 'rgba(249, 115, 22, 0.14)',
    },
    VISUALIZATION: {
      topGlow: 'rgba(168, 85, 247, 0.28)',
      bottomGlow: 'rgba(236, 72, 153, 0.14)',
    },
    EXERCISE: {
      topGlow: 'rgba(16, 185, 129, 0.28)',
      bottomGlow: 'rgba(34, 197, 94, 0.14)',
    },
    READING: {
      topGlow: 'rgba(59, 130, 246, 0.28)',
      bottomGlow: 'rgba(14, 165, 233, 0.14)',
    },
    SCRIBING: {
      topGlow: 'rgba(234, 179, 8, 0.26)',
      bottomGlow: 'rgba(245, 158, 11, 0.14)',
    },
    CUSTOM: {
      topGlow: 'color-mix(in srgb, var(--accent) 28%, transparent)',
      bottomGlow: 'color-mix(in srgb, var(--accent) 12%, transparent)',
    },
  };
  const stageGlow = stageBackdropBySaver[currentTask.saverType] ?? stageBackdropBySaver.CUSTOM;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Modo Guiado do Protocolo de Ativação"
      className="fixed inset-0 z-[120] flex h-dvh w-screen flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-canvas, #0b0e16)',
        backgroundImage: `radial-gradient(ellipse 85% 45% at 50% 0%, ${stageGlow.topGlow} 0%, transparent 70%), radial-gradient(ellipse 75% 40% at 50% 100%, ${stageGlow.bottomGlow} 0%, transparent 72%)`,
      }}
    >
      {/* Keep-alive silencioso para manter MediaSession ativa no Android/iOS com app minimizado ou tela desligada */}
      {silentKeepAliveSrc && (
        <audio
          ref={keepAliveAudioRef}
          src={silentKeepAliveSrc}
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
          className="hidden"
        />
      )}
      {/* TOP GAME HUD FIXO (Seguro contra safe-area + Barra de Progresso Segmentada) */}
      <header
        className="relative z-20 shrink-0 border-b px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur-xl sm:px-6"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'color-mix(in srgb, var(--bg-canvas, #0b0e16) 82%, transparent)',
        }}
      >
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
              <div className="flex min-w-0 items-center gap-2">
                <span className="font-mono-tabular truncate tracking-wider text-accent uppercase">
                  Etapa {safeStepIndex + 1}/{activeTasks.length}
                </span>
                {onChangeMode ? (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      void onChangeMode(mode === 'six_min' ? 'full' : 'six_min');
                    }}
                    title="Alternar entre Ritual Completo (5 min meditação) e Express 6 min (1 min)"
                    className="rounded-full border border-accent-glow bg-accent-soft px-2 py-0.5 text-[10px] font-extrabold text-accent transition hover:opacity-90"
                  >
                    {mode === 'six_min' ? '⚡ Express 6m · Trocar p/ Completo' : 'Ritual Completo'}
                  </button>
                ) : (
                  <span className="font-mono-tabular truncate text-[10px] opacity-75">
                    {mode === 'six_min' ? 'Express 6 min' : 'Ritual Completo'}
                  </span>
                )}
              </div>
              <span className="font-mono-tabular shrink-0 opacity-80">
                {completedStepsCount}/{activeTasks.length} ({overallProgressPct}%)
              </span>
            </div>
            {/* Barra de Progresso por Etapa */}
            <div className="mt-2 flex items-center gap-1.5" aria-label="Progresso das etapas">
              {activeTasks.map((t, idx) => {
                const done = completedTaskIds.includes(t.id);
                const isCurrent = idx === safeStepIndex;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setStepIndex(idx);
                      setExerciseSubStage('stretch');
                      setExercisePhaseOriginSec(0);
                    }}
                    title={`${SAVER_LABELS[t.saverType].letter} — ${t.title}`}
                    className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/12 transition hover:bg-white/25"
                  >
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: done ? '100%' : isCurrent ? `${Math.max(18, elapsedPct)}%` : '0%',
                        backgroundColor: done ? '#34d399' : 'var(--accent)',
                      }}
                    />
                  </button>
                );
              })}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modo guiado"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 opacity-85 transition hover:bg-white/10 hover:opacity-100 active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* CORPO IMERSIVO COMPACTO CENTRALIZADO (Cabe na tela sem precisar ficar rolando) */}
      <div className="relative z-10 flex-1 overflow-y-auto px-3.5 pt-2 pb-4 sm:px-6 sm:pt-3">
        <div className="mx-auto w-full max-w-3xl space-y-2.5">
          {/* Palco do Avatar no Topo: Animações em Looping por Etapa + Balão de Vitória + Quadro dos Sonhos */}
          <MorningAvatarStage
            avatar={userAvatar}
            saverType={currentTask.saverType}
            running={running}
            celebratingStep={celebratingStep}
            celebratingSaverType={celebratingSaverType}
            exerciseSubStage={exerciseSubStage}
            elapsedSeconds={elapsedSeconds}
            visionItems={visionBoard?.items ?? []}
            firstName={userFirstName}
          />

          {/* Título + Cronômetro integrados — Modo Foco Limpo centralizado durante o Play */}
          <div
            className={`surface-card rounded-2xl border transition-all ${
              running
                ? 'flex flex-col items-center justify-center gap-1 px-4 py-3 text-center'
                : 'flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 sm:px-4'
            }`}
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div
              className={`flex min-w-0 items-center ${
                running ? 'flex-col gap-1 text-center' : 'gap-3'
              }`}
            >
              <div
                className={`font-mono-tabular font-extrabold tracking-tight text-accent transition-all ${
                  running ? 'text-4xl sm:text-5xl' : 'text-2xl sm:text-3xl'
                }`}
              >
                {mins}:{secs}
              </div>
              <div className="min-w-0">
                <h2 className="font-display truncate text-sm font-extrabold sm:text-base">
                  {guideScope === 'daily' ? '📋 ' : ''}
                  {SAVER_LABELS[currentTask.saverType].letter} — {displayTaskTitle}
                </h2>
                {!running && currentTask.description && (
                  <p className="mt-0.5 line-clamp-2 text-[11px] opacity-70">
                    {currentTask.description}
                  </p>
                )}
                {stepError && (
                  <p className="text-[11px] font-semibold text-rose-400">{stepError}</p>
                )}
              </div>
            </div>
            {!running && (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={handleResetTimer}
                  aria-label="Reiniciar cronômetro"
                  title="Reiniciar cronômetro"
                  className="flex h-[38px] w-[38px] items-center justify-center rounded-xl border transition hover:bg-white/5"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                {sessionCombo >= 2 && (
                  <span className="inline-flex items-center gap-1 rounded-xl border border-amber-400/50 bg-amber-500/15 px-2 py-1 text-[10px] font-black text-amber-300">
                    🔥 x{Math.min(2, 1 + (sessionCombo - 1) * 0.25).toFixed(2).replace(/\.00$/, '')}
                  </span>
                )}
                {onUpdateTask && (
                  <button
                    type="button"
                    onClick={openInlineTaskEditor}
                    title="Configurar esta etapa (salva no Supabase)"
                    className="flex h-[38px] items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition hover:border-[var(--accent)] hover:bg-white/5"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5 text-accent" />
                    <span className="hidden sm:inline">Ajustar</span>
                  </button>
                )}
              </div>
            )}
          </div>

        {/* Inline Task Configuration Drawer (Auto-pauses timer, saves to Supabase, resumes) */}
        {editingTaskOpen && (
          <div
            className="surface-card mt-4 space-y-3 rounded-2xl border border-accent-glow p-4"
            style={{ backgroundColor: 'var(--bg-surface)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold tracking-wider text-accent uppercase">
                ⏸ Cronômetro pausado · Configurar esta etapa
              </p>
              <button
                type="button"
                onClick={closeInlineTaskEditor}
                className="rounded-lg border p-1 opacity-75 hover:opacity-100"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <input
                type="text"
                value={editTaskTitle}
                onChange={(e) => setEditTaskTitle(e.target.value)}
                placeholder="Título da etapa"
                className="rounded-xl border bg-transparent px-3 py-2 text-xs outline-none focus:border-[var(--accent)] sm:col-span-2"
                style={{ borderColor: 'var(--border-strong)' }}
              />
              <label className="space-y-1 text-[11px]">
                <span className="opacity-75">Duração (minutos)</span>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={editTaskMinutes}
                  onChange={(e) => {
                    const nextMins = Number(e.target.value);
                    setEditTaskMinutes(nextMins);
                    const lbl = (editTaskMetricLabel || '').trim().toLowerCase();
                    if (lbl === 'minutos' || lbl === 'min' || lbl === 'minuto') {
                      setEditTaskMetricVal(nextMins);
                    }
                  }}
                  className="w-full rounded-xl border bg-transparent px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 text-[11px]">
                  <span className="opacity-75">Meta</span>
                  <input
                    type="number"
                    min={1}
                    value={editTaskMetricVal}
                    onChange={(e) => setEditTaskMetricVal(Number(e.target.value))}
                    className="w-full rounded-xl border bg-transparent px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                    style={{ borderColor: 'var(--border-strong)' }}
                  />
                </label>
                <label className="space-y-1 text-[11px]">
                  <span className="opacity-75">Unidade</span>
                  <input
                    type="text"
                    value={editTaskMetricLabel}
                    onChange={(e) => setEditTaskMetricLabel(e.target.value)}
                    placeholder="min / págs"
                    className="w-full rounded-xl border bg-transparent px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                    style={{ borderColor: 'var(--border-strong)' }}
                  />
                </label>
              </div>
              <textarea
                rows={2}
                value={editTaskDesc}
                onChange={(e) => setEditTaskDesc(e.target.value)}
                placeholder="Instrução / descrição da prática"
                className="rounded-xl border bg-transparent px-3 py-2 text-xs outline-none focus:border-[var(--accent)] sm:col-span-2"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeInlineTaskEditor}
                className="rounded-xl border px-3 py-1.5 text-xs font-semibold hover:bg-white/5"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Cancelar e Retomar
              </button>
              <button
                type="button"
                disabled={savingInlineConfig}
                onClick={() => void saveInlineTaskEditor()}
                className="accent-glow-btn rounded-xl px-4 py-1.5 text-xs font-bold disabled:opacity-50"
              >
                {savingInlineConfig ? 'Salvando...' : 'Salvar e Retomar'}
              </button>
            </div>
          </div>
        )}

        {/* Dynamic Interactive Pillar Guidance (Compacto e encaixado sem rolagem) */}
        <div className="space-y-3">
          {/* 0. TAREFA PERSONALIZADA COM VÍDEO DO YOUTUBE BLOQUEADO CONTRA CLIQUES (ex.: Yoga, Treino, Meditação) */}
          {isCustomYoutubeTask && currentTask.youtubeVideoId && (
            <div
              className="surface-card relative overflow-hidden rounded-3xl border p-4 sm:p-5"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              {!running && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold tracking-wider text-accent uppercase">
                    Vídeo Guiado Sincronizado
                  </p>
                  <span className="rounded-full border border-accent-glow bg-accent-soft px-2.5 py-0.5 text-[10px] font-bold text-accent">
                    Cliques bloqueados · Controle pelo Play
                  </span>
                </div>
              )}
              <div className="flex flex-col items-center space-y-2 text-center">
                <div
                  className={`relative mx-auto w-full max-w-md overflow-hidden rounded-2xl border bg-black shadow-2xl transition-all ${
                    audioOnlyMode ? 'h-16' : 'aspect-video'
                  }`}
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <iframe
                    ref={youtubeIframeRef}
                    title={`${displayTaskTitle} — Vídeo Guiado`}
                    src={`https://www.youtube.com/embed/${currentTask.youtubeVideoId}?autoplay=0&controls=0&disablekb=1&fs=0&enablejsapi=1&rel=0&modestbranding=1&playsinline=1${
                      typeof window !== 'undefined'
                        ? `&origin=${encodeURIComponent(window.location.origin)}`
                        : ''
                    }`}
                    onLoad={() => {
                      try {
                        youtubeIframeRef.current?.contentWindow?.postMessage(
                          JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }),
                          '*'
                        );
                        if (runningRef.current) {
                          youtubeIframeRef.current?.contentWindow?.postMessage(
                            JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
                            '*'
                          );
                        }
                      } catch {
                        // noop
                      }
                    }}
                    className={`h-full w-full border-0 ${audioOnlyMode ? 'opacity-0 pointer-events-none' : ''}`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  />
                  {audioOnlyMode && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center gap-2.5 bg-slate-950/95 px-4 text-xs font-bold text-accent">
                      <Headphones className="h-4 w-4 animate-pulse" />
                      <span>Modo Somente Áudio ativo · Economia de bateria</span>
                    </div>
                  )}
                  {/* Camada transparente que bloqueia cliques, pausa manual ou saída para o YouTube */}
                  <div
                    className="absolute inset-0 z-10 select-none bg-transparent"
                    aria-hidden="true"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAudioOnlyMode((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                      audioOnlyMode
                        ? 'border-accent-glow bg-accent-soft text-accent'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                    style={!audioOnlyMode ? { borderColor: 'var(--border-subtle)' } : undefined}
                  >
                    <Headphones className="h-3.5 w-3.5" />
                    {audioOnlyMode ? 'Mostrar vídeo' : 'Modo Somente Áudio (Economia de bateria)'}
                  </button>
                </div>
                {!running && (
                  <p className="text-xs opacity-75">
                    Aperte <strong>Play</strong> abaixo para iniciar o áudio/vídeo e o cronômetro juntos.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* 1. SILENCE -> MEDITAÇÃO MATINAL (Direto na Prévia da Respiração 3-3-3 -> Vídeo YouTube automático) */}
          {!isCustomYoutubeTask && currentTask.saverType === 'SILENCE' && (
            <div
              className="surface-card relative overflow-hidden rounded-3xl border p-4 sm:p-5"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent">
                    <Wind className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-semibold tracking-wider text-accent uppercase">
                      Meditação Matinal Guiada
                    </p>
                    <p className="text-[11px] opacity-70">
                      {!hasStartedStep
                        ? `Respiração 3·3·3 (${effectiveIntroCycles} ${effectiveIntroCycles === 1 ? 'ciclo' : 'ciclos'}) → Vídeo Guiado`
                        : meditationVideoActive
                          ? 'Respiração concluída · Vídeo em reprodução'
                          : `Ciclo ${breathCycleNumber} de ${effectiveIntroCycles} · Ritmo 3 · 3 · 3s`}
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-accent-glow bg-accent-soft px-3 py-1 font-mono-tabular text-[11px] font-semibold text-accent">
                  {!hasStartedStep
                    ? 'Pronto para iniciar'
                    : meditationVideoActive
                      ? running
                        ? 'Vídeo Ativo'
                        : 'Pausado'
                      : running
                        ? `Ciclo ${breathCycleNumber}/${effectiveIntroCycles}`
                        : 'Pausado'}
                </span>
              </div>

              {meditationVideoActive ? (
                /* Após os ciclos de respiração: vídeo do YouTube inicia automaticamente (com suporte a Modo Som em 2º plano) */
                <div className="mt-3 flex flex-col items-center space-y-2 text-center">
                  <div
                    className={`relative mx-auto w-full max-w-sm overflow-hidden rounded-2xl border bg-black shadow-2xl transition-all ${
                      audioOnlyMode ? 'h-16' : 'aspect-video'
                    }`}
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    <iframe
                      ref={youtubeIframeRef}
                      title="Meditação Matinal — Vídeo Guiado"
                      src={`https://www.youtube.com/embed/${MEDITATION_VIDEO_ID}?autoplay=1&controls=0&disablekb=1&fs=0&enablejsapi=1&rel=0&modestbranding=1&playsinline=1${
                        typeof window !== 'undefined'
                          ? `&origin=${encodeURIComponent(window.location.origin)}`
                          : ''
                      }`}
                      onLoad={() => {
                        try {
                          youtubeIframeRef.current?.contentWindow?.postMessage(
                            JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }),
                            '*'
                          );
                          if (runningRef.current) {
                            youtubeIframeRef.current?.contentWindow?.postMessage(
                              JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
                              '*'
                            );
                          }
                        } catch {
                          // noop
                        }
                      }}
                      className={`h-full w-full border-0 ${audioOnlyMode ? 'pointer-events-none opacity-0' : ''}`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    />
                    {audioOnlyMode && (
                      <div className="absolute inset-0 z-20 flex items-center justify-center gap-2 bg-slate-950/95 px-3 text-xs font-bold text-accent">
                        <Headphones className="h-4 w-4 animate-pulse" />
                        <span>Modo Somente Áudio ativo · Economia de bateria</span>
                      </div>
                    )}
                    <div
                      className="absolute inset-0 z-10 select-none bg-transparent"
                      aria-hidden="true"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setAudioOnlyMode((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                      audioOnlyMode
                        ? 'border-accent-glow bg-accent-soft text-accent'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                    style={!audioOnlyMode ? { borderColor: 'var(--border-subtle)' } : undefined}
                  >
                    <Headphones className="h-3.5 w-3.5" />
                    {audioOnlyMode ? 'Mostrar vídeo' : 'Modo Somente Áudio (Economia de bateria)'}
                  </button>
                  {!running && (
                    <p className="text-xs leading-relaxed opacity-80">
                      Feche os olhos ou acompanhe com serenidade enquanto o cronômetro segue rodando.
                    </p>
                  )}
                </div>
              ) : (
                /* Prévia direta da Respiração Guiada (3s Inspire, 3s Pausa, 3s Expire) antes do vídeo */
                <div className="mt-3 space-y-3">
                  <div className="flex flex-col items-center justify-center gap-4 sm:flex-row sm:gap-7">
                    <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
                      {/* Ambient radial aura */}
                      <div
                        className="pointer-events-none absolute inset-1 rounded-full blur-xl transition-all duration-700 ease-in-out"
                        style={{
                          backgroundColor: 'var(--accent)',
                          opacity: running ? breathMeta.glowOpacity * 0.45 : 0.14,
                          transform: `scale(${running ? breathMeta.orbScale : 0.9})`,
                        }}
                      />

                      {/* SVG Progress Ring */}
                      <svg
                        viewBox="0 0 128 128"
                        className="absolute inset-0 h-full w-full -rotate-90"
                        aria-hidden="true"
                      >
                        <circle
                          cx="64"
                          cy="64"
                          r={ringRadius}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="6"
                          className="opacity-15"
                        />
                        <circle
                          cx="64"
                          cy="64"
                          r={ringRadius}
                          fill="none"
                          stroke="var(--accent)"
                          strokeWidth="6"
                          strokeLinecap="round"
                          strokeDasharray={ringCircumference}
                          strokeDashoffset={ringDashOffset}
                          className="transition-all duration-700 ease-in-out"
                        />
                      </svg>

                      {/* Inner Breathing Orb */}
                      <div
                        className="relative flex h-24 w-24 flex-col items-center justify-center rounded-full border-2 shadow-lg transition-all duration-700 ease-in-out"
                        style={{
                          borderColor: 'var(--accent)',
                          background:
                            'radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--accent) 42%, transparent), color-mix(in srgb, var(--accent) 12%, var(--bg-surface)))',
                          transform: `scale(${running ? breathMeta.orbScale : 0.92})`,
                        }}
                      >
                        <span className="font-mono-tabular text-3xl font-bold leading-none text-accent">
                          {breathCountdown}
                        </span>
                        <span className="mt-1 text-[10px] font-bold tracking-widest uppercase">
                          {breathMeta.title}
                        </span>
                      </div>
                    </div>

                    {/* Live Phase Cue + 3-Step Pill Tracker */}
                    <div className="flex-1 space-y-3 text-center sm:text-left">
                      <div>
                        <p className="text-[11px] font-bold tracking-wider text-accent uppercase">
                          Respiração {breathCycleNumber} de {BREATHING_INTRO_CYCLES} · Vídeo inicia em{' '}
                          {Math.max(1, BREATHING_INTRO_TOTAL_SECONDS - elapsedSeconds)}s
                        </p>
                        <p className="font-display mt-0.5 text-xl font-semibold sm:text-2xl">
                          {breathMeta.title}{' '}
                          <span className="font-mono-tabular text-accent">({breathCountdown}s)</span>
                        </p>
                        <p className="mt-1 text-xs leading-relaxed opacity-80 sm:text-sm">
                          {breathMeta.subtitle}
                        </p>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'inhale', label: 'Inspire', hint: '3 seg' },
                            { id: 'hold', label: 'Pausa', hint: '3 seg' },
                            { id: 'exhale', label: 'Expire', hint: '3 seg' },
                          ] as const
                        ).map((phase) => {
                          const active = breathPhase === phase.id;
                          return (
                            <div
                              key={phase.id}
                              className={`rounded-xl border px-2 py-2 text-center transition-all duration-300 ${
                                active
                                  ? 'border-accent-glow bg-accent-soft text-accent shadow-sm'
                                  : 'opacity-55'
                              }`}
                              style={!active ? { borderColor: 'var(--border-subtle)' } : undefined}
                            >
                              <p className="text-xs font-semibold">{phase.label}</p>
                              <p className="text-[10px] opacity-80">{phase.hint}</p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. AFFIRMATIONS — Dynamic Reading Card */}
          {currentTask.saverType === 'AFFIRMATIONS' && (
            <div
              className="surface-card space-y-3 rounded-3xl border p-5"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-accent uppercase">
                  <Sparkles className="h-4 w-4" />
                  Leia em voz alta com convicção
                </span>
                {activeAffirmations.length > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setAffirmationIdx(
                          (idx) => (idx - 1 + activeAffirmations.length) % activeAffirmations.length
                        )
                      }
                      aria-label="Afirmação anterior"
                      className="rounded-lg border p-1 opacity-75 transition hover:opacity-100"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono-tabular px-1.5 text-[11px] opacity-75">
                      {(affirmationIdx % activeAffirmations.length) + 1}/{activeAffirmations.length}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setAffirmationIdx((idx) => (idx + 1) % activeAffirmations.length)
                      }
                      aria-label="Próxima afirmação"
                      className="rounded-lg border p-1 opacity-75 transition hover:opacity-100"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {currentAffirmation ? (
                <>
                  <blockquote
                    className="rounded-2xl border-l-4 px-4 py-3 text-sm font-semibold leading-relaxed sm:text-base"
                    style={{
                      borderColor: 'var(--accent)',
                      backgroundColor: 'var(--accent-soft)',
                    }}
                  >
                    “{currentAffirmation.whatIWant}”
                  </blockquote>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div
                      className="rounded-xl border p-3"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <p className="text-[10px] font-semibold tracking-wider text-accent uppercase">
                        Quem eu escolho ser
                      </p>
                      <p className="mt-1 text-xs leading-relaxed opacity-90">
                        {currentAffirmation.whoICommitToBe}
                      </p>
                    </div>
                    <div
                      className="rounded-xl border p-3"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <p className="text-[10px] font-semibold tracking-wider text-accent uppercase">
                        Ação imediata hoje
                      </p>
                      <p className="mt-1 text-xs leading-relaxed opacity-90">
                        {currentAffirmation.whatICommitToDo}
                      </p>
                    </div>
                  </div>
                </>
              ) : (
                <p className="rounded-2xl border border-accent-glow bg-accent-soft p-4 text-sm font-medium">
                  “Eu ajo com clareza, disciplina e presença hoje. Cada pequena ação executada constrói minha melhor versão.”
                </p>
              )}

              {/* Pause & Edit Affirmations + Vision Board shortcut */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {(onUpdateAffirmation || onCreateAffirmation) && (
                  <button
                    type="button"
                    onClick={openInlineAffEditor}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:border-[var(--accent)] hover:bg-white/5"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    <Edit3 className="h-3.5 w-3.5 text-accent" />
                    Mudar minhas afirmações
                  </button>
                )}
                {onOpenVisionBoard && (
                  <button
                    type="button"
                    onClick={() => {
                      setRunning(false);
                      onOpenVisionBoard(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-accent-glow bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent transition hover:opacity-90"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    Quadro de Visualizações
                  </button>
                )}
              </div>

              {editingAffOpen && (
                <div
                  className="space-y-2.5 rounded-2xl border border-accent-glow p-3.5"
                  style={{ backgroundColor: 'var(--bg-surface)' }}
                >
                  <p className="text-[11px] font-bold text-accent uppercase">
                    ⏸ Cronômetro pausado · Editar Afirmação (salva no Supabase)
                  </p>
                  <textarea
                    rows={2}
                    value={editAffWant}
                    onChange={(e) => setEditAffWant(e.target.value)}
                    placeholder="O que eu quero afirmar em voz alta..."
                    className="w-full rounded-xl border bg-transparent px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                    style={{ borderColor: 'var(--border-strong)' }}
                  />
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={editAffIdentity}
                      onChange={(e) => setEditAffIdentity(e.target.value)}
                      placeholder="Quem eu escolho ser"
                      className="rounded-xl border bg-transparent px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                      style={{ borderColor: 'var(--border-strong)' }}
                    />
                    <input
                      type="text"
                      value={editAffAction}
                      onChange={(e) => setEditAffAction(e.target.value)}
                      placeholder="Ação imediata hoje"
                      className="rounded-xl border bg-transparent px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                      style={{ borderColor: 'var(--border-strong)' }}
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={closeInlineAffEditor}
                      className="rounded-xl border px-3 py-1.5 text-xs font-semibold hover:bg-white/5"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={savingInlineAff || !editAffWant.trim()}
                      onClick={() => void saveInlineAffEditor()}
                      className="accent-glow-btn rounded-xl px-4 py-1.5 text-xs font-bold disabled:opacity-50"
                    >
                      {savingInlineAff ? 'Salvando...' : 'Salvar e Retomar'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3. VISUALIZATION — Visualização Criativa Guiada (sem Quadro dos Sonhos) */}
          {currentTask.saverType === 'VISUALIZATION' && (
            <div
              className="surface-card space-y-4 rounded-3xl border p-5"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-accent uppercase">
                  <Eye className="h-4 w-4" />
                  Visualização Criativa do Seu Dia
                </span>
                {displayGoals.length > 1 && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setGoalIdx((idx) => (idx - 1 + displayGoals.length) % displayGoals.length)
                      }
                      aria-label="Meta anterior"
                      className="rounded-lg border p-1 opacity-75 transition hover:opacity-100"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <span className="font-mono-tabular px-1.5 text-[11px] opacity-75">
                      {(goalIdx % displayGoals.length) + 1}/{displayGoals.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => setGoalIdx((idx) => (idx + 1) % displayGoals.length)}
                      aria-label="Próxima meta"
                      className="rounded-lg border p-1 opacity-75 transition hover:opacity-100"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              {/* Roteiro escrito claro para imaginar cenas específicas acontecendo e trazendo os resultados esperados */}
              <div
                className="space-y-3 rounded-2xl border p-4 text-xs leading-relaxed sm:text-sm"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <p className="font-semibold text-accent">
                  Feche os olhos, respire fundo e crie mentalmente o seu dia como um filme real acontecendo agora:
                </p>
                <ol className="space-y-2.5 pl-1">
                  <li>
                    <strong>1. Veja o seu dia fluindo:</strong> imagine-se atravessando cada compromisso de hoje com calma, foco, postura firme e clareza mental — sem pressa e sem distração.
                  </li>
                  <li>
                    <strong>2. Imagine cenas específicas acontecendo:</strong> visualize situações concretas que você espera realizar hoje — aquela conversa importante dando certo, a tarefa decisiva concluída com excelência, uma boa oportunidade ou conquista chegando até você e gerando resultados reais.
                  </li>
                  <li>
                    <strong>3. Sinta a vitória e a gratidão no peito:</strong> antes de abrir os olhos, experimente agora a sensação de dever cumprido, leveza, orgulho e gratidão profunda como se essas vitórias já fossem realidade.
                  </li>
                </ol>
              </div>

              {currentGoal && (
                <div
                  className="rounded-2xl border p-3.5"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-surface)',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="inline-flex items-center gap-1.5 text-sm font-semibold">
                      <Target className="h-4 w-4 text-accent" />
                      Meta em foco: {currentGoal.title}
                    </p>
                    <span className="font-mono-tabular text-xs font-semibold text-accent">
                      {currentGoal.progressPct}%
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--border-subtle)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${currentGoal.progressPct}%`,
                        backgroundColor: 'var(--accent)',
                      }}
                    />
                  </div>
                  {currentGoal.committedAction && (
                    <p className="mt-2.5 text-xs leading-relaxed opacity-85">
                      <strong>Cena específica de hoje:</strong> {currentGoal.committedAction}
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                {[
                  { step: '1. Criar Cena', desc: 'Veja acontecimentos reais' },
                  { step: '2. Sentir Vitória', desc: 'Alegria e gratidão agora' },
                  { step: '3. Trazer pro Dia', desc: 'Visualize o resultado pronto' },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="rounded-xl border border-accent-glow bg-accent-soft/60 p-2.5 text-center"
                  >
                    <p className="text-xs font-semibold text-accent">{item.step}</p>
                    <p className="mt-0.5 text-[10px] leading-snug opacity-80">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. EXERCISE — Ativação Corporal Sincronizada + Cronômetro Regressivo de Troca + Respiro */}
          {currentTask.saverType === 'EXERCISE' && (
            <div
              className="surface-card space-y-4 rounded-3xl border p-5"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-accent uppercase">
                  <Dumbbell className="h-4 w-4" />
                  Ativação Corporal Agora
                </span>
                <span className="rounded-full border border-accent-glow bg-accent-soft px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-accent">
                  {mode === 'six_min'
                    ? `${currentTask.sixMinDurationSeconds}s · Restam ${mins}:${secs}`
                    : `${currentTask.durationMinutes} min · Restam ${mins}:${secs}`}
                </span>
              </div>

              {/* Exercícios em 2 Etapas: Etapa 1 Alongamentos + Etapa 2 Exercícios (20s / 30s / 45s ao vivo) */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setExerciseSubStage('stretch');
                  }}
                  className={`rounded-2xl border px-3 py-2.5 text-left transition ${
                    exerciseSubStage === 'stretch'
                      ? 'border-accent-glow bg-accent-soft text-accent shadow-sm'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                  style={exerciseSubStage !== 'stretch' ? { borderColor: 'var(--border-subtle)' } : undefined}
                >
                  <p className="text-[10px] font-extrabold tracking-wider uppercase">Etapa 1</p>
                  <p className="text-xs font-extrabold">🤸 Alongamentos</p>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setExerciseSubStage('workout');
                    setExercisePhaseOriginSec(elapsedSeconds);
                  }}
                  className={`rounded-2xl border px-3 py-2.5 text-left transition ${
                    exerciseSubStage === 'workout'
                      ? 'border-accent-glow bg-accent-soft text-accent shadow-sm'
                      : 'opacity-75 hover:opacity-100'
                  }`}
                  style={exerciseSubStage !== 'workout' ? { borderColor: 'var(--border-subtle)' } : undefined}
                >
                  <p className="text-[10px] font-extrabold tracking-wider uppercase">Etapa 2</p>
                  <p className="text-xs font-extrabold">🔥 Exercícios (20/30/45s)</p>
                </button>
              </div>

              {exerciseSubStage === 'workout' && (
                <div
                  className="space-y-2 rounded-2xl border p-3.5"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'color-mix(in srgb, var(--accent) 8%, var(--bg-surface))',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-extrabold">
                      ⚡ Ritmo Rápido dos Exercícios (altere com o cronômetro rodando!)
                    </p>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[20, 30, 45].map((presetSec) => {
                      const activePreset = safeWorkSecs === presetSec && exerciseIntervalEnabled;
                      return (
                        <button
                          key={presetSec}
                          type="button"
                          onClick={() => {
                            triggerHaptic('medium');
                            setExerciseIntervalEnabled(true);
                            setWorkSecInput(String(presetSec));
                            setExercisePhaseOriginSec(elapsedSeconds);
                          }}
                          className={`min-h-[42px] rounded-xl border font-mono-tabular text-sm font-black transition active:scale-95 ${
                            activePreset
                              ? 'accent-glow-btn border-transparent shadow-md'
                              : 'hover:border-[var(--accent)] hover:bg-white/5'
                          }`}
                          style={!activePreset ? { borderColor: 'var(--border-strong)' } : undefined}
                        >
                          {presetSec}s
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Controle de Contagem Regressiva para Troca de Exercícios + Respiro Editável */}
              <div
                className="space-y-3 rounded-2xl border p-3.5"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-surface)',
                }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold">Contagem regressiva para troca de exercício</p>
                    <p className="text-[11px] opacity-75">
                      Cronometra decrescente ({safeWorkSecs}s → 0s) por exercício
                      {safeRestSecs > 0 ? ` com ${safeRestSecs}s de respiro para trocar.` : ' sem pausa.'}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    aria-label="Ativar contagem regressiva para troca de exercícios"
                    checked={exerciseIntervalEnabled}
                    onChange={(e) => setExerciseIntervalEnabled(e.target.checked)}
                    className="h-5 w-5 shrink-0 accent-[var(--accent)]"
                  />
                </div>

                {exerciseIntervalEnabled && (
                  <>
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="space-y-1 text-[11px]">
                        <span className="font-semibold opacity-80">Tempo por exercício (seg)</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={5}
                          max={180}
                          value={workSecInput}
                          onChange={(e) => setWorkSecInput(e.target.value)}
                          onBlur={() => setWorkSecInput(String(safeWorkSecs))}
                          className="w-full rounded-xl border bg-transparent px-3 py-1.5 font-mono-tabular text-xs font-bold outline-none focus:border-[var(--accent)]"
                          style={{ borderColor: 'var(--border-strong)' }}
                        />
                      </label>
                      <label className="space-y-1 text-[11px]">
                        <span className="font-semibold opacity-80">Respiro p/ troca (seg)</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={60}
                          value={restSecInput}
                          onChange={(e) => setRestSecInput(e.target.value)}
                          onBlur={() => setRestSecInput(String(safeRestSecs))}
                          className="w-full rounded-xl border bg-transparent px-3 py-1.5 font-mono-tabular text-xs font-bold outline-none focus:border-[var(--accent)]"
                          style={{ borderColor: 'var(--border-strong)' }}
                        />
                      </label>
                    </div>

                    {/* Display ao vivo da Contagem Regressiva (Exercício vs Respiro) */}
                    <div
                      className={`rounded-2xl border p-3.5 transition-colors ${
                        isExerciseRestPhase
                          ? 'border-sky-400/60 bg-sky-500/15'
                          : 'border-emerald-400/55 bg-emerald-500/15'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className={`text-[11px] font-extrabold tracking-wider uppercase ${
                            isExerciseRestPhase ? 'text-sky-300' : 'text-emerald-300'
                          }`}>
                            {isExerciseRestPhase
                              ? `😮‍💨 Respiro · Prepare o Exercício #${exerciseRoundNumber + 1}`
                              : `🔥 Exercício #${exerciseRoundNumber} em andamento`}
                          </p>
                          <p className="mt-0.5 text-[11px] opacity-80">
                            {!running
                              ? 'Aperte Play no cronômetro acima para iniciar a contagem'
                              : isExerciseRestPhase
                                ? 'Respire fundo e troque de posição agora!'
                                : 'Mantenha o ritmo firme até zerar!'}
                          </p>
                        </div>
                        <div className="text-right">
                          <span className={`font-mono-tabular text-3xl font-black leading-none ${
                            isExerciseRestPhase ? 'text-sky-300' : 'text-emerald-300'
                          }`}>
                            {String(exercisePhaseRemaining).padStart(2, '0')}s
                          </span>
                        </div>
                      </div>
                      <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-black/25">
                        <div
                          className={`h-full transition-all duration-500 ${
                            isExerciseRestPhase ? 'bg-sky-400' : 'bg-emerald-400'
                          }`}
                          style={{ width: `${exercisePhasePct}%` }}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="grid gap-2 sm:grid-cols-3">
                {[
                  { title: '1. Mobilize', desc: 'Solte ombros, pescoço e coluna' },
                  { title: '2. Eleve o pulso', desc: 'Movimento contínuo até ativar energia' },
                  { title: '3. Respire fundo', desc: 'Oxigene o cérebro para o resto do dia' },
                ].map((cue) => (
                  <div
                    key={cue.title}
                    className="rounded-xl border p-3"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <p className="text-xs font-semibold text-accent">{cue.title}</p>
                    <p className="mt-1 text-[11px] leading-snug opacity-80">{cue.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. READING — Leitura Ativa com Nome do Livro + Bloco de Insights & Aprendizados */}
          {currentTask.saverType === 'READING' && (
            <div
              className="surface-card space-y-3.5 rounded-3xl border p-5"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-accent uppercase">
                  <BookOpen className="h-4 w-4" />
                  Leitura Ativa de Alta Absorção
                </span>
                <span className="rounded-full border border-accent-glow bg-accent-soft px-2.5 py-0.5 font-mono-tabular text-[11px] font-semibold text-accent">
                  Meta: {currentTask.targetMetricValue} {currentTask.targetMetricLabel}
                </span>
              </div>

              <p className="rounded-2xl border border-accent-glow bg-accent-soft/60 p-3 text-xs leading-relaxed">
                Leia sem distrações e registre abaixo o livro que está lendo e os <strong>insights, ideias e aprendizados</strong> que teve hoje.
              </p>

              <div className="space-y-3">
                <div>
                  <label htmlFor="runner-book-title" className="mb-1 block text-xs font-semibold opacity-85">
                    Nome do livro
                  </label>
                  <input
                    id="runner-book-title"
                    type="text"
                    value={readingBookTitle}
                    onChange={(e) => setReadingBookTitle(e.target.value)}
                    placeholder="Ex.: Hábitos Atômicos, Essencialismo, O Poder do Agora..."
                    className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                    style={{ borderColor: 'var(--border-strong)' }}
                  />
                </div>

                <div>
                  <label htmlFor="runner-reading-insights" className="mb-1 block text-xs font-semibold opacity-85">
                    Bloco de Anotações · Insights, Ideias &amp; Aprendizados
                  </label>
                  <textarea
                    id="runner-reading-insights"
                    rows={4}
                    value={readingInsightsText}
                    onChange={(e) => setReadingInsightsText(e.target.value)}
                    placeholder="Escreva os principais insights, frases marcantes, ideias que surgiram e o que você aprendeu nesta leitura..."
                    className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm leading-relaxed outline-none focus:border-[var(--accent)]"
                    style={{ borderColor: 'var(--border-strong)' }}
                  />
                </div>

                {onSaveJournal && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {readingSavedMsg ? (
                      <span className="text-xs font-semibold text-emerald-400">{readingSavedMsg}</span>
                    ) : (
                      <span className="text-[11px] opacity-70">
                        Salvo automaticamente no seu Diário ao concluir a etapa.
                      </span>
                    )}
                    <button
                      type="button"
                      disabled={savingReading}
                      onClick={() => void saveReadingNotes()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-accent-glow bg-accent-soft px-3.5 py-1.5 text-xs font-bold text-accent transition hover:opacity-90 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {savingReading ? 'Salvando...' : 'Salvar Anotações'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 6. SCRIBING — Diário da Manhã Sincronizado (para comparar Manhã x Fim do Dia no Diário) */}
          {currentTask.saverType === 'SCRIBING' && (
            <div
              className="surface-card space-y-4 rounded-3xl border p-5"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-accent uppercase">
                  <Feather className="h-4 w-4" />
                  Diário da Manhã · Como Você Está Começando
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenJournal();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-accent-glow bg-accent-soft px-3 py-1.5 text-xs font-semibold text-accent transition hover:opacity-90"
                >
                  <Feather className="h-3.5 w-3.5" />
                  Abrir Diário Completo
                </button>
              </div>

              {/* Sentimento ao acordar */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold opacity-85">
                  Como você está se sentindo nesta manhã?
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {MORNING_FEELING_PRESETS.map((emotion) => {
                    const selected = morningFeeling.toLowerCase() === emotion.toLowerCase();
                    return (
                      <button
                        key={emotion}
                        type="button"
                        onClick={() => setMorningFeeling(emotion)}
                        className={`rounded-xl border px-2.5 py-1 text-xs font-semibold transition ${
                          selected
                            ? 'accent-glow-btn border-transparent'
                            : 'opacity-80 hover:bg-current/5 hover:opacity-100'
                        }`}
                        style={!selected ? { borderColor: 'var(--border-subtle)' } : undefined}
                      >
                        {emotion}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Humor e Energia da Manhã */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>Humor ao Acordar</span>
                    <span className="font-mono-tabular font-bold text-accent">{morningMood}/10</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={morningMood}
                    onChange={(e) => setMorningMood(Number(e.target.value))}
                    className="mt-1.5 w-full accent-[var(--accent)]"
                  />
                </div>
                <div className="rounded-2xl border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>Energia ao Acordar</span>
                    <span className="font-mono-tabular font-bold text-accent">{morningEnergy}/10</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={morningEnergy}
                    onChange={(e) => setMorningEnergy(Number(e.target.value))}
                    className="mt-1.5 w-full accent-[var(--accent)]"
                  />
                </div>
              </div>

              {/* Noite de sono */}
              <div className="space-y-2 rounded-2xl border p-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
                <p className="text-xs font-semibold opacity-85">Como foi sua noite de sono?</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'otimo', label: '😴 Dormi bem' },
                      { id: 'razoavel', label: '🙂 Razoável' },
                      { id: 'agitado', label: '😵 Agitada' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSleepQuality(opt.id)}
                      className={`rounded-xl border px-2 py-1.5 text-[11px] font-bold transition ${
                        sleepQuality === opt.id
                          ? 'border-accent-glow bg-accent-soft text-accent'
                          : 'opacity-75 hover:opacity-100'
                      }`}
                      style={sleepQuality !== opt.id ? { borderColor: 'var(--border-subtle)' } : undefined}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={sleepNotes}
                  onChange={(e) => setSleepNotes(e.target.value)}
                  placeholder="Quer anotar algo sobre seu sono ou sonhos da noite? (opcional)"
                  className="w-full rounded-xl border bg-transparent px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>

              {/* Check-in emocional e disposição da manhã */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="space-y-1.5 rounded-2xl border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <p className="text-[11px] font-semibold opacity-85">Algo está melhor hoje?</p>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      { id: 'sim', label: 'Sim' },
                      { id: 'em_processo', label: 'Melhorando' },
                      { id: 'dificil', label: 'Difícil' },
                    ] as const).map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setSomethingBetter(o.id)}
                        className={`rounded-lg border px-1.5 py-1 text-[10px] font-bold ${
                          somethingBetter === o.id ? 'border-accent-glow bg-accent-soft text-accent' : 'opacity-70'
                        }`}
                        style={somethingBetter !== o.id ? { borderColor: 'var(--border-subtle)' } : undefined}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5 rounded-2xl border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <p className="text-[11px] font-semibold opacity-85">Algum sentimento ruim se acalmou?</p>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      { id: 'sim', label: 'Sim' },
                      { id: 'parcialmente', label: 'Um pouco' },
                      { id: 'nao', label: 'Ainda não' },
                    ] as const).map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setBadFeelingCalmed(o.id)}
                        className={`rounded-lg border px-1.5 py-1 text-[10px] font-bold ${
                          badFeelingCalmed === o.id ? 'border-accent-glow bg-accent-soft text-accent' : 'opacity-70'
                        }`}
                        style={badFeelingCalmed !== o.id ? { borderColor: 'var(--border-subtle)' } : undefined}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5 rounded-2xl border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <p className="text-[11px] font-semibold opacity-85">Já agradeceu por ter acordado?</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setThankedForWaking(true)}
                      className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${
                        thankedForWaking ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300' : 'opacity-70'
                      }`}
                      style={!thankedForWaking ? { borderColor: 'var(--border-subtle)' } : undefined}
                    >
                      🙏 Sim, já agradeci
                    </button>
                    <button
                      type="button"
                      onClick={() => setThankedForWaking(false)}
                      className={`rounded-lg border px-2 py-1 text-[10px] font-bold ${
                        !thankedForWaking ? 'border-amber-400/60 bg-amber-500/15 text-amber-300' : 'opacity-70'
                      }`}
                      style={thankedForWaking ? { borderColor: 'var(--border-subtle)' } : undefined}
                    >
                      Vou agradecer agora
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5 rounded-2xl border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <p className="text-[11px] font-semibold opacity-85">Está descansado e disposto?</p>
                  <div className="grid grid-cols-3 gap-1">
                    {([
                      { id: 'disposto', label: 'Disposto' },
                      { id: 'mais_ou_menos', label: 'Mais/menos' },
                      { id: 'cansado', label: 'Cansado' },
                    ] as const).map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setRestedAndReady(o.id)}
                        className={`rounded-lg border px-1.5 py-1 text-[10px] font-bold ${
                          restedAndReady === o.id ? 'border-accent-glow bg-accent-soft text-accent' : 'opacity-70'
                        }`}
                        style={restedAndReady !== o.id ? { borderColor: 'var(--border-subtle)' } : undefined}
                      >
                        {o.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Gratidão / Nota da manhã */}
              <div>
                <label htmlFor="runner-morning-note" className="mb-1 block text-xs font-semibold opacity-85">
                  Gratidão &amp; Intenção desta Manhã (sincroniza com seu Diário)
                </label>
                <textarea
                  id="runner-morning-note"
                  rows={3}
                  value={morningGratitudeText}
                  onChange={(e) => setMorningGratitudeText(e.target.value)}
                  placeholder="Escreva pelo que é grato hoje, como acordou e qual intenção quer carregar ao longo do dia..."
                  className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>

              {onSaveJournal && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {morningJournalSavedMsg ? (
                    <span className="text-xs font-semibold text-emerald-400">{morningJournalSavedMsg}</span>
                  ) : (
                    <span className="text-[11px] opacity-70">
                      À noite (19h/21h) você poderá comparar como começou de manhã vs. como terminou o dia.
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={savingMorningJournal}
                    onClick={() => void saveMorningJournalCheckIn()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-accent-glow bg-accent-soft px-3.5 py-1.5 text-xs font-bold text-accent transition hover:opacity-90 disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {savingMorningJournal ? 'Salvando...' : 'Salvar Diário da Manhã'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 7. CUSTOM — Highlighted Mission Card */}
          {currentTask.saverType === 'CUSTOM' && (
            <div
              className="surface-card flex items-center justify-between gap-3 rounded-3xl border p-4 sm:p-5"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-accent-glow bg-accent-soft text-accent">
                  <Target className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold tracking-wider text-accent uppercase">
                    Foco na Prática Personalizada
                  </p>
                  <p className="mt-0.5 text-xs opacity-80">
                    Execute com presença total até o cronômetro zerar.
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-accent-glow bg-accent-soft px-2.5 py-1 font-mono-tabular text-xs font-semibold text-accent">
                {currentTask.targetMetricValue} {currentTask.targetMetricLabel}
              </span>
            </div>
          )}

          {/* Subtarefas — Ocultadas durante o Play para tela limpa; visíveis ao pausar */}
          {!running && currentTask.subtasks && currentTask.subtasks.length > 0 && (
            <div
              className="surface-card space-y-2 rounded-2xl border p-4"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold tracking-wider text-accent uppercase">
                  Subtarefas desta prática
                </p>
                <span className="font-mono-tabular text-xs font-semibold opacity-75">
                  {currentTask.subtasks.filter((s) => s.done).length}/{currentTask.subtasks.length}
                </span>
              </div>
              <div className="space-y-1.5">
                {currentTask.subtasks.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    disabled={!onUpdateTask || subtaskBusyId === sub.id}
                    onClick={() => void handleToggleSubtask(sub.id)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs transition hover:bg-white/5 disabled:opacity-60 sm:text-sm"
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                        sub.done
                          ? 'border-transparent bg-[var(--accent)] text-[var(--accent-contrast)]'
                          : 'opacity-70'
                      }`}
                      style={!sub.done ? { borderColor: 'var(--border-strong)' } : undefined}
                    >
                      {sub.done && <Check className="h-3 w-3 stroke-[3]" />}
                    </span>
                    <span className={sub.done ? 'line-through opacity-60' : 'opacity-90'}>
                      {sub.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        </div>
      </div>

      {/* BOTTOM ACTION BAR FIXA NO RODAPÉ: Play 80% + Concluir/Avançar 20% */}
      <footer
        className="relative z-20 shrink-0 border-t px-3.5 pt-2.5 pb-[max(0.85rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:px-6"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'color-mix(in srgb, var(--bg-canvas, #0b0e16) 90%, transparent)',
        }}
      >
        <div className="mx-auto w-full max-w-3xl space-y-2">
          {/* Linha principal: Botão Play/Pausar (80%) + Botão Concluir/Avançar (20%) */}
          <div className="flex w-full items-stretch gap-2">
            <button
              type="button"
              onClick={handleTogglePlayPause}
              className={`flex min-h-[52px] min-w-0 flex-[4] items-center justify-center gap-2.5 rounded-2xl px-4 py-3 text-base font-extrabold shadow-xl transition active:scale-[0.98] ${
                running
                  ? 'border border-amber-400/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/25'
                  : 'accent-glow-btn'
              }`}
            >
              {running ? (
                <>
                  <Pause className="h-5 w-5 fill-current" />
                  <span>Pausar Etapa</span>
                </>
              ) : (
                <>
                  <Play className="h-5 w-5 fill-current" />
                  <span>{hasStartedStep ? 'Retomar Etapa' : 'Iniciar Etapa'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handleFinishCurrentStep}
              title={
                isCompleted
                  ? safeStepIndex < activeTasks.length - 1
                    ? 'Próxima Etapa'
                    : 'Concluir Guia'
                  : safeStepIndex < activeTasks.length - 1
                    ? 'Concluir e Avançar'
                    : guideScope === 'daily'
                      ? 'Concluir Guia Diário'
                      : 'Concluir Rotina Matinal'
              }
              className="flex min-h-[52px] min-w-0 flex-[1] flex-col items-center justify-center gap-0.5 rounded-2xl border border-emerald-400/50 bg-emerald-500/15 px-2 py-2 text-[11px] font-extrabold text-emerald-300 transition hover:bg-emerald-500/25 active:scale-[0.98] disabled:opacity-50"
            >
              <Check className="h-4 w-4 shrink-0 stroke-[2.8]" />
              <span className="max-w-full truncate">
                {isCompleted
                  ? safeStepIndex < activeTasks.length - 1
                    ? 'Próxima'
                    : 'Fechar'
                  : safeStepIndex < activeTasks.length - 1
                    ? 'Avançar'
                    : 'Concluir'}
              </span>
            </button>
          </div>

          {/* Navegação discreta Anterior / Pular (visível quando pausado) */}
          {!running && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={safeStepIndex === 0}
                onClick={() => {
                  setStepIndex(Math.max(0, safeStepIndex - 1));
                  setExerciseSubStage('stretch');
                  setExercisePhaseOriginSec(0);
                }}
                className="flex min-h-[36px] items-center justify-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold opacity-80 transition hover:bg-white/5 hover:opacity-100 disabled:opacity-35"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <ChevronLeft className="h-4 w-4" /> Anterior
              </button>
              <button
                type="button"
                disabled={safeStepIndex >= activeTasks.length - 1}
                onClick={() => {
                  setStepIndex(Math.min(activeTasks.length - 1, safeStepIndex + 1));
                  setExerciseSubStage('stretch');
                  setExercisePhaseOriginSec(0);
                }}
                className="flex min-h-[36px] items-center justify-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold opacity-80 transition hover:bg-white/5 hover:opacity-100 disabled:opacity-35"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Pular <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
