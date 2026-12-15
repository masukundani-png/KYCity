// Builds the PUBLIC DEMONSTRATION site for GitHub Pages (https://<user>.github.io/KYCity/).
//
//   npm run build:pages
//
// - Base path /KYCity/ (override with PAGES_BASE_PATH for a fork).
// - Fixture data only: bundled, clearly-labelled sample documents; no Supabase, no backend, no secrets.
// - Admin console and assistant API are switched off (VITE_PUBLIC_DEMO=true).
// - Adds 404.html (a copy of index.html) so deep links and refreshes work on a static host.
// - Verifies the output and fails loudly (with ::error:: annotations for GitHub Actions) if anything is off.
//
// `--mode development` is used only because production builds deliberately REFUSE fixture mode
// (src/lib/supabase/config.ts). That guard is unchanged: this script is the one sanctioned demo path.
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import { SAMPLE_DOCUMENTS } from '../src/data/sampleLibrary.ts';
import { FIXTURE_CATEGORIES } from '../src/features/municipalities/fixtures.ts';

const base = process.env.PAGES_BASE_PATH?.trim() || '/KYCity/';
const outDir = resolve('dist');

function fail(message) {
  console.error(`::error title=Pages build failed::${message}`);
  console.error(`\nERROR: ${message}`);
  process.exit(1);
}

// process.env wins over .env files, so a developer's local .env.local (possibly holding real Supabase
// credentials) can never leak into the public bundle.
Object.assign(process.env, {
  VITE_DATA_SOURCE: 'fixtures',
  VITE_PUBLIC_DEMO: 'true',
  VITE_BASE_PATH: base,
  VITE_SUPABASE_URL: '',
  VITE_SUPABASE_ANON_KEY: '',
  VITE_API_BASE: '',
  VITE_ROUTER: '',
});

rmSync(outDir, { recursive: true, force: true });
try {
  await build({ mode: 'development', logLevel: 'warn' });
} catch (e) {
  fail(`vite build failed: ${e instanceof Error ? e.message : String(e)}`);
}

const indexPath = join(outDir, 'index.html');
if (!existsSync(indexPath)) fail('dist/index.html was not produced');
copyFileSync(indexPath, join(outDir, '404.html'));
// Real index.html files for every known route, so these URLs answer 200 (clean refreshes, link previews).
// Unknown paths still fall back to 404.html, which boots the same app and shows its own "not found" page.
const routes = [
  'bylaws',
  'ask',
  'notices',
  'services',
  'about',
  'admin',
  ...FIXTURE_CATEGORIES.map((c) => `categories/${c.slug}`),
  ...SAMPLE_DOCUMENTS.map((d) => `bylaws/${d.instrument.slug}`),
];
for (const route of routes) {
  mkdirSync(join(outDir, route), { recursive: true });
  copyFileSync(indexPath, join(outDir, route, 'index.html'));
}
// `_headers` is a Netlify/Cloudflare file; GitHub Pages ignores it, so do not ship a file implying headers apply.
rmSync(join(outDir, '_headers'), { force: true });

// ---- verification -------------------------------------------------------------------------------
const html = readFileSync(indexPath, 'utf8');
const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
const bad = refs.filter(
  (r) =>
    !r.startsWith(base) &&
    !r.startsWith('https://') &&
    !r.startsWith('#') &&
    !r.startsWith('data:'),
);
if (bad.length) fail(`index.html has references outside ${base}: ${bad.join(', ')}`);
for (const r of refs.filter((x) => x.startsWith(base))) {
  const file = join(outDir, r.slice(base.length).split('?')[0]);
  if (!existsSync(file)) fail(`index.html references ${r} but ${file} does not exist`);
}
if (!refs.some((r) => r.endsWith('.js'))) fail('index.html references no script');

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}
const SECRET_PATTERNS = [
  /AIza[0-9A-Za-z_-]{30,}/,
  /eyJhbGciOi[0-9A-Za-z_-]{20,}\.[0-9A-Za-z_-]{20,}/,
];
for (const f of walk(outDir)) {
  if (!/\.(js|css|html|svg|json)$/.test(f)) continue;
  const text = readFileSync(f, 'utf8');
  for (const re of SECRET_PATTERNS) if (re.test(text)) fail(`possible secret in ${f} (${re})`);
}
if (
  !/PUBLIC DEMONSTRATION/.test(
    [...walk(join(outDir, 'assets'))].map((f) => readFileSync(f, 'utf8')).join('\n'),
  )
) {
  fail('demo banner text missing from the bundle: the build is not in public demonstration mode');
}

console.log(
  `Pages build OK: ${outDir} (base ${base}), ${routes.length} route pages + 404.html fallback written.`,
);
