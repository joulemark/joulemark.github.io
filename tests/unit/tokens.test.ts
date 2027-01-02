import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'vitest';

const tokens = JSON.parse(readFileSync('src/styles/tokens.json', 'utf8'));
const css = readFileSync('src/styles/tokens.css', 'utf8').toLowerCase();
const property = (name: string) => `--${name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;

test('tokens.css carries every brand color of both themes', () => {
  const blocks = css.split('{').map((part) => part.slice(0, part.indexOf('}')));
  for (const [theme, colors] of Object.entries<Record<string, string>>(tokens.color)) {
    const own = blocks.filter((block) => block.includes(`color-scheme: ${theme};`));
    assert.ok(own.length > 0, theme);
    for (const block of own)
      for (const [name, value] of Object.entries(colors))
        assert.ok(block.includes(`${property(name)}: ${value.toLowerCase()};`), `${theme} ${name}`);
    for (const block of own)
      for (const [index, value] of tokens.chart.series[theme].entries())
        assert.ok(block.includes(`--series-${index + 1}: ${value.toLowerCase()};`), theme);
  }
});

test('tokens.css records the brand version of tokens.json', () => {
  assert.ok(css.includes(`(version ${tokens.version})`));
});
