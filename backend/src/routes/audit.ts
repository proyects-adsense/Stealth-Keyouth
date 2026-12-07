import { Hono } from 'hono';
import { closeDbSafely, createDbClient } from '../db/client';
import type { AppEnv } from '../types/env';
import type { AuditLogRow } from '../types/models';
import { auditQuerySchema } from '../utils/validation';

export const auditRouter = new Hono<AppEnv>();

// GET /api/v1/audit-logs — Consulta últimos eventos de auditoría
auditRouter.get('/', async (c) => {
  const parsed = auditQuerySchema.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json(
      { error: 'VALIDATION_ERROR', details: parsed.error.flatten().fieldErrors },
      400,
    );
  }

  const { license_id, limit } = parsed.data;
  const sql = createDbClient(c.env.HYPERDRIVE.connectionString);

  try {
    const logs = await sql<AuditLogRow[]>`
      SELECT id, actor_id, action, license_id, metadata, created_at
      FROM public.audit_log
      WHERE 1 = 1
        ${license_id ? sql`AND license_id = ${license_id}` : sql``}
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;

    return c.json({ logs });
  } finally {
    closeDbSafely(sql, c);
  }
});
