import { useEffect, useState } from 'react';
import {
  AlarmClock,
  Bell,
  CheckCircle2,
  Download,
  ShieldCheck,
  Smartphone,
  Volume2,
  X,
} from 'lucide-react';
import { getActivePushSubscription, isWebPushSupported, subscribeToWebPush } from '../lib/pushClient';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { isAudioContextRunning, playNotificationSound, unlockAudioContext } from '../utils/soundEngine';
import {
  hasMissingCriticalNativePermissions,
  isNativePlatformApp,
  type NativeAlarmPermissionStatus,
} from '../lib/nativeAlarmBridge';
import { NativeAlarmPermissionsCard } from './NativeAlarmPermissionsCard';
import { acquireBodyScrollLock } from '../utils/scrollLock';

export const ALARM_PERMS_ACK_KEY = 'ruptura_alarm_perms_configured_v1';

export function shouldPromptAlarmPermissions(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(ALARM_PERMS_ACK_KEY) !== '1';
  } catch {
    return false;
  }
}

interface AlarmPermissionsModalProps {
  open: boolean;
  mandatory?: boolean;
  onClose: () => void;
  onOpenAlarmsTab?: () => void;
}

export function AlarmPermissionsModal({
  open,
  mandatory = false,
  onClose,
  onOpenAlarmsTab,
}: AlarmPermissionsModalProps) {
  const { isInstallable, isInstalled, isIOS, platform, install } = usePWAInstall();
  const [nativeStatus, setNativeStatus] = useState<NativeAlarmPermissionStatus | null>(null);
  const [pushGranted, setPushGranted] = useState(
    typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMsg, setPushMsg] = useState<string | null>(null);
  const [audioOk, setAudioOk] = useState(isAudioContextRunning());

  const isIos = isIOS;
  const isAndroid = platform === 'android';
  const hasMissingNative = hasMissingCriticalNativePermissions(nativeStatus);
  const isStrictBlocking = mandatory && isNativePlatformApp() && hasMissingNative;

  useEffect(() => {
    if (!open) return;
    setPushGranted(typeof Notification !== 'undefined' && Notification.permission === 'granted');
    setAudioOk(isAudioContextRunning());
    void getActivePushSubscription()
      .then((sub) => setPushSubscribed(Boolean(sub)))
      .catch(() => setPushSubscribed(false));

    const releaseScrollLock = acquireBodyScrollLock();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isStrictBlocking) onClose();
    };
    const onCloseTopModal = (ev: Event) => {
      ev.preventDefault();
      if (!isStrictBlocking) onClose();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('ruptura:close-top-modal', onCloseTopModal);
    return () => {
      releaseScrollLock();
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('ruptura:close-top-modal', onCloseTopModal);
    };
  }, [open, onClose, isStrictBlocking]);

  if (!open) return null;

  async function handleRequestPush() {
    setPushBusy(true);
    setPushMsg(null);
    try {
      const res = await subscribeToWebPush();
      if (res.ok) {
        setPushGranted(true);
        setPushSubscribed(true);
        setPushMsg('Permissão concedida! Notificações e alarmes em segundo plano ativados.');
      } else {
        setPushMsg(res.message || 'Autorize as notificações nas configurações do navegador.');
      }
    } catch {
      setPushMsg('Não foi possível solicitar permissão agora.');
    } finally {
      setPushBusy(false);
    }
  }

  async function handleUnlockAudio() {
    const ok = await unlockAudioContext();
    setAudioOk(ok);
    playNotificationSound('brisa_suave');
  }

  function handleMarkAllConfigured() {
    try {
      window.localStorage.setItem(ALARM_PERMS_ACK_KEY, '1');
    } catch {
      // ignore
    }
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Permissões e configuração do alarme padrão no celular"
      onClick={() => {
        if (!isStrictBlocking) onClose();
      }}
      className="fixed inset-0 z-[82] flex items-end justify-center p-0 sm:items-center sm:p-4"
      style={{
        backgroundColor: '#080c18',
        backgroundImage:
          'radial-gradient(circle at 50% 18%, rgba(245, 158, 11, 0.20) 0%, transparent 52%), radial-gradient(circle at 80% 85%, rgba(56, 189, 248, 0.14) 0%, transparent 48%), linear-gradient(165deg, #0d1324 0%, #080c18 100%)',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="surface-elevated mobile-sheet-pad relative flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border shadow-2xl sm:rounded-3xl"
        style={{ borderColor: 'var(--border-strong)' }}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between gap-3 border-b px-5 py-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold sm:text-lg">
                Permissões para Alarme Padrão no Celular
              </h2>
              <p className="mt-0.5 text-xs opacity-75">
                Ative as permissões abaixo para o despertador do Ruptura tocar alto e com prioridade máxima.
              </p>
            </div>
          </div>
          {!isStrictBlocking && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border opacity-75 hover:opacity-100"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Checklist Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-5">
          {isStrictBlocking && (
            <div className="rounded-2xl border border-amber-400/55 bg-amber-500/15 px-3.5 py-2.5 text-xs leading-relaxed text-amber-100">
              <p className="font-extrabold text-amber-300">
                ⚠️ Permissões obrigatórias pendentes neste dispositivo
              </p>
              <p className="mt-0.5 text-[11px] opacity-90">
                Detectamos que uma ou mais permissões do sistema ainda não estão ativas (comum após instalar ou reinstalar o app). Siga os passos destacados com <strong>"Faça agora"</strong> abaixo — o checklist atualiza automaticamente quando você voltar.
              </p>
            </div>
          )}

          {/* Permissões Nativas do Sistema (Android APK/AAB e iOS) */}
          <NativeAlarmPermissionsCard
            compact
            onRequestWebPush={handleRequestPush}
            onStatusChange={setNativeStatus}
          />

          {/* 1. Push & Notificações (Web/PWA — no app nativo já é gerenciado pelo NativeAlarmPermissionsCard) */}
          {!isNativePlatformApp() && (
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-xs font-bold sm:text-sm">
                <Bell className="h-4 w-4 text-accent" />
                1. Notificações &amp; Push em Segundo Plano
                {pushGranted && pushSubscribed && (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                )}
              </p>
              <p className="mt-0.5 text-[11px] opacity-75">
                Obrigatório para disparar alarmes e lembretes mesmo com o app minimizado ou tela bloqueada.
              </p>
              {pushMsg && <p className="mt-1 text-[11px] font-semibold text-amber-300">{pushMsg}</p>}
            </div>
            {isWebPushSupported() ? (
              <button
                type="button"
                disabled={pushBusy}
                onClick={handleRequestPush}
                className={`min-h-[40px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  pushGranted && pushSubscribed
                    ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                    : 'accent-glow-btn'
                }`}
              >
                {pushBusy
                  ? 'Solicitando...'
                  : pushGranted && pushSubscribed
                    ? 'Ativado ✓'
                    : 'Autorizar Agora'}
              </button>
            ) : (
              <span className="text-[11px] font-semibold text-amber-300">
                {isIos ? 'Instale na Tela de Início primeiro' : 'Navegador sem Push'}
              </span>
            )}
          </div>
          )}

          {/* 2. Áudio Desbloqueado */}
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-xs font-bold sm:text-sm">
                <Volume2 className="h-4 w-4 text-accent" />
                2. Som de Alarme &amp; Vibração
                {audioOk && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
              </p>
              <p className="mt-0.5 text-[11px] opacity-75">
                Desbloqueia o motor de áudio de alta potência para os 24 toques exclusivos do despertador.
              </p>
            </div>
            <button
              type="button"
              onClick={handleUnlockAudio}
              className={`min-h-[40px] shrink-0 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                audioOk
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                  : 'border-accent bg-accent/15 text-accent hover:bg-accent/25'
              }`}
            >
              {audioOk ? 'Áudio Liberado ✓' : 'Liberar Áudio'}
            </button>
          </div>

          {/* 3. Instalar PWA na Tela de Início (oculto quando já rodando no app nativo Android/iOS) */}
          {!isNativePlatformApp() && (
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-xs font-bold sm:text-sm">
                <Download className="h-4 w-4 text-accent" />
                {isAndroid ? '3. App Nativo Android (.APK)' : '3. App Instalado na Tela de Início'}
                {!isAndroid && isInstalled && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
              </p>
              <p className="mt-0.5 text-[11px] opacity-75">
                {isAndroid
                  ? 'Baixe e instale o aplicativo nativo (.APK) do Ruptura para liberar alarme real, áudio em 2º plano e notificação fixa.'
                  : isInstalled
                    ? 'App instalado em modo tela cheia com suporte completo a notificações.'
                    : isIos
                      ? 'No Safari do iPhone: toque em Compartilhar (↑) → "Adicionar à Tela de Início" e abra pelo ícone.'
                      : 'Instale o Ruptura como aplicativo para receber notificações prioritárias em tela cheia.'}
              </p>
            </div>
            {isAndroid ? (
              <a
                href="/api/downloads/android-apk"
                download="Ruptura-Android.apk"
                className="accent-glow-btn inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-xl px-3.5 py-2 text-xs font-bold"
              >
                Baixar APK
              </a>
            ) : (
              !isInstalled && isInstallable && (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="accent-glow-btn min-h-[40px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold"
                >
                  Instalar App
                </button>
              )
            )}
          </div>
          )}

          {/* 4. Permissões nas Configurações do Aparelho (Sobreposição, Bateria, Alarme Padrão) */}
          <div
            className="space-y-2.5 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5"
          >
            <p className="flex items-center gap-2 text-xs font-bold text-amber-200 sm:text-sm">
              <Smartphone className="h-4 w-4 text-amber-300" />
              4. Configurações no Sistema ({isIos ? 'iPhone / iOS' : isAndroid ? 'Android' : 'Android & iOS'})
            </p>
            {isIos ? (
              <ol className="list-decimal space-y-1 pl-4 text-[11px] leading-relaxed opacity-90">
                <li>Abra <strong>Ajustes → Notificações → Ruptura</strong> e ative <strong>Permitir Notificações</strong> com estilo <strong>Persistente</strong> + <strong>Sons</strong>.</li>
                <li>Em <strong>Ajustes → Foco → Sono / Não Perturbe → Apps</strong>, adicione o <strong>Ruptura</strong> nas exceções permitidas.</li>
                <li>Na aba <em>Alarmes</em>, clique em <strong>Sincronizar no Celular (.ics)</strong> para reforçar o despertar no sistema iOS.</li>
              </ol>
            ) : (
              <ol className="list-decimal space-y-1 pl-4 text-[11px] leading-relaxed opacity-90">
                <li>Em <strong>Configurações → Apps → Ruptura → Bateria</strong>, selecione <strong>Sem restrições</strong> (impede o sistema de pausar o alarme).</li>
                <li>Em <strong>Notificações → Ruptura</strong>, ative <strong>Alta Prioridade</strong>, <strong>Exibir na tela de bloqueio</strong> e <strong>Ignorar Não Perturbe</strong>.</li>
                <li>Em <strong>Acesso Especial → Aparecer sobre outros apps</strong> (se disponível), autorize o Ruptura/Navegador e use <strong>Sincronizar (.ics)</strong> na aba Alarmes como reforço nativo.</li>
              </ol>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3.5"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAlarmsTab?.();
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold hover:bg-white/5"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            <AlarmClock className="h-4 w-4 text-accent" />
            Escolher Sons &amp; Alarmes
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-xl border px-3 py-2 text-xs font-semibold opacity-75 hover:opacity-100"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {isStrictBlocking ? 'Pular por agora' : 'Depois'}
            </button>
            <button
              type="button"
              disabled={isStrictBlocking}
              onClick={handleMarkAllConfigured}
              className="accent-glow-btn min-h-[42px] rounded-xl px-4 py-2 text-xs font-extrabold disabled:cursor-not-allowed disabled:opacity-45"
            >
              {isStrictBlocking ? 'Conclua as etapas acima' : 'Já configurei tudo ✓'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
