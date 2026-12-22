# Contributing to Underverse

Thanks for helping. Bug reports, documentation fixes, translations, and component improvements are all welcome.
By taking part you agree to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

- **Bugs and feature requests:** open an [issue](https://github.com/faker6996/underverse/issues/new/choose). For a larger change or a new component, agree on the approach in an issue before writing code.
- **Vulnerabilities:** follow [SECURITY.md](SECURITY.md). Do not open a public issue.

## Development setup

You need Node.js 24 (`nvm use` reads `.nvmrc`) and the npm version that ships with it.

```bash
git clone https://github.com/faker6996/underverse.git
cd underverse
npm ci
npm --prefix packages/underverse ci
npm run dev_v2
```

The documentation site runs at `http://localhost:3000`. No environment file is needed; `.env.example` lists the optional settings.

## Where things live

| Path | Contents |
| --- | --- |
| `packages/underverse/src/` | Component source. Library changes go here. |
| `packages/underverse/tests/` | Unit and interaction tests |
| `packages/underverse/locales/` | Strings shipped with the components |
| `components/ui/` | Re-exports used by the docs site; no component logic |
| `app/` | Documentation site and live examples |
| `i18n/locales/` | Strings of the documentation site |
| `tests/e2e/` | Playwright tests for the documentation site |

## Guidelines

- The library supports React 18 and newer. Do not use React 19-only APIs in `packages/underverse/src/`.
- Do not add a runtime dependency to the package without discussing it in an issue first.
- Style with the semantic theme tokens described in [docs/COLOR_SYSTEM.md](docs/COLOR_SYSTEM.md), not with hardcoded colors.
- Keep keyboard and screen-reader behavior working, and cover it with a test when you change it.
- New product copy goes into all four locales (`en`, `vi`, `ko`, `ja`). Read the matching `i18n/*_rule.md` first, then run `npm run i18n:check`.
- After changing public props or their JSDoc, run `npm run docs:generate-api`.

## Checks

Run these before opening a pull request. CI runs the same commands.

```bash
npm run check                                # lint, types, docs, i18n, package tests
npm --prefix packages/underverse run build   # package build and bundle budgets
npm run build                                # documentation site
```

One test file:

```bash
node --test --experimental-strip-types packages/underverse/tests/<name>.test.mjs
```

End-to-end tests, against the site you just built:

```bash
npm run test:e2e:install
PLAYWRIGHT_USE_BUILD=1 npm run test:e2e
```

`eslint-suppressions.json` records lint findings that predate the current rules. New findings fail the build. If you fix a recorded one, run `npx eslint . --prune-suppressions` and commit the result.

## Pull requests

- Keep each pull request to one topic.
- Add or update tests when behavior changes.
- Add user-facing package changes to the `Unreleased` section of `packages/underverse/CHANGELOG.md`.
- Use [Conventional Commits](https://www.conventionalcommits.org/) for commit messages, such as `fix(ueditor): keep the table width on paste`.

## Releases

Merging to `main` does not publish anything. A maintainer prepares a version with `npm run release:underverse`; pushing its `vX.Y.Z` tag starts the publish workflow. See [PUBLISHING.md](packages/underverse/PUBLISHING.md).
