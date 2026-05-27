import type { Segment } from './innertube';

export function segmentsToPlainText(segments: Segment[]): string {
  const parts: string[] = [];
  let prev = '';
  for (const s of segments) {
    const t = s.text.trim();
    if (!t) continue;
    if (t === prev) continue;
    parts.push(t);
    prev = t;
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/** Long videos: keep start + end chunks within limit */
export function trimTranscript(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const half = Math.floor(limit / 2) - 20;
  const start = text.slice(0, half);
  const end = text.slice(-half);
  return `${start}\n\n…\n\n${end}`;
}
