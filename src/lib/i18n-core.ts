import type { PageId } from './pages.ts';

export type Messages = Record<string, string>;

export const DEFAULT_LOCALE = 'en';
/** A community locale is released once this share is translated. */
export const LISTING_THRESHOLD = 0.9;

export interface LocaleMeta {
  /** The language's own name for itself. */
  name: string;
  /** Project languages are kept complete; community languages may fall behind. */
  maintenance: 'project' | 'community';
  released: boolean;
  direction: 'ltr' | 'rtl';
}

export interface Locale {
  meta: LocaleMeta;
  messages: Messages;
}

export function completeness(base: Messages, messages: Messages): number {
  const keys = Object.keys(base);
  const done = keys.filter((key) => (messages[key] ?? '').trim() !== '').length;
  return keys.length === 0 ? 1 : done / keys.length;
}

/** Language files are contributed by others: anything unexpected fails the build. */
export function parseLocale(code: string, input: unknown): Locale {
  const fail = (reason: string): never => {
    throw new Error(`Language file ${code}: ${reason}`);
  };
  if (typeof input !== 'object' || input === null) return fail('not an object');
  const { $meta, ...messages } = input as Record<string, unknown>;
  if (typeof $meta !== 'object' || $meta === null) return fail('missing "$meta"');
  const { name, maintenance, released, direction } = $meta as Record<string, unknown>;
  if (typeof name !== 'string' || name.trim() === '') return fail('"name" must be a text');
  if (maintenance !== 'project' && maintenance !== 'community')
    return fail('"maintenance" must be "project" or "community"');
  if (typeof released !== 'boolean') return fail('"released" must be a boolean');
  if (direction !== 'ltr' && direction !== 'rtl') return fail('"direction" must be "ltr" or "rtl"');
  if (!Object.values(messages).every((value) => typeof value === 'string'))
    return fail('every message must be a text');
  return { meta: { name, maintenance, released, direction }, messages: messages as Messages };
}

/** Released locales are listed, the default first. A released locale stays listed. */
export function listedLocales(all: Record<string, Locale>): string[] {
  if (!all[DEFAULT_LOCALE]?.meta.released)
    throw new Error(`Missing released default locale "${DEFAULT_LOCALE}"`);
  return Object.entries(all)
    .filter(([, locale]) => locale.meta.released)
    .map(([code]) => code)
    .sort((a, b) => (a === DEFAULT_LOCALE ? -1 : b === DEFAULT_LOCALE ? 1 : a.localeCompare(b)));
}

/** `/` for the default locale, `/<code>/` for the others. */
export function localePath(locale: string, page: PageId = ''): string {
  return locale === DEFAULT_LOCALE ? `/${page}` : `/${locale}/${page}`;
}
