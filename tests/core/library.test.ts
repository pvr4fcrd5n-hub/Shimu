/** Biblioteca Mágica: reading, runaway books, the shelf prize, Aventuras, the selector and saved data. */
import { describe, expect, it } from 'vitest';
import { catchBook, finishStory, storyOpen, wildBook } from '../../src/core/library';
import { library } from '../../src/core/selectors';
import { migrate, normalizeLibrary } from '../../src/core/save/migrations';
import { ensureDay, pickIslandQuests } from '../../src/core/quests';
import { CONFIG } from '../../src/core/config';
import { SAVE_VERSION, type IslandQuest, type SaveFile } from '../../src/core/types';
import { CATALOGS } from '../../src/data';
import type { Catalogs } from '../../src/data/schema';
import type { StoryMeta } from '../../src/data/stories/types';
import { createHarness, localMs, prof, type Harness } from './fixtures';

const C = CONFIG.library;
const cover = { color: '#000000', trim: '#ffffff', emblem: 'star' } as const;
const story = (id: string, level: 1 | 2 | 3, wild?: boolean): StoryMeta => ({ id, title: id, english: id, shelf: 's', level, cover, ...(wild ? { wild } : {}) });
const D: Catalogs = {
  ...CATALOGS,
  library: {
    shelves: [{ id: 's', name: 'Estante', prize: 'fu_cauldron' }],
    stories: [story('a', 1), story('b', 2), story('c', 3), story('w', 1, true), story('x', 1, true)],
  },
};

function harness(data: Catalogs = D): Harness {
  const h = createHarness({ profiles: 1, now: localMs(2027, 3, 1, 10), data });
  h.run((s, ctx) => {
    ensureDay(s, ctx, h.pid());
    const p = s.profiles[h.pid()];
    p.day.quests = p.day.quests.filter(q => q.kind !== 'island'); // no Aventura pays in the middle
  });
  return h;
}
const finish = (h: Harness, id: string, right = 0, of = 2) => h.run((s, ctx) => finishStory(s, ctx, h.pid(), id, right, of));
const grab = (h: Harness, id: string) => h.run((s, ctx) => catchBook(s, ctx, h.pid(), id));
const value = <T>(r: { ok: true; value: T } | { ok: false; error: string }): T => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const info = (h: Harness) => library(h.save, { data: h.ctx().data, day: h.ctx().day }, h.pid());

