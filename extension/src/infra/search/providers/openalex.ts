import type { SearchProvider } from '../../../domain/search-provider';
import type { SearchResult } from '../../../lib/types';

/**
 * Reconstruct an OpenAlex abstract from its inverted-index form.
 *
 * OpenAlex stores abstracts as `{ word: [positions...] }`. We sort by position
 * and join with spaces.
 *
 * @param index - Inverted index, possibly `undefined` for missing abstracts.
 * @returns The plain-text abstract, or an empty string when input is missing.
 */
export function reconstructOpenAlexAbstract(
  index?: Record<string, number[]>,
): string {
  if (!index) return '';
  const pairs: Array<[number, string]> = [];
  for (const [word, positions] of Object.entries(index)) {
    for (const pos of positions) {
      pairs.push([pos, word]);
    }
  }
  pairs.sort((a, b) => a[0] - b[0]);
  return pairs.map((p) => p[1]).join(' ');
}

/**
 * Search OpenAlex works.
 *
 * @param query - Free-form query.
 * @param limit - `per_page` parameter. Defaults to 6.
 * @param signal - Abort signal for the fetch.
 * @returns Cards with the work's landing page (or DOI), abstract, and year.
 */
export async function searchOpenAlex(
  query: string,
  limit = 6,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  const params = new URLSearchParams({
    search: query,
    per_page: String(limit),
  });
  const res = await fetch(`https://api.openalex.org/works?${params}`, {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    results?: Array<{
      title?: string;
      doi?: string;
      publication_year?: number;
      abstract_inverted_index?: Record<string, number[]>;
      primary_location?: { landing_page_url?: string; source?: { display_name?: string } };
    }>;
  };
  const out: SearchResult[] = [];
  for (const w of data.results ?? []) {
    const url =
      w.primary_location?.landing_page_url ??
      (w.doi ? `https://doi.org/${w.doi.replace(/^https?:\/\/doi.org\//i, '')}` : '');
    if (!url.startsWith('http')) continue;
    let domain = 'openalex.org';
    try {
      domain = new URL(url).hostname.replace(/^www\./, '');
    } catch {
      /* ignore */
    }
    const abstract = reconstructOpenAlexAbstract(w.abstract_inverted_index);
    const journal = w.primary_location?.source?.display_name;
    const content = abstract || journal || '';
    const snippet = abstract.slice(0, 320) || journal || '';
    out.push({
      title: w.title ?? url,
      url,
      domain,
      content: content.slice(0, 900),
      snippet,
      source: 'openalex',
      publishedAt: w.publication_year ? String(w.publication_year) : undefined,
    });
  }
  return out;
}

/** `SearchProvider` adapter wrapping `searchOpenAlex`. */
export const openalexProvider: SearchProvider = {
  id: 'openalex',
  enabled: (settings) => settings.enableOpenAlex,
  search: (query, _opts, _settings, signal) => searchOpenAlex(query, 5, signal),
};
