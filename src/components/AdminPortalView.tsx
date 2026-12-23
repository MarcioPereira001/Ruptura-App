import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Database,
  Eye,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  RefreshCw,
  Rocket,
  Search,
  Send,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Terminal,
  Trash2,
  UserCheck,
  Users,
  Wifi,
} from 'lucide-react';
import type {
  AdminMetricsSummary,
  AdminUserFullDetail,
  AdminUserSummary,
  FeedbackStatus,
  SystemLogEntry,
  SystemLogLevel,
  UserFeedbackItem,
  ValidatedReleaseInfo,
} from '../types/miracle';
import { ApiError, adminFetch, getStoredAdminToken, setStoredAdminToken } from '../lib/api';
import { normalizeCareProfile } from '../utils/miracleRules';
import { normalizeGoldWallet } from '../utils/goldShopCatalog';
import { Avatar2D3D } from './Avatar2D3D';

interface OverviewResponse {
  metrics: AdminMetricsSummary;
  logs: SystemLogEntry[];
  users: AdminUserSummary[];
  feedbacks: UserFeedbackItem[];
}

function checkIsDesktopEnvironment(): boolean {
  if (typeof window === 'undefined') return true;
  const ua = window.navigator.userAgent || '';
  const isMobileUa =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
  if (isMobileUa) return false;
  return window.innerWidth >= 1024;
}

