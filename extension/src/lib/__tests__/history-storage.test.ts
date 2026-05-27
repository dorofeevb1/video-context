import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installChromeStub } from '../../__tests__/test-utils';
import { getContextHistory, recordContextHistory } from '../history';

describe('history storage roundtrip', () => {
  beforeEach(() => installChromeStub());
  afterEach(() => vi.unstubAllGlobals());

  it('records then reads back, latest first', async () => {
    await recordContextHistory({
      videoId: 'aaa',
      videoTitle: 'Title A',
      summary: 's',
      topics: [],
      sources: [],
    });
    await recordContextHistory({
      videoId: 'bbb',
      videoTitle: 'Title B',
      summary: 's',
      topics: [],
      sources: [],
    });
    const list = await getContextHistory();
    expect(list[0].videoId).toBe('bbb');
    expect(list[1].videoId).toBe('aaa');
  });

  it('getContextHistory returns [] when missing', async () => {
    expect(await getContextHistory()).toEqual([]);
  });
});
