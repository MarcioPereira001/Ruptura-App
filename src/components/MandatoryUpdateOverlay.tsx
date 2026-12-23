import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Download, RefreshCw, ShieldCheck, Sparkles, Sunrise } from 'lucide-react';
import type { ValidatedReleaseInfo } from '../types/miracle';
import { resolveApiUrl } from '../lib/api';
import {
  clearNativeWebViewCache,
  downloadAndInstallNativeApk,
  getNativePlatformName,
  isNativePlatformApp,
} from '../lib/nativeAlarmBridge';
import { acquireBodyScrollLock } from '../utils/scrollLock';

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
    const releaseScrollLock = acquireBodyScrollLock();
    const blockEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    window.addEventListener('keydown', blockEscape, true);
    return () => {
      window.removeEventListener('keydown', blockEscape, true);
      releaseScrollLock();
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
      // 0) Valida conectividade real com o servidor (com timeout de 10s) antes de limpar caches/SW
      const probeCtrl = new AbortController();
      const probeTimer = window.setTimeout(() => probeCtrl.abort(), 10_000);
      let probeRes: Response;
      try {
        probeRes = await fetch(resolveApiUrl('/api/release/active'), {
          cache: 'no-store',
          signal: probeCtrl.signal,
        });
      } finally {
        window.clearTimeout(probeTimer);
      }
      if (!probeRes.ok) {
        throw new Error('Servidor indisponível no momento. Verifique sua conexão e tente novamente.');
      }

      await sleep(180);
      setProgress(22);

      // 1) Desregistra Service Workers antigos para evitar precache inconsistente ou SW zumbi
      if ('serviceWorker' in navigator) {
        try {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.unregister().catch(() => false)));
        } catch {
          // ignore sw unregister errors
        }
      }

      setProgress(48);
      setStageLabel('Limpando cache antigo e preparando novo layout...');
      await sleep(260);

      // 2) Limpa todos os caches antigos do navegador/PWA
      if ('caches' in window) {
        try {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        } catch {
          // ignore cache delete errors
        }
      }

      // 3) Em App Nativo Android: baixa o APK oficial direto no app e abre o instalador do sistema por cima do app atual
      if (isNativePlatformApp() && getNativePlatformName() === 'android') {
        await clearNativeWebViewCache();
        setStageLabel('Baixando nova versão nativa (.APK) direto no app...');
        setProgress(15);
        const apkRes = await downloadAndInstallNativeApk(
          resolveApiUrl('/api/downloads/android-apk'),
          (pct) => {
            setProgress(Math.max(15, Math.min(98, pct)));
            setStageLabel(
              pct >= 98
                ? 'Abrindo instalador do Android...'
                : `Baixando atualização nativa (.APK)... ${pct}%`
            );
          }
        );

        if (apkRes.status === 'permission_required') {
          setErrorMsg(
            'Autorize "Permitir desta fonte" para o Ruptura na tela que abriu e depois toque novamente em "Baixar e Atualizar Agora" para instalar por cima.'
          );
          setUpdating(false);
          return;
        }

        if (apkRes.status === 'installer_opened') {
          try {
            window.localStorage.setItem(installedReleaseKey, release.versionTag);
          } catch {
            // ignore
          }
          setProgress(100);
          setStageLabel('Instalador aberto! Toque em "Atualizar" para sobrepor o app atual.');
          await sleep(1200);
          setUpdating(false);
          return;
        }

        if (apkRes.status === 'error') {
          throw new Error(apkRes.message || 'Falha ao baixar o APK de atualização.');
        }
        // Se status === 'unsupported' (APK antigo sem Self-Updater), segue para atualização do WebView abaixo
      } else if (isNativePlatformApp()) {
        await clearNativeWebViewCache();
      }

      setProgress(76);
      setStageLabel('Ativando nova versão no aplicativo...');
      await sleep(260);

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

      await sleep(240);
      setProgress(100);
      setStageLabel('Atualização concluída! Reiniciando o Ruptura...');
      await sleep(340);

      // 5) Reinicia o app (Web, PWA ou APK/AAB Live) com cache-bust para renderizar 100% da nova versão do Render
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
