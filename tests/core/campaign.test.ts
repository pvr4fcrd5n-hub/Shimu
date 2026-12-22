/**
 * El secreto del Faro by its rules: a bot that does what every step asks plays the whole story without
 * ever waiting for tomorrow; the light of a chapter never sticks; nothing is given twice or lost.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { CONFIG } from '../../src/core/config';
import * as sel from '../../src/core/selectors';
import { cluesIn } from '../../src/core/campaign';
import { pickFor } from '../../src/core/potions';
import { CAMP } from '../../src/core/campaignStep';
import type { Beat, Step } from '../../src/data/campaign/types';
import type { Profile, Reward } from '../../src/core/types';
import { expectOk, localMs, makeGame, moveDays, SHIMU_TREES, type MemoryStorage, type TestGame } from '../integration/helpers';

const STORY = CATALOGS.campaign!;
const START = localMs(2026, 3, 2, 10);
/** A game of bowling played to its end, and lost: the story does not ask to win. */
const BOWLED = { level: 1, right: 2, pins: 18 };
const AVATAR = { species: 'conejo', fur: '#ffffff', belly: '#ffffff', accent: '#ff9cc0', eyes: 'dot' } as never;

function begin(opts: { stars?: number; approval?: boolean; tasks?: number; storage?: MemoryStorage } = {}): TestGame {
  const g = makeGame({ start: START, data: CATALOGS, storage: opts.storage });
  if (opts.storage) return g;
  expectOk(g.game.actions.createProfile({ name: 'Luna', avatar: AVATAR }));
  for (let i = 0; i < (opts.tasks ?? 0); i++) {
    expectOk(g.game.actions.addTask({ title: `Tarea ${i + 1}`, category: 'hogar', effort: 1, icon: 'bed', schedule: { kind: 'daily' }, needsApproval: !!opts.approval }));
  }
  if (opts.stars) expectOk(g.game.actions.devGrant({ stars: opts.stars }));
  return g;
}
const me = (g: TestGame): Profile => g.game.store.get().profiles[g.game.store.get().activeProfile!]!;
const now = (g: TestGame) => sel.campaignNow(g.game.store.get(), g.game.env(), me(g).id)!;
const book = (g: TestGame) => sel.campaign(g.game.store.get(), g.game.env(), me(g).id)!;
const at = (g: TestGame) => ({ chapter: now(g).chapter, step: now(g).step });
/** Something of the save written by hand (an old or a damaged one, a counter of a game that is not here yet). */
const poke = (g: TestGame, fn: (p: Profile) => void): void => {
  const s = JSON.parse(JSON.stringify(g.game.store.get()));
  fn(s.profiles[s.activeProfile]);
  g.game.store.replace(s);
};

/** Does what a step asks, with nothing but what the player can do today. */
function act(g: TestGame, step: Step): void {
  const a = g.game.actions, goal = step.goal, pid = me(g).id;
  switch (goal.type) {
    case 'meet': case 'go': case 'home': case 'still': case 'follow': case 'catch': expectOk(a.storyReach(goal.type)); break;
    case 'find': goal.at.forEach((_, i) => { expectOk(a.storyPick(i)); expect(a.storyPick(i).ok).toBe(false); }); break;
    case 'wear': expectOk(a.equip(goal.item)); break;
    case 'decorate': expectOk(a.placeFurniture(goal.item)); break;
    // the same tree over and over: the worst case, with nothing left on it
    case 'shake': for (let i = 0; i < goal.n; i++) expectOk(a.shakeTree(SHIMU_TREES[0]!.spot, SHIMU_TREES[0]!.fruit)); break;
    case 'event':
      if (goal.event === 'story') expectOk(a.finishStory(sel.library(g.game.store.get(), g.game.env(), pid).shelves.flatMap(s => s.stories).find(s => s.open)!.id, 1, 1));
      else if (goal.event === 'film') {
        const c = sel.cinema(g.game.store.get(), g.game.env(), pid);
        expectOk(a.finishFilm(c.today ?? c.films.find(f => f.state === 'seen')!.id, 1, 1));
      } else brew(g);
      break;
    case 'count':
      if (goal.stat === 'maps') for (let i = 0; i < goal.n; i++) expectOk(a.winGame('maps', 1));
      else if (goal.stat === 'songs') for (let i = 0; i < goal.n; i++) expectOk(a.finishSong({ song: CONFIG.chimes.songs[0]!, misses: 0 }));
      else if (goal.stat === 'bowl:ends') for (let i = 0; i < goal.n; i++) expectOk(a.finishBowling(BOWLED));
      else for (let i = 0; i < goal.n; i++) expectOk(a.winGame(goal.stat === 'hides' ? 'hide' : 'parejas', 1));
      break;
  }
}
function brew(g: TestGame): void {
  const b = sel.potionBook(g.game.store.get(), g.game.env(), me(g).id);
  const r = b.pages[0]!.recipes.find(x => x.ready)!;
  expect(r, 'a potion of the first page can be brewed').toBeTruthy();
  expectOk(g.game.actions.brewPotion(r.item, pickFor(me(g), CATALOGS, CATALOGS.potions!.recipes.find(x => x.item === r.item)!)!));
}
/** The next step done and its scene seen. */
function play(g: TestGame): void {
  const w = now(g), step = STORY.chapters[w.chapter]!.steps[w.step]!;
  if (!w.scene) act(g, step);
  expect(now(g).scene, `${STORY.chapters[w.chapter]!.id} ${w.step} is done`).toBe(true);
  expectOk(g.game.actions.sceneSeen(at(g)));
}
function chapter(g: TestGame): void {
  const i = now(g).chapter;
  expectOk(g.game.actions.startChapter(), `chapter ${i + 1}`);
  while (now(g).state === 'going') play(g);
  expect(now(g).chapter).toBe(i + 1);
}

