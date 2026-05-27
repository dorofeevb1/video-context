import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchWikipediaByTitles,
  filterWikipediaResults,
  inferCuratedWikiTitles,
  searchWikipedia,
  wikipediaProvider,
} from '../wikipedia';
import type { SearchResult } from '../../../../lib/types';
import { DEFAULT_SETTINGS } from '../../../../lib/types';
import { installChromeStub, json, mockFetch } from '../../../../__tests__/test-utils';

const item = (title: string, source: 'wikipedia' = 'wikipedia'): SearchResult => ({
  title,
  url: `https://ru.wikipedia.org/wiki/${title}`,
  domain: 'ru.wikipedia.org',
  source,
});

describe('inferCuratedWikiTitles', () => {
  it('returns curated set for Cuba anchors', () => {
    const out = inferCuratedWikiTitles(['Куба']);
    expect(out).toContain('Куба');
    expect(out).toContain('Кубинская революция');
  });

  it('returns curated set for WWI anchors', () => {
    const out = inferCuratedWikiTitles(['Первая мировая война']);
    expect(out).toContain('Первая мировая война');
  });

  it('returns [] for unknown topic', () => {
    expect(inferCuratedWikiTitles(['random'])).toEqual([]);
  });
});

describe('filterWikipediaResults', () => {
  it('rejects Kuban false positive when anchors mention Cuba', () => {
    const out = filterWikipediaResults(
      [item('Куба'), item('Кубань'), item('История Кубы')],
      ['Куба', 'История Кубы'],
    );
    const titles = out.map((r) => r.title);
    expect(titles).toContain('Куба');
    expect(titles).toContain('История Кубы');
    expect(titles).not.toContain('Кубань');
  });

  it('drops year articles and music articles', () => {
    const out = filterWikipediaResults(
      [item('Куба'), item('Музыка Кубы'), item('2021 год')],
      ['Куба'],
    );
    expect(out.find((r) => r.title.startsWith('Музыка'))).toBeFalsy();
    expect(out.find((r) => /^\d{4}/.test(r.title))).toBeFalsy();
  });

  it('accepts WWI anchors', () => {
    const out = filterWikipediaResults(
      [item('Первая мировая война'), item('Западный фронт'), item('Шахматы')],
      ['первая мировая война'],
    );
    expect(out.map((r) => r.title)).toContain('Первая мировая война');
    expect(out.find((r) => r.title === 'Шахматы')).toBeFalsy();
  });

  it('falls through to generic word match for arbitrary anchors', () => {
    const out = filterWikipediaResults(
      [item('программирование'), item('кулинария')],
      ['программирование'],
    );
    expect(out.map((r) => r.title)).toContain('программирование');
  });
});

describe('wikipediaProvider network calls', () => {
  beforeEach(() => installChromeStub());
  afterEach(() => vi.unstubAllGlobals());

  it('exposes id + enabled', () => {
    expect(wikipediaProvider.id).toBe('wikipedia');
    expect(wikipediaProvider.enabled(DEFAULT_SETTINGS)).toBe(true);
  });

  it('searchWikipedia maps items and enriches via extracts', async () => {
    let callIdx = 0;
    mockFetch([
      {
        match: (u) => u.includes('wikipedia.org/w/api.php'),
        respond: () => {
          callIdx++;
          if (callIdx === 1) {
            return json({
              query: {
                search: [
                  { title: 'Куба', snippet: '<i>Куба</i> — остров' },
                  { title: 'История Кубы', snippet: 'История' },
                  { title: '' },
                ],
              },
            });
          }
          return json({
            query: {
              pages: {
                '1': {
                  title: 'Куба',
                  extract: 'Республика Куба — государство в Карибском море.',
                  fullurl: 'https://ru.wikipedia.org/wiki/%D0%9A%D1%83%D0%B1%D0%B0',
                },
                '2': { title: 'История Кубы', extract: 'История' },
              },
            },
          });
        },
      },
    ]);
    const out = await searchWikipedia('Куба', { lang: 'ru' });
    expect(out.length).toBe(2);
    expect(out[0].content).toContain('Республика Куба');
  });

  it('searchWikipedia returns [] on http error', async () => {
    mockFetch([{ match: () => true, respond: () => new Response('', { status: 502 }) }]);
    expect(await searchWikipedia('q', { lang: 'ru' })).toEqual([]);
  });

  it('fetchWikipediaByTitles short-circuits on empty titles', async () => {
    mockFetch([
      { match: () => true, respond: () => json({ query: { pages: {} } }) },
    ]);
    expect(await fetchWikipediaByTitles([], { lang: 'ru' })).toEqual([]);
  });

  it('fetchWikipediaByTitles skips missing pages', async () => {
    mockFetch([
      {
        match: () => true,
        respond: () =>
          json({
            query: {
              pages: {
                '1': { title: 'Куба', extract: 'island' },
                '2': { title: 'Missing', missing: '' },
              },
            },
          }),
      },
    ]);
    const out = await fetchWikipediaByTitles(['Куба', 'Missing'], { lang: 'ru' });
    expect(out.map((r) => r.title)).toEqual(['Куба']);
  });
});
