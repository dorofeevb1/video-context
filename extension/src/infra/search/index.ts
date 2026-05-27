import type {
  ExtensionSettings,
  SearchOptions,
  SearchResult,
} from '../../lib/types';
import type { SearchProvider } from '../../domain/search-provider';
import { withBreaker } from '../http/breaker';
import { enrichSourceContent } from './enrich';
import { archiveProvider } from './providers/archive';
import { britannicaProvider } from './providers/britannica';
import { cyberleninkaProvider } from './providers/cyberleninka';
import { duckduckgoProvider } from './providers/duckduckgo';
import { googleBooksProvider } from './providers/google-books';
import { googleCseProvider } from './providers/google-cse';
import { openalexProvider } from './providers/openalex';
import { semanticScholarProvider } from './providers/semantic-scholar';
import { serpapiProvider } from './providers/serpapi';
import { wikidataProvider } from './providers/wikidata';
import {
  fetchWikipediaByTitles,
  filterWikipediaResults,
  inferCuratedWikiTitles,
  wikipediaProvider,
} from './providers/wikipedia';

/**
 * Registered providers. Order does not affect output (results are aggregated),
 * but listing wikipedia first matches the curated-titles path in `runSearch`.
 */
export const providers: SearchProvider[] = [
  wikipediaProvider,
  duckduckgoProvider,
  wikidataProvider,
  archiveProvider,
  openalexProvider,
  cyberleninkaProvider,
  googleBooksProvider,
  britannicaProvider,
  semanticScholarProvider,
  googleCseProvider,
  serpapiProvider,
];

/**
 * Fan out search queries to every enabled provider.
 *
 * Each provider call is wrapped in `withBreaker` so that a slow or failing
 * provider cannot block the pipeline. Wikipedia gets a curated-titles pre-pass
 * driven by `anchorTerms`.
 *
 * @param queries - Search queries built from the analyser output.
 * @param settings - User settings (enabled providers, language, API keys).
 * @param signal - Abort signal from the parent job. The function returns
 *   whatever it has collected so far when the signal fires.
 * @param anchorTerms - Title and topic terms used to filter Wikipedia hits
 *   and seed curated titles.
 * @returns A flat list of `SearchResult` entries from every provider, with
 *   Wikipedia entries already content-enriched.
 */
export async function runSearch(
  queries: string[],
  settings: ExtensionSettings,
  signal?: AbortSignal,
  anchorTerms: string[] = [],
): Promise<SearchResult[]> {
  const lang = settings.searchLang;
  const perQuery = 8;
  const opts: SearchOptions = { lang, limit: perQuery };
  const all: SearchResult[] = [];

  if (signal?.aborted) return all;

  // Curated wikipedia titles run once up-front, outside the per-query loop.
  if (settings.enableWikipedia) {
    const curated = inferCuratedWikiTitles(anchorTerms);
    if (curated.length) {
      all.push(
        ...(await withBreaker('wikipedia', () =>
          fetchWikipediaByTitles(curated, { ...opts, limit: 12 }, signal),
        )),
      );
    }
  }

  const concurrency = 3;
  let idx = 0;

  async function worker(): Promise<void> {
    while (idx < queries.length) {
      if (signal?.aborted) return;
      const q = queries[idx++];

      const tasks: Promise<SearchResult[]>[] = [];

      for (const p of providers) {
        if (!p.enabled(settings)) continue;
        const task = withBreaker(p.id, () => p.search(q, opts, settings, signal));
        // Wikipedia results need an anchor-aware filter before merging.
        if (p.id === 'wikipedia') {
          tasks.push(task.then((r) => filterWikipediaResults(r, anchorTerms)));
        } else {
          tasks.push(task);
        }
      }

      const batches = await Promise.all(tasks);
      for (const batch of batches) all.push(...batch);
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(concurrency, Math.max(queries.length, 1)) },
      () => worker(),
    ),
  );

  return enrichSourceContent(all, lang, signal);
}

// Re-exports for legacy callers / tests.
export {
  fetchWikipediaByTitles,
  filterWikipediaResults,
  inferCuratedWikiTitles,
  wikipediaProvider,
} from './providers/wikipedia';
