import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'vitest';
import { completeness, LISTING_THRESHOLD, parseLocale } from '../../src/lib/i18n-core.ts';

const read = (code: string) =>
  parseLocale(code, JSON.parse(readFileSync(`src/i18n/${code}.json`, 'utf8')));
const codes = readdirSync('src/i18n')
  .filter((name) => name.endsWith('.json'))
  .map((name) => name.replace('.json', ''));
const base = read('en').messages;
const marks = (text = '') => (text.match(/\{\w+\}|\d+[.,]\d+|<[^>]+>/g) ?? []).length;

test('English and German are project languages', () => {
  for (const code of ['en', 'de']) assert.equal(read(code).meta.maintenance, 'project', code);
});

for (const code of codes) {
  test(`language file ${code} is valid`, () => {
    const { meta, messages } = read(code);
    assert.equal(Intl.getCanonicalLocales(code)[0], code, 'file name is a BCP 47 tag');
    for (const [key, value] of Object.entries(messages)) {
      assert.ok(key in base, `${key}: unknown key`);
      assert.equal(value, value.trim(), `${key}: surrounding spaces`);
      assert.equal(marks(value), marks(base[key]), `${key}: placeholders and numbers differ`);
    }
    const share = completeness(base, messages);
    if (meta.maintenance === 'project') assert.equal(share, 1, 'project languages are complete');
    // Once released, a language stays listed even if new texts lower its share.
    if (share >= LISTING_THRESHOLD) assert.ok(meta.released, 'set "released": true');
  });
}
