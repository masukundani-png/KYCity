import type { AdminRole, LegalStatus, WorkflowStatus } from '../../lib/supabase/database.types';
import type {
  NoticeRecord,
  NoticeStatus,
  ServiceRecord,
  ServiceVerificationStatus,
} from '../civic/types';

export type { AdminRole, LegalStatus, WorkflowStatus };

export interface StaffSession {
  userId: string;
  email: string;
  roles: AdminRole[];
  isFixtureSession: boolean;
}

export interface StaffInstrument {
  id: string;
  municipalityId: string;
  categoryId: string | null;
  title: string;
  slug: string;
  instrumentType: string;
  shortDescription: string | null;
  legalStatus: LegalStatus;
  workflowStatus: WorkflowStatus;
  jurisdictionNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffVersion {
  id: string;
  instrumentId: string;
  municipalityId: string;
  versionLabel: string | null;
  publicationDate: string | null;
  commencementDate: string | null;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  gazetteName: string | null;
  gazetteNumber: string | null;
  gazetteIssue: string | null;
  noticeNumber: string | null;
  pageRange: string | null;
  legalStatus: LegalStatus;
  workflowStatus: WorkflowStatus;
  isCurrentCandidate: boolean;
  sourceFilePath: string | null;
  sourceFileSha256: string | null;
  extractedTextSha256: string | null;
  extractionMethod: string | null;
  reviewerNotes: string | null;
  verifiedBy: string | null;
  verifiedAt: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StaffSource {
  id: string;
  versionId: string;
  municipalityId: string;
  sourceType: string;
  publisherName: string;
  title: string;
  sourceUrl: string;
  accessedAt: string | null;
  sourceReference: string | null;
  isPrimaryAuthority: boolean;
  rightsNotes: string | null;
  verificationNotes: string | null;
  createdAt: string;
}

export interface StaffClause {
  id: string;
  versionId: string;
  municipalityId: string;
  parentClauseId: string | null;
  clauseNumber: string | null;
  heading: string | null;
  bodyOriginal: string;
  pageStart: number | null;
  pageEnd: number | null;
  paragraphLocator: string | null;
  sortOrder: number;
  reviewStatus: 'pending' | 'reviewed' | 'rejected';
  createdAt: string;
}

export interface StaffTranslation {
  id: string;
  versionId: string;
  municipalityId: string;
  clauseId: string | null;
  languageCode: string;
  translationType: 'official_text' | 'plain_language' | 'summary' | 'glossary';
  translatedText: string;
  translationStatus: 'machine_draft' | 'human_review' | 'reviewed' | 'approved' | 'rejected';
  translatorName: string | null;
  reviewerId: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: number;
  actorUserId: string | null;
  action: string;
  entityTable: string;
  entityId: string | null;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface CreateInstrumentInput {
  municipalityId: string;
  categoryId: string | null;
  title: string;
  slug: string;
  instrumentType: string;
  shortDescription: string | null;
  jurisdictionNotes: string | null;
}

export interface CreateVersionInput {
  instrumentId: string;
  municipalityId: string;
  versionLabel: string;
  publicationDate: string | null;
  commencementDate: string | null;
  effectiveFrom: string | null;
  gazetteName: string | null;
  gazetteNumber: string | null;
  noticeNumber: string | null;
  pageRange: string | null;
  sourceFilePath: string | null;
  sourceFileSha256: string | null;
  extractedTextSha256: string | null;
  extractionMethod: string | null;
  reviewerNotes: string | null;
}

export interface CreateSourceInput {
  versionId: string;
  municipalityId: string;
  sourceType: string;
  publisherName: string;
  title: string;
  sourceUrl: string;
  sourceReference: string | null;
  isPrimaryAuthority: boolean;
  rightsNotes: string | null;
  verificationNotes: string | null;
}

export interface CreateClauseInput {
  versionId: string;
  municipalityId: string;
  clauseNumber: string | null;
  heading: string | null;
  bodyOriginal: string;
  pageStart: number | null;
  pageEnd: number | null;
  sortOrder: number;
}

export interface AdminRepository {
  getSession(): Promise<StaffSession | null>;
  signIn(email: string, password: string): Promise<StaffSession>;
  signInFixtureRole?(roles: AdminRole[]): Promise<StaffSession>;
  signOut(): Promise<void>;

  listInstruments(municipalityId?: string): Promise<StaffInstrument[]>;
  createInstrument(input: CreateInstrumentInput): Promise<StaffInstrument>;
  updateInstrumentWorkflow(
    id: string,
    patch: {
      workflowStatus?: WorkflowStatus;
      legalStatus?: LegalStatus;
      jurisdictionNotes?: string | null;
    },
  ): Promise<StaffInstrument>;

  listVersions(instrumentId: string): Promise<StaffVersion[]>;
  createVersion(input: CreateVersionInput): Promise<StaffVersion>;
  uploadSourcePdf(municipalityId: string, file: File): Promise<{ path: string; sha256: string }>;
  updateVersionWorkflow(
    id: string,
    patch: {
      workflowStatus?: WorkflowStatus;
      legalStatus?: LegalStatus;
      isCurrentCandidate?: boolean;
      reviewerNotes?: string | null;
    },
  ): Promise<StaffVersion>;

  listSources(versionId: string): Promise<StaffSource[]>;
  addSource(input: CreateSourceInput): Promise<StaffSource>;

  listClauses(versionId: string): Promise<StaffClause[]>;
  addClauses(inputs: CreateClauseInput[]): Promise<StaffClause[]>;
  setClauseReviewStatus(
    clauseId: string,
    status: 'pending' | 'reviewed' | 'rejected',
  ): Promise<StaffClause>;

  listTranslations(versionId?: string): Promise<StaffTranslation[]>;
  addTranslation(input: {
    versionId: string;
    municipalityId: string;
    clauseId: string | null;
    languageCode: string;
    translationType: StaffTranslation['translationType'];
    translatedText: string;
    translatorName: string | null;
  }): Promise<StaffTranslation>;
  updateTranslationStatus(
    id: string,
    status: StaffTranslation['translationStatus'],
  ): Promise<StaffTranslation>;

  listAllNotices(municipalityId: string): Promise<NoticeRecord[]>;
  createNotice(input: {
    municipalityId: string;
    title: string;
    noticeType: string;
    summary: string | null;
    sourceUrl: string;
    publishedAt: string | null;
    commentDeadline: string | null;
  }): Promise<NoticeRecord>;
  updateNoticeStatus(id: string, status: NoticeStatus): Promise<NoticeRecord>;

  listAllServices(municipalityId: string): Promise<ServiceRecord[]>;
  createService(input: {
    municipalityId: string;
    category: string;
    name: string;
    description: string | null;
    officialUrl: string | null;
    phone: string | null;
    email: string | null;
    address: string | null;
    isThirdParty: boolean;
  }): Promise<ServiceRecord>;
  updateServiceStatus(id: string, status: ServiceVerificationStatus): Promise<ServiceRecord>;

  listAuditLogs(limit?: number): Promise<AuditLogEntry[]>;
}

export function hasAnyStaffRole(session: StaffSession | null, required: AdminRole[]): boolean {
  if (!session) return false;
  if (session.roles.includes('admin')) return true;
  return required.some((r) => session.roles.includes(r));
}
