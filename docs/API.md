# API reference

Public surface of `extension/src/app/` (use cases) and `extension/src/infra/`
(adapters). All paths below are relative to `extension/src/`.

The dependency rule from [ARCHITECTURE.md](ARCHITECTURE.md) holds: `app/`
calls `infra/`; nothing in `infra/` imports from `app/`.

## Messaging contract

Defined in `domain/messages.ts`. Every popup ↔ background message uses a
discriminated union. Handlers return `Response<T>` (never throw across the
boundary).

```ts
type Request =
  | { type: 'FIND_CONTEXT'; videoId: string; tabId: number; force?: boolean }
  | { type: 'GET_PROGRESS'; videoId: string }
  | { type: 'GET_HISTORY' }
  | { type: 'GET_CACHED'; videoId: string }
  | { type: 'CANCEL'; videoId: string };

type Response<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string; cause?: string } };

type ErrorCode =
  | 'NO_TRANSCRIPT' | 'PROVIDER_FAILED' | 'TIMEOUT'
  | 'RATE_LIMITED' | 'BAD_INPUT' | 'INTERNAL';
```

## `app/use-cases/findContext.ts`

```ts
type FindContextInput = {
  tabId: number;
  url: string;
  manualText?: string;
  skipCache?: boolean;
};

async function findContext(payload: FindContextInput): Promise<ContextResult>;
```

The full pipeline: cache → transcript → analyse → provider fan-out → rank →
persist. Throws `NOT_YOUTUBE`, `NO_CAPTIONS`, or `CANCELLED`.

## `infra/search/index.ts`

```ts
const providers: SearchProvider[];

async function runSearch(
  queries: string[],
  settings: ExtensionSettings,
  signal?: AbortSignal,
  anchorTerms?: string[],
): Promise<SearchResult[]>;
```

`runSearch` fans queries across every enabled provider, wraps each call in
the circuit breaker, and content-enriches Wikipedia hits.

## `infra/search/enrich.ts`

```ts
async function enrichSourceContent(
  sources: SearchResult[],
  lang: SearchLang,
  signal?: AbortSignal,
): Promise<SearchResult[]>;
```

Fills missing `content`/`snippet` on aggregated results (Wikipedia intro
lookups, Wikidata snippet promotion).

## `infra/search/providers/*.ts`

Each provider exports a free `search*` function and a `*Provider` object that
adapts it to the `SearchProvider` interface in `domain/search-provider.ts`.

| File | Free function | Provider object |
|------|---------------|-----------------|
| `wikipedia.ts` | `searchWikipedia`, `fetchWikipediaByTitles`, `inferCuratedWikiTitles`, `filterWikipediaResults` | `wikipediaProvider` |
| `duckduckgo.ts` | `searchDuckDuckGo` | `duckduckgoProvider` |
| `wikidata.ts` | `searchWikidata` | `wikidataProvider` |
| `archive.ts` | `searchInternetArchive` | `archiveProvider` |
| `openalex.ts` | `searchOpenAlex`, `reconstructOpenAlexAbstract` | `openalexProvider` |
| `semantic-scholar.ts` | `searchSemanticScholar` | `semanticScholarProvider` |
| `google-cse.ts` | `searchGoogleCse` | `googleCseProvider` |
| `serpapi.ts` | `searchSerpApi` | `serpapiProvider` |

`SearchProvider` shape:

```ts
interface SearchProvider {
  id: string;
  enabled(settings: ExtensionSettings): boolean;
  search(
    query: string,
    opts: SearchOptions,
    settings: ExtensionSettings,
    signal?: AbortSignal,
  ): Promise<SearchResult[]>;
}
```

## `infra/http/breaker.ts`

```ts
async function withBreaker<T>(
  providerId: string,
  fn: () => Promise<T>,
  fallback?: () => T,
): Promise<T>;
```

Per-key circuit breaker. Three consecutive failures open the breaker for
60s. The breaker never throws; on a failed or short-circuited call it
returns `fallback()` (default: empty array).

`__resetBreakers()` is exported for tests only.

## `infra/storage/cache.repo.ts`

```ts
function cacheKey(videoId: string): string;        // "context:v9:<videoId>"
async function getCached(videoId: string): Promise<ContextResult | null>;
async function setCached(
  videoId: string,
  result: ContextResult,
  transcriptLang?: string,
): Promise<void>;
async function clearCached(videoId: string): Promise<void>;
```

24-hour TTL. Entries older than that are removed on read.

## Generating reference docs

JSDoc annotations cover every exported function above. To generate HTML
reference, install TypeDoc:

```bash
cd extension
npx typedoc --out ../docs/api-html src/app src/infra
```

This step is optional and not part of the CI build.
