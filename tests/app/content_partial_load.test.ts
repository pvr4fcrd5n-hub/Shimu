/**
 * The real loader with a PARTIAL library for a while, and what "an open lesson whose content is gone
 * goes" does to today's open lessons: a pack the index still lists but that could not be loaded is
 * not gone (its lessons wait), a pack the index no longer lists is; the lesson on screen stays until
 * its screen closes.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { createGame, createManualClock } from '../../src/core/game';
import { createLearning } from '../../src/core/learning';
import { lessonPlayable } from '../../src/core/quests';
import { createRng, seedFrom } from '../../src/core/util/rng';
import type { ContentIndex, ProfileId, StudyQuest } from '../../src/core/types';
import { CONTENT_KEYS, createContentLoader, lessonsOnScreen, onLessonLeft, type ContentFetch, type StorageLike } from '../../src/app/content';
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

function server() {
  const routes = new Map<string, { body: string } | 'fail'>();
  const index = shippedIndex() as unknown as ContentIndex;
  routes.set('content/index.json', { body: JSON.stringify(index) });
  for (const p of shippedPacks()) routes.set(`content/packs/${p.id}.json`, { body: JSON.stringify(p) });
  const fetch: ContentFetch = async url => {
    const r = routes.get(url);
    if (!r || r === 'fail') return { ok: false, status: 404, text: async () => 'not found' };
    return { ok: true, status: 200, text: async () => r.body };
  };
  return { fetch, routes, index };
}

function family() {
  const learning = createLearning([]);
  const clock = createManualClock(localMs(2026, 12, 21, 9));
  const game = createGame({ storage: new MemoryStorage(), data: CATALOGS, clock, seed: 3, scheduler: null, strict: true, learning });
  const luna = expectOk(game.actions.createProfile({ name: 'Luna', avatar: AV, stage: 'peque' }));
  return { learning, game, luna };
}

const openStudy = (g: ReturnType<typeof family>['game'], pid: ProfileId) =>
  g.store.get().profiles[pid]!.day.quests.filter((q): q is StudyQuest => q.kind === 'study' && q.status === 'open');

/** The lesson can be played now: playable for the planner, and its session really has questions. */
function builds(f: ReturnType<typeof family>, q: StudyQuest): boolean {
  const p = f.game.store.get().profiles[f.luna]!;
  const plan = f.learning.buildSession(p, q, f.game.env().day, createRng(seedFrom('lesson', q.id)));
  return lessonPlayable(f.learning, q) && plan.items.length + plan.teach.length > 0;
}

