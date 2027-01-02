import type { PageId } from './pages.ts';
import { pageUrl } from './seo.ts';
import { SITE } from './site.ts';

interface Page {
  locale: string;
  /** All site languages. */
  locales: readonly string[];
  page: PageId;
  title: string;
  description: string;
}

function pageType(page: PageId) {
  if (page === 'method/' || /^tasks\/./.test(page)) return 'TechArticle';
  if (page === 'tasks/' || page === 'languages/') return 'CollectionPage';
  return page === 'about/' ? 'AboutPage' : 'WebPage';
}

/**
 * schema.org description of a page as the content of a JSON-LD script element. Only facts the page
 * itself states: no results are published, and invented values must never appear as a `Dataset`.
 * `<` is escaped so that no text can close the element.
 */
export function jsonLd({ locale, locales, page, title, description }: Page): string {
  const type = pageType(page);
  const website = `${SITE}/#website`;
  const graph = [
    {
      '@type': 'WebSite',
      '@id': website,
      name: 'Joulemark',
      url: `${SITE}/`,
      inLanguage: locales,
    },
    {
      '@type': type,
      url: pageUrl(locale, page),
      name: title,
      ...(type === 'TechArticle' && { headline: title }),
      description,
      inLanguage: locale,
      isPartOf: { '@id': website },
    },
  ];
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replaceAll(
    '<',
    '\\u003c',
  );
}
