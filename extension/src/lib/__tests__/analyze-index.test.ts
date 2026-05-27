import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installChromeStub, json, mockFetch } from '../../__tests__/test-utils';
import { analyzeTranscript } from '../analyze';

const TEXT = 'Первая мировая война началась в 1914 году. Версальский договор 1919.';

describe('analyzeTranscript', () => {
  beforeEach(() => installChromeStub());
  afterEach(() => vi.unstubAllGlobals());

  it('falls back to heuristic when no API key', async () => {
    const out = await analyzeTranscript(TEXT);
    expect(out.usedLlm).toBe(false);
    expect(out.topics.length).toBeGreaterThan(0);
  });

  it('uses LLM result when openai returns valid JSON', async () => {
    mockFetch([
      {
        match: (u) => u.includes('api.openai.com/v1/chat/completions'),
        respond: () =>
          json({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    summary: 'short summary text long enough',
                    topics: ['topic one', 'topic two', 'topic three'],
                    searchQueries: ['query alpha', 'query beta'],
                  }),
                },
              },
            ],
          }),
      },
    ]);
    const out = await analyzeTranscript(TEXT, {
      openaiApiKey: 'sk-x',
      openaiModel: 'gpt-4o-mini',
    });
    expect(out.usedLlm).toBe(true);
    expect(out.topics).toContain('topic one');
  });

  it('falls back to heuristic when LLM call fails', async () => {
    mockFetch([
      { match: () => true, respond: () => new Response('boom', { status: 500 }) },
    ]);
    const out = await analyzeTranscript(TEXT, {
      openaiApiKey: 'sk-x',
      openaiModel: 'gpt-4o-mini',
    });
    expect(out.usedLlm).toBe(false);
  });

  it('falls back to heuristic when LLM call throws', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new Error('network down');
    }));
    const out = await analyzeTranscript(TEXT, {
      openaiApiKey: 'sk-x',
      openaiModel: 'gpt-4o-mini',
    });
    expect(out.usedLlm).toBe(false);
    expect(out.topics.length).toBeGreaterThan(0);
  });
});
