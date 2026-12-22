/**
 * The files of the natural voice (public/voz, made by tools/voz/pack.mjs) and their copy on this device. They
 * live in a cache of their own, which an update of the game does not touch, and are only ever downloaded when a
 * parent asks. Every write is made by the page: Safari forgets what a worker keeps.
 *
 * `index.json` goes into the cache last, so a list there means that everything it names is there too.
 */
import type { SaveEnd } from './clipSet';

/** The same name is in public/sw.js. */
export const VOZ_CACHE = 'shimu-voz-v1';
/** The game's own cache (public/sw.js). */
const GAME_CACHE = 'shimu-v1';

export interface VozVoice { readonly id: string; readonly name: string; readonly lang: 'es' | 'en' }
export interface VozIndex {
  readonly version: string;
  readonly voices: readonly VozVoice[];
  /** What the game calls it → its name on the site, and its size. */
  readonly files: Readonly<Record<string, readonly [string, number]>>;
}

export interface VozFiles {
  /** The site's list, fresh. null: none, or no connection. */
  list(): Promise<VozIndex | null>;
  /** The list of what is on this device, whole. null: it is not here. Asks nothing of the network. */
  kept(): Promise<VozIndex | null>;
  /** How many bytes this device has to keep, and how many it has already. */
  size(ix: VozIndex): Promise<{ have: number; total: number }>;
  /** Is any of it here, whole or not? null: this browser does not let the page keep files. */
  some(): Promise<boolean | null>;
  /** Keeps it all, and goes on where it was after a cut (file by file). */
  save(onProgress: (have: number, total: number) => void, stop: AbortSignal): Promise<SaveEnd>;
  /** One file, from the cache. */
  get(ix: VozIndex, key: string): Promise<Blob>;
  url(ix: VozIndex, key: string): string;
  remove(): Promise<void>;
}

export interface VozDeps {
  /** Address of the folder, with its last slash. */ base: string;
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  caches: () => CacheStorage | null;
  estimate?: () => Promise<{ quota?: number; usage?: number } | undefined>;
  /** Which of the two WebAssembly files this browser runs best. */
  wasm: 'relaxed' | 'simd';
}

const isIndex = (j: unknown): j is VozIndex => {
  const x = j as VozIndex | null;
  return !!x && typeof x.version === 'string' && Array.isArray(x.voices) && !!x.files && typeof x.files === 'object';
};

