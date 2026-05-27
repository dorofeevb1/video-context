import type { SearchProvider } from '../../../domain/search-provider';
import type { SearchResult } from '../../../lib/types';

function domainFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

interface DdgTopic {
  Text?: string;
  FirstURL?: string;
  Topics?: DdgTopic[];
}

/**
 * Query the DuckDuckGo Instant Answer API.
 *
 * Returns the abstract card plus walks `RelatedTopics`. No SERP scraping.
 *
 * @param query - Search query.
 * @param limit - Maximum cards returned. Defaults to 6.
 * @param signal - Abort signal for the fetch.
 * @returns Cards from abstract and related topics, capped at `limit`.
 */
export async function searchDuckDuckGo(
  query: string,
  limit = 6,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    q: query,
    format: 'json',
    no_redirect: '1',
    skip_disambig: '1',
  });
  const res = await fetch(`https://api.duckduckgo.com/?${params}`, { signal });
  if (!res.ok) return [];

  const data = (await res.json()) as {
    Heading?: string;
    Abstract?: string;
    AbstractURL?: string;
    RelatedTopics?: DdgTopic[];
  };

  const out: SearchResult[] = [];

  if (data.AbstractURL?.startsWith('http')) {
    out.push({
      title: data.Heading || query,
      url: data.AbstractURL,
      domain: domainFromUrl(data.AbstractURL),
      content: data.Abstract?.slice(0, 800),
      snippet: data.Abstract?.slice(0, 320),
      source: 'duckduckgo',
    });
  }

  const walk = (topics: DdgTopic[]) => {
    for (const t of topics) {
      if (out.length >= limit) return;
      if (t.Topics?.length) {
        walk(t.Topics);
        continue;
      }
      if (!t.FirstURL?.startsWith('http')) continue;
      const text = t.Text ?? '';
      const title = text.split(' - ')[0]?.trim() || text.slice(0, 80) || t.FirstURL;
      out.push({
        title,
        url: t.FirstURL,
        domain: domainFromUrl(t.FirstURL),
        content: text.slice(0, 600),
        snippet: text.slice(0, 320),
        source: 'duckduckgo',
      });
    }
  };

  walk(data.RelatedTopics ?? []);
  return out.slice(0, limit);
}

/** `SearchProvider` adapter wrapping `searchDuckDuckGo`. */
export const duckduckgoProvider: SearchProvider = {
  id: 'duckduckgo',
  enabled: (settings) => settings.enableDuckDuckGo,
  search: (query, opts, _settings, signal) =>
    searchDuckDuckGo(query, opts.limit ?? 6, signal),
};
