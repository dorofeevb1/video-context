# Chrome Web Store listing — EN

## Title (≤45 chars)

**Context Finder for YouTube — sources & AI**

(42 chars, includes "Context Finder for YouTube" as the strongest keyword phrase. Falls back to "Context Finder for YouTube" if 42 is rejected at preview.)

Alternates:
- `Video Context — sources for any YouTube` (40)
- `Context for YouTube: cite, research, learn` (42)

## Short description (≤132 chars)

**Pulls captions from any YouTube video, builds a topic summary, and finds Wikipedia, papers, and web sources for what's said.**

(131 chars. Hits the four high-intent keywords: captions, summary, Wikipedia, sources.)

## Full description (≤1500 chars)

What is the video actually about, and where can you read more?

Context Finder for YouTube reads the open video's captions, extracts the topics, and pulls related encyclopedia entries, archived sources, scientific papers, and web links — all in one popup. No paid subscription, no account.

What you get:

- One-click research panel for any YouTube watch page
- Topic-by-topic summary built from the actual captions
- Cross-referenced sources from Wikipedia, Wikidata, Internet Archive, OpenAlex, Semantic Scholar, and DuckDuckGo
- Optional Google Programmable Search and SerpAPI when you bring your own key
- Optional AI summary via any OpenAI-compatible endpoint (your key, your model — including local Ollama or LM Studio)
- Filter results by source type with one tap
- Copy a full Markdown report for notes, essays, or fact-checks
- 24-hour cache plus a 20-item history of recent lookups
- English and Russian UI
- Light, dark, and system theme

Built for students, journalists, researchers, and curious viewers who do not want to take YouTube's word for it.

Privacy: no developer server, no analytics, no tracking. Settings and cache live in your browser's local storage. The extension only contacts a third-party provider when you click "Find context" and only for providers you enabled.

What's new in this version: see the changelog in our GitHub repository.

Support and issues: file at the project's GitHub repository linked from the extension's homepage URL.

## Category

**Productivity** (primary) — Education as secondary if the store allows.

## Search tags (5)

1. youtube research
2. video summary
3. fact check
4. wikipedia for youtube
5. video context

## Permission justifications

Reviewer-facing notes — short, in the user's words, no jargon.

**storage** — Saves your settings (which providers to query, optional API keys, theme) and a 24-hour cache of results so re-opening the same video is instant. Everything stays in your browser.

**scripting** — Reads the open YouTube tab's caption track so the extension can analyze what was actually said. The injected functions are static and shipped in the bundle; no user input is ever turned into code.

**activeTab** — Lets the popup know which YouTube video you have open. The extension never touches a tab you didn't open yourself.

**host: youtube.com, youtu.be** — Required to fetch the caption track and the player's Innertube response for the current video.

**host: *.wikipedia.org, wikidata.org, archive.org, api.openalex.org, api.semanticscholar.org, api.duckduckgo.com** — Free research APIs the extension queries for related sources. Always on by default; each can be toggled off in settings.

**host: googleapis.com** — Google Programmable Search Engine. Used only when you have entered your own Google CSE API key and CX ID.

**host: serpapi.com** — SerpAPI fallback. Used only when you have entered your own SerpAPI key.

**host: api.openai.com** — Optional AI summary. Used only when you have entered your own OpenAI-compatible base URL and key. The extension ships no developer key.

**optional host: http://localhost/*, http://127.0.0.1/*** — Reserved for users who run a local LLM (Ollama, LM Studio) and point the OpenAI-compatible client at it. Requested at runtime; users can decline.

**Remote code:** none. CSP is `script-src 'self'; object-src 'self';` — Chrome would refuse to load it otherwise.
