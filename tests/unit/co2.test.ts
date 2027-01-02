import assert from 'node:assert/strict';
import { test } from 'vitest';
import input from '../../src/data/co2-factors.json';
import { co2Grams, kilowattHours, parseFactors } from '../../src/lib/co2.ts';

test('the estimate follows J / 3,600,000 * g per kWh', () => {
  assert.equal(kilowattHours(3_600_000), 1);
  assert.equal(co2Grams(7_200_000, 178), 356);
});

test('the shipped factors are complete', () => {
  assert.deepEqual(
    parseFactors(input).factors.map((factor) => factor.region),
    ['eu', 'de'],
  );
});

test('a factor without source, region, year, or value fails', () => {
  const { source, factors } = input;
  const factor = factors[0];
  const bad: unknown[] = [
    null,
    { factors },
    { source: { ...source, url: '' }, factors },
    { source: { ...source, url: 'javascript:alert(1)' }, factors },
    { source, factors: [] },
    { source, factors: [null] },
    { source, factors: [{ ...factor, region: 'xx' }] },
    { source, factors: [{ ...factor, year: '2025' }] },
    { source, factors: [{ ...factor, gramsPerKwh: 0 }] },
    { source, factors: [{ ...factor, earlyEstimate: undefined }] },
  ];
  for (const value of bad) assert.throws(() => parseFactors(value), JSON.stringify(value));
});
