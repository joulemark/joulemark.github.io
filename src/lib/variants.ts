import { isDate, median, STATUSES, type Status } from './results.ts';
import { TASK_IDS, type TaskId } from './tasks.ts';

export const METRICS = ['energyJoules', 'seconds', 'peakMemoryMiB'] as const;
export type Metric = (typeof METRICS)[number];
export const DIMENSIONS = ['implementation', 'version', 'runtimeMode', 'gcMode', 'cores'] as const;
export type Dimension = (typeof DIMENSIONS)[number];
/** The default size comes first. */
export const SIZES = ['L', 'S'] as const;
export type Size = (typeof SIZES)[number];

/** Median and confidence interval of one measured value. */
export interface Measurement {
  median: number;
  low: number;
  high: number;
}

export interface Variant {
  implementation: string;
  version: string;
  runtimeMode: string;
  gcMode?: string;
  cores: number;
  historic: boolean;
}

export type Result = Record<Metric, Measurement> & {
  language: string;
  variant: string;
  task: TaskId;
  size: Size;
  machine: string;
  /** Every catalog result has values, so it cannot be pending. */
  status: Exclude<Status, 'pending'>;
  /** ISO date, YYYY-MM-DD. */
  measured: string;
  /** Energy of every single run. */
  runs: number[];
};

export interface Language {
  name: string;
  /** Variants that stand for the language on the start page. */
  headline: string[];
  variants: Record<string, Variant>;
}

export interface Catalog {
  illustrative: boolean;
  /** The variant that other languages are measured against. */
  reference: { language: string; variant: string };
  machines: Record<string, { name: string; cpu: string }>;
  languages: Record<string, Language>;
  results: Result[];
}

/** Values are only ever compared within one group. */
export interface Group {
  task: TaskId;
  size: Size;
  machine: string;
}

export type State = Group & { baseline: string };

// Ids become parts of addresses.
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown) => typeof value === 'string' && value.trim() !== '';

function entries(value: unknown, what: string): [string, unknown][] {
  if (!isRecord(value)) throw new Error(`${what} must be an object`);
  for (const id of Object.keys(value))
    if (!ID.test(id)) throw new Error(`${what}: invalid id "${id}"`);
  return Object.entries(value);
}

function checkVariant(variant: unknown, what: string) {
  if (!isRecord(variant)) throw new Error(`${what} must be an object`);
  const { implementation, version, runtimeMode, gcMode, cores, historic } = variant;
  if (![implementation, version, runtimeMode].every(isText))
    throw new Error(`${what}: implementation, version, and runtime mode must be texts`);
  if (gcMode !== undefined && !isText(gcMode)) throw new Error(`${what}: "gcMode" must be a text`);
  if (typeof cores !== 'number' || !Number.isInteger(cores) || cores < 1)
    throw new Error(`${what}: "cores" must be a positive integer`);
  if (typeof historic !== 'boolean') throw new Error(`${what}: "historic" must be a boolean`);
}

function checkMeasurement(value: unknown, what: string) {
  const { median, low, high } = isRecord(value) ? value : {};
  const numbers = [low, median, high];
  if (!numbers.every((n) => typeof n === 'number' && Number.isFinite(n) && n > 0))
    throw new Error(`${what} must have a positive median, low, and high`);
  if (!((low as number) <= (median as number) && (median as number) <= (high as number)))
    throw new Error(`${what}: the median must lie within the interval`);
}

function checkHeadline(headline: unknown, variants: [string, unknown][], what: string) {
  const standard = variants
    .filter(([, variant]) => (variant as Variant).historic === false)
    .map(([name]) => name);
  if (!Array.isArray(headline) || !headline.every((name) => standard.includes(name as string)))
    throw new Error(`${what}: "headline" must list variants that are not historic`);
}

function checkRecord(result: Record<string, unknown>, { historic }: Variant, key: string): void {
  const { status, measured, runs, energyJoules } = result;
  if (!STATUSES.includes(status as Status) || status === 'pending')
    throw new Error(`${key}: unknown status ${String(status)}`);
  if (historic !== (status === 'historic'))
    throw new Error(`${key}: exactly the historic variants have the status "historic"`);
  if (!isDate(measured)) throw new Error(`${key}: "measured" must be a date (YYYY-MM-DD)`);
  if (!Array.isArray(runs) || runs.length === 0 || !runs.every((n) => Number.isFinite(n) && n > 0))
    throw new Error(`${key}: "runs" must be a list of positive numbers`);
  // Values are published rounded.
  if (Math.abs(median(runs as number[]) - (energyJoules as Measurement).median) > 0.05)
    throw new Error(`${key}: the energy must be the median of "runs"`);
}

