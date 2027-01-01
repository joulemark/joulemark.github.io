export const MEASURES = ['overall', 'energy', 'time', 'memory', 'co2'] as const;
export const CATEGORIES = ['original', 'core', 'practice'] as const;
export type Measure = (typeof MEASURES)[number];
export type Category = (typeof CATEGORIES)[number];

export interface Result {
  task: string;
  language: string;
  energyJoules: number;
  seconds: number;
  peakMemoryMiB: number;
}

export interface Dataset {
  illustrative: boolean;
  reference: string;
  languages: Record<string, string>;
  tasks: Record<string, Category>;
  results: Result[];
}

export type FactorRow = { id: string; name: string } & Record<Measure, number>;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Data is external input: anything unexpected fails the build. */
export function parseDataset(input: unknown): Dataset {
  if (!isRecord(input)) throw new Error('Dataset must be an object');
  const { illustrative, reference, languages, tasks, results } = input;
  if (typeof illustrative !== 'boolean') throw new Error('"illustrative" must be a boolean');
  if (!isRecord(languages) || !Object.values(languages).every((v) => typeof v === 'string'))
    throw new Error('"languages" must map ids to names');
  if (typeof reference !== 'string' || !Object.hasOwn(languages, reference))
    throw new Error('"reference" must name a language');
  if (!isRecord(tasks) || !Object.values(tasks).every((v) => CATEGORIES.includes(v as Category)))
    throw new Error('"tasks" must map ids to categories');
  if (!Array.isArray(results)) throw new Error('"results" must be a list');

  const seen = new Set<string>();
  for (const result of results) {
    if (!isRecord(result)) throw new Error('A result must be an object');
    const { task, language } = result;
    if (typeof task !== 'string' || !Object.hasOwn(tasks, task))
      throw new Error(`Unknown task: ${String(task)}`);
    if (typeof language !== 'string' || !Object.hasOwn(languages, language))
      throw new Error(`Unknown language: ${String(language)}`);
    for (const field of ['energyJoules', 'seconds', 'peakMemoryMiB']) {
      const value = result[field];
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0)
        throw new Error(`${task}/${language}: "${field}" must be a positive number`);
    }
    const key = `${task}/${language}`;
    if (seen.has(key)) throw new Error(`Duplicate result: ${key}`);
    seen.add(key);
  }
  return input as unknown as Dataset;
}

const geometricMean = (values: number[]) =>
  Math.exp(values.reduce((sum, value) => sum + Math.log(value), 0) / values.length);

/**
 * Factors relative to the reference for one task category.
 * Only languages with results for every task of the category are listed.
 * CO2 is derived from energy and is not counted again in `overall`.
 */
export function factors(data: Dataset, category: Category): FactorRow[] {
  const tasks = Object.keys(data.tasks).filter((task) => data.tasks[task] === category);
  if (tasks.length === 0) return [];
  const find = (task: string, language: string) =>
    data.results.find((r) => r.task === task && r.language === language);

  return Object.entries(data.languages).flatMap(([id, name]) => {
    const pairs = tasks.flatMap((task) => {
      const own = find(task, id);
      const base = find(task, data.reference);
      return own && base ? [{ own, base }] : [];
    });
    if (pairs.length !== tasks.length) return [];
    const ratio = (field: 'energyJoules' | 'seconds' | 'peakMemoryMiB') =>
      geometricMean(pairs.map(({ own, base }) => own[field] / base[field]));
    const energy = ratio('energyJoules');
    const time = ratio('seconds');
    const memory = ratio('peakMemoryMiB');
    const overall = geometricMean([energy, time, memory]);
    return [{ id, name, overall, energy, time, memory, co2: energy }];
  });
}
