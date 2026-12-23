/**
 * The shelf of photos (Modo foto): on this device only, never in the save file nor in the family cloud.
 *
 * Kept in IndexedDB (`shimu-photos`): who and where in one store, the two pictures of each in another, as plain bytes
 * (old WebKit loses the Blobs one leaves in there). The list is read once at the start and lives in memory; a picture is
 * read when somebody asks for its address.
 *
 * Nothing that goes wrong with the database loses a photo that was just taken: it stays in memory until the game is
 * closed, and goes to the device as soon as the database answers (an old Safari may leave `open` hanging, and a tablet
 * busy with the first island may answer late).
 */
import type { PhotoInfo, PhotoShelf } from '../ui/app/context';

export const PHOTOS_MAX = 40;

const DB = 'shimu-photos', INFO = 'photos', BYTES = 'bytes';
/** Longest wait for the database. */
const WAIT_MS = 4000;
/** Big pictures that keep an address at the same time (the one being seen and its neighbours). */
const BIG_URLS = 4;

type Size = 'small' | 'full';
/** What tells the other tabs of the game that the shelf changed. */
export interface ShelfChannel { postMessage(message: unknown): void; onmessage: ((e: MessageEvent) => void) | null }

export interface ShelfOptions {
  /** null = this browser keeps nothing: photos last until the game is closed. */
  indexedDB: IDBFactory | null;
  max?: number;
  waitMs?: number;
  channel?: ShelfChannel | null;
  /** Called once a photo was kept on a device that had none: a good moment to ask the browser not to clear it. */
  onFirst?: () => void;
}

const isSpace = (e: unknown): boolean => (e as { name?: string } | null)?.name === 'QuotaExceededError';

function within<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise((done, fail) => {
    const timer = setTimeout(() => fail(new Error('no answer')), ms);
    work.then(v => { clearTimeout(timer); done(v); }, e => { clearTimeout(timer); fail(e); });
  });
}

