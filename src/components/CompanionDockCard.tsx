import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, Zap } from 'lucide-react';
import type { DailyLog, JournalEntry, MorningTask, UserProfile } from '../types/miracle';
import {
  evaluateCompanionState,
  getCompanionTapReaction,
  getPetDisplayName,
} from '../utils/companionEngine';
import { getLocalIsoDate, getScheduledActiveTasksForDate } from '../utils/miracleRules';
import { triggerHaptic } from '../utils/haptics';
import { Avatar2D3D } from './Avatar2D3D';

interface CompanionDockCardProps {
  user: UserProfile;
  tasks: MorningTask[];
  todayLog?: DailyLog;
  journals: JournalEntry[];
  onActivateExpressRescue: () => void;
  onOpenWeeklyCoach?: () => void;
}

export function CompanionDockCard({
  user,
  tasks,
  todayLog,
  journals,
  onActivateExpressRescue,
  onOpenWeeklyCoach,
}: CompanionDockCardProps) {
  const [tapCount, setTapCount] = useState(0);
  const [tapBubble, setTapBubble] = useState<string | null>(null);
  const [bouncing, setBouncing] = useState(false);
  const [currentHour, setCurrentHour] = useState(() => new Date().getHours());
  const bounceTimerRef = useRef<number | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const syncHour = () => setCurrentHour(new Date().getHours());
    const id = window.setInterval(syncHour, 60_000);
    document.addEventListener('visibilitychange', syncHour);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', syncHour);
      if (bounceTimerRef.current) window.clearTimeout(bounceTimerRef.current);
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    };
  }, []);

  const firstName = user.fullName.split(' ')[0] || 'Você';
  const todayIso = getLocalIsoDate();
  const activeTasks = useMemo(
    () => getScheduledActiveTasksForDate(tasks, todayIso),
    [tasks, todayIso]
  );
  const completedCount = useMemo(() => {
    const doneSet = new Set(todayLog?.completedTaskIds ?? []);
    return activeTasks.filter((t) => doneSet.has(t.id)).length;
  }, [activeTasks, todayLog?.completedTaskIds]);

  const live = useMemo(
    () =>
      evaluateCompanionState({
        firstName,
        xp: user.xp,
        streakDays: user.streak,
        hour: currentHour,
        routineCompletedToday: Boolean(todayLog?.routineCompleted),
        completedTasksToday: completedCount,
        totalActiveTasks: activeTasks.length,
        recentJournals: journals,
      }),
    [
      firstName,
      user.xp,
      user.streak,
      currentHour,
      todayLog?.routineCompleted,
      completedCount,
      activeTasks.length,
      journals,
    ]
  );

  const hasPet = Boolean(user.avatar.pet && user.avatar.pet !== 'none');
  const petName = getPetDisplayName(user.avatar.pet);
  const petEvo = live.petEvolution;

  const handleTapCompanion = () => {
    const nextTap = tapCount + 1;
    setTapCount(nextTap);
    setBouncing(true);
    triggerHaptic(nextTap % 3 === 0 ? 'combo' : 'light');
    setTapBubble(
      getCompanionTapReaction({
        mode: live.mode,
        tapCount: nextTap,
        firstName,
        petName,
        hasPet,
      })
    );
    if (bounceTimerRef.current) window.clearTimeout(bounceTimerRef.current);
    bounceTimerRef.current = window.setTimeout(() => {
      bounceTimerRef.current = null;
      setBouncing(false);
    }, 420);
    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current);
    bubbleTimerRef.current = window.setTimeout(() => {
      bubbleTimerRef.current = null;
      setTapBubble(null);
    }, 6000);
  };

  return (
    <section
      className="surface-card relative overflow-hidden rounded-3xl border p-4 sm:p-5"
      style={{
        borderColor: live.rescueRecommended
          ? 'rgba(251, 191, 36, 0.55)'
          : 'var(--border-strong)',
        background: live.rescueRecommended
          ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.13), color-mix(in srgb, var(--bg-surface) 92%, transparent))'
          : undefined,
      }}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          {/* Avatar + Pet clicável (Easter egg tátil + evolução do Pet) */}
          <button
            type="button"
            onClick={handleTapCompanion}
            className={`group relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 bg-black/15 transition-transform duration-300 active:scale-95 ${
              bouncing ? '-translate-y-1.5 scale-105' : 'hover:scale-[1.03]'
            }`}
            style={{
              borderColor: petEvo.accentColor,
              boxShadow:
                petEvo.stage === 'legendary'
                  ? '0 0 18px rgba(250, 204, 21, 0.35)'
                  : petEvo.stage === 'guardian'
                    ? '0 0 14px rgba(56, 189, 248, 0.25)'
                    : undefined,
            }}
            title="Toque no seu companheiro para interagir!"
            aria-label="Interagir com seu companheiro"
          >
            <Avatar2D3D
              config={user.avatar}
              size="tile"
              pose={live.pose}
              moodOverride={live.moodOverride}
              motionMode="none"
            />
            <span
              className="absolute right-0.5 bottom-0.5 rounded-md bg-black/75 px-1 text-[10px] leading-4"
              title={`Estágio ${petEvo.stageNumber}/3: ${petEvo.label}`}
            >
              {petEvo.emoji}
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-extrabold tracking-wider uppercase"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--accent) 16%, transparent)',
                  color: 'var(--accent)',
                }}
              >
                {live.badge}
              </span>
              <span
                className="rounded-full border px-2 py-0.5 text-[10px] font-bold"
                style={{
                  borderColor: petEvo.accentColor,
                  color: petEvo.accentColor,
                }}
                title={petEvo.requirementHint}
              >
                {petEvo.emoji} {hasPet ? `${petName} · ` : ''}
                {petEvo.label} (Nv.{petEvo.stageNumber}/3)
              </span>
            </div>

            <h3 className="font-display mt-1 text-sm font-extrabold sm:text-base">
              {live.headline}
            </h3>
            <p className="mt-0.5 text-xs leading-relaxed opacity-80">
              {tapBubble ?? live.message}
            </p>

            {/* Barra de evolução do Pet para o próximo estágio */}
            {petEvo.nextStageLabel && (
              <div className="mt-2 max-w-xs space-y-0.5">
                <div className="flex items-center justify-between text-[10px] opacity-65">
                  <span>
                    Evolução → <strong>{petEvo.nextStageLabel}</strong>
                  </span>
                  <span className="font-mono-tabular font-bold">{petEvo.progressPct}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${petEvo.progressPct}%`,
                      backgroundColor: petEvo.accentColor,
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Ações Contextuais: Modo Resgate Express 6 min OU Coach IA Semanal */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {live.rescueRecommended ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                onActivateExpressRescue();
              }}
              className="accent-glow-btn inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold shadow-lg transition active:scale-95"
            >
              <Zap className="h-4 w-4 fill-current" />
              <span>Ativar Express 6 min</span>
            </button>
          ) : onOpenWeeklyCoach ? (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onOpenWeeklyCoach();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition hover:opacity-90 active:scale-95"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <Sparkles className="h-3.5 w-3.5 text-accent" />
              <span>Insights IA</span>
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
