# Changelog

All notable changes to this project are recorded here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and
the project adheres to [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Layered source tree: `app/`, `domain/`, `infra/`, `shared/`. Old `lib/` is kept
  for backwards-compatible imports while call sites migrate.
- `SearchProvider` interface in `domain/`. Eight provider adapters live under
  `infra/search/providers/` and are registered in `infra/search/index.ts`.
- Per-provider circuit breaker in `infra/http/breaker.ts` (3 consecutive
  failures → 60-second cool-down).
- Cache key bumped to `context:v9:<videoId>` (`infra/storage/cache.repo.ts`).
- `AbortController` wired through `findContext`; `CANCEL` message tears down
  the running job.
- Discriminated `Request`/`Response<T>` messaging contract in
  `domain/messages.ts`.
- CSP `script-src 'self'; object-src 'self'; base-uri 'self'; form-action 'self';`
  in `manifest.json`.
- Favicon DOM is now built via `document.createElement('img')` instead of
  `innerHTML`.
- Shared logger in `shared/logger.ts`; every `console.log` outside the logger
  was removed.
- Design tokens (`--bg`, `--fg`, `--accent`, ...), light/dark/auto themes,
  WCAG-AA contrast in popup and options.
- Documentation: `docs/INSTALL.md`, `docs/FAQ.md`, `docs/TROUBLESHOOTING.md`,
  `docs/PRIVACY_POLICY.md`, `docs/TERMS.md`, `docs/API.md`, `docs/RELEASE.md`,
  `CONTRIBUTING.md`, `CHANGELOG.md`. JSDoc on every exported function in
  `app/` and `infra/`.

### Changed
- Popup redesigned (~360 px wide, 600 px max-height). Header, body, footer
  pattern with skeleton loaders and dismissible inline errors.
- Options page rebuilt with the same design tokens; per-field save state.
- Internet usage minimised by default: only Wikipedia and DuckDuckGo are on at
  first run.

### Fixed
- Wikipedia anchor filter no longer drops valid hits whose first paragraph
  needs enrichment.
- Cache hits now go through the same `recordContextHistory` path as fresh runs.

## [1.0.0] — 2026-05-27

First public release. Targets Chrome Web Store.

### Added
- Find context flow on YouTube `watch?v=…` and Shorts.
- Eight search providers (Wikipedia, Wikidata, DuckDuckGo, OpenAlex, Semantic
  Scholar, Internet Archive, Google CSE, SerpAPI).
- Heuristic analyser; optional LLM analyser (OpenAI-compatible endpoint,
  user-supplied key).
- 24-hour result cache and recent-runs list.
- Russian and English locales (`_locales/ru`, `_locales/en`).
- Open-source under MIT.

[Unreleased]: https://github.com/dorofeevb1/video-context-extension/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/dorofeevb1/video-context-extension/releases/tag/v1.0.0
