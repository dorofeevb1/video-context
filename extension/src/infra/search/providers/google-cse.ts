import type { SearchProvider } from '../../../domain/search-provider';
import type { SearchOptions, SearchResult } from '../../../lib/types';

function domainFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * Search via Google Programmable Search (CSE).
 *
 * Requires user-supplied `key` and `cx` from
 * https://programmablesearchengine.google.com/.
 *
 * @param query - Free-form query.
 * @param key - Google API key.
 * @param cx - Programmable Search Engine ID.
 * @param opts - Search options; `limit` capped to 10 (Google's per-request max).
 * @param signal - Abort signal for the fetch.
 * @returns Cards with title, link, and snippet. Empty array if `key` or `cx`
 *   is missing.
 */
export async function searchGoogleCse(
  query: string,
  key: string,
  cx: string,
  opts: SearchOptions,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  if (!key || !cx) return [];
  const limit = opts.limit ?? 8;
  const params = new URLSearchParams({
    key,
    cx,
    q: query,
    num: String(Math.min(limit, 10)),
  });
  const res = await fetch(`https://www.googleapis.com/customsearch/v1?${params}`, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    items?: Array<{ title?: string; link?: string; snippet?: string }>;
  };
  const items = data.items ?? [];
  return items
    .filter((it) => it.link?.startsWith('http'))
    .map((it) => ({
      title: it.title ?? it.link!,
      url: it.link!,
      domain: domainFromUrl(it.link!),
      content: it.snippet?.slice(0, 600),
      snippet: it.snippet?.slice(0, 320),
      source: 'web' as const,
    }));
}

/**
 * `SearchProvider` adapter wrapping `searchGoogleCse`.
 *
 * Enabled when the user has flipped the web toggle and supplied both
 * `googleCseKey` and `googleCseCx` in settings.
 */
export const googleCseProvider: SearchProvider = {
  id: 'google-cse',
  enabled: (settings) =>
    Boolean(settings.enableWeb && settings.googleCseKey && settings.googleCseCx),
  search: (query, opts, settings, signal) =>
    searchGoogleCse(query, settings.googleCseKey, settings.googleCseCx, opts, signal),
};
