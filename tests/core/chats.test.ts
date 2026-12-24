/** Pláticas en inglés: a chat opens with its lessons, today's two stay the same all day, and stamps, pearls and prizes are never lost or paid twice. */
import { describe, expect, it } from 'vitest';
import { chatDayKey, chatGoldKey, chatKey, chatsInfo, finishChat, friendChat, keepChats } from '../../src/core/chats';
import { CONFIG } from '../../src/core/config';
import { createGame } from '../../src/core/game';
import { createLearning } from '../../src/core/learning';
import { rideShelf } from '../../src/core/rides';
import { migrate } from '../../src/core/save/migrations';
import { surprisable } from '../../src/core/surprise';
import { wishable } from '../../src/core/wishes';
import type { Profile } from '../../src/core/types';
import { CATALOGS } from '../../src/data';
import type { Catalogs, ChatDef } from '../../src/data/schema';
import { AVATAR, createHarness, localMs, prof, type Harness } from './fixtures';

const C = CONFIG.chats, THINGS = CATALOGS.itemList.filter(i => i.sources.includes('friend') && !i.price).map(i => i.id);
const line = { en: 'Hi!', es: '¡Hola!' };
/** `<friend>-<n>` with the lessons it waits for. */
const made = (id: string, needs: string[] = []): ChatDef => ({ id, npc: id.split('-')[0]!, level: 1, title: id, needs, hello: line, turns: [], bye: line });
const data = (list: ChatDef[], prizes: Record<number, string> = {}): Catalogs => ({ ...CATALOGS, chats: { list, prizes } });
const start = (list: ChatDef[], prizes?: Record<number, string>): Harness => createHarness({ profiles: 1, data: data(list, prizes) });

const info = (h: Harness) => chatsInfo(prof(h), h.data, h.ctx().day);
const today = (h: Harness): string[] => info(h).today.map(c => c.id);
const chat = (h: Harness, id: string) => info(h).list.find(c => c.id === id)!;
const finish = (h: Harness, id: string, misses = 0) => h.run((s, ctx) => finishChat(s, ctx, h.pid(), id, misses));
const had = (h: Harness, id: string, misses = 0) => { const r = finish(h, id, misses); if (!r.ok) throw new Error(`${id}: ${r.error}`); return r.value; };
/** Anything that changes the player, as the game does it. */
const edit = (h: Harness, fn: (p: Profile) => void): void => h.run((s, ctx) => { const p = s.profiles[h.pid()]!, keep = keepChats(p, ctx.data, ctx.day); fn(p); keep(); });
const teach = (h: Harness, ...refs: string[]): void => edit(h, p => { for (const r of refs) p.learning.taught[r] = true; });

describe('the prizes of the passport', () => {
  it('are only won: no shop, no surprise present and no wish offers them', () => {
    const h = createHarness({ profiles: 1, data: CATALOGS }), prizes = Object.values(CATALOGS.chats!.prizes);
    expect(prizes).toHaveLength(4);
    const shelf = rideShelf(h.save, h.ctx(), h.pid()).map(e => e.item);
    for (const id of prizes) {
      const def = CATALOGS.items[id]!;
      expect([def.price ?? 0, surprisable(def), wishable(def), shelf.includes(id)], id).toEqual([0, false, false, false]);
    }
  });
});

