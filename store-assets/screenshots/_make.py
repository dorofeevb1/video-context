"""
Generate 5 store screenshots × 2 locales (EN/RU) for video-context-extension.

Output: store-assets/screenshots/{en,ru}/0[1-5].png at 1280×800.

The screenshots are SVG mockups (rendered to PNG via ImageMagick).
ImageMagick's SVG renderer does NOT support <foreignObject>, so all text uses
plain <text> elements with manual line wrapping.

QA-AGENT in Phase C should regenerate these from the real extension via
Playwright; see ../README.md for the exact popup state and copy per shot.
"""
from __future__ import annotations
import subprocess
from pathlib import Path

HERE = Path(__file__).parent
OUT = HERE
W, H = 1280, 800

POPUP_W, POPUP_H = 360, 600
POPUP_X = W - POPUP_W - 90
POPUP_Y = (H - POPUP_H) // 2

FONT = "DejaVu Sans"

DARK = dict(
    bg="#0b0d12",
    surface="#131722",
    surface_2="#1c2030",
    border="#2a3145",
    fg="#f1f5f9",
    muted="#94a3b8",
    accent="#3b82f6",
    accent_fg="#ffffff",
    accent_soft="#1f2a44",
)


def esc(s: str) -> str:
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def wrap(text: str, max_chars: int) -> list[str]:
    """Greedy wrap by space."""
    out: list[str] = []
    words = text.split()
    line = ""
    for w in words:
        candidate = (line + " " + w).strip()
        if len(candidate) <= max_chars or not line:
            line = candidate
        else:
            out.append(line)
            line = w
    if line:
        out.append(line)
    return out


def text_block(x: int, y: int, text: str, *, size: int, color: str, weight: int = 500,
               max_chars: int = 80, line_gap: float = 1.3) -> str:
    lines = wrap(text, max_chars)
    out = []
    for i, ln in enumerate(lines):
        out.append(
            f'<text x="{x}" y="{y + int(size * line_gap * i)}" '
            f'font-family="{FONT}" font-size="{size}" font-weight="{weight}" fill="{color}">'
            f'{esc(ln)}</text>'
        )
    return "\n".join(out)


SHOTS = [
    dict(
        eyebrow=dict(en="On YouTube", ru="На YouTube"),
        headline=dict(
            en="Instant context on any video.",
            ru="Мгновенный контекст к любому видео.",
        ),
        sub=dict(
            en="Open a video, click once. Real sources, not a chatbot guess.",
            ru="Открыли видео, нажали один раз. Реальные источники, а не догадки бота.",
        ),
        state="empty",
    ),
    dict(
        eyebrow=dict(en="Sources", ru="Источники"),
        headline=dict(
            en="Eight providers, ranked.",
            ru="Восемь источников, ранжированы.",
        ),
        sub=dict(
            en="Wikipedia, OpenAlex, Scholar, DuckDuckGo and more — scored and de-duped.",
            ru="Wikipedia, OpenAlex, Scholar, DuckDuckGo и не только — оценены и без дублей.",
        ),
        state="results",
    ),
    dict(
        eyebrow=dict(en="Optional AI", ru="Опциональный ИИ"),
        headline=dict(
            en="AI analysis, your key, your call.",
            ru="ИИ-анализ — на вашем ключе, по желанию.",
        ),
        sub=dict(
            en="Heuristic summary by default. Add an OpenAI key and get topics + a richer summary.",
            ru="По умолчанию — эвристическое резюме. С ключом OpenAI — темы и расширенный анализ.",
        ),
        state="results",
    ),
    dict(
        eyebrow=dict(en="History", ru="История"),
        headline=dict(
            en="Search history and smart cache.",
            ru="История поиска и умный кэш.",
        ),
        sub=dict(
            en="Last 20 lookups one tap away. Cached results load in milliseconds.",
            ru="Последние 20 запросов — в одном тапе. Кэш отдаётся мгновенно.",
        ),
        state="history",
    ),
    dict(
        eyebrow=dict(en="Privacy", ru="Приватность"),
        headline=dict(
            en="Privacy-first. BYOK. Opt-out.",
            ru="Сначала приватность. BYOK. Opt-out.",
        ),
        sub=dict(
            en="Your AI key stays local. Telemetry is off by default. Filter sources per video.",
            ru="Ваш ИИ-ключ остаётся локально. Телеметрия выключена по умолчанию. Фильтр по видео.",
        ),
        state="filtered",
    ),
]


