import { SUPPORT } from './site.ts';
import { TASK_IDS, type TaskId } from './tasks.ts';

/**
 * Every page that exists in each locale, as a path below the locale root.
 * Add a page here when you create it; links to anything else do not type-check.
 */
export type PageId =
  | ''
  | 'results/'
  | 'explorer/'
  | 'tasks/'
  | `tasks/${TaskId}/`
  | 'method/'
  | 'contribute/'
  | 'about/'
  | 'license/'
  | 'support/'
  | 'components/';
export const PAGES: readonly PageId[] = [
  '',
  'results/',
  'explorer/',
  'tasks/',
  ...TASK_IDS.map((id) => `tasks/${id}/` as const),
  'method/',
  'contribute/',
  'about/',
  'license/',
  ...(SUPPORT ? (['support/'] as const) : []),
  'components/',
];
