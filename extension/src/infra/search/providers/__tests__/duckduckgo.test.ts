import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { duckduckgoProvider, searchDuckDuckGo } from '../duckduckgo';
import { installChromeStub, json, mockFetch } from '../../../../__tests__/test-utils';
import { DEFAULT_SETTINGS } from '../../../../lib/types';

describe('duckduckgoProvider', () => {
  beforeEach(() => installChromeStub());
  afterEach(() => vi.unstubAllGlobals());

  it('exposes id and enabled', () => {
    expect(duckduckgoProvider.id).toBe('duckduckgo');
    expect(duckduckgoProvider.enabled(DEFAULT_SETTINGS)).toBe(true);
    expect(duckduckgoProvider.enabled({ ...DEFAULT_SETTINGS, enableDuckDuckGo: false })).toBe(false);
  });

  it('promotes Abstract + walks nested topics, dedupes by limit', async () => {
    mockFetch([
      {
        match: (u) => u.includes('api.duckduckgo.com'),
        respond: () =>
          json({
            Heading: 'Cuba',
            Abstract: 'Republic of Cuba is an island country.',
            AbstractURL: 'https://en.wikipedia.org/wiki/Cuba',
            RelatedTopics: [
              { Text: 'Cuban Revolution - 1959', FirstURL: 'https://example.com/cr' },
              {
                Topics: [
                  { Text: 'Topic A', FirstURL: 'https://example.com/a' },
                  { Text: 'Topic B', FirstURL: 'https://example.com/b' },
                ],
              },
              { Text: 'invalid', FirstURL: 'ftp://nope.example/x' },
            ],
          }),
      },
    ]);

    const out = await searchDuckDuckGo('cuba', 3);
    expect(out.length).toBe(3);
    expect(out[0].title).toBe('Cuba');
    expect(out[0].domain).toBe('en.wikipedia.org');
    expect(out[0].source).toBe('duckduckgo');
    expect(out.map((r) => r.url)).toContain('https://example.com/cr');
  });

  it('returns [] on http error', async () => {
    mockFetch([{ match: () => true, respond: () => new Response('', { status: 500 }) }]);
    expect(await searchDuckDuckGo('q')).toEqual([]);
  });

  it('handles no AbstractURL gracefully', async () => {
    mockFetch([
      {
        match: () => true,
        respond: () =>
          json({
            RelatedTopics: [{ Text: 'Only', FirstURL: 'https://x.test/only' }],
          }),
      },
    ]);
    const out = await searchDuckDuckGo('q');
    expect(out.length).toBe(1);
    expect(out[0].domain).toBe('x.test');
  });
});
