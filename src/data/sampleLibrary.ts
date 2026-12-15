import type {
  ClauseRecord,
  InstrumentSummary,
  SourceRecord,
  VersionSummary,
} from '../features/library/types';

/**
 * SAMPLE FIXTURE CONTENT — NOT REAL LAW.
 *
 * Exists only so the library UI can be developed and tested without a database. It is reachable solely in
 * fixture mode (development/test; rejected in production builds) where a red banner is shown. Every title
 * says "SAMPLE FIXTURE", every clause says it is not law, and every URL is on the reserved .invalid domain.
 * Nothing here describes any real municipal rule, penalty, deadline or authority.
 */
export interface SampleDocument {
  instrument: InstrumentSummary & { municipalityId: string };
  versions: { version: VersionSummary; sources: SourceRecord[]; clauses: ClauseRecord[] }[];
}

const JHB = 'fixture-city-of-johannesburg';
const NOT_LAW = 'SAMPLE TEXT for interface testing only. This is not law.';

function version(
  over: Partial<VersionSummary> & Pick<VersionSummary, 'id' | 'legalStatus'>,
): VersionSummary {
  return {
    label: null,
    isCurrentCandidate: false,
    publicationDate: null,
    commencementDate: null,
    effectiveFrom: null,
    effectiveTo: null,
    gazetteName: 'SAMPLE Gazette (fictional)',
    gazetteNumber: '0000',
    gazetteIssue: null,
    noticeNumber: 'SAMPLE-1',
    pageRange: '1-2',
    sourceFileSha256: '0'.repeat(64),
    extractedTextSha256: null,
    extractionMethod: 'sample fixture (no extraction)',
    verifiedAt: '2026-01-01T00:00:00Z',
    approvedAt: '2026-01-02T00:00:00Z',
    ...over,
  };
}

function source(id: string): SourceRecord {
  return {
    id,
    sourceType: 'municipal_document',
    publisherName: 'SAMPLE publisher (fictional)',
    title: 'SAMPLE FIXTURE source document',
    url: 'https://example.invalid/sample-fixture.pdf',
    accessedAt: '2026-01-01T00:00:00Z',
    reference: 'SAMPLE reference',
    isPrimaryAuthority: true,
  };
}

function clause(
  id: string,
  n: string,
  heading: string,
  extra: string,
  parentId: string | null = null,
): ClauseRecord {
  return {
    id,
    parentId,
    number: n,
    heading,
    body: `${NOT_LAW} ${extra}`,
    pageStart: 1,
    pageEnd: 1,
    locator: null,
    sortOrder: Number.parseFloat(n) || 0,
  };
}

export const SAMPLE_DOCUMENTS: readonly SampleDocument[] = [
  {
    instrument: {
      id: 'sample-parks',
      municipalityId: JHB,
      slug: 'sample-fixture-parks',
      title: 'SAMPLE FIXTURE: Example Parks Rules (not real law)',
      shortDescription: 'Fictional sample used to test the library interface.',
      categoryId: 'fixture-cat-parks-open-spaces-and-cemeteries',
      legalStatus: 'in_force',
      instrumentType: 'sample',
    },
    versions: [
      {
        version: version({
          id: 'sample-parks-v2',
          label: 'Sample version 2',
          legalStatus: 'in_force',
          isCurrentCandidate: true,
          publicationDate: '2024-03-01',
          commencementDate: '2024-04-01',
          effectiveFrom: '2024-04-01',
        }),
        sources: [source('sample-src-1')],
        clauses: [
          clause(
            'sample-c1',
            '1',
            'Definitions',
            'A fictional "bench" means a seat in a fictional park.',
          ),
          clause(
            'sample-c2',
            '2',
            'Benches',
            'Fictional benches may be used by fictional visitors.',
          ),
          clause(
            'sample-c2a',
            '2.1',
            'Sample sub-rule',
            'A nested sample clause for layout testing.',
            'sample-c2',
          ),
          clause('sample-c3', '3', 'Gates', 'Fictional gates open at a fictional time.'),
        ],
      },
      {
        version: version({
          id: 'sample-parks-v1',
          label: 'Sample version 1',
          legalStatus: 'superseded',
          publicationDate: '2019-03-01',
          commencementDate: '2019-04-01',
          effectiveFrom: '2019-04-01',
          effectiveTo: '2024-03-31',
        }),
        sources: [source('sample-src-0')],
        clauses: [
          clause('sample-old-c1', '1', 'Old rule', 'A superseded fictional rule about swings.'),
        ],
      },
    ],
  },
  {
    instrument: {
      id: 'sample-draft',
      municipalityId: JHB,
      slug: 'sample-fixture-draft-proposal',
      title: 'SAMPLE FIXTURE: Example Draft Proposal (not real law)',
      shortDescription: 'A fictional draft, used to test how drafts are separated and labelled.',
      categoryId: 'fixture-cat-noise-and-environmental-health',
      legalStatus: 'draft',
      instrumentType: 'sample',
    },
    versions: [
      {
        version: version({ id: 'sample-draft-v1', label: 'Sample draft', legalStatus: 'draft' }),
        sources: [source('sample-src-2')],
        clauses: [
          clause(
            'sample-d1',
            '1',
            'Lanterns',
            'Fictional lanterns must be dimmed at fictional dusk.',
          ),
        ],
      },
    ],
  },
  {
    instrument: {
      id: 'sample-repealed',
      municipalityId: JHB,
      slug: 'sample-fixture-repealed',
      title: 'SAMPLE FIXTURE: Example Repealed Rules (not real law)',
      shortDescription: 'A fictional repealed instrument, used to test historical labelling.',
      categoryId: null,
      legalStatus: 'repealed',
      instrumentType: 'sample',
    },
    versions: [
      {
        version: version({
          id: 'sample-repealed-v1',
          label: 'Sample v1',
          legalStatus: 'repealed',
          commencementDate: '2005-01-01',
          effectiveFrom: '2005-01-01',
          effectiveTo: '2015-12-31',
        }),
        sources: [source('sample-src-3')],
        clauses: [clause('sample-r1', '1', 'Kites', 'Fictional kites require a fictional ribbon.')],
      },
    ],
  },
];
