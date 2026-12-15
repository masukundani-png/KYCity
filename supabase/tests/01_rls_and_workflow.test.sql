-- Database tests: RLS, privileges, workflow, immutability, audit, seed metadata.
-- Run with supabase/tests/run.sh (plain PostgreSQL + shim) or against a disposable Supabase DB.
-- Each test either passes silently or raises. Runs as superuser; switches role per assertion.
\set ON_ERROR_STOP on
\set QUIET on
set client_min_messages = notice;

create schema if not exists t;

-- Run `stmt` as an API role/user. Returns the SQLSTATE if it failed, or 'OK'.
create or replace function t.try(stmt text, as_role text default 'anon', uid uuid default null)
returns text language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), true);
  perform set_config('request.jwt.claim.role', as_role, true);
  execute format('set local role %I', as_role);
  begin
    execute stmt;
  exception when others then
    reset role;
    return sqlstate;
  end;
  reset role;
  return 'OK';
end $$;

-- Returns row count a role sees for a query (RLS applies).
create or replace function t.count_as(q text, as_role text, uid uuid default null)
returns bigint language plpgsql as $$
declare n bigint;
begin
  perform set_config('request.jwt.claim.sub', coalesce(uid::text, ''), true);
  perform set_config('request.jwt.claim.role', as_role, true);
  execute format('set local role %I', as_role);
  execute 'select count(*) from (' || q || ') x' into n;
  reset role;
  return n;
end $$;

create or replace function t.expect(cond boolean, msg text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'TEST FAILED: %', msg; end if;
  raise notice 'ok - %', msg;
end $$;

-- ---------------------------------------------------------------------------
-- Fixtures (as superuser == trusted server code). Nothing here is real law:
-- every title/text is a clearly labelled TEST FIXTURE.
-- ---------------------------------------------------------------------------
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'admin@test.invalid'),
  ('a0000000-0000-0000-0000-000000000002', 'editor@test.invalid'),
  ('a0000000-0000-0000-0000-000000000003', 'reviewer@test.invalid'),
  ('a0000000-0000-0000-0000-000000000004', 'publisher@test.invalid'),
  ('a0000000-0000-0000-0000-000000000005', 'translator@test.invalid'),
  ('a0000000-0000-0000-0000-000000000006', 'nobody@test.invalid');
insert into public.user_roles (user_id, role) values
  ('a0000000-0000-0000-0000-000000000001', 'admin'),
  ('a0000000-0000-0000-0000-000000000002', 'content_editor'),
  ('a0000000-0000-0000-0000-000000000003', 'legal_reviewer'),
  ('a0000000-0000-0000-0000-000000000004', 'publisher'),
  ('a0000000-0000-0000-0000-000000000005', 'translator');
-- legal_reviewer/publisher also need to read drafts; they do via has_any_role.

create temp table ctx as
select
  (select id from public.municipalities where slug = 'city-of-johannesburg') as jhb,
  (select id from public.municipalities where slug = 'city-of-tshwane') as tsh,
  'a0000000-0000-0000-0000-000000000001'::uuid as admin_u,
  'a0000000-0000-0000-0000-000000000002'::uuid as editor_u,
  'a0000000-0000-0000-0000-000000000003'::uuid as reviewer_u,
  'a0000000-0000-0000-0000-000000000004'::uuid as publisher_u,
  'a0000000-0000-0000-0000-000000000005'::uuid as translator_u,
  'a0000000-0000-0000-0000-000000000006'::uuid as nobody_u;
grant select on ctx to anon, authenticated;

-- ===========================================================================
-- A. Seed metadata
-- ===========================================================================
select t.expect((select count(*) from public.municipalities) = 8, 'A1 eight metros seeded');
select t.expect((select count(*) from public.municipalities where municipality_type = 'metropolitan') = 8,
                'A2 all eight are metropolitan');
select t.expect((select array_agg(slug) from public.municipalities where rollout_status = 'live') = array['city-of-johannesburg'],
                'A3 only Johannesburg is live');
select t.expect((select count(*) from public.municipalities where rollout_status = 'coming_soon' and not is_enabled) = 7,
                'A4 seven metros are coming_soon and disabled');
select t.expect((select count(*) from public.languages where is_interface_enabled) = 5, 'A5 five pilot languages');
select t.expect((select array_agg(code order by sort_order) from public.languages) = array['en','zu','st','tn','af'],
                'A6 language codes en/zu/st/tn/af');
