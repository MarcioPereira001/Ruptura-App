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
import { getLocalIsoDate } from '../utils/miracleRules';
import { acquireBodyScrollLock } from '../utils/scrollLock';
import { triggerHaptic } from '../utils/haptics';
import { hasCompletedEveningJournal } from '../utils/eveningJournalReminder';
import { playNotificationSound } from '../utils/soundEngine';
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

interface MorningRunnerModalProps {
  open: boolean;
  mode: 'full' | 'six_min';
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
}

export function MorningRunnerModal({
  open,
  mode,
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
}: MorningRunnerModalProps) {
  const activeTasks = useMemo(
    () => [...tasks].filter((t) => t.active).sort((a, b) => a.sortOrder - b.sortOrder),
    [tasks]
  );
  const [stepIndex, setStepIndex] = useState(0);
  const [sessionCombo, setSessionCombo] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [running, setRunning] = useState(false);
  const [hasStartedStep, setHasStartedStep] = useState(false);
  const [timerResetKey, setTimerResetKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [subtaskBusyId, setSubtaskBusyId] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const [affirmationIdx, setAffirmationIdx] = useState(0);
  const [goalIdx, setGoalIdx] = useState(0);
  const endAtRef = useRef<number | null>(null);
  const wasRunningBeforeEditRef = useRef(false);
  const youtubeIframeRef = useRef<HTMLIFrameElement | null>(null);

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
    const initialSeconds =
      mode === 'six_min' ? currentTask.sixMinDurationSeconds : currentTask.durationMinutes * 60;
    setSecondsLeft(initialSeconds);
    endAtRef.current = null;
    setRunning(false);
    setHasStartedStep(false);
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
      if (editingTaskOpen) {
        ev.preventDefault();
        setEditingTaskOpen(false);
        return;
      }
      if (editingAffOpen) {
        ev.preventDefault();
        setEditingAffOpen(false);
      }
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
      : currentTask.durationMinutes * 60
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
    setRunning((prev) => {
      const next = !prev;
      if (next) {
        if (secondsLeft <= 0) {
          setSecondsLeft(totalSeconds);
          endAtRef.current = Date.now() + totalSeconds * 1000;
        }
        setHasStartedStep(true);
      }
      return next;
    });
  }

  function handleResetTimer() {
    setSecondsLeft(totalSeconds);
    setRunning(false);
    setHasStartedStep(false);
    endAtRef.current = null;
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
  const meditationVideoActive =
    currentTask?.saverType === 'SILENCE' &&
    hasStartedStep &&
    elapsedSeconds >= effectiveIntroTotal;

  // Sincroniza Play/Pause do cronômetro com o player do YouTube via postMessage (enablejsapi=1)
  useEffect(() => {
    if (!meditationVideoActive) return;
    const iframe = youtubeIframeRef.current;
    if (!iframe?.contentWindow) return;
    try {
      iframe.contentWindow.postMessage(
        JSON.stringify({
          event: 'command',
          func: running ? 'playVideo' : 'pauseVideo',
          args: '',
        }),
        '*'
      );
    } catch {
      // ignore cross-origin postMessage errors
    }
  }, [meditationVideoActive, running]);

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
    if (!currentTask) return;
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
      setSaving(false);
    }
  }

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
              <span className="font-mono-tabular truncate tracking-wider text-accent uppercase">
                Etapa {safeStepIndex + 1}/{activeTasks.length} ·{' '}
                {mode === 'six_min' ? 'Express 6 min' : 'Ritual Completo'}
              </span>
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

      {/* CORPO IMERSIVO ROLÁVEL CENTRALIZADO */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 pt-3 pb-6 sm:px-6 sm:pt-5">
        <div className="mx-auto w-full max-w-3xl space-y-4">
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

          {/* Título da Etapa Atual */}
          <div className="text-center sm:text-left">
            {stepError && (
              <p className="mb-1 text-xs font-semibold text-rose-400">{stepError}</p>
            )}
            <h2 className="font-display text-xl font-extrabold sm:text-2xl">
              {SAVER_LABELS[currentTask.saverType].letter} — {displayTaskTitle}
            </h2>
          </div>

        {/* Timer + Controls */}
        <div
          className="surface-card mt-5 flex flex-col items-center justify-between gap-4 rounded-2xl border p-4 sm:flex-row sm:p-5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="text-center sm:text-left">
            <span className="text-[11px] font-medium tracking-wider uppercase opacity-65">
              Cronômetro da etapa
            </span>
            <div className="font-mono-tabular mt-0.5 text-4xl font-semibold tracking-tight sm:text-5xl">
              {mins}:{secs}
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleTogglePlayPause}
              className={`flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                !running && !hasStartedStep
                  ? 'accent-glow-btn shadow-md'
                  : 'border hover:bg-white/5'
              }`}
              style={
                !running && !hasStartedStep
                  ? undefined
                  : { borderColor: 'var(--border-strong)' }
              }
            >
              {running ? (
                <Pause className="h-4 w-4 text-accent" />
              ) : (
                <Play className={`h-4 w-4 ${!hasStartedStep ? '' : 'text-accent'}`} />
              )}
              {running ? 'Pausar' : hasStartedStep ? 'Retomar' : 'Play · Iniciar'}
            </button>
            <button
              type="button"
              onClick={handleResetTimer}
              aria-label="Reiniciar cronômetro"
              title="Reiniciar cronômetro"
              className="flex min-h-[42px] items-center justify-center rounded-xl border px-3 py-2 transition hover:bg-white/5"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            {sessionCombo >= 2 && (
              <span className="inline-flex items-center gap-1 rounded-xl border border-amber-400/50 bg-amber-500/15 px-2.5 py-1 text-[11px] font-black text-amber-300 shadow-[0_0_16px_rgba(245,158,11,0.28)]">
                🔥 COMBO x{Math.min(2, 1 + (sessionCombo - 1) * 0.25).toFixed(2).replace(/\.00$/, '')}
              </span>
            )}
            {onUpdateTask && (
              <button
                type="button"
                onClick={openInlineTaskEditor}
                title="Pausar e configurar esta etapa (salva no Supabase)"
                className="flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition hover:border-[var(--accent)] hover:bg-white/5"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-accent" />
                <span className="hidden sm:inline">Configurar</span>
              </button>
            )}
          </div>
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

        {/* Dynamic Interactive Pillar Guidance (ABOVE Subtasks) */}
        <div className="mt-5 space-y-4">
          {currentTask.description && (
            <p className="text-sm leading-relaxed opacity-85">{currentTask.description}</p>
          )}

          {/* 1. SILENCE -> MEDITAÇÃO MATINAL (Avatar em Meditação antes do Play -> 3 Ciclos 3-3-3 -> Vídeo YouTube automático) */}
          {currentTask.saverType === 'SILENCE' && (
            <div
              className="surface-card relative overflow-hidden rounded-3xl border p-5 sm:p-6"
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
                        ? 'Posicione-se antes de dar Play'
                        : meditationVideoActive
                          ? 'Respiração concluída · Vídeo em reprodução'
                          : `Ciclo ${breathCycleNumber} de ${effectiveIntroCycles} · Ritmo 3 · 3 · 3s`}
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-accent-glow bg-accent-soft px-3 py-1 font-mono-tabular text-[11px] font-semibold text-accent">
                  {!hasStartedStep
                    ? 'Aguardando Play'
                    : meditationVideoActive
                      ? running
                        ? 'Vídeo Ativo'
                        : 'Pausado'
                      : running
                        ? `Ciclo ${breathCycleNumber}/${effectiveIntroCycles}`
                        : 'Pausado'}
                </span>
              </div>

              {!hasStartedStep ? (
                /* Tela de Preparação: Avatar em posição de meditação pedindo para se posicionar antes do Play */
                <div className="mt-5 flex flex-col items-center text-center">
                  <div className="relative flex flex-col items-center justify-center py-2">
                    <div
                      className="pointer-events-none absolute h-36 w-36 rounded-full blur-2xl"
                      style={{
                        background:
                          'radial-gradient(circle, color-mix(in srgb, var(--accent) 40%, transparent), transparent 72%)',
                      }}
                    />
                    <div className="relative z-10 flex flex-col items-center">
                      {userAvatar && (
                        <div className="relative -mb-4">
                          <Avatar2D3D
                            config={userAvatar}
                            size="lg"
                            pose="idle"
                            className="drop-shadow-xl"
                          />
                        </div>
                      )}
                      {/* Base ilustrada de postura de lótus + almofada zen */}
                      <svg
                        viewBox="0 0 180 68"
                        className="h-16 w-44 drop-shadow-md"
                        aria-label="Avatar em posição de meditação"
                      >
                        <ellipse cx="90" cy="56" rx="74" ry="10" fill="var(--accent)" opacity="0.2" />
                        <ellipse cx="90" cy="52" rx="56" ry="9" fill="#312e81" opacity="0.65" />
                        {/* Pernas cruzadas em posição de lótus */}
                        <path
                          d="M42 46 C50 28, 72 28, 90 42 C108 28, 130 28, 138 46 C126 56, 106 54, 90 50 C74 54, 54 56, 42 46 Z"
                          fill="#1e293b"
                          stroke="var(--accent)"
                          strokeWidth="2"
                        />
                        {/* Mãos em mudra sobre os joelhos */}
                        <circle cx="46" cy="40" r="6" fill="#fbbf24" opacity="0.92" />
                        <circle cx="134" cy="40" r="6" fill="#fbbf24" opacity="0.92" />
                        <circle cx="46" cy="40" r="10" fill="none" stroke="var(--accent)" strokeWidth="1" opacity="0.45" />
                        <circle cx="134" cy="40" r="10" fill="none" stroke="var(--accent)" strokeWidth="1" opacity="0.45" />
                      </svg>
                    </div>
                  </div>

                  <h3 className="font-display mt-2 text-lg font-bold sm:text-xl">
                    Posicione-se em Meditação antes de dar Play
                  </h3>
                  <p className="mt-1.5 max-w-md text-xs leading-relaxed opacity-80 sm:text-sm">
                    Sente-se confortavelmente fora da cama, mantenha a coluna alinhada e relaxe os ombros. Ao apertar <strong>Play</strong>, faremos <strong>{effectiveIntroCycles} {effectiveIntroCycles === 1 ? 'ciclo' : 'ciclos'} de respiração (3s inspire · 3s pausa · 3s expire)</strong> e em seguida o vídeo da Meditação Matinal começará sozinho.
                  </p>

                  <button
                    type="button"
                    onClick={handleTogglePlayPause}
                    className="accent-glow-btn mt-4 inline-flex items-center justify-center gap-2.5 rounded-2xl px-7 py-3.5 text-sm font-extrabold shadow-xl transition active:scale-[0.98]"
                  >
                    <Play className="h-5 w-5 fill-current" />
                    <span>Play · Iniciar Meditação Matinal</span>
                  </button>
                </div>
              ) : meditationVideoActive ? (
                /* Após os 3 ciclos de respiração: vídeo pequeno do YouTube inicia automaticamente */
                <div className="mt-4 flex flex-col items-center space-y-3 text-center">
                  <div
                    className="mx-auto aspect-video w-full max-w-sm overflow-hidden rounded-2xl border bg-black shadow-2xl"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    <iframe
                      ref={youtubeIframeRef}
                      title="Meditação Matinal — Vídeo Guiado"
                      src={`https://www.youtube.com/embed/${MEDITATION_VIDEO_ID}?autoplay=1&enablejsapi=1&rel=0&modestbranding=1&playsinline=1`}
                      className="h-full w-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                  </div>
                  <p className="text-xs leading-relaxed opacity-80">
                    Feche os olhos ou acompanhe com serenidade enquanto o cronômetro da sua Meditação Matinal segue rodando.
                  </p>
                </div>
              ) : (
                /* 3 Ciclos de Respiração Guiada (3s Inspire, 3s Pausa, 3s Expire) antes do vídeo */
                <div className="mt-5 space-y-4">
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

          {/* Subtarefas — Posicionadas ABAIXO das interações dinâmicas */}
          {currentTask.subtasks && currentTask.subtasks.length > 0 && (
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

      {/* BOTTOM ACTION BAR FIXA NO RODAPÉ (Sempre ao alcance do polegar no mobile + safe-area) */}
      <footer
        className="relative z-20 shrink-0 border-t px-4 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:px-6"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'color-mix(in srgb, var(--bg-canvas, #0b0e16) 88%, transparent)',
        }}
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <button
              type="button"
              disabled={safeStepIndex === 0}
              onClick={() => {
                setStepIndex(Math.max(0, safeStepIndex - 1));
                setExerciseSubStage('stretch');
                setExercisePhaseOriginSec(0);
              }}
              className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition hover:bg-white/5 disabled:opacity-40"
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
              className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition hover:bg-white/5 disabled:opacity-40"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              Pular <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleFinishCurrentStep}
            className="accent-glow-btn flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl px-6 py-2.5 text-sm font-extrabold shadow-xl transition active:scale-[0.98] sm:w-auto"
          >
            <Check className="h-4 w-4" />
            {isCompleted
              ? safeStepIndex < activeTasks.length - 1
                ? 'Próxima Etapa'
                : 'Concluir Guia'
              : safeStepIndex < activeTasks.length - 1
                ? 'Concluir Etapa e Avançar'
                : 'Concluir Rotina Matinal 🏆'}
          </button>
        </div>
      </footer>
    </div>
  );
}
