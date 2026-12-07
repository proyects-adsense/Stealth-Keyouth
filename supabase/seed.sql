-- Seed opcional para entorno local de desarrollo (`pnpm db:reset`)
INSERT INTO public.projects (name, slug, description)
VALUES
  ('Stealth Loader', 'stealth-loader', 'Cliente principal de acceso de Stealth Projects'),
  ('Stealth Toolset', 'stealth-toolset', 'Suite de utilidades y software interno')
ON CONFLICT (slug) DO NOTHING;