def caption_block(eyebrow: str, headline: str, sub: str) -> str:
    parts = [
        f'<text x="90" y="270" font-family="{FONT}" font-size="18" font-weight="700" fill="#60a5fa" letter-spacing="2">{esc(eyebrow.upper())}</text>',
        text_block(90, 320, headline, size=46, color="#f8fafc", weight=700, max_chars=22, line_gap=1.15),
        text_block(90, 470, sub, size=20, color="#cbd5e1", weight=500, max_chars=44, line_gap=1.45),
    ]
    return "\n".join(parts)


def chip(x: int, y: int, text: str, active: bool = False) -> str:
    c = DARK
    width = max(40, 16 + len(text) * 7)
    fill = c['accent'] if active else c['surface']
    stroke = c['accent'] if active else c['border']
    color = "#ffffff" if active else c['fg']
    return (
        f'<rect x="{x}" y="{y}" width="{width}" height="22" rx="11" fill="{fill}" stroke="{stroke}" stroke-width="1"/>'
        f'<text x="{x + width/2}" y="{y + 15}" text-anchor="middle" font-family="{FONT}" font-size="11" font-weight="500" fill="{color}">{esc(text)}</text>'
    ), x + width + 4


def popup_chrome(content_svg: str, header_action: str = "Find context",
                 footer_actions=("Copy markdown", "Refresh", "Settings")) -> str:
    c = DARK
    return f"""
  <g transform="translate({POPUP_X} {POPUP_Y})" filter="url(#shadow)">
    <rect x="0" y="0" width="{POPUP_W}" height="{POPUP_H}" rx="18" fill="{c['bg']}"/>
    <!-- header -->
    <line x1="0" y1="56" x2="{POPUP_W}" y2="56" stroke="{c['border']}" stroke-width="1"/>
    <rect x="16" y="16" width="24" height="24" rx="6" fill="url(#brand)"/>
    <polygon points="26,22 26,34 36,28" fill="#ffffff"/>
    <text x="48" y="33" font-family="{FONT}" font-size="14" font-weight="600" fill="{c['fg']}">Video Context</text>
    <rect x="{POPUP_W - 160}" y="14" width="100" height="28" rx="6" fill="{c['accent']}"/>
    <text x="{POPUP_W - 110}" y="32" text-anchor="middle" font-family="{FONT}" font-size="12" font-weight="600" fill="#ffffff">{esc(header_action)}</text>
    <circle cx="{POPUP_W - 36}" cy="28" r="5" fill="none" stroke="{c['muted']}" stroke-width="1.5"/>

    {content_svg}

    <!-- footer -->
    <line x1="0" y1="{POPUP_H - 44}" x2="{POPUP_W}" y2="{POPUP_H - 44}" stroke="{c['border']}" stroke-width="1"/>
    <text x="16" y="{POPUP_H - 22}" font-family="{FONT}" font-size="11" font-weight="500" fill="{c['muted']}">{esc(footer_actions[0])}</text>
    <text x="120" y="{POPUP_H - 22}" font-family="{FONT}" font-size="11" font-weight="500" fill="{c['muted']}">{esc(footer_actions[1])}</text>
    <text x="{POPUP_W - 16}" y="{POPUP_H - 22}" text-anchor="end" font-family="{FONT}" font-size="11" font-weight="500" fill="{c['muted']}">{esc(footer_actions[2])}</text>
  </g>
"""


def video_card(title: str, vid: str) -> str:
    c = DARK
    return (
        f'<rect x="16" y="72" width="{POPUP_W - 32}" height="68" rx="10" fill="{c["surface"]}" stroke="{c["border"]}" stroke-width="1"/>'
        + text_block(28, 92, title, size=13, color=c["fg"], weight=600, max_chars=36, line_gap=1.35)
        + f'<text x="28" y="128" font-family="{FONT}" font-size="11" fill="{c["muted"]}">ID: {esc(vid)}</text>'
    )


