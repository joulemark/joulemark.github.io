import { TASK_IDS, type TaskId } from './tasks.ts';

/**
 * Every page that exists in each locale, as a path below the locale root.
 * Add a page here when you create it; links to anything else do not type-check.
 */
export type PageId = '' | 'components/' | 'tasks/' | `tasks/${TaskId}/`;
export const PAGES: readonly PageId[] = [
  '',
  'tasks/',
  ...TASK_IDS.map((id) => `tasks/${id}/` as const),
  'components/',
];
