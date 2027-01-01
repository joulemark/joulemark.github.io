import { formatValue, type MessageKey } from '../i18n/index.ts';
import { METRICS, type Measurement, type Metric, type Row, type Variant } from './variants.ts';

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

/** Absolute values of one variant, without any comparison. */
export function valueCells(locale: string, t: Translate, row: Row): string[] {
  return [
    variantName(t, row.variant),
    ...METRICS.map((metric) => measured(locale, metric, row.result[metric])),
  ];
}
