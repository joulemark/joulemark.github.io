# Contributing to joulemark.github.io

This repository takes changes to the website that presents the Joulemark results.

All contributions follow the rules below, so that every Joulemark repository works the same way.

## Expectations

- Write code, comments, documentation, commit messages, issues, and pull requests in US English.
- Open or pick an issue before you start, and say that you work on it.
- Keep pull requests small and about one thing. Do not reformat unrelated code.
- Update the documentation when behavior or a public interface changes.
- Do not change repository settings, workflows, or shared configuration files unless the issue asks for it.
- Contributions are licensed under the license of this repository.

## Repository layout

| Path        | Content                                                        |
| ----------- | -------------------------------------------------------------- |
| `src/`      | Pages, layouts, components, styles, and TypeScript logic       |
| `src/i18n/` | One JSON file per language                                     |
| `src/data/` | Data shown on the site                                         |
| `public/`   | Browser scripts and static files                               |
| `tests/`    | Language, unit, integration, end-to-end, and page weight tests |
| `justfile`  | Commands                                                       |

## Development workflow

1. Fork the repository, or create a branch if you have write access.
2. Branch from `main`. Keep the branch short-lived.
3. Install what is needed, then make your change.
4. Run all checks before you open a pull request.

| Command        | Purpose                                                            |
| -------------- | ------------------------------------------------------------------ |
| `just install` | Install the pinned dependencies and the test browsers              |
| `just dev`     | Start the development server                                       |
| `just lint`    | Check formatting, types, and static rules                          |
| `just test`    | Build the site and run all tests, including the page weight budget |
| `just ci`      | Run `lint`, `test`, and the dependency audit                       |

You need Node (version in [`.node-version`](.node-version)), pnpm (version in [`package.json`](package.json)), and `just` 1.60.0. If the test browsers miss system libraries, run `pnpm exec playwright install-deps chromium firefox`, as CI does.

Unit, integration, and end-to-end tests each need 90 % coverage. Raise a limit in `budget.json` only in a pull request that states the new measured value.

Pin every version you add: toolchains, packages, actions, and container base images (by digest).

## Commit messages

Commit messages and pull request titles follow [Conventional Commits 1.0.0](https://www.conventionalcommits.org/en/v1.0.0/):

```text
<type>[optional scope]: <description>
```

| Type       | Use for                                    |
| ---------- | ------------------------------------------ |
| `feat`     | New behavior                               |
| `fix`      | Bug fix                                    |
| `perf`     | Faster or leaner, with measurements        |
| `refactor` | Restructuring without a change in behavior |
| `test`     | Tests only                                 |
| `docs`     | Documentation only                         |
| `style`    | Formatting only                            |
| `build`    | Build system and dependencies              |
| `ci`       | Workflows and CI configuration             |
| `chore`    | Maintenance that fits no other type        |
| `revert`   | Reverts an earlier commit                  |

Mark a breaking change with `!` after the type or scope, or with a `BREAKING CHANGE:` footer.

## Pull requests

The description contains:

- What changes and why
- The issue: `Closes #<number>`, or `Refs #<number>` if the issue stays open
- The checks you ran and their results
- Tests for new behavior
- For performance changes: runtime and memory before and after, the environment, and the command to reproduce

## Review and merge

- `main` accepts changes through pull requests only.
- A pull request needs 1 approval from the code owners, `@joulemark/owners-community`.
- New commits dismiss an earlier approval.
- All review threads are resolved before the merge.
- Pull requests are squash merged. The pull request title becomes the commit title.

## Data and security

- Never commit secrets, personal data, or customer data. Test data is synthetic.
- Code from a pull request does not run on the measurement machine.
- Do not report vulnerabilities in a public issue. Use "Report a vulnerability" under the "Security" tab of the repository.