export function createVozFiles(d: VozDeps): VozFiles {
  const at = (name: string): string => new URL(d.base + name, typeof location === 'undefined' ? 'http://x/' : location.href).href;
  const url = (ix: VozIndex, key: string): string => at(ix.files[key][0]);
  /** The files this browser needs: one of the two programs is enough. */
  const needed = (ix: VozIndex, program: VozDeps['wasm'] = d.wasm): { url: string; bytes: number }[] =>
    Object.entries(ix.files).filter(([key]) => key !== (program === 'simd' ? 'relaxed' : 'simd')).map(([, [name, bytes]]) => ({ url: at(name), bytes }));
  const open = async (): Promise<Cache | null> => {
    try { const cs = d.caches(); return cs && (await cs.has(VOZ_CACHE)) ? await cs.open(VOZ_CACHE) : null; } catch { return null; }
  };
  const inside = async (): Promise<Set<string>> => new Set((await (await open())?.keys() ?? []).map(r => r.url));

  const list = async (): Promise<VozIndex | null> => {
    try {
      const r = await d.fetch(at('index.json'), { cache: 'no-store' }), j: unknown = r.ok ? await r.json() : null;
      return isIndex(j) ? j : null;
    } catch { return null; }
  };
  const size: VozFiles['size'] = async ix => {
    const have = await inside().catch(() => new Set<string>()), all = needed(ix), sum = (a: typeof all): number => a.reduce((n, f) => n + f.bytes, 0);
    return { have: sum(all.filter(f => have.has(f.url))), total: sum(all) };
  };

  return {
    url, list, size,
    async some() { try { return (await d.caches()?.has(VOZ_CACHE)) ? (await inside()).size > 0 : d.caches() ? false : null; } catch { return null; } },
    async kept() {
      try {
        const r = await (await open())?.match(at('index.json')), ix: unknown = r && await r.json();
        if (!isIndex(ix)) return null;
        // (the plain program runs everywhere: a browser that learned the other one keeps what it has)
        const have = await inside();
        return (['simd', d.wasm] as const).some(program => needed(ix, program).every(f => have.has(f.url))) ? ix : null;
      } catch { return null; }
    },
    async get(ix, key) {
      const r = await (await open())?.match(url(ix, key));
      if (!r) throw new Error(`not here: ${key}`);
      return r.blob();
    },
    async save(onProgress, stop) {
      const ix = await list();
      if (stop.aborted) return 'stopped';
      if (!ix) return 'network';
      try {
        const cs = d.caches();
        if (!cs) return 'space';
        const cache = await cs.open(VOZ_CACHE), here = await inside(), all = needed(ix);
        let { have, total } = await size(ix);
        const room = await d.estimate?.().catch(() => undefined);
        if (room?.quota !== undefined && room.quota - (room.usage ?? 0) < (total - have) * 1.1) return 'space';
        onProgress(have, total);
        /** One file whole, or null. (Read by hand: a part takes long, and the bar has to move.) */
        const bring = async (f: { url: string; bytes: number }): Promise<Response | null> => {
          const r = await d.fetch(f.url, { cache: 'no-store', signal: stop });
          if (!r.ok || !r.body) return null;
          const reader = r.body.getReader(), parts: Uint8Array<ArrayBuffer>[] = [];
          let n = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            parts.push(value); n += value.length;
            onProgress(have + Math.min(n, f.bytes), total);
          }
          if (n !== f.bytes) return null;
          const headers = new Headers(r.headers);
          for (const h of ['content-encoding', 'content-length']) headers.delete(h);
          return new Response(new Blob(parts), { headers });
        };
        for (const f of all) {
          if (here.has(f.url)) continue;
          let r: Response | null = null;
          for (let k = 0; k < 2 && !r && !stop.aborted; k++) r = await bring(f).catch(() => null);
          if (stop.aborted) return 'stopped';
          if (!r) return 'network';
          try { await cache.put(f.url, r); } catch { return 'space'; }
          // (the worker of a version before this voice, still in charge the first day, keeps a copy among the game's files)
          if (await cs.has(GAME_CACHE)) await (await cs.open(GAME_CACHE)).delete(f.url);
          have += f.bytes;
          onProgress(have, total);
        }
        await cache.put(at('index.json'), Response.json(ix));
        // what an older version left
        const keep = new Set([...Object.values(ix.files).map(([name]) => at(name)), at('index.json')]);
        for (const old of await cache.keys()) if (!keep.has(old.url)) await cache.delete(old);
        return 'ok';
      } catch { return stop.aborted ? 'stopped' : 'space'; }
    },
    async remove() { try { await d.caches()?.delete(VOZ_CACHE); } catch { /* it was not there */ } },
  };
}

// ───────────── what this browser can do ─────────────

const wasm = (...body: number[]): boolean => {
  try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, body.length + 4, 1, body.length + 2, 0, ...body, 11])); } catch { return false; }
};
/** v128.const 0 */
const ZERO = [253, 12, ...Array<number>(16).fill(0)];
/** WebAssembly SIMD: without it the voice cannot run at all. */
export const hasSimd = (): boolean => typeof WebAssembly !== 'undefined' && wasm(...ZERO);
/** Relaxed SIMD (Chrome has it, Safari does not): the same question as the package's `simd.js`. */
export const hasRelaxedSimd = (): boolean => typeof WebAssembly !== 'undefined' && wasm(...ZERO, ...ZERO, ...ZERO, 253, 133, 2);
