import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { test } from './coverage.ts';

const pages = [
  '/',
  '/de/',
  '/components/',
  '/de/components/',
  '/languages/language-a/',
  '/de/languages/language-a/compare/',
];

/** Collects console errors, which include Content Security Policy violations. */
function watch(page: Page) {
  const errors: string[] = [];
  const foreign: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (new URL(request.url()).hostname !== '127.0.0.1') foreign.push(request.url());
  });
  return { errors, foreign };
}

for (const path of pages) {
  for (const colorScheme of ['dark', 'light'] as const) {
    test(`${path} loads cleanly and accessibly (${colorScheme})`, async ({ page }) => {
      const seen = watch(page);
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      expect(seen.errors).toEqual([]);
      expect(seen.foreign).toEqual([]);
    });
  }
}

test('the theme switch follows the system first and then remembers the choice', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const dark = await background();
  await page.getByRole('button', { name: /theme/i }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  expect(await background()).not.toBe(dark);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('the theme switch follows a light system', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await page.getByRole('button', { name: /theme/i }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('a blocked or unexpected storage does not break the switch', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new Error('blocked');
    };
    Storage.prototype.setItem = () => {
      throw new Error('blocked');
    };
  });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  await page.getByRole('button', { name: /theme/i }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('the language menu keeps the current page', async ({ page }) => {
  await page.goto('/components/');
  await page.locator('summary[aria-label*="Language"]').click();
  await page.getByRole('link', { name: 'Deutsch' }).click();
  await expect(page).toHaveURL('/de/components/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
});

test('unknown addresses show the 404 page', async ({ page }) => {
  const response = await page.goto('/nothing/here/');
  expect(response?.status()).toBe(404);
  await expect(page.locator('h1')).toContainText('404');
});

test('the menu replaces the navigation on narrow screens', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'narrow screens only');
  await page.goto('/');
  await page.locator('summary[aria-label="Menu"]').click();
  await page.getByRole('link', { name: 'Components' }).click();
  await expect(page).toHaveURL('/components/');
});

test('the navigation never wraps', async ({ page }) => {
  for (const width of [390, 760, 961, 1100]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/de/');
    const header = await page.locator('header').boundingBox();
    expect(header?.height, `${width}px`).toBeLessThan(100);
  }
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('every filter of the variant comparison has its own address', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Language A', exact: true }).click();
    await page.getByRole('link', { name: 'Compare variants' }).click();
    const filter = (name: string) => page.getByRole('navigation', { name, exact: true });
    await filter('Task').getByRole('link', { name: 'binary-trees' }).click();
    await expect(page).toHaveURL(
      '/languages/language-a/compare/binary-trees/l/sample-machine/jit/',
    );
    await filter('Baseline').getByRole('link', { name: /AOT/ }).click();
    await expect(page).toHaveURL(
      '/languages/language-a/compare/binary-trees/l/sample-machine/aot/',
    );
    await filter('Task').getByRole('link', { name: 'n-body' }).click();
    await filter('Input size').getByRole('link', { name: 'S' }).click();
    await expect(page).toHaveURL('/languages/language-a/compare/n-body/s/sample-machine/aot/');
  });

  test('the comparison can still be switched', async ({ page }) => {
    await page.goto('/');
    await page.getByText('practice', { exact: true }).click();
    await expect(page.getByRole('radio', { name: 'practice' })).toBeChecked();
    await page.getByText('core', { exact: true }).click();
    await expect(page.getByText('No results yet.')).toBeVisible();
    await expect(page.getByRole('button', { name: /theme/i })).toBeHidden();
  });
});
