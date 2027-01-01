import assert from 'node:assert/strict';
import { test } from 'vitest';
import { listedLocales, localePath, parseLocale } from '../../src/lib/i18n-core.ts';

const meta = { name: 'X', maintenance: 'community', released: true, direction: 'ltr' };
const locale = (released: boolean) => parseLocale('xx', { $meta: { ...meta, released } });

test('lists released locales, whatever their share', () => {
  assert.deepEqual(listedLocales({ fr: locale(true), en: locale(true), es: locale(false) }), [
    'en',
    'fr',
  ]);
});

test('needs a released default locale', () => {
  assert.throws(() => listedLocales({ fr: locale(true) }));
  assert.throws(() => listedLocales({ en: locale(false) }));
});

test('rejects broken language files', () => {
  const cases: [unknown, RegExp][] = [
    [null, /object/],
    [{}, /\$meta/],
    [{ $meta: { ...meta, name: ' ' } }, /name/],
    [{ $meta: { ...meta, maintenance: 'x' } }, /maintenance/],
    [{ $meta: { ...meta, released: 'yes' } }, /released/],
    [{ $meta: { ...meta, direction: 'up' } }, /direction/],
    [{ $meta: meta, key: 1 }, /message/],
  ];
  for (const [input, message] of cases) assert.throws(() => parseLocale('xx', input), message);
});

test('builds locale paths', () => {
  assert.equal(localePath('en'), '/');
  assert.equal(localePath('de', 'components/'), '/de/components/');
});
