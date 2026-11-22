import { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Award,
  CheckCircle2,
  Flame,
  Sparkles,
  Target,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { CelebrationEvent, VictoryCelebrationStyle } from '../types/miracle';
import { Avatar2D3D } from './Avatar2D3D';

export function GoldNuggetIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {/* 3D Faceted Gold Nugget */}
      <polygon
        points="12,2 20,6 22,14 17,21 7,21 2,14 4,6"
        fill="#F59E0B"
        stroke="#B45309"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <polygon points="12,2 20,6 15,11 8,9 4,6" fill="#FDE047" />
      <polygon points="4,6 8,9 7,16 2,14" fill="#FBBF24" />
      <polygon points="8,9 15,11 14,17 7,16" fill="#F59E0B" />
      <polygon points="15,11 20,6 22,14 14,17" fill="#D97706" />
      <polygon points="7,16 14,17 17,21 7,21 2,14" fill="#B45309" opacity="0.7" />
      {/* Specular gleam */}
      <path
        d="M 10 4.5 L 11 7 L 13.5 8 L 11 9 L 10 11.5 L 9 9 L 6.5 8 L 9 7 Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

interface CelebrationOverlayProps {
  events: CelebrationEvent[];
  celebrationStyle?: VictoryCelebrationStyle;
  onDismiss: (id: string) => void;
}

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  vRot: number;
  alpha: number;
  shape: 'rect' | 'circle' | 'nugget' | 'star' | 'diamond';
}

const CONFETTI_COLORS = ['#f59e0b', '#10b981', '#38bdf8', '#f472b6', '#facc15', '#ffffff'];
const GOLD_RAIN_COLORS = ['#fde047', '#fbbf24', '#f59e0b', '#d97706', '#ffffff'];
const COSMIC_COLORS = ['#38bdf8', '#a855f7', '#ec4899', '#fde047', '#2dd4bf'];
const LIGHTNING_COLORS = ['#fde047', '#38bdf8', '#ffffff', '#f59e0b'];

function CelebrationConfettiCanvas({
  burstKey,
  style = 'classic',
}: {
  burstKey: string | null;
  style?: VictoryCelebrationStyle;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!burstKey || prefersReducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      canvas.width = Math.round(viewW * dpr);
      canvas.height = Math.round(viewH * dpr);
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: ConfettiParticle[] = [];
    const count = Math.min(86, Math.max(44, Math.round(viewW / 14)));
    const originX = viewW * 0.5;
    const originY = viewH * 0.28;

    const palette =
      style === 'gold_rain' || style === 'champion_trophy'
        ? GOLD_RAIN_COLORS
        : style === 'cosmic_supernova'
          ? COSMIC_COLORS
          : style === 'lightning_storm'
            ? LIGHTNING_COLORS
            : CONFETTI_COLORS;

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (style === 'fireworks_festival' ? 4.5 : 3) + Math.random() * 9.5;
      const burstOffsetX =
        style === 'fireworks_festival'
          ? (i % 3 === 0 ? -viewW * 0.22 : i % 3 === 1 ? viewW * 0.22 : 0)
          : (Math.random() - 0.5) * 180;
      const shape: ConfettiParticle['shape'] =
        style === 'gold_rain'
          ? i % 3 === 0
            ? 'star'
            : 'nugget'
          : style === 'cosmic_supernova' || style === 'lightning_storm'
            ? i % 2 === 0
              ? 'diamond'
              : 'star'
            : style === 'champion_trophy' || style === 'fireworks_festival'
              ? i % 2 === 0
                ? 'star'
                : 'nugget'
              : i % 3 === 0
                ? 'circle'
                : 'rect';
      particles.push({
        x: originX + burstOffsetX,
        y: originY + (Math.random() - 0.5) * 60,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 4.8,
        size: 6 + Math.random() * 7,
        color: palette[i % palette.length],
        rotation: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.25,
        alpha: 1,
        shape,
      });
    }

    let rafId = 0;
    const startTime = performance.now();
    let lastTime = startTime;
    const maxDurationMs = 2600;

    const render = (now: number) => {
      const elapsed = now - startTime;
      const dtScale = Math.min(2.5, Math.max(0.25, (now - lastTime) / 16.6667));
      lastTime = now;
      ctx.clearRect(0, 0, viewW, viewH);

      let alive = false;
      for (const p of particles) {
        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;
        p.vy += 0.24 * dtScale; // gentle gravity normalized for 60Hz/120Hz
        p.vx *= Math.pow(0.99, dtScale);
        p.rotation += p.vRot * dtScale;
        if (elapsed > maxDurationMs * 0.55) {
          p.alpha = Math.max(0, 1 - (elapsed - maxDurationMs * 0.55) / (maxDurationMs * 0.45));
        }

        if (p.alpha > 0.02 && p.y < viewH + 40) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          if (p.shape === 'circle') {
            ctx.beginPath();
            ctx.arc(0, 0, p.size * 0.45, 0, Math.PI * 2);
            ctx.fill();
          } else if (p.shape === 'diamond') {
            ctx.beginPath();
            ctx.moveTo(0, -p.size * 0.65);
            ctx.lineTo(p.size * 0.5, 0);
            ctx.lineTo(0, p.size * 0.65);
            ctx.lineTo(-p.size * 0.5, 0);
            ctx.closePath();
            ctx.fill();
          } else if (p.shape === 'nugget') {
            ctx.beginPath();
            ctx.moveTo(0, -p.size * 0.55);
            ctx.lineTo(p.size * 0.5, -p.size * 0.2);
            ctx.lineTo(p.size * 0.4, p.size * 0.45);
            ctx.lineTo(-p.size * 0.4, p.size * 0.45);
            ctx.lineTo(-p.size * 0.5, -p.size * 0.2);
            ctx.closePath();
            ctx.fill();
          } else if (p.shape === 'star') {
            ctx.beginPath();
            for (let s = 0; s < 5; s++) {
              const aOuter = (s * Math.PI * 2) / 5 - Math.PI / 2;
              const aInner = aOuter + Math.PI / 5;
              const rOut = p.size * 0.62;
              const rIn = p.size * 0.26;
              if (s === 0) ctx.moveTo(Math.cos(aOuter) * rOut, Math.sin(aOuter) * rOut);
              else ctx.lineTo(Math.cos(aOuter) * rOut, Math.sin(aOuter) * rOut);
              ctx.lineTo(Math.cos(aInner) * rIn, Math.sin(aInner) * rIn);
            }
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6);
          }
          ctx.restore();
        }
      }

      if (alive && elapsed < maxDurationMs) {
        rafId = window.requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, viewW, viewH);
      }
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, viewW, viewH);
    };
  }, [burstKey, style, prefersReducedMotion]);

  if (!burstKey || prefersReducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60]"
    />
  );
}

