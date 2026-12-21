import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Sparkles, X } from 'lucide-react';
import type { AvatarConfig } from '../types/miracle';
import { acquireBodyScrollLock } from '../utils/scrollLock';
import { Avatar2D3D } from './Avatar2D3D';
import { GoldNuggetIcon } from './CelebrationOverlay';

export type RewardAnimationKind = 'gold' | 'chest' | 'calendar_gold' | 'calendar_item';

export interface RewardCelebrationPayload {
  id: string;
  kind: RewardAnimationKind;
  title: string;
  subtitle?: string;
  badgeText?: string;
  goldAmount?: number;
  xpAmount?: number;
  itemName?: string;
  itemBadge?: string;
  avatar: AvatarConfig;
  userName?: string;
}

interface RewardCelebrationOverlayProps {
  payload: RewardCelebrationPayload | null;
  onClose: () => void;
}

const FALLING_COINS = Array.from({ length: 14 }, (_, idx) => ({
  id: idx,
  startX: ((idx % 7) - 3) * 34 + (idx % 2 === 0 ? -12 : 12),
  delay: 0.12 + idx * 0.13,
  duration: 0.85 + (idx % 3) * 0.12,
  size: idx % 3 === 0 ? 30 : 24,
  rotate: (idx % 2 === 0 ? 1 : -1) * (180 + idx * 25),
}));

const CHEST_BURST_COINS = Array.from({ length: 10 }, (_, idx) => {
  const angle = -Math.PI * 0.15 - (idx / 9) * Math.PI * 0.7;
  const dist = 75 + (idx % 3) * 28;
  return {
    id: idx,
    dx: Math.cos(angle) * dist,
    dy: Math.sin(angle) * dist - 20,
    delay: 1.35 + idx * 0.05,
  };
});

function AnimatedChestSvg({ opened }: { opened: boolean }) {
  return (
    <svg
      viewBox="0 0 140 120"
      className="h-28 w-32 drop-shadow-[0_14px_28px_rgba(0,0,0,0.55)] sm:h-32 sm:w-36"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="chestWood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#9a5520" />
          <stop offset="55%" stopColor="#6b3410" />
          <stop offset="100%" stopColor="#431d07" />
        </linearGradient>
        <linearGradient id="chestGold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="45%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <radialGradient id="chestGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fef08a" stopOpacity="0.95" />
          <stop offset="60%" stopColor="#f59e0b" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Inner golden burst when opened */}
      {opened && <ellipse cx="70" cy="54" rx="58" ry="32" fill="url(#chestGlow)" />}

      {/* Chest base */}
      <rect x="20" y="56" width="100" height="50" rx="10" fill="url(#chestWood)" stroke="#f59e0b" strokeWidth="3.5" />
      {/* Gold metal straps on base */}
      <rect x="34" y="56" width="10" height="50" fill="url(#chestGold)" />
      <rect x="96" y="56" width="10" height="50" fill="url(#chestGold)" />
      {/* Base rim */}
      <rect x="18" y="54" width="104" height="9" rx="4" fill="url(#chestGold)" />

      {/* Animated lid */}
      <motion.g
        style={{ transformOrigin: '70px 54px' }}
        animate={opened ? { rotate: -34, y: -14, x: -6 } : { rotate: 0, y: 0, x: 0 }}
        transition={{ type: 'spring', stiffness: 180, damping: 14 }}
      >
        <path
          d="M20 54 C20 26, 120 26, 120 54 Z"
          fill="url(#chestWood)"
          stroke="#f59e0b"
          strokeWidth="3.5"
        />
        <path d="M35 34 L43 32 L44 54 L34 54 Z" fill="url(#chestGold)" />
        <path d="M97 32 L105 34 L106 54 L96 54 Z" fill="url(#chestGold)" />
      </motion.g>

      {/* Center lock */}
      <rect x="60" y="51" width="20" height="22" rx="5" fill="url(#chestGold)" stroke="#78350f" strokeWidth="2" />
      <circle cx="70" cy="60" r="3" fill="#451a03" />
      <rect x="68.5" y="61" width="3" height="6" rx="1" fill="#451a03" />
    </svg>
  );
}

