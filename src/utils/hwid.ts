export interface ApiEndpointSpec {
  id: string;
  method: 'GET' | 'POST' | 'DELETE';
  path: string;
  auth: 'Public (Key + HWID)' | 'Supabase JWT';
  summary: string;
  sampleBody: string | null;
  sampleResponse: string;
}

export const API_ENDPOINTS: ApiEndpointSpec[] = [
  {
    id: 'activate',
    method: 'POST',
    path: '/api/v1/activate',
    auth: 'Public (Key + HWID)',
    summary: 'Activa o verifica una licencia vinculando el hash SHA-256 del HWID en transacción.',
    sampleBody: JSON.stringify(
      {
        project_slug: 'stealth-loader',
        key: 'STLH-9X4K-2M8Q-7V3P-6N5R',
        hwid_hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      },
      null,
      2,
    ),
    sampleResponse: JSON.stringify(
      {
        valid: true,
        license: {
          id: 'c8f1c9a0-3c47-4f2d-9f4e-77a9e6a02e11',
          project_slug: 'stealth-loader',
          type: 'trial',
          status: 'active',
          expires_at: '2026-12-07T18:30:00.000Z',
          hwid_reset_count: 0,
          remaining_hwid_resets: 2,
          first_binding: true,
        },
      },
      null,
      2,
    ),
  },
  {
    id: 'create-license',
    method: 'POST',
    path: '/api/v1/licenses',
    auth: 'Supabase JWT',
    summary: 'Genera de 1 a 50 licencias (trial de 3h o permanent) para un proyecto.',
    sampleBody: JSON.stringify(
      {
        project_id: '7d9b8c2a-5c1f-4d8e-a12b-111122223333',
        type: 'trial',
        quantity: 1,
        key_prefix: 'STLH',
      },
      null,
      2,
    ),
    sampleResponse: JSON.stringify(
      {
        licenses: [
          {
            id: 'c8f1c9a0-3c47-4f2d-9f4e-77a9e6a02e11',
            key: 'STLH-9X4K-2M8Q-7V3P-6N5R',
            type: 'trial',
            status: 'active',
            hwid_reset_count: 0,
          },
        ],
      },
      null,
      2,
    ),
  },
  {
    id: 'reset-hwid',
    method: 'POST',
    path: '/api/v1/licenses/:id/reset-hwid',
    auth: 'Supabase JWT',
    summary: 'Desvincula el HWID actual incrementando hwid_reset_count (máximo 2 por licencia).',
    sampleBody: null,
    sampleResponse: JSON.stringify(
      {
        license: {
          id: 'c8f1c9a0-3c47-4f2d-9f4e-77a9e6a02e11',
          hwid_hash: null,
          hwid_reset_count: 1,
          status: 'active',
        },
      },
      null,
      2,
    ),
  },
  {
    id: 'revoke',
    method: 'POST',
    path: '/api/v1/licenses/:id/revoke',
    auth: 'Supabase JWT',
    summary: 'Revoca manualmente una licencia activa o expirada y registra el evento en audit_log.',
    sampleBody: null,
    sampleResponse: JSON.stringify(
      {
        license: {
          id: 'c8f1c9a0-3c47-4f2d-9f4e-77a9e6a02e11',
          status: 'revoked',
          revoked_at: '2026-12-07T16:10:00.000Z',
        },
      },
      null,
      2,
    ),
  },
  {
    id: 'projects',
    method: 'GET',
    path: '/api/v1/projects',
    auth: 'Supabase JWT',
    summary: 'Lista proyectos registrados con conteo total, activo y revocado de licencias.',
    sampleBody: null,
    sampleResponse: JSON.stringify(
      {
        projects: [
          {
            id: '7d9b8c2a-5c1f-4d8e-a12b-111122223333',
            name: 'Stealth Loader',
            slug: 'stealth-loader',
            total_licenses: 42,
            active_licenses: 36,
            revoked_licenses: 2,
          },
        ],
      },
      null,
      2,
    ),
  },
];

export function isValidSha256Hex(value: string): boolean {
  return /^[a-f0-9]{64}$/.test(value.trim().toLowerCase());
}

export async function computeSha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function formatLicenseKeyPreview(prefix = 'STLH'): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const cleanPrefix =
    prefix
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 6) || 'STLH';

  const seg = () => {
    const bytes = new Uint8Array(4);
    crypto.getRandomValues(bytes);
    return Array.from(bytes)
      .map((b) => alphabet.charAt(b % alphabet.length))
      .join('');
  };

  return `${cleanPrefix}-${seg()}-${seg()}-${seg()}-${seg()}`;
}