function getKindIcon(kind: CelebrationEvent['kind']) {
  switch (kind) {
    case 'victory_day':
      return Trophy;
    case 'medal':
      return Award;
    case 'goal_achieved':
      return Target;
    case 'streak_milestone':
      return Flame;
    case 'duo_achievement':
    case 'group_achievement':
      return Users;
    case 'wake_step':
    case 'task_done':
    default:
      return CheckCircle2;
  }
}

export function CelebrationOverlay({
  events,
  celebrationStyle = 'classic',
  onDismiss,
}: CelebrationOverlayProps) {
  const prefersReducedMotion = useReducedMotion();

  // Pick latest epic event that warrants confetti + featured spotlight card
  const latestConfettiEvent = events.find((e) => e.confetti) ?? events[0];
  const activeStyle = latestConfettiEvent?.celebrationStyle ?? celebrationStyle;
  const spotlightEvent = events.find(
    (e) =>
      e.kind === 'victory_day' ||
      e.kind === 'medal' ||
      e.kind === 'goal_achieved' ||
      e.kind === 'duo_achievement' ||
      e.kind === 'group_achievement'
  );
  const compactCornerEvents = events.filter((e) => e.id !== spotlightEvent?.id).slice(0, 3);

  return (
    <>
      <CelebrationConfettiCanvas
        burstKey={latestConfettiEvent?.confetti || activeStyle !== 'classic' ? (latestConfettiEvent?.id ?? null) : null}
        style={activeStyle}
      />

      {/* Featured Non-Blocking Animated Celebration Pop-Up (Top-Right / Floating Overlay, Zero Layout Shift) */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed top-[calc(0.75rem+env(safe-area-inset-top,0px))] right-3 z-[55] flex w-[calc(100vw-1.5rem)] max-w-sm flex-col items-end gap-2.5 sm:top-auto sm:right-6 sm:bottom-6"
      >
        <AnimatePresence mode="popLayout">
          {spotlightEvent && (
            <motion.div
              key={spotlightEvent.id}
              layout={!prefersReducedMotion}
              initial={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.78, y: 26, rotate: -1.5 }
              }
              animate={
                prefersReducedMotion
                  ? { opacity: 1 }
                  : { opacity: 1, scale: 1, y: 0, rotate: 0 }
              }
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.88, x: 40 }
              }
              transition={{ type: 'spring', stiffness: 360, damping: 22 }}
              className="pointer-events-auto medal-shine-container surface-elevated border-accent-glow relative w-full overflow-hidden rounded-3xl border p-4 shadow-2xl backdrop-blur-2xl"
              role="status"
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent shadow-inner">
                    {(() => {
                      const Icon = getKindIcon(spotlightEvent.kind);
                      return (
                        <Icon
                          className={`h-5 w-5 ${
                            spotlightEvent.kind === 'streak_milestone' ||
                            spotlightEvent.kind === 'duo_achievement'
                              ? 'flame-flicker'
                              : ''
                          }`}
                        />
                      );
                    })()}
                  </span>
                  <div className="min-w-0">
                    {spotlightEvent.badgeText && (
                      <span className="font-mono-tabular inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[10px] font-bold text-accent uppercase">
                        <Sparkles className="h-2.5 w-2.5" />
                        {spotlightEvent.badgeText}
                      </span>
                    )}
                    <h3 className="font-display mt-0.5 text-sm font-bold leading-tight sm:text-base">
                      {spotlightEvent.title}
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDismiss(spotlightEvent.id)}
                  aria-label="Fechar celebração"
                  className="rounded-xl p-1 opacity-70 transition hover:bg-white/10 hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-1.5 text-xs leading-relaxed opacity-90">
                {spotlightEvent.subtitle}
              </p>

              {/* Animated Avatar(s) Showcase inside Victory / Duo / Group Pop-up */}
              {spotlightEvent.avatars && spotlightEvent.avatars.length > 0 && (
                <div
                  className="surface-card mt-3 flex items-center justify-center gap-3 overflow-x-auto rounded-2xl px-3 py-2"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  {spotlightEvent.avatars.slice(0, 4).map((member, index) => (
                    <div key={`${member.name}-${index}`} className="flex flex-col items-center">
                      <Avatar2D3D
                        config={member.avatar}
                        size="sm"
                        pose="victory"
                        motionMode="celebrate"
                      />
                      <span className="max-w-[74px] truncate text-[10px] font-semibold">
                        {member.name}
                      </span>
                      {typeof member.streak === 'number' && (
                        <span className="font-mono-tabular text-[9px] font-bold text-accent">
                          🔥 {member.streak}d
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {((typeof spotlightEvent.xpReward === 'number' && spotlightEvent.xpReward > 0) ||
                (typeof spotlightEvent.goldReward === 'number' && spotlightEvent.goldReward > 0)) && (
                <div className="mt-2.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="opacity-75">Recompensa desbloqueada</span>
                  <div className="flex items-center gap-1.5">
                    {typeof spotlightEvent.goldReward === 'number' && spotlightEvent.goldReward > 0 && (
                      <span className="font-mono-tabular inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 font-extrabold text-amber-300">
                        <GoldNuggetIcon className="h-3.5 w-3.5" />
                        +{spotlightEvent.goldReward} Gold
                      </span>
                    )}
                    {typeof spotlightEvent.xpReward === 'number' && spotlightEvent.xpReward > 0 && (
                      <span className="font-mono-tabular rounded-lg bg-accent-soft px-2 py-0.5 font-bold text-accent">
                        +{spotlightEvent.xpReward} XP
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div
                className="toast-progress-bar absolute right-0 bottom-0 left-0 h-1 bg-[var(--accent)] opacity-75"
                style={{
                  ['--toast-duration' as string]: `${spotlightEvent.durationMs ?? 7200}ms`,
                }}
              />
            </motion.div>
          )}

          {compactCornerEvents.map((ev) => {
            const Icon = getKindIcon(ev.kind);
            return (
              <motion.div
                key={ev.id}
                layout={!prefersReducedMotion}
                initial={
                  prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 36, scale: 0.9 }
                }
                animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, x: 0, scale: 1 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, x: 36, scale: 0.92 }}
                transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                className="pointer-events-auto surface-elevated border-accent-glow relative flex w-full items-center justify-between gap-2.5 overflow-hidden rounded-2xl border px-3.5 py-2.5 text-xs shadow-xl backdrop-blur-2xl"
                role="status"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-bold text-accent">{ev.title}</p>
                    <p className="truncate text-[11px] opacity-85">{ev.subtitle}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {typeof ev.goldReward === 'number' && ev.goldReward > 0 && (
                    <span className="font-mono-tabular inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[10px] font-extrabold text-amber-300">
                      <GoldNuggetIcon className="h-3 w-3" />
                      +{ev.goldReward} Gold
                    </span>
                  )}
                  {typeof ev.xpReward === 'number' && ev.xpReward > 0 && (
                    <span className="font-mono-tabular rounded-lg bg-accent-soft px-2 py-0.5 text-[10px] font-bold text-accent">
                      +{ev.xpReward} XP
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onDismiss(ev.id)}
                    aria-label="Dispensar"
                    className="rounded-lg p-1 opacity-65 transition hover:bg-white/10 hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div
                  className="toast-progress-bar absolute right-0 bottom-0 left-0 h-0.5 bg-[var(--accent)] opacity-70"
                  style={{
                    ['--toast-duration' as string]: `${ev.durationMs ?? 5200}ms`,
                  }}
                />
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </>
  );
}
