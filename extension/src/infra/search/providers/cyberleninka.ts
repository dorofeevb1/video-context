import type { SearchProvider } from '../../../domain/search-provider';
import type { SearchResult } from '../../../lib/types';

/**
 * CyberLeninka search — Russian open-access scientific library.
 *
 * Direct HTML scrape of the search results page. CyberLeninka doesn't expose a
 * JSON API, but its HTML is stable: each result is a `<div class="search-item">`
 * containing an `<a>` (title + URL) and a `<p>` snippet. We parse a few articles
 * per query and ignore the rest.
 *
 * The site indexes ~2M+ Russian-language academic articles across all domains —
 * one of the best "default" RU sources for any topic. Particularly strong for
 * humanities and social sciences where Wikipedia + Wikidata are thin.
 */
export async function searchCyberleninka(
  query: string,
  limit = 4,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  try {
    const url = `https://cyberleninka.ru/search?q=${encodeURIComponent(query)}`;
    const res = await fetch(url, { signal });
    if (!res.ok) return [];
    const html = await res.text();
    const out: SearchResult[] = [];
    /** Each card: <li><h2><a href="/article/...">title</a></h2> <p>snippet</p>. */
    const RE = /<h2[^>]*>\s*<a[^>]*href="(\/article\/[^"]+)"[^>]*>([\s\S]*?)<\/a>\s*<\/h2>[\s\S]{0,800}?<p[^>]*>([\s\S]*?)<\/p>/g;
    let m: RegExpExecArray | null;
    while ((m = RE.exec(html)) !== null && out.length < limit) {
      const path = m[1].trim();
      const title = m[2].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      const snippet = m[3].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      if (!title || title.length < 5) continue;
      out.push({
        title,
        url: `https://cyberleninka.ru${path}`,
        domain: 'cyberleninka.ru',
        snippet: snippet.slice(0, 320),
        content: snippet.slice(0, 900),
        source: 'scholar',
      });
    }
    return out;
  } catch {
    return [];
  }
}

/** `SearchProvider` adapter wrapping `searchCyberleninka`. */
export const cyberleninkaProvider: SearchProvider = {
  id: 'cyberleninka',
  enabled: () => true,
  search: (query, _opts, _settings, signal) => searchCyberleninka(query, 4, signal),
};
