import { Hono } from 'hono';
import { closeDbSafely, createDbClient } from '../db/client';
import type { AppEnv } from '../types/env';
import type { LicenseRow } from '../types/models';
import { activateLicenseSchema, extractClientIp } from '../utils/validation';

export const activateRouter = new Hono<AppEnv>();

// POST /api/v1/activate — Activación y verificación de licencia por HWID (SHA-256)
activateRouter.post('/', async (c) => {
  const rawBody = await c.req.json().catch(() => null);
  const parsed = activateLicenseSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      {
        valid: false,
        error: 'VALIDATION_ERROR',
        details: parsed.error.flatten().fieldErrors,
      },
      400,
    );
  }

  const { project_slug, key, hwid_hash } = parsed.data;
  const maxResets = Number.parseInt(c.env.MAX_HWID_RESETS || '2', 10) || 2;
  const clientIp = extractClientIp(
    c.req.header('cf-connecting-ip') ?? c.req.header('x-forwarded-for'),
  );
  const userAgent = (c.req.header('user-agent') ?? '').slice(0, 255);
  const sql = createDbClient(c.env.HYPERDRIVE.connectionString);

  try {
    const outcome = await sql.begin(async (tx) => {
      const [license] = await tx<LicenseRow[]>`
        SELECT
          l.id, l.project_id, l.key, l.type, l.status, l.expires_at,
          l.hwid_hash, l.hwid_reset_count, l.created_at, l.revoked_at
        FROM public.licenses l
        INNER JOIN public.projects p ON p.id = l.project_id
        WHERE l.key = ${key} AND p.slug = ${project_slug}
        FOR UPDATE OF l
      `;

      if (!license) {
        return {
          code: 404 as const,
          error: 'LICENSE_NOT_FOUND',
          message: 'Licencia o proyecto inválido',
        };
      }

      if (license.status === 'revoked') {
        return { code: 403 as const, error: 'LICENSE_REVOKED', message: 'Licencia revocada' };
      }

      const isExpired =
        license.status === 'expired' ||
        (license.expires_at !== null && new Date(license.expires_at).getTime() <= Date.now());

      if (isExpired) {
        if (license.status !== 'expired') {
          await tx`
            UPDATE public.licenses SET status = 'expired' WHERE id = ${license.id}
          `;
          await tx`
            INSERT INTO public.audit_log (actor_id, action, license_id, metadata)
            VALUES (
              NULL,
              'license.expired',
              ${license.id},
              ${JSON.stringify({ project_slug })}::jsonb
            )
          `;
        }
        return { code: 403 as const, error: 'LICENSE_EXPIRED', message: 'La licencia ha expirado' };
      }

      const isFirstBinding = license.hwid_hash === null;
      if (!isFirstBinding && license.hwid_hash !== hwid_hash) {
        await tx`
          INSERT INTO public.audit_log (actor_id, action, license_id, metadata)
          VALUES (
            NULL,
            'license.hwid_mismatch',
            ${license.id},
            ${JSON.stringify({ attempted_hwid: hwid_hash, ip: clientIp })}::jsonb
          )
        `;
        return {
          code: 403 as const,
          error: 'HWID_MISMATCH',
          message: 'Licencia vinculada a otro dispositivo',
        };
      }

      if (isFirstBinding) {
        await tx`
          UPDATE public.licenses
          SET hwid_hash = ${hwid_hash}
          WHERE id = ${license.id}
        `;
      }

      await tx`
        INSERT INTO public.activations (license_id, hwid_hash, ip, user_agent)
        VALUES (${license.id}, ${hwid_hash}, ${clientIp}::inet, ${userAgent})
      `;

      await tx`
        INSERT INTO public.audit_log (actor_id, action, license_id, metadata)
        VALUES (
          NULL,
          ${isFirstBinding ? 'license.activate' : 'license.verify'},
          ${license.id},
          ${JSON.stringify({ project_slug, ip: clientIp, first_binding: isFirstBinding })}::jsonb
        )
      `;

      return {
        code: 200 as const,
        license: {
          id: license.id,
          project_slug,
          type: license.type,
          status: license.status,
          expires_at: license.expires_at,
          hwid_reset_count: license.hwid_reset_count,
          remaining_hwid_resets: Math.max(0, maxResets - license.hwid_reset_count),
          first_binding: isFirstBinding,
        },
      };
    });

    if (outcome.code !== 200) {
      return c.json(
        { valid: false, error: outcome.error, message: outcome.message },
        outcome.code,
      );
    }

    return c.json({ valid: true, license: outcome.license }, 200);
  } finally {
    closeDbSafely(sql, c);
  }
});
