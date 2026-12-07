import { Hono } from 'hono';
import { closeDbSafely, createDbClient } from '../db/client';
import type { AppEnv } from '../types/env';
import type { ProjectRow, ProjectWithStatsRow } from '../types/models';
import { createProjectSchema, slugSchema } from '../utils/validation';

export const projectsRouter = new Hono<AppEnv>();

// GET /api/v1/projects — Lista proyectos con estadísticas de licencias
projectsRouter.get('/', async (c) => {
  const sql = createDbClient(c.env.HYPERDRIVE.connectionString);
  try {
    const projects = await sql<ProjectWithStatsRow[]>`
      SELECT
        p.id,
        p.name,
        p.slug,
        p.description,
        p.created_at,
        COUNT(l.id)::int AS total_licenses,
        COUNT(l.id) FILTER (
          WHERE l.status = 'active' AND (l.expires_at IS NULL OR l.expires_at > now())
        )::int AS active_licenses,
        COUNT(l.id) FILTER (WHERE l.status = 'revoked')::int AS revoked_licenses
      FROM public.projects p
      LEFT JOIN public.licenses l ON l.project_id = p.id
      GROUP BY p.id
      ORDER BY p.created_at DESC
    `;

    return c.json({ projects });
  } finally {
    closeDbSafely(sql, c);
  }
});

// POST /api/v1/projects — Crea un nuevo proyecto
projectsRouter.post('/', async (c) => {
  const rawBody = await c.req.json().catch(() => null);
  const parsed = createProjectSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      { error: 'VALIDATION_ERROR', details: parsed.error.flatten().fieldErrors },
      400,
    );
  }

  const actorId = c.get('actorId');
  const { name, slug, description } = parsed.data;
  const sql = createDbClient(c.env.HYPERDRIVE.connectionString);

  try {
    const project = await sql.begin(async (tx) => {
      const [created] = await tx<ProjectRow[]>`
        INSERT INTO public.projects (name, slug, description)
        VALUES (${name}, ${slug}, ${description})
        ON CONFLICT (slug) DO NOTHING
        RETURNING id, name, slug, description, created_at
      `;

      if (!created) return null;

      await tx`
        INSERT INTO public.audit_log (actor_id, action, license_id, metadata)
        VALUES (
          ${actorId},
          'project.create',
          NULL,
          ${JSON.stringify({ project_id: created.id, slug: created.slug })}::jsonb
        )
      `;

      return created;
    });

    if (!project) {
      return c.json(
        { error: 'PROJECT_EXISTS', message: `Ya existe un proyecto con el slug "${slug}"` },
        409,
      );
    }

    return c.json({ project }, 201);
  } finally {
    closeDbSafely(sql, c);
  }
});

// GET /api/v1/projects/:slug — Obtiene un proyecto por slug
projectsRouter.get('/:slug', async (c) => {
  const parsedSlug = slugSchema.safeParse(c.req.param('slug'));
  if (!parsedSlug.success) {
    return c.json({ error: 'VALIDATION_ERROR', message: 'Slug inválido' }, 400);
  }

  const sql = createDbClient(c.env.HYPERDRIVE.connectionString);
  try {
    const [project] = await sql<ProjectWithStatsRow[]>`
      SELECT
        p.id,
        p.name,
        p.slug,
        p.description,
        p.created_at,
        COUNT(l.id)::int AS total_licenses,
        COUNT(l.id) FILTER (
          WHERE l.status = 'active' AND (l.expires_at IS NULL OR l.expires_at > now())
        )::int AS active_licenses,
        COUNT(l.id) FILTER (WHERE l.status = 'revoked')::int AS revoked_licenses
      FROM public.projects p
      LEFT JOIN public.licenses l ON l.project_id = p.id
      WHERE p.slug = ${parsedSlug.data}
      GROUP BY p.id
    `;

    if (!project) {
      return c.json({ error: 'NOT_FOUND', message: 'Proyecto no encontrado' }, 404);
    }

    return c.json({ project });
  } finally {
    closeDbSafely(sql, c);
  }
});

// DELETE /api/v1/projects/:slug — Elimina un proyecto y sus licencias en cascada
projectsRouter.delete('/:slug', async (c) => {
  const parsedSlug = slugSchema.safeParse(c.req.param('slug'));
  if (!parsedSlug.success) {
    return c.json({ error: 'VALIDATION_ERROR', message: 'Slug inválido' }, 400);
  }

  const actorId = c.get('actorId');
  const sql = createDbClient(c.env.HYPERDRIVE.connectionString);

  try {
    const deleted = await sql.begin(async (tx) => {
      const [removed] = await tx<ProjectRow[]>`
        DELETE FROM public.projects
        WHERE slug = ${parsedSlug.data}
        RETURNING id, name, slug, description, created_at
      `;

      if (!removed) return null;

      await tx`
        INSERT INTO public.audit_log (actor_id, action, license_id, metadata)
        VALUES (
          ${actorId},
          'project.delete',
          NULL,
          ${JSON.stringify({ project_id: removed.id, slug: removed.slug })}::jsonb
        )
      `;

      return removed;
    });

    if (!deleted) {
      return c.json({ error: 'NOT_FOUND', message: 'Proyecto no encontrado' }, 404);
    }

    return c.json({ deleted });
  } finally {
    closeDbSafely(sql, c);
  }
});
