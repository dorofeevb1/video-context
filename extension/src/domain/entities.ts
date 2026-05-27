/**
 * Domain entities used across `app/`, `infra/`, and `ui/`.
 *
 * Re-exports the canonical types from `lib/types.ts` and adds a few aliases
 * (`SourceCard`, `Query`, `Settings`) that match the names used in
 * `docs/ARCHITECTURE.md`. No new shapes — single source of truth stays in
 * `lib/types.ts` until that file is folded in here.
 */

export type {
  AnalyzeResult,
  CachedContext,
  CaptionTrack,
  ContextResult,
  ExtensionSettings,
  JobPhase,
  JobProgress,
  SearchLang,
  SearchOptions,
  SearchResult,
  SourceKind,
  TranscriptResult,
  TranscriptVia,
  UiLang,
} from '../lib/types';
export { DEFAULT_SETTINGS, SOURCE_LABELS } from '../lib/types';

import type { ExtensionSettings, SearchOptions, SearchResult } from '../lib/types';

/** Architecture-doc alias — one source result card surfaced to the popup. */
export type SourceCard = SearchResult;

/** Architecture-doc alias — a user/agent-issued search request. */
export interface Query {
  text: string;
  opts: SearchOptions;
}

/** Architecture-doc alias — persisted user preferences. */
export type Settings = ExtensionSettings;
