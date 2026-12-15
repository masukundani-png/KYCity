-- Know Your City — 0003: security and schema hardening
-- Apply after 0001 and 0002. Requires PostgreSQL 15+ (ON DELETE SET NULL (column list),
-- security_invoker views). Supabase supports this on all current projects.
-- Every change here is traceable to a finding in docs/MIGRATION_REVIEW.md (F-numbers).
--
-- DESIGN PRINCIPLES
--  * Default deny: anon gets explicit SELECT only; authenticated gets explicit, minimal writes.
--  * Database-enforced publication workflow: RLS says WHO may write, triggers say WHAT transitions are legal.
--  * Approved/published legal versions are immutable (new text => new version).
--  * Every material change is audited by trigger; audit_logs is append-only.
--  * service_role is trusted server code. It bypasses RLS and role checks, but NOT data-integrity
--    constraints or immutability triggers.

-- ---------------------------------------------------------------------------
-- 0. Helper functions
-- ---------------------------------------------------------------------------

-- F-02: 0001 revoked EXECUTE from PUBLIC only; Supabase default privileges grant it to anon explicitly.
revoke execute on function public.has_role(public.admin_role) from anon;

create or replace function public.has_any_role(roles public.admin_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and (ur.role = any (roles) or ur.role = 'admin')
  );
