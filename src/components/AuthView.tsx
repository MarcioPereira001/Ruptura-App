import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  KeyRound,
  Shield,
  Sparkles,
} from 'lucide-react';
import type { WorkspacePayload } from '../lib/api';
import {
  apiFetch,
  confirmPasswordRecovery,
  requestPasswordRecovery,
  setStoredToken,
} from '../lib/api';
import { Avatar2D3D } from './Avatar2D3D';
import { DEFAULT_AVATAR } from '../utils/miracleRules';
import { evaluatePasswordPolicy } from '../utils/passwordPolicy';

interface AuthViewProps {
  onAuthenticated: (workspace: WorkspacePayload) => void;
}

export function AuthView({ onAuthenticated }: AuthViewProps) {
  const prefersReducedMotion = useReducedMotion();
  const [mode, setMode] = useState<'login' | 'register' | 'forgot' | 'reset'>('login');
  const [recoveryToken, setRecoveryToken] = useState<string>('');
  const [identifier, setIdentifier] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const hash = window.location.hash.replace(/^#/, '');
      if (!hash) return;
      const hashParams = new URLSearchParams(hash);
      const accessToken = hashParams.get('access_token');
      const type = hashParams.get('type');
      if (accessToken && type === 'recovery') {
        setRecoveryToken(accessToken);
        setMode('reset');
        setNotice('Link de recuperação validado! Crie sua nova senha abaixo.');
        window.history.replaceState({}, '', `${window.location.pathname}${window.location.search}`);
      }
    } catch {
      // ignore hash parse errors
    }
  }, []);

  const passwordPolicy = useMemo(
    () => evaluatePasswordPolicy(password, { email, username, fullName }),
    [email, fullName, password, username]
  );
  const passwordsMatch =
    confirmPassword.length > 0 && password === confirmPassword;
  const needsStrongPassword = mode === 'register' || mode === 'reset';
  const registerReady =
    !needsStrongPassword || (passwordPolicy.isValid && passwordsMatch);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setNotice(null);

    const cleanIdentifier = identifier.trim();
    const cleanFullName = fullName.trim();
    const cleanUsername = username.trim();
    const cleanEmail = email.trim();

    if (mode === 'forgot') {
      if (!cleanIdentifier || cleanIdentifier.length < 3) {
        setError('Informe seu e-mail ou nome de usuário cadastrado.');
        return;
      }
      setLoading(true);
      try {
        const res = await requestPasswordRecovery(cleanIdentifier);
        setNotice(
          res.message ||
            'Se a conta estiver cadastrada, enviamos o link de redefinição para o e-mail vinculado.'
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erro ao solicitar recuperação de senha.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (needsStrongPassword) {
      if (!passwordPolicy.isValid) {
        setError(passwordPolicy.firstError || 'Crie uma senha forte para continuar.');
        return;
      }
      if (password !== confirmPassword) {
        setError('A confirmação de senha deve ser idêntica à senha digitada.');
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === 'reset') {
        const res = await confirmPasswordRecovery({
          accessToken: recoveryToken,
          newPassword: password,
          confirmPassword,
        });
        setStoredToken(res.token);
        onAuthenticated(res.workspace);
      } else if (mode === 'login') {
        const res = await apiFetch<{ token: string; workspace: WorkspacePayload }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ identifier: cleanIdentifier, password }),
        });
        setStoredToken(res.token);
        onAuthenticated(res.workspace);
      } else {
        const res = await apiFetch<{ token: string; workspace: WorkspacePayload }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            fullName: cleanFullName,
            username: cleanUsername,
            email: cleanEmail,
            password,
            confirmPassword,
          }),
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

  return (
    <div
      className="safe-x-pad relative z-10 mx-auto flex min-h-[100dvh] w-full max-w-6xl items-center"
      style={{
        paddingTop: 'max(1.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.75rem, env(safe-area-inset-bottom))',
      }}
    >
      <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center lg:gap-x-10 lg:gap-y-6">
        {/* Editorial Heading + Dual Victory Avatars (Minimalist on Mobile: only Title + Avatars) */}
        <section className="space-y-4 lg:col-span-6 lg:col-start-1 lg:row-start-1 lg:space-y-5 lg:self-end">
          <div className="space-y-1.5 text-center lg:space-y-2.5 lg:text-left">
            <p className="font-mono-tabular text-[11px] font-medium tracking-[0.16em] text-accent uppercase sm:text-xs">
              Ruptura · Ritual Matinal, Hábitos &amp; Performance
            </p>
            <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-4xl lg:text-5xl">
              Domine a primeira hora do seu dia com método e consistência.
            </h1>
            <p className="mx-auto hidden max-w-xl text-sm leading-relaxed opacity-80 lg:mx-0 lg:block lg:text-base">
              Um sistema interativo de Ritual Matinal baseado no Protocolo de Ativação (Mente e Corpo).
              Transforme os próximos 30 dias com consistência mensurável, Metas de Ápice e comunidade em tempo real.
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
                  Comunidade Ruptura em Alta Performance
                </span>
              </div>
              <div className="hidden space-y-2.5 lg:block lg:space-y-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  <p className="text-xs leading-relaxed opacity-90 sm:text-sm">
                    <strong>Protocolo de Ativação (Mente e Corpo)</strong> com modo completo ou expresso de 6 minutos.
                  </p>
                </div>
                <div className="flex items-start gap-2.5">
                  <Flame className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                  <p className="text-xs leading-relaxed opacity-90 sm:text-sm">
                    <strong>Jornada de 30 Dias</strong>, Protocolo de Ignição Matinal (IDA 1–6) e diário estruturado.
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
                  {mode === 'login'
                    ? 'Entrar na sua jornada'
                    : mode === 'register'
                      ? 'Criar conta instantânea'
                      : mode === 'forgot'
                        ? 'Recuperar acesso'
                        : 'Definir nova senha'}
                </h2>
                <p className="mt-1 text-xs opacity-75 sm:text-sm">
                  {mode === 'login'
                    ? 'Seus registros, metas e ofensiva sincronizados.'
                    : mode === 'register'
                      ? 'Cadastro direto — personalize seu avatar e inicie sua manhã.'
                      : mode === 'forgot'
                        ? 'Informe seu e-mail ou usuário para receber o link de redefinição.'
                        : 'Crie uma nova senha forte para retomar sua conta com segurança.'}
                </p>
              </div>
              <div className="flex w-full shrink-0 rounded-xl border p-1 sm:w-auto" style={{ borderColor: 'var(--border-subtle)' }}>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setPassword('');
                    setConfirmPassword('');
                    setShowPassword(false);
                    setShowConfirmPassword(false);
                    setError(null);
                    setNotice(null);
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
                    setPassword('');
                    setConfirmPassword('');
                    setShowPassword(false);
                    setShowConfirmPassword(false);
                    setError(null);
                    setNotice(null);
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

            {notice && (
              <div
                role="status"
                className="mb-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300"
              >
                {notice}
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
                        autoComplete="name"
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
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="ex.: mariana.ruptura"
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
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@exemplo.com"
                      className="min-h-[44px] w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none transition focus:border-[var(--accent)]"
                      style={{ borderColor: 'var(--border-strong)' }}
                    />
                  </div>
                </>
              ) : mode !== 'reset' ? (
                <div>
                  <label htmlFor="auth-identifier" className="mb-1.5 block text-xs font-medium opacity-80">
                    E-mail ou nome de usuário
                  </label>
                  <input
                    id="auth-identifier"
                    type="text"
                    required
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="alex@ruptura.app ou alex.despertar"
                    className="min-h-[44px] w-full rounded-xl border bg-transparent px-3.5 py-2.5 text-sm outline-none transition focus:border-[var(--accent)]"
                    style={{ borderColor: 'var(--border-strong)' }}
                  />
                </div>
              ) : null}

              {mode !== 'forgot' && (
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="auth-password" className="block text-xs font-medium opacity-80">
                    {mode === 'reset' ? 'Nova senha' : 'Senha'}
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('forgot');
                        setPassword('');
                        setError(null);
                        setNotice(null);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent transition hover:underline"
                    >
                      <KeyRound className="h-3 w-3" />
                      Esqueci minha senha
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={needsStrongPassword ? 'new-password' : 'current-password'}
                    required
                    minLength={needsStrongPassword ? 8 : 6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      needsStrongPassword ? 'Mínimo 8 caracteres fortes' : 'Mínimo 6 caracteres'
                    }
                    className="min-h-[44px] w-full rounded-xl border bg-transparent py-2.5 pr-11 pl-3.5 text-sm outline-none transition focus:border-[var(--accent)]"
                    style={{ borderColor: 'var(--border-strong)' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 opacity-65 transition hover:bg-white/5 hover:opacity-100"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {needsStrongPassword && (
                  <div
                    className="mt-2.5 space-y-2.5 rounded-2xl border p-3"
                    style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}
                    aria-live="polite"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold opacity-80">Força da senha</span>
                      <span
                        className={`font-mono-tabular font-bold ${
                          !password
                            ? 'opacity-55'
                            : !passwordPolicy.notCommonWeak
                              ? 'text-red-400'
                              : passwordPolicy.isValid
                                ? 'text-emerald-400'
                                : passwordPolicy.score >= 3
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                        }`}
                      >
                        {!password
                          ? 'Aguardando...'
                          : !passwordPolicy.notCommonWeak
                            ? 'Muito comum / Fraca'
                            : passwordPolicy.isValid
                              ? 'Senha Forte ✓'
                              : passwordPolicy.score >= 3
                                ? 'Quase lá'
                                : 'Fraca'}
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-1">
                      {[1, 2, 3, 4, 5].map((bar) => {
                        const active =
                          password.length > 0 &&
                          passwordPolicy.notCommonWeak &&
                          passwordPolicy.score >= bar;
                        const barColor =
                          passwordPolicy.isValid
                            ? 'bg-emerald-400'
                            : passwordPolicy.score >= 3
                              ? 'bg-amber-400'
                              : 'bg-rose-400';
                        return (
                          <span
                            key={bar}
                            className={`h-1.5 rounded-full transition-colors ${
                              active ? barColor : 'bg-white/10'
                            }`}
                          />
                        );
                      })}
                    </div>

                    <ul className="grid grid-cols-1 gap-1.5 text-[11px] sm:grid-cols-2">
                      {(
                        [
                          { ok: passwordPolicy.minLength, label: 'Mínimo 8 caracteres' },
                          { ok: passwordPolicy.hasUppercase, label: 'Letra maiúscula (A–Z)' },
                          { ok: passwordPolicy.hasLowercase, label: 'Letra minúscula (a–z)' },
                          { ok: passwordPolicy.hasNumber, label: 'Número (0–9)' },
                          { ok: passwordPolicy.hasSpecial, label: 'Caractere especial (!@#$)' },
                        ] as const
                      ).map((item) => (
                        <li
                          key={item.label}
                          className={`flex items-center gap-1.5 transition-colors ${
                            item.ok ? 'font-medium text-emerald-400' : 'opacity-65'
                          }`}
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                              item.ok
                                ? 'border-emerald-400/50 bg-emerald-400/20 text-emerald-300'
                                : 'border-white/20'
                            }`}
                          >
                            {item.ok && <Check className="h-2.5 w-2.5 stroke-[3]" />}
                          </span>
                          <span>{item.label}</span>
                        </li>
                      ))}
                    </ul>

                    {password.length > 0 && !passwordPolicy.notCommonWeak && (
                      <p className="flex items-start gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-300">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>
                          Essa senha é muito comum ou repetitiva. Escolha outra combinação.
                        </span>
                      </p>
                    )}
                  </div>
                )}
              </div>
              )}

              {needsStrongPassword && (
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="mb-1.5 block text-xs font-medium opacity-80"
                  >
                    Confirmar senha
                  </label>
                  <div className="relative">
                    <input
                      id="auth-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Repita a senha criada"
                      className="min-h-[44px] w-full rounded-xl border bg-transparent py-2.5 pr-11 pl-3.5 text-sm outline-none transition focus:border-[var(--accent)]"
                      style={{
                        borderColor:
                          confirmPassword.length === 0
                            ? 'var(--border-strong)'
                            : passwordsMatch
                              ? 'rgb(52 211 153 / 0.65)'
                              : 'rgb(248 113 113 / 0.65)',
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={showConfirmPassword ? 'Ocultar confirmação' : 'Mostrar confirmação'}
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 opacity-65 transition hover:bg-white/5 hover:opacity-100"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {confirmPassword.length > 0 && (
                    <p
                      className={`mt-1.5 flex items-center gap-1.5 text-[11px] font-medium ${
                        passwordsMatch ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {passwordsMatch ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          As senhas coincidem.
                        </>
                      ) : (
                        'As senhas ainda não coincidem.'
                      )}
                    </p>
                  )}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || (needsStrongPassword && !registerReady)}
                className="accent-glow-btn flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold transition disabled:opacity-50"
              >
                {loading
                  ? 'Sincronizando...'
                  : mode === 'login'
                    ? 'Entrar no Ritual Matinal'
                    : mode === 'register'
                      ? 'Criar Conta e Acessar Agora'
                      : mode === 'forgot'
                        ? 'Enviar Link de Recuperação'
                        : 'Salvar Nova Senha e Entrar'}
                <ArrowRight className="h-4 w-4" />
              </button>

              {(mode === 'forgot' || mode === 'reset') && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setPassword('');
                    setConfirmPassword('');
                    setError(null);
                    setNotice(null);
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border py-2.5 text-xs font-semibold opacity-80 transition hover:opacity-100"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Voltar para o login
                </button>
              )}
            </form>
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
