export const REGIONS = ['eu', 'de'] as const;
export type Region = (typeof REGIONS)[number];

export interface EmissionFactor {
  region: Region;
  year: number;
  gramsPerKwh: number;
  earlyEstimate: boolean;
}

export interface EmissionFactors {
  source: { publisher: string; title: string; url: string; retrieved: string };
  factors: EmissionFactor[];
}

const JOULES_PER_KWH = 3_600_000;
export const RUNS = 1_000_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A factor without a source, region, year, and value fails the build. */
export function parseFactors(input: unknown): EmissionFactors {
  if (!isRecord(input) || !isRecord(input['source']) || !Array.isArray(input['factors']))
    throw new Error('Emission factors need a "source" and a list of "factors"');
  const { source, factors } = input;
  for (const field of ['publisher', 'title', 'url', 'retrieved']) {
    const value = source[field];
    if (typeof value !== 'string' || value === '') throw new Error(`Source needs "${field}"`);
  }
  if (!String(source['url']).startsWith('https://')) throw new Error('Source "url" must use https');
  if (factors.length === 0) throw new Error('At least one factor is needed');
  for (const factor of factors) {
    if (!isRecord(factor)) throw new Error('A factor must be an object');
    const { region, year, gramsPerKwh, earlyEstimate } = factor;
    if (!REGIONS.includes(region as Region)) throw new Error(`Unknown region: ${String(region)}`);
    if (!Number.isInteger(year)) throw new Error('"year" must be a whole number');
    if (typeof gramsPerKwh !== 'number' || !Number.isFinite(gramsPerKwh) || gramsPerKwh <= 0)
      throw new Error('"gramsPerKwh" must be a positive number');
    if (typeof earlyEstimate !== 'boolean') throw new Error('"earlyEstimate" must be a boolean');
  }
  return input as unknown as EmissionFactors;
}

export const kilowattHours = (joules: number) => joules / JOULES_PER_KWH;

export const co2Grams = (joules: number, gramsPerKwh: number) =>
  kilowattHours(joules) * gramsPerKwh;