describe('the whole story', () => {
  it('can be played from the first line to the last in one day', () => {
    const g = begin({ stars: 200 });
    const first = me(g).wallet.pearls;
    while (now(g).state !== 'over') { expect(now(g).state).toBe('ready'); chapter(g); }
    const p = me(g), b = book(g);
    expect(b.chapters.every(c => c.state === 'done' && c.recap)).toBe(true);
    expect(b.now.lamp).toEqual(Array(7).fill(true));
    expect(b.clues.map(c => c.id)).toEqual(STORY.chapters.flatMap(c => c.clues.map(x => x.id)));
    for (const c of STORY.chapters) for (const r of [c.reward, ...c.steps.map(s => s.gift ?? {})] as Reward[]) {
      for (const it of r.items ?? []) if (/^(o|fu)_/.test(it.item)) expect(p.inventory[it.item], it.item).toBe(1);
    }
    expect(p.wallet.pearls).toBeGreaterThanOrEqual(first + STORY.chapters.reduce((a, c) => a + (c.reward.pearls ?? 0), 0));
    expect(g.events.filter(e => e.type === 'story_chapter')).toHaveLength(STORY.chapters.length);
    expect(g.game.actions.startChapter().ok).toBe(false);
  });

  it('is the same with everything already done today: trees, story, film, full bottles, an empty bag', () => {
    const g = begin({ stars: 200 });
    const a = g.game.actions;
    SHIMU_TREES.forEach(t => a.shakeTree(t.spot, t.fruit));
    while (now(g).chapter < 3) chapter(g);
    act(g, { goal: { type: 'event', event: 'film', n: 1 } } as Step);
    act(g, { goal: { type: 'event', event: 'story', n: 1 } } as Step);
    while (now(g).chapter < 5) chapter(g);
    expectOk(a.startChapter());
    play(g); play(g);
    // sold, given away or used: everything a potion takes is gone, and the shelf is full of bottles
    poke(g, p => {
      for (const id of Object.keys(p.inventory)) if (id.startsWith('f_')) delete p.inventory[id];
      for (const r of CATALOGS.potions!.recipes) p.inventory[r.item] = CONFIG.potions.maxEach;
    });
    a.tick(); expectOk(a.savePosition({ x: 0, z: 0 }));
    play(g);
    expect(now(g).goal).toBe('home');
  });

  it('a step already so when it begins is done at once, and what it needs comes back', () => {
    const g = begin();
    expectOk(g.game.actions.startChapter());
    play(g);
    expectOk(g.game.actions.storyReach('meet'));
    poke(g, p => { p.inventory.o_camp_hat = 1; p.outfit.head = 'o_camp_hat'; });
    expectOk(g.game.actions.sceneSeen(at(g)));
    expect(now(g)).toMatchObject({ step: 2, scene: true, door: 'wardrobe' });
    poke(g, p => { delete p.inventory.o_camp_hat; delete p.outfit.head; p.stats[CAMP.met] = 0; });
    expectOk(g.game.actions.savePosition({ x: 0, z: 0 }));
    expect(me(g).inventory.o_camp_hat).toBe(1);
    expect(now(g).scene).toBe(false);
  });

  it('a lost game of bowling counts for the step that asks for one', () => {
    const g = begin({ stars: 200 }), ch = CATALOGS.campaign!.chapters.findIndex(c => c.id === 'nadie');
    const st = CATALOGS.campaign!.chapters[ch]!.steps.findIndex(s => s.goal.type === 'count' && s.goal.stat === 'bowl:ends');
    poke(g, p => { Object.assign(p.stats, { [CAMP.chapter]: ch, [CAMP.step]: st, [CAMP.on]: 1, [CAMP.from]: 4, 'bowl:ends': 4 }); });
    expect(now(g)).toMatchObject({ chapter: ch, step: st, scene: false });
    const r = g.game.actions.finishBowling({ level: 1, right: 0, pins: 0 });
    expect(r.ok && r.value.won).toBe(false);
    expect(now(g).scene).toBe(true);
  });
});

