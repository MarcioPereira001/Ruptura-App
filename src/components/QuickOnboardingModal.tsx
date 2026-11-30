import { useEffect, useState } from 'react';
import { Check, Clock, Flame, Sparkles, Wind, X } from 'lucide-react';
import type { AvatarConfig, UserProfile } from '../types/miracle';
import { randomizeAvatarConfig } from '../utils/avatarCatalog';
import { acquireBodyScrollLock } from '../utils/scrollLock';
import { triggerHaptic } from '../utils/haptics';
import { Avatar2D3D } from './Avatar2D3D';

type FocusOption = 'energy' | 'focus' | 'peace' | 'discipline';

interface QuickOnboardingModalProps {
  open: boolean;
  user: UserProfile;
  onComplete: (payload: {
    primaryFocus: FocusOption;
    wakeUpTargetTime: string;
    avatar?: Partial<AvatarConfig>;
  }) => Promise<void>;
  onSkip: () => void;
}

const FOCUS_CARDS: Array<{ id: FocusOption; emoji: string; title: string; subtitle: string }> = [
  { id: 'energy', emoji: '⚡', title: 'Energia & Saúde', subtitle: 'Acordar disposto e com vitalidade' },
  { id: 'focus', emoji: '🎯', title: 'Foco & Carreira', subtitle: 'Clareza mental antes das 08h' },
  { id: 'peace', emoji: '🧘', title: 'Paz & Equilíbrio', subtitle: 'Reduzir ansiedade logo ao despertar' },
  { id: 'discipline', emoji: '🔥', title: 'Disciplina Total', subtitle: 'Vencer a soneca todos os dias' },
];

const WAKE_PRESETS = ['05:30', '06:00', '06:30', '07:00', '07:30'];

