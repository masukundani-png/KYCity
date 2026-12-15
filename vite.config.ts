import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Only VITE_-prefixed variables are exposed to browser code. Never prefix a secret with VITE_.
/**
 * Public path the app is served from. '/' normally; '/KYCity/' for the GitHub Pages project site
 * (set by scripts/build-pages.mjs via VITE_BASE_PATH). Always normalised to start and end with '/'.
 */
function resolveBase(raw: string | undefined): string {
  const trimmed = (raw ?? '').trim();
  if (trimmed === '' || trimmed === '/') return '/';
  if (!/^[A-Za-z0-9._~/-]+$/.test(trimmed))
    throw new Error('VITE_BASE_PATH contains invalid characters');
  return `/${trimmed.replace(/^\/+|\/+$/g, '')}/`;
}

export default defineConfig({
  base: resolveBase(process.env.VITE_BASE_PATH),
  plugins: [react(), tailwindcss()],
  build: {
    sourcemap: false,
    target: 'es2022',
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react-vendor', test: /node_modules\/(react|react-dom|react-router)\// },
            { name: 'supabase-vendor', test: /node_modules\/@supabase\// },
            { name: 'icons-vendor', test: /node_modules\/lucide-react\// },
          ],
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    hmr: process.env.DISABLE_HMR !== 'true',
    watch: process.env.DISABLE_HMR === 'true' ? null : {},
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'server.test.ts'],
    css: false,
    restoreMocks: true,
  },
});
