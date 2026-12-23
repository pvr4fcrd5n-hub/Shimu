/** The shelf of photos, over a small IndexedDB of its own: it can be full, dead, slow or silent. (The real one: tools/scenarios/fotos-album.mjs.) */
import { describe, expect, it } from 'vitest';
import { createPhotoShelf, memoryShelf } from '../../src/app/photos';

type Trouble = { open?: 'error' | 'never' | Promise<void>; full?: boolean; dead?: boolean };

/** Only what the shelf asks for: two stores, transactions that are all or nothing, and the troubles of a real one. */
function fakeDisk() {
  const stores: Record<string, Map<string, unknown>> = {};
  const trouble: Trouble = {};
  const soon = (fn: () => void): void => { setTimeout(fn, 0); };
  const named = (name: string): Error => Object.assign(new Error(name), { name });
  const database = () => {
    let dead = false;
    return {
      close() { dead = true; },
      createObjectStore(name: string) { stores[name] = new Map(); },
      transaction(names: string[]) {
        if (trouble.dead) { trouble.dead = false; dead = true; }
        if (dead) throw named('InvalidStateError');
        const draft = Object.fromEntries(names.map(n => [n, new Map(stores[n])]));
        const tx: Record<string, unknown> = { error: null };
        let wrote = false;
        tx.objectStore = (n: string) => ({
          put(v: { id: string }, key?: string) { wrote = true; draft[n]!.set(key ?? v.id, structuredClone(v)); return {}; },
          delete(key: string) { draft[n]!.delete(key); return {}; },
          get: (key: string) => ({ result: structuredClone(draft[n]!.get(key)) }),
          getAll: () => ({ result: [...draft[n]!.values()].map(v => structuredClone(v)) }),
        });
        soon(() => {
          if (wrote && trouble.full) { tx.error = named('QuotaExceededError'); (tx.onabort as () => void)(); return; }
          for (const n of names) stores[n] = draft[n]!;
          (tx.oncomplete as () => void)();
        });
        return tx;
      },
    };
  };
  const idb = {
    open() {
      const asked: Record<string, unknown> = {};
      const answer = (): void => {
        asked.result = database();
        if (!stores.photos) (asked.onupgradeneeded as () => void)();
        (asked.onsuccess as () => void)();
      };
      if (trouble.open === 'error') soon(() => { asked.error = named('SecurityError'); (asked.onerror as () => void)(); });
      else if (trouble.open instanceof Promise) void trouble.open.then(answer);
      else if (trouble.open !== 'never') soon(answer);
      return asked;
    },
  } as unknown as IDBFactory;
  return { idb, stores, trouble };
}

const wait = (ms: number): Promise<void> => new Promise(done => setTimeout(done, ms));
const pic = (text: string): Blob => new Blob([text], { type: 'image/jpeg' });
const photo = (at: number, profile = 'p1') => ({ profile, at, island: 'shimu', place: 'Muelle', who: ['Tula', 'Lumi'] });
const shelf = (idb: IDBFactory | null, more = {}) => createPhotoShelf({ indexedDB: idb, waitMs: 40, ...more });
const textAt = async (url: string | null): Promise<string | null> => (url ? (await fetch(url)).text() : null);

