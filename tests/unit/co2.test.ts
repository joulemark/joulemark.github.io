import assert from 'node:assert/strict';
import { test } from 'vitest';
import input from '../../src/data/co2-factors.json';
import { co2Grams, kilowattHours, parseEmissionData } from '../../src/lib/co2.ts';

test('the estimate follows J / 3,600,000 * g per kWh', () => {
  assert.equal(kilowattHours(3_600_000), 1);
  assert.equal(co2Grams(7_200_000, 178), 356);
});

test('the shipped factor is the EU-27 value of 2024', () => {
  assert.deepEqual(parseEmissionData(input).factor, {
    region: 'eu-27',
    year: 2024,
    gramsPerKwh: 183,
  });
});

test('a factor without source, region, year, or value fails', () => {
  const { source, factor } = input;
  const bad: unknown[] = [
    null,
    { factor },
    { source },
    { source: { ...source, url: '' }, factor },
    { source: { ...source, url: 'javascript:alert(1)' }, factor },
    { source, factor: { ...factor, region: 'xx' } },
    { source, factor: { ...factor, year: '2024' } },
    { source, factor: { ...factor, gramsPerKwh: 0 } },
  ];
  for (const value of bad) assert.throws(() => parseEmissionData(value), JSON.stringify(value));
});
