-- Database tests for Milestone C: public column privileges and search_library().
-- Runs after 01_rls_and_workflow.test.sql in the same database (reuses helper schema `t`).
-- All fixture content is labelled TEST FIXTURE and is not law.
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;

create or replace function t.rows_as(q text, as_role text default 'anon', uid uuid default null)
returns jsonb language plpgsql as $$
declare r jsonb;
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), true);
  perform set_config('request.jwt.claim.role', as_role, true);
  execute format('set local role %I', as_role);
  execute 'select coalesce(jsonb_agg(to_jsonb(x)), ''[]''::jsonb) from (' || q || ') x' into r;
  reset role;
  return r;
end $$;

create temp table c2 as
select (select id from public.municipalities where slug = 'city-of-johannesburg') as jhb,
       (select id from public.municipalities where slug = 'city-of-tshwane') as tsh,
       (select id from public.categories where slug = 'animals-and-pet-ownership') as cat_animals,
       (select id from public.categories where slug = 'noise-and-environmental-health') as cat_noise;
grant select on c2 to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Fixtures (server-side). Clause-lock triggers are disabled ONLY while building fixtures so a pending
-- clause can coexist with a published version, which the real workflow forbids.
-- ---------------------------------------------------------------------------
alter table public.legal_clauses disable trigger clauses_lock;
alter table public.legal_sources disable trigger sources_lock;

create or replace function pg_temp.mk_instrument(p_id uuid, p_muni uuid, p_slug text, p_title text, p_cat uuid,
                                                p_status public.legal_status, p_wf public.workflow_status default 'published')
returns void language sql as $$
  insert into public.legal_instruments (id, municipality_id, category_id, title, slug, legal_status, workflow_status, short_description)
  values (p_id, p_muni, p_cat, p_title, p_slug, p_status, p_wf, 'TEST FIXTURE description');
$$;
create or replace function pg_temp.mk_version(p_id uuid, p_inst uuid, p_label text, p_status public.legal_status,
                                              p_from date, p_to date, p_current boolean, p_wf public.workflow_status default 'published')
returns void language sql as $$
  insert into public.legal_versions (id, instrument_id, version_label, legal_status, workflow_status, effective_from, effective_to,
         commencement_date, is_current_candidate, source_file_sha256, verified_by, verified_at, approved_by, approved_at,
         reviewer_notes, source_file_path)
  values (p_id, p_inst, p_label, p_status, p_wf, p_from, p_to, p_from, p_current, repeat('ab', 32),
          'a0000000-0000-0000-0000-000000000003', now(), 'a0000000-0000-0000-0000-000000000003', now(),
          'INTERNAL NOTE', 'legal-source-private/secret.pdf');
$$;
create or replace function pg_temp.mk_clause(p_id uuid, p_ver uuid, p_num text, p_head text, p_body text, p_review text default 'reviewed')
returns void language sql as $$
  insert into public.legal_clauses (id, version_id, clause_number, heading, body_original, review_status, sort_order)
  values (p_id, p_ver, p_num, p_head, p_body, p_review, 1);
$$;