describe('the shelf of photos', () => {
  it('keeps them after the game is closed, the newest first and apart for each player, with their pictures as bytes', async () => {
    const { idb, stores } = fakeDisk();
    let firsts = 0;
    const a = shelf(idb, { onFirst: () => { firsts++; } });
    expect(a.state()).toBe('loading');
    for (const at of [1000, 3000, 2000]) expect((await a.add(photo(at), pic(`big ${at}`), pic(`small ${at}`))).ok).toBe(true);
    await a.add(photo(5000, 'p2'), pic('hers'), pic('hers, small'));
    expect(a.state()).toBe('ready');
    expect(firsts).toBe(1);
    expect([...stores.bytes!.values()].every(v => v instanceof ArrayBuffer)).toBe(true);

    const b = shelf(idb);
    await b.url('nobody', 'small'); // (waits for the list)
    expect(b.list('p1').map(p => p.at)).toEqual([3000, 2000, 1000]);
    expect(b.list('p1')[0]).toMatchObject({ island: 'shimu', place: 'Muelle', who: ['Tula', 'Lumi'] });
    expect(await textAt(await b.url(b.list('p1')[0]!.id, 'full'))).toBe('big 3000');
    expect(await textAt(await b.url(b.list('p1')[0]!.id, 'small'))).toBe('small 3000');

    const gone = b.list('p1')[1]!.id;
    await b.remove(gone);
    expect(await b.url(gone, 'small')).toBeNull();
    const c = shelf(idb);
    await c.url('nobody', 'small');
    expect(c.list('p1').map(p => p.at)).toEqual([3000, 1000]);
    expect(c.list('p2')).toHaveLength(1);
    expect(stores.bytes!.size).toBe(6);
  });

  it('two photos of the same instant are two; the limit is each player\'s, and a place is free again after deleting', async () => {
    const s = shelf(fakeDisk().idb, { max: 3 });
    for (let i = 0; i < 3; i++) expect((await s.add(photo(7), pic('x'), pic('y'))).ok).toBe(true);
    expect(new Set(s.list('p1').map(p => p.id)).size).toBe(3);
    expect(await s.add(photo(8), pic('x'), pic('y'))).toEqual({ ok: false, why: 'full' });
    expect((await s.add(photo(8, 'p2'), pic('x'), pic('y'))).ok).toBe(true);
    await s.remove(s.list('p1')[0]!.id);
    expect((await s.add(photo(8), pic('x'), pic('y'))).ok).toBe(true);
  });

  it('no room on the device: it says so, and nothing is half kept', async () => {
    const { idb, stores, trouble } = fakeDisk();
    const s = shelf(idb);
    await s.add(photo(1), pic('x'), pic('y'));
    trouble.full = true;
    expect(await s.add(photo(2), pic('x'), pic('y'))).toEqual({ ok: false, why: 'space' });
    expect(s.list('p1')).toHaveLength(1);
    expect([stores.photos!.size, stores.bytes!.size]).toEqual([1, 2]);
    expect(s.state()).toBe('ready');
  });

  it('a connection that died while the phone slept is opened again', async () => {
    const { idb, stores, trouble } = fakeDisk();
    const s = shelf(idb);
    await s.add(photo(1), pic('x'), pic('y'));
    trouble.dead = true;
    expect((await s.add(photo(2), pic('x'), pic('y'))).ok).toBe(true);
    expect(stores.photos!.size).toBe(2);
    expect(s.state()).toBe('ready');
  });

  it('without a database, with one that refuses or one that never answers, photos last until the game is closed', async () => {
    for (const open of [null, 'error', 'never'] as const) {
      const disk = fakeDisk();
      if (open) disk.trouble.open = open;
      const s = open ? shelf(disk.idb) : memoryShelf();
      let told = 0;
      s.subscribe(() => { told++; });
      const r = await s.add(photo(1), pic('big'), pic('small'));
      expect(r.ok, String(open)).toBe(true);
      expect(s.state()).toBe('memory');
      expect(told).toBeGreaterThan(0);
      expect(await textAt(await s.url(s.list('p1')[0]!.id, 'full'))).toBe('big');
      await s.remove(s.list('p1')[0]!.id);
      expect(s.list('p1')).toHaveLength(0);
    }
  });

  it('a database that answers late: the photos of before are there again, and the new one goes to the device', async () => {
    const disk = fakeDisk();
    await shelf(disk.idb).add(photo(1), pic('old'), pic('old'));
    let answer = (): void => { /* set below */ };
    disk.trouble.open = new Promise<void>(done => { answer = done; });
    const s = shelf(disk.idb);
    expect((await s.add(photo(2), pic('new'), pic('new'))).ok).toBe(true);
    expect([s.state(), s.list('p1').length]).toEqual(['memory', 1]);
    const id = s.list('p1')[0]!.id;
    answer();
    await wait(30);
    expect(s.state()).toBe('ready');
    expect(s.list('p1').map(p => p.at)).toEqual([2, 1]);
    expect(disk.stores.photos!.has(id)).toBe(true);
    expect(await textAt(await s.url(id, 'full'))).toBe('new');
  });

  it('another tab hears of it; few big pictures keep an address, and the small ones all do', async () => {
    const { idb } = fakeDisk();
    const ends: { onmessage: ((e: MessageEvent) => void) | null; postMessage(m: unknown): void }[] = [];
    const end = () => { const me = { onmessage: null as ((e: MessageEvent) => void) | null, postMessage: (m: unknown) => { for (const o of ends) if (o !== me) o.onmessage?.({ data: m } as MessageEvent); } }; ends.push(me); return me; };
    const a = shelf(idb, { channel: end() }), b = shelf(idb, { channel: end() });
    await b.url('nobody', 'small');
    for (let i = 1; i <= 6; i++) await a.add(photo(i), pic(`${i}`), pic(`s${i}`));
    await wait(30);
    expect(b.list('p1')).toHaveLength(6);
    const ids = b.list('p1').map(p => p.id);
    const big = [], small = [];
    for (const id of ids) { small.push(await b.url(id, 'small')); big.push(await b.url(id, 'full')); }
    await wait(5);
    const alive = await Promise.all(big.map(u => fetch(u!).then(() => true, () => false)));
    expect(alive).toEqual([false, false, true, true, true, true]);
    expect(await Promise.all(small.map(u => fetch(u!).then(() => true, () => false)))).toEqual(Array(6).fill(true));
    expect(await textAt(await b.url(ids[0]!, 'full'))).toBe('6'); // read again
    await a.remove(ids[0]!);
    await wait(30);
    expect(b.list('p1')).toHaveLength(5);
  });
});