/** Data is external input: anything unexpected fails the build. */
export function parseCatalog(input: unknown): Catalog {
  if (!isRecord(input)) throw new Error('Catalog must be an object');
  const { illustrative, reference, machines, languages, results } = input;
  if (typeof illustrative !== 'boolean') throw new Error('"illustrative" must be a boolean');
  for (const [id, machine] of entries(machines, '"machines"'))
    if (!isRecord(machine) || !isText(machine['name']) || !isText(machine['cpu']))
      throw new Error(`Machine ${id}: needs "name" and "cpu"`);
  const variants = new Map<string, Map<string, Variant>>();
  for (const [id, language] of entries(languages, '"languages"')) {
    if (!isRecord(language) || !isText(language['name']))
      throw new Error(`Language ${id} needs a name`);
    const list = entries(language['variants'], `Variants of ${id}`);
    for (const [name, variant] of list) checkVariant(variant, `${id}/${name}`);
    checkHeadline(language['headline'], list, id);
    variants.set(id, new Map(list as [string, Variant][]));
  }
  const { language: base, variant: baseVariant } = isRecord(reference) ? reference : {};
  if (!variants.get(base as string)?.has(baseVariant as string))
    throw new Error('"reference" must name a variant');
  if (!Array.isArray(results)) throw new Error('"results" must be a list');

  const seen = new Set<string>();
  const measured = new Set<string>();
  for (const result of results) {
    if (!isRecord(result)) throw new Error('A result must be an object');
    const { language, variant, task, size, machine } = result;
    const key = [language, variant, task, size, machine].map(String).join('/');
    if (!variants.get(language as string)?.has(variant as string))
      throw new Error(`${key}: unknown language or variant`);
    if (!TASK_IDS.includes(task as TaskId)) throw new Error(`${key}: unknown task`);
    if (!SIZES.includes(size as Size)) throw new Error(`${key}: unknown size`);
    if (typeof machine !== 'string' || !Object.hasOwn(machines as object, machine))
      throw new Error(`${key}: unknown machine`);
    for (const metric of METRICS) checkMeasurement(result[metric], `${key}: "${metric}"`);
    const declared = variants.get(language as string)?.get(variant as string);
    checkRecord(result, declared as Variant, key);
    if (seen.has(key)) throw new Error(`Duplicate result: ${key}`);
    seen.add(key);
    measured.add(language as string);
  }
  for (const id of variants.keys())
    if (!measured.has(id)) throw new Error(`Language ${id} has no results`);
  return input as unknown as Catalog;
}

export function languageName(catalog: Catalog, id: string): string {
  const language = catalog.languages[id];
  if (!language) throw new Error(`Unknown language: ${id}`);
  return language.name;
}

export const machineName = (catalog: Catalog, id: string) => catalog.machines[id]?.name ?? id;

/** Task, size, and machine combinations with results for a language, the default first. */
export function groups(catalog: Catalog, language: string): Group[] {
  return TASK_IDS.flatMap((task) =>
    SIZES.flatMap((size) =>
      Object.keys(catalog.machines)
        .filter((machine) => rows(catalog, language, { task, size, machine }).length > 0)
        .map((machine) => ({ task, size, machine })),
    ),
  );
}

/** Variants with a result in the group, in the order of the catalog. */
export function rows(catalog: Catalog, language: string, { task, size, machine }: Group) {
  return Object.entries(catalog.languages[language]?.variants ?? {}).flatMap(([id, variant]) => {
    const result = catalog.results.find(
      (r) =>
        r.language === language &&
        r.variant === id &&
        r.task === task &&
        r.size === size &&
        r.machine === machine,
    );
    return result ? [{ id, variant, result }] : [];
  });
}

export type Row = ReturnType<typeof rows>[number];

/** The result of the reference variant in the same group, if it was measured there. */
export function referenceResult(catalog: Catalog, group: Group): Result | undefined {
  const { language, variant } = catalog.reference;
  return rows(catalog, language, group).find((row) => row.id === variant)?.result;
}

/** Every selectable filter state. Historic variants cannot be the baseline. */
export function states(catalog: Catalog, language: string): State[] {
  return groups(catalog, language).flatMap((group) =>
    rows(catalog, language, group)
      .filter((row) => !row.variant.historic)
      .map((row) => ({ ...group, baseline: row.id })),
  );
}

/** Path of a state below the comparison page. The default state is the comparison page itself. */
export function statePath(catalog: Catalog, language: string, state: State): string {
  const parts = (s: State) => `${s.task}/${s.size.toLowerCase()}/${s.machine}/${s.baseline}/`;
  const first = states(catalog, language)[0];
  return first && parts(first) === parts(state) ? '' : parts(state);
}

/**
 * Whether `other` differs from `base` in the given dimension and in no other one.
 * Version numbers belong to their implementation, so they are not held equal across implementations.
 */
export function differsOnlyIn(base: Variant, other: Variant, dimension: Dimension): boolean {
  return (
    base[dimension] !== other[dimension] &&
    DIMENSIONS.every(
      (d) =>
        d === dimension ||
        (dimension === 'implementation' && d === 'version') ||
        base[d] === other[d],
    )
  );
}

/** Ratio of the medians, or `null` if the intervals overlap: then there is no clear difference. */
export function ratio(base: Measurement, other: Measurement): number | null {
  if (other.low <= base.high && base.low <= other.high) return null;
  return other.median / base.median;
}
