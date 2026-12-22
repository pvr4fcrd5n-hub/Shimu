import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import { createRng } from '../../src/core/util/rng';
import {
  RACE_CART_IDS, RACE_PLANET_IDS, RACE_STAT, buyRaceCart, chooseRaceCart, finishRace, hasRaceCart, raceCart, raceCartKey, raceGates, racePay,
  racePlanets, raceRivals, raceStarKey, type RaceEnd, type RaceGate, type RacePlanetId,
} from '../../src/core/race';
import { race as raceView } from '../../src/core/selectors';
import { migrate } from '../../src/core/save/migrations';
import { CATALOGS } from '../../src/data';
import { RACE_FAVOURITES, RACE_HOST, RACE_NEIGHBOURS, RACE_WORDS } from '../../src/data/race';
import type { ContentPack, IslandQuest, Profile } from '../../src/core/types';
import { createHarness, localMs, prof, type Harness } from './fixtures';

const C = CONFIG.race;
const DIR = 'public/content/packs/';
const PACKS = readdirSync(DIR).map(f => JSON.parse(readFileSync(DIR + f, 'utf8')) as ContentPack);
const make = (): Harness => createHarness({ profiles: 2, now: localMs(2027, 3, 1, 10), data: CATALOGS });
type H = Harness;
const player = (stage: 'peque' | 'grande', packs: ContentPack[] = PACKS): Profile => {
  const p = structuredClone(prof(make()));
  p.stage = stage;
  p.study.packs = Object.fromEntries(packs.map(k => [k.id, 'all' as const]));
  p.album.finds = { f_apple: 2, f_ladybug: 1 };
  return p;
};
const deal = (p: Profile, planet: RacePlanetId, seed: number, last: string[] = [], packs = PACKS): RaceGate[] =>
  raceGates(p, { packs, words: RACE_WORDS }, { rng: createRng(seed), data: CATALOGS }, planet, last);

/** What a sum of the game is worth, worked out from its text alone. */
function worth(prompt: string): number | null {
  const m = /^(\d+) ([+−×÷]) (\d+)$/.exec(prompt);
  if (m) { const a = Number(m[1]), b = Number(m[3]); return m[2] === '+' ? a + b : m[2] === '−' ? a - b : m[2] === '×' ? a * b : a / b; }
  const q = /^(La mitad de|Un cuarto de|10 % de) (\d+)$/.exec(prompt);
  return q ? Number(q[2]) / (q[1] === 'La mitad de' ? 2 : q[1] === 'Un cuarto de' ? 4 : 10) : null;
}

