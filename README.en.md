<div align="center">

<img src="extension/icons/icon-128.png" alt="Video Context" width="96" height="96">

# Video Context

**YouTube captions → topics → linked sources.** Encyclopedias, scientific databases, and the open web — surfaced as a card grid in the popup, with no developer-owned backend.

[![Chrome MV3](https://img.shields.io/badge/Chrome-MV3-4285F4?style=flat-square&logo=googlechrome&logoColor=white)](docs/INSTALL.md)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?style=flat-square&logo=typescript&logoColor=white)](extension/)
[![License MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](docs/TERMS.md)
[![Version](https://img.shields.io/badge/version-1.0.0-ff0033?style=flat-square)](CHANGELOG.md)
[![CI](https://img.shields.io/badge/CI-pending-lightgrey?style=flat-square)](.github/workflows/ci.yml)

[Install](#quick-start) · [Features](#features) · [Docs](#documentation) · [Support](#support) · [Русский](README.md)

</div>

---

## What it does

When you open a `youtube.com/watch?v=…` page:

1. The extension reads the transcript from caption tracks (Innertube; transcript-panel fallback).
2. Topics and a summary are produced — heuristically by default, or via your OpenAI-compatible key.
3. Up to eight providers are queried: Wikipedia, Wikidata, DuckDuckGo, OpenAlex, Semantic Scholar, Internet Archive, Google CSE, SerpAPI.
4. The results are ranked and shown as cards in the popup; results are cached by `videoId` for 24 hours.

There is no developer-owned server. All outbound traffic targets public APIs or services you have entered keys for.

---

## Features

- YouTube `watch?v=…` and Shorts, **Find context** action in the popup.
- Transcript via Innertube; fallback to the in-page transcript panel.
- Heuristic analyser by default; LLM analyser (`AI` badge) when an OpenAI-compatible key is set. Auto-fallback to heuristics on network error.
- Eight providers; user picks which to enable and reorder in **Options** (⚙).
- 24-hour cache per `videoId`; popup shows the last 20 successful runs.
- UI locales: `ru`, `en` (`chrome.i18n`); the search language is a separate setting.
- Manifest V3 with `script-src 'self'` CSP — no `eval`, no inline scripts.
- Per-provider circuit breaker: 3 consecutive failures → 60-second cool-down.

Full reference: [docs/USER_GUIDE.md](docs/USER_GUIDE.md) (Russian; English translation is TODO).

---

## Quick start

```bash
git clone https://github.com/dorofeevb1/video-context-extension.git
cd video-context-extension/extension
npm ci && npm run build
```

Then in Chrome: `chrome://extensions` → **Developer mode** → **Load unpacked** → pick `extension/dist/`.

Open any YouTube video, click the extension icon, then **Find context**.

For Chrome Web Store install and developer details, see [docs/INSTALL.md](docs/INSTALL.md).

---

## Screenshots

Screenshots and short GIFs of the main flows live in [docs/media/](docs/media/). For the current tag they are marked TODO; QA captures them through Playwright (see plan in `TEAM_PLAN.md`).

---

## Documentation

| Document | Contents |
|----------|----------|
| [docs/INSTALL.md](docs/INSTALL.md) | Web Store and unpacked install |
| [docs/USER_GUIDE.md](docs/USER_GUIDE.md) | Full user guide (RU) |
| [docs/FAQ.md](docs/FAQ.md) | Common questions |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Errors and fixes |
| [docs/DEVELOPER.md](docs/DEVELOPER.md) | Build, tests, messaging |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Layers, contracts, patterns |
| [docs/API.md](docs/API.md) | Public interfaces and message types |
| [docs/RELEASE.md](docs/RELEASE.md) | Release process, versions, ZIPs |
| [docs/PRIVACY_POLICY.md](docs/PRIVACY_POLICY.md) | CWS-ready privacy policy |
| [docs/TERMS.md](docs/TERMS.md) | Terms of use (MIT) |
| [SECURITY.md](SECURITY.md) | CSP, permissions, vulnerability reports |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to send a PR |
| [CHANGELOG.md](CHANGELOG.md) | Release history |

---

## Development

```bash
make install   # npm ci in extension/
make build     # vite build → extension/dist
make test      # vitest
```

See [docs/DEVELOPER.md](docs/DEVELOPER.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Support

- Issues and code: https://github.com/dorofeevb1/video-context-extension
- Contact: **dorofeevb1@gmail.com** (questions, bug reports, security)
- Optional donation (RU, card / SBP): https://pay.cloudtips.ru/p/0290bc9b

---

## License

MIT. See [docs/TERMS.md](docs/TERMS.md).
