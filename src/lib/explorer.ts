import { extent, scaleEnd } from './results.ts';
import type { Entry, Group, Measurement, ResultSet } from './results.ts';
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
export function comparisons(
  { groups, languages }: ResultSet,
  describe = ({ implementation, version }: Entry) => `${implementation} ${version}`,
): Comparison[] {
  return groups.flatMap((group) => {
    const rows = group.entries.flatMap((entry) => {
      const { language, implementation, version, runtimeMode, gcMode, status } = entry;
      const { measurement } = entry;
      // Historic variants are never compared with standard programs.
      if (!measurement || status === 'historic') return [];
      const id = [language, implementation, version, runtimeMode, gcMode].filter(Boolean).join('/');
      const name = `${languages[language] ?? language}, ${describe(entry)}`;
      return [{ id, name, status, extent: extent(measurement), measurement }];
    });
    if (rows.length === 0) return [];
    const id = `${group.task}.${group.machineId}.${group.cores}`;
    return [{ id, group, end: scaleEnd(rows.map((row) => row.measurement)), rows }];
  });
}
