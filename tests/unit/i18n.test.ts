import assert from 'node:assert/strict';
import { test } from 'vitest';
import { listedLocales, localePath } from '../../src/lib/i18n-core.ts';

test('lists a community locale from 90 percent', () => {
  const base = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`k${i}`, 'v']));
  const share = (n: number) => Object.fromEntries(Object.entries(base).slice(0, n));
  assert.deepEqual(listedLocales({ en: base, fr: share(9), es: share(8) }), ['en', 'fr']);
});

test('builds locale paths', () => {
  assert.equal(localePath('en'), '/');
  assert.equal(localePath('de', 'components/'), '/de/components/');
});