describe('which chats are open', () => {
  it('each one when the last of its lessons was begun, all of them for the older player', () => {
    for (const c of CATALOGS.chats!.list) {
      const h = createHarness({ profiles: 1, data: CATALOGS });
      c.needs.forEach(n => { expect(chat(h, c.id).open, `${c.id} before ${n}`).toBe(false); expect(finish(h, c.id)).toEqual({ ok: false, error: 'locked' }); teach(h, n); });
      expect(chat(h, c.id).open, c.id).toBe(true);
    }
    const h = start([made('robin-1', ['a']), made('tito-1', ['b', 'c'])]);
    teach(h, 'b');
    expect(info(h).list.map(c => c.open)).toEqual([false, false]);
    edit(h, p => { p.stage = 'grande'; });
    expect(info(h).list.map(c => c.open)).toEqual([true, true]);
  });

  it('a stamp keeps its chat open, whatever happens to its lessons', () => {
    const h = start([made('robin-1', ['a'])]);
    teach(h, 'a'); had(h, 'robin-1');
    edit(h, p => { p.learning.taught = {}; p.stage = 'peque'; });
    expect(chat(h, 'robin-1')).toMatchObject({ open: true, times: 1 });
  });

  it('a save from before the chats, and one with broken numbers, open and play as if nothing had been had', () => {
    const list = [made('robin-1', ['a']), made('tito-1', ['b'])];
    const h = start(list);
    teach(h, 'a');
    edit(h, p => {
      (p as { stats: unknown }).stats = { [chatKey('robin-1')]: 'x', [chatGoldKey('robin-1')]: null, [chatDayKey('robin-1')]: -4, [chatKey('tito-1')]: NaN, 'chat:pick:tito-1': {} };
      (p.learning.taught as Record<string, unknown>).b = 'yes';
    });
    const before = info(h);
    expect(before).toMatchObject({ stamps: 0, golden: 0 });
    expect(before.list.map(c => [c.open, c.times, c.gold, c.done])).toEqual([[true, 0, false, false], [false, 0, false, false]]);
    h.save = migrate(JSON.parse(JSON.stringify(h.save)), h.now)!;
    expect(info(h).list.map(c => [c.open, c.times])).toEqual([[true, 0], [false, 0]]);
    expect(had(h, 'robin-1')).toMatchObject({ first: true, stamps: 1 });
    expect(prof(h).stats[chatKey('robin-1')]).toBe(1);
  });
});

describe('the two of the day', () => {
  const LIST = ['robin-1', 'mimi-1', 'mimi-2', 'castor-1', 'tito-1', 'robin-2'].map(id => made(id));

  it('the first without a stamp, one a friend, only where one can go, and none while none is open', () => {
    expect(today(start(LIST))).toEqual(['robin-1', 'mimi-1']);
    expect(today(start([made('mimi-1'), made('mimi-2')]))).toEqual(['mimi-1']);
    expect(today(start([made('robin-1', ['a'])]))).toEqual([]);
    expect(friendChat(prof(start([made('robin-1', ['a'])])), info(start([made('robin-1', ['a'])])), 'robin')).toBeNull();
    const far = CATALOGS.npcList.filter(n => n.island !== 'shimu'), h = start([...far.map(n => made(`${n.id}-1`)), made('robin-1')]);
    expect(far.length).toBeGreaterThan(0);
    expect(today(h)).toEqual(['robin-1']);
    expect(chat(h, `${far[0]!.id}-1`)).toMatchObject({ open: true, near: false });
    edit(h, p => { p.islands.unlocked.push(far[0]!.island); });
    expect(today(h)).toHaveLength(2); // there was a place left
  });

  it('stay the same all day: had once and again, others from the passport, lessons begun, islands opened', () => {
    const h = start([made('luna-1', ['new']), ...LIST]);
    const two = today(h);
    expect(two).toEqual(['robin-1', 'mimi-1']);
    for (const id of ['tito-1', 'robin-1', 'robin-1', 'mimi-2', 'castor-1', 'mimi-1', 'mimi-1', 'robin-2']) { had(h, id); expect(today(h), id).toEqual(two); }
    teach(h, 'new');
    edit(h, p => { p.islands.unlocked = CATALOGS.islands.map(i => i.id); });
    expect(today(h)).toEqual(two);
    expect(info(h).today.every(c => c.done)).toBe(true);
    h.advanceDays(1);
    expect(today(h)[0]).toBe('luna-1');
  });

  it('one new and one old one: having the new one does not change the old one', () => {
    for (let d = 0; d < 6; d++) {
      const h = start(LIST);
      LIST.slice(0, -1).forEach(c => had(h, c.id));
      h.advanceDays(1 + d);
      const two = today(h);
      expect(two).toContain('robin-2');
      expect(two).toHaveLength(2);
      had(h, 'robin-2'); had(h, two.find(i => i !== 'robin-2')!);
      expect(today(h)).toEqual(two);
    }
  });

  it('a chat that opens while there is a place takes it at once, and keeps it', () => {
    const h = start([made('luna-1', ['later']), made('tito-1', ['soon']), made('robin-1')]);
    expect(today(h)).toEqual(['robin-1']);
    teach(h, 'soon');
    expect(today(h)).toEqual(['tito-1', 'robin-1']);
    teach(h, 'later');
    expect(today(h)).toEqual(['tito-1', 'robin-1']);
  });

  it('with every stamp won, two old ones of different friends, others each day, and each chat has its turn', () => {
    for (const list of [LIST, LIST.slice(0, 3), LIST.slice(0, 4), CATALOGS.chats!.list, CATALOGS.npcList.flatMap(n => [1, 2, 3].map(k => made(`${n.id}-${k}`)))]) {
      const h = start(list);
      edit(h, p => { p.stage = 'grande'; p.islands.unlocked = CATALOGS.islands.map(i => i.id); for (const c of list) p.stats[chatKey(c.id)] = 1; });
      h.advanceDays(1);
      const friends = new Set(list.map(c => c.npc)).size, seen = new Set<string>();
      let last = '';
      for (let d = 0; d < 60; d++, h.advanceDays(1)) {
        const two = info(h).today;
        expect(two).toHaveLength(Math.min(2, friends));
        expect(new Set(two.map(c => c.npc)).size).toBe(two.length);
        const key = two.map(c => c.id).sort().join();
        if (list.length > 2) expect(key, `${list.length} chats, day ${d}`).not.toBe(last);
        last = key;
        two.forEach(c => seen.add(c.id));
      }
      expect([...seen].sort()).toEqual(list.map(c => c.id).sort());
    }
  });

  it('the friend offers the one of today, then a new one, then the one had longest ago', () => {
    const h = start(LIST), his = () => friendChat(prof(h), info(h), 'mimi')!.id;
    expect(his()).toBe('mimi-1'); had(h, 'mimi-1');
    expect(his()).toBe('mimi-2'); h.advanceDays(1); had(h, 'mimi-2');
    expect(his()).toBe('mimi-1');
  });
});

