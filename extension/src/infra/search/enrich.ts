import type { SearchLang, SearchResult } from '../../lib/types';
import { fetchWikipediaByTitles } from './providers/wikipedia';

const CONTENT_MAX = 1200;
const SNIPPET_MAX = 320;

function normTitle(t: string): string {
  return t.trim().toLowerCase();
}

function withContent(s: SearchResult, text: string): SearchResult {
  const clean = text.trim();
  if (!clean) return s;
  return {
    ...s,
    content: clean.slice(0, CONTENT_MAX),
    snippet: s.snippet?.length ? s.snippet : clean.slice(0, SNIPPET_MAX),
  };
}

/**
 * Fill in missing `content`/`snippet` fields on aggregated search results.
 *
 * Pulls full Wikipedia intros for any wikipedia card whose content is empty,
 * and promotes Wikidata `snippet` to `content` when no other body exists.
 *
 * @param sources - Aggregated results from `runSearch`.
 * @param lang - Wikipedia language to use for extract lookups.
 * @param signal - Abort signal for the underlying fetch.
 * @returns A new array where every card has `content` and `snippet` populated
 *   to the configured size limits.
 */
export async function enrichSourceContent(
  sources: SearchResult[],
  lang: SearchLang,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  const wiki = sources.filter((s) => s.source === 'wikipedia');
  if (wiki.length) {
    const titles = [...new Set(wiki.map((s) => s.title))];
    const extracts = await fetchWikipediaByTitles(
      titles,
      { lang, limit: titles.length },
      signal,
    );
    const byTitle = new Map(
      extracts.map((e) => [normTitle(e.title), e.content ?? e.snippet ?? '']),
    );

    for (let i = 0; i < sources.length; i++) {
      const s = sources[i];
      if (s.source !== 'wikipedia') continue;
      const ext = byTitle.get(normTitle(s.title));
      if (ext) sources[i] = withContent(s, ext);
    }
  }

  return sources.map((s) => {
    const base = s.content || s.snippet || '';
    if (!base && s.source === 'wikidata' && s.snippet) {
      return withContent(s, s.snippet);
    }
    if (!base) return s;
    return {
      ...s,
      content: (s.content || base).slice(0, CONTENT_MAX),
      snippet: (s.snippet || base).slice(0, SNIPPET_MAX),
    };
  });
}
