/**
 * `findContext` — orchestrates: cache → transcript → analyse → search → rank.
 *
 * Extracted from the service worker so it can be unit-tested and cancelled.
 * The single `AbortController` instance lives in `lib/job-state.ts` (one job at
 * a time), and every async edge in this pipeline checks `signal.aborted`
 * before kicking off the next stage. The `CANCEL` message handler in the SW
 * calls `cancelJob()`, which trips the same signal.
 */

import { analyzeTranscript, relevanceAnchorsFromTitle } from '../../lib/analyze';
import { clearCached, getCached, setCached } from '../../lib/cache';
import { recordContextHistory } from '../../lib/history';
import { t } from '../../lib/i18n';
import {
  jobSignal,
  setLastResult,
  setProgress,
} from '../../lib/job-state';
import { loadSettings } from '../../lib/options';
import { parseYouTubeVideoId } from '../../lib/platform/youtube';
import { rankResults } from '../../lib/rank';
import { runSearch } from '../../infra/search';
import {
  fetchYouTubeTranscript,
  transcriptFromManual,
} from '../../lib/transcript';
import { fetchYouTubeChaptersFromTab } from '../../lib/transcript/page-captions';
import { readVideoTitleInPage } from '../../lib/transcript/innertube';
import type { ContextResult } from '../../lib/types';

/**
 * Input for the `findContext` use case.
 *
 * @property tabId - Chrome tab ID holding the YouTube watch page.
 * @property url - Full URL of the watched video.
 * @property manualText - User-supplied transcript text. When present, the
 *   captions fetch is skipped.
 * @property skipCache - When `true`, the cached result for `videoId` is
 *   cleared and the pipeline runs from scratch.
 */
export type FindContextInput = {
  tabId: number;
  url: string;
  manualText?: string;
  skipCache?: boolean;
};

async function getVideoTitle(tabId: number, expectedVideoId?: string): Promise<string | undefined> {
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId },
      world: 'MAIN',
      func: readVideoTitleInPage,
      args: [expectedVideoId ?? null],
    });
    return (result?.result as string | null) ?? undefined;
  } catch {
    return undefined;
  }
}

function ensureNotAborted(signal: AbortSignal | undefined): void {
  if (signal?.aborted) throw new Error('CANCELLED');
}

/**
 * Run the full context pipeline for a YouTube video.
 *
 * Pipeline: cache check → transcript fetch (or manual text) → analyse →
 * provider fan-out → rank → persist to cache + history.
 *
 * @param payload - Tab, URL, and optional manual text.
 * @returns The final `ContextResult` with summary, topics, and ranked sources.
 * @throws `NOT_YOUTUBE` when `url` is not a YouTube watch URL.
 * @throws `NO_CAPTIONS` when neither captions nor manual text are available.
 * @throws `CANCELLED` when `cancelJob()` trips the shared abort signal.
 */
