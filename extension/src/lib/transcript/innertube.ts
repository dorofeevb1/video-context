import type { CaptionTrack } from '../types';
import { pickCaptionTrack } from '../platform/youtube';

const INNERTUBE_CONTEXT = {
  client: { clientName: 'ANDROID', clientVersion: '20.10.38' },
};

function decodeHtml(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"');
}

export interface Segment {
  start: number;
  end: number;
  text: string;
}

export function parseCaptionXml(xml: string): Segment[] {
  const segments: Segment[] = [];
  const pRe = /<p\b[^>]*\bt="(\d+)"[^>]*\bd="(\d+)"[^>]*>([\s\S]*?)<\/p>/g;
  let m: RegExpExecArray | null;
  while ((m = pRe.exec(xml)) !== null) {
    const text = decodeHtml(m[3].replace(/<[^>]+>/g, '').trim());
    if (!text) continue;
    const start = parseInt(m[1], 10) / 1000;
    const end = start + parseInt(m[2], 10) / 1000;
    segments.push({ start, end: Math.max(end, start + 0.1), text });
  }
  if (segments.length > 0) return segments;

  const textRe = /<text\b([^>]*)>([\s\S]*?)<\/text>/g;
  while ((m = textRe.exec(xml)) !== null) {
    const attrs = m[1];
    const start = parseFloat(attrs.match(/\bstart="([^"]+)"/)?.[1] ?? '0');
    const dur = parseFloat(attrs.match(/\bdur="([^"]+)"/)?.[1] ?? '0');
    const text = decodeHtml(m[2].replace(/<[^>]+>/g, '').trim());
    if (text) segments.push({ start, end: start + (dur || 0.1), text });
  }
  return segments;
}

async function fetchCaptionUrl(url: string): Promise<Segment[]> {
  const clean = url.replace(/&fmt=\w+/g, '');
  const res = await fetch(clean, {
    headers: { 'User-Agent': 'com.google.android.youtube/20.10.38' },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const raw = await res.text();
  if (!raw.trim()) throw new Error('EMPTY_CAPTIONS');
  const segments = parseCaptionXml(raw);
  if (!segments.length) throw new Error('PARSE_CAPTIONS');
  return segments;
}

interface InnertubePlayerResponse {
  captions?: {
    playerCaptionsTracklistRenderer?: {
      captionTracks?: Array<{
        baseUrl: string;
        languageCode: string;
        kind?: string;
      }>;
    };
  };
}

export async function fetchCaptionsViaInnertube(
  videoId: string,
  apiKey: string,
  preferLang: 'ru' | 'en' | 'auto',
): Promise<{ segments: Segment[]; language: string }> {
  const res = await fetch(
    `https://www.youtube.com/youtubei/v1/player?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'com.google.android.youtube/20.10.38',
      },
      body: JSON.stringify({ context: INNERTUBE_CONTEXT, videoId }),
    },
  );
  if (!res.ok) throw new Error(`INNERTUBE_HTTP_${res.status}`);
  const data = (await res.json()) as InnertubePlayerResponse;
  const rawTracks = data.captions?.playerCaptionsTracklistRenderer?.captionTracks;
  if (!rawTracks?.length) throw new Error('NO_CAPTIONS');

  const tracks: CaptionTrack[] = rawTracks.map((t) => ({
    baseUrl: t.baseUrl.replace(/\\u0026/g, '&'),
    languageCode: t.languageCode,
    kind: t.kind,
  }));

  const langPref =
    preferLang === 'auto' ? 'auto' : preferLang;
  const track = pickCaptionTrack(tracks, langPref);
  if (!track) throw new Error('NO_TRACK');

  const segments = await fetchCaptionUrl(track.baseUrl);
  return { segments, language: track.languageCode };
}

export function readInnertubeApiKeyInPage(): string | null {
  const win = window as unknown as {
    ytcfg?: { data_?: { INNERTUBE_API_KEY?: string } };
  };
  const fromCfg = win.ytcfg?.data_?.INNERTUBE_API_KEY;
  if (fromCfg) return fromCfg;
  // SECURITY: read-only access to the page's own serialized HTML, used only
  // for regex extraction of a public Innertube API key. Nothing is written
  // back to the DOM and no third party receives the result.
  const html = document.documentElement.innerHTML;
  const m = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
  return m?.[1] ?? null;
}

export async function getInnertubeApiKeyFromTab(tabId: number): Promise<string> {
  const [result] = await chrome.scripting.executeScript({
    target: { tabId },
    world: 'MAIN',
    func: readInnertubeApiKeyInPage,
  });
  const key = result?.result as string | null;
  if (!key) throw new Error('NO_INNERTUBE_KEY');
  return key;
}

/**
 * Reads the current video's title. If expectedVideoId is passed, validates that
 * the page-state title actually corresponds to that video — YouTube is an SPA
 * and document.title / og:title / ytInitialPlayerResponse may all still point at
 * the previous video for a moment after navigation. In that case we return null
 * so the caller can decide what to do (e.g. fall back to no title).
 */
export function readVideoTitleInPage(expectedVideoId?: string | null): string | null {
  if (expectedVideoId) {
    const win = window as unknown as {
      ytInitialPlayerResponse?: { videoDetails?: { videoId?: string; title?: string } };
    };
    const pageVideoId = win.ytInitialPlayerResponse?.videoDetails?.videoId;
    /** Page state still stuck on the previous video — refuse to return its title. */
    if (pageVideoId && pageVideoId !== expectedVideoId) return null;
    /** Also cross-check the URL: ?v= must match. */
    try {
      const urlId =
        new URL(location.href).searchParams.get('v') ??
        location.pathname.match(/^\/shorts\/([^/?]+)/)?.[1] ??
        null;
      if (urlId && urlId !== expectedVideoId) return null;
    } catch {
      /* ignore */
    }
  }

  /** Prefer the player response title — it's the authoritative source. */
  const win = window as unknown as {
    ytInitialPlayerResponse?: { videoDetails?: { title?: string } };
  };
  const playerTitle = win.ytInitialPlayerResponse?.videoDetails?.title;
  if (playerTitle?.trim()) return playerTitle.trim();

  const meta = document.querySelector('meta[property="og:title"]');
  if (meta?.getAttribute('content')) return meta.getAttribute('content');
  const h1 = document.querySelector('h1.ytd-watch-metadata yt-formatted-string');
  return h1?.textContent?.trim() ?? null;
}
