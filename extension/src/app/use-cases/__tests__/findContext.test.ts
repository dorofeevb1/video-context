import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installChromeStub } from '../../../__tests__/test-utils';
import { DEFAULT_SETTINGS, type ContextResult } from '../../../lib/types';

const loadSettings = vi.fn();
const getCached = vi.fn();
const setCached = vi.fn();
const clearCached = vi.fn();
const recordContextHistory = vi.fn();
const fetchYouTubeTranscript = vi.fn();
const analyzeTranscript = vi.fn();
const runSearch = vi.fn();
const rankResults = vi.fn();

vi.mock('../../../lib/options', () => ({
  loadSettings: () => loadSettings(),
}));
vi.mock('../../../lib/cache', () => ({
  getCached: (...args: unknown[]) => getCached(...args),
  setCached: (...args: unknown[]) => setCached(...args),
  clearCached: (...args: unknown[]) => clearCached(...args),
}));
vi.mock('../../../lib/history', () => ({
  recordContextHistory: (...args: unknown[]) => recordContextHistory(...args),
}));
vi.mock('../../../lib/transcript', () => ({
  fetchYouTubeTranscript: (...args: unknown[]) => fetchYouTubeTranscript(...args),
  transcriptFromManual: (videoId: string, text: string) => ({
    videoId,
    text: text.trim(),
    language: 'manual',
    fromManual: true,
    via: 'manual',
  }),
}));
vi.mock('../../../lib/transcript/innertube', () => ({
  readVideoTitleInPage: () => 'mocked-title',
}));
vi.mock('../../../lib/analyze', () => ({
  analyzeTranscript: (...args: unknown[]) => analyzeTranscript(...args),
  relevanceAnchorsFromTitle: (t: string | undefined) => (t ? [t.toLowerCase()] : []),
}));
vi.mock('../../../infra/search', () => ({
  runSearch: (...args: unknown[]) => runSearch(...args),
}));
vi.mock('../../../lib/rank', () => ({
  rankResults: (...args: unknown[]) => rankResults(...args),
}));
vi.mock('../../../lib/job-state', () => ({
  jobSignal: () => undefined,
  setLastResult: vi.fn(),
  setProgress: vi.fn(),
}));

import { findContext } from '../findContext';

describe('findContext use case', () => {
  beforeEach(() => {
    installChromeStub();
    loadSettings.mockReset().mockResolvedValue(DEFAULT_SETTINGS);
    getCached.mockReset().mockResolvedValue(null);
    setCached.mockReset().mockResolvedValue(undefined);
    clearCached.mockReset().mockResolvedValue(undefined);
    recordContextHistory.mockReset().mockResolvedValue(undefined);
    fetchYouTubeTranscript
      .mockReset()
      .mockResolvedValue({ videoId: 'v', text: 'transcript body', language: 'en' });
    analyzeTranscript
      .mockReset()
      .mockResolvedValue({
        summary: 's',
        topics: ['t1', 't2'],
        searchQueries: ['q1'],
        usedLlm: false,
      });
    runSearch.mockReset().mockResolvedValue([
      {
        title: 'A',
        url: 'https://a.example/x',
        domain: 'a.example',
        source: 'web' as const,
      },
    ]);
    rankResults.mockReset().mockImplementation((items: unknown[]) => items);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('throws NOT_YOUTUBE for non-youtube urls', async () => {
    await expect(
      findContext({ tabId: 1, url: 'https://example.com/' }),
    ).rejects.toThrow('NOT_YOUTUBE');
  });

  it('returns cached result without running pipeline', async () => {
    const cached: ContextResult = {
      videoId: 'abc123',
      summary: 'cached',
      topics: [],
      sources: [],
    };
    getCached.mockResolvedValueOnce(cached);
    const out = await findContext({
      tabId: 1,
      url: 'https://www.youtube.com/watch?v=abc123',
    });
    expect(out.summary).toBe('cached');
    expect(fetchYouTubeTranscript).not.toHaveBeenCalled();
  });

  it('clears cache when skipCache is set, then runs pipeline', async () => {
    const out = await findContext({
      tabId: 1,
      url: 'https://www.youtube.com/watch?v=abc123',
      skipCache: true,
    });
    expect(clearCached).toHaveBeenCalledWith('abc123');
    expect(fetchYouTubeTranscript).toHaveBeenCalled();
    expect(out.videoId).toBe('abc123');
    expect(out.usedLlm).toBe(false);
    expect(setCached).toHaveBeenCalled();
  });

  it('uses manual transcript when manualText provided', async () => {
    const out = await findContext({
      tabId: 1,
      url: 'https://www.youtube.com/watch?v=abc123',
      manualText: '   pasted captions   ',
    });
    expect(fetchYouTubeTranscript).not.toHaveBeenCalled();
    expect(analyzeTranscript).toHaveBeenCalled();
    expect(out.videoId).toBe('abc123');
  });

  it('maps NO_CAPTIONS family errors', async () => {
    fetchYouTubeTranscript.mockRejectedValueOnce(new Error('NO_TRACK 7'));
    await expect(
      findContext({ tabId: 1, url: 'https://www.youtube.com/watch?v=abc123' }),
    ).rejects.toThrow('NO_CAPTIONS');
  });

  it('rethrows unexpected transcript errors', async () => {
    fetchYouTubeTranscript.mockRejectedValueOnce(new Error('TIMEOUT'));
    await expect(
      findContext({ tabId: 1, url: 'https://www.youtube.com/watch?v=abc123' }),
    ).rejects.toThrow('TIMEOUT');
  });

  it('falls back to topics when LLM yields no queries', async () => {
    analyzeTranscript.mockResolvedValueOnce({
      summary: 's',
      topics: ['only-topic-1', 'only-topic-2'],
      searchQueries: [],
      usedLlm: false,
    });
    const out = await findContext({
      tabId: 1,
      url: 'https://www.youtube.com/watch?v=abc123',
    });
    expect(out.topics).toContain('only-topic-1');
    const firstQueries = runSearch.mock.calls[0][0] as string[];
    expect(firstQueries.length).toBeGreaterThan(0);
  });
});
