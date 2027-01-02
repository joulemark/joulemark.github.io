<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/joulemark/.github/main/assets/logo/lockup-horizontal-on-dark.svg">
  <img src="https://raw.githubusercontent.com/joulemark/.github/main/assets/logo/lockup-horizontal-on-light.svg" alt="Joulemark" width="280">
</picture>

Website that presents the Joulemark results.

## Contains

- Astro site scaffold with reusable components in `src/components/`
- [Contributing guide](CONTRIBUTING.md)
- One JSON file per language in `src/i18n/`. Its `$meta` block sets the native `name`,
  `maintenance` (`project` languages stay complete, `community` languages may fall behind),
  `released` (listed in the language menu; set from 90 % translated and kept), and `direction`
- Invented sample data in `src/data/sample.json`, the one source of the start page, results table,
  explorer, language pages, and variant comparison; marked as illustrative and validated at build
  time. The start page counts the current default-size results of each language's `headline`
  variants
- The EU-27 CO₂ emission factor with its year and official source in `src/data/co2-factors.json`
- The state of the public language repositories in `src/data/open-languages.json`, with the check date

- The task facts (version, category, constants, starting values, sizes, checks, expected output),
  written to the uncommitted `src/data/tasks.json` from `samples` at the commit in
  `src/data/samples-pin.json`, the only place of the pin. Explanatory texts are the site's own, in
  `src/i18n/`
- Brand files from brand export 0.1.0 (design "Terminal"): colors in `src/styles/tokens.json`,
  self-hosted JetBrains Mono, logo lockups, favicons, touch icon, and social preview. Copies; do not
  edit them here. No third-party requests.

## Does not contain

- Results data: [`results`](https://github.com/joulemark/results)
- Measured numbers maintained by hand

## Usage

Requires Node (version in `.node-version`), pnpm (version in `package.json`), `just`, and Git.
The first build needs network access to fetch `samples`.

- `just install` installs the pinned dependencies and the test browsers.
- `just test` runs language, unit, integration, end-to-end, and page weight tests. CI fails below 90 % coverage:
  unit tests for the TypeScript in `src/`, integration tests for components, layouts, and pages,
  end-to-end tests for the browser scripts in `public/`, plus every control on every built page.
- `just budget` checks what each built page transfers on a first visit against the limits in
  `budget.json`, in bytes per type. Text files count with gzip level 6, fonts as stored.
  Raise a limit only in a pull request that states the new measured value.
  `default` holds the limits of every page, `pages` the ones a single page has instead.
- The end-to-end tests check every built page against WCAG 2.2 A and AA (axe, both themes) and
  for sideways overflow at 320 px, also with wider text spacing.
  The point charts are also checked for overlapping labels, which `src/lib/chart-labels.ts` places at
  build time.
- `pnpm run tasks` writes the task facts; `dev`, `build`, `check`, and the tests run it first. Git
  fetches the pinned commit once into `node_modules/.cache/`, so later runs work offline. The build
  fails on a task definition with unexpected content, and when the tasks there differ from
  `src/lib/task-ids.ts`. To update, change the pin and review the texts of the tasks.
- `just dev` starts the development server.
- `just ci` checks, tests, and builds the site.

## Status

The start page (statement, links, a terminal block with build commands, and the comparison chart), the results table with filters kept in the address, the explorer that compares up to three results of one task, machine, and core count, the insights charts (energy and time, versions, JIT and AOT, core counts), the task pages, a language overview with one page and one variant comparison per language, method, contribute, about, and license pages, a component overview, and a 404 page exist. The comparisons and the results table use invented data; the task descriptions follow `samples`. The site is published as a preview on <https://joulemark.github.io/>, excluded from search engines with `noindex`. `sitemap.xml` and `robots.txt` are generated from the page list (filtered comparison views are `noindex` and not listed). Each site language has an RSS feed (`feed.xml` below its root), without entries until something is released; set `PREVIEW` in `src/lib/site.ts` to `false` at launch; `robots.txt` then also states that all AI crawlers are allowed. Pages carry schema.org JSON-LD, and each language has an `llms.txt` generated from the page list. There are no published results.

## Funding

The Support page, its footer link, and the About paragraph are off and not built. To activate them,
set `SUPPORT` in `src/lib/site.ts` to `true`, add real provider accounts to `SUPPORT_LINKS`, adjust
the tests that expect it to be off, and add `.github/FUNDING.yml`. Before that: review the
non-commercial statement in the imprint, add the payment provider to the privacy notice, and clarify
the tax treatment.

## License

MIT, see [LICENSE](https://github.com/joulemark/joulemark.github.io/blob/main/LICENSE).

JetBrains Mono is licensed under [SIL OFL 1.1](src/assets/fonts/JetBrainsMono-OFL.txt).

The Joulemark name and logo are all rights reserved, see [NOTICE](https://github.com/joulemark/.github/blob/main/NOTICE.md).