export function QuickOnboardingModal({
  open,
  user,
  onComplete,
  onSkip,
}: QuickOnboardingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [primaryFocus, setPrimaryFocus] = useState<FocusOption>('discipline');
  const [wakeTime, setWakeTime] = useState<string>(user.preferences.wakeUpTarget || '06:00');
  const [previewAvatar, setPreviewAvatar] = useState<AvatarConfig>(user.avatar);
  const [breathingRunning, setBreathingRunning] = useState(false);
  const [breathSecondsLeft, setBreathSecondsLeft] = useState(9);
  const [breathDone, setBreathDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setWakeTime(user.preferences.wakeUpTarget || '06:00');
    setPreviewAvatar(user.avatar);
    setBreathingRunning(false);
    setBreathSecondsLeft(9);
    setBreathDone(false);
    setErrorMsg(null);
    const release = acquireBodyScrollLock();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onSkip();
    };
    const onCloseTop = (ev: Event) => {
      ev.preventDefault();
      if (!submitting) onSkip();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('ruptura:close-top-modal', onCloseTop);
    return () => {
      release();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('ruptura:close-top-modal', onCloseTop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!breathingRunning || breathDone) return;
    const timer = window.setInterval(() => {
      setBreathSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [breathingRunning, breathDone]);

  useEffect(() => {
    if (breathingRunning && breathSecondsLeft === 0 && !breathDone) {
      setBreathingRunning(false);
      setBreathDone(true);
      triggerHaptic('success');
    }
  }, [breathingRunning, breathSecondsLeft, breathDone]);

  if (!open) return null;

  const breathPhase =
    breathSecondsLeft > 6
      ? { label: 'INSPIRE FUNDO', scale: 1.15 }
      : breathSecondsLeft > 3
        ? { label: 'SEGURE', scale: 1.15 }
        : { label: 'EXPIRE LEVE', scale: 0.92 };

  const handleFinish = async () => {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      triggerHaptic('chest');
      await onComplete({
        primaryFocus,
        wakeUpTargetTime: wakeTime,
        avatar: previewAvatar,
      });
    } catch (err) {
      triggerHaptic('error');
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao concluir início rápido. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Início rápido do Ruptura"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-3 backdrop-blur-md sm:p-4"
    >
      <div
        className="surface-card relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl border p-5 shadow-2xl sm:p-6"
        style={{ borderColor: 'var(--border-strong)' }}
      >
        {/* Header + Progress */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
              Início Rápido · Passo {step}/3
            </span>
          </div>
          <button
            type="button"
            onClick={onSkip}
            className="rounded-lg p-1.5 opacity-60 transition hover:opacity-100"
            aria-label="Pular início rápido"
            title="Pular"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex gap-1.5">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 flex-1 rounded-full transition-all ${
                idx <= step ? 'bg-[var(--accent)]' : 'bg-white/10'
              }`}
            />
          ))}
        </div>

        {/* PASSO 1: Foco Principal + Horário de Despertar */}
        {step === 1 && (
          <div className="mt-5 space-y-4">
            <div>
              <h2 className="font-display text-xl font-extrabold">
                Qual é sua maior prioridade agora?
              </h2>
              <p className="mt-1 text-xs opacity-75">
                Vamos personalizar seu Coach IA e suas Missões Diárias em 30 segundos.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {FOCUS_CARDS.map((card) => {
                const selected = primaryFocus === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setPrimaryFocus(card.id);
                    }}
                    className={`rounded-2xl border p-3.5 text-left transition ${
                      selected ? 'ring-2 ring-[var(--accent)]' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                      backgroundColor: selected
                        ? 'color-mix(in srgb, var(--accent) 14%, transparent)'
                        : 'transparent',
                    }}
                  >
                    <span className="text-xl">{card.emoji}</span>
                    <p className="mt-1 text-sm font-extrabold">{card.title}</p>
                    <p className="text-[11px] opacity-75">{card.subtitle}</p>
                  </button>
                );
              })}
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold opacity-85">
                <Clock className="h-3.5 w-3.5 text-accent" />
                <span>Horário-alvo de despertar</span>
              </label>
              <div className="flex flex-wrap items-center gap-2">
                {WAKE_PRESETS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setWakeTime(t)}
                    className={`rounded-xl border px-3 py-1.5 font-mono-tabular text-xs font-bold transition ${
                      wakeTime === t ? 'accent-glow-btn border-transparent' : 'opacity-80'
                    }`}
                    style={{ borderColor: wakeTime === t ? undefined : 'var(--border-subtle)' }}
                  >
                    {t}
                  </button>
                ))}
                <input
                  type="time"
                  value={wakeTime}
                  onChange={(e) => setWakeTime(e.target.value)}
                  className="rounded-xl border bg-transparent px-2.5 py-1.5 font-mono-tabular text-xs font-bold outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setStep(2);
              }}
              className="accent-glow-btn w-full rounded-2xl py-3 text-sm font-extrabold"
            >
              Continuar →
            </button>
          </div>
        )}

        {/* PASSO 2: Estilo Rápido do Avatar */}
        {step === 2 && (
          <div className="mt-5 space-y-4 text-center">
            <div>
              <h2 className="font-display text-xl font-extrabold">Conheça seu Avatar</h2>
              <p className="mt-1 text-xs opacity-75">
                Ele evolui com você a cada manhã vencida. Você pode customizar tudo depois no Estúdio!
              </p>
            </div>

            <div className="mx-auto flex h-44 w-44 items-center justify-center rounded-3xl border bg-black/20 shadow-inner" style={{ borderColor: 'var(--border-subtle)' }}>
              <Avatar2D3D config={previewAvatar} size="lg" pose="victory" motionMode="none" />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setPreviewAvatar(randomizeAvatarConfig('male'));
                }}
                className="rounded-xl border px-3.5 py-2 text-xs font-bold transition hover:opacity-90"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                🎲 Sortear Masculino
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setPreviewAvatar(randomizeAvatarConfig('female'));
                }}
                className="rounded-xl border px-3.5 py-2 text-xs font-bold transition hover:opacity-90"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                🎲 Sortear Feminino
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-2xl border px-4 py-3 text-xs font-bold opacity-80"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setStep(3);
                }}
                className="accent-glow-btn flex-1 rounded-2xl py-3 text-sm font-extrabold"
              >
                Fazer 1ª Micro-Vitória (9s) →
              </button>
            </div>
          </div>
        )}

        {/* PASSO 3: Micro-Vitória de 9 Segundos (+50 Gold + 25 XP) */}
        {step === 3 && (
          <div className="mt-5 space-y-5 text-center">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-extrabold text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" />
                Recompensa Garantida: +50 Gold + 25 XP
              </span>
              <h2 className="font-display mt-2 text-xl font-extrabold">
                Sua 1ª Vitória em 9 Segundos
              </h2>
              <p className="mt-1 text-xs opacity-75">
                Faça 1 ciclo rápido de respiração consciente (3s inspire · 3s segure · 3s expire) para acender sua jornada agora.
              </p>
            </div>

            <div className="flex flex-col items-center justify-center py-2">
              <div
                className="flex h-32 w-32 flex-col items-center justify-center rounded-full border-2 shadow-xl transition-transform duration-700"
                style={{
                  borderColor: breathDone ? '#34d399' : 'var(--accent)',
                  background: breathDone
                    ? 'radial-gradient(circle, rgba(52, 211, 153, 0.28), transparent 75%)'
                    : 'radial-gradient(circle, color-mix(in srgb, var(--accent) 30%, transparent), transparent 75%)',
                  transform: `scale(${breathingRunning ? breathPhase.scale : 1})`,
                }}
              >
                {breathDone ? (
                  <>
                    <Check className="h-10 w-10 text-emerald-400" />
                    <span className="mt-1 text-[10px] font-extrabold text-emerald-300 uppercase">
                      Concluído!
                    </span>
                  </>
                ) : (
                  <>
                    <Wind className="h-5 w-5 text-accent" />
                    <span className="font-mono-tabular mt-1 text-3xl font-black">
                      {breathSecondsLeft}s
                    </span>
                    <span className="text-[10px] font-extrabold tracking-wider uppercase opacity-85">
                      {breathingRunning ? breathPhase.label : 'PRONTO'}
                    </span>
                  </>
                )}
              </div>
            </div>

            {errorMsg && (
              <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {errorMsg}
              </p>
            )}
            {!breathDone ? (
              <button
                type="button"
                disabled={breathingRunning}
                onClick={() => {
                  triggerHaptic('medium');
                  setBreathSecondsLeft(9);
                  setBreathingRunning(true);
                }}
                className="accent-glow-btn w-full rounded-2xl py-3.5 text-sm font-extrabold disabled:opacity-60"
              >
                {breathingRunning ? 'Respire com calma...' : '▶ Iniciar Respiração de 9s'}
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFinish()}
                className="accent-glow-btn inline-flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold shadow-xl disabled:opacity-60"
              >
                <Flame className="h-4 w-4" />
                <span>{submitting ? 'Creditando bônus...' : 'Resgatar +50 Gold e Entrar na Arena!'}</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
