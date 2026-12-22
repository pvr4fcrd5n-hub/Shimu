/**
 * Where recorded lines come from. `ClipSource` is all the player knows, so another set (one family's
 * own voices, say) can be added next to this one later. The only one today is the site's: a small list
 * (`voces/index.json`) and one MP3 per line, with the start of every word written inside the file.
 *
 * The files are never part of the build's list of files (vite.config.ts), so an update of the game does
 * not download them again: the service worker keeps them in a cache of their own as they are heard, and
 * `saveAll` brings the rest when a parent asks for it.
 */

/** The cache of the recordings. The same name is in public/sw.js. */
export const CLIP_CACHE = 'shimu-voces-v1';

/** A recording: its name inside its source, and its size. */
export interface Clip { readonly file: string; readonly bytes: number }
/** A recording, ready to play: when each word starts, in seconds (empty: the file does not say). */
export interface LoadedClip { readonly blob: Blob; readonly starts: readonly number[] }
export interface ClipSource {
  /** How many recordings it has now (0 until its list is loaded). */
  readonly size: number;
  /** The recording of a line (`clipId`), at once. */
  find(id: string): Clip | null;
  /** Fetches it. Rejects with a `ClipGone` when it will never be there, with anything else when it may be later. */
  load(clip: Clip): Promise<LoadedClip>;
}

/** The list says there is a recording and there is none (or it is not one). */
export class ClipGone extends Error {}

export type SaveEnd = 'ok' | 'space' | 'network' | 'stopped';
export interface Saved { clips: number; bytes: number }

export interface SiteClips extends ClipSource {
  readonly bytes: number;
  /** Loads the list. Quiet: without it there are simply no recordings. Resolves when it is known. */
  start(): Promise<void>;
  /** What is kept on this device already. null = this browser cannot keep files. */
  saved(): Promise<Saved | null>;
  /** Keeps every recording on this device. Going on after a cut only brings what is missing. */
  saveAll(onProgress?: (bytes: number) => void, stop?: AbortSignal): Promise<SaveEnd>;
  /** Forgets the kept recordings that the list no longer has. */
  tidy(): Promise<number>;
}

const text = (b: Uint8Array, enc: number): string => {
  if (enc === 3 || enc === 0) return new TextDecoder(enc === 3 ? 'utf-8' : 'latin1').decode(b);
  return new TextDecoder(b[0] === 0xfe ? 'utf-16be' : 'utf-16le').decode(b.subarray(b[0] >= 0xfe ? 2 : 0));
};

/**
 * The start of every word, from the file's own ID3v2 tag: a TXXX frame called "w" with the gaps between
 * one word and the next in hundredths of a second ("6,31,22"). Written by tools/voces/cut.mjs.
 */
