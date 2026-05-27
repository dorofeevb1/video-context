import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { searchSerpApi, serpapiProvider } from '../serpapi';
import { installChromeStub, json, mockFetch } from '../../../../__tests__/test-utils';
import { DEFAULT_SETTINGS } from '../../../../lib/types';

describe('serpapiProvider', () => {
  beforeEach(() => installChromeStub());
  afterEach(() => vi.unstubAllGlobals());

  it('id + enabled requires key', () => {
    expect(serpapiProvider.id).toBe('serpapi');
    expect(serpapiProvider.enabled(DEFAULT_SETTINGS)).toBe(false);
    expect(
      serpapiProvider.enabled({ ...DEFAULT_SETTINGS, enableSerpApi: true, serpApiKey: 'k' }),
    ).toBe(true);
  });

  it('returns [] when api key missing', async () => {
    expect(await searchSerpApi('q', '')).toEqual([]);
  });

  it('maps organic results', async () => {
    mockFetch([
      {
        match: (u) => u.includes('serpapi.com/search.json'),
        respond: () =>
          json({
            organic_results: [
              { title: 'A', link: 'https://a.example/1', snippet: 'snip a' },
              { title: 'B', link: 'ftp://b/2' },
              { link: 'https://c.example' },
            ],
          }),
      },
    ]);
    const out = await searchSerpApi('q', 'k', 5);
    expect(out.length).toBe(2);
    expect(out[0].domain).toBe('a.example');
    expect(out[0].source).toBe('web');
  });

  it('returns [] on http error', async () => {
    mockFetch([{ match: () => true, respond: () => new Response('', { status: 401 }) }]);
    expect(await searchSerpApi('q', 'k')).toEqual([]);
  });
});