describe('the light of a chapter', () => {
  it('two quests, counted while they wait for a grown-up; not before', () => {
    const g = begin({ tasks: 4, approval: true });
    chapter(g);
    expect(now(g).state).toBe('light');
    expect(g.game.actions.startChapter()).toEqual({ ok: false, error: 'locked' });
    const open = me(g).day.quests.filter(q => q.kind === 'life');
    expectOk(g.game.actions.completeQuest(open[0]!.id));
    expect(book(g).light).toEqual({ have: 1, need: 2 });
    expectOk(g.game.actions.completeQuest(open[1]!.id));
    expect(me(g).day.quests.find(q => q.id === open[1]!.id)!.status).toBe('pending');
    expect(now(g).state).toBe('ready');
  });

  it('what waits for a grown-up lights one chapter only, and is not lost if they say "aún no"', () => {
    const g = begin({ tasks: 6, approval: true });
    const a = g.game.actions, open = () => me(g).day.quests.filter(q => q.kind === 'life' && q.status === 'open').map(q => q.id);
    const [one, two] = open();
    for (const id of [one!, two!]) expectOk(a.completeQuest(id));
    chapter(g);
    expect(book(g).light).toEqual({ have: 0, need: 2 });
    expectOk(a.approveQuest(me(g).id, one!, true));
    expect(book(g).light, 'approved later, it does not count again').toEqual({ have: 0, need: 2 });
    expectOk(a.approveQuest(me(g).id, two!, false));
    expectOk(a.completeQuest(two!));
    expect(book(g).light!.have).toBe(0);
    for (const id of open().slice(0, 2)) expectOk(a.completeQuest(id));
    expect(now(g).state).toBe('ready');
    chapter(g);
    expect(now(g).state, 'and the next one asks for its own').toBe('island');
    expect(book(g).light).toEqual({ have: 0, need: 2 });
    for (const id of open()) expectOk(a.completeQuest(id));
    expect(book(g).light, 'nothing left today').toEqual({ have: 2, need: 2 });
  });

  it('never sticks: no tasks, one task, everything done, a counter that went back, a long pause', () => {
    const none = begin();
    chapter(none);
    expect(now(none).state).toBe('ready');

    const one = begin({ tasks: 1 });
    chapter(one);
    expect(now(one).state).toBe('light');
    expectOk(one.game.actions.completeQuest(me(one).day.quests.find(q => q.kind === 'life')!.id));
    expect(now(one).state, 'nothing left today').toBe('ready');
    moveDays(one.clock, 1); one.game.actions.tick();
    expect(now(one).state, 'and it stays open tomorrow, with a new task').toBe('ready');

    const back = begin({ tasks: 4 });
    chapter(back);
    poke(back, p => { p.stats[CAMP.from] = 9999; });
    for (const q of me(back).day.quests.filter(x => x.kind === 'life')) expectOk(back.game.actions.completeQuest(q.id));
    expect(now(back).state).toBe('ready');

    const pass = begin({ tasks: 1 });
    chapter(pass);
    expectOk(pass.game.actions.passQuest(me(pass).day.quests.find(q => q.kind === 'life')!.id));
    expect(now(pass).state, '"Hoy no" leaves nothing to do').toBe('ready');
  });

  it('a chapter of another island waits for its stars, and says how many', () => {
    const g = begin();
    chapter(g); chapter(g);
    expect(now(g).state).toBe('island');
    const coral = CATALOGS.islands.find(i => i.id === 'coral')!;
    expect(book(g).island).toEqual({ name: coral.name, stars: coral.stars, missing: coral.stars });
    expect(book(g).chapters.slice(3).every(c => c.state === 'hidden' && c.title === '???' && !c.teaser)).toBe(true);
    expectOk(g.game.actions.devGrant({ stars: coral.stars }));
    expect(now(g).state).toBe('ready');
  });
});

