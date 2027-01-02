// Page weight budget: what a first visit with an empty cache transfers, per page and type.
// A headless browser records which files each built page loads. Text files count with gzip
// level 6, which GitHub Pages also serves them with; WOFF2 is compressed already.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { chromium, type Browser } from '@playwright/test';
import { afterAll, beforeAll, test } from 'vitest';
import budget from '../../budget.json' with { type: 'json' };

const ORIGIN = 'http://budget.test';
type Kind = keyof typeof budget.default;
/** Limits of single pages that differ from the default. */
const OVERRIDES: Record<string, Partial<Record<Kind, number>>> = budget.pages;
const KINDS: Record<string, { kind: Kind; type: string }> = {
  '.html': { kind: 'html', type: 'text/html; charset=utf-8' },
  '.css': { kind: 'css', type: 'text/css' },
  '.js': { kind: 'js', type: 'text/javascript' },
  '.woff2': { kind: 'font', type: 'font/woff2' },
  '.svg': { kind: 'image', type: 'image/svg+xml' },
};

const root = resolve('dist');
const paths = readdirSync(root, { recursive: true, encoding: 'utf8' })
  .map((file) => `/${file.split(sep).join('/')}`)
  .filter((file) => file.endsWith('.html'))
  .map((file) => file.replace(/index\.html$/, ''))
  .sort();

/** Maps an address to its file. Anything unexpected fails the budget. */
function fileFor(url: string) {
  const { origin, pathname } = new URL(url);
  assert.equal(origin, ORIGIN, `third-party request: ${url}`);
  const path = decodeURIComponent(pathname);
  const file = resolve(join(root, path.endsWith('/') ? `${path}index.html` : path));
  assert.ok(file.startsWith(root + sep), `outside of dist: ${url}`);
  const known = KINDS[extname(file)];
  assert.ok(known, `no budget for this file type: ${url}`);
  return { file, ...known };
}

let browser: Browser;
beforeAll(async () => {
  browser = await chromium.launch();
});
afterAll(() => browser.close());

async function weigh(path: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const requested = new Set<string>();
  await page.route('**/*', async (route) => {
    requested.add(route.request().url());
    const { file, type } = fileFor(route.request().url());
    await route.fulfill({ contentType: type, body: readFileSync(file) });
  });
  await page.goto(ORIGIN + path);
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  // Headless browsers skip the icon, visitors load it. Browsers with SVG support take the SVG
  // icon, not the ICO fallback.
  const icon = await page.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute('href');
  if (icon) requested.add(new URL(icon, ORIGIN).href);
  await context.close();

  const bytes = { html: 0, css: 0, js: 0, font: 0, image: 0, total: 0 };
  for (const url of requested) {
    const { file, kind } = fileFor(url);
    const body = readFileSync(file);
    const size = kind === 'font' ? body.length : gzipSync(body, { level: 6 }).length;
    bytes[kind] += size;
    bytes.total += size;
  }
  return bytes;
}

test('every page with its own limits exists', () => {
  assert.deepEqual(
    Object.keys(OVERRIDES).filter((path) => !paths.includes(path)),
    [],
  );
});

test('every page stays within the page weight budget', { timeout: 300_000 }, async () => {
  const weights: Record<string, Awaited<ReturnType<typeof weigh>>> = {};
  const over: string[] = [];
  for (const path of paths) {
    const bytes = await weigh(path);
    weights[path] = bytes;
    for (const [kind, limit] of Object.entries({ ...budget.default, ...OVERRIDES[path] })) {
      const size = bytes[kind as Kind];
      if (size > limit) over.push(`${path}: ${kind} ${size} B is above ${limit} B`);
    }
  }
  console.table(weights);
  assert.deepEqual(over, []);
});
