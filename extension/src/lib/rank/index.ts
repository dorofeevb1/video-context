import { isKubanFalsePositiveTitle } from '../relevance/cuba';
import type { SearchResult, SourceKind } from '../types';

export function normalizeUrl(url: string): string {
  try {
    const u = new URL(url);
    if (u.protocol === 'http:') u.protocol = 'https:';
    u.hash = '';
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach(
      (p) => u.searchParams.delete(p),
    );
    return u.toString();
  } catch {
    return url;
  }
}

const BOOST_DOMAINS = ['wikipedia.org', 'wikimedia.org', 'wikidata.org'];
const BOOST_SUFFIX = ['.edu', '.gov'];
const PENALTY_DOMAINS = [
  'pinterest.',
  'aliexpress.',
  'amazon.',
  'ebay.',
  'ozon.',
  'wildberries.',
];

/** Лимит карточек одного типа — чтобы не забивала только Wikipedia. */
export const MAX_PER_SOURCE: Partial<Record<SourceKind, number>> = {
  wikipedia: 6,
  wikidata: 4,
  duckduckgo: 5,
  web: 5,
  archive: 5,
  openalex: 5,
  scholar: 5,
  serpapi: 4,
};

const DEFAULT_MAX_PER_SOURCE = 5;
const MIN_BODY_LEN = 60;

export function bodyTextLength(r: SearchResult): number {
  return (r.content || r.snippet || '').trim().length;
}

function maxForSource(source: SourceKind, override?: number): number {
  if (override !== undefined) return override;
  return MAX_PER_SOURCE[source] ?? DEFAULT_MAX_PER_SOURCE;
}

function scoreResult(
  r: SearchResult,
  whitelist: string[],
  blacklist: string[],
  encyclopediaOnly: boolean,
  relevanceTerms: string[],
  titleAnchors: string[],
): number {
  let score = 10;
  const host = r.domain.toLowerCase();
  const titleLower = r.title.toLowerCase();
  const snippetLower = (r.snippet ?? '').toLowerCase();
  const bodyLen = bodyTextLength(r);

  if (/^музыка\s/i.test(r.title) && !relevanceTerms.some((t) => t.includes('музык'))) {
    score -= 70;
  }
  if (/^это\s/i.test(r.title) && relevanceTerms.length > 0) {
    score -= 40;
  }
  const cubaContext = [...relevanceTerms, ...titleAnchors].some(
    (t) => t.includes('куба') || t.includes('cuba'),
  );
  if (cubaContext && isKubanFalsePositiveTitle(r.title)) score -= 80;

  for (const anchor of titleAnchors) {
    if (anchor.length < 4) continue;
    if (titleLower.includes(anchor) || snippetLower.includes(anchor)) score += 26;
  }

  for (const term of relevanceTerms) {
    if (term.length < 4) continue;
    if (titleLower.includes(term) || snippetLower.includes(term)) score += 18;
  }

  const sourceBoost: Partial<Record<SourceKind, number>> = {
    wikipedia: 32,
    wikidata: 22,
    web: 18,
    duckduckgo: 14,
    archive: 16,
    openalex: 20,
    scholar: 20,
  };
  score += sourceBoost[r.source] ?? 10;

  if (BOOST_DOMAINS.some((d) => host.includes(d))) score += 20;
  if (BOOST_SUFFIX.some((s) => host.endsWith(s))) score += 25;
  if (whitelist.some((d) => d && host.includes(d.toLowerCase()))) score += 20;

  if (blacklist.some((d) => d && host.includes(d.toLowerCase()))) score -= 80;
  if (PENALTY_DOMAINS.some((d) => host.includes(d))) score -= 50;

  if (encyclopediaOnly && r.source !== 'wikipedia' && r.source !== 'wikidata') {
    score -= 35;
  }
  if (bodyLen > 80) score += 14;
  if (bodyLen < 20) score -= 18;
  else if (r.snippet && r.snippet.length > 40) score += 5;

  return score;
}

function ensureMinWithContent(
  picked: SearchResult[],
  scored: Array<{ r: SearchResult; score: number }>,
  max: number,
  minWithContent = 5,
): SearchResult[] {
  const countRich = () => picked.filter((s) => bodyTextLength(s) >= MIN_BODY_LEN).length;
  if (countRich() >= minWithContent) return picked;

  const pickedUrls = new Set(picked.map((s) => normalizeUrl(s.url)));
  for (const { r } of scored) {
    if (picked.length >= max) break;
    const key = normalizeUrl(r.url);
    if (pickedUrls.has(key)) continue;
    if (bodyTextLength(r) < MIN_BODY_LEN) continue;
    picked.push(r);
    pickedUrls.add(key);
    if (countRich() >= minWithContent) break;
  }
  return picked;
}

/** Если в топе только Wikipedia — подмешать 1–2 карточки других типов из scored. */
function injectSourceDiversity(
  picked: SearchResult[],
  scored: Array<{ r: SearchResult; score: number }>,
  max: number,
): SearchResult[] {
  const kinds = new Set(picked.map((p) => p.source));
  if (kinds.size >= 3 || picked.length < 4) return picked;

  const pickedUrls = new Set(picked.map((p) => normalizeUrl(p.url)));
  const out = [...picked];

  for (const { r } of scored) {
    if (kinds.size >= 3) break;
    if (kinds.has(r.source)) continue;
    const key = normalizeUrl(r.url);
    if (pickedUrls.has(key)) continue;
    if (out.length >= max) {
      const dropIdx = out.findIndex((p) => p.source === 'wikipedia');
      if (dropIdx < 0) break;
      pickedUrls.delete(normalizeUrl(out[dropIdx].url));
      out[dropIdx] = r;
    } else {
      out.push(r);
    }
    kinds.add(r.source);
    pickedUrls.add(key);
  }
  return out;
}

export function rankResults(
  items: SearchResult[],
  opts: {
    whitelist?: string;
    blacklist?: string;
    encyclopediaOnly?: boolean;
    relevanceTerms?: string[];
    titleAnchors?: string[];
    max?: number;
    maxPerSource?: number;
    minWithContent?: number;
  } = {},
): SearchResult[] {
  const whitelist = (opts.whitelist ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const blacklist = (opts.blacklist ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const max = opts.max ?? 30;
  const relevanceTerms = [...new Set((opts.relevanceTerms ?? []).map((t) => t.toLowerCase()))];
  const titleAnchors = [...new Set((opts.titleAnchors ?? []).map((t) => t.toLowerCase()))];

  const seen = new Set<string>();
  const scored: Array<{ r: SearchResult; score: number }> = [];

  for (const r of items) {
    if (!r.url.startsWith('http')) continue;
    const key = normalizeUrl(r.url);
    if (seen.has(key)) continue;
    seen.add(key);
    scored.push({
      r: { ...r, url: key },
      score: scoreResult(
        r,
        whitelist,
        blacklist,
        !!opts.encyclopediaOnly,
        relevanceTerms,
        titleAnchors,
      ),
    });
  }

  scored.sort((a, b) => b.score - a.score);

  const picked: SearchResult[] = [];
  const perSource = new Map<SourceKind, number>();

  for (const { r } of scored) {
    if (picked.length >= max) break;
    const cap = maxForSource(r.source, opts.maxPerSource);
    const n = perSource.get(r.source) ?? 0;
    if (n >= cap) continue;
    perSource.set(r.source, n + 1);
    picked.push(r);
  }

  const diversified = injectSourceDiversity(picked, scored, max);
  return ensureMinWithContent(diversified, scored, max, opts.minWithContent ?? 5);
}
