import { localePath } from './i18n-core.ts';
import type { PageId } from './pages.ts';
import { SITE } from './site.ts';

/** One release: a set of results, a task, or a programming language. */
export interface FeedEntry {
  /** Stable for all time: readers use it to tell new entries from known ones. */
  id: string;
  title: string;
  summary: string;
  page: PageId;
  date: Date;
}

/**
 * Entries come from released data only, never from a list kept by hand. Nothing has been released
 * yet; the results loader will derive the entries here. A published entry cannot be withdrawn from
 * readers, so nothing illustrative may ever appear.
 */
export const releases = (): FeedEntry[] => [];

export const feedPath = (locale: string) => `${localePath(locale)}feed.xml`;

const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

/** Escapes markup and drops the control characters that XML 1.0 does not allow. */
export const escapeXml = (value: string) =>
  value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/[&<>"']/g, (character) => ENTITIES[character] as string);

const element = (name: string, value: string) => `<${name}>${escapeXml(value)}</${name}>`;

/** RSS 2.0. A channel without items is valid and stays so until the first release. */
export function rss(
  locale: string,
  channel: { title: string; description: string },
  entries: readonly FeedEntry[],
): string {
  const items = entries.map((entry) =>
    [
      '<item>',
      element('title', entry.title),
      element('link', SITE + localePath(locale, entry.page)),
      element('description', entry.summary),
      `<guid isPermaLink="false">${escapeXml(entry.id)}</guid>`,
      element('pubDate', entry.date.toUTCString()),
      '</item>',
    ].join(''),
  );
  const self = escapeXml(SITE + feedPath(locale));
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '<channel>',
    element('title', channel.title),
    element('link', SITE + localePath(locale)),
    element('description', channel.description),
    element('language', locale),
    `<atom:link href="${self}" rel="self" type="application/rss+xml"/>`,
    ...items,
    '</channel>',
    '</rss>',
    '',
  ].join('\n');
}
