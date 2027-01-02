export interface EmissionFactor {
  region: 'eu-27';
  year: number;
  gramsPerKwh: number;
}

export interface EmissionData {
  source: { publisher: string; title: string; url: string; retrieved: string };
  factor: EmissionFactor;
}

const JOULES_PER_KWH = 3_600_000;
export const RUNS = 1_000_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A factor without a source, region, year, and value fails the build. */
export function parseEmissionData(input: unknown): EmissionData {
  if (!isRecord(input) || !isRecord(input['source']) || !isRecord(input['factor']))
    throw new Error('Emission data needs a "source" and a "factor"');
  const { source, factor } = input;
  for (const field of ['publisher', 'title', 'url', 'retrieved']) {
    const value = source[field];
    if (typeof value !== 'string' || value === '') throw new Error(`Source needs "${field}"`);
  }
  if (!String(source['url']).startsWith('https://')) throw new Error('Source "url" must use https');
  const { region, year, gramsPerKwh } = factor;
  if (region !== 'eu-27') throw new Error(`Unknown region: ${String(region)}`);
  if (!Number.isInteger(year)) throw new Error('"year" must be a whole number');
  if (typeof gramsPerKwh !== 'number' || !Number.isFinite(gramsPerKwh) || gramsPerKwh <= 0)
    throw new Error('"gramsPerKwh" must be a positive number');
  return input as unknown as EmissionData;
}

export const kilowattHours = (joules: number) => joules / JOULES_PER_KWH;

export const co2Grams = (joules: number, gramsPerKwh: number) =>
  kilowattHours(joules) * gramsPerKwh;
