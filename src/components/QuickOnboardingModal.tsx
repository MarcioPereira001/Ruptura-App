import { useEffect, useRef, useState } from 'react';
import { BellRing, Calendar, Check, Clock, Flame, Sparkles, User, Wind, X } from 'lucide-react';
import type { AvatarConfig, DailyMessagePreferenceId, UserProfile } from '../types/miracle';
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
    userNickname?: string;
    userBirthday?: string;
    messagePreferences?: DailyMessagePreferenceId[];
    routineMode?: 'full' | 'six_min';
    createInitialAlarm?: boolean;
  }) => Promise<void>;
  onSkip: () => void;
}

const FOCUS_CARDS: Array<{ id: FocusOption; emoji: string; title: string; subtitle: string }> = [
  { id: 'energy', emoji: '⚡', title: 'Energia & Saúde', subtitle: 'Acordar disposto e com vitalidade' },
  { id: 'focus', emoji: '🎯', title: 'Foco & Carreira', subtitle: 'Clareza mental antes das 08h' },
  { id: 'peace', emoji: '🧘', title: 'Paz & Equilíbrio', subtitle: 'Reduzir ansiedade logo ao despertar' },
  { id: 'discipline', emoji: '🔥', title: 'Disciplina Total', subtitle: 'Vencer a soneca todos os dias' },
];

const QUICK_BELIEF_OPTIONS: Array<{ id: DailyMessagePreferenceId; emoji: string; label: string }> = [
  { id: 'deus_fe', emoji: '🙏', label: 'Fé & Deus' },
  { id: 'ciencia_neurociencia', emoji: '🧠', label: 'Ciência & Neuro' },
  { id: 'estoicismo', emoji: '🏛️', label: 'Estoicismo' },
  { id: 'horoscopo_astrologia', emoji: '♈', label: 'Horóscopo' },
  { id: 'numerologia', emoji: '🔢', label: 'Numerologia' },
  { id: 'lei_atracao_cocriacao', emoji: '✨', label: 'Lei da Atração' },
  { id: 'gratidao', emoji: '💛', label: 'Gratidão' },
  { id: 'lideranca_prosperidade', emoji: '🏆', label: 'Prosperidade' },
];

const WAKE_PRESETS = ['05:30', '06:00', '06:30', '07:00', '07:30'];

