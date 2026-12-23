import { useCallback, useEffect, useState } from 'react';
import {
  AlarmClock,
  BatteryCharging,
  Bell,
  CheckCircle2,
  Download,
  ExternalLink,
  Layers,
  RefreshCw,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import {
  getNativeAlarmPermissions,
  openNativePermissionScreen,
  type NativeAlarmPermissionStatus,
  type NativePermissionTarget,
} from '../lib/nativeAlarmBridge';
import { openNativeGuideChannelSettings } from '../lib/guideNotificationEngine';

interface NativeAlarmPermissionsCardProps {
  compact?: boolean;
  onRequestWebPush?: () => Promise<void> | void;
  onStatusChange?: (status: NativeAlarmPermissionStatus) => void;
}

export function NativeAlarmPermissionsCard({
  compact = false,
  onRequestWebPush,
  onStatusChange,
}: NativeAlarmPermissionsCardProps) {
  const [status, setStatus] = useState<NativeAlarmPermissionStatus | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refreshStatus = useCallback(async () => {
    setRefreshing(true);
    try {
      const next = await getNativeAlarmPermissions();
      setStatus(next);
      onStatusChange?.(next);
    } finally {
      setRefreshing(false);
    }
  }, [onStatusChange]);

  useEffect(() => {
    void refreshStatus();
    const onResume = () => {
      if (document.visibilityState === 'visible') {
        void refreshStatus();
      }
    };
    document.addEventListener('visibilitychange', onResume);
    window.addEventListener('focus', onResume);
    return () => {
      document.removeEventListener('visibilitychange', onResume);
      window.removeEventListener('focus', onResume);
    };
  }, [refreshStatus]);

  async function handleOpen(target: NativePermissionTarget) {
    if (status && !status.isNativeApp && target === 'notifications' && onRequestWebPush) {
      await onRequestWebPush();
      await refreshStatus();
      return;
    }
    await openNativePermissionScreen(target);
    window.setTimeout(() => {
      void refreshStatus();
    }, 800);
  }

  const isAndroid = Boolean(status?.isNativeAndroid);
  const isIos = Boolean(status?.isNativeIos);
  const isNative = Boolean(status?.isNativeApp);

  const items: Array<{
    key: NativePermissionTarget;
    title: string;
    benefit: string;
    granted: boolean;
    buttonLabel: string;
    Icon: typeof AlarmClock;
    androidOnly?: boolean;
    nativeOnly?: boolean;
  }> = [
    {
      key: 'exact_alarm',
      title: '1. Alarme Padrão & Disparo Exato (Sem Atraso)',
      benefit:
        'Permite que o Ruptura substitua o alarme do sistema e dispare no segundo exato — mesmo sem internet ou com a tela desligada.',
      granted: Boolean(status?.exactAlarm),
      buttonLabel: isAndroid
        ? 'Liberar Alarmes Exatos no Android'
        : isIos
          ? 'Autorizar Alarmes Locais no iOS'
          : 'Ativar Notificações de Alarme',
      Icon: AlarmClock,
      nativeOnly: true,
    },
    {
      key: 'overlay',
      title: '2. Sobrepor Todos os Apps & Acordar Tela Bloqueada',
      benefit:
        'Faz o Ruptura acender a tela bloqueada e abrir em tela cheia por cima de qualquer aplicativo na hora do alarme (muito além de uma notificação comum).',
      granted: Boolean(status?.overlay),
      buttonLabel: 'Abrir "Sobrepor Outros Apps" no Sistema',
      Icon: Layers,
      androidOnly: true,
    },
    ...(isAndroid && status && !status.fullScreenIntent
      ? [
          {
            key: 'full_screen_intent' as NativePermissionTarget,
            title: '2B. Intenção de Tela Cheia (Android 14+)',
            benefit:
              'Autoriza o Android 14/15/16 a abrir a tela do despertador diretamente sobre a tela de bloqueio.',
            granted: Boolean(status.fullScreenIntent),
            buttonLabel: 'Liberar Tela Cheia no Android 14+',
            Icon: Smartphone,
            androidOnly: true,
          },
        ]
      : []),
    {
      key: 'battery',
      title: '3. Segundo Plano, Áudio YouTube & Tela Desligada (Bateria Livre)',
      benefit:
        'Impede que o sistema desligue o Ruptura em segundo plano, mantendo alarmes, cronômetro fixo do Guia e áudio do YouTube tocando mesmo minimizado ou com a tela desligada.',
      granted: Boolean(status?.batteryOptimizationIgnored),
      buttonLabel: 'Liberar Segundo Plano (Sem Restrição)',
      Icon: BatteryCharging,
      androidOnly: true,
    },
    {
      key: 'notifications',
      title: isAndroid ? '4. Notificações & Canal de Alarme de Alta Prioridade' : '2. Notificações Sensíveis ao Tempo',
      benefit:
        'Ativa o canal sonoro de alarme com prioridade máxima para tocar mesmo com o aparelho em modo Foco/Não Perturbe.',
      granted: Boolean(status?.notifications),
      buttonLabel: isNative ? 'Configurar Notificações no Sistema' : 'Permitir Notificações Agora',
      Icon: Bell,
    },
    {
      key: 'install_packages',
      title: '5. Atualizações Diretas no App (Instalar desta Fonte)',
      benefit:
        'Permite que o Ruptura baixe e atualize novas versões diretamente por cima do aplicativo instalado, sem precisar abrir o navegador.',
      granted: Boolean(status?.installPackages),
      buttonLabel: 'Permitir Atualizações Diretas no App',
      Icon: Download,
      androidOnly: true,
    },
  ];

  // Itens androidOnly só aparecem no Android nativo; nativeOnly só aparecem no App Android/iOS
  const visibleItems = items.filter((it) => {
    if (it.androidOnly && !isAndroid) return false;
    if (it.nativeOnly && !isNative) return false;
    return true;
  });
  const grantedCount = visibleItems.filter((it) => it.granted).length;
  const firstPendingKey = visibleItems.find((it) => !it.granted)?.key ?? null;

  return (
    <div
      className={`rounded-3xl border ${compact ? 'p-3.5 sm:p-4' : 'p-4 sm:p-6'} space-y-3.5`}
      style={{
        borderColor: 'rgba(245, 158, 11, 0.35)',
        backgroundColor: 'var(--bg-card)',
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="min-w-0 flex-1">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-400 uppercase">
            <ShieldCheck className="h-3 w-3" />
            <span>
              {isAndroid
                ? 'Modo App Nativo Android · Controle Real do Sistema'
                : isIos
                  ? 'Modo App Nativo iOS · Alarmes Locais Offline'
                  : 'Permissões do Sistema · Alarme em Segundo Plano'}
            </span>
          </div>
          <h3 className="font-display mt-1.5 text-base font-extrabold sm:text-lg">
            Transforme o Ruptura no seu Alarme do Celular
          </h3>
        </div>

        <button
          type="button"
          onClick={() => void refreshStatus()}
          disabled={refreshing}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold opacity-85 transition hover:opacity-100"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          {grantedCount}/{visibleItems.length} ativas
        </button>
      </div>

      {!isNative && (
        <div className="rounded-2xl border border-sky-400/35 bg-sky-500/10 px-3.5 py-2.5 text-[11px] leading-relaxed">
          <p className="font-bold text-sky-300">
            <Smartphone className="mr-1 inline h-3.5 w-3.5" />
            Você está acessando via Navegador/PWA
          </p>
          <p className="mt-0.5 opacity-85">
            No aplicativo instalado pela <strong>Play Store / APK Android</strong>, os botões abaixo
            abrem diretamente as telas oficiais do sistema Android (<em>Sobrepor outros apps</em>, <em>Bateria
            sem restrições</em> e <em>Alarmes exatos</em>) para acordar a tela bloqueada por cima de tudo. No
            navegador, ative as notificações abaixo e instale o app na tela inicial.
          </p>
        </div>
      )}

      {isIos && (
        <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 px-3.5 py-2.5 text-[11px] leading-relaxed">
          <p className="font-bold text-amber-300">Limite Oficial do iOS (iPhone)</p>
          <p className="mt-0.5 opacity-85">
            A Apple não permite que apps de terceiros abram em tela cheia sobre a tela bloqueada sem
            toque. Ativando as notificações locais abaixo, o Ruptura agenda alarmes offline no seu
            iPhone com prioridade <strong>Sensível ao Tempo</strong> atravessando o modo Foco.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {visibleItems.map((item) => {
          const Icon = item.Icon;
          const isNextStep = !item.granted && item.key === firstPendingKey;
          return (
            <div
              key={item.key}
              className={`flex flex-col justify-between gap-2.5 rounded-2xl border p-3 transition ${
                item.granted
                  ? 'border-emerald-500/45 bg-emerald-500/10'
                  : isNextStep
                    ? 'border-amber-400/75 bg-amber-500/15 shadow-[0_0_24px_rgba(245,158,11,0.18)]'
                    : 'border-white/10 bg-black/15'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        item.granted ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    />
                    <p className="text-xs font-extrabold leading-snug">{item.title}</p>
                  </div>
                  {item.granted ? (
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-extrabold text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      Ativo
                    </span>
                  ) : isNextStep ? (
                    <span className="shrink-0 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
                      Faça agora
                    </span>
                  ) : (
                    <span className="shrink-0 rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                      Pendente
                    </span>
                  )}
                </div>
                <p className="text-[11px] leading-relaxed opacity-80">{item.benefit}</p>
              </div>

              <button
                type="button"
                disabled={!isNative && item.key !== 'notifications'}
                onClick={() => void handleOpen(item.key)}
                className={`inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-[11px] font-extrabold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${
                  item.granted
                    ? 'border border-emerald-400/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                    : 'accent-glow-btn'
                }`}
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span>{item.granted ? 'Revisar no Sistema' : item.buttonLabel}</span>
              </button>
            </div>
          );
        })}
      </div>

      {isAndroid && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void openNativeGuideChannelSettings()}
            className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-[11px] font-extrabold text-amber-200 transition hover:bg-amber-500/20 active:scale-[0.99]"
          >
            <Bell className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span className="truncate">Canal Fixo do Guia</span>
            <ExternalLink className="h-3 w-3 shrink-0 opacity-80" />
          </button>
          <button
            type="button"
            onClick={() => void handleOpen('default_apps')}
            className="inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-2xl border border-sky-400/35 bg-sky-500/10 px-3 py-2 text-[11px] font-extrabold text-sky-200 transition hover:bg-sky-500/20 active:scale-[0.99]"
          >
            <AlarmClock className="h-3.5 w-3.5 shrink-0 text-sky-300" />
            <span className="truncate">Apps Padrão / Alarme</span>
            <ExternalLink className="h-3 w-3 shrink-0 opacity-80" />
          </button>
        </div>
      )}

      {isNative && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => void handleOpen('app_settings')}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-semibold opacity-80 transition hover:opacity-100"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Abrir Todas as Configurações do App no Sistema
          </button>
        </div>
      )}
    </div>
  );
}
