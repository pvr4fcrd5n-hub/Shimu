/**
 * Pociones de Mora: brewing, drinking, the recipe book selector, saved data and the data of
 * src/data/potions.ts, with the real catalog.
 */
import { describe, expect, it } from 'vitest';
import { brewPotion, drinkPotion, fitsRecipe, partsStatus, pickFor, potionOn, recipeOf, recipeReady, stopPotion } from '../../src/core/potions';
import { activePotion, badges, inventory, potionBook } from '../../src/core/selectors';
import { migrate, normalizePotions } from '../../src/core/save/migrations';
import { ensureDay } from '../../src/core/quests';
import { CONFIG } from '../../src/core/config';
import type { Ctx } from '../../src/core/ctx';
import type { IslandQuest, ItemId, SaveFile } from '../../src/core/types';
import { CATALOGS } from '../../src/data';
import { createHarness, localMs, prof, type Harness } from './fixtures';

const P = CONFIG.potions;
const D = CATALOGS;
const R = (item: string) => recipeOf(D, item)!;
const ALL_ISLANDS = ['shimu', 'coral', 'bosque', 'cumbre'];

function harness(opts: { islands?: string[]; items?: Record<string, number> } = {}): Harness {
  const h = createHarness({ profiles: 1, now: localMs(2027, 3, 1, 10), data: D });
  h.run((s, ctx) => {
    const p = s.profiles[h.pid()];
    p.islands.unlocked = opts.islands ?? ALL_ISLANDS;
    ensureDay(s, ctx, p.id);
    p.day.quests = p.day.quests.filter(q => q.kind !== 'island'); // no Aventura pays in the middle of a brew
    for (const [id, n] of Object.entries(opts.items ?? {})) p.inventory[id] = n;
  });
  return h;
}
const brew = (h: Harness, item: string, used: ItemId[]) => h.run((s, ctx) => brewPotion(s, ctx, h.pid(), item, used));
const drink = (h: Harness, item: string) => h.run((s, ctx) => drinkPotion(s, ctx, h.pid(), item));
const inv = (h: Harness) => prof(h).inventory;
const env = (h: Harness) => ({ data: D, day: h.ctx().day, now: h.now });
const lots = (ids: string[], n = 30): Record<string, number> => Object.fromEntries(ids.map(i => [i, n]));
const BURBUJAS = ['f_shell_fan', 'f_shell_fan', 'f_daisy'];
const RICH = lots(['f_shell_fan', 'f_daisy', 'f_apple', 'f_feather', 'f_coconut', 'f_mushroom', 'f_pinecone', 'f_ice_crystal']);