export function QuickOnboardingModal({
  open,
  user,
  onComplete,
  onSkip,
}: QuickOnboardingModalProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [nickname, setNickname] = useState<string>(
    user.preferences.careProfile?.userNickname || user.fullName.split(' ')[0] || ''
  );
  const [birthday, setBirthday] = useState<string>(user.preferences.careProfile?.userBirthday || '');
  const [primaryFocus, setPrimaryFocus] = useState<FocusOption>('discipline');
  const [selectedBeliefs, setSelectedBeliefs] = useState<DailyMessagePreferenceId[]>(
    user.preferences.careProfile?.messagePreferences?.length
      ? user.preferences.careProfile.messagePreferences.slice(0, 6)
      : ['gratidao', 'ciencia_neurociencia']
  );
  const [wakeTime, setWakeTime] = useState<string>(user.preferences.wakeUpTarget || '06:00');
  const [routineMode, setRoutineMode] = useState<'full' | 'six_min'>(
    user.preferences.routineMode === 'six_min' ? 'six_min' : 'full'
  );
  const [createInitialAlarm, setCreateInitialAlarm] = useState<boolean>(true);
  const [previewAvatar, setPreviewAvatar] = useState<AvatarConfig>(user.avatar);
  const [breathingRunning, setBreathingRunning] = useState(false);
  const [breathSecondsLeft, setBreathSecondsLeft] = useState(9);
  const [breathDone, setBreathDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const submittingRef = useRef(submitting);
  submittingRef.current = submitting;
  const onSkipRef = useRef(onSkip);
  onSkipRef.current = onSkip;

  useEffect(() => {
    if (!open) return;
    setStep(1);
    setNickname(user.preferences.careProfile?.userNickname || user.fullName.split(' ')[0] || '');
    setBirthday(user.preferences.careProfile?.userBirthday || '');
    setPrimaryFocus('discipline');
    setSelectedBeliefs(
      user.preferences.careProfile?.messagePreferences?.length
        ? user.preferences.careProfile.messagePreferences.slice(0, 6)
        : ['gratidao', 'ciencia_neurociencia']
    );
    setWakeTime(user.preferences.wakeUpTarget || '06:00');
    setRoutineMode(user.preferences.routineMode === 'six_min' ? 'six_min' : 'full');
    setCreateInitialAlarm(true);
    setPreviewAvatar(user.avatar);
    setBreathingRunning(false);
    setBreathSecondsLeft(9);
    setBreathDone(false);
    setErrorMsg(null);

    const release = acquireBodyScrollLock();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submittingRef.current) onSkipRef.current();
    };
    const onCloseTop = (ev: Event) => {
      ev.preventDefault();
      if (!submittingRef.current) onSkipRef.current();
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

  const toggleBelief = (id: DailyMessagePreferenceId) => {
    triggerHaptic('light');
    setSelectedBeliefs((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      return prev.length < 6 ? [...prev, id] : prev;
    });
  };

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
        userNickname: nickname.trim() || undefined,
        userBirthday: birthday.trim() || undefined,
        messagePreferences: selectedBeliefs,
        routineMode,
        createInitialAlarm,
      });
    } catch (err) {
      triggerHaptic('error');
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao concluir configuração inicial. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Configuração inicial do Ruptura"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-3 backdrop-blur-md sm:p-4"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
    >
      <div
        className="surface-card relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl border p-5 shadow-2xl sm:p-6"
        style={{ borderColor: 'var(--border-strong)' }}
      >
        {/* Header + Progress */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
              Configuração Inicial · Passo {step}/4
            </span>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onSkip}
            className="rounded-lg p-1.5 opacity-60 transition hover:opacity-100 disabled:opacity-30"
            aria-label="Pular configuração inicial"
            title="Pular"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 flex gap-1.5">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 flex-1 rounded-full transition-all ${
                idx <= step ? 'bg-[var(--accent)]' : 'bg-white/10'
              }`}
            />
          ))}
        </div>

        {/* PASSO 1: Apelido, Data de Nascimento e Foco Principal */}
        {step === 1 && (
          <div className="mt-5 space-y-4">
            <div>
              <h2 className="font-display text-xl font-extrabold">
                Vamos personalizar sua jornada
              </h2>
              <p className="mt-1 text-xs opacity-75">
                Esses dados ajustam sua Mensagem do Dia, seu Coach IA e suas Missões Diárias.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold opacity-85">
                  <User className="h-3.5 w-3.5 text-accent" />
                  Como prefere ser chamado(a)?
                </label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value.slice(0, 40))}
                  placeholder="Seu nome ou apelido"
                  className="w-full rounded-xl border bg-transparent px-3 py-2 text-xs font-semibold outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-bold opacity-85">
                  <Calendar className="h-3.5 w-3.5 text-accent" />
                  Nascimento (p/ Signo &amp; Numerologia)
                </label>
                <input
                  type="date"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  className="w-full rounded-xl border bg-transparent px-3 py-2 font-mono-tabular text-xs font-semibold outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-bold opacity-85">Qual é sua maior prioridade agora?</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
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
                      className={`rounded-2xl border p-3 text-left transition ${
                        selected ? 'ring-2 ring-[var(--accent)]' : 'opacity-80 hover:opacity-100'
                      }`}
                      style={{
                        borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                        backgroundColor: selected
                          ? 'color-mix(in srgb, var(--accent) 14%, transparent)'
                          : 'transparent',
                      }}
                    >
                      <span className="text-lg">{card.emoji}</span>
                      <p className="mt-0.5 text-xs font-extrabold">{card.title}</p>
                      <p className="text-[10px] opacity-75">{card.subtitle}</p>
                    </button>
                  );
                })}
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

        {/* PASSO 2: Crenças/Estilo da Mensagem do Dia + Despertar + Alarme + Modo Rotina */}
        {step === 2 && (
          <div className="mt-5 space-y-4">
            <div>
              <h2 className="font-display text-xl font-extrabold">
                Seu estilo de Mensagem &amp; Despertar
              </h2>
              <p className="mt-1 text-xs opacity-75">
                Escolha o que faz sentido para você receber todas as manhãs (pode ajustar depois em Cuidado).
              </p>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-bold opacity-85">
                Crenças / Inspirações favoritas ({selectedBeliefs.length}/6)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_BELIEF_OPTIONS.map((opt) => {
                  const active = selectedBeliefs.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => toggleBelief(opt.id)}
                      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                        active ? 'accent-glow-btn border-transparent' : 'opacity-75 hover:opacity-100'
                      }`}
                      style={!active ? { borderColor: 'var(--border-subtle)' } : undefined}
                    >
                      <span>{opt.emoji}</span>
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold opacity-85">
                <Clock className="h-3.5 w-3.5 text-accent" />
                <span>Horário-alvo de despertar</span>
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {WAKE_PRESETS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setWakeTime(t)}
                    className={`rounded-xl border px-2.5 py-1.5 font-mono-tabular text-xs font-bold transition ${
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

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRoutineMode('full')}
                className={`rounded-xl border p-2.5 text-left text-xs transition ${
                  routineMode === 'full' ? 'border-accent bg-accent-soft' : 'opacity-75'
                }`}
                style={routineMode !== 'full' ? { borderColor: 'var(--border-subtle)' } : undefined}
              >
                <p className="font-extrabold">Rotina Completa</p>
                <p className="text-[10px] opacity-75">Ritual completo com tempos ideais</p>
              </button>
              <button
                type="button"
                onClick={() => setRoutineMode('six_min')}
                className={`rounded-xl border p-2.5 text-left text-xs transition ${
                  routineMode === 'six_min' ? 'border-accent bg-accent-soft' : 'opacity-75'
                }`}
                style={routineMode !== 'six_min' ? { borderColor: 'var(--border-subtle)' } : undefined}
              >
                <p className="font-extrabold">Modo 6 Minutos</p>
                <p className="text-[10px] opacity-75">Rápido para dias corridos</p>
              </button>
            </div>

            <label
              className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <span className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-accent" />
                Criar alarme matinal automático às {wakeTime}
              </span>
              <input
                type="checkbox"
                checked={createInitialAlarm}
                onChange={(e) => setCreateInitialAlarm(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="rounded-2xl border px-4 py-3 text-xs font-bold opacity-80"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                ← Voltar
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setStep(3);
                }}
                className="accent-glow-btn flex-1 rounded-2xl py-3 text-sm font-extrabold"
              >
                Escolher Avatar →
              </button>
            </div>
          </div>
        )}

        {/* PASSO 3: Estilo Rápido do Avatar */}
        {step === 3 && (
          <div className="mt-5 space-y-4 text-center">
            <div>
              <h2 className="font-display text-xl font-extrabold">Conheça seu Avatar</h2>
              <p className="mt-1 text-xs opacity-75">
                Ele evolui com você a cada manhã vencida. Você pode customizar tudo depois no Estúdio!
              </p>
            </div>

            <div
              className="mx-auto flex h-44 w-44 items-center justify-center rounded-3xl border bg-black/20 shadow-inner"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <Avatar2D3D config={previewAvatar} size="lg" pose="victory" motionMode="none" />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setPreviewAvatar(randomizeAvatarConfig('male'));
                }}
                className="rounded-xl border px-3 py-2 text-xs font-bold transition hover:bg-white/5"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                🎲 Masculino
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setPreviewAvatar(randomizeAvatarConfig('female'));
                }}
                className="rounded-xl border px-3 py-2 text-xs font-bold transition hover:bg-white/5"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                🎲 Feminino
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setPreviewAvatar(randomizeAvatarConfig());
                }}
                className="rounded-xl border px-3 py-2 text-xs font-bold transition hover:bg-white/5"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                ✨ Surpresa
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-2xl border px-4 py-3 text-xs font-bold opacity-80"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                ← Voltar
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setStep(4);
                }}
                className="accent-glow-btn flex-1 rounded-2xl py-3 text-sm font-extrabold"
              >
                Fazer 1ª Vitória (9s) →
              </button>
            </div>
          </div>
        )}

        {/* PASSO 4: Primeira Respiração Guiada de 9s + Recompensa */}
        {step === 4 && (
          <div className="mt-5 space-y-4 text-center">
            <div>
              <h2 className="font-display text-xl font-extrabold">
                Sua 1ª Vitória em 9 segundos
              </h2>
              <p className="mt-1 text-xs opacity-75">
                Faça 1 ciclo rápido de respiração consciente e já comece com <strong>+50 Gold e +25 XP</strong>!
              </p>
            </div>

            <div className="flex flex-col items-center justify-center py-3">
              <div
                className="flex h-32 w-32 flex-col items-center justify-center rounded-full border-2 shadow-xl transition-transform duration-1000"
                style={{
                  borderColor: breathDone ? '#34d399' : 'var(--accent)',
                  backgroundColor: breathDone
                    ? 'rgba(16, 185, 129, 0.16)'
                    : 'color-mix(in srgb, var(--accent) 16%, transparent)',
                  transform: `scale(${breathingRunning ? breathPhase.scale : 1})`,
                }}
              >
                {breathDone ? (
                  <>
                    <Check className="h-9 w-9 text-emerald-400" />
                    <span className="mt-1 text-[11px] font-extrabold text-emerald-300">CONCLUÍDO!</span>
                  </>
                ) : (
                  <>
                    <Wind className="h-6 w-6 text-accent" />
                    <span className="font-mono-tabular mt-1 text-2xl font-black">{breathSecondsLeft}s</span>
                    <span className="text-[10px] font-extrabold tracking-wider uppercase opacity-80">
                      {breathingRunning ? breathPhase.label : 'PRONTO'}
                    </span>
                  </>
                )}
              </div>
            </div>

            {errorMsg && (
              <p className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300">
                {errorMsg}
              </p>
            )}

            {!breathDone ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={breathingRunning}
                  onClick={() => {
                    setBreathingRunning(false);
                    setBreathSecondsLeft(9);
                    setStep(3);
                  }}
                  className="rounded-2xl border px-4 py-3 text-xs font-bold opacity-80 disabled:opacity-40"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  ← Voltar
                </button>
                <button
                  type="button"
                  disabled={breathingRunning}
                  onClick={() => {
                    triggerHaptic('light');
                    setBreathSecondsLeft(9);
                    setBreathingRunning(true);
                  }}
                  className="accent-glow-btn flex-1 rounded-2xl py-3 text-sm font-extrabold disabled:opacity-60"
                >
                  {breathingRunning ? 'Respirando...' : 'Iniciar Respiração (9s)'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleFinish()}
                className="accent-glow-btn flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-extrabold shadow-xl disabled:opacity-50"
              >
                <Sparkles className="h-4 w-4" />
                {submitting ? 'Preparando sua Arena...' : 'Resgatar +50 Gold & Entrar na Arena'}
                <Flame className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
