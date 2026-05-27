/**
 * Функции для chrome.scripting.executeScript (world: MAIN).
 * Вся логика только внутри экспортируемых функций.
 */

export function getYouTubeCaptionTracksInPage(): {
  videoId: string | null;
  tracks: Array<{ baseUrl: string; languageCode: string; kind?: string }>;
} {
  const decodeCaptionUrl = (url: string) =>
    url.replace(/\\u0026/g, '&').replace(/&amp;/g, '&').trim();

  let videoId: string | null = null;
  try {
    const u = new URL(location.href);
    videoId = u.searchParams.get('v');
    const shorts = u.pathname.match(/^\/shorts\/([^/?]+)/);
    if (shorts) videoId = shorts[1];
  } catch {
    /* ignore */
  }

  type PlayerResponse = {
    captions?: {
      playerCaptionsTracklistRenderer?: {
        captionTracks?: Array<{ baseUrl: string; languageCode: string; kind?: string }>;
      };
    };
  };

  let player: PlayerResponse | null = null;
  const win = window as unknown as { ytInitialPlayerResponse?: PlayerResponse };
  player = win.ytInitialPlayerResponse ?? null;

  if (!player) {
    const scripts = document.querySelectorAll('script');
    for (let i = 0; i < scripts.length; i++) {
      const text = scripts[i].textContent;
      if (!text?.includes('ytInitialPlayerResponse')) continue;
      const idx = text.indexOf('ytInitialPlayerResponse');
      const start = text.indexOf('{', idx);
      if (start === -1) continue;
      let depth = 0;
      for (let j = start; j < text.length; j++) {
        if (text[j] === '{') depth++;
        else if (text[j] === '}') {
          depth--;
          if (depth === 0) {
            try {
              player = JSON.parse(text.slice(start, j + 1)) as PlayerResponse;
              break;
            } catch {
              break;
            }
          }
        }
      }
      if (player) break;
    }
  }

  const raw = player?.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];
  const tracks = raw.map((t) => ({
    baseUrl: decodeCaptionUrl(t.baseUrl),
    languageCode: t.languageCode,
    kind: t.kind,
  }));

  return { videoId, tracks };
}

/**
 * Достаёт YouTube chapters (главы, размеченные автором) для ВИДЕО С expectedVideoId.
 * Возвращает пустой массив, если глав нет или если на странице "застряли" объекты
 * от предыдущего ролика (YouTube — SPA, ytInitialData не обновляется при навигации).
 */
