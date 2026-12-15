-- Know Your City — initial schema
-- PostgreSQL / Supabase
-- Review vector dimensions against the chosen embedding model before applying.
create extension if not exists pgcrypto;
create extension if not exists vector;
create extension if not exists pg_trgm;

create type public.legal_status as enum
  ('draft', 'in_force', 'repealed', 'superseded', 'unknown');

create type public.workflow_status as enum
  ('discovered', 'ingested', 'metadata_review', 'legal_verification',
   'clause_review', 'translation_review', 'approved', 'published',
   'rejected', 'needs_recheck');

create type public.admin_role as enum
  ('content_editor', 'legal_reviewer', 'translator', 'publisher', 'admin');

create type public.source_type as enum
  ('gazette', 'municipal_document', 'municipal_notice', 'policy',
   'national_legislation', 'provincial_legislation', 'other');

create table public.municipalities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  municipality_type text not null default 'metropolitan',
  province text not null,
  country_code char(2) not null default 'ZA',
  official_website_url text,
  is_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories(id) on delete set null,
  slug text not null unique,
  name text not null,
  description text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.legal_instruments (
  id uuid primary key default gen_random_uuid(),
  municipality_id uuid not null references public.municipalities(id),
  category_id uuid references public.categories(id) on delete set null,
  title text not null,
  slug text not null,
  instrument_type text not null default 'bylaw',
  short_description text,
  legal_status public.legal_status not null default 'unknown',
  workflow_status public.workflow_status not null default 'discovered',
  jurisdiction_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (municipality_id, slug)
);

