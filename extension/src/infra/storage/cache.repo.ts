import type { CachedContext, ContextResult } from '../../lib/types';

const TTL_MS = 24 * 60 * 60 * 1000;
/**
 * Bump PREFIX whenever cached shape semantics change.
 *
 *   v8 → v9: layered architecture (infra/), circuit breaker, abort-aware
 *            providers. Provider IDs and result wrapping unchanged, but the
 *            new code path means old cache hits could carry stale fields.
 *   v9 → v10: topic-extraction overhaul (YouTube chapters as primary source,
 *             RU/EN stemmer, multi-word NER, oblique-suffix filter). Cached
 *             topics from v9 would still render the old shape.
 */
const PREFIX = 'context:v15:';

/**
 * Build the storage key for a given video.
 *
 * @param videoId - YouTube video ID (the `v` query parameter).
 * @returns The fully prefixed key, e.g. `context:v9:dQw4w9WgXcQ`.
 */
export function cacheKey(videoId: string): string {
  return `${PREFIX}${videoId}`;
}

/**
 * Read a cached `ContextResult` for a video.
 *
 * Entries older than 24 hours are removed and treated as missing.
 *
 * @param videoId - YouTube video ID.
 * @returns The cached result with `fromCache: true`, or `null` if absent or
 *   expired.
 */
export async function getCached(videoId: string): Promise<ContextResult | null> {
  const key = cacheKey(videoId);
  const stored = await chrome.storage.local.get(key);
  const entry = stored[key] as CachedContext | undefined;
  if (!entry?.result) return null;
  if (Date.now() - entry.createdAt > TTL_MS) {
    await chrome.storage.local.remove(key);
    return null;
  }
  return { ...entry.result, fromCache: true };
}

/**
 * Persist a `ContextResult` to local storage with a 24h TTL.
 *
 * @param videoId - YouTube video ID.
 * @param result - The pipeline output to cache.
 * @param transcriptLang - BCP-47 language code of the transcript, when known.
 */
export async function setCached(
  videoId: string,
  result: ContextResult,
  transcriptLang?: string,
): Promise<void> {
  const entry: CachedContext = {
    result: { ...result, fromCache: false },
    createdAt: Date.now(),
    transcriptLang,
  };
  await chrome.storage.local.set({ [cacheKey(videoId)]: entry });
}

/**
 * Remove the cached entry for a video, if any.
 *
 * @param videoId - YouTube video ID.
 */
export async function clearCached(videoId: string): Promise<void> {
  await chrome.storage.local.remove(cacheKey(videoId));
}
