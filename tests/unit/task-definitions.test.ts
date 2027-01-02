import assert from 'node:assert/strict';
import { test } from 'vitest';
import { parseTask } from '../../src/lib/task-definitions.ts';

const yaml = (sizes: string, head = 'id: demo\nversion: 1.0.0\ncategory: original') =>
  `schema: "0.1.0"\n${head}\ndescription: d\nalgorithm: a\nlibraries: []\nsizes:\n${sizes}`;
const size = (name: string, extra = 'args: ["10"]', check = 'type: text, expected: S/out.txt') =>
  `  ${name}:\n    ${extra}\n    checks:\n      - { source: stdout, ${check} }\n`;
const both = size('S') + size('L');
const files: Record<string, string> = { 'S/out.txt': '42\n', 'S/in.txt': 'dt 0.01\n' };
const read = (path: string) => files[path];
const parse = (definition: string, readme = '') => parseTask('demo', definition, readme, read);

const readme = [
  '# demo',
  '## Constants',
  '`DAYS = 365.24`, and `DAYS = 365.24` again. `x` alone.',
  '| Body | mass |',
  '|---|---|',
  '| Sun | 1 |',
  'text',
  '| Not | part |',
  '## Algorithm',
  '`dt = 0.01`, but not `d = a - b` or `n <= 12`.',
].join('\n');

test('the facts come from the definition and the README', () => {
  const task = parse(yaml(both), readme);
  assert.deepEqual(task.constants, ['DAYS = 365.24', 'dt = 0.01']);
  assert.deepEqual(task.table, [
    ['Body', 'mass'],
    ['Sun', '1'],
  ]);
  assert.deepEqual(task.sizes[0], {
    name: 'S',
    value: '10',
    args: ['10'],
    checks: [{ type: 'text' }],
  });
  assert.equal(task.expected, '42');
  assert.equal(parse(yaml(both)).table, undefined);
});

test('a size with standard input takes its number from the README, or has none', () => {
  const extra = 'args: []\n    stdin: S/in.txt';
  const check = 'type: json, expected: S/out.txt, tolerance: 0';
  const definition = yaml(size('S', extra, check) + size('L', extra.replace('S/', 'L/'), check));
  const task = parse(definition, '## Files\n\n| Size | Orders |\n|---|---|\n| S | 1,000 |\n');
  assert.equal(task.sizes[0]?.value, '1000');
  assert.deepEqual(task.sizes[0]?.stdin, { path: 'S/in.txt', content: 'dt 0.01' });
  // Too large to be shown: linked only.
  assert.deepEqual(task.sizes[1]?.stdin, { path: 'L/in.txt' });
  assert.equal(task.sizes[1]?.value, undefined);
  assert.equal(task.expected, undefined);
});

test('anything unexpected fails', () => {
  const head = 'id: demo\nversion: 1.0.0\ncategory: original';
  const cases: [string, string, string?][] = [
    ['not a mapping', '- a'],
    ['unknown key', `${yaml(both)}extra: 1\n`],
    ['unsupported schema', yaml(both).replace('0.1.0', '9.0.0')],
    ['does not match', yaml(both, head.replace('demo', 'other'))],
    ['invalid version', yaml(both, head.replace('1.0.0', 'one'))],
    ['unknown category', yaml(both, head.replace('original', 'fun'))],
    ['S and L are required', yaml(size('S'))],
    ['invalid arguments', yaml(size('S', 'args: ["<\\u00e9>"]') + size('L'))],
    ['not a whole number', yaml(size('S', 'args: ["1e3"]') + size('L'))],
    ['invalid stdin path', yaml(size('S', 'args: []\n    stdin: ../x') + size('L'))],
    ['no checks', yaml('  S: { args: [], checks: [] }\n' + size('L'))],
    ['unknown type', yaml(size('S', undefined, 'type: nope') + size('L'))],
    ['missing source', yaml('  S: { args: [], checks: [{ type: text }] }\n' + size('L'))],
    ['invalid path', yaml(size('S', undefined, 'type: text, expected: /etc/x') + size('L'))],
    ['invalid tolerance', yaml(size('S', undefined, 'type: numbers, tolerance: -1') + size('L'))],
    ['no tolerance', yaml(size('S', undefined, 'type: numbers') + size('L'))],
    ['constant', yaml(both), '## Constants\n`a = é`'],
    ['table', yaml(both), '## Constants\n| a | b |\n| <img> | 1 |'],
    ['Alias resolution', `a: &a 1\nb: *a\n`],
  ];
  for (const [reason, definition, text] of cases)
    assert.throws(() => parse(definition, text), new RegExp(reason), reason);
  assert.throws(
    () => parseTask('demo', yaml(both), '', () => '\u0007'),
    /unexpected characters in the expected output/,
  );
});
