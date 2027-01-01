import type { PageId } from './pages.ts';

export type Messages = Record<string, string>;

export const DEFAULT_LOCALE = 'en';
export const LISTING_THRESHOLD = 0.9;

/** Locales that were listed once stay listed, even if new texts lower their share. */
export const RELEASED_LOCALES: readonly string[] = ['en', 'de'];

export function completeness(base: Messages, messages: Messages): number {
  const keys = Object.keys(base);
  const done = keys.filter((key) => (messages[key] ?? '').trim() !== '').length;
  return keys.length === 0 ? 1 : done / keys.length;
}

export function listedLocales(all: Record<string, Messages>): string[] {
  const base = all[DEFAULT_LOCALE];
  if (!base) throw new Error(`Missing default locale "${DEFAULT_LOCALE}"`);
  return Object.entries(all)
    .filter(
      ([code, messages]) =>
        RELEASED_LOCALES.includes(code) || completeness(base, messages) >= LISTING_THRESHOLD,
    )
    .map(([code]) => code)
    .sort((a, b) => (a === DEFAULT_LOCALE ? -1 : b === DEFAULT_LOCALE ? 1 : a.localeCompare(b)));
}

/** `/` for the default locale, `/<code>/` for the others. */
export function localePath(locale: string, page: PageId = ''): string {
  return locale === DEFAULT_LOCALE ? `/${page}` : `/${locale}/${page}`;
}
