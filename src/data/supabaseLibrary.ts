import type { TypedSupabaseClient } from '../lib/supabase/client';
import type {
  ClauseRecord,
  InstrumentDetail,
  LibraryRepository,
  SearchPage,
  SearchQuery,
  SourceRecord,
  VersionSummary,
} from '../features/library/types';
import type { SearchLibraryRow } from '../lib/supabase/database.types';

// Explicit column lists: the API roles have no SELECT on internal columns (migration 0005, F-23),
// so `select *` on these tables is refused by design.
const VERSION_COLUMNS =
  'id, version_label, legal_status, is_current_candidate, publication_date, commencement_date, effective_from, effective_to, gazette_name, gazette_number, gazette_issue, notice_number, page_range, source_file_sha256, extracted_text_sha256, extraction_method, verified_at, approved_at';
const SOURCE_COLUMNS =
  'id, source_type, publisher_name, title, source_url, accessed_at, source_reference, is_primary_authority';
const CLAUSE_COLUMNS =
  'id, parent_clause_id, clause_number, heading, body_original, page_start, page_end, paragraph_locator, sort_order';

const MATCH_KINDS = ['browse', 'title', 'description', 'clause'] as const;

function mapSearchRow(r: SearchLibraryRow) {
  const kind = MATCH_KINDS.find((k) => k === r.match_kind) ?? 'browse';
  return {
    instrumentId: r.instrument_id,
    slug: r.slug,
    title: r.title,
    shortDescription: r.short_description,
    categoryId: r.category_id,
    versionId: r.version_id,
    versionLabel: r.version_label,
    legalStatus: r.legal_status,
    isCurrentLaw: r.is_current_law,
    effectiveFrom: r.effective_from,
    matchKind: kind,
    clauseId: r.clause_id,
    clauseNumber: r.clause_number,
    clauseHeading: r.clause_heading,
    snippet: r.snippet,
  };
}

export function supabaseLibrary(db: TypedSupabaseClient): LibraryRepository {
  return {
    async search(q: SearchQuery): Promise<SearchPage> {
      const { data, error } = await db.rpc('search_library', {
        p_municipality_id: q.municipalityId,
        p_query: q.query === '' ? null : q.query,
        p_category_id: q.categoryId ?? null,
        p_scope: q.scope,
        p_limit: q.limit,
        p_offset: q.offset,
      });
      if (error) throw new Error('Search failed');
      const rows = data ?? [];
      return { items: rows.map(mapSearchRow), total: Number(rows[0]?.total_count ?? 0) };
    },

    async getInstrument(municipalityId, slug): Promise<InstrumentDetail | null> {
      const inst = await db
        .from('legal_instruments')
        .select('id, slug, title, short_description, category_id, legal_status, instrument_type')
        .eq('municipality_id', municipalityId)
        .eq('slug', slug)
        .eq('workflow_status', 'published')
        .maybeSingle();
      if (inst.error) throw new Error('Could not load document');
      if (!inst.data) return null;

      const vers = await db
        .from('legal_versions')
        .select(VERSION_COLUMNS)
        .eq('instrument_id', inst.data.id)
        .eq('municipality_id', municipalityId)
        .eq('workflow_status', 'published')
        .order('effective_from', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false });
      if (vers.error) throw new Error('Could not load versions');

      const versions: VersionSummary[] = vers.data.map((v) => ({
        id: v.id,
        label: v.version_label,
        legalStatus: v.legal_status,
        isCurrentCandidate: v.is_current_candidate,
        publicationDate: v.publication_date,
        commencementDate: v.commencement_date,
        effectiveFrom: v.effective_from,
        effectiveTo: v.effective_to,
        gazetteName: v.gazette_name,
        gazetteNumber: v.gazette_number,
        gazetteIssue: v.gazette_issue,
        noticeNumber: v.notice_number,
        pageRange: v.page_range,
        sourceFileSha256: v.source_file_sha256,
        extractedTextSha256: v.extracted_text_sha256,
        extractionMethod: v.extraction_method,
        verifiedAt: v.verified_at,
        approvedAt: v.approved_at,
      }));
      return {
        instrument: {
          id: inst.data.id,
          slug: inst.data.slug,
          title: inst.data.title,
          shortDescription: inst.data.short_description,
          categoryId: inst.data.category_id,
          legalStatus: inst.data.legal_status,
          instrumentType: inst.data.instrument_type,
        },
        versions,
      };
    },

    async getVersionDetail(versionId) {
      const [src, cl] = await Promise.all([
        db
          .from('legal_sources')
          .select(SOURCE_COLUMNS)
          .eq('version_id', versionId)
          .order('created_at'),
        db
          .from('legal_clauses')
          .select(CLAUSE_COLUMNS)
          .eq('version_id', versionId)
          .eq('review_status', 'reviewed')
          .order('sort_order')
          .limit(5000),
      ]);
      if (src.error || cl.error) throw new Error('Could not load document text');
      const sources: SourceRecord[] = src.data.map((s) => ({
        id: s.id,
        sourceType: s.source_type,
        publisherName: s.publisher_name,
        title: s.title,
        url: s.source_url,
        accessedAt: s.accessed_at,
        reference: s.source_reference,
        isPrimaryAuthority: s.is_primary_authority,
      }));
      const clauses: ClauseRecord[] = cl.data.map((c) => ({
        id: c.id,
        parentId: c.parent_clause_id,
        number: c.clause_number,
        heading: c.heading,
        body: c.body_original,
        pageStart: c.page_start,
        pageEnd: c.page_end,
        locator: c.paragraph_locator,
        sortOrder: c.sort_order,
      }));
      return { sources, clauses };
    },
  };
}
