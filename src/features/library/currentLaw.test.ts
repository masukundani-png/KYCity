import { describe, expect, it } from 'vitest';
import { isCurrentLawVersion, todayIso, versionNotice } from './currentLaw';
import type { VersionSummary } from './types';

const inst = { legalStatus: 'in_force' as const };
type V = Parameters<typeof isCurrentLawVersion>[1];
const base: V = {
  legalStatus: 'in_force',
  isCurrentCandidate: true,
  effectiveFrom: '2024-01-01',
  commencementDate: null,
  effectiveTo: null,
};
const v = (o: Partial<V>): V => ({ ...base, ...o });
const TODAY = '2026-06-01';

describe('isCurrentLawVersion (mirrors the current_law_versions view)', () => {
  it('accepts an in-force, flagged, commenced version', () => {
    expect(isCurrentLawVersion(inst, v({}), TODAY)).toBe(true);
  });
  it('rejects when the instrument is not in force', () => {
    expect(isCurrentLawVersion({ legalStatus: 'repealed' }, v({}), TODAY)).toBe(false);
  });
  it.each(['draft', 'repealed', 'superseded', 'unknown'] as const)('rejects a %s version', (s) => {
    expect(isCurrentLawVersion(inst, v({ legalStatus: s }), TODAY)).toBe(false);
  });
  it('rejects a version that is not flagged as the current candidate', () => {
    expect(isCurrentLawVersion(inst, v({ isCurrentCandidate: false }), TODAY)).toBe(false);
  });
  it('rejects a version with no effective or commencement date', () => {
    expect(isCurrentLawVersion(inst, v({ effectiveFrom: null }), TODAY)).toBe(false);
  });
  it('uses the commencement date when effective_from is missing', () => {
    expect(
      isCurrentLawVersion(inst, v({ effectiveFrom: null, commencementDate: '2020-01-01' }), TODAY),
    ).toBe(true);
  });
  it('rejects a version that has not commenced yet', () => {
    expect(isCurrentLawVersion(inst, v({ effectiveFrom: '2027-01-01' }), TODAY)).toBe(false);
  });
  it('rejects a version whose effective_to has passed, but not one ending today', () => {
    expect(isCurrentLawVersion(inst, v({ effectiveTo: '2026-05-31' }), TODAY)).toBe(false);
    expect(isCurrentLawVersion(inst, v({ effectiveTo: TODAY }), TODAY)).toBe(true);
  });
});

describe('versionNotice', () => {
  const full = (o: Partial<VersionSummary>): VersionSummary => ({
    id: 'x',
    label: null,
    legalStatus: 'in_force',
    isCurrentCandidate: true,
    publicationDate: null,
    commencementDate: null,
    effectiveFrom: '2024-01-01',
    effectiveTo: null,
    gazetteName: null,
    gazetteNumber: null,
    gazetteIssue: null,
    noticeNumber: null,
    pageRange: null,
    sourceFileSha256: null,
    extractedTextSha256: null,
    extractionMethod: null,
    verifiedAt: null,
    approvedAt: null,
    ...o,
  });
  it('is null for current law', () => expect(versionNotice(inst, full({}), TODAY)).toBeNull());
  it('classifies each non-current case', () => {
    expect(versionNotice(inst, full({ legalStatus: 'draft' }), TODAY)).toBe('draft');
    expect(versionNotice(inst, full({ legalStatus: 'repealed' }), TODAY)).toBe('historical');
    expect(versionNotice(inst, full({ legalStatus: 'superseded' }), TODAY)).toBe('historical');
    expect(versionNotice(inst, full({ legalStatus: 'unknown' }), TODAY)).toBe('unknown');
    expect(versionNotice(inst, full({ isCurrentCandidate: false }), TODAY)).toBe('not_effective');
  });
});

describe('todayIso', () => {
  it('formats a date as YYYY-MM-DD', () => {
    expect(todayIso(new Date('2026-03-04T10:00:00Z'))).toBe('2026-03-04');
  });
});
