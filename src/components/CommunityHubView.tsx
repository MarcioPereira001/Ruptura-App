import { useMemo, useState } from 'react';
import { Award, Check, Flame, Heart, Share2, Trophy, Users, X } from 'lucide-react';
import type {
  AccountabilityGroup,
  FeedPost,
  PublicProfileData,
  ShareableAchievement,
  UserProfile,
} from '../types/miracle';
import type { LeaderboardEntry } from '../lib/api';
import { fetchPublicProfile } from '../lib/api';
import { Avatar2D3D } from './Avatar2D3D';

interface CommunityHubViewProps {
  currentUser: UserProfile;
  feed: FeedPost[];
  leaderboard: LeaderboardEntry[];
  groups: AccountabilityGroup[];
  shareableAchievements: ShareableAchievement[];
  onlineCount: number;
  hasMoreFeed?: boolean;
  onLoadMoreFeed?: () => Promise<void>;
  onToggleLike: (postId: string) => Promise<void>;
  onShareAchievement: (achievementKey: string) => Promise<void>;
  onToggleGroupJoin: (groupId: string) => Promise<void>;
}

export function CommunityHubView({
  currentUser,
  feed,
  leaderboard,
  groups,
  shareableAchievements,
  onlineCount,
  hasMoreFeed = false,
  onLoadMoreFeed,
  onToggleLike,
  onShareAchievement,
  onToggleGroupJoin,
}: CommunityHubViewProps) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'profile' | 'tasks'>('all');
  const [sharingKey, setSharingKey] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [shareSuccess, setShareSuccess] = useState<string | null>(null);
  const [publicProfile, setPublicProfile] = useState<PublicProfileData | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const unsharedAchievements = useMemo(
    () => shareableAchievements.filter((a) => !a.alreadyShared),
    [shareableAchievements]
  );

  const filteredUnshared = useMemo(() => {
    if (sourceFilter === 'all') return unsharedAchievements;
    return unsharedAchievements.filter((a) => a.source === sourceFilter);
  }, [sourceFilter, unsharedAchievements]);

  const currentMonthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat('pt-BR', {
        month: 'long',
        year: 'numeric',
      }).format(new Date()),
    []
  );

  async function handleSelectAchievement(key: string) {
    setSharingKey(key);
    setShareError(null);
    setShareSuccess(null);
    try {
      await onShareAchievement(key);
      setShareSuccess('Conquista compartilhada no Hub da Comunidade.');
    } catch (err) {
      setShareError(err instanceof Error ? err.message : 'Erro ao compartilhar conquista.');
    } finally {
      setSharingKey(null);
    }
  }

  async function openProfile(userId: string) {
    setLoadingProfile(true);
    try {
      const profile = await fetchPublicProfile(userId);
      setPublicProfile(profile);
    } finally {
      setLoadingProfile(false);
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header Banner */}
      <section className="surface-card flex flex-wrap items-center justify-between gap-4 rounded-3xl p-4 sm:p-6">
        <div>
          <p className="font-mono-tabular text-[11px] font-semibold text-accent uppercase sm:text-xs">
            Hub em Tempo Real · {Math.max(1, onlineCount)} conectado(s) agora
          </p>
          <h1 className="font-display mt-1 text-xl font-semibold sm:text-2xl">Comunidade Aurora Nível 10</h1>
          <p className="mt-1 text-xs opacity-75 sm:text-sm">
            Vitórias reais do mês compartilhadas do perfil ou das tarefas de cada membro. Incentive colegas e participe de grupos matinais.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12">
        {/* Feed Column */}
        <div className="space-y-4 sm:space-y-5 lg:col-span-7">
          {/* Single unboxed action button (sem quadro) */}
          <div>
            <button
              type="button"
              onClick={() => {
                setShareError(null);
                setShareSuccess(null);
                setPickerOpen(true);
              }}
              className="accent-glow-btn inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition sm:min-h-0"
            >
              <Share2 className="h-4 w-4" />
              Compartilhar conquistas
            </button>
          </div>

          {feed.map((post) => (
            <article key={post.id} className="surface-card rounded-3xl p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => openProfile(post.userId)}
                  className="flex min-w-0 items-center gap-3 text-left transition hover:opacity-85"
                >
                  <div className="shrink-0 rounded-2xl border p-1" style={{ borderColor: 'var(--border-subtle)' }}>
                    <Avatar2D3D config={post.authorAvatar} size="xs" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="truncate text-sm font-semibold">{post.authorName}</span>
                      <span className="font-mono-tabular truncate text-xs opacity-65">@{post.authorUsername}</span>
                    </div>
                    <p className="font-mono-tabular text-[11px] text-accent sm:text-xs">
                      Nível {post.authorLevel} · {post.authorStreak}d ofensiva · {post.badgeLabel}
                    </p>
                  </div>
                </button>

                <span className="font-mono-tabular shrink-0 text-[11px] opacity-60">
                  {new Date(post.createdAt).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>

              <div className="mt-3 space-y-1">
                <h3 className="text-sm font-semibold">{post.title}</h3>
                <p className="text-sm leading-relaxed opacity-85">{post.message}</p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
                <button
                  type="button"
                  onClick={() => openProfile(post.userId)}
                  className="text-xs font-semibold opacity-75 transition hover:text-accent hover:opacity-100"
                >
                  Ver Perfil & Medalhas
                </button>

                <button
                  type="button"
                  onClick={() => onToggleLike(post.id)}
                  className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    post.likedByMe ? 'border-accent-glow bg-accent-soft text-accent' : 'hover:bg-white/5'
                  }`}
                  style={!post.likedByMe ? { borderColor: 'var(--border-subtle)' } : undefined}
                >
                  <Heart className={`h-3.5 w-3.5 ${post.likedByMe ? 'fill-current' : ''}`} />
                  Incentivar · <span className="font-mono-tabular">{post.likesCount}</span>
                </button>
              </div>
            </article>
          ))}

          {hasMoreFeed && onLoadMoreFeed && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                disabled={loadingMore}
                onClick={async () => {
                  setLoadingMore(true);
                  try {
                    await onLoadMoreFeed();
                  } finally {
                    setLoadingMore(false);
                  }
                }}
                className="min-h-[42px] rounded-xl border px-5 py-2 text-xs font-semibold transition hover:bg-white/5 disabled:opacity-60"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                {loadingMore ? 'Carregando...' : 'Carregar mais conquistas'}
              </button>
            </div>
          )}
        </div>

        {/* Right Column: Leaderboard + Accountability Groups */}
        <div className="space-y-6 lg:col-span-5">
          <section className="surface-card rounded-3xl p-6">
            <div className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-accent" />
              <h2 className="font-display text-lg font-semibold">Ranking de Consistência</h2>
            </div>

            <div className="mt-4 space-y-2.5">
              {leaderboard.map((entry, idx) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => openProfile(entry.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition hover:bg-white/5 ${
                    entry.id === currentUser.id ? 'border-accent-glow bg-accent-soft' : ''
                  }`}
                  style={entry.id !== currentUser.id ? { borderColor: 'var(--border-subtle)' } : undefined}
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono-tabular w-5 text-center text-xs font-bold opacity-75">
                      #{idx + 1}
                    </span>
                    <Avatar2D3D config={entry.avatar} size="xs" />
                    <div>
                      <p className="text-xs font-semibold">{entry.fullName}</p>
                      <p className="font-mono-tabular text-[11px] opacity-65">
                        Nível {entry.level} · {entry.totalCompletedDays} dias completos
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-mono-tabular text-xs font-bold text-accent">{entry.xp} XP</p>
                    <p className="font-mono-tabular text-[11px] opacity-75">
                      <Flame className="mr-0.5 inline h-3 w-3 text-accent" />
                      {entry.streak}d
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="surface-card rounded-3xl p-6">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-accent" />
              <h2 className="font-display text-lg font-semibold">Grupos de Responsabilização</h2>
            </div>

            <div className="mt-4 space-y-3">
              {groups.map((grp) => (
                <div
                  key={grp.id}
                  className="space-y-2.5 rounded-2xl border p-4"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold">{grp.name}</h3>
                      <p className="font-mono-tabular text-[11px] text-accent">
                        Janela: {grp.wakeUpWindow} · {grp.memberCount} membro(s)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleGroupJoin(grp.id)}
                      className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                        grp.joinedByMe
                          ? 'border hover:bg-white/5'
                          : 'accent-glow-btn'
                      }`}
                      style={grp.joinedByMe ? { borderColor: 'var(--border-strong)' } : undefined}
                    >
                      {grp.joinedByMe ? 'Participando' : 'Entrar'}
                    </button>
                  </div>
                  <p className="text-xs leading-relaxed opacity-75">{grp.description}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Public Profile Modal (Bottom sheet on mobile) */}
      {(publicProfile || loadingProfile) && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Perfil público do praticante"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-md sm:items-center sm:p-4"
        >
          <div className="surface-elevated mobile-sheet-pad relative max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl p-5 sm:rounded-3xl sm:p-8">
            <button
              type="button"
              onClick={() => setPublicProfile(null)}
              aria-label="Fechar perfil público"
              className="absolute top-5 right-5 rounded-xl border p-2 opacity-75 hover:opacity-100"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <X className="h-5 w-5" />
            </button>

            {loadingProfile || !publicProfile ? (
              <p className="py-10 text-center text-sm opacity-75">Carregando perfil...</p>
            ) : (
              <div className="space-y-6">
                <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
                  <div className="surface-card flex shrink-0 items-center justify-center rounded-3xl p-4">
                    <Avatar2D3D config={publicProfile.avatar} size="lg" />
                  </div>
                  <div className="space-y-2 text-center sm:text-left">
                    <p className="font-mono-tabular text-xs font-semibold text-accent uppercase">
                      Nível {publicProfile.level} · {publicProfile.levelTitle}
                    </p>
                    <h2 className="font-display text-2xl font-semibold">{publicProfile.fullName}</h2>
                    <p className="font-mono-tabular text-xs opacity-65">@{publicProfile.username}</p>
                    <p className="text-sm leading-relaxed opacity-85">{publicProfile.bio}</p>

                    <div className="grid grid-cols-3 gap-3 pt-2">
                      <div className="rounded-xl border p-2.5 text-center" style={{ borderColor: 'var(--border-subtle)' }}>
                        <p className="font-mono-tabular text-base font-bold text-accent">{publicProfile.streak}d</p>
                        <p className="text-[11px] opacity-70">Ofensiva</p>
                      </div>
                      <div className="rounded-xl border p-2.5 text-center" style={{ borderColor: 'var(--border-subtle)' }}>
                        <p className="font-mono-tabular text-base font-bold">{publicProfile.totalCompletedDays}</p>
                        <p className="text-[11px] opacity-70">Dias totais</p>
                      </div>
                      <div className="rounded-xl border p-2.5 text-center" style={{ borderColor: 'var(--border-subtle)' }}>
                        <p className="font-mono-tabular text-base font-bold">{publicProfile.totalPagesRead}</p>
                        <p className="text-[11px] opacity-70">Páginas</p>
                      </div>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="font-display mb-3 flex items-center gap-2 text-base font-semibold">
                    <Award className="h-4 w-4 text-accent" />
                    Vitrine de Medalhas Conquistadas
                  </h3>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {publicProfile.medals
                      .filter((m) => m.unlockedAt)
                      .map((m) => (
                        <div
                          key={m.code}
                          className="border-accent-glow bg-accent-soft rounded-2xl border p-3"
                        >
                          <p className="font-mono-tabular text-[11px] font-bold text-accent uppercase">
                            {m.tier}
                          </p>
                          <p className="text-sm font-semibold">{m.title}</p>
                          <p className="text-xs opacity-75">{m.description}</p>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Current-Month Unshared Achievements Picker Modal (Bottom sheet on mobile) */}
      {pickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Escolher conquistas deste mês para compartilhar"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-md sm:items-center sm:p-4"
        >
          <div className="surface-elevated mobile-sheet-pad relative max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-3xl p-5 sm:rounded-3xl sm:p-7">
            <button
              type="button"
              onClick={() => setPickerOpen(false)}
              aria-label="Fechar seletor de conquistas"
              className="absolute top-5 right-5 rounded-xl border p-2 opacity-75 hover:opacity-100"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <X className="h-5 w-5" />
            </button>

            <div className="pr-10">
              <p className="font-mono-tabular text-[11px] font-semibold text-accent uppercase">
                Conquistas não compartilhadas · {currentMonthLabel}
              </p>
              <h2 className="font-display mt-1 text-xl font-semibold">Compartilhar conquistas</h2>
              <p className="mt-1 text-xs leading-relaxed opacity-75">
                Escolha uma realização concluída neste mês no seu Perfil ou nas suas Tarefas para publicar no Hub.
              </p>
            </div>

            {!currentUser.preferences.shareAchievements ? (
              <div
                className="mt-5 rounded-2xl border p-4 text-sm leading-relaxed opacity-85"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Seu perfil está configurado como <strong>Privado</strong>. Ative a opção{' '}
                <strong>Compartilhar vitórias no Hub da Comunidade</strong> na aba{' '}
                <strong>Perfil & Avatar</strong> para liberar suas conquistas deste mês.
              </div>
            ) : (
              <>
                <div
                  className="mt-4 grid grid-cols-3 rounded-xl border p-1"
                  style={{ borderColor: 'var(--border-subtle)' }}
                  role="group"
                  aria-label="Filtrar origem das conquistas"
                >
                  {(
                    [
                      { id: 'all', label: `Todas (${unsharedAchievements.length})` },
                      {
                        id: 'profile',
                        label: `Perfil (${unsharedAchievements.filter((a) => a.source === 'profile').length})`,
                      },
                      {
                        id: 'tasks',
                        label: `Tarefas (${unsharedAchievements.filter((a) => a.source === 'tasks').length})`,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setSourceFilter(tab.id)}
                      className={`min-h-[36px] rounded-lg px-2 py-1 text-xs font-semibold transition sm:min-h-0 ${
                        sourceFilter === tab.id ? 'accent-glow-btn' : 'opacity-75 hover:opacity-100'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {shareError && <p className="mt-3 text-xs text-red-400">{shareError}</p>}
                {shareSuccess && (
                  <p className="mt-3 flex items-center gap-1.5 text-xs font-medium text-accent">
                    <Check className="h-3.5 w-3.5" />
                    {shareSuccess}
                  </p>
                )}

                <div className="mt-4 space-y-2.5">
                  {filteredUnshared.length === 0 ? (
                    <div
                      className="rounded-2xl border p-5 text-center text-xs leading-relaxed opacity-75"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      Nenhuma conquista pendente de compartilhamento nesta categoria em {currentMonthLabel}. Complete novas etapas em <strong>Hoje</strong> ou <strong>Rotina</strong> para desbloquear novas vitórias neste mês.
                    </div>
                  ) : (
                    filteredUnshared.map((item) => (
                      <div
                        key={item.key}
                        className="flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="min-w-0 space-y-1">
                          <p className="font-mono-tabular text-[11px] font-semibold text-accent">
                            {item.source === 'profile' ? 'Perfil' : 'Tarefas'} ·{' '}
                            {item.achievedDate.split('-').reverse().slice(0, 2).join('/')} · {item.badgeLabel}
                          </p>
                          <h3 className="text-sm font-semibold">{item.title}</h3>
                          <p className="text-xs leading-relaxed opacity-75">{item.message}</p>
                        </div>

                        <button
                          type="button"
                          disabled={sharingKey === item.key}
                          onClick={() => handleSelectAchievement(item.key)}
                          className="accent-glow-btn flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap sm:min-h-0"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                          {sharingKey === item.key ? 'Compartilhando...' : 'Compartilhar'}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
