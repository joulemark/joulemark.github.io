import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { test } from 'vitest';
import factors from '../../src/data/co2-factors.json';
import { isFilterState, PAGES, type PageId } from '../../src/lib/pages.ts';
import { SITE, SUPPORT } from '../../src/lib/site.ts';

assert.ok(existsSync('dist'), 'Run `just build` first');

const pages = readdirSync('dist', { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.html'))
  .map((file) => ({
    file: file.split(sep).join('/'),
    html: readFileSync(join('dist', file), 'utf8'),
  }));

const attributes = (html: string, name: string) =>
  [...html.matchAll(new RegExp(`\\s${name}="([^"]*)"`, 'g'))].map((match) => match[1] ?? '');

test('every locale has every page', () => {
  const files = new Set(pages.map((page) => page.file));
  for (const file of PAGES.map((page) => `${page}index.html`)) {
    assert.ok(files.has(file), file);
    assert.ok(files.has(`de/${file}`), `de/${file}`);
  }
  assert.ok(files.has('404.html'));
});

test('funding is off: no support page and no link to it', () => {
  assert.equal(SUPPORT, false, 'activation also updates this test');
  for (const { file, html } of pages) {
    assert.doesNotMatch(file, /support/);
    assert.doesNotMatch(html, /support\/|Support Joulemark|Joulemark unterstützen/, file);
    assert.doesNotMatch(html, /Support never influences|Unterstützung beeinflusst/, file);
  }
  assert.doesNotMatch(readFileSync('dist/sitemap.xml', 'utf8'), /support/);
});

test('the output is served without Jekyll', () => {
  assert.ok(existsSync('dist/.nojekyll'));
});

for (const { file, html } of pages) {
  test(`${file} is well formed`, () => {
    const locale = file.startsWith('de/') ? 'de' : 'en';
    assert.match(html, new RegExp(`<html lang="${locale}" dir="ltr"`));
    assert.equal(html.match(/<h1[\s>]/g)?.length, 1, 'exactly one h1');
    assert.match(html, /name="robots" content="noindex"/, 'the preview is not indexed');
    assert.match(html, /<title>[^<]+ · Joulemark<\/title>/);
    assert.match(html, /http-equiv="content-security-policy" content="default-src 'self'/);
    assert.doesNotMatch(html, /\sstyle="|<style[\s>]/, 'inline styles are blocked by the policy');
  });

  test(`${file} loads first-party files only and has no broken links`, () => {
    for (const source of attributes(html, 'src')) assert.match(source, /^\/(?!\/)/, source);
    // Canonical and language links are absolute; check them like local ones.
    for (const href of attributes(html, 'href')) {
      const link = href.startsWith(`${SITE}/`) ? href.slice(SITE.length) : href;
      // External links: the organization and the cited source of the emission factors.
      if (link.startsWith('#') || link.startsWith('https://github.com/')) continue;
      if (link === factors.source.url) continue;
      assert.match(link, /^\/(?!\/)/, link);
      const target = join('dist', link.endsWith('/') ? `${link}index.html` : link);
      assert.ok(existsSync(target), `${link} is missing`);
    }
  });
}

test('results are labeled as invented and show translated status labels', () => {
  const page = (file: string) => pages.find((entry) => entry.file === file)?.html ?? '';
  assert.match(page('results/index.html'), /Illustrative data\. Not measured\./);
  assert.match(page('results/index.html'), />preliminary</);
  assert.match(page('de/results/index.html'), />vorläufig</);
  assert.match(page('de/results/index.html'), />12,0\n/);
});

test('numbers follow the locale', () => {
  const page = (file: string) => pages.find((entry) => entry.file === file)?.html ?? '';
  assert.match(page('index.html'), />1\.00</);
  assert.match(page('de/index.html'), />1,00</);
});

const indexable = pages.filter(
  ({ file }) =>
    file !== '404.html' &&
    !file.endsWith('components/index.html') &&
    !isFilterState(file.slice(0, -'index.html'.length) as PageId),
);
const address = (file: string) => `${SITE}/${file.slice(0, -'index.html'.length)}`;

test('the sitemap lists exactly the indexable pages', () => {
  const xml = readFileSync('dist/sitemap.xml', 'utf8');
  const listed = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1] ?? '');
  assert.deepEqual(listed.sort(), indexable.map(({ file }) => address(file)).sort());
});

test('titles, descriptions, and canonical addresses are unique and complete', () => {
  const seen = { title: new Set<string>(), description: new Set<string>() };
  for (const { file, html } of indexable) {
    const locale = file.startsWith('de/') ? 'de' : 'en';
    const title = `${locale} ${html.match(/<title>([^<]+)</)?.[1]}`;
    const description = `${locale} ${html.match(/name="description" content="([^"]+)"/)?.[1]}`;
    assert.ok(!seen.title.has(title), title);
    assert.ok(!seen.description.has(description), description);
    seen.title.add(title);
    seen.description.add(description);
    assert.match(html, new RegExp(`rel="canonical" href="${address(file)}"`), file);
    for (const lang of ['en', 'de', 'x-default'])
      assert.match(html, new RegExp(`hreflang="${lang}"`), `${file} ${lang}`);
  }
});

test('robots.txt allows crawling during the preview', () => {
  assert.equal(readFileSync('dist/robots.txt', 'utf8'), 'User-agent: *\nAllow: /\n');
});

test('every filter state of a comparison is built, linked, and kept out of search engines', () => {
  const states = PAGES.filter(isFilterState);
  assert.ok(states.length > 0);
  const links = new Set(pages.flatMap(({ html }) => attributes(html, 'href')));
  for (const state of states) {
    assert.ok(links.has(`/${state}`), `${state} is not linked`);
    const html = pages.find(({ file }) => file === `${state}index.html`)?.html ?? '';
    assert.match(html, /name="robots" content="noindex"/, state);
  }
});

const structuredData = (html: string) =>
  [...html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)].map(
    (match) => JSON.parse(match[1] ?? '') as { '@graph': Record<string, unknown>[] },
  );

test('indexable pages, and only those, describe themselves in JSON-LD', () => {
  for (const { file, html } of pages) {
    const found = structuredData(html);
    const expected = indexable.some((page) => page.file === file);
    assert.equal(found.length, expected ? 1 : 0, file);
    if (expected) assert.equal(found[0]?.['@graph'][1]?.['url'], address(file), file);
  }
});

test('llms.txt lists exactly the indexable pages of its language', () => {
  for (const prefix of ['', 'de/']) {
    const body = readFileSync(join('dist', prefix, 'llms.txt'), 'utf8');
    const listed = [...body.matchAll(/\]\(([^)]+\/)\)/g)].map((match) => match[1] ?? '');
    const built = indexable.filter(({ file }) => file.startsWith('de/') === (prefix === 'de/'));
    assert.deepEqual(listed.sort(), built.map(({ file }) => address(file)).sort());
  }
});

test('every page links the feed of its language', () => {
  for (const { file, html } of pages) {
    const path = file.startsWith('de/') ? '/de/feed.xml' : '/feed.xml';
    assert.match(
      html,
      new RegExp(`<link rel="alternate" type="application/rss\\+xml" title="[^"]+" href="${path}"`),
      file,
    );
    assert.ok(existsSync(join('dist', path)), path);
  }
});

test('every page names the brand icons and the social preview, and they exist', () => {
  for (const { file, html } of pages) {
    assert.match(html, /rel="apple-touch-icon" href="\/apple-touch-icon\.png"/, file);
    assert.match(
      html,
      new RegExp(`property="og:image" content="${SITE}/social-preview.png"`),
      file,
    );
  }
  for (const asset of ['favicon.ico', 'favicon.svg', 'apple-touch-icon.png', 'social-preview.png'])
    assert.ok(existsSync(join('dist', asset)), asset);
});
