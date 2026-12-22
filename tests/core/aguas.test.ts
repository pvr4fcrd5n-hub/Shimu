/** Puesto de Aguas Frescas: orders that can be served, money that can be paid, and pesos and prizes that are never lost or paid twice. */
import { describe, expect, it } from 'vitest';
import {
  FLAVORS, GLASSES, RECIPES, RECIPE_IDS, STAND, aguaClients, aguaLevel, aguaPass, aguaRound, aguasInfo, buyGlass, buyStand, canMake, chooseGlass, emptyDrink, finishAguas, marksIn, missing, pourInto, priceLines,
  priceOf, tryRecipe, type AguaRound, type AguasEnd, type Drink, type GlassId, type Order, type StandId, type Ticket,
} from '../../src/core/aguas';
import { CONFIG } from '../../src/core/config';
import type { ProfileStage } from '../../src/core/types';
import { createRng } from '../../src/core/util/rng';
import { createHarness, prof, type Harness } from './fixtures';

const C = CONFIG.aguas, STAGES: ProfileStage[] = ['peque', 'grande'], WHO = ['tula', 'robin', 'castor', 'luna', 'tito', 'mimi', 'olita'];
const sum = (a: readonly number[]): number => a.reduce((x, y) => x + y, 0);
/** Every game of both styles: ten levels, 300 deals each. */
function games(see: (r: AguaRound, why: string) => void): void {
  for (const stage of STAGES) for (let level = 1; level <= 10; level++) for (let seed = 1; seed <= 300; seed++) see(aguaRound(stage, level, WHO, createRng(seed * 37 + level)), `${stage} ${level} #${seed}`);
}
const served = (o: Order): Drink => ({ pours: o.pours, ice: o.ice, slices: o.slices, straw: o.straw, umbrella: o.umbrella });

describe('the orders', () => {
  it('everything asked for is on the counter and fits the glass, and the same glass is never asked for twice running', () => {
    games((r, why) => {
      const L = aguaLevel(r.stage, r.level);
      if (r.tickets.length !== aguaClients(r.level) || r.jars.length !== C.jars || new Set(r.jars).size !== C.jars) throw new Error(`${why}: ${r.tickets.length} customers, jars ${r.jars}`);
      for (const f of r.jars) if (FLAVORS.indexOf(f) >= C.pool[r.level - 1]!) throw new Error(`${why}: ${f} is not known yet`);
      r.tickets.forEach((t, i) => {
        const o = t.order, before = r.tickets[i - 1], bad = (what: string): never => { throw new Error(`${why} customer ${i + 1}: ${what} ${JSON.stringify(t)}`); };
        if (o.pours.some(p => !r.jars.includes(p.flavor))) bad('a water that is not there');
        if (o.parts !== L.parts || o.pours.some(p => !Number.isInteger(p.marks) || p.marks < 1) || marksIn(o) > o.parts || !o.pours.length) bad('marks');
        if (!L.less && marksIn(o) !== o.parts) bad('not full');
        if (new Set(o.pours.map(p => p.flavor)).size !== o.pours.length || o.pours.length > L.mix) bad('waters');
        if (o.ice < 0 || o.ice > C.ice || o.slices < 0 || o.slices > C.slices) bad('ice or slices');
        if (!L.extras && (o.straw || o.umbrella)) bad('an extra this level does not have');
        if (before && JSON.stringify(before.order) === JSON.stringify(o)) bad('the same again');
        if (before && before.who === t.who) bad('the same customer again');
        if (missing(o, served(o)) !== null) bad('the right glass is not right');
      });
    });
  });

  it('with only one friend to come, or none, there is still a game', () => {
    expect(aguaRound('peque', 10, ['tula'], createRng(1)).tickets.map(t => t.who)).toEqual(Array(6).fill('tula'));
    expect(aguaRound('grande', 1, [], createRng(1)).tickets).toHaveLength(5);
  });
});

