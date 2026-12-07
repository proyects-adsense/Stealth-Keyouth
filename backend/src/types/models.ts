export type LicenseType = 'trial' | 'permanent';
export type LicenseStatus = 'active' | 'expired' | 'revoked';

export interface ProjectRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  created_at: string;
}

export interface ProjectWithStatsRow extends ProjectRow {
  total_licenses: number;
  active_licenses: number;
  revoked_licenses: number;
}

export interface LicenseRow {
  id: string;
  project_id: string;
  key: string;
  type: LicenseType;
  status: LicenseStatus;
  expires_at: string | null;
  hwid_hash: string | null;
  hwid_reset_count: number;
  created_at: string;
  revoked_at: string | null;
}

export interface LicenseWithProjectRow extends LicenseRow {
  project_name: string;
  project_slug: string;
}

export interface ActivationRow {
  id: string;
  license_id: string;
  hwid_hash: string;
  ip: string | null;
  user_agent: string;
  activated_at: string;
}

export interface AuditLogRow {
  id: string;
  actor_id: string | null;
  action: string;
  license_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}
