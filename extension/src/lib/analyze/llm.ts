import type { AnalyzeResult } from '../types';
import { chatCompletionsUrl, normalizeOpenAiBase, parseLlmAnalyzeJson } from './llm-json';

const TRANSCRIPT_MAX = 10000;

async function ensureOriginPermission(endpoint: URL): Promise<void> {
  if (endpoint.protocol !== 'http:' && endpoint.protocol !== 'https:') return;
  const host = endpoint.hostname.toLowerCase();
  if (host === 'api.openai.com') return;

  const pattern = `${endpoint.protocol}//${endpoint.host}/*`;
  try {
    const ok = await chrome.permissions.contains({ origins: [pattern] });
    if (ok) return;
    await chrome.permissions.request({ origins: [pattern] });
  } catch {
    /* fetch упадёт — эвристика */
  }
}

export async function analyzeWithOpenAiCompatible(
  transcriptText: string,
  opts: {
    apiKey: string;
    baseUrl?: string;
    model: string;
    videoTitle?: string;
    signal?: AbortSignal;
  },
): Promise<AnalyzeResult | null> {
  const baseNorm = normalizeOpenAiBase(opts.baseUrl);
  const endpoint = new URL(chatCompletionsUrl(baseNorm));

  await ensureOriginPermission(endpoint);

  const body = transcriptText.slice(0, TRANSCRIPT_MAX);
  const titleLine = opts.videoTitle ? `\nЗаголовок ролика: ${opts.videoTitle}` : '';

  const res = await fetch(endpoint.toString(), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${opts.apiKey}`,
    },
    body: JSON.stringify({
      model: opts.model,
      temperature: 0.25,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'Ты помощник для обзора YouTube. Ответь строго JSON-объектом без markdown. Поля: "summary" (кратко, 2–6 предложений), "topics" (массив 5–12 коротких тем/сущностей на языке субтитров), "searchQueries" (4–8 поисковых запросов для энциклопедий и статей — конкретные, без общих слов). Без ключей commentary.',
        },
        {
          role: 'user',
          content: `${titleLine}\n\nТранскрипт:\n${body}`,
        },
      ],
    }),
    signal: opts.signal,
  });

  if (!res.ok) return null;

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const raw = data.choices?.[0]?.message?.content;
  if (typeof raw !== 'string') return null;
  const parsed = parseLlmAnalyzeJson(raw);
  if (!parsed) return null;
  return { ...parsed, usedLlm: true };
}