describe('the money', () => {
  it('prices add up, answers are three and only one is right, and every amount can be made', () => {
    const kinds = new Set<string>(), places = [0, 0, 0];
    const check = (r: AguaRound, t: Ticket, bad: (what: string) => never): void => {
      const o = t.order, b = t.bill, c = r.cost;
      // worked out apart, from the board
      const each = (c.glass * marksIn(o)) / o.parts + o.ice * c.ice + o.slices * c.slice + (o.straw ? c.straw : 0) + (o.umbrella ? c.umbrella : 0);
      if (b.each !== each || priceOf(o, c) !== each || sum(priceLines(o, c)) !== each || each <= 0) bad(`one costs ${each}`);
      const total = b.kind === 'times' ? each * b.glasses : b.kind === 'off' ? each - (each * b.off) / 100 : each;
      if (b.total !== total || (total * 2) % 1 !== 0) bad(`the total is ${total}`);
      if (b.total > C.most) bad('more than a customer can leave');
      if (b.kind === 'count' || b.kind === 'none') { if (sum(b.paid) !== total) bad('what they pay'); if (b.paid.some(p => !(C.coins as readonly number[]).includes(p))) bad('a coin there is not'); }
      if (b.kind === 'change' || b.kind === 'english') { if (b.paid.length !== 1 || !(C.coins as readonly number[]).includes(b.paid[0]!) || b.paid[0]! <= total) bad('what they pay with'); }
      if (b.kind === 'off' && (!b.off || total % 1 !== 0)) bad('the discount');
      const change = b.paid[0]! - total;
      if (b.kind === 'take' || b.kind === 'change') {
        const { target, coins, once } = b.build!;
        if (target !== (b.kind === 'take' ? total : change) || once !== (b.kind === 'take') || new Set(coins).size !== coins.length && !once) bad('what to put together');
        // (the till has as many as one likes: the smallest one alone makes it, and never needs a long row)
        if (once ? !canMake(target, coins) || coins.includes(target) : !coins.some(x => target % x === 0)) bad('it cannot be made');
        if (once && coins.length > 12) bad('too many coins in the purse');
        if (b.options.length) bad('a question too many');
      } else if (b.kind !== 'none') {
        const good = b.kind === 'english' ? change : total;
        if (b.options.length !== 3 || new Set(b.options).size !== 3 || b.options[b.right] !== good || b.options.some(x => x <= 0 || (x * 2) % 1 !== 0)) bad(`the answers, for ${good}`);
        if (b.kind === 'english' && b.options.some(x => x > 100 || x % 1 !== 0)) bad('a number without its English word');
        places[b.right]!++;
      }
      kinds.add(b.kind);
    };
    games((r, why) => r.tickets.forEach((t, i) => check(r, t, what => { throw new Error(`${why} customer ${i + 1}: ${what} ${JSON.stringify({ t, cost: r.cost })}`); })));
    expect([...kinds].sort()).toEqual(['change', 'count', 'english', 'none', 'off', 'sum', 'take', 'times']);
    for (const n of places) expect(n / sum(places)).toBeGreaterThan(0.3);
  });

  it('each level asks what its name says, for nearly every customer', () => {
    for (const stage of STAGES) for (let level = 1; level <= 10; level++) {
      const want = aguaLevel(stage, level).money; let odd = 0;
      for (let seed = 1; seed <= 100; seed++) for (const t of aguaRound(stage, level, WHO, createRng(seed)).tickets) if (!want.includes(t.bill.kind)) odd++;
      expect(odd, `${stage} ${level}`).toBe(0);
    }
  });
});

describe('what is missing', () => {
  const order: Order = { parts: 4, pours: [{ flavor: 'mango', marks: 1 }, { flavor: 'limon', marks: 3 }], ice: 2, slices: 1, straw: true, umbrella: false }, right = served(order);
  const of = (d: Partial<Drink>) => missing(order, { ...right, ...d });

  it('is null for the right glass, poured mark by mark', () => {
    let d = pourInto(emptyDrink(), 'mango'); for (let i = 0; i < 3; i++) d = pourInto(d, 'limon');
    expect(missing(order, { ...d, ice: 2, slices: 1, straw: true })).toBeNull();
  });
  it('tells each kind of mistake, the waters before the rest', () => {
    const wrongRest = { ice: 0, slices: 0, straw: false, umbrella: true };
    expect(missing(order, emptyDrink())).toEqual({ what: 'lacks', flavor: 'mango' });
    expect(of({ pours: [...order.pours, { flavor: 'uva', marks: 1 }], ...wrongRest })).toEqual({ what: 'other', flavor: 'uva' });
    expect(of({ pours: [{ flavor: 'mango', marks: 4 }], ...wrongRest })).toEqual({ what: 'lacks', flavor: 'limon' });
    expect(of({ pours: [...order.pours].reverse(), ...wrongRest })).toEqual({ what: 'upside', bottom: 'mango' });
    expect(of({ pours: [{ flavor: 'mango', marks: 1 }, { flavor: 'limon', marks: 2 }, { flavor: 'mango', marks: 1 }] })).toEqual({ what: 'upside', bottom: 'mango' });
    expect(of({ pours: [{ flavor: 'mango', marks: 2 }, { flavor: 'limon', marks: 2 }], ...wrongRest })).toEqual({ what: 'amount', flavor: 'mango', want: 1, got: 2 });
    expect(of({ pours: [{ flavor: 'mango', marks: 1 }, { flavor: 'limon', marks: 2 }] })).toEqual({ what: 'amount', flavor: 'limon', want: 3, got: 2 });
    expect(of({ ...wrongRest })).toEqual({ what: 'ice', want: 2, got: 0 });
    expect(of({ slices: 3 })).toEqual({ what: 'slices', want: 1, got: 3 });
    expect(of({ straw: false, umbrella: true })).toEqual({ what: 'straw', want: true });
    expect(of({ umbrella: true })).toEqual({ what: 'umbrella', want: false });
  });
});

