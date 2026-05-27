import type { SearchProvider } from '../../../domain/search-provider';
import type { SearchResult } from '../../../lib/types';

function domainFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/**
 * Search via SerpAPI's Google engine.
 *
 * @param query - Free-form query.
 * @param apiKey - User-supplied SerpAPI key.
 * @param limit - Maximum organic results to return. Capped to 10 per Google's
 *   limit. Defaults to 6.
 * @param signal - Abort signal for the fetch.
 * @returns Cards from `organic_results`. Empty when `apiKey` is missing.
 */
export async function searchSerpApi(
  query: string,
  apiKey: string,
  limit = 6,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  if (!apiKey) return [];
  const params = new URLSearchParams({
    engine: 'google',
    q: query,
    api_key: apiKey,
    num: String(Math.min(limit, 10)),
  });
  const res = await fetch(`https://serpapi.com/search.json?${params}`, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    organic_results?: Array<{ title?: string; link?: string; snippet?: string }>;
  };
  return (data.organic_results ?? [])
    .filter((r) => r.link?.startsWith('http'))
    .slice(0, limit)
    .map((r) => ({
      title: r.title ?? r.link!,
      url: r.link!,
      domain: domainFromUrl(r.link!),
      content: r.snippet?.slice(0, 600),
      snippet: r.snippet?.slice(0, 320),
      source: 'web' as const,
    }));
}

/** `SearchProvider` adapter wrapping `searchSerpApi`. Requires a user key. */
export const serpapiProvider: SearchProvider = {
  id: 'serpapi',
  enabled: (settings) => Boolean(settings.enableSerpApi && settings.serpApiKey),
  search: (query, opts, settings, signal) =>
    searchSerpApi(query, settings.serpApiKey, opts.limit ?? 6, signal),
};
