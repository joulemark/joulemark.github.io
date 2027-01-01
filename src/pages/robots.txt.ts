import { robots } from '../lib/seo.ts';
import { PREVIEW } from '../lib/site.ts';

export const GET = () =>
  new Response(robots(PREVIEW), { headers: { 'content-type': 'text/plain' } });
