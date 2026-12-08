import { Hono } from 'hono';
import { closeDbSafely, createDbClient } from '../db/client';
import type { AppEnv } from '../types/env';
import type {
  ActivationRow,
  AuditLogRow,
  LicenseRow,
  LicenseWithProjectRow,
} from '../types/models';
import { generateLicenseKey } from '../utils/crypto';
import {
  createLicensesSchema,
  listLicensesQuerySchema,
  uuidSchema,
} from '../utils/validation';

export const licensesRouter = new Hono<AppEnv>();

// GET /api/v1/licenses — Lista licencias con filtros y sincronización de expiración
licensesRouter.get('/', async (c) => {
  const parsedQuery = listLicensesQuerySchema.safeParse(c.req.query());
  if (!parsedQuery.success) {
    return c.json(
      { error: 'VALIDATION_ERROR', details: parsedQuery.error.flatten().fieldErrors },
      400,
    );
  }

  const { project_id, project_slug, status, type, search, limit, offset } = parsedQuery.data;
  const sql = createDbClient(c.env.HYPERDRIVE.connectionString);

  try {
    await sql`
      UPDATE public.licenses
      SET status = 'expired'
      WHERE status = 'active'
        AND expires_at IS NOT NULL
        AND expires_at <= now()
    `;

    const searchPattern = search ? `%${search}%` : null;

    const filter = (query: typeof sql) => query`
      WHERE 1 = 1
        ${project_id ? query`AND l.project_id = ${project_id}` : query``}
        ${project_slug ? query`AND p.slug = ${project_slug}` : query``}
        ${status ? query`AND l.status = ${status}` : query``}
        ${type ? query`AND l.type = ${type}` : query``}
        ${searchPattern ? query`AND (l.key ILIKE ${searchPattern} OR l.hwid_hash ILIKE ${searchPattern})` : query``}
    `;

    const [licenses, countRows] = await Promise.all([
      sql<LicenseWithProjectRow[]>`
        SELECT
          l.id,
          l.project_id,
          l.key,
          l.type,
          l.status,
          l.expires_at,
          l.hwid_hash,
          l.hwid_reset_count,
          l.created_at,
          l.revoked_at,
          p.name AS project_name,
          p.slug AS project_slug
        FROM public.licenses l
        INNER JOIN public.projects p ON p.id = l.project_id
        ${filter(sql)}
        ORDER BY l.created_at DESC
        LIMIT ${limit}
        OFFSET ${offset}
      `,
      sql<{ total: number }[]>`
        SELECT COUNT(*)::int AS total
        FROM public.licenses l
        INNER JOIN public.projects p ON p.id = l.project_id
        ${filter(sql)}
      `,
    ]);

    return c.json({
      licenses,
      pagination: { limit, offset, count: licenses.length, total: countRows[0]?.total ?? 0 },
    });
  } finally {
    closeDbSafely(sql, c);
  }
});