describe('the questions', () => {
  it('seven of them, one right answer each, short, every lane right at least once, none twice, none of the race before', () => {
    for (const stage of ['peque', 'grande'] as const) for (const planet of RACE_PLANET_IDS) {
      const p = player(stage);
      let last: string[] = [];
      for (let seed = 1; seed <= 120; seed++) {
        const g = deal(p, planet, seed, last), where = `${stage} ${planet} ${seed}`;
        expect(g.length, where).toBe(C.questions);
        expect(new Set(g.map(q => q.right)).size, where).toBe(3);
        const keys = g.map(q => q.key);
        expect(new Set(keys).size, where).toBe(C.questions);
        expect(keys.some(k => last.includes(k)), where).toBe(false);
        for (const q of g) {
          expect(q.prompt.length, q.prompt).toBeLessThanOrEqual(C.promptMax);
          expect(q.options.every(o => o.trim().length > 0 && o.length <= C.optionMax), `${q.prompt} ${q.options}`).toBe(true);
          expect(new Set(q.options.map(o => o.toLowerCase())).size, `${q.prompt} ${q.options}`).toBe(3);
          expect(q.answer).toContain(q.options[q.right]);
          const v = worth(q.prompt);
          if (v !== null) {
            expect(q.options.map(o => Number(o.replace(',', '')) === v), `${q.prompt} ${q.options}`).toEqual([0, 1, 2].map(i => i === q.right));
          }
        }
        expect(g.filter(q => q.key.startsWith('en:')).length, where).toBe(C.mix.english);
        expect(worth(g[0]!.prompt), where).not.toBeNull();
        last = [...last, ...keys].slice(-21);
      }
    }
  });

  it('sums grow with the planets and fit the age', () => {
    const values = (stage: 'peque' | 'grande', planet: RacePlanetId): string[] =>
      Array.from({ length: 80 }, (_, i) => deal(player(stage), planet, i + 1)).flat().map(q => q.prompt).filter(s => worth(s) !== null);
    const nums = (s: string[]): number[] => s.flatMap(x => [...(x.match(/\d+/g) ?? []).map(Number), worth(x)!]);
    expect(Math.max(...nums(values('peque', 'pradera')))).toBeLessThanOrEqual(20);
    expect(Math.max(...nums(values('peque', 'playa')))).toBeLessThanOrEqual(50);
    expect(Math.max(...nums(values('peque', 'dulce')))).toBeLessThanOrEqual(100);
    expect(values('peque', 'nieve').every(s => s.includes('×') && /\b(2|5|10)\b/.test(s))).toBe(true);
    expect(values('peque', 'luna').some(s => s.includes('×'))).toBe(true);
    for (const planet of ['pradera', 'playa', 'dulce'] as const) expect(values('peque', planet).some(s => /[×÷]|mitad|cuarto|%/.test(s))).toBe(false);
    const big = RACE_PLANET_IDS.flatMap(id => values('grande', id));
    expect(Math.max(...nums(big))).toBeLessThanOrEqual(1000);
    for (const mark of ['×', '÷', '+', '−', 'mitad', 'cuarto', '%']) expect(big.some(s => s.includes(mark)), mark).toBe(true);
  });

  it('the right number is not always the one in the middle', () => {
    let mid = 0, all = 0;
    for (let seed = 1; seed <= 200; seed++) for (const q of deal(player('peque'), 'playa', seed)) {
      if (worth(q.prompt) === null) continue;
      const n = q.options.map(Number), r = n[q.right]!;
      all++; if (n.filter(x => x < r).length === 1) mid++;
    }
    expect(mid / all).toBeGreaterThan(0.2);
    expect(mid / all).toBeLessThan(0.6);
  });

  it('two come from the active packs when they have short ones; without packs, sums fill in', () => {
    const p = player('peque');
    const study = (g: RaceGate[]) => g.filter(q => q.key.includes('/'));
    for (let s = 1; s <= 60; s++) expect(study(deal(p, 'pradera', s)).length).toBe(2);
    p.study.packs = Object.fromEntries(PACKS.map(k => [k.id, []]));
    for (let s = 1; s <= 30; s++) { const g = deal(p, 'pradera', s); expect(study(g)).toEqual([]); expect(g.filter(q => worth(q.prompt) !== null).length).toBe(5); }
    // those already seen in a lesson come first
    p.study.packs = { 'esp2-verbos': 'all' };
    const known = study(deal(p, 'pradera', 1))[0]!.key;
    p.learning.items[known] = { box: 1, due: '2026-01-01', seen: 1, right: 1, wrong: 0, run: 1, last: 0 };
    for (let s = 1; s <= 20; s++) expect(study(deal(p, 'pradera', s)).map(q => q.key)).toContain(known);
  });

  it('pictures begin with what is in the album, and no lesson progress is touched', () => {
    const p = player('peque'), before = JSON.stringify(p);
    for (let s = 1; s <= 40; s++) {
      const pic = deal(p, 'pradera', s).find(q => q.pic && 'item' in q.pic)!;
      expect(['f_apple', 'f_ladybug']).toContain((pic.pic as { item: string }).item);
    }
    expect(JSON.stringify(p)).toBe(before);
  });

  it('a slow reader has time: few words in a study question', () => {
    for (const stage of ['peque', 'grande'] as const) {
      const p = player(stage);
      for (let s = 1; s <= 200; s++) for (const q of deal(p, 'pradera', s).filter(g => g.key.includes('/'))) {
        expect([q.prompt, ...q.options].join(' ').split(/\s+/).length, `${q.prompt} ${q.options}`).toBeLessThanOrEqual(C.wordsMax[stage]);
      }
    }
  });

  it('a picture never has two true names among its answers', () => {
    // names that a child could rightly give to the same picture
    const both = [['bluebell', 'bellflower'], ['gem', 'crystal', 'quartz', 'moonstone'], ['beetle', 'ladybug'], ['daisy', 'sunflower']];
    const p = player('peque');
    p.album.finds = Object.fromEntries(Object.values(CATALOGS.items).filter(i => i.find).map(i => [i.id, 1]));
    let pics = 0;
    for (let s = 1; s <= 600; s++) for (const q of deal(p, 'pradera', s)) {
      if (!q.pic || !('item' in q.pic)) continue;
      pics++;
      for (const g of both) expect(q.options.filter(o => g.some(w => o.toLowerCase().includes(w))).length, `${q.options}`).toBeLessThan(2);
    }
    expect(pics).toBeGreaterThan(500);
  });

  it('the words: short, and nothing twice in a group', () => {
    for (const list of [RACE_WORDS.peque, RACE_WORDS.grande]) {
      expect(new Set(list.map(w => w.en)).size).toBe(list.length);
      for (const g of new Set(list.map(w => w.group))) {
        const own = list.filter(w => w.group === g);
        expect(own.length, g).toBeGreaterThanOrEqual(3);
        expect(new Set(own.map(w => w.es)).size, g).toBe(own.length);
      }
      for (const w of list) for (const t of [w.es, w.en]) expect(t.length, t).toBeLessThanOrEqual(C.optionMax);
    }
  });
});

