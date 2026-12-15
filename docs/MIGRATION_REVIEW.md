# Migration review — `0001_initial_schema.sql` and `0002_eight_metro_rollout.sql`

Reviewed before applying (Milestone B). Every finding marked **verified** was reproduced against a real
PostgreSQL 16 + pgvector database with a Supabase-equivalent role/auth shim; the rest are design
findings from reading the SQL. Fixes live in `0003_security_and_schema_hardening.sql` (the pack's `0001`/`0002`
are left untouched so history is auditable). `0003` comments cite these IDs. `supabase/tests/01_rls_and_workflow.test.sql`
turns each fix into an assertion.

## Findings fixed in 0003

| ID | Severity | Finding | Evidence | Fix |
|---|---|---|---|---|
| F-01 | **High** (contradicts spec) | RLS `municipalities` policy `is_enabled = true` hides 7 of 8 metros from anonymous users, contradicting "all eight must appear in the selector". | **Verified**: anon saw 1 row. | Directory is public metadata (`using (true)`); legal-content gating moves to `version_is_public()`. |
| F-02 | **High** | `has_role()` was revoked from `PUBLIC` only; Supabase grants EXECUTE to `anon` explicitly, so anon could still call it. | **Verified**: `has_function_privilege('anon', …)` = true. | `revoke … from anon`; same for `has_any_role`; default privileges tightened. |
| F-03 | **Critical** | Any `content_editor` could publish: UPDATE/INSERT policies let editors write `workflow_status='published'` and `legal_status='in_force'` directly via the API, bypassing review. No transition rules existed. | **Verified**: draft self-published to `in_force` in one UPDATE. | `enforce_publication_workflow` trigger: role per transition, legal_status only by `legal_reviewer`, approval only from clause/translation review, publish only from `approved` by `publisher`; verifier/approver stamped from `auth.uid()` (not client-writable); sending a record back voids sign-off. |
| F-04 | **High** | Content visibility did not consider the metro's rollout state. A published row in a `coming_soon` metro would be public — contrary to "never enable a metro merely because its row exists". | Design (RLS read). Tested: fixture published in Tshwane is invisible. | `version_is_public()` requires municipality `is_enabled` AND `rollout_status='live'`; instruments policy likewise. |
| F-05 | **High** (XSS vector) | `source_url`, `official_url`, `official_website_url` accepted any string. | **Verified**: `javascript:alert(1)` stored. | `https://` CHECK constraints on all four URL columns; UI also refuses non-https links. |
| F-06 | High | Nothing required verification evidence before `approved`/`published`; `verified_by`/`approved_by` could be NULL. | Design. | CHECK constraints + approval gate: ≥1 primary-authority source, ≥1 clause, every clause `reviewed`, SHA-256 present (format-checked). |
| F-07 | High | A version could be published `in_force` with no commencement/effective date, contradicting the architecture rule "unknown date ⇒ do not assert in force". | Design. | CHECK: published + in_force requires `commencement_date` or `effective_from`. New `current_law_versions` view adds `is_current_candidate`, effective-date window and live-metro tests. |
| F-08 | Medium | Translations marked reviewed/approved without reviewer/date/source checksum; notices public without verification; deadlines/contacts editable while staying "verified". | Design. | CHECKs + triggers: stamps from `auth.uid()`, translators cannot self-approve or create `official_text`, editing text/deadline/contacts voids verification. |
| F-09 | Medium (brief gap) | Brief requires "five pilot language records"; no languages table existed. | Design. | `languages` table with truthful `ui_translation_status`; FKs from chunks/translations; seeded in `0004`. |
| F-10 | **High** | A chunk/translation/child clause could reference a clause of a *different version* (and therefore be cited for the wrong law). | Design; tested. | Composite FKs `(clause_id, version_id)`. |
| F-11 | **High** | A notice could link an instrument/version of a *different municipality*. | Design; tested. | Composite FKs; plus municipality id on every legal record (BRD §10 / BR-003): versions, sources, clauses, chunks, translations, with composite FKs to their parent. |
| F-12 | Medium | Public policies allowed only `in_force` + `published`, so superseded/repealed history and labelled drafts (PRD §6.2, BRD RULE-05) could never be shown. | Design. | Public sees *published* records in any legal status (UI labels them); **current-law eligibility is a separate, stricter view**. Clause policy also requires `review_status='reviewed'`. |
| F-13 | Medium | Multiple `is_current_candidate` versions per instrument allowed. | Design; tested. | Partial unique index. |
| F-14 | Medium | `search_vector` used the English configuration for all languages (isiZulu/Sesotho/Setswana/Afrikaans text would be mis-stemmed). | Design; tested. | `english` for `en`, `simple` otherwise. No core PG config exists for these languages (see open issues). |
| F-15 | Low | `ivfflat` index built on an empty table: server warned "low recall". | **Verified**: NOTICE on apply. | Replaced with HNSW. |
| F-16 | Low | No indexes on FKs / title search. | Design. | FK, municipality and trigram title indexes. |
| F-17 | **High** | Docs say versions are immutable, but `for all` policies let editors DELETE versions (cascading to clauses/chunks) and edit approved text. | **Verified**: editor deleted a version. | No DELETE privilege for API roles on content tables; `guard_locked_version*` triggers make approved/published versions, their sources, clauses and chunks immutable — for every role including service_role. |
| F-18 | **High** | `audit_logs` has no writer: the schema says "triggers" but none exist, so BRD BR-014/FR-014/NFR-008 were unmet. | **Verified**: 0 rows after activity. | `audit_row_change` triggers on 11 tables (actor, old/new of status columns, changed columns); `audit_logs` append-only (UPDATE/DELETE/TRUNCATE blocked); not forgeable via API. |
| F-19 | Low | `updated_at` never maintained. | Design. | `set_updated_at` triggers. |
| F-20 | Medium | Supabase default grants give `anon`/`authenticated` ALL on new tables; RLS was the only barrier. | Design. | Revoked; explicit minimal grants; default privileges tightened; embeddings/tsvector not selectable via the API. |
| F-21 | Medium (brief gap) | Private buckets `legal-source-private` / `legal-derived-private` not created; no storage policies. | Design. | Buckets (private, size and MIME limited) + staff-only read/insert policies, no update/delete. |
| F-22 | Low | Last admin could be deleted/demoted (lock-out). | Tested. | `guard_last_admin` trigger. |
| F-23 | High (privacy of internal data) | Row-level policies hide unpublished rows but not internal *columns*: `reviewer_notes`, `jurisdiction_notes`, `verified_by`, `approved_by`, `rights_notes`, `verification_notes`, `source_file_path`, translation `reviewer_id` and notice `verified_by` were readable by anon on published rows. Found while building the library UI (migration 0005). | Tested (suite 02, P1–P5). | `REVOKE SELECT` on those tables, then column-level grants without the internal columns. `SELECT *` on them now fails for API roles by design; clients name columns. Staff read internal fields only through security-definer functions (Milestone D). |