export async function findContext(payload: FindContextInput): Promise<ContextResult> {
  const settings = await loadSettings();
  const videoId = parseYouTubeVideoId(payload.url);
  if (!videoId) throw new Error('NOT_YOUTUBE');

  if (!payload.skipCache) {
    const cached = await getCached(videoId);
    if (cached) {
      void recordContextHistory(cached);
      setLastResult(cached);
      setProgress({ phase: 'done' });
      return cached;
    }
  } else {
    await clearCached(videoId);
  }

  const signal = jobSignal();
  let transcriptText: string;
  let transcriptLang: string | undefined;

  if (payload.manualText?.trim()) {
    setProgress({ phase: 'analyze', message: t('phaseAnalyzeManual') });
    const tr = transcriptFromManual(videoId, payload.manualText);
    transcriptText = tr.text;
    transcriptLang = tr.language;
  } else {
    setProgress({ phase: 'transcript', message: t('phaseTranscript') });
    try {
      const tr = await fetchYouTubeTranscript(
        videoId,
        payload.tabId,
        settings.searchLang,
        settings.transcriptCharLimit,
        (phase) => {
          if (phase === 'panel') {
            setProgress({ phase: 'transcript', message: t('phaseTranscriptPanel') });
          }
        },
      );
      transcriptText = tr.text;
      transcriptLang = tr.language;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (
        msg.includes('NO_CAPTIONS') ||
        msg.includes('NO_TRACK') ||
        msg.includes('PAGE_CAPTIONS_EMPTY')
      ) {
        throw new Error('NO_CAPTIONS');
      }
      throw e;
    }
  }

  ensureNotAborted(signal);

  const videoTitle = await getVideoTitle(payload.tabId, videoId);

  const analyzeMsg = settings.openaiApiKey?.trim()
    ? t('phaseAnalyzeAi')
    : t('phaseAnalyze');
  if (!payload.manualText?.trim()) {
    setProgress({ phase: 'analyze', message: analyzeMsg });
  }
  const analysis = await analyzeTranscript(transcriptText, {
    openaiApiKey: settings.openaiApiKey,
    openaiBaseUrl: settings.openaiBaseUrl,
    openaiModel: settings.openaiModel,
    videoTitle,
    signal,
  });

  ensureNotAborted(signal);

  /** YouTube chapters — самые качественные темы, потому что их написал автор.
   *  Берём только если ролик действительно с YouTube (есть tabId, не manual). */
  let chapterTopics: string[] = [];
  if (!payload.manualText?.trim() && payload.tabId) {
    try {
      const chapters = await fetchYouTubeChaptersFromTab(payload.tabId, videoId);
      chapterTopics = chapters
        .map((c) => c.title.trim())
        .filter((t) => t.length >= 3 && t.length <= 90);
    } catch {
      /* no chapters — heuristic topics only */
    }
  }

  /** Объединяем главы (приоритет) и эвристические темы, dedupe по нижнему регистру. */
  const seenTopic = new Set<string>();
  const mergedTopics: string[] = [];
  for (const t of [...chapterTopics, ...analysis.topics]) {
    const k = t.toLowerCase().trim();
    if (!k || seenTopic.has(k)) continue;
    seenTopic.add(k);
    mergedTopics.push(t);
  }

  setProgress({ phase: 'search', message: t('phaseSearch') });

  /** Контекстный якорь из заголовка ролика: 2 самых длинных слова, к коротким
   *  query'ям он приставляется чтобы "Северная Америка" стало
   *  "Лунная Гонка Северная Америка" и не ловило случайные статьи. */
  const titleAnchor = (videoTitle ?? '')
    .replace(/\s*[-|•–—]\s*YouTube\s*$/i, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 4 && !/^\d+$/.test(w))
    .sort((a, b) => b.length - a.length)
    .slice(0, 2)
    .join(' ');

  /** К single-word query (≥4 букв) приставляем titleAnchor — это спасает от того,
   *  что одиночное "Америка" / "Луна" / "Космос" ловит случайный мусор. Multi-word
   *  query (например, "Северная Америка", "Юрий Гагарин") оставляем как есть:
   *  обогащённый запрос "Лунная Гонка Юрий Гагарин" слишком узок для OpenAlex/DDG
   *  и возвращает пусто, что хуже чем raw "Юрий Гагарин". */
  const enrichQuery = (q: string): string => {
    if (!titleAnchor) return q;
    const trimmed = q.trim();
    const wordCount = trimmed.split(/\s+/).length;
    if (wordCount !== 1 || trimmed.length < 4) return trimmed;
    if (titleAnchor.toLowerCase().includes(trimmed.toLowerCase())) return trimmed;
    if (trimmed.toLowerCase().includes(titleAnchor.toLowerCase())) return trimmed;
    return `${titleAnchor} ${trimmed}`;
  };

  const rawQueries =
    chapterTopics.length > 0
      ? [...chapterTopics.slice(0, 6), ...analysis.searchQueries.slice(0, 2)]
      : analysis.searchQueries.length > 0
        ? analysis.searchQueries
        : analysis.topics.slice(0, 3);
  const queries = rawQueries.map(enrichQuery);
  const anchorTerms = [
    videoTitle ?? '',
    ...mergedTopics,
    ...analysis.searchQueries,
  ].filter(Boolean);
  const raw = await runSearch(queries, settings, signal, anchorTerms);

  ensureNotAborted(signal);

  const titleAnchors = relevanceAnchorsFromTitle(videoTitle);
  const titleSplit = (videoTitle ?? '')
    .split(/[^\p{L}\p{N}]+/u)
    .map((s) => s.toLowerCase())
    .filter((s) => s.length >= 4);
  const relevanceTerms = [
    ...titleAnchors,
    ...titleSplit,
    ...mergedTopics.map((tt) => tt.toLowerCase()),
  ];
  const seenRel = new Set<string>();
  const relevanceTermsDeduped = relevanceTerms.filter((tt) => {
    const k = tt.trim().toLowerCase();
    if (k.length < 4 || seenRel.has(k)) return false;
    seenRel.add(k);
    return true;
  });
  const sources = rankResults(raw, {
    whitelist: settings.domainWhitelist,
    blacklist: settings.domainBlacklist,
    encyclopediaOnly: settings.encyclopediaOnly,
    relevanceTerms: relevanceTermsDeduped,
    titleAnchors,
    max: settings.maxSources ?? 30,
    minWithContent: 5,
  });

  const result: ContextResult = {
    videoId,
    videoTitle,
    summary: analysis.summary,
    topics: mergedTopics,
    sources,
    transcriptLang,
    usedLlm: analysis.usedLlm,
  };

  await setCached(videoId, result, transcriptLang);
  setLastResult(result);
  void recordContextHistory(result);
  setProgress({ phase: 'done' });
  return result;
}
