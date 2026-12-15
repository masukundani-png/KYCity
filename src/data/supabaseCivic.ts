import type { TypedSupabaseClient } from '../lib/supabase/client';
import type { CivicRepository, NoticeRecord, ServiceRecord } from '../features/civic/types';

// Explicit column list for notices (verified_by is hidden from API clients per migration 0005 F-23).
const NOTICE_COLUMNS =
  'id, municipality_id, instrument_id, version_id, title, notice_type, summary, source_url, published_at, comment_deadline, status, verified_at';
const SERVICE_COLUMNS =
  'id, municipality_id, category, name, description, official_url, phone, email, address, is_third_party, verification_status, verified_at';

export function supabaseCivic(db: TypedSupabaseClient): CivicRepository {
  return {
    async listNotices(municipalityId): Promise<NoticeRecord[]> {
      const { data, error } = await db
        .from('notices')
        .select(NOTICE_COLUMNS)
        .eq('municipality_id', municipalityId)
        .in('status', ['open_for_comment', 'closed', 'published'])
        .order('published_at', { ascending: false, nullsFirst: false });
      if (error) throw new Error('Could not load notices');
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

    async listServices(municipalityId): Promise<ServiceRecord[]> {
      const { data, error } = await db
        .from('service_directory')
        .select(SERVICE_COLUMNS)
        .eq('municipality_id', municipalityId)
        .eq('verification_status', 'verified')
        .order('is_third_party')
        .order('category')
        .order('name');
      if (error) throw new Error('Could not load services');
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
  };
}
