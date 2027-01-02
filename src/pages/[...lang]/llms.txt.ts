import data from '../../data/sample.json';
import { locales, localeStaticPaths, nativeName, translator } from '../../i18n/index.ts';
import { pageText } from '../../i18n/pages.ts';
import { localePath } from '../../lib/i18n-core.ts';
import { llmsTxt } from '../../lib/llms.ts';
import { INDEXABLE, pageUrl } from '../../lib/seo.ts';
import { SITE } from '../../lib/site.ts';

export const getStaticPaths = localeStaticPaths;

export const GET = ({ props: { locale } }: { props: { locale: string } }) => {
  const t = translator(locale);
  const notes = [
    ...(data.illustrative ? [t('llms.status')] : []),
    `${t('license.code')}: MIT. ${t('license.data')}: CC BY 4.0. ${t('license.brand')}: ${t('license.reserved')}.`,
  ];
  const pages = INDEXABLE.map((page) => ({
    ...pageText(locale, page),
    url: pageUrl(locale, page),
  }));
  const others = locales
    .filter((other) => other !== locale)
    .map((other) => ({ title: nativeName(other), url: `${SITE}${localePath(other)}llms.txt` }));
  const body = llmsTxt(t('meta.description'), notes, [
    { title: t('llms.pages'), links: pages },
    { title: t('language.label'), links: others },
  ]);
  return new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
};
