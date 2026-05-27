# Contributing

Thanks for the interest. The project is small enough that a five-line PR is the
norm; please still keep these conventions to make the review fast.

## Local setup

```bash
git clone https://github.com/dorofeevb1/video-context-extension.git
cd video-context-extension
make install         # → npm ci in extension/
make build           # → extension/dist for Chrome
make test            # → vitest
```

Run-time iteration: `cd extension && npm run dev` rebuilds on file changes. Hit
the reload arrow on the extension card in `chrome://extensions` to pick up the
new bundle.

Manifest entry: `extension/manifest.json`. Sources under `extension/src/`.

## Code style

- TypeScript strict mode is on. No `any` in code that crosses the popup ↔
  background or `app/` ↔ `infra/` boundary.
- ESLint and Prettier configs live in the repo. If you add a config, document
  the rule.
- Two spaces, single quotes, trailing commas where ES2017 allows them.
- Imports ordered: built-ins, third-party, project (alphabetical within group).

## Branch and commit naming

| Type     | Prefix     | Example                                  |
|----------|------------|------------------------------------------|
| feature  | `feature/` | `feature/openalex-abstract-fix`          |
| bug fix  | `fix/`     | `fix/wiki-anchor-filter-drops-valid-hit` |
| docs     | `docs/`    | `docs/api-reference`                     |
| refactor | `refactor/`| `refactor/extract-platform-adapter`      |
| chore    | `chore/`   | `chore/bump-vite-5.4`                    |

Commits follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(search): add OpenAlex provider with abstract reconstruction
fix(popup): replace innerHTML favicon with createElement
docs(readme): refresh badges and link to new INSTALL guide
```

## Pull request checklist

Before opening a PR, confirm:

- [ ] `make test` is green.
- [ ] `npm run typecheck` (in `extension/`) is green.
- [ ] `npm run lint` is green.
- [ ] You did not commit secrets (`.env`, API keys, store credentials).
- [ ] User-facing strings go through `chrome.i18n` (`_locales/ru/messages.json`,
      `_locales/en/messages.json`).
- [ ] If you touched the popup or options page, attach a screenshot or short
      GIF in the PR description.
- [ ] You updated `CHANGELOG.md` under `[Unreleased]`.

## Adding a new search provider

1. Implement `SearchProvider` in `src/infra/search/providers/<name>.ts`.
2. Register it in the `providers` array in `src/infra/search/index.ts`.
3. Add a toggle field in `ExtensionSettings` and the options page.
4. Add the host to `host_permissions` in `manifest.json`.
5. Add a row to `docs/PRIVACY_POLICY.md` and the permission justification.
6. Unit-test the parser with a fixture in `extension/src/__tests__/`.

## Reporting bugs and security issues

- Bugs: open an issue on GitHub with a minimal repro.
- Security: see [SECURITY.md](SECURITY.md). Please do not disclose publicly
  before a fix ships.

## License

By contributing you agree your work will be released under the MIT license that
covers the project.
