/** La Rosca de Reyes (docs/GAME_DESIGN.md "La Rosca de Reyes"): the equal parts, the bites, the patterns, what is saved, what it pays, the letters. */
(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.TZ = 'America/Mexico_City';

import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { ROSCA_TOPS } from '../../src/data/rosca';
import type { RoscaTop } from '../../src/data/schema';
import { CONFIG } from '../../src/core/config';
import { ROSCA_ORDER, cutOk, packTops, patternOf, roscaOpen, roscaRound, shareRosca, surprise, topsCode, unpackTops } from '../../src/core/rosca';
import { ensureDay } from '../../src/core/quests';
import { gift } from '../../src/core/friends';
import * as sel from '../../src/core/selectors';
import { createRng } from '../../src/core/util/rng';
import { inSeason } from '../../src/core/util/time';
import { createHarness, prof, type Harness } from './fixtures';
import { expectOk, localMs } from '../integration/helpers';

const cat = CATALOGS.rosca!, C = CONFIG.rosca;
type Tops = (RoscaTop | null)[];
const ABC: Record<string, RoscaTop | null> = { A: 'cherry', B: 'sugar', C: 'green', D: 'fig', E: 'nut', _: null };
const tops = (s: string): Tops => [...s].map(c => ABC[c]!);
const round = (unit: string, from = 0): Tops => Array.from({ length: 16 }, (_, i) => ABC[unit[((i - from + 16) % 16) % unit.length]!]!);
const FULL = round('AB');

const at = (y: number, m: number, d: number, h = 10): Harness => createHarness({ profiles: 2, data: CATALOGS, now: localMs(y, m, d, h) });
const info = (h: Harness, pid = h.pid()) => sel.rosca(h.save, { data: CATALOGS, now: h.now, day: h.ctx().day } as sel.SelectorEnv, pid)!;
const share = (h: Harness, found = info(h).lucky, t: Tops = FULL) => h.run((s, ctx) => shareRosca(s, ctx, h.pid(), { tops: t, found }));
const day = (h: Harness): void => { h.run((s, ctx) => ensureDay(s, ctx, h.pid())); };
const letters = (h: Harness, title: string) => prof(h).mailbox.filter(l => l.title.startsWith(title));

describe('the cuts', () => {
  it('every step leaves equal parts, and only halves what is there', () => {
    for (const days of [0, 1]) {
      const { steps } = roscaRound({ first: false, days, mine: false }, createRng(3)), made = [0];
      expect(steps.map(s => [s.people, s.of, s.part])).toEqual(days ? [[3, 12, 'third'], [6, 12, 'sixth']] : [[2, 16, 'half'], [4, 16, 'quarter'], [8, 16, 'eighth']]);
      for (const step of steps) {
        for (const c of step.cuts) { expect(cutOk(step, made, c)).toBe(true); made.push(c); expect(cutOk(step, made, c)).toBe(false); }
        const cuts = [...made].sort((a, b) => a - b), parts = cuts.map((c, i) => (cuts[i + 1] ?? step.of) - c);
        expect(parts).toEqual(Array.from({ length: step.people }, () => step.of / step.people));
        for (let m = 0; m < step.of; m++) if (!cuts.includes(m)) expect(cutOk(step, [0], m)).toBe(false);
      }
    }
    expect(roscaRound({ first: true, days: 1, mine: true }, createRng(3)).steps).toHaveLength(3); // the first ever is always the halves
  });
});

describe('the dolls and the bites', () => {
  it('three dolls in three seats, everybody bites once, and the last bite always finds one', () => {
    const places = new Set<number>();
    for (let k = 0; k < 400; k++) for (const mine of [true, false]) {
      const want = (k % 3) as 0 | 1 | 2, r = roscaRound({ first: false, days: k % 2, mine, doll: want }, createRng(k * 13 + 5)), people = r.steps[r.steps.length - 1]!.people;
      const seats = Object.keys(r.dolls).map(Number);
      expect(seats).toHaveLength(3);
      expect(Object.values(r.dolls).sort()).toEqual([0, 1, 2]);
      expect([...r.order].sort((a, b) => a - b)).toEqual(Array.from({ length: people }, (_, i) => i));
      expect(r.dolls[r.order[people - 1]!]).toBeDefined();
      const me = r.order.indexOf(0);
      if (mine) { expect(me).toBe(people - 1); expect(r.dolls[0]).toBe(want); }
      else { expect(r.dolls[0]).toBeUndefined(); expect(me).toBeGreaterThan(0); expect(me).toBeLessThan(people - 1); places.add(me); }
    }
    expect(places.size).toBeGreaterThan(3);
  });
});

describe('patterns', () => {
  it('finds the shortest unit that goes all the way round, wherever it began', () => {
    for (const unit of ['AB', 'ABC', 'AAB', 'ABB', 'ABCD', 'AABB', 'ABAC', 'ABCDE', 'AABBC']) expect(patternOf(round(unit)), unit).toEqual(tops(unit));
    expect(patternOf(round('ABC', 5))).toEqual(tops('ABC')); // 16 places are not whole threes: the seam is where it began
    expect(patternOf(round('ABAB'))).toEqual(tops('AB'));
  });
  it('one topping, a gap, or one out of its place is no pattern', () => {
    expect(patternOf(round('A'))).toBeNull();
    expect(patternOf(round('AB').map((t, i) => (i === 9 ? null : t)))).toBeNull();
    expect(patternOf(round('ABCD').map((t, i) => (i === 6 ? 'nut' : t)))).toBeNull();
    expect(patternOf(Array.from({ length: 16 }, () => null))).toBeNull();
    expect(patternOf([])).toBeNull();
  });
  it('the surprise goes on with a pattern that can be seen', () => {
    for (const [half, unit] of [['ABAB____________', 'AB'], ['ABCABC__________', 'ABC'], ['AABA____________', 'AAB'], ['ABCDA_C_________', 'ABCD']] as const)
      for (let k = 0; k < 20; k++) expect(patternOf(surprise(tops(half), createRng(k))), half).toEqual(tops(unit));
  });
  it('the surprise always fills the ring, never touches what is there, and makes a pattern when one still fits', () => {
    for (let k = 0; k < 300; k++) {
      const rng = createRng(k), some: Tops = Array.from({ length: 16 }, () => (rng.chance((k % 11) / 10) ? rng.pick(ROSCA_ORDER) : null)), out = surprise(some, rng);
      expect(out).toHaveLength(16);
      out.forEach((t, i) => { expect(ROSCA_ORDER).toContain(t); if (some[i]) expect(t).toBe(some[i]); });
      if (some.filter(Boolean).length <= 1) expect(patternOf(out)).not.toBeNull();
    }
    expect(surprise(FULL, createRng(1))).toEqual(FULL);
  });
});

describe('how it is saved', () => {
  it('any ring comes back the same, also the largest; anything else is an empty one', () => {
    expect(ROSCA_TOPS.map(t => t.id)).toEqual(ROSCA_ORDER); // saved by their place: this order is forever
    for (let k = 0; k < 300; k++) {
      const rng = createRng(k), t: Tops = Array.from({ length: 16 }, () => (rng.chance(0.2) ? null : rng.pick(ROSCA_ORDER)));
      expect(unpackTops(packTops(t))).toEqual(t);
    }
    const most: Tops = Array.from({ length: 16 }, () => ROSCA_ORDER[7]!);
    expect(Number.isSafeInteger(packTops(most))).toBe(true);
    expect(unpackTops(packTops(most))).toEqual(most);
    for (const bad of [NaN, -1, 1.5, Infinity, 9 ** 16]) expect(unpackTops(bad).every(t => t === null)).toBe(true);
    expect(topsCode(tops('AB______________'))).toBe('1600000000000000');
    expect(topsCode([])).toBe('0'.repeat(16));
  });
});

describe('what it pays', () => {
  it('only from Jan 5 to Jan 10', () => {
    expect(['2027-01-04', '2027-01-05', '2027-01-10', '2027-01-11'].map(roscaOpen)).toEqual([false, true, true, false]);
    const h = at(2027, 1, 4);
    expect(info(h)).toMatchObject({ open: false, first: true, lucky: false, tops: null, next: 0 });
    expect(share(h, true)).toEqual({ ok: false, error: 'out_of_season' });
    expect(prof(h).stats.roscaYear).toBeUndefined();
  });
  it('the first one: crown, sticker, slices and a doll; again on the same day it is for the fun of it', () => {
    const h = at(2027, 1, 5), pearls = prof(h).wallet.pearls;
    expect(info(h)).toMatchObject({ open: true, first: true, today: false, days: 0, lucky: true, next: 0 });
    const r = expectOk(share(h));
    expect(r).toMatchObject({ first: true, crown: true, doll: cat.dolls[0] });
    expect(r.reward).toMatchObject(C.first);
    expect(prof(h).inventory).toMatchObject({ [cat.crown]: 1, [cat.dolls[0]!]: 1, [cat.slice]: C.slices });
    expect(prof(h).album.stickers).toContain(CATALOGS.stickers.rosca);
    expect(expectOk(share(h, true, round('ABC')))).toEqual({ first: false, reward: {}, crown: false, doll: null });
    expect(prof(h).wallet.pearls - pearls).toBe(C.first.pearls);
    expect(prof(h).inventory[cat.dolls[1]!] ?? 0).toBe(0);
    expect(info(h)).toMatchObject({ first: false, today: true, days: 1, dolls: [cat.dolls[0]], next: 1, lucky: false, tops: round('ABC') }); // the table shows the last one
  });
  it('another day pays a little; a doll counts only when that day had one', () => {
    const h = at(2027, 1, 5); expectOk(share(h));
    for (let d = 6; d <= 10; d++) {
      h.advanceDays(1);
      const before = info(h), r = expectOk(share(h, true));
      expect(r).toMatchObject({ first: false, crown: false, reward: { pearls: C.again.pearls } });
      expect(r.doll).toBe(before.lucky && before.next !== null ? cat.dolls[before.next] : null);
    }
    expect(prof(h).inventory).toMatchObject({ [cat.crown]: 1, [cat.slice]: C.slices });
    h.advanceDays(1);
    expect(share(h, true)).toEqual({ ok: false, error: 'out_of_season' });
  });
  it('who has the crown already gets the rest; a new year pays as the first, without the crown', () => {
    const h = at(2027, 1, 6);
    h.run(s => { s.profiles[h.pid()]!.inventory[cat.crown] = 1; s.profiles[h.pid()]!.world.flags.roscaDone = true; return { ok: true, value: undefined }; });
    expect(expectOk(share(h))).toMatchObject({ first: true, crown: false, doll: cat.dolls[0] });
    h.at(2028, 1, 5, 10);
    expect(info(h)).toMatchObject({ first: false, today: false, days: 0, tops: null });
    const r = expectOk(share(h));
    expect(r).toMatchObject({ first: true, crown: false });
    expect(r.reward).toMatchObject(C.first);
    expect(prof(h).inventory).toMatchObject({ [cat.crown]: 1, [cat.slice]: 2 * C.slices });
    expect(prof(h).album.stickers.filter(s => s === CATALOGS.stickers.rosca)).toHaveLength(1);
  });
});

describe('the luck', () => {
  it('is the same all day, differs between days, and never leaves out three paid days in a row', () => {
    let hits = 0, days = 0;
    for (let y = 2027; y < 2067; y++) {
      const h = at(y, 1, 5); expectOk(share(h));
      let dry = 0;
      for (let d = 0; d < 5; d++) {
        h.advanceDays(1);
        const lucky = info(h).lucky;
        h.now += 3_600_000; expect(info(h).lucky).toBe(lucky);
        expectOk(share(h)); days++;
        if (lucky) { hits++; dry = 0; } else expect(++dry).toBeLessThanOrEqual(C.dry);
      }
    }
    expect(hits / days).toBeGreaterThan(0.4); expect(hits / days).toBeLessThan(0.75);
  });
  it('the dolls come home one after the other; with the three at home one still turns up, and there is nothing more to keep', () => {
    const h = at(2027, 1, 5), got: string[] = [];
    let kissed = 0;
    for (let y = 2027; y < 2031; y++) for (let d = 5; d <= 10; d++) {
      h.at(y, 1, d, 10);
      const i = info(h), r = expectOk(share(h));
      if (r.doll) got.push(r.doll); else if (i.lucky) { expect(i.next).toBeNull(); kissed++; }
    }
    expect(got).toEqual(cat.dolls);
    expect(kissed).toBeGreaterThan(3);
    expect(info(h).dolls).toEqual(cat.dolls);
  });
});

describe('the letters', () => {
  it('Nana Coco invites once a year, while the table is out, whoever has not come yet', () => {
    const h = at(2027, 1, 4); day(h);
    expect(letters(h, '¡Ven a partir')).toHaveLength(0);
    for (let d = 0; d < 6; d++) { h.advanceDays(1); day(h); }
    expect(letters(h, '¡Ven a partir')).toHaveLength(1);
    h.at(2028, 1, 7, 10); day(h);
    expect(letters(h, '¡Ven a partir')).toHaveLength(2);
  });
  it('the tamales come once, from Feb 2, only to who shared a rosca that year, and a friend is glad to get one', () => {
    const h = at(2027, 1, 6); day(h); expectOk(share(h));
    h.at(2027, 2, 1, 10); day(h);
    expect(letters(h, '¡Tamales')).toHaveLength(0);
    for (let d = 0; d < 4; d++) { h.advanceDays(1); day(h); }
    const l = letters(h, '¡Tamales');
    expect(l).toHaveLength(1);
    expect(l[0]!.gift).toEqual({ items: [{ item: cat.tamal, qty: C.tamales.qty }] });
    for (const x of prof(h).mailbox) expect(x.body.length).toBeLessThan(CONFIG.limits.letterBodyMax);
    h.run(s => { s.profiles[h.pid()]!.inventory[cat.tamal] = 1; return { ok: true, value: undefined }; });
    expect(expectOk(h.run((s, ctx) => gift(s, ctx, h.pid(), 'castor', cat.tamal))).points).toBeGreaterThan(0);
    h.at(2028, 2, 3, 10); day(h); // nobody shared one in 2028
    expect(letters(h, '¡Tamales')).toHaveLength(1);
  });
});

it('a slice for Tula can be bought for as long as she asks for it', () => {
  const quest = CATALOGS.questTemplates.find(q => q.id === 'q_reyes_rosca')!;
  for (const d of ['2027-01-01', '2027-01-06', C.season.to].map(x => (x.length === 5 ? `2027-${x}` : x))) expect([inSeason(d, quest.season!), inSeason(d, CATALOGS.items[cat.slice]!.season!)]).toEqual([true, true]);
  expect(CATALOGS.items[cat.slice]!.season).toEqual(quest.season);
});
