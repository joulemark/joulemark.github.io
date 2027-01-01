// The funding setting switched on. The default build, with it off, is checked in build.test.ts.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { afterAll, beforeAll, test, vi } from 'vitest';
import * as About from '../../src/pages/[...lang]/about.astro';
import * as Support from '../../src/pages/[...lang]/support.astro';

vi.mock('../../src/lib/site.ts', async (original) => ({
  ...(await original<typeof import('../../src/lib/site.ts')>()),
  SUPPORT: true,
  SUPPORT_LINKS: [{ label: 'Example provider', href: 'https://example.org/fund' }],
}));

const directory = resolve('node_modules/.support-site');
const page = (file: string) => readFileSync(resolve(directory, file), 'utf8');

beforeAll(() => {
  // The test runner's environment would turn this into a development build.
  execFileSync(process.execPath, ['tests/integration/support-site.ts', directory], {
    env: { ...process.env, NODE_ENV: 'production' },
    stdio: 'inherit',
  });
}, 120_000);
afterAll(() => rmSync(directory, { recursive: true, force: true }));

const locales = [
  { prefix: '', independence: 'Support never influences tasks, measurements' },
  { prefix: 'de/', independence: 'Unterstützung beeinflusst nie Tasks, Messungen' },
];

for (const { prefix, independence } of locales) {
  test(`/${prefix} has the page, the footer link, and the About paragraph`, () => {
    const support = page(`${prefix}support/index.html`);
    assert.ok(support.includes(independence));
    assert.match(support, /href="https:\/\/example\.org\/fund"/);
    assert.doesNotMatch(support, /<(iframe|form)[\s>]|\ssrc="(https?:)?\/\//);

    const footer = page(`${prefix}index.html`).match(/<footer[\s\S]*<\/footer>/)?.[0] ?? '';
    assert.ok(footer.includes(`href="/${prefix}support/"`), 'footer link');
    const about = page(`${prefix}about/index.html`).match(/<main[\s\S]*<\/main>/)?.[0] ?? '';
    assert.ok(about.includes(independence), 'About paragraph');
    assert.ok(about.includes(`href="/${prefix}support/"`), 'About link');
  });
}

test('the sitemap lists the page in every language', () => {
  assert.ok(existsSync(resolve(directory, 'sitemap.xml')));
  for (const { prefix } of locales)
    assert.ok(page('sitemap.xml').includes(`/${prefix}support/</loc>`), prefix);
});

test('the components render with funding on', async () => {
  const container = await AstroContainer.create();
  assert.equal(Support.getStaticPaths().length, 2);
  for (const locale of ['en', 'de']) {
    for (const component of [Support.default, About.default]) {
      const html = await container.renderToString(component, { props: { locale } });
      assert.match(html, /href="(\/de)?\/support\/"|Example provider/);
    }
  }
});