describe('brewPotion', () => {
  it('takes exactly the finds given, adds the bottle, counts it and pays first-time XP', () => {
    const h = harness({ items: { f_shell_fan: 3, f_shell_spiral: 1, f_daisy: 2, f_apple: 1 } });
    const r = brew(h, 'po_burbujas', BURBUJAS);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(inv(h)).toMatchObject({ f_shell_fan: 1, f_shell_spiral: 1, f_daisy: 1, f_apple: 1, po_burbujas: 1 });
    expect(r.value).toMatchObject({ item: 'po_burbujas', first: true, made: 1, left: 1, page: 0, pageDone: false, prize: null });
    expect(r.value.reward).toEqual({ xp: P.firstXp });
    expect(prof(h).potions!.made).toEqual({ po_burbujas: 1 });
    expect(prof(h).stats.potions).toBe(1);
  });

  it('the coconut counts for "coco" or "fruta": a valid mix is accepted in any order', () => {
    const recipe = R('po_grandota'); // 1 coco + 2 fruta + 2 concha
    const base = ['f_coconut', 'f_apple', 'f_apple', 'f_shell_fan', 'f_shell_fan'];
    const mixes = [
      base, [...base].reverse(), ['f_apple', 'f_shell_fan', 'f_coconut', 'f_shell_fan', 'f_apple'],
      ['f_coconut', 'f_coconut', 'f_apple', 'f_shell_fan', 'f_shell_fan'],
      ['f_apple', 'f_coconut', 'f_coconut', 'f_shell_fan', 'f_shell_fan'],
      ['f_shell_fan', 'f_coconut', 'f_coconut', 'f_coconut', 'f_shell_fan'],
    ];
    for (const used of mixes) {
      expect(fitsRecipe(D, recipe, used), used.join()).toBe(true);
      const h = harness({ items: { f_coconut: 3, f_apple: 2, f_shell_fan: 2 } });
      expect(brew(h, 'po_grandota', used).ok, used.join()).toBe(true);
    }
    // not valid: only one fruta-or-coco short, or one concha too many
    for (const used of [['f_coconut', 'f_apple', 'f_shell_fan', 'f_shell_fan', 'f_shell_fan'], ['f_coconut', 'f_apple', 'f_shell_fan', 'f_shell_fan'], ['f_apple', 'f_apple', 'f_apple', 'f_shell_fan', 'f_shell_fan']]) {
      expect(fitsRecipe(D, recipe, used), used.join()).toBe(false);
    }
  });

  it('every failure leaves the save exactly as it was', () => {
    const own = { f_shell_fan: 2, f_daisy: 1, f_apple: 1, f_feather: 1, f_coconut: 1 };
    const GRANDOTA = ['f_coconut', 'f_apple', 'f_apple', 'f_shell_fan', 'f_shell_fan'];
    const only = (h: Harness, ...islands: string[]) => h.run(s => { s.profiles[h.pid()].islands.unlocked = islands; });
    const full = (h: Harness) => h.run(s => { s.profiles[h.pid()].inventory.po_burbujas = P.maxEach; });
    // [name, what to set up before the save is copied, the failing call, the error]
    const cases: [string, ((h: Harness) => void) | null, (h: Harness) => unknown, string][] = [
      ['unknown player', null, h => h.run((s, ctx) => brewPotion(s, ctx, 'nobody', 'po_burbujas', BURBUJAS)), 'not_found'],
      ['unknown recipe', null, h => brew(h, 'po_nope', BURBUJAS), 'not_found'],
      ['not a potion', null, h => brew(h, 'f_daisy', BURBUJAS), 'not_found'],
      ['closed page', h => only(h, 'shimu'), h => brew(h, 'po_grandota', GRANDOTA), 'locked'],
      ['not a list', null, h => brew(h, 'po_burbujas', null as never), 'invalid'],
      ['not strings', null, h => brew(h, 'po_burbujas', [1, 2, 3] as never), 'invalid'],
      ['too few', null, h => brew(h, 'po_burbujas', ['f_shell_fan', 'f_daisy']), 'invalid'],
      ['too many', null, h => brew(h, 'po_burbujas', [...BURBUJAS, 'f_daisy']), 'invalid'],
      ['wrong part', null, h => brew(h, 'po_burbujas', ['f_shell_fan', 'f_daisy', 'f_daisy']), 'invalid'],
      ['not an ingredient', null, h => brew(h, 'po_burbujas', ['f_shell_fan', 'f_shell_fan', 'f_not_a_find']), 'invalid'],
      ['not owned', null, h => brew(h, 'po_burbujas', ['f_shell_fan', 'f_shell_fan', 'f_rose']), 'not_owned'],
      ['not that many', null, h => brew(h, 'po_chiquita', ['f_apple', 'f_apple', 'f_daisy']), 'not_owned'],
      ['full of bottles', full, h => brew(h, 'po_burbujas', BURBUJAS), 'limit_reached'],
    ];
    for (const [name, prep, act, code] of cases) {
      const h = harness({ items: own });
      prep?.(h);
      const before = structuredClone(h.save);
      const r = act(h) as { ok: boolean; error?: string };
      expect(r.ok, name).toBe(false);
      expect(r.error, name).toBe(code);
      expect(h.save, name).toEqual(before);
    }
  });

  it('pays XP: first time, then a little for three brews a day, then nothing until tomorrow', () => {
    const h = harness({ items: RICH });
    const xp = () => (brew(h, 'po_burbujas', BURBUJAS) as { value: { reward: { xp?: number }; first: boolean } }).value;
    expect(xp().reward.xp).toBe(P.firstXp);
    for (let i = 0; i < P.xpPerDay; i++) expect(xp().reward.xp, `paid brew ${i}`).toBe(P.xp);
    const last = xp();
    expect(last.reward.xp).toBeUndefined();
    expect(prof(h).potions!.paid).toEqual({ day: h.ctx().day, n: P.xpPerDay });
    expect(inv(h).po_burbujas).toBe(P.maxEach);
    // a recipe never brewed before still pays its first-time XP on a day whose paid brews are used up
    expect((brew(h, 'po_chiquita', ['f_apple', 'f_apple', 'f_daisy']) as { value: { reward: { xp?: number } } }).value.reward.xp).toBe(P.firstXp);
    h.advanceDays(1);
    drink(h, 'po_burbujas');
    expect(xp().reward.xp).toBe(P.xp);
    expect(prof(h).potions!.paid!.n).toBe(1);
  });

  it('pays the page prize exactly once, with the box; an owned prize gives only the box', () => {
    const h = harness({ items: RICH });
    const quiet = [['po_burbujas', BURBUJAS], ['po_chiquita', ['f_apple', 'f_apple', 'f_daisy']]] as const;
    for (const [it, used] of quiet) expect((brew(h, it, [...used]) as { value: { pageDone: boolean } }).value.pageDone).toBe(false);
    const boxes = prof(h).boxes.length;
    const done = brew(h, 'po_veloz', ['f_apple', 'f_shell_fan', 'f_feather']);
    expect(done.ok && done.value).toMatchObject({ pageDone: true, prize: 'fu_cauldron', page: 0 });
    if (!done.ok) return;
    expect(done.value.reward).toEqual({ xp: P.firstXp, items: [{ item: 'fu_cauldron', qty: 1 }], boxes: P.pageBoxes });
    expect(inv(h).fu_cauldron).toBe(1);
    const gained = prof(h).boxes.length - boxes; // a level-up may add its own
    expect(gained).toBeGreaterThanOrEqual(P.pageBoxes.length);
    expect(prof(h).potions!.prizes).toEqual([0]);
    const again = brew(h, 'po_veloz', ['f_apple', 'f_shell_fan', 'f_feather']);
    expect(again.ok && again.value).toMatchObject({ pageDone: false, prize: null });
    expect(inv(h).fu_cauldron).toBe(1);
    expect(prof(h).boxes.length - boxes - gained).toBeLessThan(P.pageBoxes.length);

    const g = harness({ items: { ...RICH, fu_cauldron: 1 } });
    brew(g, 'po_burbujas', BURBUJAS); brew(g, 'po_chiquita', ['f_apple', 'f_apple', 'f_daisy']);
    const last = brew(g, 'po_veloz', ['f_apple', 'f_shell_fan', 'f_feather']);
    expect(last.ok && last.value).toMatchObject({ pageDone: true, prize: null });
    if (!last.ok) return;
    expect(last.value.reward.items).toBeUndefined();
    expect(last.value.reward.boxes).toEqual(P.pageBoxes);
    expect(prof(g).inventory.fu_cauldron).toBe(1);
    expect(prof(g).potions!.prizes).toEqual([0]);
  });

  it('stops at maxEach bottles and brews again once one is drunk', () => {
    const h = harness({ items: { ...RICH, po_burbujas: P.maxEach - 1 } });
    expect(brew(h, 'po_burbujas', BURBUJAS).ok).toBe(true);
    expect(brew(h, 'po_burbujas', BURBUJAS)).toEqual({ ok: false, error: 'limit_reached' });
    expect(drink(h, 'po_burbujas').ok).toBe(true);
    expect(brew(h, 'po_burbujas', BURBUJAS).ok).toBe(true);
  });

  it('the Aventura "Prepara una poción" completes with a brew', () => {
    const h = harness({ items: RICH });
    h.run((s, ctx) => {
      const p = s.profiles[h.pid()];
      const q: IslandQuest = {
        id: `${ctx.day}:island:q_mora_brew`, day: ctx.day, kind: 'island', title: 'Prepara una poción', icon: 'sparkle', status: 'open',
        reward: { pearls: 5 }, order: 9, template: 'q_mora_brew', island: 'shimu', goal: { type: 'brew', count: 1 }, progress: 0, target: 1,
      };
      p.day.quests.push(q);
    });
    expect(brew(h, 'po_burbujas', BURBUJAS).ok).toBe(true);
    const q = prof(h).day.quests.find(x => x.kind === 'island')!;
    expect(q.status).toBe('done');
    expect(CATALOGS.questTemplates.filter(t => t.goal.type === 'brew').length).toBeGreaterThanOrEqual(1);
  });
});

