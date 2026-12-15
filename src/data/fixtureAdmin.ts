import type {
  AdminRepository,
  AdminRole,
  AuditLogEntry,
  StaffClause,
  StaffInstrument,
  StaffSession,
  StaffSource,
  StaffTranslation,
  StaffVersion,
} from '../features/admin/types';
import type { NoticeRecord, ServiceRecord } from '../features/civic/types';
import type { SampleDocument } from './sampleLibrary';
import { SAMPLE_DOCUMENTS } from './sampleLibrary';
import { SAMPLE_NOTICES, SAMPLE_SERVICES } from './sampleCivic';

export interface FixtureAdminStore {
  documents: SampleDocument[];
  instruments: StaffInstrument[];
  versions: StaffVersion[];
  sources: StaffSource[];
  clauses: StaffClause[];
  translations: StaffTranslation[];
  notices: NoticeRecord[];
  services: ServiceRecord[];
  auditLogs: AuditLogEntry[];
}

export function createFixtureAdminStore(
  initialDocs: readonly SampleDocument[] = SAMPLE_DOCUMENTS,
  initialNotices: readonly NoticeRecord[] = SAMPLE_NOTICES,
  initialServices: readonly ServiceRecord[] = SAMPLE_SERVICES,
): FixtureAdminStore {
  const now = '2026-10-01T09:00:00Z';
  const instruments: StaffInstrument[] = [];
  const versions: StaffVersion[] = [];
  const sources: StaffSource[] = [];
  const clauses: StaffClause[] = [];

  for (const doc of initialDocs) {
    instruments.push({
      id: doc.instrument.id,
      municipalityId: doc.instrument.municipalityId,
      categoryId: doc.instrument.categoryId,
      title: doc.instrument.title,
      slug: doc.instrument.slug,
      instrumentType: doc.instrument.instrumentType,
      shortDescription: doc.instrument.shortDescription,
      legalStatus: doc.instrument.legalStatus,
      workflowStatus: 'published',
      jurisdictionNotes: 'Sample fixture metadata (not real law).',
      createdAt: now,
      updatedAt: now,
    });
    for (const v of doc.versions) {
      versions.push({
        id: v.version.id,
        instrumentId: doc.instrument.id,
        municipalityId: doc.instrument.municipalityId,
        versionLabel: v.version.label,
        publicationDate: v.version.publicationDate,
        commencementDate: v.version.commencementDate,
        effectiveFrom: v.version.effectiveFrom,
        effectiveTo: v.version.effectiveTo,
        gazetteName: v.version.gazetteName,
        gazetteNumber: v.version.gazetteNumber,
        gazetteIssue: v.version.gazetteIssue,
        noticeNumber: v.version.noticeNumber,
        pageRange: v.version.pageRange,
        legalStatus: v.version.legalStatus,
        workflowStatus: 'published',
        isCurrentCandidate: v.version.isCurrentCandidate,
        sourceFilePath: null,
        sourceFileSha256: v.version.sourceFileSha256,
        extractedTextSha256: v.version.extractedTextSha256,
        extractionMethod: v.version.extractionMethod,
        reviewerNotes: null,
        verifiedBy: 'fixture-reviewer',
        verifiedAt: v.version.verifiedAt,
        approvedBy: 'fixture-approver',
        approvedAt: v.version.approvedAt,
        createdAt: now,
        updatedAt: now,
      });
      for (const s of v.sources) {
        sources.push({
          id: s.id,
          versionId: v.version.id,
          municipalityId: doc.instrument.municipalityId,
          sourceType: s.sourceType,
          publisherName: s.publisherName,
          title: s.title,
          sourceUrl: s.url,
          accessedAt: s.accessedAt,
          sourceReference: s.reference,
          isPrimaryAuthority: s.isPrimaryAuthority,
          rightsNotes: null,
          verificationNotes: null,
          createdAt: now,
        });
      }
      for (const c of v.clauses) {
        clauses.push({
          id: c.id,
          versionId: v.version.id,
          municipalityId: doc.instrument.municipalityId,
          parentClauseId: c.parentId,
          clauseNumber: c.number,
          heading: c.heading,
          bodyOriginal: c.body,
          pageStart: c.pageStart,
          pageEnd: c.pageEnd,
          paragraphLocator: c.locator,
          sortOrder: c.sortOrder,
          reviewStatus: 'reviewed',
          createdAt: now,
        });
      }
    }
  }

  return {
    documents: [...initialDocs],
    instruments,
    versions,
    sources,
    clauses,
    translations: [],
    notices: [...initialNotices],
    services: [...initialServices],
    auditLogs: [
      {
        id: 1,
        actorUserId: 'fixture-admin',
        action: 'SEED',
        entityTable: 'legal_instruments',
        entityId: null,
        details: { note: 'Fixture store initialised' },
        createdAt: now,
      },
    ],
  };
}

