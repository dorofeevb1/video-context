import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { searchWikidata, wikidataProvider } from '../wikidata';
import { installChromeStub, json, mockFetch } from '../../../../__tests__/test-utils';
import { DEFAULT_SETTINGS } from '../../../../lib/types';

describe('wikidataProvider', () => {
  beforeEach(() => installChromeStub());
  afterEach(() => vi.unstubAllGlobals());

  it('id + enabled flag', () => {
    expect(wikidataProvider.id).toBe('wikidata');
    expect(wikidataProvider.enabled(DEFAULT_SETTINGS)).toBe(true);
  });

  it('maps results, uses fallback url when needed, defaults RU lang', async () => {
    const seen: string[] = [];
    mockFetch([
      {
        match: (u) => {
          if (u.includes('wikidata.org/w/api.php')) {
            seen.push(u);
            return true;
          }
          return false;
        },
        respond: () =>
          json({
            search: [
              {
                id: 'Q165',
                label: 'Cuba',
                description: 'island country',
                url: 'https://www.wikidata.org/wiki/Q165',
              },
              { id: 'Q1', label: 'X', description: 'd' },
            ],
          }),
      },
    ]);
    const out = await searchWikidata('cuba', 'auto', 5);
    expect(out.length).toBe(2);
    expect(out[0].url).toBe('https://www.wikidata.org/wiki/Q165');
    expect(out[1].url).toBe('https://www.wikidata.org/wiki/Q1');
    expect(out[0].domain).toBe('wikidata.org');
    expect(seen[0]).toMatch(/language=ru/);
  });

  it('switches language for en', async () => {
    let lang = '';
    mockFetch([
      {
        match: (u) => {
          lang = new URL(u).searchParams.get('language') ?? '';
          return true;
        },
        respond: () => json({ search: [] }),
      },
    ]);
    await searchWikidata('q', 'en', 1);
    expect(lang).toBe('en');
  });

  it('returns [] on non-ok', async () => {
    mockFetch([{ match: () => true, respond: () => new Response('', { status: 500 }) }]);
    expect(await searchWikidata('q', 'ru')).toEqual([]);
  });
});
