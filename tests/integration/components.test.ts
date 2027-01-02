import assert from 'node:assert/strict';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeAll, test } from 'vitest';
import ActionLink from '../../src/components/ActionLink.astro';
import BarList from '../../src/components/BarList.astro';
import Card from '../../src/components/Card.astro';
import Co2Estimate from '../../src/components/Co2Estimate.astro';
import DataTable from '../../src/components/DataTable.astro';
import FactorComparison from '../../src/components/FactorComparison.astro';
import Hero from '../../src/components/Hero.astro';
import LanguageMenu from '../../src/components/LanguageMenu.astro';
import NavLinks from '../../src/components/NavLinks.astro';
import OpenLanguages from '../../src/components/OpenLanguages.astro';
import PageIntro from '../../src/components/PageIntro.astro';
import StatusLabel from '../../src/components/StatusLabel.astro';
import TaskDetail from '../../src/components/TaskDetail.astro';
import Tabs from '../../src/components/Tabs.astro';
import BaseLayout from '../../src/layouts/BaseLayout.astro';
import NotFound from '../../src/pages/404.astro';
import * as Components from '../../src/pages/[...lang]/components.astro';
import * as Task from '../../src/pages/[...lang]/tasks/[task].astro';
import * as Tasks from '../../src/pages/[...lang]/tasks/index.astro';
import pin from '../../src/data/samples-pin.json';
import { TASK_IDS, taskData } from '../../src/lib/tasks.ts';
import * as About from '../../src/pages/[...lang]/about.astro';
import * as Contribute from '../../src/pages/[...lang]/contribute.astro';
import * as License from '../../src/pages/[...lang]/license.astro';
import * as Method from '../../src/pages/[...lang]/method.astro';
import * as Support from '../../src/pages/[...lang]/support.astro';
import * as Home from '../../src/pages/[...lang]/index.astro';
import * as Languages from '../../src/pages/[...lang]/languages/index.astro';
import * as Language from '../../src/pages/[...lang]/languages/[language]/index.astro';
import * as Compare from '../../src/pages/[...lang]/languages/[language]/compare/[...state].astro';
import LanguageDetail from '../../src/components/LanguageDetail.astro';
import VariantComparison from '../../src/components/VariantComparison.astro';
import { catalog, LANGUAGE_IDS } from '../../src/lib/languages.ts';
import { states, type Catalog } from '../../src/lib/variants.ts';
import * as Results from '../../src/pages/[...lang]/results.astro';
import * as Explorer from '../../src/pages/[...lang]/explorer.astro';
import InsightCharts from '../../src/components/InsightCharts.astro';
import * as Insights from '../../src/pages/[...lang]/insights.astro';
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
  const nav = await render(NavLinks, { locale: 'de', page: 'insights/' });
  assert.match(nav, /href="\/de\/insights\/" aria-current="page"/);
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
  assert.deepEqual(Object.keys(taskData.tasks), [...TASK_IDS]);
  assert.equal(taskData.source.commit, pin.commit);
  assert.equal(Tasks.getStaticPaths().length, 2);
  assert.equal(Task.getStaticPaths().length, 2 * TASK_IDS.length);
  for (const locale of ['en', 'de']) {
    const overview = await render(Tasks.default, { locale });
    for (const task of TASK_IDS) {
      assert.match(overview, new RegExp(`tasks/${task}/`));
      const page = await render(Task.default, { locale, task });
      assert.match(page, new RegExp(`just run ${task} `));
      assert.match(page, new RegExp(`samples/blob/${pin.commit}/tasks/${task}/README.md`));
    }
  }
  assert.match(await render(Task.default, { locale: 'de', task: 'n-body' }), /50\.000\.000/);
});

