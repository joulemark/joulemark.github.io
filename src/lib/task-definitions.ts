// Reads the task definitions of `samples`. They are external input: everything is checked, nothing is
// executed, and only the checked facts are passed on.
import { parse } from 'yaml';

export const CHECK_TYPES = ['equals', 'text', 'numbers', 'json', 'sha256'] as const;
export type CheckType = (typeof CHECK_TYPES)[number];
const SIZE_NAMES = ['S', 'M', 'L'] as const;
const CATEGORIES = ['original', 'core', 'practice'];
/** Longer files are linked instead of shown. */
export const MAX_SHOWN_BYTES = 2048;

export interface TaskSize {
  name: (typeof SIZE_NAMES)[number];
  /** The number that sets the amount of work, without separators. */
  value?: string;
  args: string[];
  /** File in the task folder that is passed on standard input. */
  stdin?: { path: string; content?: string };
  checks: { type: CheckType; tolerance?: string }[];
}

export interface Task {
  category: string;
  version: string;
  constants: string[];
  /** Table of starting values from the README, headings first. */
  table?: string[][];
  sizes: TaskSize[];
  /** Expected standard output of size S, if it is short text. */
  expected?: string;
}

export interface TaskData<Id extends string = string> {
  source: { repository: string; commit: string };
  tasks: Record<Id, Task>;
}

/** Reads a file of the task folder; `undefined` when it is too large to be shown. */
export type ReadFile = (path: string) => string | undefined;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isPath = (value: unknown): value is string =>
  typeof value === 'string' && /^[SML]\/[A-Za-z0-9_-][A-Za-z0-9._-]{0,127}$/.test(value);
// Printable ASCII, tabs, and line feeds: what constants, numbers, and expected output consist of.
const isPlain = (value: string) => /^[\t\n\x20-\x7e]*$/.test(value);

function record(value: unknown, keys: string[], where: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error(`${where}: not a mapping`);
  const unknown = Object.keys(value).find((key) => !keys.includes(key));
  if (unknown !== undefined) throw new Error(`${where}: unknown key "${unknown}"`);
  return value;
}

/** The lines below `## <title>`, up to the next section. */
function section(readme: string, title: string): string {
  const part = readme.split(/^## /m).find((text) => text.split('\n', 1)[0]?.trim() === title);
  return part ?? '';
}

const codeSpans = (text: string) => Array.from(text.matchAll(/`([^`\n]+)`/g), (m) => m[1] ?? '');

/** The first table of a section as rows of cells, without the separator line. */
function table(text: string): string[][] {
  const rows: string[][] = [];
  for (const line of text.split('\n')) {
    if (line.startsWith('|'))
      rows.push(
        line
          .split('|')
          .slice(1, -1)
          .map((cell) => cell.trim().replaceAll('`', '')),
      );
    else if (rows.length > 0) break;
  }
  return rows.filter((row) => !row.every((cell) => /^:?-+:?$/.test(cell)));
}

/** Everything in "Constants", and plain `name = number` settings in "Algorithm". */
function constants(readme: string): string[] {
  const found = [
    ...codeSpans(section(readme, 'Constants')).filter((span) => span.includes(' = ')),
    ...codeSpans(section(readme, 'Algorithm')).filter((span) =>
      /^[A-Za-z_]\w* = -?\d+(\.\d+)?(e[+-]?\d+)?$/.test(span),
    ),
  ];
  if (!found.every((span) => span.length <= 128 && isPlain(span)))
    throw new Error('README: unexpected characters in a constant');
  return [...new Set(found)];
}

function startingValues(readme: string): string[][] | undefined {
  const rows = table(section(readme, 'Constants'));
  if (rows.length === 0) return undefined;
  const width = rows[0]?.length;
  const valid = (cell: string) => /^[A-Za-z0-9_.+-]{1,40}$/.test(cell);
  if (rows.length > 32 || !rows.every((row) => row.length === width && row.every(valid)))
    throw new Error('README: unexpected table in "Constants"');
  return rows;
}

