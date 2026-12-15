# Know Your City

A multilingual civic education platform for understanding municipal bylaws, rights, responsibilities and municipal services.

## Johannesburg pilot

- National directory: all eight South African metropolitan municipalities
- Initial operational pilot: City of Johannesburg Metropolitan Municipality
- Initial interface languages: English, isiZulu, Sesotho, Setswana and Afrikaans
- Product posture: public legal information and civic education, not legal representation or legal advice
- Architecture: React + TypeScript + Vite, Supabase/PostgreSQL, pgvector, server-side AI retrieval

## Documentation

- `docs/PRODUCT_REQUIREMENTS.md` — product scope, personas, requirements and acceptance criteria
- `docs/SYSTEM_ARCHITECTURE.md` — system boundaries, data flows, security and deployment
- `docs/DATABASE_SCHEMA.md` — data model and relationships
- `docs/SOURCE_REGISTER.md` — source register and ingestion rules
- `docs/eight_metro_seed.csv` — eight-metro directory seed
- `docs/CLAUDE_CODE_BRIEF.md` — implementation instructions for Claude Code
- `supabase/migrations/0001_initial_schema.sql` — initial PostgreSQL schema

## Local setup

Requirements: Node.js 22+, npm 10+. For database tests: PostgreSQL 16 server binaries with `pgvector`
(on Debian/Ubuntu: `apt install postgresql-16 postgresql-16-pgvector`). Supabase CLI/Docker are only needed to run the full local Supabase stack.

```bash
npm install
cp .env.example .env.local      # then edit; never commit it
npm run dev
```

**Run the UI with no database (development only):** set `VITE_DATA_SOURCE=fixtures` in `.env.local`. A red banner shows
that directory metadata is bundled. This mode is rejected by production builds.

**Run against Supabase:**

1. Create a Supabase project (a separate one per environment). Enable nothing manually: the migration creates the `vector` extension.
2. Put the project URL and the **anon/publishable** key in `.env.local` as `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.
   The app refuses to start if it sees a service-role/secret key or any secret-looking `VITE_*` variable.
3. Apply the migrations **in order** to a *development* project: `supabase db push` (after `supabase link`), or run
   `supabase/migrations/0001…0004` in the SQL editor. Review `docs/MIGRATION_REVIEW.md` first.
4. Create the first admin (the service role/SQL editor only; there is deliberately no API path):
   `insert into public.user_roles (user_id, role) values ('<auth user uuid>', 'admin');`
5. Never use production data as a development fixture.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `preview` | Vite dev server / typecheck + production build / preview |
| `npm run lint` | ESLint (typescript-eslint, react-hooks, jsx-a11y) |
| `npm run typecheck` | `tsc --noEmit` (strict) |
| `npm test` | Vitest + React Testing Library + axe accessibility checks |
| `npm run db:test` | Builds a throwaway PostgreSQL DB, applies all migrations, runs the SQL test suite (RLS, workflow, immutability, audit, seed) |
| `npm run check` | format check + lint + typecheck + tests + build |

`db:test` uses `supabase/tests/00_supabase_shim.sql`, which emulates Supabase roles/`auth`/`storage` on plain PostgreSQL. It is a
test harness only (never apply it to Supabase). It does **not** replace testing against a disposable real Supabase project before production.

## Project layout

```
src/            React app (components/, pages/, features/, data/ repositories, i18n/, lib/supabase)
supabase/       migrations/ (0001–0005), tests/ (SQL tests + harness)
docs/           product, architecture, schema, source register, MIGRATION_REVIEW.md, MILESTONE_AB_REPORT.md, MILESTONE_C_REPORT.md
```

## Testing, CI and deployment
- `npm run check` (format, lint, typecheck, unit/server tests, build, ingestion tests), `npm run db:test` (PostgreSQL + pgvector),
  `npm run e2e` (Playwright journeys and axe accessibility checks in fixture mode; first run: `npx playwright install chromium`).
- CI: `.github/workflows/ci.yml`. Deployment steps and the pre-launch checklist: `docs/DEPLOYMENT.md`.
- Status of milestones D to G, with what is verified and what is not: `docs/MILESTONE_DEF_REPORT.md`.

## Preview build (sample data)
`VITE_DATA_SOURCE=fixtures VITE_ROUTER=memory npx vite build --mode development --base ./` produces a self-contained demo using the
labelled sample documents and an in-memory router (for sandboxed hosts). Production builds still reject fixture mode.

## Library and search (Milestone C)

- `/bylaws` and `/categories/:slug` search one municipality's published, reviewed text. State is in the address:
  `q`, `status` (`current` default, `draft`, `historical`, `unverified`, `all`), `category`, `page`.
- `/bylaws/:slug?v=<versionId>#clause-<id>` shows a document with status, provenance, version history and clauses.
- With `VITE_DATA_SOURCE=fixtures` (dev/test only) the library contains clearly labelled **SAMPLE FIXTURE — not real law**
  documents so the interface can be exercised. They are not legal content and never appear with a real database.
- Apply `0005_library_search.sql` after 0004. API roles can no longer `SELECT *` from the document tables (internal columns are hidden).

## Security notes

- Browser code holds only the public anon key; all protection is Row Level Security + triggers + constraints in the database.
- Security headers/CSP for static hosting are in `public/_headers` (Netlify/Cloudflare format). On Vercel replicate them in `vercel.json`.
  The CSP allows `*.supabase.co`; tighten to your project host before production.
- Entitlement/plan features (BRD) must never gate core public legal content (BRD RULE-09, BR-015).

The initial release must list all eight metros, but only Johannesburg is live for legal answers. Never fall back to Johannesburg law for another metro. Do not publish AI-generated legal answers until source documents pass the verification workflow.

## Public demo on GitHub Pages

`https://masukundani-png.github.io/KYCity/` is a **sample-data demonstration** (fictional documents, banner on every page). It is built by `.github/workflows/pages-demo.yml` on every push to `main` (and manually) via `npm run build:pages`, which uses the development fixtures, base `/KYCity/`, no Supabase credentials, and a `404.html` SPA fallback. The assistant and admin console are disabled in the demo (they need `server.ts` and Postgres, which Pages cannot run). One-time setup: Settings > Pages > Source: "GitHub Actions". Local check: `npm run e2e:pages`.
