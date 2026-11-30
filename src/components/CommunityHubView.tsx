import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Award,
  Check,
  Contact,
  Copy,
  Flame,
  Globe,
  Heart,
  KeyRound,
  Lock,
  Mail,
  MessageSquare,
  Plus,
  Search,
  Send,
  Share2,
  Sparkles,
  Target,
  Trophy,
  Upload,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AccountabilityGroup,
  CommunityChallenge,
  ContactInputItem,
  ContactMatchResponse,
  FeedPost,
  GroupBoardData,
  GroupMessageType,
  GroupVisibility,
  LifeArea,
  MorningPactItem,
  PublicProfileData,
  ShareableAchievement,
  SocialConnection,
  UserProfile,
  WeeklyLeagueBoard,
} from '../types/miracle';
import type { LeaderboardEntry } from '../lib/api';
import {
  fetchGroupBoard,
  fetchPublicProfile,
  matchContactsByEmail,
  postGroupMessage,
} from '../lib/api';
import { LIFE_AREA_LABELS } from '../utils/themes';
import { getLocalIsoDate } from '../utils/miracleRules';
import { extractContactsFromText, parseContactImportFile } from '../utils/contactParser';
import { Avatar2D3D } from './Avatar2D3D';
import { WeeklyLeaguePanel } from './WeeklyLeaguePanel';
import { FriendStreakPanel } from './FriendStreakPanel';

type HubSection = 'leagues' | 'feed' | 'friends' | 'challenges' | 'groups';

interface CommunityHubViewProps {
  currentUser: UserProfile;
  feed: FeedPost[];
  leaderboard: LeaderboardEntry[];
  groups: AccountabilityGroup[];
  socialConnections?: SocialConnection[];
  challenges?: CommunityChallenge[];
  shareableAchievements: ShareableAchievement[];
  onlineCount: number;
  hasMoreFeed?: boolean;
  onLoadMoreFeed?: () => Promise<void>;
  onToggleLike: (postId: string) => Promise<void>;
  onShareAchievement: (achievementKey: string) => Promise<void>;
  onToggleGroupJoin: (groupId: string) => Promise<void>;
  onCreateGroup?: (payload: {
    name: string;
    focusArea: string;
    description: string;
    wakeUpWindow: string;
    visibility?: GroupVisibility;
  }) => Promise<void>;
  onJoinGroupByCode?: (inviteCode: string) => Promise<{
    status: 'already_member' | 'joined';
    groupId: string;
    groups: AccountabilityGroup[];
  }>;
  onToggleFollow?: (targetUserId: string) => Promise<void>;
  onCreateChallenge?: (payload: {
    title: string;
    description: string;
    challengeType: string;
    lifeArea: string;
    targetValue: number;
    metricLabel: string;
    targetDate: string;
    groupId?: string | null;
  }) => Promise<void>;
  onToggleChallengeJoin?: (challengeId: string) => Promise<void>;
  onContributeChallenge?: (challengeId: string, delta?: number) => Promise<void>;
  leagueBoard?: WeeklyLeagueBoard | null;
  leagueLoading?: boolean;
  onRefreshLeague?: () => Promise<void>;
  onClaimLeagueReward?: () => Promise<void>;
  morningPacts?: MorningPactItem[];
  onCreatePact?: () => Promise<{ inviteCode: string } | void>;
  onJoinPact?: (inviteCode: string) => Promise<void>;
  onNudgePact?: (pactId: string) => Promise<void>;
  onClaimPactMilestone?: (pactId: string) => Promise<void>;
  onEndPact?: (pactId: string) => Promise<void>;
}

const CHALLENGE_TYPE_LABELS: Record<string, string> = {
  streak_squad: 'Ofensiva em Equipe',
  shared_goal: 'Meta de Ápice Conjunta',
  reading_sprint: 'Maratona de Leitura',
  savers_30d: 'Desafio Protocolo de Ativação',
  morning_pact_1v1: 'Pacto Matinal 1v1',
};

const GROUP_MESSAGE_TYPE_LABELS: Record<GroupMessageType, string> = {
  checkin: 'Check-in Diário',
  goal_update: 'Avanço de Meta',
  encouragement: 'Apoio à Tribo',
  milestone: 'Marco / Vitória',
};

