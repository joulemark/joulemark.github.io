import assert from 'node:assert/strict';
import { test } from 'vitest';
import { formatValue } from '../../src/i18n/index.ts';
import { datasetInput } from '../../src/lib/derive.ts';
import { factors } from '../../src/lib/factors.ts';
import { catalog, dataset, LANGUAGE_IDS, resultSet } from '../../src/lib/languages.ts';
import { measured, referenceCells, tableNames, variantName } from '../../src/lib/variant-table.ts';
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
  type Result,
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
  status: 'current',
  measured: '2027-01-01',
  runs: [1, 2, 3],
  energyJoules: value,
  seconds: value,
  peakMemoryMiB: value,
};
const data = {
  illustrative: true,
  reference: { language: 'x', variant: 'v' },
  machines: { m: { name: 'M', cpu: 'C' } },
  languages: { x: { name: 'X', headline: ['v'], variants: { v: variant } } },
  results: [result],
};

test('names what is wrong with a catalog', () => {
  assert.doesNotThrow(() => parseCatalog(data));
  const withVariant = (change: object) => ({
    ...data,
    languages: { x: { name: 'X', headline: ['v'], variants: { v: { ...variant, ...change } } } },
  });
  const withResult = (change: object) => ({ ...data, results: [{ ...result, ...change }] });
  const cases: [unknown, RegExp][] = [
    [null, /object/],
    [{ ...data, illustrative: 1 }, /illustrative/],
    [{ ...data, machines: [] }, /machines/],
    [{ ...data, machines: { m: { name: 'M' } } }, /cpu/],
    [{ ...data, languages: { x: { ...data.languages.x, headline: ['nope'] } } }, /headline/],
    [withVariant({ historic: true }), /headline/],
    [withResult({ status: 'pending' }), /unknown status/],
    [withResult({ status: 'historic' }), /historic/],
    [withResult({ measured: '2027-02-30' }), /date/],
    [withResult({ runs: [] }), /runs/],
    [withResult({ runs: [3, 3, 3] }), /median of "runs"/],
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

test('the start page is derived from the same data as the language pages', () => {
  assert.equal(catalog.illustrative, true);
  assert.equal(dataset.reference, 'c-gcc');
  assert.deepEqual(Object.values(dataset.languages), [
    'C (GCC)',
    'C (Clang)',
    'Language A',
    'Language B',
    'Language C',
  ]);
  const found = dataset.results.find((r) => r.language === 'language-a' && r.task === 'n-body');
  const source = catalog.results.find(
    (r) => r.language === 'language-a' && r.variant === 'jit' && r.task === 'n-body',
  );
  assert.equal(found?.energyJoules, source?.energyJoules.median);
  // A language without every task of a category has no factor there.
  assert.ok(!factors(dataset, 'original').some((row) => row.id === 'language-c'));
  assert.ok(factors(dataset, 'practice').some((row) => row.id === 'language-c'));
});

test('every language with data is in the results table and on the start page', () => {
  const listed = resultSet.groups.flatMap((group) => group.entries.map((entry) => entry.language));
  assert.deepEqual([...new Set(listed)].toSorted(), LANGUAGE_IDS.toSorted());
  for (const id of LANGUAGE_IDS) assert.ok(groups(catalog, id).length > 0, id);
});

test('only current results count on the start page', () => {
  const old = parseCatalog({
    ...data,
    results: [{ ...result, status: 'outdated' }],
  });
  assert.deepEqual(datasetInput(old, {}).results, []);
});

test('rows of a table name only what tells them apart', () => {
  const t = (key: string) => (key === 'variant.gc' ? 'GC {mode}' : key);
  const row = (id: string, change: Partial<Variant>, status: string) => ({
    id,
    variant: { ...variant, ...change },
    result: { ...result, status } as Result,
  });
  const { shared, named } = tableNames(t, [
    row('a', {}, 'current'),
    row('b', { runtimeMode: 'AOT' }, 'outdated'),
  ]);
  assert.equal(shared, 'variant.cores');
  assert.deepEqual(
    named.map(({ name }) => name),
    ['I 1\nJIT', 'I 1\nAOT\n(results.status.outdated)'],
  );
  assert.deepEqual(tableNames(t, []), { shared: '', named: [] });
});

test('the reference is looked up in the same group only', () => {
  const group = { task: 'n-body', size: 'L', machine: 'sample-machine' } as const;
  const found = referenceResult(catalog, group);
  assert.equal(found?.variant, 'gcc');
  assert.equal(referenceResult(catalog, { ...group, machine: 'other' }), undefined);
  const row = rows(catalog, 'language-a', group)[0];
  assert.ok(row);
  const t = (key: string) => key;
  assert.equal(referenceCells('en', t, 'name', row, undefined)[2], '–');
});

test('values and variant names follow the locale', () => {
  assert.equal(formatValue('de', 12.345), '12,3');
  assert.equal(measured('en', value), '2\n(1–3)');
  const t = (key: string) => (key === 'variant.gc' ? 'GC {mode}' : '{count} cores');
  assert.equal(variantName(t, { ...variant, gcMode: 'server' }), 'I 1, JIT, GC server, 1 cores');
  assert.equal(variantName(t, variant), 'I 1, JIT, 1 cores');
});

test('a task without results counts for real data, not for invented data', () => {
  const tasks = { 'n-body': 'original', 'spectral-norm': 'original' } as const;
  assert.deepEqual(Object.keys(datasetInput(catalog, tasks).tasks), ['n-body']);
  const real = datasetInput({ ...catalog, illustrative: false }, tasks);
  assert.deepEqual(Object.keys(real.tasks), ['n-body', 'spectral-norm']);
});
