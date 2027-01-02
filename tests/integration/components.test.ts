import assert from 'node:assert/strict';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, test } from 'vitest';
import ActionLink from '../../src/components/ActionLink.astro';
import BarList from '../../src/components/BarList.astro';
import Card from '../../src/components/Card.astro';
import Co2Estimate from '../../src/components/Co2Estimate.astro';
import DataTable from '../../src/components/DataTable.astro';
import FactorComparison from '../../src/components/FactorComparison.astro';
import LanguageMenu from '../../src/components/LanguageMenu.astro';
import NavLinks from '../../src/components/NavLinks.astro';
import PageIntro from '../../src/components/PageIntro.astro';
import StatusLabel from '../../src/components/StatusLabel.astro';
import Tabs from '../../src/components/Tabs.astro';
import BaseLayout from '../../src/layouts/BaseLayout.astro';
import NotFound from '../../src/pages/404.astro';
import * as Components from '../../src/pages/[...lang]/components.astro';
import * as Task from '../../src/pages/[...lang]/tasks/[task].astro';
import * as Tasks from '../../src/pages/[...lang]/tasks/index.astro';
import tasks from '../../src/data/tasks.json';
import { TASK_IDS } from '../../src/lib/tasks.ts';
import * as About from '../../src/pages/[...lang]/about.astro';
import * as Contribute from '../../src/pages/[...lang]/contribute.astro';
import * as License from '../../src/pages/[...lang]/license.astro';
import * as Method from '../../src/pages/[...lang]/method.astro';
import * as Support from '../../src/pages/[...lang]/support.astro';
import * as Home from '../../src/pages/[...lang]/index.astro';
import * as Results from '../../src/pages/[...lang]/results.astro';
import * as Explorer from '../../src/pages/[...lang]/explorer.astro';
import RunSpread from '../../src/components/RunSpread.astro';
import type { Dataset } from '../../src/lib/factors.ts';

let container: AstroContainer;
beforeAll(async () => {
  container = await AstroContainer.create();
});

type Component = Parameters<AstroContainer['renderToString']>[0];
const render = (
  component: Component,
  props: Record<string, unknown>,
  slots: Record<string, string> = {},
) => container.renderToString(component, { props, slots });