test('a task page shows arguments and standard input as the definition states them', async () => {
  const task = {
    ...taskData.tasks['n-body'],
    constants: [],
    sizes: [
      {
        name: 'S' as const,
        value: '1000',
        args: ['1000', '--fast'],
        stdin: { path: 'S/input.txt', content: 'first line' },
        checks: [{ type: 'numbers' as const, tolerance: '1e-8' }],
      },
      { name: 'L' as const, args: [], checks: [{ type: 'json' as const }] },
    ],
  };
  const data = { ...taskData, tasks: { ...taskData.tasks, 'n-body': task } };
  const html = await render(TaskDetail, { locale: 'en', id: 'n-body', data });
  assert.match(html, /1000 --fast/);
  assert.match(html, /first line/);
  assert.match(html, /tasks\/n-body\/S\/input\.txt"/);
  assert.match(html, /tolerance of 1e-8/);
  assert.match(html, /compared as JSON/);
});

test('funding is off: no support route, footer link, or About paragraph', async () => {
  assert.deepEqual(Support.getStaticPaths(), []);
  const about = await render(About.default, { locale: 'en' });
  assert.doesNotMatch(about, /href="\/support\/"|Support never influences/);
});

test('the About page links GitHub inside the invitation sentence', async () => {
  const about = await render(About.default, { locale: 'de' });
  assert.match(
    about,
    /am besten als <a href="https:\/\/github\.com\/joulemark"[^>]*>Issue oder Pull Request<\/a>\./,
  );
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

test('open languages list their repository and what is missing', async () => {
  const html = await render(OpenLanguages, { locale: 'de' });
  assert.match(html, /href="https:\/\/github\.com\/joulemark\/language-csharp"/);
  assert.match(html, /json-transform/);
  assert.match(html, /2\. Januar 2027/);
  const complete = { name: 'D', repository: 'language-d', tasks: [...TASK_IDS] };
  assert.match(await render(OpenLanguages, { locale: 'en', languages: [complete] }), />–</);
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
  assert.match(html, /183 g CO₂e\/kWh, European Union \(EU-27\),\s+2024\./);
  assert.doesNotMatch(html, /Germany|early estimate|type="radio" name="co2-region"/);
  assert.match(html, /href="https:\/\/www\.eea\.europa\.eu\//);
  // 36 J per run, a million runs: 10 kWh.
  assert.match(html, />10<\/td>\s*<td[^>]*>1,830</);
});

test('the hero links the results and the method and shows real commands', async () => {
  const html = await render(Hero, { locale: 'de' });
  assert.match(html, /href="\/de\/results\/"/);
  assert.match(html, /href="\/de\/method\/"/);
  assert.match(html, /just validate n-body/);
});

test('the language pages list all variants and keep historic ones apart', async () => {
  assert.equal(Language.getStaticPaths().length, 2 * LANGUAGE_IDS.length);
  const html = await render(Language.default, { locale: 'en', language: 'language-a' });
  assert.match(html, /Illustrative data/);
  assert.match(html, /aria-label="Results: n-body · L · Sample machine"/);
  assert.match(html, /aria-label="Historic variants: n-body · L · Sample machine"/);
  assert.match(html, /href="\/languages\/language-a\/compare\/"/);
  const c = await render(Language.default, { locale: 'de', language: 'c' });
  assert.doesNotMatch(c, /Historische Varianten/);
  assert.match(c, />12,4\n/);
});

test('the overview links every language, and language pages compare with C', async () => {
  assert.equal(Languages.getStaticPaths().length, 2);
  const overview = await render(Languages.default, { locale: 'de' });
  for (const id of LANGUAGE_IDS)
    assert.match(overview, new RegExp(`href="/de/languages/${id}/compare/"`));
  const html = await render(Language.default, { locale: 'en', language: 'language-a' });
  assert.match(html, />Energy to C</);
  assert.match(html, />1\.55</);
  const c = await render(Language.default, { locale: 'en', language: 'c' });
  assert.match(c, />1\.00</);
  assert.match(c, /no clear\ndifference/);
});

test('the comparison shows ratios only where the intervals are apart', async () => {
  const paths = Compare.getStaticPaths();
  const total = LANGUAGE_IDS.reduce((sum, id) => sum + states(catalog, id).length, 0);
  assert.equal(paths.length, 2 * total);
  const of = (id: string) => {
    const found = paths.find((path) => path.props.language === id);
    assert.ok(found, id);
    return found;
  };
  const first = of('language-a');
  assert.equal(first.params.state, undefined);
  const html = await render(Compare.default, first.props);
  assert.match(html, />0\.82</, 'AOT uses clearly less energy');
  assert.match(html, /no clear\ndifference/);
  assert.match(html, /\(baseline\)/);
  assert.match(html, /aria-label="Historic variants: /);
  assert.doesNotMatch(html, /content="noindex, /);
  const c = await render(Compare.default, of('c').props);
  assert.match(c, /in this property alone/);
  assert.doesNotMatch(c, /Historic variants/);
});

test('the filters keep the other choices and skip groups without a baseline', async () => {
  const variant = { implementation: 'I', version: '1', runtimeMode: 'JIT', cores: 1 };
  const value = { median: 1, low: 1, high: 1 };
  const result = (name: string, task: 'n-body' | 'binary-trees', machine: string) => ({
    language: 'x',
    variant: name,
    task,
    size: 'L' as const,
    machine,
    status: name === 'old' ? ('historic' as const) : ('current' as const),
    measured: '2027-01-01',
    runs: [1],
    energyJoules: value,
    seconds: value,
    peakMemoryMiB: value,
  });
  const data: Catalog = {
    illustrative: false,
    reference: { language: 'x', variant: 'a' },
    machines: { one: { name: 'One', cpu: 'C' }, two: { name: 'Two', cpu: 'C' } },
    languages: {
      x: {
        name: 'X',
        headline: ['a'],
        variants: {
          a: { ...variant, historic: false },
          b: { ...variant, version: '2', runtimeMode: 'AOT', cores: 2, historic: false },
          old: { ...variant, historic: true },
        },
      },
    },
    results: [
      result('a', 'n-body', 'one'),
      result('b', 'n-body', 'one'),
      result('b', 'n-body', 'two'),
      result('a', 'binary-trees', 'two'),
      result('old', 'binary-trees', 'one'),
    ],
  };
  const state = { task: 'n-body', size: 'L', machine: 'one', baseline: 'b' };
  const html = await render(VariantComparison, { locale: 'en', catalog: data, id: 'x', state });
  // Baseline b is kept on the other machine.
  assert.match(html, /compare\/n-body\/l\/two\/b\/"/);
  // Only a was measured for binary-trees, and only on the other machine.
  assert.match(html, /compare\/binary-trees\/l\/two\/a\/"/);
  assert.doesNotMatch(html, /binary-trees\/l\/one/);
  assert.match(
    await render(VariantComparison, { locale: 'en', catalog: data, id: 'x' }),
    /No results yet\./,
  );
  const detail = await render(LanguageDetail, { locale: 'en', catalog: data, id: 'x' });
  assert.match(detail, /Historic variants: binary-trees · L · One/);
  // Variants without a common runtime mode or core count name them in their rows.
  assert.match(detail, />Median \(confidence interval\)<\/p>/);
  assert.match(detail, />I 2\nAOT, cores: 2</);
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
    ['en', '12.0', 'preliminary'],
    ['de', '12,0', 'vorläufig'],
  ]) {
    const html = await render(Results.default, { locale });
    assert.equal(html.match(/<tr[^>]*data-language=/g)?.length, 36);
    assert.match(html, /<form data-filters[^>]*hidden/);
    assert.match(html, new RegExp(`>${energy}\n`));
    assert.match(html, new RegExp(`>${status}<`));
    assert.match(html, /–/);
    assert.match(html, />Language C</);
  }
});

test('RunSpread places every run on a scale from zero', async () => {
  const row = {
    id: 'a',
    name: 'A',
    runs: [4, 5, 6],
    interval: [4.5, 5.5],
    median: 'median 5 J',
    description: 'A: runs from 4 to 6',
  };
  const html = await render(RunSpread, { rows: [row], end: 10, endLabel: '10 J' });
  assert.equal(html.match(/<circle/g)?.length, 3);
  assert.match(html, /x1="40\.00%" x2="60\.00%"/);
  assert.match(html, /data-current/);
  // The verdict compares the confidence intervals, not the range of the single runs.
  assert.match(html, /data-low="4\.5" data-high="5\.5"/);
  const old = { ...row, status: { status: 'historic', label: 'historic' } };
  assert.doesNotMatch(
    await render(RunSpread, { rows: [old], end: 10, endLabel: '10 J' }),
    /data-current/,
  );
});

test('the explorer lists every measured result with hidden controls', async () => {
  assert.equal(Explorer.getStaticPaths().length, 2);
  for (const [locale, median] of [
    ['en', 'median 12.0 J'],
    ['de', 'Median 12,0 J'],
  ]) {
    const html = await render(Explorer.default, { locale });
    assert.equal(html.match(/<li[^>]*data-entry=/g)?.length, 32);
    assert.match(html, /<form data-explorer[^>]*hidden/);
    assert.match(html, new RegExp(median ?? ''));
  }
});

test('the insights show four charts, each with its data as a table', async () => {
  assert.equal(Insights.getStaticPaths().length, 2);
  for (const [locale, title, energy] of [
    ['en', '8 cores: faster, but not less energy', '18.6'],
    ['de', '8 Kerne: schneller, aber nicht weniger Energie', '18,6'],
  ]) {
    const html = await render(Insights.default, { locale });
    assert.equal(html.match(/<h2/g)?.length, 4);
    assert.equal(html.match(/<table/g)?.length, 4);
    assert.match(html, new RegExp(title ?? ''));
    assert.match(html, new RegExp(`>${energy}<`));
    assert.match(html, /<circle[\s\S]*<rect[\s\S]*<path/);
    assert.doesNotMatch(html, /style="/);
  }
});

test('a chart without a claim only names what it shows', async () => {
  // Without intervals apart there is nothing to claim, and an outdated version gets no verdict.
  const flat = structuredClone(catalog);
  for (const result of flat.results) result.energyJoules = { median: 10, low: 9, high: 11 };
  const same = await render(InsightCharts, { locale: 'en', catalog: flat });
  assert.match(same, /Energy and run time by language/);
  // The older version is outdated in the sample; only current results get a verdict.
  assert.match(same, /Language A: energy by version/);
  assert.match(same, />outdated</);

  const both = structuredClone(flat);
  for (const result of both.results) if (result.status === 'outdated') result.status = 'current';
  const html = await render(InsightCharts, { locale: 'en', catalog: both });
  assert.match(html, /no clear difference between versions/);

  const empty = await render(InsightCharts, { locale: 'en', catalog: { ...catalog, results: [] } });
  assert.match(empty, /No results yet\./);
});
