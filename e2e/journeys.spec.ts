import { expect, test } from '@playwright/test';
import { expectNoAxeViolations, expectNoHorizontalScroll, trackErrors } from './helpers';

test.describe('public journeys (fixture data)', () => {
  test('home page: pilot municipality, all eight metros, disclaimer, no errors', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('City of Johannesburg');
    await expect(page.getByTestId('municipality-banner')).toContainText('Pilot live');
    await expect(page.getByLabel('Municipality').locator('option')).toHaveCount(8);
    await expect(
      page.getByText('Not an official municipal product. Not legal advice.').first(),
    ).toBeVisible();
    await expect(page.getByText('DEVELOPMENT FIXTURE DATA')).toBeVisible();
    await expectNoHorizontalScroll(page);
    expect(errors).toEqual([]);
  });

  test('search to document: highlighted clause, provenance, anchor, version history', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.goto('/bylaws?q=benches');
    const mark = page.locator('mark', { hasText: 'benches' }).first();
    await expect(mark).toBeVisible();
    await page
      .getByRole('link', { name: /Example Parks Rules/ })
      .first()
      .click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Example Parks Rules');
    await expect(page.getByText('Source and provenance')).toBeVisible();
    await expect(page.getByText(/The original text prevails/)).toBeVisible();
    await expect(page.getByRole('region', { name: 'Versions' })).toBeVisible();
    expect(page.url()).toContain('#clause-');
    await expect(page.locator(`${new URL(page.url()).hash}`)).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('drafts and historical text never appear in the default (current law) view', async ({
    page,
  }) => {
    await page.goto('/bylaws');
    await expect(page.getByRole('link', { name: /Example Parks Rules/ })).toBeVisible();
    await expect(page.getByText(/Example Draft Proposal/)).toHaveCount(0);
    await page.getByLabel('Show').selectOption('all');
    await expect(page.getByRole('heading', { name: 'Drafts (not law)' })).toBeVisible();
    await expect(page.getByText('A proposal. Not current law.')).toBeVisible();
  });

  test('a superseded version warns and offers the current one', async ({ page }) => {
    await page.goto('/bylaws/sample-fixture-parks?v=sample-parks-v1');
    await expect(page.getByText(/repealed or superseded/)).toBeVisible();
    await page.getByRole('link', { name: 'View the current version' }).click();
    await expect(page.getByText('Current law version')).toBeVisible();
  });

  test('a coming-soon metro shows status only: no search, no legal content', async ({ page }) => {
    await page.goto('/bylaws?metro=city-of-tshwane');
    await expect(page.getByText(/legal library not available yet/)).toBeVisible();
    await expect(page.getByRole('searchbox')).toHaveCount(0);
    await page.goto('/bylaws/sample-fixture-parks?metro=city-of-tshwane');
    await expect(page.getByText(/legal library not available yet/)).toBeVisible();
    await expect(page.getByText(/Example Parks Rules/)).toHaveCount(0);
  });

  test('an unknown metro is an error, never a silent switch to Johannesburg', async ({ page }) => {
    await page.goto('/?metro=atlantis');
    await expect(page.getByText(/Unrecognised municipality/).first()).toBeVisible();
    await expect(page.getByText(/Understand the rules that apply in/)).toHaveCount(0);
  });

  test('language switch translates the chrome and labels it a machine draft', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Language').selectOption('af');
    // On narrow screens the navigation sits behind a menu button.
    const menu = page.getByRole('button', { name: /menu/i });
    if (await menu.isVisible()) await menu.click();
    await expect(page.getByRole('link', { name: 'Verordeninge' })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'af');
    await expect(page.getByTestId('language-notice')).toContainText(/machine-generated draft/);
  });

  test('keyboard: skip link is first focusable and moves focus to main content', async ({
    page,
  }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: /skip to/i });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();
  });

  test('the assistant is closed when no verified real documents exist', async ({ page }) => {
    await page.goto('/ask');
    await expect(page.getByRole('textbox')).toHaveCount(0);
    await expect(page.getByText(/not available yet/i).first()).toBeVisible();
  });

  test('admin is gated: signed-out visitors see a sign-in and no staff data', async ({ page }) => {
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: /staff|sign in/i }).first()).toBeVisible();
    await expect(page.getByText(/reviewer_notes|source_file_path/)).toHaveCount(0);
  });
});

test.describe('accessibility and responsiveness', () => {
  for (const path of [
    '/',
    '/bylaws',
    '/bylaws?status=all',
    '/bylaws/sample-fixture-parks',
    '/categories/waste-and-illegal-dumping',
    '/ask',
    '/notices',
    '/services',
    '/about',
    '/?metro=city-of-tshwane',
    '/admin',
  ]) {
    test(`axe (WCAG 2.1 AA) and reflow: ${path}`, async ({ page }) => {
      await page.goto(path);
      await page.getByRole('heading', { level: 1 }).first().waitFor();
      await page.waitForLoadState('networkidle');
      await expectNoAxeViolations(page);
      await expectNoHorizontalScroll(page);
    });
  }
});
