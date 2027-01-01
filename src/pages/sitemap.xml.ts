import { locales } from '../i18n/index.ts';
import { sitemap } from '../lib/seo.ts';

export const GET = () =>
  new Response(sitemap(locales), { headers: { 'content-type': 'application/xml' } });
