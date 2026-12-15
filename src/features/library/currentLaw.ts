import type { InstrumentSummary, VersionSummary } from './types';

/**
 * Client-side mirror of public.current_law_versions, used ONLY to choose which warning to show on a
 * document page. The database view remains the authority for search/answers; a test pins this logic to
 * the same rules (in force, flagged current, within effective dates). `today` is an ISO date (YYYY-MM-DD).
 */
export function isCurrentLawVersion(
  instrument: Pick<InstrumentSummary, 'legalStatus'>,
  version: Pick<
    VersionSummary,
    'legalStatus' | 'isCurrentCandidate' | 'effectiveFrom' | 'commencementDate' | 'effectiveTo'
  >,
  today: string,
): boolean {
  if (instrument.legalStatus !== 'in_force' || version.legalStatus !== 'in_force') return false;
  if (!version.isCurrentCandidate) return false;
  const from = version.effectiveFrom ?? version.commencementDate;
  if (!from || from > today) return false;
  if (version.effectiveTo && version.effectiveTo < today) return false;
  return true;
}

export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export type NoticeKind = 'draft' | 'historical' | 'unknown' | 'not_effective' | null;

/** Which "not current law" notice a version needs (null = none). */
export function versionNotice(
  instrument: Pick<InstrumentSummary, 'legalStatus'>,
  version: VersionSummary,
  today: string,
): NoticeKind {
  if (isCurrentLawVersion(instrument, version, today)) return null;
  switch (version.legalStatus) {
    case 'draft':
      return 'draft';
    case 'repealed':
    case 'superseded':
      return 'historical';
    case 'unknown':
      return 'unknown';
    case 'in_force':
      return 'not_effective';
  }
}
