import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Clock, Crown, Flame, Gift, RefreshCw, Shield, Trophy } from 'lucide-react';
import type { WeeklyLeagueBoard } from '../types/miracle';
import {
  LEAGUE_TIERS,
  formatRemainingCountdown,
  getLeagueTierMeta,
} from '../utils/socialCompetition';
import { triggerHaptic } from '../utils/haptics';
import { Avatar2D3D } from './Avatar2D3D';

interface WeeklyLeaguePanelProps {
  board: WeeklyLeagueBoard | null;
  loading?: boolean;
  onRefresh: () => Promise<void>;
  onClaimPreviousReward: () => Promise<void>;
}

export function WeeklyLeaguePanel({
  board,
  loading = false,
  onRefresh,
  onClaimPreviousReward,
}: WeeklyLeaguePanelProps) {
  const [claiming, setClaiming] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [liveRemainingMs, setLiveRemainingMs] = useState<number>(board?.remainingMs ?? 0);

  useEffect(() => {
    if (!board) return;
    const endsAt = Date.now() + board.remainingMs;
    const syncRemaining = () => setLiveRemainingMs(Math.max(0, endsAt - Date.now()));
    syncRemaining();
    const interval = window.setInterval(syncRemaining, 60_000);
    document.addEventListener('visibilitychange', syncRemaining);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', syncRemaining);
    };
  }, [board]);

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    setErrorMsg(null);
    try {
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao atualizar a liga.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleClaim = async () => {
    if (claiming) return;
    setClaiming(true);
    setErrorMsg(null);
    try {
      triggerHaptic('chest');
      await onClaimPreviousReward();
    } catch (err) {
      triggerHaptic('error');
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível resgatar a recompensa.');
    } finally {
      setClaiming(false);
    }
  };

  if (loading && !board) {
    return (
      <div
        className="surface-card flex flex-col items-center justify-center rounded-3xl border p-10 text-center"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <Trophy className="mb-3 h-8 w-8 animate-bounce text-amber-400" />
        <p className="text-sm font-semibold">Carregando sua Liga Semanal...</p>
        <p className="mt-1 text-xs opacity-70">Calculando sua chave de competidores ativos.</p>
      </div>
    );
  }

  if (!board) {
    return (
      <div
        className="surface-card flex flex-col items-center justify-center rounded-3xl border p-8 text-center"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <Trophy className="mb-2 h-8 w-8 text-amber-400 opacity-80" />
        <p className="text-sm font-semibold">Liga Semanal indisponível no momento</p>
        <button
          type="button"
          onClick={() => void handleRefresh()}
          className="accent-glow-btn mt-3 rounded-xl px-4 py-2 text-xs font-bold"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  const tierMeta = getLeagueTierMeta(board.tier);
  const prevReward = board.previousReward;

  return (
    <div className="space-y-4">
      {/* Banner de Recompensa Pendente da Semana Passada */}
      {prevReward && !prevReward.claimed && prevReward.rewardGold > 0 && (
        <div
          className="surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 shadow-lg"
          style={{
            borderColor: 'rgba(250, 204, 21, 0.55)',
            background:
              'linear-gradient(135deg, rgba(250, 204, 21, 0.16), rgba(245, 158, 11, 0.06))',
          }}
        >
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-400/20 text-2xl">
              🏆
            </span>
            <div>
              <p className="text-xs font-extrabold tracking-wider text-amber-400 uppercase">
                {prevReward.promoted
                  ? 'Promoção Conquistada!'
                  : `Pódio da Semana (${prevReward.weekKey})`}
              </p>
              <p className="text-sm font-bold">
                Você fechou em #{prevReward.rank} na Liga {getLeagueTierMeta(prevReward.tier).name}!
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={claiming}
            onClick={() => void handleClaim()}
            className="accent-glow-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold shadow-md disabled:opacity-50"
          >
            <Gift className="h-4 w-4" />
            <span>{claiming ? 'Resgatando...' : `Resgatar +${prevReward.rewardGold} Gold`}</span>
          </button>
        </div>
      )}

      {/* Header da Liga + Trilha das 8 Divisões */}
      <div
        className="surface-card rounded-3xl border p-5 sm:p-6"
        style={{
          borderColor: 'var(--border-strong)',
          background: `radial-gradient(circle at top right, ${tierMeta.accentBg}, transparent 58%)`,
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-2xl border text-3xl shadow-inner"
              style={{
                borderColor: tierMeta.color,
                backgroundColor: tierMeta.accentBg,
              }}
            >
              {tierMeta.emoji}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-xl font-extrabold">Liga {tierMeta.name}</h2>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider uppercase"
                  style={{ backgroundColor: tierMeta.accentBg, color: tierMeta.color }}
                >
                  {board.weekKey}
                </span>
              </div>
              <p className="mt-0.5 text-xs opacity-75">
                {board.promotionCutoff > 0
                  ? `Top ${board.promotionCutoff} ${board.tier === 'apex' ? 'conquistam o Pódio Ápice' : 'sobem de divisão'} e ganham até +${tierMeta.top1RewardGold} Gold`
                  : 'Complete tarefas e missões para somar XP da semana!'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono-tabular text-xs font-bold"
              style={{ borderColor: 'var(--border-subtle)' }}
              title="Tempo restante até o fechamento semanal (Domingo 23:59 UTC)"
            >
              <Clock className="h-3.5 w-3.5 text-amber-400" />
              <span>Fecha em {formatRemainingCountdown(liveRemainingMs)}</span>
            </span>
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={refreshing}
              className="rounded-xl border p-2 transition hover:opacity-90 disabled:opacity-50"
              style={{ borderColor: 'var(--border-subtle)' }}
              aria-label="Atualizar Liga Semanal"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Trilha das 8 Divisões */}
        <div className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-1">
          {LEAGUE_TIERS.map((t) => {
            const isCurrent = t.id === board.tier;
            const isPast = t.order < tierMeta.order;
            return (
              <div
                key={t.id}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                  isCurrent ? 'scale-[1.03] shadow-md' : isPast ? 'opacity-75' : 'opacity-40'
                }`}
                style={{
                  borderColor: isCurrent ? t.color : 'var(--border-subtle)',
                  backgroundColor: isCurrent ? t.accentBg : 'transparent',
                }}
              >
                <span>{t.emoji}</span>
                <span>{t.name}</span>
              </div>
            );
          })}
        </div>

        {/* Status Pessoal na Chave */}
        <div
          className="mt-4 grid grid-cols-1 gap-2.5 rounded-2xl border p-3.5 sm:grid-cols-3"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'color-mix(in srgb, var(--bg-surface) 75%, transparent)',
          }}
        >
          <div>
            <p className="text-[10px] font-semibold tracking-wider uppercase opacity-65">
              Sua Posição
            </p>
            <p className="font-mono-tabular mt-0.5 text-lg font-extrabold">
              #{board.myRank ?? '-'} <span className="text-xs font-normal opacity-65">de {board.standings.length}</span>
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-wider uppercase opacity-65">
              XP nesta Semana
            </p>
            <p className="font-mono-tabular mt-0.5 text-lg font-extrabold text-accent">
              {board.myWeeklyXp} XP
            </p>
          </div>
          <div>
            <p className="text-[10px] font-semibold tracking-wider uppercase opacity-65">
              Situação Atual
            </p>
            <p className="mt-0.5 text-xs font-bold">
              {board.myZone === 'promotion' ? (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <ArrowUp className="h-3.5 w-3.5" />
                  Zona de Promoção!
                </span>
              ) : board.myZone === 'relegation' ? (
                <span className="inline-flex items-center gap-1 text-rose-400">
                  <ArrowDown className="h-3.5 w-3.5" />
                  Faltam {board.xpToSafety} XP para escapar
                </span>
              ) : board.xpToPromotion > 0 ? (
                <span className="inline-flex items-center gap-1 text-amber-400">
                  <Shield className="h-3.5 w-3.5" />
                  Faltam {board.xpToPromotion} XP para o Top {board.promotionCutoff}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-emerald-400">
                  <Shield className="h-3.5 w-3.5" />
                  Zona Segura
                </span>
              )}
            </p>
          </div>
        </div>

        {errorMsg && (
          <p className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {errorMsg}
          </p>
        )}
      </div>

      {/* Tabela da Chave Semanal */}
      <div
        className="surface-card overflow-hidden rounded-3xl border"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
          {board.standings.map((entry, idx) => {
            const showPromotionDividerAfter =
              board.promotionCutoff > 0 &&
              entry.rank === board.promotionCutoff &&
              idx < board.standings.length - 1;
            const showRelegationDividerBefore =
              board.relegationStartRank !== null && entry.rank === board.relegationStartRank;

            return (
              <div key={entry.userId}>
                {showRelegationDividerBefore && (
                  <div className="flex items-center justify-center gap-2 bg-rose-500/10 px-4 py-1.5 text-[11px] font-extrabold tracking-wider text-rose-400 uppercase">
                    <ArrowDown className="h-3.5 w-3.5" />
                    <span>Zona de Rebaixamento</span>
                  </div>
                )}

                <div
                  className={`flex items-center justify-between gap-3 px-4 py-3 transition ${
                    entry.isCurrentUser ? 'bg-accent-soft/70' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex w-8 shrink-0 items-center justify-center font-mono-tabular text-sm font-extrabold">
                      {entry.rank === 1 ? (
                        <Crown className="h-5 w-5 text-amber-400" />
                      ) : entry.rank === 2 ? (
                        <span className="text-slate-300">2º</span>
                      ) : entry.rank === 3 ? (
                        <span className="text-amber-600">3º</span>
                      ) : (
                        <span className="opacity-70">{entry.rank}º</span>
                      )}
                    </div>

                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-black/15">
                      <Avatar2D3D config={entry.avatar} size="tile" motionMode="none" />
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-bold">
                          {entry.name}
                          {entry.isCurrentUser && (
                            <span className="ml-1.5 rounded-full bg-accent/20 px-2 py-0.5 text-[10px] font-extrabold text-accent">
                              Você
                            </span>
                          )}
                        </p>
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] opacity-70">
                        <span>Nível {entry.level}</span>
                        <span>·</span>
                        <span className="inline-flex items-center gap-0.5">
                          <Flame className="h-3 w-3 text-amber-400" />
                          {entry.streakDays}d
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    <p className="font-mono-tabular text-sm font-extrabold text-accent">
                      {entry.weeklyXp} XP
                    </p>
                    <p className="text-[10px] font-semibold opacity-65">
                      {entry.zone === 'promotion'
                        ? '▲ Sobe'
                        : entry.zone === 'relegation'
                          ? '▼ Risco'
                          : 'Mantém'}
                    </p>
                  </div>
                </div>

                {showPromotionDividerAfter && (
                  <div className="flex items-center justify-center gap-2 bg-emerald-500/10 px-4 py-1.5 text-[11px] font-extrabold tracking-wider text-emerald-400 uppercase">
                    <ArrowUp className="h-3.5 w-3.5" />
                    <span>
                      {board.tier === 'apex'
                        ? `Acima: Pódio Ápice (Top ${board.promotionCutoff})`
                        : `Acima: Zona de Promoção (Top ${board.promotionCutoff})`}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
