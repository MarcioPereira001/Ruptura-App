import { useState, type FormEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, BookOpenCheck, CheckCircle2, Flame, Shield, Sparkles } from 'lucide-react';
import type { WorkspacePayload } from '../lib/api';
import { apiFetch, setStoredToken } from '../lib/api';
import { Avatar2D3D } from './Avatar2D3D';
import { DEFAULT_AVATAR } from '../utils/miracleRules';

interface AuthViewProps {
  onAuthenticated: (workspace: WorkspacePayload) => void;
}

export function AuthView({ onAuthenticated }: AuthViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const res = await apiFetch<{ token: string; workspace: WorkspacePayload }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ identifier, password }),
        });
        setStoredToken(res.token);
        onAuthenticated(res.workspace);
      } else {
        const res = await apiFetch<{ token: string; workspace: WorkspacePayload }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ fullName, username, email, password }),
        });
        setStoredToken(res.token);
        onAuthenticated(res.workspace);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha na autenticação.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDemoLogin() {
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; workspace: WorkspacePayload }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: 'alex@auroranivel10.app', password: 'aurora123' }),
      });
      setStoredToken(res.token);
      onAuthenticated(res.workspace);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível entrar na conta demo.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl items-center px-3.5 py-6 sm:px-8 sm:py-10">
      <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center lg:gap-x-10 lg:gap-y-6">
        {/* Editorial Heading + Dual Victory Avatars (Minimalist on Mobile: only Title + Avatars) */}
        <section className="space-y-4 lg:col-span-6 lg:col-start-1 lg:row-start-1 lg:space-y-5 lg:self-end">
          <div className="space-y-1.5 text-center lg:space-y-2.5 lg:text-left">
            <p className="font-mono-tabular text-[11px] font-medium tracking-[0.16em] text-accent uppercase sm:text-xs">
              Aurora Nível 10 · O Milagre da Manhã
            </p>
            <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
              Conquiste sua manhã antes que o mundo acorde.
            </h1>
            <p className="mx-auto hidden max-w-xl text-sm leading-relaxed opacity-80 lg:mx-0 lg:block lg:text-base">
              Um guia diário e diário estruturado baseado nos 6 Salvadores de Vida de Hal Elrod.
              Transforme os próximos 30 dias com consistência mensurável, metas Nível 10 e comunidade em tempo real.
            </p>
          </div>

          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 22 }}
            className="flex justify-center lg:block"
          >
            <div className="surface-card inline-flex flex-col items-center justify-center rounded-2xl px-6 py-3 lg:grid lg:w-full lg:grid-cols-[auto_1fr] lg:items-center lg:gap-5 lg:p-5">
              <div className="flex flex-col items-center justify-center lg:rounded-2xl lg:px-4 lg:py-3">
                <div className="flex items-end justify-center gap-2">
                  <Avatar2D3D
                    config={{
                      ...DEFAULT_AVATAR,
                      gender: 'male',
                      skinTone: '#F5D0B5',
                      hairStyle: 'short',
                      hairColor: '#3B2314',
                      facialHair: 'none',
                      outfit: 'athlete',
                      outfitColor: '#D97706',
                      accessory: 'watch',
                      expression: 'radiant',
                      aura: 'master',
                    }}
                    size="md"
                    pose="victory"
                    motionMode="float"
                  />
                  <Avatar2D3D
                    config={{
                      ...DEFAULT_AVATAR,
                      gender: 'female',
                      bodyType: 'slim',
                      skinTone: '#F5D0B5',
                      hairStyle: 'wavy',
                      hairColor: '#3B2314',
                      facialHair: 'none',
                      outfit: 'zen',
                      outfitColor: '#0F766E',
                      accessory: 'glasses',
                      expression: 'radiant',
                      aura: 'vital',
                    }}
                    size="md"
                    pose="victory"
                    motionMode="float"
                  />
                </div>
                <span className="mt-1 font-mono-tabular text-[11px] font-semibold text-accent">
                  Comunidade Nível 10 em Vitória
                </span>
              </div>
              <div className="hidden space-y-2.5 lg:block lg:space-y-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  <p className="text-xs leading-relaxed opacity-90 sm:text-sm">
                    <strong>6 Salvadores de Vida (S.A.V.E.R.S.)</strong> com modo completo ou expresso de 6 minutos.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <Flame className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  <p className="text-xs leading-relaxed opacity-90 sm:text-sm">
                    <strong>Desafio de 30 Dias</strong>, estratégia anti-soneca (NMA 1–6) e diário de Gratidão 2.0.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <Shield className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  <p className="text-xs leading-relaxed opacity-90 sm:text-sm">
                    <strong>Privacidade rigorosa</strong>: tarefas e diários são 100% individuais; você decide o que vai para o Hub.
                  </p>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* Auth Form Card (Elevated immediately on mobile) */}
        <section className="lg:col-span-6 lg:col-start-7 lg:row-span-2 lg:row-start-1">
          <div className="surface-elevated rounded-3xl p-5 sm:p-8">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b pb-4 sm:mb-6" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <h2 className="font-display text-xl font-semibold sm:text-2xl">
                  {mode === 'login' ? 'Entrar na sua jornada' : 'Criar conta instantânea'}
                </h2>
                <p className="mt-1 text-xs opacity-75 sm:text-sm">
                  {mode === 'login'
                    ? 'Seus registros, metas e ofensiva sincronizados.'
                    : 'Cadastro direto — personalize seu avatar e inicie sua manhã.'}
                </p>
              </div>
              <div className="flex w-full shrink-0 rounded-xl border p-1 sm:w-auto" style={{ borderColor: 'var(--border-subtle)' }}>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap transition sm:flex-none sm:py-1.5 ${
                    mode === 'login' ? 'accent-glow-btn' : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  Entrar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className={`flex-1 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap transition sm:flex-none sm:py-1.5 ${
                    mode === 'register' ? 'accent-glow-btn' : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  Criar Conta
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' ? (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="auth-fullname" className="mb-1.5 block text-xs font-medium opacity-80">
                        Nome completo
                      </label>
                      <input
                        id="auth-fullname"
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Ex.: Mariana Silva"
                        className="min-h-[44px] w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none transition focus:border-[var(--accent)]"
                        style={{ borderColor: 'var(--border-strong)' }}
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-username" className="mb-1.5 block text-xs font-medium opacity-80">
                        Nome de usuário
                      </label>
                      <input
                        id="auth-username"
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="ex.: mariana.nivel10"
                        className="min-h-[44px] w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none transition focus:border-[var(--accent)]"
                        style={{ borderColor: 'var(--border-strong)' }}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="auth-email" className="mb-1.5 block text-xs font-medium opacity-80">
                      E-mail
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@exemplo.com"
                      className="min-h-[44px] w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none transition focus:border-[var(--accent)]"
                      style={{ borderColor: 'var(--border-strong)' }}
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label htmlFor="auth-identifier" className="mb-1.5 block text-xs font-medium opacity-80">
                    E-mail ou nome de usuário
                  </label>
                  <input
                    id="auth-identifier"
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="alex@auroranivel10.app ou alex.despertar"
                    className="min-h-[44px] w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none transition focus:border-[var(--accent)]"
                    style={{ borderColor: 'var(--border-strong)' }}
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-password" className="mb-1.5 block text-xs font-medium opacity-80">
                  Senha
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="min-h-[44px] w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none transition focus:border-[var(--accent)]"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="accent-glow-btn flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition disabled:opacity-60"
              >
                {loading
                  ? 'Sincronizando...'
                  : mode === 'login'
                    ? 'Entrar no Milagre da Manhã'
                    : 'Criar Conta e Acessar Agora'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-5 border-t pt-5" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                disabled={loading}
                onClick={handleDemoLogin}
                className="min-h-[42px] w-full rounded-xl border px-4 py-2.5 text-xs font-semibold transition hover:bg-white/5 disabled:opacity-60"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                Explorar Conta Demonstração (Alexandro · alex@auroranivel10.app)
              </button>
            </div>
          </div>
        </section>

        <div className="hidden flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs opacity-70 lg:col-span-6 lg:col-start-1 lg:row-start-2 lg:flex lg:justify-start lg:self-start">
          <span className="inline-flex items-center gap-1.5">
            <BookOpenCheck className="h-3.5 w-3.5 text-accent" />
            Meta anual de 3.650 páginas (10 pág./dia)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-accent" />
            Acesso imediato · Experiência Mobile-First
          </span>
        </div>
      </div>
    </div>
  );
}
