import assert from 'node:assert/strict';
import { test } from 'vitest';
import {
  formatFactor,
  localeStaticPaths,
  locales,
  nativeName,
  translator,
} from '../../src/i18n/index.ts';
import { listedLocales, localePath } from '../../src/lib/i18n-core.ts';
import { PAGES } from '../../src/lib/pages.ts';
import { TASK_IDS } from '../../src/lib/tasks.ts';

test('translates and falls back to English', () => {
  assert.equal(translator('de')('nav.home'), 'Start');
  assert.equal(translator('xx')('nav.home'), 'Home');
});

test('names languages in their own language', () => {
  assert.equal(nativeName('de'), 'Deutsch');
  assert.equal(nativeName('xx'), 'xx');
});

test('formats factors with two decimals', () => {
  assert.equal(formatFactor('en', 2), '2.00');
  assert.equal(formatFactor('de', 1.555), '1,56');
});

test('builds one static path per locale, with English at the root', () => {
  assert.deepEqual(locales, ['en', 'de']);
  assert.deepEqual(
    localeStaticPaths().map((path) => path.params.lang),
    [undefined, 'de'],
  );
});

test('has a page for every task', () => {
  for (const id of TASK_IDS) assert.ok(PAGES.includes(`tasks/${id}/`), id);
});

test('needs the default locale and sorts it first', () => {
  assert.throws(() => listedLocales({ de: {} }));
  assert.deepEqual(listedLocales({ de: {}, en: {} }), ['en', 'de']);
  assert.equal(localePath('de', 'components/'), '/de/components/');
});