def empty_state(title: str, desc: str) -> str:
    c = DARK
    parts = [
        f'<rect x="16" y="154" width="{POPUP_W - 32}" height="190" rx="10" fill="none" stroke="{c["border"]}" stroke-width="1" stroke-dasharray="4 4"/>',
        f'<circle cx="{POPUP_W/2}" cy="206" r="22" fill="{c["surface_2"]}"/>',
        f'<circle cx="{POPUP_W/2 - 3}" cy="203" r="7" fill="none" stroke="{c["muted"]}" stroke-width="2"/>',
        f'<line x1="{POPUP_W/2 + 3}" y1="208" x2="{POPUP_W/2 + 11}" y2="216" stroke="{c["muted"]}" stroke-width="2" stroke-linecap="round"/>',
        f'<text x="{POPUP_W/2}" y="258" text-anchor="middle" font-family="{FONT}" font-size="13" font-weight="600" fill="{c["fg"]}">{esc(title)}</text>',
    ]
    # description wrapped, centered
    lines = wrap(desc, 38)
    for i, ln in enumerate(lines):
        parts.append(
            f'<text x="{POPUP_W/2}" y="{280 + i * 18}" text-anchor="middle" font-family="{FONT}" font-size="12" fill="{c["muted"]}">{esc(ln)}</text>'
        )
    return "\n".join(parts)


def skeleton() -> str:
    c = DARK
    parts = []
    y = 154
    for _ in range(3):
        parts.append(f'<rect x="16" y="{y}" width="{POPUP_W - 32}" height="64" rx="10" fill="{c["surface"]}"/>')
        parts.append(f'<rect x="28" y="{y + 12}" width="200" height="10" rx="5" fill="{c["surface_2"]}"/>')
        parts.append(f'<rect x="28" y="{y + 30}" width="280" height="8" rx="4" fill="{c["surface_2"]}"/>')
        parts.append(f'<rect x="28" y="{y + 44}" width="180" height="8" rx="4" fill="{c["surface_2"]}"/>')
        y += 76
    parts.append(
        f'<text x="{POPUP_W/2}" y="{y + 18}" text-anchor="middle" font-family="{FONT}" font-size="11" fill="{c["muted"]}">Searching sources…</text>'
    )
    return "\n".join(parts)


