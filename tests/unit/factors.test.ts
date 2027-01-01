import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'vitest';
import { factors, parseDataset, type Dataset } from '../../src/lib/factors.ts';

const row = (data: Dataset, category: 'original' | 'practice', id: string) => {
  const found = factors(data, category).find((entry) => entry.id === id);
  assert.ok(found, id);
  return found;
};
const result = (task: string, language: string, value: number) => ({
  task,
  language,
  energyJoules: value,
  seconds: value,
  peakMemoryMiB: value,
});
const data: Dataset = {
  illustrative: true,
  reference: 'c',
  languages: { c: 'C', x: 'X', partial: 'Partial' },
  tasks: { one: 'original', two: 'original', three: 'practice' },
  results: [
    result('one', 'c', 10),
    result('two', 'c', 10),
    result('one', 'x', 20),
    result('two', 'x', 80),
    result('one', 'partial', 10),
    result('three', 'c', 1),
    result('three', 'x', 100),
  ],
};

test('uses the geometric mean of the ratios to the reference', () => {
  const x = row(data, 'original', 'x');
  assert.ok(Math.abs(x.energy - 4) < 1e-9);
  assert.ok(Math.abs(x.overall - 4) < 1e-9);
  assert.equal(x.co2, x.energy);
});

test('lists only languages with every task of the category', () => {
  assert.deepEqual(
    factors(data, 'original').map((row) => row.id),
    ['c', 'x'],
  );
});

test('never mixes categories, and an empty category has no rows', () => {
  assert.ok(Math.abs(row(data, 'practice', 'x').energy - 100) < 1e-9);
  assert.deepEqual(factors(data, 'core'), []);
});

test('rejects invalid data', () => {
  assert.throws(() => parseDataset({ ...data, reference: 'toString' }));
  assert.throws(() => parseDataset({ ...data, results: [result('one', 'c', 0)] }));
  assert.throws(() => parseDataset({ ...data, results: [result('one', 'nope', 1)] }));
  assert.throws(() =>
    parseDataset({ ...data, results: [result('one', 'c', 1), result('one', 'c', 2)] }),
  );
});

test('accepts the sample data and it is marked as illustrative', () => {
  const sample = JSON.parse(readFileSync('src/data/sample.json', 'utf8'));
  assert.equal(parseDataset(sample).illustrative, true);
});

test('names what is wrong with a dataset', () => {
  const cases: [unknown, RegExp][] = [
    [null, /object/],
    [[], /object/],
    [{ ...data, illustrative: 'yes' }, /illustrative/],
    [{ ...data, languages: { c: 1 } }, /languages/],
    [{ ...data, reference: 1 }, /reference/],
    [{ ...data, tasks: { one: 'other' } }, /tasks/],
    [{ ...data, results: {} }, /list/],
    [{ ...data, results: [null] }, /object/],
    [{ ...data, results: [result('nope', 'c', 1)] }, /Unknown task/],
    [{ ...data, results: [result('one', 'c', Number.NaN)] }, /positive/],
  ];
  for (const [input, message] of cases) assert.throws(() => parseDataset(input), message);
});