// POST /api/v1/licenses — Genera 1..50 licencias (trial de 3h o permanent)
licensesRouter.post('/', async (c) => {
  const rawBody = await c.req.json().catch(() => null);
  const parsed = createLicensesSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      { error: 'VALIDATION_ERROR', details: parsed.error.flatten().fieldErrors },
      400,
    );
  }

  const actorId = c.get('actorId');
  const { project_id, type, quantity, key_prefix } = parsed.data;
  const trialHours = Number.parseInt(c.env.TRIAL_DURATION_HOURS || '3', 10) || 3;
  const sql = createDbClient(c.env.HYPERDRIVE.connectionString);

  try {
    const result = await sql.begin(async (tx) => {
      const [project] = await tx<{ id: string; slug: string }[]>`
        SELECT id, slug FROM public.projects WHERE id = ${project_id}
      `;
      if (!project) return { notFound: true as const };

      const expiresAt =
        type === 'trial' ? new Date(Date.now() + trialHours * 60 * 60 * 1000).toISOString() : null;

      const createdLicenses: LicenseRow[] = [];

      for (let i = 0; i < quantity; i++) {
        const key = generateLicenseKey(key_prefix);
        const [license] = await tx<LicenseRow[]>`
          INSERT INTO public.licenses (project_id, key, type, status, expires_at)
          VALUES (${project_id}, ${key}, ${type}, 'active', ${expiresAt})
          RETURNING
            id, project_id, key, type, status, expires_at,
            hwid_hash, hwid_reset_count, created_at, revoked_at
        `;

        if (license) {
          createdLicenses.push(license);
          await tx`
            INSERT INTO public.audit_log (actor_id, action, license_id, metadata)
            VALUES (
              ${actorId},
              'license.create',
              ${license.id},
              ${JSON.stringify({ project_slug: project.slug, type })}::jsonb
            )
          `;
        }
      }

      return { notFound: false as const, licenses: createdLicenses };
    });

    if (result.notFound) {
      return c.json({ error: 'NOT_FOUND', message: 'Proyecto no encontrado' }, 404);
    }

    return c.json({ licenses: result.licenses }, 201);
  } finally {
    closeDbSafely(sql, c);
  }
});

// GET /api/v1/licenses/:id — Detalle de licencia, activaciones y auditoría
licensesRouter.get('/:id', async (c) => {
  const parsedId = uuidSchema.safeParse(c.req.param('id'));
  if (!parsedId.success) {
    return c.json({ error: 'VALIDATION_ERROR', message: 'ID de licencia inválido' }, 400);
  }

  const licenseId = parsedId.data;
  const sql = createDbClient(c.env.HYPERDRIVE.connectionString);

  try {
    const [license] = await sql<LicenseWithProjectRow[]>`
      UPDATE public.licenses l
      SET status = CASE
        WHEN l.status = 'active' AND l.expires_at IS NOT NULL AND l.expires_at <= now()
        THEN 'expired'::public.license_status
        ELSE l.status
      END
      FROM public.projects p
      WHERE l.id = ${licenseId} AND p.id = l.project_id
      RETURNING
        l.id, l.project_id, l.key, l.type, l.status, l.expires_at,
        l.hwid_hash, l.hwid_reset_count, l.created_at, l.revoked_at,
        p.name AS project_name, p.slug AS project_slug
    `;

    if (!license) {
      return c.json({ error: 'NOT_FOUND', message: 'Licencia no encontrada' }, 404);
    }

    const [activations, auditLogs] = await Promise.all([
      sql<ActivationRow[]>`
        SELECT id, license_id, hwid_hash, ip::text AS ip, user_agent, activated_at
        FROM public.activations
        WHERE license_id = ${licenseId}
        ORDER BY activated_at DESC
        LIMIT 25
      `,
      sql<AuditLogRow[]>`
        SELECT id, actor_id, action, license_id, metadata, created_at
        FROM public.audit_log
        WHERE license_id = ${licenseId}
        ORDER BY created_at DESC
        LIMIT 25
      `,
    ]);

    return c.json({ license, activations, audit_logs: auditLogs });
  } finally {
    closeDbSafely(sql, c);
  }
});

