# Deployment guide

Know Your City is a static React app plus one small Node server (`server.ts`) that hosts the civic assistant
API (`POST /api/ask`) and, in production, serves the built app. Supabase provides the database, auth and storage.
This guide has **not** been exercised against a real Supabase project or host; do the checklist in order on a
disposable project first.

## 1. Supabase project
1. Create a project. Note the URL and the **anon/publishable** key (Project Settings, API).
2. Apply migrations in order: `supabase/migrations/0001` … `0007` (SQL editor or `supabase db push`).
   Never apply `supabase/tests/00_supabase_shim.sql`; it is a test harness that fakes Supabase's own roles.
3. Create the first admin: sign up a user, then insert into `public.user_roles` with the service role or SQL editor
   (`insert into public.user_roles (user_id, role) values ('<uuid>', 'admin');`). There is deliberately no self-service path.
4. Confirm the buckets `legal-source-private` and `legal-derived-private` exist and are private.
5. Run `supabase/tests/*.test.sql` logic against the project if you can (they assume the shim's role names, which match
   Supabase's `anon`, `authenticated`, `service_role`).
6. Decide Johannesburg's `rollout_status`: it is seeded `live` with no documents. Consider `verification` until the
   release gates in `docs/PRODUCT_REQUIREMENTS.md` section 11 are met.

## 2. Configuration (server environment)
| Variable | Where | Notes |
|---|---|---|
| `VITE_SUPABASE_URL` | build + server | https only. |
| `VITE_SUPABASE_ANON_KEY` | build + server | **anon/publishable key only.** The app refuses a service-role or `sb_secret_` key. |
| `GEMINI_API_KEY` | server only | Never prefix with `VITE_`. Without it `/api/ask` answers 503. |
| `GEMINI_MODEL` | server only | Defaults to `gemini-4-hydrogen` (unverified). Set a model you have confirmed exists. |
| `NODE_ENV=production` | server | Required: it disables dev-only behaviour (browser-supplied evidence, Vite middleware). |
| `PORT` | server | Default 3000. |

Do **not** set `VITE_DATA_SOURCE=fixtures` in production; production builds reject it.

## 3. Build and run
```bash
npm ci
npm run check          # format, lint, typecheck, tests, build, ingestion tests
npm run build
NODE_ENV=production npm start   # serves dist/ and /api/ask
```
Put the server behind HTTPS (TLS terminator or platform). `app.set('trust proxy', 1)` assumes exactly one proxy in front;
change it if your topology differs, otherwise rate limiting keys on the wrong address.

## 4. Headers
`public/_headers` (Netlify/Cloudflare format) sets CSP and related headers for static hosting. When using `server.ts`,
the Node server does **not** add them; add them at the proxy or in Express. Tighten the CSP `connect-src` from
`*.supabase.co` to your project host. Test the CSP in a browser against the deployed site (untested so far).

## 5. Rate limiting and abuse
`/api/ask` has an in-memory limiter (20 requests/minute/IP). It resets on restart and is per-process; behind several
instances, use an edge or shared limiter. Supabase API limits apply to `rpc` calls.

## 6. Pre-launch checklist
- [ ] All migrations applied; SQL test suites pass.
- [ ] `npm run check` and `npm run e2e` green in CI.
- [ ] No secret in the client bundle: `grep -r "service_role\|GEMINI" dist/` finds nothing.
- [ ] At least 10 high-priority Johannesburg documents ingested, verified and published by named reviewers.
- [ ] 50 assistant test questions reviewed by a human subject-matter reviewer, including adversarial prompts.
- [ ] Translation samples reviewed by competent speakers (until then the UI labels them machine drafts).
- [ ] Security review of RLS, security-definer functions and the Node server.
- [ ] Backups and point-in-time recovery enabled on the Supabase project.
