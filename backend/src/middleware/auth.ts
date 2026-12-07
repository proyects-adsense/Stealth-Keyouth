import type { MiddlewareHandler } from 'hono';
import { jwtVerify, type JWTPayload } from 'jose';
import type { AppEnv } from '../types/env';

interface SupabaseJwtPayload extends JWTPayload {
  sub?: string;
  email?: string;
  role?: string;
}

/**
 * Valida el JWT emitido por Supabase Auth (Bearer token) en el edge
 * usando SUPABASE_JWT_SECRET sin latencia de red adicional.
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

  const jwtSecret = c.env.SUPABASE_JWT_SECRET;
  if (!jwtSecret) {
    return c.json(
      { error: 'SERVER_CONFIG_ERROR', message: 'SUPABASE_JWT_SECRET no configurado' },
      500,
    );
  }

  try {
    const secretKey = new TextEncoder().encode(jwtSecret);
    const { payload } = await jwtVerify<SupabaseJwtPayload>(token, secretKey, {
      algorithms: ['HS256'],
      audience: 'authenticated',
    });

    if (!payload.sub) {
      return c.json(
        { error: 'UNAUTHORIZED', message: 'JWT sin identificador de usuario (sub)' },
        401,
      );
    }

    c.set('actorId', payload.sub);
    c.set('actorEmail', typeof payload.email === 'string' ? payload.email : null);
    c.set('actorRole', typeof payload.role === 'string' ? payload.role : 'authenticated');

    await next();
  } catch {
    return c.json({ error: 'INVALID_TOKEN', message: 'Token inválido o expirado' }, 401);
  }
};