select t.expect((select ui_translation_status from public.languages where code = 'en') = 'source'
            and (select count(*) from public.languages where ui_translation_status = 'machine_draft') = 4,
                'A7 non-English UI honestly labelled machine_draft');
select t.expect((select count(*) from public.categories) = 10, 'A8 ten categories');
select t.expect((select count(*) from public.legal_instruments) = 0
            and (select count(*) from public.legal_versions) = 0
            and (select count(*) from public.legal_clauses) = 0,
                'A9 seed contains no legal content');
select t.expect((select province from public.municipalities where slug = 'ethekwini') = 'KwaZulu-Natal',
                'A10 province spelling normalised');

-- ===========================================================================
-- B. Anonymous access
-- ===========================================================================
select t.expect(t.count_as('select 1 from public.municipalities', 'anon') = 8, 'B1 anon sees all 8 metros (F-01)');
select t.expect(t.count_as('select 1 from public.categories', 'anon') = 10, 'B2 anon sees categories');
select t.expect(t.count_as('select 1 from public.languages', 'anon') = 5, 'B3 anon sees languages');
select t.expect(t.try('select * from public.user_roles', 'anon') = '42501', 'B4 anon cannot read user_roles');
select t.expect(t.try('select * from public.audit_logs', 'anon') = '42501', 'B5 anon cannot read audit_logs');
select t.expect(not has_function_privilege('anon', 'public.has_role(public.admin_role)', 'execute'),
                'B6 anon cannot execute has_role (F-02)');
select t.expect(not has_function_privilege('anon', 'public.has_any_role(public.admin_role[])', 'execute'),
                'B7 anon cannot execute has_any_role');
select t.expect(t.try('select embedding from public.legal_chunks', 'anon') = '42501',
                'B8 anon cannot select embedding column');
select t.expect(t.try('select search_vector from public.legal_chunks', 'anon') = '42501',
                'B9 anon cannot select search_vector column');
select t.expect(t.try('select id, content from public.legal_chunks', 'anon') = 'OK',
                'B10 anon can select non-vector chunk columns');

do $$
declare r record; fails text := '';
begin
  -- No write privilege of any kind for anon on any public table.
  for r in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind in ('r', 'p', 'v') loop
    if has_table_privilege('anon', format('public.%I', r.relname), 'insert')
       or has_table_privilege('anon', format('public.%I', r.relname), 'update')
       or has_table_privilege('anon', format('public.%I', r.relname), 'delete')
       or has_table_privilege('anon', format('public.%I', r.relname), 'truncate') then
      fails := fails || r.relname || ' ';
    end if;
  end loop;
  perform t.expect(fails = '', 'B11 anon has no write privilege on any public relation ' || fails);
  -- authenticated has no DELETE/TRUNCATE anywhere except user_roles.
  fails := '';
  for r in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind in ('r', 'p') and c.relname <> 'user_roles' loop
    if has_table_privilege('authenticated', format('public.%I', r.relname), 'delete')
       or has_table_privilege('authenticated', format('public.%I', r.relname), 'truncate') then
      fails := fails || r.relname || ' ';
    end if;
  end loop;
  perform t.expect(fails = '', 'B12 authenticated cannot delete/truncate content tables ' || fails);
  -- Every public table has RLS enabled.
  fails := '';
  for r in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity loop
    fails := fails || r.relname || ' ';
  end loop;
  perform t.expect(fails = '', 'B13 RLS enabled on every public table ' || fails);
end $$;

select t.expect(t.try('insert into public.municipalities(name,slug,province) values (''x'',''x'',''x'')', 'anon') = '42501',
                'B14 anon cannot insert municipality');

-- ===========================================================================
-- C. Authenticated but unprivileged user
-- ===========================================================================
select t.expect(t.try('insert into public.legal_instruments(municipality_id,title,slug) select jhb,''x'',''x'' from ctx',
                      'authenticated', 'a0000000-0000-0000-0000-000000000006') in ('42501'),
                'C1 user with no role cannot insert instruments');
select t.expect(t.try('insert into public.user_roles(user_id, role) values (''a0000000-0000-0000-0000-000000000006'', ''admin'')',
                      'authenticated', 'a0000000-0000-0000-0000-000000000006') in ('42501'),
                'C2 user cannot self-grant admin');
select t.expect(t.try('insert into public.user_roles(user_id, role) values (''a0000000-0000-0000-0000-000000000002'', ''admin'')',
                      'authenticated', 'a0000000-0000-0000-0000-000000000002') in ('42501'),
                'C3 content_editor cannot grant admin');
