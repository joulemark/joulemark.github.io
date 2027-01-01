import assert from 'node:assert/strict';
import { test } from 'vitest';
import { alternates, INDEXABLE, robots, sitemap } from '../../src/lib/seo.ts';
import { GET as getRobots } from '../../src/pages/robots.txt.ts';
import { GET as getSitemap } from '../../src/pages/sitemap.xml.ts';

test('links every language and a default', () => {
  assert.deepEqual(alternates(['en', 'de'], 'method/'), [
    { lang: 'en', href: 'https://joulemark.dev/method/' },
    { lang: 'de', href: 'https://joulemark.dev/de/method/' },
    { lang: 'x-default', href: 'https://joulemark.dev/method/' },
  ]);
});

test('lists every indexable page in every language, and no other', () => {
  const xml = sitemap(['en', 'de']);
  assert.equal(xml.match(/<loc>/g)?.length, INDEXABLE.length * 2);
  assert.doesNotMatch(xml, /components/);
});

test('announces the sitemap only after the preview', () => {
  assert.doesNotMatch(robots(true), /Sitemap/);
  assert.match(robots(false), /Sitemap: https:\/\/joulemark\.dev\/sitemap\.xml/);
});

test('allows AI crawlers explicitly after the preview, and blocks none', () => {
  assert.match(robots(false), /^# All AI crawlers.*allowed\.\nUser-agent: \*\nAllow: \/\n/);
  assert.doesNotMatch(robots(false), /Disallow/);
  assert.equal(robots(true), 'User-agent: *\nAllow: /\n');
});

test('serves both files', async () => {
  assert.match(await getSitemap().text(), /<urlset/);
  assert.match(await getRobots().text(), /User-agent: \*/);
});
