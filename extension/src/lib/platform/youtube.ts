export function parseYouTubeVideoId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1).split('/')[0] || null;
    if (!u.hostname.includes('youtube.com')) return null;
    const v = u.searchParams.get('v');
    if (v) return v;
    const m = u.pathname.match(/\/(?:shorts|embed|live)\/([^/?]+)/);
    return m?.[1] ?? null;
  } catch {
    return null;
  }
}

export function isYouTubeWatchUrl(url: string): boolean {
  return parseYouTubeVideoId(url) !== null;
}

export function pickCaptionTrack(
  tracks: { languageCode: string; kind?: string }[],
  prefer: 'ru' | 'en' | 'auto',
): (typeof tracks)[0] | null {
  if (!tracks.length) return null;
  const manual = tracks.filter((t) => t.kind !== 'asr');
  const pool = manual.length ? manual : tracks;

  const pick = (lang: string) =>
    pool.find((t) => t.languageCode === lang) ??
    pool.find((t) => t.languageCode.startsWith(`${lang}-`));

  if (prefer === 'ru') return pick('ru') ?? pick('en') ?? pool[0];
  if (prefer === 'en') return pick('en') ?? pick('ru') ?? pool[0];
  return pick('ru') ?? pick('en') ?? pool[0];
}
