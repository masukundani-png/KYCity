# Milestones A and B — report

## Checks executed (all from a clean tree)

| Check | Result |
|---|---|
| `npm run format:check` | pass |
| `npm run lint` (ESLint 9, typescript-eslint, react-hooks, jsx-a11y) | pass, 0 warnings |
| `npm run typecheck` (strict, `noUncheckedIndexedAccess`) | pass |
| `npm test` — 3 files, **63 tests** (config safety, seed/fixture consistency, UI behaviour, 6 axe scans) | pass |
| `npm run build` | pass (bundle 522 kB / 151 kB gzip) |
| `npm run db:test` — **131 assertions** on PostgreSQL 16 + pgvector (fresh DB: shim + migrations 0001–0004) | pass |
| Mutation check: break `isLegalContentLive` → 8 UI tests fail; restored → pass | done |
| Browser check (Playwright/Chromium, fixture mode): desktop, mobile, Tshwane, isiZulu, /ask — 0 console errors | done |

**Not executed:** Playwright journeys (Milestone G); Supabase CLI/Docker local stack; any real Supabase project; deployment.
Nothing has been applied to or deployed against a Supabase project.

## BRD / strategy documents (received mid-task) — effect on this work

- Added a municipality id to every legal record with composite FKs (BRD §10, BR-003, NFR-007).
- Entitlements/business/institutional features deliberately **not** built (BRD Stage 4, strategy §11). Rule recorded: plans
  may never gate core public legal content (RULE-09, BR-015).
- Open schema gaps vs BRD for a later decision: roles for *municipal partner*, *business user*, *institutional admin*; tables for
  premises, requirements, reminders, organisations, entitlements. Reminders must be flagged user-entered vs verified (FR-010, RULE-10).
- The BRD is a draft awaiting stakeholder approval; pricing is explicitly hypothetical and appears nowhere in the app.

## Unresolved issues and risks

1. **Nothing tested on real Supabase.** The SQL harness emulates roles/auth/storage; PostgREST, GoTrue JWT handling and
   Storage policies are untested. Apply to a disposable project and re-run the test SQL there before trusting it.
2. **Translations are machine drafts** I wrote for 4 languages, only ~10 nav strings each. They are labelled as such in the UI and
   DB, but Sesotho/Setswana in particular need a competent speaker's review. Untranslated text falls back to English (marked `lang="en"`).
3. **`/bylaws/:slug` is a deliberate placeholder.** It must be replaced by a full provenance-bearing page (Milestone C) *before* any
   instrument is published, or a published record would link to a "not available" page.
4. **Johannesburg is `live` with no documents.** See MIGRATION_REVIEW observation 3.
5. **Dependencies:** ESLint is pinned to 9.39.5 (flagged "no longer supported" by npm) because `eslint-plugin-jsx-a11y` does not yet
   support ESLint 10; TypeScript resolved to 6.0.3. Revisit when the plugin updates. Bundle exceeds 500 kB warning (route code-splitting later).
6. **Default municipality**: with no `?metro=` the app shows Johannesburg (the pilot landing page, clearly labelled). An unknown slug
   is an error, never a fallback. The assistant (Milestone E) must require an *explicit* selection per the architecture rule.
7. **Accessibility**: automated axe scans pass; no manual screen-reader/keyboard audit or contrast tooling beyond design tokens yet.
8. **CSP / headers** are provided as a static `_headers` file only; untested on a host.
9. Design decisions awaiting you: four-eyes approval, embedding dimension, `notices.draft` semantics, extensions schema.
10. The `languages.ui_translation_status` and `src/i18n/languages.ts` must change together; a test enforces it.
11. The Supabase types file is hand-written (subset). Generate with `supabase gen types` once a project is linked.

## Not started (per your instruction to wait for review)

Milestones C–G: library/search, admin workflow, retrieval service and assistant, notices/services data, Playwright, deployment, Python ingestion.
