-- Database tests for the staff_* RPCs and match_verified_chunks() (migration 0006).
-- Runs after 01 and 02 in the same database. All fixture content is TEST FIXTURE, not law.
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

insert into auth.users (id, email) values ('a0000000-0000-0000-0000-000000000007', 'norole@test.invalid') on conflict do nothing;

create temp table c3 as
select (select id from public.municipalities where slug = 'city-of-johannesburg') as jhb,
       (select id from public.municipalities where slug = 'city-of-tshwane') as tsh;
grant select on c3 to anon, authenticated;

alter table public.legal_clauses disable trigger clauses_lock;
alter table public.legal_sources disable trigger sources_lock;
alter table public.legal_chunks disable trigger chunks_lock;

do $$
declare c record;
begin
  select * into c from c3;
  -- R1: current law, primary source, two chunks (one on a reviewed clause, one on a pending clause).
  insert into public.legal_instruments (id, municipality_id, title, slug, legal_status, workflow_status)
  values ('30000000-0000-0000-0000-000000000001', c.jhb, 'TEST FIXTURE Retrieval Rules', 'rt-main', 'in_force', 'published');
  insert into public.legal_versions (id, instrument_id, version_label, legal_status, workflow_status, effective_from, commencement_date,
         is_current_candidate, source_file_sha256, verified_by, verified_at, approved_by, approved_at)
  values ('31000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 'v1', 'in_force', 'published',
          date '2020-01-01', date '2020-01-01', true, repeat('cd', 32),
          'a0000000-0000-0000-0000-000000000003', now(), 'a0000000-0000-0000-0000-000000000003', now());
  insert into public.legal_sources (id, version_id, source_type, publisher_name, title, source_url, is_primary_authority)
  values ('33000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001', 'other', 'TEST', 'TEST source',
          'https://example.invalid/rt.pdf', true);
  insert into public.legal_clauses (id, version_id, clause_number, heading, body_original, review_status, sort_order) values
    ('32000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001', '1', 'Gazebos', 'SAMPLE TEXT gazebo rule alpha', 'reviewed', 1),
    ('32000000-0000-0000-0000-000000000002', '31000000-0000-0000-0000-000000000001', '2', 'Pending', 'SAMPLE TEXT pending clause', 'pending', 2);
  insert into public.legal_chunks (id, version_id, clause_id, chunk_index, content) values
    ('34000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-000000000001', '32000000-0000-0000-0000-000000000001', 0, 'SAMPLE TEXT gazebo rule alpha'),
    ('34000000-0000-0000-0000-000000000002', '31000000-0000-0000-0000-000000000001', '32000000-0000-0000-0000-000000000002', 1, 'SAMPLE TEXT pending clause pergola');
  -- R2: a draft version (not current law) with a chunk.
  insert into public.legal_instruments (id, municipality_id, title, slug, legal_status, workflow_status)
  values ('30000000-0000-0000-0000-000000000002', c.jhb, 'TEST FIXTURE Draft Retrieval', 'rt-draft', 'draft', 'published');
  insert into public.legal_versions (id, instrument_id, version_label, legal_status, workflow_status, effective_from, commencement_date,
         is_current_candidate, source_file_sha256, verified_by, verified_at, approved_by, approved_at)
  values ('31000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', 'd', 'draft', 'published',
          date '2024-01-01', date '2024-01-01', false, repeat('ef', 32),
          'a0000000-0000-0000-0000-000000000003', now(), 'a0000000-0000-0000-0000-000000000003', now());
  insert into public.legal_sources (version_id, source_type, publisher_name, title, source_url, is_primary_authority)
  values ('31000000-0000-0000-0000-000000000002', 'other', 'TEST', 'TEST src', 'https://example.invalid/d.pdf', true);
  insert into public.legal_chunks (version_id, chunk_index, content)
  values ('31000000-0000-0000-0000-000000000002', 0, 'SAMPLE TEXT draft marquee proposal');
  -- R3: another municipality, current law, with the same distinctive word.
  insert into public.legal_instruments (id, municipality_id, title, slug, legal_status, workflow_status)
  values ('30000000-0000-0000-0000-000000000003', c.tsh, 'TEST FIXTURE Tshwane Retrieval', 'rt-tsh', 'in_force', 'published');
  insert into public.legal_versions (id, instrument_id, version_label, legal_status, workflow_status, effective_from, commencement_date,
         is_current_candidate, source_file_sha256, verified_by, verified_at, approved_by, approved_at)
  values ('31000000-0000-0000-0000-000000000003', '30000000-0000-0000-0000-000000000003', 't', 'in_force', 'published',
          date '2020-01-01', date '2020-01-01', true, repeat('12', 32),
          'a0000000-0000-0000-0000-000000000003', now(), 'a0000000-0000-0000-0000-000000000003', now());
  insert into public.legal_sources (version_id, source_type, publisher_name, title, source_url, is_primary_authority)
  values ('31000000-0000-0000-0000-000000000003', 'other', 'TEST', 'TEST tsh', 'https://example.invalid/t.pdf', true);
  insert into public.legal_chunks (version_id, chunk_index, content)
  values ('31000000-0000-0000-0000-000000000003', 0, 'SAMPLE TEXT gazebo tshwane only');
  -- R4: current law with NO primary-authority source: must not ground answers.
  insert into public.legal_instruments (id, municipality_id, title, slug, legal_status, workflow_status)
  values ('30000000-0000-0000-0000-000000000004', c.jhb, 'TEST FIXTURE No Source', 'rt-nosrc', 'in_force', 'published');
  insert into public.legal_versions (id, instrument_id, version_label, legal_status, workflow_status, effective_from, commencement_date,
         is_current_candidate, source_file_sha256, verified_by, verified_at, approved_by, approved_at)
  values ('31000000-0000-0000-0000-000000000004', '30000000-0000-0000-0000-000000000004', 'n', 'in_force', 'published',
          date '2020-01-01', date '2020-01-01', true, repeat('34', 32),
          'a0000000-0000-0000-0000-000000000003', now(), 'a0000000-0000-0000-0000-000000000003', now());
  insert into public.legal_chunks (version_id, chunk_index, content)
  values ('31000000-0000-0000-0000-000000000004', 0, 'SAMPLE TEXT unsourced trampoline rule');
