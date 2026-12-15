import type { NoticeRecord, ServiceRecord } from '../features/civic/types';

/**
 * SAMPLE FIXTURE NOTICES & SERVICES — NOT REAL MUNICIPAL DATA.
 * Reachable solely in fixture mode (never in Supabase production mode). Every URL uses the reserved
 * .invalid domain and every record is explicitly labelled SAMPLE FIXTURE.
 */
const JHB = 'fixture-city-of-johannesburg';

export const SAMPLE_NOTICES: readonly NoticeRecord[] = [
  {
    id: 'sample-notice-1',
    municipalityId: JHB,
    instrumentId: 'sample-draft',
    versionId: 'sample-draft-v1',
    title: 'SAMPLE FIXTURE: Public comment on fictional parks proposal (not real)',
    noticeType: 'public_participation',
    summary:
      'SAMPLE NOTICE for interface testing only. Example showing an open public-participation notice with a verified deadline.',
    sourceUrl: 'https://example.invalid/sample-notice-1',
    publishedAt: '2026-10-01',
    commentDeadline: '2026-12-31',
    status: 'open_for_comment',
    verifiedAt: '2026-10-02T09:00:00Z',
  },
  {
    id: 'sample-notice-2',
    municipalityId: JHB,
    instrumentId: 'sample-parks',
    versionId: 'sample-parks-v2',
    title: 'SAMPLE FIXTURE: Published commencement notice (not real)',
    noticeType: 'gazette_notice',
    summary:
      'SAMPLE NOTICE for interface testing only. Example showing a notice whose deadline has not been verified (deadline intentionally hidden).',
    sourceUrl: 'https://example.invalid/sample-notice-2',
    publishedAt: '2026-09-15',
    commentDeadline: '2026-11-30',
    status: 'published',
    verifiedAt: null,
  },
];

export const SAMPLE_SERVICES: readonly ServiceRecord[] = [
  {
    id: 'sample-service-1',
    municipalityId: JHB,
    category: 'Water & sanitation',
    name: 'SAMPLE FIXTURE: Example Municipal Water Desk (not real)',
    description:
      'SAMPLE SERVICE ENTRY for interface testing only. Demonstrates an official municipal contact record.',
    officialUrl: 'https://example.invalid/sample-water',
    phone: '000 000 0000',
    email: 'sample-water@example.invalid',
    address: 'SAMPLE Civic Centre, 000 Example Street',
    isThirdParty: false,
    verificationStatus: 'verified',
    verifiedAt: '2026-10-02T09:00:00Z',
  },
  {
    id: 'sample-service-2',
    municipalityId: JHB,
    category: 'Legal & civic support',
    name: 'SAMPLE FIXTURE: Example Community Advice Centre (not real)',
    description:
      'SAMPLE THIRD-PARTY RESOURCE for interface testing only. Demonstrates separate labelling for non-municipal community organisations.',
    officialUrl: 'https://example.invalid/sample-community-aid',
    phone: '000 000 0001',
    email: null,
    address: null,
    isThirdParty: true,
    verificationStatus: 'verified',
    verifiedAt: '2026-10-02T09:00:00Z',
  },
];
