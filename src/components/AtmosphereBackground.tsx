import { useEffect, useRef } from 'react';
import type { AccentPreset, ThemePreset } from '../types/miracle';
import { isDarkTheme } from '../utils/themes';

interface AtmosphereBackgroundProps {
  theme: ThemePreset;
  accent: AccentPreset;
}

const ACCENT_RGB: Record<AccentPreset, string> = {
  amber: '245, 158, 11',
  emerald: '16, 185, 129',
  cobalt: '59, 130, 246',
  terracotta: '234, 88, 12',
};

export function AtmosphereBackground({ theme, accent }: AtmosphereBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dark = isDarkTheme(theme);
  const accentRgb = ACCENT_RGB[accent] ?? ACCENT_RGB.amber;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const getDpr = () => Math.min(2, window.devicePixelRatio || 1);
    let dpr = getDpr();
    let width = window.innerWidth;
    let height = window.innerHeight;
    const applyCanvasSize = (w: number, h: number) => {
      dpr = getDpr();
      width = w;
      height = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    applyCanvasSize(width, height);

    const particles = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 193) % 100) / 100,
      y: ((i * 317) % 100) / 100,
      vx: ((i % 2 === 0 ? 1 : -1) * (0.04 + (i % 5) * 0.015)) / 1000,
      vy: (-0.06 - (i % 4) * 0.015) / 1000,
      radius: 1 + (i % 3) * 0.75,
      alpha: 0.14 + (i % 4) * 0.06,
    }));

    let rafId = 0;
    let lastTime = performance.now();
    const drawFrame = (dtScale = 1) => {
      ctx.clearRect(0, 0, width, height);
      for (const p of particles) {
        if (!prefersReduced) {
          p.x = (p.x + p.vx * dtScale + 1) % 1;
          p.y = (p.y + p.vy * dtScale + 1) % 1;
        }
        const px = p.x * width;
        const py = p.y * height;
        ctx.beginPath();
        ctx.arc(px, py, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = dark
          ? `rgba(${accentRgb}, ${p.alpha})`
          : `rgba(${accentRgb}, ${p.alpha * 0.7})`;
        ctx.fill();
      }
    };

    const render = (now = performance.now()) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      const dtScale = Math.min(2.5, Math.max(0.25, (now - lastTime) / 16.6667));
      lastTime = now;
      drawFrame(dtScale);
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    let resizeTimer: number | null = null;
    const handleResize = () => {
      if (!canvas) return;
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        const nextW = window.innerWidth;
        const nextH = window.innerHeight;
        // Ignora micro-variações de altura causadas pela barra de endereço mobile ao rolar (evita piscar o fundo)
        if (nextW === width && Math.abs(nextH - height) < 120) return;
        applyCanvasSize(nextW, nextH);
        drawFrame();
      }, 120);
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!prefersReduced && !rafId) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', handleVisibility);
    render();

    return () => {
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (resizeTimer) window.clearTimeout(resizeTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [dark, accentRgb]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{ contain: 'layout style paint' }}
    >
      {/* Volumetric dawn horizon & secondary ambient light */}
      <div
        className="ambient-drift transform-gpu absolute -top-[22%] -left-[10%] h-[68vh] w-[72vw] rounded-full blur-[64px] sm:blur-[115px]"
        style={{
          backfaceVisibility: 'hidden',
          background: dark
            ? `radial-gradient(circle, rgba(${accentRgb}, 0.18) 0%, rgba(${accentRgb}, 0.04) 48%, transparent 72%)`
            : `radial-gradient(circle, rgba(${accentRgb}, 0.16) 0%, rgba(${accentRgb}, 0.04) 50%, transparent 74%)`,
        }}
      />
      <div
        className="ambient-drift transform-gpu absolute -right-[12%] -bottom-[24%] h-[64vh] w-[62vw] rounded-full blur-[68px] sm:blur-[125px]"
        style={{
          backfaceVisibility: 'hidden',
          animationDelay: '-7s',
          background: dark
            ? 'radial-gradient(circle, rgba(56, 189, 248, 0.11) 0%, rgba(15, 23, 42, 0.04) 52%, transparent 75%)'
            : 'radial-gradient(circle, rgba(180, 140, 90, 0.14) 0%, transparent 72%)',
        }}
      />

      {/* Subtle architectural perspective grid */}
      <div
        className="absolute inset-0"
        style={{
          opacity: dark ? 0.045 : 0.05,
          backgroundImage: `linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)`,
          backgroundSize: '72px 72px',
          maskImage: 'radial-gradient(ellipse 80% 60% at 50% 25%, black 20%, transparent 90%)',
          WebkitMaskImage: 'radial-gradient(ellipse 80% 60% at 50% 25%, black 20%, transparent 90%)',
        }}
      />

      {/* Live ambient dust motes */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />

      {/* Tactile fine film grain SVG texture (desktop only para manter 60fps no mobile) */}
      <svg className="absolute inset-0 hidden h-full w-full opacity-[0.035] sm:block" xmlns="http://www.w3.org/2000/svg">
        <filter id="ruptura-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="3" stitchTiles="stitch" />
        </filter>
        <rect width="100%" height="100%" filter="url(#ruptura-grain)" />
      </svg>
    </div>
  );
}
