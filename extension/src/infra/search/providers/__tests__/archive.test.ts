import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { archiveProvider, searchInternetArchive } from '../archive';
import { installChromeStub, json, mockFetch } from '../../../../__tests__/test-utils';
import { DEFAULT_SETTINGS } from '../../../../lib/types';

describe('archiveProvider', () => {
  beforeEach(() => installChromeStub());
  afterEach(() => vi.unstubAllGlobals());

  it('id and enabled flag mirror settings', () => {
    expect(archiveProvider.id).toBe('archive');
    expect(archiveProvider.enabled({ ...DEFAULT_SETTINGS, enableInternetArchive: true })).toBe(true);
    expect(archiveProvider.enabled({ ...DEFAULT_SETTINGS, enableInternetArchive: false })).toBe(false);
  });

  it('returns mapped SearchResult cards', async () => {
    mockFetch([
      {
        match: (u) => u.includes('archive.org/services/search/v1/scrape'),
        respond: () =>
          json({
            items: [
              { identifier: 'abc', title: 'Cuban Revolution', description: 'A documentary about Cuba.' },
              { identifier: 'def', title: 'Other' },
              { title: 'No id, skipped' },
            ],
          }),
      },
    ]);

    const out = await searchInternetArchive('cuba', 5);
    expect(out.length).toBe(2);
    expect(out[0].url).toBe('https://archive.org/details/abc');
    expect(out[0].domain).toBe('archive.org');
    expect(out[0].source).toBe('archive');
    expect(out[0].title).toBe('Cuban Revolution');
    expect(out[0].snippet?.length).toBeGreaterThan(0);
  });

  it('returns [] on non-ok response', async () => {
    mockFetch([
      { match: () => true, respond: () => new Response('boom', { status: 500 }) },
    ]);
    expect(await searchInternetArchive('q')).toEqual([]);
  });

  it('handles missing items field', async () => {
    mockFetch([{ match: () => true, respond: () => json({}) }]);
    expect(await searchInternetArchive('q')).toEqual([]);
  });
});
