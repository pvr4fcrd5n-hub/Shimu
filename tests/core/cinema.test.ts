/** Cine Luciérnaga: one premiere a day, what films pay, the shelf prize, Aventuras and the selector. */
import { describe, expect, it } from 'vitest';
import { filmsOf, finishFilm } from '../../src/core/cinema';
import { finishStory, markStory, wildBook } from '../../src/core/library';
import { cinema, library } from '../../src/core/selectors';
import { migrate } from '../../src/core/save/migrations';
import { ensureDay, pickIslandQuests } from '../../src/core/quests';
import { CONFIG } from '../../src/core/config';
import type { IslandQuest } from '../../src/core/types';
import { CATALOGS } from '../../src/data';
import type { Catalogs } from '../../src/data/schema';
import type { StoryMeta } from '../../src/data/stories/types';
import { createHarness, localMs, prof, type Harness } from './fixtures';

const C = CONFIG.cinema;
const cover = { color: '#000000', trim: '#ffffff', emblem: 'star' } as const;
const story = (id: string, shelf: string, wild?: boolean): StoryMeta => ({ id, title: id, english: id, shelf, level: 1, cover, ...(wild ? { wild } : {}) });
const D: Catalogs = {
  ...CATALOGS,
  library: {
    shelves: [{ id: 's', name: 'Estante', prize: 'fu_book_lamp' }, { id: 'cine', name: 'Cine', prize: 'fu_cauldron', film: true }],
    stories: [story('f1', 'cine'), story('a', 's'), story('f2', 'cine'), story('w', 's', true), story('f3', 'cine')],
  },
};
const NO_FILMS: Catalogs = { ...D, library: { shelves: D.library!.shelves, stories: D.library!.stories.filter(s => s.shelf === 's') } };

function harness(data: Catalogs = D): Harness {
  const h = createHarness({ profiles: 1, now: localMs(2027, 3, 1, 10), data });
  h.run((s, ctx) => {
    ensureDay(s, ctx, h.pid());
    const p = s.profiles[h.pid()];
    p.day.quests = p.day.quests.filter(q => q.kind !== 'island'); // no Aventura pays in the middle
  });
  return h;
}
const watch = (h: Harness, id: string, right = 0, of = 2) => h.run((s, ctx) => finishFilm(s, ctx, h.pid(), id, right, of));
const value = <T>(r: { ok: true; value: T } | { ok: false; error: string }): T => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};
const env = (h: Harness) => ({ data: h.ctx().data, day: h.ctx().day });
const info = (h: Harness) => cinema(h.save, env(h), h.pid());
const states = (h: Harness) => info(h).films.map(f => f.state);

describe('finishFilm', () => {
  it('one premiere a day in catalogue order; the ones already seen stay open', () => {
    const h = harness();
    expect(states(h)).toEqual(['today', 'later', 'later']);
    expect(watch(h, 'f2')).toEqual({ ok: false, error: 'locked' });
    expect(value(watch(h, 'f1', 1))).toMatchObject({ film: 'f1', first: true, times: 1, perfect: false, reward: C.first });
    expect(prof(h).library).toMatchObject({ premiere: { day: h.ctx().day, id: 'f1' }, read: { f1: { n: 1, last: h.ctx().day, right: 1, of: 2 } } });
    expect(info(h)).toMatchObject({ today: null, seen: 1, total: 3 });
    expect(states(h)).toEqual(['seen', 'later', 'later']);
    expect(watch(h, 'f2')).toEqual({ ok: false, error: 'locked' });
    expect(value(watch(h, 'f1'))).toMatchObject({ first: false, times: 2 });
    h.advanceDays(1);
    expect(states(h)).toEqual(['seen', 'today', 'later']);
    expect(watch(h, 'f3')).toEqual({ ok: false, error: 'locked' });
    expect(value(watch(h, 'f2')).first).toBe(true);
  });

  it('pays the first time, a perfect bonus, and again once a day per film for two films, apart from the stories', () => {
    const h = harness();
    expect(value(watch(h, 'f1', 2)).reward).toEqual({ ...C.first, pearls: C.first.pearls + C.perfect.pearls });
    for (const id of ['f2', 'f3']) { h.advanceDays(1); value(watch(h, id)); }
    h.run((s, ctx) => { finishStory(s, ctx, h.pid(), 'a', 0, 0); finishStory(s, ctx, h.pid(), 'a', 0, 0); });
    expect(info(h).films[0].pays).toEqual(C.again);
    expect(value(watch(h, 'f1', 2)).reward).toEqual(C.again);
    expect(info(h).films[0].pays).toEqual({});
    expect(value(watch(h, 'f1')).reward).toEqual({});
    expect(value(watch(h, 'f2')).reward).toEqual(C.again);
    expect(value(watch(h, 'f3')).reward).toEqual({});
    expect(prof(h).library!.again!.ids).toEqual(['a']);
    expect(prof(h).stats).toMatchObject({ films: 7, stories: 2 });
    h.advanceDays(1);
    expect(value(watch(h, 'f3')).reward).toEqual(C.again);
  });

  it('seeing every film pays the shelf prize once', () => {
    const h = harness();
    expect(info(h)).toMatchObject({ shelf: 'cine', prize: 'fu_cauldron', prizeName: CATALOGS.items.fu_cauldron.name, prizeWon: false });
    expect(value(watch(h, 'f1')).shelfDone).toBeNull(); h.advanceDays(1);
    expect(value(watch(h, 'f2')).shelfDone).toBeNull(); h.advanceDays(1);
    const last = value(watch(h, 'f3'));
    expect(last).toMatchObject({ shelfDone: 'cine', prize: 'fu_cauldron' });
    expect(last.reward).toMatchObject({ items: [{ item: 'fu_cauldron', qty: 1 }], boxes: CONFIG.library.shelfBoxes });
    expect(value(watch(h, 'f3'))).toMatchObject({ shelfDone: null, prize: null });
    h.advanceDays(1);
    expect(info(h)).toMatchObject({ today: null, seen: 3, prizeWon: true });
  });

  it('every failure leaves the save as it was, and stories and films are never taken for each other', () => {
    const h = harness();
    const before = structuredClone(h.save);
    for (const id of ['nope', 'a', 'w']) expect(watch(h, id)).toEqual({ ok: false, error: 'not_found' });
    for (const [right, of] of [[3, 2], [-1, 2], [0.5, 2], [0, CONFIG.library.maxQuestions + 1]]) expect(watch(h, 'f1', right, of)).toEqual({ ok: false, error: 'invalid' });
    expect(h.run((s, ctx) => finishStory(s, ctx, h.pid(), 'f1', 0, 0))).toEqual({ ok: false, error: 'not_found' });
    expect(h.run((s, ctx) => markStory(s, ctx, h.pid(), 'f1', { page: 1, chapter: 0, right: 0, of: 0 }))).toEqual({ ok: false, error: 'not_found' });
    expect(h.run((s, ctx) => finishFilm(s, ctx, 'nobody', 'f1', 0, 0))).toEqual({ ok: false, error: 'not_found' });
    expect(h.save).toEqual(before);
  });
});

