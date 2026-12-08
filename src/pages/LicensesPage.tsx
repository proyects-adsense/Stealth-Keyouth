import { FormEvent, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { ApiError, apiFetch, type License, type Project } from '../lib/api';

function formatWhen(value: string | null): string {
  if (!value) return 'Sin expiración';
  return new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
}

function shortHash(value: string | null): string {
  if (!value) return 'Sin vincular';
  return `${value.slice(0, 8)}…${value.slice(-6)}`;
}

const STATUS_CLASS: Record<License['status'], string> = {
  active: 'bg-[#22ff88]/12 text-[#22ff88]',
  expired: 'bg-amber-400/12 text-amber-200',
  revoked: 'bg-red-400/12 text-red-200',
};

export function LicensesPage() {
  const { session, getAccessToken } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [licenses, setLicenses] = useState<License[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const [projectId, setProjectId] = useState('');
  const [search, setSearch] = useState('');
  const [createType, setCreateType] = useState<'trial' | 'permanent'>('trial');
  const [quantity, setQuantity] = useState(1);
  const [issued, setIssued] = useState<License[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const token = session?.access_token;

  const load = async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (type) params.set('type', type);
    if (projectId) params.set('project_id', projectId);
    if (search.trim()) params.set('search', search.trim());
    try {
      const accessToken = await getAccessToken();
      const [licenseBody, projectBody] = await Promise.all([
        apiFetch<{ licenses: License[]; pagination: { total: number } }>(
          `/api/v1/licenses?${params.toString()}`,
          accessToken,
        ),
        apiFetch<{ projects: Project[] }>('/api/v1/projects', accessToken),
      ]);
      setLicenses(licenseBody.licenses);
      setTotal(licenseBody.pagination.total);
      setProjects(projectBody.projects);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar las licencias');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, [token, status, type, projectId]);

  const issue = async (event: FormEvent) => {
    event.preventDefault();
    if (!projectId) {
      setError('Elige un proyecto antes de emitir licencias.');
      return;
    }
    setBusyId('create');
    setError(null);
    try {
      const accessToken = await getAccessToken();
      const body = await apiFetch<{ licenses: License[] }>('/api/v1/licenses', accessToken, {
        method: 'POST',
        body: JSON.stringify({ project_id: projectId, type: createType, quantity }),
      });
      setIssued(body.licenses);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron crear las licencias');
    } finally {
      setBusyId(null);
    }
  };

  const mutate = async (license: License, action: 'revoke' | 'reset-hwid') => {
    setBusyId(license.id + action);
    setError(null);
    try {
      const accessToken = await getAccessToken();
      await apiFetch(`/api/v1/licenses/${license.id}/${action}`, accessToken, { method: 'POST' });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'La acción no se pudo completar');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Licencias</h1>
          <p className="mt-1 text-sm text-zinc-400">{total} en el filtro actual.</p>
        </div>
      </div>

      {error ? (
        <p className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-100">
          {error}
        </p>
      ) : null}

      <form onSubmit={issue} className="grid gap-3 rounded-2xl border border-white/8 bg-[#111111] p-4 lg:grid-cols-5">
        <select
          value={projectId}
          onChange={(event) => setProjectId(event.target.value)}
          className="rounded-xl border border-white/10 bg-[#0a0a0a] px-3 py-2 text-sm"
        >
          <option value="">Proyecto</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.name}
            </option>
          ))}
        </select>
        <select
          value={createType}
          onChange={(event) => setCreateType(event.target.value as 'trial' | 'permanent')}
          className="rounded-xl border border-white/10 bg-[#0a0a0a] px-3 py-2 text-sm"
        >
          <option value="trial">Trial 3 horas</option>
          <option value="permanent">Permanente</option>
        </select>
        <input
          type="number"
          min={1}
          max={50}
          value={quantity}
          onChange={(event) => setQuantity(Number(event.target.value))}
          className="rounded-xl border border-white/10 bg-[#0a0a0a] px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={busyId === 'create'}
          className="rounded-xl bg-[#22ff88] px-4 py-2 text-sm font-semibold text-black disabled:opacity-50 lg:col-span-2"
        >
          Emitir licencias
        </button>
      </form>

      {issued.length > 0 ? (
        <div className="rounded-2xl border border-[#22ff88]/30 bg-[#22ff88]/8 p-4">
          <p className="text-xs uppercase tracking-[0.16em] text-[#22ff88]">Claves recién emitidas</p>
          <ul className="mt-2 space-y-1 font-mono text-sm">
            {issued.map((license) => (
              <li key={license.id}>{license.key}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="rounded-xl border border-white/10 bg-[#111111] px-3 py-2 text-sm"
        >
          <option value="">Todos los estados</option>
          <option value="active">Activas</option>
          <option value="expired">Expiradas</option>
          <option value="revoked">Revocadas</option>
        </select>
        <select
          value={type}
          onChange={(event) => setType(event.target.value)}
          className="rounded-xl border border-white/10 bg-[#111111] px-3 py-2 text-sm"
        >
          <option value="">Todos los tipos</option>
          <option value="trial">Trial</option>
          <option value="permanent">Permanente</option>
        </select>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void load();
          }}
          className="flex flex-1 gap-2"
        >
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar clave o HWID"
            className="min-w-48 flex-1 rounded-xl border border-white/10 bg-[#111111] px-3 py-2 text-sm"
          />
          <button type="submit" className="rounded-xl border border-white/10 px-3 py-2 text-sm">
            Buscar
          </button>
        </form>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-white/8">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-[#111111] text-xs uppercase tracking-wider text-zinc-500">
            <tr>
              <th className="px-4 py-3 font-medium">Clave</th>
              <th className="px-4 py-3 font-medium">Proyecto</th>
              <th className="px-4 py-3 font-medium">Estado</th>
              <th className="px-4 py-3 font-medium">Expira</th>
              <th className="px-4 py-3 font-medium">HWID</th>
              <th className="px-4 py-3 font-medium">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/6 bg-[#0c0c0c]">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-zinc-500">
                  Cargando licencias…
                </td>
              </tr>
            ) : null}
            {!loading && licenses.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-zinc-500">
                  No hay licencias con ese filtro.
                </td>
              </tr>
            ) : null}
            {licenses.map((license) => (
              <tr key={license.id}>
                <td className="px-4 py-3">
                  <p className="font-mono text-xs text-zinc-100">{license.key}</p>
                  <p className="text-[11px] text-zinc-500">{license.type}</p>
                </td>
                <td className="px-4 py-3 text-zinc-300">{license.project_name}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-1 text-[11px] ${STATUS_CLASS[license.status]}`}>
                    {license.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-zinc-400">{formatWhen(license.expires_at)}</td>
                <td className="px-4 py-3">
                  <p className="font-mono text-[11px] text-zinc-300">{shortHash(license.hwid_hash)}</p>
                  <p className="text-[11px] text-zinc-500">resets {license.hwid_reset_count}/2</p>
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={license.status === 'revoked' || busyId === license.id + 'revoke'}
                      onClick={() => void mutate(license, 'revoke')}
                      className="rounded-lg border border-red-400/30 px-2 py-1 text-[11px] text-red-200 disabled:opacity-40"
                    >
                      Revocar
                    </button>
                    <button
                      type="button"
                      disabled={
                        !license.hwid_hash ||
                        license.status === 'revoked' ||
                        license.hwid_reset_count >= 2 ||
                        busyId === license.id + 'reset-hwid'
                      }
                      onClick={() => void mutate(license, 'reset-hwid')}
                      className="rounded-lg border border-[#3d8bff]/40 px-2 py-1 text-[11px] text-[#9ec0ff] disabled:opacity-40"
                    >
                      Resetear HWID
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