describe('who races', () => {
  it('Castor always, three different friends and carts, never the same three twice in a row', () => {
    const p = player('peque'), by = { host: RACE_HOST, favourites: RACE_FAVOURITES, neighbours: RACE_NEIGHBOURS };
    for (const met of [[], ['luna'], Object.keys(RACE_FAVOURITES)]) {
      p.friends = Object.fromEntries(met.map(id => [id, { points: 0, level: 0, met: true, lastTalkDay: null, lastGiftDay: null, seen: [], heard: [], heardDay: null }]));
      let last: string[] = [];
      for (let s = 1; s <= 150; s++) {
        const r = raceRivals(p, createRng(s), by, RACE_CART_IDS[s % 6]!, last), ids = r.map(x => x.npc);
        expect(new Set(ids).size).toBe(3);
        expect(ids).toContain('castor');
        expect(new Set([...r.map(x => x.cart), RACE_CART_IDS[s % 6]]).size).toBe(4);
        expect(ids.every(id => last.includes(id))).toBe(false);
        last = ids;
      }
    }
  });
  it('everybody in the lists is a friend of the game', () => {
    for (const id of [...Object.keys(RACE_FAVOURITES), ...RACE_NEIGHBOURS]) expect(CATALOGS.npcs[id], id).toBeTruthy();
    expect(Object.keys(RACE_FAVOURITES).sort()).toEqual(CATALOGS.npcList.map(n => n.id).sort());
  });
});

describe('stars, planets and prizes', () => {
  const run = (h: H, end: Partial<RaceEnd> = {}) => h.run((s, ctx) => finishRace(s, ctx, h.pid(), { planet: 'pradera', place: 3, right: 4, ...end }));
  const value = <T,>(r: { ok: true; value: T } | { ok: false; error: string }): T => { if (!r.ok) throw new Error(r.error); return r.value; };

  it('the day pays once, then only right answers up to the limit; the 1st place once a day; told exactly', () => {
    const h = make();
    const pearls = () => prof(h).wallet.pearls, start = pearls();
    const a = value(run(h, { right: 4, place: 1 }));
    expect(a.reward).toMatchObject({ pearls: 8 + 4 + 2, xp: 8 });
    expect(a.pay).toEqual({ daily: 8, right: 4, win: 2, box: false });
    expect(pearls() - start).toBe(14);
    let extra = 0;
    for (let i = 0; i < 6; i++) {
      const pay = racePay(prof(h), h.ctx().day);
      expect(pay).toMatchObject({ daily: { pearls: 0, xp: 0 }, left: C.extraMax - extra, win: 0 });
      const r = value(run(h, { right: 4, place: 1 }));
      expect(r.reward.pearls ?? 0).toBe(Math.min(4, C.extraMax - extra));
      extra += r.reward.pearls ?? 0;
    }
    expect(extra).toBe(C.extraMax);
    expect(pearls() - start).toBe(14 + C.extraMax);
    expect(prof(h).stats[RACE_STAT]).toBe(7);
    expect(racePay(prof(h), '2099-01-01')).toMatchObject({ daily: { pearls: 8, xp: 8 }, left: null, win: 2 });
  });

  it('stars by right answers, the best stays, a box the first time with three', () => {
    const h = make();
    expect(value(run(h, { right: 0, place: 4 })).stars).toBe(1);
    expect(value(run(h, { right: 6 })).stars).toBe(2);
    const full = value(run(h, { right: 7 }));
    expect([full.stars, full.before, full.reward.boxes]).toEqual([3, 2, ['small']]);
    expect(value(run(h, { right: 7 })).reward.boxes).toBeUndefined();
    run(h, { right: 1 });
    expect(prof(h).stats[raceStarKey('pradera')]).toBe(3);
  });

  it('planets open one after the other, and a closed one cannot be raced', () => {
    const h = make();
    const open = () => racePlanets(prof(h)).filter(d => d.open).map(d => d.id);
    expect(open()).toEqual(['pradera']);
    const before = JSON.stringify(h.save);
    expect(run(h, { planet: 'playa' })).toMatchObject({ ok: false, error: 'locked' });
    for (const bad of [{ right: 8 }, { right: -1 }, { right: 2.5 }, { place: 0 as never }, { place: 5 as never }, { planet: 'sol' as never }]) expect(run(h, bad)).toMatchObject({ ok: false, error: 'invalid' });
    expect(JSON.stringify(h.save)).toBe(before);
    expect(value(run(h, { right: 2 })).opened).toEqual(['playa']);
    expect(value(run(h, { right: 7 })).opened).toEqual(['dulce']);
    expect(value(run(h, { right: 7, planet: 'playa' })).opened).toEqual(['nieve']);
    expect(value(run(h, { right: 7, planet: 'dulce' })).opened).toEqual(['luna']);
    expect(open()).toEqual([...RACE_PLANET_IDS]);
  });

  it('feeds the two Aventuras', () => {
    const h = make();
    const quest = (id: string, right: number): IslandQuest => ({ id, day: h.ctx().day, kind: 'island', title: id, icon: 'cart', status: 'open', reward: { pearls: 1 }, order: 90, template: id, island: 'shimu', goal: { type: 'race', right }, progress: 0, target: 1 });
    h.run((s, ctx) => { finishRace(s, ctx, h.pid(), { planet: 'pradera', place: 4, right: 0 }); s.profiles[h.pid()].day.quests.push(quest('q_race', 0), quest('q_race_5', 5)); });
    // kept by a reload
    const back = migrate(JSON.parse(JSON.stringify(h.save)), h.ctx().now);
    expect(JSON.stringify(back)).toContain('"q_race_5"');
    const got = (id: string) => prof(h).day.quests.find(q => q.id === id)!.status;
    run(h, { right: 4 });
    expect([got('q_race'), got('q_race_5')]).toEqual(['done', 'open']);
    run(h, { right: 5 });
    expect(got('q_race_5')).toBe('done');
  });
});

