import { extent, scaleEnd, type Group, type Measurement, type ResultSet } from './results.ts';
import type { Status } from './results.ts';

export interface ComparisonRow {
  id: string;
  name: string;
  status: Status;
  extent: [number, number];
  measurement: Measurement;
}

/** The results that may be compared with each other. */
export interface Comparison {
  id: string;
  group: Group;
  /** End of the chart scale, shared by all rows. */
  end: number;
  rows: ComparisonRow[];
}

/** One comparison per group. Pending results have no runs and cannot be compared. */
export function comparisons({ groups, languages }: ResultSet): Comparison[] {
  return groups.flatMap((group) => {
    const rows = group.entries.flatMap(
      ({ language, implementation, version, status, measurement }) =>
        measurement
          ? [
              {
                id: `${language}/${implementation}/${version}`,
                name: `${languages[language] ?? language}, ${implementation} ${version}`,
                status,
                extent: extent(measurement),
                measurement,
              },
            ]
          : [],
    );
    if (rows.length === 0) return [];
    const id = `${group.task}.${group.machineId}.${group.cores}`;
    return [{ id, group, end: scaleEnd(rows.map((row) => row.measurement)), rows }];
  });
}
