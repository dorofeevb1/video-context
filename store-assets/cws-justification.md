# Chrome Web Store — Permission Justifications

Paste each block into the matching field of the CWS developer dashboard
when submitting the extension.

## Single purpose

> Find background context, sources, and citations for the YouTube video the
> user is currently watching, using public research APIs and an optional
> user-supplied LLM.

## Permission: `storage`

> Stores user settings (provider toggles, optional API keys, theme), the
> last 20 successful runs (history), and a 24-hour result cache keyed by
> video ID. All storage is local to the user's browser. Nothing is sent
> to a developer server. Source: `src/lib/history.ts`,
> `src/lib/options.ts`, `src/infra/storage/cache.repo.ts`.

## Permission: `scripting`

> Used to read the active YouTube tab's title, caption track, and (when
> needed) Innertube API key. The injected functions live in
> `src/content/youtube-inject.ts`,
> `src/lib/transcript/innertube.ts`, and
> `src/lib/transcript/page-captions.ts`. No user input is ever turned
> into injected code.

## Permission: `activeTab`

> Lets the popup identify the YouTube video the user is currently
> watching. The extension does not query or read any tab the user has not
> actively opened.

## Host permission: `https://*.wikipedia.org/*`

> Free Wikipedia search and summary API. Default-on provider.

## Host permission: `https://www.wikidata.org/*`

> Free Wikidata SPARQL/search endpoint for entity disambiguation.

## Host permission: `https://api.duckduckgo.com/*`

> DuckDuckGo Instant Answer API. Free, no key required.

## Host permission: `https://api.openalex.org/*`

> Free academic-paper metadata API.

## Host permission: `https://api.semanticscholar.org/*`

> Free academic-paper search API.

## Host permission: `https://archive.org/*`

> Internet Archive search API. Free, no key required.

## Host permission: `https://www.googleapis.com/*`

> Google Custom Search Engine API. Used **only** when the user has
> entered their own Google CSE API key in the options page.

## Host permission: `https://serpapi.com/*`

> SerpAPI search results. Used **only** when the user has entered their
> own SerpAPI key in the options page.

## Host permission: `https://api.openai.com/*`

> Optional LLM analyzer. Used **only** when the user has entered their
> own OpenAI API key (or compatible base URL) in the options page. The
> extension never ships or proxies through a developer-owned key.

## Host permission: `https://www.youtube.com/*`, `https://youtube.com/*`

> Fetches the video's caption track and (as a fallback) the Innertube
> player response, both via YouTube's public endpoints.

## Optional host permission: `http://localhost/*`, `http://127.0.0.1/*`

> Reserved for users who run a local LLM gateway (Ollama, LM Studio, etc.)
> and want the extension to point its OpenAI-compatible client at it.
> Requested at runtime; the user can decline.

## Remote code

> The extension contains **no remote code**. Its content security policy
> is `script-src 'self'; object-src 'self';` — Chrome will refuse to
> execute code that did not ship in the extension bundle. All JavaScript
> is bundled at build time by Vite.

## Data usage disclosure

> - **The extension does NOT collect:** PII, health data, financial data,
>   authentication data, personal communications, location, web history,
>   user activity logs.
> - **The extension stores locally:** the user's settings, a short cache
>   of search results, and a recent-runs history.
> - **The extension sends queries to third parties only when the user
>   clicks "Find context" and only to the providers the user has
>   enabled.** Each provider is a public research API; query text is
>   derived from the user's current video.
> - **The extension does NOT sell user data, transfer user data to third
>   parties for unrelated purposes, or use user data to determine
>   creditworthiness.**

## Privacy policy URL

> See `docs/PRIVACY.md` in the source repository. This file should also
> be hosted at a public, persistent URL before submission; the URL goes
> in the "Privacy policy URL" field on the CWS dashboard.