describe('carts', () => {
  it('bought once, with enough pearls, and chosen; the first one is free', () => {
    const h = make(), pid = h.pid();
    const buy = (id: string) => h.run((s, ctx) => buyRaceCart(s, ctx, pid, id as never));
    const pick = (id: string) => h.run((s, ctx) => chooseRaceCart(s, ctx, pid, id as never));
    h.run(s => { s.profiles[pid].wallet.pearls = 119; });
    expect(raceCart(prof(h))).toBe('cajon');
    const before = JSON.stringify(h.save);
    expect(buy('taza')).toMatchObject({ ok: false, error: 'not_enough_pearls' });
    expect(pick('taza')).toMatchObject({ ok: false, error: 'not_owned' });
    expect(buy('cajon')).toMatchObject({ ok: false, error: 'already_done' });
    expect(buy('avion')).toMatchObject({ ok: false, error: 'not_found' });
    expect(JSON.stringify(h.save)).toBe(before);
    h.run(s => { s.profiles[pid].wallet.pearls = 200; });
    const spent = prof(h).stats.pearlsSpent ?? 0;
    expect(buy('taza')).toMatchObject({ ok: true, value: { cart: 'taza', cost: 120 } });
    expect([prof(h).wallet.pearls, prof(h).stats.pearlsSpent, raceCart(prof(h))]).toEqual([80, spent + 120, 'taza']);
    expect(buy('taza')).toMatchObject({ ok: false, error: 'already_done' });
    expect(pick('cajon').ok).toBe(true);
    expect(raceCart(prof(h))).toBe('cajon');
    expect(hasRaceCart(prof(h), 'taza')).toBe(true);
  });
});

describe('a save from before the races', () => {
  it('starts clean, and odd numbers do no harm', () => {
    const h = make();
    const env = { day: h.ctx().day } as never;
    expect(Object.keys(prof(h).stats).some(k => k.startsWith('race:'))).toBe(false);
    expect(raceView(h.save, env, h.pid())).toMatchObject({ stars: 0, cart: 'cajon', races: 0, pay: { left: null, win: 2 } });
    h.run(s => { Object.assign(s.profiles[h.pid()].stats, { 'race:on': 5, [raceStarKey('pradera')]: 99, [raceStarKey('luna')]: -4, [raceCartKey('taza')]: Number.NaN, 'race:star:otro': 3 }); });
    const v = raceView(h.save, env, h.pid())!;
    expect([v.cart, v.stars, v.carts.filter(c => c.owned).length]).toEqual(['cajon', 3, 1]);
  });
});