describe('drinking', () => {
  const owns = { po_burbujas: 2, po_veloz: 1 };

  it('uses a bottle, lasts lastsMs, is replaced by another and can be stopped', () => {
    const h = harness({ items: owns });
    const a = drink(h, 'po_burbujas');
    expect(a).toEqual({ ok: true, value: { item: 'po_burbujas', effect: 'bubbles', until: h.now + P.lastsMs } });
    expect(inv(h).po_burbujas).toBe(1);
    expect(potionOn(prof(h), D, h.now + 1000)).toMatchObject({ item: 'po_burbujas', effect: 'bubbles', left: P.lastsMs - 1000 });
    expect(activePotion(h.save, { ...env(h), now: h.now + 1000 }, h.pid())).toMatchObject({ item: 'po_burbujas', name: 'Poción Burbujas', leftMs: P.lastsMs - 1000 });
    h.now += 60_000;
    drink(h, 'po_veloz');
    expect(prof(h).potions!.on).toEqual({ item: 'po_veloz', until: h.now + P.lastsMs });
    expect(inv(h).po_veloz).toBeUndefined();
    const s = h.run((st, ctx) => stopPotion(st, ctx, h.pid()));
    expect(s).toEqual({ ok: true, value: null });
    expect(prof(h).potions!.on).toBeNull();
    expect(potionOn(prof(h), D, h.now)).toBeNull();
    expect(h.run((st, ctx) => stopPotion(st, ctx, h.pid())).ok).toBe(true);
    expect(h.run((st, ctx) => stopPotion(st, ctx, 'nobody'))).toEqual({ ok: false, error: 'not_found' });
  });

  it('needs a bottle, and a potion', () => {
    const h = harness({ items: { f_daisy: 1 } });
    const before = structuredClone(h.save);
    expect(drink(h, 'po_veloz')).toEqual({ ok: false, error: 'not_owned' });
    expect(drink(h, 'f_daisy')).toEqual({ ok: false, error: 'not_found' });
    expect(drink(h, 'po_nope')).toEqual({ ok: false, error: 'not_found' });
    expect(h.save).toEqual(before);
  });

  it('is over after lastsMs; a clock set back does not leave it on for days', () => {
    const h = harness({ items: owns });
    drink(h, 'po_burbujas');
    const p = prof(h);
    expect(potionOn(p, D, h.now + P.lastsMs - 1)).not.toBeNull();
    expect(potionOn(p, D, h.now + P.lastsMs)).toBeNull();
    expect(potionOn(p, D, h.now - 30_000)).not.toBeNull(); // a small clock jump is fine
    expect(potionOn(p, D, h.now - 3 * 60 * 60_000)).toBeNull();
    expect(potionOn(p, D, h.now - 3 * 24 * 60 * 60_000)).toBeNull();
    expect(activePotion(h.save, { ...env(h), now: h.now - 3 * 60 * 60_000 }, h.pid())).toBeNull();
    // an item this version does not know is not an effect
    const odd = structuredClone(p);
    odd.potions!.on = { item: 'po_future', until: h.now + 1000 };
    expect(potionOn(odd, D, h.now)).toBeNull();
  });
});

