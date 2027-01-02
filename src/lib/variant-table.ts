import { formatFactor, formatValue, type MessageKey } from '../i18n/index.ts';
import {
  METRICS,
  ratio,
  type Measurement,
  type Metric,
  type Result,
  type Row,
  type Variant,
} from './variants.ts';

type Translate = (key: MessageKey) => string;

export const METRIC_COLUMNS: Record<Metric, { label: MessageKey; unit: string }> = {
  energyJoules: { label: 'measure.energy', unit: 'J' },
  seconds: { label: 'measure.time', unit: 's' },
  peakMemoryMiB: { label: 'measure.memory', unit: 'MiB' },
};

export function modeName(
  t: Translate,
  { runtimeMode, gcMode }: { runtimeMode?: string; gcMode?: string },
): string {
  const gc = gcMode ? t('variant.gc').replace('{mode}', gcMode) : undefined;
  return [runtimeMode, gc].filter(Boolean).join(', ');
}

export function variantName(t: Translate, variant: Variant): string {
  const { implementation, version, cores } = variant;
  return [
    `${implementation} ${version}`,
    modeName(t, variant),
    t('variant.cores').replace('{count}', String(cores)),
  ].join(', ');
}

/** The unit belongs to the column heading, the interval to a second line of the cell. */
export function measured(locale: string, { median, low, high }: Measurement) {
  const value = (n: number) => formatValue(locale, n);
  return `${value(median)}\n(${value(low)}–${value(high)})`;
}

export function valueColumn(t: Translate, metric: Metric) {
  const { label, unit } = METRIC_COLUMNS[metric];
  return `${t(label)} (${unit})`;
}

/**
 * Names of the rows of one table. Runtime mode, GC mode, and core count that all rows share are
 * returned once for the table heading, so that the rows name only what tells them apart.
 */
export function tableNames(t: Translate, list: Row[]) {
  const parts = list.map(({ variant }) => [
    variant.runtimeMode,
    variant.gcMode ? t('variant.gc').replace('{mode}', variant.gcMode) : '',
    t('variant.cores').replace('{count}', String(variant.cores)),
  ]);
  const common = (parts[0] ?? []).map((part, i) => parts.every((other) => other[i] === part));
  const join = (values: string[]) => values.filter(Boolean).join(', ');
  return {
    shared: join((parts[0] ?? []).filter((_, i) => common[i])),
    named: list.map((row, index) => {
      const {
        variant,
        result: { status },
      } = row;
      const name = [
        `${variant.implementation} ${variant.version}`,
        join((parts[index] ?? []).filter((_, i) => !common[i])),
        // Historic variants have their own tables.
        status === 'current' || status === 'historic' ? '' : `(${t(`results.status.${status}`)})`,
      ]
        .filter(Boolean)
        .join('\n');
      return { row, name };
    }),
  };
}

/** Ratio to another result, or the statement that there is no clear difference. */
export function relative(locale: string, t: Translate, base: Measurement, other: Measurement) {
  const factor = ratio(base, other);
  return factor === null ? t('compare.unclear') : formatFactor(locale, factor);
}

/** Absolute values of one variant, each followed by its ratio to the reference. */
export function referenceCells(
  locale: string,
  t: Translate,
  name: string,
  row: Row,
  reference: Result | undefined,
): string[] {
  return [
    name,
    ...METRICS.flatMap((metric) => {
      const value = measured(locale, row.result[metric]);
      if (!reference) return [value, '–'];
      if (row.result === reference) return [value, formatFactor(locale, 1)];
      return [value, relative(locale, t, reference[metric], row.result[metric])];
    }),
  ];
}

/** Absolute values of one variant, without any comparison. */
export function valueCells(locale: string, name: string, row: Row): string[] {
  return [name, ...METRICS.map((metric) => measured(locale, row.result[metric]))];
}
