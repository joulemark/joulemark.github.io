import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'vitest';
import { formatValue } from '../../src/i18n/index.ts';
import { catalog, LANGUAGE_IDS } from '../../src/lib/languages.ts';
import { measured, referenceCells, variantName } from '../../src/lib/variant-table.ts';
import {
  differsOnlyIn,
  groups,
  languageName,
  machineName,
  parseCatalog,
  ratio,
  referenceResult,
  rows,
  statePath,
  states,
  type Variant,
} from '../../src/lib/variants.ts';

const variant: Variant = {
  implementation: 'I',
  version: '1',
  runtimeMode: 'JIT',
  cores: 1,
  historic: false,
};
const value = { median: 2, low: 1, high: 3 };
const result = {
  language: 'x',
  variant: 'v',
  task: 'n-body',
  size: 'L',
  machine: 'm',
  energyJoules: value,
  seconds: value,
  peakMemoryMiB: value,
};
const data = {
  illustrative: true,
  reference: { language: 'x', variant: 'v' },
  machines: { m: 'M' },
  languages: { x: { name: 'X', variants: { v: variant } } },
  results: [result],
};

test('names what is wrong with a catalog', () => {
  assert.doesNotThrow(() => parseCatalog(data));
  const withVariant = (change: object) => ({
    ...data,
    languages: { x: { name: 'X', variants: { v: { ...variant, ...change } } } },
  });
  const withResult = (change: object) => ({ ...data, results: [{ ...result, ...change }] });
  const cases: [unknown, RegExp][] = [
    [null, /object/],
    [{ ...data, illustrative: 1 }, /illustrative/],
    [{ ...data, machines: [] }, /machines/],
    [{ ...data, machines: { m: '' } }, /machines/],
    [{ ...data, languages: { '../x': {} } }, /invalid id/],
    [{ ...data, languages: { x: {} } }, /name/],
    [{ ...data, languages: { x: { name: 'X' } } }, /object/],
    [{ ...data, languages: { x: { name: 'X', variants: { v: 1 } } } }, /object/],
    [withVariant({ version: 1 }), /texts/],
    [withVariant({ gcMode: 1 }), /gcMode/],
    [withVariant({ cores: 1.5 }), /cores/],
    [withVariant({ historic: 'no' }), /historic/],
    [{ ...data, reference: null }, /reference/],
    [{ ...data, reference: { language: 'x', variant: 'toString' } }, /reference/],
    [{ ...data, results: {} }, /list/],
    [{ ...data, results: [1] }, /object/],
    [withResult({ variant: 'toString' }), /unknown language or variant/],
    [withResult({ task: 'nope' }), /unknown task/],
    [withResult({ size: 'M' }), /unknown size/],
    [withResult({ machine: 'toString' }), /unknown machine/],
    [withResult({ seconds: 1 }), /positive/],
    [withResult({ seconds: { median: 1, low: 2, high: 3 } }), /within/],
    [{ ...data, results: [result, result] }, /Duplicate/],
    [{ ...data, results: [] }, /no results/],
  ];
  for (const [input, message] of cases) assert.throws(() => parseCatalog(input), message);
});

test('overlapping intervals are no clear difference', () => {
  const base = { median: 10, low: 9, high: 11 };
  assert.equal(ratio(base, { median: 11.5, low: 11, high: 12 }), null);
  assert.equal(ratio(base, { median: 8.5, low: 8, high: 9 }), null);
  assert.equal(ratio(base, { median: 20, low: 19, high: 21 }), 2);
  assert.equal(ratio(base, { median: 5, low: 4, high: 6 }), 0.5);
});

test('a comparison changes one property only', () => {
  assert.ok(differsOnlyIn(variant, { ...variant, cores: 8 }, 'cores'));
  assert.ok(!differsOnlyIn(variant, { ...variant, cores: 8, version: '2' }, 'cores'));
  assert.ok(!differsOnlyIn(variant, variant, 'cores'));
  const other = { ...variant, implementation: 'J', version: '9' };
  assert.ok(differsOnlyIn(variant, other, 'implementation'));
  assert.ok(!differsOnlyIn(variant, other, 'version'));
});

test('the default state is the comparison page, every other state has its own path', () => {
  for (const id of LANGUAGE_IDS) {
    const paths = states(catalog, id).map((state) => statePath(catalog, id, state));
    assert.equal(paths[0], '');
    assert.equal(new Set(paths).size, paths.length);
  }
  assert.throws(() => languageName(catalog, 'nope'), /Unknown language/);
  assert.equal(machineName(catalog, 'nope'), 'nope');
  assert.deepEqual(groups(catalog, 'nope'), []);
  assert.deepEqual(rows(catalog, 'nope', { task: 'n-body', size: 'L', machine: 'm' }), []);
  assert.deepEqual(states(catalog, 'nope'), []);
});

test('the sample data is illustrative and agrees with the start page', () => {
  assert.equal(catalog.illustrative, true);
  const sample = JSON.parse(readFileSync('src/data/sample.json', 'utf8'));
  const variants: Record<string, [string, string]> = {
    'c-gcc': ['c', 'gcc'],
    'c-clang': ['c', 'clang'],
    'language-a': ['language-a', 'jit'],
    'language-b': ['language-b', 'interpreter'],
  };
  for (const entry of sample.results) {
    const [language, id] = variants[entry.language] ?? [];
    const found = catalog.results.find(
      (r) => r.language === language && r.variant === id && r.task === entry.task && r.size === 'L',
    );
    for (const metric of ['energyJoules', 'seconds', 'peakMemoryMiB'] as const)
      assert.equal(found?.[metric].median, entry[metric], `${entry.language} ${entry.task}`);
  }
});

test('the reference is looked up in the same group only', () => {
  const group = { task: 'n-body', size: 'L', machine: 'sample-machine' } as const;
  const found = referenceResult(catalog, group);
  assert.equal(found?.variant, 'gcc');
  assert.equal(referenceResult(catalog, { ...group, machine: 'other' }), undefined);
  const row = rows(catalog, 'language-a', group)[0];
  assert.ok(row);
  const t = (key: string) => key;
  assert.equal(referenceCells('en', t, row, undefined)[2], '–');
});

test('values and variant names follow the locale', () => {
  assert.equal(formatValue('de', 12.345), '12,3');
  assert.equal(measured('en', 'seconds', value), '2 s (1–3)');
  const t = (key: string) => (key === 'variant.gc' ? 'GC {mode}' : '{count} cores');
  assert.equal(variantName(t, { ...variant, gcMode: 'server' }), 'I 1, JIT, GC server, 1 cores');
  assert.equal(variantName(t, variant), 'I 1, JIT, 1 cores');
});
