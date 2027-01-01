import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { test } from 'node:test';
import { PAGES } from '../../src/lib/pages.ts';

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

test('the output is served without Jekyll', () => {
  assert.ok(existsSync('dist/.nojekyll'));
});

for (const { file, html } of pages) {
  test(`${file} is well formed`, () => {
    const locale = file.startsWith('de/') ? 'de' : 'en';
    assert.match(html, new RegExp(`<html lang="${locale}"`));
    assert.equal(html.match(/<h1[\s>]/g)?.length, 1, 'exactly one h1');
    assert.match(html, /name="robots" content="noindex"/, 'the preview is not indexed');
    assert.match(html, /<title>[^<]+ · Joulemark<\/title>/);
    assert.match(html, /http-equiv="content-security-policy" content="default-src 'self'/);
    assert.doesNotMatch(html, /\sstyle="|<style[\s>]/, 'inline styles are blocked by the policy');
  });

  test(`${file} loads first-party files only and has no broken links`, () => {
    for (const source of attributes(html, 'src')) assert.match(source, /^\/(?!\/)/, source);
    for (const link of attributes(html, 'href')) {
      if (link.startsWith('#') || link.startsWith('https://github.com/')) continue;
      assert.match(link, /^\/(?!\/)/, link);
      const target = join('dist', link.endsWith('/') ? `${link}index.html` : link);
      assert.ok(existsSync(target), `${link} is missing`);
    }
  });
}

test('numbers follow the locale', () => {
  const page = (file: string) => pages.find((entry) => entry.file === file)?.html ?? '';
  assert.match(page('index.html'), />1\.00</);
  assert.match(page('de/index.html'), />1,00</);
});
