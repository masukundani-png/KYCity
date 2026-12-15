# Milestones D, E, F, G: status report

Independent civic education platform. Not an official municipal product. Not legal advice. No legal content was written for
this report or the code it describes.

How to read this: **Verified** means exercised by an automated check I ran. **Reviewed** means I read it and found no
problem but did not test it in depth. **Not done** means not built or not run.

## D. Admin ingestion and review
Built: staff sign-in and role gate, instrument/version/source/clause/translation screens, review queue, audit view
(`src/pages/AdminPages.tsx`, `src/features/admin/`, `src/data/supabaseAdmin.ts`), clause segmenter, staff-only RPCs
(`0006`), Python ingestion helper (`ingestion/`).
- **Verified:** workflow rules and role gates in the database (suites 01 and 03: 188 assertions), staff RPCs (S1-S14), admin
  gate and workflow in UI tests, ingestion helper (12 unit tests: https-only redirects, non-public host rejection, PDF header
  check, clause numbering and page references, never auto-verified).
- **Reviewed only:** the 1,838-line `AdminPages.tsx` (writes go through database RLS and triggers, which are tested).
- **Not done:** real PDF text extraction (the helper takes page text as input; `pypdf` is not wired in), an upload screen
  that stores files in the private buckets, four-eyes approval (verifier must differ from approver), admin journeys in a real
  browser with a signed-in staff user.

## E. Retrieval and civic assistant
Built: `match_verified_chunks` (0006, fixed in 0007), grounded answer engine with citation validation, `/api/ask` server.
- **Verified:** retrieval returns only reviewed, current-law, primary-sourced, same-municipality chunks and never embeddings
  (M1-M11); fabricated citation ids are dropped and the assistant abstains; prompt-injection phrases abstain without a model
  call; production ignores browser-supplied evidence; non-live municipalities are refused; provider errors are not leaked
  (`server.test.ts`, `assistant.test.ts`). The Ask page stays closed when no real verified documents exist (UI and e2e).
- **Not done:** a call to the real Gemini API (no key available here; the model name `gemini-4-hydrogen` is unverified);
  vector/embedding retrieval (retrieval is full-text only; embeddings and the vector dimension decision are still open);
  the 50-question human review and adversarial question set required before launch; answers in languages other than English
  are model output and are labelled as such, not reviewed translations.

## F. Notices and services
Built: notices page (a deadline shows only when explicitly verified), services directory (official services separated from
third-party/community resources), `is_third_party` column.
- **Verified:** deadline rule and official/third-party separation (UI tests), coming-soon metros load nothing, axe on both pages.
- **Reviewed only:** admin screens for notices and services; the `notices.status` versus draft-proposal question from
  `docs/MIGRATION_REVIEW.md` is still open.

## G. Testing, accessibility, deployment
- **Added:** Playwright suite (`e2e/`, `npm run e2e`): 42 tests on desktop and mobile Chrome in fixture mode: public journeys,
  keyboard skip link, drafts and historical text kept out of the default view, coming-soon and unknown metros, language
  switch, admin gate, plus axe-core (WCAG 2.0/2.1 A and AA) and horizontal-scroll checks on 11 pages.
- **Bugs found and fixed by it:** the checksum on the document page overflowed small screens (104 px sideways scroll);
  the route announcer moved focus on first load in development (skip link not first).
- **Added:** GitHub Actions workflow `.github/workflows/ci.yml` (app checks, database tests, browser tests) and
  `docs/DEPLOYMENT.md`. **The workflow has not run on GitHub**; the first push will show whether the runner setup is right.
- **Also fixed:** `tsconfig.json` did not include `server.ts`, the server tests or the e2e files, so they were not typechecked.
- **Not done:** a manual screen-reader pass (axe finds only a subset of problems), colour-contrast checks in dark or forced
  colour modes, CSP tested on a deployed site, load testing, real-device testing.

## Cross-cutting limits
1. Nothing has run against a real Supabase project or a real Gemini key.
2. There are no real verified documents. Release gates (10 documents, 50 reviewed questions, reviewed translations,
   security review) are content and people tasks that code cannot satisfy.
3. isiZulu, Sesotho, Setswana and Afrikaans interface strings are machine drafts awaiting human review.
4. Decisions still open: four-eyes approval, embedding model and dimension, `notices` draft semantics, BRD roles
   (municipal partner, business user, institutional admin), and Johannesburg's seed status.
