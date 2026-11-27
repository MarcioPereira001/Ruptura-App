import { useCallback, useEffect, useRef, useState } from 'react';

interface DynamicColorPickerProps {
  label?: string;
  value: string;
  onChange: (hex: string) => void;
  presets?: ReadonlyArray<{ hex: string; label?: string }>;
  compact?: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { r: 217, g: 119, b: 6 };
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  const v = max;
  return { h, s, v };
}

function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rn = 0;
  let gn = 0;
  let bn = 0;
  if (h < 60) {
    rn = c;
    gn = x;
  } else if (h < 120) {
    rn = x;
    gn = c;
  } else if (h < 180) {
    gn = c;
    bn = x;
  } else if (h < 240) {
    gn = x;
    bn = c;
  } else if (h < 300) {
    rn = x;
    bn = c;
  } else {
    rn = c;
    bn = x;
  }
  return {
    r: Math.round((rn + m) * 255),
    g: Math.round((gn + m) * 255),
    b: Math.round((bn + m) * 255),
  };
}

export function DynamicColorPicker({
  label,
  value,
  onChange,
  presets,
  compact = false,
}: DynamicColorPickerProps) {
  const safeValue = typeof value === 'string' && value.trim() ? value.trim().toUpperCase() : '#F59E0B';
  const initialRgb = hexToRgb(safeValue);
  const initialHsv = rgbToHsv(initialRgb.r, initialRgb.g, initialRgb.b);

  const [hsv, setHsv] = useState(initialHsv);
  const [hexDraft, setHexDraft] = useState(safeValue);
  const [showRgbBars, setShowRgbBars] = useState(false);

  const svBoxRef = useRef<HTMLDivElement | null>(null);
  const hueBarRef = useRef<HTMLDivElement | null>(null);
  const lastEmittedHexRef = useRef<string>(safeValue);

  useEffect(() => {
    const norm = typeof value === 'string' && value.trim() ? value.trim().toUpperCase() : '#F59E0B';
    if (norm === lastEmittedHexRef.current) return;
    lastEmittedHexRef.current = norm;
    setHexDraft(norm);
    const rgb = hexToRgb(norm);
    const nextHsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
    setHsv((prev) => ({
      h: nextHsv.s === 0 ? prev.h : nextHsv.h,
      s: nextHsv.s,
      v: nextHsv.v,
    }));
  }, [value]);

  const emitHsv = useCallback(
    (next: { h: number; s: number; v: number }) => {
      setHsv(next);
      const rgb = hsvToRgb(next.h, next.s, next.v);
      const hex = rgbToHex(rgb.r, rgb.g, rgb.b);
      lastEmittedHexRef.current = hex;
      setHexDraft(hex);
      onChange(hex);
    },
    [onChange]
  );

  const updateSvFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const el = svBoxRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const s = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      const v = clamp(1 - (clientY - rect.top) / Math.max(1, rect.height), 0, 1);
      emitHsv({ h: hsv.h, s, v });
    },
    [emitHsv, hsv.h]
  );

  const updateHueFromClient = useCallback(
    (clientX: number) => {
      const el = hueBarRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      emitHsv({ h: Math.round(ratio * 359), s: hsv.s, v: hsv.v });
    },
    [emitHsv, hsv.s, hsv.v]
  );

  const currentRgb = hsvToRgb(hsv.h, hsv.s, hsv.v);
  const currentHex = rgbToHex(currentRgb.r, currentRgb.g, currentRgb.b);

  function handleRgbChannel(channel: 'r' | 'g' | 'b', val: number) {
    const nextRgb = { ...currentRgb, [channel]: clamp(val, 0, 255) };
    const nextHex = rgbToHex(nextRgb.r, nextRgb.g, nextRgb.b);
    const nextHsv = rgbToHsv(nextRgb.r, nextRgb.g, nextRgb.b);
    lastEmittedHexRef.current = nextHex;
    setHsv((prev) => ({ h: nextHsv.s === 0 ? prev.h : nextHsv.h, s: nextHsv.s, v: nextHsv.v }));
    setHexDraft(nextHex);
    onChange(nextHex);
  }

  return (
    <div
      className="space-y-2.5 rounded-2xl border p-3"
      style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className="h-6 w-6 shrink-0 rounded-lg border shadow-inner"
            style={{ backgroundColor: currentHex, borderColor: 'rgba(255,255,255,0.35)' }}
          />
          {label && <span className="text-xs font-bold">{label}</span>}
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={hexDraft}
            onChange={(e) => {
              const raw = e.target.value.toUpperCase();
              setHexDraft(raw);
              if (/^#[0-9A-F]{6}$/.test(raw)) {
                lastEmittedHexRef.current = raw;
                const rgb = hexToRgb(raw);
                const nextHsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
                setHsv((prev) => ({
                  h: nextHsv.s === 0 ? prev.h : nextHsv.h,
                  s: nextHsv.s,
                  v: nextHsv.v,
                }));
                onChange(raw);
              }
            }}
            onBlur={() => {
              if (!/^#[0-9A-F]{6}$/.test(hexDraft)) {
                setHexDraft(currentHex);
              }
            }}
            maxLength={7}
            aria-label="Código hexadecimal da cor"
            className="w-[96px] rounded-lg border bg-black/20 px-2 py-1 font-mono text-[11px] font-bold outline-none focus:border-accent sm:w-[78px]"
            style={{ borderColor: 'var(--border-subtle)' }}
          />
          <button
            type="button"
            onClick={() => setShowRgbBars((v) => !v)}
            className={`rounded-lg border px-2 py-1 text-[10px] font-bold transition ${
              showRgbBars ? 'border-accent bg-accent/20 text-accent' : 'opacity-75 hover:opacity-100'
            }`}
            style={!showRgbBars ? { borderColor: 'var(--border-subtle)' } : undefined}
          >
            RGB
          </button>
        </div>
      </div>

      {/* 2D Saturation / Brightness Draggable Canvas */}
      <div
        ref={svBoxRef}
        role="slider"
        aria-label="Selecionar tom e brilho arrastando o ponto"
        aria-valuetext={currentHex}
        tabIndex={0}
        onPointerDown={(e) => {
          e.preventDefault();
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore synthetic pointer capture errors
          }
          updateSvFromClient(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            updateSvFromClient(e.clientX, e.clientY);
          }
        }}
        className={`relative w-full cursor-crosshair overflow-hidden rounded-xl border select-none ${
          compact ? 'h-24' : 'h-32'
        }`}
        style={{
          touchAction: 'none',
          borderColor: 'rgba(255,255,255,0.2)',
          backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
          backgroundImage:
            'linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)',
        }}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_2px_rgba(0,0,0,0.55),0_4px_10px_rgba(0,0,0,0.45)]"
          style={{
            left: `${hsv.s * 100}%`,
            top: `${(1 - hsv.v) * 100}%`,
            backgroundColor: currentHex,
          }}
        />
      </div>

      {/* Draggable Rainbow Hue Bar */}
      <div
        ref={hueBarRef}
        role="slider"
        aria-label="Selecionar matiz da cor"
        aria-valuemin={0}
        aria-valuemax={359}
        aria-valuenow={hsv.h}
        tabIndex={0}
        onPointerDown={(e) => {
          e.preventDefault();
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // ignore synthetic pointer capture errors
          }
          updateHueFromClient(e.clientX);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            updateHueFromClient(e.clientX);
          }
        }}
        className="relative h-5 w-full cursor-ew-resize rounded-full border select-none"
        style={{
          touchAction: 'none',
          borderColor: 'rgba(255,255,255,0.25)',
          background:
            'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
        }}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_2px_rgba(0,0,0,0.55)]"
          style={{
            left: `${(hsv.h / 359) * 100}%`,
            backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
          }}
        />
      </div>

      {/* Expandable Dynamic RGB Bars */}
      {showRgbBars && (
        <div className="space-y-1.5 pt-1">
          {(
            [
              { ch: 'r', label: 'R', color: '#ef4444', val: currentRgb.r },
              { ch: 'g', label: 'G', color: '#22c55e', val: currentRgb.g },
              { ch: 'b', label: 'B', color: '#3b82f6', val: currentRgb.b },
            ] as const
          ).map((item) => (
            <div key={item.ch} className="flex items-center gap-2 text-[11px]">
              <span className="w-4 font-mono font-bold" style={{ color: item.color }}>
                {item.label}
              </span>
              <input
                type="range"
                min={0}
                max={255}
                value={item.val}
                onChange={(e) => handleRgbChannel(item.ch, Number(e.target.value))}
                className="h-2 flex-1 cursor-pointer appearance-none rounded-full"
                style={{
                  background: `linear-gradient(to right, #0f172a, ${item.color})`,
                  accentColor: item.color,
                }}
              />
              <span className="w-7 text-right font-mono opacity-80">{item.val}</span>
            </div>
          ))}
        </div>
      )}

      {/* Optional Quick Preset Dots */}
      {presets && presets.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {presets.map((p) => {
            const active = currentHex.toLowerCase() === p.hex.toLowerCase();
            return (
              <button
                key={p.hex}
                type="button"
                title={p.label || p.hex}
                aria-label={p.label || p.hex}
                onClick={() => onChange(p.hex)}
                className={`h-6 w-6 rounded-full border transition ${
                  active ? 'scale-110 ring-2 ring-amber-400' : 'opacity-85 hover:scale-105 hover:opacity-100'
                }`}
                style={{ backgroundColor: p.hex, borderColor: 'rgba(255,255,255,0.3)' }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
