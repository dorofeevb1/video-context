import { describe, expect, it } from 'vitest';
import { mergeHistoryEntry, type HistoryVideoEntry } from '../history';

describe('mergeHistoryEntry', () => {
  it('prepends new and removes duplicate videoId', () => {
    const prev: HistoryVideoEntry[] = [
      { videoId: 'aaa', videoTitle: 'A', at: 1 },
      { videoId: 'bbb', at: 2 },
    ];
    const next = mergeHistoryEntry(prev, { videoId: 'bbb', videoTitle: 'B2', at: 99 }, 10);
    expect(next[0].videoId).toBe('bbb');
    expect(next[0].videoTitle).toBe('B2');
    expect(next.filter((x) => x.videoId === 'bbb').length).toBe(1);
    expect(next.find((x) => x.videoId === 'aaa')).toBeTruthy();
  });

  it('caps at max length', () => {
    let list: HistoryVideoEntry[] = [];
    for (let i = 0; i < 25; i++) {
      list = mergeHistoryEntry(list, { videoId: `v${i}`, at: i }, 5);
    }
    expect(list.length).toBe(5);
    expect(list[0].videoId).toBe('v24');
  });
});
