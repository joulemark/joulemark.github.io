import { catalog, LANGUAGE_IDS } from './languages.ts';
import { SUPPORT } from './site.ts';
import { TASK_IDS, type TaskId } from './tasks.ts';
import { statePath, states } from './variants.ts';

/**
 * Every page that exists in each locale, as a path below the locale root.
 * Add a page here when you create it; links to anything else do not type-check.
 */
export type PageId =
  | ''
  | 'results/'
  | 'explorer/'
  | 'insights/'
  | 'tasks/'
  | `tasks/${TaskId}/`
  | 'languages/'
  | `languages/${string}/`
  | `languages/${string}/compare/${string}`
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
  'insights/',
  'tasks/',
  ...TASK_IDS.map((id) => `tasks/${id}/` as const),
  'languages/',
  ...LANGUAGE_IDS.flatMap((id) => [
    `languages/${id}/` as const,
    `languages/${id}/compare/` as const,
    // Every other filter state of the comparison has its own address.
    ...states(catalog, id)
      .map((state) => statePath(catalog, id, state))
      .filter((path) => path !== '')
      .map((path) => `languages/${id}/compare/${path}` as const),
  ]),
  'method/',
  'contribute/',
  'about/',
  'license/',
  ...(SUPPORT ? (['support/'] as const) : []),
  'components/',
];

/** Filtered views of a comparison repeat its content; search engines only list the page itself. */
export const isFilterState = (page: PageId) => /\/compare\/./.test(page);