test('ActionLink is a link, primary or not', async () => {
  assert.match(await render(ActionLink, { href: '/', primary: true }), /class="primary/);
  assert.doesNotMatch(await render(ActionLink, { href: '/' }), /class="primary/);
});

test('Card and PageIntro show the optional line only when given', async () => {
  assert.match(await render(Card, { title: 'T', scope: 'S' }), />S</);
  assert.doesNotMatch(await render(Card, { title: 'T' }), /class="scope"/);
  assert.match(await render(PageIntro, { title: 'T', lead: 'L' }), />L</);
  assert.doesNotMatch(await render(PageIntro, { title: 'T' }), /<p/);
});

test('StatusLabel marks open states', async () => {
  for (const status of ['preliminary', 'pending'])
    assert.match(await render(StatusLabel, { status }), /class="open/);
  assert.doesNotMatch(await render(StatusLabel, { status: 'historic' }), /class="open/);
});

test('BarList scales to the largest value and highlights', async () => {
  const html = await render(BarList, {
    items: [
      { name: 'A', value: 1, label: '1', highlight: true },
      { name: 'B', value: 4, label: '4' },
    ],
  });
  assert.match(html, /x2="25\.00%"/);
  assert.match(html, /x2="100\.00%"/);
  assert.equal(html.match(/class="highlight/g)?.length, 1);
});

test('Tabs checks the first item and rejects more than six', async () => {
  const items = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ id: `${i}`, label: `${i}` }));
  const html = await render(Tabs, { name: 'n', label: 'L', items: items(2) }, { '0': 'first' });
  assert.equal(html.match(/\schecked/g)?.length, 1);
  assert.match(html, /first/);
  await assert.rejects(render(Tabs, { name: 'n', label: 'L', items: items(7) }), /six/);
});

test('NavLinks and LanguageMenu mark the current page and keep it', async () => {
  const nav = await render(NavLinks, { locale: 'de', page: 'components/' });
  assert.match(nav, /href="\/de\/components\/" aria-current="page"/);
  const menu = await render(LanguageMenu, { locale: 'de', page: 'components/' });
  assert.match(menu, /href="\/components\/"/);
  assert.match(menu, /aria-label="DE, Sprache: Deutsch"/);
  assert.match(await render(LanguageMenu, { locale: 'en' }), /href="\/de\/"/);
});

test('BaseLayout sets language, title, and indexing', async () => {
  const hidden = await render(BaseLayout, {
    locale: 'de',
    title: 'T',
    description: 'D',
    noindex: true,
  });
  assert.match(hidden, /<html lang="de"/);
  assert.match(hidden, /content="noindex"/);
  assert.match(
    await render(BaseLayout, { locale: 'en', title: 'T', description: 'D' }),
    /<html lang="en"/,
  );
});

test('FactorComparison shows an empty state without results', async () => {
  const data: Dataset = {
    illustrative: true,
    reference: 'c',
    languages: { c: 'C' },
    tasks: { one: 'original' },
    results: [{ task: 'one', language: 'c', energyJoules: 1, seconds: 1, peakMemoryMiB: 1 }],
  };
  const html = await render(FactorComparison, { locale: 'en', data });
  assert.equal(html.match(/No results yet\./g)?.length, 2);
  assert.match(html, /<table/);
});

test('the pages render in every locale', async () => {
  for (const locale of ['en', 'de']) {
    assert.match(await render(Home.default, { locale }), /<table/);
    assert.match(await render(Components.default, { locale }), /preliminary/);
  }
  assert.match(await render(NotFound, {}), /404/);
  assert.equal(Home.getStaticPaths().length, 2);
  assert.equal(Components.getStaticPaths().length, 2);
});

test('the task pages describe every task in every locale', async () => {
  assert.deepEqual(Object.keys(tasks.tasks), [...TASK_IDS]);
  assert.equal(Tasks.getStaticPaths().length, 2);
  assert.equal(Task.getStaticPaths().length, 2 * TASK_IDS.length);
  for (const locale of ['en', 'de']) {
    const overview = await render(Tasks.default, { locale });
    for (const task of TASK_IDS) {
      assert.match(overview, new RegExp(`tasks/${task}/`));
      const page = await render(Task.default, { locale, task });
      assert.match(page, new RegExp(`just run ${task} `));
      assert.match(page, new RegExp(`samples/blob/[0-9a-f]+/tasks/${task}/README.md`));
    }
  }
  assert.match(await render(Task.default, { locale: 'de', task: 'n-body' }), /50\.000\.000/);
});

test('funding is off: no support route, footer link, or About paragraph', async () => {
  assert.deepEqual(Support.getStaticPaths(), []);
  const about = await render(About.default, { locale: 'en' });
  assert.doesNotMatch(about, /href="\/support\/"|Support never influences/);
});

test('the content pages render in every locale', async () => {
  for (const page of [About, Contribute, License, Method]) {
    assert.equal(page.getStaticPaths().length, 2);
    for (const locale of ['en', 'de']) assert.match(await render(page.default, { locale }), /<h1/);
  }
  const contribute = await render(Contribute.default, { locale: 'de' });
  assert.match(contribute, /Deutsch/);
  assert.match(contribute, /100\s%/);
  assert.match(await render(License.default, { locale: 'en' }), /CC BY 4\.0/);
  assert.match(await render(Method.default, { locale: 'en' }), /GCC/);
});

test('the CO₂ estimate names factor, region, year, and source', async () => {
  const data = {
    illustrative: true,
    reference: 'c',
    languages: { c: 'C' },
    tasks: { 'n-body': 'original' },
    results: [
      { task: 'n-body', language: 'c', energyJoules: 36, seconds: 1, peakMemoryMiB: 1 },
      { task: 'n-body', language: 'unnamed', energyJoules: 72, seconds: 1, peakMemoryMiB: 1 },
    ],
  };
  const html = await render(Co2Estimate, { locale: 'en', data });
  assert.match(html, /178 g CO₂e\/kWh, European Union,\s+2025, early estimate/);
  assert.match(html, /291 g CO₂e\/kWh, Germany/);
  assert.match(html, /href="https:\/\/www\.eea\.europa\.eu\//);
  // 36 J per run, a million runs: 10 kWh.
  assert.match(html, />10<\/td>\s*<td[^>]*>1,780</);
});

test('DataTable shows status cells and row attributes', async () => {
  const html = await render(DataTable, {
    caption: 'C',
    columns: ['A', 'B'],
    rows: [
      ['x', { status: 'pending', label: 'ausstehend' }],
      ['y', 'plain'],
    ],
    rowData: [{ 'data-language': 'x' }],
  });
  assert.match(html, /data-language="x"/);
  assert.match(html, /class="open[^>]*>ausstehend</);
  assert.match(html, />plain</);
});

test('the results page lists every result with labels and hidden filters', async () => {
  assert.equal(Results.getStaticPaths().length, 2);
  for (const [locale, energy, status] of [
    ['en', '12.4', 'preliminary'],
    ['de', '12,4', 'vorläufig'],
  ]) {
    const html = await render(Results.default, { locale });
    assert.equal(html.match(/<tr[^>]*data-language=/g)?.length, 8);
    assert.match(html, /<form data-filters[^>]*hidden/);
    assert.match(html, new RegExp(`>${energy}<`));
    assert.match(html, new RegExp(`>${status}<`));
    assert.match(html, /–/);
  }
});

test('RunSpread places every run on a scale from zero', async () => {
  const row = {
    id: 'a',
    name: 'A',
    extent: [4, 6],
    runs: [4, 5, 6],
    interval: [4.5, 5.5],
    median: 'median 5 J',
    description: 'A: runs from 4 to 6',
  };
  const html = await render(RunSpread, { rows: [row], end: 10, endLabel: '10 J' });
  assert.equal(html.match(/<circle/g)?.length, 3);
  assert.match(html, /x1="40\.00%" x2="60\.00%"/);
  assert.match(html, /data-current/);
  const old = { ...row, status: { status: 'historic', label: 'historic' } };
  assert.doesNotMatch(
    await render(RunSpread, { rows: [old], end: 10, endLabel: '10 J' }),
    /data-current/,
  );
});

test('the explorer lists every measured result with hidden controls', async () => {
  assert.equal(Explorer.getStaticPaths().length, 2);
  for (const [locale, median] of [
    ['en', 'median 12.4 J'],
    ['de', 'Median 12,4 J'],
  ]) {
    const html = await render(Explorer.default, { locale });
    assert.equal(html.match(/<li[^>]*data-entry=/g)?.length, 7);
    assert.match(html, /<form data-explorer[^>]*hidden/);
    assert.match(html, new RegExp(median ?? ''));
  }
});
