import assert from 'node:assert/strict';
import { test } from 'vitest';
import { comparisons } from '../../src/lib/explorer.ts';
import type { Group, ResultSet } from '../../src/lib/results.ts';

const measurement = {
  energyJoules: 10,
  runs: [9, 10, 11],
  seconds: 1,
  peakMemoryMiB: 1,
  energyInterval: [9.5, 10.5] as [number, number],
  measured: '2027-01-01',
};
const entry = { implementation: 'x', version: '1', status: 'current' as const };
const group: Group = {
  task: 'n-body',
  category: 'original',
  size: 'L',
  machineId: 'm1',
  machine: { name: 'M', cpu: 'C' },
  cores: 1,
  entries: [
    { ...entry, language: 'a', measurement },
    { ...entry, language: 'b', status: 'pending' },
    { ...entry, language: 'unnamed', runtimeMode: 'JIT', measurement },
    { ...entry, language: 'a', version: '0', status: 'historic', measurement },
  ],
};

test('a comparison holds the measured results of one group', () => {
  const data: ResultSet = {
    illustrative: true,
    languages: { a: 'A', b: 'B' },
    groups: [
      group,
      { ...group, cores: 2, entries: [{ ...entry, language: 'b', status: 'pending' }] },
    ],
  };
  const [only, ...rest] = comparisons(data);
  assert.equal(rest.length, 0, 'a group without measurements is left out');
  assert.equal(only?.id, 'n-body.m1.1');
  assert.equal(only.end, 15);
  assert.deepEqual(
    only.rows.map((row) => [row.id, row.name, row.extent]),
    [
      ['a/x/1', 'A, x 1', [9, 11]],
      ['unnamed/x/1/JIT', 'unnamed, x 1', [9, 11]],
    ],
  );
});
