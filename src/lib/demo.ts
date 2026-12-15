/**
 * Public demonstration mode (VITE_PUBLIC_DEMO=true), used for the static GitHub Pages site.
 *
 * In this mode the site runs on bundled, clearly-labelled SAMPLE data with no backend: the staff admin
 * console and the civic assistant API are switched off (a static host cannot run server.ts or a database,
 * and a fake "staff login" or fake assistant would mislead visitors). Read at call time, not import time,
 * so tests can stub the variable.
 */
export function isPublicDemo(): boolean {
  return import.meta.env.VITE_PUBLIC_DEMO === 'true';
}

/**
 * Root of the assistant API. Defaults to same-origin `/api` (server.ts). A separately hosted backend can be
 * configured with VITE_API_BASE (https only). Returns null when no backend may be called (public demo).
 */
export function apiRoot(): string | null {
  if (isPublicDemo()) return null;
  const configured =
    typeof import.meta.env.VITE_API_BASE === 'string' ? import.meta.env.VITE_API_BASE.trim() : '';
  if (configured === '') return '/api';
  return /^https:\/\/[^\s]+$/.test(configured) ? configured.replace(/\/+$/, '') : null;
}
