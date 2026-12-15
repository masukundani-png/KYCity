import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end journeys run against the app in FIXTURE mode (VITE_DATA_SOURCE=fixtures): all content is
 * clearly-labelled sample data, no network, no Supabase. They verify the UI journeys and accessibility,
 * NOT the database (see supabase/tests) and NOT real legal content.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: 'http://127.0.0.1:4173', trace: 'off' },
  webServer: {
    command: 'npx vite --port 4173 --host 127.0.0.1 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    env: { VITE_DATA_SOURCE: 'fixtures', DISABLE_HMR: 'true' },
    timeout: 60_000,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 5'] } },
  ],
});
