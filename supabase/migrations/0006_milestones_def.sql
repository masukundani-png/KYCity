-- Know Your City — 0006: Staff workflow RPCs (Milestone D), verified retrieval RPC (Milestone E),
-- and service third-party classification (Milestone F).
-- Apply after 0005_library_search.sql.

-- ---------------------------------------------------------------------------
-- 1. Milestone F: distinguish official municipal services from third-party/community resources
-- ---------------------------------------------------------------------------
alter table public.service_directory
  add column if not exists is_third_party boolean not null default false;

-- ---------------------------------------------------------------------------
-- 2. Milestone D: Staff-only SECURITY DEFINER RPCs for internal columns (F-23)
-- ---------------------------------------------------------------------------
-- Public API clients cannot SELECT internal columns (reviewer_notes, verified_by, approved_by,
-- source_file_path, jurisdiction_notes, rights_notes, verification_notes, reviewer_id).
-- Authenticated staff read them exclusively through these role-checked RPCs.

create or replace function public.staff_get_my_roles()
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(ur.role::text order by ur.role::text), '{}'::text[])
  from public.user_roles ur
  where ur.user_id = (select auth.uid());
$$;

revoke all on function public.staff_get_my_roles() from public;
grant execute on function public.staff_get_my_roles() to authenticated;