end $$;
alter table public.legal_clauses enable trigger clauses_lock;
alter table public.legal_sources enable trigger sources_lock;
alter table public.legal_chunks enable trigger chunks_lock;

create or replace function pg_temp.chunks(p_q text, as_role text default 'anon', p_muni uuid default null)
returns text[] language plpgsql as $$
declare r jsonb; m uuid := coalesce(p_muni, (select jhb from c3));
begin
  r := t.rows_as(format('select chunk_id::text from public.match_verified_chunks(%L, %L, 6)', m, p_q), as_role);
  return coalesce((select array_agg(e ->> 'chunk_id' order by e ->> 'chunk_id') from jsonb_array_elements(r) e), '{}');
end $$;
grant execute on function pg_temp.chunks(text, text, uuid) to public;

-- ===========================================================================
-- M. match_verified_chunks (grounding for the assistant)
-- ===========================================================================
select t.expect(pg_temp.chunks('gazebo') = array['34000000-0000-0000-0000-000000000001'],
  'M1 anon retrieval returns the reviewed current-law chunk (and only that)');
select t.expect(pg_temp.chunks('gazebo', 'authenticated') = array['34000000-0000-0000-0000-000000000001'],
  'M2 authenticated retrieval behaves the same');
select t.expect(pg_temp.chunks('pergola') = '{}',
  'M3 a chunk whose clause is not reviewed is never retrieved');
select t.expect(pg_temp.chunks('marquee') = '{}',
  'M4 draft (not current law) chunks are never retrieved');
select t.expect(not exists (select 1 from jsonb_array_elements(t.rows_as(format('select instrument_slug from public.match_verified_chunks(%L, ''gazebo'', 6)', (select jhb from c3)))) e
                            where e ->> 'instrument_slug' = 'rt-tsh'),
  'M5 another municipality''s chunk never appears');
select t.expect(pg_temp.chunks('gazebo', 'anon', (select tsh from c3)) <> pg_temp.chunks('gazebo'),
  'M6 retrieval is scoped to the requested municipality');
select t.expect(pg_temp.chunks('trampoline') = '{}',
  'M7 current law without a primary-authority source cannot ground an answer');
select t.expect(pg_temp.chunks('') = '{}' and pg_temp.chunks('   ') = '{}' and pg_temp.chunks('the and of') = '{}',
  'M8 empty or stop-word-only queries return nothing');
