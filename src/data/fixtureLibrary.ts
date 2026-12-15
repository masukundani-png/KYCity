import { isCurrentLawVersion, todayIso } from '../features/library/currentLaw';
import type {
  LibraryRepository,
  SearchQuery,
  SearchResult,
  VersionSummary,
} from '../features/library/types';
import { SAMPLE_DOCUMENTS, type SampleDocument } from './sampleLibrary';

/**
 * In-memory library for development/tests. It approximates — it does not reproduce — the database
 * search (substring matching, no stemming). Search semantics are verified against PostgreSQL in
 * supabase/tests/02_library_search.test.sql.
 */
export function fixtureLibrary(
  docs: readonly SampleDocument[] = SAMPLE_DOCUMENTS,
): LibraryRepository {
  const today = todayIso();

  const scopeMatches = (scope: SearchQuery['scope'], v: VersionSummary, isCur: boolean) =>
    scope === 'all' ||
    (scope === 'current' && isCur) ||
    (scope === 'draft' && v.legalStatus === 'draft') ||
    (scope === 'historical' && (v.legalStatus === 'repealed' || v.legalStatus === 'superseded')) ||
    (scope === 'unverified' && v.legalStatus === 'unknown');

  const group = (r: SearchResult) =>
    r.isCurrentLaw
      ? 0
      : r.legalStatus === 'draft'
        ? 1
        : r.legalStatus === 'in_force'
          ? 3
          : r.legalStatus === 'unknown'
            ? 4
            : 2;

  return {
    search(q) {
      const term = q.query.trim().toLowerCase();
      const results: SearchResult[] = [];
      for (const d of docs) {
        if (d.instrument.municipalityId !== q.municipalityId) continue;
        if (q.categoryId && d.instrument.categoryId !== q.categoryId) continue;
        const candidates = d.versions
          .map((x) => ({ x, cur: isCurrentLawVersion(d.instrument, x.version, today) }))
          .filter(({ x, cur }) => scopeMatches(q.scope, x.version, cur))
          .sort(
            (a, b) =>
              Number(b.cur) - Number(a.cur) ||
              Number(b.x.version.isCurrentCandidate) - Number(a.x.version.isCurrentCandidate),
          );
        const chosen = candidates[0];
        if (!chosen) continue;
        const titleHit = term !== '' && d.instrument.title.toLowerCase().includes(term);
        const clauseHit =
          term === ''
            ? undefined
            : chosen.x.clauses.find((c) =>
                `${c.heading ?? ''} ${c.body}`.toLowerCase().includes(term),
              );
        if (term !== '' && !titleHit && !clauseHit) continue;
        const snippet = clauseHit
          ? clauseHit.body.replace(
              new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'),
              (m) => `⟦${m}⟧`,
            )
          : null;
        results.push({
          instrumentId: d.instrument.id,
          slug: d.instrument.slug,
          title: d.instrument.title,
          shortDescription: d.instrument.shortDescription,
          categoryId: d.instrument.categoryId,
          versionId: chosen.x.version.id,
          versionLabel: chosen.x.version.label,
          legalStatus: chosen.x.version.legalStatus,
          isCurrentLaw: chosen.cur,
          effectiveFrom: chosen.x.version.effectiveFrom,
          matchKind: term === '' ? 'browse' : titleHit ? 'title' : 'clause',
          clauseId: clauseHit?.id ?? null,
          clauseNumber: clauseHit?.number ?? null,
          clauseHeading: clauseHit?.heading ?? null,
          snippet,
        });
      }
      results.sort((a, b) => group(a) - group(b) || a.title.localeCompare(b.title));
      return Promise.resolve({
        items: results.slice(q.offset, q.offset + q.limit),
        total: results.length,
      });
    },

    getInstrument(municipalityId, slug) {
      const d = docs.find(
        (x) => x.instrument.municipalityId === municipalityId && x.instrument.slug === slug,
      );
      if (!d) return Promise.resolve(null);
      const { municipalityId: _m, ...instrument } = d.instrument;
      void _m;
      return Promise.resolve({ instrument, versions: d.versions.map((v) => v.version) });
    },

    getVersionDetail(versionId) {
      const v = docs.flatMap((d) => d.versions).find((x) => x.version.id === versionId);
      return Promise.resolve(
        v ? { sources: v.sources, clauses: v.clauses } : { sources: [], clauses: [] },
      );
    },
  };
}
