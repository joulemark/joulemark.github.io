import { DEFAULT_LOCALE, localePath } from './i18n-core.ts';
import { isFilterState, PAGES, type PageId } from './pages.ts';
import { SITE } from './site.ts';

/** Pages that search engines may list once the preview ends. */
export const INDEXABLE: readonly PageId[] = PAGES.filter(
  (page) => page !== 'components/' && !isFilterState(page),
);

export const pageUrl = (locale: string, page: PageId) => SITE + localePath(locale, page);

/** One entry per language, plus `x-default` for readers of any other language. */
export function alternates(locales: readonly string[], page: PageId) {
  return [
    ...locales.map((locale) => ({ lang: locale, href: pageUrl(locale, page) })),
    { lang: 'x-default', href: pageUrl(DEFAULT_LOCALE, page) },
  ];
}

/** All values come from the fixed page list and locale file names, so nothing needs escaping. */
export function sitemap(locales: readonly string[]): string {
  const urls = INDEXABLE.flatMap((page) => {
    const links = alternates(locales, page)
      .map(({ lang, href }) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${href}"/>`)
      .join('');
    return locales.map((locale) => `<url><loc>${pageUrl(locale, page)}</loc>${links}</url>`);
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

/**
 * Crawling stays allowed during the preview: a crawler has to fetch a page to see its `noindex`.
 * The sitemap is only announced after launch, and with it the statement that AI crawlers, for
 * search and for training, are welcome.
 */
export function robots(preview: boolean): string {
  const lines = ['User-agent: *', 'Allow: /'];
  if (!preview) {
    lines.unshift('# All AI crawlers, for search and for model training, are allowed.');
    lines.push('', `Sitemap: ${SITE}/sitemap.xml`);
  }
  return `${lines.join('\n')}\n`;
}
