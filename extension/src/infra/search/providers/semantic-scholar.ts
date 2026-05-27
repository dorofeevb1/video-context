import type { SearchProvider } from '../../../domain/search-provider';
import type { SearchResult } from '../../../lib/types';

/**
 * Search Semantic Scholar papers via `graph/v1/paper/search`.
 *
 * @param query - Free-form query.
 * @param limit - Maximum papers to return. Defaults to 6.
 * @param signal - Abort signal for the fetch.
 * @returns Cards with title, abstract, year, and URL.
 */
export async function searchSemanticScholar(
  query: string,
  limit = 6,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    query,
    limit: String(limit),
    fields: 'title,url,abstract,year,authors',
  });
  const res = await fetch(
    `https://api.semanticscholar.org/graph/v1/paper/search?${params}`,
    { signal },
  );
  if (!res.ok) return [];
  const data = (await res.json()) as {
    data?: Array<{
      title?: string;
      url?: string;
      abstract?: string;
      year?: number;
    }>;
  };
  return (data.data ?? [])
    .filter((p) => p.url?.startsWith('http'))
    .map((p) => ({
      title: p.title ?? p.url!,
      url: p.url!,
      domain: 'semanticscholar.org',
      content: p.abstract?.slice(0, 900),
      snippet: p.abstract?.slice(0, 320),
      source: 'scholar' as const,
      publishedAt: p.year ? String(p.year) : undefined,
    }));
}

/**
 * `SearchProvider` adapter wrapping `searchSemanticScholar`.
 *
 * Semantic Scholar's search ignores non-English query semantics: a Russian query
 * like "Северная Америка" returns the top-ranked Russian papers by ANY criterion
 * (medicine, mining, payroll), not by topical relevance. We short-circuit cyrillic
 * queries to an empty result rather than fill the UI with noise.
 */
export const semanticScholarProvider: SearchProvider = {
  id: 'semantic-scholar',
  enabled: (settings) => settings.enableSemanticScholar,
  search: (query, _opts, _settings, signal) => {
    if (/[а-яё]/i.test(query)) return Promise.resolve([]);
    return searchSemanticScholar(query, 5, signal);
  },
};
