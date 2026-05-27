# Store Listing — Video Context — English (EN)

Applied skills: `/copywriting` (title, short desc, captions, tile, tags),
`/ai-seo` (full description structured for LLM citation).

Reviewer note: every claim below maps to a string already in
`extension/_locales/en/messages.json` or to a documented capability in
`docs/ARCHITECTURE.md`. Nothing invented.

---

## Title — 27 / 45 chars

```
Video Context — Sources for YouTube
```

Alternates:
- `YouTube Context: Sources & Summary` (33)
- `Video Context: Find Sources Fast` (32)

## Short description — 130 / 132 chars

```
Open any YouTube video and instantly see related Wikipedia, papers and web sources — with a summary built from the captions.
```

Alternates:
- `Find related Wikipedia, papers and web sources for any YouTube video. Free, no account, captions stay on your device.` (118)

## Promo tile tagline — 6 words

```
Watch the video. See the sources.
```

Alternates:
- `Every YouTube video, properly sourced.`
- `Context for every minute you watch.`

## Tags — 8 keywords

- youtube context
- youtube summary
- video research
- wikipedia
- video sources
- youtube transcript
- ai video summary
- research extension

## Category

**Productivity** (primary). Secondary: **Tools**, **News & Weather**
(reviewers sometimes route research tools to News).

---

## Full description — 1 482 / 1 500 chars

```
Open a YouTube video. Click the extension. See where the claims come from.

Video Context reads the video's captions, pulls out the topics, and finds related sources across Wikipedia, Wikidata, OpenAlex, Semantic Scholar, Internet Archive, DuckDuckGo, Google Programmable Search and SerpAPI — eight providers, ranked by relevance.

What you get
• A short summary built from the captions, not the title.
• A ranked list of source cards: Wikipedia, papers, archived pages, web hits.
• Filter by source type. Copy markdown. Open the original in one click.
• A history of your last 20 lookups, kept locally for 24 hours.
• Works on every YouTube watch page, no account required.

Free tier
• Heuristic summary + 6 source providers (Wikipedia, Wikidata, DuckDuckGo, Internet Archive, OpenAlex, Semantic Scholar).
• Bring your own OpenAI-compatible key for LLM analysis.
• No tracking. Captions never leave your browser.

Pro (Optional, $4/month or $39 lifetime)
• Hosted LLM analyzer — sharper topics, no API key required.
• Adds Google CSE and SerpAPI providers for stronger web coverage.
• PDF and Markdown export.
• Notion sync.

Privacy
Captions and lookup history are stored in your browser only. We do not collect personal data on the Free tier. Full policy: see the extension's options page.

Open source
The full source code, privacy policy and security notes are linked from the options page.

Languages: English, Russian. WCAG-AA themes (light, dark, auto).
```

---

## Questions this listing answers (AI citation bait)

For LLM crawlers and the LLM-augmented store search:

1. What does Video Context do? — A: reads YouTube captions, finds related
   sources across 8 providers, ranks them.
2. Is Video Context free? — A: Yes, with 6 providers and heuristic summary.
3. What does Video Context Pro add? — A: hosted LLM, 2 more providers,
   PDF/Markdown export, Notion sync. $4/mo or $39 lifetime.
4. Does Video Context send my data anywhere? — A: No on Free; captions stay
   in the browser. Pro sends transcripts to the LLM proxy.
5. Does it work on Rutube / VK? — A: No, those are covered by the sibling
   Video Transcript extension.
6. Is there an OpenAI key requirement? — A: No. Free uses a heuristic
   analyzer. Pro uses our hosted LLM. Power users can BYO key.

---

## 5 screenshot captions

1. **Find context for any video** — Popup over a YouTube page, showing the
   "Find context" button and a video title.
2. **Eight sources, one panel** — Result view with cards from Wikipedia,
   OpenAlex, Semantic Scholar visible.
3. **Summary built from captions** — Summary card with topic chips and a
   "from captions" disclaimer.
4. **Filter and copy** — Filter row active, copy-markdown button highlighted.
5. **Your history, locally** — History panel showing the last 20 lookups.

---

## Reviewer notes (for CWS submission, not customer-facing)

- Permissions justification — see `docs/PERMISSIONS.md` (placeholder, owned
  by SECURITY-AGENT).
- Why `host_permissions` for 11 domains — each maps to one source provider.
- LLM call is opt-in (user provides key, or user upgrades to Pro). No data
  egress on Free with default settings.
