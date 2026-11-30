export type HapticPattern = 'light' | 'medium' | 'success' | 'combo' | 'chest' | 'error';

const PATTERNS: Record<HapticPattern, number | number[]> = {
  light: 12,
  medium: 22,
  success: [16, 32, 24],
  combo: [14, 24, 18, 24, 30],
  chest: [20, 35, 25, 35, 45],
  error: [35, 30, 35],
};

export function triggerHaptic(pattern: HapticPattern = 'light'): void {
  try {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(PATTERNS[pattern] ?? 12);
    }
  } catch {
    // Silently ignore on platforms without vibration support (iOS Safari / Desktop)
  }
}