do $$
declare c record; jhb uuid; tsh uuid; ca uuid; cn uuid;
begin
  select * into c from c2; jhb := c.jhb; tsh := c.tsh; ca := c.cat_animals; cn := c.cat_noise;

  -- I1: dogs. v_old superseded (contains 'wolves'), v_new in force & current.
  perform pg_temp.mk_instrument('10000000-0000-0000-0000-000000000001', jhb, 'sf-dogs', 'TEST FIXTURE Dog Control Rules', ca, 'in_force');
  perform pg_temp.mk_version('11000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'old', 'superseded', date '2015-01-01', date '2019-12-31', false);
  perform pg_temp.mk_version('11000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000001', 'new', 'in_force', date '2020-01-01', null, true);
  perform pg_temp.mk_clause('12000000-0000-0000-0000-000000000001', '11000000-0000-0000-0000-000000000001', '1', 'Old rule', 'SAMPLE TEXT: owners must restrain wolves at all times.');
  perform pg_temp.mk_clause('12000000-0000-0000-0000-000000000002', '11000000-0000-0000-0000-000000000002', '2', 'Barking', 'SAMPLE TEXT: A dog that barks continually is a nuisance. <script>alert(1)</script> 100% _x_');
  perform pg_temp.mk_clause('12000000-0000-0000-0000-000000000003', '11000000-0000-0000-0000-000000000002', '3', 'Pending', 'SAMPLE TEXT: a zeppelin must be registered.', 'pending');
  perform pg_temp.mk_clause('12000000-0000-0000-0000-000000000004', '11000000-0000-0000-0000-000000000002', '4', 'Rejected', 'SAMPLE TEXT: a dirigible must be registered.', 'rejected');
  perform pg_temp.mk_clause('12000000-0000-0000-0000-000000000005', '11000000-0000-0000-0000-000000000002', '5', 'Fines', 'SAMPLE TEXT: owners must license each dog.');
  -- I2: draft proposal.
  perform pg_temp.mk_instrument('10000000-0000-0000-0000-000000000002', jhb, 'sf-noise-draft', 'TEST FIXTURE Noise Proposal', cn, 'draft');
  perform pg_temp.mk_version('11000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 'proposal', 'draft', date '2024-01-01', null, false);
  perform pg_temp.mk_clause('12000000-0000-0000-0000-000000000006', '11000000-0000-0000-0000-000000000003', '1', 'Amplifiers', 'SAMPLE TEXT: amplifiers must be turned down at night.');
  -- I3: repealed.
  perform pg_temp.mk_instrument('10000000-0000-0000-0000-000000000003', jhb, 'sf-trading', 'TEST FIXTURE Old Trading Rules', null, 'repealed');
  perform pg_temp.mk_version('11000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000003', 'v1', 'repealed', date '2010-01-01', date '2018-01-01', false);
  perform pg_temp.mk_clause('12000000-0000-0000-0000-000000000007', '11000000-0000-0000-0000-000000000004', '1', 'Stalls', 'SAMPLE TEXT: stalls need a sticker.');
  -- I4: unknown status.
  perform pg_temp.mk_instrument('10000000-0000-0000-0000-000000000004', jhb, 'sf-unverified', 'TEST FIXTURE Unverified Thing', null, 'unknown');
  perform pg_temp.mk_version('11000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000004', 'u', 'unknown', null, null, false);
  -- I5: in force but NOT flagged current.
  perform pg_temp.mk_instrument('10000000-0000-0000-0000-000000000005', jhb, 'sf-unflagged', 'TEST FIXTURE Unflagged Rules', null, 'in_force');
  perform pg_temp.mk_version('11000000-0000-0000-0000-000000000006', '10000000-0000-0000-0000-000000000005', 'x', 'in_force', date '2020-01-01', null, false);
  -- I6: other metro, published, with a dog clause. Must never surface for Johannesburg.
  perform pg_temp.mk_instrument('10000000-0000-0000-0000-000000000006', tsh, 'sf-tshwane-dogs', 'TEST FIXTURE Tshwane Dog Rules', ca, 'in_force');
  perform pg_temp.mk_version('11000000-0000-0000-0000-000000000007', '10000000-0000-0000-0000-000000000006', 't', 'in_force', date '2020-01-01', null, true);
  perform pg_temp.mk_clause('12000000-0000-0000-0000-000000000008', '11000000-0000-0000-0000-000000000007', '1', 'Dogs', 'SAMPLE TEXT: Tshwane dogs must be licensed.');
  -- I7: UNPUBLISHED (approved only) with a distinctive clause word.
  perform pg_temp.mk_instrument('10000000-0000-0000-0000-000000000007', jhb, 'sf-unpublished', 'TEST FIXTURE Unpublished Rules', null, 'in_force', 'approved');
  perform pg_temp.mk_version('11000000-0000-0000-0000-000000000008', '10000000-0000-0000-0000-000000000007', 'p', 'in_force', date '2020-01-01', null, true, 'approved');
  perform pg_temp.mk_clause('12000000-0000-0000-0000-000000000009', '11000000-0000-0000-0000-000000000008', '1', 'Hidden', 'SAMPLE TEXT: the quokka clause is not public.');
end $$;
alter table public.legal_clauses enable trigger clauses_lock;
alter table public.legal_sources enable trigger sources_lock;

-- Helper: slugs of fixture results (sf-*) for a call, in order.
create or replace function pg_temp.slugs(p_args text, as_role text default 'anon', uid uuid default null)
returns text[] language plpgsql as $$
declare r jsonb;
begin
  r := t.rows_as('select slug from public.search_library(' || p_args || ') where slug like ''sf-%''', as_role, uid);
  return coalesce((select array_agg(e ->> 'slug') from jsonb_array_elements(r) e), '{}');
end $$;
grant execute on function pg_temp.slugs(text, text, uuid) to public;

create or replace function pg_temp.j() returns text language sql as $$ select (select jhb::text from c2) $$;

-- ===========================================================================
-- P. Public column privileges (F-23)
-- ===========================================================================
do $$
declare r text; fails text := '';
begin
  foreach r in array array[
    'legal_versions.reviewer_notes', 'legal_versions.verified_by', 'legal_versions.approved_by',
    'legal_versions.source_file_path', 'legal_sources.rights_notes', 'legal_sources.verification_notes',
    'legal_instruments.jurisdiction_notes', 'translations.reviewer_id', 'notices.verified_by'] loop
    if t.try(format('select %s from public.%s', split_part(r, '.', 2), split_part(r, '.', 1)), 'anon') <> '42501' then
      fails := fails || r || ' (anon) ';
    end if;
    if t.try(format('select %s from public.%s', split_part(r, '.', 2), split_part(r, '.', 1)), 'authenticated',
             'a0000000-0000-0000-0000-000000000006') <> '42501' then
      fails := fails || r || ' (authenticated) ';
    end if;
  end loop;
  perform t.expect(fails = '', 'P1 internal columns are not selectable by API roles ' || fails);
end $$;
select t.expect(t.try('select * from public.legal_versions', 'anon') = '42501',
                'P2 SELECT * on a table with hidden columns is refused (clients must name columns)');
select t.expect(t.try('select id, version_label, legal_status, source_file_sha256, verified_at from public.legal_versions', 'anon') = 'OK',
                'P3 public provenance columns remain selectable');
select t.expect(t.count_as('select id, legal_status from public.legal_versions where id = ''11000000-0000-0000-0000-000000000002''', 'anon') = 1,
                'P4 RLS policies still work with column-level grants');
select t.expect(t.count_as('select id from public.legal_clauses where id = ''12000000-0000-0000-0000-000000000003''', 'anon') = 0
            and t.count_as('select id from public.legal_clauses where id = ''12000000-0000-0000-0000-000000000004''', 'anon') = 0,
                'P5 pending and rejected clauses are not publicly readable');

-- ===========================================================================
-- S. Search behaviour
-- ===========================================================================
select t.expect(pg_temp.slugs(format('%L, null', pg_temp.j()) ) = array['sf-dogs'],
                'S1 default browse = current law only (draft/historical/unverified/unflagged excluded)');
select t.expect((select e ->> 'version_label' from jsonb_array_elements(
        t.rows_as(format('select * from public.search_library(%L, ''dog'')', pg_temp.j()))) e where e ->> 'slug' = 'sf-dogs') = 'new',
                'S2 displayed version is the current one, not the superseded one');
select t.expect((select e ->> 'match_kind' from jsonb_array_elements(
        t.rows_as(format('select * from public.search_library(%L, ''dog'')', pg_temp.j()))) e where e ->> 'slug' = 'sf-dogs') = 'title',
                'S3 title match is reported as title');
select t.expect(pg_temp.slugs(format('%L, ''wolves''', pg_temp.j())) = '{}'
            and pg_temp.slugs(format('%L, ''wolves'', null, ''all''', pg_temp.j())) = '{}',
                'S4 text only in a superseded version is not matched when a current version exists');
select t.expect(pg_temp.slugs(format('%L, ''wolves'', null, ''historical''', pg_temp.j())) = array['sf-dogs'],
                'S5 historical scope finds the superseded version and labels it superseded');
select t.expect((select e ->> 'legal_status' from jsonb_array_elements(
        t.rows_as(format('select * from public.search_library(%L, ''wolves'', null, ''historical'')', pg_temp.j()))) e where e ->> 'slug' = 'sf-dogs') = 'superseded'
   and (select (e ->> 'is_current_law')::boolean from jsonb_array_elements(
        t.rows_as(format('select * from public.search_library(%L, ''wolves'', null, ''historical'')', pg_temp.j()))) e where e ->> 'slug' = 'sf-dogs') = false,
                'S6 historical result reports legal_status=superseded and is_current_law=false');
select t.expect(pg_temp.slugs(format('%L, ''barking''', pg_temp.j())) = array['sf-dogs'],
                'S7 stemming: "barking" matches clause text "barks"');
select t.expect((select e ->> 'clause_number' from jsonb_array_elements(
        t.rows_as(format('select * from public.search_library(%L, ''barking'')', pg_temp.j()))) e where e ->> 'slug' = 'sf-dogs') = '2'
   and (select e ->> 'snippet' from jsonb_array_elements(
        t.rows_as(format('select * from public.search_library(%L, ''barking'')', pg_temp.j()))) e where e ->> 'slug' = 'sf-dogs') like '%⟦bark%⟧%',
                'S8 clause hit returns clause number and marked snippet');
select t.expect(pg_temp.slugs(format('%L, null, null, ''draft''', pg_temp.j())) = array['sf-noise-draft'],
                'S9 draft scope shows only drafts');
select t.expect(pg_temp.slugs(format('%L, null, null, ''historical''', pg_temp.j())) = array['sf-dogs', 'sf-trading'],
                'S10 historical scope: repealed + superseded');
select t.expect(pg_temp.slugs(format('%L, null, null, ''unverified''', pg_temp.j())) = array['sf-unverified'],
                'S11 unverified scope shows only status-unknown');
select t.expect(pg_temp.slugs(format('%L, null, null, ''all''', pg_temp.j()))
                = array['sf-dogs', 'sf-noise-draft', 'sf-trading', 'sf-unflagged', 'sf-unverified'],
                'S12 "all" is grouped: current, draft, historical, in-force-not-current, unverified');
select t.expect((select (e ->> 'is_current_law')::boolean from jsonb_array_elements(
        t.rows_as(format('select * from public.search_library(%L, null, null, ''all'')', pg_temp.j()))) e where e ->> 'slug' = 'sf-unflagged') = false,
                'S13 in-force but unflagged version is NOT reported as current law');
select t.expect(pg_temp.slugs(format('%L, ''zeppelin dirigible'', null, ''all''', pg_temp.j())) = '{}',
                'S14 pending/rejected clauses are never searched');
select t.expect(pg_temp.slugs(format('%L, ''dogs licensed'', null, ''all''', pg_temp.j())) = array['sf-dogs']
            and not ('sf-tshwane-dogs' = any (pg_temp.slugs(format('%L, ''dog'', null, ''all''', pg_temp.j()))))
            and pg_temp.slugs(format('%L, ''dogs'', null, ''all''', (select tsh from c2))) = '{}'
            and t.count_as(format('select * from public.search_library(%L, null, null, ''all'')', (select tsh from c2)), 'anon') = 0,
                'S15 other metro is isolated: Johannesburg never returns Tshwane law; a coming_soon metro returns nothing');
select t.expect(pg_temp.slugs(format('%L, null, %L, ''all''', pg_temp.j(), (select cat_animals from c2))) = array['sf-dogs']
            and pg_temp.slugs(format('%L, null, %L, ''all''', pg_temp.j(), (select cat_noise from c2))) = array['sf-noise-draft'],
                'S16 category filter');
select t.expect(pg_temp.slugs(format('%L, ''quokka'', null, ''all''', pg_temp.j()), 'authenticated', 'a0000000-0000-0000-0000-000000000002') = '{}'
            and t.count_as('select 1 from public.legal_instruments where slug = ''sf-unpublished''', 'authenticated', 'a0000000-0000-0000-0000-000000000002') = 1,
                'S17 even a staff session sees no unpublished content through public search (while RLS lets staff read it directly)');

-- Hostile / odd input must never raise or return unrelated rows.
do $$
declare q text; bad text := '';
begin
  foreach q in array array[
    '"dog', 'dog OR cat', '-wolves', '(((', ')))', '''; drop table public.legal_instruments; --', '%', '_', '\', '%_\%',
    'the and of', '   ', 'dog & | ! <-> :*', repeat('x', 5000), E'dog\nbarking', 'ⓓⓞⓖ', '<script>alert(1)</script>'] loop
    if t.try(format('select * from public.search_library(%L, %L, null, ''all'')', pg_temp.j(), q)) <> 'OK' then
      bad := bad || '[' || left(q, 20) || '] ';
    end if;
  end loop;
  perform t.expect(bad = '', 'S18 hostile search strings never raise ' || bad);
end $$;
select t.expect((select count(*) from public.legal_instruments) > 0, 'S19 table survived injection attempt');
select t.expect(pg_temp.slugs(format('%L, ''%%'', null, ''all''', pg_temp.j())) = '{}'
            and pg_temp.slugs(format('%L, ''_'', null, ''all''', pg_temp.j())) = '{}',
                'S20 LIKE wildcards in the query are escaped, not interpreted');
