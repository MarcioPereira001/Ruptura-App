import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  Check,
  CheckCircle2,
  Edit3,
  Layers,
  Play,
  Plus,
  Share2,
  Sparkles,
  Target,
  Trash2,
  X,
  Youtube,
} from 'lucide-react';
import type {
  AffirmationItem,
  FieeDimension,
  GoalLevel10,
  LifeArea,
  MorningTask,
  RoutineScope,
  SaverType,
  ShareableAchievement,
  SubtaskItem,
  TaskFormat,
} from '../types/miracle';
import { FIEE_LABELS, LIFE_AREA_LABELS, SAVER_LABELS } from '../utils/themes';
import { extractYouTubeVideoId, getLocalIsoDate, isMorningStreakTask } from '../utils/miracleRules';
import { GOLD_REWARDS, computeGoalGoldReward } from '../utils/goldShopCatalog';
import { generateAiAffirmation, type BulkTaskDraftPayload } from '../lib/api';
import { triggerHaptic } from '../utils/haptics';
import { GoldNuggetIcon } from './CelebrationOverlay';
import { BulkTaskWizardModal, hasBulkTaskDraft } from './BulkTaskWizardModal';

interface TasksGoalsManagerProps {
  userId?: string;
  tasks: MorningTask[];
  goals: GoalLevel10[];
  affirmations: AffirmationItem[];
  shareableAchievements: ShareableAchievement[];
  shareEnabled: boolean;
  onShareAchievement: (achievementKey: string) => Promise<void>;
  onCreateTask: (payload: Partial<MorningTask>) => Promise<void>;
  onUpdateTask: (id: string, payload: Partial<MorningTask>) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onReorderTasks?: (orderedIds: string[]) => Promise<void>;
  onBulkCreateTasks?: (items: BulkTaskDraftPayload[]) => Promise<void>;
  onOpenGuide?: (scope: 'morning' | 'daily') => void;
  onCreateGoal: (payload: Partial<GoalLevel10>) => Promise<void>;
  onUpdateGoal: (id: string, payload: Partial<GoalLevel10>) => Promise<void>;
  onDeleteGoal: (id: string) => Promise<void>;
  onCreateAffirmation: (payload: Partial<AffirmationItem>) => Promise<void>;
  onUpdateAffirmation?: (id: string, payload: Partial<AffirmationItem>) => Promise<void>;
  onDeleteAffirmation: (id: string) => Promise<void>;
}

const WEEK_DAYS = [
  { id: 0, label: 'Dom' },
  { id: 1, label: 'Seg' },
  { id: 2, label: 'Ter' },
  { id: 3, label: 'Qua' },
  { id: 4, label: 'Qui' },
  { id: 5, label: 'Sex' },
  { id: 6, label: 'Sáb' },
];