describe('choosing finds', () => {
  const concha = D.potions!.parts.find(x => x.id === 'concha')!.items;
  const rare = concha[concha.length - 1];

  it('pickFor never spends a rare find when a common one will do', () => {
    const h = harness({ items: { f_shell_fan: 2, [rare]: 6, f_daisy: 1 } });
    const used = pickFor(prof(h), D, R('po_burbujas'))!;
    expect(used.slice().sort()).toEqual(['f_daisy', 'f_shell_fan', 'f_shell_fan']);
    // the commoner one is chosen even when the rare one is the most owned and for the exact count
    const g = harness({ items: { f_shell_fan: 1, f_shell_spiral: 1, [rare]: 9, f_daisy: 1, f_daisy_lemon: 1, f_rose: 3 } });
    const u = pickFor(prof(g), D, R('po_burbujas'))!;
    expect(u).not.toContain(rare);
    expect(u).not.toContain('f_rose');
    expect(fitsRecipe(D, R('po_burbujas'), u)).toBe(true);
    expect(brew(g, 'po_burbujas', u).ok).toBe(true);
  });

  it('uses the coconut for the coco and leaves the fruit when it can', () => {
    const h = harness({ items: { f_coconut: 1, f_apple: 2, f_shell_fan: 2 } });
    expect(pickFor(prof(h), D, R('po_grandota'))!.slice().sort()).toEqual(['f_apple', 'f_apple', 'f_coconut', 'f_shell_fan', 'f_shell_fan']);
    const g = harness({ items: { f_coconut: 3, f_shell_fan: 2 } });
    expect(pickFor(prof(g), D, R('po_grandota'))!.slice().sort()).toEqual(['f_coconut', 'f_coconut', 'f_coconut', 'f_shell_fan', 'f_shell_fan']);
    const n = harness({ items: { f_coconut: 2, f_shell_fan: 2 } });
    expect(pickFor(prof(n), D, R('po_grandota'))).toBeNull();
  });

  it('the book\'s ready flag agrees with brewPotion for random inventories', () => {
    let seed = 20271;
    const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
    const pool = [...new Set(D.potions!.parts.flatMap(x => x.items))];
    const h = harness();
    const ctx: Ctx = h.ctx();
    let readyN = 0, notN = 0;
    for (let i = 0; i < 160; i++) {
      const s: SaveFile = structuredClone(h.save);
      const p = s.profiles[h.pid()];
      const density = 0.15 + rnd() * 0.5;
      for (const id of pool) if (rnd() < density) p.inventory[id] = 1 + Math.floor(rnd() * 3);
      if (rnd() < 0.2) p.inventory.po_burbujas = P.maxEach;
      if (rnd() < 0.2) p.islands.unlocked = ['shimu'];
      const book = potionBook(s, { data: D, day: ctx.day, now: h.now }, p.id);
      for (const page of book.pages) {
        for (const r of page.recipes) {
          const recipe = R(r.item);
          const can = page.open && !r.full && brute(recipe.parts.map(x => ({ n: x.n, items: D.potions!.parts.find(y => y.id === x.part)!.items })), p.inventory);
          expect(r.ready, `${i} ${r.item}`).toBe(can);
          expect(recipeReady(p, D, recipe)).toBe(can);
          const result = brewPotion(structuredClone(s), ctx, p.id, r.item, pickFor(p, D, recipe) ?? []);
          expect(result.ok, `${i} ${r.item}`).toBe(can);
          if (can) readyN++; else notN++;
          // per-part numbers the screen shows
          const st = partsStatus(p, D, recipe);
          r.parts.forEach((x, k) => { expect(x.have).toBe(st[k].have); expect(x.options.map(o => o.qty)).toEqual(x.options.map(o => o.qty).sort((a, b) => b - a)); });
        }
      }
      expect(book.ready).toBe(book.pages.reduce((a, pg) => a + pg.recipes.filter(r => r.ready).length, 0));
    }
    expect(readyN).toBeGreaterThan(40);
    expect(notN).toBeGreaterThan(40);
  });
});

