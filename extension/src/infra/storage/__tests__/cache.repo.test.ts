import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cacheKey, clearCached, getCached, setCached } from '../cache.repo';
import { installChromeStub } from '../../../__tests__/test-utils';
import type { ContextResult } from '../../../lib/types';

const result: ContextResult = {
  videoId: 'abc',
  summary: 's',
  topics: ['t'],
  sources: [],
};

describe('cache.repo', () => {
  beforeEach(() => installChromeStub());
  afterEach(() => vi.useRealTimers());

  it('cacheKey uses v15 prefix', () => {
    expect(cacheKey('abc')).toBe('context:v15:abc');
  });

  it('roundtrips a value', async () => {
    await setCached('abc', result);
    const out = await getCached('abc');
    expect(out?.videoId).toBe('abc');
    expect(out?.fromCache).toBe(true);
  });

  it('returns null on miss', async () => {
    expect(await getCached('missing')).toBeNull();
  });

  it('expires after TTL', async () => {
    vi.useFakeTimers();
    const t0 = new Date(2026, 0, 1).getTime();
    vi.setSystemTime(t0);

    await setCached('abc', result);

    vi.setSystemTime(t0 + 25 * 60 * 60 * 1000);
    const out = await getCached('abc');
    expect(out).toBeNull();
  });

  it('clearCached removes the entry', async () => {
    await setCached('abc', result);
    await clearCached('abc');
    expect(await getCached('abc')).toBeNull();
  });
});
