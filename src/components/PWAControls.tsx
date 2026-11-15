import { useState } from 'react';
import { Download, Smartphone, WifiOff, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Instalar aplicativo no dispositivo"
        className={`flex shrink-0 items-center gap-1.5 rounded-xl border font-semibold whitespace-nowrap transition hover:bg-white/5 ${
          compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
        }`}
        style={{ borderColor: 'var(--border-strong)' }}
      >
        <Download className="h-3.5 w-3.5 text-accent" />
        <span className={compact ? 'hidden sm:inline' : ''}>Instalar App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Instruções para instalar no iOS"
          className={`flex shrink-0 items-center gap-1.5 rounded-xl border font-semibold whitespace-nowrap transition hover:bg-white/5 ${
            compact ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'
          }`}
          style={{ borderColor: 'var(--border-strong)' }}
        >
          <Smartphone className="h-3.5 w-3.5 text-accent" />
          <span className={compact ? 'hidden sm:inline' : ''}>App iOS</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4">
            <div className="surface-card mobile-sheet-pad w-full max-w-sm rounded-t-3xl p-5 shadow-2xl sm:rounded-3xl sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-lg font-semibold">Instalar no iPhone / iPad</h3>
                <button
                  type="button"
                  aria-label="Fechar instruções"
                  onClick={() => setShowIOSGuide(false)}
                  className="rounded-xl p-1.5 opacity-70 hover:bg-white/5 hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2.5 text-xs leading-relaxed opacity-85">
                1. Toque no botão <strong>Compartilhar</strong> na barra inferior do Safari.
                <br />
                2. Role para baixo e selecione <strong>Adicionar à Tela de Início</strong>.
                <br />
                3. Abra o <strong>Aurora 10</strong> direto da sua tela inicial com experiência nativa.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="accent-glow-btn mt-4 w-full rounded-xl py-2.5 text-xs font-semibold"
              >
                Entendi
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 left-3 z-50 flex items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500/95 px-3 py-2 text-xs font-semibold text-slate-950 shadow-lg md:bottom-4 md:left-4"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" />
      <span>Modo offline — exibindo dados em cache</span>
    </div>
  );
}
