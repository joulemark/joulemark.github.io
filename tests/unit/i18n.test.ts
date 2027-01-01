import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  completeness,
  listedLocales,
  localePath,
  RELEASED_LOCALES,
} from '../../src/lib/i18n-core.ts';

const read = (code: string) => JSON.parse(readFileSync(`src/i18n/${code}.json`, 'utf8'));

test('released locales are complete and have no unknown keys', () => {
  const base = read('en');
  for (const code of RELEASED_LOCALES) assert.equal(completeness(base, read(code)), 1, code);
  for (const file of readdirSync('src/i18n').filter((name) => name.endsWith('.json'))) {
    const keys = Object.keys(read(file.replace('.json', '')));
    assert.deepEqual(
      keys.filter((key) => !(key in base)),
      [],
      file,
    );
  }
});

test('lists a community locale from 90 percent', () => {
  const base = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`k${i}`, 'v']));
  const share = (n: number) => Object.fromEntries(Object.entries(base).slice(0, n));
  assert.deepEqual(listedLocales({ en: base, fr: share(9), es: share(8) }), ['en', 'fr']);
});

test('builds locale paths', () => {
  assert.equal(localePath('en'), '/');
  assert.equal(localePath('de', 'components/'), '/de/components/');
});

const codes = readdirSync('src/i18n')
  .filter((name) => name.endsWith('.json'))
  .map((name) => name.replace('.json', ''));

for (const code of codes) {
  test(`language file ${code} is valid`, () => {
    const base = read('en');
    const messages = read(code);
    assert.equal(Intl.getCanonicalLocales(code)[0], code, 'file name is a BCP 47 tag');
    assert.ok(messages['language.name'], 'needs its native name');
    const marks = (text: string) => (text.match(/\{\w+\}|\d+[.,]\d+|<[^>]+>/g) ?? []).length;
    for (const [key, value] of Object.entries(messages as Record<string, string>)) {
      assert.equal(typeof value, 'string', key);
      assert.equal(value, value.trim(), `${key}: surrounding spaces`);
      assert.equal(marks(value), marks(base[key]), `${key}: placeholders and numbers differ`);
    }
  });
}
