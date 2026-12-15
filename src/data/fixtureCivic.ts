import type { CivicRepository, NoticeRecord, ServiceRecord } from '../features/civic/types';
import { SAMPLE_NOTICES, SAMPLE_SERVICES } from './sampleCivic';

const PUBLIC_NOTICE_STATUSES = new Set(['open_for_comment', 'closed', 'published']);

export function fixtureCivic(
  notices: readonly NoticeRecord[] = SAMPLE_NOTICES,
  services: readonly ServiceRecord[] = SAMPLE_SERVICES,
): CivicRepository {
  return {
    listNotices(municipalityId) {
      return Promise.resolve(
        notices.filter(
          (n) => n.municipalityId === municipalityId && PUBLIC_NOTICE_STATUSES.has(n.status),
        ),
      );
    },
    listServices(municipalityId) {
      return Promise.resolve(
        services.filter(
          (s) => s.municipalityId === municipalityId && s.verificationStatus === 'verified',
        ),
      );
    },
  };
}
