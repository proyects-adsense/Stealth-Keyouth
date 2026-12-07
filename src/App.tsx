import { useEffect, useState } from 'react';
import { Check, Copy, Database, KeyRound, Lock, RefreshCw, Shield, Terminal } from 'lucide-react';
import {
  API_ENDPOINTS,
  computeSha256Hex,
  formatLicenseKeyPreview,
  type ApiEndpointSpec,
} from './utils/hwid';

const MONOREPO_MODULES = [
  {
    name: 'Cloudflare Worker + Hono',
    path: 'backend/src/index.ts',
    detail: 'API REST, JWT Auth, activación HWID atómica y auditoría',
  },
  {
    name: 'Hyperdrive + postgres.js',
    path: 'backend/src/db/client.ts',
    detail: 'Pool TCP en el edge sobre SUPABASE Postgres',
  },
  {
    name: 'Esquema PostgreSQL + RLS',
    path: 'supabase/migrations/0001_init.sql',
    detail: 'projects, licenses (trial 3h / permanent), activations, audit_log',
  },
  {
    name: 'CI/CD GitHub Actions',
    path: '.github/workflows/deploy.yml',
    detail: 'db push, gen types, lint, vitest, Worker + Pages deploy',
  },
];

export default function App() {
  const [selectedEndpoint, setSelectedEndpoint] = useState<ApiEndpointSpec>(API_ENDPOINTS[0]);
  const [deviceSeed, setDeviceSeed] = useState('WIN11-CPU-BFEBFBFF000906EA-MAC-84A93E112233');
  const [hwidHash, setHwidHash] = useState('');
  const [sampleKey, setSampleKey] = useState(() => formatLicenseKeyPreview('STLH'));
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    computeSha256Hex(deviceSeed || 'stealth-default').then((digest) => {
      if (!cancelled) {
        setHwidHash(digest);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [deviceSeed]);

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  return (
    <div className="min-h-screen bg-[#07090d] text-zinc-100">
      <header className="border-b border-zinc-800/80 bg-[#0b0e14]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-white">
                Stealth Keyauth
              </h1>
              <p className="text-xs text-zinc-400">
                Stealth Projects · Fases 1 y 2 listas en el explorador
              </p>
            </div>
          </div>
          <span className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs text-emerald-300">
            Workers + Hyperdrive + Supabase
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {MONOREPO_MODULES.map((mod) => (
            <div
              key={mod.path}
              className="rounded-xl border border-zinc-800/90 bg-[#0d1017] p-4"
            >
              <div className="mb-1.5 flex items-center gap-2 text-xs font-medium text-emerald-400">
                <Database className="h-3.5 w-3.5 shrink-0" />
                <span>{mod.name}</span>
              </div>
              <p className="font-mono text-[11px] text-zinc-300">{mod.path}</p>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{mod.detail}</p>
            </div>
          ))}
        </section>

        <section className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-zinc-800/90 bg-[#0d1017] p-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-white">
                  Simulador HWID (SHA-256) y Clave
                </h2>
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="device-seed-input"
                className="block text-xs font-medium text-zinc-300"
              >
                Identificador raw del dispositivo (solo cliente)
              </label>
              <input
                id="device-seed-input"
                type="text"
                value={deviceSeed}
                onChange={(e) => setDeviceSeed(e.target.value)}
                placeholder="Ej. CPU-ID + Motherboard UUID"
                className="w-full rounded-lg border border-zinc-700 bg-[#07090d] px-3 py-2 font-mono text-xs text-zinc-100 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">
                  hwid_hash enviado al Worker (64 hex)
                </span>
                <button
                  type="button"
                  onClick={() => copyText('hwid', hwidHash)}
                  aria-label="Copiar hash SHA-256"
                  className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:border-emerald-500/50 hover:text-white"
                >
                  {copiedId === 'hwid' ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copiar
                    </>
                  )}
                </button>
              </div>
              <div
                data-testid="hwid-output"
                className="break-all rounded-lg border border-zinc-800 bg-[#07090d] p-2.5 font-mono text-[11px] text-emerald-300"
              >
                {hwidHash}
              </div>
            </div>

            <div className="space-y-1.5 border-t border-zinc-800/80 pt-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">
                  Formato de clave generada
                </span>
                <button
                  type="button"
                  onClick={() => setSampleKey(formatLicenseKeyPreview('STLH'))}
                  className="inline-flex items-center gap-1 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[11px] text-zinc-300 hover:border-emerald-500/50 hover:text-white"
                >
                  <RefreshCw className="h-3 w-3" />
                  Regenerar
                </button>
              </div>
              <div
                data-testid="sample-key"
                className="rounded-lg border border-zinc-800 bg-[#07090d] px-3 py-2 font-mono text-xs tracking-wider text-zinc-100"
              >
                {sampleKey}
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-zinc-800/90 bg-[#0d1017] p-5 lg:col-span-7">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-emerald-400" />
                <h2 className="text-sm font-semibold text-white">
                  Contrato REST API (backend)
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
                <Lock className="h-3.5 w-3.5 text-emerald-400" />
                {selectedEndpoint.auth}
              </span>
            </div>

            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Endpoints de la API">
              {API_ENDPOINTS.map((endpoint) => {
                const active = endpoint.id === selectedEndpoint.id;
                return (
                  <button
                    key={endpoint.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedEndpoint(endpoint)}
                    className={`rounded-lg border px-2.5 py-1.5 font-mono text-xs transition ${
                      active
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                        : 'border-zinc-800 bg-[#07090d] text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    {endpoint.method} {endpoint.path}
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-zinc-300">{selectedEndpoint.summary}</p>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  Request Body
                </span>
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-zinc-800 bg-[#07090d] p-3 font-mono text-[11px] text-zinc-300">
                  {selectedEndpoint.sampleBody ?? '// Sin body requerido'}
                </pre>
              </div>
              <div className="space-y-1.5">
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  Response 200 / 201
                </span>
                <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg border border-zinc-800 bg-[#07090d] p-3 font-mono text-[11px] text-emerald-300">
                  {selectedEndpoint.sampleResponse}
                </pre>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