describe('what a chat pays', () => {
  const LIST = ['robin-1', 'mimi-1', 'tito-1', 'castor-1'].map(id => made(id));

  it('the first time once, one of the two again once a day, and nothing after', () => {
    const h = start(LIST), pearls = (): number => prof(h).wallet.pearls, first = { pearls: C.first.pearls, xp: C.first.xp, friendship: { npc: 'robin', points: C.first.friendship } };
    edit(h, p => { p.level = CONFIG.levels.max; p.xp = 1e7; }); // (a new level would pay pearls of its own)
    const from = pearls(), xp = prof(h).xp, points = prof(h).friends.robin?.points ?? 0;
    expect(had(h, 'robin-1')).toMatchObject({ first: true, reward: first, stamps: 1 });
    expect([pearls() - from, prof(h).xp - xp, prof(h).friends.robin!.points - points]).toEqual([C.first.pearls, C.first.xp, C.first.friendship]);
    expect(had(h, 'robin-1')).toMatchObject({ first: false, reward: null, stamps: 1 });
    expect(had(h, 'tito-1').reward?.pearls).toBe(C.first.pearls); // not of today, but its first time
    had(h, 'mimi-1'); had(h, 'castor-1');
    for (let d = 0; d < 5; d++) {
      h.advanceDays(1);
      const two = today(h), was = pearls();
      for (const c of LIST) for (let k = 0; k < 3; k++) expect(had(h, c.id).reward, `day ${d}, ${c.id}, time ${k}`).toEqual(k === 0 && two.includes(c.id) ? { pearls: C.again.pearls, xp: C.again.xp } : null);
      expect(pearls() - was).toBe(2 * C.again.pearls);
    }
  });

  it('the stamp and its gold ink never go back', () => {
    const h = start(LIST);
    expect(had(h, 'robin-1', C.goldMisses + 1)).toMatchObject({ first: true, gold: false, goldNow: false });
    expect(had(h, 'robin-1', C.goldMisses)).toMatchObject({ gold: true, goldNow: true });
    expect(had(h, 'robin-1', 30)).toMatchObject({ gold: true, goldNow: false });
    expect(info(h)).toMatchObject({ stamps: 1, golden: 1 });
  });

  it('says no without changing anything', () => {
    const h = start([...LIST, made('luna-1', ['a'])]);
    edit(h, p => { p.stats.playSeconds = 30; });
    expect(Object.keys(prof(h).stats).filter(k => k.startsWith('chat'))).toEqual([]); // playing on is not progress
    const before = JSON.stringify(h.save);
    for (const [id, misses, error] of [['nadie-1', 0, 'not_found'], ['__proto__', 0, 'not_found'], ['luna-1', 0, 'locked'], ['robin-1', -1, 'invalid'], ['robin-1', 1.5, 'invalid'], ['robin-1', NaN, 'invalid']] as const) expect(finish(h, id, misses)).toEqual({ ok: false, error });
    expect(h.run((s, ctx) => finishChat(s, ctx, 'nobody', 'robin-1', 0))).toEqual({ ok: false, error: 'not_found' });
    expect(JSON.stringify(h.save)).toBe(before);
  });
});

