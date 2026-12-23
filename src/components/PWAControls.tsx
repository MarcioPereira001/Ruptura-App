import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  CheckCircle2,
  Download,
  Laptop,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { isNativePlatformApp } from '../lib/nativeAlarmBridge';
import type { PwaPlatform } from '../lib/pwaInstallStore';
import { acquireBodyScrollLock } from '../utils/scrollLock';

const ANDROID_APK_DOWNLOAD_PATH = '/api/downloads/android-apk';

function triggerAndroidApkDownload() {
  if (typeof document === 'undefined') return;
  const a = document.createElement('a');
  a.href = ANDROID_APK_DOWNLOAD_PATH;
  a.download = 'Ruptura-Android.apk';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

const TOP_BANNER_DURATION_MS = 7000;
let topPromptCollapsedThisLoad = false;

function PWAInstallGuideModal({
  platform,
  osLabel,
  isInstallable,
  onTryNativeInstall,
  onClose,
}: {
  platform: PwaPlatform;
  osLabel: string;
  isInstallable: boolean;
  onTryNativeInstall: () => Promise<boolean> | boolean | void;
  onClose: () => void;
}) {
  const isIOS = platform === 'ios-safari' || platform === 'ios-chrome' || platform === 'ios-other';
  const isAndroid = platform === 'android';
  const isMacSafari = platform === 'mac-safari';

  useEffect(() => {
    const releaseScrollLock = acquireBodyScrollLock();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      releaseScrollLock();
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const modalContent = (
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Como instalar o aplicativo Ruptura"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="surface-elevated mobile-sheet-pad max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl sm:p-6"
        style={{ borderColor: 'var(--border-strong)' }}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              {isIOS || isAndroid ? (
                <Smartphone className="h-5 w-5" />
              ) : (
                <Laptop className="h-5 w-5" />
              )}
            </span>
            <div>
              <span className="font-mono-tabular text-[10px] font-bold text-accent uppercase">
                Dispositivo detectado: {osLabel}
              </span>
              <h3 className="font-display text-lg font-semibold leading-tight">
                {isIOS
                  ? 'Instalar no iPhone / iPad (iOS)'
                  : isAndroid
                    ? 'Instalar no Android'
                    : isMacSafari
                      ? 'Instalar no Mac (Safari)'
                      : 'Instalar no Computador (PC)'}
              </h3>
            </div>
          </div>
          <button
            type="button"
            aria-label="Fechar instruções de instalação"
            onClick={onClose}
            className="rounded-xl p-1.5 opacity-70 transition hover:bg-white/5 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          className="mt-4 space-y-2.5 rounded-2xl border p-3.5 text-xs leading-relaxed"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
        >
          {platform === 'ios-safari' && (
            <>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">1.</span>
                <span>
                  Toque no botão <strong>Compartilhar</strong> (<Share className="mx-0.5 inline h-3.5 w-3.5 text-accent" />) na barra do Safari.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">2.</span>
                <span>
                  Role e selecione <strong>Adicionar à Tela de Início</strong>.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">3.</span>
                <span>
                  Confirme e abra o <strong>Ruptura</strong> direto pelo ícone na Tela Inicial (também libera notificações em 2º plano no iOS 16.4+).
                </span>
              </p>
            </>
          )}

          {(platform === 'ios-chrome' || platform === 'ios-other') && (
            <>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">1.</span>
                <span>
                  Toque em <strong>Compartilhar</strong> (<Share className="mx-0.5 inline h-3.5 w-3.5 text-accent" />) na barra de endereço e escolha <strong>Adicionar à Tela de Início</strong>.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">2.</span>
                <span>
                  Se preferir notificações Push completas no iOS, abra este link no <strong>Safari</strong> antes de adicionar à Tela de Início.
                </span>
              </p>
            </>
          )}

          {isAndroid && (
            <>
              <div className="mb-2.5 rounded-xl border border-emerald-400/45 bg-emerald-500/15 p-3">
                <p className="font-bold text-emerald-300">
                  ⚡ Aplicativo Nativo Android (.APK)
                </p>
                <p className="mt-0.5 text-[11px] opacity-90">
                  Baixe e instale o aplicativo nativo real do <strong>Ruptura</strong> para liberar o <strong>Alarme em 2º Plano</strong>, <strong>Áudio com tela desligada</strong> e a <strong>Notificação Fixa do Guia</strong>.
                </p>
                <a
                  href={ANDROID_APK_DOWNLOAD_PATH}
                  download="Ruptura-Android.apk"
                  className="accent-glow-btn mt-2.5 inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold"
                >
                  <Download className="h-3.5 w-3.5" />
                  Baixar Ruptura-Android.apk Agora
                </a>
              </div>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">1.</span>
                <span>
                  Toque no botão acima para baixar o arquivo <strong>Ruptura-Android.apk</strong>.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">2.</span>
                <span>
                  Abra o arquivo baixado na barra de downloads e toque em <strong>Instalar</strong> (se o Android pedir, permita instalar apps desta fonte).
                </span>
              </p>
            </>
          )}

          {isMacSafari && (
            <>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">1.</span>
                <span>
                  No Safari do Mac, clique em <strong>Arquivo → Adicionar ao Dock</strong> (ou no botão <strong>Compartilhar → Adicionar ao Dock</strong>).
                </span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">2.</span>
                <span>
                  O <strong>Ruptura</strong> abrirá como aplicativo independente direto no Dock do macOS.
                </span>
              </p>
            </>
          )}

          {platform === 'desktop' && (
            <>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">1.</span>
                <span>
                  No Chrome ou Edge, clique no ícone de <strong>Instalar Ruptura</strong> no lado direito da barra de endereços.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">2.</span>
                <span>
                  Ou abra o menu <strong>⋮ → Salvar e compartilhar / Aplicativos → Instalar página como aplicativo</strong>.
                </span>
              </p>
            </>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {!isAndroid && isInstallable && (
            <button
              type="button"
              onClick={async () => {
                const accepted = await onTryNativeInstall();
                if (accepted === true) onClose();
              }}
              className="accent-glow-btn flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold"
            >
              <Download className="h-3.5 w-3.5" />
              Instalar Agora
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 rounded-xl py-2.5 text-xs font-semibold ${
              !isAndroid && isInstallable ? 'border hover:bg-white/5' : 'accent-glow-btn'
            }`}
            style={!isAndroid && isInstallable ? { borderColor: 'var(--border-strong)' } : undefined}
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}

interface PWAInstallButtonProps {
  compact?: boolean;
  label?: string;
  className?: string;
}

export function PWAInstallButton({
  compact = false,
  label,
  className = '',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, platform, osLabel, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // No Android, só oculta se já estiver rodando no App Nativo real (APK).
  // Assim, mesmo quem abriu no Chrome ou no atalho PWA do Chrome continua podendo baixar o APK nativo!
  if (isNativePlatformApp() || (!isAndroid && isInstalled)) {
    return null;
  }

  async function handleClick() {
    if (isAndroid) {
      triggerAndroidApkDownload();
      return;
    }
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  }

  const resolvedLabel =
    label ?? (isAndroid ? 'Baixar App (.APK)' : isIOS ? 'App iOS' : isInstallable ? 'Instalar App' : 'Baixar App');

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        aria-label="Baixar e usar como aplicativo"
        className={`flex shrink-0 items-center gap-1.5 rounded-xl border font-semibold whitespace-nowrap transition hover:border-[var(--accent)] hover:bg-white/5 ${
          compact ? 'min-h-[34px] px-2.5 py-1 text-xs' : 'min-h-[40px] px-3.5 py-2 text-xs'
        } ${isInstallable ? 'border-accent-glow bg-accent-soft text-accent' : ''} ${className}`}
        style={!isInstallable ? { borderColor: 'var(--border-strong)' } : undefined}
      >
        {isIOS ? (
          <Smartphone className="h-3.5 w-3.5 text-accent" />
        ) : (
          <Download className="h-3.5 w-3.5 text-accent" />
        )}
        <span className={compact ? 'hidden sm:inline' : ''}>{resolvedLabel}</span>
        {compact && <span className="sm:hidden">App</span>}
      </button>

      {showGuide && (
        <PWAInstallGuideModal
          platform={platform}
          osLabel={osLabel}
          isInstallable={isInstallable}
          onTryNativeInstall={() => install()}
          onClose={() => setShowGuide(false)}
        />
      )}
    </>
  );
}

/**
 * Notificação no topo durante 7 segundos validando Apple iOS, Android ou PC,
 * que após 7 segundos se redimensiona suavemente para um botão compacto de download no canto direito.
 */
export function PWAFloatingInstallPrompt({
  isAuthenticated,
}: {
  isAuthenticated: boolean;
}) {
  const prefersReducedMotion = useReducedMotion();
  const { isInstallable, isInstalled, isIOS, isAndroid, platform, osLabel, install } =
    usePWAInstall();
  const [collapsedToCorner, setCollapsedToCorner] = useState<boolean>(
    () => topPromptCollapsedThisLoad
  );
  const [showGuide, setShowGuide] = useState(false);

  const collapseNow = () => {
    topPromptCollapsedThisLoad = true;
    setCollapsedToCorner(true);
  };

  const shouldHidePrompt = isNativePlatformApp() || (!isAndroid && isInstalled);

  useEffect(() => {
    if (shouldHidePrompt || collapsedToCorner || showGuide) return;
    const timer = window.setTimeout(() => {
      collapseNow();
    }, TOP_BANNER_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [collapsedToCorner, shouldHidePrompt, showGuide]);

  if (shouldHidePrompt) {
    return null;
  }

  async function handleAction() {
    if (isAndroid) {
      triggerAndroidApkDownload();
      return;
    }
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  }

  const headline = isIOS
    ? 'Instalar App no iPhone / iPad (iOS)'
    : isAndroid
      ? 'Baixar App Nativo Android (.APK)'
      : platform === 'mac-safari'
        ? 'Adicionar Ruptura ao Dock do Mac'
        : 'Baixar App Ruptura no Computador';

  const subtitle = isIOS
    ? 'Validado para Apple iOS · abra pela Tela Inicial com notificações em 2º plano.'
    : isAndroid
      ? 'App nativo real (.APK) · alarme em 2º plano, áudio com tela desligada e notificação fixa.'
      : `Validado para ${osLabel} · use como aplicativo independente em janela própria.`;

  const buttonText = isAndroid
    ? 'Baixar APK'
    : isIOS
      ? 'App iOS'
      : isInstallable
        ? 'Instalar App'
        : 'Baixar App';

  const topOffsetClass = isAuthenticated
    ? 'top-[calc(env(safe-area-inset-top,0px)+3.85rem)] sm:top-[4.35rem]'
    : 'top-[calc(env(safe-area-inset-top,0px)+0.75rem)] sm:top-4';

  const content = (
    <>
      <AnimatePresence mode="wait">
        {!collapsedToCorner ? (
          <motion.div
            key="pwa-top-banner"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, x: 96, y: -6, scale: 0.72 }
            }
            transition={{ type: 'spring', stiffness: 320, damping: 26 }}
            role="region"
            aria-label="Instalar aplicativo Ruptura"
            className={`pointer-events-none fixed inset-x-3 z-[65] mx-auto max-w-xl ${topOffsetClass}`}
          >
            <div
              className="pointer-events-auto surface-elevated border-accent-glow relative overflow-hidden rounded-2xl border px-3.5 py-2.5 shadow-2xl backdrop-blur-2xl sm:px-4 sm:py-3"
            >
              <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    {isIOS || isAndroid ? (
                      <Smartphone className="h-4.5 w-4.5" />
                    ) : (
                      <Laptop className="h-4.5 w-4.5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold sm:text-sm">{headline}</p>
                    <p className="truncate text-[11px] opacity-80">{subtitle}</p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleAction()}
                    className="accent-glow-btn inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {isAndroid ? 'Baixar APK' : isInstallable ? 'Instalar' : 'Baixar'}
                  </button>
                  <button
                    type="button"
                    aria-label="Minimizar para botão no canto direito"
                    onClick={collapseNow}
                    className="rounded-lg p-1.5 opacity-65 transition hover:bg-white/10 hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div
                className="toast-progress-bar absolute right-0 bottom-0 left-0 h-0.5 bg-[var(--accent)] opacity-85"
                style={{
                  ['--toast-duration' as string]: `${TOP_BANNER_DURATION_MS}ms`,
                }}
              />
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="pwa-corner-pill"
            initial={
              prefersReducedMotion
                ? { opacity: 0 }
                : { opacity: 0, scale: 0.72, y: -12, x: 18 }
            }
            animate={{ opacity: 1, scale: 1, y: 0, x: 0 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            className={`fixed right-[max(0.75rem,env(safe-area-inset-right,0px))] z-[65] sm:right-6 ${topOffsetClass}`}
          >
            <button
              type="button"
              onClick={() => void handleAction()}
              aria-label={`Baixar aplicativo Ruptura para ${osLabel}`}
              title={`Baixar app para ${osLabel}`}
              className="surface-elevated border-accent-glow inline-flex min-h-[38px] items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold text-accent shadow-xl backdrop-blur-xl transition hover:scale-[1.03] active:scale-[0.98]"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>{buttonText}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {showGuide && (
        <PWAInstallGuideModal
          platform={platform}
          osLabel={osLabel}
          isInstallable={isInstallable}
          onTryNativeInstall={() => install()}
          onClose={() => setShowGuide(false)}
        />
      )}
    </>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}

export function PWAInstallStatusCard() {
  const { isInstalled, isAndroid, osLabel } = usePWAInstall();
  const isNative = isNativePlatformApp();
  const installed = isNative || (!isAndroid && isInstalled);

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      <div>
        <p className="text-xs font-semibold">Aplicativo Ruptura ({osLabel})</p>
        <p className="text-[11px] opacity-75">
          {installed
            ? 'Você já está utilizando pelo aplicativo instalado em modo nativo.'
            : isAndroid
              ? 'Baixe o aplicativo nativo (.APK) para liberar alarme real, áudio com tela desligada e notificação fixa.'
              : 'Instale na tela inicial do celular ou no computador para abrir direto como aplicativo.'}
        </p>
      </div>
      {installed ? (
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {isNative ? 'App Nativo Instalado' : 'App Instalado'}
        </span>
      ) : (
        <PWAInstallButton label={isAndroid ? 'Baixar App (.APK)' : 'Baixar / Instalar App'} />
      )}
    </div>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] left-3 z-50 flex items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/95 px-3 py-2 text-xs font-semibold text-slate-950 shadow-lg md:bottom-4 md:left-4"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Modo offline — exibindo dados em cache</span>
    </div>
  );
}
