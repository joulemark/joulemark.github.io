<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/joulemark/.github/main/assets/logo/lockup-horizontal-on-dark.svg">
  <img src="https://raw.githubusercontent.com/joulemark/.github/main/assets/logo/lockup-horizontal-on-light.svg" alt="Joulemark" width="280">
</picture>

Website that presents the Joulemark results.

## Contains

- Astro site scaffold with reusable components in `src/components/`
- One JSON file per language in `src/i18n/`. Its `$meta` block sets the native `name`,
  `maintenance` (`project` languages stay complete, `community` languages may fall behind),
  `released` (listed in the language menu; set from 90 % translated and kept), and `direction`
- Invented sample data in `src/data/sample.json`, marked as illustrative

## Does not contain

- Results data: [`results`](https://github.com/joulemark/results)
- Measured numbers maintained by hand

## Usage

Requires Node (version in `.node-version`), pnpm (version in `package.json`), and `just`.

- `just install` installs the pinned dependencies and the test browsers.
- `just test` runs language, unit, integration, end-to-end, and page weight tests. CI fails below 90 % coverage:
  unit tests for the TypeScript in `src/`, integration tests for components, layouts, and pages,
  end-to-end tests for the browser scripts in `public/`, plus every control on every built page.
- `just budget` checks what each built page transfers on a first visit against the limits in
  `budget.json`, in bytes per type. Text files count with gzip level 6, fonts as stored.
  Raise a limit only in a pull request that states the new measured value.
- The end-to-end tests check every built page against WCAG 2.2 A and AA (axe, both themes) and
  for sideways overflow at 320 px, also with wider text spacing.
- `just dev` starts the development server.
- `just ci` checks, tests, and builds the site.

## Status

The start page, the task pages, method, contribute, about, and license pages, a component overview, and a 404 page exist. The comparison uses invented data; the task descriptions follow `samples`. The site is published as a preview on <https://joulemark.github.io/>, excluded from search engines with `noindex`. `sitemap.xml` and `robots.txt` are generated from the page list. Each site language has an RSS feed (`feed.xml` below its root), without entries until something is released; set `PREVIEW` in `src/lib/site.ts` to `false` at launch. There are no published results.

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
