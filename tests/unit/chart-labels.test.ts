import assert from 'node:assert/strict';
import { test } from 'vitest';
import { placeLabels } from '../../src/lib/chart-labels.ts';

const axes = { yEnd: 'Energy (J): 30', xStart: '0', xEnd: 'Time (s): 2' };

test('a label with room sits above its marker', () => {
  const { labels, height } = placeLabels(
    [
      { x: 10, y: 20, text: 'A' },
      { x: 90, y: 80, text: 'B' },
    ],
    axes,
  );
  assert.deepEqual(labels, [
    { anchor: 'start', dy: -14 },
    { anchor: 'end', dy: -14 },
  ]);
  assert.equal(height, 229);
});

test('colliding labels move apart and are tied to their markers', () => {
  const { labels } = placeLabels(
    [
      { x: 50, y: 50, text: 'Language B' },
      { x: 50, y: 50, text: 'Language C' },
      { x: 50, y: 50, text: 'Language D' },
    ],
    axes,
  );
  assert.deepEqual(labels, [
    { anchor: 'middle', dy: -14 },
    { anchor: 'middle', dy: 24, leader: [7, 9] },
    { anchor: 'middle', dy: -34, leader: [-7, -29] },
  ]);
});

test('a crowded plot continues below the axis texts', () => {
  const points = Array.from({ length: 16 }, () => ({ x: 50, y: 50, text: 'Language' }));
  const { labels, height } = placeLabels(points, axes);
  assert.equal(new Set(labels.map((label) => label.dy)).size, points.length);
  assert.ok(height > 229);
});