create or replace function public.staff_list_instruments(p_municipality_id uuid default null)
returns table (
  id uuid,
  municipality_id uuid,
  category_id uuid,
  title text,
  slug text,
  instrument_type text,
  short_description text,
  legal_status public.legal_status,
  workflow_status public.workflow_status,
  jurisdiction_notes text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher', 'translator']::public.admin_role[]) then
    raise exception 'staff role required' using errcode = '42501';
  end if;

  return query
  select li.id, li.municipality_id, li.category_id, li.title, li.slug, li.instrument_type,
         li.short_description, li.legal_status, li.workflow_status, li.jurisdiction_notes,
         li.created_at, li.updated_at
  from public.legal_instruments li
  where p_municipality_id is null or li.municipality_id = p_municipality_id
  order by li.updated_at desc;
end $$;

revoke all on function public.staff_list_instruments(uuid) from public;
grant execute on function public.staff_list_instruments(uuid) to authenticated;

create or replace function public.staff_list_versions(p_instrument_id uuid)
returns table (
  id uuid,
  instrument_id uuid,
  municipality_id uuid,
  version_label text,
  publication_date date,
  commencement_date date,
  effective_from date,
  effective_to date,
  gazette_name text,
  gazette_number text,
  gazette_issue text,
  notice_number text,
  page_range text,
  legal_status public.legal_status,
  workflow_status public.workflow_status,
  is_current_candidate boolean,
  source_file_path text,
  source_file_sha256 text,
  extracted_text_sha256 text,
  extraction_method text,
  reviewer_notes text,
  verified_by uuid,
  verified_at timestamptz,
  approved_by uuid,
  approved_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher', 'translator']::public.admin_role[]) then
    raise exception 'staff role required' using errcode = '42501';
  end if;

  return query
  select lv.id, lv.instrument_id, lv.municipality_id, lv.version_label, lv.publication_date,
         lv.commencement_date, lv.effective_from, lv.effective_to, lv.gazette_name, lv.gazette_number,
         lv.gazette_issue, lv.notice_number, lv.page_range, lv.legal_status, lv.workflow_status,
         lv.is_current_candidate, lv.source_file_path, lv.source_file_sha256, lv.extracted_text_sha256,
         lv.extraction_method, lv.reviewer_notes, lv.verified_by, lv.verified_at, lv.approved_by,
         lv.approved_at, lv.created_at, lv.updated_at
  from public.legal_versions lv
  where lv.instrument_id = p_instrument_id
  order by lv.created_at desc;
end $$;

revoke all on function public.staff_list_versions(uuid) from public;
grant execute on function public.staff_list_versions(uuid) to authenticated;

create or replace function public.staff_list_sources(p_version_id uuid)
returns table (
  id uuid,
  version_id uuid,
  municipality_id uuid,
  source_type public.source_type,
  publisher_name text,
  title text,
  source_url text,
  accessed_at timestamptz,
  source_reference text,
  is_primary_authority boolean,
  rights_notes text,
  verification_notes text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher', 'translator']::public.admin_role[]) then
    raise exception 'staff role required' using errcode = '42501';
  end if;

  return query
  select ls.id, ls.version_id, ls.municipality_id, ls.source_type, ls.publisher_name,
         ls.title, ls.source_url, ls.accessed_at, ls.source_reference, ls.is_primary_authority,
         ls.rights_notes, ls.verification_notes, ls.created_at
  from public.legal_sources ls
  where ls.version_id = p_version_id
  order by ls.created_at asc;
end $$;

revoke all on function public.staff_list_sources(uuid) from public;
grant execute on function public.staff_list_sources(uuid) to authenticated;

create or replace function public.staff_list_audit_logs(p_limit integer default 100)
returns table (
  id bigint,
  actor_user_id uuid,
  action text,
  entity_table text,
  entity_id uuid,
  details jsonb,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 100), 1), 500);
begin
  if not public.has_role('admin') then
    raise exception 'admin role required' using errcode = '42501';
  end if;

  return query
  select al.id, al.actor_user_id, al.action, al.entity_table, al.entity_id, al.details, al.created_at
  from public.audit_logs al
  order by al.created_at desc
  limit v_limit;
end $$;

revoke all on function public.staff_list_audit_logs(integer) from public;
grant execute on function public.staff_list_audit_logs(integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Milestone E: Verified-only retrieval RPC for the civic assistant
-- ---------------------------------------------------------------------------
create or replace function public.match_verified_chunks(
  p_municipality_id uuid,
  p_query text,
  p_limit integer default 6
)
returns table (
  chunk_id uuid,
  clause_id uuid,
  version_id uuid,
  instrument_id uuid,
  instrument_slug text,
  instrument_title text,
  version_label text,
  clause_number text,
  clause_heading text,
  content text,
  page_start integer,
  page_end integer,
  source_url text,
  source_title text,
  rank real
)
language plpgsql
stable
security invoker
set search_path = ''
set statement_timeout = '4s'
as $$
declare
  v_raw text := nullif(left(btrim(coalesce(p_query, '')), 300), '');
  v_tsq tsquery;
  v_limit integer := least(greatest(coalesce(p_limit, 6), 1), 12);
begin
  if p_municipality_id is null or v_raw is null then
    return;
  end if;

  v_tsq := websearch_to_tsquery('english'::regconfig, v_raw);
  if numnode(v_tsq) = 0 then
    return;
  end if;

  return query
  select ch.id as chunk_id,
         ch.clause_id,
         lv.id as version_id,
         li.id as instrument_id,
         li.slug as instrument_slug,
         li.title as instrument_title,
         lv.version_label,
         cl.clause_number,
         cl.heading as clause_heading,
         ch.content,
         cl.page_start,
         cl.page_end,
         src.source_url,
         src.title as source_title,
         ts_rank_cd(ch.search_vector, v_tsq)::real as rank
  from public.legal_chunks ch
  join public.legal_versions lv on lv.id = ch.version_id
  join public.current_law_versions clv on clv.version_id = lv.id
  join public.legal_instruments li on li.id = lv.instrument_id
  join public.municipalities m
    on m.id = li.municipality_id and m.is_enabled and m.rollout_status = 'live'
  left join public.legal_clauses cl on cl.id = ch.clause_id and cl.review_status = 'reviewed'
  join lateral (
    select ls.source_url, ls.title
    from public.legal_sources ls
    where ls.version_id = lv.id and ls.is_primary_authority
    order by ls.created_at asc
    limit 1
  ) src on true
  where li.municipality_id = p_municipality_id
    and li.instrument_type <> 'sample'
    and ch.search_vector @@ v_tsq
  order by rank desc, ch.chunk_index asc
  limit v_limit;
end $$;

revoke all on function public.match_verified_chunks(uuid, text, integer) from public;
grant execute on function public.match_verified_chunks(uuid, text, integer)
  to anon, authenticated, service_role;
