# Milestone C report: library and search

Independent civic education platform. Not an official municipal product. Not legal advice.
No legislation or legal content was written or added. The only document text in the code base is
`src/data/sampleLibrary.ts` (fictional, labelled "SAMPLE FIXTURE — not real law", `example.invalid` URLs, fixture mode only).

## What was built

**Database (`supabase/migrations/0005_library_search.sql`)**
- F-23: internal columns hidden from API roles (column-level grants) on instruments, versions, sources, clauses, translations, notices.
- `legal_clauses.search_vector` (generated, GIN) and `public.search_library(...)` with current/draft/historical/unverified/all scopes.

**Frontend**
- Data layer: `src/data/{supabaseLibrary,fixtureLibrary,sampleLibrary,repositories}.ts`, `src/lib/useLoad.ts`.
- Search: `LibrarySearch`, `SearchResultCard`, `Highlight`, `LibraryHighlights` (home), pages `/bylaws`, `/categories/:slug`.
- Document page `DocumentPage` at `/bylaws/:slug`: status, not-current-law notices, version history, provenance panel
  (sources, https-only links, Gazette fields, dates, SHA-256, "Not recorded" for gaps), clause table of contents, clause anchors.
- ~95 new English interface strings. `PublishedList` removed. Home list now shows current-law documents only.

## Files created / changed

Created: `supabase/migrations/0005_library_search.sql`, `supabase/tests/02_library_search.test.sql`, `src/data/{supabaseLibrary,fixtureLibrary,sampleLibrary}.ts`,
`src/lib/useLoad.ts`, `src/features/library/{types,currentLaw,Highlight,SearchResultCard,LibrarySearch,LibraryHighlights,DocumentPage}.ts(x)`,
`src/features/library/{currentLaw.test.ts,library.test.tsx}`, `docs/MILESTONE_C_REPORT.md`.
Changed: `src/data/repositories.ts`, `src/lib/supabase/database.types.ts`, `src/components/AppLink.tsx` (hash), `src/i18n/messages.ts`,
`src/pages/{HomePage,LibraryPages}.tsx`, `src/test/renderApp.tsx`, `src/app.test.tsx`, `supabase/tests/run.sh`, `README.md`, `docs/MIGRATION_REVIEW.md`.
Deleted: `src/features/library/PublishedList.tsx`.

## Tests executed

| Check | Result |
|---|---|
| `npm run format:check`, `lint` (0 warnings), `typecheck`, `build` | pass |
| `npm test` | **106 tests pass** (63 earlier + 43 new: current-law rules, highlight escaping, search parameters, scope grouping, pagination, empty/error states, document provenance/versions/warnings, https-only links, coming-soon makes no calls, axe on results and document pages) |
| `supabase/tests/run.sh` (PostgreSQL 16 + pgvector, shim harness) | **163 assertions pass** (131 + 32 new) |
| Mutations | Removing the published filters in `search_library` fails DB test S17. Defaulting the UI scope to `all` fails 2 UI tests. Both restored and re-run green. |
| Browser (Playwright, fixture mode) | search results, superseded document and mobile document pages rendered with 0 console errors; screenshots inspected |

## Unresolved issues and limits (please read)

1. **Nothing has run against a real Supabase project.** The DB tests use a role/auth shim. Verify 0001–0005 and the RPC (including PostgREST column grants) on a disposable project.
2. **No real documents exist.** Search and the document page are verified only against fixtures and test SQL rows. Milestone D (ingestion/review) is what creates real content.
3. **Search is English-only over the original text.** No translations are searched or shown. Stemming is English; mixed-language queries are not handled.
4. **Whole-version clause fetch is capped at 5,000** (the UI warns when reached). Large instruments will need paging/virtualisation.
5. **Hidden internal columns.** Reviewers need staff-only security-definer functions to read `reviewer_notes` etc. (Milestone D).
6. **No rate limiting** beyond Supabase API limits and the 4 s statement timeout.
7. **Client `isCurrentLawVersion` mirrors the DB view** (used only to choose which warning to show). Search results use the database-computed flag. The two could drift if the view changes; a test pins the rules but not the view itself.
8. **Fixture search is substring-based**, not Postgres full-text; only the DB tests verify real ranking/stemming.
9. **Hash scrolling** relies on the browser; not tested in a real browser with a long document.
10. Carried over from A+B: zu/st/tn/af strings are unreviewed machine drafts; Johannesburg is seeded `live` with zero documents (suggest `verification`); bundle >500 kB; CSP untested; Supabase types hand-written; decisions pending on four-eyes approval, embedding dimension, `notices.draft`, and BRD roles.

## Next

Stopping here for your review. Milestone D (admin ingestion and review workflow) is not started.
