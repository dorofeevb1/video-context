# Contributing

Thanks for your interest. PRs and issues are welcome on the project's GitHub
repository.

## Setup

```bash
git clone <repo-url>
cd video-context-extension
make install        # npm ci in extension/
make build          # full build
make test           # vitest unit suite
```

Node.js 20+ and npm 10+.

Load the unpacked build from `extension/dist/` into Chrome
(`chrome://extensions` → Developer mode → Load unpacked).

## Development loop

- `make dev` — Vite in watch mode, emits to `extension/dist`.
- After every rebuild, click the circular arrow on the extension card in
  `chrome://extensions`. Then reload the YouTube page.
- Service worker console: the **service worker** link on the extension's
  `chrome://extensions` card.

## Branches and commits

- Branch from `main`. Name branches `<phase>/<short-topic>`, e.g.
  `phase-c/docs` or `fix/wikipedia-curated-titles`.
- Keep commits focused. Split refactors from behaviour changes.
- Commit messages: imperative mood, present tense — `Add SerpAPI provider`,
  not `Added SerpAPI provider`.

## Code style

- TypeScript strict mode. No `any` in exported surfaces.
- ESLint and Prettier are wired up; run `npm run lint` and `npm run format`
  before pushing.
- No `console.log` outside `src/shared/logger.ts`. Use the logger.
- No new `innerHTML` writes. Build DOM with `createElement` + `textContent`.
  See [SECURITY.md](../SECURITY.md).
- Strings shown to the user go through `chrome.i18n.getMessage`. Add the
  message to every locale under `extension/_locales/`.

## Tests

- Unit tests live in `extension/src/lib/__tests__/` and alongside their
  modules. New code in `app/` and `infra/` should ship with tests.
- Run with `make test` or `npm test --workspace extension`.
- Coverage target is 80% on `app/` + `infra/`.

## Pull request checklist

- [ ] Branch up to date with `main`.
- [ ] `npm run lint && npm run typecheck && npm test` all green.
- [ ] CHANGELOG entry under `[Unreleased]` if user-visible.
- [ ] Docs updated when behaviour changes (`docs/*.md`).
- [ ] No new permissions in `manifest.json` without a paragraph in
      [SECURITY.md](../SECURITY.md) explaining why.

## Reporting bugs

Open a GitHub issue with:

- Extension version (`extension/manifest.json` → `version`)
- Browser and OS
- Steps to reproduce, expected vs actual
- Service worker console output if available

For security issues, see [SECURITY.md](../SECURITY.md) — do not file public
GitHub issues for unfixed vulnerabilities.
