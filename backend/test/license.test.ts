import { SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import app from '../src/index';
import type { Bindings } from '../src/types/env';
import { generateLicenseKey, normalizeSha256Hex } from '../src/utils/crypto';
import { activateLicenseSchema, sha256Schema } from '../src/utils/validation';

const TEST_ENV: Bindings = {
  HYPERDRIVE: {
    connectionString: 'postgresql://postgres:postgres@127.0.0.1:54322/postgres',
  } as Hyperdrive,
  SUPABASE_URL: 'http://127.0.0.1:54321',
  SUPABASE_ANON_KEY: 'test-anon',
  SUPABASE_SERVICE_ROLE_KEY: 'test-service',
  SUPABASE_JWT_SECRET: 'super-secret-jwt-token-with-at-least-32-characters-long',
  ALLOWED_ORIGIN: 'http://localhost:5173',
  ENVIRONMENT: 'development',
  TRIAL_DURATION_HOURS: '3',
  MAX_HWID_RESETS: '2',
};

describe('Stealth Keyauth — Crypto & Validation', () => {
  it('generates valid license keys with STLH prefix and safe alphabet', () => {
    const key = generateLicenseKey();
    expect(key).toMatch(
      /^STLH-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/,
    );
  });

  it('validates and normalizes SHA-256 HWID hashes', () => {
    const upperHash = 'A'.repeat(64);
    expect(normalizeSha256Hex(upperHash)).toBe('a'.repeat(64));
    expect(sha256Schema.safeParse(upperHash).success).toBe(true);
    expect(sha256Schema.safeParse('not-a-sha256').success).toBe(false);
  });

  it('rejects invalid activation payloads', () => {
    const result = activateLicenseSchema.safeParse({
      project_slug: 'Invalid Slug!',
      key: 'short',
      hwid_hash: '123',
    });
    expect(result.success).toBe(false);
  });
});

describe('Stealth Keyauth — Auth & Routing', () => {
  it('allows public healthcheck without JWT', async () => {
    const res = await app.request('/health', {}, TEST_ENV);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ ok: true, service: 'stealth-keyauth-api' });
  });

  it('blocks protected endpoints when Authorization header is missing', async () => {
    const res = await app.request('/api/v1/projects', {}, TEST_ENV);
    expect(res.status).toBe(401);
  });

  it('blocks protected endpoints with forged JWT', async () => {
    const forgedJwt = await new SignJWT({ sub: 'user-1', role: 'authenticated' })
      .setProtectedHeader({ alg: 'HS256' })
      .setAudience('authenticated')
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode('wrong-secret-key-00000000000000000000'));

    const res = await app.request(
      '/api/v1/projects',
      { headers: { Authorization: `Bearer ${forgedJwt}` } },
      TEST_ENV,
    );
    expect(res.status).toBe(401);
  });

  it('validates activation payload before hitting DB on /api/v1/activate', async () => {
    const res = await app.request(
      '/api/v1/activate',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_slug: 'stealth-aim',
          key: 'STLH-AAAA-BBBB-CCCC-DDDD',
          hwid_hash: 'invalid-hash',
        }),
      },
      TEST_ENV,
    );
    expect(res.status).toBe(400);
  });
});