select t.expect(jsonb_array_length(t.rows_as(format('select * from public.search_library(%L, ''the and of'')', pg_temp.j()))) = 0,
                'S21 stop-word-only query returns nothing rather than everything');

select t.expect((select max((e ->> 'total_count')::int) from jsonb_array_elements(
        t.rows_as(format('select * from public.search_library(%L, null, null, ''all'', 2, 0)', pg_temp.j()))) e)
              = jsonb_array_length(t.rows_as(format('select * from public.search_library(%L, null, null, ''all'', 50, 0)', pg_temp.j()))),
                'S22 total_count equals full result size independent of page size');
select t.expect(jsonb_array_length(t.rows_as(format('select * from public.search_library(%L, null, null, ''all'', 2, 0)', pg_temp.j()))) = 2
            and jsonb_array_length(t.rows_as(format('select * from public.search_library(%L, null, null, ''all'', 1000, 0)', pg_temp.j()))) <= 50
            and jsonb_array_length(t.rows_as(format('select * from public.search_library(%L, null, null, ''all'', 0, -5)', pg_temp.j()))) = 1,
                'S23 limit is clamped to 1..50 and negative offset to 0');
select t.expect(t.rows_as(format('select slug from public.search_library(%L, null, null, ''all'', 1, 0)', pg_temp.j())) <>
                t.rows_as(format('select slug from public.search_library(%L, null, null, ''all'', 1, 1)', pg_temp.j())),
                'S24 offset pages differ');
select t.expect(t.try('select * from public.search_library(null)') = '22023'
            and t.try(format('select * from public.search_library(%L, null, null, ''bogus'')', pg_temp.j())) = '22023'
            and t.try(format('select * from public.search_library(%L, null, null, null)', pg_temp.j())) = '22023',
                'S25 missing municipality / invalid scope are rejected');
select t.expect((select not p.prosecdef and 'statement_timeout=4s' = any (p.proconfig) and 'search_path=""' = any (p.proconfig)
                 from pg_proc p where p.proname = 'search_library'),
                'S26 search_library is SECURITY INVOKER with fixed search_path and a statement timeout');
select t.expect(has_function_privilege('anon', 'public.search_library(uuid,text,uuid,text,integer,integer)', 'execute'),
                'S27 anon may call search_library');


\echo ALL LIBRARY SEARCH TESTS PASSED
