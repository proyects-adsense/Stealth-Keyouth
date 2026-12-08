import { cors } from 'hono/cors';
import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from '../types/env';

export const dynamicCors: MiddlewareHandler<AppEnv> = async (c, next) => {
  const allowedOrigin = c.env.ALLOWED_ORIGIN || '*';
  const origins = allowedOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  const middleware = cors({
    origin: (requestOrigin) => {
      if (origins.includes('*')) return requestOrigin || '*';
      if (origins.includes(requestOrigin)) return requestOrigin;
      const isLocalDev =
        requestOrigin.startsWith('http://localhost:') ||
        requestOrigin.startsWith('http://127.0.0.1:');
      if (c.env.ENVIRONMENT === 'development' && isLocalDev) {
        return requestOrigin;
      }
      return origins[0] ?? '';
    },
    allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400,
  });

  return middleware(c, next);
};
