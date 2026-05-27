import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openalexProvider, reconstructOpenAlexAbstract, searchOpenAlex } from '../openalex';
import { installChromeStub, json, mockFetch } from '../../../../__tests__/test-utils';
import { DEFAULT_SETTINGS } from '../../../../lib/types';

describe('openalexProvider', () => {
  beforeEach(() => installChromeStub());
  afterEach(() => vi.unstubAllGlobals());

  it('reconstructs abstract from inverted index', () => {
    expect(reconstructOpenAlexAbstract({ Hello: [0], world: [1], again: [2] })).toBe('Hello world again');
    expect(reconstructOpenAlexAbstract(undefined)).toBe('');
  });

  it('id and enabled', () => {
    expect(openalexProvider.id).toBe('openalex');
    expect(openalexProvider.enabled(DEFAULT_SETTINGS)).toBe(true);
    expect(openalexProvider.enabled({ ...DEFAULT_SETTINGS, enableOpenAlex: false })).toBe(false);
  });

  it('maps results with landing url + abstract', async () => {
    mockFetch([
      {
        match: (u) => u.includes('api.openalex.org/works'),
        respond: () =>
          json({
            results: [
              {
                title: 'Cuba paper',
                publication_year: 2020,
                abstract_inverted_index: { This: [0], paper: [1], examines: [2] },
                primary_location: {
                  landing_page_url: 'https://journal.example/cuba',
                  source: { display_name: 'Journal of X' },
                },
              },
              {
                title: 'DOI-only',
                doi: 'https://doi.org/10.1/foo',
              },
              {
                title: 'No URL — skipped',
              },
            ],
          }),
      },
    ]);

    const out = await searchOpenAlex('cuba', 5);
    expect(out.length).toBe(2);
    expect(out[0].title).toBe('Cuba paper');
    expect(out[0].publishedAt).toBe('2020');
    expect(out[0].content).toContain('This paper examines');
    expect(out[1].url).toBe('https://doi.org/10.1/foo');
  });

  it('returns [] on http error', async () => {
    mockFetch([{ match: () => true, respond: () => new Response('', { status: 500 }) }]);
    expect(await searchOpenAlex('q')).toEqual([]);
  });
});
