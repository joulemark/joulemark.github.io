// Fetches `samples` at the pinned commit and writes the task facts the site is built from. Git checks
// every object against the commit hash; no file of the repository is checked out or executed.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { MAX_SHOWN_BYTES, parseTask, type TaskData } from './task-definitions.ts';

export const REPOSITORY = 'joulemark/samples';

export interface Options {
  pinFile: string;
  outputFile: string;
  /** Bare repository that keeps the fetched commit, so later runs work offline. */
  cacheDirectory: string;
  /** Task ids in site order. */
  ids: readonly string[];
  url?: string;
}

export function readPin(text: string): string {
  const input: unknown = JSON.parse(text);
  const commit = (input as { commit?: unknown } | null)?.commit;
  if (typeof commit !== 'string' || !/^[0-9a-f]{40}$/.test(commit))
    throw new Error('The samples pin must be a full commit hash');
  return commit;
}

export function generate({ pinFile, outputFile, cacheDirectory, ids, url }: Options): void {
  const commit = readPin(readFileSync(pinFile, 'utf8'));
  const git = (...args: string[]) =>
    execFileSync('git', ['--git-dir', cacheDirectory, ...args], {
      encoding: 'utf8',
      maxBuffer: 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  const has = () => {
    try {
      git('cat-file', '-e', `${commit}^{commit}`);
      return true;
    } catch {
      return false;
    }
  };

  if (!existsSync(cacheDirectory))
    execFileSync('git', ['init', '--quiet', '--bare', cacheDirectory]);
  if (!has())
    git(
      '-c',
      'transfer.fsckObjects=true',
      'fetch',
      '--quiet',
      '--depth=1',
      '--no-tags',
      url ?? `https://github.com/${REPOSITORY}.git`,
      commit,
    );

  const found = git('ls-tree', '--name-only', commit, 'tasks/')
    .split('\n')
    .filter(Boolean)
    .map((path) => path.slice('tasks/'.length));
  if ([...found].sort().join() !== [...ids].sort().join())
    throw new Error(
      `The tasks of ${REPOSITORY} (${found.join(', ')}) differ from those of the site`,
    );

  const data: TaskData = {
    source: { repository: REPOSITORY, commit },
    tasks: Object.fromEntries(
      ids.map((id) => {
        const read = (path: string) => {
          const object = `${commit}:tasks/${id}/${path}`;
          return Number(git('cat-file', '-s', object)) > MAX_SHOWN_BYTES
            ? undefined
            : git('cat-file', 'blob', object);
        };
        const text = (path: string) => git('cat-file', 'blob', `${commit}:tasks/${id}/${path}`);
        return [id, parseTask(id, text('task.yaml'), text('README.md'), read)];
      }),
    ),
  };
  writeFileSync(outputFile, `${JSON.stringify(data, null, 2)}\n`);
}
