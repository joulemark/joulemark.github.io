import assert from 'node:assert/strict';
import { test } from 'vitest';
import { insights } from '../../src/lib/insights.ts';
import { catalog } from '../../src/lib/languages.ts';
import type { Catalog, Variant } from '../../src/lib/variants.ts';

const variant = (extra: Partial<Variant> = {}): Variant => ({
  implementation: 'x',
  version: '1',
  runtimeMode: 'JIT',
  cores: 1,
  historic: false,
  ...extra,
});
/** One group; every entry is a variant with its energy. */
const of = (languages: Record<string, [Variant, number][]>): Catalog => ({
  illustrative: true,
  reference: { language: 'a', variant: 'v0' },
  machines: { m: 'M' },
  languages: Object.fromEntries(
    Object.entries(languages).map(([id, list]) => [
      id,
      { name: id, variants: Object.fromEntries(list.map(([v], index) => [`v${index}`, v])) },
    ]),
  ),
  results: Object.entries(languages).flatMap(([language, list]) =>
    list.map(([, energy], index) => {
      const value = (median: number) => ({ median, low: median - 0.5, high: median + 0.5 });
      return {
        language,
        variant: `v${index}`,
        task: 'n-body' as const,
        size: 'L' as const,
        machine: 'm',
        energyJoules: value(energy),
        seconds: value(energy / 10),
        peakMemoryMiB: value(1),
      };
    }),
  ),
});

test('the sample answers all four questions for one task, size, and machine', () => {
  const found = insights(catalog);
  assert.deepEqual(
    Object.entries(found).map(([id, insight]) => [id, insight.group.task, insight.claim]),
    [
      ['energyTime', 'n-body', 'lower'],
      ['versions', 'n-body', 'lower'],
      ['execution', 'n-body', 'lower'],
      ['cores', 'n-body', 'tradeoff'],
    ],
  );
});

test('overlapping intervals are no difference', () => {
  const two = (a: number, b: number) => insights(of({ a: [[variant(), a]], b: [[variant(), b]] }));
  assert.equal(two(10, 20).energyTime?.claim, 'lower');
  assert.equal(two(10, 10.5).energyTime?.claim, undefined);
  const jitAot = (jit: number, aot: number) =>
    insights(
      of({
        a: [
          [variant({ runtimeMode: 'AOT' }), aot],
          [variant(), jit],
        ],
      }),
    ).execution;
  assert.equal(jitAot(20, 10)?.claim, 'lower');
  assert.equal(jitAot(10, 20)?.claim, 'higher');
  assert.equal(jitAot(10, 10)?.claim, 'same');
  assert.equal(jitAot(20, 10)?.lead.variant.runtimeMode, 'JIT');
});

test('versions are ordered as numbers, and an outdated one gets no verdict', () => {
  const found = (historic: boolean) =>
    insights(
      of({
        a: [
          [variant({ version: '10.0' }), 10],
          [variant({ version: '9.0', historic }), 20],
        ],
      }),
    ).versions;
  assert.deepEqual(
    found(false)?.points.map((point) => point.variant.version),
    ['9.0', '10.0'],
  );
  assert.equal(found(false)?.claim, 'lower');
  assert.equal(found(true)?.claim, undefined);
});

test('core counts are compared for one variant', () => {
  const claim = (one: number, four: number) =>
    insights(
      of({
        a: [
          [variant(), one],
          [variant({ cores: 4 }), four],
        ],
      }),
    ).cores?.claim;
  assert.equal(claim(20, 10), 'lower');
  assert.equal(claim(10, 20), 'higher');
  assert.equal(claim(10, 10), 'same');
});

test('a question without data is left out', () => {
  assert.deepEqual(insights(of({ a: [] })), {});
  assert.deepEqual(
    insights(of({ a: [[variant(), 1]], b: [[variant({ historic: true }), 2]] })),
    {},
  );
});
