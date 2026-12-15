import type { LegalStatus } from '../../lib/supabase/database.types';

/** Which legal statuses a search covers. 'current' is the default; everything else is clearly labelled. */
export const SEARCH_SCOPES = ['current', 'draft', 'historical', 'unverified', 'all'] as const;
export type SearchScope = (typeof SEARCH_SCOPES)[number];

export const PAGE_SIZE = 10;
export const MAX_QUERY_LENGTH = 200;

export interface SearchQuery {
  municipalityId: string;
  query: string;
  categoryId?: string;
  scope: SearchScope;
  limit: number;
  offset: number;
}

export interface SearchResult {
  instrumentId: string;
  slug: string;
  title: string;
  shortDescription: string | null;
  categoryId: string | null;
  versionId: string;
  versionLabel: string | null;
  legalStatus: LegalStatus;
  /** Authoritative: computed by the database (current_law_versions), never by the browser. */
  isCurrentLaw: boolean;
  effectiveFrom: string | null;
  matchKind: 'browse' | 'title' | 'description' | 'clause';
  clauseId: string | null;
  clauseNumber: string | null;
  clauseHeading: string | null;
  /** Plain text; matched terms wrapped in ⟦ ⟧. Render as TEXT only, never as HTML. */
  snippet: string | null;
}

export interface SearchPage {
  items: SearchResult[];
  total: number;
}

export interface InstrumentSummary {
  id: string;
  slug: string;
  title: string;
  shortDescription: string | null;
  categoryId: string | null;
  legalStatus: LegalStatus;
  instrumentType: string;
}

export interface VersionSummary {
  id: string;
  label: string | null;
  legalStatus: LegalStatus;
  isCurrentCandidate: boolean;
  publicationDate: string | null;
  commencementDate: string | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  gazetteName: string | null;
  gazetteNumber: string | null;
  gazetteIssue: string | null;
  noticeNumber: string | null;
  pageRange: string | null;
  sourceFileSha256: string | null;
  extractedTextSha256: string | null;
  extractionMethod: string | null;
  verifiedAt: string | null;
  approvedAt: string | null;
}

export interface InstrumentDetail {
  instrument: InstrumentSummary;
  /** Published versions, newest first. */
  versions: VersionSummary[];
}

export interface SourceRecord {
  id: string;
  sourceType: string;
  publisherName: string;
  title: string;
  url: string;
  accessedAt: string | null;
  reference: string | null;
  isPrimaryAuthority: boolean;
}

export interface ClauseRecord {
  id: string;
  parentId: string | null;
  number: string | null;
  heading: string | null;
  body: string;
  pageStart: number | null;
  pageEnd: number | null;
  locator: string | null;
  sortOrder: number;
}

export interface VersionDetail {
  sources: SourceRecord[];
  clauses: ClauseRecord[];
}

export interface LibraryRepository {
  /** Search or browse ONE municipality. Never crosses municipalities. */
  search(query: SearchQuery): Promise<SearchPage>;
  /** Published instrument and its published versions, or null if there is no such published document. */
  getInstrument(municipalityId: string, slug: string): Promise<InstrumentDetail | null>;
  getVersionDetail(versionId: string): Promise<VersionDetail>;
}
