import { FormEvent, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { Logo } from '../components/Logo';

export function LoginPage() {
  const { configured, loading, session, signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!loading && session) return <Navigate to="/" replace />;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
      if (code === 'invalid_credentials') setError('Email o contraseña incorrectos.');
      else if (code === 'email_not_confirmed') setError('Confirma el correo antes de entrar.');
      else setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0a0a0a] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(circle_at_center,black,transparent_75%)]" />
      <div className="pointer-events-none absolute -left-24 top-10 h-80 w-80 rounded-full bg-[#22ff88]/15 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 right-0 h-96 w-96 rounded-full bg-[#3d8bff]/15 blur-3xl" />

      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-10 px-6 py-12 lg:grid-cols-2">
        <section>
          <Logo size={52} subtitle="License control" />
          <h1 className="mt-8 max-w-md text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
            El acceso de tus productos, bajo llave.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-zinc-400">
            Emite trials de 3 horas, licencias permanentes y controla el HWID desde un solo panel
            para Stealth Projects.
          </p>
          <div className="mt-8 grid max-w-md grid-cols-3 gap-3">
            {[
              ['03h', 'Trial'],
              ['HWID', 'Vinculado'],
              ['2', 'Resets'],
            ].map(([value, label]) => (
              <div key={label} className="rounded-2xl border border-white/10 bg-[#111111]/80 p-3">
                <p className="font-mono text-lg text-[#22ff88]">{value}</p>
                <p className="text-[11px] uppercase tracking-wider text-zinc-500">{label}</p>
              </div>
            ))}
          </div>
        </section>

        <form
          onSubmit={onSubmit}
          className="rounded-3xl border border-white/10 bg-[#111111]/90 p-6 shadow-[0_0_80px_rgba(34,255,136,0.06)] sm:p-8"
        >
          <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">Acceso de operador</p>
          <h2 className="mt-2 text-2xl font-semibold">Iniciar sesión</h2>
          <p className="mt-1 text-sm text-zinc-400">Usa el usuario creado en Supabase Auth.</p>

          {!configured ? (
            <p className="mt-6 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-3 text-sm text-amber-100">
              Faltan <span className="font-mono">VITE_SUPABASE_URL</span> y{' '}
              <span className="font-mono">VITE_SUPABASE_ANON_KEY</span> en el archivo{' '}
              <span className="font-mono">.env</span> de la raíz.
            </p>
          ) : null}

          <label className="mt-6 block text-xs font-medium text-zinc-300" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0a0a0a] px-3 py-2.5 text-sm outline-none ring-[#22ff88] focus:ring-2"
          />

          <label className="mt-4 block text-xs font-medium text-zinc-300" htmlFor="password">
            Contraseña
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0a0a0a] px-3 py-2.5 text-sm outline-none ring-[#22ff88] focus:ring-2"
          />

          {error ? <p className="mt-4 text-sm text-red-300">{error}</p> : null}

          <button
            type="submit"
            disabled={!configured || submitting || loading}
            className="mt-6 w-full rounded-xl bg-[#22ff88] px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-[#5dffab] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Comprobando…' : 'Entrar al panel'}
          </button>
        </form>
      </div>
    </div>
  );
}
