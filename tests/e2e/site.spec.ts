import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { test } from './coverage.ts';

const pages = [
  '/',
  '/de/',
  '/results/',
  '/de/results/',
  '/languages/',
  '/languages/language-a/',
  '/de/languages/language-a/compare/',
  '/explorer/',
  '/de/explorer/',
  '/insights/',
  '/de/insights/',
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

for (const path of ['/', '/de/']) {
  test(`${path} shows data without scrolling`, async ({ page, isMobile }) => {
    test.skip(isMobile, 'wide screens only; the hero stacks on narrow ones');
    await page.goto(path);
    await expect(page.locator('.bars li:visible').first()).toBeInViewport({ ratio: 1 });
  });
}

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
  await page.locator('header').getByRole('link', { name: 'Insights' }).click();
  await expect(page).toHaveURL('/insights/');
});

test('the navigation never wraps', async ({ page }) => {
  for (const width of [390, 760, 961, 1089, 1100, 1121, 1280]) {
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
  await expect(rows).toHaveCount(2);

  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Language' })).toHaveValue('language-b');
  await expect(rows).toHaveCount(2);

  await page.getByRole('combobox', { name: 'Category' }).selectOption('practice');
  await expect(groups).toHaveCount(0);
  await expect(page.getByText('No results match these filters.')).toBeVisible();
});

test('unknown filter values in the address are dropped', async ({ page }) => {
  const seen = watch(page);
  await page.goto('/results/?task=%3Cimg%20src%3Dx%3E&cores=99&language=__proto__&ref=1');
  await expect(page).toHaveURL('/results/?ref=1');
  await expect(page.locator('[data-group]:visible')).toHaveCount(6);
  await expect(page.locator('main img')).toHaveCount(0);
  expect(seen.errors).toEqual([]);
});

const nBody = 'n-body.sample-machine.1';
const languageC = 'language-c/Toolchain C/2.7/native';
const outdated = 'language-a/Runtime One/1.2/JIT/workstation';

test('the explorer does not present overlapping results as a win', async ({ page }) => {
  await page.goto('/explorer/');
  await expect(page).toHaveURL('/explorer/');
  const verdict = page.locator('[data-verdict]');
  await expect(page.locator('li[data-entry]:visible')).toHaveCount(3);
  await expect(verdict).toContainText(
    'C, GCC 15.2, native and C, Clang 21.1, native show no clear difference.',
  );
  await expect(verdict).toContainText(
    'C, GCC 15.2, native used less energy than Language A, Runtime One 1.3, AOT, GC: workstation: their confidence intervals do not overlap.',
  );
  await expect(verdict).not.toContainText('no verdict');

  // A result that is not current gets no verdict in any of its pairs.
  await page.getByRole('combobox', { name: /Series 3/ }).selectOption(outdated);
  await expect(verdict.locator('p')).toHaveCount(3);
  await expect(verdict.locator('p', { hasText: 'no verdict' })).toHaveCount(2);
  await expect(verdict).not.toContainText('used less energy');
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

  await page
    .getByRole('combobox', { name: /Task/ })
    .selectOption('json-transform.sample-machine.1');
  await expect(page).toHaveURL(/group=json-transform/);
  await expect(page.locator('[data-comparison]:visible')).toHaveCount(1);
  await expect(page.locator('li[data-entry]:visible')).toHaveCount(3);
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
    await expect(page.locator('[data-comparison]:visible')).toHaveCount(6);
    await expect(page.locator('li[data-entry]:visible')).toHaveCount(32);
    await expect(page.locator('[data-explorer]')).toBeHidden();
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('every filter of the variant comparison has its own address', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('contentinfo').getByRole('link', { name: 'Languages' }).click();
    await page.getByRole('link', { name: 'Results : Language A' }).click();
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

  test('the insights are complete', async ({ page }) => {
    await page.goto('/insights/');
    await expect(page.getByRole('img', { name: /Language A/ }).first()).toBeVisible();
    await expect(page.locator('main table')).toHaveCount(4);
  });

  test('the whole results table stays visible', async ({ page }) => {
    await page.goto('/results/?task=n-body');
    await expect(page.locator('[data-group]:visible')).toHaveCount(6);
    await expect(page.locator('tbody tr:visible')).toHaveCount(36);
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

for (const path of ['/insights/', '/de/insights/']) {
  test(`${path} has no overlapping chart labels`, async ({ page }) => {
    await page.goto(path);
    for (const spacing of [false, true]) {
      // The wider text spacing of WCAG 1.4.12.
      if (spacing)
        await page.evaluate(() => {
          for (const text of document.querySelectorAll<SVGElement>('svg.chart text'))
            text.style.setProperty('letter-spacing', '0.12em', 'important');
        });
      for (const width of [320, 360, 390, 480, 640, 768, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        const found = await page.locator('svg.chart').evaluateAll((charts) =>
          charts.flatMap((chart) => {
            const texts = [...chart.querySelectorAll('text')]
              .filter((text) => text.textContent?.trim())
              .map((text) => [text.textContent?.trim(), text.getBoundingClientRect()] as const);
            return texts.flatMap(([name, a], index) =>
              texts
                .slice(index + 1)
                .filter(
                  ([, b]) =>
                    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom,
                )
                .map(([other]) => `${name} / ${other}`),
            );
          }),
        );
        expect(found, `${width}px, wider spacing: ${spacing}`).toEqual([]);
      }
    }
    await expect(page.locator('svg.chart')).toHaveCount(2);
  });
}
