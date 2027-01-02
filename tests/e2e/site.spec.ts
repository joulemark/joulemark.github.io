import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { test } from './coverage.ts';

const pages = [
  '/',
  '/de/',
  '/results/',
  '/de/results/',
  '/explorer/',
  '/de/explorer/',
  '/components/',
  '/de/components/',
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
  for (const width of [390, 760, 961, 1089, 1100, 1121]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/de/');
    const header = await page.locator('header').boundingBox();
    expect(header?.height, `${width}px`).toBeLessThan(100);
  }
});

test('filters narrow the results and are kept in the address', async ({ page }) => {
  await page.goto('/results/');
  const groups = page.locator('[data-group]:visible');
  const rows = page.locator('[data-group]:visible tbody tr:visible');
  await page.getByRole('combobox', { name: 'Task' }).selectOption('n-body');
  await page.getByRole('combobox', { name: 'Cores' }).selectOption('1');
  await page.getByRole('combobox', { name: 'Language' }).selectOption('language-b');
  await expect(page).toHaveURL('/results/?task=n-body&cores=1&language=language-b');
  await expect(groups).toHaveCount(1);
  await expect(rows).toHaveCount(1);

  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Language' })).toHaveValue('language-b');
  await expect(rows).toHaveCount(1);

  await page.getByRole('combobox', { name: 'Category' }).selectOption('practice');
  await expect(groups).toHaveCount(0);
  await expect(page.getByText('No results match these filters.')).toBeVisible();
});

test('unknown filter values in the address are dropped', async ({ page }) => {
  const seen = watch(page);
  await page.goto('/results/?task=%3Cimg%20src%3Dx%3E&cores=99&language=__proto__&ref=1');
  await expect(page).toHaveURL('/results/?ref=1');
  await expect(page.locator('[data-group]:visible')).toHaveCount(3);
  await expect(page.locator('main img')).toHaveCount(0);
  expect(seen.errors).toEqual([]);
});

const nBody = 'n-body.machine-1.1';
const languageC = 'language-c/Toolchain C/2.7';

test('the explorer does not present overlapping results as a win', async ({ page }) => {
  await page.goto('/explorer/');
  await expect(page).toHaveURL('/explorer/');
  const verdict = page.locator('[data-verdict]');
  await expect(page.locator('li[data-entry]:visible')).toHaveCount(3);
  // Only the first result of the default choice is current, so no pair gets a verdict.
  await expect(verdict.locator('p')).toHaveCount(3);
  await expect(verdict).toContainText(
    'Language A, Toolchain A 1.0 and Language B, Toolchain B 3.2: no verdict',
  );
  await expect(verdict).not.toContainText(/used less energy|no clear difference/);

  // The sample has no two current results in one group, so mark them as current here.
  await page.locator('li[data-entry]').evaluateAll((rows) => {
    for (const row of rows) row.setAttribute('data-current', '');
  });
  await page.getByRole('combobox', { name: /Series 1/ }).dispatchEvent('change');
  await expect(verdict).toContainText(
    'Language B, Toolchain B 3.2 and Language C, Toolchain C 2.7 show no clear difference.',
  );
  await expect(verdict).toContainText(
    'Language A, Toolchain A 1.0 used less energy than Language B, Toolchain B 3.2',
  );
});

test('the explorer keeps the choice in the address', async ({ page }) => {
  await page.goto('/explorer/');
  await page.getByRole('combobox', { name: /Series 2/ }).selectOption('');
  await page.getByRole('combobox', { name: /Series 3/ }).selectOption('');
  await expect(page.locator('[data-verdict]')).toHaveText(/at least two/);
  await page.getByRole('combobox', { name: /Series 3/ }).selectOption(languageC);
  await page.reload();
  await expect(page.getByRole('combobox', { name: /Series 2/ })).toHaveValue('');
  await expect(page.getByRole('combobox', { name: /Series 3/ })).toHaveValue(languageC);
  await expect(page.locator('li[data-entry]:visible')).toHaveCount(2);
  await expect(page.locator('li[data-series="3"]:visible')).toContainText('Language C');

  await page.getByRole('combobox', { name: /Task/ }).selectOption('json-transform.machine-1.1');
  await expect(page).toHaveURL(/group=json-transform/);
  await expect(page.locator('[data-comparison]:visible')).toHaveCount(1);
  await expect(page.locator('li[data-entry]:visible')).toHaveCount(2);
});

test('unknown explorer values in the address are dropped', async ({ page }) => {
  const seen = watch(page);
  await page.goto('/explorer/?group=__proto__&s1=%3Cimg%20src%3Dx%3E&ref=1');
  await expect(page).toHaveURL(`/explorer/?group=${nBody}&ref=1`);
  await expect(page.locator('main img')).toHaveCount(0);
  await expect(page.locator('[data-verdict]')).toHaveText(/at least two/);
  expect(seen.errors).toEqual([]);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the explorer shows every run of every group', async ({ page }) => {
    await page.goto('/explorer/');
    await expect(page.locator('[data-comparison]:visible')).toHaveCount(3);
    await expect(page.locator('li[data-entry]:visible')).toHaveCount(7);
    await expect(page.locator('[data-explorer]')).toBeHidden();
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the whole results table stays visible', async ({ page }) => {
    await page.goto('/results/?task=n-body');
    await expect(page.locator('[data-group]:visible')).toHaveCount(3);
    await expect(page.locator('tbody tr:visible')).toHaveCount(8);
    await expect(page.locator('[data-filters]')).toBeHidden();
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

for (const path of ['/feed.xml', '/de/feed.xml']) {
  test(`${path} is well-formed XML`, async ({ page }) => {
    await page.goto('/');
    const root = await page.evaluate(async (url) => {
      const text = await (await fetch(url)).text();
      const xml = new DOMParser().parseFromString(text, 'application/xml');
      return xml.querySelector('parsererror') ? 'invalid' : xml.documentElement.nodeName;
    }, path);
    expect(root).toBe('rss');
  });
}
