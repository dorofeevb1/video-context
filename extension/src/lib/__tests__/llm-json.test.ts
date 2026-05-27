import { describe, expect, it } from 'vitest';
import { chatCompletionsUrl, normalizeOpenAiBase, parseLlmAnalyzeJson } from '../analyze/llm-json';

describe('parseLlmAnalyzeJson', () => {
  it('parses valid JSON object', () => {
    const r = parseLlmAnalyzeJson(
      '{"summary":"A b d.","topics":["alfa","beta","gamma","delta"],"searchQueries":["one query","two query stuff"]}',
    );
    expect(r).not.toBeNull();
    expect(r!.summary).toContain('b d');
    expect(r!.topics.length).toBeGreaterThanOrEqual(4);
    expect(r!.searchQueries.length).toBeGreaterThanOrEqual(2);
  });

  it('strips fenced markdown blocks', () => {
    const r = parseLlmAnalyzeJson(
      '```json\n{"summary":"S","topics":["aa","bb","cc","ddd"],"searchQueries":["q1 here","q2 there"]}\n```',
    );
    expect(r).not.toBeNull();
    expect(r!.summary).toBe('S');
  });

  it('returns null for invalid JSON', () => {
    expect(parseLlmAnalyzeJson('{broken')).toBeNull();
  });
});

describe('normalizeOpenAiBase', () => {
  it('defaults to OpenAI api v1', () => {
    expect(normalizeOpenAiBase(undefined)).toBe('https://api.openai.com/v1');
    expect(normalizeOpenAiBase('')).toBe('https://api.openai.com/v1');
  });

  it('trim trailing slashes', () => {
    expect(normalizeOpenAiBase('https://x.com/api/v1///')).toBe('https://x.com/api/v1');
  });

  it('chatCompletionsUrl', () => {
    expect(chatCompletionsUrl('https://localhost:11434/v1')).toContain('/chat/completions');
  });
});
