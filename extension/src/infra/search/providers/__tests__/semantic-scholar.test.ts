import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { searchSemanticScholar, semanticScholarProvider } from '../semantic-scholar';
import { installChromeStub, json, mockFetch } from '../../../../__tests__/test-utils';
import { DEFAULT_SETTINGS } from '../../../../lib/types';

describe('semanticScholarProvider', () => {
  beforeEach(() => installChromeStub());
  afterEach(() => vi.unstubAllGlobals());

  it('id + enabled', () => {
    expect(semanticScholarProvider.id).toBe('semantic-scholar');
    expect(semanticScholarProvider.enabled(DEFAULT_SETTINGS)).toBe(true);
    expect(
      semanticScholarProvider.enabled({ ...DEFAULT_SETTINGS, enableSemanticScholar: false }),
    ).toBe(false);
  });

  it('filters non-http and maps results', async () => {
    mockFetch([
      {
        match: (u) => u.includes('semanticscholar.org/graph/v1/paper/search'),
        respond: () =>
          json({
            data: [
              { title: 'Paper A', url: 'https://semanticscholar.org/a', abstract: 'abs a', year: 2021 },
              { title: 'Paper B', url: 'data:text/plain,broken' },
            ],
          }),
      },
    ]);
    const out = await searchSemanticScholar('q', 5);
    expect(out.length).toBe(1);
    expect(out[0].source).toBe('scholar');
    expect(out[0].publishedAt).toBe('2021');
  });

  it('returns [] on http error', async () => {
    mockFetch([{ match: () => true, respond: () => new Response('', { status: 503 }) }]);
    expect(await searchSemanticScholar('q')).toEqual([]);
  });
});
