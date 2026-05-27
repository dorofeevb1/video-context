import type { ContextResult } from './types';

const STORAGE_KEY = 'recentContextVideos';
export const HISTORY_MAX = 20;

/** Запись в списке «недавние», без полного ContextResult — данные берут из кэша по videoId. */
export interface HistoryVideoEntry {
  videoId: string;
  /** Заголовок на момент последнего успешного запроса */
  videoTitle?: string;
  /** Unix ms */
  at: number;
}

/** Для юнит-тестов: вставить сверху, уникальный videoId. */
export function mergeHistoryEntry(
  list: HistoryVideoEntry[],
  entry: HistoryVideoEntry,
  max = HISTORY_MAX,
): HistoryVideoEntry[] {
  const without = list.filter((x) => x.videoId !== entry.videoId);
  return [entry, ...without].slice(0, max);
}

export async function recordContextHistory(result: ContextResult): Promise<void> {
  const entry: HistoryVideoEntry = {
    videoId: result.videoId,
    videoTitle: result.videoTitle,
    at: Date.now(),
  };
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const prev = Array.isArray(stored[STORAGE_KEY])
    ? (stored[STORAGE_KEY] as HistoryVideoEntry[])
    : [];
  const next = mergeHistoryEntry(prev, entry);
  await chrome.storage.local.set({ [STORAGE_KEY]: next });
}

export async function getContextHistory(): Promise<HistoryVideoEntry[]> {
  const stored = await chrome.storage.local.get(STORAGE_KEY);
  const list = stored[STORAGE_KEY];
  if (!Array.isArray(list)) return [];
  return list as HistoryVideoEntry[];
}

/** Wipes the recent-videos list AND every cached ContextResult — user-initiated reset. */
export async function clearContextHistory(): Promise<void> {
  const all = await chrome.storage.local.get(null);
  const cacheKeys = Object.keys(all ?? {}).filter((k) => k.startsWith('context:'));
  await chrome.storage.local.remove([STORAGE_KEY, ...cacheKeys]);
}