describe('nothing twice, nothing lost', () => {
  it('what the potion of the story takes is not sold, and gives no pearls when it is given again', () => {
    const g = begin({ stars: 200 });
    const a = g.game.actions, finds = () => sel.sellable(g.game.store.get(), g.game.env(), me(g).id);
    while (now(g).chapter < 5) chapter(g);
    expectOk(a.startChapter());
    play(g); play(g);
    poke(g, p => { for (const id of Object.keys(p.inventory)) if (id.startsWith('f_')) delete p.inventory[id]; p.inventory.f_apple = 5; });
    expectOk(a.savePosition({ x: 0, z: 0 }));
    expect(finds().map(f => [f.item, f.qty])).toEqual([['f_apple', 3]]);
    expect(a.sell('f_shell_fan', 1)).toEqual({ ok: false, error: 'not_owned' });
    expectOk(a.sellMany([{ item: 'f_apple', qty: 3 }]));
    expect(finds()).toEqual([]);
    expect(me(g).inventory).toMatchObject({ f_apple: 2, f_shell_fan: 2, f_daisy: 2 });
    play(g);
    poke(g, p => { p.inventory.f_shell_fan = 2; });
    expect(finds().map(f => f.item), 'brewed: Tito buys them again').toContain('f_shell_fan');
  });

  it('a scene seen twice, or a step that is not the open one, changes nothing', () => {
    const g = begin();
    const a = g.game.actions;
    expect(a.storyReach('go').ok).toBe(false);
    expectOk(a.startChapter());
    expect(a.startChapter().ok).toBe(false);
    expect(a.sceneSeen(at(g))).toEqual({ ok: false, error: 'not_ready' });
    expect(a.storyReach('home').ok).toBe(false);
    expectOk(a.storyReach('go'));
    const first = at(g);
    expectOk(a.sceneSeen(first));
    expect(a.sceneSeen(first)).toEqual({ ok: false, error: 'already_done' });
    expect(now(g).step).toBe(1);
  });

  it('closing the app in the middle: the scene waits again, and the prize is paid once', () => {
    let g = begin();
    const again = (): void => { g.game.dispose(); g = begin({ storage: g.storage.copy() }); };
    expectOk(g.game.actions.startChapter());
    while (now(g).state === 'going') {
      const w = now(g);
      act(g, STORY.chapters[0]!.steps[w.step]!);
      again();
      expect(now(g)).toMatchObject({ scene: true, step: w.step });
      const before = { step: w.step, chapter: 0 };
      expectOk(g.game.actions.sceneSeen(before));
      again();
      expect(g.game.actions.sceneSeen(before).ok).toBe(false);
    }
    const p = me(g);
    expect(p.inventory).toMatchObject({ o_camp_hat: 1, fu_farol_rojo: 1 });
    expect(p.stats[CAMP.chapter]).toBe(1);
  });

  it('damaged numbers never break anything', () => {
    for (const bad of [-3, 2.5, 99, NaN, '7' as never, 1e300]) {
      const g = begin({ stars: 200 });
      chapter(g);
      poke(g, p => { for (const k of Object.values(CAMP)) p.stats[k] = bad; });
      expect(() => { book(g); now(g); sel.nextStep(g.game.store.get(), g.game.env(), me(g).id); }).not.toThrow();
      let turns = 0;
      while (now(g).state !== 'over' && turns++ < 60) { if (now(g).state === 'going') play(g); else expectOk(g.game.actions.startChapter()); }
      expect(now(g).state).toBe('over');
    }
  });

  it('a chapter written later opens for whoever had already read to the end', () => {
    const eight = { ...CATALOGS, campaign: { ...STORY, chapters: STORY.chapters.slice(0, 8) } };
    const g = makeGame({ start: START, data: eight });
    expectOk(g.game.actions.createProfile({ name: 'Luna', avatar: AVATAR }));
    expectOk(g.game.actions.devGrant({ stars: 250 }));
    while (now(g).state !== 'over') { if (now(g).state === 'light') moveDays(g.clock, 1); else chapter(g); }
    g.game.dispose();
    const later = makeGame({ start: START + 86_400_000, data: CATALOGS, storage: g.storage.copy() });
    for (let i = 0; i < 9 && now(later).state === 'light'; i++) moveDays(later.clock, 1);
    expect(now(later)).toMatchObject({ state: 'ready', chapter: 8, lit: true, hidden: false, title: STORY.chapters[8]!.title });
    chapter(later);
    expect(now(later)).toMatchObject({ state: 'over', hidden: true });
  });

  it('without the story in the catalogues nothing of it is there', () => {
    const { campaign: _c, ...rest } = CATALOGS;
    const g = makeGame({ start: START, data: rest });
    expectOk(g.game.actions.createProfile({ name: 'Mar', avatar: AVATAR }));
    expect(sel.campaign(g.game.store.get(), g.game.env(), me(g).id)).toBeNull();
    expect(g.game.actions.startChapter()).toEqual({ ok: false, error: 'not_found' });
    expect(sel.faroLine(rest, me(g), g.game.env().day)).toBeNull();
  });
});

