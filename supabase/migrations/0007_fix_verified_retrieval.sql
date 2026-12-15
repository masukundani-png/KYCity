-- Know Your City — 0007: make match_verified_chunks() work for public roles and tighten it.
-- Apply after 0006. Found by supabase/tests/03_staff_and_retrieval.test.sql.
--
-- 1. 0003 deliberately grants API roles only column-level SELECT on legal_chunks (no embedding, no
--    search_vector; test B9), so the SECURITY INVOKER retrieval function failed for anon/authenticated
--    with "permission denied for table legal_chunks". Instead of widening column grants, the function
--    now runs as its owner and applies the publication rules EXPLICITLY (it is therefore also immune to
--    staff sessions seeing unpublished rows through it). It returns only the listed public columns.
-- 2. Rewrite the function (SECURITY DEFINER, search_path = ''):
--    * a chunk tied to a clause is retrievable only if that clause is `reviewed` (the old LEFT JOIN
--      let chunks of pending/rejected clauses through with NULL clause fields);
--    * keep the primary-authority source requirement and current-law/live-municipality filters.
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
security definer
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
  select ch.id, ch.clause_id, lv.id, li.id, li.slug, li.title, lv.version_label,
         cl.clause_number, cl.heading, ch.content, cl.page_start, cl.page_end,
         src.source_url, src.title,
         ts_rank_cd(ch.search_vector, v_tsq)::real as rank
  from public.legal_chunks ch
  join public.legal_versions lv on lv.id = ch.version_id
  join public.current_law_versions clv on clv.version_id = lv.id
  join public.legal_instruments li on li.id = lv.instrument_id
  join public.municipalities m
    on m.id = li.municipality_id and m.is_enabled and m.rollout_status = 'live'
  left join public.legal_clauses cl on cl.id = ch.clause_id
  join lateral (
    select ls.source_url, ls.title
    from public.legal_sources ls
    where ls.version_id = lv.id and ls.is_primary_authority
    order by ls.created_at asc
    limit 1
  ) src on true
  where li.municipality_id = p_municipality_id
    and li.workflow_status = 'published'
    and lv.workflow_status = 'published'
    and ch.language_code = 'en'
    and (ch.clause_id is null or cl.review_status = 'reviewed')
    and li.instrument_type <> 'sample'
    and ch.search_vector @@ v_tsq
  order by rank desc, ch.chunk_index asc
  limit v_limit;
end $$;

revoke all on function public.match_verified_chunks(uuid, text, integer) from public;
grant execute on function public.match_verified_chunks(uuid, text, integer)
  to anon, authenticated, service_role;