describe('a partial library from the real loader', () => {
  it('storage full + a relaunch where one pack request fails: the lesson waits, and plays when the pack is back', async () => {
    const storage = new MapStorage();
    storage.full = true; // quota: packs live in memory only
    const srv = server();
    const f = family();
    // launch 1
    await createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage, now: () => 1 }).refresh();
    const first = openStudy(f.game, f.luna);
    expect(first.length).toBeGreaterThan(0);
    const victim = first[0]!;
    // launch 2 (new page: no memory copies); that one pack request fails
    srv.routes.set(`content/packs/${victim.packId}.json`, 'fail');
    const l2 = createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage, now: () => 2 });
    await l2.refresh();
    expect(l2.get().state).toBe('offline');
    expect(f.learning.lib.pack(victim.packId)).toBeUndefined();
    expect(f.learning.lib.missing(victim.packId)).toBe(true);
    const second = openStudy(f.game, f.luna);
    expect(second).toEqual(first); // nothing thrown away, nothing replaced on its account
    // a minute later (wake / next launch) the pack is back: the same lesson plays
    srv.routes.set(`content/packs/${victim.packId}.json`, { body: JSON.stringify(shippedPacks().find(p => p.id === victim.packId)) });
    const l3 = createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage, now: () => 3 });
    await l3.refresh();
    expect(l3.get().state).toBe('ready');
    expect(f.learning.lib.missing(victim.packId)).toBe(false);
    const third = openStudy(f.game, f.luna);
    expect(third).toEqual(second); // stable, no flapping
    expect(builds(f, third.find(q => q.id === victim.id)!)).toBe(true);
  });

  it('the same loader: a failed pack request, then a refresh that brings it, feeds the engine again', async () => {
    const storage = new MapStorage();
    storage.full = true;
    const srv = server();
    const f = family();
    const loader = createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage, now: () => 1 });
    await loader.refresh();
    const victim = openStudy(f.game, f.luna)[0]!;
    // a new page with nothing stored; its first load cannot get that pack
    const l2 = createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage: new MapStorage(), now: () => 2 });
    srv.routes.set(`content/packs/${victim.packId}.json`, 'fail');
    await l2.refresh();
    expect(f.learning.lib.missing(victim.packId)).toBe(true);
    expect(openStudy(f.game, f.luna).some(q => q.id === victim.id)).toBe(true);
    srv.routes.set(`content/packs/${victim.packId}.json`, { body: JSON.stringify(shippedPacks().find(p => p.id === victim.packId)) });
    await l2.refresh(); // same packs as before minus nothing: only the missing list changed
    expect(f.learning.lib.missing(victim.packId)).toBe(false);
    expect(builds(f, openStudy(f.game, f.luna).find(q => q.id === victim.id)!)).toBe(true);
  });

  it('the same loader: a late pack that then leaves the index is gone (only the missing list changed)', async () => {
    const srv = server();
    const f = family();
    await createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage: new MapStorage(), now: () => 1 }).refresh();
    const victim = openStudy(f.game, f.luna)[0]!;
    const loader = createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage: new MapStorage(), now: () => 2 });
    srv.routes.set(`content/packs/${victim.packId}.json`, 'fail');
    await loader.refresh();
    expect(openStudy(f.game, f.luna).some(q => q.id === victim.id)).toBe(true);
    // the same packs load, and the late one is no longer listed
    srv.index.packs = srv.index.packs.filter(p => p.id !== victim.packId);
    srv.routes.set('content/index.json', { body: JSON.stringify(srv.index) });
    await loader.refresh();
    expect(f.learning.lib.missing(victim.packId)).toBe(false);
    expect(openStudy(f.game, f.luna).some(q => q.id === victim.id)).toBe(false);
  });

  it('a pack that comes back broken and has no stored copy is listed-but-missing: its lesson waits', async () => {
    const storage = new MapStorage();
    const srv = server();
    const f = family();
    await createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage, now: () => 1 }).refresh();
    const before = openStudy(f.game, f.luna);
    const victim = before[0]!;
    storage.map.delete(CONTENT_KEYS.pack(victim.packId));
    const entry = srv.index.packs.find(p => p.id === victim.packId)!;
    srv.routes.set(`content/${entry.file}`, { body: '{"id":"broken"}' });
    await createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage, now: () => 2 }).refresh();
    expect(f.learning.lib.missing(victim.packId)).toBe(true);
    expect(openStudy(f.game, f.luna)).toEqual(before);
  });

  it('a stored copy at an older version is used when the new version cannot be fetched: nothing is replaced', async () => {
    const storage = new MapStorage();
    const srv = server();
    const f = family();
    await createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage, now: () => 1 }).refresh();
    const before = JSON.stringify(openStudy(f.game, f.luna));
    const victim = openStudy(f.game, f.luna)[0]!;
    const entry = srv.index.packs.find(p => p.id === victim.packId)!;
    entry.version += 1;
    srv.routes.set('content/index.json', { body: JSON.stringify(srv.index) });
    srv.routes.set(`content/${entry.file}`, 'fail');
    await createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage, now: () => 2 }).refresh();
    expect(JSON.stringify(openStudy(f.game, f.luna))).toBe(before);
  });

  it('a stored copy the app no longer accepts + the new version 404: the lesson waits, and plays when the pack is back', async () => {
    const storage = new MapStorage();
    const srv = server();
    const f = family();
    await createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage, now: () => 1 }).refresh();
    const before = openStudy(f.game, f.luna);
    const victim = before[0]!;
    storage.map.set(CONTENT_KEYS.pack(victim.packId), '{"id":"broken"}');
    const entry = srv.index.packs.find(p => p.id === victim.packId)!;
    srv.routes.set(`content/${entry.file}`, 'fail');
    await createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage, now: () => 2 }).refresh();
    expect(openStudy(f.game, f.luna)).toEqual(before);
    srv.routes.set(`content/${entry.file}`, { body: JSON.stringify(shippedPacks().find(p => p.id === victim.packId)) });
    await createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage, now: () => 3 }).refresh();
    expect(openStudy(f.game, f.luna)).toEqual(before);
    expect(builds(f, openStudy(f.game, f.luna).find(q => q.id === victim.id)!)).toBe(true);
  });

  it('a pack the index no longer lists is gone: its open lesson goes (another one when the plan has it)', async () => {
    const storage = new MapStorage();
    const srv = server();
    const f = family();
    await createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage, now: () => 1 }).refresh();
    const victim = openStudy(f.game, f.luna)[0]!;
    srv.index.packs = srv.index.packs.filter(p => p.id !== victim.packId);
    srv.routes.set('content/index.json', { body: JSON.stringify(srv.index) });
    await createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage, now: () => 2 }).refresh();
    expect(f.learning.lib.missing(victim.packId)).toBe(false);
    expect(openStudy(f.game, f.luna).some(q => q.id === victim.id)).toBe(false);
    for (const q of openStudy(f.game, f.luna)) expect(builds(f, q)).toBe(true);
  });

  it('offline launch with every stored copy: nothing changes; offline with nothing stored: nothing changes', async () => {
    const storage = new MapStorage();
    const srv = server();
    const f = family();
    await createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage, now: () => 1 }).refresh();
    const before = JSON.stringify(openStudy(f.game, f.luna));
    const down: ContentFetch = async () => { throw new TypeError('Failed to fetch'); };
    await createContentLoader({ game: f.game, learning: f.learning, fetch: down, storage, now: () => 2 }).refresh();
    expect(JSON.stringify(openStudy(f.game, f.luna))).toBe(before);
    f.learning.setPacks([]);
    await createContentLoader({ game: f.game, learning: f.learning, fetch: down, storage: new MapStorage(), now: () => 3 }).refresh();
    expect(JSON.stringify(openStudy(f.game, f.luna))).toBe(before);
  });
});

