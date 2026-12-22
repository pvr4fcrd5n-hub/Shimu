/**
 * The service worker (public/sw.js) and the family cloud API. The worker serves every same-origin
 * GET in its scope that it does not recognise with stale-while-revalidate and stores the answer in
 * Cache Storage. The API lives in that scope (`api/v1/…`), so it has its own rule: never answered,
 * never stored. Without that rule:
 *  - the family listing and every player's full data, with the family code in the URL, are kept on
 *    the device in Cache Storage after "Desconectar" or "Borrar la familia de la nube";
 *  - a round gets the PREVIOUS round's listing (and an old player's data) back instead of the
 *    server's answer, so moves, deletions and messages arrive a round late, "Traer aquí" reads an
 *    old revision first, and `available()` answers what the server said last time.
 * The rule is one line in public/sw.js's fetch handler:
 *     if (/\/api\//.test(path)) return; // the family cloud: always the network, never stored
 * plus deleting stored `/api/` entries on 'activate' (an earlier build may have stored some).
 */
import { describe, expect, it } from 'vitest';

interface FakeEvent { request: { method: string; url: string; mode: string }; responded: boolean; respondWith(p: unknown): void; waitUntil(p: unknown): void }

function loadWorker(scope: string) {
  const src = Object.values(import.meta.glob('../../public/sw.js', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)[0]!;
  const listeners: Record<string, (e: FakeEvent) => void> = {};
  const stored: string[] = [];
  const cache = {
    match: async () => undefined,
    put: async (key: string | { url: string }) => { stored.push(typeof key === 'string' ? key : key.url); },
    keys: async () => [],
    delete: async () => true,
  };
  const self = {
    registration: { scope },
    location: { origin: new URL(scope).origin },
    addEventListener: (type: string, fn: (e: FakeEvent) => void) => { listeners[type] = fn; },
    clients: { claim: async () => undefined, matchAll: async () => [] },
    skipWaiting: () => undefined,
  };
  const fakeFetch = async (req: { url: string } | string) => ({ ok: true, url: typeof req === 'string' ? req : req.url, clone() { return this; } });
  // eslint-disable-next-line @typescript-eslint/no-implied-eval
  new Function('self', 'caches', 'fetch', src)(self, { open: async () => cache, has: async () => false, keys: async () => [], delete: async () => true }, fakeFetch);
  const get = (url: string): FakeEvent => {
    const e: FakeEvent = {
      request: { method: 'GET', url, mode: 'cors' }, responded: false,
      respondWith(p) { e.responded = true; void Promise.resolve(p).catch(() => undefined); },
      waitUntil(p) { void Promise.resolve(p).catch(() => undefined); },
    };
    listeners.fetch!(e);
    return e;
  };
  return { get, stored };
}

it('the natural voice: its files are never kept by the worker, and its list comes from the network', async () => {
  const sw = loadWorker('https://shimu.test/');
  expect(sw.get('https://shimu.test/voz/model-1.abc.bin').responded).toBe(true);
  expect(sw.get('https://shimu.test/voz/index.json').responded).toBe(false);
  await new Promise(r => setTimeout(r, 0));
  expect(sw.stored).toEqual([]);
});

describe('the service worker leaves the family cloud API alone', () => {
  it('still serves the game files (the harness works)', () => {
    const sw = loadWorker('https://shimu.test/');
    expect(sw.get('https://shimu.test/assets/app-1234.js').responded).toBe(true);
  });

  it('never answers nor stores an API request (listing, player data, ping)', async () => {
    const sw = loadWorker('https://shimu.test/');
    for (const url of [
      'https://shimu.test/api/v1/f/ABCDEFGHJK?doc=3&have=p_a.4',
      'https://shimu.test/api/v1/f/ABCDEFGHJK/p/p_a',
      'https://shimu.test/api/v1/ping',
    ]) {
      expect(sw.get(url).responded).toBe(false);
    }
    await new Promise(r => setTimeout(r, 0));
    expect(sw.stored.filter(u => u.includes('/api/'))).toEqual([]);
  });
});
