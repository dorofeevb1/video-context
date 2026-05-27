import type { SearchProvider } from '../../../domain/search-provider';
import type { SearchResult } from '../../../lib/types';

/**
 * Search Internet Archive items via `services/search/v1/scrape`.
 *
 * @param query - Free-form query.
 * @param limit - Maximum items to return. Defaults to 8.
 * @param signal - Abort signal for the fetch.
 * @returns Cards linking to `archive.org/details/<identifier>`.
 */
export async function searchInternetArchive(
  query: string,
  limit = 8,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    query,
    fields: 'identifier,title,description',
    count: String(limit),
  });
  const res = await fetch(
    `https://archive.org/services/search/v1/scrape?${params}`,
    { headers: { Accept: 'application/json' }, signal },
  );
  if (!res.ok) return [];
  const data = (await res.json()) as {
    items?: Array<{ identifier?: string; title?: string; description?: string }>;
  };
  return (data.items ?? [])
    .filter((it) => it.identifier)
    .map((it) => ({
      title: it.title ?? it.identifier!,
      url: `https://archive.org/details/${it.identifier}`,
      domain: 'archive.org',
      content: (it.description ?? '').slice(0, 800),
      snippet: (it.description ?? '').slice(0, 320),
      source: 'archive' as const,
    }));
}

/** `SearchProvider` adapter wrapping `searchInternetArchive`. */
export const archiveProvider: SearchProvider = {
  id: 'archive',
  enabled: (settings) => settings.enableInternetArchive,
  search: (query, _opts, _settings, signal) => searchInternetArchive(query, 6, signal),
};
