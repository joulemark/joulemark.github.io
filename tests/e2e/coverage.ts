// Collects V8 coverage of the browser scripts in public/ (Chromium only) and checks the threshold.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { test as base } from '@playwright/test';

const directory = 'coverage/e2e';
const THRESHOLD = 90;

type Range = { startOffset: number; endOffset: number; count: number };

export const test = base.extend<{ coverage: undefined }>({
  coverage: [
    async ({ page, browserName, javaScriptEnabled }, use) => {
      const collect = browserName === 'chromium' && javaScriptEnabled !== false;
      if (collect) await page.coverage.startJSCoverage({ resetOnNavigation: false });
      await use(undefined);
      if (!collect) return;
      const entries = await page.coverage.stopJSCoverage();
      mkdirSync(directory, { recursive: true });
      writeFileSync(join(directory, `${randomUUID()}.json`), JSON.stringify(entries));
    },
    { auto: true },
  ],
});

export default function setup() {
  rmSync(directory, { recursive: true, force: true });
  return report;
}

/** A byte counts as covered if the innermost block around it ran in any test. */
function report() {
  const covered = new Map<string, boolean[]>();
  for (const file of readdirSync(directory)) {
    const entries = JSON.parse(readFileSync(join(directory, file), 'utf8'));
    for (const entry of entries) {
      const path = new URL(entry.url).pathname;
      if (!path.endsWith('.js') || !entry.source) continue;
      const ranges: Range[] = entry.functions.flatMap((f: { ranges: Range[] }) => f.ranges);
      ranges.sort((a, b) => a.startOffset - b.startOffset || b.endOffset - a.endOffset);
      const ran = new Array<boolean>(entry.source.length).fill(false);
      for (const range of ranges) ran.fill(range.count > 0, range.startOffset, range.endOffset);
      const total = covered.get(path) ?? ran;
      covered.set(
        path,
        total.map((value, index) => value || ran[index] === true),
      );
    }
  }

  const scripts = readdirSync('public').filter((name) => name.endsWith('.js'));
  for (const script of scripts) {
    const bytes = covered.get(`/${script}`) ?? [];
    const percent = bytes.length ? (100 * bytes.filter(Boolean).length) / bytes.length : 0;
    console.log(`E2E coverage of ${script}: ${percent.toFixed(1)} %`);
    if (percent < THRESHOLD)
      throw new Error(`E2E coverage of ${script} is below ${THRESHOLD} %: ${percent.toFixed(1)} %`);
  }
}
