import { useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Download, Laptop, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { PwaPlatform } from '../lib/pwaInstallStore';

const PWA_BANNER_DISMISS_KEY = 'an10_pwa_banner_dismissed_until';

function isBannerDismissed(): boolean {
  try {
    const until = Number(window.localStorage.getItem(PWA_BANNER_DISMISS_KEY) || 0);
    return Number.isFinite(until) && until > Date.now();
  } catch {
    return false;
  }
}

function dismissBannerForDays(days = 3): void {
  try {
    window.localStorage.setItem(
      PWA_BANNER_DISMISS_KEY,
      String(Date.now() + days * 24 * 60 * 60 * 1000)
    );
  } catch {
    // Ignore storage error
  }
}

function PWAInstallGuideModal({
  platform,
  isInstallable,
  onTryNativeInstall,
  onClose,
}: {
  platform: PwaPlatform;
  isInstallable: boolean;
  onTryNativeInstall: () => void;
  onClose: () => void;
}) {
  const isIOS = platform === 'ios-safari' || platform === 'ios-chrome' || platform === 'ios-other';
  const isAndroid = platform === 'android';

  const modalContent = (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Como instalar o aplicativo Aurora Nível 10"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="surface-elevated mobile-sheet-pad w-full max-w-md rounded-t-3xl border p-5 shadow-2xl sm:rounded-3xl sm:p-6" style={{ borderColor: 'var(--border-strong)' }}>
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
              <h3 className="font-display text-lg font-semibold leading-tight">
                {isIOS
                  ? 'Instalar no iPhone / iPad'
                  : isAndroid
                    ? 'Instalar no Android'
                    : 'Instalar no Computador (PC)'}
              </h3>
              <p className="text-[11px] opacity-75">
                Use em tela cheia como aplicativo com acesso offline e notificações.
              </p>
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

        <div className="mt-4 space-y-2.5 rounded-2xl border p-3.5 text-xs leading-relaxed" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
          {platform === 'ios-safari' && (
            <>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">1.</span>
                <span>
                  Toque no ícone <strong>Compartilhar</strong> (<Share className="mx-0.5 inline h-3.5 w-3.5 text-accent" />) na barra do Safari.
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
                  Toque em <strong>Adicionar</strong> e abra o <strong>Aurora 10</strong> direto da sua tela inicial (libera inclusive notificações Push no iOS 16.4+).
                </span>
              </p>
            </>
          )}

          {(platform === 'ios-chrome' || platform === 'ios-other') && (
            <>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">1.</span>
                <span>
                  No menu do navegador (ou botão <strong>Compartilhar</strong> <Share className="mx-0.5 inline h-3.5 w-3.5 text-accent" /> na barra de endereço), selecione <strong>Adicionar à Tela de Início</strong>.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">2.</span>
                <span>
                  Se a opção não aparecer neste navegador, abra este endereço no <strong>Safari</strong> para instalar com suporte completo a notificações em segundo plano.
                </span>
              </p>
            </>
          )}

          {isAndroid && (
            <>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">1.</span>
                <span>
                  Toque no menu <strong>⋮</strong> (três pontinhos) no canto superior direito do Chrome ou navegador Android.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">2.</span>
                <span>
                  Toque em <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.
                </span>
              </p>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">3.</span>
                <span>
                  Confirme e use o <strong>Aurora 10</strong> direto como app instalado com notificações em segundo plano.
                </span>
              </p>
            </>
          )}

          {platform === 'desktop' && (
            <>
              <p className="flex items-start gap-2">
                <span className="font-mono-tabular font-bold text-accent">1.</span>
                <span>
                  No Chrome ou Edge, clique no ícone de <strong>Instalar Aurora Nível 10</strong> no lado direito da barra de endereços.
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
          {isInstallable && (
            <button
              type="button"
              onClick={() => {
                void onTryNativeInstall();
                onClose();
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
              isInstallable ? 'border hover:bg-white/5' : 'accent-glow-btn'
            }`}
            style={isInstallable ? { borderColor: 'var(--border-strong)' } : undefined}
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
  const { isInstallable, isInstalled, isIOS, platform, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  async function handleClick() {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setShowGuide(true);
  }

  const resolvedLabel =
    label ?? (isIOS ? 'App iOS' : isInstallable ? 'Instalar App' : 'Baixar App');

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
          isInstallable={isInstallable}
          onTryNativeInstall={() => void install()}
          onClose={() => setShowGuide(false)}
        />
      )}
    </>
  );
}

export function PWAInstallBanner({ variant = 'app' }: { variant?: 'auth' | 'app' }) {
  const { isInstallable, isInstalled, isIOS, platform, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState<boolean>(() =>
    variant === 'app' ? isBannerDismissed() : false
  );
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled || (variant === 'app' && dismissed)) {
    return null;
  }

  async function handleInstallAction() {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  }

  const platformBadge = isIOS
    ? 'iPhone / iPad'
    : platform === 'android'
      ? 'Android App'
      : 'App Desktop / Mobile';

  return (
    <>
      <div
        className={`surface-card flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-3.5 py-3 sm:px-4 ${
          variant === 'app' ? 'mb-4' : ''
        }`}
        style={{ borderColor: 'var(--border-strong)' }}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            {isIOS || platform === 'android' ? (
              <Smartphone className="h-4.5 w-4.5" />
            ) : (
              <Download className="h-4.5 w-4.5" />
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold sm:text-sm">
              Use o Aurora Nível 10 como Aplicativo
            </p>
            <p className="truncate text-[11px] opacity-75">
              {platformBadge} · tela cheia, ícone na tela inicial e notificações em 2º plano.
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => void handleInstallAction()}
            className="accent-glow-btn inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition"
          >
            <Download className="h-3.5 w-3.5" />
            {isInstallable ? 'Instalar Agora' : 'Baixar / Instalar'}
          </button>
          {variant === 'app' && (
            <button
              type="button"
              aria-label="Dispensar banner de instalação"
              onClick={() => {
                dismissBannerForDays(3);
                setDismissed(true);
              }}
              className="rounded-xl p-1.5 opacity-65 transition hover:bg-white/5 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {showGuide && (
        <PWAInstallGuideModal
          platform={platform}
          isInstallable={isInstallable}
          onTryNativeInstall={() => void install()}
          onClose={() => setShowGuide(false)}
        />
      )}
    </>
  );
}

export function PWAInstallStatusCard() {
  const { isInstalled } = usePWAInstall();

  return (
    <div
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      <div>
        <p className="text-xs font-semibold">Aplicativo Aurora 10 (Android · iOS · PC)</p>
        <p className="text-[11px] opacity-75">
          {isInstalled
            ? 'Você já está utilizando pelo aplicativo instalado em modo nativo.'
            : 'Instale na tela inicial do celular ou no computador para abrir direto como aplicativo.'}
        </p>
      </div>
      {isInstalled ? (
        <span className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-400/15 px-3 py-1.5 text-xs font-semibold text-emerald-300">
          <CheckCircle2 className="h-3.5 w-3.5" />
          App Instalado
        </span>
      ) : (
        <PWAInstallButton label="Baixar / Instalar App" />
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
