/**
 * Tiny in-memory circuit breaker keyed by `providerId`.
 *
 * Contract:
 *   - 3 consecutive failures → breaker opens for 60s.
 *   - While open, `withBreaker` short-circuits and resolves with the result of
 *     `fallback()` (default: `[]`). It never throws.
 *   - First success resets the failure counter and closes the breaker.
 *
 * The state is process-local, which is fine: the background SW persists for
 * the lifetime of a job and a fresh boot is the right time to retry providers.
 */

import { logger } from '../../shared/logger';

const FAIL_LIMIT = 3;
const COOLDOWN_MS = 60_000;

interface BreakerState {
  consecutiveFailures: number;
  openedAt: number | null;
}

const state = new Map<string, BreakerState>();

function get(id: string): BreakerState {
  let s = state.get(id);
  if (!s) {
    s = { consecutiveFailures: 0, openedAt: null };
    state.set(id, s);
  }
  return s;
}

function isOpen(s: BreakerState, now: number): boolean {
  if (s.openedAt === null) return false;
  if (now - s.openedAt >= COOLDOWN_MS) {
    // Half-open: let the next call try.
    s.openedAt = null;
    s.consecutiveFailures = 0;
    return false;
  }
  return true;
}

/**
 * Run `fn` under a per-provider circuit breaker.
 *
 * If the breaker is open, returns `fallback()` without invoking `fn`. On
 * provider failure, the counter increments; at the failure limit the breaker
 * opens for `COOLDOWN_MS`. Any success resets the counter.
 *
 * @param providerId - Stable identifier used as the breaker key.
 * @param fn - Provider call to execute.
 * @param fallback - Value to return when the breaker is open or `fn` rejects.
 *   Defaults to an empty array cast to `T`.
 * @returns The result of `fn`, or `fallback()` on failure / open breaker.
 */
export async function withBreaker<T>(
  providerId: string,
  fn: () => Promise<T>,
  fallback: () => T = () => [] as unknown as T,
): Promise<T> {
  const s = get(providerId);
  if (isOpen(s, Date.now())) {
    logger.info(`breaker open for ${providerId}, skipping`);
    return fallback();
  }
  try {
    const result = await fn();
    s.consecutiveFailures = 0;
    s.openedAt = null;
    return result;
  } catch (e) {
    s.consecutiveFailures += 1;
    if (s.consecutiveFailures >= FAIL_LIMIT) {
      s.openedAt = Date.now();
      logger.warn(`breaker opened for ${providerId} after ${FAIL_LIMIT} failures`);
    } else {
      logger.warn(`provider ${providerId} failed (${s.consecutiveFailures}/${FAIL_LIMIT})`, e);
    }
    return fallback();
  }
}

/** Test-only helper. */
export function __resetBreakers(): void {
  state.clear();
}
