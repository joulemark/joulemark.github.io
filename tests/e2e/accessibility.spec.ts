// WCAG A and AA checks for every built page. A new page is picked up from dist/.
import { readdirSync } from 'node:fs';
import { sep } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { test } from './coverage.ts';

const paths = readdirSync('dist', { recursive: true, encoding: 'utf8' })
  .map((file) => `/${file.split(sep).join('/')}`)
  .filter((file) => file.endsWith('.html'))
  .map((file) => file.replace(/index\.html$/, ''));

const rules = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

/** Elements that stick out of the viewport. Tables and code blocks may scroll on their own. */
const outside = (page: Page) =>
  page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const found = [...document.body.querySelectorAll('*')]
      .filter((element) => !element.closest('[tabindex="0"], .skip, .visually-hidden'))
      // Inside an SVG only the outer element counts: Firefox reports boxes for nested <svg>
      // markers that are far wider than what they paint.
      .filter((element) => !element.parentElement?.closest('svg'))
      // The content of a closed menu is not shown.
      .filter((element) => element.checkVisibility())
      .filter((element) => {
        const box = element.getBoundingClientRect();
        return box.width > 0 && (box.left < -0.5 || box.right > width + 0.5);
      })
      .map((element) => element.outerHTML.slice(0, 80));
    if (document.documentElement.scrollWidth > width) found.push('the page scrolls sideways');
    return found;
  });

for (const path of paths) {
  test(`${path} meets WCAG AA in both themes`, async ({ page }) => {
    for (const colorScheme of ['dark', 'light'] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      const { violations } = await new AxeBuilder({ page })
        .options({ runOnly: { type: 'tag', values: rules } })
        .analyze();
      expect(
        violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`),
        colorScheme,
      ).toEqual([]);
    }
  });

  test(`${path} fits a 320 px viewport, also with wider text spacing`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(path);
    expect(await outside(page)).toEqual([]);

    for (const summary of await page.locator('header summary').all()) {
      if (!(await summary.isVisible())) continue;
      await summary.click();
      expect(await outside(page), 'open menu').toEqual([]);
      await summary.click();
    }

    // WCAG 1.4.12. Set through the CSSOM, which the Content Security Policy allows.
    await page.evaluate(() => {
      for (const element of document.querySelectorAll<HTMLElement>('body *')) {
        element.style?.setProperty('line-height', '1.5', 'important');
        element.style?.setProperty('letter-spacing', '0.12em', 'important');
        element.style?.setProperty('word-spacing', '0.16em', 'important');
        if (element.tagName === 'P') element.style.setProperty('margin-bottom', '2em', 'important');
      }
    });
    expect(await outside(page), 'text spacing').toEqual([]);
  });
}

test('the selected tab stays marked in forced colors', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('/');
  const borders = await page
    .getByRole('group', { name: 'Tasks' })
    .locator(':scope > label')
    .evaluateAll((labels) => labels.map((label) => getComputedStyle(label).borderBottomColor));
  expect(borders[0]).not.toBe(borders[1]);
  expect(borders[1]).toBe(borders[2]);
});
