import assert from 'node:assert/strict';
import { test } from 'vitest';
import { escapeXml, feedPath, releases, rss } from '../../src/lib/feed.ts';
import { GET, getStaticPaths } from '../../src/pages/[...lang]/feed.xml.ts';

const channel = { title: 'Title', description: 'Description' };

test('escapes markup and drops characters XML does not allow', () => {
  assert.equal(
    escapeXml(`<a b="c">'&'</a>\u0000\u000B\n`),
    '&lt;a b=&quot;c&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;\n',
  );
});

test('each language has its own feed address', () => {
  assert.equal(feedPath('en'), '/feed.xml');
  assert.equal(feedPath('de'), '/de/feed.xml');
});

test('announces nothing while nothing is released', () => {
  assert.deepEqual(releases(), []);
  assert.doesNotMatch(rss('en', channel, releases()), /<item>/);
});

test('writes every value of an entry escaped', () => {
  const xml = rss('de', { title: 'A & B', description: '<d>' }, [
    {
      id: 'synthetic:<1>',
      title: 'x < y',
      summary: '"quoted" & more',
      page: 'method/',
      date: new Date('2027-01-02T03:04:05Z'),
    },
  ]);
  assert.match(xml, /<title>A &amp; B<\/title>/);
  assert.match(xml, /<description>&lt;d&gt;<\/description>/);
  assert.match(xml, /<title>x &lt; y<\/title>/);
  assert.match(xml, /<link>https:\/\/joulemark\.dev\/de\/method\/<\/link>/);
  assert.match(xml, /&quot;quoted&quot; &amp; more/);
  assert.match(xml, /<guid isPermaLink="false">synthetic:&lt;1&gt;<\/guid>/);
  assert.match(xml, /<pubDate>Sat, 02 Jan 2027 03:04:05 GMT<\/pubDate>/);
});

test('serves a feed in every language', async () => {
  assert.equal(getStaticPaths().length, 2);
  const text = await GET({ props: { locale: 'de' } }).text();
  assert.match(text, /<language>de<\/language>/);
  assert.match(text, /Neue Ergebnisstände/);
});
