import { Hono } from 'hono';
import { closeDbSafely, createDbClient } from '../db/client';
import type { AppEnv } from '../types/env';

interface StatsRow {
  projects: number;
  active_licenses: number;
  expired_licenses: number;
  revoked_licenses: number;
  trial_licenses: number;
  permanent_licenses: number;
  bound_licenses: number;
}

export const statsRouter = new Hono<AppEnv>();

statsRouter.get('/', async (c) => {
  const sql = createDbClient(c.env.HYPERDRIVE.connectionString);

  try {
    await sql`
      UPDATE public.licenses
      SET status = 'expired'
      WHERE status = 'active'
        AND expires_at IS NOT NULL
        AND expires_at <= now()
    `;

    const [stats] = await sql<StatsRow[]>`
      SELECT
        (SELECT COUNT(*)::int FROM public.projects) AS projects,
        (SELECT COUNT(*)::int FROM public.licenses
          WHERE status = 'active'
            AND (expires_at IS NULL OR expires_at > now())) AS active_licenses,
        (SELECT COUNT(*)::int FROM public.licenses WHERE status = 'expired') AS expired_licenses,
        (SELECT COUNT(*)::int FROM public.licenses WHERE status = 'revoked') AS revoked_licenses,
        (SELECT COUNT(*)::int FROM public.licenses WHERE type = 'trial') AS trial_licenses,
        (SELECT COUNT(*)::int FROM public.licenses WHERE type = 'permanent') AS permanent_licenses,
        (SELECT COUNT(*)::int FROM public.licenses WHERE hwid_hash IS NOT NULL) AS bound_licenses
    `;

    return c.json({
      stats: stats ?? {
        projects: 0,
        active_licenses: 0,
        expired_licenses: 0,
        revoked_licenses: 0,
        trial_licenses: 0,
        permanent_licenses: 0,
        bound_licenses: 0,
      },
    });
  } finally {
    closeDbSafely(sql, c);
  }
});
