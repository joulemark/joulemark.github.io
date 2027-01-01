import { localeStaticPaths, translator } from '../../i18n/index.ts';
import { releases, rss } from '../../lib/feed.ts';

export const getStaticPaths = localeStaticPaths;

export const GET = ({ props }: { props: { locale: string } }) => {
  const t = translator(props.locale);
  const channel = { title: t('feed.title'), description: t('feed.description') };
  return new Response(rss(props.locale, channel, releases()), {
    headers: { 'content-type': 'application/rss+xml' },
  });
};
