import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Sparkles, Sunrise } from 'lucide-react';
import type { CareProfile } from '../types/miracle';
import { fetchDailyWelcomeMessage } from '../lib/api';
import { buildLocalDailyWelcomeMessage } from '../utils/dailyMessageCatalog';
import { getLocalIsoDate } from '../utils/miracleRules';
import { playNotificationSound } from '../utils/soundEngine';
import { acquireBodyScrollLock } from '../utils/scrollLock';

interface DailyWelcomeMessageOverlayProps {
  open: boolean;
  reviewMode?: boolean;
  userFirstName: string;
  careProfile: CareProfile;
  affirmationText?: string;
  topGoalTitle?: string;
  recentGratitude?: string;
  recentFeeling?: string;
  recentMoodScore?: number;
  streak: number;
  onStartMyDay: () => void;
}

export function DailyWelcomeMessageOverlay({
  open,
  reviewMode = false,
  userFirstName,
  careProfile,
  affirmationText,
  topGoalTitle,
  recentGratitude,
  recentFeeling,
  recentMoodScore,
  streak,
  onStartMyDay,
}: DailyWelcomeMessageOverlayProps) {
  const todayIso = getLocalIsoDate();
  const firstLoved = careProfile.lovedOnes?.[0];
  const firstLovedName = firstLoved ? firstLoved.nickname || firstLoved.name : undefined;
  const prefsKey = (careProfile.messagePreferences ?? []).join(',');

  const [payload, setPayload] = useState(() =>
    buildLocalDailyWelcomeMessage({
      firstName: careProfile.userNickname || userFirstName,
      birthday: careProfile.userBirthday,
      todayIso,
      preferences: careProfile.messagePreferences,
      customBeliefTopic: careProfile.customBeliefTopic,
      affirmationText,
      topGoalTitle,
      recentGratitude,
      recentFeeling,
      recentMoodScore,
      lovedOneName: firstLovedName,
      streak,
    })
  );
  const [messageReady, setMessageReady] = useState(false);

  useEffect(() => {
    if (!open) {
      setMessageReady(false);
      return;
    }
    const releaseScrollLock = acquireBodyScrollLock();

    const onCloseTopModal = (ev: Event) => {
      if (reviewMode) {
        ev.preventDefault();
        onStartMyDay();
      }
    };
    window.addEventListener('ruptura:close-top-modal', onCloseTopModal);

    const localInitial = buildLocalDailyWelcomeMessage({
      firstName: careProfile.userNickname || userFirstName,
      birthday: careProfile.userBirthday,
      todayIso,
      preferences: careProfile.messagePreferences,
      customBeliefTopic: careProfile.customBeliefTopic,
      affirmationText,
      topGoalTitle,
      recentGratitude,
      recentFeeling,
      recentMoodScore,
      lovedOneName: firstLovedName,
      streak,
    });
    setPayload(localInitial);
    setMessageReady(false);

    let active = true;
    let fallbackShown = false;
    // Se a rede demorar > 2.2s, libera o fallback local sem travar o usuário
    const fallbackTimer = window.setTimeout(() => {
      if (active) {
        fallbackShown = true;
        setMessageReady(true);
      }
    }, 2200);

    fetchDailyWelcomeMessage(todayIso)
      .then((res) => {
        if (!active || fallbackShown) return;
        window.clearTimeout(fallbackTimer);
        if (res?.message) {
          setPayload({
            message: res.message,
            themeLabel: res.themeLabel || localInitial.themeLabel,
            themeEmoji: res.themeEmoji || localInitial.themeEmoji,
            selectionReason: res.selectionReason || localInitial.selectionReason,
            preferenceId:
              (res.preferenceId as typeof localInitial.preferenceId) || localInitial.preferenceId,
          });
        }
        setMessageReady(true);
      })
      .catch(() => {
        if (!active) return;
        window.clearTimeout(fallbackTimer);
        setMessageReady(true);
      });

    playNotificationSound(careProfile.notificationSound ?? 'harpa_amanhecer');

    return () => {
      active = false;
      window.clearTimeout(fallbackTimer);
      window.removeEventListener('ruptura:close-top-modal', onCloseTopModal);
      releaseScrollLock();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, todayIso, prefsKey]);

  if (!open) return null;

  const cleanQuote = payload.message.replace(/^["'“”]+|["'“”]+$/g, '').trim();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mensagem personalizada do dia"
      className="fixed inset-0 z-[88] flex flex-col items-center justify-center overflow-x-hidden overflow-y-auto px-5 py-8 text-white select-none"
      style={{
        paddingTop: 'max(1.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
        backgroundColor: '#070b18',
        backgroundImage:
          'radial-gradient(circle at 50% 34%, rgba(245, 158, 11, 0.30) 0%, transparent 52%), radial-gradient(circle at 16% 80%, rgba(139, 92, 246, 0.24) 0%, transparent 48%), radial-gradient(circle at 86% 22%, rgba(56, 189, 248, 0.20) 0%, transparent 45%), linear-gradient(160deg, #0b1026 0%, #181131 48%, #070b18 100%)',
      }}
    >
      {/* Subtle Rotating Celestial Halo in the Background (Frameless Game Aesthetic) */}
      <motion.div
        aria-hidden="true"
        animate={{
          opacity: 0.48,
          scale: [1, 1.07, 1],
          rotate: 360,
        }}
        transition={{
          scale: { duration: 4, repeat: Infinity, ease: 'easeInOut' },
          rotate: { duration: 28, repeat: Infinity, ease: 'linear' },
        }}
        className="pointer-events-none absolute h-[360px] w-[360px] rounded-full blur-2xl sm:h-[500px] sm:w-[500px]"
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0deg, rgba(251,191,36,0.4) 35deg, transparent 70deg, rgba(56,189,248,0.28) 140deg, transparent 180deg, rgba(251,191,36,0.4) 240deg, transparent 290deg, rgba(254,240,138,0.32) 330deg, transparent 360deg)',
        }}
      />

      {/* Frameless Floating Content (No menu, no card box — pure message in quotes + "Iniciar meu dia") */}
      <div className="relative z-10 my-auto flex w-full max-w-2xl flex-col items-center text-center">
        {!messageReady ? (
          <div className="flex flex-col items-center gap-3 py-10">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/15 shadow-lg">
              <Sunrise className="h-6 w-6 animate-pulse text-amber-300" />
            </span>
            <p className="font-mono-tabular text-xs font-semibold tracking-wider text-amber-200/85 uppercase">
              Sincronizando sua mensagem do dia...
            </p>
          </div>
        ) : (
          <>
            {/* Floating Theme Label Above */}
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-5 inline-flex items-center gap-2 text-xs font-extrabold tracking-[0.18em] text-amber-300 uppercase drop-shadow"
            >
              <span>{payload.themeEmoji}</span>
              <span>MENSAGEM DO DIA · {payload.themeLabel}</span>
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            </motion.div>

            {/* Pure Message Enclosed in Quotation Marks "" (No Box Background) */}
            <motion.blockquote
              initial={{ opacity: 0, scale: 0.96, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 28 }}
              className="font-display max-w-xl px-2 text-lg leading-relaxed font-bold tracking-tight whitespace-pre-line text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.75)] sm:text-xl md:text-2xl"
            >
              <span className="text-amber-300">“</span>
              {cleanQuote}
              <span className="text-amber-300">”</span>
            </motion.blockquote>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.78 }}
              transition={{ delay: 0.16 }}
              className="mt-4 font-mono-tabular text-[11px] font-medium text-amber-200/90"
            >
              {payload.selectionReason}
            </motion.p>

            {/* Single Game-Style Button: "Iniciar meu dia" (or "Voltar ao Ritual" in review mode) */}
            <motion.button
              type="button"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={onStartMyDay}
              className="accent-glow-btn mt-8 flex min-h-[54px] w-full max-w-[260px] items-center justify-center gap-2.5 rounded-2xl px-8 py-3.5 font-display text-base font-extrabold tracking-wide shadow-[0_12px_36px_rgba(245,158,11,0.42)]"
            >
              <Sunrise className="h-5 w-5" />
              {reviewMode ? 'Voltar ao Ritual' : 'Iniciar meu dia'}
            </motion.button>
          </>
        )}
      </div>
    </div>
  );
}