export function RewardCelebrationOverlay({ payload, onClose }: RewardCelebrationOverlayProps) {
  const prefersReducedMotion = useReducedMotion();
  const [animationDone, setAnimationDone] = useState(false);
  const [chestOpened, setChestOpened] = useState(false);
  const [displayedGold, setDisplayedGold] = useState(0);

  const totalDurationMs = useMemo(() => {
    if (prefersReducedMotion) return 600;
    if (!payload) return 2800;
    if (payload.kind === 'chest') return 3000;
    if (payload.kind === 'calendar_item') return 2900;
    return 2800;
  }, [payload, prefersReducedMotion]);

  const isOpen = Boolean(payload);
  useEffect(() => {
    if (!isOpen) return;
    return acquireBodyScrollLock();
  }, [isOpen]);

  useEffect(() => {
    if (!payload) return;
    setAnimationDone(false);
    setChestOpened(false);
    setDisplayedGold(0);

    const openChestTimer =
      payload.kind === 'chest'
        ? window.setTimeout(() => setChestOpened(true), prefersReducedMotion ? 120 : 1250)
        : undefined;

    const doneTimer = window.setTimeout(() => {
      setAnimationDone(true);
      if (payload.kind === 'chest') setChestOpened(true);
      if (typeof payload.goldAmount === 'number') setDisplayedGold(payload.goldAmount);
    }, totalDurationMs);

    return () => {
      if (openChestTimer) window.clearTimeout(openChestTimer);
      window.clearTimeout(doneTimer);
    };
  }, [payload, prefersReducedMotion, totalDurationMs]);

  // Smooth rolling counter for exact Gold value
  useEffect(() => {
    if (!payload || !payload.goldAmount || payload.goldAmount <= 0) return;
    if (animationDone || prefersReducedMotion) {
      setDisplayedGold(payload.goldAmount);
      return;
    }

    const target = payload.goldAmount;
    const startDelay = payload.kind === 'chest' ? 1300 : 350;
    const countDuration = payload.kind === 'chest' ? 1200 : 1900;
    let rafId = 0;
    let startTime = 0;

    const delayTimer = window.setTimeout(() => {
      const tick = (now: number) => {
        if (!startTime) startTime = now;
        const progress = Math.min(1, (now - startTime) / countDuration);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplayedGold(Math.round(target * eased));
        if (progress < 1) {
          rafId = window.requestAnimationFrame(tick);
        }
      };
      rafId = window.requestAnimationFrame(tick);
    }, startDelay);

    return () => {
      window.clearTimeout(delayTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [payload, animationDone, prefersReducedMotion]);

  // Close with Escape / Android hardware back (capture phase so underlying modals never close together)
  useEffect(() => {
    if (!payload) return;
    const handleBackOrEsc = () => {
      if (animationDone) {
        onClose();
      } else {
        setAnimationDone(true);
        setChestOpened(true);
        if (payload.goldAmount) setDisplayedGold(payload.goldAmount);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        handleBackOrEsc();
      }
    };
    const onHardwareBack = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      handleBackOrEsc();
    };
    window.addEventListener('keydown', onKey, { capture: true });
    window.addEventListener('ruptura:close-top-modal', onHardwareBack, { capture: true });
    return () => {
      window.removeEventListener('keydown', onKey, { capture: true });
      window.removeEventListener('ruptura:close-top-modal', onHardwareBack, { capture: true });
    };
  }, [payload, animationDone, onClose]);

  if (typeof document === 'undefined') return null;

  const handleSkip = () => {
    setChestOpened(true);
    if (payload?.goldAmount) setDisplayedGold(payload.goldAmount);
    setAnimationDone(true);
  };

  const isGoldCatch = payload?.kind === 'gold' || payload?.kind === 'calendar_gold';
  const isChest = payload?.kind === 'chest';
  const isCalendarItem = payload?.kind === 'calendar_item';

  return createPortal(
    <AnimatePresence>
      {payload && (
      <motion.div
        key={payload.id}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        role="dialog"
        aria-modal="true"
        aria-label={payload.title}
        className="fixed inset-0 z-[140] flex flex-col items-center justify-center overflow-hidden px-5 py-8 text-center select-none"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          backgroundImage:
            'radial-gradient(circle at 50% 42%, color-mix(in srgb, var(--accent) 26%, transparent) 0%, color-mix(in srgb, var(--bg-canvas) 96%, black) 68%)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Top-Right Control: subtle "Pular" during animation, then "X" after animation ends */}
        <div
          className="fixed top-4 right-4 z-30"
          style={{ top: 'max(1rem, env(safe-area-inset-top))' }}
        >
          {!animationDone ? (
            <button
              type="button"
              onClick={handleSkip}
              className="rounded-full border px-3 py-1.5 text-[11px] font-semibold tracking-wide opacity-80 transition hover:opacity-100"
              style={{
                borderColor: 'var(--border-subtle)',
                backgroundColor: 'color-mix(in srgb, var(--bg-surface) 75%, transparent)',
              }}
            >
              Pular
            </button>
          ) : (
            <motion.button
              type="button"
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 320, damping: 20 }}
              onClick={onClose}
              aria-label="Fechar animação de recompensa"
              className="flex h-11 w-11 items-center justify-center rounded-full border shadow-xl transition hover:scale-105 active:scale-95"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-surface)',
              }}
            >
              <X className="h-5 w-5" />
            </motion.button>
          )}
        </div>

        {/* Badge Header */}
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="relative z-10 mb-4 space-y-1.5"
        >
          {payload.badgeText && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-accent-glow bg-accent-soft px-3.5 py-1 font-mono-tabular text-[11px] font-bold tracking-wider text-accent uppercase">
              <Sparkles className="h-3.5 w-3.5" />
              {payload.badgeText}
            </span>
          )}
          <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            {payload.title}
          </h2>
        </motion.div>

        {/* Central Animated Stage */}
        <div className="relative z-10 my-2 flex h-64 w-full max-w-md items-center justify-center sm:h-72">
          {/* Rotating ambient glow behind stage */}
          <motion.div
            aria-hidden="true"
            animate={prefersReducedMotion ? undefined : { rotate: 360 }}
            transition={{ repeat: Infinity, duration: 20, ease: 'linear' }}
            className="pointer-events-none absolute h-60 w-60 rounded-full opacity-35 blur-2xl"
            style={{
              background:
                'conic-gradient(from 0deg, var(--accent), transparent 35%, #f59e0b 65%, transparent 100%)',
            }}
          />

          {/* SCENE 1: GOLD CATCHING (Avatar looks up and catches coins falling into hands) */}
          {isGoldCatch && (
            <div className="relative flex h-full w-full flex-col items-center justify-end pb-3">
              {/* Falling coins converging into avatar's hands */}
              {!prefersReducedMotion &&
                FALLING_COINS.map((coin) => (
                  <motion.div
                    key={coin.id}
                    initial={{ x: coin.startX, y: -230, opacity: 0, scale: 0.7, rotate: 0 }}
                    animate={
                      animationDone
                        ? { x: coin.startX * 0.2, y: -40, opacity: 0, scale: 0.4 }
                        : {
                            x: [coin.startX, coin.startX * 0.45, 0],
                            y: [-230, -85, -18],
                            opacity: [0, 1, 1, 0],
                            scale: [0.8, 1.15, 0.95, 0.3],
                            rotate: coin.rotate,
                          }
                    }
                    transition={{
                      delay: animationDone ? 0 : coin.delay,
                      duration: animationDone ? 0.15 : coin.duration,
                      ease: 'easeIn',
                    }}
                    className="pointer-events-none absolute bottom-20 z-20"
                  >
                    <GoldNuggetIcon
                      className={`drop-shadow-[0_0_12px_rgba(251,191,36,0.85)] ${
                        coin.size > 26 ? 'h-8 w-8' : 'h-6 w-6'
                      }`}
                    />
                  </motion.div>
                ))}

              {/* Catch spark burst on hands */}
              {!prefersReducedMotion && !animationDone && (
                <motion.div
                  aria-hidden="true"
                  animate={{ scale: [0.7, 1.3, 0.85, 1.25], opacity: [0.25, 0.85, 0.35, 0.75] }}
                  transition={{ repeat: Infinity, duration: 0.55 }}
                  className="pointer-events-none absolute bottom-20 z-20 h-16 w-24 rounded-full bg-amber-300/30 blur-lg"
                />
              )}

              {/* Avatar looking up and catching coins simultaneously */}
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={
                  animationDone
                    ? { y: 0, opacity: 1, rotate: 0, scale: 1.05 }
                    : {
                        y: [0, -7, 0, -6, 0, -7, 0],
                        opacity: 1,
                        rotate: [-3, 3, -2, 3, -2, 0],
                        scale: [1, 1.04, 1, 1.05, 1],
                      }
                }
                transition={{ duration: 2.2, ease: 'easeInOut' }}
                className="relative z-10"
              >
                <Avatar2D3D
                  config={payload.avatar}
                  size="lg"
                  pose="victory"
                  motionMode={animationDone ? 'float' : 'celebrate'}
                />
              </motion.div>
            </div>
          )}

          {/* SCENE 2: CHEST OPENING (Chest appears, Avatar walks in and opens it) */}
          {isChest && (
            <div className="relative flex h-full w-full items-end justify-center gap-2 pb-4">
              {/* Avatar walking up to the chest */}
              <motion.div
                initial={prefersReducedMotion ? { x: -16, opacity: 1 } : { x: -150, opacity: 0 }}
                animate={
                  prefersReducedMotion
                    ? { x: -16, opacity: 1 }
                    : {
                        x: [-150, -105, -62, -26, -16],
                        y: [0, -10, 0, -10, 0],
                        opacity: [0, 1, 1, 1, 1],
                      }
                }
                transition={{ duration: 1.2, ease: 'easeOut' }}
                className="relative z-20"
              >
                <Avatar2D3D
                  config={payload.avatar}
                  size="md"
                  pose={chestOpened ? 'victory' : 'idle'}
                  motionMode={chestOpened ? 'celebrate' : 'climb'}
                />
              </motion.div>

              {/* Treasure Chest + Coin Burst */}
              <div className="relative z-10 flex items-center justify-center">
                {chestOpened &&
                  !prefersReducedMotion &&
                  CHEST_BURST_COINS.map((c) => (
                    <motion.div
                      key={c.id}
                      initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
                      animate={{
                        x: c.dx,
                        y: c.dy,
                        opacity: [0, 1, 1, 0],
                        scale: [0.4, 1.15, 0.9],
                      }}
                      transition={{ delay: c.delay - 1.25, duration: 0.95, ease: 'easeOut' }}
                      className="pointer-events-none absolute z-30"
                    >
                      <GoldNuggetIcon className="h-6 w-6 drop-shadow-[0_0_10px_rgba(251,191,36,0.9)]" />
                    </motion.div>
                  ))}

                <motion.div
                  initial={{ scale: 0.75, opacity: 0 }}
                  animate={
                    chestOpened
                      ? { scale: [1, 1.12, 1.04], opacity: 1 }
                      : { scale: 1, opacity: 1 }
                  }
                  transition={{ duration: 0.45 }}
                >
                  <AnimatedChestSvg opened={chestOpened} />
                </motion.div>
              </div>
            </div>
          )}

          {/* SCENE 3: CALENDAR ITEM / EXCLUSIVE REWARD */}
          {isCalendarItem && (
            <div className="relative flex h-full w-full flex-col items-center justify-center gap-2">
              <motion.div
                initial={{ scale: 0.5, y: 24, opacity: 0 }}
                animate={{ scale: [0.5, 1.12, 1], y: 0, opacity: 1 }}
                transition={{ duration: 0.75, ease: 'easeOut' }}
                className="relative z-20 flex flex-col items-center"
              >
                <div className="mb-2 inline-flex items-center gap-2 rounded-2xl border-2 border-amber-400/75 bg-amber-500/15 px-4 py-2 shadow-[0_0_30px_rgba(245,158,11,0.35)]">
                  <Sparkles className="h-5 w-5 text-amber-300" />
                  <span className="font-display text-base font-extrabold text-amber-200 sm:text-lg">
                    {payload.itemName || 'Item Exclusivo Desbloqueado'}
                  </span>
                </div>
                {payload.itemBadge && (
                  <span className="mb-1 rounded-full bg-white/10 px-2.5 py-0.5 font-mono-tabular text-[10px] font-bold tracking-wider uppercase opacity-85">
                    {payload.itemBadge}
                  </span>
                )}
              </motion.div>

              <motion.div
                initial={{ y: 25, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.25, duration: 0.6 }}
                className="relative z-10"
              >
                <Avatar2D3D
                  config={payload.avatar}
                  size="md"
                  pose="victory"
                  motionMode="celebrate"
                />
              </motion.div>
            </div>
          )}
        </div>

        {/* Exact Reward Values Display */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: isChest ? 1.1 : 0.25, duration: 0.45 }}
          className="relative z-10 mt-2 flex flex-wrap items-center justify-center gap-3"
        >
          {typeof payload.goldAmount === 'number' && payload.goldAmount > 0 && (
            <div className="inline-flex items-center gap-2 rounded-2xl border border-amber-400/60 bg-amber-500/15 px-5 py-2.5 shadow-[0_0_24px_rgba(245,158,11,0.28)]">
              <GoldNuggetIcon className="h-6 w-6" />
              <span className="font-mono-tabular text-2xl font-black text-amber-300 sm:text-3xl">
                +{displayedGold} Gold
              </span>
            </div>
          )}

          {typeof payload.xpAmount === 'number' && payload.xpAmount > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-2xl border border-accent-glow bg-accent-soft px-4 py-2.5">
              <span className="font-mono-tabular text-xl font-black text-accent sm:text-2xl">
                +{payload.xpAmount} XP
              </span>
            </div>
          )}
        </motion.div>

        {payload.subtitle && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.82 }}
            transition={{ delay: 0.4 }}
            className="relative z-10 mt-3 max-w-md text-xs leading-relaxed sm:text-sm"
          >
            {payload.subtitle}
          </motion.p>
        )}

        {/* Bottom hint after animation ends */}
        <div className="relative z-10 mt-6 min-h-[44px]">
          {animationDone && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              onClick={onClose}
              className="accent-glow-btn rounded-xl px-7 py-2.5 text-sm font-bold shadow-lg transition hover:brightness-110 active:scale-95"
            >
              Continuar
            </motion.button>
          )}
        </div>
      </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
