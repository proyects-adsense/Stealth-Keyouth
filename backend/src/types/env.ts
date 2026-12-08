export interface Bindings {
  HYPERDRIVE: Hyperdrive;
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  SUPABASE_JWT_SECRET: string;
  ALLOWED_ORIGIN: string;
  ENVIRONMENT: string;
  TRIAL_DURATION_HOURS: string;
  MAX_HWID_RESETS: string;
  /** Lista opcional de correos separados por coma. Vacío = cualquier usuario autenticado. */
  ADMIN_EMAILS?: string;
}

export interface AuthVariables {
  actorId: string;
  actorEmail: string | null;
  actorRole: string;
}

export interface AppEnv {
  Bindings: Bindings;
  Variables: AuthVariables;
}
