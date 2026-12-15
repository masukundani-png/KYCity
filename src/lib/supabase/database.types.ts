/**
 * Subset of the database types used by the public and staff UI.
 * Regenerate the full file with `npm run db:types` once a Supabase project is linked
 * (supabase gen types typescript). Keep in sync with supabase/migrations.
 */
export type RolloutStatus = 'coming_soon' | 'researching' | 'verification' | 'live' | 'paused';
export type LegalStatus = 'draft' | 'in_force' | 'repealed' | 'superseded' | 'unknown';
export type WorkflowStatus =
  | 'discovered'
  | 'ingested'
  | 'metadata_review'
  | 'legal_verification'
  | 'clause_review'
  | 'translation_review'
  | 'approved'
  | 'published'
  | 'rejected'
  | 'needs_recheck';
export type AdminRole =
  | 'content_editor'
  | 'legal_reviewer'
  | 'translator'
  | 'publisher'
  | 'admin';
export type UiTranslationStatus = 'source' | 'machine_draft' | 'human_reviewed' | 'not_available';

export type MunicipalityRow = {
  id: string;
  name: string;
  slug: string;
  municipality_type: string;
  province: string;
  country_code: string;
  official_website_url: string | null;
  is_enabled: boolean;
  rollout_status: RolloutStatus;
  created_at: string;
  updated_at: string;
};

export type CategoryRow = {
  id: string;
  parent_id: string | null;
  slug: string;
  name: string;
  description: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
};

export type LanguageRow = {
  code: string;
  name: string;
  native_name: string;
  is_interface_enabled: boolean;
  ui_translation_status: UiTranslationStatus;
  sort_order: number;
  created_at: string;
};

export type LegalInstrumentRow = {
  id: string;
  municipality_id: string;
  category_id: string | null;
  title: string;
  slug: string;
  instrument_type: string;
  short_description: string | null;
  legal_status: LegalStatus;
  workflow_status: WorkflowStatus;
  jurisdiction_notes: string | null;
  created_at: string;
  updated_at: string;
};

export type LegalVersionRow = {
  id: string;
  instrument_id: string;
  municipality_id: string;
  version_label: string | null;
  publication_date: string | null;
  commencement_date: string | null;
  effective_from: string | null;
  effective_to: string | null;
  gazette_name: string | null;
  gazette_number: string | null;
  gazette_issue: string | null;
  notice_number: string | null;
  page_range: string | null;
  legal_status: LegalStatus;
  workflow_status: WorkflowStatus;
  is_current_candidate: boolean;
  source_file_path?: string | null;
  source_file_sha256: string | null;
  extracted_text_sha256: string | null;
  extraction_method: string | null;
  reviewer_notes?: string | null;
  verified_by?: string | null;
  verified_at: string | null;
  approved_by?: string | null;
  approved_at: string | null;
  created_at: string;
  updated_at: string;
};

export type LegalSourceRow = {
  id: string;
  version_id: string;
  municipality_id: string;
  source_type: string;
  publisher_name: string;
  title: string;
  source_url: string;
  accessed_at: string | null;
  source_reference: string | null;
  is_primary_authority: boolean;
  rights_notes?: string | null;
  verification_notes?: string | null;
  created_at: string;
};

export type LegalClauseRow = {
  id: string;
  version_id: string;
  municipality_id: string;
  parent_clause_id: string | null;
  clause_number: string | null;
  heading: string | null;
  body_original: string;
  page_start: number | null;
  page_end: number | null;
  paragraph_locator: string | null;
  sort_order: number;
  review_status: 'pending' | 'reviewed' | 'rejected';
  created_at: string;
};

export type TranslationRow = {
  id: string;
  version_id: string;
  municipality_id: string;
  clause_id: string | null;
  language_code: string;
  translation_type: 'official_text' | 'plain_language' | 'summary' | 'glossary';
  translated_text: string;
  translation_status: 'machine_draft' | 'human_review' | 'reviewed' | 'approved' | 'rejected';
  translator_name: string | null;
  reviewer_id?: string | null;
  reviewed_at: string | null;
  source_version_checksum: string | null;
  created_at: string;
  updated_at: string;
};