/** Independent check: can the owned finds fill every part (any choice, found by trying them all)? */
function brute(parts: { n: number; items: readonly string[] }[], inventory: Record<string, number>): boolean {
  const avail = { ...inventory };
  const go = (pi: number, ii: number, need: number): boolean => {
    if (need === 0) return pi + 1 >= parts.length ? true : go(pi + 1, 0, parts[pi + 1].n);
    const items = parts[pi].items;
    if (ii >= items.length) return false;
    const id = items[ii];
    for (let take = Math.min(avail[id] ?? 0, need); take >= 0; take--) {
      avail[id] = (avail[id] ?? 0) - take;
      const okRest = go(pi, ii + 1, need - take);
      avail[id] = (avail[id] ?? 0) + take;
      if (okRest) return true;
    }
    return false;
  };
  return go(0, 0, parts[0].n);
}

describe('selectors', () => {
  it('potionBook has the pages, recipes, parts with their options and the totals', () => {
    const h = harness({ items: { f_shell_fan: 2, f_shell_spiral: 3, f_daisy: 1 }, islands: ['shimu'] });
    const b = potionBook(h.save, env(h), h.pid());
    expect(b.pages).toHaveLength(D.potions!.pages.length);
    expect(b.total).toBe(D.potions!.recipes.length);
    expect(b.pages.map(x => x.open)).toEqual([true, false, false, false]);
    const first = b.pages[0];
    expect(first).toMatchObject({ name: 'Para empezar', island: 'shimu', islandName: 'Isla Shimu', prize: 'fu_cauldron', prizeWon: false, brewed: 0, total: 3 });
    const rec = first.recipes.find(r => r.item === 'po_burbujas')!;
    expect(rec).toMatchObject({ name: 'Poción Burbujas', english: 'bubble potion', effect: 'bubbles', made: 0, bottles: 0, full: false, ready: true, stir: { turns: 2, dir: 'right' } });
    expect(rec.parts[0]).toMatchObject({ id: 'concha', need: 2, have: 5, icon: 'f_shell_fan' });
    expect(rec.parts[0].options.map(o => [o.item, o.qty])).toEqual([['f_shell_spiral', 3], ['f_shell_fan', 2]]);
    expect(rec.parts[1]).toMatchObject({ id: 'flor', need: 1, have: 1 });
    expect(b.ready).toBe(1);
    expect(b.pages[1].recipes.every(r => !r.ready)).toBe(true); // page closed
  });

  it('the Mochila lists bottles apart, and the badge only invites the first brew', () => {
    const h = harness({ items: { po_burbujas: 2, po_veloz: 1, f_shell_fan: 2, f_daisy: 1 } });
    const i = inventory(h.save, env(h), h.pid());
    expect(i.potions).toEqual([{ item: 'po_burbujas', name: 'Poción Burbujas', qty: 2, effect: 'bubbles' }, { item: 'po_veloz', name: 'Poción Pies Ligeros', qty: 1, effect: 'swift' }]);
    for (const k of ['finds', 'gifts', 'seeds', 'stickers', 'other'] as const) expect(i[k].some(x => x.item.startsWith('po_')), k).toBe(false);
    expect(badges(h.save, env(h), h.pid())!.potions).toBe(1);
    brew(h, 'po_burbujas', BURBUJAS);
    h.run(s => { s.profiles[h.pid()].inventory.f_shell_fan = 2; s.profiles[h.pid()].inventory.f_daisy = 1; });
    expect(badges(h.save, env(h), h.pid())!.potions).toBe(0);
    expect(badges(harness().save, env(harness()), harness().pid())!.potions).toBe(0);
  });
});