/** Sizes without arguments state their amount of work in the "Files" table of the README. */
function sizeFromReadme(readme: string, name: string): string | undefined {
  const cell = table(section(readme, 'Files')).find((row) => row[0] === name)?.[1];
  return cell === undefined ? undefined : cell.replaceAll(',', '');
}

function parseCheck(input: unknown, where: string) {
  const check = record(
    input,
    ['type', 'source', 'expected', 'tolerance', 'value', 'ignore'],
    where,
  );
  const { type, source, expected, tolerance } = check;
  if (!CHECK_TYPES.includes(type as CheckType)) throw new Error(`${where}: unknown type`);
  if (typeof source !== 'string') throw new Error(`${where}: missing source`);
  if (expected !== undefined && !isPath(expected)) throw new Error(`${where}: invalid path`);
  if (
    tolerance !== undefined &&
    !(typeof tolerance === 'number' && Number.isFinite(tolerance) && tolerance >= 0)
  )
    throw new Error(`${where}: invalid tolerance`);
  if (type === 'numbers' && tolerance === undefined) throw new Error(`${where}: no tolerance`);
  return {
    type: type as CheckType,
    source,
    expected,
    tolerance: tolerance === undefined ? undefined : String(tolerance),
  };
}

export function parseTask(id: string, yaml: string, readme: string, read: ReadFile): Task {
  const where = `tasks/${id}/task.yaml`;
  const definition = record(
    parse(yaml, { maxAliasCount: 0 }),
    ['schema', 'id', 'version', 'category', 'description', 'algorithm', 'libraries', 'sizes'],
    where,
  );
  const { schema, version, category } = definition;
  if (schema !== '0.1.0') throw new Error(`${where}: unsupported schema`);
  if (definition['id'] !== id) throw new Error(`${where}: "id" does not match the folder`);
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version))
    throw new Error(`${where}: invalid version`);
  if (!CATEGORIES.includes(category as string)) throw new Error(`${where}: unknown category`);

  const declared = record(definition['sizes'], [...SIZE_NAMES], `${where}: sizes`);
  if (!declared['S'] || !declared['L']) throw new Error(`${where}: sizes S and L are required`);

  let expected: string | undefined;
  const sizes = SIZE_NAMES.filter((name) => declared[name] !== undefined).map((name): TaskSize => {
    const at = `${where}: size ${name}`;
    const { args, stdin, checks } = record(declared[name], ['args', 'stdin', 'checks'], at);
    const isArgument = (arg: unknown) =>
      typeof arg === 'string' && arg.length <= 128 && isPlain(arg);
    if (!Array.isArray(args) || args.length > 16 || !args.every(isArgument))
      throw new Error(`${at}: invalid arguments`);
    if (stdin !== undefined && !isPath(stdin)) throw new Error(`${at}: invalid stdin path`);
    if (!Array.isArray(checks) || checks.length === 0) throw new Error(`${at}: no checks`);
    const parsed = checks.map((check) => parseCheck(check, at));

    const output = parsed.find(
      (check) => check.source === 'stdout' && ['text', 'numbers'].includes(check.type),
    );
    if (name === 'S' && output?.expected) {
      expected = read(output.expected)?.trimEnd();
      if (expected !== undefined && !isPlain(expected))
        throw new Error(`${at}: unexpected characters in the expected output`);
    }

    const value = (args[0] as string | undefined) ?? sizeFromReadme(readme, name);
    if (value !== undefined && !/^\d{1,15}$/.test(value))
      throw new Error(`${at}: the size is not a whole number`);
    const content = stdin === undefined ? undefined : read(stdin)?.trimEnd();
    return {
      name,
      ...(value !== undefined && { value }),
      args: args as string[],
      ...(stdin !== undefined && {
        stdin: { path: stdin, ...(content !== undefined && isPlain(content) && { content }) },
      }),
      checks: parsed.map(({ type, tolerance }) => ({
        type,
        ...(tolerance !== undefined && { tolerance }),
      })),
    };
  });

  const rows = startingValues(readme);
  return {
    category: category as string,
    version,
    constants: constants(readme),
    ...(rows && { table: rows }),
    sizes,
    ...(expected !== undefined && { expected }),
  };
}