def results_body(locale: str, *, filtered: bool = False) -> str:
    c = DARK
    is_ru = locale == "ru"
    summary = (
        "О чём ролик: краткое резюме из субтитров. Источники подобраны автоматически."
        if is_ru else
        "What the video covers: a short summary built from captions. Sources auto-curated."
    )
    topics = (["Астрофизика", "Чёрные дыры", "Горизонт"] if is_ru
              else ["Astrophysics", "Black holes", "Horizon"])
    filter_labels = (["Все", "Wikipedia", "Scholar", "OpenAlex"] if is_ru
                     else ["All", "Wikipedia", "Scholar", "OpenAlex"])
    active_idx = 2 if filtered else 0
    src_title_1 = "Горизонт событий — Wikipedia" if is_ru else "Event horizon — Wikipedia"
    src_title_2 = "Обзор: спектроскопия чёрных дыр" if is_ru else "An overview of black-hole spectroscopy"
    excerpt_1 = (
        "В ОТО горизонт событий — граница, за которой события не влияют на наблюдателя."
        if is_ru else
        "In general relativity, an event horizon is a boundary beyond which events cannot affect an observer."
    )
    excerpt_2 = (
        "Квазинормальные моды несут информацию о геометрии пространства-времени у горизонта."
        if is_ru else
        "Quasinormal modes carry information about the geometry of spacetime near the horizon."
    )

    parts = [
        f'<text x="16" y="164" font-family="{FONT}" font-size="11" font-weight="600" fill="{c["muted"]}" letter-spacing="0.6">{esc("РЕЗЮМЕ" if is_ru else "SUMMARY")}</text>',
        f'<rect x="{POPUP_W - 60}" y="150" width="44" height="18" rx="9" fill="{c["accent_soft"]}"/>',
        f'<text x="{POPUP_W - 38}" y="163" text-anchor="middle" font-family="{FONT}" font-size="10" font-weight="600" fill="{c["accent"]}">AI</text>',
        text_block(16, 184, summary, size=13, color=c["fg"], weight=500, max_chars=44, line_gap=1.4),
    ]
    parts.append(f'<text x="16" y="252" font-family="{FONT}" font-size="11" font-weight="600" fill="{c["muted"]}" letter-spacing="0.6">{esc("ТЕМЫ" if is_ru else "TOPICS")}</text>')
    x = 16
    for t in topics:
        s, x = chip(x, 262, t)
        parts.append(s)
    parts.append(f'<text x="16" y="304" font-family="{FONT}" font-size="11" font-weight="600" fill="{c["muted"]}" letter-spacing="0.6">{esc("ИСТОЧНИКИ" if is_ru else "SOURCES")} (8)</text>')
    x = 16
    for i, t in enumerate(filter_labels):
        s, x = chip(x, 314, t, active=(i == active_idx))
        parts.append(s)

    # source card 1
    parts.append(f'<rect x="16" y="346" width="{POPUP_W - 32}" height="86" rx="10" fill="{c["surface"]}" stroke="{c["border"]}" stroke-width="1"/>')
    parts.append(f'<rect x="28" y="358" width="12" height="12" rx="3" fill="{c["surface_2"]}"/>')
    parts.append(f'<text x="46" y="368" font-family="{FONT}" font-size="11" fill="{c["muted"]}">en.wikipedia.org · Wikipedia</text>')
    parts.append(f'<text x="28" y="388" font-family="{FONT}" font-size="13" font-weight="600" fill="{c["accent"]}">{esc(src_title_1)}</text>')
    for i, ln in enumerate(wrap(excerpt_1, 46)[:2]):
        parts.append(f'<text x="28" y="{406 + i * 16}" font-family="{FONT}" font-size="12" fill="{c["fg"]}">{esc(ln)}</text>')

    # source card 2
    parts.append(f'<rect x="16" y="442" width="{POPUP_W - 32}" height="86" rx="10" fill="{c["surface"]}" stroke="{c["border"]}" stroke-width="1"/>')
    parts.append(f'<rect x="28" y="454" width="12" height="12" rx="3" fill="{c["surface_2"]}"/>')
    parts.append(f'<text x="46" y="464" font-family="{FONT}" font-size="11" fill="{c["muted"]}">openalex.org · OpenAlex</text>')
    parts.append(f'<text x="28" y="484" font-family="{FONT}" font-size="13" font-weight="600" fill="{c["accent"]}">{esc(src_title_2)}</text>')
    for i, ln in enumerate(wrap(excerpt_2, 46)[:2]):
        parts.append(f'<text x="28" y="{502 + i * 16}" font-family="{FONT}" font-size="12" fill="{c["fg"]}">{esc(ln)}</text>')

    return "\n".join(parts)


def history_body(locale: str) -> str:
    c = DARK
    is_ru = locale == "ru"
    label = "ИСТОРИЯ" if is_ru else "HISTORY"
    entries_en = [
        ("How black holes warp time", "2024-12-04 18:24"),
        ("CRISPR explained in 8 minutes", "2024-12-03 22:11"),
        ("Building a Rust web server", "2024-12-02 09:51"),
        ("Apollo 11 raw audio loop", "2024-11-30 14:02"),
        ("Why the sky is blue, again", "2024-11-28 08:33"),
    ]
    entries_ru = [
        ("Как чёрные дыры искривляют время", "2024-12-04 18:24"),
        ("CRISPR за 8 минут — кратко", "2024-12-03 22:11"),
        ("Веб-сервер на Rust — пошагово", "2024-12-02 09:51"),
        ("Аполлон-11: оригинальная запись", "2024-11-30 14:02"),
        ("Почему небо синее? Снова", "2024-11-28 08:33"),
    ]
    entries = entries_ru if is_ru else entries_en
    parts = [f'<text x="16" y="164" font-family="{FONT}" font-size="11" font-weight="600" fill="{c["muted"]}" letter-spacing="0.6">{esc(label)}</text>']
    y = 178
    for title, ts in entries:
        parts.append(f'<rect x="16" y="{y}" width="{POPUP_W - 32}" height="44" rx="8" fill="{c["surface"]}" stroke="{c["border"]}" stroke-width="1"/>')
        parts.append(f'<text x="28" y="{y + 18}" font-family="{FONT}" font-size="12" font-weight="500" fill="{c["fg"]}">{esc(title)}</text>')
        parts.append(f'<text x="28" y="{y + 34}" font-family="{FONT}" font-size="10" fill="{c["muted"]}">{esc(ts)}</text>')
        y += 52
    return "\n".join(parts)


