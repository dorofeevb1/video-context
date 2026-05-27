import type { ExtensionSettings, SearchOptions, SearchResult } from '../lib/types';

/**
 * Single contract every concrete search source implements.
 *
 * Lives in `domain/` so `infra/` (and tests) can depend on it without pulling
 * in cross-provider state.
 */
export interface SearchProvider {
  /** Stable machine id, used by circuit breaker bookkeeping. */
  readonly id: string;
  /** Pure check — looks at user settings only, never makes IO. */
  enabled(settings: ExtensionSettings): boolean;
  /** Run the actual remote search. Should respect `signal.aborted`. */
  search(
    query: string,
    opts: SearchOptions,
    settings: ExtensionSettings,
    signal?: AbortSignal,
  ): Promise<SearchResult[]>;
}
