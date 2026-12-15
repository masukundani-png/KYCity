import type { TypedSupabaseClient } from '../lib/supabase/client';
import type { Database } from '../lib/supabase/database.types';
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

async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', buffer);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function supabaseAdmin(db: TypedSupabaseClient): AdminRepository {
  async function loadSession(): Promise<StaffSession | null> {
    const { data: userData } = await db.auth.getUser();
    const user = userData.user;
    if (!user) return null;
    const { data: roles, error } = await db.rpc('staff_get_my_roles');
    if (error) throw new Error('Could not verify staff roles');
    return {
      userId: user.id,
      email: user.email ?? user.id,
      roles: (roles ?? []) as AdminRole[],
      isFixtureSession: false,
    };
  }

  return {
    getSession: loadSession,

    async signIn(email, password) {
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      const s = await loadSession();
      if (!s) throw new Error('Signed in, but session unavailable');
      return s;
    },

    async signOut() {
      await db.auth.signOut();
    },

    async listInstruments(municipalityId) {
      const { data, error } = await db.rpc('staff_list_instruments', {
        p_municipality_id: municipalityId ?? null,
      });
      if (error) throw new Error(error.message);
      return (data ?? []).map((r) => ({
        id: r.id,
        municipalityId: r.municipality_id,
        categoryId: r.category_id,
        title: r.title,
        slug: r.slug,
        instrumentType: r.instrument_type,
        shortDescription: r.short_description,
        legalStatus: r.legal_status,
        workflowStatus: r.workflow_status,
        jurisdictionNotes: r.jurisdiction_notes,
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }));
    },

    async createInstrument(input): Promise<StaffInstrument> {
      const { data, error } = await db
        .from('legal_instruments')
        .insert({
          municipality_id: input.municipalityId,
          category_id: input.categoryId,
          title: input.title,
          slug: input.slug,
          instrument_type: input.instrumentType,
          short_description: input.shortDescription,
          jurisdiction_notes: input.jurisdictionNotes,
          legal_status: 'unknown',
          workflow_status: 'ingested',
        })
        .select(
          'id, municipality_id, category_id, title, slug, instrument_type, short_description, legal_status, workflow_status, created_at, updated_at',
        )
        .single();
      if (error || !data) throw new Error(error?.message ?? 'Could not create instrument');
      return {
        id: data.id,
        municipalityId: data.municipality_id,
        categoryId: data.category_id,
        title: data.title,
        slug: data.slug,
        instrumentType: data.instrument_type,
        shortDescription: data.short_description,
        legalStatus: data.legal_status,
        workflowStatus: data.workflow_status,
        jurisdictionNotes: input.jurisdictionNotes,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };
    },

    async updateInstrumentWorkflow(id, patch): Promise<StaffInstrument> {
      const update: Database['public']['Tables']['legal_instruments']['Update'] = {};
      if (patch.workflowStatus !== undefined) update.workflow_status = patch.workflowStatus;
      if (patch.legalStatus !== undefined) update.legal_status = patch.legalStatus;
      if (patch.jurisdictionNotes !== undefined)
        update.jurisdiction_notes = patch.jurisdictionNotes;
      const { error } = await db.from('legal_instruments').update(update).eq('id', id);
      if (error) throw new Error(error.message);
      const list = await this.listInstruments();
      const found = list.find((i) => i.id === id);
      if (!found) throw new Error('Instrument not found after update');
      return found;
    },

    async listVersions(instrumentId): Promise<StaffVersion[]> {
      const { data, error } = await db.rpc('staff_list_versions', {
        p_instrument_id: instrumentId,
      });
      if (error) throw new Error(error.message);
      return (data ?? []).map((v) => ({
        id: v.id,
        instrumentId: v.instrument_id,
        municipalityId: v.municipality_id,
        versionLabel: v.version_label,
        publicationDate: v.publication_date,
        commencementDate: v.commencement_date,
        effectiveFrom: v.effective_from,
        effectiveTo: v.effective_to,
        gazetteName: v.gazette_name,
        gazetteNumber: v.gazette_number,
        gazetteIssue: v.gazette_issue,
        noticeNumber: v.notice_number,
        pageRange: v.page_range,
        legalStatus: v.legal_status,
        workflowStatus: v.workflow_status,
        isCurrentCandidate: v.is_current_candidate,
        sourceFilePath: v.source_file_path ?? null,
        sourceFileSha256: v.source_file_sha256,
        extractedTextSha256: v.extracted_text_sha256,
        extractionMethod: v.extraction_method,
        reviewerNotes: v.reviewer_notes ?? null,
        verifiedBy: v.verified_by ?? null,
        verifiedAt: v.verified_at,
        approvedBy: v.approved_by ?? null,
        approvedAt: v.approved_at,
        createdAt: v.created_at,
        updatedAt: v.updated_at,
      }));
    },

    async createVersion(input): Promise<StaffVersion> {
      const { data, error } = await db
        .from('legal_versions')
        .insert({
          instrument_id: input.instrumentId,
          municipality_id: input.municipalityId,
          version_label: input.versionLabel,
          publication_date: input.publicationDate,
          commencement_date: input.commencementDate,
          effective_from: input.effectiveFrom,
          gazette_name: input.gazetteName,
          gazette_number: input.gazetteNumber,
          notice_number: input.noticeNumber,
          page_range: input.pageRange,
          source_file_path: input.sourceFilePath,
          source_file_sha256: input.sourceFileSha256,
          extracted_text_sha256: input.extractedTextSha256,
          extraction_method: input.extractionMethod,
          reviewer_notes: input.reviewerNotes,
          legal_status: 'unknown',
          workflow_status: 'ingested',
        })
        .select('id')
        .single();
      if (error || !data) throw new Error(error?.message ?? 'Could not create version');
      const list = await this.listVersions(input.instrumentId);
      const found = list.find((v) => v.id === data.id);
      if (!found) throw new Error('Version not found after creation');
      return found;
    },

    async uploadSourcePdf(municipalityId, file) {
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        throw new Error('Only PDF files are permitted in legal-source-private');
      }
      const buf = await file.arrayBuffer();
      const sha256 = await sha256Hex(buf);
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const path = `${municipalityId}/${sha256}-${safeName}`;
      const { error } = await db.storage
        .from('legal-source-private')
        .upload(path, file, { contentType: 'application/pdf', upsert: false });
      if (error) throw new Error(error.message);
      return { path, sha256 };
    },

    async updateVersionWorkflow(id, patch): Promise<StaffVersion> {
      const update: Database['public']['Tables']['legal_versions']['Update'] = {};
      if (patch.workflowStatus !== undefined) update.workflow_status = patch.workflowStatus;
      if (patch.legalStatus !== undefined) update.legal_status = patch.legalStatus;
      if (patch.isCurrentCandidate !== undefined)
        update.is_current_candidate = patch.isCurrentCandidate;
      if (patch.reviewerNotes !== undefined) update.reviewer_notes = patch.reviewerNotes;
      const { data, error } = await db
        .from('legal_versions')
        .update(update)
        .eq('id', id)
        .select('instrument_id')
        .single();
      if (error || !data) throw new Error(error?.message ?? 'Could not update version');
      const list = await this.listVersions(data.instrument_id);
      const found = list.find((v) => v.id === id);
      if (!found) throw new Error('Version not found after update');
      return found;
    },

    async listSources(versionId): Promise<StaffSource[]> {
      const { data, error } = await db.rpc('staff_list_sources', { p_version_id: versionId });
      if (error) throw new Error(error.message);
      return (data ?? []).map((s) => ({
        id: s.id,
        versionId: s.version_id,
        municipalityId: s.municipality_id,
        sourceType: s.source_type,
        publisherName: s.publisher_name,
        title: s.title,
        sourceUrl: s.source_url,
        accessedAt: s.accessed_at,
        sourceReference: s.source_reference,
        isPrimaryAuthority: s.is_primary_authority,
        rightsNotes: s.rights_notes ?? null,
        verificationNotes: s.verification_notes ?? null,
        createdAt: s.created_at,
      }));
    },

    async addSource(input): Promise<StaffSource> {
      const { data, error } = await db
        .from('legal_sources')
        .insert({
          version_id: input.versionId,
          municipality_id: input.municipalityId,
          source_type: input.sourceType,
          publisher_name: input.publisherName,
          title: input.title,
          source_url: input.sourceUrl,
          source_reference: input.sourceReference,
          is_primary_authority: input.isPrimaryAuthority,
          rights_notes: input.rightsNotes,
          verification_notes: input.verificationNotes,
        })
        .select('id')
        .single();
      if (error || !data) throw new Error(error?.message ?? 'Could not add source');
      const list = await this.listSources(input.versionId);
      const found = list.find((s) => s.id === data.id);
      if (!found) throw new Error('Source not found after insert');
      return found;
    },

    async listClauses(versionId): Promise<StaffClause[]> {
      const { data, error } = await db
        .from('legal_clauses')
        .select(
          'id, version_id, municipality_id, parent_clause_id, clause_number, heading, body_original, page_start, page_end, paragraph_locator, sort_order, review_status, created_at',
        )
        .eq('version_id', versionId)
        .order('sort_order');
      if (error) throw new Error(error.message);
      return (data ?? []).map((c) => ({
        id: c.id,
        versionId: c.version_id,
        municipalityId: c.municipality_id,
        parentClauseId: c.parent_clause_id,
        clauseNumber: c.clause_number,
        heading: c.heading,
        bodyOriginal: c.body_original,
        pageStart: c.page_start,
        pageEnd: c.page_end,
        paragraphLocator: c.paragraph_locator,
        sortOrder: c.sort_order,
        reviewStatus: c.review_status,
        createdAt: c.created_at,
      }));
    },

    async addClauses(inputs): Promise<StaffClause[]> {
      if (inputs.length === 0) return [];
      const rows = inputs.map((i) => ({
        version_id: i.versionId,
        municipality_id: i.municipalityId,
        clause_number: i.clauseNumber,
        heading: i.heading,
        body_original: i.bodyOriginal,
        page_start: i.pageStart,
        page_end: i.pageEnd,
        sort_order: i.sortOrder,
        review_status: 'pending' as const,
      }));
      const { error } = await db.from('legal_clauses').insert(rows);
      if (error) throw new Error(error.message);
      return this.listClauses(inputs[0]!.versionId);
    },

    async setClauseReviewStatus(clauseId, status): Promise<StaffClause> {
      const { data, error } = await db
        .from('legal_clauses')
        .update({ review_status: status })
        .eq('id', clauseId)
        .select(
          'id, version_id, municipality_id, parent_clause_id, clause_number, heading, body_original, page_start, page_end, paragraph_locator, sort_order, review_status, created_at',
        )
        .single();
      if (error || !data) throw new Error(error?.message ?? 'Could not update clause');
      return {
        id: data.id,
        versionId: data.version_id,
        municipalityId: data.municipality_id,
        parentClauseId: data.parent_clause_id,
        clauseNumber: data.clause_number,
        heading: data.heading,
        bodyOriginal: data.body_original,
        pageStart: data.page_start,
        pageEnd: data.page_end,
        paragraphLocator: data.paragraph_locator,
        sortOrder: data.sort_order,
        reviewStatus: data.review_status,
        createdAt: data.created_at,
      };
    },

    async listTranslations(versionId): Promise<StaffTranslation[]> {
      let query = db
        .from('translations')
        .select(
          'id, version_id, municipality_id, clause_id, language_code, translation_type, translated_text, translation_status, translator_name, reviewed_at, created_at, updated_at',
        )
        .order('created_at', { ascending: false });
      if (versionId) query = query.eq('version_id', versionId);
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return (data ?? []).map((t) => ({
        id: t.id,
        versionId: t.version_id,
        municipalityId: t.municipality_id,
        clauseId: t.clause_id,
        languageCode: t.language_code,
        translationType: t.translation_type,
        translatedText: t.translated_text,
        translationStatus: t.translation_status,
        translatorName: t.translator_name,
        reviewerId: null,
        reviewedAt: t.reviewed_at,
        createdAt: t.created_at,
        updatedAt: t.updated_at,
      }));
    },

    async addTranslation(input): Promise<StaffTranslation> {
      const { data, error } = await db
        .from('translations')
        .insert({
          version_id: input.versionId,
          municipality_id: input.municipalityId,
          clause_id: input.clauseId,
          language_code: input.languageCode,
          translation_type: input.translationType,
          translated_text: input.translatedText,
          translation_status: 'human_review',
          translator_name: input.translatorName,
        })
        .select(
          'id, version_id, municipality_id, clause_id, language_code, translation_type, translated_text, translation_status, translator_name, reviewed_at, created_at, updated_at',
        )
        .single();
      if (error || !data) throw new Error(error?.message ?? 'Could not add translation');
      return {
        id: data.id,
        versionId: data.version_id,
        municipalityId: data.municipality_id,
        clauseId: data.clause_id,
        languageCode: data.language_code,
        translationType: data.translation_type,
        translatedText: data.translated_text,
        translationStatus: data.translation_status,
        translatorName: data.translator_name,
        reviewerId: null,
        reviewedAt: data.reviewed_at,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };
    },

    async updateTranslationStatus(id, status): Promise<StaffTranslation> {
      const { data, error } = await db
        .from('translations')
        .update({ translation_status: status })
        .eq('id', id)
        .select(
          'id, version_id, municipality_id, clause_id, language_code, translation_type, translated_text, translation_status, translator_name, reviewed_at, created_at, updated_at',
        )
        .single();
      if (error || !data) throw new Error(error?.message ?? 'Could not update translation');
      return {
        id: data.id,
        versionId: data.version_id,
        municipalityId: data.municipality_id,
        clauseId: data.clause_id,
        languageCode: data.language_code,
        translationType: data.translation_type,
        translatedText: data.translated_text,
        translationStatus: data.translation_status,
        translatorName: data.translator_name,
        reviewerId: null,
        reviewedAt: data.reviewed_at,
        createdAt: data.created_at,
        updatedAt: data.updated_at,
      };
    },

    async listAllNotices(municipalityId): Promise<NoticeRecord[]> {
      const { data, error } = await db
        .from('notices')
        .select(
          'id, municipality_id, instrument_id, version_id, title, notice_type, summary, source_url, published_at, comment_deadline, status, verified_at',
        )
        .eq('municipality_id', municipalityId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []).map((n) => ({
        id: n.id,
        municipalityId: n.municipality_id,
        instrumentId: n.instrument_id,
        versionId: n.version_id,
        title: n.title,
        noticeType: n.notice_type,
        summary: n.summary,
        sourceUrl: n.source_url,
        publishedAt: n.published_at,
        commentDeadline: n.comment_deadline,
        status: n.status,
        verifiedAt: n.verified_at,
      }));
    },

    async createNotice(input): Promise<NoticeRecord> {
      const { data, error } = await db
        .from('notices')
        .insert({
          municipality_id: input.municipalityId,
          title: input.title,
          notice_type: input.noticeType,
          summary: input.summary,
          source_url: input.sourceUrl,
          published_at: input.publishedAt,
          comment_deadline: input.commentDeadline,
          status: 'unverified',
        })
        .select(
          'id, municipality_id, instrument_id, version_id, title, notice_type, summary, source_url, published_at, comment_deadline, status, verified_at',
        )
        .single();
      if (error || !data) throw new Error(error?.message ?? 'Could not create notice');
      return {
        id: data.id,
        municipalityId: data.municipality_id,
        instrumentId: data.instrument_id,
        versionId: data.version_id,
        title: data.title,
        noticeType: data.notice_type,
        summary: data.summary,
        sourceUrl: data.source_url,
        publishedAt: data.published_at,
        commentDeadline: data.comment_deadline,
        status: data.status,
        verifiedAt: data.verified_at,
      };
    },

    async updateNoticeStatus(id, status): Promise<NoticeRecord> {
      const { data, error } = await db
        .from('notices')
        .update({ status })
        .eq('id', id)
        .select(
          'id, municipality_id, instrument_id, version_id, title, notice_type, summary, source_url, published_at, comment_deadline, status, verified_at',
        )
        .single();
      if (error || !data) throw new Error(error?.message ?? 'Could not update notice');
      return {
        id: data.id,
        municipalityId: data.municipality_id,
        instrumentId: data.instrument_id,
        versionId: data.version_id,
        title: data.title,
        noticeType: data.notice_type,
        summary: data.summary,
        sourceUrl: data.source_url,
        publishedAt: data.published_at,
        commentDeadline: data.comment_deadline,
        status: data.status,
        verifiedAt: data.verified_at,
      };
    },

    async listAllServices(municipalityId): Promise<ServiceRecord[]> {
      const { data, error } = await db
        .from('service_directory')
        .select(
          'id, municipality_id, category, name, description, official_url, phone, email, address, is_third_party, verification_status, verified_at',
        )
        .eq('municipality_id', municipalityId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []).map((s) => ({
        id: s.id,
        municipalityId: s.municipality_id,
        category: s.category,
        name: s.name,
        description: s.description,
        officialUrl: s.official_url,
        phone: s.phone,
        email: s.email,
        address: s.address,
        isThirdParty: s.is_third_party,
        verificationStatus: s.verification_status,
        verifiedAt: s.verified_at,
      }));
    },

    async createService(input): Promise<ServiceRecord> {
      const { data, error } = await db
        .from('service_directory')
        .insert({
          municipality_id: input.municipalityId,
          category: input.category,
          name: input.name,
          description: input.description,
          official_url: input.officialUrl,
          phone: input.phone,
          email: input.email,
          address: input.address,
          is_third_party: input.isThirdParty,
          verification_status: 'unverified',
        })
        .select(
          'id, municipality_id, category, name, description, official_url, phone, email, address, is_third_party, verification_status, verified_at',
        )
        .single();
      if (error || !data) throw new Error(error?.message ?? 'Could not create service');
      return {
        id: data.id,
        municipalityId: data.municipality_id,
        category: data.category,
        name: data.name,
        description: data.description,
        officialUrl: data.official_url,
        phone: data.phone,
        email: data.email,
        address: data.address,
        isThirdParty: data.is_third_party,
        verificationStatus: data.verification_status,
        verifiedAt: data.verified_at,
      };
    },

    async updateServiceStatus(id, status): Promise<ServiceRecord> {
      const { data, error } = await db
        .from('service_directory')
        .update({ verification_status: status })
        .eq('id', id)
        .select(
          'id, municipality_id, category, name, description, official_url, phone, email, address, is_third_party, verification_status, verified_at',
        )
        .single();
      if (error || !data) throw new Error(error?.message ?? 'Could not update service');
      return {
        id: data.id,
        municipalityId: data.municipality_id,
        category: data.category,
        name: data.name,
        description: data.description,
        officialUrl: data.official_url,
        phone: data.phone,
        email: data.email,
        address: data.address,
        isThirdParty: data.is_third_party,
        verificationStatus: data.verification_status,
        verifiedAt: data.verified_at,
      };
    },

    async listAuditLogs(limit = 100): Promise<AuditLogEntry[]> {
      const { data, error } = await db.rpc('staff_list_audit_logs', { p_limit: limit });
      if (error) throw new Error(error.message);
      return (data ?? []).map((a) => ({
        id: a.id,
        actorUserId: a.actor_user_id,
        action: a.action,
        entityTable: a.entity_table,
        entityId: a.entity_id,
        details: a.details,
        createdAt: a.created_at,
      }));
    },
  };
}