select t.expect(t.count_as('select 1 from public.user_roles', 'authenticated', 'a0000000-0000-0000-0000-000000000006') = 0,
                'C4 role-less user sees no role rows');
select t.expect(t.count_as('select 1 from public.user_roles', 'authenticated', 'a0000000-0000-0000-0000-000000000002') = 1,
                'C5 non-admin sees only own role row');
select t.expect(t.count_as('select 1 from public.audit_logs', 'authenticated', 'a0000000-0000-0000-0000-000000000002') = 0,
                'C6 non-admin cannot read audit logs');
select t.expect(t.try('update public.municipalities set rollout_status = ''live'', is_enabled = true where slug = ''city-of-tshwane''',
                      'authenticated', 'a0000000-0000-0000-0000-000000000002') in ('42501', 'OK')
            and (select rollout_status from public.municipalities where slug = 'city-of-tshwane') = 'coming_soon',
                'C7 editor cannot promote a metro to live');

-- ===========================================================================
-- D. Workflow: editor -> reviewer -> publisher, with attack attempts
-- ===========================================================================
-- Editor creates an instrument + version (as the editor, through RLS).
select t.expect(t.try($q$insert into public.legal_instruments(id, municipality_id, title, slug, category_id)
        select 'b0000000-0000-0000-0000-000000000001', jhb, 'TEST FIXTURE instrument — not real law', 'test-fixture',
               (select id from public.categories where slug = 'waste-and-illegal-dumping') from ctx$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = 'OK', 'D1 editor can create draft instrument');
select t.expect(t.try($q$insert into public.legal_versions(id, instrument_id, version_label)
        values ('c0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'fixture v1')$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = 'OK', 'D2 editor can create draft version');

-- Attack: editor tries to create already-published content (F-03).
select t.expect(t.try($q$insert into public.legal_instruments(municipality_id, title, slug, workflow_status, legal_status)
        select jhb, 'evil', 'evil', 'published', 'in_force' from ctx$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = '42501', 'D3 editor cannot insert pre-published record');
-- Attack: editor self-publishes (the exact exploit confirmed against the pristine schema).
select t.expect(t.try($q$update public.legal_instruments set workflow_status = 'published', legal_status = 'in_force'
        where id = 'b0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = '42501', 'D4 editor cannot self-publish instrument');
select t.expect(t.try($q$update public.legal_versions set workflow_status = 'published'
        where id = 'c0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') in ('42501', '23514'),
        'D5 editor cannot self-publish version');
select t.expect(t.try($q$update public.legal_versions set verified_by = 'a0000000-0000-0000-0000-000000000002', verified_at = now()
        where id = 'c0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = 'OK', 'D6a editor stamp-column update is accepted but ignored');
select t.expect((select verified_by from public.legal_versions where id = 'c0000000-0000-0000-0000-000000000001') is null,
        'D6 stamp columns are not client-writable (silently ignored)');
select t.expect(t.try($q$update public.legal_versions set legal_status = 'in_force'
        where id = 'c0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = '42501', 'D7 editor cannot set legal_status');
select t.expect(t.try($q$delete from public.legal_versions where id = 'c0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = '42501', 'D8 editor cannot delete versions (F-17)');

-- Editor adds provenance + clause + chunk. Server (superuser) simulates the ingestion pipeline's checksum.
select t.expect(t.try($q$insert into public.legal_sources(version_id, source_type, publisher_name, title, source_url, is_primary_authority)
        values ('c0000000-0000-0000-0000-000000000001', 'municipal_document', 'TEST FIXTURE publisher', 'fixture source',
                'https://example.invalid/fixture.pdf', true)$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = 'OK', 'D9 editor can add source');
select t.expect(t.try($q$insert into public.legal_sources(version_id, source_type, publisher_name, title, source_url)
        values ('c0000000-0000-0000-0000-000000000001', 'other', 'x', 'x', 'javascript:alert(1)')$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = '23514', 'D10 javascript: URL rejected (F-05)');
select t.expect(t.try($q$insert into public.legal_sources(version_id, source_type, publisher_name, title, source_url)
        values ('c0000000-0000-0000-0000-000000000001', 'other', 'x', 'x', 'http://insecure.invalid/x')$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = '23514', 'D11 non-https URL rejected');
select t.expect(t.try($q$insert into public.legal_clauses(id, version_id, clause_number, body_original)
        values ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', '1', 'TEST FIXTURE CLAUSE TEXT')$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = 'OK', 'D12 editor can add clause');

-- Reviewer cannot approve before verification sequence, with a pending clause or missing checksum.
select t.expect(t.try($q$update public.legal_versions set workflow_status = 'legal_verification'
        where id = 'c0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = 'OK', 'D13 editor can send to legal_verification');
select t.expect(t.try($q$update public.legal_versions set workflow_status = 'clause_review'
        where id = 'c0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = '42501', 'D14 editor cannot move to clause_review');
select t.expect(t.try($q$update public.legal_versions set workflow_status = 'clause_review'
        where id = 'c0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000003') = 'OK', 'D15 reviewer moves to clause_review');
select t.expect((select verified_by from public.legal_versions where id = 'c0000000-0000-0000-0000-000000000001')
                = 'a0000000-0000-0000-0000-000000000003', 'D16 verifier stamped from auth.uid()');
select t.expect(t.try($q$update public.legal_versions set workflow_status = 'approved'
        where id = 'c0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000003') in ('23514'),
        'D17 cannot approve with pending clause / no checksum');
update public.legal_clauses set review_status = 'reviewed' where id = 'd0000000-0000-0000-0000-000000000001';
select t.expect(t.try($q$update public.legal_versions set workflow_status = 'approved'
        where id = 'c0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000003') = '23514', 'D18 cannot approve without file checksum');
update public.legal_versions
   set source_file_sha256 = repeat('ab', 32), commencement_date = date '2020-01-01'
 where id = 'c0000000-0000-0000-0000-000000000001';
select t.expect(t.try($q$update public.legal_versions set source_file_sha256 = 'NOT-A-HASH'
        where id = 'c0000000-0000-0000-0000-000000000001'$q$, 'authenticated',
        'a0000000-0000-0000-0000-000000000002') in ('23514', '42501'), 'D19 malformed checksum rejected');
select t.expect(t.try($q$update public.legal_versions set workflow_status = 'published'
        where id = 'c0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000004') = '23514', 'D20 cannot skip approval (clause_review -> published)');
select t.expect(t.try($q$update public.legal_versions set workflow_status = 'approved'
        where id = 'c0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000004') = '42501', 'D21 publisher alone cannot approve');
select t.expect(t.try($q$update public.legal_versions set workflow_status = 'approved'
        where id = 'c0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000003') = 'OK', 'D22 reviewer approves');
select t.expect((select approved_by from public.legal_versions where id = 'c0000000-0000-0000-0000-000000000001')
                = 'a0000000-0000-0000-0000-000000000003', 'D23 approver stamped');

-- Locked after approval
select t.try($q$update public.legal_clauses set body_original = 'TAMPERED'
        where id = 'd0000000-0000-0000-0000-000000000001'$q$);
select t.expect((select body_original from public.legal_clauses where id = 'd0000000-0000-0000-0000-000000000001') = 'TEST FIXTURE CLAUSE TEXT',
        'D24 clause text locked after approval');
do $$ begin
  begin
    update public.legal_clauses set body_original = 'TAMPERED (as superuser)' where id = 'd0000000-0000-0000-0000-000000000001';
    raise exception 'TEST FAILED: superuser edited a locked clause';
  exception when sqlstate '42501' then perform t.expect(true, 'D25 locked even for service/superuser (immutability trigger)'); end;
  begin
    update public.legal_versions set source_file_sha256 = repeat('cd', 32) where id = 'c0000000-0000-0000-0000-000000000001';
    raise exception 'TEST FAILED: superuser changed checksum of approved version';
  exception when sqlstate '42501' then perform t.expect(true, 'D26 approved version checksum immutable'); end;
end $$;

-- Not yet visible to anon: instrument still draft, version approved but not published.
select t.expect(t.count_as('select 1 from public.legal_versions', 'anon') = 0, 'D27 approved-but-unpublished version invisible to anon');

-- Publisher publishes version then instrument; reviewer sets legal status + current flag.
select t.expect(t.try($q$update public.legal_versions set workflow_status = 'published'
        where id = 'c0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000004') = 'OK', 'D28 publisher publishes approved version');
select t.expect(t.try($q$update public.legal_instruments set legal_status = 'in_force', workflow_status = 'metadata_review'
        where id = 'b0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000003') = 'OK', 'D29 reviewer sets instrument in_force (still unpublished)');
select t.expect(t.try($q$update public.legal_versions set legal_status = 'in_force', is_current_candidate = true
        where id = 'c0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000003') = 'OK', 'D30 reviewer sets version in_force + current');
select t.expect(t.count_as('select 1 from public.legal_versions', 'anon') = 0,
                'D31 version stays invisible while instrument unpublished');
update public.legal_instruments set workflow_status = 'clause_review' where id = 'b0000000-0000-0000-0000-000000000001';
update public.legal_instruments set workflow_status = 'approved' where id = 'b0000000-0000-0000-0000-000000000001';
select t.expect(t.try($q$update public.legal_instruments set workflow_status = 'published'
        where id = 'b0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000004') = 'OK', 'D32 publisher publishes instrument');

-- Public visibility
select t.expect(t.count_as('select 1 from public.legal_instruments', 'anon') = 1, 'D33 anon sees published instrument');
select t.expect(t.count_as('select 1 from public.legal_versions', 'anon') = 1, 'D34 anon sees published version');
select t.expect(t.count_as('select 1 from public.legal_sources', 'anon') = 1, 'D35 anon sees source (provenance)');
select t.expect(t.count_as('select 1 from public.legal_clauses', 'anon') = 1, 'D36 anon sees reviewed clause');
select t.expect(t.count_as('select 1 from public.current_law_versions', 'anon') = 1,
                'D37 in-force, current, dated version is current-law eligible');

-- Current-law eligibility is strict: each disqualifier removes it from the view but not from public history.
-- (effective_from is immutable post-approval, so test via effective_to / status changes which ARE allowed.)
update public.legal_versions set effective_to = current_date - 1 where id = 'c0000000-0000-0000-0000-000000000001';
select t.expect(t.count_as('select 1 from public.current_law_versions', 'anon') = 0
            and t.count_as('select 1 from public.legal_versions', 'anon') = 1,
                'D38 expired version leaves current-law view but stays in public history');
update public.legal_versions set effective_to = null where id = 'c0000000-0000-0000-0000-000000000001';
update public.legal_versions set legal_status = 'superseded' where id = 'c0000000-0000-0000-0000-000000000001';
select t.expect(t.count_as('select 1 from public.current_law_versions', 'anon') = 0
            and t.count_as('select 1 from public.legal_versions', 'anon') = 1,
                'D39 superseded version excluded from current law, visible as history');
update public.legal_versions set legal_status = 'unknown' where id = 'c0000000-0000-0000-0000-000000000001';
select t.expect(t.count_as('select 1 from public.current_law_versions', 'anon') = 0, 'D40 unknown status never current law');
update public.legal_versions set legal_status = 'draft' where id = 'c0000000-0000-0000-0000-000000000001';
select t.expect(t.count_as('select 1 from public.current_law_versions', 'anon') = 0, 'D41 draft status never current law');
update public.legal_versions set legal_status = 'in_force', is_current_candidate = false where id = 'c0000000-0000-0000-0000-000000000001';
select t.expect(t.count_as('select 1 from public.current_law_versions', 'anon') = 0, 'D42 not flagged current => not eligible');
update public.legal_versions set is_current_candidate = true where id = 'c0000000-0000-0000-0000-000000000001';
select t.expect(t.count_as('select 1 from public.current_law_versions', 'anon') = 1, 'D43 restored');

-- ===========================================================================
-- E. Metro isolation: published content in a NON-live metro is invisible (F-04)
-- ===========================================================================
-- Superuser (trusted server) builds a fully valid published fixture in Tshwane.
do $$
declare tsh uuid := (select tsh from ctx);
begin
  insert into public.legal_instruments (id, municipality_id, title, slug, workflow_status, legal_status)
  values ('b0000000-0000-0000-0000-000000000002', tsh, 'TEST FIXTURE other metro', 'other-metro', 'published', 'in_force');
  insert into public.legal_versions (id, instrument_id, workflow_status, legal_status, commencement_date,
         source_file_sha256, verified_by, verified_at, approved_by, approved_at, is_current_candidate)
  values ('c0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002', 'published', 'in_force',
          date '2020-01-01', repeat('ef', 32), 'a0000000-0000-0000-0000-000000000003', now(),
          'a0000000-0000-0000-0000-000000000003', now(), true);
end $$;
select t.expect((select count(*) from public.legal_instruments where municipality_id = (select tsh from ctx)) = 1,
                'E1 fixture exists in Tshwane');
select t.expect(t.count_as('select 1 from public.legal_instruments where municipality_id = (select tsh from ctx)', 'anon') = 0,
                'E2 anon cannot see published instrument of a coming_soon metro');
select t.expect(t.count_as('select 1 from public.legal_versions where instrument_id = ''b0000000-0000-0000-0000-000000000002''', 'anon') = 0,
                'E3 anon cannot see versions of a coming_soon metro');
select t.expect(t.count_as('select 1 from public.current_law_versions where municipality_id = (select tsh from ctx)', 'anon') = 0,
                'E4 coming_soon metro never contributes current-law versions');
select t.expect(t.count_as('select 1 from public.current_law_versions', 'anon') = 1,
                'E5 Johannesburg current-law view unaffected');

-- ===========================================================================
-- F. Referential integrity across versions / municipalities (F-10, F-11)
-- ===========================================================================
insert into public.legal_versions (id, instrument_id, version_label) values
  ('c0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001', 'fixture v2 (draft)');
do $$ begin
  begin
    insert into public.legal_chunks (version_id, clause_id, chunk_index, content)
    values ('c0000000-0000-0000-0000-000000000003', 'd0000000-0000-0000-0000-000000000001', 0, 'cross-version');
    raise exception 'TEST FAILED: chunk accepted clause from another version';
  exception when foreign_key_violation then perform t.expect(true, 'F1 chunk cannot cite a clause of another version'); end;
  begin
    insert into public.notices (municipality_id, instrument_id, title, notice_type, source_url)
    select tsh, 'b0000000-0000-0000-0000-000000000001', 'x', 'draft', 'https://example.invalid/n' from ctx;
    raise exception 'TEST FAILED: notice linked instrument of another municipality';
  exception when foreign_key_violation then perform t.expect(true, 'F2 notice cannot link another metro''s instrument'); end;
  begin
    insert into public.legal_versions (instrument_id, is_current_candidate) values ('b0000000-0000-0000-0000-000000000001', true);
    raise exception 'TEST FAILED: two current candidates';
  exception when unique_violation then perform t.expect(true, 'F3 only one current candidate per instrument'); end;
  begin
    insert into public.legal_chunks (version_id, chunk_index, content, language_code) values
      ('c0000000-0000-0000-0000-000000000003', 0, 'x', 'xx');
    raise exception 'TEST FAILED: unknown language accepted';
  exception when foreign_key_violation then perform t.expect(true, 'F4 chunk language must exist in languages'); end;
  begin
    insert into public.legal_chunks (version_id, chunk_index, content, embedding)
    values ('c0000000-0000-0000-0000-000000000003', 1, 'x', array_fill(0.1::real, array[1536])::vector);
    raise exception 'TEST FAILED: embedding without model accepted';
  exception when check_violation then perform t.expect(true, 'F5 embedding requires embedding_model'); end;
end $$;
select t.expect((select to_tsvector('simple', 'x') is not null), 'F6 sanity');
insert into public.legal_chunks (version_id, chunk_index, content, language_code) values
  ('c0000000-0000-0000-0000-000000000003', 5, 'TEST FIXTURE dogs and dogs', 'en'),
  ('c0000000-0000-0000-0000-000000000003', 6, 'TEST FIXTURE dogs and dogs', 'zu');
select t.expect((select search_vector::text from public.legal_chunks where chunk_index = 5) like '%dog%'
            and (select search_vector::text from public.legal_chunks where chunk_index = 6) like '%dogs%',
                'F7 English stems; other languages use simple config (F-14)');

-- Municipality identifier on every legal record (BRD §10 / BR-003)
select t.expect((select count(*) from public.legal_versions where municipality_id <> (select jhb from ctx)
                   and instrument_id = 'b0000000-0000-0000-0000-000000000001') = 0
            and (select municipality_id from public.legal_clauses where id = 'd0000000-0000-0000-0000-000000000001') = (select jhb from ctx)
            and (select municipality_id from public.legal_sources limit 1) = (select jhb from ctx),
                'F8 version/clause/source municipality_id derived from parent');
do $$ begin
  begin
    insert into public.legal_clauses (version_id, municipality_id, body_original)
    values ('c0000000-0000-0000-0000-000000000003', (select tsh from ctx), 'x');
    raise exception 'TEST FAILED: clause with mismatching municipality accepted';
  exception when foreign_key_violation then perform t.expect(true, 'F9 clause cannot carry a different municipality than its version'); end;
  begin
    insert into public.legal_versions (instrument_id, municipality_id) values ('b0000000-0000-0000-0000-000000000001', (select tsh from ctx));
    raise exception 'TEST FAILED: version with mismatching municipality accepted';
  exception when foreign_key_violation then perform t.expect(true, 'F10 version cannot carry a different municipality than its instrument'); end;
  perform t.expect((select municipality_id from public.legal_chunks where chunk_index = 5) = (select jhb from ctx),
                   'F11 chunk municipality_id derived');
end $$;

-- ===========================================================================
-- G. Notices, services, translations
-- ===========================================================================
select t.expect(t.try($q$insert into public.notices(id, municipality_id, title, notice_type, source_url, comment_deadline, status)
        select 'e0000000-0000-0000-0000-000000000009', jhb, 'TEST FIXTURE notice', 'public_participation',
               'https://example.invalid/n', date '2030-01-01', 'published' from ctx$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = '42501',
        'G1 editor cannot create an already-published notice');
select t.expect(t.try($q$insert into public.notices(id, municipality_id, title, notice_type, source_url)
        select 'e0000000-0000-0000-0000-000000000001', jhb, 'TEST FIXTURE notice', 'public_participation',
               'https://example.invalid/n' from ctx$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = 'OK', 'G2 editor creates unverified notice');
select t.expect(t.count_as('select 1 from public.notices', 'anon') = 0, 'G3 unverified notice invisible to anon');
select t.expect(t.try($q$update public.notices set status = 'open_for_comment' where id = 'e0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = '42501', 'G4 editor cannot verify/publish notice');
select t.expect(t.try($q$update public.notices set status = 'open_for_comment', comment_deadline = date '2030-01-01'
        where id = 'e0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000004') = 'OK', 'G5 publisher verifies notice');
select t.expect(t.count_as('select 1 from public.notices', 'anon') = 1
   and (select verified_by from public.notices) = 'a0000000-0000-0000-0000-000000000004', 'G6 verified notice visible, stamped');
select t.expect(t.try($q$update public.notices set comment_deadline = date '2031-01-01' where id = 'e0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = 'OK', 'G7a editor may edit a notice deadline');
-- (separate statement: a subquery in the same statement would read the pre-update snapshot)
select t.expect((select status from public.notices) = 'unverified'
   and (select verified_at from public.notices) is null
   and t.count_as('select 1 from public.notices', 'anon') = 0,
        'G7b editing a verified deadline voids verification and hides notice');

select t.expect(t.try($q$insert into public.service_directory(id, municipality_id, category, name, official_url)
        select 'f0000000-0000-0000-0000-000000000001', jhb, 'test', 'TEST FIXTURE service', 'https://example.invalid/s' from ctx$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = 'OK', 'G8 editor creates unverified service');
select t.expect(t.count_as('select 1 from public.service_directory', 'anon') = 0, 'G9 unverified service invisible');
select t.expect(t.try($q$update public.service_directory set verification_status = 'verified'
        where id = 'f0000000-0000-0000-0000-000000000001'$q$, 'authenticated', 'a0000000-0000-0000-0000-000000000002') = '42501',
        'G10 editor cannot verify service');
select t.expect(t.try($q$update public.service_directory set verification_status = 'verified'
        where id = 'f0000000-0000-0000-0000-000000000001'$q$, 'authenticated', 'a0000000-0000-0000-0000-000000000004') = 'OK', 'G11a publisher verifies service');
select t.expect(t.count_as('select 1 from public.service_directory', 'anon') = 1, 'G11b verified service visible to anon');
select t.expect(t.try($q$update public.service_directory set phone = '000' where id = 'f0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000002') = 'OK', 'G12a editor edits contact detail');
select t.expect(t.count_as('select 1 from public.service_directory', 'anon') = 0
            and (select verification_status from public.service_directory) = 'needs_recheck', 'G12b changed contact detail needs re-verification');

select t.expect(t.try($q$insert into public.translations(id, version_id, language_code, translated_text, translation_status)
        values ('99000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'zu', 'TEST FIXTURE', 'approved')$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000005') = '42501', 'G13 translator cannot insert pre-approved translation');
select t.expect(t.try($q$insert into public.translations(id, version_id, language_code, translated_text)
        values ('99000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'zu', 'TEST FIXTURE')$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000005') = 'OK', 'G14 translator creates machine_draft');
select t.expect(t.count_as('select 1 from public.translations', 'anon') = 0, 'G15 machine drafts invisible to anon');
select t.expect(t.try($q$update public.translations set translation_status = 'approved', source_version_checksum = repeat('ab', 32)
        where id = '99000000-0000-0000-0000-000000000001'$q$, 'authenticated', 'a0000000-0000-0000-0000-000000000005') = '42501',
        'G16 translator cannot self-approve');
select t.expect(t.try($q$update public.translations set translation_status = 'approved', source_version_checksum = repeat('ab', 32)
        where id = '99000000-0000-0000-0000-000000000001'$q$, 'authenticated', 'a0000000-0000-0000-0000-000000000003') = 'OK', 'G17a reviewer approves translation');
select t.expect(t.count_as('select 1 from public.translations', 'anon') = 1
            and (select reviewer_id from public.translations) = 'a0000000-0000-0000-0000-000000000003',
                'G17b anon sees approved translation; reviewer stamped');
select t.expect(t.try($q$insert into public.translations(version_id, language_code, translated_text, translation_type)
        values ('c0000000-0000-0000-0000-000000000001', 'st', 'x', 'official_text')$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000005') = '42501', 'G18 translator cannot create official_text');

-- ===========================================================================
-- H. Audit log
-- ===========================================================================
select t.expect((select count(*) from public.audit_logs where entity_table = 'legal_versions'
                 and details -> 'workflow_status' ->> 'new' = 'published') >= 1,
                'H1 publication of a version is audited with old/new workflow_status');
select t.expect(exists (select 1 from public.audit_logs where entity_table = 'legal_versions'
                 and details -> 'workflow_status' ->> 'new' = 'published'
                 and actor_user_id = 'a0000000-0000-0000-0000-000000000004'),
                'H2 audit row records the acting publisher');
select t.expect((select count(*) from public.audit_logs where entity_table = 'user_roles' and action = 'INSERT') >= 5,
                'H3 role grants are audited');
select t.expect((select count(distinct entity_table) from public.audit_logs) >= 7, 'H4 multiple tables audited');
select t.expect((select count(*) from public.audit_logs where entity_table = 'legal_chunks') = 0,
                'H5 chunks intentionally not row-audited');
do $$ begin
  begin update public.audit_logs set action = 'x'; raise exception 'TEST FAILED: audit updated';
  exception when sqlstate '42501' then perform t.expect(true, 'H6 audit_logs UPDATE blocked'); end;
  begin delete from public.audit_logs; raise exception 'TEST FAILED: audit deleted';
  exception when sqlstate '42501' then perform t.expect(true, 'H7 audit_logs DELETE blocked'); end;
  begin truncate public.audit_logs; raise exception 'TEST FAILED: audit truncated';
  exception when sqlstate '42501' then perform t.expect(true, 'H8 audit_logs TRUNCATE blocked'); end;
end $$;
select t.expect(t.count_as('select 1 from public.audit_logs', 'authenticated', 'a0000000-0000-0000-0000-000000000001') > 0,
                'H9 admin can read audit logs');
select t.expect(t.try('insert into public.audit_logs(action, entity_table) values (''forged'', ''x'')', 'authenticated',
                      'a0000000-0000-0000-0000-000000000001') = '42501', 'H10 even admin cannot forge audit rows via API');

-- ===========================================================================
-- I. Roles
-- ===========================================================================
select t.expect(t.try($q$update public.user_roles set role = 'content_editor' where user_id = 'a0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000001') = '23514', 'I1 last admin cannot be demoted');
select t.expect(t.try($q$delete from public.user_roles where user_id = 'a0000000-0000-0000-0000-000000000001'$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000001') = '23514', 'I2 last admin cannot be deleted');
select t.expect(t.try($q$insert into public.user_roles(user_id, role) values ('a0000000-0000-0000-0000-000000000006', 'translator')$q$,
        'authenticated', 'a0000000-0000-0000-0000-000000000001') = 'OK', 'I3 admin can grant roles');

-- ===========================================================================
-- J. Idempotent reference data (re-run must not duplicate nor change rollout state)
-- ===========================================================================
update public.languages set ui_translation_status = 'human_reviewed' where code = 'zu';
\i supabase/migrations/0004_reference_data.sql
select t.expect((select count(*) from public.languages) = 5 and (select count(*) from public.categories) = 10,
                'J1 reference data re-run creates no duplicates');
select t.expect((select ui_translation_status from public.languages where code = 'zu') = 'human_reviewed',
                'J2 re-run does not overwrite reviewed translation status');
select t.expect((select count(*) from public.municipalities where rollout_status = 'live') = 1,
                'J3 re-run does not promote any metro');

-- ===========================================================================
-- K. Storage buckets (shim has storage schema)
-- ===========================================================================
select t.expect((select count(*) from storage.buckets where id in ('legal-source-private', 'legal-derived-private') and not public) = 2,
                'K1 both legal buckets exist and are private');
select t.expect(t.try('select * from storage.objects', 'anon') = '42501' or t.count_as('select 1 from storage.objects', 'anon') = 0,
                'K2 anon cannot read private bucket objects');

\echo ALL DATABASE TESTS PASSED
