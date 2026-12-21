import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Flame, Play, Sparkles, Volume2 } from 'lucide-react';
import type { AvatarConfig } from '../types/miracle';
import { Avatar2D3D } from './Avatar2D3D';
import {
  playStreakDefeatSound,
  playStreakVictorySound,
  stopNotificationSound,
  unlockAudioContext,
} from '../utils/soundEngine';
import { acquireBodyScrollLock } from '../utils/scrollLock';

interface DailyStreakIntroOverlayProps {
  open: boolean;
  avatar: AvatarConfig;
  userFirstName: string;
  streak: number;
  bestStreak: number;
  lostStreak: boolean; // true se perdeu/zerou a ofensiva
  onStart: () => void;
}

export function DailyStreakIntroOverlay({
  open,
  avatar,
  userFirstName,
  streak,
  bestStreak,
  lostStreak,
  onStart,
}: DailyStreakIntroOverlayProps) {
  // Para o caso de ofensiva ativa: alterna entre pose musculoso ('flex') e celebração ('victory')
  const [poseTick, setPoseTick] = useState(0);
  const [soundPlayed, setSoundPlayed] = useState(false);
  const soundPlayedRef = useRef(false);
  const openRef = useRef(open);
  openRef.current = open;
  const onStartRef = useRef(onStart);
  onStartRef.current = onStart;

  const isFirstDay = !lostStreak && streak === 0;
  const isStreakActive = !lostStreak && streak > 0;
  const isPowerActive = isStreakActive || isFirstDay;

  useEffect(() => {
    if (!open) return;
    setPoseTick(0);
    setSoundPlayed(false);
    soundPlayedRef.current = false;

    const releaseScrollLock = acquireBodyScrollLock();
    let poseTimer: number | null = null;

    const triggerIntroSound = (defeat: boolean) => {
      if (soundPlayedRef.current) return;
      const ok = defeat ? playStreakDefeatSound() : playStreakVictorySound();
      if (ok) {
        soundPlayedRef.current = true;
        setSoundPlayed(true);
      }
    };

    // Sem fase de espera/verificação: vai direto para a animação correta da ofensiva real
    if (lostStreak) {
      triggerIntroSound(true);
    } else {
      triggerIntroSound(false);
      poseTimer = window.setInterval(() => {
        setPoseTick((t) => t + 1);
      }, 1900);
    }

    const handleCloseTopModal = (ev: Event) => {
      ev.preventDefault();
      onStartRef.current();
    };
    window.addEventListener('ruptura:close-top-modal', handleCloseTopModal);

    return () => {
      window.removeEventListener('ruptura:close-top-modal', handleCloseTopModal);
      releaseScrollLock();
      stopNotificationSound();
      if (poseTimer !== null) window.clearInterval(poseTimer);
    };
  }, [open, lostStreak, isFirstDay, isStreakActive]);

  function handleReplaySound() {
    void unlockAudioContext().then((running) => {
      if (!running || !openRef.current) return;
      const ok = lostStreak ? playStreakDefeatSound() : playStreakVictorySound();
      if (ok) {
        soundPlayedRef.current = true;
        setSoundPlayed(true);
      }
    });
  }

  if (!open) return null;

  const activePose = lostStreak ? 'idle' : poseTick % 2 === 0 ? 'flex' : 'victory';
  const activeMood = lostStreak ? 'sad' : undefined;
  const speechText = lostStreak
    ? 'Vamos recomeçar!'
    : isFirstDay
      ? 'Dia 1 — Bora!'
      : streak >= 7
        ? `${streak} dias voando!`
        : 'Vamoos!';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Abertura diária de ofensiva"
      onClick={() => {
        void unlockAudioContext();
        if (!soundPlayedRef.current) {
          handleReplaySound();
        }
      }}
      className="fixed inset-0 z-[85] flex flex-col items-center justify-center overflow-x-hidden overflow-y-auto px-5 py-6 text-white select-none"
      style={{
        paddingTop: 'max(1.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
        backgroundColor: isPowerActive ? '#060913' : '#04060d',
        backgroundImage: isPowerActive
          ? 'radial-gradient(circle at 50% 34%, rgba(245, 158, 11, 0.34) 0%, transparent 54%), radial-gradient(circle at 18% 82%, rgba(234, 88, 12, 0.24) 0%, transparent 50%), radial-gradient(circle at 82% 20%, rgba(16, 185, 129, 0.16) 0%, transparent 45%), linear-gradient(165deg, #1b1106 0%, #110d20 52%, #060913 100%)'
          : 'radial-gradient(circle at 50% 36%, rgba(56, 189, 248, 0.16) 0%, transparent 52%), radial-gradient(circle at 50% 85%, rgba(51, 65, 85, 0.28) 0%, transparent 55%), linear-gradient(165deg, #0d1526 0%, #090d1a 55%, #04060d 100%)',
      }}
    >
      {/* Divine radial rays when power is active */}
      <motion.div
        aria-hidden="true"
        animate={{
          opacity: isPowerActive ? 0.55 : 0,
          scale: isPowerActive ? [1, 1.08, 1] : 0.72,
          rotate: isPowerActive ? 360 : 0,
        }}
        transition={{
          opacity: { duration: 0.9 },
          scale: { duration: 3.4, repeat: Infinity, ease: 'easeInOut' },
          rotate: { duration: 24, repeat: Infinity, ease: 'linear' },
        }}
        className="pointer-events-none transform-gpu will-change-transform absolute h-[380px] w-[380px] rounded-full blur-2xl sm:h-[520px] sm:w-[520px]"
        style={{
          backfaceVisibility: 'hidden',
          background:
            'conic-gradient(from 0deg, transparent 0deg, rgba(251,191,36,0.45) 30deg, transparent 60deg, rgba(254,240,138,0.35) 120deg, transparent 150deg, rgba(251,191,36,0.45) 210deg, transparent 240deg, rgba(254,240,138,0.35) 300deg, transparent 360deg)',
        }}
      />

      <div className="relative z-10 my-auto flex w-full max-w-sm flex-col items-center py-2 text-center">
        {/* Streak Counter Pill */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          className={`mb-4 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-extrabold tracking-wider uppercase transition-all duration-700 ${
            isPowerActive
              ? 'border-amber-300/60 bg-amber-500/20 text-amber-200 shadow-[0_0_24px_rgba(245,158,11,0.35)]'
              : 'border-slate-600/60 bg-slate-800/70 text-slate-300'
          }`}
        >
          <Flame className={`h-4 w-4 ${isPowerActive ? 'text-amber-400' : 'text-slate-500'}`} />
          <span>
            {streak} {streak === 1 ? 'dia de ofensiva' : 'dias de ofensiva'}
          </span>
          {bestStreak > 0 && (
            <span className="opacity-70">· Recorde {bestStreak}d</span>
          )}
        </motion.div>

        {/* Speech Bubble ("Vamoos!" or "Help") */}
        <motion.div
          key={speechText}
          initial={{ opacity: 0, scale: 0.75, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 22 }}
          className={`relative mb-1 rounded-2xl border px-5 py-2 font-display text-lg font-black tracking-wide shadow-xl ${
            !isPowerActive
              ? 'border-sky-400/50 bg-slate-900/95 text-sky-200'
              : 'border-amber-300 bg-white text-slate-950'
          }`}
        >
          {speechText}
          <span
            aria-hidden="true"
            className={`absolute -bottom-2 left-1/2 h-3.5 w-3.5 -translate-x-1/2 rotate-45 border-r border-b ${
              !isPowerActive
                ? 'border-sky-400/50 bg-slate-900'
                : 'border-amber-300 bg-white'
            }`}
          />
        </motion.div>

        {/* Isolated Animated Avatar Stage */}
        <motion.div
          animate={
            isPowerActive
              ? { y: [0, -8, 0], scale: [1, 1.03, 1] }
              : { y: 4, scale: 0.96 }
          }
          transition={
            isPowerActive
              ? { duration: 2.2, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.9 }
          }
          className={`relative flex items-center justify-center py-2 transform-gpu transition-[filter] duration-700 ${
            isPowerActive ? '' : 'saturate-50 brightness-90'
          }`}
        >
          <Avatar2D3D
            config={
              !isPowerActive
                ? { ...avatar, aura: 'none' }
                : avatar
            }
            size="xl"
            pose={activePose}
            moodOverride={activeMood}
            divineGlow={isPowerActive}
            motionMode={isPowerActive ? 'celebrate' : 'none'}
          />
        </motion.div>

        {/* Contextual subtitle */}
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.15 }}
          className="mt-1 max-w-xs text-xs leading-relaxed text-slate-300 sm:text-sm"
        >
          {lostStreak ? (
            <>
              Sua ofensiva está zerada hoje, <strong className="text-white">{userFirstName}</strong>. Complete seu Guia Matinal hoje para acender sua chama novamente!
            </>
          ) : isFirstDay ? (
            <>
              <Sparkles className="mr-1 inline h-3.5 w-3.5 text-amber-300" />
              Bem-vindo à Arena, <strong className="text-white">{userFirstName}</strong>! Complete seu primeiro Guia Matinal hoje para acender sua ofensiva.
            </>
          ) : (
            <>
              <Sparkles className="mr-1 inline h-3.5 w-3.5 text-amber-300" />
              Ofensiva ativa de <strong className="text-amber-300">{streak} {streak === 1 ? 'dia' : 'dias'}</strong>, <strong className="text-white">{userFirstName}</strong>! Vamos conquistar mais um dia.
            </>
          )}
        </motion.p>

        {/* Game-Style "Iniciar" Button */}
        <motion.button
          type="button"
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.96 }}
          onClick={(e) => {
            e.stopPropagation();
            void unlockAudioContext();
            stopNotificationSound();
            onStart();
          }}
          className="accent-glow-btn mt-6 flex min-h-[52px] w-full max-w-[240px] items-center justify-center gap-2.5 rounded-2xl px-8 py-3.5 font-display text-base font-extrabold tracking-wide shadow-[0_12px_36px_rgba(245,158,11,0.4)]"
        >
          <Play className="h-5 w-5 fill-current" />
          Iniciar
        </motion.button>

        {!soundPlayed && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleReplaySound();
            }}
            className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/85 transition hover:bg-white/20"
          >
            <Volume2 className="h-3.5 w-3.5 text-amber-300" />
            Ativar som da animação
          </button>
        )}
      </div>
    </div>
  );
}
