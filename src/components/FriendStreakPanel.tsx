import { useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  Gift,
  KeyRound,
  Plus,
  Share2,
  Trash2,
  Zap,
} from 'lucide-react';
import type { MorningPactItem, UserProfile } from '../types/miracle';
import { PACT_MILESTONE_7_GOLD } from '../utils/socialCompetition';
import { triggerHaptic } from '../utils/haptics';
import { Avatar2D3D } from './Avatar2D3D';

interface FriendStreakPanelProps {
  currentUser: UserProfile;
  pacts: MorningPactItem[];
  compact?: boolean;
  onCreatePact: () => Promise<{ inviteCode: string } | void>;
  onJoinPact: (inviteCode: string) => Promise<void>;
  onNudgePact: (pactId: string) => Promise<void>;
  onClaimPactMilestone: (pactId: string) => Promise<void>;
  onEndPact?: (pactId: string) => Promise<void>;
}

export function FriendStreakPanel({
  currentUser,
  pacts,
  compact = false,
  onCreatePact,
  onJoinPact,
  onNudgePact,
  onClaimPactMilestone,
  onEndPact,
}: FriendStreakPanelProps) {
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);
  const [inviteInput, setInviteInput] = useState('');
  const [showJoinInput, setShowJoinInput] = useState(false);
  const [busyPactId, setBusyPactId] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const buildShareUrl = (code: string): string => {
    const publicBase = 'https://ruptura-app.onrender.com';
    if (typeof window === 'undefined') return `${publicBase}/?pact=${encodeURIComponent(code)}`;
    const { protocol, hostname, origin } = window.location;
    const isLocalOrNative =
      protocol === 'capacitor:' ||
      protocol === 'file:' ||
      hostname === 'localhost' ||
      hostname === '127.0.0.1';
    const base = isLocalOrNative ? publicBase : origin;
    return `${base}/?pact=${encodeURIComponent(code)}`;
  };

  const handleCopyInvite = async (code: string) => {
    const url = buildShareUrl(code);
    const shareText = `Aceita um Pacto Matinal 1v1 comigo no Ruptura? Vamos acender nossa ofensiva em dupla! Código: ${code} — ${url}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Pacto Matinal 1v1 — Ruptura', text: shareText, url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
      }
      triggerHaptic('light');
      setCopiedCode(code);
      setFeedback({ type: 'ok', text: `Link do Pacto (${code}) copiado! Envie para sua dupla.` });
      window.setTimeout(() => setCopiedCode(null), 2400);
    } catch {
      // Fallback silently if share sheet dismissed
    }
  };

  const handleCreate = async () => {
    if (creating) return;
    setCreating(true);
    setFeedback(null);
    try {
      triggerHaptic('medium');
      const res = await onCreatePact();
      if (res?.inviteCode) {
        setFeedback({
          type: 'ok',
          text: `Pacto criado! Código ${res.inviteCode} pronto para compartilhar.`,
        });
      }
    } catch (err) {
      triggerHaptic('error');
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao criar Pacto 1v1.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleJoinSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const code = inviteInput.trim().toUpperCase();
    if (!code || joining) return;
    setJoining(true);
    setFeedback(null);
    try {
      triggerHaptic('success');
      await onJoinPact(code);
      setInviteInput('');
      setShowJoinInput(false);
      setFeedback({ type: 'ok', text: 'Pacto 1v1 ativado! Vocês agora têm uma Ofensiva em Dupla.' });
    } catch (err) {
      triggerHaptic('error');
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Código de Pacto inválido.',
      });
    } finally {
      setJoining(false);
    }
  };

  const handleNudge = async (pactId: string, partnerName: string) => {
    if (busyPactId) return;
    setBusyPactId(pactId);
    setFeedback(null);
    try {
      triggerHaptic('combo');
      await onNudgePact(pactId);
      setFeedback({ type: 'ok', text: `⚡ Energia enviada para ${partnerName}!` });
    } catch (err) {
      triggerHaptic('error');
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Não foi possível mandar energia.',
      });
    } finally {
      setBusyPactId(null);
    }
  };

  const handleClaim7 = async (pactId: string) => {
    if (busyPactId) return;
    setBusyPactId(pactId);
    setFeedback(null);
    try {
      triggerHaptic('chest');
      await onClaimPactMilestone(pactId);
      setFeedback({
        type: 'ok',
        text: `🏆 +${PACT_MILESTONE_7_GOLD} Gold resgatados pelo marco de 7 dias em dupla!`,
      });
    } catch (err) {
      triggerHaptic('error');
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Não foi possível resgatar a recompensa.',
      });
    } finally {
      setBusyPactId(null);
    }
  };

  const visiblePacts = compact ? pacts.filter((p) => p.status === 'active').slice(0, 2) : pacts;

  if (compact && visiblePacts.length === 0) {
    return null;
  }

  return (
    <div
      className="surface-card rounded-3xl border p-4 sm:p-5"
      style={{ borderColor: 'var(--border-strong)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
            <Flame className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-display text-sm font-extrabold sm:text-base">
              Ofensiva em Dupla (Pacto 1v1)
            </h3>
            <p className="text-[11px] opacity-70">
              7 dias seguidos juntos = <strong>+{PACT_MILESTONE_7_GOLD} Gold</strong> para cada um!
            </p>
          </div>
        </div>

        {!compact && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowJoinInput((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition hover:opacity-90"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <KeyRound className="h-3.5 w-3.5 text-accent" />
              <span>Entrar com Código</span>
            </button>
            <button
              type="button"
              disabled={creating}
              onClick={() => void handleCreate()}
              className="accent-glow-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-extrabold disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{creating ? 'Criando...' : 'Criar Pacto 1v1'}</span>
            </button>
          </div>
        )}
      </div>

      {!compact && showJoinInput && (
        <form onSubmit={(e) => void handleJoinSubmit(e)} className="mt-3 flex flex-wrap gap-2">
          <input
            type="text"
            value={inviteInput}
            onChange={(e) => setInviteInput(e.target.value.toUpperCase())}
            placeholder="Digite o código (ex: RUP-7K4M9Q)"
            className="min-w-[180px] flex-1 rounded-xl border bg-transparent px-3 py-2 font-mono-tabular text-xs font-bold uppercase outline-none focus:border-[var(--accent)]"
            style={{ borderColor: 'var(--border-strong)' }}
          />
          <button
            type="submit"
            disabled={joining || !inviteInput.trim()}
            className="accent-glow-btn rounded-xl px-4 py-2 text-xs font-extrabold disabled:opacity-50"
          >
            {joining ? 'Entrando...' : 'Ativar Pacto'}
          </button>
        </form>
      )}

      {feedback && (
        <p
          className={`mt-3 rounded-xl border px-3 py-2 text-xs font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
          }`}
        >
          {feedback.text}
        </p>
      )}

      {visiblePacts.length === 0 ? (
        <div
          className="mt-4 rounded-2xl border border-dashed p-5 text-center"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          <p className="text-xs font-semibold opacity-85">
            Você ainda não tem uma Ofensiva em Dupla ativa.
          </p>
          <p className="mt-1 text-[11px] opacity-65">
            Crie um Pacto 1v1, mande o link para um amigo e acendam a chama juntos todos os dias!
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {visiblePacts.map((pact) => {
            const pct7 = Math.min(100, Math.round((pact.duoStreak / 7) * 100));
            return (
              <div
                key={pact.id}
                className="rounded-2xl border p-3.5 sm:p-4"
                style={{
                  borderColor:
                    pact.status === 'active'
                      ? 'color-mix(in srgb, var(--accent) 40%, var(--border-subtle))'
                      : 'var(--border-subtle)',
                  backgroundColor: 'color-mix(in srgb, var(--bg-surface) 78%, transparent)',
                }}
              >
                {pact.status === 'pending' || !pact.partner ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-400 uppercase">
                        Aguardando Parceiro
                      </span>
                      <p className="mt-1 font-mono-tabular text-sm font-extrabold tracking-wider">
                        {pact.inviteCode}
                      </p>
                      <p className="text-[11px] opacity-70">
                        Envie o link de convite para ativar a ofensiva em dupla.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyInvite(pact.inviteCode)}
                        className="accent-glow-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold"
                      >
                        {copiedCode === pact.inviteCode ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            <span>Copiado!</span>
                          </>
                        ) : (
                          <>
                            <Share2 className="h-3.5 w-3.5" />
                            <span>Enviar Convite</span>
                          </>
                        )}
                      </button>
                      {onEndPact && (
                        <button
                          type="button"
                          disabled={busyPactId === pact.id}
                          onClick={async () => {
                            if (busyPactId) return;
                            setBusyPactId(pact.id);
                            setFeedback(null);
                            try {
                              await onEndPact(pact.id);
                              setFeedback({ type: 'ok', text: 'Convite de Pacto cancelado.' });
                            } catch (err) {
                              setFeedback({
                                type: 'err',
                                text: err instanceof Error ? err.message : 'Erro ao cancelar Pacto.',
                              });
                            } finally {
                              setBusyPactId(null);
                            }
                          }}
                          className="rounded-xl border p-2 text-rose-400 transition hover:bg-rose-500/10 disabled:opacity-50"
                          style={{ borderColor: 'var(--border-subtle)' }}
                          aria-label="Cancelar convite"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* 2 Avatares lado a lado + Chama Compartilhada */}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="flex items-center">
                          <div className="relative h-12 w-12 overflow-hidden rounded-2xl border-2 border-[var(--accent)] bg-black/20">
                            <Avatar2D3D config={currentUser.avatar} size="tile" motionMode="none" />
                            <span
                              className={`absolute right-0.5 bottom-0.5 h-3 w-3 rounded-full border border-black/50 ${
                                pact.myCompletedToday ? 'bg-emerald-400' : 'bg-amber-400'
                              }`}
                              title={pact.myCompletedToday ? 'Você concluiu hoje' : 'Sua rotina pendente'}
                            />
                          </div>
                          <div className="-ml-2.5 flex h-8 w-8 items-center justify-center rounded-full border border-amber-400/60 bg-amber-500/20 text-sm shadow-md">
                            🔥
                          </div>
                          <div className="relative -ml-2.5 h-12 w-12 overflow-hidden rounded-2xl border-2 border-amber-400/70 bg-black/20">
                            <Avatar2D3D config={pact.partner.avatar} size="tile" motionMode="none" />
                            <span
                              className={`absolute right-0.5 bottom-0.5 h-3 w-3 rounded-full border border-black/50 ${
                                pact.partner.completedToday ? 'bg-emerald-400' : 'bg-slate-400'
                              }`}
                              title={
                                pact.partner.completedToday
                                  ? `${pact.partner.name} concluiu hoje`
                                  : `${pact.partner.name} ainda não fechou hoje`
                              }
                            />
                          </div>
                        </div>

                        <div>
                          <p className="text-sm font-extrabold">
                            Você & {pact.partner.name}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-mono-tabular font-extrabold text-amber-400">
                              🔥 {pact.duoStreak} {pact.duoStreak === 1 ? 'dia' : 'dias'} juntos
                            </span>
                            <span className="opacity-50">·</span>
                            <span className="inline-flex items-center gap-1 opacity-75">
                              {pact.partner.completedToday ? (
                                <>
                                  <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                                  <span>{pact.partner.name.split(' ')[0]} fechou hoje</span>
                                </>
                              ) : (
                                <>
                                  <Clock className="h-3 w-3 text-amber-400" />
                                  <span>Aguardando {pact.partner.name.split(' ')[0]}</span>
                                </>
                              )}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Ações: Mandar Energia ou Resgatar +100 Gold */}
                      <div className="flex flex-wrap items-center gap-2">
                        {pact.milestone7Eligible && (
                          <button
                            type="button"
                            disabled={busyPactId === pact.id}
                            onClick={() => void handleClaim7(pact.id)}
                            className="accent-glow-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold shadow-md disabled:opacity-50"
                          >
                            <Gift className="h-3.5 w-3.5" />
                            <span>Resgatar +{PACT_MILESTONE_7_GOLD} Gold</span>
                          </button>
                        )}

                        {pact.canNudgeToday ? (
                          <button
                            type="button"
                            disabled={busyPactId === pact.id}
                            onClick={() => void handleNudge(pact.id, pact.partner!.name)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3.5 py-2 text-xs font-extrabold text-amber-300 transition hover:bg-amber-500/25 active:scale-95 disabled:opacity-50"
                          >
                            <Zap className="h-3.5 w-3.5 fill-current" />
                            <span>
                              {busyPactId === pact.id ? 'Enviando...' : 'Mandar Energia'}
                            </span>
                          </button>
                        ) : pact.nudgedTodayByMe ? (
                          <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-bold text-emerald-300">
                            <Check className="h-3 w-3" />
                            <span>Energia enviada hoje</span>
                          </span>
                        ) : null}

                        {!compact && (
                          <button
                            type="button"
                            onClick={() => void handleCopyInvite(pact.inviteCode)}
                            className="rounded-xl border p-2 opacity-70 transition hover:opacity-100"
                            style={{ borderColor: 'var(--border-subtle)' }}
                            title={`Código ${pact.inviteCode}`}
                            aria-label="Copiar código do pacto"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        )}

                        {!compact && onEndPact && (
                          <button
                            type="button"
                            disabled={busyPactId === pact.id}
                            onClick={async () => {
                              if (busyPactId) return;
                              if (
                                typeof window !== 'undefined' &&
                                !window.confirm(
                                  `Deseja encerrar o Pacto 1v1 com ${pact.partner?.name ?? 'seu parceiro'}?`
                                )
                              ) {
                                return;
                              }
                              setBusyPactId(pact.id);
                              setFeedback(null);
                              try {
                                await onEndPact(pact.id);
                                setFeedback({ type: 'ok', text: 'Pacto 1v1 encerrado.' });
                              } catch (err) {
                                setFeedback({
                                  type: 'err',
                                  text: err instanceof Error ? err.message : 'Erro ao encerrar Pacto.',
                                });
                              } finally {
                                setBusyPactId(null);
                              }
                            }}
                            className="rounded-xl border p-2 text-rose-400 transition hover:bg-rose-500/10 disabled:opacity-50"
                            style={{ borderColor: 'var(--border-subtle)' }}
                            title="Sair / encerrar pacto"
                            aria-label="Encerrar pacto"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Progresso rumo ao Marco de 7 Dias */}
                    {!pact.milestone7Claimed && (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10px] font-semibold opacity-75">
                          <span>Meta de 7 dias em dupla (+{PACT_MILESTONE_7_GOLD} Gold)</span>
                          <span className="font-mono-tabular">
                            {Math.min(7, pact.duoStreak)}/7 dias
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all duration-500"
                            style={{ width: `${pct7}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