// POST /api/v1/licenses/:id/revoke — Revoca manualmente una licencia
licensesRouter.post('/:id/revoke', async (c) => {
  const parsedId = uuidSchema.safeParse(c.req.param('id'));
  if (!parsedId.success) {
    return c.json({ error: 'VALIDATION_ERROR', message: 'ID de licencia inválido' }, 400);
  }

  const actorId = c.get('actorId');
  const licenseId = parsedId.data;
  const sql = createDbClient(c.env.HYPERDRIVE.connectionString);

  try {
    const outcome = await sql.begin(async (tx) => {
      const [existing] = await tx<LicenseRow[]>`
        SELECT id, status FROM public.licenses WHERE id = ${licenseId} FOR UPDATE
      `;

      if (!existing) return { state: 'not_found' as const };
      if (existing.status === 'revoked') return { state: 'already_revoked' as const };

      const [updated] = await tx<LicenseRow[]>`
        UPDATE public.licenses
        SET status = 'revoked', revoked_at = now()
        WHERE id = ${licenseId}
        RETURNING
          id, project_id, key, type, status, expires_at,
          hwid_hash, hwid_reset_count, created_at, revoked_at
      `;

      await tx`
        INSERT INTO public.audit_log (actor_id, action, license_id, metadata)
        VALUES (
          ${actorId},
          'license.revoke',
          ${licenseId},
          ${JSON.stringify({ previous_status: existing.status })}::jsonb
        )
      `;

      return { state: 'ok' as const, license: updated };
    });

    if (outcome.state === 'not_found') {
      return c.json({ error: 'NOT_FOUND', message: 'Licencia no encontrada' }, 404);
    }
    if (outcome.state === 'already_revoked') {
      return c.json({ error: 'ALREADY_REVOKED', message: 'La licencia ya estaba revocada' }, 409);
    }

    return c.json({ license: outcome.license });
  } finally {
    closeDbSafely(sql, c);
  }
});

// POST /api/v1/licenses/:id/reset-hwid — Resetea el HWID (máximo 2 veces por licencia)
licensesRouter.post('/:id/reset-hwid', async (c) => {
  const parsedId = uuidSchema.safeParse(c.req.param('id'));
  if (!parsedId.success) {
    return c.json({ error: 'VALIDATION_ERROR', message: 'ID de licencia inválido' }, 400);
  }

  const actorId = c.get('actorId');
  const licenseId = parsedId.data;
  const maxResets = Number.parseInt(c.env.MAX_HWID_RESETS || '2', 10) || 2;
  const sql = createDbClient(c.env.HYPERDRIVE.connectionString);

  try {
    const outcome = await sql.begin(async (tx) => {
      const [existing] = await tx<LicenseRow[]>`
        SELECT id, status, hwid_hash, hwid_reset_count
        FROM public.licenses
        WHERE id = ${licenseId}
        FOR UPDATE
      `;

      if (!existing) return { state: 'not_found' as const };
      if (existing.status === 'revoked') return { state: 'revoked' as const };
      if (!existing.hwid_hash) return { state: 'no_hwid' as const };
      if (existing.hwid_reset_count >= maxResets) return { state: 'limit_reached' as const };

      const [updated] = await tx<LicenseRow[]>`
        UPDATE public.licenses
        SET hwid_hash = NULL, hwid_reset_count = hwid_reset_count + 1
        WHERE id = ${licenseId}
        RETURNING
          id, project_id, key, type, status, expires_at,
          hwid_hash, hwid_reset_count, created_at, revoked_at
      `;

      await tx`
        INSERT INTO public.audit_log (actor_id, action, license_id, metadata)
        VALUES (
          ${actorId},
          'license.reset_hwid',
          ${licenseId},
          ${JSON.stringify({
            previous_hwid_hash: existing.hwid_hash,
            new_reset_count: (existing.hwid_reset_count ?? 0) + 1,
          })}::jsonb
        )
      `;

      return { state: 'ok' as const, license: updated };
    });

    if (outcome.state === 'not_found') {
      return c.json({ error: 'NOT_FOUND', message: 'Licencia no encontrada' }, 404);
    }
    if (outcome.state === 'revoked') {
      return c.json(
        { error: 'LICENSE_REVOKED', message: 'No se puede resetear HWID de una licencia revocada' },
        409,
      );
    }
    if (outcome.state === 'no_hwid') {
      return c.json(
        { error: 'HWID_NOT_BOUND', message: 'La licencia aún no tiene ningún HWID vinculado' },
        409,
      );
    }
    if (outcome.state === 'limit_reached') {
      return c.json(
        {
          error: 'HWID_RESET_LIMIT_REACHED',
          message: `Límite máximo de ${maxResets} resets de HWID alcanzado`,
        },
        409,
      );
    }

    return c.json({ license: outcome.license });
  } finally {
    closeDbSafely(sql, c);
  }
});
