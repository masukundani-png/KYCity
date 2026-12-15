# System Architecture
## Know Your City — Johannesburg Pilot
**Version:** 1.0  
**Date:** 14 December 2026

## 1. Architecture overview

Use a modular monolith for the MVP. Avoid microservices until operational scale justifies them.

- Frontend: React, TypeScript, Vite, React Router and Tailwind CSS.
- Backend platform: Supabase.
- Database: PostgreSQL with `pgvector` and full-text search.
- File storage: private Supabase Storage bucket for source files; public access only through controlled application routes or signed URLs where appropriate.
- Server logic: Supabase Edge Functions or a separate trusted server runtime.
- AI: provider-agnostic LLM adapter, called only from server-side code.
- Document ingestion: Python worker/scripts, run manually or in a controlled job initially.
- Hosting: Vercel or comparable static frontend host; Supabase managed backend.
- Source control: GitHub with protected main branch and CI.

## 2. Logical components

### Web client
Responsibilities:
- Render home, category, search, bylaw, assistant, notice and service pages.
- Manage language selection and accessibility preferences.
- Call public read endpoints and authenticated admin endpoints.
- Never contain service-role keys or private AI API keys.

### Supabase database
Stores:
- Municipalities and jurisdiction metadata.
- Legal instruments and immutable document versions.
- Source provenance and verification records.
- Clauses and searchable chunks.
- Reviewed translations and plain-language explanations.
- Categories, notices and service directory entries.
- Assistant sessions/messages only if retention is justified.
- Admin roles and audit events.

### Storage
- `legal-source-private`: original PDFs and source files; private.
- `legal-derived-private`: extracted text and processing artefacts; private.
- Do not expose uploaded documents until reviewed and approved.
- Public downloads should use official source URLs where possible; do not republish copyrighted or restricted material without checking permissions.

### Retrieval and AI service
1. Validate input and rate limit.
2. Resolve municipality and language.
3. Search approved source chunks using keyword and vector retrieval.
4. Filter by jurisdiction, publication status, legal status and effective dates.
5. Rerank and select a small evidence set.
6. Ask the model to answer only from supplied evidence.
7. Validate citation IDs against retrieved chunks.
8. Return answer, caveats, sources, language status and retrieval confidence.
9. If evidence is insufficient or conflicting, abstain and point to official channels.

The model must not independently browse the open web at answer time and treat arbitrary pages as legal authority.

## 3. Retrieval rules

- The municipality selector lists all eight metros. Johannesburg is the only enabled legal-answer jurisdiction at first launch.
- The user must explicitly select a municipality; never assume the applicable jurisdiction from a vague location signal.
- If a selected metro is not onboarded, explain that its verified legal library is not yet available and do not fall back to Johannesburg law.
- Include only `approved` document versions with an appropriate legal status.
- Draft documents are excluded from current-law answers by default.
- Superseded/repealed versions are excluded from current-law answers but available in history.
- If commencement/effective date is unknown, flag the record and do not assert it is currently in force.
- Each retrieved chunk must carry document version ID, clause heading/number, source URL and page/paragraph locator where available.
- Use hybrid retrieval: PostgreSQL full-text search plus pgvector similarity.
- Apply a minimum retrieval threshold and an answerability check.
- Do not fabricate missing citations or use a citation that was not retrieved.

## 4. Data flow

### Document ingestion
Official source → source register → download and checksum → metadata capture → text extraction → human legal review → clause segmentation → embeddings → translation/review → approval → publication.

### User question
Browser → Edge Function → input validation/rate limit → retrieval → LLM → citation validation → response → browser.

### Admin publishing
Admin login → role check → draft document/version → verification checklist → reviewer approval → publish transaction → audit event.

## 5. Security and privacy

- Enable Row Level Security on all exposed tables.
- Deny anonymous writes by default.
- Use least-privilege roles.
- Keep service-role and AI keys in server-side secrets.
- Use signed URLs for private files.
- Validate MIME type, file size and uploaded content.
- Protect ingestion endpoints from unauthorised use.
- Rate-limit public AI endpoints and set per-IP/session quotas.
- Add abuse monitoring and cost limits.
- Do not store sensitive personal information in prompts unless essential.
- Do not use chat content for model training without an explicit, lawful basis and transparent notice.
- Define retention and deletion rules before storing chat histories.
- Maintain admin audit logs.
- Provide a POPIA-aligned privacy notice and assess operator agreements with vendors.

## 6. Roles

- `public`: read published content and ask questions subject to rate limits.
- `content_editor`: create and edit draft records.
- `legal_reviewer`: verify legal metadata, status, clauses and source links.
- `translator`: create/review translations.
- `publisher`: publish approved content.
- `admin`: manage users, configuration and all authorised operations.

A user may hold multiple roles. Role grants must be managed server-side and never accepted from client-supplied metadata alone.

## 7. Environments

- Local: local frontend, Supabase local stack where practical, mock AI adapter.
- Development: separate Supabase project and non-production API keys.
- Production: separate Supabase project, production secrets, backups and monitoring.

Never use production data as a casual development fixture. Never commit `.env` files.

## 8. Observability

Track:
- Request IDs and function errors.
- Search latency and retrieval hit rate.
- Answer abstention rate.
- Citation validation failures.
- AI token/cost consumption.
- Document ingestion failures.
- Admin publish events.

Avoid logging full user prompts by default. If prompt logging is enabled for quality review, redact personal data and disclose retention.

## 9. Deployment

CI should run:
- TypeScript type checking.
- ESLint.
- Unit tests.
- Build.
- SQL migration checks.
- Dependency/security checks.

Production deployment requires:
- Approved migration.
- Environment variable validation.
- RLS policy review.
- Smoke tests for search, document page and assistant.
- Rollback plan.

## 10. Architecture decisions

- Use a modular monolith, not microservices.
- Use Supabase for speed, managed PostgreSQL and auth.
- Use a provider adapter for AI portability.
- Use hybrid search and citations rather than a generic chatbot.
- Store immutable document versions.
- Keep legal review separate from translation review and technical publication.
