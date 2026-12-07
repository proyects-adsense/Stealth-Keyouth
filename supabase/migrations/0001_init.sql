-- ============================================================================
-- Stealth Keyauth — Initial PostgreSQL Schema
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
CREATE TYPE public.license_type AS ENUM ('trial', 'permanent');
CREATE TYPE public.license_status AS ENUM ('active', 'expired', 'revoked');

-- ----------------------------------------------------------------------------
-- 1. Projects
-- ----------------------------------------------------------------------------
CREATE TABLE public.projects (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name        text NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 100),
    slug        text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
    description text NOT NULL DEFAULT '',
    created_at  timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. Licenses
-- ----------------------------------------------------------------------------
CREATE TABLE public.licenses (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id       uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    key              text NOT NULL UNIQUE CHECK (char_length(key) >= 16),
    type             public.license_type NOT NULL,
    status           public.license_status NOT NULL DEFAULT 'active',
    expires_at       timestamptz,
    hwid_hash        text CHECK (hwid_hash IS NULL OR hwid_hash ~ '^[a-f0-9]{64}$'),
    hwid_reset_count integer NOT NULL DEFAULT 0 CHECK (hwid_reset_count >= 0 AND hwid_reset_count <= 2),
    created_at       timestamptz NOT NULL DEFAULT now(),
    revoked_at       timestamptz,

    CONSTRAINT chk_license_expiration_by_type CHECK (
        (type = 'trial' AND expires_at IS NOT NULL)
        OR (type = 'permanent' AND expires_at IS NULL)
    ),
    CONSTRAINT chk_license_revoked_timestamp CHECK (
        (status = 'revoked' AND revoked_at IS NOT NULL)
        OR (status <> 'revoked' AND revoked_at IS NULL)
    )
);

-- Garantiza expiración automática de 3 horas en licencias trial al insertar
CREATE OR REPLACE FUNCTION public.enforce_license_defaults()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.type = 'trial' AND NEW.expires_at IS NULL THEN
        NEW.expires_at := COALESCE(NEW.created_at, now()) + interval '3 hours';
    ELSIF NEW.type = 'permanent' THEN
        NEW.expires_at := NULL;
    END IF;

    IF NEW.status = 'revoked' AND NEW.revoked_at IS NULL THEN
        NEW.revoked_at := now();
    ELSIF NEW.status <> 'revoked' THEN
        NEW.revoked_at := NULL;
    END IF;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_licenses_enforce_defaults
    BEFORE INSERT OR UPDATE ON public.licenses
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_license_defaults();

-- ----------------------------------------------------------------------------
-- 3. Activations
-- ----------------------------------------------------------------------------
CREATE TABLE public.activations (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    license_id   uuid NOT NULL REFERENCES public.licenses(id) ON DELETE CASCADE,
    hwid_hash    text NOT NULL CHECK (hwid_hash ~ '^[a-f0-9]{64}$'),
    ip           inet,
    user_agent   text NOT NULL DEFAULT '',
    activated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 4. Audit Log
-- ----------------------------------------------------------------------------
CREATE TABLE public.audit_log (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
    action     text NOT NULL CHECK (char_length(trim(action)) > 0),
    license_id uuid REFERENCES public.licenses(id) ON DELETE SET NULL,
    metadata   jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- Índices para consultas frecuentes
-- ----------------------------------------------------------------------------
CREATE INDEX idx_licenses_project_id
    ON public.licenses (project_id);

CREATE INDEX idx_licenses_status_expires_at
    ON public.licenses (status, expires_at)
    WHERE status = 'active' AND expires_at IS NOT NULL;

CREATE INDEX idx_licenses_hwid_hash
    ON public.licenses (hwid_hash)
    WHERE hwid_hash IS NOT NULL;

CREATE INDEX idx_activations_license_id_activated_at
    ON public.activations (license_id, activated_at DESC);

CREATE INDEX idx_audit_log_license_id_created_at
    ON public.audit_log (license_id, created_at DESC);

CREATE INDEX idx_audit_log_actor_id_created_at
    ON public.audit_log (actor_id, created_at DESC);

CREATE INDEX idx_audit_log_created_at
    ON public.audit_log (created_at DESC);

-- ----------------------------------------------------------------------------
-- Row Level Security (bloquea acceso directo vía PostgREST / anon key)
-- Todo acceso ocurre vía Cloudflare Worker + Hyperdrive
-- ----------------------------------------------------------------------------
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.licenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
