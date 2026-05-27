# FAQ

## 1. Why does the extension need `storage`, `scripting`, and `activeTab`?

| Permission | Used for |
|------------|----------|
| `storage` | Settings, API keys, cache, history (all on your device). |
| `scripting` | Inject a small function into the YouTube page to read the title and the caption track URL. Runs only when you click **Find context**. |
| `activeTab` | Resolve the current tab's URL when you open the popup. Nothing more. |

No `webRequest`, no `cookies`, no `<all_urls>`.

## 2. Is my data sent anywhere?

Only to the third-party sources you have enabled in **Options**. The list of
endpoints is in [PRIVACY_POLICY.md](PRIVACY_POLICY.md). There is no developer
server.

## 3. Does it use my OpenAI quota?

Only when you paste an API key into **Options**. With no key, the extension
uses a local heuristic analyser — no LLM call, no cost.

## 4. Why don't I see any sources?

Open the **Options** page and confirm at least Wikipedia is enabled. Then:

- Some videos have no captions. The pipeline needs a transcript.
- A provider may be temporarily rate-limited; the circuit breaker silently
  skips it for 60s. Wait, retry.
- The current video's topic may be very narrow. Paste your own description
  in the **About this video** field and click **Find context** again.

## 5. Why is the result the same for two different videos?

You probably hit the 24-hour cache. Open the popup and use **Refresh** (or
clear via **Options → Clear cache**).

## 6. Does it work on non-YouTube videos?

No. The current version reads only YouTube captions. The sibling project
[youtube-transcript-extension](../../youtube-transcript-extension) covers
Rutube and VK for transcript-only flows.

## 7. Can I run it without an internet connection?

No. Captions, Wikipedia, and the other providers all need network access.
There is no offline mode at v1.0.

## 8. How do I add Google Search results?

Get a Google Programmable Search Engine ID and an API key from
https://programmablesearchengine.google.com/. Paste both into **Options →
Google CSE**. Free tier: 100 queries/day.

## 9. Does it work in incognito?

Not by default. Chrome blocks extensions in incognito unless you opt in:
`chrome://extensions` → **Details** on the card → **Allow in incognito**.

## 10. Where can I report a security issue?

Email the address in [SECURITY.md](../SECURITY.md). Please don't open a public
GitHub issue for unfixed vulnerabilities.
