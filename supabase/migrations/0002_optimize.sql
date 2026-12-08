-- ============================================================================
-- Stealth Keyauth — Índices, endurecimiento de funciones y cierre de Data API
-- El Worker entra por Hyperdrive como rol propietario (bypass RLS).
-- anon/authenticated no deben leer licencias ni claves por PostgREST.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.enforce_license_defaults()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $$
BEGIN
    IF NEW.type = 'trial' AND NEW.expires_at IS NULL THEN
        NEW.expires_at := COALESCE(NEW.created_at, pg_catalog.now()) + interval '3 hours';
    ELSIF NEW.type = 'permanent' THEN
        NEW.expires_at := NULL;
    END IF;

    IF NEW.status = 'revoked' AND NEW.revoked_at IS NULL THEN
        NEW.revoked_at := pg_catalog.now();
    ELSIF NEW.status <> 'revoked' THEN
        NEW.revoked_at := NULL;
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_license_defaults() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.enforce_license_defaults() FROM anon, authenticated;

-- Listados del panel: proyecto + orden por creación, y filtros de estado.
CREATE INDEX IF NOT EXISTS idx_licenses_project_created_at
    ON public.licenses (project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_licenses_status_created_at
    ON public.licenses (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_projects_created_at
    ON public.projects (created_at DESC);

REVOKE ALL ON TABLE public.projects FROM anon, authenticated;
REVOKE ALL ON TABLE public.licenses FROM anon, authenticated;
REVOKE ALL ON TABLE public.activations FROM anon, authenticated;
REVOKE ALL ON TABLE public.audit_log FROM anon, authenticated;