/** One transaction over both stores, all or nothing. */
function transact<T>(db: IDBDatabase, mode: IDBTransactionMode, work: (info: IDBObjectStore, bytes: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return new Promise((done, fail) => {
    const tx = db.transaction([INFO, BYTES], mode);
    const asked = work(tx.objectStore(INFO), tx.objectStore(BYTES));
    tx.oncomplete = () => done(asked ? asked.result : undefined);
    tx.onabort = () => fail(tx.error ?? asked?.error ?? new Error('aborted'));
  });
}

const isPhoto = (v: unknown): v is PhotoInfo => {
  const p = v as Partial<PhotoInfo> | null;
  return !!p && typeof p.id === 'string' && typeof p.profile === 'string' && typeof p.at === 'number' && Array.isArray(p.who);
};

export function createPhotoShelf(o: ShelfOptions): PhotoShelf {
  const max = o.max ?? PHOTOS_MAX, wait = o.waitMs ?? WAIT_MS, idb = o.indexedDB;
  /** On the device; and only in memory, with their pictures. */
  let kept = new Map<string, PhotoInfo>();
  const loose = new Map<string, { info: PhotoInfo } & Record<Size, Blob>>();
  const urls = new Map<string, Promise<string | null>>(), fns = new Set<() => void>();
  const lists = new Map<string, PhotoInfo[]>();
  let phase: 'loading' | 'ready' | 'memory' = idb ? 'loading' : 'memory';
  let opening: Promise<IDBDatabase> | null = null;

  const tell = (): void => { lists.clear(); for (const f of [...fns]) f(); };
  const shout = (): void => { try { o.channel?.postMessage('changed'); } catch { /* a closed channel */ } };

  const open = (): Promise<IDBDatabase> => {
    if (opening) return opening;
    const mine: Promise<IDBDatabase> = new Promise((done, fail) => {
      const asked = idb!.open(DB, 1);
      asked.onupgradeneeded = () => { asked.result.createObjectStore(INFO, { keyPath: 'id' }); asked.result.createObjectStore(BYTES); };
      asked.onerror = () => fail(asked.error);
      asked.onsuccess = () => {
        const db = asked.result, lost = (): void => { if (opening === mine) opening = null; };
        db.onclose = lost;
        db.onversionchange = () => { db.close(); lost(); };
        done(db);
      };
    });
    mine.catch(() => { if (opening === mine) opening = null; });
    return (opening = mine);
  };
  /** A phone that went to sleep comes back with a dead connection: ask again once, with a new one. */
  const run = async <T,>(mode: IDBTransactionMode, work: (info: IDBObjectStore, bytes: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> => {
    for (let again = false; ; again = true) {
      const db = await within(open(), wait);
      try { return await within(transact(db, mode, work), wait); } catch (e) {
        if (again || isSpace(e)) throw e;
        try { db.close(); } catch { /* it was already */ }
        opening = null;
      }
    }
  };

  const forget = (key: string): void => {
    const was = urls.get(key);
    urls.delete(key);
    void was?.then(u => { if (u) URL.revokeObjectURL(u); });
  };
  /** Read what the device has. True when it is not what we knew. */
  const read = async (): Promise<boolean> => {
    const now = new Map((await run<unknown[]>('readonly', info => info.getAll()) ?? []).filter(isPhoto).map(p => [p.id, p]));
    const same = now.size === kept.size && [...now.keys()].every(id => kept.has(id));
    for (const id of kept.keys()) if (!now.has(id)) { forget(`${id}/small`); forget(`${id}/full`); }
    kept = now;
    return !same;
  };
  const write = async (info: PhotoInfo, full: Blob, small: Blob): Promise<void> => {
    const [big, little] = await Promise.all([full.arrayBuffer(), small.arrayBuffer()]);
    const first = kept.size === 0;
    await run('readwrite', (infos, bytes) => { infos.put(info); bytes.put(big, `${info.id}/full`); bytes.put(little, `${info.id}/small`); });
    kept.set(info.id, info);
    if (first) o.onFirst?.();
  };
  /** What was only in memory goes to the device, now that it answers. */
  const settle = async (): Promise<void> => {
    for (const [id, p] of [...loose]) {
      try { await write(p.info, p.full, p.small); if (loose.delete(id)) continue; } catch { return; }
      await erase(id); // (it was deleted while it was being written)
    }
  };
  const erase = async (id: string): Promise<void> => {
    kept.delete(id);
    try { await run('readwrite', (infos, bytes) => { infos.delete(id); bytes.delete(`${id}/full`); bytes.delete(`${id}/small`); }); } catch { /* it stays on the device, and will be seen again */ }
  };

  const started = (async (): Promise<void> => {
    if (!idb) return;
    try { await read(); phase = 'ready'; } catch {
      phase = 'memory';
      const late = opening as Promise<IDBDatabase> | null; // it hangs, or it is only slow
      if (late) void late.then(async () => { await read(); phase = 'ready'; await settle(); tell(); shout(); }).catch(() => { /* memory it is */ });
    }
    tell();
  })();

  const again = (): void => { if (phase === 'ready') void read().then(changed => { if (changed) tell(); }, () => { /* what we knew stays */ }); };
  if (idb && o.channel) o.channel.onmessage = again;
  else if (idb && typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') again(); });

  const list = (profile: string): readonly PhotoInfo[] => {
    let out = lists.get(profile);
    if (!out) {
      const all = new Map([...[...loose.values()].map(p => p.info), ...kept.values()].map(p => [p.id, p]));
      out = [...all.values()].filter(p => p.profile === profile).sort((a, b) => b.at - a.at || (a.id < b.id ? 1 : -1));
      lists.set(profile, out);
    }
    return out;
  };

  return {
    state: () => (phase === 'ready' && loose.size ? 'memory' : phase),
    max, list,
    async add(photo, picture, small) {
      await started;
      if (list(photo.profile).length >= max) return { ok: false, why: 'full' };
      const info: PhotoInfo = { ...photo, who: [...photo.who], id: `f${Math.round(photo.at).toString(36)}-${Math.random().toString(36).slice(2, 10)}` };
      let safe = false;
      if (phase === 'ready') {
        try { await write(info, picture, small); safe = true; } catch (e) { if (isSpace(e)) return { ok: false, why: 'space' }; }
      }
      if (!safe) loose.set(info.id, { info, full: picture, small });
      tell();
      if (safe) { shout(); if (loose.size) void settle().then(tell); }
      return { ok: true, photo: info };
    },
    url(id, size) {
      const key = `${id}/${size}`, had = urls.get(key);
      if (had) { if (size === 'full') { urls.delete(key); urls.set(key, had); } return had; }
      const made = (async (): Promise<string | null> => {
        await started;
        const held = loose.get(id);
        if (held) return URL.createObjectURL(held[size]);
        if (!kept.has(id)) return null;
        try {
          const bytes = await run<unknown>('readonly', (_, b) => b.get(key));
          return bytes instanceof ArrayBuffer ? URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })) : null;
        } catch { return null; }
      })();
      urls.set(key, made);
      void made.then(u => { if (!u && urls.get(key) === made) urls.delete(key); });
      const big = [...urls.keys()].filter(k => k.endsWith('/full'));
      for (const k of big.slice(0, Math.max(0, big.length - BIG_URLS))) forget(k);
      return made;
    },
    async remove(id) {
      await started;
      const held = loose.delete(id), safe = kept.delete(id);
      if (!held && !safe) return;
      forget(`${id}/small`); forget(`${id}/full`);
      tell();
      if (safe) { await erase(id); shout(); }
    },
    subscribe(fn) { fns.add(fn); return () => { fns.delete(fn); }; },
  };
}

/** Photos that last until the game is closed. */
export const memoryShelf = (max = PHOTOS_MAX): PhotoShelf => createPhotoShelf({ indexedDB: null, max });

/** This device's shelf. A private window may refuse even to be asked for its database. */
export function deviceShelf(): PhotoShelf {
  let idb: IDBFactory | null = null, channel: BroadcastChannel | null = null;
  try { idb = window.indexedDB ?? null; } catch { /* not here */ }
  try { channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(DB) : null; } catch { /* not here */ }
  return createPhotoShelf({ indexedDB: idb, channel, onFirst: () => { try { void navigator.storage?.persist?.().catch(() => { /* it was only a wish */ }); } catch { /* the same */ } } });
}