describe('saved data', () => {
  it('survives a save round trip and the migration', () => {
    const h = harness({ items: RICH });
    brew(h, 'po_burbujas', BURBUJAS);
    drink(h, 'po_burbujas');
    const back = migrate(JSON.parse(JSON.stringify(h.save)), h.now)!;
    expect(back.profiles[h.pid()].potions).toEqual(prof(h).potions);
    expect(back.profiles[h.pid()].potions!.on).toEqual({ item: 'po_burbujas', until: h.now + P.lastsMs });
  });

  it('a profile without potions stays without', () => {
    const h = harness();
    expect('potions' in prof(h)).toBe(false);
    expect('potions' in migrate(JSON.parse(JSON.stringify(h.save)), h.now)!.profiles[h.pid()]).toBe(false);
  });

  it('repairs damaged values without throwing, keeping what is good and ids it does not know', () => {
    const fixed = normalizePotions({
      made: { po_burbujas: 2, po_future: 1, po_neg: -1, po_frac: 1.5, po_str: '3', '': 4, po_nan: NaN },
      on: { item: 'po_veloz', until: 12345 },
      prizes: [0, 0, 2, -1, 1.5, '3', 3],
      paid: { day: '2027-03-01', n: 2 },
    });
    expect(fixed).toEqual({ made: { po_burbujas: 2, po_future: 1 }, on: { item: 'po_veloz', until: 12345 }, prizes: [0, 2, 3], paid: { day: '2027-03-01', n: 2 } });
    for (const bad of [null, 7, 'x', [], { made: 5, on: 'x', prizes: {}, paid: 3 }, { on: { item: '', until: 1 } }, { on: { item: 'a', until: Infinity } }, { paid: { day: 'not a day', n: 1 } }]) {
      expect(normalizePotions(bad), JSON.stringify(bad)).toEqual({ made: {}, on: null, prizes: [], paid: null });
    }
    // a whole damaged profile field never drops the rest of the profile
    const h = harness({ items: { f_daisy: 4 } });
    const raw = JSON.parse(JSON.stringify(h.save));
    raw.profiles[h.pid()].potions = { made: 'oops', on: 5, prizes: 'x', paid: [] };
    const back = migrate(raw, h.now)!.profiles[h.pid()];
    expect(back.potions).toEqual({ made: {}, on: null, prizes: [], paid: null });
    expect(back.inventory.f_daisy).toBe(4);
    raw.profiles[h.pid()].potions = 'broken';
    expect(migrate(raw, h.now)!.profiles[h.pid()].inventory.f_daisy).toBe(4);
  });
});

