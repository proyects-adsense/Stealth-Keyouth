export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      activations: {
        Row: {
          activated_at: string;
          hwid_hash: string;
          id: string;
          ip: unknown | null;
          license_id: string;
          user_agent: string;
        };
        Insert: {
          activated_at?: string;
          hwid_hash: string;
          id?: string;
          ip?: unknown | null;
          license_id: string;
          user_agent?: string;
        };
        Update: {
          activated_at?: string;
          hwid_hash?: string;
          id?: string;
          ip?: unknown | null;
          license_id?: string;
          user_agent?: string;
        };
      };
      audit_log: {
        Row: {
          action: string;
          actor_id: string | null;
          created_at: string;
          id: string;
          license_id: string | null;
          metadata: Json;
        };
        Insert: {
          action: string;
          actor_id?: string | null;
          created_at?: string;
          id?: string;
          license_id?: string | null;
          metadata?: Json;
        };
        Update: {
          action?: string;
          actor_id?: string | null;
          created_at?: string;
          id?: string;
          license_id?: string | null;
          metadata?: Json;
        };
      };
      licenses: {
        Row: {
          created_at: string;
          expires_at: string | null;
          hwid_hash: string | null;
          hwid_reset_count: number;
          id: string;
          key: string;
          project_id: string;
          revoked_at: string | null;
          status: Database['public']['Enums']['license_status'];
          type: Database['public']['Enums']['license_type'];
        };
        Insert: {
          created_at?: string;
          expires_at?: string | null;
          hwid_hash?: string | null;
          hwid_reset_count?: number;
          id?: string;
          key: string;
          project_id: string;
          revoked_at?: string | null;
          status?: Database['public']['Enums']['license_status'];
          type: Database['public']['Enums']['license_type'];
        };
        Update: {
          created_at?: string;
          expires_at?: string | null;
          hwid_hash?: string | null;
          hwid_reset_count?: number;
          id?: string;
          key?: string;
          project_id?: string;
          revoked_at?: string | null;
          status?: Database['public']['Enums']['license_status'];
          type?: Database['public']['Enums']['license_type'];
        };
      };
      projects: {
        Row: {
          created_at: string;
          description: string;
          id: string;
          name: string;
          slug: string;
        };
        Insert: {
          created_at?: string;
          description?: string;
          id?: string;
          name: string;
          slug: string;
        };
        Update: {
          created_at?: string;
          description?: string;
          id?: string;
          name?: string;
          slug?: string;
        };
      };
    };
    Enums: {
      license_status: 'active' | 'expired' | 'revoked';
      license_type: 'trial' | 'permanent';
    };
  };
}
