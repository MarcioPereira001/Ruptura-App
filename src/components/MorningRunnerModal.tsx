import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Wind, X } from 'lucide-react';
import type { AffirmationItem, GoalLevel10, MorningTask } from '../types/miracle';
import { SAVER_LABELS } from '../utils/themes';

interface MorningRunnerModalProps {
  open: boolean;
  mode: 'full' | 'six_min';
  tasks: MorningTask[];
  completedTaskIds: string[];
  affirmations: AffirmationItem[];
  goals: GoalLevel10[];
  onClose: () => void;
  onCompleteTask: (taskId: string, minutesFocused: number) => Promise<void>;
  onUpdateTask?: (id: string, payload: Partial<MorningTask>) => Promise<void>;
  onOpenJournal: () => void;
}

export function MorningRunnerModal({
  open,
  mode,
  tasks,
  completedTaskIds,
  affirmations,
  goals,
  onClose,
  onCompleteTask,
  onUpdateTask,
  onOpenJournal,
}: MorningRunnerModalProps) {
  const activeTasks = useMemo(() => tasks.filter((t) => t.active), [tasks]);
  const [stepIndex, setStepIndex] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [running, setRunning] = useState(true);
  const [breathTick, setBreathTick] = useState(0);
  const [saving, setSaving] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const endAtRef = useRef<number | null>(null);

  const safeStepIndex = activeTasks.length > 0 ? Math.min(stepIndex, activeTasks.length - 1) : 0;
  const currentTask = activeTasks[safeStepIndex];

  useEffect(() => {
    if (open) {
      setStepIndex(0);
      setStepError(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !currentTask) return;
    const initialSeconds =
      mode === 'six_min' ? currentTask.sixMinDurationSeconds : currentTask.durationMinutes * 60;
    setSecondsLeft(initialSeconds);
    endAtRef.current = Date.now() + initialSeconds * 1000;
    setRunning(true);
    setStepError(null);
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
      setBreathTick((prev) => prev + 1);
    };
    const timer = window.setInterval(syncRemaining, 1000);
    const onVis = () => {
      if (document.visibilityState === 'visible') syncRemaining();
    };
    document.addEventListener('visibilitychange', onVis);

    let wakeLockSentinel: { release: () => Promise<void> } | null = null;
    const navWake = (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    if (navWake?.request) {
      void navWake
        .request('screen')
        .then((s) => {
          wakeLockSentinel = s;
        })
        .catch(() => {});
    }

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
      void wakeLockSentinel?.release().catch(() => {});
    };
  }, [open, running]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open || !currentTask) return null;

  const isCompleted = completedTaskIds.includes(currentTask.id);
  const totalSeconds =
    mode === 'six_min' ? currentTask.sixMinDurationSeconds : currentTask.durationMinutes * 60;
  const elapsedPct = Math.min(100, Math.round(((totalSeconds - secondsLeft) / Math.max(1, totalSeconds)) * 100));

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  // 3-3-3 breathing cycle (9 seconds total)
  const breathPhaseIndex = breathTick % 9;
  const breathLabel =
    breathPhaseIndex < 3
      ? 'Inspire profundamente (3s)'
      : breathPhaseIndex < 6
        ? 'Segure o ar com calma (3s)'
        : 'Expire devagar soltando tensões (3s)';

  async function handleFinishCurrentStep() {
    if (!currentTask) return;
    setSaving(true);
    setStepError(null);
    try {
      const focusedMins = Math.max(1, Math.round((totalSeconds - secondsLeft) / 60) || 1);
      if (!isCompleted) {
        await onCompleteTask(currentTask.id, focusedMins);
      }
      if (safeStepIndex < activeTasks.length - 1) {
        setStepIndex(safeStepIndex + 1);
      } else {
        onClose();
        if (currentTask.saverType === 'SCRIBING') {
          onOpenJournal();
        }
      }
    } catch (err) {
      setStepError(err instanceof Error ? err.message : 'Erro ao concluir etapa. Tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Modo Guiado do Protocolo de Ativação"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-md sm:items-center sm:p-4"
    >
      <div className="surface-elevated mobile-sheet-pad relative max-h-[94dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl p-5 sm:rounded-3xl sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono-tabular text-xs font-medium tracking-wider text-accent uppercase">
              Etapa {safeStepIndex + 1} de {activeTasks.length} ·{' '}
              {mode === 'six_min' ? 'Ritual Express (6 Minutos)' : 'Ritual Completo'}
            </p>
            {stepError && (
              <p className="mt-1 text-xs font-semibold text-rose-400">{stepError}</p>
            )}
            <h2 className="font-display mt-1 text-2xl font-semibold sm:text-3xl">
              {SAVER_LABELS[currentTask.saverType].letter} — {currentTask.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modo guiado"
            className="rounded-xl border p-2 opacity-75 transition hover:opacity-100"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${elapsedPct}%`, backgroundColor: 'var(--accent)' }}
          />
        </div>

        {/* Timer + Controls */}
        <div className="surface-card mt-6 flex flex-col items-center justify-between gap-4 rounded-2xl p-5 sm:flex-row">
          <div>
            <span className="text-xs opacity-70">Cronômetro da etapa</span>
            <div className="font-mono-tabular text-4xl font-semibold tracking-tight sm:text-5xl">
              {mins}:{secs}
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition hover:bg-white/5"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {running ? 'Pausar' : 'Retomar'}
            </button>
            <button
              type="button"
              onClick={() => setSecondsLeft(totalSeconds)}
              aria-label="Reiniciar cronômetro"
              className="rounded-xl border p-2.5 transition hover:bg-white/5"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Contextual Guidance per Activation Pillar */}
        <div className="mt-5 space-y-4">
          <p className="text-sm leading-relaxed opacity-85">{currentTask.description}</p>

          {currentTask.subtasks && currentTask.subtasks.length > 0 && (
            <div className="surface-card space-y-2 rounded-2xl p-4">
              <p className="text-xs font-semibold text-accent uppercase">
                Subtarefas desta prática ({currentTask.subtasks.filter((s) => s.done).length}/
                {currentTask.subtasks.length})
              </p>
              <div className="space-y-1.5">
                {currentTask.subtasks.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    disabled={!onUpdateTask}
                    onClick={async () => {
                      if (!onUpdateTask) return;
                      const nextSubs = currentTask.subtasks.map((s) =>
                        s.id === sub.id ? { ...s, done: !s.done } : s
                      );
                      await onUpdateTask(currentTask.id, { subtasks: nextSubs });
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-xs transition hover:bg-white/5 sm:text-sm"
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

          {currentTask.saverType === 'SILENCE' && (
            <div className="surface-card flex items-center gap-4 rounded-2xl p-4">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border transition-transform duration-700"
                style={{
                  borderColor: 'var(--accent)',
                  backgroundColor: 'var(--accent-soft)',
                  transform: breathPhaseIndex < 3 ? 'scale(1.12)' : breathPhaseIndex < 6 ? 'scale(1.06)' : 'scale(0.94)',
                }}
              >
                <Wind className="h-5 w-5 text-accent" />
              </div>
              <div>
                <p className="text-xs font-medium text-accent">Ciclo Respiratório Cadenciado 3–3–3s</p>
                <p className="text-sm font-semibold">{breathLabel}</p>
              </div>
            </div>
          )}

          {currentTask.saverType === 'AFFIRMATIONS' && affirmations.length > 0 && (
            <div className="surface-card space-y-2 rounded-2xl p-4">
              <p className="text-xs font-semibold text-accent uppercase">Leia em voz alta com convicção</p>
              <p className="text-sm font-medium">“{affirmations[0].whatIWant}”</p>
              <p className="text-xs opacity-80">
                <strong>Compromisso de identidade:</strong> {affirmations[0].whoICommitToBe}
              </p>
              <p className="text-xs opacity-80">
                <strong>Ação imediata:</strong> {affirmations[0].whatICommitToDo}
              </p>
            </div>
          )}

          {currentTask.saverType === 'VISUALIZATION' && goals.length > 0 && (
            <div className="surface-card space-y-2 rounded-2xl p-4">
              <p className="text-xs font-semibold text-accent uppercase">Meta de Ápice em Foco</p>
              <p className="text-sm font-semibold">{goals[0].title}</p>
              <p className="text-xs opacity-80">
                Visualize-se executando hoje com fluidez: {goals[0].committedAction}
              </p>
            </div>
          )}
        </div>

        {/* Footer Navigation (Thumb-friendly stacked CTA on mobile) */}
        <div className="mt-6 flex flex-col-reverse gap-2.5 border-t pt-4 sm:mt-7 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:pt-5" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <button
              type="button"
              disabled={stepIndex === 0}
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-40 sm:min-h-0"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <ChevronLeft className="h-4 w-4" /> Anterior
            </button>
            <button
              type="button"
              disabled={stepIndex >= activeTasks.length - 1}
              onClick={() => setStepIndex((i) => Math.min(activeTasks.length - 1, i + 1))}
              className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-40 sm:min-h-0"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              Pular <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={handleFinishCurrentStep}
            className="accent-glow-btn flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition sm:min-h-0 sm:w-auto"
          >
            <Check className="h-4 w-4" />
            {isCompleted
              ? stepIndex < activeTasks.length - 1
                ? 'Próxima Etapa'
                : 'Concluir Guia'
              : stepIndex < activeTasks.length - 1
                ? 'Concluir Etapa e Avançar'
                : 'Concluir Rotina Matinal'}
          </button>
        </div>
      </div>
    </div>
  );
}
