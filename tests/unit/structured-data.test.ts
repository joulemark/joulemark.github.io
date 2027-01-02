import assert from 'node:assert/strict';
import { test } from 'vitest';
import { pageText } from '../../src/i18n/pages.ts';
import { llmsTxt } from '../../src/lib/llms.ts';
import { PAGES, type PageId } from '../../src/lib/pages.ts';
import { jsonLd } from '../../src/lib/structured-data.ts';
import { GET, getStaticPaths } from '../../src/pages/[...lang]/llms.txt.ts';

const describe = (page: PageId, title = 'T') =>
  jsonLd({ locale: 'de', locales: ['en', 'de'], page, title, description: 'D' });

test('no text can close the script element', () => {
  const json = describe('about/', '</script><script>');
  assert.doesNotMatch(json, /</);
  assert.equal(JSON.parse(json)['@graph'][1].name, '</script><script>');
});

test('types pages by what they are, and never as a dataset', () => {
  const type = (page: PageId) => JSON.parse(describe(page))['@graph'][1]['@type'];
  assert.equal(type(''), 'WebPage');
  assert.equal(type('tasks/'), 'CollectionPage');
  assert.equal(type('about/'), 'AboutPage');
  assert.equal(type('method/'), 'TechArticle');
  assert.equal(type('tasks/n-body/'), 'TechArticle');
  for (const page of PAGES) assert.doesNotMatch(describe(page), /Dataset/);
});

test('every page has a title and a summary', () => {
  for (const page of PAGES) {
    const { title, description } = pageText('en', page);
    assert.ok(title && description, page);
  }
});

test('a text cannot add lines or links to llms.txt', () => {
  const body = llmsTxt(
    'a\n## b',
    [],
    [{ title: 'S', links: [{ title: '](https://example.org)', url: 'https://joulemark.dev/' }] }],
  );
  assert.match(body, /^> a ## b$/m);
  assert.match(body, /^- \[\\\]\(https:\/\/example\.org\)\]\(https:\/\/joulemark\.dev\/\)$/m);
});

test('serves llms.txt in every language', async () => {
  assert.equal(getStaticPaths().length, 2);
  const body = await GET({ props: { locale: 'de' } }).text();
  assert.match(body, /^# Joulemark\n/);
  assert.match(body, /nicht gemessen/);
  assert.match(body, /\[English\]\(https:\/\/joulemark\.dev\/llms\.txt\)/);
  assert.doesNotMatch(body, /components/);
});
