# Architecture — video-context-extension

Target architecture for v1.0. Documents the post-refactor shape that BACKEND and
FRONTEND agents will move the code toward. Current code lives under `src/lib/*`
and is fully functional; the moves below are non-breaking renames + interface
extractions.

## 1. High-level diagram

```
                    ┌──────────────────────┐
                    │  YouTube watch page  │
                    └──────────┬───────────┘
                               │ scripting.executeScript
                               │ (title, captions, innertube fallback)
                               ▼
  ┌───────────┐  runtime.sendMessage  ┌──────────────────────────────┐
  │  Popup    │ ────────────────────▶ │   Background Service Worker  │
  │  (UI)     │ ◀──────────────────── │   (orchestration pipeline)   │
  └───────────┘                       └──────────────┬───────────────┘
       ▲                                             │
       │ chrome.storage.local                        │ fetch (host_permissions)
       │ history + cache                             ▼
       │                          ┌────────────────────────────────────┐
       │                          │ Wikipedia · Wikidata · DuckDuckGo  │
       │                          │ OpenAlex · Semantic Scholar        │
       │                          │ Archive.org · Google CSE · SerpAPI │
       │                          │ OpenAI (optional)                  │
       │                          └────────────────────────────────────┘
       │
       ▼
  Options page ──▶ chrome.storage.sync (settings + API keys)
```

## 2. Layers

| Layer          | Responsibility                                  | Where                       |
|----------------|-------------------------------------------------|-----------------------------|
| presentation   | Popup, options page, i18n surface, theming      | `src/ui/popup`, `src/ui/options` |
| application    | Use cases: `findContext`, `getHistory`, etc.    | `src/app/`                  |
| domain         | Pure types and entities (`Card`, `Source`...)   | `src/domain/`               |
| infrastructure | Chrome APIs, http, storage, providers           | `src/infra/`                |
| shared         | Logger, i18n util, errors, guards               | `src/shared/`               |

Rule: dependencies point inward (presentation → application → domain).
Infrastructure implements interfaces declared in `domain/` and is wired into
application via factory.

## 3. Messaging contract

All popup ↔ background traffic is a discriminated union — no anonymous shapes.

```ts
// src/domain/messages.ts
export type Request =
  | { type: 'FIND_CONTEXT'; videoId: string; tabId: number; force?: boolean }
  | { type: 'GET_PROGRESS'; videoId: string }
  | { type: 'GET_HISTORY' }
  | { type: 'GET_CACHED'; videoId: string }
  | { type: 'CANCEL'; videoId: string };

export type Response<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string; cause?: string } };

export type ErrorCode =
  | 'NO_TRANSCRIPT' | 'PROVIDER_FAILED' | 'TIMEOUT'
  | 'RATE_LIMITED' | 'BAD_INPUT' | 'INTERNAL';
```

Every handler returns `Response<T>`. Popup never reads raw `chrome.runtime.lastError`.

## 4. Storage layer

| Bucket                 | What                                         | TTL    |
|------------------------|----------------------------------------------|--------|
| `chrome.storage.sync`  | User settings, provider toggles, API keys    | none   |
| `chrome.storage.local` | History (last 20 successful), per-videoId cache | 24h |

Cache key format: `context:v9:<videoId>` (bumped on shape changes).
Repository pattern: `HistoryRepo` and `CacheRepo` in `src/infra/storage/`, each
exposing `get/set/clear` over typed entities — no raw chrome.storage in app code.

## 5. Error boundaries & logging

- `src/shared/logger.ts` — `info | warn | error`. In production builds, `info`
  is no-op; `warn`/`error` go to `console` (DevTools service worker).
- No `console.log` anywhere outside `logger.ts`.
- Every use case wraps provider calls in `try/catch`, maps to `ErrorCode`, and
  returns `Response<T>` — never throws across the messaging boundary.

## 6. Build pipeline

- Vite 5 + `@crxjs/vite-plugin` v2 → `extension/dist/` for Chrome.
- `tsconfig` strict mode, no `any` in public surface.
- Single command: `npm run build`. CI: lint → typecheck → unit → e2e → build.

## 7. Patterns

- **Adapter for providers.** Each of the 8 sources implements `SearchProvider`:
  ```ts
  interface SearchProvider {
    id: string;
    enabled(settings: Settings): boolean;
    search(q: Query, signal: AbortSignal): Promise<SourceCard[]>;
  }
  ```
  Lives in `src/infra/search/providers/{wikipedia,openalex,...}.ts`.
- **Factory DI.** `src/app/container.ts` wires providers + repos + logger.
  Popup/SW receive a container, not concrete classes.
- **Circuit breaker.** Wrap each provider call in `withBreaker(providerId, fn)`
  — after N consecutive failures, skip for 60s. Keeps slow providers from
  blocking the whole pipeline.
- **i18n.** `chrome.i18n.getMessage` only; never hard-coded user-facing strings.

## 8. Target folder layout

```
extension/src/
  app/
    use-cases/        findContext.ts, getHistory.ts, getCached.ts
    container.ts
  domain/
    messages.ts, entities.ts, errors.ts
  infra/
    chrome/           storage.ts, scripting.ts, tabs.ts
    http/             client.ts, breaker.ts
    transcript/       innertube.ts, page-captions.ts, normalize.ts
    analyze/          heuristic.ts, llm.ts, llm-json.ts
    search/
      providers/      wikipedia.ts, wikidata.ts, duckduckgo.ts,
                      openalex.ts, semantic-scholar.ts,
                      archive.ts, google-cse.ts, serpapi.ts
    rank/             rank.ts, dedup.ts, anchors.ts
    relevance/        cuba.ts
    storage/          history.repo.ts, cache.repo.ts, settings.repo.ts
  ui/
    popup/            popup.html, popup.ts, popup.css
    options/          options.html, options.ts, options.css
  background/         service-worker.ts (entry only — delegates to app/)
  content/            youtube-inject.ts
  shared/             logger.ts, i18n.ts, guards.ts
```

## 9. Trade-offs

- **No DOM framework.** Popup is plain TS + templates. Worth it: <50KB bundle,
  no React/Vue surface to audit for CWS. Cost: hand-rolled state management.
- **Cache in `local`, not `sync`.** Cache can be large; `sync` has a 100KB cap.
- **Provider keys in `sync`.** Convenience (cross-device), documented in
  `PRIVACY_POLICY.md`. No encryption — out of scope for CWS-grade SaaS-light.
