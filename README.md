# Stealth Keyauth

Sistema serverless de gestión de licencias para **Stealth Projects**, construido con Cloudflare Workers (Hono), Cloudflare Hyperdrive, Cloudflare Pages (SvelteKit SPA) y Supabase (PostgreSQL + Auth).

## Requisitos previos

- **Node.js** >= 22
- **pnpm** >= 10
- **Docker** (requerido por Supabase CLI para entorno local)
- **Supabase CLI** y **Wrangler** (incluidos como devDependencies en el workspace)

## Desarrollo local

1. **Instalar dependencias:**
   ```bash
   pnpm install
   ```

2. **Configurar variables de entorno locales:**
   ```bash
   cp backend/.dev.vars.example backend/.dev.vars
   cp frontend/.env.example frontend/.env
   ```

3. **Levantar Supabase local y aplicar migraciones:**
   ```bash
   pnpm db:start
   pnpm db:reset
   pnpm types:gen
   ```
   > Copia el `API URL`, `anon key`, `service_role key` y `JWT secret` mostrados por `supabase status` en `backend/.dev.vars` y `frontend/.env`.

4. **Iniciar Backend (Worker) + Frontend (SvelteKit) en paralelo:**
   ```bash
   pnpm dev
   ```

## Despliegue a producción (100% gratuito y automatizado)

1. **Supabase:** Crea un proyecto en Supabase (Free Tier) y obtén el `Project Ref`, `DB Password`, `URL`, `anon key`, `service_role key` y `JWT Secret`.
2. **Cloudflare Hyperdrive:** Crea la configuración apuntando al Postgres de Supabase:
   ```bash
   pnpm exec wrangler hyperdrive create stealth-keyauth-db \
     --connection-string="postgresql://postgres:<DB_PASSWORD>@db.<PROJECT_REF>.supabase.co:5432/postgres"
   ```
   Guarda el UUID devuelto para `CLOUDFLARE_HYPERDRIVE_ID`.
3. **Cloudflare Pages:** Crea el proyecto `stealth-keyauth-panel`:
   ```bash
   pnpm exec wrangler pages project create stealth-keyauth-panel --production-branch=main
   ```
4. **GitHub Secrets:** Añade en *Settings → Secrets and variables → Actions*:
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
   - `CLOUDFLARE_HYPERDRIVE_ID`
   - `SUPABASE_ACCESS_TOKEN`
   - `SUPABASE_PROJECT_REF`
   - `SUPABASE_DB_PASSWORD`
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_JWT_SECRET`
   - `ALLOWED_ORIGIN`
   - `PUBLIC_API_URL`
5. **Deploy automático:** Haz `git push origin main`.
