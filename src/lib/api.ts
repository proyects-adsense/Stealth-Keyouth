export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface Project {
  id: string;
  name: string;
  slug: string;
  description: string;
  created_at: string;
  total_licenses?: number;
  active_licenses?: number;
  revoked_licenses?: number;
}

export interface License {
  id: string;
  project_id: string;
  key: string;
  type: 'trial' | 'permanent';
  status: 'active' | 'expired' | 'revoked';
  expires_at: string | null;
  hwid_hash: string | null;
  hwid_reset_count: number;
  created_at: string;
  revoked_at: string | null;
  project_name: string;
  project_slug: string;
}

export interface DashboardStats {
  projects: number;
  active_licenses: number;
  expired_licenses: number;
  revoked_licenses: number;
  trial_licenses: number;
  permanent_licenses: number;
  bound_licenses: number;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  license_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

function apiBase(): string {
  const configured = import.meta.env.VITE_API_URL?.trim();
  return (configured || 'http://127.0.0.1:8787').replace(/\/$/, '');
}

export async function apiFetch<T>(path: string, token: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${apiBase()}${path}`, { ...init, headers });
  const payload = (await response.json().catch(() => ({}))) as {
    error?: string;
    message?: string;
  };

  if (!response.ok) {
    throw new ApiError(
      payload.message || 'No se pudo completar la solicitud',
      response.status,
      payload.error || 'API_ERROR',
    );
  }

  return payload as T;
}
