# Troubleshooting

Errors that show up in the popup map to the codes below. Reload the extension
(`chrome://extensions` → ↻) if a fix above says so.

## NOT_YOUTUBE

You ran **Find context** on a tab that is not a YouTube watch page. The URL
must be `youtube.com/watch?v=...`. Channel pages, shorts, playlists, and
Shorts URLs are not supported at v1.0.

## NO_CAPTIONS

The video has no caption track in any language and no manual transcript
fallback. Try these in order:

1. Click the **CC** button in the YouTube player to confirm captions exist.
   If the button is hidden, the video has none.
2. Open the **About this video** field in the popup and paste your own
   topic description, then click **Find context** again. The pipeline runs
   off your text.
3. Try a different video to confirm the extension is healthy.

## PROVIDER_FAILED

A provider returned 4xx or 5xx three times in a row. The circuit breaker
opens for 60s, after which the next request retries. If it keeps happening:

- Wikipedia / Wikidata / DuckDuckGo: usually a transient outage. Wait.
- OpenAlex / Semantic Scholar: free tiers are rate-limited; spread requests.
- Google CSE: check your quota at
  https://console.cloud.google.com/apis/dashboard.
- SerpAPI: check the SerpAPI dashboard for plan/balance.
- OpenAI: confirm the key in **Options** is correct and has remaining credit.

## RATE_LIMITED

A provider returned HTTP 429. Same fix as above. If you see this on every
search, the underlying API has tightened its quotas; reduce the number of
enabled providers in **Options**.

## TIMEOUT

A provider did not respond within the per-call budget. Same fixes as
`PROVIDER_FAILED`.

## BAD_INPUT

The popup sent a malformed message. Reload the extension and the page.

## INTERNAL

An unexpected exception escaped the pipeline. Reload the extension. If it
repeats, open the service worker console (`chrome://extensions` → **service
worker** link on the card) and grab the stack trace before filing an issue.

## Popup is empty, no error

The pipeline is still running. The popup shows a progress badge during
transcript fetch and provider fan-out. If the badge sits at the same phase
for more than 60s, reload the extension.

## Popup shows the wrong video's results

You opened **Find context** on a different tab than the one currently in the
foreground. Close the popup, click the YouTube tab you want, then reopen the
popup.

## Cached result is stale

Cache TTL is 24 hours per video ID. Click **Refresh** in the popup, or open
**Options → Clear cache**.

## OpenAI returns 401 with a valid key

The key may be active but missing the model permission you selected. Open
**Options**, set the model to a name your account has access to (`gpt-4o-mini`
is the safe default), save, retry.

## Settings did not save

`chrome.storage.sync` has a 100KB total cap. If you have synced too many
things across Chrome extensions, the write can silently fail. Open
**Options**, clear unused fields, save again. As a last resort, set
`Storage area` to local in **Options** (the cache already lives in
`local`).