export function getYouTubeChaptersInPage(expectedVideoId?: string): Array<{
  title: string;
  startSec: number;
}> {
  const win = window as unknown as {
    ytInitialPlayerResponse?: {
      videoDetails?: { videoId?: string };
    };
    ytInitialData?: {
      currentVideoEndpoint?: { watchEndpoint?: { videoId?: string } };
    };
  };

  /** Если ytInitialPlayerResponse относится к другому ролику — игнорируем оба источника.
   *  Это критично для SPA-навигации YouTube: пользователь перешёл на новое видео,
   *  но глобальные объекты страницы всё ещё указывают на предыдущее. */
  if (expectedVideoId) {
    const playerId = win.ytInitialPlayerResponse?.videoDetails?.videoId;
    const dataId = win.ytInitialData?.currentVideoEndpoint?.watchEndpoint?.videoId;
    const sameVideo =
      (!playerId || playerId === expectedVideoId) &&
      (!dataId || dataId === expectedVideoId);
    if (!sameVideo) return [];
  }

  /** Аккуратно walk'aем глубокое дерево YT, собирая первый встретившийся
   *  массив объектов с полями title.simpleText|title + timeRangeStartMillis|startMillis. */
  const collectChapters = (root: unknown): Array<{ title: string; startSec: number }> => {
    const out: Array<{ title: string; startSec: number }> = [];
    const seen = new WeakSet<object>();
    const stack: unknown[] = [root];
    while (stack.length) {
      const node = stack.pop();
      if (!node || typeof node !== 'object') continue;
      if (seen.has(node as object)) continue;
      seen.add(node as object);

      if (Array.isArray(node)) {
        for (const child of node) stack.push(child);
        continue;
      }

      const obj = node as Record<string, unknown>;
      const renderer =
        (obj.chapterRenderer as Record<string, unknown> | undefined) ??
        (obj.macroMarkersListItemRenderer as Record<string, unknown> | undefined);
      if (renderer) {
        const titleObj = renderer.title as { simpleText?: string; runs?: Array<{ text?: string }> } | undefined;
        const title =
          titleObj?.simpleText ??
          titleObj?.runs?.map((r) => r.text ?? '').join('').trim() ??
          '';
        const startMs = Number(
          renderer.timeRangeStartMillis ??
            (renderer.onTap as { innertubeCommand?: { watchEndpoint?: { startTimeSeconds?: number } } } | undefined)
              ?.innertubeCommand?.watchEndpoint?.startTimeSeconds,
        );
        if (title && Number.isFinite(startMs)) {
          out.push({
            title: title.trim(),
            startSec: startMs > 10000 ? Math.round(startMs / 1000) : Math.round(startMs),
          });
        }
      }

      for (const key of Object.keys(obj)) stack.push(obj[key]);
    }
    return out;
  };

  const candidates: Array<{ title: string; startSec: number }> = [];
  if (win.ytInitialPlayerResponse) candidates.push(...collectChapters(win.ytInitialPlayerResponse));
  if (win.ytInitialData) candidates.push(...collectChapters(win.ytInitialData));

  /** dedupe по (title, startSec); сортировка по startSec по возрастанию */
  const seen = new Set<string>();
  const unique: Array<{ title: string; startSec: number }> = [];
  for (const c of candidates) {
    const key = `${c.startSec}|${c.title}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(c);
  }
  unique.sort((a, b) => a.startSec - b.startSec);
  return unique;
}

export async function fetchCaptionsInPage(
  videoId: string,
  languageCode: string,
  baseUrl: string,
): Promise<Array<{ start: number; end: number; text: string }>> {
  const decodeHtml = (text: string) =>
    text
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"');

  const parseXmlRaw = (xml: string) => {
    const out: Array<{ start: number; end: number; text: string }> = [];
    const pRe = /<p\b[^>]*\bt="(\d+)"[^>]*\bd="(\d+)"[^>]*>([\s\S]*?)<\/p>/g;
    let m: RegExpExecArray | null;
    while ((m = pRe.exec(xml)) !== null) {
      const text = decodeHtml(m[3].replace(/<[^>]+>/g, '').trim());
      if (!text) continue;
      const start = parseInt(m[1], 10) / 1000;
      const end = start + parseInt(m[2], 10) / 1000;
      out.push({ start, end: Math.max(end, start + 0.1), text });
    }
    if (out.length > 0) return out;
    const textRe = /<text\b([^>]*)>([\s\S]*?)<\/text>/g;
    while ((m = textRe.exec(xml)) !== null) {
      const attrs = m[1];
      const start = parseFloat(attrs.match(/\bstart="([^"]+)"/)?.[1] ?? '0');
      const dur = parseFloat(attrs.match(/\bdur="([^"]+)"/)?.[1] ?? '0');
      const text = decodeHtml(m[2].replace(/<[^>]+>/g, '').trim());
      if (text) out.push({ start, end: start + (dur || 0.1), text });
    }
    return out;
  };

  const fetchUrl = async (url: string) => {
    const res = await fetch(url, { credentials: 'include' });
    const raw = await res.text();
    if (!raw.trim()) return [];
    if (raw.trimStart().startsWith('{')) {
      try {
        const data = JSON.parse(raw) as {
          events?: Array<{
            tStartMs?: number;
            dDurationMs?: number;
            segs?: Array<{ utf8?: string }>;
          }>;
        };
        const segs: Array<{ start: number; end: number; text: string }> = [];
        for (const ev of data.events ?? []) {
          if (!ev.segs) continue;
          const text = ev.segs
            .map((s) => s.utf8 ?? '')
            .join('')
            .replace(/\n/g, ' ')
            .trim();
          if (!text) continue;
          const start = (ev.tStartMs ?? 0) / 1000;
          const end = start + (ev.dDurationMs ?? 0) / 1000;
          segs.push({ start, end: Math.max(end, start + 0.1), text: decodeHtml(text) });
        }
        return segs;
      } catch {
        return [];
      }
    }
    if (raw.includes('<text') || raw.includes('<p ')) return parseXmlRaw(raw);
    return [];
  };

  const lang = languageCode.split('-')[0] || 'en';
  const urls: string[] = [];
  if (baseUrl) {
    const clean = baseUrl.replace(/\\u0026/g, '&').replace(/&fmt=\w+/g, '');
    const sep = clean.includes('?') ? '&' : '?';
    urls.push(clean, `${clean}${sep}fmt=json3`, `${clean}${sep}fmt=srv3`);
  }
  const manual = `https://www.youtube.com/api/timedtext?v=${encodeURIComponent(videoId)}&lang=${encodeURIComponent(lang)}`;
  urls.push(manual, `${manual}&fmt=json3`, `${manual}&kind=asr`, `${manual}&kind=asr&fmt=json3`);

  for (const url of urls) {
    try {
      const segs = await fetchUrl(url);
      if (segs.length > 0) return segs;
    } catch {
      /* next */
    }
  }
  throw new Error('CAPTION_FETCH_EMPTY');
}

/** Панель «Стенограмма» в Chromium/Chrome — самый надёжный путь. */
export async function fetchViaTranscriptPanelInPage(): Promise<
  Array<{ start: number; end: number; text: string }>
> {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  const parseTs = (raw: string): number => {
    const p = raw.trim().split(':').map((x) => parseFloat(x.replace(',', '.')));
    if (p.length === 3) return p[0] * 3600 + p[1] * 60 + p[2];
    if (p.length === 2) return p[0] * 60 + p[1];
    return parseFloat(raw) || 0;
  };

  const clickTranscript = (): boolean => {
    const buttons = Array.from(document.querySelectorAll('button'));
    for (const btn of buttons) {
      const label = (btn.getAttribute('aria-label') ?? btn.textContent ?? '').toLowerCase();
      if (
        label.includes('стенограмм') ||
        label.includes('transcript') ||
        label.includes('субтитр') && label.includes('показ')
      ) {
        btn.click();
        return true;
      }
    }
    const sectionBtn = document.querySelector(
      'ytd-video-description-transcript-section-renderer button',
    );
    if (sectionBtn instanceof HTMLElement) {
      sectionBtn.click();
      return true;
    }
    return false;
  };

  const expandDescription = () => {
    const expand = document.querySelector(
      '#expand, tp-yt-paper-button#expand, ytd-text-inline-expander #expand',
    );
    if (expand instanceof HTMLElement) expand.click();
  };

  expandDescription();
  await sleep(400);
  clickTranscript();
  await sleep(1200);
  clickTranscript();

  let rows: NodeListOf<Element> | null = null;
  for (let i = 0; i < 24; i++) {
    rows = document.querySelectorAll('ytd-transcript-segment-renderer');
    if (rows.length >= 3) break;
    await sleep(400);
  }

  if (!rows || rows.length < 3) {
    throw new Error('TRANSCRIPT_PANEL_EMPTY');
  }

  const scrollHost =
    document.querySelector(
      'ytd-transcript-renderer #segments-container, ytd-transcript-renderer',
    ) ?? document.querySelector('ytd-transcript-renderer');
  if (scrollHost instanceof HTMLElement) {
    for (let s = 0; s < 40; s++) {
      scrollHost.scrollTop = scrollHost.scrollHeight;
      await sleep(250);
      const n = document.querySelectorAll('ytd-transcript-segment-renderer').length;
      if (s > 5 && n === document.querySelectorAll('ytd-transcript-segment-renderer').length) {
        const prev = n;
        await sleep(400);
        const next = document.querySelectorAll('ytd-transcript-segment-renderer').length;
        if (next === prev) break;
      }
    }
    rows = document.querySelectorAll('ytd-transcript-segment-renderer');
  }

  const segments: Array<{ start: number; end: number; text: string }> = [];
  rows.forEach((row, idx) => {
    const textEl = row.querySelector(
      'yt-formatted-string.segment-text, div.segment-text, .segment-text',
    );
    const timeEl = row.querySelector('.segment-timestamp, div.segment-timestamp');
    const text = textEl?.textContent?.replace(/\s+/g, ' ').trim();
    if (!text) return;
    const start = timeEl?.textContent ? parseTs(timeEl.textContent) : idx * 4;
    const nextStart =
      idx + 1 < rows!.length
        ? parseTs(
            rows![idx + 1].querySelector('.segment-timestamp, div.segment-timestamp')
              ?.textContent ?? '',
          )
        : start + 4;
    segments.push({
      start,
      end: nextStart > start ? nextStart : start + 2,
      text,
    });
  });

  if (segments.length < 3) throw new Error('TRANSCRIPT_PANEL_EMPTY');
  return segments;
}

/**
 * Read the timedtext URL the player itself just used (captured by yt-net-hook).
 * If empty (e.g. CC was never on), programmatically click the player's CC button
 * to force the player to fetch its own POT-signed URL, then return the most
 * recent capture. Restores CC to the original state afterwards.
 */
export async function getCapturedTimedtextUrlInPage(): Promise<string | null> {
  const w = window as unknown as { __ytTimedtextUrls?: string[] };
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

  if (w.__ytTimedtextUrls && w.__ytTimedtextUrls.length > 0) {
    return w.__ytTimedtextUrls[w.__ytTimedtextUrls.length - 1];
  }

  const ccBtn = document.querySelector<HTMLButtonElement>('.ytp-subtitles-button');
  const video = document.querySelector<HTMLVideoElement>('video');
  let toggled = false;
  if (ccBtn && ccBtn.getAttribute('aria-pressed') !== 'true') {
    ccBtn.click();
    toggled = true;
  }
  if (video) {
    try {
      const t = video.currentTime;
      video.currentTime = Math.max(0, t + 0.01);
    } catch {
      /* read-only — ignore */
    }
  }

  for (let i = 0; i < 12; i++) {
    await wait(250);
    if (w.__ytTimedtextUrls && w.__ytTimedtextUrls.length > 0) {
      const url = w.__ytTimedtextUrls[w.__ytTimedtextUrls.length - 1];
      if (toggled && ccBtn) {
        try { ccBtn.click(); } catch { /* not critical */ }
      }
      return url;
    }
  }

  if (toggled && ccBtn) {
    try { ccBtn.click(); } catch { /* not critical */ }
  }
  return null;
}

/** Fetch the XML at a captured timedtext URL and parse it into segments
 *  using the same format parsers as fetchCaptionsInPage. */
export async function fetchTimedtextXmlInPage(
  url: string,
): Promise<Array<{ start: number; end: number; text: string }>> {
  const decodeHtml = (text: string) =>
    text
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"');

  try {
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) return [];
    const raw = await res.text();
    if (!raw.trim()) return [];
    const segs: Array<{ start: number; end: number; text: string }> = [];

    if (raw.trimStart().startsWith('{')) {
      const data = JSON.parse(raw) as {
        events?: Array<{ tStartMs?: number; dDurationMs?: number; segs?: Array<{ utf8?: string }> }>;
      };
      for (const ev of data.events ?? []) {
        if (!ev.segs) continue;
        const text = ev.segs.map((s) => s.utf8 ?? '').join('').replace(/\n/g, ' ').trim();
        if (!text) continue;
        const start = (ev.tStartMs ?? 0) / 1000;
        const end = start + (ev.dDurationMs ?? 0) / 1000;
        segs.push({ start, end: Math.max(end, start + 0.1), text: decodeHtml(text) });
      }
      return segs;
    }

    const pRe = /<p\b[^>]*\bt="(\d+)"[^>]*\bd="(\d+)"[^>]*>([\s\S]*?)<\/p>/g;
    let m: RegExpExecArray | null;
    while ((m = pRe.exec(raw)) !== null) {
      const text = decodeHtml(m[3].replace(/<[^>]+>/g, '').trim());
      if (!text) continue;
      const start = parseInt(m[1], 10) / 1000;
      const end = start + parseInt(m[2], 10) / 1000;
      segs.push({ start, end: Math.max(end, start + 0.1), text });
    }
    if (segs.length > 0) return segs;

    const textRe = /<text\b([^>]*)>([\s\S]*?)<\/text>/g;
    while ((m = textRe.exec(raw)) !== null) {
      const attrs = m[1];
      const start = parseFloat(attrs.match(/\bstart="([^"]+)"/)?.[1] ?? '0');
      const dur = parseFloat(attrs.match(/\bdur="([^"]+)"/)?.[1] ?? '0');
      const text = decodeHtml(m[2].replace(/<[^>]+>/g, '').trim());
      if (text) segs.push({ start, end: start + (dur || 0.1), text });
    }
    return segs;
  } catch {
    return [];
  }
}
