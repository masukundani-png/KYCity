# Claude Code Implementation Brief
## Know Your City — Production-ready Johannesburg MVP

You are the lead engineer implementing Know Your City. Treat the repository documentation as the product and architecture contract. Do not silently change product scope or make unsupported legal claims.

## 1. Mission

Build a secure, accessible, multilingual civic education web application for the City of Johannesburg. It must make verified municipal legal information understandable and traceable to official sources.

This is not an official City of Johannesburg application and must not imply municipal endorsement.

## 2. Read first

Before coding, read:
- `README.md`
- `docs/PRODUCT_REQUIREMENTS.md`
- `docs/SYSTEM_ARCHITECTURE.md`
- `docs/DATABASE_SCHEMA.md`
- `docs/SOURCE_REGISTER.md`

Inspect the SQL migration in `supabase/migrations/0001_initial_schema.sql`.

If a requirement conflicts with a technical limitation, document the conflict and propose a safe resolution before implementing a shortcut.

## 3. Stack

- React + TypeScript + Vite
- Tailwind CSS
- React Router
- Supabase JS client
- Supabase PostgreSQL, Auth, Storage and Edge Functions
- PostgreSQL full-text search + pgvector
- Python for controlled PDF extraction and ingestion
- Vitest and React Testing Library
- Playwright for essential browser flows

Use stable, supported package versions. Pin dependencies with a lockfile.

## 4. Required first deliverables

1. Initialise the application and configure linting, formatting, type checks and tests.
2. Create `.env.example` with placeholder variable names only.
3. Implement Supabase client configuration with strict missing-variable handling.
4. Apply and test the initial SQL migration.
5. Create a seed script with all eight metropolitan municipalities, rollout statuses, topic categories and five pilot language records. Set Johannesburg to live and the other seven to coming_soon.
6. Create responsive design system and accessible navigation.
7. Build the public pages listed below.
8. Build the admin content workflow shell with role checks.
9. Add tests and a clear README for local setup/deployment.

Do not create fabricated bylaw content. Seed only municipality/category/language metadata and clearly labelled sample fixtures that cannot be mistaken for real law.

## 5. Public pages

- `/` — home, municipality context, search and category discovery
- `/bylaws` — searchable/browsable library
- `/bylaws/:slug` — instrument overview, status, version history, source and clauses
- `/categories/:slug` — category page
- `/ask` — civic assistant
- `/notices` — official notices and public participation
- `/services` — verified municipal service directory
- `/about` — scope, sources, limitations, privacy and disclaimer

Every page must show the selected municipality. All eight metros must appear in the municipality selector and directory. Johannesburg is the only live legal-content jurisdiction initially. The other seven must show a Coming soon/onboarding state and must never fall back to Johannesburg law.

## 6. Admin pages

- `/admin`
- `/admin/sources`
- `/admin/instruments`
- `/admin/versions`
- `/admin/clauses`
- `/admin/translations`
- `/admin/review-queue`
- `/admin/audit`

Use server-side role checks. UI hiding is not authorisation. A public user must not be able to mutate content by calling Supabase directly.

## 7. AI assistant requirements

Implement an adapter interface so the LLM provider can be changed without rewriting retrieval logic.

The assistant endpoint must:
- Validate and limit request size.
- Apply rate limits.
- Resolve municipality and language.
- Retrieve only approved, published, current-law eligible chunks by default.
- Return source and clause references from retrieved records only.
- Validate that every cited ID belongs to the retrieval result.
- Abstain when evidence is insufficient or contradictory.
- Clearly label machine-generated translations where no reviewed translation exists.
- Never invent legal clauses, fines, deadlines, contacts or procedures.
- Avoid storing full prompts unless the privacy/retention decision is implemented and disclosed.

Create tests for prompt injection, fake citations, requests for made-up penalties, draft bylaws, superseded versions and insufficient evidence.

Do not call an AI provider directly from browser code.

## 8. Content ingestion

Create a Python ingestion package with:
- Source URL and metadata manifest.
- PDF download with timeout, content-type validation and size limit.
- SHA-256 checksum.
- Text extraction with page markers.
- Extraction quality report.
- Clause segmentation that preserves headings and page references.
- Manual review/export step before database publication.

Do not automatically mark extracted documents as legally verified. Do not crawl aggressively or bypass access controls. Respect source terms and copyright.

## 9. UX and visual direction

Use a modern, calm civic-tech visual system:
- Dark navy/charcoal brand foundation.
- White/light content surfaces.
- Restrained green accent.
- Strong typography and readable line lengths.
- Mobile-first layout.
- WCAG 2.2 AA as the accessibility target.
- Clear legal status labels and source panels.
- Language selector available throughout the public application.

Avoid an overly decorative dashboard aesthetic. Clarity and trust are more important than animation.

## 10. Security requirements

- No service-role key in client code.
- No AI provider secret in client code.
- RLS on every exposed table.
- Default deny for writes.
- Role checks in trusted server-side code.
- Private source document bucket.
- Validate uploads and restrict file types/sizes.
- Rate limit AI and search endpoints.
- Add security headers and safe error messages.
- Do not log secrets or unnecessary personal data.

## 11. Definition of done

- `npm run lint`, `npm run typecheck`, `npm test` and `npm run build` pass.
- Critical user journeys have Playwright coverage.
- Supabase migration applies cleanly to a fresh development database.
- Anonymous users can read published content only.
- Anonymous users cannot write or access admin data.
- Admin actions are audited.
- The assistant cannot return an answer without validated evidence citations, or an explicit abstention.
- Five language options are implemented in the UI, with translation availability accurately labelled.
- No unverified legal text is presented as current law.
- Setup and deployment instructions are complete.

## 12. Execution protocol

Work in small, reviewable milestones:
A. Scaffold and design system.
B. Database and RLS.
C. Library and search.
D. Admin ingestion/review workflow.
E. Retrieval service and assistant.
F. Notices/services.
G. Testing, accessibility and deployment.

At the end of each milestone:
- List files created/changed.
- Run relevant checks and report results.
- Record unresolved risks.
- Do not claim deployment or tests succeeded unless actually executed.

Start by inspecting the repository, then implement milestone A and B. Do not fabricate legal documents or build the AI assistant against placeholder legal text.
