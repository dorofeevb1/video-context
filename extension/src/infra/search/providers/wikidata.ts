import type { SearchProvider } from '../../../domain/search-provider';
import type { SearchLang, SearchResult } from '../../../lib/types';

function wikiLang(lang: SearchLang): string {
  if (lang === 'en') return 'en';
  if (lang === 'ru') return 'ru';
  return 'ru';
}

/**
 * Search Wikidata entities via `wbsearchentities`.
 *
 * @param query - Entity label or alias.
 * @param lang - Language for label and description (ru/en).
 * @param limit - Maximum entities to return. Defaults to 6.
 * @param signal - Abort signal for the fetch.
 * @returns Cards built from entity label, description, and URL.
 */
export async function searchWikidata(
  query: string,
  lang: SearchLang,
  limit = 6,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  const wl = wikiLang(lang);
  const params = new URLSearchParams({
    action: 'wbsearchentities',
    search: query,
    language: wl,
    uselang: wl,
    format: 'json',
    origin: '*',
    limit: String(limit),
  });
  const res = await fetch(`https://www.wikidata.org/w/api.php?${params}`, { signal });
  if (!res.ok) return [];
  const data = (await res.json()) as {
    search?: Array<{
      id: string;
      label: string;
      description?: string;
      url: string;
    }>;
  };
  return (data.search ?? []).map((e) => ({
    title: e.label,
    url: e.url || `https://www.wikidata.org/wiki/${e.id}`,
    domain: 'wikidata.org',
    content: e.description?.slice(0, 500),
    snippet: e.description?.slice(0, 320),
    source: 'wikidata' as const,
  }));
}

/** `SearchProvider` adapter wrapping `searchWikidata`. */
export const wikidataProvider: SearchProvider = {
  id: 'wikidata',
  enabled: (settings) => settings.enableWikidata,
  search: (query, opts, _settings, signal) => searchWikidata(query, opts.lang, 6, signal),
};