describe('what it tells', () => {
  it('the real day first, then the story, then the Aventuras', () => {
    const g = begin({ tasks: 1 });
    const next = () => sel.nextStep(g.game.store.get(), g.game.env(), me(g).id);
    expectOk(g.game.actions.claimDailyGift());
    expect(next()).toMatchObject({ kind: 'quest', quest: { kind: 'life' } });
    expectOk(g.game.actions.completeQuest(me(g).day.quests.find(q => q.kind === 'life')!.id));
    expectOk(g.game.actions.claimDayComplete());
    expect(next()).toMatchObject({ kind: 'story', now: { state: 'ready', title: 'La noche gris' } });
    expectOk(g.game.actions.startChapter());
    expect(next()).toMatchObject({ kind: 'story', now: { todo: 'Ve al Faro de Estrellas' } });
  });

  it('every clue of a chapter is said once, whatever is answered', () => {
    const paths = (beats: readonly Beat[]): string[][] => beats.reduce<string[][]>((acc, b) =>
      'ask' in b ? acc.flatMap(x => b.options.filter(o => !o.again).flatMap(o => paths(o.reply).map(y => [...x, ...y])))
        : acc.map(x => 'clue' in b && b.clue ? [...x, b.clue] : x), [[]]);
    for (const c of STORY.chapters) {
      const all = c.steps.flatMap(s => cluesIn(s.scene));
      expect(all.sort(), c.id).toEqual(c.clues.map(x => x.id).sort());
      for (const s of c.steps) for (const path of paths(s.scene)) expect(path, `${c.id}: ${s.todo}`).toEqual(cluesIn(s.scene));
    }
    const ids = STORY.chapters.flatMap(c => c.clues.map(x => x.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('once Bruma lives at the Faro there is a line for every day, in order; the newest first when all is told', () => {
    const g = begin({ stars: 150 }); // (the lagoon, and the ninth chapter with it, still closed)
    expect(sel.faroLine(CATALOGS, me(g), g.game.env().day)).toBeNull();
    const old = STORY.after.map(say => ({ who: 'bruma', say }));
    const days = (n: number) => Array.from({ length: n }, (_, i) => {
      if (i) moveDays(g.clock, 1);
      return sel.faroLine(CATALOGS, me(g), g.game.env().day);
    });
    while (now(g).chapter < STORY.lit) chapter(g);
    expect(now(g)).toMatchObject({ state: 'island', lit: true, hidden: false });
    expect(days(old.length + 1)).toEqual([...old, old[0]]);
    expectOk(g.game.actions.devGrant({ stars: 100 }));
    for (let i = 0; i < 9 && now(g).state === 'light'; i++) moveDays(g.clock, 1);
    chapter(g);
    expect(now(g)).toMatchObject({ state: 'over', lit: true, hidden: true });
    expect(days(STORY.last.length + old.length + 1)).toEqual([...STORY.last, ...old, STORY.last[0]]);
  });
});