describe('what the passport brings', () => {
  const LIST = ['robin-1', 'mimi-1', 'tito-1', 'castor-1'].map(id => made(id)), [A, B] = THINGS as [string, string];

  it('each thing once, with its stamp', () => {
    const h = start(LIST, { 2: A, 4: B });
    expect(info(h).next).toEqual({ at: 2, item: A, left: 2 });
    expect(LIST.map(c => [had(h, c.id).prize, had(h, c.id).prize])).toEqual([[null, null], [A, null], [null, null], [B, null]]);
    expect([prof(h).inventory[A], prof(h).inventory[B], info(h).next]).toEqual([1, 1, null]);
    edit(h, p => { delete p.inventory[A]; }); // even without it, it is not given again
    h.advanceDays(1);
    expect(LIST.map(c => had(h, c.id).prize)).toEqual([null, null, null, null]);
  });

  it('one that was missed comes later, one at a time; one that is theirs already, or that does not exist, is passed over', () => {
    const h = start(LIST);
    had(h, 'robin-1'); had(h, 'mimi-1'); had(h, 'tito-1');
    h.data = data(LIST, { 1: A, 2: 'no_such_thing', 3: B });
    expect([had(h, 'robin-1').prize, had(h, 'robin-1').prize, had(h, 'robin-1').prize]).toEqual([A, B, null]);
    const own = start(LIST, { 1: A, 2: B });
    edit(own, p => { p.inventory[A] = 1; });
    expect([had(own, 'robin-1').prize, had(own, 'mimi-1').prize]).toEqual([null, B]);
    expect(prof(own).inventory[A]).toBe(1);
  });
});

describe('a clock that goes back', () => {
  it('a day before 1970 neither breaks the two nor pays twice', () => {
    const h = start(['robin-1', 'mimi-1', 'tito-1'].map(id => made(id)));
    h.at(1969, 12, 30);
    expect(info(h).list.some(c => c.done)).toBe(false);
    had(h, 'robin-1'); had(h, 'mimi-1'); had(h, 'tito-1');
    expect(today(h)).toEqual(['robin-1', 'mimi-1']);
    expect(had(h, 'robin-1').reward).toBeNull();
  });

  it('in the whole game: a glitch pays nothing twice, and after a real correction the stamps are all there', () => {
    const DAY = 86_400_000, t0 = localMs(2026, 12, 23, 10);
    let now = t0;
    const list = [made('luna-1', ['p/u/s']), made('robin-1'), made('mimi-1'), made('tito-1')];
    const g = createGame({ storage: null, data: data(list), learning: createLearning(), clock: { now: () => now }, scheduler: null, strict: true } as never);
    const made1 = g.actions.createProfile({ name: 'Uno', avatar: AVATAR });
    if (!made1.ok) throw new Error(made1.error);
    g.actions.selectProfile(made1.value); g.actions.completeSetup();
    const me = () => g.store.get().profiles[made1.value]!, two = () => chatsInfo(me(), g.data, g.env().day).today.map(c => c.id);
    expect(two()).toEqual(['robin-1', 'mimi-1']);
    expect(g.actions.markTaught('p/u/s').ok).toBe(true);
    expect(two()).toEqual(['robin-1', 'mimi-1']); // the lesson of today opens luna-1 tomorrow
    const pay = (id: string) => { const r = g.actions.finishChat(id, 0); if (!r.ok) throw new Error(r.error); return r.value.reward?.pearls ?? 0; };
    expect([pay('robin-1'), pay('mimi-1')]).toEqual([C.first.pearls, C.first.pearls]);
    now = t0 - DAY; g.actions.tick();
    expect(two()).toEqual(['robin-1', 'mimi-1']);
    expect([pay('robin-1'), pay('mimi-1')]).toEqual([0, 0]);
    // the clock was a year ahead and is put right
    now = t0 + 365 * DAY; g.actions.tick();
    expect(two()).toContain('luna-1');
    pay('luna-1');
    now = t0 + DAY; g.actions.tick();
    now += CONFIG.limits.clockBackGraceMs + 1000; g.actions.tick();
    expect(two()).toHaveLength(2);
    expect(two()).toContain('tito-1');
    expect(pay('tito-1')).toBe(C.first.pearls);
    expect(chatsInfo(me(), g.data, g.env().day)).toMatchObject({ stamps: 4, golden: 4 });
    expect(pay('luna-1')).toBeLessThanOrEqual(C.again.pearls);
  });
});
