import data from '../data/tasks.json';
import type { TaskData } from './task-definitions.ts';
import type { TaskId } from './task-ids.ts';

export { TASK_IDS, type TaskId } from './task-ids.ts';

/** What the first argument of a task counts, as a column heading. */
export const SIZE_UNITS = {
  'n-body': 'steps',
  'binary-trees': 'depth',
  'fannkuch-redux': 'elements',
  'spectral-norm': 'dimension',
  'json-transform': 'orders',
} as const satisfies Record<TaskId, string>;

/** Written before every build; types inferred from the file would change with the pin. */
export const taskData = data as unknown as TaskData<TaskId>;
