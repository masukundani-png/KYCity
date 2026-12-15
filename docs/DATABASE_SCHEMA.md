# Database Schema
## Know Your City — initial data model
**Version:** 1.0

The executable baseline is `supabase/migrations/0001_initial_schema.sql`.

## 1. Design conventions

- UUID primary keys.
- `created_at` and `updated_at` timestamps where applicable.
- Immutable source document versions.
- Explicit municipality foreign keys on legal content.
- Legal status and editorial workflow status are separate concepts.
- All public content is published through approval workflow.
- Original legal text is never replaced by a translation or summary.

## 2. Core entities

| Entity | Purpose |
|---|---|
| municipalities | Jurisdictions such as City of Johannesburg |
| categories | Topic taxonomy |
| legal_instruments | Stable identity of a bylaw or other legal instrument |
| legal_versions | Specific published/draft version and legal status |
| legal_sources | Provenance, Gazette references and source URLs |
| legal_clauses | Extracted sections/clauses |
| legal_chunks | Retrieval chunks with vector embeddings |
| translations | Reviewed translations and plain-language explanations |
| notices | Drafts, public participation and municipal notices |
| service_directory | Verified municipal service channels |
| user_roles | Application-level admin roles |
| audit_logs | Immutable administrative activity record |

## 3. Relationships

- One municipality has many legal instruments.
- One legal instrument has many versions.
- One version has many sources, clauses and chunks.
- One clause can have many chunks.
- A translation belongs to a version and optionally a clause.
- A notice belongs to a municipality and may link to a legal instrument/version.
- Service directory records belong to a municipality.
- Audit records identify the actor and affected record.

## 4. Legal status vs workflow status

`legal_status` describes the legal instrument: `draft`, `in_force`, `repealed`, `superseded`, `unknown`.

`workflow_status` describes the platform review process: `discovered`, `ingested`, `metadata_review`, `legal_verification`, `clause_review`, `translation_review`, `approved`, `published`, `rejected`, `needs_recheck`.

A record is eligible for current-law retrieval only if it is published, approved, and legally verified as in force for the relevant date. The database cannot determine legal validity automatically; the legal reviewer records the determination and supporting evidence.

## 5. Search

- PostgreSQL `tsvector` for keyword search.
- `pgvector` embedding column for semantic retrieval.
- Embedding model and dimensions must be configured consistently.
- Initial SQL uses a 1536-dimensional vector as a configurable implementation default; change it before first migration if the selected embedding provider uses a different dimension.
- Use a hybrid retrieval function in a server-side service, applying jurisdiction/status/date filters before ranking.

## 6. Security

- Enable RLS on all public-schema tables.
- Anonymous users may read only published, approved content.
- Anonymous users cannot write legal content, translations, notices or roles.
- Admin writes should occur through authenticated server-side functions with role checks.
- Do not rely solely on hiding admin UI controls.
- Service-role credentials must never be shipped to the browser.


## 7. Eight-metro rollout

The municipality table must contain all eight metros from initial deployment. `rollout_status` distinguishes directory presence from legal-content readiness:

- `coming_soon`: listed in the directory, no public legal library.
- `researching`: source discovery and inventory underway.
- `verification`: documents undergoing legal verification.
- `live`: approved legal content can be served.
- `paused`: temporarily unavailable.

`is_enabled` remains a technical feature flag; `rollout_status` is the public onboarding state. Only Johannesburg is initially `live`. Do not enable a metro merely because its row exists.