export function TasksGoalsManager({
  userId,
  tasks,
  goals,
  affirmations,
  shareableAchievements,
  shareEnabled,
  onShareAchievement,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onReorderTasks,
  onBulkCreateTasks,
  onOpenGuide,
  onCreateGoal,
  onUpdateGoal,
  onDeleteGoal,
  onCreateAffirmation,
  onUpdateAffirmation,
  onDeleteAffirmation,
}: TasksGoalsManagerProps) {
  const DRAFT_KEY = `ruptura_tasks_manager_draft_v1:${userId || 'anon'}`;
  const [initialDraft] = useState<Record<string, unknown>>(() => {
    try {
      const raw = window.sessionStorage.getItem(DRAFT_KEY);
      if (raw) return (JSON.parse(raw) as Record<string, unknown>) || {};
    } catch {
      // ignore
    }
    return {};
  });

  const [subTab, setSubTab] = useState<'tasks' | 'goals' | 'affirmations'>(() => {
    const saved = initialDraft.subTab;
    return saved === 'goals' || saved === 'affirmations' ? saved : 'tasks';
  });
  const [sharingKey, setSharingKey] = useState<string | null>(null);
  const [updatingGoalId, setUpdatingGoalId] = useState<string | null>(null);
  const [shareNotice, setShareNotice] = useState<string | null>(null);
  const [routineScopeFilter, setRoutineScopeFilter] = useState<'all' | 'morning' | 'daily'>('all');
  const [bulkWizardOpen, setBulkWizardOpen] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [taskRoutineScope, setTaskRoutineScope] = useState<RoutineScope>('daily');
  const [taskFormat, setTaskFormat] = useState<TaskFormat>('standard');
  const [taskYoutubeUrl, setTaskYoutubeUrl] = useState('');
  const [taskReminderEnabled, setTaskReminderEnabled] = useState(false);
  const [taskReminderTime, setTaskReminderTime] = useState('');

  const sortedTasks = useMemo(
    () => [...tasks].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)),
    [tasks]
  );

  const visibleRoutineTasks = useMemo(() => {
    if (routineScopeFilter === 'morning') return sortedTasks.filter((t) => isMorningStreakTask(t));
    if (routineScopeFilter === 'daily') return sortedTasks.filter((t) => t.routineScope === 'daily');
    return sortedTasks;
  }, [sortedTasks, routineScopeFilter]);

  const morningCount = useMemo(
    () => sortedTasks.filter((t) => isMorningStreakTask(t)).length,
    [sortedTasks]
  );
  const dailyOnlyCount = useMemo(
    () => sortedTasks.filter((t) => t.routineScope === 'daily').length,
    [sortedTasks]
  );

  async function handleMoveTask(taskId: string, direction: -1 | 1) {
    if (reordering || !onReorderTasks) return;
    const list = visibleRoutineTasks;
    const currentIdx = list.findIndex((t) => t.id === taskId);
    const targetIdx = currentIdx + direction;
    if (currentIdx < 0 || targetIdx < 0 || targetIdx >= list.length) return;

    const fullIds = sortedTasks.map((t) => t.id);
    const idA = list[currentIdx].id;
    const idB = list[targetIdx].id;
    const fullIdxA = fullIds.indexOf(idA);
    const fullIdxB = fullIds.indexOf(idB);
    if (fullIdxA < 0 || fullIdxB < 0) return;
    [fullIds[fullIdxA], fullIds[fullIdxB]] = [fullIds[fullIdxB], fullIds[fullIdxA]];

    setReordering(true);
    try {
      triggerHaptic('light');
      await onReorderTasks(fullIds);
    } catch (err) {
      setShareNotice(err instanceof Error ? err.message : 'Erro ao reordenar tarefas.');
    } finally {
      setReordering(false);
    }
  }

  async function handleShareItem(key: string) {
    setSharingKey(key);
    setShareNotice(null);
    try {
      await onShareAchievement(key);
      setShareNotice('Conquista compartilhada no Hub da Comunidade!');
    } catch (err) {
      setShareNotice(err instanceof Error ? err.message : 'Erro ao compartilhar conquista.');
    } finally {
      setSharingKey(null);
    }
  }

  // Task Form State (collapsed behind button by default, restored from draft if open)
  const [showTaskForm, setShowTaskForm] = useState(() => Boolean(initialDraft.showTaskForm));
  const [editingTaskId, setEditingTaskId] = useState<string | null>(() =>
    typeof initialDraft.editingTaskId === 'string' ? initialDraft.editingTaskId : null
  );
  const [taskTitle, setTaskTitle] = useState(() =>
    typeof initialDraft.taskTitle === 'string' ? initialDraft.taskTitle : ''
  );
  const [taskDesc, setTaskDesc] = useState(() =>
    typeof initialDraft.taskDesc === 'string' ? initialDraft.taskDesc : ''
  );
  const [saverType, setSaverType] = useState<SaverType>(() =>
    typeof initialDraft.saverType === 'string' ? (initialDraft.saverType as SaverType) : 'CUSTOM'
  );
  const [fiee, setFiee] = useState<FieeDimension>(() =>
    typeof initialDraft.fiee === 'string' ? (initialDraft.fiee as FieeDimension) : 'INTELECTUAL'
  );
  const [lifeArea, setLifeArea] = useState<LifeArea>(() =>
    typeof initialDraft.lifeArea === 'string' ? (initialDraft.lifeArea as LifeArea) : 'MENTALIDADE'
  );
  const [linkedGoalId, setLinkedGoalId] = useState<string>(() =>
    typeof initialDraft.linkedGoalId === 'string' ? initialDraft.linkedGoalId : ''
  );
  const [durationMinutes, setDurationMinutes] = useState(() =>
    typeof initialDraft.durationMinutes === 'number' ? initialDraft.durationMinutes : 10
  );
  const [sixMinDurationSeconds, setSixMinDurationSeconds] = useState(() =>
    typeof initialDraft.sixMinDurationSeconds === 'number' ? initialDraft.sixMinDurationSeconds : 60
  );
  const [scheduledTime, setScheduledTime] = useState(() =>
    typeof initialDraft.scheduledTime === 'string' ? initialDraft.scheduledTime : '06:35'
  );
  const [priority, setPriority] = useState<'essencial' | 'alta' | 'media'>(() =>
    initialDraft.priority === 'essencial' || initialDraft.priority === 'media'
      ? initialDraft.priority
      : 'alta'
  );
  const [targetMetricLabel, setTargetMetricLabel] = useState(() =>
    typeof initialDraft.targetMetricLabel === 'string' ? initialDraft.targetMetricLabel : 'minutos'
  );
  const [targetMetricValue, setTargetMetricValue] = useState(() =>
    typeof initialDraft.targetMetricValue === 'number' ? initialDraft.targetMetricValue : 10
  );
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>(() =>
    Array.isArray(initialDraft.daysOfWeek) ? (initialDraft.daysOfWeek as number[]) : [0, 1, 2, 3, 4, 5, 6]
  );
  const [subtasksText, setSubtasksText] = useState(() =>
    typeof initialDraft.subtasksText === 'string' ? initialDraft.subtasksText : ''
  );
  const [savingTask, setSavingTask] = useState(false);

  // Goal Form State (collapsed behind button by default, restored from draft if open)
  const [showGoalForm, setShowGoalForm] = useState(() => Boolean(initialDraft.showGoalForm));
  const [editingGoalId, setEditingGoalId] = useState<string | null>(() =>
    typeof initialDraft.editingGoalId === 'string' ? initialDraft.editingGoalId : null
  );
  const [goalTitle, setGoalTitle] = useState(() =>
    typeof initialDraft.goalTitle === 'string' ? initialDraft.goalTitle : ''
  );
  const [goalArea, setGoalArea] = useState<LifeArea>(() =>
    typeof initialDraft.goalArea === 'string' ? (initialDraft.goalArea as LifeArea) : 'CARREIRA'
  );
  const [goalCurrentScore, setGoalCurrentScore] = useState(() =>
    typeof initialDraft.goalCurrentScore === 'number' ? initialDraft.goalCurrentScore : 5
  );
  const [goalWhy, setGoalWhy] = useState(() =>
    typeof initialDraft.goalWhy === 'string' ? initialDraft.goalWhy : ''
  );
  const [goalIdentity, setGoalIdentity] = useState(() =>
    typeof initialDraft.goalIdentity === 'string' ? initialDraft.goalIdentity : ''
  );
  const [goalAction, setGoalAction] = useState(() =>
    typeof initialDraft.goalAction === 'string' ? initialDraft.goalAction : ''
  );
  const [goalFreq, setGoalFreq] = useState(() =>
    typeof initialDraft.goalFreq === 'string' ? initialDraft.goalFreq : 'Diário · Antes das 08:00'
  );
  const [goalDate, setGoalDate] = useState(() => {
    if (typeof initialDraft.goalDate === 'string' && initialDraft.goalDate) return initialDraft.goalDate;
    const dt = new Date();
    dt.setDate(dt.getDate() + 30);
    return getLocalIsoDate(dt);
  });
  const [goalProgress, setGoalProgress] = useState(() =>
    typeof initialDraft.goalProgress === 'number' ? initialDraft.goalProgress : 20
  );
  const [savingGoal, setSavingGoal] = useState(false);

  // Affirmation 5-step Form State (collapsed behind button by default, restored from draft if open)
  const [showAffForm, setShowAffForm] = useState(() => Boolean(initialDraft.showAffForm));
  const [editingAffId, setEditingAffId] = useState<string | null>(() =>
    typeof initialDraft.editingAffId === 'string' ? initialDraft.editingAffId : null
  );
  const [affArea, setAffArea] = useState<LifeArea>(() =>
    typeof initialDraft.affArea === 'string' ? (initialDraft.affArea as LifeArea) : 'MENTALIDADE'
  );
  const [whatIWant, setWhatIWant] = useState(() =>
    typeof initialDraft.whatIWant === 'string' ? initialDraft.whatIWant : ''
  );
  const [generatingAiAff, setGeneratingAiAff] = useState(false);
  const [aiAffNotice, setAiAffNotice] = useState<string | null>(null);
  const [whyIWantIt, setWhyIWantIt] = useState(() =>
    typeof initialDraft.whyIWantIt === 'string' ? initialDraft.whyIWantIt : ''
  );
  const [whoICommitToBe, setWhoICommitToBe] = useState(() =>
    typeof initialDraft.whoICommitToBe === 'string' ? initialDraft.whoICommitToBe : ''
  );
  const [whatICommitToDo, setWhatICommitToDo] = useState(() =>
    typeof initialDraft.whatICommitToDo === 'string' ? initialDraft.whatICommitToDo : ''
  );
  const [inspiringQuote, setInspiringQuote] = useState(() =>
    typeof initialDraft.inspiringQuote === 'string' ? initialDraft.inspiringQuote : ''
  );
  const [savingAff, setSavingAff] = useState(false);

  // Auto-save contínuo de rascunhos de criação/edição de Tarefas, Metas e Afirmações
  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        DRAFT_KEY,
        JSON.stringify({
          subTab,
          showTaskForm,
          editingTaskId,
          taskTitle,
          taskDesc,
          saverType,
          fiee,
          lifeArea,
          linkedGoalId,
          durationMinutes,
          sixMinDurationSeconds,
          scheduledTime,
          priority,
          targetMetricLabel,
          targetMetricValue,
          daysOfWeek,
          subtasksText,
          showGoalForm,
          editingGoalId,
          goalTitle,
          goalArea,
          goalCurrentScore,
          goalWhy,
          goalIdentity,
          goalAction,
          goalFreq,
          goalDate,
          goalProgress,
          showAffForm,
          editingAffId,
          affArea,
          whatIWant,
          whyIWantIt,
          whoICommitToBe,
          whatICommitToDo,
          inspiringQuote,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [
    subTab,
    showTaskForm,
    editingTaskId,
    taskTitle,
    taskDesc,
    saverType,
    fiee,
    lifeArea,
    linkedGoalId,
    durationMinutes,
    sixMinDurationSeconds,
    scheduledTime,
    priority,
    targetMetricLabel,
    targetMetricValue,
    daysOfWeek,
    subtasksText,
    showGoalForm,
    editingGoalId,
    goalTitle,
    goalArea,
    goalCurrentScore,
    goalWhy,
    goalIdentity,
    goalAction,
    goalFreq,
    goalDate,
    goalProgress,
    showAffForm,
    editingAffId,
    affArea,
    whatIWant,
    whyIWantIt,
    whoICommitToBe,
    whatICommitToDo,
    inspiringQuote,
  ]);

  function resetTaskForm() {
    setShowTaskForm(false);
    setEditingTaskId(null);
    setTaskTitle('');
    setTaskDesc('');
    setSaverType('CUSTOM');
    setFiee('INTELECTUAL');
    setLifeArea('MENTALIDADE');
    setLinkedGoalId('');
    setDurationMinutes(10);
    setSixMinDurationSeconds(60);
    setScheduledTime('06:35');
    setPriority('alta');
    setTargetMetricLabel('minutos');
    setTargetMetricValue(10);
    setDaysOfWeek([0, 1, 2, 3, 4, 5, 6]);
    setSubtasksText('');
    setTaskRoutineScope('daily');
    setTaskFormat('standard');
    setTaskYoutubeUrl('');
    setTaskReminderEnabled(false);
    setTaskReminderTime('');
  }

  function loadTaskForEdit(task: MorningTask) {
    setEditingTaskId(task.id);
    setTaskTitle(task.title);
    setTaskDesc(task.description);
    setSaverType(task.saverType);
    setFiee(task.fiee);
    setLifeArea(task.lifeArea);
    setLinkedGoalId(task.goalId || '');
    setDurationMinutes(task.durationMinutes);
    setSixMinDurationSeconds(task.sixMinDurationSeconds);
    setScheduledTime(task.scheduledTime);
    setPriority(task.priority);
    setTargetMetricLabel(task.targetMetricLabel);
    setTargetMetricValue(task.targetMetricValue);
    setDaysOfWeek(task.daysOfWeek);
    setSubtasksText(task.subtasks.map((s) => s.label).join('\n'));
    setTaskRoutineScope(task.isDefaultBookTask ? 'morning' : task.routineScope === 'daily' ? 'daily' : 'morning');
    setTaskFormat(task.taskFormat || 'standard');
    setTaskYoutubeUrl(task.youtubeUrl || '');
    setTaskReminderEnabled(Boolean(task.reminderEnabled));
    setTaskReminderTime(task.reminderTime || task.scheduledTime || '');
    setSubTab('tasks');
    setShowTaskForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleTaskSubmit(e: FormEvent) {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    setSavingTask(true);
    try {
      const existingTask = editingTaskId ? tasks.find((t) => t.id === editingTaskId) : undefined;
      const existingSubsByLabel = new Map(
        (existingTask?.subtasks || []).map((s) => [s.label.trim().toLowerCase(), s])
      );

      const usedSubIds = new Set<string>();
      const subtasks: SubtaskItem[] = subtasksText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((label, idx) => {
          const prev = existingSubsByLabel.get(label.toLowerCase());
          const candidateId = prev?.id && !usedSubIds.has(prev.id) ? prev.id : `sub-${Date.now()}-${idx}`;
          usedSubIds.add(candidateId);
          return {
            id: candidateId,
            label,
            done: prev?.done ?? false,
          };
        });

      const safeDays = daysOfWeek.length > 0 ? daysOfWeek : [0, 1, 2, 3, 4, 5, 6];
      const ytId = taskFormat === 'video_youtube' ? extractYouTubeVideoId(taskYoutubeUrl) : '';
      if (taskFormat === 'video_youtube' && !ytId) {
        window.alert('Cole um link válido do YouTube para tarefas do tipo Vídeo Guiado.');
        setSavingTask(false);
        return;
      }
      const payload: Partial<MorningTask> = {
        title: taskTitle.trim().slice(0, 140),
        description: taskDesc.trim().slice(0, 1000),
        saverType,
        fiee,
        lifeArea,
        goalId: linkedGoalId || null,
        durationMinutes: Math.min(180, Math.max(1, Math.round(durationMinutes || 1))),
        sixMinDurationSeconds: Math.min(300, Math.max(15, Math.round(sixMinDurationSeconds || 60))),
        scheduledTime,
        priority,
        targetMetricLabel: (targetMetricLabel.trim() || 'minutos').slice(0, 40),
        targetMetricValue: Math.max(1, Math.round(targetMetricValue || 1)),
        daysOfWeek: safeDays,
        subtasks,
        routineScope: existingTask?.isDefaultBookTask ? 'morning' : taskRoutineScope,
        taskFormat,
        youtubeUrl: taskFormat === 'video_youtube' ? taskYoutubeUrl.trim() : '',
        youtubeVideoId: ytId,
        reminderEnabled: taskReminderEnabled,
        reminderTime: taskReminderEnabled ? taskReminderTime || scheduledTime : '',
      };
      if (editingTaskId) {
        await onUpdateTask(editingTaskId, payload);
      } else {
        await onCreateTask(payload);
      }
      resetTaskForm();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Erro ao salvar tarefa matinal.');
    } finally {
      setSavingTask(false);
    }
  }

  function resetGoalForm() {
    setShowGoalForm(false);
    setEditingGoalId(null);
    setGoalTitle('');
    setGoalArea('CARREIRA');
    setGoalCurrentScore(5);
    setGoalWhy('');
    setGoalIdentity('');
    setGoalAction('');
    setGoalFreq('Diário · Antes das 08:00');
    const dt = new Date();
    dt.setDate(dt.getDate() + 30);
    setGoalDate(getLocalIsoDate(dt));
    setGoalProgress(20);
  }

  function loadGoalForEdit(goal: GoalLevel10) {
    setEditingGoalId(goal.id);
    setGoalTitle(goal.title);
    setGoalArea(goal.lifeArea);
    setGoalCurrentScore(goal.currentScore);
    setGoalWhy(goal.deepWhy);
    setGoalIdentity(goal.identityCommitment);
    setGoalAction(goal.committedAction);
    setGoalFreq(goal.frequencyLabel);
    setGoalDate(goal.targetDate);
    setGoalProgress(goal.progressPct);
    setShowGoalForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleGoalSubmit(e: FormEvent) {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    setSavingGoal(true);
    try {
      const payload: Partial<GoalLevel10> = {
        title: goalTitle.trim(),
        lifeArea: goalArea,
        currentScore: Math.min(10, Math.max(1, Math.round(goalCurrentScore || 1))),
        targetScore: 10,
        deepWhy: goalWhy.trim(),
        identityCommitment: goalIdentity.trim(),
        committedAction: goalAction.trim(),
        frequencyLabel: goalFreq.trim(),
        targetDate: goalDate,
        progressPct: Math.min(100, Math.max(0, Math.round(goalProgress || 0))),
      };
      if (editingGoalId) {
        await onUpdateGoal(editingGoalId, payload);
      } else {
        await onCreateGoal(payload);
      }
      resetGoalForm();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Erro ao salvar meta.');
    } finally {
      setSavingGoal(false);
    }
  }

  function resetAffForm() {
    setShowAffForm(false);
    setEditingAffId(null);
    setAffArea('MENTALIDADE');
    setWhatIWant('');
    setWhyIWantIt('');
    setWhoICommitToBe('');
    setWhatICommitToDo('');
    setInspiringQuote('');
  }

  function loadAffForEdit(aff: AffirmationItem) {
    setEditingAffId(aff.id);
    setAffArea(aff.lifeArea);
    setWhatIWant(aff.whatIWant);
    setWhyIWantIt(aff.whyIWantIt);
    setWhoICommitToBe(aff.whoICommitToBe);
    setWhatICommitToDo(aff.whatICommitToDo);
    setInspiringQuote(aff.inspiringQuote);
    setShowAffForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleAffirmationSubmit(e: FormEvent) {
    e.preventDefault();
    if (!whatIWant.trim()) return;
    setSavingAff(true);
    try {
      const payload: Partial<AffirmationItem> = {
        lifeArea: affArea,
        whatIWant: whatIWant.trim(),
        whyIWantIt: whyIWantIt.trim(),
        whoICommitToBe: whoICommitToBe.trim(),
        whatICommitToDo: whatICommitToDo.trim(),
        inspiringQuote: inspiringQuote.trim(),
      };
      if (editingAffId && onUpdateAffirmation) {
        await onUpdateAffirmation(editingAffId, payload);
      } else {
        await onCreateAffirmation(payload);
      }
      resetAffForm();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'Erro ao salvar afirmação.');
    } finally {
      setSavingAff(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Sub-navigation bar */}
      <div className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-4 sm:p-5">
        <div>
          <h1 className="font-display text-xl font-semibold sm:text-2xl">Ritual Matinal, Metas de Ápice &amp; Afirmações</h1>
          <p className="mt-1 text-xs opacity-75 sm:text-sm">
            Personalize seu Protocolo de Ativação (Mente e Corpo), vincule hábitos às suas metas e estruture afirmações em 5 passos.
          </p>
        </div>

        <div className="grid w-full grid-cols-3 rounded-xl border p-1 sm:flex sm:w-auto" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={() => setSubTab('tasks')}
            className={`min-h-[38px] rounded-lg px-2 py-2 text-center text-xs font-semibold transition sm:min-h-0 sm:px-3.5 ${
              subTab === 'tasks' ? 'accent-glow-btn' : 'opacity-75 hover:opacity-100'
            }`}
          >
            Tarefas ({tasks.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('goals')}
            className={`min-h-[38px] rounded-lg px-2 py-2 text-center text-xs font-semibold transition sm:min-h-0 sm:px-3.5 ${
              subTab === 'goals' ? 'accent-glow-btn' : 'opacity-75 hover:opacity-100'
            }`}
          >
            Metas ({goals.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('affirmations')}
            className={`min-h-[38px] rounded-lg px-2 py-2 text-center text-xs font-semibold transition sm:min-h-0 sm:px-3.5 ${
              subTab === 'affirmations' ? 'accent-glow-btn' : 'opacity-75 hover:opacity-100'
            }`}
          >
            Afirmações ({affirmations.length})
          </button>
        </div>
      </div>

      {subTab === 'tasks' && (
        <div className="space-y-4 sm:space-y-6">
          {/* Task Config Form (only rendered when creating or editing) */}
          {showTaskForm && (
            <form onSubmit={handleTaskSubmit} className="surface-card min-w-0 space-y-4 rounded-3xl p-4 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold">
                  {editingTaskId ? 'Editar Tarefa Matinal' : 'Nova Tarefa / Hábito Matinal'}
                </h2>
                <button
                  type="button"
                  onClick={resetTaskForm}
                  className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold opacity-80 transition hover:bg-white/5 hover:opacity-100"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <X className="h-3.5 w-3.5" />
                  Fechar
                </button>
              </div>

            <div>
              <label htmlFor="task-title" className="mb-1 block text-xs font-medium opacity-80">
                Título da tarefa
              </label>
              <input
                id="task-title"
                type="text"
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Ex.: Planejar as 3 prioridades do dia"
                className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="task-desc" className="mb-1 block text-xs font-medium opacity-80">
                Descrição e instrução prática
              </label>
              <textarea
                id="task-desc"
                rows={2}
                value={taskDesc}
                onChange={(e) => setTaskDesc(e.target.value)}
                placeholder="Como executar essa prática com excelência logo cedo..."
                className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="task-scope" className="mb-1 block text-xs font-medium opacity-80">
                  Tipo de Rotina
                </label>
                <select
                  id="task-scope"
                  value={taskRoutineScope}
                  disabled={Boolean(editingTaskId && tasks.find((t) => t.id === editingTaskId)?.isDefaultBookTask)}
                  onChange={(e) => setTaskRoutineScope(e.target.value as RoutineScope)}
                  className="w-full rounded-xl border bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none disabled:opacity-60"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <option value="daily">Rotina Diária (não influencia na ofensiva)</option>
                  <option value="morning">Guia Matinal (conta para a ofensiva)</option>
                </select>
              </div>
              <div>
                <label htmlFor="task-format" className="mb-1 block text-xs font-medium opacity-80">
                  Formato de Execução
                </label>
                <select
                  id="task-format"
                  value={taskFormat}
                  onChange={(e) => setTaskFormat(e.target.value as TaskFormat)}
                  className="w-full rounded-xl border bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <option value="standard">Padrão</option>
                  <option value="timer_exercise">Exercício / Cronômetro</option>
                  <option value="video_youtube">Vídeo YouTube Guiado (cliques bloqueados)</option>
                  <option value="reading">Leitura</option>
                  <option value="writing">Escrita / Reflexão</option>
                  <option value="affirmation">Afirmação</option>
                  <option value="checklist">Checklist Rápido</option>
                </select>
              </div>
            </div>

            {taskFormat === 'video_youtube' && (
              <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-3">
                <label htmlFor="task-yt-url" className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                  <Youtube className="h-3.5 w-3.5" />
                  Link do Vídeo do YouTube (Yoga, Meditação, etc.)
                </label>
                <input
                  id="task-yt-url"
                  type="url"
                  value={taskYoutubeUrl}
                  onChange={(e) => setTaskYoutubeUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=... ou https://youtu.be/..."
                  className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="task-saver" className="mb-1 block text-xs font-medium opacity-80">
                  Pilar do Protocolo de Ativação
                </label>
                <select
                  id="task-saver"
                  value={saverType}
                  onChange={(e) => setSaverType(e.target.value as SaverType)}
                  className="w-full rounded-xl border bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  {Object.entries(SAVER_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.letter} · {v.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="task-fiee" className="mb-1 block text-xs font-medium opacity-80">
                  Eixo Vital (Mente &amp; Corpo)
                </label>
                <select
                  id="task-fiee"
                  value={fiee}
                  onChange={(e) => setFiee(e.target.value as FieeDimension)}
                  className="w-full rounded-xl border bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  {Object.entries(FIEE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="task-area" className="mb-1 block text-xs font-medium opacity-80">
                  Área da vida
                </label>
                <select
                  id="task-area"
                  value={lifeArea}
                  onChange={(e) => setLifeArea(e.target.value as LifeArea)}
                  className="w-full rounded-xl border bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  {Object.entries(LIFE_AREA_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="task-goal" className="mb-1 block text-xs font-medium opacity-80">
                  Vincular à Meta de Ápice
                </label>
                <select
                  id="task-goal"
                  value={linkedGoalId}
                  onChange={(e) => setLinkedGoalId(e.target.value)}
                  className="w-full rounded-xl border bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <option value="">Sem vínculo específico</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="task-dur" className="mb-1 block text-xs font-medium opacity-80">
                  Minutos
                </label>
                <input
                  id="task-dur"
                  type="number"
                  min={1}
                  max={180}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="min-h-[42px] w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none sm:min-h-0"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
              <div>
                <label htmlFor="task-6min" className="mb-1 block text-xs font-medium opacity-80">
                  Modo 6m (seg)
                </label>
                <input
                  id="task-6min"
                  type="number"
                  min={15}
                  max={300}
                  value={sixMinDurationSeconds}
                  onChange={(e) => setSixMinDurationSeconds(Number(e.target.value))}
                  className="min-h-[42px] w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none sm:min-h-0"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="task-time" className="mb-1 block text-xs font-medium opacity-80">
                  Horário
                </label>
                <input
                  id="task-time"
                  type="time"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none sm:min-h-0"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor="task-prio" className="mb-1 block text-xs font-medium opacity-80">
                  Prioridade
                </label>
                <select
                  id="task-prio"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as 'essencial' | 'alta' | 'media')}
                  className="w-full rounded-xl border bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <option value="essencial">Essencial</option>
                  <option value="alta">Alta</option>
                  <option value="media">Média</option>
                </select>
              </div>
              <div>
                <label htmlFor="task-metric-val" className="mb-1 block text-xs font-medium opacity-80">
                  Meta numérica
                </label>
                <input
                  id="task-metric-val"
                  type="number"
                  min={1}
                  value={targetMetricValue}
                  onChange={(e) => setTargetMetricValue(Number(e.target.value))}
                  className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
              <div>
                <label htmlFor="task-metric-lbl" className="mb-1 block text-xs font-medium opacity-80">
                  Unidade
                </label>
                <input
                  id="task-metric-lbl"
                  type="text"
                  value={targetMetricLabel}
                  onChange={(e) => setTargetMetricLabel(e.target.value)}
                  placeholder="páginas / min"
                  className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium opacity-80">Dias da semana</span>
              <div className="flex flex-wrap gap-1.5">
                {WEEK_DAYS.map((d) => {
                  const selected = daysOfWeek.includes(d.id);
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() =>
                        setDaysOfWeek((prev) =>
                          prev.includes(d.id) ? prev.filter((x) => x !== d.id) : [...prev, d.id].sort()
                        )
                      }
                      className={`min-h-[36px] min-w-[42px] rounded-lg border px-2.5 py-1 text-xs font-semibold transition sm:min-h-0 sm:min-w-0 ${
                        selected ? 'accent-glow-btn border-transparent' : 'opacity-70 hover:opacity-100'
                      }`}
                      style={!selected ? { borderColor: 'var(--border-subtle)' } : undefined}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="task-subtasks" className="mb-1 block text-xs font-medium opacity-80">
                Subetapas (uma por linha)
              </label>
              <textarea
                id="task-subtasks"
                rows={2}
                value={subtasksText}
                onChange={(e) => setSubtasksText(e.target.value)}
                placeholder="Ex.: Preparar caderno&#10;Desligar notificações"
                className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <button
              type="submit"
              disabled={savingTask}
              className="accent-glow-btn flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition sm:min-h-0"
            >
              <Plus className="h-4 w-4" />
              {savingTask ? 'Salvando...' : editingTaskId ? 'Salvar Alterações da Tarefa' : 'Adicionar Tarefa à Rotina'}
            </button>
          </form>
          )}

          {/* Existing Tasks List */}
          <div className="surface-card min-w-0 space-y-3 rounded-3xl p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold">Estrutura Atual da Rotina</h2>
                <p className="mt-0.5 text-[11px] opacity-70">
                  Use as setas <strong>↑ / ↓</strong> para escolher a ordem do Guia Matinal e da Rotina Diária. Apenas tarefas <strong>Matinais</strong> contam para a ofensiva.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onOpenGuide && (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenGuide('morning')}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-300 transition hover:bg-amber-500/20"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Guia Matinal
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenGuide('daily')}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-500/10 px-3 py-1.5 text-xs font-bold text-sky-300 transition hover:bg-sky-500/20"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      Guia Diário
                    </button>
                  </>
                )}
                {onBulkCreateTasks && (
                  <button
                    type="button"
                    onClick={() => setBulkWizardOpen(true)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition hover:bg-white/5"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    <Layers className="h-4 w-4 text-accent" />
                    Adicionar em Massa
                    {hasBulkTaskDraft(userId) && (
                      <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                        Rascunho
                      </span>
                    )}
                  </button>
                )}
                {!showTaskForm && (
                  <button
                    type="button"
                    onClick={() => {
                      resetTaskForm();
                      setShowTaskForm(true);
                    }}
                    className="accent-glow-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition active:scale-95"
                  >
                    <Plus className="h-4 w-4" />
                    Nova Tarefa / Hábito
                  </button>
                )}
              </div>
            </div>

            {/* Scope Filter Pills: Misturadas vs Separadas */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: `Todas (${sortedTasks.length})` },
                  { id: 'morning', label: `☀️ Guia Matinal · Ofensiva (${morningCount})` },
                  { id: 'daily', label: `📋 Rotina Diária · Livre (${dailyOnlyCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRoutineScopeFilter(tab.id)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                    routineScopeFilter === tab.id
                      ? 'border-[var(--accent)] bg-accent-soft text-accent'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{
                    borderColor:
                      routineScopeFilter === tab.id ? 'var(--accent)' : 'var(--border-subtle)',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {shareNotice && <p className="text-xs font-medium text-accent">{shareNotice}</p>}
            <div className="space-y-3">
              {visibleRoutineTasks.map((task, idx) => {
                const shareTask = shareableAchievements.find((a) => a.taskId === task.id);
                const isMorning = isMorningStreakTask(task);
                return (
                  <div
                    key={task.id}
                    className={`rounded-2xl border p-4 transition ${!task.active ? 'opacity-55' : ''}`}
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-tabular flex h-5 w-5 items-center justify-center rounded-md bg-white/10 text-[10px] font-extrabold opacity-80">
                            {idx + 1}
                          </span>
                          <span className="font-mono-tabular text-xs font-bold text-accent">
                            {SAVER_LABELS[task.saverType].letter}
                          </span>
                          <h3 className="text-sm font-semibold">{task.title}</h3>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                              isMorning
                                ? 'border-amber-400/40 bg-amber-500/15 text-amber-300'
                                : 'border-sky-400/40 bg-sky-500/15 text-sky-300'
                            }`}
                          >
                            {isMorning ? '☀️ Matinal · Ofensiva' : '📋 Diária · Livre'}
                          </span>
                          {task.taskFormat === 'video_youtube' && task.youtubeVideoId && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                              <Youtube className="h-3 w-3" />
                              Vídeo Guiado
                            </span>
                          )}
                          {task.reminderEnabled && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                              <Bell className="h-3 w-3" />
                              {task.reminderTime || task.scheduledTime}
                            </span>
                          )}
                          <span className="font-mono-tabular inline-flex items-center gap-1 rounded-full border border-amber-400/45 bg-amber-500/15 px-2 py-0.5 text-[10px] font-extrabold text-amber-500 dark:text-amber-300">
                            <GoldNuggetIcon className="h-3 w-3" />
                            +{GOLD_REWARDS.TASK_COMPLETED} Gold
                          </span>
                          <span className="font-mono-tabular text-xs opacity-65">
                            {task.scheduledTime} · {task.durationMinutes} min · {FIEE_LABELS[task.fiee]}
                          </span>
                        </div>
                        <p className="mt-1 text-xs opacity-75">{task.description}</p>
                        <p className="mt-1.5 text-[11px] opacity-65">
                          Meta: {task.targetMetricValue} {task.targetMetricLabel} · Área:{' '}
                          {LIFE_AREA_LABELS[task.lifeArea]}
                          {task.isDefaultBookTask ? ' · Protocolo base' : ' · Personalizada'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {onReorderTasks && (
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              disabled={reordering || idx === 0}
                              onClick={() => void handleMoveTask(task.id, -1)}
                              aria-label={`Mover ${task.title} para cima`}
                              className="rounded-lg border p-1.5 transition hover:bg-white/5 disabled:opacity-30"
                              style={{ borderColor: 'var(--border-subtle)' }}
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={reordering || idx === visibleRoutineTasks.length - 1}
                              onClick={() => void handleMoveTask(task.id, 1)}
                              aria-label={`Mover ${task.title} para baixo`}
                              className="rounded-lg border p-1.5 transition hover:bg-white/5 disabled:opacity-30"
                              style={{ borderColor: 'var(--border-subtle)' }}
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => onUpdateTask(task.id, { active: !task.active })}
                          className="rounded-lg border px-2.5 py-1 text-xs font-semibold transition hover:bg-white/5"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          {task.active ? 'Ativa' : 'Pausada'}
                        </button>
                        <button
                          type="button"
                          onClick={() => loadTaskForEdit(task)}
                          aria-label={`Editar tarefa ${task.title}`}
                          className="rounded-lg border p-1.5 transition hover:bg-white/5"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {!task.isDefaultBookTask && (
                          <button
                            type="button"
                            onClick={() => {
                              if (!window.confirm(`Excluir permanentemente a tarefa "${task.title}"?`)) return;
                              if (editingTaskId === task.id) resetTaskForm();
                              void onDeleteTask(task.id).catch(() => {});
                            }}
                            aria-label={`Excluir tarefa ${task.title}`}
                            className="rounded-lg border p-1.5 text-red-400 transition hover:bg-red-500/10"
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {shareTask && shareEnabled && (
                      <div className="mt-3 flex items-center justify-between gap-2 border-t pt-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
                        <span className="font-mono-tabular text-[11px] opacity-70">
                          Realizada em {shareTask.achievedDate.split('-').reverse().slice(0, 2).join('/')}
                        </span>
                        {shareTask.alreadyShared ? (
                          <span className="font-mono-tabular inline-flex items-center gap-1 text-[11px] font-semibold text-accent">
                            <Check className="h-3.5 w-3.5" />
                            Compartilhada este mês
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={sharingKey === shareTask.key}
                            onClick={() => handleShareItem(shareTask.key)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold transition hover:bg-white/5"
                            style={{ borderColor: 'var(--border-strong)' }}
                          >
                            <Share2 className="h-3.5 w-3.5 text-accent" />
                            {sharingKey === shareTask.key ? 'Compartilhando...' : 'Compartilhar conquista'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {subTab === 'goals' && (
        <div className="space-y-4 sm:space-y-6">
          {showGoalForm && (
            <form onSubmit={handleGoalSubmit} className="surface-card min-w-0 space-y-4 rounded-3xl p-4 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold">
                  {editingGoalId ? 'Editar Meta de Ápice' : 'Nova Meta de Ápice'}
                </h2>
                <button
                  type="button"
                  onClick={resetGoalForm}
                  className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold opacity-80 transition hover:bg-white/5 hover:opacity-100"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <X className="h-3.5 w-3.5" />
                  Fechar
                </button>
              </div>

            <div>
              <label htmlFor="goal-title" className="mb-1 block text-xs font-medium opacity-80">
                Objetivo claro (Escala 10)
              </label>
              <input
                id="goal-title"
                type="text"
                required
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="Ex.: Ler 18 livros e alcançar 10% de reserva de caixa"
                className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="goal-area" className="mb-1 block text-xs font-medium opacity-80">
                  Área da vida
                </label>
                <select
                  id="goal-area"
                  value={goalArea}
                  onChange={(e) => setGoalArea(e.target.value as LifeArea)}
                  className="w-full rounded-xl border bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  {Object.entries(LIFE_AREA_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="goal-score" className="mb-1 block text-xs font-medium opacity-80">
                  Nota atual (1 a 10)
                </label>
                <input
                  id="goal-score"
                  type="number"
                  min={1}
                  max={10}
                  value={goalCurrentScore}
                  onChange={(e) => setGoalCurrentScore(Number(e.target.value))}
                  className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="goal-why" className="mb-1 block text-xs font-medium opacity-80">
                Por que profundo (Propósito emocional)
              </label>
              <textarea
                id="goal-why"
                rows={2}
                value={goalWhy}
                onChange={(e) => setGoalWhy(e.target.value)}
                placeholder="O que muda na sua vida e na de quem você ama ao atingir seu Ápice..."
                className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="goal-identity" className="mb-1 block text-xs font-medium opacity-80">
                Quem você se compromete a ser
              </label>
              <input
                id="goal-identity"
                type="text"
                value={goalIdentity}
                onChange={(e) => setGoalIdentity(e.target.value)}
                placeholder="Ex.: Alguém disciplinado, sereno e confiável"
                className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="goal-action" className="mb-1 block text-xs font-medium opacity-80">
                Ação diária comprometida
              </label>
              <input
                id="goal-action"
                type="text"
                value={goalAction}
                onChange={(e) => setGoalAction(e.target.value)}
                placeholder="Ex.: 30 min de bloco estratégico antes das 9h"
                className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="goal-freq" className="mb-1 block text-xs font-medium opacity-80">
                  Cadência
                </label>
                <input
                  id="goal-freq"
                  type="text"
                  value={goalFreq}
                  onChange={(e) => setGoalFreq(e.target.value)}
                  className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
              <div>
                <label htmlFor="goal-date" className="mb-1 block text-xs font-medium opacity-80">
                  Data alvo
                </label>
                <input
                  id="goal-date"
                  type="date"
                  value={goalDate}
                  onChange={(e) => setGoalDate(e.target.value)}
                  className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="goal-prog" className="mb-1 flex justify-between text-xs font-medium opacity-80">
                <span>Progresso atual</span>
                <span className="font-mono-tabular text-accent">{goalProgress}%</span>
              </label>
              <input
                id="goal-prog"
                type="range"
                min={0}
                max={100}
                value={goalProgress}
                onChange={(e) => setGoalProgress(Number(e.target.value))}
                className="w-full accent-[var(--accent)]"
              />
            </div>

            <button
              type="submit"
              disabled={savingGoal}
              className="accent-glow-btn flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
            >
              <Target className="h-4 w-4" />
              {savingGoal ? 'Salvando...' : editingGoalId ? 'Atualizar Meta de Ápice' : 'Criar Meta de Ápice'}
            </button>
          </form>
          )}

          <div className="surface-card min-w-0 space-y-4 rounded-3xl p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold">Suas Metas de Ápice</h2>
              {!showGoalForm && (
                <button
                  type="button"
                  onClick={() => {
                    resetGoalForm();
                    setShowGoalForm(true);
                  }}
                  className="accent-glow-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition active:scale-95"
                >
                  <Plus className="h-4 w-4" />
                  Nova Meta de Ápice
                </button>
              )}
            </div>
            {shareNotice && <p className="text-xs font-medium text-accent">{shareNotice}</p>}
            {goals.map((g) => {
              const shareGoal = shareableAchievements.find((a) => a.goalId === g.id);
              const goalReward = computeGoalGoldReward({
                targetDate: g.targetDate,
                frequencyLabel: g.frequencyLabel,
                title: g.title,
              });
              return (
                <div
                  key={g.id}
                  className="space-y-2.5 rounded-2xl border p-4"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-mono-tabular text-xs text-accent">
                          {LIFE_AREA_LABELS[g.lifeArea]} · Nota {g.currentScore}/10 → {g.targetScore}/10 · Prazo {g.targetDate}
                        </p>
                        <span className="font-mono-tabular inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-500 dark:text-amber-300">
                          <GoldNuggetIcon className="h-3 w-3" />
                          +{goalReward.gold} Gold ({goalReward.months} {goalReward.months === 1 ? 'mês' : 'meses'})
                        </span>
                      </div>
                      <h3 className="mt-0.5 text-base font-semibold">{g.title}</h3>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => loadGoalForEdit(g)}
                        aria-label={`Editar meta ${g.title}`}
                        className="rounded-lg border p-1.5 hover:bg-white/5"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!window.confirm(`Excluir permanentemente a meta "${g.title}"?`)) return;
                          if (editingGoalId === g.id) resetGoalForm();
                          void onDeleteGoal(g.id).catch(() => {});
                        }}
                        aria-label={`Excluir meta ${g.title}`}
                        className="rounded-lg border p-1.5 text-red-400 hover:bg-red-500/10"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  {g.deepWhy && <p className="text-xs opacity-80"><strong>Por quê:</strong> {g.deepWhy}</p>}
                  {g.identityCommitment && (
                    <p className="text-xs opacity-80"><strong>Identidade:</strong> {g.identityCommitment}</p>
                  )}
                  {g.committedAction && (
                    <p className="text-xs opacity-80"><strong>Ação:</strong> {g.committedAction} ({g.frequencyLabel})</p>
                  )}
                  <div className="flex items-center gap-3 pt-1">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${g.progressPct}%`, backgroundColor: 'var(--accent)' }}
                      />
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-accent">{g.progressPct}%</span>
                    <button
                      type="button"
                      disabled={updatingGoalId === g.id || g.progressPct >= 100}
                      onClick={async () => {
                        if (updatingGoalId) return;
                        setUpdatingGoalId(g.id);
                        try {
                          await onUpdateGoal(g.id, { progressPct: Math.min(100, g.progressPct + 10) });
                        } catch (err) {
                          setShareNotice(
                            err instanceof Error ? err.message : 'Erro ao atualizar progresso da meta.'
                          );
                        } finally {
                          setUpdatingGoalId(null);
                        }
                      }}
                      className="rounded-lg border px-2 py-1 text-[11px] font-semibold hover:bg-white/5 disabled:opacity-45"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      {updatingGoalId === g.id ? '...' : '+10%'}
                    </button>
                  </div>

                  {shareGoal && shareEnabled && (
                    <div className="flex items-center justify-end border-t pt-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
                      {shareGoal.alreadyShared ? (
                        <span className="font-mono-tabular inline-flex items-center gap-1 text-[11px] font-semibold text-accent">
                          <Check className="h-3.5 w-3.5" />
                          Compartilhada este mês
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={sharingKey === shareGoal.key}
                          onClick={() => handleShareItem(shareGoal.key)}
                          className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold transition hover:bg-white/5"
                          style={{ borderColor: 'var(--border-strong)' }}
                        >
                          <Share2 className="h-3.5 w-3.5 text-accent" />
                          {sharingKey === shareGoal.key ? 'Compartilhando...' : 'Compartilhar conquista'}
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

      {subTab === 'affirmations' && (
        <div className="space-y-4 sm:space-y-6">
          {showAffForm && (
            <form onSubmit={handleAffirmationSubmit} className="surface-card min-w-0 space-y-4 rounded-3xl p-4 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold">
                  {editingAffId ? 'Editar Afirmação (5 Passos)' : 'Nova Afirmação Estruturada (5 Passos)'}
                </h2>
                <button
                  type="button"
                  onClick={resetAffForm}
                  className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold opacity-80 transition hover:bg-white/5 hover:opacity-100"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <X className="h-3.5 w-3.5" />
                  Fechar
                </button>
              </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs opacity-75">
                Afirmações orientadas à ação e identidade alinham seu foco mental aos seus compromissos reais.
              </p>
              <button
                type="button"
                disabled={generatingAiAff}
                onClick={async () => {
                  if (generatingAiAff) return;
                  setGeneratingAiAff(true);
                  setAiAffNotice(null);
                  try {
                    triggerHaptic('medium');
                    const matchedGoal =
                      goals.find((g) => g.lifeArea === affArea && g.status === 'active') ??
                      goals.find((g) => g.status === 'active') ??
                      goals[0];
                    const res = await generateAiAffirmation({
                      goalId: matchedGoal?.id,
                      goalTitle: whatIWant.trim() || matchedGoal?.title,
                      lifeAreaLabel: LIFE_AREA_LABELS[affArea],
                      deepWhy: whyIWantIt.trim() || matchedGoal?.deepWhy,
                      identityCommitment: whoICommitToBe.trim() || matchedGoal?.identityCommitment,
                    });
                    setWhatIWant(res.whatIWant);
                    setWhyIWantIt(res.whyIWantIt);
                    setWhoICommitToBe(res.whoICommitToBe);
                    setWhatICommitToDo(res.whatICommitToDo);
                    setInspiringQuote(res.inspiringQuote);
                    triggerHaptic('success');
                    setAiAffNotice(
                      matchedGoal
                        ? `✨ Gerada com IA a partir da meta "${matchedGoal.title}". Revise e salve!`
                        : '✨ Afirmação de identidade gerada com IA! Revise e salve.'
                    );
                  } catch (err) {
                    triggerHaptic('error');
                    setAiAffNotice(
                      err instanceof Error ? err.message : 'Falha ao gerar afirmação com IA.'
                    );
                  } finally {
                    setGeneratingAiAff(false);
                  }
                }}
                className="accent-glow-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold shadow-sm transition active:scale-95 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{generatingAiAff ? 'Gerando com IA...' : 'Gerar Afirmação com IA'}</span>
              </button>
            </div>
            {aiAffNotice && (
              <p className="rounded-xl border border-indigo-400/35 bg-indigo-500/10 px-3 py-2 text-xs font-medium text-indigo-200">
                {aiAffNotice}
              </p>
            )}

            <div>
              <label htmlFor="aff-area" className="mb-1 block text-xs font-medium opacity-80">
                Área da vida
              </label>
              <select
                id="aff-area"
                value={affArea}
                onChange={(e) => setAffArea(e.target.value as LifeArea)}
                className="w-full rounded-xl border bg-[var(--bg-elevated)] px-3 py-2 text-sm outline-none"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                {Object.entries(LIFE_AREA_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="aff-1" className="mb-1 block text-xs font-medium opacity-80">
                1. O que você realmente quer
              </label>
              <input
                id="aff-1"
                type="text"
                required
                value={whatIWant}
                onChange={(e) => setWhatIWant(e.target.value)}
                placeholder="Ex.: Ter vitalidade e foco inabalável durante toda a manhã."
                className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="aff-2" className="mb-1 block text-xs font-medium opacity-80">
                2. Por que você quer isso
              </label>
              <input
                id="aff-2"
                type="text"
                value={whyIWantIt}
                onChange={(e) => setWhyIWantIt(e.target.value)}
                placeholder="Ex.: Para produzir meu melhor trabalho e estar presente com minha família."
                className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="aff-3" className="mb-1 block text-xs font-medium opacity-80">
                3. Quem você se compromete a ser
              </label>
              <input
                id="aff-3"
                type="text"
                value={whoICommitToBe}
                onChange={(e) => setWhoICommitToBe(e.target.value)}
                placeholder="Ex.: Uma pessoa disciplinada que age apesar da preguiça."
                className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="aff-4" className="mb-1 block text-xs font-medium opacity-80">
                4. O que se compromete a fazer (ação concreta)
              </label>
              <input
                id="aff-4"
                type="text"
                value={whatICommitToDo}
                onChange={(e) => setWhatICommitToDo(e.target.value)}
                placeholder="Ex.: Acordar às 05:30 e concluir o Protocolo de Ativação antes de olhar o celular."
                className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="aff-5" className="mb-1 block text-xs font-medium opacity-80">
                5. Citação ou princípio âncora
              </label>
              <input
                id="aff-5"
                type="text"
                value={inspiringQuote}
                onChange={(e) => setInspiringQuote(e.target.value)}
                placeholder="Ex.: Tudo o que você precisa já está dentro de você."
                className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={savingAff}
                className="accent-glow-btn flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold"
              >
                <Sparkles className="h-4 w-4" />
                {savingAff
                  ? 'Salvando...'
                  : editingAffId
                    ? 'Atualizar Afirmação'
                    : 'Salvar Afirmação Estruturada'}
              </button>
              {editingAffId && (
                <button
                  type="button"
                  onClick={resetAffForm}
                  className="rounded-xl border px-3 py-2.5 text-xs font-semibold hover:bg-white/5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  Cancelar
                </button>
              )}
            </div>
          </form>
          )}

          <div className="surface-card min-w-0 space-y-4 rounded-3xl p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold">Biblioteca Pessoal de Afirmações</h2>
              {!showAffForm && (
                <button
                  type="button"
                  onClick={() => {
                    resetAffForm();
                    setShowAffForm(true);
                  }}
                  className="accent-glow-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition active:scale-95"
                >
                  <Plus className="h-4 w-4" />
                  Nova Afirmação
                </button>
              )}
            </div>
            {affirmations.map((a) => (
              <div
                key={a.id}
                className="space-y-2 rounded-2xl border p-5"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="font-mono-tabular text-xs font-semibold text-accent uppercase">
                    {LIFE_AREA_LABELS[a.lifeArea]}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {onUpdateAffirmation && (
                      <button
                        type="button"
                        onClick={() => loadAffForEdit(a)}
                        aria-label="Editar afirmação"
                        className="rounded-lg border p-1.5 hover:bg-white/5"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (!window.confirm('Excluir permanentemente esta afirmação?')) return;
                        if (editingAffId === a.id) resetAffForm();
                        void onDeleteAffirmation(a.id).catch(() => {});
                      }}
                      aria-label="Excluir afirmação"
                      className="rounded-lg border p-1.5 text-red-400 hover:bg-red-500/10"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-sm font-semibold">“{a.whatIWant}”</p>
                {a.whyIWantIt && <p className="text-xs opacity-80"><strong>Por quê:</strong> {a.whyIWantIt}</p>}
                {a.whoICommitToBe && (
                  <p className="text-xs opacity-80"><strong>Identidade:</strong> {a.whoICommitToBe}</p>
                )}
                {a.whatICommitToDo && (
                  <p className="text-xs opacity-80"><strong>Compromisso diário:</strong> {a.whatICommitToDo}</p>
                )}
                {a.inspiringQuote && (
                  <p className="flex items-center gap-1.5 pt-1 text-xs italic opacity-75">
                    <CheckCircle2 className="h-3.5 w-3.5 text-accent" /> {a.inspiringQuote}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {onBulkCreateTasks && (
        <BulkTaskWizardModal
          open={bulkWizardOpen}
          userId={userId}
          existingTasks={tasks}
          onClose={() => setBulkWizardOpen(false)}
          onSubmitBulk={onBulkCreateTasks}
        />
      )}
    </div>
  );
}
