import type { MiddlewareHandler } from 'hono';
import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';
import type { AppEnv } from '../types/env';

interface SupabaseJwtPayload extends JWTPayload {
  sub?: string;
  email?: string;
  role?: string;
}

const jwksByIssuer = new Map<string, JWTVerifyGetKey>();

function readJwtAlg(token: string): string | null {
  const segment = token.split('.')[0];
  if (!segment) return null;

  try {
    const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const header = JSON.parse(atob(padded)) as { alg?: unknown };
    return typeof header.alg === 'string' ? header.alg : null;
  } catch {
    return null;
  }
}

function jwksFor(supabaseUrl: string): JWTVerifyGetKey {
  const normalized = supabaseUrl.replace(/\/$/, '');
  const cached = jwksByIssuer.get(normalized);
  if (cached) return cached;

  const jwks = createRemoteJWKSet(new URL(`${normalized}/auth/v1/.well-known/jwks.json`));
  jwksByIssuer.set(normalized, jwks);
  return jwks;
}

function emailAllowed(allowlist: string | undefined, email: string | null): boolean {
  if (!allowlist?.trim()) return true;
  if (!email) return false;
  const allowed = allowlist
    .split(',')
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.toLowerCase());
}

/**
 * Valida el access token de Supabase Auth.
 * ES256/RS256 se verifican contra el JWKS del proyecto.
 * HS256 se mantiene para el secreto legacy y para los tests locales.
 */
export const requireSupabaseAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const authHeader = c.req.header('Authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json(
      { error: 'UNAUTHORIZED', message: 'Token Bearer de Supabase Auth requerido' },
      401,
    );
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return c.json({ error: 'UNAUTHORIZED', message: 'Token vacío' }, 401);
  }

  const alg = readJwtAlg(token);
  if (!alg) {
    return c.json({ error: 'INVALID_TOKEN', message: 'Token malformado' }, 401);
  }

  try {
    const supabaseUrl = c.env.SUPABASE_URL?.replace(/\/$/, '');
    let payload: SupabaseJwtPayload;

    if (alg === 'HS256') {
      const jwtSecret = c.env.SUPABASE_JWT_SECRET;
      if (!jwtSecret) {
        return c.json(
          { error: 'SERVER_CONFIG_ERROR', message: 'SUPABASE_JWT_SECRET no configurado' },
          500,
        );
      }
      const verified = await jwtVerify<SupabaseJwtPayload>(
        token,
        new TextEncoder().encode(jwtSecret),
        { algorithms: ['HS256'], audience: 'authenticated' },
      );
      payload = verified.payload;
    } else if (alg === 'ES256' || alg === 'RS256') {
      if (!supabaseUrl) {
        return c.json(
          { error: 'SERVER_CONFIG_ERROR', message: 'SUPABASE_URL no configurado' },
          500,
        );
      }
      const verified = await jwtVerify<SupabaseJwtPayload>(token, jwksFor(supabaseUrl), {
        algorithms: [alg],
        audience: 'authenticated',
        issuer: `${supabaseUrl}/auth/v1`,
      });
      payload = verified.payload;
    } else {
      return c.json(
        { error: 'INVALID_TOKEN', message: 'Algoritmo de firma no soportado' },
        401,
      );
    }

    if (!payload.sub) {
      return c.json(
        { error: 'UNAUTHORIZED', message: 'JWT sin identificador de usuario (sub)' },
        401,
      );
    }

    const actorEmail = typeof payload.email === 'string' ? payload.email : null;
    if (!emailAllowed(c.env.ADMIN_EMAILS, actorEmail)) {
      return c.json(
        { error: 'FORBIDDEN', message: 'Esta cuenta no tiene acceso al panel' },
        403,
      );
    }

    c.set('actorId', payload.sub);
    c.set('actorEmail', actorEmail);
    c.set('actorRole', typeof payload.role === 'string' ? payload.role : 'authenticated');

    await next();
  } catch {
    return c.json({ error: 'INVALID_TOKEN', message: 'Token inválido o expirado' }, 401);
  }
};
