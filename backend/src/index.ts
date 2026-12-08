import { Hono } from 'hono';
import { requireSupabaseAuth } from './middleware/auth';
import { dynamicCors } from './middleware/cors';
import { activateRouter } from './routes/activate';
import { auditRouter } from './routes/audit';
import { licensesRouter } from './routes/licenses';
import { projectsRouter } from './routes/projects';
import { statsRouter } from './routes/stats';
import type { AppEnv } from './types/env';

const app = new Hono<AppEnv>();

app.use('*', dynamicCors);

app.get('/health', (c) => {
  return c.json({ ok: true, service: 'stealth-keyauth-api' });
});

app.get('/api/v1/docs', (c) => {
  return c.json({
    openapi: '3.1.0',
    info: { title: 'Stealth Keyauth API', version: '1.0.0' },
    auth: 'Bearer <Supabase Auth JWT> en todas las rutas excepto POST /api/v1/activate',
    endpoints: {
      'POST /api/v1/activate': 'Público: activa/verifica licencia (project_slug, key, hwid_hash SHA-256)',
      'GET /api/v1/projects': 'Lista proyectos con métricas',
      'POST /api/v1/projects': 'Crea proyecto (name, slug, description)',
      'GET /api/v1/projects/:slug': 'Detalle de proyecto',
      'DELETE /api/v1/projects/:slug': 'Elimina proyecto',
      'GET /api/v1/licenses': 'Lista licencias (filtros: project_id, project_slug, status, type, search)',
      'POST /api/v1/licenses': 'Crea 1..50 licencias (project_id, type: trial|permanent, quantity)',
      'GET /api/v1/licenses/:id': 'Detalle de licencia, activaciones y auditoría',
      'POST /api/v1/licenses/:id/revoke': 'Revoca licencia manualmente',
      'POST /api/v1/licenses/:id/reset-hwid': 'Resetea HWID (máximo 2 usos)',
      'GET /api/v1/audit-logs': 'Historial de auditoría',
      'GET /api/v1/stats': 'Métricas globales del panel',
    },
  });
});

// Endpoint público de cliente (autenticado por clave + HWID SHA-256)
app.route('/api/v1/activate', activateRouter);

// Middleware JWT obligatorio para todas las rutas administrativas y de bots
app.use('/api/v1/projects/*', requireSupabaseAuth);
app.use('/api/v1/projects', requireSupabaseAuth);
app.use('/api/v1/licenses/*', requireSupabaseAuth);
app.use('/api/v1/licenses', requireSupabaseAuth);
app.use('/api/v1/audit-logs', requireSupabaseAuth);
app.use('/api/v1/stats', requireSupabaseAuth);
app.use('/api/v1/stats/*', requireSupabaseAuth);

app.route('/api/v1/projects', projectsRouter);
app.route('/api/v1/licenses', licensesRouter);
app.route('/api/v1/audit-logs', auditRouter);
app.route('/api/v1/stats', statsRouter);

app.onError((err, c) => {
  console.error('[Stealth Keyauth Worker Error]', err.message);
  return c.json(
    { error: 'INTERNAL_SERVER_ERROR', message: 'Error interno procesando la solicitud' },
    500,
  );
});

app.notFound((c) => {
  return c.json({ error: 'NOT_FOUND', message: 'Ruta no encontrada' }, 404);
});

export default app;