def render_svg(locale: str, shot: dict) -> str:
    state = shot["state"]
    is_ru = locale == "ru"
    open_prompt = "Откройте видео на YouTube" if is_ru else "Open a YouTube video"

    if state == "empty":
        body = video_card(open_prompt, "—") + empty_state(
            "Пока нечего показывать" if is_ru else "Nothing to show yet",
            "Откройте видео и нажмите «Найти контекст»." if is_ru
            else "Open a YouTube video, then click Find context.",
        )
    elif state == "loading":
        title = "Как чёрные дыры искривляют пространство" if is_ru else "How black holes warp time and space"
        body = video_card(title, "dQw4w9WgXcQ") + skeleton()
    elif state == "results":
        title = "Как чёрные дыры искривляют пространство" if is_ru else "How black holes warp time and space"
        body = video_card(title, "dQw4w9WgXcQ") + results_body(locale, filtered=False)
    elif state == "filtered":
        title = "Как чёрные дыры искривляют пространство" if is_ru else "How black holes warp time and space"
        body = video_card(title, "dQw4w9WgXcQ") + results_body(locale, filtered=True)
    elif state == "history":
        body = video_card(open_prompt, "—") + history_body(locale)
    else:
        body = ""

    header_action = "Найти контекст" if is_ru else "Find context"
    footer_actions = (
        ("Копировать MD", "Обновить", "Настройки") if is_ru
        else ("Copy markdown", "Refresh", "Settings")
    )
    popup = popup_chrome(body, header_action=header_action, footer_actions=footer_actions)
    caption = caption_block(shot["eyebrow"][locale], shot["headline"][locale], shot["sub"][locale])

    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1e3a8a"/>
      <stop offset="1" stop-color="#0b0d12"/>
    </linearGradient>
    <linearGradient id="brand" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1d4ed8"/>
      <stop offset="1" stop-color="#60a5fa"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.1" cy="0.1" r="0.7">
      <stop offset="0" stop-color="#3b82f6" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#3b82f6" stop-opacity="0"/>
    </radialGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="22" stdDeviation="30" flood-color="#000" flood-opacity="0.55"/>
    </filter>
  </defs>
  <rect width="{W}" height="{H}" fill="url(#bg)"/>
  <rect width="{W}" height="{H}" fill="url(#glow)"/>
  {caption}
  {popup}
</svg>"""


def main() -> None:
    for locale in ("en", "ru"):
        outdir = OUT / locale
        outdir.mkdir(parents=True, exist_ok=True)
        for i, shot in enumerate(SHOTS, start=1):
            svg = render_svg(locale, shot)
            svg_path = outdir / f"{i:02d}.svg"
            png_path = outdir / f"{i:02d}.png"
            svg_path.write_text(svg, encoding="utf-8")
            subprocess.run(
                [
                    "magick",
                    "-background", "none",
                    "-density", "200",
                    str(svg_path),
                    "-resize", f"{W}x{H}",
                    "-depth", "8",
                    "-strip",
                    str(png_path),
                ],
                check=True,
            )
            print(f"  ok {png_path.relative_to(OUT.parent.parent)}")


if __name__ == "__main__":
    main()