describe('finishStory', () => {
  it('pays by level the first time, with the perfect bonus only when there were questions', () => {
    const h = harness();
    expect(value(finish(h, 'a', 1))).toMatchObject({ first: true, times: 1, perfect: false, reward: C.first[1] });
    expect(value(finish(h, 'b', 3, 3))).toMatchObject({ perfect: true, reward: { ...C.first[2], pearls: C.first[2].pearls + C.perfect.pearls } });
    expect(value(finish(h, 'c', 0, 0))).toMatchObject({ perfect: false, reward: C.first[3] });
    expect(prof(h).library!.read.b).toEqual({ n: 1, last: h.ctx().day, right: 3, of: 3 });
    expect(prof(h).stats.stories).toBe(3);
  });

  it('pays a re-read once a day per story and for at most two stories a day', () => {
    const h = harness();
    for (const id of ['a', 'b', 'c']) finish(h, id);
    expect(value(finish(h, 'a', 2)).reward).toEqual(C.again);
    expect(value(finish(h, 'a')).reward).toEqual({});
    expect(value(finish(h, 'b')).reward).toEqual(C.again);
    expect(value(finish(h, 'c'))).toMatchObject({ reward: {}, times: 2 });
    h.advanceDays(1);
    expect(value(finish(h, 'c')).reward).toEqual(C.again);
    h.run(s => { s.profiles[h.pid()].library!.read.c.n = C.maxCount; });
    expect(value(finish(h, 'c')).times).toBe(C.maxCount);
  });

  it('every failure leaves the save as it was', () => {
    const h = harness();
    const before = structuredClone(h.save);
    const cases: [string, number, number, string][] = [
      ['nope', 0, 0, 'not_found'], ['w', 0, 0, 'locked'],
      ['a', 3, 2, 'invalid'], ['a', -1, 2, 'invalid'], ['a', 0.5, 2, 'invalid'], ['a', 0, C.maxQuestions + 1, 'invalid'],
    ];
    for (const [id, right, of, error] of cases) expect(finish(h, id, right, of), `${id} ${right}/${of}`).toEqual({ ok: false, error });
    expect(h.run((s, ctx) => finishStory(s, ctx, 'nobody', 'a', 0, 0))).toEqual({ ok: false, error: 'not_found' });
    expect(h.save).toEqual(before);
  });

  it('pays the shelf prize once, when every story of the shelf was read', () => {
    const h = harness();
    for (const id of ['a', 'b', 'c']) expect(value(finish(h, id)).shelfDone).toBeNull();
    grab(h, 'w'); finish(h, 'w'); h.advanceDays(1); grab(h, 'x');
    const last = value(finish(h, 'x'));
    expect(last).toMatchObject({ shelfDone: 's', prize: 'fu_cauldron' });
    expect(last.reward).toMatchObject({ items: [{ item: 'fu_cauldron', qty: 1 }], boxes: C.shelfBoxes });
    expect(value(finish(h, 'x'))).toMatchObject({ shelfDone: null, prize: null });
    expect(prof(h).inventory.fu_cauldron).toBe(1);
  });

  it('gives only the box when the prize item is not in the catalog', () => {
    const h = harness({ ...D, library: { stories: [story('a', 1)], shelves: [{ id: 's', name: 'E', prize: 'fu_not_yet' }] } });
    const r = value(finish(h, 'a'));
    expect(r).toMatchObject({ shelfDone: 's', prize: null, reward: { boxes: C.shelfBoxes } });
    expect(r.reward.items).toBeUndefined();
  });
});

describe('runaway books', () => {
  it('one flies after the first story, is caught once, and the next one waits for tomorrow', () => {
    const h = harness();
    const flying = () => wildBook(prof(h), D, h.ctx().day)?.id ?? null;
    expect(flying()).toBeNull();
    expect(grab(h, 'w')).toEqual({ ok: false, error: 'locked' });
    finish(h, 'a');
    expect(flying()).toBe('w');
    expect(grab(h, 'x')).toEqual({ ok: false, error: 'locked' });
    expect(grab(h, 'nope')).toEqual({ ok: false, error: 'not_found' });
    expect(value(grab(h, 'w'))).toEqual({ story: 'w', reward: C.caught });
    expect(storyOpen(prof(h), D, 'w')).toBe(true);
    expect(storyOpen(prof(h), D, 'x')).toBe(false);
    expect(flying()).toBeNull();
    h.advanceDays(1);
    expect(flying()).toBe('x');
  });
});

describe('Aventuras', () => {
  const quest = (h: Harness, type: 'story' | 'book', target: number): IslandQuest => ({
    id: `q_${type}`, day: h.ctx().day, kind: 'island', title: type, icon: 'book', status: 'open', reward: { pearls: 1 }, order: 9,
    template: type, island: 'shimu', goal: { type, count: target }, progress: 0, target,
  });

  it('count finished stories and caught books', () => {
    const h = harness();
    h.run(s => { s.profiles[h.pid()].day.quests.push(quest(h, 'story', 2), quest(h, 'book', 1)); });
    const status = (id: string) => prof(h).day.quests.find(q => q.id === id)!.status;
    finish(h, 'a');
    expect(status('q_story')).toBe('open');
    finish(h, 'a');
    expect(status('q_story')).toBe('done');
    grab(h, 'w');
    expect(status('q_book')).toBe('done');
  });

  it('are still there after a reload', () => {
    const h = harness();
    h.run(s => { s.profiles[h.pid()].day.quests.push(quest(h, 'story', 2), quest(h, 'book', 1)); });
    const back = migrate(JSON.parse(JSON.stringify(h.save)), h.now)!.profiles[h.pid()];
    expect(back.day.quests.map(q => q.id)).toEqual(expect.arrayContaining(['q_story', 'q_book']));
  });

  it('only ask to catch a book on a day one is flying', () => {
    const only = { ...D, questTemplates: D.questTemplates.filter(t => t.goal.type === 'book') };
    const h = harness(only);
    const offered = () => h.run((s, ctx) => pickIslandQuests(ctx, s.profiles[h.pid()], ctx.day, [])).length;
    expect(offered()).toBe(0);
    finish(h, 'a');
    expect(offered()).toBe(1);
  });
});

