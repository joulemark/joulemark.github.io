import { DEFAULT_LOCALE, listedLocales, type Messages } from '../lib/i18n-core.ts';
import en from './en.json';

// Every JSON file in this folder is a locale. Adding a language needs no template change.
const files = import.meta.glob<Messages>('./*.json', { eager: true, import: 'default' });
const all = Object.fromEntries(
  Object.entries(files).map(([path, messages]) => [path.slice(2, -'.json'.length), messages]),
);

export type MessageKey = keyof typeof en;
export const locales = listedLocales(all);

export function translator(locale: string) {
  return (key: MessageKey): string => all[locale]?.[key] || en[key];
}

export function nativeName(locale: string): string {
  return all[locale]?.['language.name'] ?? locale;
}

export function formatFactor(locale: string, value: number): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function localeStaticPaths() {
  return locales.map((locale) => ({
    params: { lang: locale === DEFAULT_LOCALE ? undefined : locale },
    props: { locale },
  }));
}
