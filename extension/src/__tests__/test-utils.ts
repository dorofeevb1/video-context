/**
 * Shared test helpers for video-context-extension.
 *
 * Use `installChromeStub()` from a `beforeEach` to wipe and re-install a
 * deterministic `globalThis.chrome` (storage, i18n, scripting). Use
 * `mockFetch()` to register a response-by-url-pattern matcher.
 */
import { vi } from 'vitest';

interface FakeStorage {
  data: Record<string, unknown>;
}

export function makeStorageArea(): FakeStorage & {
  get: (key?: string | string[] | null) => Promise<Record<string, unknown>>;
  set: (items: Record<string, unknown>) => Promise<void>;
  remove: (key: string | string[]) => Promise<void>;
  clear: () => Promise<void>;
} {
  const store: FakeStorage = { data: {} };
  return {
    ...store,
    async get(key?: string | string[] | null) {
      if (!key) return { ...store.data };
      const keys = Array.isArray(key) ? key : [key];
      const out: Record<string, unknown> = {};
      for (const k of keys) {
        if (k in store.data) out[k] = store.data[k];
      }
      return out;
    },
    async set(items: Record<string, unknown>) {
      Object.assign(store.data, items);
    },
    async remove(key: string | string[]) {
      const keys = Array.isArray(key) ? key : [key];
      for (const k of keys) delete store.data[k];
    },
    async clear() {
      store.data = {};
    },
  };
}

export function installChromeStub(): {
  storageLocal: ReturnType<typeof makeStorageArea>;
  storageSync: ReturnType<typeof makeStorageArea>;
} {
  const storageLocal = makeStorageArea();
  const storageSync = makeStorageArea();
  vi.stubGlobal('chrome', {
    storage: {
      local: storageLocal,
      sync: storageSync,
    },
    i18n: {
      getMessage: (key: string) => key,
      getUILanguage: () => 'ru',
    },
    runtime: {
      getURL: (p: string) => `chrome-extension://test/${p}`,
      lastError: undefined,
    },
    scripting: {
      executeScript: vi.fn(async () => [{ result: null }]),
    },
    tabs: {
      get: vi.fn(async () => ({ id: 1, url: 'https://www.youtube.com/watch?v=test' })),
    },
    permissions: {
      contains: vi.fn(async () => true),
      request: vi.fn(async () => true),
    },
  });
  return { storageLocal, storageSync };
}

export interface FetchMockEntry {
  match: (url: string, init?: RequestInit) => boolean;
  respond: (url: string, init?: RequestInit) => Response | Promise<Response>;
}

export function mockFetch(entries: FetchMockEntry[]): ReturnType<typeof vi.fn> {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    for (const e of entries) {
      if (e.match(url, init)) {
        return e.respond(url, init);
      }
    }
    throw new Error(`unmocked fetch: ${url}`);
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

export function json(value: unknown, init: ResponseInit = { status: 200 }): Response {
  return new Response(JSON.stringify(value), {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
}

export function text(value: string, init: ResponseInit = { status: 200 }): Response {
  return new Response(value, init);
}
