import { AnimatePresence, motion } from 'motion/react';
import { Flame, Play, X } from 'lucide-react';
import type { AvatarConfig } from '../types/miracle';
import type { MorningGuideReminderStep } from '../utils/morningGuideReminders';
import { Avatar2D3D } from './Avatar2D3D';

interface MorningGuideReminderBannerProps {
  reminder: MorningGuideReminderStep | null;
  userAvatar: AvatarConfig;
  onStartGuide: () => void;
  onDismiss: () => void;
}

const TIER_STYLES: Record<
  MorningGuideReminderStep['tier'],
  {
    container: string;
    badge: string;
    button: string;
    glow: string;
  }
> = {
  orange_muted: {
    container:
      'border-[#c2784a]/65 bg-[#3b2518]/95 text-[#fff4ec] shadow-[0_20px_50px_rgba(194,120,74,0.38)]',
    badge: 'border-[#d6956c]/50 bg-[#c2784a]/30 text-[#ffd8be]',
    button: 'bg-[#d98a5b] text-slate-950 hover:bg-[#e59b6f]',
    glow: 'rgba(194, 120, 74, 0.35)',
  },
  orange_vivid: {
    container:
      'border-orange-400/80 bg-gradient-to-br from-orange-600/95 via-orange-700/95 to-slate-950/95 text-white shadow-[0_20px_55px_rgba(249,115,22,0.45)]',
    badge: 'border-orange-200/50 bg-orange-400/25 text-orange-100',
    button: 'bg-white text-orange-700 hover:bg-orange-50',
    glow: 'rgba(249, 115, 22, 0.45)',
  },
  yellow: {
    container:
      'border-yellow-300/95 bg-gradient-to-br from-yellow-400 via-yellow-500 to-amber-500 text-slate-950 shadow-[0_22px_58px_rgba(234,179,8,0.5)]',
    badge: 'border-slate-950/25 bg-slate-950/15 text-slate-950',
    button: 'bg-slate-950 text-yellow-300 hover:bg-slate-900',
    glow: 'rgba(234, 179, 8, 0.5)',
  },
  red_angry: {
    container:
      'border-red-300/90 bg-gradient-to-br from-red-600 via-red-700 to-slate-950 text-white shadow-[0_24px_65px_rgba(220,38,38,0.6)]',
    badge: 'border-red-200/60 bg-black/35 text-red-100',
    button: 'bg-white text-red-700 hover:bg-red-50 shadow-lg',
    glow: 'rgba(220, 38, 38, 0.6)',
  },
};

export function MorningGuideReminderBanner({
  reminder,
  userAvatar,
  onStartGuide,
  onDismiss,
}: MorningGuideReminderBannerProps) {
  return (
    <AnimatePresence>
      {reminder && (
        <motion.div
          key={`morning-guide-rem-${reminder.step}`}
          initial={{ opacity: 0, y: -28, scale: 0.94 }}
          animate={{
            opacity: 1,
            y: 0,
            scale: 1,
            x: reminder.angryAvatar ? [0, -6, 6, -4, 4, 0] : 0,
          }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          transition={{ duration: 0.38 }}
          role="alert"
          aria-live="assertive"
          className="fixed top-[calc(env(safe-area-inset-top,0px)+4rem)] right-3 left-3 z-[130] mx-auto max-w-md sm:right-6 sm:left-auto sm:mx-0"
        >
          <div
            className={`relative overflow-hidden rounded-3xl border-2 p-4 backdrop-blur-xl ${
              TIER_STYLES[reminder.tier].container
            }`}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-12 -right-12 h-32 w-32 rounded-full blur-2xl"
              style={{ backgroundColor: TIER_STYLES[reminder.tier].glow }}
            />

            <div className="relative z-10 flex items-start gap-3">
              {reminder.angryAvatar ? (
                <div className="shrink-0">
                  <Avatar2D3D
                    config={userAvatar}
                    size="sm"
                    pose="idle"
                    moodOverride="angry"
                    className="drop-shadow-xl"
                  />
                </div>
              ) : (
                <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-black/20">
                  <Flame className="h-5 w-5" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono-tabular text-[10px] font-extrabold tracking-wider uppercase ${
                      TIER_STYLES[reminder.tier].badge
                    }`}
                  >
                    Aviso {reminder.step}/{reminder.totalSteps} · +{reminder.delayMinutes} min
                  </span>
                  <button
                    type="button"
                    aria-label="Dispensar aviso"
                    onClick={onDismiss}
                    className="rounded-lg p-1 opacity-75 transition hover:bg-black/15 hover:opacity-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <p className="mt-1.5 text-sm font-black leading-snug">{reminder.title}</p>
                <p
                  className={`mt-1 text-xs leading-relaxed ${
                    reminder.tier === 'yellow' ? 'text-slate-900/90' : 'text-white/90'
                  }`}
                >
                  {reminder.body}
                </p>

                <button
                  type="button"
                  onClick={onStartGuide}
                  className={`mt-3 flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-black tracking-wide uppercase transition active:scale-[0.98] ${
                    TIER_STYLES[reminder.tier].button
                  }`}
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>{reminder.ctaLabel}</span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
