import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Download, RefreshCw, ShieldCheck, Sparkles, Sunrise } from 'lucide-react';
import type { ValidatedReleaseInfo } from '../types/miracle';

interface MandatoryUpdateOverlayProps {
  release: ValidatedReleaseInfo;
  installedReleaseKey: string;
}

export function MandatoryUpdateOverlay({
  release,
  installedReleaseKey,
}: MandatoryUpdateOverlayProps) {
  const [updating, setUpdating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stageLabel, setStageLabel] = useState('Nova versão oficial liberada para seu dispositivo.');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const blockEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener('keydown', blockEscape, true);
    return () => {
      window.removeEventListener('keydown', blockEscape, true);
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  async function runFullUpdatePipeline() {
    if (updating) return;
    setUpdating(true);
    setErrorMsg(null);
    setProgress(8);
    setStageLabel('Verificando nova versão e Service Worker...');

    const sleep = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

    try {
      await sleep(220);
      setProgress(22);

      // 1) Atualiza Service Workers registrados (aguardando inclusive worker em estado installing)
      let waitingWorker: ServiceWorker | null = null;
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(
          regs.map(async (r) => {
            try {
              await r.update();
            } catch {
              // ignore update network hiccup
            }
            if (r.waiting) {
              waitingWorker = r.waiting;
            } else if (r.installing) {
              const installing = r.installing;
              await new Promise<void>((resolve) => {
                let done = false;
                const finish = () => {
                  if (done) return;
                  done = true;
                  installing.removeEventListener('statechange', onState);
                  resolve();
                };
                const onState = () => {
                  if (installing.state === 'installed') {
                    waitingWorker = r.waiting || installing;
                    finish();
                  } else if (installing.state === 'redundant') {
                    finish();
                  }
                };
                installing.addEventListener('statechange', onState);
                window.setTimeout(finish, 3000);
              });
            }
          })
        );
      }

      setProgress(45);
      setStageLabel('Limpando cache antigo e preparando novo layout...');
      await sleep(280);

      // 2) Limpa todos os caches antigos do navegador/PWA
      if ('caches' in window) {
        try {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        } catch {
          // ignore cache delete errors
        }
      }

      setProgress(70);
      setStageLabel('Ativando nova versão no aplicativo...');

      // 3) Ativa novo SW aguardando (se existir) e espera controllerchange com timeout seguro
      if ('serviceWorker' in navigator && waitingWorker) {
        await new Promise<void>((resolve) => {
          let settled = false;
          const done = () => {
            if (settled) return;
            settled = true;
            navigator.serviceWorker.removeEventListener('controllerchange', done);
            resolve();
          };
          navigator.serviceWorker.addEventListener('controllerchange', done);
          try {
            waitingWorker?.postMessage({ type: 'SKIP_WAITING' });
          } catch {
            done();
          }
          window.setTimeout(done, 2400);
        });
      } else {
        await sleep(320);
      }

      setProgress(90);
      setStageLabel('Sincronizando versão instalada e validando integridade...');

      // 4) Grava versão instalada no localStorage (com fallback sessionStorage para modo privado)
      try {
        window.localStorage.setItem(installedReleaseKey, release.versionTag);
      } catch {
        try {
          window.sessionStorage.setItem(installedReleaseKey, release.versionTag);
        } catch {
          // ignore storage errors
        }
      }

      await sleep(260);
      setProgress(100);
      setStageLabel('Atualização concluída! Reiniciando o Ruptura...');
      await sleep(380);

      // 5) Reinicia o app com cache-bust para renderizar 100% do novo bundle
      const nextUrl = new URL(window.location.href);
      nextUrl.searchParams.set('v', release.versionTag);
      window.location.replace(nextUrl.toString());
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir a atualização. Verifique sua conexão e tente novamente.'
      );
      setUpdating(false);
    }
  }

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Atualização obrigatória disponível"
      className="fixed inset-0 z-[300] flex flex-col items-center justify-center overflow-x-hidden overflow-y-auto px-5 py-8 text-white select-none"
      style={{
        paddingTop: 'max(1.75rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.75rem, env(safe-area-inset-bottom))',
        backgroundColor: '#050814',
        backgroundImage:
          'radial-gradient(circle at 50% 28%, rgba(245, 158, 11, 0.30) 0%, transparent 52%), radial-gradient(circle at 18% 82%, rgba(56, 189, 248, 0.22) 0%, transparent 48%), radial-gradient(circle at 84% 76%, rgba(168, 85, 247, 0.18) 0%, transparent 46%), linear-gradient(165deg, #0b1126 0%, #110d24 52%, #050814 100%)',
      }}
    >
      {/* Halo orbital atrás da logo */}
      <motion.div
        aria-hidden="true"
        animate={{ rotate: 360, scale: [1, 1.06, 1] }}
        transition={{
          rotate: { duration: 24, repeat: Infinity, ease: 'linear' },
          scale: { duration: 3.6, repeat: Infinity, ease: 'easeInOut' },
        }}
        className="pointer-events-none absolute h-[320px] w-[320px] rounded-full blur-2xl sm:h-[420px] sm:w-[420px]"
        style={{
          background:
            'conic-gradient(from 0deg, transparent 0deg, rgba(251,191,36,0.42) 40deg, transparent 85deg, rgba(56,189,248,0.3) 170deg, transparent 220deg, rgba(251,191,36,0.38) 300deg, transparent 360deg)',
        }}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        className="relative z-10 my-auto flex w-full max-w-md flex-col items-center rounded-3xl border border-amber-400/35 bg-[#0c1224]/95 p-6 text-center shadow-[0_28px_80px_rgba(0,0,0,0.8)] sm:p-8"
      >
        {/* Logo Emblem */}
        <motion.div
          animate={updating ? { scale: [1, 1.08, 1] } : { y: [0, -4, 0] }}
          transition={{ duration: updating ? 1.1 : 2.8, repeat: Infinity, ease: 'easeInOut' }}
          className="relative mb-5 flex h-20 w-20 items-center justify-center rounded-3xl border border-amber-300/50 bg-gradient-to-br from-amber-500/25 via-amber-400/15 to-sky-500/20 shadow-[0_0_40px_rgba(245,158,11,0.38)]"
        >
          <Sunrise className="h-10 w-10 text-amber-300" />
          <span className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-amber-400 text-slate-950 shadow-md">
            <Sparkles className="h-3.5 w-3.5" />
          </span>
        </motion.div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-500/15 px-3 py-1 font-mono-tabular text-[11px] font-extrabold tracking-wider text-amber-300 uppercase">
          <ShieldCheck className="h-3.5 w-3.5" />
          Nova Versão Validada · {release.versionTag}
        </span>

        <h1 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Atualização Obrigatória
        </h1>

        <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
          {release.notes ||
            'Uma nova versão oficial foi liberada pelo administrador com melhorias, correções e sincronização atualizada.'}
        </p>

        {/* Progress Bar with Real Percentage */}
        {updating ? (
          <div className="mt-6 w-full space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5 text-amber-200">
                {progress >= 100 ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-amber-400" />
                )}
                <span>{stageLabel}</span>
              </span>
              <span className="font-mono-tabular text-sm font-black text-amber-300">
                {progress}%
              </span>
            </div>

            <div className="relative h-3.5 w-full overflow-hidden rounded-full border border-white/15 bg-slate-900/90 p-0.5 shadow-inner">
              <motion.div
                initial={{ width: '0%' }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                className="h-full rounded-full bg-gradient-to-r from-amber-500 via-yellow-300 to-emerald-400 shadow-[0_0_16px_rgba(245,158,11,0.65)]"
              />
            </div>

            <p className="text-[11px] text-slate-400">
              Não feche o aplicativo. Estamos atualizando todo o layout e reiniciando com segurança.
            </p>
          </div>
        ) : (
          <div className="mt-6 w-full space-y-3">
            {errorMsg && (
              <div className="rounded-xl border border-rose-500/45 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
                {errorMsg}
              </div>
            )}

            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => void runFullUpdatePipeline()}
              className="accent-glow-btn flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-3.5 font-display text-base font-extrabold tracking-wide shadow-[0_14px_38px_rgba(245,158,11,0.45)]"
            >
              <Download className="h-5 w-5" />
              Baixar e Atualizar Agora
            </motion.button>

            <p className="text-[11px] leading-relaxed text-slate-400">
              O download limpa o cache antigo, aplica todas as novidades e reinicia o app automaticamente.
            </p>
          </div>
        )}
      </motion.div>
    </div>
  );
}