describe('library selector', () => {
  it('shows what is open, read and what reading pays; empty without a catalog', () => {
    const h = harness();
    finish(h, 'a', 2);
    const v = info(h);
    expect(v).toMatchObject({ read: 1, total: 5, wild: 'w' });
    const [a, b, , w] = v.shelves[0].stories;
    expect(a).toMatchObject({ times: 1, right: 2, of: 2, last: h.ctx().day, open: true, pays: C.again });
    expect(b).toMatchObject({ times: 0, last: null, pays: C.first[2] });
    expect(w).toMatchObject({ open: false, wild: true });
    const { library: _none, ...bare } = D;
    expect(library(h.save, { data: bare, day: h.ctx().day }, h.pid())).toEqual({ shelves: [], read: 0, total: 0, wild: null });
  });
});

describe('saved data', () => {
  const roundTrip = (s: SaveFile, now: number) => migrate(JSON.parse(JSON.stringify(s)), now)!;

  it('a version 7 save with pet, potions, garden and house opens unchanged except the version', () => {
    const h = harness();
    h.run(s => {
      const p = s.profiles[h.pid()];
      p.pet = {
        species: 'ranita', variant: 1, name: 'Lola', stage: 'pet', eggFrom: 0, born: '2027-02-01', needs: { food: 50, clean: 60, fun: 70 },
        at: h.now, bond: 12, outfit: {}, today: { day: '2027-03-01', feed: 1, bath: 0, play: 0, pat: 0, gift: false },
      };
      p.potions = { made: { po_burbujas: 2 }, on: null, prizes: [0], paid: null };
      p.world.room.size = CONFIG.room.sizes[CONFIG.room.sizes.length - 1];
      p.world.garden = { ...p.world.garden!, placed: [] };
    });
    const now = roundTrip(h.save, h.now);
    const old = JSON.parse(JSON.stringify(now));
    old.v = 7;
    const back = migrate(old, h.now)!;
    expect(back).toEqual({ ...now, v: SAVE_VERSION });
    expect(back.profiles[h.pid()].pet!.name).toBe('Lola');
    expect('library' in back.profiles[h.pid()]).toBe(false);
  });

  it('a library survives a round trip', () => {
    const h = harness();
    finish(h, 'a', 2); grab(h, 'w'); finish(h, 'a');
    expect(roundTrip(h.save, h.now).profiles[h.pid()].library).toEqual(prof(h).library);
  });

  it('repairs a damaged library, keeping stories read and ids it does not know', () => {
    expect(normalizeLibrary({
      read: { future: { n: -3, last: 'ayer', right: 9, of: 2.5 }, bad: 7 }, caught: ['w', 'w', 3, ''], caughtDay: 'x', prizes: ['s', 's'],
      again: { day: '2027-03-01', ids: ['a', 'a'] },
    })).toEqual({
      read: { future: { n: 1, last: '1970-01-01', right: 2, of: 2 } }, caught: ['w'], caughtDay: null, prizes: ['s'],
      again: { day: '2027-03-01', ids: ['a'] },
    });
    expect(normalizeLibrary('broken')).toEqual({ read: {}, caught: [], caughtDay: null, prizes: [], again: null });
  });
});