$$;
revoke all on function public.has_any_role(public.admin_role[]) from public, anon;
grant execute on function public.has_any_role(public.admin_role[]) to authenticated;

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- 1. Languages (F-09: brief requires five pilot language records; none existed)
-- ---------------------------------------------------------------------------
create table public.languages (
  code text primary key check (code ~ '^[a-z]{2,3}$'),
  name text not null,
  native_name text not null,
  is_interface_enabled boolean not null default false,
  -- Accurate labelling of interface translation provenance. 'source' = authored source language.
  ui_translation_status text not null default 'not_available'
    check (ui_translation_status in ('source', 'machine_draft', 'human_reviewed', 'not_available')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.languages enable row level security;

alter table public.legal_chunks
  add constraint legal_chunks_language_fk foreign key (language_code) references public.languages(code);
alter table public.translations
  add constraint translations_language_fk foreign key (language_code) references public.languages(code);

-- ---------------------------------------------------------------------------
-- 2. Referential integrity across versions / municipalities (F-10, F-11)
-- ---------------------------------------------------------------------------
-- A clause, chunk or translation must reference a clause of the SAME version; a notice must reference
-- an instrument of the SAME municipality. Otherwise a citation could cross versions or metros.
alter table public.legal_clauses add constraint legal_clauses_id_version_uq unique (id, version_id);
alter table public.legal_instruments add constraint legal_instruments_id_muni_uq unique (id, municipality_id);
alter table public.legal_versions add constraint legal_versions_id_instrument_uq unique (id, instrument_id);

alter table public.legal_clauses drop constraint legal_clauses_parent_clause_id_fkey;
alter table public.legal_clauses add constraint legal_clauses_parent_same_version_fk
  foreign key (parent_clause_id, version_id) references public.legal_clauses (id, version_id)
  on delete set null (parent_clause_id);

alter table public.legal_chunks drop constraint legal_chunks_clause_id_fkey;
alter table public.legal_chunks add constraint legal_chunks_clause_same_version_fk
  foreign key (clause_id, version_id) references public.legal_clauses (id, version_id) on delete cascade;

alter table public.translations drop constraint translations_clause_id_fkey;
alter table public.translations add constraint translations_clause_same_version_fk
  foreign key (clause_id, version_id) references public.legal_clauses (id, version_id) on delete cascade;

alter table public.notices drop constraint notices_instrument_id_fkey;
alter table public.notices drop constraint notices_version_id_fkey;
alter table public.notices add constraint notices_instrument_same_municipality_fk
  foreign key (instrument_id, municipality_id) references public.legal_instruments (id, municipality_id)
  on delete set null (instrument_id);
alter table public.notices add constraint notices_version_same_instrument_fk
  foreign key (version_id, instrument_id) references public.legal_versions (id, instrument_id)
  on delete set null (version_id);
alter table public.notices add constraint notices_version_requires_instrument_chk
  check (version_id is null or instrument_id is not null);

-- At most one current candidate per instrument (F-13).
create unique index legal_versions_one_current_idx
  on public.legal_versions (instrument_id) where is_current_candidate;

-- BRD KYC-BRD-001 §10 / BR-003 / NFR-007: a municipality identifier on EVERY legal record, enforced by
-- composite foreign keys so a version/clause/chunk/source/translation can never belong to a different
-- municipality than its parent. Retrieval can then filter on municipality_id directly.
alter table public.legal_versions add column municipality_id uuid not null;
alter table public.legal_versions add constraint legal_versions_id_muni_uq unique (id, municipality_id);
alter table public.legal_versions add constraint legal_versions_instrument_muni_fk
  foreign key (instrument_id, municipality_id) references public.legal_instruments (id, municipality_id)
  on delete cascade;

alter table public.legal_sources add column municipality_id uuid not null;
alter table public.legal_clauses add column municipality_id uuid not null;
alter table public.legal_chunks add column municipality_id uuid not null;
alter table public.translations add column municipality_id uuid not null;
alter table public.legal_sources add constraint legal_sources_version_muni_fk
  foreign key (version_id, municipality_id) references public.legal_versions (id, municipality_id) on delete cascade;
alter table public.legal_clauses add constraint legal_clauses_version_muni_fk
  foreign key (version_id, municipality_id) references public.legal_versions (id, municipality_id) on delete cascade;
alter table public.legal_chunks add constraint legal_chunks_version_muni_fk
  foreign key (version_id, municipality_id) references public.legal_versions (id, municipality_id) on delete cascade;
alter table public.translations add constraint translations_version_muni_fk
  foreign key (version_id, municipality_id) references public.legal_versions (id, municipality_id) on delete cascade;

create index legal_versions_municipality_idx on public.legal_versions (municipality_id);
create index legal_clauses_municipality_idx on public.legal_clauses (municipality_id);
create index legal_chunks_municipality_idx on public.legal_chunks (municipality_id);

-- Convenience: derive municipality_id from the parent when the caller omits it. A caller-supplied value
-- that disagrees with the parent is rejected by the composite foreign keys above (never overwritten).
create or replace function public.fill_municipality_id()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.municipality_id is null then
    if tg_table_name = 'legal_versions' then
      select li.municipality_id into new.municipality_id
      from public.legal_instruments li where li.id = new.instrument_id;
    else
      select lv.municipality_id into new.municipality_id
      from public.legal_versions lv where lv.id = new.version_id;
    end if;
  end if;
  return new;
end $$;
create trigger a_versions_fill_muni before insert on public.legal_versions
  for each row execute function public.fill_municipality_id();
create trigger a_sources_fill_muni before insert on public.legal_sources
  for each row execute function public.fill_municipality_id();
create trigger a_clauses_fill_muni before insert on public.legal_clauses
  for each row execute function public.fill_municipality_id();
create trigger a_chunks_fill_muni before insert on public.legal_chunks
  for each row execute function public.fill_municipality_id();
create trigger a_translations_fill_muni before insert on public.translations
  for each row execute function public.fill_municipality_id();

-- ---------------------------------------------------------------------------
-- 3. Data-integrity constraints (F-05, F-06, F-07, F-08)
-- ---------------------------------------------------------------------------
-- F-05: only https URLs; blocks javascript:/data: URLs ever reaching an href.
alter table public.municipalities add constraint municipalities_url_chk
  check (official_website_url is null or official_website_url ~ '^https://[^[:space:]]+$');
alter table public.legal_sources add constraint legal_sources_url_chk
  check (source_url ~ '^https://[^[:space:]]+$');
alter table public.notices add constraint notices_url_chk
  check (source_url ~ '^https://[^[:space:]]+$');
alter table public.service_directory add constraint service_directory_url_chk
  check (official_url is null or official_url ~ '^https://[^[:space:]]+$');

-- A metro cannot be 'live' while technically disabled.
alter table public.municipalities add constraint municipalities_live_requires_enabled_chk
  check (rollout_status <> 'live' or is_enabled);

-- F-06: legal verification evidence is mandatory at the workflow stages that rely on it.
alter table public.legal_versions add constraint legal_versions_verified_chk
  check (workflow_status not in ('clause_review', 'translation_review', 'approved', 'published')
         or (verified_by is not null and verified_at is not null));
alter table public.legal_versions add constraint legal_versions_approved_chk
  check (workflow_status not in ('approved', 'published')
         or (approved_by is not null and approved_at is not null and source_file_sha256 is not null));
-- F-07: never publish 'in_force' without a recorded commencement/effective date.
alter table public.legal_versions add constraint legal_versions_in_force_needs_date_chk
  check (workflow_status <> 'published' or legal_status <> 'in_force'
         or commencement_date is not null or effective_from is not null);
alter table public.legal_versions add constraint legal_versions_sha256_format_chk
  check ((source_file_sha256 is null or source_file_sha256 ~ '^[0-9a-f]{64}$')
     and (extracted_text_sha256 is null or extracted_text_sha256 ~ '^[0-9a-f]{64}$'));

alter table public.legal_chunks add constraint legal_chunks_embedding_model_chk
  check (embedding is null or embedding_model is not null);

-- F-08: translations/notices/services carry review evidence once visible.
alter table public.translations add constraint translations_reviewed_chk
  check (translation_status not in ('reviewed', 'approved')
         or (reviewer_id is not null and reviewed_at is not null and source_version_checksum is not null));
alter table public.notices add constraint notices_verified_chk
  check (status in ('draft', 'unverified', 'withdrawn')
         or (verified_by is not null and verified_at is not null));
-- Note: a deadline may exist on an UNVERIFIED notice (editor working copy). It is never exposed publicly,
-- because public visibility requires a verified status (notices_verified_chk + RLS).
alter table public.service_directory add constraint service_directory_verified_chk
  check (verification_status <> 'verified'
         or (verified_at is not null and (official_url is not null or phone is not null
                                          or email is not null or address is not null)));

-- ---------------------------------------------------------------------------
-- 4. Search / index corrections (F-14, F-15, F-16)
-- ---------------------------------------------------------------------------
-- F-14: the English text-search configuration was applied to every language. Core PostgreSQL has no
-- isiZulu/Sesotho/Setswana configuration (and no Afrikaans one), so use 'simple' for non-English.
alter table public.legal_chunks drop column search_vector;  -- also drops legal_chunks_search_idx
alter table public.legal_chunks add column search_vector tsvector generated always as (
  case when language_code = 'en'
       then to_tsvector('english'::regconfig, coalesce(content, ''))
       else to_tsvector('simple'::regconfig, coalesce(content, ''))
  end) stored;
create index legal_chunks_search_idx on public.legal_chunks using gin (search_vector);

-- F-15: ivfflat built on an empty table has poor recall (the server said so when 0001 was applied).
drop index public.legal_chunks_embedding_idx;
create index legal_chunks_embedding_hnsw_idx on public.legal_chunks
  using hnsw (embedding vector_cosine_ops);

-- F-16: foreign-key and title-search indexes.
create index legal_instruments_municipality_idx on public.legal_instruments (municipality_id);
create index legal_instruments_category_idx on public.legal_instruments (category_id);
create index legal_instruments_title_trgm_idx on public.legal_instruments using gin (title gin_trgm_ops);
create index legal_clauses_version_sort_idx on public.legal_clauses (version_id, sort_order);
create index legal_chunks_clause_idx on public.legal_chunks (clause_id);
create index translations_clause_idx on public.translations (clause_id);
create index notices_municipality_idx on public.notices (municipality_id);
create index service_directory_municipality_idx on public.service_directory (municipality_id);
create index user_roles_user_idx on public.user_roles (user_id);

-- ---------------------------------------------------------------------------
-- 5. Public-visibility helper and current-law view (F-03, F-04, F-12)
-- ---------------------------------------------------------------------------
-- A version is publicly visible only if it AND its instrument are 'published' AND its municipality is
-- live. A row existing for a metro never makes its legal content visible (rollout gate, PRD §Eight-metro).
create or replace function public.version_is_public(vid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.legal_versions lv
    join public.legal_instruments li on li.id = lv.instrument_id
    join public.municipalities m on m.id = li.municipality_id
    where lv.id = vid
      and lv.workflow_status = 'published'
      and li.workflow_status = 'published'
      and m.is_enabled
      and m.rollout_status = 'live'
  );
$$;
revoke all on function public.version_is_public(uuid) from public;
grant execute on function public.version_is_public(uuid) to anon, authenticated, service_role;

-- Eligibility for CURRENT-LAW answers is stricter than visibility: in force (version and instrument),
-- flagged current, effective on today's date, live metro. Drafts, repealed, superseded and
-- unknown-status versions are visible (labelled) but never eligible.
create or replace view public.current_law_versions
with (security_invoker = true) as
select
  lv.id            as version_id,
  lv.instrument_id as instrument_id,
  li.municipality_id,
  li.title         as instrument_title,
  lv.version_label,
  coalesce(lv.effective_from, lv.commencement_date) as effective_from,
  lv.effective_to
from public.legal_versions lv
join public.legal_instruments li on li.id = lv.instrument_id
join public.municipalities m on m.id = li.municipality_id
where lv.workflow_status = 'published'
  and li.workflow_status = 'published'
  and lv.legal_status = 'in_force'
  and li.legal_status = 'in_force'
  and lv.is_current_candidate
  and m.is_enabled
  and m.rollout_status = 'live'
  and coalesce(lv.effective_from, lv.commencement_date) <= current_date
  and (lv.effective_to is null or lv.effective_to >= current_date);

-- ---------------------------------------------------------------------------
-- 6. Workflow, immutability, stamping and audit triggers (F-03, F-17, F-18, F-19)
-- ---------------------------------------------------------------------------

-- 6a. Publication workflow for instruments and versions.
-- Role checks apply to end-user JWTs (auth.uid() not null). Sequencing rules apply to everyone.
create or replace function public.enforce_publication_workflow()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  is_user boolean := (select auth.uid()) is not null;
  ws_changed boolean;
begin
  if tg_op = 'INSERT' then
    if is_user then
      if new.workflow_status not in ('discovered', 'ingested', 'metadata_review') then
        raise exception 'new % records must start in discovered/ingested/metadata_review', tg_table_name
          using errcode = '42501';
      end if;
      if new.legal_status <> 'unknown' then
        raise exception 'legal_status can only be set by a legal reviewer after creation' using errcode = '42501';
      end if;
      if tg_table_name = 'legal_versions' then
        new.verified_by := null; new.verified_at := null;
        new.approved_by := null; new.approved_at := null;
        new.is_current_candidate := false;
      end if;
    end if;
    return new;
  end if;

  ws_changed := new.workflow_status is distinct from old.workflow_status;

  if is_user then
    if new.legal_status is distinct from old.legal_status and not public.has_role('legal_reviewer') then
      raise exception 'only a legal reviewer may change legal_status' using errcode = '42501';
    end if;
    if tg_table_name = 'legal_versions' then
      -- Stamp columns and the current flag are never client-writable.
      new.verified_by := old.verified_by; new.verified_at := old.verified_at;
      new.approved_by := old.approved_by; new.approved_at := old.approved_at;
      if new.is_current_candidate is distinct from old.is_current_candidate
         and not public.has_role('legal_reviewer') then
        raise exception 'only a legal reviewer may flag the current version' using errcode = '42501';
      end if;
    end if;
  end if;

  if ws_changed then
    if new.workflow_status = 'approved' and old.workflow_status not in ('clause_review', 'translation_review') then
      raise exception 'approval is only possible from clause_review or translation_review (was %)', old.workflow_status
        using errcode = '23514';
    end if;
    if new.workflow_status = 'published' and old.workflow_status <> 'approved' then
      raise exception 'publication requires prior approval (was %)', old.workflow_status using errcode = '23514';
    end if;

    if is_user then
      if new.workflow_status in ('clause_review', 'translation_review', 'approved')
         and not public.has_role('legal_reviewer') then
        raise exception 'moving to % requires the legal_reviewer role', new.workflow_status using errcode = '42501';
      end if;
      if new.workflow_status = 'published' and not public.has_role('publisher') then
        raise exception 'publishing requires the publisher role' using errcode = '42501';
      end if;
      if new.workflow_status not in ('clause_review', 'translation_review', 'approved', 'published')
         and not public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher']::public.admin_role[]) then
        raise exception 'insufficient role for workflow change' using errcode = '42501';
      end if;
    end if;

    if tg_table_name = 'legal_versions' then
      if new.workflow_status = 'clause_review' and is_user then
        new.verified_by := uid; new.verified_at := now();
      end if;
      if new.workflow_status = 'approved' then
        if not exists (select 1 from public.legal_sources s
                       where s.version_id = new.id and s.is_primary_authority) then
          raise exception 'approval requires at least one primary-authority source (provenance)' using errcode = '23514';
        end if;
        if not exists (select 1 from public.legal_clauses c where c.version_id = new.id) then
          raise exception 'approval requires extracted clauses' using errcode = '23514';
        end if;
        if exists (select 1 from public.legal_clauses c
                   where c.version_id = new.id and c.review_status <> 'reviewed') then
          raise exception 'approval requires every clause to be reviewed (resolve pending/rejected clauses)'
            using errcode = '23514';
        end if;
        if is_user then new.approved_by := uid; new.approved_at := now(); end if;
      end if;
      -- Sending a record back invalidates earlier sign-off (history remains in audit_logs).
      if new.workflow_status in ('discovered', 'ingested', 'metadata_review', 'legal_verification',
                                 'needs_recheck', 'rejected') then
        new.verified_by := null; new.verified_at := null;
        new.approved_by := null; new.approved_at := null;
        new.is_current_candidate := false;
      end if;
    end if;
  end if;
  return new;
end $$;

create trigger instruments_workflow before insert or update on public.legal_instruments
  for each row execute function public.enforce_publication_workflow();
create trigger versions_workflow before insert or update on public.legal_versions
  for each row execute function public.enforce_publication_workflow();

-- 6b. Immutability of approved/published versions (F-17). security definer so the status lookup is not
-- hidden by RLS. New legal text must be a new version.
create or replace function public.guard_locked_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.workflow_status in ('approved', 'published') then
      raise exception 'approved/published versions cannot be deleted; withdraw via workflow_status' using errcode = '42501';
    end if;
    return old;
  end if;
  if old.workflow_status in ('approved', 'published') and (
       new.instrument_id is distinct from old.instrument_id
    or new.version_label is distinct from old.version_label
    or new.publication_date is distinct from old.publication_date
    or new.commencement_date is distinct from old.commencement_date
    or new.effective_from is distinct from old.effective_from
    or new.gazette_name is distinct from old.gazette_name
    or new.gazette_number is distinct from old.gazette_number
    or new.gazette_issue is distinct from old.gazette_issue
    or new.notice_number is distinct from old.notice_number
    or new.page_range is distinct from old.page_range
    or new.source_file_path is distinct from old.source_file_path
    or new.source_file_sha256 is distinct from old.source_file_sha256
    or new.extracted_text_sha256 is distinct from old.extracted_text_sha256
    or new.extraction_method is distinct from old.extraction_method) then
    raise exception 'approved/published version is immutable; create a new version for changed text or metadata'
      using errcode = '42501';
  end if;
  return new;
end $$;
create trigger versions_lock before update or delete on public.legal_versions
  for each row execute function public.guard_locked_version();

create or replace function public.guard_locked_version_children()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  vids uuid[];
  v uuid;
  st public.workflow_status;
begin
  vids := array[]::uuid[];
  if tg_op in ('UPDATE', 'DELETE') then vids := vids || old.version_id; end if;
  if tg_op in ('INSERT', 'UPDATE') then vids := vids || new.version_id; end if;
  foreach v in array vids loop
    select lv.workflow_status into st from public.legal_versions lv where lv.id = v;
    if st in ('approved', 'published') then
      raise exception '% of an % version is locked; create a new version instead', tg_table_name, st
        using errcode = '42501';
    end if;
  end loop;
  return coalesce(new, old);
end $$;
create trigger sources_lock before insert or update or delete on public.legal_sources
  for each row execute function public.guard_locked_version_children();
create trigger clauses_lock before insert or update or delete on public.legal_clauses
  for each row execute function public.guard_locked_version_children();
create trigger chunks_lock before insert or update or delete on public.legal_chunks
  for each row execute function public.guard_locked_version_children();

-- 6c. Translation review stamping.
create or replace function public.enforce_translation_review()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is not null then
    if tg_op = 'INSERT' then
      if new.translation_status not in ('machine_draft', 'human_review') then
        raise exception 'translations must be created as machine_draft or human_review' using errcode = '42501';
      end if;
      if new.translation_type = 'official_text' and not public.has_role('legal_reviewer') then
        raise exception 'official_text translations require a legal reviewer and documentary evidence'
          using errcode = '42501';
      end if;
      new.reviewer_id := null; new.reviewed_at := null;
    else
      new.reviewer_id := old.reviewer_id; new.reviewed_at := old.reviewed_at;
      if new.translation_status is distinct from old.translation_status then
        if new.translation_status = 'reviewed'
           and not public.has_any_role(array['translator', 'legal_reviewer']::public.admin_role[]) then
          raise exception 'insufficient role to mark a translation reviewed' using errcode = '42501';
        end if;
        if new.translation_status = 'approved'
           and not public.has_any_role(array['legal_reviewer', 'publisher']::public.admin_role[]) then
          raise exception 'approving a translation requires legal_reviewer or publisher' using errcode = '42501';
        end if;
        if new.translation_status in ('reviewed', 'approved') then
          new.reviewer_id := uid; new.reviewed_at := now();
        elsif new.translation_status in ('machine_draft', 'human_review', 'rejected') then
          new.reviewer_id := null; new.reviewed_at := null;
        end if;
      end if;
      -- Editing text of a reviewed/approved translation voids its review.
      if new.translated_text is distinct from old.translated_text
         and old.translation_status in ('reviewed', 'approved')
         and new.translation_status = old.translation_status then
        new.translation_status := 'human_review';
        new.reviewer_id := null; new.reviewed_at := null;
      end if;
    end if;
  end if;
  return new;
end $$;
create trigger translations_review before insert or update on public.translations
  for each row execute function public.enforce_translation_review();

-- 6d. Notice and service verification stamping. Editing verified facts voids the verification.
create or replace function public.enforce_notice_verification()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  becoming_public boolean := new.status in ('open_for_comment', 'closed', 'published');
begin
  if uid is not null then
    if tg_op = 'INSERT' then
      if becoming_public then
        raise exception 'notices must be created as draft/unverified, then verified by a publisher' using errcode = '42501';
      end if;
      new.verified_by := null; new.verified_at := null;
    else
      new.verified_by := old.verified_by; new.verified_at := old.verified_at;
      if becoming_public and old.status is distinct from new.status
         and not public.has_any_role(array['publisher', 'legal_reviewer']::public.admin_role[]) then
        raise exception 'verifying/publishing a notice requires publisher or legal_reviewer' using errcode = '42501';
      end if;
      if becoming_public and old.status in ('draft', 'unverified', 'withdrawn') then
        new.verified_by := uid; new.verified_at := now();
      elsif old.status in ('open_for_comment', 'closed', 'published') and becoming_public and (
            new.title is distinct from old.title or new.source_url is distinct from old.source_url
         or new.comment_deadline is distinct from old.comment_deadline or new.summary is distinct from old.summary
         or new.published_at is distinct from old.published_at) then
        -- Material edit => must be re-verified; do not silently keep a stale verification.
        new.status := 'unverified'; new.verified_by := null; new.verified_at := null;
      end if;
    end if;
  end if;
  if new.status in ('draft', 'unverified', 'withdrawn') and tg_op = 'UPDATE' and uid is not null then
    new.verified_by := null; new.verified_at := null;
  end if;
  return new;
end $$;
create trigger notices_verification before insert or update on public.notices
  for each row execute function public.enforce_notice_verification();

create or replace function public.enforce_service_verification()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is not null then
    if tg_op = 'INSERT' then
      if new.verification_status = 'verified' then
        raise exception 'services must be created unverified, then verified by a publisher' using errcode = '42501';
      end if;
      new.verified_at := null;
    else
      new.verified_at := old.verified_at;
      if new.verification_status = 'verified' and old.verification_status <> 'verified' then
        if not public.has_any_role(array['publisher', 'legal_reviewer']::public.admin_role[]) then
          raise exception 'verifying a service requires publisher or legal_reviewer' using errcode = '42501';
        end if;
        new.verified_at := now();
      elsif old.verification_status = 'verified' and new.verification_status = 'verified' and (
            new.name is distinct from old.name or new.official_url is distinct from old.official_url
         or new.phone is distinct from old.phone or new.email is distinct from old.email
         or new.address is distinct from old.address) then
        -- Changed contact details must be re-verified before they stay public.
        new.verification_status := 'needs_recheck'; new.verified_at := null;
      elsif new.verification_status <> 'verified' then
        new.verified_at := null;
      end if;
    end if;
  end if;
  return new;
end $$;
create trigger services_verification before insert or update on public.service_directory
  for each row execute function public.enforce_service_verification();

-- 6e. updated_at maintenance (F-19).
create trigger municipalities_updated before update on public.municipalities for each row execute function public.set_updated_at();
create trigger instruments_updated before update on public.legal_instruments for each row execute function public.set_updated_at();
create trigger versions_updated before update on public.legal_versions for each row execute function public.set_updated_at();
create trigger translations_updated before update on public.translations for each row execute function public.set_updated_at();
create trigger notices_updated before update on public.notices for each row execute function public.set_updated_at();
create trigger services_updated before update on public.service_directory for each row execute function public.set_updated_at();

-- 6f. Role-table safety: never remove the last admin.
create or replace function public.guard_last_admin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.role = 'admin' and (tg_op = 'DELETE' or new.role <> 'admin' or new.user_id <> old.user_id) then
    if not exists (select 1 from public.user_roles ur where ur.role = 'admin' and ur.id <> old.id) then
      raise exception 'cannot remove or change the last admin role' using errcode = '23514';
    end if;
  end if;
  return coalesce(new, old);
end $$;
create trigger user_roles_last_admin before update or delete on public.user_roles
  for each row execute function public.guard_last_admin();

-- 6g. Audit logging (F-18). 0001 promised triggers but created none.
create or replace function public.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  o jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  n jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  rec jsonb := coalesce(n, o);
  changed text[] := '{}';
  tracked text[] := array['workflow_status', 'legal_status', 'rollout_status', 'is_enabled', 'role',
                          'translation_status', 'verification_status', 'status', 'review_status',
                          'is_current_candidate', 'verified_by', 'approved_by', 'is_active',
                          'is_interface_enabled', 'ui_translation_status'];
  k text;
  d jsonb;
  eid uuid;
begin
  if tg_op = 'UPDATE' then
    select coalesce(array_agg(key order by key), '{}') into changed
    from jsonb_object_keys(n) as key
    where key <> 'updated_at' and (n -> key) is distinct from (o -> key);
    if cardinality(changed) = 0 then return null; end if;
  end if;

  d := jsonb_build_object('request_role', coalesce(nullif(current_setting('request.jwt.claim.role', true), ''), 'db'));
  if tg_op = 'UPDATE' then d := d || jsonb_build_object('changed_columns', to_jsonb(changed)); end if;
  foreach k in array tracked loop
    if rec ? k and (tg_op <> 'UPDATE' or k = any (changed)) then
      d := d || jsonb_build_object(k, jsonb_build_object('old', o -> k, 'new', n -> k));
    end if;
  end loop;
  if rec ? 'code' then d := d || jsonb_build_object('key', rec ->> 'code'); end if;
  if rec ->> 'id' ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    eid := (rec ->> 'id')::uuid;
  end if;

  insert into public.audit_logs (actor_user_id, action, entity_table, entity_id, details)
  values ((select auth.uid()), tg_op, tg_table_name, eid, d);
  return null;
end $$;

do $$
declare t text;
begin
  -- legal_chunks is deliberately excluded: bulk derived data, covered by version-level audit.
  foreach t in array array['municipalities', 'categories', 'languages', 'legal_instruments', 'legal_versions',
                           'legal_sources', 'legal_clauses', 'translations', 'notices', 'service_directory',
                           'user_roles'] loop
    execute format('create trigger %I after insert or update or delete on public.%I
                    for each row execute function public.audit_row_change()', t || '_audit', t);
  end loop;
end $$;

create or replace function public.audit_logs_append_only()
returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'audit_logs is append-only' using errcode = '42501';
end $$;
create trigger audit_logs_no_change before update or delete on public.audit_logs
  for each row execute function public.audit_logs_append_only();
create trigger audit_logs_no_truncate before truncate on public.audit_logs
  for each statement execute function public.audit_logs_append_only();

-- ---------------------------------------------------------------------------
-- 7. Row Level Security: rebuild policies (F-01, F-03, F-04, F-12, F-20)
-- ---------------------------------------------------------------------------
drop policy "public read enabled municipalities" on public.municipalities;
drop policy "public read active categories" on public.categories;
drop policy "public read published instruments" on public.legal_instruments;
drop policy "public read published versions" on public.legal_versions;
drop policy "public read sources for published versions" on public.legal_sources;
drop policy "public read clauses for published versions" on public.legal_clauses;
drop policy "public read chunks for published versions" on public.legal_chunks;
drop policy "public read approved translations" on public.translations;
drop policy "content team read instruments" on public.legal_instruments;
drop policy "editors insert instruments" on public.legal_instruments;
drop policy "editors update instruments" on public.legal_instruments;
drop policy "legal team manage versions" on public.legal_versions;
drop policy "legal team manage sources" on public.legal_sources;
drop policy "legal team manage clauses" on public.legal_clauses;
drop policy "legal team manage chunks" on public.legal_chunks;
drop policy "translation team manage translations" on public.translations;
drop policy "publisher manage notices" on public.notices;
drop policy "publisher manage services" on public.service_directory;
drop policy "admins manage roles" on public.user_roles;

-- Shorthand used below: staff = any role that may read drafts.
-- F-01: the whole eight-metro directory is public metadata. is_enabled/rollout_status gate LEGAL CONTENT
-- (see version_is_public), not the directory listing.
create policy "public read municipality directory" on public.municipalities
  for select to anon, authenticated using (true);
create policy "public read languages" on public.languages
  for select to anon, authenticated using (true);
create policy "public read active categories" on public.categories
  for select to anon, authenticated using (is_active);
create policy "staff read all categories" on public.categories
  for select to authenticated
  using (public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher', 'translator']::public.admin_role[]));

-- F-03/F-04: public may read PUBLISHED records in ANY legal status (so repealed/superseded history and
-- labelled drafts are visible) but only for live metros. Current-law eligibility is a separate, stricter
-- test (public.current_law_versions). Unknown/draft status is displayed with a label, never as current law.
create policy "public read published instruments" on public.legal_instruments
  for select to anon, authenticated
  using (workflow_status = 'published' and exists (
    select 1 from public.municipalities m
    where m.id = municipality_id and m.is_enabled and m.rollout_status = 'live'));
create policy "public read published versions" on public.legal_versions
  for select to anon, authenticated using (public.version_is_public(id));
create policy "public read sources of published versions" on public.legal_sources
  for select to anon, authenticated using (public.version_is_public(version_id));
create policy "public read reviewed clauses of published versions" on public.legal_clauses
  for select to anon, authenticated
  using (review_status = 'reviewed' and public.version_is_public(version_id));
create policy "public read chunks of published versions" on public.legal_chunks
  for select to anon, authenticated using (public.version_is_public(version_id));
create policy "public read approved translations" on public.translations
  for select to anon, authenticated
  using (translation_status = 'approved' and public.version_is_public(version_id));

-- Staff read (drafts included).
create policy "staff read instruments" on public.legal_instruments for select to authenticated
  using (public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher', 'translator']::public.admin_role[]));
create policy "staff read versions" on public.legal_versions for select to authenticated
  using (public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher', 'translator']::public.admin_role[]));
create policy "staff read sources" on public.legal_sources for select to authenticated
  using (public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher', 'translator']::public.admin_role[]));
create policy "staff read clauses" on public.legal_clauses for select to authenticated
  using (public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher', 'translator']::public.admin_role[]));
create policy "staff read chunks" on public.legal_chunks for select to authenticated
  using (public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher']::public.admin_role[]));
create policy "staff read translations" on public.translations for select to authenticated
  using (public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher', 'translator']::public.admin_role[]));
create policy "staff read notices" on public.notices for select to authenticated
  using (public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher']::public.admin_role[]));
create policy "staff read services" on public.service_directory for select to authenticated
  using (public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher']::public.admin_role[]));

-- Writes: explicit INSERT/UPDATE only. No DELETE policies exist for content tables (F-17); removal of
-- unpublished records is a service-role/admin database operation and is audited.
create policy "editors insert instruments" on public.legal_instruments for insert to authenticated
  with check (public.has_role('content_editor'));
create policy "staff update instruments" on public.legal_instruments for update to authenticated
  using (public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher']::public.admin_role[]))
  with check (public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher']::public.admin_role[]));

create policy "editors insert versions" on public.legal_versions for insert to authenticated
  with check (public.has_role('content_editor'));
create policy "staff update versions" on public.legal_versions for update to authenticated
  using (public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher']::public.admin_role[]))
  with check (public.has_any_role(array['content_editor', 'legal_reviewer', 'publisher']::public.admin_role[]));

create policy "editors insert sources" on public.legal_sources for insert to authenticated
  with check (public.has_any_role(array['content_editor', 'legal_reviewer']::public.admin_role[]));
create policy "editors update sources" on public.legal_sources for update to authenticated
  using (public.has_any_role(array['content_editor', 'legal_reviewer']::public.admin_role[]))
  with check (public.has_any_role(array['content_editor', 'legal_reviewer']::public.admin_role[]));

create policy "editors insert clauses" on public.legal_clauses for insert to authenticated
  with check (public.has_any_role(array['content_editor', 'legal_reviewer']::public.admin_role[]));
create policy "editors update clauses" on public.legal_clauses for update to authenticated
  using (public.has_any_role(array['content_editor', 'legal_reviewer']::public.admin_role[]))
  with check (public.has_any_role(array['content_editor', 'legal_reviewer']::public.admin_role[]));

create policy "editors insert chunks" on public.legal_chunks for insert to authenticated
  with check (public.has_any_role(array['content_editor', 'legal_reviewer']::public.admin_role[]));
create policy "editors update chunks" on public.legal_chunks for update to authenticated
  using (public.has_any_role(array['content_editor', 'legal_reviewer']::public.admin_role[]))
  with check (public.has_any_role(array['content_editor', 'legal_reviewer']::public.admin_role[]));

create policy "translators insert translations" on public.translations for insert to authenticated
  with check (public.has_any_role(array['translator', 'legal_reviewer']::public.admin_role[]));
create policy "translators update translations" on public.translations for update to authenticated
  using (public.has_any_role(array['translator', 'legal_reviewer', 'publisher']::public.admin_role[]))
  with check (public.has_any_role(array['translator', 'legal_reviewer', 'publisher']::public.admin_role[]));

create policy "editors insert notices" on public.notices for insert to authenticated
  with check (public.has_any_role(array['content_editor', 'publisher']::public.admin_role[]));
create policy "staff update notices" on public.notices for update to authenticated
  using (public.has_any_role(array['content_editor', 'publisher', 'legal_reviewer']::public.admin_role[]))
  with check (public.has_any_role(array['content_editor', 'publisher', 'legal_reviewer']::public.admin_role[]));

create policy "editors insert services" on public.service_directory for insert to authenticated
  with check (public.has_any_role(array['content_editor', 'publisher']::public.admin_role[]));
create policy "staff update services" on public.service_directory for update to authenticated
  using (public.has_any_role(array['content_editor', 'publisher', 'legal_reviewer']::public.admin_role[]))
  with check (public.has_any_role(array['content_editor', 'publisher', 'legal_reviewer']::public.admin_role[]));

-- Reference data: only admins change rollout; editors manage categories. Rollout changes are audited.
create policy "admins update municipalities" on public.municipalities for update to authenticated
  using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "admins update languages" on public.languages for update to authenticated
  using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "editors insert categories" on public.categories for insert to authenticated
  with check (public.has_role('content_editor'));
create policy "editors update categories" on public.categories for update to authenticated
  using (public.has_role('content_editor')) with check (public.has_role('content_editor'));

create policy "admins insert roles" on public.user_roles for insert to authenticated
  with check (public.has_role('admin'));
create policy "admins update roles" on public.user_roles for update to authenticated
  using (public.has_role('admin')) with check (public.has_role('admin'));
create policy "admins delete roles" on public.user_roles for delete to authenticated
  using (public.has_role('admin'));

-- ---------------------------------------------------------------------------
-- 8. Table privileges: defence in depth beneath RLS (F-20)
-- ---------------------------------------------------------------------------
-- Supabase grants ALL on new public tables to anon/authenticated by default, leaving RLS as the only
-- barrier. Strip that and grant only what the policies above are designed for.
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon;

grant select on public.municipalities, public.categories, public.languages,
                public.legal_instruments, public.legal_versions, public.legal_sources,
                public.legal_clauses, public.translations, public.notices, public.service_directory,
                public.current_law_versions
  to anon, authenticated;
-- Do not expose embeddings or the derived tsvector to API clients; retrieval runs server-side.
grant select (id, municipality_id, version_id, clause_id, chunk_index, content, language_code, embedding_model, token_count, created_at)
  on public.legal_chunks to anon, authenticated;
grant select on public.user_roles, public.audit_logs to authenticated;

grant insert, update on public.legal_instruments, public.legal_versions, public.legal_sources,
                        public.legal_clauses, public.legal_chunks, public.translations,
                        public.notices, public.service_directory, public.categories to authenticated;
grant update on public.municipalities, public.languages to authenticated;
grant insert, update, delete on public.user_roles to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Private storage buckets (F-21: brief requires them; none were created)
-- ---------------------------------------------------------------------------
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'storage schema not found; skipping bucket creation (non-Supabase database)';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
    ('legal-source-private',  'legal-source-private',  false, 52428800, array['application/pdf']),
    ('legal-derived-private', 'legal-derived-private', false, 52428800, array['text/plain', 'application/json'])
  on conflict (id) do update set
    public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

  drop policy if exists "staff read legal buckets" on storage.objects;
  drop policy if exists "editors upload to legal buckets" on storage.objects;
  -- No anon access, and no update/delete policy: objects are immutable evidence. Removal is an
  -- administrative operation with the service role.
  create policy "staff read legal buckets" on storage.objects for select to authenticated
    using (bucket_id in ('legal-source-private', 'legal-derived-private')
           and public.has_any_role(array['content_editor', 'legal_reviewer']::public.admin_role[]));
  create policy "editors upload to legal buckets" on storage.objects for insert to authenticated
    with check (bucket_id in ('legal-source-private', 'legal-derived-private')
                and public.has_any_role(array['content_editor', 'legal_reviewer']::public.admin_role[]));
end $$;