## Observations not changed (decisions for you)

1. **CSV spelling**: `docs/eight_metro_seed.csv` had "Kwazulu-Natal"; SQL uses "KwaZulu-Natal". CSV corrected.
2. **Seed data lives in a migration (`0002`)**. Fine for directory metadata that production needs; reference data is
   idempotent. Don't put anything else there.
3. **Johannesburg is seeded `live` with zero documents.** This matches the pack but the BRD/PRD say content is "live after
   document-level verification". The UI therefore says "Pilot — no documents published yet" and never implies content. Consider
   seeding Johannesburg as `verification` and promoting it when release gate 1 (≥10 verified documents) is met.
4. **Embedding dimension 1536** is an unconfirmed default. Changing it later means re-embedding and rebuilding the index.
   Decide the embedding provider before ingesting.
5. **Extensions are installed in `public`** (`vector`, `pg_trgm`, `pgcrypto`). Supabase's linter prefers an `extensions`
   schema. Left as in the pack to avoid breaking type references; revisit before production.
6. **`notices.status` conflates editorial state and content type** (`draft` is hidden as an editorial draft, yet PRD §6.6 wants
   *draft proposals* displayed). Currently draft proposals should use `notice_type` with a published status; confirm the intent.
7. **Four-eyes** (verifier ≠ approver) is not enforced — it would block a one-person pilot. Recommended before public launch.
8. **service_role bypasses RLS and role checks** (by design, trusted server code). It cannot bypass immutability, constraints or
   audit. Edge Functions/ingestion using it must perform their own authorisation and should set the acting user so audits are attributed.
9. **No admin bootstrap**: the first `admin` must be inserted with the service role or SQL editor (documented in README).
10. **Language policy**: `translation_type='official_text'` is restricted to legal reviewers, but "documentary evidence" of an
    official translation has no column to hold it. Add an evidence URL field when translations are built.
11. **BRD gaps in the role model** (schema enum has the six PRD roles): BRD §10 also names *business users, institutional
    administrators and municipal partners*. Not added — see `docs/MILESTONE_AB_REPORT.md`.

## Milestone C additions (migration 0005)

- `search_library()` is SECURITY INVOKER with `search_path=''`, a 4 s statement timeout, and its own explicit
  published/live-municipality filters (so a staff session cannot see drafts through the public search). Only `reviewed`
  clauses are searched. Query text is capped at 200 chars, LIKE wildcards are escaped, `websearch_to_tsquery` never raises on
  user input, limit is clamped to 1–50.
- The displayed version per instrument is chosen within the requested scope, preferring current law, so superseded text is
  never presented as current.
- Snippet markers `⟦ ⟧` are plain characters; the UI renders them as `<mark>` via React text nodes, never as HTML.
- Search is English-only (`english` tsvector over heading/body/number of the original text). Translations are not searched.

## Migrations 0006–0007 review (staff RPCs and verified retrieval)

| ID | Severity | Finding | Status |
|----|----------|---------|--------|
| F-24 | High (feature broken) | `match_verified_chunks` (0006) was SECURITY INVOKER but API roles have no SELECT on `legal_chunks.search_vector` (F-23/B9), so retrieval failed for every public caller with "permission denied". Found by `03_staff_and_retrieval.test.sql`. | Fixed in 0007: SECURITY DEFINER with explicit published/live/current-law filters. Column grants unchanged. |
| F-25 | High (grounding) | The same function LEFT JOINed clauses, so chunks of pending or rejected clauses could ground answers. | Fixed in 0007: a chunk tied to a clause needs `review_status = 'reviewed'`; also requires published instrument and version, English chunks only. Tested (M3). |
| F-26 | Medium | No database tests existed for the `staff_*` RPCs. | Added S1–S14 (anon and no-role users refused, editors/reviewers/publishers allowed, audit log admin-only, limit clamp). |
