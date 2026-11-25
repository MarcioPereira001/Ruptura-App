import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlarmClock,
  ArrowDown,
  ArrowUp,
  Award,
  BellRing,
  Check,
  CheckCircle2,
  Download,
  Lock,
  MessageSquarePlus,
  Palette,
  Save,
  Send,
  Share2,
  Shield,
  ShieldCheck,
  Smartphone,
  Star,
  Trash2,
  UserCheck,
  Volume2,
} from 'lucide-react';
import type {
  AchievementMedal,
  AvatarConfig,
  FeedbackCategory,
  ShareableAchievement,
  UserFeedbackItem,
  UserPreferences,
  UserProfile,
  WidgetId,
} from '../types/miracle';
import { changeOwnPassword, deleteAccount, exportAccountData, submitUserFeedback } from '../lib/api';
import { isDarkTheme } from '../utils/themes';
import {
  getActivePushSubscription,
  isWebPushSupported,
  sendTestPushNotification,
  subscribeToWebPush,
  unsubscribeFromWebPush,
} from '../lib/pushClient';
import { ACCENT_PRESETS, THEME_PRESETS, WIDGET_CATALOG } from '../utils/themes';
import { computeLevelFromXp } from '../utils/miracleRules';
import { normalizeAvatarConfig } from '../utils/avatarCatalog';
import { isAudioContextRunning, playNotificationSound, unlockAudioContext } from '../utils/soundEngine';
import { AvatarBuilderStudio } from './AvatarBuilderStudio';
import { PWAInstallStatusCard } from './PWAControls';

interface ProfileCustomizerViewProps {
  user: UserProfile;
  medals: AchievementMedal[];
  shareableAchievements: ShareableAchievement[];
  myFeedbacks?: UserFeedbackItem[];
  onFeedbacksUpdated?: (feedbacks: UserFeedbackItem[]) => void;
  onShareAchievement: (achievementKey: string) => Promise<void>;
  onSaveProfile: (payload: {
    fullName?: string;
    bio?: string;
    avatar?: AvatarConfig;
    preferences?: UserPreferences;
  }) => Promise<void>;
  onNavigateTab?: (tab: 'care' | 'tasks') => void;
  onOpenPermissionsGuide?: () => void;
  onAccountDeleted: () => void;
}

