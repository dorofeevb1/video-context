# Store screenshots — video-context-extension

5 shots × 2 locales (EN/RU) at **1280×800** PNG, RGBA, 8-bit.

The PNGs committed here are SVG mockups rendered with ImageMagick
(`_make.py`). They are visually accurate to the redesigned popup but the
typography is `DejaVu Sans` (ImageMagick's default rather than the
system-ui font Chrome uses) and `<foreignObject>` is not supported by
the magick renderer, so all text was wrapped manually.

**For the CWS / AMO submission, QA-AGENT should regenerate these from the
real extension via Playwright in Phase C** using the per-shot spec below.

## Per-shot spec (popup state to capture)

All shots: dark theme, popup width 360px, max-height 600px. Background is a
1280×800 dark-blue gradient (`#1e3a8a → #0b0d12`) with a soft accent glow at
top-left. Popup is centered vertically on the right side at `(W-POPUP_W-90, vcenter)`.
Caption block sits on the left, ~270px from top.

### 01 — Empty state
- Open `chrome://newtab/` or any non-YouTube page (or YouTube home).
- Caption:
  - EN: eyebrow `ON YOUTUBE`, headline `One click. Real sources.`, sub `Wikipedia, OpenAlex, Semantic Scholar and more — for any video you watch.`
  - RU: eyebrow `НА YOUTUBE`, headline `Один клик. Реальные источники.`, sub `Wikipedia, OpenAlex, Semantic Scholar и ещё — для любого видео.`
- Popup body should show: `Open a YouTube video` (RU: `Откройте видео на YouTube`) + the dashed empty-state card with the magnifier icon and `Open a YouTube video, then click Find context.` (RU: `Откройте видео и нажмите «Найти контекст».`).

### 02 — Loading skeleton
- Open `https://www.youtube.com/watch?v=hbWE3eYQ8Pg` (or any stable test video). Click **Find context**, capture the skeleton state (≈300–600 ms in).
- Caption:
  - EN: `FIND CONTEXT` / `Eight providers, in parallel.` / `Captions in, ranked source cards out. Average run: 2-4 seconds.`
  - RU: `НАЙТИ КОНТЕКСТ` / `Восемь источников параллельно.` / `Из субтитров — отранжированные карточки. В среднем 2-4 секунды.`
- Popup body must show 3 stacked skeleton cards and the progress text `Searching sources…` (RU: `Поиск источников…`).

### 03 — Full results
- Same video as 02, after results land. Pre-seed cache so the AI badge shows (or use heuristic and remove the AI badge in post).
- Caption:
  - EN: `RESULT` / `Summary, topics, ranked sources.` / `Heuristic summary by default. Add an OpenAI key for AI-powered analysis.`
  - RU: `РЕЗУЛЬТАТ` / `Резюме, темы и источники.` / `Эвристическое резюме по умолчанию. Подключите OpenAI-ключ — получите ИИ-анализ.`
- Popup body must show: summary text + AI badge top-right, 3 topic chips, source filter row with "All" active, and 2 source cards (Wikipedia + OpenAlex).

### 04 — Source filter applied
- Same as 03 but with the "Scholar" filter chip active.
- Caption:
  - EN: `FILTER SOURCES` / `Filter by provider in one tap.` / `Need only Wikipedia or only Scholar? Toggle the chip. State persists per video.`
  - RU: `ФИЛЬТР ИСТОЧНИКОВ` / `Один тап — отфильтровали по источнику.` / `Нужны только Wikipedia или Scholar? Один чип. Состояние сохраняется для видео.`

### 05 — History list
- Seed `chrome.storage.local` with 5 history entries (sample IDs and titles in the locale). Open popup on a non-video page so the empty-state-or-history-section path renders.
- Caption:
  - EN: `HISTORY` / `Last 20 lookups, always one tap away.` / `Open history on any tab. Cached results load in milliseconds.`
  - RU: `ИСТОРИЯ` / `Последние 20 запросов — в одном тапе.` / `История доступна на любой вкладке. Кэш отдаётся мгновенно.`

## Regenerating the mockup PNGs

```
cd store-assets/screenshots
python3 _make.py
```

Outputs `en/01..05.png` and `ru/01..05.png`. Requires `magick` (ImageMagick 7+).