async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const hash = await crypto.subtle.digest('SHA-256', buffer);
    return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return '0'.repeat(64);
}

export function fixtureAdmin(store: FixtureAdminStore): AdminRepository {
  let session: StaffSession | null = null;
  let seq = 100;
  let auditSeq = 2;

  const nextId = (prefix: string) => `${prefix}-${++seq}`;
  const log = (
    action: string,
    entityTable: string,
    entityId: string | null,
    details: Record<string, unknown>,
  ) => {
    store.auditLogs.unshift({
      id: ++auditSeq,
      actorUserId: session?.userId ?? null,
      action,
      entityTable,
      entityId,
      details,
      createdAt: new Date().toISOString(),
    });
  };

  const requireRole = (roles: AdminRole[]) => {
    if (!session) throw new Error('Staff authentication required');
    if (session.roles.includes('admin')) return;
    if (!roles.some((r) => session!.roles.includes(r))) {
      throw new Error(`Requires one of: ${roles.join(', ')}`);
    }
  };

  const syncPublishedDoc = (instrumentId: string) => {
    const inst = store.instruments.find((i) => i.id === instrumentId);
    if (!inst) return;
    const publishedVersions = store.versions.filter(
      (v) => v.instrumentId === instrumentId && v.workflowStatus === 'published',
    );
    const existingIdx = store.documents.findIndex((d) => d.instrument.id === instrumentId);
    if (inst.workflowStatus !== 'published' || publishedVersions.length === 0) {
      if (existingIdx >= 0) store.documents.splice(existingIdx, 1);
      return;
    }
    const doc: SampleDocument = {
      instrument: {
        id: inst.id,
        municipalityId: inst.municipalityId,
        slug: inst.slug,
        title: inst.title,
        shortDescription: inst.shortDescription,
        categoryId: inst.categoryId,
        legalStatus: inst.legalStatus,
        instrumentType: inst.instrumentType,
      },
      versions: publishedVersions.map((v) => ({
        version: {
          id: v.id,
          label: v.versionLabel,
          legalStatus: v.legalStatus,
          isCurrentCandidate: v.isCurrentCandidate,
          publicationDate: v.publicationDate,
          commencementDate: v.commencementDate,
          effectiveFrom: v.effectiveFrom,
          effectiveTo: v.effectiveTo,
          gazetteName: v.gazetteName,
          gazetteNumber: v.gazetteNumber,
          gazetteIssue: v.gazetteIssue,
          noticeNumber: v.noticeNumber,
          pageRange: v.pageRange,
          sourceFileSha256: v.sourceFileSha256,
          extractedTextSha256: v.extractedTextSha256,
          extractionMethod: v.extractionMethod,
          verifiedAt: v.verifiedAt,
          approvedAt: v.approvedAt,
        },
        sources: store.sources
          .filter((s) => s.versionId === v.id)
          .map((s) => ({
            id: s.id,
            sourceType: s.sourceType,
            publisherName: s.publisherName,
            title: s.title,
            url: s.sourceUrl,
            accessedAt: s.accessedAt,
            reference: s.sourceReference,
            isPrimaryAuthority: s.isPrimaryAuthority,
          })),
        clauses: store.clauses
          .filter((c) => c.versionId === v.id && c.reviewStatus === 'reviewed')
          .map((c) => ({
            id: c.id,
            parentId: c.parentClauseId,
            number: c.clauseNumber,
            heading: c.heading,
            body: c.bodyOriginal,
            pageStart: c.pageStart,
            pageEnd: c.pageEnd,
            locator: c.paragraphLocator,
            sortOrder: c.sortOrder,
          })),
      })),
    };
    if (existingIdx >= 0) store.documents[existingIdx] = doc;
    else store.documents.push(doc);
  };

  return {
    getSession: async () => session,
    signIn: async (email) => {
      if (!email.trim()) throw new Error('Email is required');
      session = {
        userId: `fixture-${email.trim().toLowerCase()}`,
        email: email.trim(),
        roles: ['admin'],
        isFixtureSession: true,
      };
      return session;
    },
    signInFixtureRole: async (roles) => {
      session = {
        userId: `fixture-${roles.join('-')}`,
        email: `${roles[0] ?? 'staff'}@fixture.invalid`,
        roles,
        isFixtureSession: true,
      };
      return session;
    },
    signOut: async () => {
      session = null;
    },

    listInstruments: async (municipalityId) => {
      requireRole(['content_editor', 'legal_reviewer', 'publisher', 'translator']);
      return store.instruments.filter(
        (i) => !municipalityId || i.municipalityId === municipalityId,
      );
    },
    createInstrument: async (input) => {
      requireRole(['content_editor']);
      const now = new Date().toISOString();
      const row: StaffInstrument = {
        id: nextId('inst'),
        municipalityId: input.municipalityId,
        categoryId: input.categoryId,
        title: input.title,
        slug: input.slug,
        instrumentType: input.instrumentType,
        shortDescription: input.shortDescription,
        legalStatus: 'unknown',
        workflowStatus: 'ingested',
        jurisdictionNotes: input.jurisdictionNotes,
        createdAt: now,
        updatedAt: now,
      };
      store.instruments.unshift(row);
      log('INSERT', 'legal_instruments', row.id, { workflow_status: row.workflowStatus });
      return row;
    },
    updateInstrumentWorkflow: async (id, patch) => {
      requireRole(['content_editor', 'legal_reviewer', 'publisher']);
      const inst = store.instruments.find((i) => i.id === id);
      if (!inst) throw new Error('Instrument not found');
      if (patch.legalStatus && patch.legalStatus !== inst.legalStatus) {
        requireRole(['legal_reviewer']);
        inst.legalStatus = patch.legalStatus;
      }
      if (patch.workflowStatus && patch.workflowStatus !== inst.workflowStatus) {
        if (patch.workflowStatus === 'approved') {
          requireRole(['legal_reviewer']);
          if (!['clause_review', 'translation_review'].includes(inst.workflowStatus)) {
            throw new Error(
              `Approval is only possible from clause_review or translation_review (was ${inst.workflowStatus})`,
            );
          }
        }
        if (patch.workflowStatus === 'published') {
          requireRole(['publisher']);
          if (inst.workflowStatus !== 'approved') {
            throw new Error(`Publication requires prior approval (was ${inst.workflowStatus})`);
          }
        }
        inst.workflowStatus = patch.workflowStatus;
      }
      if (patch.jurisdictionNotes !== undefined) inst.jurisdictionNotes = patch.jurisdictionNotes;
      inst.updatedAt = new Date().toISOString();
      log('UPDATE', 'legal_instruments', inst.id, {
        workflow_status: inst.workflowStatus,
        legal_status: inst.legalStatus,
      });
      syncPublishedDoc(inst.id);
      return { ...inst };
    },

    listVersions: async (instrumentId) => {
      requireRole(['content_editor', 'legal_reviewer', 'publisher', 'translator']);
      return store.versions.filter((v) => v.instrumentId === instrumentId);
    },
    createVersion: async (input) => {
      requireRole(['content_editor']);
      const now = new Date().toISOString();
      const row: StaffVersion = {
        id: nextId('ver'),
        instrumentId: input.instrumentId,
        municipalityId: input.municipalityId,
        versionLabel: input.versionLabel,
        publicationDate: input.publicationDate,
        commencementDate: input.commencementDate,
        effectiveFrom: input.effectiveFrom,
        effectiveTo: null,
        gazetteName: input.gazetteName,
        gazetteNumber: input.gazetteNumber,
        gazetteIssue: null,
        noticeNumber: input.noticeNumber,
        pageRange: input.pageRange,
        legalStatus: 'unknown',
        workflowStatus: 'ingested',
        isCurrentCandidate: false,
        sourceFilePath: input.sourceFilePath,
        sourceFileSha256: input.sourceFileSha256,
        extractedTextSha256: input.extractedTextSha256,
        extractionMethod: input.extractionMethod,
        reviewerNotes: input.reviewerNotes,
        verifiedBy: null,
        verifiedAt: null,
        approvedBy: null,
        approvedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      store.versions.unshift(row);
      log('INSERT', 'legal_versions', row.id, { workflow_status: row.workflowStatus });
      return row;
    },
    uploadSourcePdf: async (municipalityId, file) => {
      requireRole(['content_editor', 'legal_reviewer']);
      if (
        file.type &&
        file.type !== 'application/pdf' &&
        !file.name.toLowerCase().endsWith('.pdf')
      ) {
        throw new Error('Only PDF files are permitted in legal-source-private');
      }
      const buf = await file.arrayBuffer();
      const sha256 = await sha256Hex(buf);
      return {
        path: `${municipalityId}/${sha256}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`,
        sha256,
      };
    },
    updateVersionWorkflow: async (id, patch) => {
      requireRole(['content_editor', 'legal_reviewer', 'publisher']);
      const v = store.versions.find((x) => x.id === id);
      if (!v) throw new Error('Version not found');
      if (patch.legalStatus && patch.legalStatus !== v.legalStatus) {
        requireRole(['legal_reviewer']);
        v.legalStatus = patch.legalStatus;
      }
      if (
        patch.isCurrentCandidate !== undefined &&
        patch.isCurrentCandidate !== v.isCurrentCandidate
      ) {
        requireRole(['legal_reviewer']);
        v.isCurrentCandidate = patch.isCurrentCandidate;
      }
      if (patch.reviewerNotes !== undefined) v.reviewerNotes = patch.reviewerNotes;
      if (patch.workflowStatus && patch.workflowStatus !== v.workflowStatus) {
        const next = patch.workflowStatus;
        if (['clause_review', 'translation_review', 'approved'].includes(next)) {
          requireRole(['legal_reviewer']);
        }
        if (next === 'clause_review') {
          v.verifiedBy = session?.userId ?? 'fixture-reviewer';
          v.verifiedAt = new Date().toISOString();
        }
        if (next === 'approved') {
          if (!['clause_review', 'translation_review'].includes(v.workflowStatus)) {
            throw new Error(
              `Approval requires clause_review or translation_review (was ${v.workflowStatus})`,
            );
          }
          const hasPrimary = store.sources.some(
            (s) => s.versionId === v.id && s.isPrimaryAuthority,
          );
          if (!hasPrimary) {
            throw new Error('Approval requires at least one primary-authority source (provenance)');
          }
          const vClauses = store.clauses.filter((c) => c.versionId === v.id);
          if (vClauses.length === 0) {
            throw new Error('Approval requires extracted clauses');
          }
          if (vClauses.some((c) => c.reviewStatus !== 'reviewed')) {
            throw new Error('Approval requires every clause to be reviewed before approval');
          }
          v.approvedBy = session?.userId ?? 'fixture-approver';
          v.approvedAt = new Date().toISOString();
        }
        if (next === 'published') {
          requireRole(['publisher']);
          if (v.workflowStatus !== 'approved') {
            throw new Error(`Publication requires prior approval (was ${v.workflowStatus})`);
          }
        }
        if (
          [
            'discovered',
            'ingested',
            'metadata_review',
            'legal_verification',
            'needs_recheck',
            'rejected',
          ].includes(next)
        ) {
          v.verifiedBy = null;
          v.verifiedAt = null;
          v.approvedBy = null;
          v.approvedAt = null;
          v.isCurrentCandidate = false;
        }
        v.workflowStatus = next;
      }
      v.updatedAt = new Date().toISOString();
      log('UPDATE', 'legal_versions', v.id, {
        workflow_status: v.workflowStatus,
        legal_status: v.legalStatus,
      });
      syncPublishedDoc(v.instrumentId);
      return { ...v };
    },

    listSources: async (versionId) => {
      requireRole(['content_editor', 'legal_reviewer', 'publisher', 'translator']);
      return store.sources.filter((s) => s.versionId === versionId);
    },
    addSource: async (input) => {
      requireRole(['content_editor', 'legal_reviewer']);
      const row: StaffSource = {
        id: nextId('src'),
        versionId: input.versionId,
        municipalityId: input.municipalityId,
        sourceType: input.sourceType,
        publisherName: input.publisherName,
        title: input.title,
        sourceUrl: input.sourceUrl,
        accessedAt: new Date().toISOString(),
        sourceReference: input.sourceReference,
        isPrimaryAuthority: input.isPrimaryAuthority,
        rightsNotes: input.rightsNotes,
        verificationNotes: input.verificationNotes,
        createdAt: new Date().toISOString(),
      };
      store.sources.push(row);
      log('INSERT', 'legal_sources', row.id, { is_primary: row.isPrimaryAuthority });
      return row;
    },

    listClauses: async (versionId) => {
      requireRole(['content_editor', 'legal_reviewer', 'publisher', 'translator']);
      return store.clauses
        .filter((c) => c.versionId === versionId)
        .sort((a, b) => a.sortOrder - b.sortOrder);
    },
    addClauses: async (inputs) => {
      requireRole(['content_editor', 'legal_reviewer']);
      const now = new Date().toISOString();
      const added: StaffClause[] = inputs.map((input) => ({
        id: nextId('clause'),
        versionId: input.versionId,
        municipalityId: input.municipalityId,
        parentClauseId: null,
        clauseNumber: input.clauseNumber,
        heading: input.heading,
        bodyOriginal: input.bodyOriginal,
        pageStart: input.pageStart,
        pageEnd: input.pageEnd,
        paragraphLocator: null,
        sortOrder: input.sortOrder,
        reviewStatus: 'pending',
        createdAt: now,
      }));
      store.clauses.push(...added);
      log('INSERT', 'legal_clauses', inputs[0]?.versionId ?? null, { count: added.length });
      return added;
    },
    setClauseReviewStatus: async (clauseId, status) => {
      requireRole(['content_editor', 'legal_reviewer']);
      const clause = store.clauses.find((c) => c.id === clauseId);
      if (!clause) throw new Error('Clause not found');
      clause.reviewStatus = status;
      log('UPDATE', 'legal_clauses', clause.id, { review_status: status });
      return { ...clause };
    },

    listTranslations: async (versionId) => {
      requireRole(['translator', 'legal_reviewer', 'content_editor', 'publisher']);
      return store.translations.filter((t) => !versionId || t.versionId === versionId);
    },
    addTranslation: async (input) => {
      requireRole(['translator', 'legal_reviewer']);
      const now = new Date().toISOString();
      const row: StaffTranslation = {
        id: nextId('tr'),
        versionId: input.versionId,
        municipalityId: input.municipalityId,
        clauseId: input.clauseId,
        languageCode: input.languageCode,
        translationType: input.translationType,
        translatedText: input.translatedText,
        translationStatus: 'human_review',
        translatorName: input.translatorName,
        reviewerId: null,
        reviewedAt: null,
        createdAt: now,
        updatedAt: now,
      };
      store.translations.unshift(row);
      log('INSERT', 'translations', row.id, { language_code: row.languageCode });
      return row;
    },
    updateTranslationStatus: async (id, status) => {
      requireRole(['translator', 'legal_reviewer', 'publisher']);
      const tr = store.translations.find((t) => t.id === id);
      if (!tr) throw new Error('Translation not found');
      if (status === 'approved') requireRole(['legal_reviewer', 'publisher']);
      tr.translationStatus = status;
      if (status === 'reviewed' || status === 'approved') {
        tr.reviewerId = session?.userId ?? 'fixture-reviewer';
        tr.reviewedAt = new Date().toISOString();
      } else {
        tr.reviewerId = null;
        tr.reviewedAt = null;
      }
      tr.updatedAt = new Date().toISOString();
      log('UPDATE', 'translations', tr.id, { translation_status: status });
      return { ...tr };
    },

    listAllNotices: async (municipalityId) => {
      requireRole(['content_editor', 'publisher', 'legal_reviewer']);
      return store.notices.filter((n) => n.municipalityId === municipalityId);
    },
    createNotice: async (input) => {
      requireRole(['content_editor', 'publisher']);
      const row: NoticeRecord = {
        id: nextId('notice'),
        municipalityId: input.municipalityId,
        instrumentId: null,
        versionId: null,
        title: input.title,
        noticeType: input.noticeType,
        summary: input.summary,
        sourceUrl: input.sourceUrl,
        publishedAt: input.publishedAt,
        commentDeadline: input.commentDeadline,
        status: 'unverified',
        verifiedAt: null,
      };
      store.notices.unshift(row);
      log('INSERT', 'notices', row.id, { status: row.status });
      return row;
    },
    updateNoticeStatus: async (id, status) => {
      requireRole(['content_editor', 'publisher', 'legal_reviewer']);
      const n = store.notices.find((x) => x.id === id);
      if (!n) throw new Error('Notice not found');
      if (['open_for_comment', 'closed', 'published'].includes(status)) {
        requireRole(['publisher', 'legal_reviewer']);
        n.verifiedAt = new Date().toISOString();
      } else {
        n.verifiedAt = null;
      }
      n.status = status;
      log('UPDATE', 'notices', n.id, { status });
      return { ...n };
    },

    listAllServices: async (municipalityId) => {
      requireRole(['content_editor', 'publisher', 'legal_reviewer']);
      return store.services.filter((s) => s.municipalityId === municipalityId);
    },
    createService: async (input) => {
      requireRole(['content_editor', 'publisher']);
      const row: ServiceRecord = {
        id: nextId('svc'),
        municipalityId: input.municipalityId,
        category: input.category,
        name: input.name,
        description: input.description,
        officialUrl: input.officialUrl,
        phone: input.phone,
        email: input.email,
        address: input.address,
        isThirdParty: input.isThirdParty,
        verificationStatus: 'unverified',
        verifiedAt: null,
      };
      store.services.unshift(row);
      log('INSERT', 'service_directory', row.id, { verification_status: row.verificationStatus });
      return row;
    },
    updateServiceStatus: async (id, status) => {
      requireRole(['content_editor', 'publisher', 'legal_reviewer']);
      const s = store.services.find((x) => x.id === id);
      if (!s) throw new Error('Service not found');
      if (status === 'verified') {
        requireRole(['publisher', 'legal_reviewer']);
        s.verifiedAt = new Date().toISOString();
      } else {
        s.verifiedAt = null;
      }
      s.verificationStatus = status;
      log('UPDATE', 'service_directory', s.id, { verification_status: status });
      return { ...s };
    },

    listAuditLogs: async (limit = 100) => {
      requireRole(['admin']);
      return store.auditLogs.slice(0, limit);
    },
  };
}