const actions = (h: Harness) => ({
  finish: (end: AguasEnd) => h.run((s, ctx) => finishAguas(s, ctx, h.pid(), end)), stand: (id: StandId) => h.run((s, ctx) => buyStand(s, ctx, h.pid(), id)),
  glass: (id: GlassId) => h.run((s, ctx) => buyGlass(s, ctx, h.pid(), id)), choose: (id: GlassId) => h.run((s, ctx) => chooseGlass(s, ctx, h.pid(), id)),
  taste: (d: Drink) => h.run((s, ctx) => tryRecipe(s, ctx, h.pid(), d)), info: () => aguasInfo(prof(h)!, h.ctx().day),
});

describe('the end of a game', () => {
  it('seven hearts of ten win; the pesos stay, won or not; it pays once a day', () => {
    const h = createHarness({ profiles: 1 }), a = actions(h), pearls = () => prof(h)!.wallet.pearls, start = pearls();
    expect([aguaPass(5), aguaPass(6)]).toEqual([7, 9]);
    expect(a.finish({ level: 1, clients: 5, hearts: 6, pesos: 25 })).toMatchObject({ ok: true, value: { won: false, game: null, pesos: 25, caja: 25 } });
    expect(pearls()).toBe(start);
    expect(a.finish({ level: 1, clients: 5, hearts: 7, pesos: 12.5 })).toMatchObject({ ok: true, value: { won: true, caja: 37.5, game: { levelUp: true, next: 2, reward: { pearls: 5, xp: 5 } } } });
    expect(a.finish({ level: 2, clients: 5, hearts: 10, pesos: 30 })).toMatchObject({ ok: true, value: { won: true, caja: 67.5, game: { reward: {} } } });
    expect(pearls() - start).toBe(5);
    expect(a.info()).toMatchObject({ wins: 2, served: 15, caja: 67.5, sold: 67.5, game: { level: 3, paidToday: true } });
    h.advanceDays(1);
    expect(a.finish({ level: 1, clients: 5, hearts: 10, pesos: 0 })).toMatchObject({ ok: true, value: { game: { levelUp: false, reward: { pearls: 5 } } } });
  });

  it('refuses what cannot be and leaves the save as it was; an old or broken save is read as empty', () => {
    const h = createHarness({ profiles: 1 }), a = actions(h), was = JSON.stringify(h.save), good: AguasEnd = { level: 1, clients: 5, hearts: 7, pesos: 25 };
    for (const no of [{ level: 2 }, { level: 0 }, { level: 1.5 }, { level: NaN }, { clients: 6 }, { clients: 0 }, { hearts: 11 }, { hearts: -1 }, { hearts: 7.5 }, { hearts: NaN }, { pesos: -1 }, { pesos: NaN }, { pesos: Infinity }, { pesos: 5 * C.most + 1 }, { pesos: 0.3 }])
      expect(a.finish({ ...good, ...no }).ok, JSON.stringify(no)).toBe(false);
    expect(JSON.stringify(h.save)).toBe(was);
    expect(a.info()).toMatchObject({ caja: 0, sold: 0, served: 0, wins: 0 });
    h.run(s => { Object.assign(s.profiles[h.pid()]!.stats, { 'aguas:caja': NaN, 'aguas:served': -4, 'glass:on': 99 }); });
    expect(a.info()).toMatchObject({ caja: 0, served: 0 });
    expect(a.info().glasses.find(g => g.on)?.id).toBe('clasico');
  });
});

