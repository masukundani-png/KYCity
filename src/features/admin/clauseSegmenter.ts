import type { CreateClauseInput } from './types';

const PAGE_MARKER_RE = /^---\s*PAGE\s+(\d+)\s*---$/i;
const SECTION_RE = /^(\d+(?:\.\d+)*)\.\s+([A-Z][^\n]{2,120})$/;

export interface SegmentedClauseDraft {
  clauseNumber: string | null;
  heading: string | null;
  bodyOriginal: string;
  pageStart: number;
  pageEnd: number;
  sortOrder: number;
}

/**
 * Segments raw extracted legal text into numbered clauses while preserving page references.
 * Mirrors ingestion/kyc_ingest.py so browser-assisted review and Python ingestion stay aligned.
 */
export function segmentLegalText(rawText: string): SegmentedClauseDraft[] {
  const lines = rawText.split(/\r?\n/);
  const out: SegmentedClauseDraft[] = [];

  let currentNum: string | null = null;
  let currentHeading: string | null = null;
  let currentLines: string[] = [];
  let currentPage = 1;
  let startPage = 1;
  let endPage = 1;
  let order = 1;

  const flush = () => {
    const body = currentLines.join('\n').trim();
    if (!body) return;
    out.push({
      clauseNumber: currentNum,
      heading: currentHeading,
      bodyOriginal: body,
      pageStart: startPage,
      pageEnd: endPage,
      sortOrder: order++,
    });
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const pageMatch = PAGE_MARKER_RE.exec(line);
    if (pageMatch) {
      currentPage = Number.parseInt(pageMatch[1] ?? '1', 10) || currentPage;
      continue;
    }
    const secMatch = SECTION_RE.exec(line);
    if (secMatch) {
      flush();
      currentNum = secMatch[1] ?? null;
      currentHeading = secMatch[2] ?? null;
      currentLines = [];
      startPage = currentPage;
      endPage = currentPage;
    } else {
      if (currentLines.length === 0 && currentNum === null) {
        startPage = currentPage;
      }
      currentLines.push(line);
      endPage = currentPage;
    }
  }
  flush();
  return out;
}

export function toCreateClauseInputs(
  versionId: string,
  municipalityId: string,
  drafts: SegmentedClauseDraft[],
): CreateClauseInput[] {
  return drafts.map((d) => ({
    versionId,
    municipalityId,
    clauseNumber: d.clauseNumber,
    heading: d.heading,
    bodyOriginal: d.bodyOriginal,
    pageStart: d.pageStart,
    pageEnd: d.pageEnd,
    sortOrder: d.sortOrder,
  }));
}

export async function sha256Text(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return '0'.repeat(64);
}
