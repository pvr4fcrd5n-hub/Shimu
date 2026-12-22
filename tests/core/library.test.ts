/** Biblioteca Mágica: reading, runaway books, the shelf prize, Aventuras, the selector and saved data. */
import { describe, expect, it } from 'vitest';
import { catchBook, finishStory, markStory, storyOpen, wildBook } from '../../src/core/library';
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

describe('stories in chapters', () => {
  const long: StoryMeta = { ...story('l', 1), level: 4, parts: 4 };
  const L: Catalogs = { ...D, library: { shelves: D.library!.shelves, stories: [long, story('a', 1)] } };
  const mark = (h: Harness, chapter: number, page = 1 + chapter * 5, id = 'l', right = chapter, of = chapter) =>
    h.run((s, ctx) => markStory(s, ctx, h.pid(), id, { page, chapter, right, of }));
  const shown = (h: Harness) => info(h).shelves[0].stories[0];

  it('each chapter pays once, the last one is the end of the story, and then the mark is gone', () => {
    const h = harness(L);
    expect(value(mark(h, 0, 3))).toEqual({ story: 'l', page: 3, done: 0, reward: {} });
    expect(shown(h)).toMatchObject({ chapterPays: C.chapter, chaptersPaid: 0, mark: { page: 3, done: 0 } });
    const before = prof(h).wallet.pearls;
    expect(value(mark(h, 1)).reward).toEqual(C.chapter);
    expect(value(mark(h, 1, 8)).reward).toEqual({});
    expect(prof(h).library!.marks.l).toEqual({ page: 8, done: 1, right: 1, of: 1 });
    // started over: nothing is paid twice, the next new chapter is
    expect(value(mark(h, 0))).toMatchObject({ page: 1, done: 1, reward: {} });
    expect(value(mark(h, 1)).reward).toEqual({});
    expect(value(mark(h, 2)).reward).toEqual(C.chapter);
    expect(shown(h)).toMatchObject({ chapterPays: C.chapter, chaptersPaid: 2 });
    expect(value(mark(h, 3)).reward).toEqual(C.chapter);
    expect(prof(h).wallet.pearls).toBe(before + 3 * C.chapter.pearls);
    expect(shown(h)).toMatchObject({ chapterPays: null, chaptersPaid: 3, pays: C.first[4] });
    expect(value(finish(h, 'l', 4, 5))).toMatchObject({ first: true, reward: C.first[4] });
    expect(prof(h).library!.marks).toEqual({});
    expect(shown(h)).toMatchObject({ chapterPays: null, chaptersPaid: 4, mark: null });
  });

  it('refuses to jump ahead, the last chapter, a story without chapters and numbers that cannot be', () => {
    const h = harness(L);
    mark(h, 1);
    const before = structuredClone(h.save);
    const no = { ok: false, error: 'invalid' };
    expect(mark(h, 3)).toEqual(no);
    expect(finish(h, 'l')).toEqual(no); // chapters 2 and 3 were not read
    for (const page of [0, 1.5, C.maxPages + 1, NaN]) expect(mark(h, 1, page)).toEqual(no);
    expect(mark(h, 1, 6, 'l', 2, 1)).toEqual(no);
    expect(mark(h, -1, 1, 'l', 0, 0)).toEqual(no);
    expect(mark(h, 0, 1, 'a')).toEqual(no);
    expect(mark(h, 0, 1, 'nope')).toEqual({ ok: false, error: 'not_found' });
    expect(h.save).toEqual(before);
    mark(h, 2); mark(h, 3);
    expect(mark(h, 4)).toEqual(no);
  });

  it('reading it again keeps the page without paying the chapters', () => {
    const h = harness(L);
    for (const n of [1, 2, 3]) mark(h, n);
    finish(h, 'l');
    expect(value(mark(h, 1)).reward).toEqual({});
    expect(prof(h).library!.marks.l).toMatchObject({ page: 6, done: 1 });
    expect(shown(h)).toMatchObject({ chapterPays: null, chaptersPaid: 4, mark: { page: 6 } });
    expect(value(finish(h, 'l'))).toMatchObject({ first: false, times: 2, reward: C.again });
    expect(prof(h).library!.marks).toEqual({});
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
      marks: {
        future: { page: 9, done: 2, right: 5, of: 3 }, noPage: { page: 0, done: 1, right: 0, of: 0 }, far: { page: C.maxPages + 1, done: 1 },
        half: { page: 2, done: 0.5 }, many: { page: 2, done: C.maxParts + 1 }, '': { page: 1, done: 0 }, bad: 'x', bare: { page: 4, done: 1 },
      },
      premiere: { day: '2027-03-01', id: 'f1' }, rewatched: { day: 'x', ids: [] },
    })).toEqual({
      read: { future: { n: 1, last: '1970-01-01', right: 2, of: 2 } }, caught: ['w'], caughtDay: null, prizes: ['s'],
      again: { day: '2027-03-01', ids: ['a'] },
      marks: { future: { page: 9, done: 2, right: 3, of: 3 }, bare: { page: 4, done: 1, right: 0, of: 0 } },
      premiere: { day: '2027-03-01', id: 'f1' }, rewatched: null,
    });
    const empty = { read: {}, caught: [], caughtDay: null, prizes: [], again: null, marks: {}, premiere: null, rewatched: null };
    expect(normalizeLibrary('broken')).toEqual(empty);
    for (const premiere of [{ day: 'x', id: 'f1' }, { day: '2027-03-01', id: '' }, { day: '2027-03-01' }, 3]) expect(normalizeLibrary({ premiere })).toEqual(empty);
  });

  it('a version 8 save with stories read opens with everything it had, and no marks or premiere yet', () => {
    const h = harness();
    finish(h, 'a', 2); grab(h, 'w'); finish(h, 'a');
    const now = roundTrip(h.save, h.now);
    const old = JSON.parse(JSON.stringify(now));
    old.v = 8;
    const lib = old.profiles[h.pid()].library;
    delete lib.marks; delete lib.premiere; delete lib.rewatched;
    const back = migrate(old, h.now)!;
    expect(back).toEqual({ ...now, v: SAVE_VERSION });
    expect('storyFamily' in back.family.options).toBe(false);
  });
});
