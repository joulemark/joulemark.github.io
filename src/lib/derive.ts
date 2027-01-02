// The start page, the results table, and the explorer show the same data as the language pages.
import type { Category } from './factors.ts';
import { METRICS, SIZES, type Catalog } from './variants.ts';

/** Input of `parseResults`: every result of the default size. */
export function resultsInput(catalog: Catalog) {
  const size = SIZES[0];
  const results = catalog.results.filter((result) => result.size === size);
  return {
    illustrative: catalog.illustrative,
    machines: catalog.machines,
    languages: Object.fromEntries(
      Object.entries(catalog.languages).map(([id, language]) => [id, language.name]),
    ),
    sizes: Object.fromEntries(results.map((result) => [result.task, size])),
    results: results.map((result) => {
      const variant = catalog.languages[result.language]?.variants[result.variant];
      const { task, machine, language, status, measured, runs, energyJoules } = result;
      return {
        task,
        machine,
        language,
        implementation: variant?.implementation,
        version: variant?.version,
        runtimeMode: variant?.runtimeMode,
        gcMode: variant?.gcMode,
        cores: variant?.cores,
        status,
        measured,
        runs,
        energyJoules: energyJoules.median,
        energyInterval: [energyJoules.low, energyJoules.high],
        seconds: result.seconds.median,
        peakMemoryMiB: result.peakMemoryMiB.median,
      };
    }),
  };
}

/**
 * Input of `parseDataset`: the current default-size results of the headline variants.
 * A language with several of them is listed once per implementation.
 */
export function datasetInput(catalog: Catalog, tasks: Record<string, Category>) {
  const rows = Object.entries(catalog.languages).flatMap(
    ([language, { name, headline, variants }]) =>
      headline.map((variant) => ({
        id: headline.length > 1 ? `${language}-${variant}` : language,
        name: headline.length > 1 ? `${name} (${variants[variant]?.implementation})` : name,
        language,
        variant,
      })),
  );
  const { reference } = catalog;
  return {
    illustrative: catalog.illustrative,
    reference: rows.find(
      (row) => row.language === reference.language && row.variant === reference.variant,
    )?.id,
    languages: Object.fromEntries(rows.map((row) => [row.id, row.name])),
    // A factor needs every task of its category. Invented data does not have to grow with each new
    // task; real results do, so there no task is left out.
    tasks: catalog.illustrative
      ? Object.fromEntries(
          Object.entries(tasks).filter(([id]) => catalog.results.some((r) => r.task === id)),
        )
      : tasks,
    // Machines are never mixed: the start page uses the first one.
    results: rows.flatMap((row) =>
      catalog.results
        .filter(
          (result) =>
            result.language === row.language &&
            result.variant === row.variant &&
            result.size === SIZES[0] &&
            result.machine === Object.keys(catalog.machines)[0] &&
            result.status === 'current',
        )
        .map((result) => ({
          task: result.task,
          language: row.id,
          ...Object.fromEntries(METRICS.map((metric) => [metric, result[metric].median])),
        })),
    ),
  };
}