describe('films and the library', () => {
  it('films are not on its shelves, let no book fly and count for nothing there', () => {
    const h = harness();
    watch(h, 'f1');
    const lib = library(h.save, env(h), h.pid());
    expect(lib).toMatchObject({ read: 0, total: 2, wild: null });
    expect(lib.shelves.map(s => s.id)).toEqual(['s']);
    expect(prof(h).stats.stories).toBeUndefined();
    const r = value(h.run((s, ctx) => finishStory(s, ctx, h.pid(), 'a', 0, 0)));
    expect(r.shelfDone).toBeNull();
    expect(wildBook(prof(h), D, h.ctx().day)?.id).toBe('w');
  });
});

describe('Aventuras', () => {
  const offered = (h: Harness) => h.run((s, ctx) => {
    const p = s.profiles[h.pid()];
    p.level = 10;
    return ctx.data.questTemplates.filter(t => pickIslandQuests({ ...ctx, data: { ...ctx.data, questTemplates: [t] } }, p, ctx.day, []).length).map(t => t.id);
  });
  const only = (d: Catalogs): Catalogs => ({ ...d, questTemplates: d.questTemplates.filter(t => t.goal.type === 'film' || t.goal.type === 'story') });

  it('ask for no more films than can be watched that day, and for none without films', () => {
    expect(offered(harness(only(NO_FILMS)))).toEqual(['q_tula_story', 'q_tula_story2']);
    expect(offered(harness(only({ ...D, library: { shelves: D.library!.shelves, stories: filmsOf(D) } })))).toEqual(['q_cine_film']);
    const h = harness(only(D));
    expect(offered(h)).toEqual(['q_tula_story', 'q_tula_story2', 'q_cine_film']);
    watch(h, 'f1');
    expect(offered(h)).not.toContain('q_cine_film2'); // only f1 can be watched today
    h.advanceDays(1);
    expect(offered(h)).toContain('q_cine_film2');
  });

  it('count films watched, new or not, and are still there after a reload', () => {
    const h = harness();
    const quest = (type: 'film' | 'story'): IslandQuest => ({
      id: `q_${type}`, day: h.ctx().day, kind: 'island', title: type, icon: 'tv', status: 'open', reward: { pearls: 1 }, order: 9,
      template: type, island: 'shimu', goal: { type, count: 2 }, progress: 0, target: 2,
    });
    h.run(s => { s.profiles[h.pid()].day.quests.push(quest('film'), quest('story')); });
    watch(h, 'f1');
    const back = migrate(JSON.parse(JSON.stringify(h.save)), h.now)!.profiles[h.pid()];
    expect(back.library).toEqual(prof(h).library);
    expect(back.day.quests.find(q => q.id === 'q_film')).toMatchObject({ progress: 1, status: 'open' });
    watch(h, 'f1');
    const got = (id: string) => prof(h).day.quests.find(q => q.id === id) as IslandQuest;
    expect(got('q_film').status).toBe('done');
    expect(got('q_story').progress).toBe(0);
  });
});

describe('cinema selector', () => {
  it('is empty without films or without the player', () => {
    const empty = { films: [], today: null, seen: 0, total: 0, shelf: null, prize: null, prizeName: '', prizeWon: false };
    expect(info(harness(NO_FILMS))).toEqual(empty);
    const h = harness();
    expect(cinema(h.save, env(h), 'nobody')).toEqual(empty);
  });
});