export function ProfileCustomizerView({
  user,
  medals,
  shareableAchievements,
  myFeedbacks = [],
  onFeedbacksUpdated,
  onShareAchievement,
  onSaveProfile,
  onNavigateTab,
  onOpenPermissionsGuide,
  onAccountDeleted,
}: ProfileCustomizerViewProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [bio, setBio] = useState(user.bio);
  const [avatar, setAvatar] = useState<AvatarConfig>(() => normalizeAvatarConfig(user.avatar));
  const [prefs, setPrefs] = useState<UserPreferences>(user.preferences);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const savedThemeRef = useRef({
    theme: user.preferences.theme,
    accent: user.preferences.accent,
  });
  savedThemeRef.current = {
    theme: user.preferences.theme,
    accent: user.preferences.accent,
  };

  // Sync local state apenas quando muda de usuário ou quando não há alterações locais pendentes
  // (evita sobrescrever rascunhos de Avatar/Bio/Tema durante updates de XP/Gold em background).
  const lastSyncedUserIdRef = useRef(user.id);
  const lastSyncedSnapshotRef = useRef({
    fullName: user.fullName,
    bio: user.bio,
    avatarJson: JSON.stringify(normalizeAvatarConfig(user.avatar)),
    prefsJson: JSON.stringify(user.preferences),
  });
  useEffect(() => {
    const prevSnap = lastSyncedSnapshotRef.current;
    const isSameUser = lastSyncedUserIdRef.current === user.id;
    const isDirty =
      isSameUser &&
      (fullName !== prevSnap.fullName ||
        bio !== prevSnap.bio ||
        JSON.stringify(avatar) !== prevSnap.avatarJson ||
        JSON.stringify(prefs) !== prevSnap.prefsJson);

    const nextAvatar = normalizeAvatarConfig(user.avatar);
    const nextSnap = {
      fullName: user.fullName,
      bio: user.bio,
      avatarJson: JSON.stringify(nextAvatar),
      prefsJson: JSON.stringify(user.preferences),
    };
    lastSyncedUserIdRef.current = user.id;
    lastSyncedSnapshotRef.current = nextSnap;

    if (!isDirty) {
      setFullName(user.fullName);
      setBio(user.bio);
      setAvatar(nextAvatar);
      setPrefs(user.preferences);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Alterar própria senha (colapsável)
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdMsg, setPwdMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Revert theme/accent DOM preview ONLY on unmount if user leaves without saving
  useEffect(() => {
    return () => {
      const { theme: savedTheme, accent: savedAccent } = savedThemeRef.current;
      const root = document.documentElement;
      root.setAttribute('data-theme', savedTheme);
      root.setAttribute('data-accent', savedAccent);
      if (isDarkTheme(savedTheme)) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    };
  }, []);
  const [sharingKey, setSharingKey] = useState<string | null>(null);
  const [medalShareNotice, setMedalShareNotice] = useState<string | null>(null);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<string | null>(null);
  const [audioUnlocked, setAudioUnlocked] = useState(() => isAudioContextRunning());
  const [exportingData, setExportingData] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [accountNotice, setAccountNotice] = useState<string | null>(null);

  // User Feedback state (collapsed behind button by default)
  const [showFeedbackForm, setShowFeedbackForm] = useState(false);
  const [fbCategory, setFbCategory] = useState<FeedbackCategory>('sugestao');
  const [fbRating, setFbRating] = useState<number>(5);
  const [fbMessage, setFbMessage] = useState('');
  const [fbSending, setFbSending] = useState(false);
  const [fbNotice, setFbNotice] = useState<string | null>(null);

  const webPushSupported = isWebPushSupported();
  const lvl = computeLevelFromXp(user.xp);

  useEffect(() => {
    let active = true;
    void getActivePushSubscription().then((sub) => {
      if (active) setPushSubscribed(Boolean(sub));
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleEnablePush() {
    setPushBusy(true);
    setPushFeedback(null);
    try {
      const res = await subscribeToWebPush();
      setNotifPermission(res.permission);
      setPushSubscribed(res.ok);
      setPushFeedback(res.message);
    } catch (err) {
      setPushFeedback(err instanceof Error ? err.message : 'Erro ao ativar Push em segundo plano.');
    } finally {
      setPushBusy(false);
    }
  }

  async function handleDisablePush() {
    setPushBusy(true);
    setPushFeedback(null);
    try {
      await unsubscribeFromWebPush();
      setPushSubscribed(false);
      setPushFeedback('Inscrição Web Push removida deste dispositivo.');
    } catch (err) {
      setPushFeedback(err instanceof Error ? err.message : 'Erro ao desativar Push.');
    } finally {
      setPushBusy(false);
    }
  }

  async function handleTestPush() {
    setPushBusy(true);
    setPushFeedback(null);
    try {
      const res = await sendTestPushNotification();
      setPushFeedback(res.message);
    } catch (err) {
      setPushFeedback(err instanceof Error ? err.message : 'Falha ao enviar push de teste.');
    } finally {
      setPushBusy(false);
    }
  }

  async function handleExportArchive() {
    setExportingData(true);
    setAccountNotice(null);
    try {
      const archive = await exportAccountData();
      const blob = new Blob([JSON.stringify(archive, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `ruptura-dados-${user.username}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      setAccountNotice('Arquivo JSON com todo o seu histórico baixado com sucesso.');
    } catch (err) {
      setAccountNotice(err instanceof Error ? err.message : 'Erro ao exportar seus dados.');
    } finally {
      setExportingData(false);
    }
  }

  async function handleConfirmDeleteAccount() {
    if (deleteConfirmText.trim().toUpperCase() !== 'EXCLUIR') {
      setAccountNotice('Digite EXCLUIR em letras maiúsculas para confirmar a exclusão definitiva.');
      return;
    }
    setDeletingAccount(true);
    setAccountNotice(null);
    try {
      await deleteAccount();
      onAccountDeleted();
    } catch (err) {
      setAccountNotice(err instanceof Error ? err.message : 'Não foi possível excluir a conta.');
      setDeletingAccount(false);
    }
  }

  async function handleShareMedal(key: string) {
    setSharingKey(key);
    setMedalShareNotice(null);
    try {
      await onShareAchievement(key);
      setMedalShareNotice('Conquista compartilhada no Hub da Comunidade!');
    } catch (err) {
      setMedalShareNotice(err instanceof Error ? err.message : 'Erro ao compartilhar medalha.');
    } finally {
      setSharingKey(null);
    }
  }

  function toggleWidget(id: WidgetId) {
    setPrefs((prev) => {
      const exists = prev.widgets.includes(id);
      const next = exists ? prev.widgets.filter((w) => w !== id) : [...prev.widgets, id];
      return { ...prev, widgets: next.length > 0 ? next : [id] };
    });
  }

  function moveWidget(id: WidgetId, direction: -1 | 1) {
    setPrefs((prev) => {
      const idx = prev.widgets.indexOf(id);
      if (idx < 0) return prev;
      const target = idx + direction;
      if (target < 0 || target >= prev.widgets.length) return prev;
      const copy = [...prev.widgets];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return { ...prev, widgets: copy };
    });
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    setSaveError(null);
    try {
      const cleanName = fullName.trim();
      if (cleanName.length < 2) {
        setSaveError('Informe um nome com ao menos 2 caracteres.');
        return;
      }
      // Mescla apenas os campos editados no Perfil sobre user.preferences (nunca sobrescreve routineMode ou careProfile)
      const mergedPrefs: UserPreferences = {
        ...user.preferences,
        theme: prefs.theme,
        accent: prefs.accent,
        widgets: prefs.widgets,
        wakeUpTarget: prefs.wakeUpTarget,
        reminderEnabled: prefs.reminderEnabled,
        reminderTime: prefs.reminderTime,
        shareAchievements: prefs.shareAchievements,
        careProfile: user.preferences.careProfile
          ? {
              ...user.preferences.careProfile,
              wakeUpGoalTime: prefs.wakeUpTarget || user.preferences.careProfile.wakeUpGoalTime,
            }
          : user.preferences.careProfile,
      };
      await onSaveProfile({ fullName: cleanName, bio: bio.trim().slice(0, 320), avatar, preferences: mergedPrefs });
      setSavedNotice('Avatar, tema, widgets e preferências salvos e sincronizados.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Erro ao salvar perfil. Tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  async function handleChangePassword() {
    setPwdMsg(null);
    if (!currentPassword || !newPassword) {
      setPwdMsg({ type: 'err', text: 'Preencha sua senha atual e a nova senha.' });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPwdMsg({ type: 'err', text: 'A confirmação da nova senha não confere.' });
      return;
    }
    setPwdSaving(true);
    try {
      await changeOwnPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setShowPasswordForm(false);
      setPwdMsg({ type: 'ok', text: 'Senha alterada e sincronizada com sucesso!' });
    } catch (err) {
      setPwdMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao alterar senha.',
      });
    } finally {
      setPwdSaving(false);
    }
  }

  return (
    <div className="space-y-4 sm:space-y-6">
    <form onSubmit={handleSave} className="space-y-4 sm:space-y-6">
      {/* Full Visual Cute Avatar Studio */}
      <section className="surface-card space-y-5 rounded-3xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="min-w-0">
            <h1 className="font-display text-xl font-semibold sm:text-2xl">Estúdio Visual do Avatar</h1>
            <p className="mt-0.5 text-xs opacity-75">
              Personalize rosto, olhos, nariz, orelhas, boca, expressões, cabelo, barba, roupas, sapatos, acessórios, cores e tamanho.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            {savedNotice && <span className="text-xs font-medium text-accent">{savedNotice}</span>}
            {saveError && <span className="text-xs font-semibold text-rose-400">{saveError}</span>}
            <button
              type="submit"
              disabled={saving}
              className="accent-glow-btn inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Salvando...' : 'Salvar Avatar & Perfil'}
            </button>
          </div>
        </div>

        <AvatarBuilderStudio
          value={avatar}
          onChange={setAvatar}
          ownedShopItemIds={user.preferences.goldWallet?.ownedItemIds}
          username={user.username}
          userFullName={fullName}
          userLevel={lvl.level}
          userXp={user.xp}
          userStreak={user.streak}
        />
      </section>

      <div className="grid grid-cols-1 gap-4 sm:gap-6 xl:grid-cols-12">
        {/* Bio, Themes, Widgets & Privacy */}
        <div className="min-w-0 space-y-4 sm:space-y-6 xl:col-span-6">
          <section className="surface-card space-y-4 rounded-3xl p-4 sm:p-6">
            <div className="flex items-center gap-2">
              <UserCheck className="h-5 w-5 text-accent" />
              <h2 className="font-display text-lg font-semibold">Identidade & Bio Pública</h2>
            </div>

            <div>
              <label htmlFor="prof-name" className="mb-1 block text-xs font-medium opacity-80">
                Nome de exibição
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div>
              <label htmlFor="prof-bio" className="mb-1 block text-xs font-medium opacity-80">
                Biografia &amp; Propósito Matinal
              </label>
              <textarea
                id="prof-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Conte sua meta de 30 dias, profissão ou horário em que realiza seu Protocolo de Ativação..."
                className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-2xl border p-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-start gap-2.5">
                <Shield className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                <div>
                  <p className="text-xs font-semibold">Compartilhar vitórias no Hub da Comunidade</p>
                  <p className="text-[11px] opacity-75">
                    Suas tarefas e diário íntimo permanecem sempre privados; apenas conquistas e medalhas vão para o feed quando ativado.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                aria-label="Permitir compartilhar conquistas na comunidade"
                checked={prefs.shareAchievements}
                onChange={(e) => setPrefs({ ...prefs, shareAchievements: e.target.checked })}
                className="h-5 w-5 shrink-0 accent-[var(--accent)]"
              />
            </div>
          </section>

          {/* Wake-up Target, Push, Alarms & Mobile System Permissions */}
          <section className="surface-card space-y-4 rounded-3xl p-4 sm:p-6">
            <div className="flex items-center gap-2">
              <BellRing className="h-5 w-5 text-accent" />
              <h2 className="font-display text-lg font-semibold">Despertar, Push &amp; Alarmes no Celular</h2>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="pref-wakeup" className="mb-1 block text-xs font-medium opacity-80">
                  Horário alvo ao despertar
                </label>
                <input
                  id="pref-wakeup"
                  type="time"
                  value={prefs.wakeUpTarget}
                  onChange={(e) => setPrefs({ ...prefs, wakeUpTarget: e.target.value })}
                  className="min-h-[42px] w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
              <div>
                <label htmlFor="pref-reminder-time" className="mb-1 block text-xs font-medium opacity-80">
                  Horário do lembrete diário
                </label>
                <input
                  id="pref-reminder-time"
                  type="time"
                  value={prefs.reminderTime}
                  onChange={(e) => setPrefs({ ...prefs, reminderTime: e.target.value })}
                  className="min-h-[42px] w-full rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-2xl border p-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <p className="text-xs font-semibold">Ativar lembretes motivacionais inteligentes</p>
                <p className="text-[11px] opacity-75">
                  Envia incentivo no horário escolhido e celebra automaticamente marcos de 50%, 100% e Metas de Ápice.
                </p>
              </div>
              <input
                type="checkbox"
                aria-label="Ativar lembrete motivacional diário"
                checked={prefs.reminderEnabled}
                onChange={(e) => setPrefs({ ...prefs, reminderEnabled: e.target.checked })}
                className="h-5 w-5 shrink-0 accent-[var(--accent)]"
              />
            </div>

            {/* 1. Push em Segundo Plano (sempre visível no celular e desktop) */}
            <div className="space-y-3 rounded-2xl border p-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-xs font-semibold">
                    <span>1. Push em Segundo Plano (App Fechado)</span>
                    {pushSubscribed && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                  </p>
                  <p className="mt-0.5 text-[11px] opacity-75">
                    {!webPushSupported
                      ? typeof navigator !== 'undefined' &&
                        (/iphone|ipad|ipod/i.test(navigator.userAgent) ||
                          (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
                        ? 'No iPhone/iPad (iOS 16.4+): toque em Compartilhar (↑) → Adicionar à Tela de Início e abra o Ruptura pelo ícone para habilitar o Push em 2º plano.'
                        : 'Web Push indisponível neste navegador — instale o app (PWA) ou use Chrome/Edge/Safari atualizado.'
                      : pushSubscribed
                        ? 'Dispositivo inscrito via VAPID · recebe alarmes e lembretes mesmo com o app fechado.'
                        : notifPermission === 'denied'
                          ? 'Permissão bloqueada no navegador. Libere em Configurações do Celular → Apps / Site → Notificações.'
                          : 'Ative para receber alarmes e lembretes direto na tela de bloqueio do celular.'}
                  </p>
                </div>
                {webPushSupported && (
                  <div className="flex flex-wrap items-center gap-2">
                    {pushSubscribed ? (
                      <>
                        <button
                          type="button"
                          disabled={pushBusy}
                          onClick={handleTestPush}
                          className="accent-glow-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
                        >
                          <Send className="h-3.5 w-3.5" />
                          Testar Push
                        </button>
                        <button
                          type="button"
                          disabled={pushBusy}
                          onClick={handleDisablePush}
                          className="inline-flex min-h-[38px] items-center rounded-xl border px-3 py-1.5 text-xs font-semibold hover:bg-white/5 disabled:opacity-60"
                          style={{ borderColor: 'var(--border-strong)' }}
                        >
                          Desativar
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        disabled={pushBusy || notifPermission === 'denied'}
                        onClick={handleEnablePush}
                        className="accent-glow-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold disabled:opacity-60"
                      >
                        <BellRing className="h-3.5 w-3.5" />
                        {pushBusy ? 'Ativando...' : 'Ativar Push Agora'}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {pushFeedback && <p className="text-xs font-medium text-accent">{pushFeedback}</p>}
            </div>

            {/* 2. Alarme Padrão, Sobreposição de Apps, Áudio Estéreo & Permissões do Celular */}
            <div className="space-y-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5">
              <div className="flex items-start gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300">
                  <Smartphone className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-amber-900 dark:text-amber-200 sm:text-sm">
                    2. Alarme Padrão, Sobreposição &amp; Permissões do Celular
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed opacity-85">
                    Configure sobreposição sobre outros apps, tela de bloqueio, bateria sem restrições, exceção no Não Perturbe e sincronização como despertador padrão no Android e iOS.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {onOpenPermissionsGuide && (
                  <button
                    type="button"
                    onClick={onOpenPermissionsGuide}
                    className="accent-glow-btn inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-3.5 py-2 text-xs font-bold"
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    Permissões &amp; Sobreposição
                  </button>
                )}

                {onNavigateTab && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('care')}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition hover:bg-white/10"
                    style={{ borderColor: 'var(--border-strong)' }}
                  >
                    <AlarmClock className="h-4 w-4 shrink-0 text-accent" />
                    Alarmes &amp; 24 Sons Estéreo
                  </button>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    const ok = await unlockAudioContext();
                    setAudioUnlocked(ok);
                    playNotificationSound(user.preferences.careProfile?.notificationSound ?? 'brisa_suave');
                  }}
                  className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:col-span-2 ${
                    audioUnlocked
                      ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                      : 'border-amber-500/45 bg-amber-500/15 text-amber-900 hover:bg-amber-500/25 dark:bg-black/20 dark:text-amber-200 dark:hover:bg-black/30'
                  }`}
                >
                  <Volume2 className="h-4 w-4 shrink-0" />
                  {audioUnlocked ? 'Áudio Estéreo Desbloqueado ✓ (Testar Som)' : 'Desbloquear & Testar Áudio Estéreo no Celular'}
                </button>
              </div>

              <ul className="space-y-1 border-t border-amber-300/20 pt-2 text-[11px] leading-relaxed opacity-85">
                <li>
                  <strong>Android:</strong> Configurações → Apps → Ruptura → <em>Bateria: Sem restrições</em> · <em>Notificações: Alta Prioridade + Tela de Bloqueio + Ignorar Não Perturbe</em> · <em>Aparecer sobre outros apps</em>.
                </li>
                <li>
                  <strong>iPhone / iOS:</strong> Instale na Tela de Início (Safari) · Ajustes → Notificações → Ruptura (<em>Persistente + Sons</em>) · Foco/Sono → <em>Permitir Ruptura</em>.
                </li>
              </ul>
            </div>

            <PWAInstallStatusCard />
          </section>
        </div>

        {/* Themes & Widgets (Right Column) */}
        <div className="min-w-0 space-y-4 sm:space-y-6 xl:col-span-6">
          {/* Theme & Accent Personalization */}
          <section className="surface-card space-y-4 rounded-3xl p-4 sm:p-6">
            <div className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-accent" />
              <h2 className="font-display text-lg font-semibold">Tema, Luz & Cores do App</h2>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {THEME_PRESETS.map((t) => {
                const selected = prefs.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setPrefs({ ...prefs, theme: t.id });
                      document.documentElement.setAttribute('data-theme', t.id);
                      if (t.isDark) {
                        document.documentElement.classList.add('dark');
                      } else {
                        document.documentElement.classList.remove('dark');
                      }
                    }}
                    className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${
                      selected ? 'border-accent-glow bg-accent-soft' : 'hover:bg-current/5'
                    }`}
                    style={!selected ? { borderColor: 'var(--border-subtle)' } : undefined}
                  >
                    <span
                      className="h-8 w-8 shrink-0 rounded-lg border border-white/20"
                      style={{ background: `linear-gradient(135deg, ${t.swatchBg} 50%, ${t.swatchSurface} 50%)` }}
                    />
                    <div>
                      <p className="text-xs font-semibold">{t.name}</p>
                      <p className="text-[11px] opacity-70">{t.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div>
              <span className="mb-2 block text-xs font-medium opacity-80">Cor de Destaque (Glow & Foco)</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {ACCENT_PRESETS.map((a) => {
                  const selected = prefs.accent === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setPrefs({ ...prefs, accent: a.id });
                        document.documentElement.setAttribute('data-accent', a.id);
                      }}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                        selected ? 'border-accent-glow bg-accent-soft' : ''
                      }`}
                      style={!selected ? { borderColor: 'var(--border-subtle)' } : undefined}
                    >
                      <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: a.color }} />
                      {a.name.split(' ')[0]}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Interactive Widgets Manager */}
          <section className="surface-card space-y-3 rounded-3xl p-4 sm:p-6">
            <h2 className="font-display text-lg font-semibold">Widgets Interativos da Página Inicial</h2>
            <div className="space-y-2">
              {[
                ...prefs.widgets
                  .map((id) => WIDGET_CATALOG.find((w) => w.id === id))
                  .filter((w): w is (typeof WIDGET_CATALOG)[number] => Boolean(w)),
                ...WIDGET_CATALOG.filter((w) => !prefs.widgets.includes(w.id)),
              ].map((w) => {
                const enabled = prefs.widgets.includes(w.id);
                return (
                  <div
                    key={w.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border p-3"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <button
                      type="button"
                      onClick={() => toggleWidget(w.id)}
                      className="flex flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          enabled ? 'border-transparent bg-[var(--accent)] text-[var(--accent-contrast)]' : ''
                        }`}
                        style={!enabled ? { borderColor: 'var(--border-strong)' } : undefined}
                      >
                        {enabled && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <div>
                        <p className="text-xs font-semibold">{w.label}</p>
                        <p className="text-[11px] opacity-70">{w.description}</p>
                      </div>
                    </button>
                    {enabled && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Mover ${w.label} para cima`}
                          onClick={() => moveWidget(w.id, -1)}
                          className="rounded-lg border p-2 hover:bg-white/5 sm:p-1.5"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Mover ${w.label} para baixo`}
                          onClick={() => moveWidget(w.id, 1)}
                          className="rounded-lg border p-2 hover:bg-white/5 sm:p-1.5"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-3 pt-3 sm:flex-row sm:items-center sm:justify-between">
              {saveError ? (
                <span className="text-xs font-semibold text-rose-400">{saveError}</span>
              ) : savedNotice ? (
                <span className="text-xs font-medium text-accent">{savedNotice}</span>
              ) : (
                <span className="hidden sm:inline" />
              )}
              <button
                type="submit"
                disabled={saving}
                className="accent-glow-btn flex min-h-[44px] w-full shrink-0 items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold whitespace-nowrap sm:min-h-0 sm:w-auto"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Salvando...' : 'Salvar Personalização'}
              </button>
            </div>
          </section>
        </div>
      </div>
    </form>

      {/* Atalhos Rápidos de Reconfiguração Pós-Onboarding + Segurança & Senha */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {onNavigateTab && (
          <section className="surface-card space-y-3 rounded-3xl p-4 sm:p-6">
            <div className="flex items-center gap-2">
              <BellRing className="h-5 w-5 text-accent" />
              <h2 className="font-display text-lg font-semibold">Reconfigurar Rotina & Cuidado</h2>
            </div>
            <p className="text-xs leading-relaxed opacity-75">
              Ajuste quando quiser suas pessoas amadas, alarmes anti-sabotagem, sons, horários de silêncio, tarefas e metas.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('care')}
                className="accent-glow-btn min-h-[42px] rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Pessoas Amadas, Sons & Alarmes
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('tasks')}
                className="min-h-[42px] rounded-xl border px-4 py-2 text-xs font-semibold transition hover:bg-white/5"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                Hábitos, Tarefas & Metas
              </button>
            </div>
          </section>
        )}

        <section className="surface-card space-y-3 rounded-3xl p-4 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-accent" />
              <h2 className="font-display text-lg font-semibold">Segurança & Alterar Senha</h2>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowPasswordForm((v) => !v);
                setPwdMsg(null);
              }}
              className="min-h-[38px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:bg-white/5"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              {showPasswordForm ? 'Fechar' : 'Alterar Senha'}
            </button>
          </div>
          {pwdMsg && (
            <p className={`text-xs font-semibold ${pwdMsg.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'}`}>
              {pwdMsg.text}
            </p>
          )}
          {showPasswordForm && (
            <div className="space-y-2.5 pt-1">
              <input
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Senha atual"
                className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
              <input
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nova senha (8+ chars, maiúscula, número e símbolo)"
                className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
              <input
                type="password"
                autoComplete="new-password"
                value={confirmNewPassword}
                onChange={(e) => setConfirmNewPassword(e.target.value)}
                placeholder="Confirme a nova senha"
                className="w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none focus:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-strong)' }}
              />
              <button
                type="button"
                disabled={pwdSaving}
                onClick={() => void handleChangePassword()}
                className="accent-glow-btn min-h-[42px] w-full rounded-xl px-4 py-2 text-xs font-semibold sm:w-auto"
              >
                {pwdSaving ? 'Atualizando senha...' : 'Salvar Nova Senha'}
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Full Medal Showcase Section */}
      <section className="surface-card rounded-3xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Award className="h-5 w-5 text-accent" />
            <h2 className="font-display text-xl font-semibold">Vitrine de Conquistas & Medalhas</h2>
          </div>
          <span className="font-mono-tabular text-xs font-semibold text-accent">
            {medals.filter((m) => m.unlockedAt).length} de {medals.length} desbloqueadas
          </span>
        </div>
        {medalShareNotice && <p className="mt-2 text-xs font-medium text-accent">{medalShareNotice}</p>}

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {medals.map((m) => {
            const unlocked = Boolean(m.unlockedAt);
            const shareItem = shareableAchievements.find((a) => a.medalCode === m.code);
            return (
              <div
                key={m.code}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition-transform duration-200 hover:-translate-y-0.5 ${
                  unlocked ? 'medal-shine-container border-accent-glow bg-accent-soft' : 'opacity-75'
                }`}
                style={!unlocked ? { borderColor: 'var(--border-subtle)' } : undefined}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tabular text-[11px] font-bold text-accent uppercase">
                      {m.tier}
                    </span>
                    {unlocked ? (
                      <Award className="h-4 w-4 text-accent" />
                    ) : (
                      <Lock className="h-4 w-4 opacity-60" />
                    )}
                  </div>
                  <h3 className="mt-2 text-sm font-semibold">{m.title}</h3>
                  <p className="mt-1 text-xs leading-relaxed opacity-80">{m.description}</p>
                </div>

                {unlocked && shareItem && user.preferences.shareAchievements && (
                  <div className="mt-3 border-t pt-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
                    {shareItem.alreadyShared ? (
                      <span className="font-mono-tabular inline-flex items-center gap-1.5 text-[11px] font-semibold text-accent">
                        <Check className="h-3.5 w-3.5" />
                        Compartilhada este mês
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={sharingKey === shareItem.key}
                        onClick={() => handleShareMedal(shareItem.key)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold transition hover:bg-white/5"
                        style={{ borderColor: 'var(--border-strong)' }}
                      >
                        <Share2 className="h-3.5 w-3.5 text-accent" />
                        {sharingKey === shareItem.key ? 'Compartilhando...' : 'Compartilhar'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Direct User Feedback to Admin */}
      <section className="surface-card space-y-4 rounded-3xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MessageSquarePlus className="h-5 w-5 text-accent" />
            <div>
              <h2 className="font-display text-lg font-semibold">Feedback &amp; Sugestões ao Administrador</h2>
              <p className="text-xs opacity-75">
                Sua mensagem vai diretamente para a central do Administrador (sugestões, melhorias, elogios ou relatos de bugs).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowFeedbackForm((v) => !v)}
            className="accent-glow-btn inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition active:scale-95"
          >
            <MessageSquarePlus className="h-4 w-4" />
            {showFeedbackForm ? 'Fechar Formulário' : 'Novo Feedback'}
          </button>
        </div>

        {fbNotice && !showFeedbackForm && (
          <p className="text-xs font-medium text-accent">{fbNotice}</p>
        )}

        {showFeedbackForm && (
        <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium opacity-80">Categoria</label>
            <select
              value={fbCategory}
              onChange={(e) => setFbCategory(e.target.value as FeedbackCategory)}
              className="min-h-[40px] w-full rounded-xl border bg-transparent px-3 py-2 text-xs outline-none focus:border-[var(--accent)]"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <option value="sugestao" style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}>Sugestão de Melhoria</option>
              <option value="elogio" style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}>Elogio</option>
              <option value="bug" style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}>Relatar Problema / Bug</option>
              <option value="duvida" style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}>Dúvida</option>
              <option value="outro" style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-primary)' }}>Outro</option>
            </select>
          </div>

          <div>
            <span className="mb-1 block text-xs font-medium opacity-80">Sua Avaliação do App</span>
            <div className="flex items-center gap-1.5 pt-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setFbRating(star)}
                  className="rounded-lg p-1.5 transition hover:scale-110"
                  aria-label={`Avaliar com ${star} estrelas`}
                >
                  <Star
                    className={`h-5 w-5 ${
                      star <= fbRating ? 'fill-amber-400 text-amber-400' : 'opacity-40'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <textarea
            rows={3}
            value={fbMessage}
            onChange={(e) => setFbMessage(e.target.value)}
            placeholder="Escreva aqui seu feedback, ideia ou mensagem para o Administrador..."
            className="w-full rounded-xl border bg-transparent px-3.5 py-2 text-xs outline-none focus:border-[var(--accent)]"
            style={{ borderColor: 'var(--border-strong)' }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {fbNotice ? (
            <span className="text-xs font-medium text-accent">{fbNotice}</span>
          ) : (
            <span className="text-[11px] opacity-65">Sincronizado em tempo real com o painel administrativo.</span>
          )}
          <button
            type="button"
            disabled={fbSending}
            onClick={async () => {
              if (fbMessage.trim().length < 4) {
                setFbNotice('Escreva pelo menos uma frase curta para enviar o feedback.');
                return;
              }
              setFbSending(true);
              setFbNotice(null);
              try {
                const res = await submitUserFeedback({
                  category: fbCategory,
                  rating: fbRating,
                  message: fbMessage.trim(),
                });
                setFbMessage('');
                onFeedbacksUpdated?.(res.feedbacks);
                setFbNotice('Feedback enviado com sucesso ao Administrador!');
                setShowFeedbackForm(false);
              } catch (err) {
                setFbNotice(err instanceof Error ? err.message : 'Erro ao enviar feedback.');
              } finally {
                setFbSending(false);
              }
            }}
            className="accent-glow-btn inline-flex min-h-[38px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold disabled:opacity-60"
          >
            <Send className="h-3.5 w-3.5" />
            {fbSending ? 'Enviando...' : 'Enviar Feedback'}
          </button>
        </div>
        </div>
        )}

        {myFeedbacks.length > 0 && (
          <div className="space-y-2 border-t pt-3" style={{ borderColor: 'var(--border-subtle)' }}>
            <p className="text-xs font-semibold opacity-80">Seus feedbacks enviados ({myFeedbacks.length})</p>
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {myFeedbacks.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border p-3 text-xs space-y-1"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold uppercase text-accent text-[10px]">
                      {item.category} • {item.rating}★
                    </span>
                    <span className="text-[10px] opacity-70 uppercase">Status: {item.status}</span>
                  </div>
                  <p className="opacity-90">{item.message}</p>
                  {item.adminNotes && (
                    <p className="mt-1 rounded-lg bg-accent-soft px-2.5 py-1.5 text-[11px] font-medium text-accent">
                      Resposta do Admin: {item.adminNotes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* LGPD Privacy, Export & Permanent Account Deletion */}
      <section className="surface-card space-y-4 rounded-3xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-accent" />
            <div>
              <h2 className="font-display text-lg font-semibold">Privacidade & Dados da Conta (LGPD)</h2>
              <p className="text-xs opacity-75">
                Exporte seu histórico completo (diário, metas, tarefas e registros) ou encerre sua conta permanentemente.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={exportingData}
              onClick={handleExportArchive}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition hover:bg-white/5 disabled:opacity-60"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <Download className="h-4 w-4 text-accent" />
              {exportingData ? 'Gerando JSON...' : 'Exportar Meus Dados (JSON)'}
            </button>

            <button
              type="button"
              onClick={() => {
                setDeleteConfirmOpen((prev) => !prev);
                setDeleteConfirmText('');
                setAccountNotice(null);
              }}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-red-500/40 px-4 py-2 text-xs font-semibold text-red-400 transition hover:bg-red-500/10"
            >
              <Trash2 className="h-4 w-4" />
              Excluir Minha Conta
            </button>
          </div>
        </div>

        {accountNotice && <p className="text-xs font-medium text-accent">{accountNotice}</p>}

        {deleteConfirmOpen && (
          <div className="space-y-3 rounded-2xl border border-red-500/40 bg-red-500/5 p-4">
            <p className="text-xs leading-relaxed">
              Esta ação apaga permanentemente sua conta, diário pessoal privado, tarefas, metas e inscrições no Supabase e neste servidor. Digite{' '}
              <strong className="font-mono-tabular text-red-400">EXCLUIR</strong> para confirmar:
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="Digite EXCLUIR"
                aria-label="Confirmação para excluir conta"
                className="min-h-[40px] flex-1 rounded-xl border bg-transparent px-3.5 py-2 text-sm outline-none focus:border-red-400"
                style={{ borderColor: 'var(--border-strong)' }}
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={handleConfirmDeleteAccount}
                  className="min-h-[40px] rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-500 disabled:opacity-60"
                >
                  {deletingAccount ? 'Excluindo...' : 'Confirmar Exclusão'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteConfirmOpen(false);
                    setDeleteConfirmText('');
                  }}
                  className="min-h-[40px] rounded-xl border px-3 py-2 text-xs font-semibold hover:bg-white/5"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