describe('the lesson on screen and the loader', () => {
  async function leaving() {
    const storage = new MapStorage();
    const srv = server();
    const f = family();
    let screen: string[] = [];
    const loader = createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage, now: () => 1, inUse: () => screen });
    await loader.refresh();
    const victim = openStudy(f.game, f.luna)[0]!;
    return { srv, f, loader, victim, setScreen: (ids: string[]) => { screen = ids; } };
  }

  it('a refresh that takes the pack away keeps the lesson on screen; offer() after it closes removes it', async () => {
    const { srv, f, loader, victim, setScreen } = await leaving();
    setScreen([victim.id]);
    srv.index.packs = srv.index.packs.filter(p => p.id !== victim.packId);
    srv.routes.set('content/index.json', { body: JSON.stringify(srv.index) });
    await loader.refresh();
    expect(openStudy(f.game, f.luna).some(q => q.id === victim.id)).toBe(true);
    setScreen([]);
    loader.offer();
    expect(openStudy(f.game, f.luna).some(q => q.id === victim.id)).toBe(false);
    for (const q of openStudy(f.game, f.luna)) expect(builds(f, q)).toBe(true);
  });

  it('offer() after leaving a normal lesson changes nothing (the very same save)', async () => {
    const { f, loader, victim, setScreen } = await leaving();
    setScreen([victim.id]);
    loader.offer();
    const before = f.game.store.get();
    setScreen([]);
    loader.offer();
    expect(f.game.store.get()).toBe(before);
  });

  it('an inUse that throws or returns junk is ignored', async () => {
    const srv = server();
    const f = family();
    const loader = createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage: new MapStorage(), now: () => 1, inUse: () => { throw new Error('x'); } });
    await loader.refresh();
    expect(openStudy(f.game, f.luna).length).toBeGreaterThan(0);
    const l2 = createContentLoader({ game: f.game, learning: f.learning, fetch: srv.fetch, storage: new MapStorage(), now: () => 2, inUse: () => [3, null] as never });
    await l2.refresh();
    expect(l2.get().state).toBe('ready');
  });

  it('lessonsOnScreen reads the quests of the lesson screens of a UI stack', () => {
    expect(lessonsOnScreen([])).toEqual([]);
    expect(lessonsOnScreen([
      { id: 'quests', props: { tab: 'study' } },
      { id: 'lesson', props: { quest: 'd:study:0' } },
      { id: 'lesson', props: { practice: { packId: 'x' } } },
      { id: 'lesson', props: { quest: 'd:study:0' } },
      { id: 'lesson' },
    ])).toEqual(['d:study:0']);
  });

  it('onLessonLeft calls back once when a lesson screen closes, never for other screens', () => {
    type S = { stack: { id: string; props?: unknown }[] };
    let state: S = { stack: [] };
    const subs = new Set<(s: S) => void>();
    const ui = { get: () => state, subscribe: (fn: (s: S) => void) => { subs.add(fn); return () => subs.delete(fn); } };
    const set = (stack: S['stack']) => { state = { stack }; for (const fn of subs) fn(state); };
    let calls = 0;
    const off = onLessonLeft(ui, () => { calls++; });
    set([{ id: 'quests' }]);
    set([{ id: 'quests' }, { id: 'lesson', props: { quest: 'a' } }]);
    expect(calls).toBe(0);
    set([{ id: 'quests' }, { id: 'lesson', props: { quest: 'a' } }, { id: 'sheet' }]);
    set([{ id: 'quests' }, { id: 'lesson', props: { quest: 'a' } }]);
    expect(calls).toBe(0);
    set([{ id: 'quests' }]); // back / leave dialog / Android back
    expect(calls).toBe(1);
    set([]);
    expect(calls).toBe(1);
    set([{ id: 'lesson', props: { quest: 'b' } }]);
    set([]); // home()
    expect(calls).toBe(2);
    set([{ id: 'lesson', props: { practice: {} } }]);
    set([]); // extra practice has no quest: nothing to re-offer
    expect(calls).toBe(2);
    off();
    set([{ id: 'lesson', props: { quest: 'c' } }]);
    set([]);
    expect(calls).toBe(2);
  });
});
