import { isKubanFalsePositiveTitle, mentionsCubaEntity } from '../../../lib/relevance/cuba';
import type {
  ExtensionSettings,
  SearchLang,
  SearchOptions,
  SearchResult,
} from '../../../lib/types';
import type { SearchProvider } from '../../../domain/search-provider';

function wikiLang(searchLang: SearchLang, uiFallback: 'ru' | 'en' = 'ru'): string {
  if (searchLang === 'en') return 'en';
  if (searchLang === 'ru') return 'ru';
  return uiFallback;
}

function wikiArticleUrl(lang: string, title: string): string {
  return `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
}

function domainFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function anchorBlob(anchorTerms: string[]): string {
  return anchorTerms.join(' ').toLowerCase();
}

/**
 * Return curated Wikipedia titles for known noisy topics.
 *
 * For topics where free-form search drifts into unrelated articles (e.g. "Куба"
 * also matches "Кубань"), we list the article titles directly and skip search.
 *
 * @param anchorTerms - Video title plus analyser-derived topics.
 * @returns Article titles to fetch verbatim. Empty when no curated set applies.
 */
export function inferCuratedWikiTitles(anchorTerms: string[]): string[] {
  const blob = anchorBlob(anchorTerms);
  if (blob.includes('куба')) {
    return [
      'Куба',
      'История Кубы',
      'Кубинская революция',
      'Санкции США против Кубы',
      'Экономика Кубы',
      'Правительство Кубы',
    ];
  }
  if (blob.includes('миров') && blob.includes('войн')) {
    return ['Первая мировая война', 'Западный фронт (Первая мировая война)'];
  }
  return [];
}

function titleRelevantForAnchors(title: string, anchorTerms: string[]): boolean {
  const t = title.toLowerCase();
  const blob = anchorBlob(anchorTerms);

  if (blob.includes('куба')) {
    if (isKubanFalsePositiveTitle(title)) return false;
    if (!mentionsCubaEntity(title) && !t.includes('куб')) return false;
    return true;
  }

  if (blob.includes('миров') && blob.includes('войн')) {
    return t.includes('миров') || t.includes('войн') || t.includes('фронт');
  }

  const words = anchorTerms
    .flatMap((a) => a.toLowerCase().split(/\s+/))
    .filter((w) => w.length >= 5);
  return words.some((w) => t.includes(w));
}

/**
 * Drop Wikipedia results that do not match the topic anchors.
 *
 * Removes well-known false positives (Кубань vs Куба, music-by-year stubs,
 * year-stubs) and history-of-X articles whose subject is unrelated.
 *
 * @param results - Raw Wikipedia search results.
 * @param anchorTerms - Title and topic terms from the analyser.
 * @returns Filtered results in original order.
 */
export function filterWikipediaResults(
  results: SearchResult[],
  anchorTerms: string[],
): SearchResult[] {
  const blob = anchorBlob(anchorTerms);
  const strictCuba = blob.includes('куба');

  return results.filter((r) => {
    const title = r.title.toLowerCase();

    if (!titleRelevantForAnchors(r.title, anchorTerms)) return false;

    if (strictCuba && isKubanFalsePositiveTitle(r.title)) return false;

    const historyMatch = title.match(/^история\s+(.+?)(?:\s*\(|$)/i);
    if (historyMatch) {
      const subject = historyMatch[1].toLowerCase();
      const stemMatch = (a: string, b: string) => {
        const n = Math.min(a.length, b.length, 3);
        return n >= 3 && a.slice(0, n) === b.slice(0, n);
      };
      const ok = anchorTerms.some((a) => {
        const al = a.toLowerCase();
        if (al.includes(subject) || subject.includes(al)) return true;
        return al.split(/\s+/).some((w) => w.length >= 3 && stemMatch(w, subject));
      });
      if (!ok) return false;
    }

    if (/^музыка\s/i.test(r.title)) return false;
    if (/^\d{4}\s+год/i.test(r.title)) return false;

    return true;
  });
}

/**
 * Fetch full intros for an exact list of Wikipedia titles.
 *
 * Uses `prop=extracts&exintro=1&explaintext=1` so the response is plain text.
 *
 * @param titles - Up to 8 article titles. Duplicates are removed.
 * @param opts - Search options; `lang` selects the wiki language.
 * @param signal - Abort signal for the fetch.
 * @returns Cards with `content`, `snippet`, and the canonical `url`.
 */
export async function fetchWikipediaByTitles(
  titles: string[],
  opts: SearchOptions,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  const lang = wikiLang(opts.lang);
  const unique = [...new Set(titles)].slice(0, 8);
  if (!unique.length) return [];

  const params = new URLSearchParams({
    action: 'query',
    prop: 'extracts|info',
    exintro: '1',
    explaintext: '1',
    inprop: 'url',
    redirects: '1',
    titles: unique.join('|'),
    format: 'json',
    origin: '*',
  });

  const res = await fetch(`https://${lang}.wikipedia.org/w/api.php?${params}`, { signal });
  if (!res.ok) return [];

  const data = (await res.json()) as {
    query?: {
      pages?: Record<
        string,
        { title?: string; extract?: string; fullurl?: string; missing?: string }
      >;
    };
  };

  const out: SearchResult[] = [];
  for (const page of Object.values(data.query?.pages ?? {})) {
    if (!page.title || page.missing !== undefined) continue;
    const extract = (page.extract ?? '').trim();
    out.push({
      title: page.title,
      url: page.fullurl ?? wikiArticleUrl(lang, page.title),
      domain: domainFromUrl(page.fullurl ?? wikiArticleUrl(lang, page.title)),
      content: extract.slice(0, 1200),
      snippet: extract.slice(0, 320),
      source: 'wikipedia',
    });
  }
  return out;
}

