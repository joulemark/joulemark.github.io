// Operates every control on every built page. A new page is picked up from dist/, and a new
// kind of control fails the test until it is covered here.
import { readdirSync } from 'node:fs';
import { sep } from 'node:path';
import { expect } from '@playwright/test';
import { test } from './coverage.ts';

const paths = readdirSync('dist', { recursive: true, encoding: 'utf8' })
  .map((file) => `/${file.split(sep).join('/')}`)
  .filter((file) => file.endsWith('/index.html'))
  .map((file) => file.slice(0, -'index.html'.length));

for (const path of [...paths, '/404.html']) {
  test(`every control on ${path} works`, async ({ page }) => {
    const foreign: string[] = [];
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.protocol !== 'data:' && url.hostname !== '127.0.0.1') foreign.push(request.url());
    });
    await page.goto(path);

    const unknown = page.locator(
      'select:not([data-filters] select, [data-explorer] select), textarea, input:not([type="radio"]), button:not([data-theme-toggle]), [onclick]',
    );
    await expect(unknown).toHaveCount(0);

    for (const select of await page.locator('[data-filters] select').all()) {
      const name = (await select.getAttribute('name')) ?? '';
      const values = await select
        .locator('option')
        .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
      // The first option is "all" and removes the parameter again.
      for (const value of [...values.slice(1), '']) {
        await select.selectOption(value);
        expect(new URL(page.url()).searchParams.get(name)).toBe(value || null);
        await expect(page.locator('[data-group]:visible').first()).toBeVisible();
      }
    }

    for (const select of await page.locator('[data-explorer] select').all()) {
      const name = (await select.getAttribute('name')) ?? '';
      const values = await select
        .locator('option')
        .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
      for (const value of values.toReversed()) {
        await select.selectOption(value);
        expect(new URL(page.url()).searchParams.get(name)).toBe(value || null);
        await expect(page.locator('[data-comparison]:visible')).toHaveCount(1);
      }
    }

    for (const radio of await page.locator('input[type="radio"]').all()) {
      const label = page.locator(`label[for="${await radio.getAttribute('id')}"]`);
      if (!(await label.isVisible())) continue;
      await label.click();
      await expect(radio).toBeChecked();
    }

    for (const menu of await page.locator('details').all()) {
      const summary = menu.locator('summary');
      if (!(await summary.isVisible())) continue;
      await summary.click();
      await expect(menu).toHaveAttribute('open', '');
      await summary.click();
      await expect(menu).not.toHaveAttribute('open', '');
    }

    for (const region of await page.locator('[tabindex="0"]').all()) {
      if (!(await region.isVisible())) continue;
      await region.focus();
      await expect(region).toBeFocused();
    }

    const toggle = page.locator('[data-theme-toggle]');
    const theme = () => page.locator('html').getAttribute('data-theme');
    await toggle.click();
    const first = await theme();
    await toggle.click();
    expect(await theme()).not.toBe(first);

    const links = await page.locator('a[href^="/"]').all();
    for (const link of links) {
      const href = (await link.getAttribute('href')) ?? '';
      expect((await page.request.get(href)).status(), href).toBe(200);
    }
    expect(foreign, 'first-party requests only').toEqual([]);
  });
}
