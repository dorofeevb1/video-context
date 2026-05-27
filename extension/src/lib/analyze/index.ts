import { logger } from '../../shared/logger';
import type { AnalyzeResult } from '../types';
import { analyzeWithOpenAiCompatible } from './llm';
import { analyzeHeuristic } from './heuristic';

export async function analyzeTranscript(
  text: string,
  opts?: {
    openaiBaseUrl?: string;
    openaiApiKey?: string;
    openaiModel?: string;
    videoTitle?: string;
    signal?: AbortSignal;
  },
): Promise<AnalyzeResult> {
  const h = analyzeHeuristic(text, opts?.videoTitle);
  const key = opts?.openaiApiKey?.trim();
  if (!key) return { ...h, usedLlm: false };

  try {
    const llm = await analyzeWithOpenAiCompatible(text, {
      apiKey: key,
      baseUrl: opts?.openaiBaseUrl,
      model: opts?.openaiModel?.trim() || 'gpt-4o-mini',
      videoTitle: opts?.videoTitle,
      signal: opts?.signal,
    });
    if (llm) return llm as AnalyzeResult;
    logger.warn('LLM analyze unavailable, using heuristic');
  } catch (e) {
    logger.warn('LLM analyze failed:', e);
  }
  return { ...h, usedLlm: false };
}

export {
  extractKeywords,
  buildSearchQueries,
  buildTopics,
  analyzeHeuristic,
  relevanceAnchorsFromTitle,
} from './heuristic';