/**
 * Search Wikipedia and enrich each hit with the full intro.
 *
 * @param query - Free-form search query.
 * @param opts - Search options; `lang` and `limit` are honored.
 * @param signal - Abort signal for the fetch.
 * @returns Up to `opts.limit` cards, each with `content` when available.
 */
export async function searchWikipedia(
  query: string,
  opts: SearchOptions,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  const lang = wikiLang(opts.lang);
  const limit = opts.limit ?? 5;
  const params = new URLSearchParams({
    action: 'query',
    list: 'search',
    srsearch: query,
    srlimit: String(limit),
    format: 'json',
    origin: '*',
    utf8: '1',
  });
  const res = await fetch(`https://${lang}.wikipedia.org/w/api.php?${params}`, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    query?: {
      search?: Array<{ title: string; snippet?: string }>;
    };
  };
  const items = data.query?.search ?? [];
  const out: SearchResult[] = [];
  for (const item of items) {
    if (!item.title) continue;
    out.push({
      title: item.title,
      url: wikiArticleUrl(lang, item.title),
      domain: `${lang}.wikipedia.org`,
      snippet: item.snippet?.replace(/<[^>]+>/g, '').slice(0, 320),
      source: 'wikipedia',
    });
  }

  if (out.length) {
    const enriched = await fetchWikipediaByTitles(
      out.map((o) => o.title),
      { ...opts, limit: out.length },
      signal,
    );
    const map = new Map(enriched.map((e) => [e.title.toLowerCase(), e]));
    return out.map((o) => {
      const full = map.get(o.title.toLowerCase());
      if (!full?.content) return o;
      return { ...o, content: full.content, snippet: full.snippet ?? o.snippet };
    });
  }

  return out;
}

/** `SearchProvider` adapter wrapping `searchWikipedia`. */
export const wikipediaProvider: SearchProvider = {
  id: 'wikipedia',
  enabled: (settings) => settings.enableWikipedia,
  search: (query, opts, _settings: ExtensionSettings, signal) =>
    searchWikipedia(query, opts, signal),
};
