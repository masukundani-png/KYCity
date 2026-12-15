import { defineConfig, devices } from '@playwright/test';

/**
 * Tests the BUILT GitHub Pages demo (npm run build:pages) behind a server that behaves like GitHub Pages:
 * static files under /KYCity/ only, and 404.html for unknown paths. Run with `npm run e2e:pages`.
 */
export default defineConfig({
  testDir: './e2e-pages',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: 'http://127.0.0.1:4174', trace: 'off' },
  webServer: {
    command: 'node scripts/serve-pages-emulator.mjs 4174',
    url: 'http://127.0.0.1:4174/KYCity/',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 5'] } },
  ],
});
