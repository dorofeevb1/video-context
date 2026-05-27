import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { googleCseProvider, searchGoogleCse } from '../google-cse';
import { installChromeStub, json, mockFetch } from '../../../../__tests__/test-utils';
import { DEFAULT_SETTINGS } from '../../../../lib/types';

describe('googleCseProvider', () => {
  beforeEach(() => installChromeStub());
  afterEach(() => vi.unstubAllGlobals());

  it('id is google-cse', () => {
    expect(googleCseProvider.id).toBe('google-cse');
  });

  it('enabled requires web + key + cx', () => {
    expect(googleCseProvider.enabled(DEFAULT_SETTINGS)).toBe(false);
    expect(
      googleCseProvider.enabled({
        ...DEFAULT_SETTINGS,
        enableWeb: true,
        googleCseKey: 'k',
        googleCseCx: 'c',
      }),
    ).toBe(true);
    expect(
      googleCseProvider.enabled({
        ...DEFAULT_SETTINGS,
        enableWeb: true,
        googleCseKey: 'k',
        googleCseCx: '',
      }),
    ).toBe(false);
  });

  it('returns [] when key or cx is empty', async () => {
    expect(await searchGoogleCse('q', '', 'cx', { lang: 'ru' })).toEqual([]);
    expect(await searchGoogleCse('q', 'k', '', { lang: 'ru' })).toEqual([]);
  });

  it('parses items', async () => {
    mockFetch([
      {
        match: (u) => u.includes('googleapis.com/customsearch/v1'),
        respond: () =>
          json({
            items: [
              { title: 'A', link: 'https://a.example/x', snippet: 'snip a' },
              { title: 'B', link: 'ftp://b.example/y', snippet: 'skipped' },
              { link: 'https://c.example' },
            ],
          }),
      },
    ]);
    const out = await searchGoogleCse('q', 'key', 'cx', { lang: 'auto' });
    expect(out.length).toBe(2);
    expect(out[0].domain).toBe('a.example');
    expect(out[0].source).toBe('web');
  });

  it('returns [] on non-ok', async () => {
    mockFetch([{ match: () => true, respond: () => new Response('', { status: 429 }) }]);
    expect(await searchGoogleCse('q', 'k', 'c', { lang: 'ru' })).toEqual([]);
  });
});
