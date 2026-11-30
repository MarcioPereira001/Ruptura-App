import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Award, Brain, Clock, Flame, Share2, Shield, Sparkles, Trophy, X } from 'lucide-react';
import type { DailyLog, MorningTask, UserProfile } from '../types/miracle';
import { computeLevelFromXp, getLocalIsoDate } from '../utils/miracleRules';
import { normalizeGoldWallet } from '../utils/goldShopCatalog';
import { fetchWeeklyAiInsights, type WeeklyAiCoachResponse } from '../lib/api';
import { acquireBodyScrollLock } from '../utils/scrollLock';
import { Avatar2D3D } from './Avatar2D3D';

interface WeeklySummaryModalProps {
  open: boolean;
  user: UserProfile;
  logs: DailyLog[];
  tasks: MorningTask[];
  onClose: () => void;
}

export function WeeklySummaryModal({
  open,
  user,
  logs,
  tasks,
  onClose,
}: WeeklySummaryModalProps) {
  const [sharing, setSharing] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [aiCoach, setAiCoach] = useState<WeeklyAiCoachResponse | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoadingAi(true);
    void fetchWeeklyAiInsights(getLocalIsoDate())
      .then((res) => {
        if (!cancelled) setAiCoach(res);
      })
      .catch(() => {
        // Silently keep metrics card without blocking modal
      })
      .finally(() => {
        if (!cancelled) setLoadingAi(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const releaseLock = acquireBodyScrollLock();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onCloseTop = (ev: Event) => {
      ev.preventDefault();
      onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('ruptura:close-top-modal', onCloseTop);
    return () => {
      releaseLock();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('ruptura:close-top-modal', onCloseTop);
    };
  }, [open, onClose]);

  const stats = useMemo(() => {
    const today = new Date();
    const last7Dates = new Set<string>();
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      last7Dates.add(getLocalIsoDate(d));
    }
    const weekLogs = logs.filter((l) => last7Dates.has(l.date));
    const completedDays = weekLogs.filter((l) => l.routineCompleted).length;
    const wakeWins = weekLogs.filter(
      (l) => (l.wakeStepsCompleted?.length ?? 0) > 0 || l.routineCompleted
    ).length;
    const totalMinutes = weekLogs.reduce((acc, l) => acc + Math.max(0, Number(l.minutesFocused ?? 0)), 0);
    const silenceTaskIds = new Set(tasks.filter((t) => t.saverType === 'SILENCE').map((t) => t.id));
    const meditationDays = weekLogs.filter((l) =>
      (l.completedTaskIds ?? []).some((id) => silenceTaskIds.has(id))
    ).length;
    const avgMeditationMin =
      tasks.find((t) => t.saverType === 'SILENCE')?.durationMinutes ?? 5;
    const meditationMinutes = meditationDays * avgMeditationMin;
    const levelInfo = computeLevelFromXp(user.xp);
    const wallet = normalizeGoldWallet(user.preferences.goldWallet, {
      xp: user.xp,
      totalCompletedDays: user.totalCompletedDays,
    });
    return {
      completedDays,
      wakeWins,
      totalMinutes,
      meditationMinutes,
      levelInfo,
      freezeShields: wallet.streakFreezeCount ?? 0,
      goldBalance: wallet.balance,
    };
  }, [logs, tasks, user]);

  async function handleShareCard() {
    if (sharing) return;
    setSharing(true);
    setShareNote(null);
    try {
      const firstName =
        user.preferences.careProfile?.userNickname || user.fullName.split(' ')[0] || 'Praticante';
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const bg = ctx.createLinearGradient(0, 0, 1080, 1350);
        bg.addColorStop(0, '#0b1020');
        bg.addColorStop(0.55, '#171c33');
        bg.addColorStop(1, '#070a14');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 1080, 1350);

        const glow = ctx.createRadialGradient(540, 260, 40, 540, 260, 460);
        glow.addColorStop(0, 'rgba(245, 158, 11, 0.36)');
        glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, 1080, 1350);

        ctx.fillStyle = '#fbbf24';
        ctx.font = '800 34px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('RESUMO DA SEMANA · RUPTURA', 540, 130, 960);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 66px system-ui, sans-serif';
        ctx.fillText(`${firstName}`, 540, 225, 960);

        ctx.fillStyle = '#cbd5e1';
        ctx.font = '600 32px system-ui, sans-serif';
        ctx.fillText(`Nível ${stats.levelInfo.level} · ${stats.levelInfo.title}`, 540, 285, 960);

        const cards = [
          { label: 'MANHÃS SEM SONECA', value: `${stats.wakeWins}/7 dias`, color: '#f59e0b' },
          { label: 'OFENSIVA ATUAL', value: `${user.streak} dias 🔥`, color: '#fb7185' },
          { label: 'MEDITAÇÃO MATINAL', value: `${stats.meditationMinutes} min`, color: '#38bdf8' },
          { label: 'XP ACUMULADO', value: `${user.xp.toLocaleString('pt-BR')} XP`, color: '#34d399' },
        ];
        const drawRoundedRect = (
          c: CanvasRenderingContext2D,
          rx: number,
          ry: number,
          rw: number,
          rh: number,
          rad: number
        ) => {
          c.beginPath();
          if (typeof c.roundRect === 'function') {
            c.roundRect(rx, ry, rw, rh, rad);
          } else {
            c.moveTo(rx + rad, ry);
            c.arcTo(rx + rw, ry, rx + rw, ry + rh, rad);
            c.arcTo(rx + rw, ry + rh, rx, ry + rh, rad);
            c.arcTo(rx, ry + rh, rx, ry, rad);
            c.arcTo(rx, ry, rx + rw, ry, rad);
            c.closePath();
          }
        };

        cards.forEach((c, idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const x = 90 + col * 465;
          const y = 390 + row * 280;
          ctx.fillStyle = 'rgba(255,255,255,0.06)';
          ctx.strokeStyle = 'rgba(255,255,255,0.16)';
          ctx.lineWidth = 3;
          drawRoundedRect(ctx, x, y, 435, 240, 34);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#94a3b8';
          ctx.font = '700 24px system-ui, sans-serif';
          ctx.fillText(c.label, x + 217, y + 85, 400);

          ctx.fillStyle = c.color;
          ctx.font = '900 54px system-ui, sans-serif';
          ctx.fillText(c.value, x + 217, y + 170, 400);
        });

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 32px system-ui, sans-serif';
        ctx.fillText(
          `Rotina completa em ${stats.completedDays}/7 manhãs · ${stats.totalMinutes} min de foco`,
          540,
          1040,
          960
        );

        ctx.fillStyle = '#fbbf24';
        ctx.font = '800 30px system-ui, sans-serif';
        ctx.fillText('“Sim! Eu vou vencer.” — ruptura-app.onrender.com', 540, 1210, 960);
      }

      const shareText = `🔥 Meu Resumo da Semana no Ruptura: ${stats.wakeWins}/7 manhãs vencidas sem soneca, ${user.streak} dias de ofensiva, ${stats.meditationMinutes} min de Meditação Matinal e ${user.xp.toLocaleString('pt-BR')} XP!`;

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );

      if (blob && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
          const file = new File([blob], 'ruptura-resumo-semana.png', { type: 'image/png' });
          const canFiles =
            typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
          if (canFiles) {
            await navigator.share({
              title: 'Meu Resumo da Semana',
              text: shareText,
              files: [file],
            });
            setShareNote('Card compartilhado com sucesso!');
            return;
          }
          const safeShareUrl =
            typeof window !== 'undefined' &&
            /^https?:\/\//i.test(window.location.origin) &&
            !window.location.origin.includes('localhost')
              ? window.location.origin
              : 'https://ruptura-app.onrender.com';
          await navigator.share({
            title: 'Meu Resumo da Semana',
            text: shareText,
            url: safeShareUrl,
          });
          setShareNote('Resumo compartilhado com sucesso!');
          return;
        } catch (shareErr) {
          if (shareErr instanceof DOMException && shareErr.name === 'AbortError') {
            setShareNote('Compartilhamento cancelado.');
            return;
          }
          // Fallback para download PNG abaixo
        }
      }

      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'ruptura-resumo-semana.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.setTimeout(() => URL.revokeObjectURL(url), 1500);
        setShareNote('Imagem PNG baixada! Pronta para postar no Instagram ou WhatsApp.');
      } else {
        setShareNote('Não foi possível gerar a imagem PNG neste dispositivo. Tente novamente.');
      }
    } catch {
      setShareNote('Não foi possível gerar o card agora. Tente novamente.');
    } finally {
      setSharing(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          role="dialog"
          aria-modal="true"
          aria-label="Resumo da sua Semana"
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: 16 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.94, opacity: 0, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-3xl border border-amber-400/40 bg-gradient-to-b from-[#131a30] via-[#0d1224] to-[#080b16] p-6 text-white shadow-[0_28px_80px_rgba(0,0,0,0.85)]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar resumo semanal"
              className="absolute top-4 right-4 rounded-xl border border-white/15 bg-white/5 p-2 text-white/80 hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex flex-col items-center text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 text-[11px] font-extrabold tracking-wider text-amber-300 uppercase">
                <Sparkles className="h-3.5 w-3.5" />
                Resumo da sua Semana
              </span>

              <div className="my-3 flex items-center justify-center">
                <Avatar2D3D config={user.avatar} size="lg" pose="victory" motionMode="float" />
              </div>

              <h2 className="font-display text-2xl font-black">
                {user.preferences.careProfile?.userNickname || user.fullName.split(' ')[0]}
              </h2>
              <p className="text-xs font-semibold text-amber-200/85">
                Nível {stats.levelInfo.level} · {stats.levelInfo.title}
              </p>

              <div className="mt-5 grid w-full grid-cols-2 gap-3 text-left">
                <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300 uppercase">
                    <Trophy className="h-3.5 w-3.5" />
                    Sem Soneca
                  </div>
                  <p className="font-mono-tabular mt-1 text-2xl font-black">{stats.wakeWins}/7</p>
                  <p className="text-[11px] text-slate-400">manhãs vencidas</p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-300 uppercase">
                    <Flame className="h-3.5 w-3.5" />
                    Ofensiva
                  </div>
                  <p className="font-mono-tabular mt-1 text-2xl font-black">{user.streak}d</p>
                  <p className="text-[11px] text-slate-400">recorde: {user.bestStreak}d</p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-300 uppercase">
                    <Clock className="h-3.5 w-3.5" />
                    Meditação
                  </div>
                  <p className="font-mono-tabular mt-1 text-2xl font-black">
                    {stats.meditationMinutes}m
                  </p>
                  <p className="text-[11px] text-slate-400">{stats.totalMinutes} min foco total</p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 uppercase">
                    <Award className="h-3.5 w-3.5" />
                    Evolução XP
                  </div>
                  <p className="font-mono-tabular mt-1 text-2xl font-black">
                    {user.xp.toLocaleString('pt-BR')}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {stats.completedDays}/7 rotinas 100%
                  </p>
                </div>
              </div>

              {stats.freezeShields > 0 && (
                <div className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/12 px-3 py-2 text-xs font-bold text-sky-200">
                  <Shield className="h-4 w-4 text-sky-300" />
                  <span>
                    {stats.freezeShields}{' '}
                    {stats.freezeShields === 1 ? 'Escudo de Gelo ativo' : 'Escudos de Gelo ativos'}
                  </span>
                </div>
              )}

              {/* Fase 3: Coach IA — Correlações Reais da Sua Semana */}
              <div className="mt-4 w-full rounded-2xl border border-indigo-400/30 bg-indigo-500/10 p-4 text-left">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-indigo-300 uppercase">
                    <Brain className="h-4 w-4" />
                    <span>Coach IA · Ciclo de 3 Dias</span>
                  </div>
                  {aiCoach?.nextRefreshAt && (
                    <span className="font-mono-tabular rounded-lg border border-indigo-400/30 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-200">
                      {(() => {
                        const remMs = Math.max(0, new Date(aiCoach.nextRefreshAt).getTime() - Date.now());
                        const remHours = remMs / 3_600_000;
                        if (remHours <= 6) {
                          const h = Math.floor(remHours);
                          const m = Math.max(0, Math.floor((remMs % 3_600_000) / 60_000));
                          return `Novo em ${h}h ${String(m).padStart(2, '0')}m`;
                        }
                        const d = Math.ceil(remHours / 24);
                        return `Novo em ${d} ${d === 1 ? 'dia' : 'dias'}`;
                      })()}
                    </span>
                  )}
                </div>

                {loadingAi && !aiCoach ? (
                  <p className="mt-2 text-xs text-slate-300">
                    Cruzando seus registros de rotina, sono e humor...
                  </p>
                ) : aiCoach ? (
                  <div className="mt-2 space-y-2.5">
                    <p className="text-xs font-bold text-white">{aiCoach.summaryHeadline}</p>
                    <ul className="space-y-1.5 text-[11px] leading-relaxed text-slate-200">
                      {aiCoach.insights.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-amber-300" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
                      <strong>Micro-ajuste para amanhã:</strong> {aiCoach.tomorrowMicroAction}
                    </div>
                  </div>
                ) : null}
              </div>

              {shareNote && (
                <p className="mt-3 text-xs font-semibold text-emerald-300">{shareNote}</p>
              )}

              <button
                type="button"
                disabled={sharing}
                onClick={() => void handleShareCard()}
                className="accent-glow-btn mt-5 flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-sm font-black shadow-xl transition active:scale-[0.98] disabled:opacity-60"
              >
                <Share2 className="h-4 w-4" />
                <span>
                  {sharing ? 'Gerando imagem PNG...' : 'Compartilhar no WhatsApp / Instagram'}
                </span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
