import assert from 'node:assert/strict';
import { test } from 'vitest';
import { resultSet } from '../../src/lib/languages.ts';
import { extent, parseResults, scaleEnd } from '../../src/lib/results.ts';

const tasks = { 'n-body': 'original', 'json-transform': 'practice', odd: 'unknown' };
const measured = {
  task: 'n-body',
  machine: 'm1',
  cores: 1,
  language: 'a',
  implementation: 'x',
  version: '1',
  status: 'current',
  energyJoules: 10,
  runs: [9, 10, 12],
  seconds: 2,
  peakMemoryMiB: 5,
  energyInterval: [9, 11],
  measured: '2027-01-01',
};
const pending = {
  task: 'n-body',
  machine: 'm1',
  cores: 1,
  language: 'b',
  implementation: 'x',
  version: '1',
  status: 'pending',
};
const dataset = (...results: unknown[]) => ({
  illustrative: true,
  machines: { m1: { name: 'M', cpu: 'C' }, bad: {} },
  languages: { a: 'A', b: 'B' },
  sizes: { 'n-body': 'L', odd: 'L' },
  results,
});

test('the sample is invented and valid', () => {
  assert.equal(resultSet.illustrative, true);
  assert.equal(resultSet.groups.length, 6);
});

test('only the same task, machine, and core count share a ranking', () => {
  const { groups } = parseResults(
    dataset(
      pending,
      { ...measured, language: 'b', version: '2', energyJoules: 10.5, runs: [10, 11] },
      measured,
      {
        ...measured,
        cores: 2,
      },
    ),
    tasks,
  );
  assert.deepEqual(
    groups.map((group) => [group.cores, group.entries.map((entry) => entry.status)]),
    [
      [1, ['current', 'current', 'pending']],
      [2, ['current']],
    ],
  );
  assert.equal(groups[0]?.entries[0]?.language, 'a');
});

test('historic results follow all others, whatever their energy', () => {
  const old = { ...measured, version: '0', status: 'historic', energyJoules: 1, runs: [1] };
  const { groups } = parseResults(
    dataset({ ...old, energyInterval: [1, 1] }, { ...measured, runtimeMode: 'JIT' }),
    tasks,
  );
  assert.deepEqual(
    groups[0]?.entries.map((entry) => [entry.status, entry.runtimeMode]),
    [
      ['current', 'JIT'],
      ['historic', undefined],
    ],
  );
});

test('unexpected data fails the build', () => {
  const invalid: unknown[] = [
    null,
    { ...dataset(), illustrative: 'yes' },
    { ...dataset(), machines: [] },
    { ...dataset(), languages: { 'A b': 'A' } },
    { ...dataset(), results: {} },
    dataset(1),
    dataset({ ...measured, task: 'toString' }),
    dataset({ ...measured, task: 'odd' }),
    dataset({ ...measured, task: 'json-transform' }),
    dataset({ ...measured, machine: 'm2' }),
    dataset({ ...measured, machine: 'bad' }),
    dataset({ ...measured, cores: 1.5 }),
    dataset({ ...measured, language: 'c' }),
    dataset({ ...measured, version: '' }),
    dataset({ ...measured, gcMode: 1 }),
    dataset({ ...measured, status: 'final' }),
    dataset({ ...pending, energyJoules: 1 }),
    dataset(measured, measured),
    dataset({ ...measured, seconds: 0 }),
    dataset({ ...measured, runs: undefined }),
    dataset({ ...measured, runs: [] }),
    dataset({ ...measured, runs: [10, -1] }),
    dataset({ ...measured, runs: [9, 11, 12] }),
    dataset({ ...measured, energyInterval: [11, 12] }),
    dataset({ ...measured, energyInterval: 'wide' }),
    dataset({ ...measured, measured: '2027-02-30' }),
    dataset({ ...measured, measured: '2027-13-01' }),
    dataset({ ...measured, measured: 'today' }),
  ];
  for (const input of invalid)
    assert.throws(() => parseResults(input, tasks), Error, JSON.stringify(input));
});

test('the extent covers runs and interval, and the scale starts a little above it', () => {
  const base = { ...measured, energyInterval: [9, 13] as [number, number] };
  assert.deepEqual(extent(base), [9, 13]);
  assert.deepEqual(extent({ ...base, runs: [8, 14] }), [8, 14]);
  assert.equal(scaleEnd([base, { ...base, runs: [21.8] }]), 25);
  assert.equal(scaleEnd([{ ...base, runs: [0.2], energyInterval: [0.1, 0.22] }]), 0.25);
});
