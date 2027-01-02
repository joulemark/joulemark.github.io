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

export function variantName(t: Translate, variant: Variant): string {
  const { implementation, version, runtimeMode, gcMode, cores } = variant;
  return [
    `${implementation} ${version}`,
    runtimeMode,
    ...(gcMode ? [t('variant.gc').replace('{mode}', gcMode)] : []),
    t('variant.cores').replace('{count}', String(cores)),
  ].join(', ');
}

export function measured(locale: string, metric: Metric, { median, low, high }: Measurement) {
  const value = (n: number) => formatValue(locale, n);
  return `${value(median)} ${METRIC_COLUMNS[metric].unit} (${value(low)}–${value(high)})`;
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
  row: Row,
  reference: Result | undefined,
): string[] {
  return [
    variantName(t, row.variant),
    ...METRICS.flatMap((metric) => {
      const value = measured(locale, metric, row.result[metric]);
      if (!reference) return [value, '–'];
      if (row.result === reference) return [value, formatFactor(locale, 1)];
      return [value, relative(locale, t, reference[metric], row.result[metric])];
    }),
  ];
}

/** Absolute values of one variant, without any comparison. */
export function valueCells(locale: string, t: Translate, row: Row): string[] {
  return [
    variantName(t, row.variant),
    ...METRICS.map((metric) => measured(locale, metric, row.result[metric])),
  ];
}
