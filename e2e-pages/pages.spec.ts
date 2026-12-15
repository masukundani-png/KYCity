import { expect, test, type Page } from '@playwright/test';

const BASE = '/KYCity/';

/** Records failed subresource requests and console errors. The document itself may be a 404.html fallback. */
function watch(page: Page) {
  const failed: string[] = [];
  const errors: string[] = [];
  const apiCalls: string[] = [];
  page.on('response', (r) => {
    const type = r.request().resourceType();
    if (type !== 'document' && r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
  });
  page.on('request', (r) => {
    if (/\/api\//.test(new URL(r.url()).pathname)) apiCalls.push(r.url());
  });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  return { failed, errors, apiCalls };
}

test.describe('GitHub Pages demo (built output, Pages-style hosting)', () => {
  test('home renders under /KYCity/ with all assets, eight metros and a demo banner', async ({
    page,
  }) => {
    const w = watch(page);
    await page.goto(BASE);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('City of Johannesburg');
    await expect(page.getByTestId('fixture-banner')).toContainText('PUBLIC DEMONSTRATION');
    await expect(page.getByTestId('fixture-banner')).toContainText('fictional sample');
    await expect(page.getByLabel('Municipality').locator('option')).toHaveCount(8);
    await expect(page.getByTestId('municipality-banner')).toContainText('Pilot live');
    // favicon and every script/style asset loaded
    const icon = await page.request.get(`${BASE}favicon.svg`);
    expect(icon.status()).toBe(200);
    expect(w.failed).toEqual([]);
    expect(w.errors).toEqual([]);
  });

  test('the sample library is explorable and sample content is unmistakable', async ({ page }) => {
    await page.goto(`${BASE}bylaws`);
    const sample = page.getByRole('link', { name: /SAMPLE FIXTURE: Example Parks Rules/ });
    await expect(sample).toBeVisible();
    await expect(sample).toContainText('not real law');
    await sample.click();
    await expect(page).toHaveURL(/\/KYCity\/bylaws\/sample-fixture-parks/);
    await expect(page.getByText('Source and provenance')).toBeVisible();
    await expect(page.getByText('SAMPLE Gazette (fictional)')).toBeVisible();
    await expect(page.getByText(/This is not law\./).first()).toBeVisible();
  });

  test('search works and highlights terms', async ({ page }) => {
    await page.goto(`${BASE}bylaws?q=benches`);
    await expect(page.locator('mark', { hasText: 'benches' }).first()).toBeVisible();
  });

  test('categories can be explored', async ({ page }) => {
    await page.goto(BASE);
    const topics = page.getByRole('region', { name: /browse by topic/i });
    await expect(topics.getByRole('link')).toHaveCount(10);
    await topics.getByRole('link').first().click();
    await expect(page).toHaveURL(/\/KYCity\/categories\//);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('direct links and refreshes work on deep pages (404.html fallback)', async ({ page }) => {
    for (const path of [
      'bylaws',
      'bylaws/sample-fixture-parks?v=sample-parks-v1',
      'categories/animals-and-pet-ownership',
      'about',
      'notices',
      'services',
    ]) {
      const w = watch(page);
      await page.goto(`${BASE}${path}`);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await page.reload();
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await expect(page.getByTestId('fixture-banner')).toBeVisible();
      expect(w.failed, path).toEqual([]);
      expect(w.errors, path).toEqual([]);
    }
  });

  test('an unknown address falls back to 404.html, which still boots the app and says not found', async ({
    page,
  }) => {
    const res = await page.goto(`${BASE}bylaws/no-such-document`);
    expect(res?.status()).toBe(404); // GitHub Pages serves 404.html with status 404
    await expect(page.getByRole('heading', { name: 'Document not found' })).toBeVisible();
    await expect(page.getByTestId('fixture-banner')).toBeVisible();
  });

  test('known routes answer 200 (no 404 on refresh)', async ({ page }) => {
    for (const path of [
      'bylaws',
      'bylaws/sample-fixture-parks',
      'categories/animals-and-pet-ownership',
      'ask',
      'about',
    ]) {
      const res = await page.goto(`${BASE}${path}`);
      expect(res?.status(), path).toBe(200);
    }
  });

  test('every internal link stays inside /KYCity/', async ({ page }) => {
    for (const path of ['', 'bylaws', 'bylaws/sample-fixture-parks', 'about']) {
      await page.goto(`${BASE}${path}`);
      await page.getByRole('heading', { level: 1 }).first().waitFor();
      const hrefs = await page.$$eval('a[href]', (as) =>
        as.map((a) => a.getAttribute('href') ?? ''),
      );
      const internal = hrefs.filter((h) => h.startsWith('/'));
      expect(internal.length).toBeGreaterThan(5);
      // `/KYCity` (no trailing slash) is the home link; Pages 301-redirects it to `/KYCity/`.
      expect(
        internal.filter((h) => h !== '/KYCity' && !h.startsWith(BASE)),
        path,
      ).toEqual([]);
    }
  });

  test('navigation by clicking works and keeps the language and municipality', async ({ page }) => {
    await page.goto(BASE);
    const menu = page.getByRole('button', { name: /menu/i });
    if (await menu.isVisible()) await menu.click();
    await page.getByRole('link', { name: 'Bylaws', exact: true }).first().click();
    await expect(page).toHaveURL(`http://127.0.0.1:4174${BASE}bylaws`);
    await page.getByLabel('Language').selectOption('zu');
    await expect(page).toHaveURL(/lang=zu/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'zu');
    await expect(page.getByTestId('language-notice')).toContainText(/machine-generated draft/);
  });

  test('multilingual navigation: five languages, truthfully labelled', async ({ page }) => {
    await page.goto(BASE);
    const options = page.getByLabel('Language').locator('option');
    await expect(options).toHaveCount(5);
    await page.getByLabel('Language').selectOption('af');
    const menu = page.getByRole('button', { name: /menu/i });
    if (await menu.isVisible()) await menu.click();
    await expect(page.getByRole('link', { name: 'Verordeninge' })).toBeVisible();
  });

  test('other metros are coming soon and show no legal content', async ({ page }) => {
    await page.goto(`${BASE}bylaws?metro=city-of-tshwane`);
    await expect(page.getByText(/legal library not available yet/)).toBeVisible();
    await expect(page.getByText(/Example Parks Rules/)).toHaveCount(0);
  });

  test('the backend is off: no API calls, assistant and staff console clearly disabled', async ({
    page,
  }) => {
    const w = watch(page);
    await page.goto(`${BASE}ask`);
    await expect(page.getByTestId('demo-assistant-off')).toBeVisible();
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await page.goto(`${BASE}admin`);
    await expect(page.getByTestId('demo-admin-off')).toBeVisible();
    await expect(page.getByLabel(/password/i)).toHaveCount(0);
    await page.goto(`${BASE}admin/instruments`);
    await expect(page.getByTestId('demo-admin-off')).toBeVisible();
    expect(w.apiCalls).toEqual([]);
  });

  test('no Supabase or backend host is contacted', async ({ page }) => {
    const hosts = new Set<string>();
    page.on('request', (r) => hosts.add(new URL(r.url()).host));
    await page.goto(BASE);
    await page.goto(`${BASE}bylaws`);
    await page.goto(`${BASE}ask`);
    await page.waitForLoadState('networkidle');
    expect([...hosts]).toEqual(['127.0.0.1:4174']);
  });

  test('the demo is not served outside /KYCity/', async ({ page }) => {
    const res = await page.request.get('/bylaws');
    expect(res.status()).toBe(404);
  });
});
