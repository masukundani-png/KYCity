export type NoticeStatus =
  'draft' | 'open_for_comment' | 'closed' | 'published' | 'unverified' | 'withdrawn';

export interface NoticeRecord {
  id: string;
  municipalityId: string;
  instrumentId: string | null;
  versionId: string | null;
  title: string;
  noticeType: string;
  summary: string | null;
  sourceUrl: string;
  publishedAt: string | null;
  /** Shown ONLY when verifiedAt is present. */
  commentDeadline: string | null;
  status: NoticeStatus;
  verifiedAt: string | null;
}

export type ServiceVerificationStatus = 'unverified' | 'verified' | 'needs_recheck' | 'retired';

export interface ServiceRecord {
  id: string;
  municipalityId: string;
  category: string;
  name: string;
  description: string | null;
  officialUrl: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  /** Explicitly separates third-party/community resources from official municipal services. */
  isThirdParty: boolean;
  verificationStatus: ServiceVerificationStatus;
  verifiedAt: string | null;
}

export interface CivicRepository {
  listNotices(municipalityId: string): Promise<NoticeRecord[]>;
  listServices(municipalityId: string): Promise<ServiceRecord[]>;
}
