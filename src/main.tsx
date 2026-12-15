import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router';
import { AppRoutes } from './App';
import { AppProviders } from './AppProviders';
import { ConfigErrorScreen } from './ConfigErrorScreen';
import { createRepositories, fixtureRepositories, type Repositories } from './data/repositories';
import { ConfigError } from './lib/supabase/config';
import './index.css';

const container = document.getElementById('root');
if (!container) throw new Error('Root element missing');

let repositories: Repositories | undefined;
let startupError: unknown;
try {
  // Strict: throws ConfigError on missing/unsafe environment.
  repositories = createRepositories();
} catch (e) {
  const url =
    typeof import.meta.env.VITE_SUPABASE_URL === 'string'
      ? import.meta.env.VITE_SUPABASE_URL.trim()
      : '';
  const key =
    typeof import.meta.env.VITE_SUPABASE_ANON_KEY === 'string'
      ? import.meta.env.VITE_SUPABASE_ANON_KEY.trim()
      : '';
  const dataSource =
    typeof import.meta.env.VITE_DATA_SOURCE === 'string'
      ? import.meta.env.VITE_DATA_SOURCE.trim()
      : '';
  if (
    e instanceof ConfigError &&
    !url &&
    !key &&
    (dataSource === '' || dataSource === 'fixtures') &&
    !e.problems.some((p) => /secret|service_role/i.test(p))
  ) {
    console.warn(
      '[AI Studio] Supabase env vars not configured — running with bundled fixture repositories.',
    );
    repositories = fixtureRepositories();
  } else {
    startupError = e;
  }
}

// VITE_ROUTER=memory is for sandboxed previews (e.g. a published demo) where the address bar cannot carry
// paths. Normal builds use real URLs.
const Router = import.meta.env.VITE_ROUTER === 'memory' ? MemoryRouter : BrowserRouter;
// Served from a sub-path (GitHub Pages project site: /KYCity/)? Vite exposes it as BASE_URL.
const basename = import.meta.env.BASE_URL.replace(/\/+$/, '') || undefined;

createRoot(container).render(
  <StrictMode>
    {repositories ? (
      <Router {...(Router === BrowserRouter ? { basename } : {})}>
        <AppProviders repositories={repositories}>
          <AppRoutes />
        </AppProviders>
      </Router>
    ) : (
      <ConfigErrorScreen error={startupError} />
    )}
  </StrictMode>,
);
