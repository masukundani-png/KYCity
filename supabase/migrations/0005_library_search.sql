-- Know Your City — 0005: library search (Milestone C) and public column privileges
-- Apply after 0004. Finding IDs continue from docs/MIGRATION_REVIEW.md.

-- ---------------------------------------------------------------------------
-- 1. F-23: hide internal columns from API clients
-- ---------------------------------------------------------------------------
-- RLS controls ROWS; it does not stop an anonymous client reading INTERNAL COLUMNS of a published row
-- (reviewer_notes, verified_by/approved_by user ids, private storage paths, rights/verification notes).
-- Column-level SELECT grants fix that for both API roles. Staff screens (Milestone D) read internal
-- fields through staff-only security-definer functions, never by widening these grants.
-- Writes are unaffected (INSERT/UPDATE grants from 0003 are table-level).
revoke select on public.legal_instruments, public.legal_versions, public.legal_sources,
                 public.legal_clauses, public.translations, public.notices
  from anon, authenticated;

grant select (id, municipality_id, category_id, title, slug, instrument_type, short_description,
              legal_status, workflow_status, created_at, updated_at)
  on public.legal_instruments to anon, authenticated;                        -- not: jurisdiction_notes
grant select (id, instrument_id, municipality_id, version_label, publication_date, commencement_date,
              effective_from, effective_to, gazette_name, gazette_number, gazette_issue, notice_number,
              page_range, legal_status, workflow_status, is_current_candidate, source_file_sha256,
              extracted_text_sha256, extraction_method, verified_at, approved_at, created_at, updated_at)
  on public.legal_versions to anon, authenticated;                           -- not: reviewer_notes, verified_by, approved_by, source_file_path
grant select (id, version_id, municipality_id, source_type, publisher_name, title, source_url,
              accessed_at, source_reference, is_primary_authority, created_at)
  on public.legal_sources to anon, authenticated;                            -- not: rights_notes, verification_notes
grant select (id, version_id, municipality_id, parent_clause_id, clause_number, heading, body_original,
              page_start, page_end, paragraph_locator, sort_order, review_status, created_at)
  on public.legal_clauses to anon, authenticated;
grant select (id, version_id, municipality_id, clause_id, language_code, translation_type, translated_text,
              translation_status, translator_name, reviewed_at, source_version_checksum, created_at, updated_at)
  on public.translations to anon, authenticated;                             -- not: reviewer_id
grant select (id, municipality_id, instrument_id, version_id, title, notice_type, summary, source_url,
              published_at, comment_deadline, status, verified_at, created_at, updated_at)
  on public.notices to anon, authenticated;                                  -- not: verified_by

-- ---------------------------------------------------------------------------
-- 2. Clause full-text search
-- ---------------------------------------------------------------------------
-- English configuration: the legal originals are English. Search is therefore over the ORIGINAL text; a
-- translated query will not match (see docs/MILESTONE_C_REPORT.md).
alter table public.legal_clauses add column search_vector tsvector generated always as (
  setweight(to_tsvector('english'::regconfig, coalesce(heading, '')), 'A') ||
  setweight(to_tsvector('english'::regconfig, coalesce(body_original, '')), 'B') ||
  setweight(to_tsvector('english'::regconfig, coalesce(clause_number, '')), 'C')
) stored;
create index legal_clauses_search_idx on public.legal_clauses using gin (search_vector);
-- Granted because search_library() runs as the caller (SECURITY INVOKER). It holds only lexemes of clause
-- text that is already public; RLS still limits it to reviewed clauses of published versions.
grant select (search_vector) on public.legal_clauses to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. search_library(): one function for browse AND search
-- ---------------------------------------------------------------------------
-- Security properties (all tested in supabase/tests/02_library_search.test.sql):
--  * SECURITY INVOKER: Row Level Security still applies to the caller.
--  * Additionally filters on published records of a LIVE municipality itself, so even a staff session
--    cannot surface drafts or coming-soon metros through the public search.
--  * Searches ONE municipality (required argument); there is no cross-municipality search.
--  * Only `reviewed` clauses are searched.
--  * websearch_to_tsquery never raises on user syntax; LIKE wildcards are escaped; input is length-limited;
--    limit is clamped; a statement timeout bounds cost.
--  * The displayed version is chosen per instrument WITHIN the requested scope, preferring the
--    current-law version, so a superseded version's text is never presented as current.
--  * Result text is plain text; matched terms are wrapped in ⟦ ⟧ (never HTML).
create or replace function public.search_library(
  p_municipality_id uuid,
  p_query text default null,
  p_category_id uuid default null,
  p_scope text default 'current',
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  instrument_id uuid, slug text, title text, short_description text, category_id uuid,
  version_id uuid, version_label text, legal_status public.legal_status, is_current_law boolean,
  effective_from date, match_kind text, clause_id uuid, clause_number text, clause_heading text,
  snippet text, rank real, total_count bigint
)
language plpgsql
stable
security invoker
set search_path = ''
set statement_timeout = '4s'
as $$
#variable_conflict use_column
declare
  v_raw text := nullif(left(btrim(coalesce(p_query, '')), 200), '');
  v_tsq tsquery;
  v_like text;
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 50);
  v_offset integer := least(greatest(coalesce(p_offset, 0), 0), 100000);
