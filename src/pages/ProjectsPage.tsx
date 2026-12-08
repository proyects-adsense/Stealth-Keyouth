import { FormEvent, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { ApiError, apiFetch, type Project } from '../lib/api';

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export function ProjectsPage() {
  const { session, getAccessToken } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const token = await getAccessToken();
      const body = await apiFetch<{ projects: Project[] }>('/api/v1/projects', token);
      setProjects(body.projects);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los proyectos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!session?.access_token) return;
    void load();
  }, [session?.access_token]);

  const onCreate = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const token = await getAccessToken();
      await apiFetch('/api/v1/projects', token, {
        method: 'POST',
        body: JSON.stringify({ name, slug, description }),
      });
      setName('');
      setSlug('');
      setDescription('');
      setSlugTouched(false);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo crear el proyecto');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (project: Project) => {
    const confirmed = window.confirm(
      `Eliminar "${project.name}" y todas sus licencias? Esta acción no se puede deshacer.`,
    );
    if (!confirmed) return;
    try {
      const token = await getAccessToken();
      await apiFetch(`/api/v1/projects/${project.slug}`, token, { method: 'DELETE' });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el proyecto');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Proyectos</h1>
        <p className="mt-1 text-sm text-zinc-400">Cada producto de Stealth Projects tiene su propio slug.</p>
      </div>

      {error ? (
        <p className="rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-100">
          {error}
        </p>
      ) : null}

      <form onSubmit={onCreate} className="grid gap-3 rounded-2xl border border-white/8 bg-[#111111] p-4 md:grid-cols-4">
        <input
          required
          value={name}
          placeholder="Nombre"
          onChange={(event) => {
            const next = event.target.value;
            setName(next);
            if (!slugTouched) setSlug(slugify(next));
          }}
          className="rounded-xl border border-white/10 bg-[#0a0a0a] px-3 py-2 text-sm outline-none ring-[#22ff88] focus:ring-2"
        />
        <input
          required
          value={slug}
          placeholder="slug"
          pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
          onChange={(event) => {
            setSlugTouched(true);
            setSlug(event.target.value);
          }}
          className="rounded-xl border border-white/10 bg-[#0a0a0a] px-3 py-2 font-mono text-sm outline-none ring-[#22ff88] focus:ring-2"
        />
        <input
          value={description}
          placeholder="Descripción"
          onChange={(event) => setDescription(event.target.value)}
          className="rounded-xl border border-white/10 bg-[#0a0a0a] px-3 py-2 text-sm outline-none ring-[#22ff88] focus:ring-2"
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-[#22ff88] px-4 py-2 text-sm font-semibold text-black disabled:opacity-50"
        >
          {saving ? 'Creando…' : 'Nuevo proyecto'}
        </button>
      </form>

      <div className="grid gap-3 md:grid-cols-2">
        {loading ? <p className="text-sm text-zinc-500">Cargando proyectos…</p> : null}
        {!loading && projects.length === 0 ? (
          <p className="text-sm text-zinc-500">Crea el primer proyecto para empezar a emitir licencias.</p>
        ) : null}
        {projects.map((project) => (
          <article key={project.id} className="rounded-2xl border border-white/8 bg-[#111111] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-medium">{project.name}</h2>
                <p className="font-mono text-xs text-[#22ff88]">{project.slug}</p>
              </div>
              <button
                type="button"
                onClick={() => void onDelete(project)}
                className="text-xs text-zinc-500 hover:text-red-300"
              >
                Eliminar
              </button>
            </div>
            <p className="mt-3 min-h-10 text-sm text-zinc-400">{project.description || 'Sin descripción'}</p>
            <div className="mt-4 flex gap-4 font-mono text-xs text-zinc-300">
              <span>{project.total_licenses ?? 0} total</span>
              <span className="text-[#22ff88]">{project.active_licenses ?? 0} activas</span>
              <span>{project.revoked_licenses ?? 0} revocadas</span>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