describe('the recipe book data', () => {
  const order = [...D.islands].sort((a, b) => a.stars - b.stars).map(i => i.id);
  const tagOf = (id: string) => D.items[id]?.find?.tag;

  it('every ingredient is a plain find: never a bug, a fish or a starfish', () => {
    for (const part of D.potions!.parts) {
      for (const id of part.items) {
        const def = D.items[id];
        expect(def?.kind, id).toBe('find');
        expect(['bicho', 'pez'], id).not.toContain(tagOf(id));
        expect(def!.find!.model, id).not.toBe('starfish');
        expect(id, id).not.toMatch(/starfish/);
      }
    }
  });

  it('every recipe can be brewed with finds of its page\'s island or earlier ones', () => {
    const pages = D.potions!.pages;
    for (const r of D.potions!.recipes) {
      const reach = order.slice(0, order.indexOf(pages[r.page].island) + 1);
      expect(reach.length, r.item).toBeGreaterThan(0);
      const inv: Record<string, number> = {};
      for (const part of r.parts) {
        const here = D.potions!.parts.find(x => x.id === part.part)!.items.filter(id => D.items[id].find!.islands.some(i => reach.includes(i)));
        expect(here.length, `${r.item}: ${part.part} on ${reach.join('>')}`).toBeGreaterThan(0);
        for (const id of here) inv[id] = part.n;
      }
      const h = harness({ items: inv });
      const used = pickFor(prof(h), D, r);
      expect(used, r.item).not.toBeNull();
      expect(brew(h, r.item, used!).ok, r.item).toBe(true);
    }
  });

  it('every recipe has its potion, a unique id, and the page prize exists', () => {
    const seen = new Set<string>();
    for (const r of D.potions!.recipes) {
      expect(D.items[r.item]?.potion, r.item).toBeDefined();
      expect(seen.has(r.item), r.item).toBe(false);
      seen.add(r.item);
    }
    for (const pg of D.potions!.pages) expect(D.items[pg.prize], pg.prize).toBeDefined();
  });
});