export function readStarts(buf: ArrayBuffer): number[] {
  const b = new Uint8Array(buf);
  if (b.length < 20 || b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return [];
  const soft = (o: number): number => (b[o] << 21) | (b[o + 1] << 14) | (b[o + 2] << 7) | b[o + 3];
  const hard = (o: number): number => (b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3];
  const end = Math.min(b.length, 10 + soft(6));
  for (let at = 10; at + 10 < end && b[at] >= 0x41;) {
    const size = b[3] >= 4 ? soft(at + 4) : hard(at + 4);
    if (size <= 0 || at + 10 + size > end) return [];
    if (b[at] === 0x54 && b[at + 1] === 0x58 && b[at + 2] === 0x58 && b[at + 3] === 0x58) {
      const [name, value] = text(b.subarray(at + 11, at + 10 + size), b[at + 10]).split('\0');
      if (name === 'w' && value) {
        let t = 0;
        const out = value.split(',').map(n => (t += Number(n)) / 100);
        return out.every(Number.isFinite) ? out : [];
      }
    }
    at += 10 + size;
  }
  return [];
}

export interface SiteDeps {
  /** Address of the folder, with its last slash. */ base: string;
  fetch: (url: string, init?: RequestInit) => Promise<Response>;
  caches?: () => CacheStorage | null;
  estimate?: () => Promise<{ quota?: number; usage?: number } | undefined>;
}

export function createSiteClips(d: SiteDeps): SiteClips {
  let list = new Map<string, Clip>(), total = 0, known = false, loading: Promise<void> | null = null;
  const url = (c: Clip): string => new URL(d.base + c.file, typeof location === 'undefined' ? 'http://x/' : location.href).href;
  const store = (): CacheStorage | null => { try { return d.caches?.() ?? null; } catch { return null; } };
  const isAudio = (r: Response): boolean => r.ok && !/html|json/.test(r.headers.get('content-type') ?? '');

  /** Entries are `id: [tag, bytes]`, and the file is `<id>.<tag>.mp3`: a new recording is a new name. */
  const read = (j: unknown): void => {
    const clips = (j as { clips?: unknown } | null)?.clips;
    if (!clips || typeof clips !== 'object') throw new Error('not a list of recordings');
    const next = new Map<string, Clip>();
    let sum = 0;
    for (const [id, e] of Object.entries(clips as Record<string, unknown>)) {
      if (!Array.isArray(e) || !/^\w+$/.test(id) || !/^\w+$/.test(String(e[0])) || !(Number(e[1]) > 0)) continue;
      next.set(id, { file: `${id}.${e[0]}.mp3`, bytes: Number(e[1]) });
      sum += Number(e[1]);
    }
    list = next; total = sum; known = true;
  };

  /** The list was wrong about this one: it is not asked for again. */
  const forget = (c: Clip): void => { for (const [id, x] of list) if (x.file === c.file) { list.delete(id); total -= x.bytes; } };

  return {
    get size() { return list.size; },
    get bytes() { return total; },
    find: id => list.get(id) ?? null,
    start() {
      if (known) return Promise.resolve();
      loading ??= d.fetch(d.base + 'index.json', { cache: 'no-cache' })
        .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
        .then(read).catch(() => undefined).then(() => { loading = null; });
      return loading;
    },
    async load(c) {
      const r = await d.fetch(url(c));
      if (r.status === 404 || r.status === 410 || (r.ok && !isAudio(r))) { forget(c); throw new ClipGone(c.file); }
      if (!r.ok) throw new Error(String(r.status));
      const buf = await r.arrayBuffer();
      return { blob: new Blob([buf], { type: 'audio/mpeg' }), starts: readStarts(buf) };
    },
    async saved() {
      const cs = store();
      if (!cs) return null;
      try {
        if (!(await cs.has(CLIP_CACHE))) return { clips: 0, bytes: 0 };
        const have = new Set((await (await cs.open(CLIP_CACHE)).keys()).map(r => r.url));
        let clips = 0, bytes = 0;
        for (const c of list.values()) if (have.has(url(c))) { clips++; bytes += c.bytes; }
        return { clips, bytes };
      } catch { return null; }
    },
    async saveAll(onProgress, stop) {
      const cs = store();
      if (!cs) return 'space';
      try {
        const cache = await cs.open(CLIP_CACHE), have = new Set((await cache.keys()).map(r => r.url));
        const left = [...list.values()].filter(c => !have.has(url(c)));
        let need = left.reduce((a, c) => a + c.bytes, 0), end: SaveEnd = 'ok';
        const room = await d.estimate?.().catch(() => undefined);
        if (room?.quota !== undefined && room.quota - (room.usage ?? 0) < need * 1.1) return 'space';
        onProgress?.(total - need);
        const one = async (c: Clip): Promise<void> => {
          const u = url(c);
          let res: Response | null = null;
          for (let k = 0; k < 2 && !res?.ok && res?.status !== 404; k++) res = await d.fetch(u, { signal: stop }).catch(() => null);
          if (stop?.aborted) { end = 'stopped'; return; }
          if (res?.status === 404) { forget(c); need -= c.bytes; return; }
          if (!res || !isAudio(res)) { end = 'network'; return; }
          // (the service worker has already put it there, when there is one)
          if (!(await cache.match(u))) try { await cache.put(u, res); } catch { end = 'space'; return; }
          need -= c.bytes;
          onProgress?.(total - need);
        };
        const lane = async (): Promise<void> => { while (end === 'ok' && left.length) await one(left.shift()!); };
        await Promise.all([lane(), lane(), lane(), lane()]);
        return end;
      } catch { return 'space'; }
    },
    async tidy() {
      const cs = store();
      if (!known || !cs) return 0;
      try {
        if (!(await cs.has(CLIP_CACHE))) return 0;
        const cache = await cs.open(CLIP_CACHE), keep = new Set([...list.values()].map(url));
        let n = 0;
        for (const r of await cache.keys()) if (r.url.endsWith('.mp3') && !keep.has(r.url)) { await cache.delete(r); n++; }
        return n;
      } catch { return 0; }
    },
  };
}