export const AdminPortalView: React.FC = () => {
  const [isDesktop, setIsDesktop] = useState<boolean>(() => checkIsDesktopEnvironment());
  const [adminToken, setAdminToken] = useState<string | null>(() => getStoredAdminToken());
  const [adminEmail, setAdminEmail] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  const [activeTab, setActiveTab] = useState<'telemetry' | 'users' | 'feedbacks'>('telemetry');
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters for Logs
  const [logLevelFilter, setLogLevelFilter] = useState<'TODOS' | SystemLogLevel>('TODOS');
  const [logSearch, setLogSearch] = useState('');

  // Deploy release form
  const [releaseVersion, setReleaseVersion] = useState('');
  const [releaseNotes, setReleaseNotes] = useState(
    'Nova atualização validada disponível! Clique em Atualizar Agora para carregar as novidades do deploy.'
  );
  const [validatingRelease, setValidatingRelease] = useState(false);

  // Users & 360 Inspection
  const [userSearch, setUserSearch] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [selectedUserDetail, setSelectedUserDetail] = useState<AdminUserFullDetail | null>(null);
  const [loadingUserDetail, setLoadingUserDetail] = useState(false);
  const [userDetailError, setUserDetailError] = useState<string | null>(null);
  const [userInspectorTab, setUserInspectorTab] = useState<
    'overview' | 'settings' | 'tasks' | 'goals' | 'journals' | 'logs' | 'affirmations'
  >('overview');

  // Credentials update form
  const [editFullName, setEditFullName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [savingCredentials, setSavingCredentials] = useState(false);

  // Economy & Progress adjustment form (Gold, Escudos de Gelo, XP, Ofensiva)
  const [deltaGold, setDeltaGold] = useState<string>('100');
  const [deltaFreezes, setDeltaFreezes] = useState<string>('0');
  const [deltaXp, setDeltaXp] = useState<string>('0');
  const [setStreakInput, setSetStreakInput] = useState<string>('');
  const [economyReason, setEconomyReason] = useState<string>('Bônus do Administrador');
  const [notifyEconomyUser, setNotifyEconomyUser] = useState<boolean>(true);
  const [savingEconomy, setSavingEconomy] = useState(false);

  // Direct Notification to User form
  const [directNotifTitle, setDirectNotifTitle] = useState('');
  const [directNotifBody, setDirectNotifBody] = useState('');
  const [sendingDirectNotif, setSendingDirectNotif] = useState(false);

  // Feedbacks
  const [feedbackFilter, setFeedbackFilter] = useState<'TODOS' | FeedbackStatus>('TODOS');
  const [adminNoteDrafts, setAdminNoteDrafts] = useState<Record<string, string>>({});
  const [updatingFeedbackId, setUpdatingFeedbackId] = useState<string | null>(null);

  const noticeTimerRef = useRef<number | null>(null);
  const releaseInitializedRef = useRef(false);
  const inspectRequestIdRef = useRef(0);
  const overviewInflightRef = useRef(false);
  const logFilterRef = useRef({ level: logLevelFilter, search: logSearch });
  logFilterRef.current = { level: logLevelFilter, search: logSearch };

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const showNotice = useCallback((type: 'ok' | 'err', text: string) => {
    setStatusBanner({ type, text });
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      noticeTimerRef.current = null;
      setStatusBanner((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  }, []);

  const pendingForceRef = useRef(false);
  const filterMountedRef = useRef(false);
  const adminAuthedRef = useRef(Boolean(getStoredAdminToken()));

  const fetchOverview = useCallback(
    async (silent = false, forceSync = false) => {
      if (!adminAuthedRef.current && !getStoredAdminToken()) return;
      if (overviewInflightRef.current) {
        if (forceSync) pendingForceRef.current = true;
        return;
      }
      overviewInflightRef.current = true;
      if (!silent) setLoadingOverview(true);
      try {
        const { level, search } = logFilterRef.current;
        const forceParam = forceSync ? '&force=1' : '';
        const data = await adminFetch<OverviewResponse>(
          `/api/admin/overview?level=${encodeURIComponent(level)}&search=${encodeURIComponent(search)}${forceParam}`
        );
        setOverview(data);
        if (!releaseInitializedRef.current) {
          releaseInitializedRef.current = true;
          // Mantém vazio por padrão para que o servidor gere automaticamente a nova tag do build atual do Render
          setReleaseVersion('');
        }
      } catch (err) {
        const isUnauth =
          (err instanceof ApiError && err.status === 401) ||
          (err instanceof Error && err.message.includes('não autorizado'));
        if (isUnauth) {
          adminAuthedRef.current = false;
          setStoredAdminToken(null);
          setAdminToken(null);
        } else if (!silent) {
          showNotice('err', err instanceof Error ? err.message : 'Falha ao carregar painel administrativo.');
        }
      } finally {
        overviewInflightRef.current = false;
        if (!silent) setLoadingOverview(false);
        if (pendingForceRef.current) {
          pendingForceRef.current = false;
          void fetchOverview(false, true);
        }
      }
    },
    [showNotice]
  );

  // Check HttpOnly cookie session ONCE on mount — somente em Desktop (não baixa dados sensíveis no mobile bloqueado)
  useEffect(() => {
    if (!isDesktop) return;
    adminFetch<{ authenticated: boolean; email?: string }>('/api/admin/session')
      .then((res) => {
        if (!res.authenticated) {
          adminAuthedRef.current = false;
          setStoredAdminToken(null);
          setAdminToken(null);
          return;
        }
        adminAuthedRef.current = true;
        setAdminToken((prev) => prev || 'cookie-session');
        setAdminEmail(res.email || '');
        void fetchOverview();
      })
      .catch(() => {
        adminAuthedRef.current = false;
        setStoredAdminToken(null);
        setAdminToken(null);
      });
  }, [fetchOverview, isDesktop]);

  // Debounced refresh when log filter or search changes (skip initial mount duplicate)
  useEffect(() => {
    if (!adminToken) return;
    if (!filterMountedRef.current) {
      filterMountedRef.current = true;
      return;
    }
    const debounce = window.setTimeout(() => {
      void fetchOverview(true);
    }, 320);
    return () => window.clearTimeout(debounce);
  }, [adminToken, logLevelFilter, logSearch, fetchOverview]);

  // Auto-refresh interval (15s, paused when tab is hidden or viewport < desktop)
  useEffect(() => {
    if (!isDesktop || !adminToken || !autoRefresh) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        void fetchOverview(true, false);
      }
    }, 15000);
    return () => window.clearInterval(timer);
  }, [isDesktop, adminToken, autoRefresh, fetchOverview]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      const res = await adminFetch<{ authenticated: boolean; adminToken: string; email: string }>(
        '/api/admin/login',
        {
          method: 'POST',
          body: JSON.stringify({
            email: loginEmail.trim(),
            password: loginPassword,
          }),
        }
      );
      adminAuthedRef.current = true;
      setStoredAdminToken(res.adminToken);
      setAdminToken(res.adminToken);
      setAdminEmail(res.email);
      setLoginPassword('');
      await fetchOverview();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Credenciais de administrador inválidas.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await adminFetch('/api/admin/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    adminAuthedRef.current = false;
    setStoredAdminToken(null);
    setAdminToken(null);
    setAdminEmail('');
    setOverview(null);
    setSelectedUserId(null);
    setSelectedUserDetail(null);
    setAdminNoteDrafts({});
    setReleaseVersion('');
    setLogLevelFilter('TODOS');
    setLogSearch('');
    setUserSearch('');
    setFeedbackFilter('TODOS');
    filterMountedRef.current = false;
    releaseInitializedRef.current = false;
  };

  const inspectUser = async (userId: string) => {
    const reqId = ++inspectRequestIdRef.current;
    setSelectedUserId(userId);
    setSelectedUserDetail(null);
    setUserDetailError(null);
    setLoadingUserDetail(true);
    // Reseta campos de mutação para evitar envio acidental de dados do usuário anterior ao novo usuário
    setDeltaGold('');
    setDeltaFreezes('');
    setDeltaXp('');
    setSetStreakInput('');
    setEconomyReason('');
    setDirectNotifTitle('');
    setDirectNotifBody('');
    try {
      const res = await adminFetch<{ detail: AdminUserFullDetail }>(
        `/api/admin/users/${encodeURIComponent(userId)}/full`
      );
      if (inspectRequestIdRef.current !== reqId) return;
      if (!res?.detail?.user) {
        throw new Error('Resposta incompleta ao carregar dados 360° do usuário.');
      }
      setSelectedUserDetail(res.detail);
      setEditFullName(res.detail.user.fullName);
      setEditEmail(res.detail.user.email);
      setEditPassword('');
    } catch (err) {
      if (inspectRequestIdRef.current !== reqId) return;
      const msg = err instanceof Error ? err.message : 'Erro ao inspecionar usuário.';
      setUserDetailError(msg);
      showNotice('err', msg);
    } finally {
      if (inspectRequestIdRef.current === reqId) {
        setLoadingUserDetail(false);
      }
    }
  };

  const handleSaveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserDetail) return;
    setSavingCredentials(true);
    try {
      const payload: { email?: string; password?: string; fullName?: string } = {};
      if (editFullName.trim() && editFullName.trim() !== selectedUserDetail.user.fullName) {
        payload.fullName = editFullName.trim();
      }
      if (editEmail.trim() && editEmail.trim().toLowerCase() !== selectedUserDetail.user.email.toLowerCase()) {
        payload.email = editEmail.trim();
      }
      if (editPassword.length > 0) {
        payload.password = editPassword;
      }
      if (!payload.email && !payload.password && !payload.fullName) {
        showNotice('err', 'Informe um novo e-mail, nome ou uma nova senha para alterar.');
        setSavingCredentials(false);
        return;
      }

      const res = await adminFetch<{
        ok: boolean;
        detail: AdminUserFullDetail;
        users: AdminUserSummary[];
      }>(`/api/admin/users/${encodeURIComponent(selectedUserDetail.user.id)}/credentials`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });

      showNotice(
        'ok',
        `Credenciais atualizadas com sucesso para ${res.detail.user.email} (SQLite + Supabase Auth sincronizados)!`
      );
      setEditPassword('');
      setSelectedUserDetail(res.detail);
      await fetchOverview(true);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Erro ao atualizar credenciais.');
    } finally {
      setSavingCredentials(false);
    }
  };

  const handleValidateDeploy = async (e: React.FormEvent) => {
    e.preventDefault();
    const versionPreview = releaseVersion.trim() || 'automática';
    const confirmed = window.confirm(
      `Confirmar liberação do Deploy (${versionPreview})? Isso notificará todos os usuários e ativará a tela de atualização obrigatória.`
    );
    if (!confirmed) return;
    setValidatingRelease(true);
    try {
      const res = await adminFetch<{
        release: ValidatedReleaseInfo;
        metrics: AdminMetricsSummary;
      }>('/api/admin/releases/validate', {
        method: 'POST',
        body: JSON.stringify({
          versionTag: releaseVersion.trim(),
          notes: releaseNotes.trim(),
        }),
      });
      setReleaseVersion('');
      showNotice(
        'ok',
        `Deploy ${res.release.versionTag} validado! Todos os usuários online e em segundo plano foram notificados para atualizar.`
      );
      await fetchOverview(true);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Erro ao validar deploy.');
    } finally {
      setValidatingRelease(false);
    }
  };

  const handleUpdateFeedback = async (feedback: UserFeedbackItem, newStatus: FeedbackStatus) => {
    setUpdatingFeedbackId(feedback.id);
    try {
      const notes = adminNoteDrafts[feedback.id] ?? feedback.adminNotes;
      await adminFetch(`/api/admin/feedbacks/${encodeURIComponent(feedback.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: newStatus,
          adminNotes: notes,
        }),
      });
      showNotice('ok', 'Feedback atualizado com sucesso.');
      await fetchOverview(true);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Falha ao atualizar feedback.');
    } finally {
      setUpdatingFeedbackId(null);
    }
  };

  const filteredUsers = useMemo(() => {
    const list = overview?.users || [];
    const q = userSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (u) =>
        u.fullName.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
    );
  }, [overview?.users, userSearch]);

  const filteredFeedbacks = useMemo(() => {
    const list = overview?.feedbacks || [];
    if (feedbackFilter === 'TODOS') return list;
    return list.filter((f) => f.status === feedbackFilter);
  }, [overview?.feedbacks, feedbackFilter]);

  useEffect(() => {
    const onResize = () => setIsDesktop(checkIsDesktopEnvironment());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (!isDesktop) {
    return (
      <div className="min-h-screen bg-[#050814] text-slate-100 flex items-center justify-center p-5">
        <div className="w-full max-w-md rounded-3xl border border-amber-500/30 bg-slate-900/95 p-6 text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center mx-auto text-amber-400">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
              Política de Segurança • Root Console
            </span>
            <h1 className="text-lg font-black text-white">Modo Admin Exclusivo para Desktop</h1>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed">
            O Painel Administrativo (<code className="text-amber-300">/admin</code>) é restrito exclusivamente a computadores Desktop (largura mínima de 1024px) para inspeção 360°, auditoria de logs e validação de deploys.
          </p>
          <a
            href="/"
            className="inline-flex items-center justify-center gap-2 w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black py-3 text-xs shadow-lg"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar ao Aplicativo Principal
          </a>
        </div>
      </div>
    );
  }

  if (!adminToken) {
    return (
      <div className="min-h-screen bg-[#050814] text-slate-100 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl border border-amber-500/30 bg-slate-900/90 backdrop-blur-xl p-6 sm:p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center shadow-lg shadow-amber-500/20">
              <ShieldAlert className="w-6 h-6 text-slate-950" />
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-amber-400">
                Acesso Restrito • Root Console
              </span>
              <h1 className="text-xl font-black text-white">Ruptura • Admin</h1>
            </div>
          </div>

          <p className="text-xs text-slate-400 mb-6 leading-relaxed">
            Terminal exclusivo de administração, telemetria em tempo real, validação de deploys Render e inspeção 360° de usuários.
          </p>

          {loginError && (
            <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                E-mail do Administrador
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="E-mail de administrador"
                  className="w-full rounded-xl bg-slate-950/90 border border-slate-800 pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Chave / Senha Master
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full rounded-xl bg-slate-950/90 border border-slate-800 pl-10 pr-4 py-2.5 text-sm text-white focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loginLoading}
              className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black py-3 text-sm shadow-lg shadow-amber-500/20 transition cursor-pointer disabled:opacity-50"
            >
              {loginLoading ? 'Autenticando...' : 'Entrar no Painel Admin'}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
            <a href="/" className="hover:text-slate-300 flex items-center gap-1.5">
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar ao aplicativo
            </a>
            <span>Protegido por HMAC-SHA256</span>
          </div>
        </div>
      </div>
    );
  }

  const metrics = overview?.metrics;
  const activeRelease = metrics?.validatedRelease;

  const copyTextToClipboard = async (text: string, okMsg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showNotice('ok', okMsg);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showNotice('ok', okMsg);
      } catch {
        showNotice('err', 'Não foi possível copiar automaticamente. Selecione e copie manualmente.');
      } finally {
        document.body.removeChild(ta);
      }
    }
  };

  const formatLogsForDiagnostic = (logsList: SystemLogEntry[], titleLabel: string) => {
    const header = [
      `# Diagnóstico Ruptura ADM — ${titleLabel}`,
      `Data: ${new Date().toLocaleString('pt-BR')}`,
      `Build: ${metrics?.currentBuildId || 'n/d'} | Release Ativa: ${activeRelease?.versionTag || 'nenhuma'} | Supabase: ${metrics?.supabaseConfigured ? 'ATIVO' : 'OFF'} | Online: ${metrics?.onlineClients ?? 0} | Erros: ${metrics?.errorCount ?? 0} | Memória: ${metrics?.memoryRssMb ?? 0}MB`,
      `Total de logs copiados: ${logsList.length}`,
      '---',
    ].join('\n');
    const lines = logsList.map((l) => {
      const ts = new Date(l.createdAt).toLocaleString('pt-BR');
      const route = l.method ? `[${l.method} ${l.path}]` : '';
      const status = l.statusCode > 0 ? `HTTP ${l.statusCode}` : '';
      const usr = l.userId ? `user=${l.userId}` : '';
      const metaStr = l.meta && Object.keys(l.meta).length > 0 ? ` | meta=${JSON.stringify(l.meta)}` : '';
      return `[${ts}] [${l.level}] ${route} ${status} (${l.latencyMs}ms) ${usr} — ${l.message}${metaStr}`.replace(/\s+/g, ' ').trim();
    });
    return `${header}\n${lines.join('\n')}`;
  };

  const handleApplyEconomy = async (
    override?: { deltaGold?: number; deltaStreakFreezes?: number; deltaXp?: number; reason?: string }
  ) => {
    if (!selectedUserId) return;
    setSavingEconomy(true);
    try {
      const gVal = override?.deltaGold ?? (Number(deltaGold) || 0);
      const fVal = override?.deltaStreakFreezes ?? (Number(deltaFreezes) || 0);
      const xVal = override?.deltaXp ?? (Number(deltaXp) || 0);
      const streakRaw = !override && setStreakInput.trim() !== '' ? Number(setStreakInput) : null;
      if (streakRaw !== null && (!Number.isFinite(streakRaw) || streakRaw < 0)) {
        showNotice('err', 'Informe um número válido (>= 0) para a Ofensiva.');
        return;
      }
      const streakVal = streakRaw;
      if (gVal === 0 && fVal === 0 && xVal === 0 && streakVal === null) {
        showNotice('err', 'Informe algum valor de Gold, Escudo de Gelo, XP ou Ofensiva para aplicar.');
        return;
      }
      const targetIdForReq = selectedUserId;
      const res = await adminFetch<{
        ok: boolean;
        detail: AdminUserFullDetail;
        users: AdminUserSummary[];
      }>(`/api/admin/users/${encodeURIComponent(targetIdForReq)}/economy`, {
        method: 'POST',
        body: JSON.stringify({
          deltaGold: gVal,
          deltaStreakFreezes: fVal,
          deltaXp: xVal,
          setStreak: streakVal,
          reason: (override?.reason ?? economyReason).trim() || 'Ajuste administrativo',
          notifyUser: notifyEconomyUser,
        }),
      });
      if (selectedUserId === targetIdForReq) {
        setSelectedUserDetail(res.detail);
      }
      setOverview((prev) => (prev ? { ...prev, users: res.users } : prev));
      setSetStreakInput('');
      showNotice('ok', 'Gold, escudos e progresso atualizados e sincronizados no Supabase!');
      void fetchOverview(true);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Erro ao atualizar economia do usuário.');
    } finally {
      setSavingEconomy(false);
    }
  };

  const handleSendDirectNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !directNotifTitle.trim() || !directNotifBody.trim()) return;
    setSendingDirectNotif(true);
    try {
      await adminFetch<{ ok: boolean }>(`/api/admin/users/${encodeURIComponent(selectedUserId)}/notify`, {
        method: 'POST',
        body: JSON.stringify({
          title: directNotifTitle.trim(),
          body: directNotifBody.trim(),
        }),
      });
      setDirectNotifTitle('');
      setDirectNotifBody('');
      showNotice('ok', 'Notificação enviada (Push + In-App) para o usuário!');
      void fetchOverview(true);
    } catch (err) {
      showNotice('err', err instanceof Error ? err.message : 'Erro ao enviar notificação direta.');
    } finally {
      setSendingDirectNotif(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050814] text-slate-100 pb-16">
      {/* Floating corner notification for Admin actions */}
      {statusBanner && (
        <div className="fixed top-4 right-4 z-50 max-w-sm rounded-2xl border px-4 py-3 shadow-2xl backdrop-blur-xl flex items-center gap-3 bg-slate-900/95 border-amber-500/40">
          {statusBanner.type === 'ok' ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
          )}
          <span className="text-xs font-medium text-slate-100">{statusBanner.text}</span>
        </div>
      )}

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#050814]/90 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 flex items-center justify-center text-slate-950 font-black">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-black text-white">
                  Ruptura • Admin Command Center
                </h1>
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  ROOT ATIVO
                </span>
              </div>
              <p className="text-[11px] text-slate-400">{adminEmail || 'Administrador'}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer ${
                autoRefresh
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-slate-900 border-slate-800 text-slate-400'
              }`}
              title="Atualização automática a cada 15 segundos"
            >
              <Activity className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{autoRefresh ? 'Live 15s ON' : 'Live OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => void fetchOverview(false, true)}
              disabled={loadingOverview}
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin text-amber-400' : ''}`} />
              <span className="hidden sm:inline">Atualizar</span>
            </button>

            <a
              href="/"
              className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-300"
            >
              Ver App
            </a>

            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-xs font-semibold text-rose-300 flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Top Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 xl:grid-cols-8 gap-3">
          <div className="rounded-2xl border border-emerald-500/30 bg-slate-900/70 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span>Acessos Online</span>
              <Wifi className="w-4 h-4 text-emerald-400" />
            </div>
            <p className="text-2xl font-black text-emerald-400">{metrics?.onlineClients ?? 0}</p>
            <p className="text-[10px] text-slate-500">WebSockets ativos</p>
          </div>

          <div className="rounded-2xl border border-sky-500/30 bg-slate-900/70 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span>Latência Média</span>
              <Clock className="w-4 h-4 text-sky-400" />
            </div>
            <p className="text-2xl font-black text-sky-300">{metrics?.avgLatencyMs ?? 0} ms</p>
            <p className="text-[10px] text-slate-500">Última: {metrics?.lastLatencyMs ?? 0} ms</p>
          </div>

          <div className="rounded-2xl border border-indigo-500/30 bg-slate-900/70 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span>Latência P95</span>
              <Activity className="w-4 h-4 text-indigo-400" />
            </div>
            <p className="text-2xl font-black text-indigo-300">{metrics?.p95LatencyMs ?? 0} ms</p>
            <p className="text-[10px] text-slate-500">Janela recente</p>
          </div>

          <div className="rounded-2xl border border-amber-500/30 bg-slate-900/70 p-3.5">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-400 mb-1">
              <span className="truncate">Requisições</span>
              <Server className="w-4 h-4 shrink-0 text-amber-400" />
            </div>
            <p className="text-2xl font-black text-amber-300">{metrics?.totalRequests ?? 0}</p>
            <p className="text-[10px] text-slate-500">Desde o boot</p>
          </div>

          <div className="rounded-2xl border border-rose-500/30 bg-slate-900/70 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span>Erros HTTP/App</span>
              <AlertTriangle className="w-4 h-4 text-rose-400" />
            </div>
            <p className="text-2xl font-black text-rose-400">{metrics?.errorCount ?? 0}</p>
            <p className="text-[10px] text-slate-500">Status &gt;= 400</p>
          </div>

          <div className="rounded-2xl border border-purple-500/30 bg-slate-900/70 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span>Usuários Totais</span>
              <Users className="w-4 h-4 text-purple-400" />
            </div>
            <p className="text-2xl font-black text-purple-300">{overview?.users.length ?? 0}</p>
            <p className="text-[10px] text-slate-500">Contas cadastradas</p>
          </div>

          <div className="rounded-2xl border border-teal-500/30 bg-slate-900/70 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span>Memória / Uptime</span>
              <Database className="w-4 h-4 text-teal-400" />
            </div>
            <p className="text-lg font-black text-teal-300">{metrics?.memoryRssMb ?? 0} MB</p>
            <p className="text-[10px] text-slate-500">
              Uptime: {Math.floor((metrics?.uptimeSeconds ?? 0) / 60)} min
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span>Sincronização</span>
              <Sparkles className="w-4 h-4 text-amber-400" />
            </div>
            <div className="space-y-1 mt-1">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-slate-400">Supabase</span>
                <span className={metrics?.supabaseConfigured ? 'text-emerald-400 font-bold shrink-0' : 'text-rose-400 shrink-0'}>
                  {metrics?.supabaseConfigured ? 'ATIVO' : 'OFF'}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Build</span>
                <span className="text-amber-300 font-mono truncate max-w-[70px]">
                  {metrics?.currentBuildId || 'v2.0'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('telemetry')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
              activeTab === 'telemetry'
                ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <Terminal className="w-4 h-4" />
            Logs Completos, Latência & Deploy Render
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
              activeTab === 'users'
                ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <Users className="w-4 h-4" />
            Usuários, Progresso 360° & Senhas ({overview?.users.length ?? 0})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('feedbacks')}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
              activeTab === 'feedbacks'
                ? 'bg-amber-500 text-slate-950 shadow-lg shadow-amber-500/20'
                : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            Feedbacks dos Usuários ({overview?.feedbacks.length ?? 0})
          </button>
        </div>

        {/* TAB 1: TELEMETRY, DEPLOY VALIDATION & LOGS */}
        {activeTab === 'telemetry' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Deploy Validation Panel */}
            <div className="rounded-3xl border border-amber-500/30 bg-slate-900/80 p-5 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <Rocket className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-white">Validação de Deploy (Render)</h2>
                  <p className="text-[11px] text-slate-400">
                    Trava os dispositivos dos usuários na tela obrigatória de atualização (0% → 100%) e envia Web Push
                  </p>
                </div>
              </div>

              {activeRelease && (
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-300">
                      Versão Validada Ativa: {activeRelease.versionTag}
                    </span>
                    <span className="text-[10px] text-emerald-200/80">
                      {new Date(activeRelease.validatedAt).toLocaleString('pt-BR')}
                    </span>
                  </div>
                  <p className="text-slate-300 text-[11px]">{activeRelease.notes}</p>
                </div>
              )}

              <form onSubmit={handleValidateDeploy} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Versão / Tag do Deploy (ex: v2.5.0-render)
                  </label>
                  <input
                    type="text"
                    value={releaseVersion}
                    onChange={(e) => setReleaseVersion(e.target.value)}
                    placeholder="Ex: v2.5.0-render (ou deixe vazio p/ auto-gerar)"
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Notas da Versão (O que mudou no deploy)
                  </label>
                  <textarea
                    rows={4}
                    value={releaseNotes}
                    onChange={(e) => setReleaseNotes(e.target.value)}
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white"
                  />
                </div>

                <button
                  type="submit"
                  disabled={validatingRelease}
                  className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black py-2.5 text-xs shadow-lg shadow-amber-500/20 cursor-pointer disabled:opacity-50"
                >
                  {validatingRelease
                    ? 'Validando e Disparando...'
                    : 'Validar Deploy & Liberar Atualização aos Usuários'}
                </button>
              </form>
            </div>

            {/* Full System Logs Panel */}
            <div className="lg:col-span-2 rounded-3xl border border-slate-800 bg-slate-900/80 p-5 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-sm font-black text-white flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-amber-400" />
                    Logs Completos do Sistema ({overview?.logs.length ?? 0})
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Monitoramento em tempo real de rotas HTTP, erros, autenticação, banco e eventos de deploy
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(['TODOS', 'ERROR', 'WARN', 'ADMIN', 'AUTH', 'SYNC', 'DEPLOY', 'INFO'] as const).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setLogLevelFilter(lvl)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                        logLevelFilter === lvl
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-950 text-slate-400 border border-slate-800'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 mb-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    placeholder="Filtrar logs por rota (/api/...), CLIENT, erro, e-mail ou mensagem..."
                    className="w-full rounded-xl bg-slate-950 border border-slate-800 pl-9 pr-3 py-2 text-xs text-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const list = overview?.logs || [];
                    if (list.length === 0) {
                      showNotice('err', 'Nenhum log visível para copiar.');
                      return;
                    }
                    void copyTextToClipboard(
                      formatLogsForDiagnostic(list, `Filtro: ${logLevelFilter}`),
                      `${list.length} logs copiados! Pode colar direto no chat para diagnóstico.`
                    );
                  }}
                  className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copiar Logs ({overview?.logs.length ?? 0})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const errs = (overview?.logs || []).filter(
                      (l) => l.level === 'ERROR' || l.level === 'WARN' || l.statusCode >= 400
                    );
                    if (errs.length === 0) {
                      showNotice('ok', 'Nenhum erro ou alerta encontrado nos logs recentes!');
                      return;
                    }
                    void copyTextToClipboard(
                      formatLogsForDiagnostic(errs, 'Somente ERROS e ALERTAS'),
                      `${errs.length} erro(s)/alerta(s) copiados para diagnóstico!`
                    );
                  }}
                  className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Copiar Só Erros
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm('Limpar todos os logs antigos do Painel ADM (local e Supabase)?')) return;
                    try {
                      await adminFetch('/api/admin/logs', { method: 'DELETE' });
                      showNotice('ok', 'Logs antigos limpos com sucesso!');
                      await fetchOverview(true);
                    } catch (err) {
                      showNotice('err', err instanceof Error ? err.message : 'Falha ao limpar logs.');
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-300 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Limpar Logs
                </button>
              </div>

              <div className="overflow-y-auto max-h-[540px] space-y-1.5 pr-1 font-mono text-[11px]">
                {(overview?.logs || []).length === 0 ? (
                  <p className="text-slate-500 text-center py-8">Nenhum log encontrado para este filtro.</p>
                ) : (
                  (overview?.logs || []).map((log) => {
                    const levelColor =
                      log.level === 'ERROR'
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                        : log.level === 'WARN'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : log.level === 'ADMIN' || log.level === 'DEPLOY'
                        ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                        : log.level === 'AUTH'
                        ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                        : 'bg-slate-800 text-slate-300 border-slate-700';

                    return (
                      <div
                        key={log.id}
                        className="rounded-xl border border-slate-800/90 bg-slate-950/80 px-3 py-2 flex flex-col gap-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${levelColor}`}>
                              {log.level}
                            </span>
                            {log.method && (
                              <span className="text-amber-400/90 font-semibold">
                                [{log.method} {log.path}]
                              </span>
                            )}
                            <span className="text-slate-100">{log.message}</span>
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-slate-400">
                            <span
                              className={
                                log.latencyMs > 500
                                  ? 'text-amber-400 font-bold'
                                  : 'text-emerald-400'
                              }
                            >
                              {log.latencyMs}ms
                            </span>
                            {log.statusCode > 0 && (
                              <span
                                className={
                                  log.statusCode >= 400 ? 'text-rose-400 font-bold' : 'text-slate-400'
                                }
                              >
                                HTTP {log.statusCode}
                              </span>
                            )}
                            <span>{new Date(log.createdAt).toLocaleTimeString('pt-BR')}</span>
                            <button
                              type="button"
                              onClick={() =>
                                void copyTextToClipboard(
                                  formatLogsForDiagnostic([log], 'Log Individual'),
                                  'Log copiado!'
                                )
                              }
                              title="Copiar este log"
                              className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-amber-300 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        {(log.userId || Object.keys(log.meta || {}).length > 0) && (
                          <div className="text-[10px] text-slate-400 break-all">
                            {log.userId && <span className="text-sky-400 mr-2">user={log.userId}</span>}
                            {Object.keys(log.meta || {}).length > 0 && JSON.stringify(log.meta)}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: USERS & 360 INSPECTION */}
        {activeTab === 'users' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Users Directory */}
            <div className="lg:col-span-5 rounded-3xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
              <div>
                <h2 className="text-sm font-black text-white">Diretório de Usuários</h2>
                <p className="text-[11px] text-slate-400">
                  Selecione qualquer usuário para visualizar tudo ou alterar e-mail/senha
                </p>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Buscar por nome, @username, e-mail ou ID..."
                  className="w-full rounded-xl bg-slate-950 border border-slate-800 pl-9 pr-3 py-2 text-xs text-white"
                />
              </div>

              <div className="space-y-2 max-h-[640px] overflow-y-auto pr-1">
                {filteredUsers.map((u) => {
                  const isSelected = selectedUserId === u.id;
                  return (
                    <div
                      key={u.id}
                      onClick={() => inspectUser(u.id)}
                      className={`rounded-2xl border p-3.5 transition cursor-pointer flex items-center justify-between gap-3 ${
                        isSelected
                          ? 'border-amber-500 bg-amber-500/10'
                          : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                          <Avatar2D3D config={u.avatar} size="xs" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">
                            {u.fullName} <span className="text-slate-500 font-normal">@{u.username}</span>
                          </p>
                          <p className="text-[11px] text-slate-400 truncate">{u.email}</p>
                          <div className="flex flex-wrap items-center gap-2 mt-1 text-[10px] text-slate-400">
                            <span className="text-amber-400 font-bold">🔥 {u.streak}d</span>
                            <span>Nv.{u.level}</span>
                            <span>• {u.tasksCount} tarefas</span>
                            <span>• {u.goalsCount} metas</span>
                            <span>• {u.totalJournalEntries} diários</span>
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void inspectUser(u.id);
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-[10px] font-bold text-amber-300 flex items-center gap-1 shrink-0 hover:border-amber-400 cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        Ver Tudo
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 360 User Inspector */}
            <div className="lg:col-span-7 rounded-3xl border border-slate-800 bg-slate-900/80 p-5">
              {loadingUserDetail ? (
                <div className="py-20 text-center text-sm text-slate-400">
                  Carregando inspeção 360° completa do usuário...
                </div>
              ) : userDetailError ? (
                <div className="py-16 text-center space-y-3">
                  <AlertTriangle className="w-10 h-10 text-rose-400 mx-auto" />
                  <p className="text-sm font-bold text-rose-300">
                    Não foi possível carregar a inspeção 360°
                  </p>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">{userDetailError}</p>
                  {selectedUserId && (
                    <button
                      type="button"
                      onClick={() => void inspectUser(selectedUserId)}
                      className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
                    >
                      Tentar Novamente
                    </button>
                  )}
                </div>
              ) : !selectedUserDetail ? (
                <div className="py-20 text-center space-y-2">
                  <UserCheck className="w-10 h-10 text-slate-600 mx-auto" />
                  <p className="text-sm font-bold text-slate-300">
                    Selecione um usuário à esquerda para inspecionar
                  </p>
                  <p className="text-xs text-slate-500">
                    Visualize todas as tarefas, Metas de Ápice, diários completos, afirmações, progressos e altere e-mail ou senha.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {/* User Header */}
                  <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
                    <div className="flex items-center gap-3">
                      <div className="w-14 h-14 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-center overflow-hidden">
                        <Avatar2D3D config={selectedUserDetail.user.avatar} size="sm" />
                      </div>
                      <div>
                        <h3 className="text-base font-black text-white">
                          {selectedUserDetail.user.fullName}{' '}
                          <span className="text-xs font-normal text-slate-400">
                            @{selectedUserDetail.user.username}
                          </span>
                        </h3>
                        <p className="text-xs text-amber-300">{selectedUserDetail.user.email}</p>
                        <p className="text-[10px] text-slate-500">
                          ID: {selectedUserDetail.user.id} • Ofensiva: {selectedUserDetail.user.streak} dias (Recorde:{' '}
                          {selectedUserDetail.user.bestStreak}d) • XP: {selectedUserDetail.user.xp}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Credentials Change Box */}
                  <form
                    onSubmit={handleSaveCredentials}
                    className="rounded-2xl border border-amber-500/30 bg-slate-950/90 p-4 space-y-3"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                      <KeyRound className="w-4 h-4" />
                      <span>Alterar Nome, E-mail e/ou Senha deste Usuário (Sincronizado com Supabase Auth)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                          Nome Completo
                        </label>
                        <input
                          type="text"
                          value={editFullName}
                          onChange={(e) => setEditFullName(e.target.value)}
                          className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                          Novo E-mail do Usuário
                        </label>
                        <input
                          type="email"
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-400 mb-1">
                          Nova Senha (em branco = manter)
                        </label>
                        <input
                          type="password"
                          autoComplete="new-password"
                          value={editPassword}
                          onChange={(e) => setEditPassword(e.target.value)}
                          placeholder="Nova senha forte (mín. 8 caracteres)"
                          className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-white"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={savingCredentials}
                        className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50"
                      >
                        {savingCredentials ? 'Salvando...' : 'Salvar Novas Credenciais'}
                      </button>
                    </div>
                  </form>

                  {/* Gestão de Gold, Escudos de Gelo, XP & Ofensiva */}
                  {(() => {
                    const wallet = normalizeGoldWallet(selectedUserDetail.user.preferences.goldWallet, {
                      xp: selectedUserDetail.user.xp,
                      totalCompletedDays: selectedUserDetail.user.totalCompletedDays,
                      streak: selectedUserDetail.user.streak,
                      bestStreak: selectedUserDetail.user.bestStreak,
                    });
                    return (
                      <div className="rounded-2xl border border-emerald-500/30 bg-slate-950/90 p-4 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
                            <Coins className="w-4 h-4 text-amber-400" />
                            <span>Gestão de Gold, Escudos de Gelo, XP &amp; Ofensiva</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 font-bold">
                              🪙 {wallet.balance} Gold
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 font-bold">
                              🧊 {wallet.streakFreezeCount ?? 0} Escudo(s)
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-purple-500/15 border border-purple-500/30 text-purple-300 font-bold">
                              🛍️ {wallet.ownedItemIds.length} itens
                            </span>
                          </div>
                        </div>

                        {/* Atalhos rápidos */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] text-slate-400 mr-1">Atalhos rápidos:</span>
                          {[
                            { label: '+100 Gold', payload: { deltaGold: 100, deltaStreakFreezes: 0, deltaXp: 0, reason: 'Presente +100 Gold do Admin' } },
                            { label: '+500 Gold', payload: { deltaGold: 500, deltaStreakFreezes: 0, deltaXp: 0, reason: 'Presente +500 Gold do Admin' } },
                            { label: '+1000 Gold', payload: { deltaGold: 1000, deltaStreakFreezes: 0, deltaXp: 0, reason: 'Presente +1000 Gold do Admin' } },
                            { label: '+1 Escudo de Gelo', payload: { deltaGold: 0, deltaStreakFreezes: 1, deltaXp: 0, reason: 'Escudo de Gelo concedido pelo Admin' } },
                          ].map((btn) => (
                            <button
                              key={btn.label}
                              type="button"
                              disabled={savingEconomy}
                              onClick={() => void handleApplyEconomy(btn.payload)}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-[10px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              {btn.label}
                            </button>
                          ))}
                        </div>

                        {/* Ajuste personalizado */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">+/- Gold</label>
                            <input
                              type="number"
                              value={deltaGold}
                              onChange={(e) => setDeltaGold(e.target.value)}
                              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-2.5 py-1.5 text-xs text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">+/- Escudos</label>
                            <input
                              type="number"
                              value={deltaFreezes}
                              onChange={(e) => setDeltaFreezes(e.target.value)}
                              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-2.5 py-1.5 text-xs text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">+/- XP</label>
                            <input
                              type="number"
                              value={deltaXp}
                              onChange={(e) => setDeltaXp(e.target.value)}
                              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-2.5 py-1.5 text-xs text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 mb-1">Definir Ofensiva (dias)</label>
                            <input
                              type="number"
                              min={0}
                              placeholder={`Atual: ${selectedUserDetail.user.streak}`}
                              value={setStreakInput}
                              onChange={(e) => setSetStreakInput(e.target.value)}
                              className="w-full rounded-xl bg-slate-900 border border-slate-800 px-2.5 py-1.5 text-xs text-white"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <input
                            type="text"
                            value={economyReason}
                            onChange={(e) => setEconomyReason(e.target.value)}
                            placeholder="Motivo (gravado nos Logs de Auditoria)"
                            className="flex-1 min-w-[180px] rounded-xl bg-slate-900 border border-slate-800 px-3 py-1.5 text-xs text-white"
                          />
                          <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={notifyEconomyUser}
                              onChange={(e) => setNotifyEconomyUser(e.target.checked)}
                              className="accent-emerald-500"
                            />
                            Notificar usuário
                          </label>
                          <button
                            type="button"
                            disabled={savingEconomy}
                            onClick={() => void handleApplyEconomy()}
                            className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50"
                          >
                            {savingEconomy ? 'Aplicando...' : 'Aplicar Ajuste'}
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Notificação Direta para o Usuário */}
                  <form
                    onSubmit={handleSendDirectNotification}
                    className="rounded-2xl border border-sky-500/30 bg-slate-950/90 p-4 space-y-2.5"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
                      <Send className="w-3.5 h-3.5" />
                      <span>Enviar Notificação Direta para este Usuário (Push + In-App)</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={directNotifTitle}
                        onChange={(e) => setDirectNotifTitle(e.target.value)}
                        placeholder="Título da notificação..."
                        className="rounded-xl bg-slate-900 border border-slate-800 px-3 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={directNotifBody}
                        onChange={(e) => setDirectNotifBody(e.target.value)}
                        placeholder="Mensagem para o usuário..."
                        className="sm:col-span-2 rounded-xl bg-slate-900 border border-slate-800 px-3 py-1.5 text-xs text-white"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={sendingDirectNotif || !directNotifTitle.trim() || !directNotifBody.trim()}
                        className="px-3.5 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-50"
                      >
                        {sendingDirectNotif ? 'Enviando...' : 'Enviar Notificação'}
                      </button>
                    </div>
                  </form>

                  {/* Sub-tabs for User Data Inspection */}
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['overview', 'Resumo & Perfil'],
                        ['settings', 'Configurações & Quem Ama'],
                        ['tasks', `Tarefas (${selectedUserDetail.tasks.length})`],
                        ['goals', `Metas (${selectedUserDetail.goals.length})`],
                        ['journals', `Diários (${selectedUserDetail.journals.length})`],
                        ['logs', `Protocolo Diário (${selectedUserDetail.logs.length})`],
                        ['affirmations', `Afirmações (${selectedUserDetail.affirmations.length})`],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setUserInspectorTab(key)}
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-bold cursor-pointer ${
                          userInspectorTab === key
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-950 text-slate-300 border border-slate-800'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {/* Inspector Content */}
                  <div className="max-h-[460px] overflow-y-auto space-y-2.5 pr-1">
                    {userInspectorTab === 'overview' && (() => {
                      const care = normalizeCareProfile(selectedUserDetail.user.preferences.careProfile);
                      const pushCount = selectedUserDetail.pushDevices?.length ?? 0;
                      const activeAlarms = care.alarms.filter((a) => a.enabled).length;
                      return (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3.5 space-y-1">
                            <span className="text-slate-400 text-[10px] uppercase font-bold">Biografia / Propósito</span>
                            <p className="text-slate-100">{selectedUserDetail.user.bio || '—'}</p>
                            <p className="text-[11px] text-slate-400 pt-1">
                              Cadastro: {new Date(selectedUserDetail.user.createdAt).toLocaleString('pt-BR')}
                            </p>
                          </div>
                          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3.5 space-y-1">
                            <span className="text-slate-400 text-[10px] uppercase font-bold">Estatísticas Gerais</span>
                            <p className="text-slate-100">
                              Dias Concluídos: {selectedUserDetail.user.totalCompletedDays} • Páginas Lidas:{' '}
                              {selectedUserDetail.user.totalPagesRead} • Diários: {selectedUserDetail.user.totalJournalEntries}
                            </p>
                            <p className="text-[11px] text-slate-400 pt-1">
                              Quem Ama: <strong className="text-amber-300">{care.lovedOnes.length}</strong> • Alarmes Ativos:{' '}
                              <strong className="text-emerald-400">{activeAlarms}/{care.alarms.length}</strong> • Push:{' '}
                              <strong className="text-sky-400">{pushCount} disp.</strong>
                            </p>
                          </div>
                          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3.5 space-y-1">
                            <span className="text-slate-400 text-[10px] uppercase font-bold">Rotina, Datas & Despertar</span>
                            <p className="text-slate-100">
                              Acorda: {care.wakeUpStartTime} → Meta: {selectedUserDetail.user.preferences.wakeUpTarget} • Lembrete:{' '}
                              {selectedUserDetail.user.preferences.reminderEnabled
                                ? selectedUserDetail.user.preferences.reminderTime
                                : 'Desativado'}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              Aniversário: {care.userBirthday ? care.userBirthday.split('-').reverse().join('/') : 'Não informado'} •
                              Cidade: {care.city || '—'}{care.region ? `/${care.region}` : ''}
                            </p>
                          </div>
                          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3.5 space-y-1">
                            <span className="text-slate-400 text-[10px] uppercase font-bold">
                              Medalhas Desbloqueadas ({selectedUserDetail.medals.filter((m) => m.unlockedAt).length})
                            </span>
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {selectedUserDetail.medals
                                .filter((m) => m.unlockedAt)
                                .map((m) => (
                                  <span
                                    key={m.code}
                                    className="px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px]"
                                  >
                                    🏅 {m.title}
                                  </span>
                                ))}
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {userInspectorTab === 'settings' && (() => {
                      const prefs = selectedUserDetail.user.preferences;
                      const care = normalizeCareProfile(prefs.careProfile);
                      const dayNames = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
                      const fmtDateBr = (iso?: string) =>
                        iso && /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso.split('-').reverse().join('/') : 'Não informado';
                      const fmtOffset = (offsetMins: number) => {
                        const utcHours = -offsetMins / 60;
                        return `UTC${utcHours >= 0 ? `+${utcHours}` : utcHours}`;
                      };
                      return (
                        <div className="space-y-3 text-xs">
                          {/* Dados Pessoais, Datas e Status do Onboarding */}
                          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3.5 space-y-2">
                            <p className="text-[10px] uppercase font-bold text-amber-400">
                              Dados Pessoais, Datas & Onboarding
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-200">
                              <p><span className="text-slate-400">Apelido carinhoso:</span> {care.userNickname || '—'}</p>
                              <p><span className="text-slate-400">Data de Aniversário:</span> {fmtDateBr(care.userBirthday)}</p>
                              <p><span className="text-slate-400">Cidade / Região:</span> {care.city || '—'}{care.region ? ` — ${care.region}` : ''}</p>
                              <p><span className="text-slate-400">Cadastro em:</span> {new Date(selectedUserDetail.user.createdAt).toLocaleString('pt-BR')}</p>
                              <p>
                                <span className="text-slate-400">Última atividade:</span>{' '}
                                {care.lastActiveAt ? new Date(care.lastActiveAt).toLocaleString('pt-BR') : '—'}
                              </p>
                              <p>
                                <span className="text-slate-400">Onboardings:</span>{' '}
                                Avatar {prefs.avatarSetupDone ? '✅' : '⏳'} • Config. Inicial {care.careSetupDone ? '✅' : '⏳'}
                              </p>
                            </div>
                          </div>

                          {/* Quem Ama (Pessoas Amadas & Pets) */}
                          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3.5 space-y-2">
                            <div className="flex items-center justify-between">
                              <p className="text-[10px] uppercase font-bold text-rose-400">
                                ❤️ Quem Ama — Pessoas Amadas & Pets ({care.lovedOnes.length})
                              </p>
                            </div>
                            {care.lovedOnes.length === 0 ? (
                              <p className="text-[11px] text-slate-500">Nenhuma pessoa amada ou pet cadastrado ainda.</p>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {care.lovedOnes.map((lo) => (
                                  <div
                                    key={lo.id}
                                    className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5 space-y-0.5 text-[11px]"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-bold text-white">
                                        {lo.name}
                                        {lo.nickname && lo.nickname !== lo.name ? ` ("${lo.nickname}")` : ''}
                                      </span>
                                      <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[9px] uppercase font-bold">
                                        {lo.relationship}
                                      </span>
                                    </div>
                                    <p className="text-slate-400">
                                      🎂 Aniversário: <span className="text-slate-200">{fmtDateBr(lo.birthday)}</span>
                                    </p>
                                    {lo.note && <p className="text-slate-300 italic">“{lo.note}”</p>}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Alarmes Anti-Sabotagem */}
                          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3.5 space-y-2">
                            <p className="text-[10px] uppercase font-bold text-amber-400">
                              ⏰ Alarmes Anti-Sabotagem ({care.alarms.length})
                            </p>
                            {care.alarms.length === 0 ? (
                              <p className="text-[11px] text-slate-500">Nenhum alarme configurado.</p>
                            ) : (
                              <div className="space-y-1.5">
                                {care.alarms.map((al) => (
                                  <div
                                    key={al.id}
                                    className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5 text-[11px] space-y-1"
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="font-bold text-white">
                                        {al.enabled ? '🟢' : '⚪'} {al.time} — {al.label}
                                      </span>
                                      <span className="text-[10px] text-slate-400">
                                        {al.category} • Som: {al.nativeSoundTitle || al.sound}
                                        {al.triggersMorningGuide ? ' • 🌅 Guia Matinal' : ''}
                                      </span>
                                    </div>
                                    <p className="text-[10px] text-slate-400">
                                      Dias: {al.daysOfWeek.map((d) => dayNames[d] || d).join(', ')}
                                    </p>
                                    {al.angryPhrase && (
                                      <p className="text-[11px] text-rose-300">Frase anti-soneca: “{al.angryPhrase}”</p>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Horários, Notificações, IA, Aparência & Push */}
                          <div className="rounded-2xl border border-slate-800 bg-slate-950 p-3.5 space-y-2">
                            <p className="text-[10px] uppercase font-bold text-sky-400">
                              🔔 Notificações, Mensagens Personalizadas, Horários &amp; Aparência
                            </p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-200">
                              <p><span className="text-slate-400">Horário que acorda:</span> {care.wakeUpStartTime}</p>
                              <p><span className="text-slate-400">Meta de despertar:</span> {prefs.wakeUpTarget} (Care: {care.wakeUpGoalTime})</p>
                              <p>
                                <span className="text-slate-400">Lembrete diário:</span>{' '}
                                {prefs.reminderEnabled ? `Ativo às ${prefs.reminderTime}` : 'Desativado'}
                              </p>
                              <p><span className="text-slate-400">Janela de silêncio:</span> {care.quietHoursStart} até {care.quietHoursEnd}</p>
                              <p>
                                <span className="text-slate-400">Mensagens Personalizadas:</span>{' '}
                                {care.aiNudgesEnabled ? `Ativas (${care.aiCheckInFrequency})` : 'Desativadas'}
                              </p>
                              <p><span className="text-slate-400">Modo da rotina:</span> {prefs.routineMode}</p>
                              <p><span className="text-slate-400">Som de notificação:</span> {care.notificationSound}</p>
                              <p><span className="text-slate-400">Som padrão de alarme:</span> {care.alarmSound}</p>
                              <p><span className="text-slate-400">Tema / Destaque:</span> {prefs.theme} / {prefs.accent}</p>
                              <p>
                                <span className="text-slate-400">Compartilhar no Hub:</span>{' '}
                                {prefs.shareAchievements ? 'Sim' : 'Não'}
                              </p>
                            </div>
                            <div className="pt-1 border-t border-slate-800/80 text-[11px]">
                              <span className="text-slate-400">Dispositivos Web Push inscritos ({selectedUserDetail.pushDevices?.length ?? 0}):</span>
                              {(selectedUserDetail.pushDevices?.length ?? 0) === 0 ? (
                                <span className="text-slate-500 ml-1">Nenhum dispositivo inscrito.</span>
                              ) : (
                                <div className="mt-1 space-y-1">
                                  {(selectedUserDetail.pushDevices || []).map((pd, i) => (
                                    <p key={pd.id} className="text-emerald-300 text-[10px]">
                                      • Dispositivo {i + 1}: Fuso {fmtOffset(pd.timezoneOffsetMinutes)} • Último lembrete enviado:{' '}
                                      {pd.lastSentDate ? fmtDateBr(pd.lastSentDate) : 'Ainda não enviado'}
                                    </p>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {userInspectorTab === 'tasks' &&
                      (selectedUserDetail.tasks.length === 0 ? (
                        <p className="text-xs text-slate-500 py-6 text-center">Nenhuma tarefa cadastrada.</p>
                      ) : (
                        selectedUserDetail.tasks.map((t) => (
                          <div
                            key={t.id}
                            className="rounded-2xl border border-slate-800 bg-slate-950 p-3 text-xs space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-white">
                                {t.active ? '🟢' : '⚪'} {t.title}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {t.saverType} • {t.lifeArea} • {t.priority} • {t.durationMinutes} min ({t.scheduledTime})
                              </span>
                            </div>
                            {t.description && <p className="text-[11px] text-slate-400">{t.description}</p>}
                            {t.subtasks.length > 0 && (
                              <div className="pl-4 space-y-0.5 text-[11px] text-slate-300">
                                {t.subtasks.map((st) => (
                                  <div key={st.id}>
                                    {st.done ? '☑' : '☐'} {st.label}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))
                      ))}

                    {userInspectorTab === 'goals' &&
                      (selectedUserDetail.goals.length === 0 ? (
                        <p className="text-xs text-slate-500 py-6 text-center">Nenhuma Meta de Ápice cadastrada.</p>
                      ) : (
                        selectedUserDetail.goals.map((g) => (
                          <div
                            key={g.id}
                            className="rounded-2xl border border-slate-800 bg-slate-950 p-3 text-xs space-y-1.5"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-white">{g.title}</span>
                              <span className="text-amber-400 font-bold">
                                {g.progressPct}% ({g.currentScore} → {g.targetScore})
                              </span>
                            </div>
                            <p className="text-[10px] text-slate-400">
                              Área: {g.lifeArea} • Status: {g.status} • Alvo: {g.targetDate} • Freq: {g.frequencyLabel}
                            </p>
                            {g.deepWhy && <p className="text-[11px] text-slate-300">Porquê profundo: {g.deepWhy}</p>}
                            {g.committedAction && (
                              <p className="text-[11px] text-emerald-300">Ação comprometida: {g.committedAction}</p>
                            )}
                          </div>
                        ))
                      ))}

                    {userInspectorTab === 'journals' &&
                      (selectedUserDetail.journals.length === 0 ? (
                        <p className="text-xs text-slate-500 py-6 text-center">Nenhum diário salvo.</p>
                      ) : (
                        selectedUserDetail.journals.map((j) => (
                          <div
                            key={j.id || j.date}
                            className="rounded-2xl border border-slate-800 bg-slate-950 p-3.5 text-xs space-y-2"
                          >
                            <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                              <span className="font-bold text-amber-300">📅 Data: {j.date}</span>
                              <span className="text-[10px] text-slate-400">
                                Humor: {j.moodScore}/10 • Energia: {j.energyScore}/10 • Leitura: {j.pagesRead} págs
                              </span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                              {j.gratitude && (
                                <div>
                                  <p className="font-semibold text-slate-400">Gratidão:</p>
                                  <p className="text-slate-200">{j.gratitude}</p>
                                </div>
                              )}
                              {j.accomplishments && (
                                <div>
                                  <p className="font-semibold text-slate-400">Conquistas / Vitórias:</p>
                                  <p className="text-slate-200">{j.accomplishments}</p>
                                </div>
                              )}
                              {j.dailySynopsis && (
                                <div>
                                  <p className="font-semibold text-slate-400">Sinopse do Dia:</p>
                                  <p className="text-slate-200">{j.dailySynopsis}</p>
                                </div>
                              )}
                              {j.commitments && (
                                <div>
                                  <p className="font-semibold text-slate-400">Compromissos:</p>
                                  <p className="text-slate-200">{j.commitments}</p>
                                </div>
                              )}
                            </div>
                            {j.morningCheckIn?.completedAt && (
                              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-2.5 text-[11px] space-y-1">
                                <p className="font-bold text-amber-300">
                                  ☀️ Check-in da Manhã (Guia Matinal): {j.morningCheckIn.dominantFeeling || '—'} • Humor {j.morningCheckIn.moodScore ?? '—'}/10 • Energia {j.morningCheckIn.energyScore ?? '—'}/10
                                </p>
                                <p className="text-slate-300">
                                  Sono: {j.morningCheckIn.sleepQuality || '—'} • Disposição: {j.morningCheckIn.restedAndReady || '—'} • Encerramento Noite: {j.morningCheckIn.eveningCompleted ? '✅ Concluído' : '⏳ Pendente'}
                                </p>
                              </div>
                            )}
                            {(j.bookTitle || j.readingInsights) && (
                              <div className="rounded-xl bg-sky-500/10 border border-sky-500/30 p-2.5 text-[11px] space-y-1">
                                <p className="font-bold text-sky-300">📖 Leitura Ativa: {j.bookTitle || '—'}</p>
                                {j.readingInsights && (
                                  <p className="text-slate-200 whitespace-pre-wrap">{j.readingInsights}</p>
                                )}
                              </div>
                            )}
                            {j.privateDiaryText && (
                              <div className="rounded-xl bg-slate-900 p-2.5 border border-slate-800">
                                <p className="text-[10px] font-bold text-amber-400 mb-1">
                                  Texto Completo do Diário Pessoal:
                                </p>
                                <p className="text-slate-200 whitespace-pre-wrap">{j.privateDiaryText}</p>
                              </div>
                            )}
                            {(j.improvements || j.feelingsNotes) && (
                              <div className="text-[11px] text-slate-300 space-y-1">
                                {j.improvements && <p>🚀 Melhorias: {j.improvements}</p>}
                                {j.feelingsNotes && <p>💭 Sentimentos ({j.dominantFeeling}): {j.feelingsNotes}</p>}
                              </div>
                            )}
                          </div>
                        ))
                      ))}

                    {userInspectorTab === 'logs' &&
                      (selectedUserDetail.logs.length === 0 ? (
                        <p className="text-xs text-slate-500 py-6 text-center">Nenhum registro diário.</p>
                      ) : (
                        selectedUserDetail.logs.map((l) => (
                          <div
                            key={l.date}
                            className="rounded-2xl border border-slate-800 bg-slate-950 p-3 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-white">{l.date}</span>
                              <span className="text-emerald-400 font-bold">
                                {l.completedTaskIds.length} tarefas concluídas • IDA {l.nmaScore}/6 •{' '}
                                {l.routineCompleted ? 'Ritual 100%' : 'Em progresso'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400">
                              Foco: {l.minutesFocused} min • Leitura hoje: {l.pagesReadToday} págs • Passos despertar:{' '}
                              {l.wakeStepsCompleted.length}/5
                            </p>
                          </div>
                        ))
                      ))}

                    {userInspectorTab === 'affirmations' &&
                      (selectedUserDetail.affirmations.length === 0 ? (
                        <p className="text-xs text-slate-500 py-6 text-center">Nenhuma afirmação cadastrada.</p>
                      ) : (
                        selectedUserDetail.affirmations.map((a) => (
                          <div
                            key={a.id}
                            className="rounded-2xl border border-slate-800 bg-slate-950 p-3 text-xs space-y-1"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-amber-300">{a.lifeArea}</span>
                              <span className="text-[10px] text-slate-400">{a.active ? 'Ativa' : 'Inativa'}</span>
                            </div>
                            <p className="text-slate-100 font-medium">Desejo: {a.whatIWant}</p>
                            <p className="text-[11px] text-slate-300">Porquê: {a.whyIWantIt}</p>
                            <p className="text-[11px] text-slate-300">Identidade: {a.whoICommitToBe}</p>
                            <p className="text-[11px] text-emerald-300">Ação: {a.whatICommitToDo}</p>
                          </div>
                        ))
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: USER FEEDBACKS */}
        {activeTab === 'feedbacks' && (
          <div className="rounded-3xl border border-slate-800 bg-slate-900/80 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-black text-white">Central de Feedbacks dos Usuários</h2>
                <p className="text-[11px] text-slate-400">
                  Mensagens, sugestões, bugs e avaliações enviadas diretamente pelos usuários dentro do app
                </p>
              </div>

              <div className="flex items-center gap-2">
                {(['TODOS', 'novo', 'lido', 'resolvido'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFeedbackFilter(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase cursor-pointer ${
                      feedbackFilter === st
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-950 text-slate-400 border border-slate-800'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredFeedbacks.length === 0 ? (
              <div className="py-16 text-center text-xs text-slate-500">
                Nenhum feedback recebido neste filtro.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredFeedbacks.map((fb) => (
                  <div
                    key={fb.id}
                    className="rounded-2xl border border-slate-800 bg-slate-950/90 p-4 space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-white">
                            {fb.userFullName} <span className="text-slate-500">@{fb.username}</span>
                          </p>
                          <p className="text-[11px] text-amber-300">{fb.userEmail}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-700 text-[10px] font-bold uppercase text-slate-300">
                            {fb.category}
                          </span>
                          <span className="flex items-center gap-0.5 text-amber-400 text-xs font-bold">
                            <Star className="w-3.5 h-3.5 fill-amber-400" />
                            {fb.rating}
                          </span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-200 bg-slate-900/90 border border-slate-800 rounded-xl p-3 whitespace-pre-wrap">
                        {fb.message}
                      </p>

                      <p className="text-[10px] text-slate-500">
                        Enviado em {new Date(fb.createdAt).toLocaleString('pt-BR')} • Status atual:{' '}
                        <strong className="uppercase text-slate-300">{fb.status}</strong>
                      </p>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-slate-800">
                      <input
                        type="text"
                        value={adminNoteDrafts[fb.id] ?? fb.adminNotes}
                        onChange={(e) =>
                          setAdminNoteDrafts((prev) => ({
                            ...prev,
                            [fb.id]: e.target.value,
                          }))
                        }
                        placeholder="Adicionar resposta/nota do Administrador para o usuário..."
                        className="w-full rounded-xl bg-slate-900 border border-slate-800 px-3 py-2 text-xs text-white"
                      />

                      <div className="flex items-center justify-end gap-2">
                        {(['novo', 'lido', 'resolvido'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            disabled={updatingFeedbackId === fb.id}
                            onClick={() => handleUpdateFeedback(fb, st)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase cursor-pointer ${
                              fb.status === st
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-slate-900 text-slate-300 border border-slate-700 hover:border-amber-400'
                            }`}
                          >
                            Marcar {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
