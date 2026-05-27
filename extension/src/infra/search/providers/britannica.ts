import type { SearchProvider } from '../../../domain/search-provider';
import type { SearchResult } from '../../../lib/types';

/**
 * Britannica search via the public search HTML page.
 *
 * Britannica doesn't publish a JSON API, so we parse the search results page
 * with regex. The HTML structure is stable: each result is a `<li class="md-search-result">`
 * block with `<a class="md-crosslink">` (title + URL) and `<div class="search-blurb">`
 * (snippet). If the markup changes the regex returns 0 items and we silently
 * fall back to other providers.
 *
 * Britannica is English-only. We skip cyrillic queries (won't return useful matches).
 */
export async function searchBritannica(
  query: string,
  limit = 4,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  if (/[а-яё]/i.test(query)) return [];
  try {
    const url = `https://www.britannica.com/search?query=${encodeURIComponent(query)}`;
    const res = await fetch(url, { signal });
    if (!res.ok) return [];
    const html = await res.text();
    const out: SearchResult[] = [];
    const RE = /<a[^>]*class="[^"]*md-crosslink[^"]*"[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>[\s\S]{0,400}?<div[^>]*class="[^"]*search-blurb[^"]*"[^>]*>([\s\S]*?)<\/div>/g;
    let m: RegExpExecArray | null;
    while ((m = RE.exec(html)) !== null && out.length < limit) {
      const path = m[1].trim();
      const title = m[2].trim();
      const snippet = m[3].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      const fullUrl = path.startsWith('http') ? path : `https://www.britannica.com${path}`;
      out.push({
        title,
        url: fullUrl,
        domain: 'britannica.com',
        snippet: snippet.slice(0, 320),
        content: snippet.slice(0, 900),
        source: 'web',
      });
    }
    return out;
  } catch {
    return [];
  }
}

/** `SearchProvider` adapter wrapping `searchBritannica`. */
export const britannicaProvider: SearchProvider = {
  id: 'britannica',
  enabled: () => true,
  search: (query, _opts, _settings, signal) => searchBritannica(query, 4, signal),
};
