import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { AlarmClock, CheckCircle2, Flame, Volume2 } from 'lucide-react';
import type { AvatarConfig, SmartAlarm } from '../types/miracle';
import { Avatar2D3D } from './Avatar2D3D';
import { startAlarmLoop, stopActiveAlarmSound, isAudioContextRunning, unlockAudioContext } from '../utils/soundEngine';

interface AntiSabotageAlarmOverlayProps {
  alarm: SmartAlarm;
  userAvatar: AvatarConfig;
  userName: string;
  customAngryPhrase?: string;
  startInAngryMode?: boolean;
  onConfirmDone: () => Promise<void> | void;
}

const EXTRA_ANTI_SNOOZE_LINES = [
  'Soneca bloqueada! Você prometeu que hoje não ia se sabotar!',
  'Nem pensar em soneca! Levanta daí — eu tô de olho em você!',
  'O botão soneca não funciona aqui! Só paro de tocar quando você agir!',
  'Mais 5 minutinhos vira 1 hora! Bora cumprir esse combinado agora!',
];

export function AntiSabotageAlarmOverlay({
  alarm,
  userAvatar,
  userName,
  customAngryPhrase,
  startInAngryMode = false,
  onConfirmDone,
}: AntiSabotageAlarmOverlayProps) {
  const [stage, setStage] = useState<'ringing' | 'angry'>(startInAngryMode ? 'angry' : 'ringing');
  const [snoozeAttempts, setSnoozeAttempts] = useState(0);
  const [completing, setCompleting] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [clockText, setClockText] = useState(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  useEffect(() => {
    setStage(startInAngryMode ? 'angry' : 'ringing');
    setSnoozeAttempts(0);
    setConfirmError(null);
  }, [alarm.id, startInAngryMode]);

  const activeRef = useRef(true);

  useEffect(() => {
    activeRef.current = true;
    const stopLoop = startAlarmLoop(alarm.sound);
    const checkAudioTimer = window.setTimeout(() => {
      if (activeRef.current) setAudioBlocked(!isAudioContextRunning());
    }, 350);

    let wakeLockCancelled = false;
    let wakeLockSentinel: { release: () => Promise<void> } | null = null;
    const navWake = (navigator as unknown as { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    const acquireWakeLock = () => {
      if (wakeLockCancelled || !navWake?.request || document.visibilityState !== 'visible') return;
      void navWake
        .request('screen')
        .then((s) => {
          if (wakeLockCancelled) {
            void s.release().catch(() => {});
          } else {
            wakeLockSentinel = s;
          }
        })
        .catch(() => {});
    };
    acquireWakeLock();
    const onVisibilityWake = () => {
      if (document.visibilityState === 'visible') {
        acquireWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityWake);

    const clockInterval = window.setInterval(() => {
      const d = new Date();
      setClockText(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    }, 1000);

    return () => {
      activeRef.current = false;
      wakeLockCancelled = true;
      document.removeEventListener('visibilitychange', onVisibilityWake);
      window.clearTimeout(checkAudioTimer);
      stopLoop();
      window.clearInterval(clockInterval);
      void wakeLockSentinel?.release().catch(() => {});
    };
  }, [alarm.sound]);

  async function handleUnlockAudio() {
    const ok = await unlockAudioContext();
    if (!activeRef.current) return;
    if (ok) {
      setAudioBlocked(false);
      startAlarmLoop(alarm.sound);
    }
  }

  const firstName = userName.split(' ')[0] || 'você';
  const basePhrase =
    customAngryPhrase?.trim() ||
    alarm.angryPhrase?.trim() ||
    `Hey ${firstName}, vamos levantar! Sem soneca hoje!`;

  const displayedPhrase =
    snoozeAttempts === 0
      ? basePhrase
      : EXTRA_ANTI_SNOOZE_LINES[(snoozeAttempts - 1) % EXTRA_ANTI_SNOOZE_LINES.length];

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  function handleSnoozeTrap() {
    if (audioBlocked) {
      void handleUnlockAudio();
    }
    if (stage === 'ringing') {
      setStage('angry');
    } else {
      setSnoozeAttempts((prev) => prev + 1);
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate([200, 80, 200]);
      } catch {
        // ignore
      }
    }
  }

  async function handleConfirmNotSabotaged() {
    setCompleting(true);
    setConfirmError(null);
    try {
      await onConfirmDone();
      stopActiveAlarmSound();
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : 'Erro ao registrar vitória. Tente novamente.');
    } finally {
      setCompleting(false);
    }
  }

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={`Alarme ${alarm.label}`}
      className="safe-fullscreen-overlay fixed inset-0 z-[100] flex flex-col items-center overflow-y-auto text-white"
      style={{
        background:
          stage === 'angry'
            ? 'radial-gradient(circle at 50% 22%, rgba(185, 28, 28, 0.96), rgba(15, 23, 42, 0.99) 74%)'
            : 'radial-gradient(circle at 50% 22%, rgba(217, 119, 6, 0.94), rgba(15, 23, 42, 0.99) 74%)',
      }}
    >
      <div className="mx-auto my-auto flex w-full max-w-md flex-col items-center py-4 text-center sm:max-w-lg">
        {audioBlocked && (
          <button
            type="button"
            onClick={() => void handleUnlockAudio()}
            className="mb-3 inline-flex items-center gap-2 rounded-2xl border border-amber-300/70 bg-amber-400/25 px-4 py-2 text-xs font-extrabold text-amber-100 shadow-lg backdrop-blur-md transition hover:bg-amber-400/35"
          >
            <Volume2 className="h-4 w-4 shrink-0" />
            Som bloqueado pelo navegador — Toque para ativar o toque do alarme
          </button>
        )}
        {confirmError && (
          <p className="mb-3 rounded-xl border border-red-300/60 bg-red-900/60 px-3 py-2 text-xs font-semibold text-red-100">
            {confirmError}
          </p>
        )}
        {/* Status badge */}
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/30 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider shadow-lg backdrop-blur-md sm:text-xs">
          <Volume2 className="h-4 w-4 animate-pulse text-amber-300" />
          {stage === 'angry' ? 'Modo Anti-Sabotagem Ativo' : 'Alarme Tocando'}
        </div>

        {/* Fluid phone-style clock */}
        <div
          className="font-mono-tabular font-black leading-none tracking-tight drop-shadow-lg"
          style={{ fontSize: 'clamp(3.25rem, 14vw, 5.25rem)' }}
        >
          {clockText}
        </div>
        <div className="mt-2 flex items-center justify-center gap-2 text-base font-bold text-white/95 sm:text-lg">
          <AlarmClock className="h-5 w-5 shrink-0 text-amber-300" />
          <span className="truncate">{alarm.label}</span>
        </div>

        {stage === 'ringing' ? (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-8 w-full space-y-4"
          >
            <div className="rounded-3xl border border-white/20 bg-white/10 p-5 backdrop-blur-xl">
              <p className="text-sm leading-relaxed text-white/90">
                Hora do seu compromisso: <strong>{alarm.label}</strong>. O som só para quando você confirmar que agiu!
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 pt-2">
              <button
                type="button"
                onClick={handleSnoozeTrap}
                className="w-full rounded-2xl border border-white/30 bg-white/15 px-5 py-4 text-base font-bold text-white transition hover:bg-white/25 active:scale-[0.98]"
              >
                😴 Soneca (5 min)
              </button>
              <button
                type="button"
                onClick={() => {
                  if (audioBlocked) void handleUnlockAudio();
                  setStage('angry');
                }}
                className="w-full rounded-2xl bg-amber-400 px-5 py-4 text-base font-extrabold text-slate-950 shadow-xl transition hover:bg-amber-300 active:scale-[0.98]"
              >
                ⚡ Abrir e Encarar Agora
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="angry-stage"
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{
              scale: 1,
              opacity: 1,
              x: snoozeAttempts > 0 ? [0, -8, 8, -6, 6, 0] : 0,
            }}
            transition={{ duration: 0.45 }}
            className="mt-5 flex w-full flex-col items-center"
          >
            {/* Comic Speech Bubble */}
            <div className="relative mb-3 w-full rounded-3xl border-2 border-red-300/70 bg-white px-5 py-4 text-slate-950 shadow-2xl">
              <p className="font-display text-lg font-extrabold leading-snug sm:text-xl">
                “{displayedPhrase}”
              </p>
              {snoozeAttempts > 0 && (
                <p className="mt-1.5 text-xs font-bold text-red-600">
                  Tentativas de soneca bloqueadas: {snoozeAttempts} 🚫
                </p>
              )}
              <div className="absolute -bottom-2.5 left-1/2 h-5 w-5 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-red-300/70 bg-white" />
            </div>

            {/* Angry User Avatar */}
            <div className="relative my-1 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full bg-red-500/35 blur-2xl" />
              <Avatar2D3D
                config={userAvatar}
                size="xl"
                pose="idle"
                motionMode="climb"
                moodOverride="angry"
                className="relative z-10 drop-shadow-2xl"
              />
            </div>

            <div className="mt-4 w-full space-y-3">
              <button
                type="button"
                disabled={completing}
                onClick={() => void handleConfirmNotSabotaged()}
                className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-emerald-500 px-6 py-4 text-lg font-black text-slate-950 shadow-2xl shadow-emerald-500/30 transition hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-60"
              >
                <CheckCircle2 className="h-6 w-6 shrink-0" />
                <span>{completing ? 'Registrando vitória...' : 'Fiz e não me sabotei!'}</span>
              </button>

              <button
                type="button"
                onClick={handleSnoozeTrap}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white/80 transition hover:bg-white/15"
              >
                <Flame className="h-3.5 w-3.5 text-amber-300" />
                Tentar Soneca de novo (não vai funcionar!)
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