export type NoticeRow = {
  id: string;
  municipality_id: string;
  instrument_id: string | null;
  version_id: string | null;
  title: string;
  notice_type: string;
  summary: string | null;
  source_url: string;
  published_at: string | null;
  comment_deadline: string | null;
  status: 'draft' | 'open_for_comment' | 'closed' | 'published' | 'unverified' | 'withdrawn';
  verified_at: string | null;
  created_at: string;
  updated_at: string;
};

export type ServiceDirectoryRow = {
  id: string;
  municipality_id: string;
  category: string;
  name: string;
  description: string | null;
  official_url: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  is_third_party: boolean;
  verification_status: 'unverified' | 'verified' | 'needs_recheck' | 'retired';
  verified_at: string | null;
  created_at: string;
  updated_at: string;
};

export type AuditLogRow = {
  id: number;
  actor_user_id: string | null;
  action: string;
  entity_table: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
};

export type SearchLibraryRow = {
  instrument_id: string;
  slug: string;
  title: string;
  short_description: string | null;
  category_id: string | null;
  version_id: string;
  version_label: string | null;
  legal_status: LegalStatus;
  is_current_law: boolean;
  effective_from: string | null;
  match_kind: string;
  clause_id: string | null;
  clause_number: string | null;
  clause_heading: string | null;
  snippet: string | null;
  rank: number;
  total_count: number;
};

export type VerifiedChunkMatchRow = {
  chunk_id: string;
  clause_id: string | null;
  version_id: string;
  instrument_id: string;
  instrument_slug: string;
  instrument_title: string;
  version_label: string | null;
  clause_number: string | null;
  clause_heading: string | null;
  content: string;
  page_start: number | null;
  page_end: number | null;
  source_url: string;
  source_title: string;
  rank: number;
};

type TableDef<Row, Insert = Partial<Row>, Update = Partial<Row>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      municipalities: TableDef<MunicipalityRow>;
      categories: TableDef<CategoryRow>;
      languages: TableDef<LanguageRow>;
      legal_instruments: TableDef<LegalInstrumentRow>;
      legal_versions: TableDef<LegalVersionRow>;
      legal_sources: TableDef<LegalSourceRow>;
      legal_clauses: TableDef<LegalClauseRow>;
      translations: TableDef<TranslationRow>;
      notices: TableDef<NoticeRow>;
      service_directory: TableDef<ServiceDirectoryRow>;
      audit_logs: TableDef<AuditLogRow, Record<string, never>, Record<string, never>>;
    };
    Views: Record<string, never>;
    Functions: {
      search_library: {
        Args: {
          p_municipality_id: string;
          p_query?: string | null;
          p_category_id?: string | null;
          p_scope?: string;
          p_limit?: number;
          p_offset?: number;
        };
        Returns: SearchLibraryRow[];
      };
      match_verified_chunks: {
        Args: {
          p_municipality_id: string;
          p_query: string;
          p_limit?: number;
        };
        Returns: VerifiedChunkMatchRow[];
      };
      staff_get_my_roles: {
        Args: Record<string, never>;
        Returns: string[];
      };
      staff_list_instruments: {
        Args: { p_municipality_id?: string | null };
        Returns: LegalInstrumentRow[];
      };
      staff_list_versions: {
        Args: { p_instrument_id: string };
        Returns: LegalVersionRow[];
      };
      staff_list_sources: {
        Args: { p_version_id: string };
        Returns: LegalSourceRow[];
      };
      staff_list_audit_logs: {
        Args: { p_limit?: number };
        Returns: AuditLogRow[];
      };
    };
    Enums: {
      metro_rollout_status: RolloutStatus;
      legal_status: LegalStatus;
      workflow_status: WorkflowStatus;
      admin_role: AdminRole;
    };
    CompositeTypes: Record<string, never>;
  };
}