export function CommunityHubView({
  currentUser,
  feed,
  leaderboard,
  groups,
  socialConnections = [],
  challenges = [],
  shareableAchievements,
  onlineCount,
  hasMoreFeed = false,
  onLoadMoreFeed,
  onToggleLike,
  onShareAchievement,
  onToggleGroupJoin,
  onCreateGroup,
  onJoinGroupByCode,
  onToggleFollow,
  onCreateChallenge,
  onToggleChallengeJoin,
  onContributeChallenge,
  leagueBoard = null,
  leagueLoading = false,
  onRefreshLeague,
  onClaimLeagueReward,
  morningPacts = [],
  onCreatePact,
  onJoinPact,
  onNudgePact,
  onClaimPactMilestone,
  onEndPact,
}: CommunityHubViewProps) {
  const [section, setSection] = useState<HubSection>('feed');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'profile' | 'tasks'>('all');
  const [sharingKey, setSharingKey] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);
  const [shareSuccess, setShareSuccess] = useState<string | null>(null);
  const [publicProfile, setPublicProfile] = useState<PublicProfileData | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);

  // Search & Filter for Friends / Practitioners + Contacts & E-mail Finder
  const [friendQuery, setFriendQuery] = useState('');
  const [contactEmailInput, setContactEmailInput] = useState('');
  const [matchingContacts, setMatchingContacts] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactNotice, setContactNotice] = useState<string | null>(null);
  const [contactResult, setContactResult] = useState<ContactMatchResponse | null>(null);
  const contactFileRef = useRef<HTMLInputElement | null>(null);

  const supportsNativeContactPicker =
    typeof navigator !== 'undefined' &&
    Boolean(
      (navigator as Navigator & { contacts?: { select?: unknown } }).contacts &&
        typeof (navigator as Navigator & { contacts?: { select?: unknown } }).contacts?.select ===
          'function'
    );

  // Create Group Modal State
  const [createGroupOpen, setCreateGroupOpen] = useState(false);
  const [grpName, setGrpName] = useState('');
  const [grpArea, setGrpArea] = useState<LifeArea>('CARREIRA');
  const [grpWindow, setGrpWindow] = useState('05:30 - 07:00');
  const [grpDesc, setGrpDesc] = useState('');
  const [grpVisibility, setGrpVisibility] = useState<GroupVisibility>('open');
  const [savingGroup, setSavingGroup] = useState(false);

  // Join Private Group by Invite Code + Group Board Drawer State
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [joiningByCode, setJoiningByCode] = useState(false);
  const [inviteJoinError, setInviteJoinError] = useState<string | null>(null);
  const [inviteJoinNotice, setInviteJoinNotice] = useState<string | null>(null);
  const [copiedCodeGroupId, setCopiedCodeGroupId] = useState<string | null>(null);
  const [selectedGroupBoardId, setSelectedGroupBoardId] = useState<string | null>(null);
  const [groupBoard, setGroupBoard] = useState<GroupBoardData | null>(null);
  const [loadingGroupBoard, setLoadingGroupBoard] = useState(false);
  const [groupBoardError, setGroupBoardError] = useState<string | null>(null);
  const [boardMessageType, setBoardMessageType] = useState<GroupMessageType>('checkin');
  const [boardMessageText, setBoardMessageText] = useState('');
  const [postingBoardMessage, setPostingBoardMessage] = useState(false);

  // Create Challenge / Shared Goal Modal State
  const [createChallengeOpen, setCreateChallengeOpen] = useState(false);
  const [chTitle, setChTitle] = useState('');
  const [chType, setChType] = useState('shared_goal');
  const [chArea, setChArea] = useState<LifeArea>('MENTALIDADE');
  const [chGroupId, setChGroupId] = useState<string>('');
  const [chTarget, setChTarget] = useState(30);
  const [chMetric, setChMetric] = useState('dias');
  const [chDate, setChDate] = useState(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + 30);
    return getLocalIsoDate(dt);
  });
  const [chDesc, setChDesc] = useState('');
  const [savingChallenge, setSavingChallenge] = useState(false);

  const myJoinedGroups = useMemo(() => groups.filter((g) => g.joinedByMe), [groups]);

  useEffect(() => {
    const onCloseTopModal = (ev: Event) => {
      if (pickerOpen) {
        ev.preventDefault();
        setPickerOpen(false);
        return;
      }
      if (publicProfile || loadingProfile) {
        ev.preventDefault();
        setPublicProfile(null);
        setLoadingProfile(false);
        return;
      }
      if (selectedGroupBoardId) {
        ev.preventDefault();
        setSelectedGroupBoardId(null);
        return;
      }
      if (createChallengeOpen) {
        ev.preventDefault();
        setCreateChallengeOpen(false);
        return;
      }
      if (createGroupOpen) {
        ev.preventDefault();
        setCreateGroupOpen(false);
      }
    };
    window.addEventListener('ruptura:close-top-modal', onCloseTopModal);
    return () => window.removeEventListener('ruptura:close-top-modal', onCloseTopModal);
  }, [pickerOpen, publicProfile, loadingProfile, selectedGroupBoardId, createChallengeOpen, createGroupOpen]);

  useEffect(() => {
    if (!selectedGroupBoardId) return;
    let active = true;
    const isInitialLoad = !groupBoard || groupBoard.group.id !== selectedGroupBoardId;
    if (isInitialLoad) setLoadingGroupBoard(true);
    setGroupBoardError(null);
    void fetchGroupBoard(selectedGroupBoardId)
      .then((board) => {
        if (active) setGroupBoard(board);
      })
      .catch((err) => {
        if (active && isInitialLoad) {
          setGroupBoardError(err instanceof Error ? err.message : 'Erro ao carregar quadro do grupo.');
        }
      })
      .finally(() => {
        if (active && isInitialLoad) setLoadingGroupBoard(false);
      });
    return () => {
      active = false;
    };
  }, [selectedGroupBoardId, groups, challenges]);

  const unsharedAchievements = useMemo(
    () => shareableAchievements.filter((a) => !a.alreadyShared),
    [shareableAchievements]
  );

  const filteredUnshared = useMemo(() => {
    if (sourceFilter === 'all') return unsharedAchievements;
    return unsharedAchievements.filter((a) => a.source === sourceFilter);
  }, [sourceFilter, unsharedAchievements]);

  const activeStreakBuddies = useMemo(
    () => socialConnections.filter((c) => c.isFollowing || c.followsMe),
    [socialConnections]
  );

  const filteredConnections = useMemo(() => {
    const q = friendQuery.trim().toLowerCase();
    if (!q) return socialConnections;
    return socialConnections.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        c.bio.toLowerCase().includes(q)
    );
  }, [friendQuery, socialConnections]);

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

  const profileReqIdRef = useRef(0);

  async function openProfile(userId: string) {
    const reqId = ++profileReqIdRef.current;
    setLoadingProfile(true);
    try {
      const profile = await fetchPublicProfile(userId);
      if (profileReqIdRef.current === reqId) {
        setPublicProfile(profile);
      }
    } catch {
      // ignore network failure gracefully
    } finally {
      if (profileReqIdRef.current === reqId) {
        setLoadingProfile(false);
      }
    }
  }

  async function handleFollowClick(targetUserId: string) {
    if (!onToggleFollow || targetUserId === currentUser.id) return;
    setBusyActionId(`follow-${targetUserId}`);
    try {
      await onToggleFollow(targetUserId);
      setContactResult((prev) =>
        prev
          ? {
              ...prev,
              matches: prev.matches.map((m) =>
                m.userId === targetUserId
                  ? {
                      ...m,
                      isFollowing: !m.isFollowing,
                      isMutualFriend: !m.isFollowing && m.followsMe,
                    }
                  : m
              ),
            }
          : null
      );
      if (publicProfile && publicProfile.id === targetUserId) {
        const refreshed = await fetchPublicProfile(targetUserId);
        setPublicProfile(refreshed);
      }
    } catch {
      // ignore network failure gracefully
    } finally {
      setBusyActionId(null);
    }
  }

  async function runContactLookup(items: ContactInputItem[], sourceLabel: string) {
    setContactError(null);
    setContactNotice(null);
    if (items.length === 0) {
      setContactError(
        'Nenhum e-mail válido encontrado. Digite um e-mail ou selecione contatos com e-mail cadastrado.'
      );
      return;
    }
    setMatchingContacts(true);
    try {
      const response = await matchContactsByEmail(items);
      setContactResult(response);
      setContactNotice(
        response.matches.length > 0
          ? `${sourceLabel}: ${response.matches.length} amigo(s) encontrado(s) no Ruptura.`
          : `${sourceLabel}: ${response.checkedCount} e-mail(s) verificado(s), nenhum ainda cadastrado.`
      );
    } catch (err) {
      setContactError(err instanceof Error ? err.message : 'Erro ao buscar contatos.');
    } finally {
      setMatchingContacts(false);
    }
  }

  async function handleEmailSearchSubmit(e: FormEvent) {
    e.preventDefault();
    const extracted = extractContactsFromText(contactEmailInput);
    await runContactLookup(extracted, 'Busca por e-mail');
  }

  async function handleNativeContactsPick() {
    setContactError(null);
    setContactNotice(null);
    const navContacts = (
      navigator as Navigator & {
        contacts?: {
          select: (
            props: string[],
            opts?: { multiple?: boolean }
          ) => Promise<Array<{ name?: string[]; email?: string[] }>>;
        };
      }
    ).contacts;
    if (!navContacts || typeof navContacts.select !== 'function') {
      setContactError('Agenda nativa não disponível neste navegador. Use o arquivo .vcf/.csv ou digite o e-mail.');
      return;
    }
    try {
      const picked = await navContacts.select(['name', 'email'], { multiple: true });
      const items: ContactInputItem[] = [];
      for (const entry of picked || []) {
        const displayName = Array.isArray(entry.name) ? entry.name.find(Boolean) : undefined;
        const emails = Array.isArray(entry.email) ? entry.email : [];
        for (const em of emails) {
          if (em && em.trim()) {
            items.push({ name: displayName, email: em.trim() });
          }
        }
      }
      if (!picked || picked.length === 0) return;
      await runContactLookup(items, 'Agenda do celular');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg && !/abort|cancel/i.test(msg)) {
        setContactError('Não foi possível ler os contatos selecionados. Tente importar .vcf/.csv ou digitar o e-mail.');
      }
    }
  }

  async function handleContactFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const MAX_CONTACT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
    if (file.size > MAX_CONTACT_FILE_BYTES) {
      setContactError(
        'Arquivo muito grande (máximo 5 MB). Exporte seus contatos sem fotos embutidas ou cole os e-mails.'
      );
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseContactImportFile(file.name, text);
      await runContactLookup(parsed, `Arquivo (${file.name})`);
    } catch {
      setContactError('Não foi possível ler este arquivo de contatos (.vcf ou .csv).');
    }
  }

  async function handleInviteContact(contact: ContactInputItem) {
    const first = contact.name?.split(' ')[0] || 'amigo(a)';
    const appUrl = typeof window !== 'undefined' ? window.location.origin : 'https://ruptura.app';
    const inviteText = `Oi ${first}! Estou na Jornada de 30 Dias do Ruptura (Ritual Matinal, Hábitos & Performance). Crie sua conta para fazermos ofensivas juntos: ${appUrl}`;

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: 'Ruptura — Convite',
          text: inviteText,
          url: appUrl,
        });
        setContactNotice(`Convite compartilhado com ${contact.name || contact.email}!`);
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(inviteText);
        setContactNotice(`Convite copiado para enviar para ${contact.name || contact.email}!`);
      }
    } catch {
      // Usuário cancelou o menu nativo de compartilhamento
    }
  }

  async function handleCreateGroupSubmit(e: FormEvent) {
    e.preventDefault();
    if (!onCreateGroup || !grpName.trim()) return;
    setSavingGroup(true);
    try {
      await onCreateGroup({
        name: grpName.trim(),
        focusArea: grpArea,
        description: grpDesc.trim(),
        wakeUpWindow: grpWindow.trim() || '05:30 - 07:00',
        visibility: grpVisibility,
      });
      setGrpName('');
      setGrpDesc('');
      setGrpVisibility('open');
      setCreateGroupOpen(false);
    } finally {
      setSavingGroup(false);
    }
  }

  async function handleJoinByCodeSubmit(e: FormEvent) {
    e.preventDefault();
    if (!onJoinGroupByCode || !inviteCodeInput.trim()) return;
    setJoiningByCode(true);
    setInviteJoinError(null);
    setInviteJoinNotice(null);
    try {
      const res = await onJoinGroupByCode(inviteCodeInput.trim());
      setInviteCodeInput('');
      setInviteJoinNotice(
        res.status === 'already_member'
          ? 'Você já participa deste grupo! Quadro liberado abaixo.'
          : 'Entrada confirmada via código de convite! Abrindo o quadro do grupo...'
      );
      setSelectedGroupBoardId(res.groupId);
    } catch (err) {
      setInviteJoinError(err instanceof Error ? err.message : 'Código inválido.');
    } finally {
      setJoiningByCode(false);
    }
  }

  async function handleCopyInviteCode(groupId: string, code: string) {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCodeGroupId(groupId);
      setTimeout(() => {
        setCopiedCodeGroupId((prev) => (prev === groupId ? null : prev));
      }, 2500);
    } catch {
      // Ignore clipboard failures on restricted contexts
    }
  }

  async function handlePostGroupBoardMessage(e: FormEvent) {
    e.preventDefault();
    if (!selectedGroupBoardId || !boardMessageText.trim()) return;
    setPostingBoardMessage(true);
    setGroupBoardError(null);
    try {
      const res = await postGroupMessage(selectedGroupBoardId, {
        content: boardMessageText.trim(),
        messageType: boardMessageType,
      });
      setBoardMessageText('');
      if (res.board) {
        setGroupBoard(res.board);
      } else {
        const refreshed = await fetchGroupBoard(selectedGroupBoardId);
        setGroupBoard(refreshed);
      }
    } catch (err) {
      setGroupBoardError(err instanceof Error ? err.message : 'Não foi possível registrar no quadro.');
    } finally {
      setPostingBoardMessage(false);
    }
  }

  async function handleCreateChallengeSubmit(e: FormEvent) {
    e.preventDefault();
    if (!onCreateChallenge || !chTitle.trim()) return;
    setSavingChallenge(true);
    try {
      await onCreateChallenge({
        title: chTitle.trim(),
        description: chDesc.trim(),
        challengeType: chType,
        lifeArea: chArea,
        targetValue: Math.max(1, Number(chTarget) || 30),
        metricLabel: chMetric.trim() || 'dias',
        targetDate: chDate,
        groupId: chGroupId || null,
      });
      setChTitle('');
      setChDesc('');
      setChGroupId('');
      setCreateChallengeOpen(false);
    } finally {
      setSavingChallenge(false);
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header Banner + Section Tabs */}
      <section className="surface-card space-y-4 rounded-3xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono-tabular text-[11px] font-semibold text-accent uppercase sm:text-xs">
              Hub em Tempo Real · {Math.max(1, onlineCount)} conectado(s) agora
            </p>
            <h1 className="font-display mt-1 text-xl font-semibold sm:text-2xl">
              Comunidade Ruptura
            </h1>
            <p className="mt-1 text-xs opacity-75 sm:text-sm">
              Siga praticantes, faça ofensivas juntos com avatares em dupla, crie metas coletivas e participe de grupos matinais.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setShareError(null);
              setShareSuccess(null);
              setPickerOpen(true);
            }}
            className="accent-glow-btn inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition sm:text-sm"
          >
            <Share2 className="h-4 w-4" />
            Compartilhar conquista
          </button>
        </div>

        {/* Sub-navigation tabs */}
        <div
          className="grid grid-cols-2 gap-1.5 rounded-2xl border p-1.5 sm:grid-cols-4"
          style={{ borderColor: 'var(--border-subtle)' }}
          role="tablist"
          aria-label="Seções da comunidade"
        >
          {(
            [
              {
                id: 'leagues',
                label: '🏆 Ligas',
                count: leagueBoard?.myRank ? `#${leagueBoard.myRank}` : '8',
              },
              { id: 'feed', label: 'Feed & Ranking', count: feed.length },
              {
                id: 'friends',
                label: 'Amigos & Duplas',
                count: activeStreakBuddies.length + morningPacts.filter((p) => p.status === 'active').length,
              },
              {
                id: 'challenges',
                label: 'Desafios & Metas',
                count: challenges.length,
              },
              {
                id: 'groups',
                label: 'Grupos Matinais',
                count: groups.length,
              },
            ] as const
          ).map((tab) => {
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSection(tab.id)}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active ? 'accent-glow-btn' : 'opacity-75 hover:bg-white/5 hover:opacity-100'
                }`}
              >
                <span className="truncate">{tab.label}</span>
                <span className="font-mono-tabular rounded-md bg-black/20 px-1.5 py-0.5 text-[10px]">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* SECTION 0: LIGAS SEMANAIS COMPETITIVAS (8 DIVISÕES) */}
      {section === 'leagues' && (
        <WeeklyLeaguePanel
          board={leagueBoard}
          loading={leagueLoading}
          onRefresh={onRefreshLeague ?? (async () => {})}
          onClaimPreviousReward={onClaimLeagueReward ?? (async () => {})}
        />
      )}

      {/* SECTION 1: FEED & RANKING */}
      {section === 'feed' && (
        <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-12">
          {/* Feed Column */}
          <div className="min-w-0 space-y-4 sm:space-y-5 xl:col-span-7">
            {feed.length === 0 && (
              <div className="surface-card rounded-3xl p-6 text-center space-y-2">
                <p className="text-sm font-semibold">Mural 100% Real da Comunidade</p>
                <p className="text-xs leading-relaxed opacity-75">
                  Nenhuma conquista fictícia é exibida aqui. Conclua seu Protocolo de Ativação ou compartilhe sua primeira vitória real para inaugurar o mural!
                </p>
              </div>
            )}

            {feed.map((post) => {
              const connection = socialConnections.find((c) => c.userId === post.userId);
              const isMe = post.userId === currentUser.id;
              return (
                <article key={post.id} className="surface-card rounded-3xl p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-2 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => openProfile(post.userId)}
                      className="flex min-w-0 items-center gap-3 text-left transition hover:opacity-85"
                    >
                      <div
                        className="shrink-0 rounded-2xl border p-1"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <Avatar2D3D config={post.authorAvatar} size="xs" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          <span className="truncate text-sm font-semibold">{post.authorName}</span>
                          <span className="font-mono-tabular truncate text-xs opacity-65">
                            @{post.authorUsername}
                          </span>
                        </div>
                        <p className="font-mono-tabular text-[11px] text-accent sm:text-xs">
                          Nível {post.authorLevel} · {post.authorStreak}d ofensiva · {post.badgeLabel}
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-2">
                      {!isMe && onToggleFollow && (
                        <button
                          type="button"
                          disabled={busyActionId === `follow-${post.userId}`}
                          onClick={() => handleFollowClick(post.userId)}
                          className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-semibold transition ${
                            connection?.isFollowing
                              ? 'border-accent-glow bg-accent-soft text-accent'
                              : 'hover:bg-white/5'
                          }`}
                          style={
                            !connection?.isFollowing ? { borderColor: 'var(--border-subtle)' } : undefined
                          }
                        >
                          {connection?.isFollowing ? (
                            <>
                              <UserCheck className="h-3 w-3" />
                              Seguindo
                            </>
                          ) : (
                            <>
                              <UserPlus className="h-3 w-3" />
                              Seguir
                            </>
                          )}
                        </button>
                      )}
                      <span className="font-mono-tabular text-[11px] opacity-60">
                        {new Date(post.createdAt).toLocaleTimeString('pt-BR', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1">
                    <h3 className="text-sm font-semibold">{post.title}</h3>
                    <p className="text-sm leading-relaxed opacity-85">{post.message}</p>
                  </div>

                  <div
                    className="mt-4 flex items-center justify-between border-t pt-3"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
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
                      className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-transform active:scale-95 ${
                        post.likedByMe ? 'border-accent-glow bg-accent-soft text-accent' : 'hover:bg-white/5'
                      }`}
                      style={!post.likedByMe ? { borderColor: 'var(--border-subtle)' } : undefined}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 transition-transform duration-200 ${
                          post.likedByMe ? 'scale-110 fill-current' : ''
                        }`}
                      />
                      Incentivar · <span className="font-mono-tabular">{post.likesCount}</span>
                    </button>
                  </div>
                </article>
              );
            })}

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

          {/* Right Column: Leaderboard + Quick Shared Streak Preview */}
          <div className="min-w-0 space-y-6 xl:col-span-5">
            <section className="surface-card rounded-3xl p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-accent" />
                  <h2 className="font-display text-lg font-semibold">Ranking de Consistência</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSection('friends')}
                  className="text-xs font-semibold text-accent hover:underline"
                >
                  Ver Amigos →
                </button>
              </div>

              <div className="mt-4 space-y-2.5">
                {leaderboard.length === 0 && (
                  <p className="rounded-2xl border p-4 text-center text-xs opacity-75" style={{ borderColor: 'var(--border-subtle)' }}>
                    Nenhum praticante no ranking ainda. Complete rotinas para registrar XP real!
                  </p>
                )}
                {leaderboard.map((entry, idx) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => openProfile(entry.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-left transition hover:bg-white/5 ${
                      entry.id === currentUser.id ? 'border-accent-glow bg-accent-soft' : ''
                    }`}
                    style={
                      entry.id !== currentUser.id ? { borderColor: 'var(--border-subtle)' } : undefined
                    }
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
          </div>
        </div>
      )}

      {/* SECTION 2: AMIGOS & OFENSIVAS JUNTOS (SHARED STREAKS WITH DUAL AVATARS) */}
      {section === 'friends' && (
        <div className="space-y-6">
          {/* Fase 2: Pacto Matinal 1v1 & Ofensiva em Dupla Real */}
          {onCreatePact && onJoinPact && onNudgePact && onClaimPactMilestone && (
            <FriendStreakPanel
              currentUser={currentUser}
              pacts={morningPacts}
              onCreatePact={onCreatePact}
              onJoinPact={onJoinPact}
              onNudgePact={onNudgePact}
              onClaimPactMilestone={onClaimPactMilestone}
              onEndPact={onEndPact}
            />
          )}

          {/* Active Streak Buddies Showcase */}
          <section className="surface-card space-y-4 rounded-3xl p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono-tabular text-[11px] font-semibold text-accent uppercase">
                  Parceiros de Ofensiva · Duplas em Vitória
                </p>
                <h2 className="font-display text-lg font-semibold sm:text-xl">
                  Ofensivas Juntos ({activeStreakBuddies.length})
                </h2>
                <p className="text-xs opacity-75">
                  Cada amizade exibe seu avatar lado a lado com o do parceiro e soma a chama de consistência da dupla.
                </p>
              </div>
            </div>

            {activeStreakBuddies.length === 0 ? (
              <div
                className="rounded-2xl border p-6 text-center text-xs opacity-75"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                Você ainda não segue nenhum parceiro de ofensiva. Clique em <strong>Seguir</strong> nos praticantes abaixo para formar sua primeira dupla!
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {activeStreakBuddies.map((buddy) => (
                  <div
                    key={buddy.userId}
                    className="flex flex-col justify-between gap-3 rounded-2xl border p-4"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    {/* Dual Avatar Display */}
                    <div className="surface-elevated flex items-center justify-around rounded-2xl px-3 py-3">
                      <div className="flex flex-col items-center">
                        <Avatar2D3D config={currentUser.avatar} size="sm" pose="victory" />
                        <span className="mt-1 max-w-[84px] truncate text-[11px] font-semibold">
                          Você ({currentUser.streak}d)
                        </span>
                      </div>

                      <div className="flex flex-col items-center px-2 text-center">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-accent">
                          <Flame className="flame-flicker h-5 w-5" />
                        </span>
                        <span className="mt-1 font-mono-tabular text-xs font-bold text-accent">
                          {buddy.combinedStreak}d juntos
                        </span>
                        <span className="font-mono-tabular text-[10px] opacity-65">
                          Sincronia: {buddy.sharedStreak}d
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => openProfile(buddy.userId)}
                        className="flex flex-col items-center transition hover:opacity-85"
                      >
                        <Avatar2D3D config={buddy.avatar} size="sm" pose="victory" />
                        <span className="mt-1 max-w-[84px] truncate text-[11px] font-semibold">
                          {buddy.fullName.split(' ')[0]} ({buddy.streak}d)
                        </span>
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openProfile(buddy.userId)}
                            className="truncate text-sm font-semibold hover:text-accent"
                          >
                            {buddy.fullName}
                          </button>
                          {buddy.isMutualFriend && (
                            <span className="rounded-md bg-accent-soft px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-accent">
                              Mútuo
                            </span>
                          )}
                        </div>
                        <p className="font-mono-tabular text-[11px] opacity-65">
                          @{buddy.username} · Nível {buddy.level}
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={busyActionId === `follow-${buddy.userId}`}
                        onClick={() => handleFollowClick(buddy.userId)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          buddy.isFollowing
                            ? 'border-accent-glow bg-accent-soft text-accent'
                            : 'accent-glow-btn border-transparent'
                        }`}
                      >
                        {buddy.isFollowing ? 'Seguindo' : 'Seguir de volta'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Find Friends via Device Contacts / vCard & Exact E-mail */}
          <section className="surface-card space-y-4 rounded-3xl p-4 sm:p-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div>
                <p className="font-mono-tabular text-[11px] font-semibold text-accent uppercase">
                  Contatos & E-mail · Privacidade Protegida
                </p>
                <h2 className="font-display text-lg font-semibold">
                  Encontrar Amigos por Contatos ou E-mail
                </h2>
                <p className="text-xs opacity-75">
                  Importe sua agenda (Android nativo ou arquivo .vcf/.csv no iPhone e Desktop) ou busque diretamente pelo e-mail de quem já participa.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {supportsNativeContactPicker && (
                  <button
                    type="button"
                    disabled={matchingContacts}
                    onClick={() => void handleNativeContactsPick()}
                    className="accent-glow-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:opacity-60"
                  >
                    <Contact className="h-3.5 w-3.5" />
                    Agenda do Celular
                  </button>
                )}
                <button
                  type="button"
                  disabled={matchingContacts}
                  onClick={() => contactFileRef.current?.click()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition hover:border-[var(--accent)] hover:bg-white/5 disabled:opacity-60"
                  style={{ borderColor: 'var(--border-strong)' }}
                >
                  <Upload className="h-3.5 w-3.5 text-accent" />
                  Importar (.vcf / .csv)
                </button>
                <input
                  ref={contactFileRef}
                  type="file"
                  accept=".vcf,.vcard,.csv,text/vcard,text/x-vcard,text/csv"
                  onChange={handleContactFileChange}
                  className="sr-only"
                />
              </div>
            </div>

            <form onSubmit={handleEmailSearchSubmit} className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 opacity-50" />
                <input
                  type="text"
                  value={contactEmailInput}
                  onChange={(e) => setContactEmailInput(e.target.value)}
                  placeholder="Digite ou cole e-mail(s) separados por vírgula (ex.: amigo@gmail.com)"
                  className="min-h-[42px] w-full rounded-xl border bg-transparent py-2 pr-3 pl-9 text-xs outline-none focus:border-[var(--accent)] sm:text-sm"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
              <button
                type="submit"
                disabled={matchingContacts || !contactEmailInput.trim()}
                className="accent-glow-btn inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition disabled:opacity-55"
              >
                <Search className="h-3.5 w-3.5" />
                {matchingContacts ? 'Buscando...' : 'Buscar por E-mail'}
              </button>
            </form>

            {contactError && (
              <p className="rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                {contactError}
              </p>
            )}
            {contactNotice && (
              <p className="flex items-center justify-between gap-2 text-xs font-medium text-accent">
                <span>{contactNotice}</span>
                {contactResult && (
                  <button
                    type="button"
                    onClick={() => {
                      setContactResult(null);
                      setContactNotice(null);
                    }}
                    className="underline opacity-80 hover:opacity-100"
                  >
                    Limpar resultados
                  </button>
                )}
              </p>
            )}

            {contactResult && (
              <div className="space-y-4 border-t pt-4" style={{ borderColor: 'var(--border-subtle)' }}>
                {contactResult.matches.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="font-mono-tabular text-[11px] font-semibold text-accent uppercase">
                      Encontrados no Ruptura ({contactResult.matches.length})
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {contactResult.matches.map((person) => {
                        const liveConn = socialConnections.find((c) => c.userId === person.userId);
                        const isFollowingNow = liveConn?.isFollowing ?? person.isFollowing;
                        return (
                          <div
                            key={person.userId}
                            className="flex items-center justify-between gap-3 rounded-2xl border p-3.5"
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            <button
                              type="button"
                              onClick={() => openProfile(person.userId)}
                              className="flex min-w-0 items-center gap-3 text-left transition hover:opacity-85"
                            >
                              <Avatar2D3D config={person.avatar} size="xs" />
                              <div className="min-w-0">
                                <p className="truncate text-xs font-semibold sm:text-sm">
                                  {person.fullName}
                                </p>
                                {person.contactName && person.contactName !== person.fullName && (
                                  <p className="truncate text-[10px] opacity-70">
                                    Contato: {person.contactName}
                                  </p>
                                )}
                                <p className="font-mono-tabular truncate text-[11px] opacity-65">
                                  @{person.username} · Nível {person.level}
                                </p>
                                <p className="font-mono-tabular text-[11px] text-accent">
                                  <Flame className="mr-0.5 inline h-3 w-3" />
                                  {person.streak}d ofensiva · {person.xp} XP
                                </p>
                              </div>
                            </button>

                            <button
                              type="button"
                              disabled={busyActionId === `follow-${person.userId}`}
                              onClick={() => handleFollowClick(person.userId)}
                              className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                                isFollowingNow
                                  ? 'border-accent-glow bg-accent-soft text-accent'
                                  : 'accent-glow-btn border-transparent'
                              }`}
                            >
                              {isFollowingNow ? 'Seguindo' : 'Seguir'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {contactResult.unmatchedContacts.length > 0 && (
                  <div className="space-y-2">
                    <p className="font-mono-tabular text-[11px] font-semibold uppercase opacity-70">
                      Convidar contatos que ainda não participam ({contactResult.unmatchedContacts.length})
                    </p>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {contactResult.unmatchedContacts.slice(0, 9).map((c) => (
                        <div
                          key={c.email}
                          className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <div className="min-w-0">
                            {c.name && <p className="truncate font-semibold">{c.name}</p>}
                            <p className="truncate font-mono-tabular text-[11px] opacity-65">
                              {c.email}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleInviteContact(c)}
                            className="shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold text-accent transition hover:bg-white/5"
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            Convidar
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Directory of All Practitioners to Follow */}
          <section className="surface-card space-y-4 rounded-3xl p-4 sm:p-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-display text-lg font-semibold">Descobrir Praticantes</h2>
                <p className="text-xs opacity-75">
                  Siga outros membros da comunidade para acompanhar conquistas e somar ofensivas.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 opacity-50" />
                <input
                  type="search"
                  value={friendQuery}
                  onChange={(e) => setFriendQuery(e.target.value)}
                  placeholder="Buscar por nome ou @usuario..."
                  className="w-full rounded-xl border bg-transparent py-2 pr-3 pl-9 text-xs outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredConnections.length === 0 && (
                <div
                  className="col-span-full rounded-2xl border p-5 text-center text-xs opacity-75"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  {friendQuery.trim()
                    ? 'Nenhum praticante encontrado com esse nome ou @usuário.'
                    : 'Ainda não há outros praticantes cadastrados visíveis aqui. Convide amigos pelos seus contatos ou e-mail acima!'}
                </div>
              )}
              {filteredConnections.map((person) => (
                <div
                  key={person.userId}
                  className="flex items-center justify-between gap-3 rounded-2xl border p-3.5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <button
                    type="button"
                    onClick={() => openProfile(person.userId)}
                    className="flex min-w-0 items-center gap-3 text-left transition hover:opacity-85"
                  >
                    <Avatar2D3D config={person.avatar} size="xs" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold sm:text-sm">{person.fullName}</p>
                      <p className="font-mono-tabular truncate text-[11px] opacity-65">
                        @{person.username} · Nível {person.level}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-accent">
                        <Flame className="mr-0.5 inline h-3 w-3" />
                        {person.streak}d ofensiva · {person.xp} XP
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={busyActionId === `follow-${person.userId}`}
                    onClick={() => handleFollowClick(person.userId)}
                    className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      person.isFollowing
                        ? 'border-accent-glow bg-accent-soft text-accent'
                        : 'accent-glow-btn border-transparent'
                    }`}
                  >
                    {person.isFollowing ? 'Seguindo' : 'Seguir'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* SECTION 3: DESAFIOS & METAS COLETIVAS ENTRE USUÁRIOS */}
      {section === 'challenges' && (
        <div className="space-y-6">
          {/* Pacto Matinal 1v1 (Parceiro de Manhã) + Metas de Ritmo da Semana */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="surface-card relative overflow-hidden rounded-3xl border border-amber-400/40 bg-gradient-to-br from-amber-500/12 via-transparent to-rose-500/10 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/45 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-amber-300 uppercase">
                    🤝 Pacto Matinal 1v1
                  </span>
                  <h3 className="font-display mt-2 text-base font-extrabold sm:text-lg">
                    Convidar Parceiro de Manhã
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed opacity-80">
                    Crie um desafio de 7 dias em dupla e acompanhem juntos cada manhã concluída no Protocolo de Ativação.
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={savingChallenge}
                onClick={async () => {
                  if (savingChallenge) return;
                  setSavingChallenge(true);
                  try {
                    const targetDate = new Date();
                    targetDate.setDate(targetDate.getDate() + 7);
                    const firstName = currentUser.fullName.split(' ')[0] || 'Amigo';
                    const pactTitle = `Pacto Matinal 1v1 · ${firstName} & Parceiro`;
                    await onCreateChallenge?.({
                      title: pactTitle,
                      challengeType: 'morning_pact_1v1',
                      lifeArea: 'MENTALIDADE',
                      targetValue: 7,
                      metricLabel: 'manhãs sem soneca',
                      targetDate: getLocalIsoDate(targetDate),
                      description:
                        'Pacto 1v1 de 7 dias para vencer o despertador sem soneca e concluir o Protocolo de Ativação todos os dias.',
                    });
                    const appOrigin =
                      typeof window !== 'undefined' && /^https?:\/\//i.test(window.location.origin) && !window.location.origin.includes('localhost')
                        ? window.location.origin
                        : 'https://ruptura-app.onrender.com';
                    const inviteText = `🌅 ${firstName} te convidou para o desafio "${pactTitle}" no Ruptura! Entre na aba Comunidade → Desafios para participar: ${appOrigin}`;
                    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
                      await navigator.share({ title: pactTitle, text: inviteText }).catch(() => {});
                    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
                      await navigator.clipboard.writeText(inviteText).catch(() => {});
                    }
                  } catch {
                    // Erro já tratado pelo handler pai ou mantido sem unhandledRejection
                  } finally {
                    setSavingChallenge(false);
                  }
                }}
                className="accent-glow-btn mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-extrabold transition active:scale-[0.98] disabled:opacity-60"
              >
                <Users className="h-4 w-4" />
                <span>{savingChallenge ? 'Criando pacto...' : 'Criar Desafio 1v1 e Convidar'}</span>
              </button>
            </div>

            <div className="surface-card rounded-3xl border p-5" style={{ borderColor: 'var(--border-strong)' }}>
              <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-sky-300 uppercase">
                ⚡ Ritmo da Semana
              </span>
              <p className="mt-1.5 text-[11px] opacity-70">
                Acompanhe seus marcos de consistência (Gold creditado automaticamente ao concluir tarefas, rotina completa e calendário de ofensiva).
              </p>
              <div className="mt-3 space-y-2.5">
                {[
                  {
                    label: '3 dias de ofensiva ativa',
                    progress: Math.min(3, currentUser.streak),
                    target: 3,
                    statusLabel: currentUser.streak >= 3 ? 'Concluído ✓' : 'Em andamento',
                  },
                  {
                    label: '5 dias de ofensiva consistente',
                    progress: Math.min(5, currentUser.streak),
                    target: 5,
                    statusLabel: currentUser.streak >= 5 ? 'Concluído ✓' : 'Em andamento',
                  },
                  {
                    label: 'Participar de 1 desafio ou pacto',
                    progress: Math.min(1, challenges.filter((c) => c.joinedByMe).length),
                    target: 1,
                    statusLabel: challenges.some((c) => c.joinedByMe) ? 'Ativo ✓' : 'Pendente',
                  },
                ].map((m) => {
                  const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
                  return (
                    <div key={m.label} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold">{m.label}</span>
                        <span className="font-mono-tabular text-[11px] font-bold text-amber-400">
                          {m.progress}/{m.target} · {m.statusLabel}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold sm:text-xl">
                Desafios &amp; Metas de Ápice em Equipe
              </h2>
              <p className="text-xs opacity-75 sm:text-sm">
                Crie metas conjuntas com amigos ou entre em desafios coletivos. Cada participante contribui para a barra da equipe!
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreateChallengeOpen(true)}
              className="accent-glow-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              Criar Meta Coletiva / Desafio
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {challenges.length === 0 && (
              <div className="surface-card rounded-3xl p-6 text-center text-xs opacity-75 lg:col-span-2">
                Nenhum desafio ou meta coletiva ativa no momento. Clique em <strong>Criar Meta Coletiva / Desafio</strong> para iniciar!
              </div>
            )}
            {challenges.map((ch) => (
              <div
                key={ch.id}
                className="surface-card flex flex-col justify-between space-y-4 rounded-3xl p-5 sm:p-6"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono-tabular text-[11px] font-semibold text-accent uppercase">
                          {CHALLENGE_TYPE_LABELS[ch.challengeType] || 'Meta Coletiva'} ·{' '}
                          {LIFE_AREA_LABELS[ch.lifeArea] || ch.lifeArea}
                        </span>
                        {ch.groupName && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold">
                            <Users className="h-3 w-3 text-accent" />
                            {ch.groupName}
                          </span>
                        )}
                      </div>
                      <h3 className="font-display mt-0.5 text-base font-semibold sm:text-lg">
                        {ch.title}
                      </h3>
                    </div>
                    <span className="font-mono-tabular shrink-0 rounded-xl bg-accent-soft px-2.5 py-1 text-xs font-bold text-accent">
                      <Flame className="mr-1 inline h-3.5 w-3.5" />
                      {ch.collectiveStreak}d equipe
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed opacity-80 sm:text-sm">{ch.description}</p>

                  {/* Collective Progress Bar */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium opacity-80">
                        Progresso Coletivo ({ch.participantCount} participante
                        {ch.participantCount === 1 ? '' : 's'})
                      </span>
                      <span className="font-mono-tabular font-semibold text-accent">
                        {ch.totalProgress} / {ch.targetValue} {ch.metricLabel} ({ch.progressPct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${ch.progressPct}%`, backgroundColor: 'var(--accent)' }}
                      />
                    </div>
                  </div>

                  {/* Participants Avatars Showcase */}
                  <div className="space-y-2 pt-2">
                    <p className="font-mono-tabular text-[11px] font-semibold uppercase opacity-70">
                      Esquadrão Participante (Avatares & Contribuição)
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {ch.participants.map((part) => (
                        <button
                          key={part.userId}
                          type="button"
                          onClick={() => openProfile(part.userId)}
                          className="flex items-center gap-2 rounded-2xl border px-2.5 py-1.5 text-left transition hover:border-[var(--accent)] hover:bg-white/5"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <Avatar2D3D config={part.avatar} size="xs" />
                          <div>
                            <p className="max-w-[100px] truncate text-xs font-semibold">
                              {part.fullName.split(' ')[0]}
                            </p>
                            <p className="font-mono-tabular text-[10px] text-accent">
                              +{part.contributionValue} · {part.streak}d 🔥
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Action Footer */}
                <div
                  className="flex flex-wrap items-center justify-between gap-2 border-t pt-3.5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <button
                    type="button"
                    disabled={busyActionId === `ch-join-${ch.id}`}
                    onClick={async () => {
                      if (!onToggleChallengeJoin) return;
                      setBusyActionId(`ch-join-${ch.id}`);
                      try {
                        await onToggleChallengeJoin(ch.id);
                      } finally {
                        setBusyActionId(null);
                      }
                    }}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                      ch.joinedByMe ? 'border hover:bg-white/5' : 'accent-glow-btn'
                    }`}
                    style={ch.joinedByMe ? { borderColor: 'var(--border-strong)' } : undefined}
                  >
                    {ch.joinedByMe ? 'Participando ✓ (Sair)' : 'Participar da Meta'}
                  </button>

                  {ch.joinedByMe && onContributeChallenge && (
                    <div className="flex items-center gap-1.5">
                      {[1, 5, 10].map((step) => (
                        <button
                          key={step}
                          type="button"
                          disabled={busyActionId === `ch-prog-${ch.id}-${step}`}
                          onClick={async () => {
                            setBusyActionId(`ch-prog-${ch.id}-${step}`);
                            try {
                              await onContributeChallenge(ch.id, step);
                            } finally {
                              setBusyActionId(null);
                            }
                          }}
                          className="rounded-xl border border-accent-glow bg-accent-soft px-2.5 py-1.5 font-mono-tabular text-xs font-semibold text-accent transition hover:scale-105"
                        >
                          +{step}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 4: GRUPOS MATINAIS ABERTOS E PRIVADOS COM QUADROS E REGISTROS REAIS */}
      {section === 'groups' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold sm:text-xl">
                Grupos Abertos & Privados de Evolução
              </h2>
              <p className="text-xs opacity-75 sm:text-sm">
                Participe dos grupos abertos do jogo ou crie o seu próprio grupo aberto/privado para cumprir metas, desafios e registrar check-ins reais no quadro da tribo!
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreateGroupOpen(true)}
              className="accent-glow-btn inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold sm:text-sm"
            >
              <Plus className="h-4 w-4" />
              Criar Novo Grupo
            </button>
          </div>

          {/* Join Private Group by Invite Code */}
          {onJoinGroupByCode && (
            <form
              onSubmit={handleJoinByCodeSubmit}
              className="surface-card flex flex-col gap-3 rounded-3xl p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
            >
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                  <KeyRound className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="text-sm font-semibold">Entrar em Grupo Privado por Convite</h3>
                  <p className="text-xs opacity-75">
                    Recebeu um código de acesso? Cole abaixo para desbloquear o grupo privado e o quadro completo da equipe.
                  </p>
                </div>
              </div>

              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={inviteCodeInput}
                  onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
                  placeholder="Código (ex.: K7M9P2WX)"
                  maxLength={16}
                  className="font-mono-tabular w-full rounded-xl border bg-transparent px-3.5 py-2 text-xs uppercase outline-none focus:border-[var(--accent)] sm:w-48"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
                <button
                  type="submit"
                  disabled={joiningByCode || inviteCodeInput.trim().length < 4}
                  className="accent-glow-btn shrink-0 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
                >
                  {joiningByCode ? 'Validando...' : 'Desbloquear Grupo'}
                </button>
              </div>
            </form>
          )}

          {inviteJoinError && (
            <p className="rounded-2xl border border-red-400/40 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
              {inviteJoinError}
            </p>
          )}
          {inviteJoinNotice && (
            <p className="rounded-2xl border border-accent-glow bg-accent-soft px-4 py-2.5 text-xs font-medium text-accent">
              {inviteJoinNotice}
            </p>
          )}

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {groups.length === 0 && (
              <div className="surface-card rounded-3xl p-6 text-center text-xs opacity-75 lg:col-span-2">
                Nenhum grupo visível no momento. Crie um grupo aberto ou privado para começar!
              </div>
            )}
            {groups.map((grp) => {
              const isPrivate = grp.visibility === 'private';
              return (
                <div
                  key={grp.id}
                  className="surface-card flex flex-col justify-between space-y-4 rounded-3xl p-5 sm:p-6"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                              isPrivate
                                ? 'border border-amber-400/40 bg-amber-500/15 text-amber-300'
                                : 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                            }`}
                          >
                            {isPrivate ? (
                              <>
                                <Lock className="h-3 w-3" />
                                Privado · Convite
                              </>
                            ) : (
                              <>
                                <Globe className="h-3 w-3" />
                                Aberto no Jogo
                              </>
                            )}
                          </span>
                          <span className="font-mono-tabular text-[11px] font-semibold text-accent uppercase">
                            Foco: {LIFE_AREA_LABELS[grp.focusArea as LifeArea] || grp.focusArea} · Janela{' '}
                            {grp.wakeUpWindow}
                          </span>
                        </div>
                        <h3 className="font-display text-base font-semibold sm:text-lg">
                          {grp.name}
                        </h3>
                      </div>

                      <span className="font-mono-tabular shrink-0 rounded-xl bg-accent-soft px-2.5 py-1 text-xs font-bold text-accent">
                        <Flame className="mr-1 inline h-3.5 w-3.5" />
                        {grp.collectiveStreak ?? 0}d tribo
                      </span>
                    </div>

                    <p className="text-xs leading-relaxed opacity-80 sm:text-sm">{grp.description}</p>

                    {isPrivate && grp.joinedByMe && grp.inviteCode && (
                      <div
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-xs"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <span className="opacity-80">
                          Código de convite:{' '}
                          <strong className="font-mono-tabular text-accent">{grp.inviteCode}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyInviteCode(grp.id, grp.inviteCode!)}
                          className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition hover:bg-white/5"
                          style={{ borderColor: 'var(--border-strong)' }}
                        >
                          {copiedCodeGroupId === grp.id ? (
                            <>
                              <Check className="h-3 w-3 text-accent" />
                              Copiado
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              Copiar código
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {/* Group Members Avatars Showcase */}
                    <div className="space-y-2 pt-1">
                      <p className="font-mono-tabular text-[11px] font-semibold uppercase opacity-70">
                        Integrantes Reais ({grp.memberCount})
                      </p>
                      {grp.membersPreview.length === 0 ? (
                        <p className="text-xs opacity-60">
                          Nenhum integrante ainda — seja o primeiro a entrar e registrar seu progresso no quadro!
                        </p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          {grp.membersPreview.map((member) => (
                            <button
                              key={member.id}
                              type="button"
                              onClick={() => openProfile(member.id)}
                              className="flex items-center gap-2 rounded-2xl border px-2.5 py-1.5 text-left transition hover:border-[var(--accent)] hover:bg-white/5"
                              style={{ borderColor: 'var(--border-subtle)' }}
                            >
                              <Avatar2D3D config={member.avatar} size="xs" />
                              <div>
                                <p className="max-w-[105px] truncate text-xs font-semibold">
                                  {member.fullName.split(' ')[0]}
                                </p>
                                <p className="font-mono-tabular text-[10px] text-accent">
                                  <Flame className="mr-0.5 inline h-2.5 w-2.5" />
                                  {member.streak}d
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div
                    className="flex flex-wrap items-center justify-between gap-2 border-t pt-3.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedGroupBoardId(grp.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition hover:border-[var(--accent)] hover:bg-white/5"
                      style={{ borderColor: 'var(--border-strong)' }}
                    >
                      <MessageSquare className="h-3.5 w-3.5 text-accent" />
                      Abrir Sala & Quadro
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleGroupJoin(grp.id)}
                      className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                        grp.joinedByMe ? 'border hover:bg-white/5' : 'accent-glow-btn'
                      }`}
                      style={grp.joinedByMe ? { borderColor: 'var(--border-strong)' } : undefined}
                    >
                      {grp.joinedByMe ? 'Participando ✓ (Sair)' : 'Entrar no Grupo'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODAL: CREATE CUSTOM ACCOUNTABILITY GROUP */}
      {createGroupOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Criar novo grupo de responsabilização"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-md sm:items-center sm:p-4"
        >
          <div className="surface-elevated mobile-sheet-pad relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-5 sm:rounded-3xl sm:p-7">
            <button
              type="button"
              onClick={() => setCreateGroupOpen(false)}
              aria-label="Fechar modal de grupo"
              className="absolute top-5 right-5 rounded-xl border p-2 opacity-75 hover:opacity-100"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <X className="h-5 w-5" />
            </button>

            <h2 className="font-display text-xl font-semibold">Criar Grupo Matinal</h2>
            <p className="mt-1 text-xs opacity-75">
              Monte uma tribo com seus amigos. Cada membro aparece com seu próprio avatar e soma na ofensiva do grupo.
            </p>

            <form onSubmit={handleCreateGroupSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="grp-name" className="mb-1 block text-xs font-medium opacity-80">
                  Nome do Grupo
                </label>
                <input
                  id="grp-name"
                  type="text"
                  required
                  minLength={3}
                  value={grpName}
                  onChange={(e) => setGrpName(e.target.value)}
                  placeholder="Ex.: Guardiões das 05:30 · Alta Performance"
                  className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="grp-area" className="mb-1 block text-xs font-medium opacity-80">
                    Área de foco
                  </label>
                  <select
                    id="grp-area"
                    value={grpArea}
                    onChange={(e) => setGrpArea(e.target.value as LifeArea)}
                    className="w-full rounded-xl border bg-[var(--bg-elevated)] px-3 py-2.5 text-sm outline-none"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    {Object.entries(LIFE_AREA_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="grp-window" className="mb-1 block text-xs font-medium opacity-80">
                    Janela de despertar
                  </label>
                  <input
                    id="grp-window"
                    type="text"
                    value={grpWindow}
                    onChange={(e) => setGrpWindow(e.target.value)}
                    placeholder="Ex.: 05:00 - 06:30"
                    className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none"
                    style={{ borderColor: 'var(--border-strong)' }}
                  />
                </div>
              </div>

              <div>
                <p className="mb-1.5 text-xs font-medium opacity-80">Visibilidade do Grupo</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setGrpVisibility('open')}
                    className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition ${
                      grpVisibility === 'open' ? 'border-accent-glow bg-accent-soft' : 'hover:bg-white/5'
                    }`}
                    style={grpVisibility !== 'open' ? { borderColor: 'var(--border-subtle)' } : undefined}
                  >
                    <Globe className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <div>
                      <p className="text-xs font-semibold">Grupo Aberto</p>
                      <p className="text-[11px] opacity-75">
                        Visível para toda a comunidade entrar e colaborar.
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setGrpVisibility('private')}
                    className={`flex items-start gap-2.5 rounded-2xl border p-3 text-left transition ${
                      grpVisibility === 'private' ? 'border-accent-glow bg-accent-soft' : 'hover:bg-white/5'
                    }`}
                    style={grpVisibility !== 'private' ? { borderColor: 'var(--border-subtle)' } : undefined}
                  >
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    <div>
                      <p className="text-xs font-semibold">Grupo Privado</p>
                      <p className="text-[11px] opacity-75">
                        Gera código exclusivo; só quem tiver o convite acessa.
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="grp-desc" className="mb-1 block text-xs font-medium opacity-80">
                  Propósito e compromisso do grupo
                </label>
                <textarea
                  id="grp-desc"
                  rows={3}
                  value={grpDesc}
                  onChange={(e) => setGrpDesc(e.target.value)}
                  placeholder="Descreva o objetivo conjunto dos membros deste grupo..."
                  className="w-full rounded-xl border bg-transparent p-3 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>

              <button
                type="submit"
                disabled={savingGroup}
                className="accent-glow-btn flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold"
              >
                <Users className="h-4 w-4" />
                {savingGroup ? 'Criando grupo...' : 'Criar Grupo e Entrar'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE SHARED CHALLENGE / COLLECTIVE GOAL */}
      {createChallengeOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Criar meta coletiva ou desafio"
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/75 p-0 backdrop-blur-md sm:items-center sm:p-4"
        >
          <div className="surface-elevated mobile-sheet-pad relative max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-5 sm:rounded-3xl sm:p-7">
            <button
              type="button"
              onClick={() => setCreateChallengeOpen(false)}
              aria-label="Fechar modal de desafio"
              className="absolute top-5 right-5 rounded-xl border p-2 opacity-75 hover:opacity-100"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <X className="h-5 w-5" />
            </button>

            <h2 className="font-display text-xl font-semibold">Criar Meta Coletiva / Desafio</h2>
            <p className="mt-1 text-xs opacity-75">
              Defina um alvo compartilhado para alcançar junto com outros usuários da comunidade.
            </p>

            <form onSubmit={handleCreateChallengeSubmit} className="mt-4 space-y-4">
              <div>
                <label htmlFor="ch-title" className="mb-1 block text-xs font-medium opacity-80">
                  Título do Desafio ou Meta Conjunta
                </label>
                <input
                  id="ch-title"
                  type="text"
                  required
                  minLength={3}
                  value={chTitle}
                  onChange={(e) => setChTitle(e.target.value)}
                  placeholder="Ex.: 100 Rituais Matinais em Equipe"
                  className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="ch-type" className="mb-1 block text-xs font-medium opacity-80">
                    Modalidade
                  </label>
                  <select
                    id="ch-type"
                    value={chType}
                    onChange={(e) => setChType(e.target.value)}
                    className="w-full rounded-xl border bg-[var(--bg-elevated)] px-3 py-2.5 text-sm outline-none"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    {Object.entries(CHALLENGE_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ch-area" className="mb-1 block text-xs font-medium opacity-80">
                    Área da vida
                  </label>
                  <select
                    id="ch-area"
                    value={chArea}
                    onChange={(e) => setChArea(e.target.value as LifeArea)}
                    className="w-full rounded-xl border bg-[var(--bg-elevated)] px-3 py-2.5 text-sm outline-none"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    {Object.entries(LIFE_AREA_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="ch-target" className="mb-1 block text-xs font-medium opacity-80">
                    Alvo total
                  </label>
                  <input
                    id="ch-target"
                    type="number"
                    min={1}
                    max={100000}
                    value={chTarget}
                    onChange={(e) => setChTarget(Number(e.target.value))}
                    className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
                    style={{ borderColor: 'var(--border-strong)' }}
                  />
                </div>
                <div>
                  <label htmlFor="ch-metric" className="mb-1 block text-xs font-medium opacity-80">
                    Unidade
                  </label>
                  <input
                    id="ch-metric"
                    type="text"
                    value={chMetric}
                    onChange={(e) => setChMetric(e.target.value)}
                    placeholder="dias, páginas, min..."
                    className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
                    style={{ borderColor: 'var(--border-strong)' }}
                  />
                </div>
                <div>
                  <label htmlFor="ch-date" className="mb-1 block text-xs font-medium opacity-80">
                    Prazo final
                  </label>
                  <input
                    id="ch-date"
                    type="date"
                    value={chDate}
                    onChange={(e) => setChDate(e.target.value)}
                    className="w-full rounded-xl border bg-transparent px-3 py-2 text-sm outline-none"
                    style={{ borderColor: 'var(--border-strong)' }}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ch-desc" className="mb-1 block text-xs font-medium opacity-80">
                  Regras e motivação da meta conjunta
                </label>
                <textarea
                  id="ch-desc"
                  rows={3}
                  value={chDesc}
                  onChange={(e) => setChDesc(e.target.value)}
                  placeholder="Explique como cada participante contribui para baterem a meta juntos..."
                  className="w-full rounded-xl border bg-transparent p-3 text-sm outline-none"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>

              {myJoinedGroups.length > 0 && (
                <div>
                  <label htmlFor="ch-group" className="mb-1 block text-xs font-medium opacity-80">
                    Vincular a um Grupo (Opcional)
                  </label>
                  <select
                    id="ch-group"
                    value={chGroupId}
                    onChange={(e) => setChGroupId(e.target.value)}
                    className="w-full rounded-xl border bg-[var(--bg-elevated)] px-3 py-2.5 text-sm outline-none"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    <option value="">Desafio Aberto para Toda a Comunidade</option>
                    {myJoinedGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.visibility === 'private' ? '🔒 Privado: ' : '🌐 Aberto: '}
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="submit"
                disabled={savingChallenge}
                className="accent-glow-btn flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold"
              >
                <Target className="h-4 w-4" />
                {savingChallenge ? 'Criando desafio...' : 'Lançar Desafio Coletivo'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: GROUP REAL BOARD (MEMBERS, CHECK-INS WALL & GROUP CHALLENGES) */}
      {selectedGroupBoardId && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quadro Real do Grupo"
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-md sm:items-center sm:p-4"
        >
          <div className="surface-elevated mobile-sheet-pad relative max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-t-3xl p-5 sm:rounded-3xl sm:p-7">
            <button
              type="button"
              onClick={() => {
                setSelectedGroupBoardId(null);
                setGroupBoard(null);
                setGroupBoardError(null);
              }}
              aria-label="Fechar quadro do grupo"
              className="absolute top-5 right-5 rounded-xl border p-2 opacity-75 hover:opacity-100"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <X className="h-5 w-5" />
            </button>

            {loadingGroupBoard && !groupBoard ? (
              <div className="py-12 text-center text-sm opacity-75">
                Carregando quadro e registros reais do grupo...
              </div>
            ) : !groupBoard ? (
              <div className="py-10 text-center text-sm text-red-300">
                {groupBoardError || 'Não foi possível carregar este grupo.'}
              </div>
            ) : (
              <div className="space-y-6 pr-2">
                {/* Group Header */}
                <div className="space-y-2 pr-8">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        groupBoard.group.visibility === 'private'
                          ? 'border border-amber-400/40 bg-amber-500/15 text-amber-300'
                          : 'border border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {groupBoard.group.visibility === 'private' ? (
                        <>
                          <Lock className="h-3 w-3" />
                          Grupo Privado
                        </>
                      ) : (
                        <>
                          <Globe className="h-3 w-3" />
                          Grupo Aberto
                        </>
                      )}
                    </span>
                    <span className="font-mono-tabular text-xs font-semibold text-accent">
                      {LIFE_AREA_LABELS[groupBoard.group.focusArea as LifeArea] || groupBoard.group.focusArea} ·{' '}
                      {groupBoard.group.wakeUpWindow}
                    </span>
                    <span className="font-mono-tabular rounded-lg bg-accent-soft px-2 py-0.5 text-[11px] font-bold text-accent">
                      <Flame className="mr-0.5 inline h-3 w-3" />
                      {groupBoard.group.collectiveStreak}d ofensiva da tribo
                    </span>
                  </div>

                  <h2 className="font-display text-xl font-semibold sm:text-2xl">
                    {groupBoard.group.name}
                  </h2>
                  <p className="text-xs leading-relaxed opacity-80 sm:text-sm">
                    {groupBoard.group.description}
                  </p>

                  {groupBoard.group.visibility === 'private' && groupBoard.group.joinedByMe && groupBoard.group.inviteCode && (
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-xs"
                      style={{ borderColor: 'var(--border-strong)' }}
                    >
                      <span>
                        Convite exclusivo do grupo:{' '}
                        <strong className="font-mono-tabular text-accent">
                          {groupBoard.group.inviteCode}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyInviteCode(groupBoard.group.id, groupBoard.group.inviteCode!)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold hover:bg-white/5"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        {copiedCodeGroupId === groupBoard.group.id ? (
                          <>
                            <Check className="h-3 w-3 text-accent" />
                            Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copiar código
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {/* Members Board */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-semibold uppercase tracking-wide opacity-80">
                      Quadro Real de Membros ({groupBoard.members.length})
                    </h3>
                    {!groupBoard.group.joinedByMe && (
                      <button
                        type="button"
                        onClick={() => onToggleGroupJoin(groupBoard.group.id)}
                        className="accent-glow-btn rounded-xl px-3.5 py-1.5 text-xs font-semibold"
                      >
                        Entrar neste Grupo
                      </button>
                    )}
                  </div>

                  {groupBoard.members.length === 0 ? (
                    <p
                      className="rounded-2xl border p-4 text-xs opacity-75"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      Nenhum integrante entrou ainda. Entre no grupo para inaugurar o quadro!
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {groupBoard.members.map((m) => (
                        <button
                          key={m.userId}
                          type="button"
                          onClick={() => openProfile(m.userId)}
                          className="flex items-center justify-between gap-3 rounded-2xl border p-3 text-left transition hover:border-[var(--accent)] hover:bg-white/5"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <Avatar2D3D config={m.avatar} size="xs" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold">{m.fullName}</p>
                              <p className="font-mono-tabular truncate text-[11px] opacity-65">
                                @{m.username} · Nível {m.level} · {m.totalCompletedDays}d totais
                              </p>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="font-mono-tabular text-xs font-bold text-accent">
                              <Flame className="mr-0.5 inline h-3 w-3" />
                              {m.streak}d
                            </p>
                            <p className="font-mono-tabular text-[11px] opacity-70">{m.xp} XP</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                {/* Group Goals & Challenges */}
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-display text-sm font-semibold uppercase tracking-wide opacity-80">
                      Metas & Desafios do Grupo ({groupBoard.challenges.length})
                    </h3>
                    {groupBoard.group.joinedByMe && onCreateChallenge && (
                      <button
                        type="button"
                        onClick={() => {
                          setChGroupId(groupBoard.group.id);
                          setCreateChallengeOpen(true);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:border-[var(--accent)] hover:bg-white/5"
                        style={{ borderColor: 'var(--border-strong)' }}
                      >
                        <Plus className="h-3.5 w-3.5 text-accent" />
                        Nova Meta neste Grupo
                      </button>
                    )}
                  </div>

                  {groupBoard.challenges.length === 0 ? (
                    <p
                      className="rounded-2xl border p-4 text-xs opacity-75"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      Nenhuma meta vinculada a este grupo ainda. Crie uma meta para os integrantes acumularem progresso juntos!
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {groupBoard.challenges.map((ch) => (
                        <div
                          key={ch.id}
                          className="rounded-2xl border p-4 space-y-2.5"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <p className="font-mono-tabular text-[11px] font-semibold text-accent uppercase">
                                {CHALLENGE_TYPE_LABELS[ch.challengeType] || 'Meta Coletiva'} ·{' '}
                                {LIFE_AREA_LABELS[ch.lifeArea] || ch.lifeArea}
                              </p>
                              <h4 className="text-sm font-semibold">{ch.title}</h4>
                            </div>
                            <span className="font-mono-tabular text-xs font-semibold text-accent">
                              {ch.totalProgress} / {ch.targetValue} {ch.metricLabel} ({ch.progressPct}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{ width: `${ch.progressPct}%`, backgroundColor: 'var(--accent)' }}
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <span className="font-mono-tabular text-[11px] opacity-70">
                              {ch.participantCount} participante(s) · Sua marca: {ch.myContribution}{' '}
                              {ch.metricLabel}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {onToggleChallengeJoin && (
                                <button
                                  type="button"
                                  onClick={() => onToggleChallengeJoin(ch.id)}
                                  className="rounded-lg border px-2.5 py-1 text-[11px] font-semibold hover:bg-white/5"
                                  style={{ borderColor: 'var(--border-strong)' }}
                                >
                                  {ch.joinedByMe ? 'Sair' : 'Participar'}
                                </button>
                              )}
                              {ch.joinedByMe && onContributeChallenge && (
                                <button
                                  type="button"
                                  onClick={() => onContributeChallenge(ch.id, 1)}
                                  className="rounded-lg border border-accent-glow bg-accent-soft px-2.5 py-1 font-mono-tabular text-[11px] font-semibold text-accent"
                                >
                                  +1 {ch.metricLabel.split(' ')[0]}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Group Real Mural / Messages Wall */}
                <section className="space-y-3">
                  <h3 className="font-display text-sm font-semibold uppercase tracking-wide opacity-80">
                    Mural Real do Grupo · Registros & Apoio ({groupBoard.messages.length})
                  </h3>

                  {groupBoard.group.joinedByMe ? (
                    <form
                      onSubmit={handlePostGroupBoardMessage}
                      className="rounded-2xl border p-3.5 space-y-2.5"
                      style={{ borderColor: 'var(--border-strong)' }}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(Object.entries(GROUP_MESSAGE_TYPE_LABELS) as Array<[GroupMessageType, string]>).map(
                          ([msgType, label]) => (
                            <button
                              key={msgType}
                              type="button"
                              onClick={() => setBoardMessageType(msgType)}
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                                boardMessageType === msgType
                                  ? 'accent-glow-btn'
                                  : 'border opacity-75 hover:opacity-100'
                              }`}
                              style={
                                boardMessageType !== msgType
                                  ? { borderColor: 'var(--border-subtle)' }
                                  : undefined
                              }
                            >
                              {label}
                            </button>
                          )
                        )}
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={boardMessageText}
                          onChange={(e) => setBoardMessageText(e.target.value)}
                          placeholder="Compartilhe seu check-in real, progresso na meta ou incentivo ao grupo..."
                          maxLength={400}
                          className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-xs outline-none focus:border-[var(--accent)]"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        />
                        <button
                          type="submit"
                          disabled={postingBoardMessage || boardMessageText.trim().length < 2}
                          className="accent-glow-btn inline-flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" />
                          {postingBoardMessage ? 'Enviando...' : 'Registrar'}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p
                      className="rounded-2xl border p-3.5 text-xs opacity-75"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      Entre neste grupo para publicar check-ins e apoiar os integrantes no mural.
                    </p>
                  )}

                  {groupBoardError && <p className="text-xs text-red-400">{groupBoardError}</p>}

                  {groupBoard.messages.length === 0 ? (
                    <p
                      className="rounded-2xl border p-4 text-center text-xs opacity-75"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      Nenhum registro publicado ainda neste mural. Seja o primeiro do grupo a registrar!
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {groupBoard.messages.map((msg) => (
                        <div
                          key={msg.id}
                          className="rounded-2xl border p-3.5 space-y-1.5"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => openProfile(msg.userId)}
                              className="flex items-center gap-2 text-left hover:opacity-85"
                            >
                              <Avatar2D3D config={msg.avatar} size="xs" />
                              <div>
                                <p className="text-xs font-semibold">{msg.fullName}</p>
                                <p className="font-mono-tabular text-[10px] text-accent">
                                  @{msg.username} · {msg.streak}d ·{' '}
                                  {GROUP_MESSAGE_TYPE_LABELS[msg.messageType] || msg.messageType}
                                </p>
                              </div>
                            </button>
                            <span className="font-mono-tabular text-[10px] opacity-60">
                              {new Date(msg.createdAt).toLocaleString('pt-BR', {
                                day: '2-digit',
                                month: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed opacity-90 sm:text-sm">{msg.content}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Public Profile Modal (Bottom sheet on mobile, now with Follow & Shared Streak) */}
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
              onClick={() => {
                setLoadingProfile(false);
                setPublicProfile(null);
              }}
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
                  <div className="flex-1 space-y-2 text-center sm:text-left">
                    <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-between">
                      <p className="font-mono-tabular text-xs font-semibold text-accent uppercase">
                        Nível {publicProfile.level} · {publicProfile.levelTitle}
                      </p>
                      {publicProfile.id !== currentUser.id && onToggleFollow && (
                        <button
                          type="button"
                          disabled={busyActionId === `follow-${publicProfile.id}`}
                          onClick={() => handleFollowClick(publicProfile.id)}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition ${
                            publicProfile.isFollowedByMe
                              ? 'border-accent-glow bg-accent-soft text-accent'
                              : 'accent-glow-btn border-transparent'
                          }`}
                        >
                          {publicProfile.isFollowedByMe ? (
                            <>
                              <UserCheck className="h-3.5 w-3.5" />
                              Seguindo
                            </>
                          ) : (
                            <>
                              <UserPlus className="h-3.5 w-3.5" />
                              Seguir Praticante
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    <h2 className="font-display text-2xl font-semibold">{publicProfile.fullName}</h2>
                    <p className="font-mono-tabular text-xs opacity-65">
                      @{publicProfile.username} · {publicProfile.followersCount ?? 0} seguidor(es) ·{' '}
                      {publicProfile.followingCount ?? 0} seguindo
                    </p>
                    {(publicProfile.publicBirthday || publicProfile.publicCity) && (
                      <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5 sm:justify-start">
                        {publicProfile.publicBirthday && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            🎂 Aniversário:{' '}
                            {(() => {
                              const parts = publicProfile.publicBirthday.split('-');
                              return parts.length === 3 ? `${parts[2]}/${parts[1]}` : publicProfile.publicBirthday;
                            })()}
                          </span>
                        )}
                        {publicProfile.publicCity && (
                          <span
                            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            📍 {publicProfile.publicCity}
                          </span>
                        )}
                      </div>
                    )}
                    <p className="text-sm leading-relaxed opacity-85">{publicProfile.bio}</p>

                    <div className="grid grid-cols-3 gap-3 pt-2">
                      <div
                        className="rounded-xl border p-2.5 text-center"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <p className="font-mono-tabular text-base font-bold text-accent">
                          {publicProfile.streak}d
                        </p>
                        <p className="text-[11px] opacity-70">Ofensiva</p>
                      </div>
                      <div
                        className="rounded-xl border p-2.5 text-center"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <p className="font-mono-tabular text-base font-bold">
                          {publicProfile.totalCompletedDays}
                        </p>
                        <p className="text-[11px] opacity-70">Dias totais</p>
                      </div>
                      <div
                        className="rounded-xl border p-2.5 text-center"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <p className="font-mono-tabular text-base font-bold text-accent">
                          {publicProfile.id === currentUser.id
                            ? `${publicProfile.streak}d 🔥`
                            : `${publicProfile.sharedStreakWithMe ?? publicProfile.streak + currentUser.streak}d 🔥`}
                        </p>
                        <p className="text-[11px] opacity-70">
                          {publicProfile.id === currentUser.id ? 'Sua Ofensiva' : 'Ofensiva Juntos'}
                        </p>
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

                {publicProfile.publicLovedOnes && publicProfile.publicLovedOnes.length > 0 && (
                  <div>
                    <h3 className="font-display mb-2.5 flex items-center gap-2 text-base font-semibold">
                      <Heart className="h-4 w-4 text-rose-400" />
                      Pessoas &amp; Pets que Inspiram
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      {publicProfile.publicLovedOnes.map((lo) => (
                        <div
                          key={lo.id}
                          className="rounded-2xl border px-3.5 py-2 text-xs"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: 'var(--bg-surface)',
                          }}
                        >
                          <p className="font-semibold">
                            ❤️ {lo.nickname || lo.name}
                            {lo.nickname && lo.nickname !== lo.name ? ` (${lo.name})` : ''}
                          </p>
                          <p className="text-[11px] opacity-70 capitalize">
                            {lo.relationship}
                            {lo.birthday
                              ? ` · 🎂 ${(() => {
                                  const parts = lo.birthday.split('-');
                                  return parts.length === 3 ? `${parts[2]}/${parts[1]}` : lo.birthday;
                                })()}`
                              : ''}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {publicProfile.publicGroups && publicProfile.publicGroups.length > 0 && (
                  <div>
                    <h3 className="font-display mb-2.5 flex items-center gap-2 text-base font-semibold">
                      <Users className="h-4 w-4 text-accent" />
                      Comunidades &amp; Grupos Públicos
                    </h3>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {publicProfile.publicGroups.map((pg) => (
                        <button
                          key={pg.id}
                          type="button"
                          onClick={() => {
                            setPublicProfile(null);
                            setSelectedGroupBoardId(pg.id);
                          }}
                          className="flex items-center justify-between gap-2 rounded-2xl border p-3 text-left text-xs transition hover:border-[var(--accent)]"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: 'var(--bg-surface)',
                          }}
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold">{pg.name}</p>
                            <p className="text-[10px] opacity-65">{pg.focusArea}</p>
                          </div>
                          <span className="shrink-0 font-mono-tabular text-[11px] text-accent">
                            {pg.membersCount} membro(s)
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {publicProfile.recentPosts && publicProfile.recentPosts.length > 0 && (
                  <div>
                    <h3 className="font-display mb-2.5 flex items-center gap-2 text-base font-semibold">
                      <Sparkles className="h-4 w-4 text-accent" />
                      Conquistas Compartilhadas
                    </h3>
                    <div className="space-y-2">
                      {publicProfile.recentPosts.slice(0, 4).map((post) => (
                        <div
                          key={post.id}
                          className="rounded-2xl border p-3 text-xs"
                          style={{
                            borderColor: 'var(--border-subtle)',
                            backgroundColor: 'var(--bg-surface)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold">{post.title}</p>
                            {post.badgeLabel && (
                              <span className="rounded-full border border-accent-glow bg-accent-soft px-2 py-0.5 text-[10px] font-semibold text-accent">
                                {post.badgeLabel}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 opacity-80">{post.message}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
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
                      Nenhuma conquista pendente de compartilhamento nesta categoria em{' '}
                      {currentMonthLabel}. Complete novas etapas em <strong>Hoje</strong> ou{' '}
                      <strong>Rotina</strong> para desbloquear novas vitórias neste mês.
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
                            {item.achievedDate.split('-').reverse().slice(0, 2).join('/')} ·{' '}
                            {item.badgeLabel}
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
