/**
 * The study content loader (src/app/content.ts) with a fake fetch and a Map storage, and the
 * lesson drafts.
 */
import { describe, expect, it, vi } from 'vitest';
import { CATALOGS } from '../../src/data';
import { createGame, createManualClock } from '../../src/core/game';
import { createLearning } from '../../src/core/learning';
import type { ContentIndex, StudyQuest } from '../../src/core/types';
import { CONTENT_KEYS, CONTENT_TIMING, createContentLoader, createLessonDrafts, type ContentFetch, type StorageLike } from '../../src/app/content';
import { localMs, MemoryStorage, expectOk } from '../integration/helpers';
import { shippedIndex, shippedPacks } from '../learning/fixtures';

const AV = { species: 'gatito', fur: '#FFD9A8', belly: '#FFF6E4', accent: '#FF9CC0', eyes: 'dot' } as const;

class MapStorage implements StorageLike {
  map = new Map<string, string>();
  full = false;
  getItem(k: string) { return this.map.has(k) ? this.map.get(k)! : null; }
  setItem(k: string, v: string) { if (this.full) throw new Error('QuotaExceededError'); this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}

type Route = { status?: number; body: string } | 'fail';

function server() {
  const routes = new Map<string, Route>();
  const calls: string[] = [];
  let down = false;
  const index = shippedIndex() as unknown as ContentIndex;
  routes.set('content/index.json', { body: JSON.stringify(index) });
  for (const p of shippedPacks()) routes.set(`content/packs/${p.id}.json`, { body: JSON.stringify(p) });
  routes.set('remote/tasks.json', { body: JSON.stringify({ updated: '2026-12-20', tasks: [{ id: 'cama', title: 'Tender la cama', schedule: { kind: 'daily' } }] }) });
  const fetch: ContentFetch = async (url, init) => {
    calls.push(url);
    expect(init.cache).toBe('no-store');
    if (down) throw new TypeError('Failed to fetch');
    const r = routes.get(url);
    if (!r || r === 'fail') return { ok: false, status: 404, text: async () => 'not found' };
    const status = r.status ?? 200;
    return { ok: status >= 200 && status < 300, status, text: async () => r.body };
  };
  return {
    fetch, routes, calls, index,
    setDown(v: boolean) { down = v; },
    setIndex(fn: (ix: ContentIndex) => void) { fn(index); routes.set('content/index.json', { body: JSON.stringify(index) }); },
  };
}

function makeApp(storage: StorageLike | null, srv: ReturnType<typeof server> | null) {
  const learning = createLearning([]);
  const clock = createManualClock(localMs(2026, 12, 21, 9));
  const game = createGame({ storage: new MemoryStorage(), data: CATALOGS, clock, seed: 3, scheduler: null, strict: true, learning });
  expectOk(game.actions.createProfile({ name: 'Luna', avatar: AV, stage: 'peque' }));
  expectOk(game.actions.createProfile({ name: 'Mar', avatar: AV, stage: 'grande' }));
  let wall = 1_000_000;
  const loader = createContentLoader({ game, learning, fetch: srv ? srv.fetch : null, storage, now: () => wall });
  return { game, learning, loader, clock, tick: (ms: number) => { wall += ms; } };
}

const studyCount = (game: ReturnType<typeof makeApp>['game']) => {
  const s = game.store.get();
  return s.order.map(pid => s.profiles[pid]!.day.quests.filter((q): q is StudyQuest => q.kind === 'study').length);
};

describe('content loader', () => {
  it('first load: fetches the index and every pack, stores them, feeds the engine, offers and plans', async () => {
    const storage = new MapStorage();
    const srv = server();
    const { game, learning, loader } = makeApp(storage, srv);
    expect(loader.get().state).toBe('loading');
    expect(studyCount(game)).toEqual([0, 0]);
    const seen: string[] = [];
    loader.subscribe(() => seen.push(loader.get().state));
    await loader.start();
    expect(loader.get()).toEqual({ state: 'ready', packs: srv.index.packs.length, updated: srv.index.updated });
    expect(seen).toEqual(['ready']);
    expect(learning.lib.packs().map(p => p.id).sort()).toEqual(srv.index.packs.map(p => p.id).sort());
    expect(storage.getItem(CONTENT_KEYS.index)).toBeTruthy();
    for (const e of srv.index.packs) expect(storage.getItem(CONTENT_KEYS.pack(e.id))).toBeTruthy();
    for (const n of studyCount(game)) expect(n).toBeGreaterThan(0);
    // relative paths only
    for (const url of srv.calls) expect(url).not.toMatch(/^\/|:\/\//);
    loader.dispose();
  });

  it('a version bump re-fetches only that pack', async () => {
    const storage = new MapStorage();
    const srv = server();
    await makeApp(storage, srv).loader.refresh();
    const bumped = srv.index.packs[0]!;
    srv.setIndex(ix => { ix.packs[0]!.version += 1; });
    const pack = JSON.parse(srv.routes.get(`content/${bumped.file}`) !== 'fail' ? (srv.routes.get(`content/${bumped.file}`) as { body: string }).body : '{}');
    pack.version = bumped.version;
    srv.routes.set(`content/${bumped.file}`, { body: JSON.stringify(pack) });
    srv.calls.length = 0;
    const second = makeApp(storage, srv);
    await second.loader.refresh();
    expect(srv.calls.filter(u => u.startsWith('content/packs/'))).toEqual([`content/${bumped.file}`]);
    expect(second.learning.lib.pack(bumped.id)!.version).toBe(bumped.version);
    expect(second.loader.get().state).toBe('ready');
  });

  it('drops an invalid pack (with a warning) and keeps the others', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const srv = server();
    const bad = srv.index.packs[1]!;
    srv.routes.set(`content/${bad.file}`, { body: JSON.stringify({ id: bad.id, version: bad.version, units: 'nope' }) });
    srv.routes.set(`content/${srv.index.packs[2]!.file}`, { body: '{ not json' });
    const { learning, loader } = makeApp(new MapStorage(), srv);
    await loader.refresh();
    const ids = learning.lib.packs().map(p => p.id);
    expect(ids).not.toContain(bad.id);
    expect(ids).not.toContain(srv.index.packs[2]!.id);
    expect(ids).toHaveLength(srv.index.packs.length - 2);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('offline: uses the stored copies (state offline)', async () => {
    const storage = new MapStorage();
    const srv = server();
    await makeApp(storage, srv).loader.refresh();
    srv.setDown(true);
    const { game, learning, loader } = makeApp(storage, srv);
    await loader.refresh();
    expect(loader.get()).toEqual({ state: 'offline', packs: srv.index.packs.length, updated: srv.index.updated });
    expect(learning.lib.packs()).toHaveLength(srv.index.packs.length);
    for (const n of studyCount(game)) expect(n).toBeGreaterThan(0);
    // offline: one failed request for the index, none for the packs
    expect(srv.calls.slice(-2)).toEqual(['content/index.json', 'remote/tasks.json']);
  });

  it('nothing stored and offline (or no fetch at all): empty, no crash, no study quests', async () => {
    const srv = server();
    srv.setDown(true);
    const a = makeApp(new MapStorage(), srv);
    await a.loader.refresh();
    expect(a.loader.get()).toEqual({ state: 'empty', packs: 0, updated: null });
    expect(studyCount(a.game)).toEqual([0, 0]);

    const b = makeApp(null, null);
    await b.loader.start();
    expect(b.loader.get().state).toBe('empty');
    b.loader.dispose();
  });

  it('a full storage keeps the content in memory only', async () => {
    const storage = new MapStorage();
    storage.full = true;
    const srv = server();
    const { learning, loader } = makeApp(storage, srv);
    await loader.refresh();
    expect(loader.get().state).toBe('ready');
    expect(storage.map.size).toBe(0);
    expect(learning.lib.packs()).toHaveLength(srv.index.packs.length);
    // a second refresh in the same session uses the memory copies (no pack request)
    srv.calls.length = 0;
    await loader.refresh();
    expect(srv.calls.filter(u => u.startsWith('content/packs/'))).toEqual([]);
  });

  it('applies the remote feed once', async () => {
    const srv = server();
    const { game, loader } = makeApp(new MapStorage(), srv);
    await loader.refresh();
    const tasks = () => Object.keys(game.store.get().family.tasks).filter(id => id.startsWith('remote_'));
    expect(tasks()).toEqual(['remote_cama']);
    const save = game.store.get();
    await loader.refresh();
    await loader.refresh();
    expect(tasks()).toEqual(['remote_cama']);
    expect(game.store.get().family).toBe(save.family);
  });

  it('refreshes when visible again after 30 minutes and when the game day changes', async () => {
    const srv = server();
    const { loader, tick, clock, game } = makeApp(new MapStorage(), srv);
    const loads = () => srv.calls.filter(u => u === 'content/index.json').length;
    const settle = () => new Promise(r => setTimeout(r, 20));
    await loader.start();
    expect(loads()).toBe(1);
    tick(CONTENT_TIMING.staleAfterMs - 1000);
    loader.wake();
    await settle();
    expect(loads()).toBe(1);
    tick(2000);
    loader.wake();
    await settle();
    expect(loads()).toBe(2);
    // a store change on the same day does nothing; a new game day refreshes
    game.actions.setReadAloud(true);
    await settle();
    expect(loads()).toBe(2);
    clock.advance(24 * 3600_000);
    game.actions.tick();
    await settle();
    expect(loads()).toBe(3);
    loader.dispose();
    clock.advance(24 * 3600_000);
    game.actions.tick();
    await settle();
    expect(loads()).toBe(3);
  });
});

describe('lesson drafts', () => {
  const plan = { id: 's_1', packId: 'mate-tablas', packTitle: 'Tablas', subject: 'mate', mode: 'learn', skills: [], teach: [], items: [], promptLang: 'es', targetLang: 'es' } as never;

  it('keeps one draft per player, for its key and its day, and drops it after 3 days', () => {
    const storage = new MapStorage();
    let now = 5_000_000;
    let day = '2026-12-21';
    const drafts = createLessonDrafts({ storage, now: () => now, today: () => day });
    drafts.saveDraft('p1', 'q-a', { plan, snapshot: { step: 3 } });
    expect(drafts.loadDraft('p1', 'q-a')).toEqual({ plan, snapshot: { step: 3 } });
    expect(drafts.loadDraft('p1', 'q-b')).toBeNull();
    expect(drafts.loadDraft('p2', 'q-a')).toBeNull();
    expect(storage.getItem(CONTENT_KEYS.draft('p1'))).toBeTruthy();

    // one per player: the newest replaces it
    drafts.saveDraft('p1', 'q-b', { plan, snapshot: 1 });
    expect(drafts.loadDraft('p1', 'q-a')).toBeNull();
    expect(drafts.loadDraft('p1', 'q-b')?.snapshot).toBe(1);

    // clear only when it is that lesson's
    drafts.clearDraft('p1', 'q-a');
    expect(drafts.loadDraft('p1', 'q-b')).not.toBeNull();
    drafts.clearDraft('p1');
    expect(drafts.loadDraft('p1', 'q-b')).toBeNull();

    // another game day: dropped
    drafts.saveDraft('p1', 'q-c', { plan, snapshot: 2 });
    day = '2026-12-22';
    expect(drafts.loadDraft('p1', 'q-c')).toBeNull();
    expect(storage.getItem(CONTENT_KEYS.draft('p1'))).toBeNull();

    // older than 3 days: dropped (even if the game day did not move)
    drafts.saveDraft('p1', 'q-d', { plan, snapshot: 3 });
    now += CONTENT_TIMING.draftMaxAgeMs + 1;
    expect(drafts.loadDraft('p1', 'q-d')).toBeNull();
  });

  it('finds a draft whose key was written when the key still held the number of questions', () => {
    const storage = new MapStorage();
    const drafts = createLessonDrafts({ storage, now: () => 1, today: () => 'd' });
    const older = '2026-12-20:study:0|mate-tablas|learn|8|mate-tablas/tabla-2/del-2';
    const newer = '2026-12-20:study:0|mate-tablas|learn|mate-tablas/tabla-2/del-2';
    drafts.saveDraft('p1', older, { plan, snapshot: 7 });
    expect(drafts.loadDraft('p1', newer)?.snapshot).toBe(7);
    expect(drafts.loadDraft('p1', older)?.snapshot).toBe(7);
    // another lesson is still another lesson
    expect(drafts.loadDraft('p1', '2026-12-20:study:1|mate-tablas|learn|mate-tablas/tabla-2/del-2')).toBeNull();
    expect(drafts.loadDraft('p1', '2026-12-20:study:0|mate-tablas|review|mate-tablas/tabla-2/del-2')).toBeNull();
    expect(drafts.loadDraft('p1', '2026-12-20:study:0|mate-tablas|learn|mate-tablas/tabla-3/del-3')).toBeNull();
    expect(drafts.loadDraft('p1', 'practice:mate-tablas')).toBeNull();
    // clearing with the new key removes the older draft; a practice key is never touched by the rule
    drafts.clearDraft('p1', '2026-12-20:study:1|mate-tablas|learn|mate-tablas/tabla-2/del-2');
    expect(drafts.loadDraft('p1', newer)).not.toBeNull();
    drafts.clearDraft('p1', newer);
    expect(drafts.loadDraft('p1', older)).toBeNull();
    drafts.saveDraft('p1', 'practice:mate-tablas', { plan, snapshot: 1 });
    expect(drafts.loadDraft('p1', 'practice:mate-tablas')?.snapshot).toBe(1);
    expect(drafts.loadDraft('p1', newer)).toBeNull();
  });

  it('survives a full storage and junk in it', () => {
    const storage = new MapStorage();
    storage.map.set(CONTENT_KEYS.draft('p1'), '{ junk');
    const drafts = createLessonDrafts({ storage, now: () => 1, today: () => 'd' });
    expect(drafts.loadDraft('p1', 'x')).toBeNull();
    storage.full = true;
    drafts.saveDraft('p1', 'x', { plan, snapshot: null });
    expect(drafts.loadDraft('p1', 'x')).toEqual({ plan, snapshot: null });
    expect(createLessonDrafts({ storage: null, now: () => 1, today: () => 'd' }).loadDraft('p1', 'x')).toBeNull();
  });
});