select t.expect(t.try('select * from public.match_verified_chunks(null, ''gazebo'', 6)', 'anon') = 'OK'
                and pg_temp.chunks('gazebo'' or 1=1 --') <@ array['34000000-0000-0000-0000-000000000001']
                and pg_temp.chunks('x'' or ''1''=''1') = '{}'
                and pg_temp.chunks(repeat('gazebo ', 200)) <@ array['34000000-0000-0000-0000-000000000001'],
  'M9 hostile or oversized query text is harmless and never widens results');
select t.expect(not exists (select 1 from jsonb_array_elements(t.rows_as(format('select * from public.match_verified_chunks(%L, ''gazebo'', 6)', (select jhb from c3)))) e
                            where e ? 'embedding' or e ? 'search_vector'),
  'M10 retrieval never exposes embeddings or search vectors');
select t.expect(t.try('select embedding from public.legal_chunks', 'anon') = '42501',
  'M11 anon still cannot read chunk embeddings directly');

-- ===========================================================================
-- S. staff_* RPCs
-- ===========================================================================
select t.expect(t.try('select * from public.staff_get_my_roles()', 'anon') = '42501',
  'S1 anon cannot call staff_get_my_roles');
select t.expect(t.try('select * from public.staff_list_instruments()', 'anon') = '42501',
  'S2 anon cannot list instruments');
select t.expect(t.try('select * from public.staff_list_instruments()', 'authenticated', 'a0000000-0000-0000-0000-000000000007') = '42501',
  'S3 an authenticated user with no role is refused');
select t.expect(t.try('select * from public.staff_list_instruments()', 'authenticated', 'a0000000-0000-0000-0000-000000000002') = 'OK',
  'S4 a content editor can list instruments');
select t.expect(jsonb_array_length(t.rows_as('select * from public.staff_list_instruments()', 'authenticated', 'a0000000-0000-0000-0000-000000000002')) >= 4,
  'S5 staff list includes unpublished and draft-state records too');
select t.expect(t.try('select * from public.staff_list_versions(''30000000-0000-0000-0000-000000000001'')', 'authenticated', 'a0000000-0000-0000-0000-000000000003') = 'OK',
  'S6 a legal reviewer can list versions (internal columns included)');
select t.expect(t.rows_as('select reviewer_notes, source_file_path from public.staff_list_versions(''30000000-0000-0000-0000-000000000001'')', 'authenticated', 'a0000000-0000-0000-0000-000000000003') <> '[]'::jsonb,
  'S7 staff versions function returns rows');
select t.expect(t.try('select * from public.staff_list_versions(''30000000-0000-0000-0000-000000000001'')', 'authenticated', 'a0000000-0000-0000-0000-000000000007') = '42501',
  'S8 no-role user cannot list versions');
select t.expect(t.try('select * from public.staff_list_sources(''31000000-0000-0000-0000-000000000001'')', 'authenticated', 'a0000000-0000-0000-0000-000000000007') = '42501',
  'S9 no-role user cannot list sources');
select t.expect(t.try('select * from public.staff_list_sources(''31000000-0000-0000-0000-000000000001'')', 'authenticated', 'a0000000-0000-0000-0000-000000000004') = 'OK',
  'S10 a publisher can list sources');
select t.expect(t.try('select * from public.staff_list_audit_logs(10)', 'authenticated', 'a0000000-0000-0000-0000-000000000002') = '42501',
  'S11 an editor cannot read the audit log');
select t.expect(t.try('select * from public.staff_list_audit_logs(10)', 'authenticated', 'a0000000-0000-0000-0000-000000000001') = 'OK',
  'S12 an admin can read the audit log');
select t.expect(jsonb_array_length(t.rows_as('select * from public.staff_list_audit_logs(1)', 'authenticated', 'a0000000-0000-0000-0000-000000000001')) <= 1,
  'S13 audit log limit is honoured');
select t.expect(t.rows_as('select * from public.staff_get_my_roles()', 'authenticated', 'a0000000-0000-0000-0000-000000000002') = '[{"staff_get_my_roles": ["content_editor"]}]'::jsonb,
  'S14 staff_get_my_roles reports exactly the caller''s roles');

do $$ begin raise notice 'ALL STAFF/RETRIEVAL TESTS PASSED'; end $$;
