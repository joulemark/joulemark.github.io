import { CATEGORIES, type Category } from './factors.ts';

/** Labels of one result. `pending` has no values yet; everything else is measured. */
export const STATUSES = [
  'current',
  'preliminary',
  'pending',
  'outdated',
  'unsupported',
  'historic',
] as const;
export type Status = (typeof STATUSES)[number];

export interface Machine {
  name: string;
  cpu: string;
}

export interface Measurement {
  /** Median of `runs`. */
  energyJoules: number;
  /** Energy of every single run. */
  runs: number[];
  seconds: number;
  peakMemoryMiB: number;
  /** Lower and upper bound of the energy. */
  energyInterval: [number, number];
  /** ISO date, YYYY-MM-DD. */
  measured: string;
}

export interface Entry {
  language: string;
  implementation: string;
  version: string;
  runtimeMode?: string;
  gcMode?: string;
  status: Status;
  measurement?: Measurement;
}

/** Results that may be ranked against each other: same task, machine, and core count. */
export interface Group {
  task: string;
  category: Category;
  size: string;
  machineId: string;
  machine: Machine;
  cores: number;
  /** Sorted by energy, lowest first; pending entries last, historic ones after all others. */
  entries: Entry[];
}

export interface ResultSet {
  illustrative: boolean;
  languages: Record<string, string>;
  groups: Group[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
// Ids end up in URLs and data attributes.
const isId = (value: string) => /^[a-z0-9-]+$/.test(value);
const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '';
const isPositive = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;
export const isDate = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString().startsWith(value);

const MEASURED_FIELDS = [
  'energyJoules',
  'runs',
  'seconds',
  'peakMemoryMiB',
  'energyInterval',
  'measured',
] as const;

export function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = sorted.length >> 1;
  const upper = sorted[middle] ?? 0;
  return sorted.length % 2 ? upper : ((sorted[middle - 1] ?? 0) + upper) / 2;
}

/** Everything a result covers: all its runs and its confidence interval. */
export function extent({ runs, energyInterval }: Measurement): [number, number] {
  return [Math.min(...runs, energyInterval[0]), Math.max(...runs, energyInterval[1])];
}

/** The next half power of ten. */
export function niceEnd(highest: number): number {
  const step = 10 ** Math.floor(Math.log10(highest)) / 2;
  return Math.ceil(highest / step) * step;
}

/** End of a chart scale that starts at zero. */
export function scaleEnd(measurements: Measurement[]): number {
  return niceEnd(Math.max(...measurements.map((measurement) => extent(measurement)[1])));
}

function parseMeasurement(result: Record<string, unknown>, where: string): Measurement {
  const { energyJoules, seconds, peakMemoryMiB, energyInterval, measured } = result;
  if (!isPositive(energyJoules) || !isPositive(seconds) || !isPositive(peakMemoryMiB))
    throw new Error(`${where}: energy, time, and memory must be positive numbers`);
  const [low, high] = Array.isArray(energyInterval) ? (energyInterval as unknown[]) : [];
  if (!isPositive(low) || !isPositive(high) || low > energyJoules || high < energyJoules)
    throw new Error(`${where}: "energyInterval" must enclose the energy`);
  const { runs } = result;
  if (!Array.isArray(runs) || runs.length === 0 || !runs.every(isPositive))
    throw new Error(`${where}: "runs" must be a list of positive numbers`);
  // Values are published rounded to one decimal.
  if (Math.abs(median(runs) - energyJoules) > 0.05)
    throw new Error(`${where}: the energy must be the median of "runs"`);
  if (!isDate(measured)) throw new Error(`${where}: "measured" must be a date (YYYY-MM-DD)`);
  return { energyJoules, runs, seconds, peakMemoryMiB, energyInterval: [low, high], measured };
}

/** Data is external input: anything unexpected fails the build. */
export function parseResults(input: unknown, tasks: Record<string, string>): ResultSet {
  if (!isRecord(input)) throw new Error('Results must be an object');
  const { illustrative, machines, languages, sizes, results } = input;
  if (typeof illustrative !== 'boolean') throw new Error('"illustrative" must be a boolean');
  if (!isRecord(machines) || !isRecord(languages) || !isRecord(sizes))
    throw new Error('"machines", "languages", and "sizes" must be objects');
  if (!Object.entries(languages).every(([id, name]) => isId(id) && isText(name)))
    throw new Error('"languages" must map ids to names');
  if (!Array.isArray(results)) throw new Error('"results" must be a list');

  const groups = new Map<string, Group>();
  const seen = new Set<string>();
  for (const result of results) {
    if (!isRecord(result)) throw new Error('A result must be an object');
    const { task, machine, cores, language, implementation, version, status } = result;
    const { runtimeMode, gcMode } = result;

    if (typeof task !== 'string' || !isId(task) || !Object.hasOwn(tasks, task))
      throw new Error(`Unknown task: ${String(task)}`);
    const category = CATEGORIES.find((id) => id === tasks[task]);
    const size = sizes[task];
    if (!category || !isText(size)) throw new Error(`${task}: missing category or input size`);
    if (typeof machine !== 'string' || !Object.hasOwn(machines, machine))
      throw new Error(`Unknown machine: ${String(machine)}`);
    const details = machines[machine];
    if (!isRecord(details) || !isText(details['name']) || !isText(details['cpu']))
      throw new Error(`Machine ${machine}: needs "name" and "cpu"`);
    if (typeof cores !== 'number' || !Number.isInteger(cores) || cores < 1)
      throw new Error(`${task}: "cores" must be a positive integer`);
    if (typeof language !== 'string' || !Object.hasOwn(languages, language))
      throw new Error(`Unknown language: ${String(language)}`);

    const where = `${task}/${machine}/${cores}/${language}`;
    if (!isText(implementation) || !isText(version))
      throw new Error(`${where}: "implementation" and "version" must be texts`);
    if ([runtimeMode, gcMode].some((mode) => mode !== undefined && !isText(mode)))
      throw new Error(`${where}: "runtimeMode" and "gcMode" must be texts`);
    const label = STATUSES.find((id) => id === status);
    if (!label) throw new Error(`${where}: unknown status ${String(status)}`);
    if (label === 'pending' && MEASURED_FIELDS.some((field) => field in result))
      throw new Error(`${where}: a pending result has no values`);

    const key = [where, implementation, version, runtimeMode, gcMode].join('/');
    if (seen.has(key)) throw new Error(`Duplicate result: ${key}`);
    seen.add(key);

    const groupKey = `${task}/${machine}/${cores}`;
    const group = groups.get(groupKey) ?? {
      task,
      category,
      size,
      machineId: machine,
      machine: { name: details['name'], cpu: details['cpu'] },
      cores,
      entries: [],
    };
    groups.set(groupKey, group);
    group.entries.push({
      language,
      implementation,
      version,
      ...(isText(runtimeMode) ? { runtimeMode } : {}),
      ...(isText(gcMode) ? { gcMode } : {}),
      status: label,
      ...(label === 'pending' ? {} : { measurement: parseMeasurement(result, where) }),
    });
  }

  const energy = (entry: Entry) => entry.measurement?.energyJoules ?? Number.MAX_VALUE;
  // Historic results are not ranked with standard programs: they follow them.
  const historic = (entry: Entry) => Number(entry.status === 'historic');
  for (const group of groups.values())
    group.entries.sort((a, b) => historic(a) - historic(b) || energy(a) - energy(b));
  return {
    illustrative,
    languages: languages as Record<string, string>,
    groups: [...groups.values()],
  };
}