describe('the stand, the glasses and the recipes', () => {
  it('a piece is paid once, with the pesos of the piggy bank, at the price of each style', () => {
    const h = createHarness({ profiles: 1 }), a = actions(h);
    expect(a.stand('papel')).toMatchObject({ ok: false });
    a.finish({ level: 1, clients: 5, hearts: 0, pesos: 100 });
    expect(a.stand('papel')).toMatchObject({ ok: true, value: { cost: 30, caja: 70 } });
    expect(a.stand('papel')).toMatchObject({ ok: false, error: 'already_done' });
    expect(a.stand('toldo')).toMatchObject({ ok: false });
    expect(a.stand('nada' as StandId)).toMatchObject({ ok: false });
    expect(a.info()).toMatchObject({ caja: 70, sold: 100 });
    expect(a.info().stand.filter(s => s.owned).map(s => s.id)).toEqual(['papel']);
    h.run(s => { s.profiles[h.pid()]!.stage = 'grande'; });
    expect(a.info().stand.find(s => s.id === 'macetas')?.cost).toBe(130);
    expect(a.stand('macetas').ok).toBe(false);
  });

  it('glasses cost pearls, once; the new one is in use, and only what one has can be chosen', () => {
    const h = createHarness({ profiles: 1 }), a = actions(h), set = (n: number) => h.run(s => { s.profiles[h.pid()]!.wallet.pearls = n; }), on = () => a.info().glasses.find(g => g.on)?.id;
    set(59);
    expect(a.glass('rayas')).toMatchObject({ ok: false, error: 'not_enough_pearls' });
    expect([prof(h)!.wallet.pearls, on()]).toEqual([59, 'clasico']);
    set(100);
    expect(a.glass('rayas')).toMatchObject({ ok: true, value: { cost: 60 } });
    expect([prof(h)!.wallet.pearls, on()]).toEqual([40, 'rayas']);
    expect(a.glass('rayas').ok || a.glass('clasico').ok).toBe(false);
    expect(prof(h)!.wallet.pearls).toBe(40);
    expect(a.choose('gatito')).toMatchObject({ ok: false, error: 'not_owned' });
    expect(a.choose('clasico').ok).toBe(true);
    expect(on()).toBe('clasico');
  });

  it('a secret recipe is found in any order and amount, only with its own waters, and pays once', () => {
    const h = createHarness({ profiles: 1 }), a = actions(h), start = prof(h)!.wallet.pearls;
    const mix = (...f: string[]): Drink => f.reduce((d, x) => pourInto(d, x as never), emptyDrink());
    expect(a.taste(mix('fresa', 'mango', 'fresa'))).toMatchObject({ ok: true, value: { recipe: 'atardecer', first: true, reward: { pearls: C.recipe.pearls } } });
    expect(a.taste(mix('mango', 'fresa'))).toMatchObject({ ok: true, value: { recipe: 'atardecer', first: false, reward: {} } });
    expect(prof(h)!.wallet.pearls - start).toBe(C.recipe.pearls);
    for (const d of [emptyDrink(), mix('mango'), mix('mango', 'fresa', 'uva')]) expect(a.taste(d)).toMatchObject({ ok: true, value: { recipe: null, first: false } });
    expect(a.taste(mix('cola')).ok).toBe(false);
    // every one can be made with the four marks of the glass, and no two are the same mixture
    for (const id of RECIPE_IDS) expect(a.taste(mix(...RECIPES[id])), id).toMatchObject({ value: { recipe: id } });
    expect(new Set(RECIPE_IDS.map(id => [...RECIPES[id]].sort().join())).size).toBe(RECIPE_IDS.length);
    expect(a.info().recipes.every(r => r.found)).toBe(true);
  });

  it('about the same games for both styles fill the piggy bank for the whole stand', () => {
    // what a player leaves at the level they are at, going up one a game and staying at the last
    const need = STAGES.map(stage => {
      const all = sum(STAND.map(id => C.stand[id][stage])); let got = 0, n = 0;
      while (got < all && n < 60) { n++; got += sum(aguaRound(stage, Math.min(10, n), WHO, createRng(n * 11)).tickets.map(t => t.bill.total)); }
      return n;
    });
    for (const n of need) { expect(n, `${need}`).toBeGreaterThan(6); expect(n, `${need}`).toBeLessThan(25); }
    expect(GLASSES[0]).toBe('clasico');
  });
});