begin
  if p_municipality_id is null then
    raise exception 'municipality is required' using errcode = '22023';
  end if;
  if p_scope is null or p_scope not in ('current', 'draft', 'historical', 'unverified', 'all') then
    raise exception 'invalid scope' using errcode = '22023';
  end if;
  if v_raw is not null then
    v_tsq := websearch_to_tsquery('english'::regconfig, v_raw);
    if numnode(v_tsq) = 0 then v_tsq := null; end if;      -- query was only stop words
    v_like := '%' || replace(replace(replace(v_raw, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  end if;

  return query
  with vers as (
    select li.id as i_id, li.slug as i_slug, li.title as i_title, li.short_description as i_desc,
           li.category_id as i_cat, lv.id as v_id, lv.version_label as v_label, lv.legal_status as v_status,
           lv.is_current_candidate as v_cc, coalesce(lv.effective_from, lv.commencement_date) as v_eff,
           coalesce(lv.effective_from, lv.commencement_date, lv.publication_date) as v_date,
           lv.created_at as v_created, (cl.version_id is not null) as is_cur
    from public.legal_instruments li
    join public.municipalities m
      on m.id = li.municipality_id and m.is_enabled and m.rollout_status = 'live'
    join public.legal_versions lv
      on lv.instrument_id = li.id and lv.workflow_status = 'published'
    left join public.current_law_versions cl on cl.version_id = lv.id
    where li.municipality_id = p_municipality_id
      and li.workflow_status = 'published'
      and (p_category_id is null or li.category_id = p_category_id)
      and case p_scope
            when 'current'    then cl.version_id is not null
            when 'draft'      then lv.legal_status = 'draft'
            when 'historical' then lv.legal_status in ('repealed', 'superseded')
            when 'unverified' then lv.legal_status = 'unknown'
            else true
          end
  ),
  disp as (
    select distinct on (v.i_id) v.*
    from vers v
    order by v.i_id, v.is_cur desc, v.v_cc desc, v.v_date desc nulls last, v.v_created desc
  ),
  matched as (
    select d.*,
           (v_raw is not null and d.i_title ilike v_like escape '\') as t_like,
           case when v_raw is null then 0::real else public.similarity(d.i_title, v_raw) end as t_sim,
           (v_tsq is not null and
              to_tsvector('english'::regconfig, d.i_title || ' ' || coalesce(d.i_desc, '')) @@ v_tsq) as m_meta,
           bc.id as c_id, bc.clause_number as c_num, bc.heading as c_head, bc.c_rank, bc.c_snip
    from disp d
    left join lateral (
      select c.id, c.clause_number, c.heading,
             ts_rank_cd(c.search_vector, v_tsq) as c_rank,
             ts_headline('english'::regconfig, c.body_original, v_tsq,
                         'StartSel="⟦", StopSel="⟧", MaxWords=35, MinWords=15, MaxFragments=1') as c_snip
      from public.legal_clauses c
      where v_tsq is not null
        and c.version_id = d.v_id
        and c.review_status = 'reviewed'
        and c.search_vector @@ v_tsq
      order by ts_rank_cd(c.search_vector, v_tsq) desc, c.sort_order
      limit 1
    ) bc on true
  ),
  hits as (
    select m.*,
      case when v_raw is null then 'browse'
           when m.t_like or m.t_sim > 0.3 then 'title'
           when m.m_meta then 'description'
           else 'clause' end as kind,
      (case when m.t_like then 1.0 else 0.0 end + m.t_sim
        + case when m.m_meta then 0.5 else 0.0 end + coalesce(m.c_rank, 0))::real as score,
      case when m.is_cur then 0 when m.v_status = 'draft' then 1
           when m.v_status in ('repealed', 'superseded') then 2
           when m.v_status = 'in_force' then 3 else 4 end as grp
    from matched m
    where v_raw is null or m.t_like or m.t_sim > 0.3 or m.m_meta or m.c_id is not null
  )
  select h.i_id, h.i_slug, h.i_title, h.i_desc, h.i_cat, h.v_id, h.v_label, h.v_status, h.is_cur, h.v_eff,
         h.kind, h.c_id, h.c_num, h.c_head, h.c_snip, h.score,
         count(*) over ()
  from hits h
  order by h.grp, h.score desc, h.i_title, h.i_id
  limit v_limit offset v_offset;
end $$;

revoke all on function public.search_library(uuid, text, uuid, text, integer, integer) from public;
grant execute on function public.search_library(uuid, text, uuid, text, integer, integer)
  to anon, authenticated, service_role;
