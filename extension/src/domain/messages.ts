/**
 * Wire-level messaging contract between popup ↔ background service worker.
 *
 * Every popup request matches one `Request` variant; every reply matches
 * `Response<T>`. No anonymous shapes cross the boundary. See
 * `docs/ARCHITECTURE.md` §3.
 */

import type { ContextResult, JobProgress } from './entities';
import type { ErrorCode } from '../shared/errors';

export type Request =
  | { type: 'FIND_CONTEXT'; videoId: string; tabId: number; force?: boolean }
  | { type: 'GET_PROGRESS'; videoId: string }
  | { type: 'GET_HISTORY' }
  | { type: 'GET_CACHED'; videoId: string }
  | { type: 'CANCEL'; videoId: string };

export type Response<T> =
  | { ok: true; data: T }
  | { ok: false; error: { code: ErrorCode; message: string; cause?: string } };

export interface FindContextData {
  result: ContextResult;
}

export interface GetProgressData {
  progress: JobProgress;
  result: ContextResult | null;
}

export interface GetHistoryData {
  entries: ContextResult[];
}

export interface GetCachedData {
  result: ContextResult | null;
}

export interface CancelData {
  cancelled: boolean;
}

export type { ErrorCode };
