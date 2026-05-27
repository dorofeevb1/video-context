import type { AnalyzeResult } from '../types';

export function normalizeOpenAiBase(raw: string | undefined): string {
  let b = (raw ?? '').trim();
  if (!b) return 'https://api.openai.com/v1';
  return b.replace(/\/+$/, '');
}

const OPENAI_CHAT_PATH = '/chat/completions';

export function chatCompletionsUrl(base: string): string {
  return `${normalizeOpenAiBase(base)}${OPENAI_CHAT_PATH}`;
}

export function parseLlmAnalyzeJson(raw: string): AnalyzeResult | null {
  let s = raw.trim();
  if (!s) return null;
  if (s.startsWith('```')) {
    s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(s);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object') return null;
  const o = parsed as Record<string, unknown>;
  const summary = typeof o.summary === 'string' ? o.summary.trim() : '';
  const topicsRaw = Array.isArray(o.topics) ? o.topics : [];
  const queriesRaw = Array.isArray(o.searchQueries) ? o.searchQueries : [];

  const topics = topicsRaw
    .filter((x): x is string => typeof x === 'string')
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 16);

  const searchQueries = queriesRaw
    .filter((x): x is string => typeof x === 'string')
    .map((t) => t.trim())
    .filter((q) => q.length >= 4)
    .slice(0, 8);

  if (!summary || topics.length === 0) return null;
  if (searchQueries.length === 0) {
    for (const t of topics) {
      if (t.length >= 6) searchQueries.push(t);
      if (searchQueries.length >= 4) break;
    }
  }
  if (searchQueries.length === 0) return null;

  return {
    summary: summary.slice(0, 800),
    topics,
    searchQueries: searchQueries.slice(0, 6),
  };
}
