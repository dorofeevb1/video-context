# Privacy Policy — video-context-extension

_Last updated: 2026-05-27._

This is the formal, publishable privacy policy for the video-context-extension
browser extension. The source of truth for the behaviour described here is the
code in this repository.

## Summary

- No developer-owned servers. No analytics. No advertising.
- All data stays on your device unless you click an action that contacts a
  third-party API.
- No personally identifying information is collected.

## Data we collect

**None.** The extension transmits no data to the developer. There is no
telemetry endpoint, no error-reporting beacon, no analytics pixel.

## Data we store on your device

| Storage area           | Contents                                              | Retention |
|------------------------|-------------------------------------------------------|-----------|
| `chrome.storage.local` | Per-video cache (`context:v9:<videoId>`) holding the analyser output and source list | 24 hours |
| `chrome.storage.local` | History list — last 20 successful results (videoId, title, timestamp) | until cleared |
| `chrome.storage.sync`  | UI language, provider toggles, search language, optional API keys (OpenAI, Google CSE key + CX, SerpAPI key) | until cleared |

Removing the extension from `chrome://extensions` wipes all of the above. No
remote account exists because the extension has no account system.

If you have Chrome sync turned on, `chrome.storage.sync` content roams to
other signed-in devices using your Google account. That is Chrome's normal
sync behaviour; the extension does not contact any sync server itself.

## Data we send to third parties (only on your action)

The following endpoints are reached when you click **Find context** in the
popup. Endpoints marked _opt-in_ require a user toggle in **Options** or a
user-supplied API key.

### YouTube

- `https://www.youtube.com/*` — read the active tab's video title and caption
  track URL via `chrome.scripting.executeScript`. No identifier is added.

### Wikipedia (default-on)

- `https://*.wikipedia.org/*` — query the public MediaWiki search and
  extract APIs.

### Wikidata (opt-in)

- `https://www.wikidata.org/*` — entity search via `wbsearchentities`.

### DuckDuckGo (default-on)

- `https://api.duckduckgo.com/*` — Instant Answer API for abstract and
  related topics. No SERP scraping.

### Internet Archive (opt-in)

- `https://archive.org/*` — item search.

### OpenAlex (opt-in)

- `https://api.openalex.org/*` — academic works search.

### Semantic Scholar (opt-in)

- `https://api.semanticscholar.org/*` — paper search.

### Google Programmable Search (opt-in, requires user-supplied key + CX)

- `https://www.googleapis.com/customsearch/v1` — your API key and CX are
  attached as query parameters. Quota and billing are governed by your
  Google Cloud account.

### SerpAPI (opt-in, requires user-supplied key)

- `https://serpapi.com/*` — your API key is attached as a query parameter.

### OpenAI (opt-in, requires user-supplied key)

- `https://api.openai.com/*` — when an API key is set, the analyser sends
  the truncated transcript (up to the configured character limit) plus the
  video title to `/v1/chat/completions`. The default model is
  `gpt-4o-mini`; you can change it in **Options**.
- If you point `openaiBaseUrl` at a different OpenAI-compatible endpoint
  (e.g. local LLM server), Chrome may prompt for an additional host
  permission on `http://localhost/*` or `http://127.0.0.1/*`. This is the
  Chrome `optional_host_permissions` flow.

## What we do NOT collect

- No keystrokes, mouse positions, scroll positions, or page content outside
  the caption track and title.
- No identifiers (browser fingerprint, install ID, ad ID, user agent
  beacons).
- No analytics events.

## Why we ask for each Chrome permission

| Permission | Why |
|------------|-----|
| `storage`  | Cache, history, and settings — see table above. |
| `scripting`| Inject a short read-only function into the active YouTube tab to read the title and caption track. Runs only on user click. |
| `activeTab`| Resolve the URL of the tab the user clicked from, scoped to that tab only. |

## Children's privacy

The extension is not directed at children under 13. It does not knowingly
collect data from anyone.

## Changes to this policy

If we change this policy, the new version will be committed to the
repository with a new "Last updated" date and an entry in [CHANGELOG.md](../CHANGELOG.md).

## Contact

Security: see [SECURITY.md](../SECURITY.md).
General questions: open an issue on the project repository.
