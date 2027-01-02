import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, test } from 'vitest';
import { generate, readPin } from '../../src/lib/samples.ts';

// A local repository stands in for `samples`: no network.
const root = mkdtempSync(join(tmpdir(), 'samples-'));
const source = join(root, 'source');
const folder = join(source, 'tasks', 'demo');
mkdirSync(join(folder, 'S'), { recursive: true });
const git = (...args: string[]) =>
  execFileSync(
    'git',
    ['-C', source, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args],
    { encoding: 'utf8' },
  ).trim();
const size = '{ args: ["1"], checks: [{ type: text, source: stdout, expected: S/out.txt }] }';
writeFileSync(
  join(folder, 'task.yaml'),
  `schema: "0.1.0"\nid: demo\nversion: 1.0.0\ncategory: core\ndescription: d\nalgorithm: a\nlibraries: []\nsizes:\n  S: ${size}\n  L: ${size}\n`,
);
writeFileSync(join(folder, 'README.md'), '# demo\n');
writeFileSync(join(folder, 'S', 'out.txt'), 'x'.repeat(4096));
git('init', '--quiet');
git('config', 'commit.gpgsign', 'false');
git('add', '.');
git('commit', '--quiet', '-m', 'test');
const commit = git('rev-parse', 'HEAD');

const options = {
  pinFile: join(root, 'pin.json'),
  outputFile: join(root, 'tasks.json'),
  cacheDirectory: join(root, 'cache.git'),
  ids: ['demo'],
  url: source,
};
writeFileSync(options.pinFile, JSON.stringify({ commit }));
afterAll(() => rmSync(root, { recursive: true, force: true }));

test('the data is written from the pinned commit, and again without the source', () => {
  generate(options);
  const first = readFileSync(options.outputFile, 'utf8');
  assert.equal(JSON.parse(first).source.commit, commit);
  assert.equal(JSON.parse(first).tasks.demo.category, 'core');
  assert.equal(JSON.parse(first).tasks.demo.expected, undefined);
  generate({ ...options, url: join(root, 'gone') });
  assert.equal(readFileSync(options.outputFile, 'utf8'), first);
});

test('a task the site does not know fails the build', () => {
  assert.throws(() => generate({ ...options, ids: ['demo', 'other'] }), /differ/);
});

test('only a full commit hash is a pin', () => {
  for (const text of ['null', '{}', '{"commit":"main"}', '{"commit":"--upload-pack=x"}'])
    assert.throws(() => readPin(text), /full commit hash/);
});
