import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider';
import { apiFetch, type AuditLog, type DashboardStats } from '../lib/api';

const EMPTY: DashboardStats = {
  projects: 0,
  active_licenses: 0,
  expired_licenses: 0,
  revoked_licenses: 0,
  trial_licenses: 0,
  permanent_licenses: 0,
  bound_licenses: 0,
};

function formatWhen(value: string): string {
  return new Intl.DateTimeFormat('es', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

export function DashboardPage() {
  const { session, getAccessToken } = useAuth();
  const [stats, setStats] = useState<DashboardStats>(EMPTY);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session?.access_token) return;

    let cancelled = false;
    setLoading(true);
    getAccessToken()
      .then((token) =>
        Promise.all([
          apiFetch<{ stats: DashboardStats }>('/api/v1/stats', token),
          apiFetch<{ logs: AuditLog[] }>('/api/v1/audit-logs?limit=8', token),
        ]),
      )
      .then(([statsBody, logsBody]) => {
        if (cancelled) return;
        setStats(statsBody.stats);
        setLogs(logsBody.logs);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'No se pudieron cargar las métricas');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [session?.access_token, getAccessToken]);

  const cards = [
    { label: 'Licencias activas', value: stats.active_licenses, tone: 'text-[#22ff88]' },
    { label: 'Expiradas', value: stats.expired_licenses, tone: 'text-amber-300' },
    { label: 'Revocadas', value: stats.revoked_licenses, tone: 'text-red-300' },
    { label: 'Proyectos', value: stats.projects, tone: 'text-[#8eb6ff]' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-zinc-400">Estado global de licencias y actividad reciente.</p>
      </div>

      {error ? (
        <p className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-100">
          {error}
        </p>
      ) : null}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <article key={card.label} className="rounded-2xl border border-white/8 bg-[#111111] p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-zinc-500">{card.label}</p>
            <p className={`mt-3 font-mono text-3xl ${card.tone}`}>{loading ? '—' : card.value}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <article className="rounded-2xl border border-white/8 bg-[#111111] p-5 lg:col-span-1">
          <h2 className="text-sm font-medium text-zinc-200">Composición</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-zinc-400">Trials</dt>
              <dd className="font-mono text-[#22ff88]">{stats.trial_licenses}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-400">Permanentes</dt>
              <dd className="font-mono">{stats.permanent_licenses}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-400">Con HWID</dt>
              <dd className="font-mono">{stats.bound_licenses}</dd>
            </div>
          </dl>
          <Link
            to="/licencias"
            className="mt-6 inline-flex rounded-lg bg-[#22ff88] px-3 py-2 text-xs font-semibold text-black"
          >
            Gestionar licencias
          </Link>
        </article>

        <article className="rounded-2xl border border-white/8 bg-[#111111] p-5 lg:col-span-2">
          <h2 className="text-sm font-medium text-zinc-200">Auditoría reciente</h2>
          <ul className="mt-4 divide-y divide-white/6">
            {logs.length === 0 ? (
              <li className="py-6 text-sm text-zinc-500">
                {loading ? 'Cargando eventos…' : 'Todavía no hay eventos.'}
              </li>
            ) : (
              logs.map((log) => (
                <li key={log.id} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <p className="font-mono text-xs text-[#22ff88]">{log.action}</p>
                    <p className="text-xs text-zinc-500">{log.license_id ?? 'sin licencia'}</p>
                  </div>
                  <time className="text-xs text-zinc-400">{formatWhen(log.created_at)}</time>
                </li>
              ))
            )}
          </ul>
        </article>
      </section>
    </div>
  );
}
