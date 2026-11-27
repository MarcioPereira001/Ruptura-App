import { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlarmClock, BellOff, CheckCircle2, Flame, Moon, ShieldAlert, Volume2 } from 'lucide-react';
import type { AvatarConfig, SmartAlarm } from '../types/miracle';
import { Avatar2D3D } from './Avatar2D3D';
import { startAlarmLoop, stopActiveAlarmSound, isAudioContextRunning, unlockAudioContext } from '../utils/soundEngine';
import {
  getNativePlatformName,
  previewNativeSystemAlarmSound,
  stopNativeAlarmSound,
  stopNativePreviewSound,
} from '../lib/nativeAlarmBridge';

interface AntiSabotageAlarmOverlayProps {
  alarm: SmartAlarm;
  userAvatar: AvatarConfig;
  userName: string;
  customAngryPhrase?: string;
  startInAngryMode?: boolean;
  nativeAlarmSoundUri?: string;
  launchedFromNativeReceiver?: boolean;
  onConfirmDone: () => Promise<void> | void;
  onScheduleRealSnooze?: (reason: 'inactivity' | 'decision_timeout' | 'snooze_sleep', delayMinutes?: number) => void;
}

const SNOOZE_INTERVAL_MINUTES = 3;
const AUTO_SNOOZE_INACTIVITY_SECONDS = 60;
const DECISION_TIMEOUT_SECONDS = 20;

const EXTRA_ANTI_SNOOZE_LINES = [
  'Soneca bloqueada! Você prometeu que hoje não ia se sabotar!',
  'Nem pensar em soneca! Levanta daí — eu tô de olho em você!',
  'Mais 3 minutinhos vira 1 hora perdida! Bora cumprir esse combinado agora!',
  'Se você não levantar, vou tocar de 3 em 3 minutos até você vencer!',
];