create table public.legal_versions (
  id uuid primary key default gen_random_uuid(),
  instrument_id uuid not null references public.legal_instruments(id) on delete cascade,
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
  legal_status public.legal_status not null default 'unknown',
  workflow_status public.workflow_status not null default 'discovered',
  is_current_candidate boolean not null default false,
  source_file_path text,
  source_file_sha256 text,
  extracted_text_sha256 text,
  extraction_method text,
  reviewer_notes text,
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  approved_by uuid references auth.users(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (effective_to is null or effective_from is null or effective_to >= effective_from)
);

create index legal_versions_instrument_idx on public.legal_versions(instrument_id);
create index legal_versions_status_idx on public.legal_versions(legal_status, workflow_status);

create table public.legal_sources (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.legal_versions(id) on delete cascade,
  source_type public.source_type not null,
  publisher_name text not null,
  title text not null,
  source_url text not null,
  accessed_at timestamptz,
  source_reference text,
  is_primary_authority boolean not null default false,
  rights_notes text,
  verification_notes text,
  created_at timestamptz not null default now(),
  unique (version_id, source_url)
);

create table public.legal_clauses (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.legal_versions(id) on delete cascade,
  parent_clause_id uuid references public.legal_clauses(id) on delete set null,
  clause_number text,
  heading text,
  body_original text not null,
  page_start integer,
  page_end integer,
  paragraph_locator text,
  sort_order integer not null default 0,
  review_status text not null default 'pending'
    check (review_status in ('pending','reviewed','rejected')),
  created_at timestamptz not null default now()
);

create index legal_clauses_version_idx on public.legal_clauses(version_id);
create index legal_clauses_number_idx on public.legal_clauses(clause_number);

create table public.legal_chunks (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.legal_versions(id) on delete cascade,
  clause_id uuid references public.legal_clauses(id) on delete cascade,
  chunk_index integer not null,
  content text not null,
  language_code text not null default 'en',
  search_vector tsvector generated always as
    (to_tsvector('english', coalesce(content, ''))) stored,
  embedding vector(1536),
  embedding_model text,
  token_count integer,
  created_at timestamptz not null default now(),
  unique (version_id, chunk_index, language_code)
);

create index legal_chunks_search_idx on public.legal_chunks using gin(search_vector);
create index legal_chunks_version_idx on public.legal_chunks(version_id);
create index legal_chunks_embedding_idx on public.legal_chunks
  using ivfflat (embedding vector_cosine_ops) with (lists = 100);

create table public.translations (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.legal_versions(id) on delete cascade,
  clause_id uuid references public.legal_clauses(id) on delete cascade,
  language_code text not null,
  translation_type text not null default 'plain_language'
    check (translation_type in ('official_text','plain_language','summary','glossary')),
  translated_text text not null,
  translation_status text not null default 'machine_draft'
    check (translation_status in ('machine_draft','human_review','reviewed','approved','rejected')),
  translator_name text,
  reviewer_id uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  source_version_checksum text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index translations_lookup_idx on public.translations(version_id, language_code, translation_status);

create table public.notices (
  id uuid primary key default gen_random_uuid(),
  municipality_id uuid not null references public.municipalities(id),
  instrument_id uuid references public.legal_instruments(id) on delete set null,
  version_id uuid references public.legal_versions(id) on delete set null,
  title text not null,
  notice_type text not null,
  summary text,
  source_url text not null,
  published_at date,
  comment_deadline date,
  status text not null default 'unverified'
    check (status in ('draft','open_for_comment','closed','published','unverified','withdrawn')),
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.service_directory (
  id uuid primary key default gen_random_uuid(),
  municipality_id uuid not null references public.municipalities(id),
  category text not null,
  name text not null,
  description text,
  official_url text,
  phone text,
  email text,
  address text,
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','verified','needs_recheck','retired')),
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.admin_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_table text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_logs_created_idx on public.audit_logs(created_at desc);

-- Helper: role check. Use only in trusted RLS policies/functions.
create or replace function public.has_role(required_role public.admin_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = (select auth.uid())
      and (ur.role = required_role or ur.role = 'admin')
  );
$$;

revoke all on function public.has_role(public.admin_role) from public;
grant execute on function public.has_role(public.admin_role) to authenticated;

-- RLS enabled on all exposed tables.
alter table public.municipalities enable row level security;
alter table public.categories enable row level security;
alter table public.legal_instruments enable row level security;
alter table public.legal_versions enable row level security;
alter table public.legal_sources enable row level security;
alter table public.legal_clauses enable row level security;
alter table public.legal_chunks enable row level security;
alter table public.translations enable row level security;
alter table public.notices enable row level security;
alter table public.service_directory enable row level security;
alter table public.user_roles enable row level security;
alter table public.audit_logs enable row level security;

-- Public read policies expose published, approved content only.
create policy "public read enabled municipalities"
on public.municipalities for select to anon, authenticated
using (is_enabled = true);

create policy "public read active categories"
on public.categories for select to anon, authenticated
using (is_active = true);

create policy "public read published instruments"
on public.legal_instruments for select to anon, authenticated
using (workflow_status = 'published' and legal_status = 'in_force');

create policy "public read published versions"
on public.legal_versions for select to anon, authenticated
using (
  workflow_status = 'published'
  and legal_status = 'in_force'
  and exists (
    select 1 from public.legal_instruments li
    where li.id = instrument_id
      and li.workflow_status = 'published'
      and li.legal_status = 'in_force'
  )
);

create policy "public read sources for published versions"
on public.legal_sources for select to anon, authenticated
using (
  exists (
    select 1 from public.legal_versions lv
    join public.legal_instruments li on li.id = lv.instrument_id
    where lv.id = version_id
      and lv.workflow_status = 'published'
      and lv.legal_status = 'in_force'
      and li.workflow_status = 'published'
      and li.legal_status = 'in_force'
  )
);

create policy "public read clauses for published versions"
on public.legal_clauses for select to anon, authenticated
using (
  exists (
    select 1 from public.legal_versions lv
    join public.legal_instruments li on li.id = lv.instrument_id
    where lv.id = version_id
      and lv.workflow_status = 'published'
      and lv.legal_status = 'in_force'
      and li.workflow_status = 'published'
      and li.legal_status = 'in_force'
  )
);

create policy "public read chunks for published versions"
on public.legal_chunks for select to anon, authenticated
using (
  exists (
    select 1 from public.legal_versions lv
    join public.legal_instruments li on li.id = lv.instrument_id
    where lv.id = version_id
      and lv.workflow_status = 'published'
      and lv.legal_status = 'in_force'
      and li.workflow_status = 'published'
      and li.legal_status = 'in_force'
  )
);

create policy "public read approved translations"
on public.translations for select to anon, authenticated
using (
  translation_status = 'approved'
  and exists (
    select 1 from public.legal_versions lv
    join public.legal_instruments li on li.id = lv.instrument_id
    where lv.id = version_id
      and lv.workflow_status = 'published'
      and lv.legal_status = 'in_force'
      and li.workflow_status = 'published'
      and li.legal_status = 'in_force'
  )
);

create policy "public read published notices"
on public.notices for select to anon, authenticated
using (status in ('open_for_comment','closed','published'));

create policy "public read verified services"
on public.service_directory for select to anon, authenticated
using (verification_status = 'verified');

-- Admin reads/writes. Additional business validation belongs in server functions.
create policy "content team read instruments"
on public.legal_instruments for select to authenticated
using (
  public.has_role('content_editor') or public.has_role('legal_reviewer')
  or public.has_role('publisher')
);

create policy "editors insert instruments"
on public.legal_instruments for insert to authenticated
with check (public.has_role('content_editor'));

create policy "editors update instruments"
on public.legal_instruments for update to authenticated
using (public.has_role('content_editor') or public.has_role('legal_reviewer'))
with check (public.has_role('content_editor') or public.has_role('legal_reviewer'));

create policy "legal team manage versions"
on public.legal_versions for all to authenticated
using (public.has_role('content_editor') or public.has_role('legal_reviewer') or public.has_role('publisher'))
with check (public.has_role('content_editor') or public.has_role('legal_reviewer') or public.has_role('publisher'));

create policy "legal team manage sources"
on public.legal_sources for all to authenticated
using (public.has_role('content_editor') or public.has_role('legal_reviewer'))
with check (public.has_role('content_editor') or public.has_role('legal_reviewer'));

create policy "legal team manage clauses"
on public.legal_clauses for all to authenticated
using (public.has_role('content_editor') or public.has_role('legal_reviewer'))
with check (public.has_role('content_editor') or public.has_role('legal_reviewer'));

create policy "legal team manage chunks"
on public.legal_chunks for all to authenticated
using (public.has_role('content_editor') or public.has_role('legal_reviewer'))
with check (public.has_role('content_editor') or public.has_role('legal_reviewer'));

create policy "translation team manage translations"
on public.translations for all to authenticated
using (public.has_role('translator') or public.has_role('legal_reviewer'))
with check (public.has_role('translator') or public.has_role('legal_reviewer'));

create policy "publisher manage notices"
on public.notices for all to authenticated
using (public.has_role('content_editor') or public.has_role('publisher'))
with check (public.has_role('content_editor') or public.has_role('publisher'));

create policy "publisher manage services"
on public.service_directory for all to authenticated
using (public.has_role('content_editor') or public.has_role('publisher'))
with check (public.has_role('content_editor') or public.has_role('publisher'));

create policy "users read own roles"
on public.user_roles for select to authenticated
using (user_id = (select auth.uid()) or public.has_role('admin'));

create policy "admins manage roles"
on public.user_roles for all to authenticated
using (public.has_role('admin'))
with check (public.has_role('admin'));

create policy "admins read audit logs"
on public.audit_logs for select to authenticated
using (public.has_role('admin'));

-- No public insert/update/delete policies are intentionally provided.
-- Audit writes should be performed by trusted server-side functions/triggers.
