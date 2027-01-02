import {
  completeness,
  DEFAULT_LOCALE,
  listedLocales,
  parseLocale,
  type Locale,
} from '../lib/i18n-core.ts';
import en from './en.json';

// Every JSON file in this folder is a locale. Adding a language needs no template change.
const files = import.meta.glob<unknown>('./*.json', { eager: true, import: 'default' });
const all: Record<string, Locale> = Object.fromEntries(
  Object.entries(files).map(([path, content]) => {
    const code = path.slice(2, -'.json'.length);
    return [code, parseLocale(code, content)];
  }),
);
const { $meta: _meta, ...english } = en;

export type MessageKey = keyof typeof english;
export const locales = listedLocales(all);

/** Share of translated texts per locale file, including locales not yet released. */
export const translationStatus = Object.entries(all).map(([code, { meta, messages }]) => ({
  code,
  name: meta.name,
  share: completeness(english, messages),
}));

export function translator(locale: string) {
  return (key: MessageKey): string => all[locale]?.messages[key] || english[key];
}

export function nativeName(locale: string): string {
  return all[locale]?.meta.name ?? locale;
}

export function direction(locale: string): 'ltr' | 'rtl' {
  return all[locale]?.meta.direction ?? 'ltr';
}

export function formatFactor(locale: string, value: number): string {
  return formatNumber(locale, value, 2);
}

export function formatNumber(locale: string, value: number, digits: number): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatValue(locale: string, value: number): string {
  return new Intl.NumberFormat(locale, { maximumSignificantDigits: 3 }).format(value);
}

export function localeStaticPaths() {
  return locales.map((locale) => ({
    params: { lang: locale === DEFAULT_LOCALE ? undefined : locale },
    props: { locale },
  }));
}