export function AntiSabotageAlarmOverlay({
  alarm,
  userAvatar,
  userName,
  customAngryPhrase,
  startInAngryMode = false,
  nativeAlarmSoundUri,
  launchedFromNativeReceiver = false,
  onConfirmDone,
  onScheduleRealSnooze,
}: AntiSabotageAlarmOverlayProps) {
  const [stage, setStage] = useState<'ringing' | 'angry'>(startInAngryMode ? 'angry' : 'ringing');
  const [decisionModalOpen, setDecisionModalOpen] = useState(false);
  const [decisionSecondsLeft, setDecisionSecondsLeft] = useState(DECISION_TIMEOUT_SECONDS);
  const [inactivitySecondsLeft, setInactivitySecondsLeft] = useState(AUTO_SNOOZE_INACTIVITY_SECONDS);
  const [snoozeAttempts, setSnoozeAttempts] = useState(0);
  const [completing, setCompleting] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [clockText, setClockText] = useState(() => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  });

  const activeRef = useRef(true);
  const snoozeDispatchedRef = useRef(false);

  const triggerRealSnooze = useCallback(
    (reason: 'inactivity' | 'decision_timeout' | 'snooze_sleep') => {
      if (snoozeDispatchedRef.current) return;
      snoozeDispatchedRef.current = true;
      stopActiveAlarmSound();
      void stopNativeAlarmSound();
      void stopNativePreviewSound();
      if (onScheduleRealSnooze) {
        onScheduleRealSnooze(reason, SNOOZE_INTERVAL_MINUTES);
      }
    },
    [onScheduleRealSnooze]
  );

  useEffect(() => {
    snoozeDispatchedRef.current = false;
    setStage(startInAngryMode ? 'angry' : 'ringing');
    setDecisionModalOpen(false);
    setDecisionSecondsLeft(DECISION_TIMEOUT_SECONDS);
    setInactivitySecondsLeft(AUTO_SNOOZE_INACTIVITY_SECONDS);
    setSnoozeAttempts(0);
    setConfirmError(null);
  }, [alarm.id, startInAngryMode]);

  useEffect(() => {
    activeRef.current = true;
    const isNativeAndroid = getNativePlatformName() === 'android';
    let stopLoop: () => void = () => {};
    let checkAudioTimer: number | null = null;

    if (isNativeAndroid) {
      // No Android nativo, NUNCA toca Web Audio por cima do toque do sistema (elimina 100% áudio duplo).
      // Se veio de teste manual (não disparado pelo Receiver), toca o toque real escolhido do celular via nativo.
      setAudioBlocked(false);
      if (!launchedFromNativeReceiver) {
        void previewNativeSystemAlarmSound(nativeAlarmSoundUri || '');
      }
      stopLoop = () => {
        void stopNativePreviewSound();
        void stopNativeAlarmSound();
      };
    } else {
      stopLoop = startAlarmLoop(alarm.sound);
      checkAudioTimer = window.setTimeout(() => {
        if (activeRef.current) setAudioBlocked(!isAudioContextRunning());
      }, 350);
    }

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
      if (checkAudioTimer !== null) window.clearTimeout(checkAudioTimer);
      stopLoop();
      window.clearInterval(clockInterval);
      void wakeLockSentinel?.release().catch(() => {});
    };
  }, [alarm.sound, launchedFromNativeReceiver, nativeAlarmSoundUri]);

  // Auto-soneca real (3 em 3 min) se o usuário não interagir com o alarme por 60s
  useEffect(() => {
    if (completing || decisionModalOpen) return;
    const timer = window.setInterval(() => {
      setInactivitySecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [completing, decisionModalOpen, stage, snoozeAttempts]);

  useEffect(() => {
    if (inactivitySecondsLeft === 0 && !completing && !decisionModalOpen) {
      triggerRealSnooze('inactivity');
    }
  }, [inactivitySecondsLeft, completing, decisionModalOpen, triggerRealSnooze]);

  // Timeout do modal de decisão (20s): se demorar sem confirmar, volta para soneca real de 3 em 3 min
  useEffect(() => {
    if (!decisionModalOpen || completing) return;
    setDecisionSecondsLeft(DECISION_TIMEOUT_SECONDS);
    const timer = window.setInterval(() => {
      setDecisionSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [decisionModalOpen, completing]);

  useEffect(() => {
    if (decisionModalOpen && decisionSecondsLeft === 0 && !completing) {
      setDecisionModalOpen(false);
      triggerRealSnooze('decision_timeout');
    }
  }, [decisionModalOpen, decisionSecondsLeft, completing, triggerRealSnooze]);

  async function handleUnlockAudio() {
    const ok = await unlockAudioContext();
    if (!activeRef.current || snoozeDispatchedRef.current) return;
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
    setInactivitySecondsLeft(AUTO_SNOOZE_INACTIVITY_SECONDS);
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
        navigator.vibrate([220, 80, 220]);
      } catch {
        // ignore
      }
    }
  }

  function handleOpenDecisionModal() {
    setInactivitySecondsLeft(AUTO_SNOOZE_INACTIVITY_SECONDS);
    if (audioBlocked) {
      void handleUnlockAudio();
    }
    setDecisionSecondsLeft(DECISION_TIMEOUT_SECONDS);
    setDecisionModalOpen(true);
  }

  async function handleConfirmVictory() {
    setCompleting(true);
    setConfirmError(null);
    try {
      snoozeDispatchedRef.current = true;
      stopActiveAlarmSound();
      void stopNativeAlarmSound();
      void stopNativePreviewSound();
      await onConfirmDone();
    } catch (err) {
      snoozeDispatchedRef.current = false;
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
      className="safe-fullscreen-overlay fixed inset-0 z-[350] flex flex-col items-center overflow-y-auto text-white"
      style={{
        background:
          stage === 'angry'
            ? 'radial-gradient(circle at 50% 20%, #991b1b 0%, #1e1b2e 55%, #070b14 100%)'
            : 'radial-gradient(circle at 50% 20%, #b45309 0%, #172033 55%, #070b14 100%)',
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
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/35 px-4 py-1.5 text-[11px] font-bold uppercase tracking-wider shadow-lg backdrop-blur-md sm:text-xs">
          <Volume2 className="h-4 w-4 animate-pulse text-amber-300" />
          {stage === 'angry' ? 'Modo Anti-Sabotagem Ativo' : 'Despertador Ruptura'}
        </div>

        {/* Relógio estilo celular */}
        <div
          className="font-mono-tabular font-black leading-none tracking-tight drop-shadow-lg"
          style={{ fontSize: 'clamp(3.6rem, 16vw, 5.75rem)' }}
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
            className="mt-8 flex w-full flex-col items-center space-y-5"
          >
            <div className="w-full rounded-3xl border border-white/20 bg-white/10 p-5 backdrop-blur-xl">
              <p className="text-sm leading-relaxed text-white/90">
                Hora do seu compromisso, <strong>{firstName}</strong>. Se não responder, o despertador volta a tocar automaticamente de <strong>3 em 3 minutos</strong> até você levantar!
              </p>
              <p className="mt-2 font-mono-tabular text-[11px] font-semibold text-amber-200/85">
                Auto-soneca real em {inactivitySecondsLeft}s se não houver resposta
              </p>
            </div>

            {/* Botões estilo despertador de celular: Soneca em destaque + Desativar/Tomar decisão */}
            <div className="flex w-full flex-col gap-3.5 pt-2">
              <button
                type="button"
                onClick={handleSnoozeTrap}
                className="flex w-full items-center justify-center gap-3 rounded-3xl bg-amber-400 px-6 py-5 text-lg font-black text-slate-950 shadow-[0_14px_38px_rgba(251,191,36,0.45)] transition hover:bg-amber-300 active:scale-[0.98]"
              >
                <Moon className="h-6 w-6 shrink-0" />
                <span>Soneca ({SNOOZE_INTERVAL_MINUTES} min)</span>
              </button>

              <button
                type="button"
                onClick={handleOpenDecisionModal}
                className="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-white/30 bg-white/12 px-5 py-4 text-base font-bold text-white transition hover:bg-white/20 active:scale-[0.98]"
              >
                <BellOff className="h-5 w-5 shrink-0 text-emerald-300" />
                <span>Desativar Alarme · Tomar Decisão</span>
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
                  Tentativas de soneca: {snoozeAttempts} · Vai tocar de 3 em 3 min até você levantar! 🚫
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
                onClick={handleOpenDecisionModal}
                className="flex w-full items-center justify-center gap-2.5 rounded-2xl bg-emerald-500 px-6 py-4 text-lg font-black text-slate-950 shadow-2xl shadow-emerald-500/30 transition hover:bg-emerald-400 active:scale-[0.98]"
              >
                <CheckCircle2 className="h-6 w-6 shrink-0" />
                <span>Desativar e Levantar Agora!</span>
              </button>

              <button
                type="button"
                onClick={handleSnoozeTrap}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-2xl border border-amber-300/45 bg-amber-500/20 px-4 py-3 text-sm font-bold text-amber-100 transition hover:bg-amber-500/30"
              >
                <Flame className="h-4 w-4 text-amber-300" />
                Tentar Soneca de novo (toca de 3 em 3 min!)
              </button>

              <p className="font-mono-tabular text-[11px] font-semibold text-white/65">
                Sem resposta em {inactivitySecondsLeft}s → soneca real de {SNOOZE_INTERVAL_MINUTES} min ativada automaticamente
              </p>
            </div>
          </motion.div>
        )}
      </div>

      {/* Modal Motivacional de Decisão */}
      <AnimatePresence>
        {decisionModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[370] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 16 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 10 }}
              className="w-full max-w-md rounded-3xl border border-amber-400/45 bg-slate-950 p-6 text-center text-white shadow-[0_24px_70px_rgba(0,0,0,0.85)]"
            >
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
                <ShieldAlert className="h-7 w-7" />
              </div>

              <p className="text-[11px] font-extrabold tracking-widest text-amber-300 uppercase">
                Decisão Real de Disciplina
              </p>
              <h3 className="font-display mt-2 text-2xl font-black leading-tight text-white">
                Você realmente vai fazer isso por você e levantar?
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300">
                {firstName}, seu futuro começa nos próximos 5 segundos. Confirme agora — se demorar, o soneca volta automaticamente de <strong>3 em 3 minutos</strong>.
              </p>

              <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-rose-400/40 bg-rose-500/15 px-3.5 py-1 font-mono-tabular text-xs font-bold text-rose-200">
                <span>⏱️ Volta ao soneca em {decisionSecondsLeft}s</span>
              </div>

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={completing}
                  onClick={() => void handleConfirmVictory()}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-5 py-4 text-base font-black text-slate-950 shadow-xl shadow-emerald-500/30 transition hover:bg-emerald-400 active:scale-[0.98] disabled:opacity-60"
                >
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <span>{completing ? 'Iniciando seu dia...' : 'Sim! Eu vou vencer.'}</span>
                </button>

                <button
                  type="button"
                  disabled={completing}
                  onClick={() => {
                    setDecisionModalOpen(false);
                    triggerRealSnooze('snooze_sleep');
                  }}
                  className="w-full rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-bold text-white/75 transition hover:bg-white/10"
                >
                  Ainda não estou pronto (Soneca 3 min)
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
