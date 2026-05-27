import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetBreakers, withBreaker } from '../breaker';

describe('withBreaker', () => {
  beforeEach(() => __resetBreakers());
  afterEach(() => vi.useRealTimers());

  it('passes through a successful result', async () => {
    const out = await withBreaker('a', async () => [1, 2, 3]);
    expect(out).toEqual([1, 2, 3]);
  });

  it('returns fallback after a single failure (still closed)', async () => {
    const out = await withBreaker('b', async () => {
      throw new Error('boom');
    });
    expect(out).toEqual([]);
  });

  it('uses custom fallback', async () => {
    const out = await withBreaker(
      'c',
      async () => {
        throw new Error('boom');
      },
      () => 'fallback',
    );
    expect(out).toBe('fallback');
  });

  it('opens the breaker after 3 consecutive failures and short-circuits', async () => {
    let calls = 0;
    const fn = async () => {
      calls++;
      throw new Error('boom');
    };
    for (let i = 0; i < 3; i++) {
      await withBreaker('d', fn);
    }
    expect(calls).toBe(3);
    // 4th call should be short-circuited.
    await withBreaker('d', fn);
    expect(calls).toBe(3);
  });

  it('resets counter on success', async () => {
    let calls = 0;
    await withBreaker('e', async () => {
      calls++;
      throw new Error('x');
    });
    await withBreaker('e', async () => {
      calls++;
      throw new Error('x');
    });
    const ok = await withBreaker('e', async () => {
      calls++;
      return 'ok';
    });
    expect(ok).toBe('ok');
    // After success, even three failures should re-open from a fresh count.
    for (let i = 0; i < 2; i++) {
      await withBreaker('e', async () => {
        calls++;
        throw new Error('x');
      });
    }
    let postCalls = 0;
    await withBreaker('e', async () => {
      postCalls++;
      throw new Error('x');
    });
    expect(postCalls).toBe(1); // still closed (only 3 failures since last success)
  });

  it('half-opens after cooldown elapses', async () => {
    vi.useFakeTimers();
    const t0 = new Date(2026, 0, 1, 12, 0, 0).getTime();
    vi.setSystemTime(t0);

    for (let i = 0; i < 3; i++) {
      await withBreaker('f', async () => {
        throw new Error('boom');
      });
    }
    let calls = 0;
    await withBreaker('f', async () => {
      calls++;
      return 'ok';
    });
    expect(calls).toBe(0); // open, short-circuited

    vi.setSystemTime(t0 + 61_000);
    const out = await withBreaker('f', async () => {
      calls++;
      return 'ok';
    });
    expect(out).toBe('ok');
    expect(calls).toBe(1);
  });
});
