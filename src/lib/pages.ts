/**
 * Every page that exists in each locale, as a path below the locale root.
 * Add a page here when you create it; links to anything else do not type-check.
 */
export const PAGES = ['', 'components/'] as const;
export type PageId = (typeof PAGES)[number];
