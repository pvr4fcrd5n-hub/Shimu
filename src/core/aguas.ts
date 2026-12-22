/**
 * Puesto de Aguas Frescas (docs/GAME_DESIGN.md "Puesto de Aguas Frescas"): Nana Coco lends her drinks stand. Friends
 * walk up and order; the player pours the waters, adds ice and slices, serves the glass and takes care of the money.
 *
 *  - A game is `CONFIG.aguas.clients` customers (more in the last level). Each one is worth two hearts: the drink and
 *    the money, right the first time. `pass` of all the hearts wins the level; a mistake is told kindly and corrected.
 *  - Water always comes in whole marks of the glass (halves, thirds or quarters), and the layers stay in the order in
 *    which they were poured: `pours` goes from the bottom up.
 *  - The prices are real: what a glass costs is the sum of the board (`AguaCost`), and what the customers pay goes into
 *    the piggy bank of the stand. Those pretend pesos buy what the stand still lacks; its glasses cost pearls.
 *  - Levels, the daily prize and the boxes are those of the small games (`winGame`, id 'aguas').
 *
 * No save field of its own (all of it in `stats`): 'game:aguas' level, 'aguas' levels won, 'aguas:served' customers,
 * 'aguas:caja' pretend pesos in the piggy bank, 'aguas:sold' all that were ever earned, 'stand:<id>' what the stand has,
 * 'glass:<id>' glasses owned and 'glass:on' the one in use (its place in `GLASSES`), 'recipe:<id>' secret recipes.
 * What is said and shown in words is in src/data/aguas.ts.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result, type Rng } from './ctx';
import type { DayKey, Lang, Profile, ProfileId, ProfileStage, Reward, SaveFile } from './types';
import { getProfile, spendPearls } from './common';
import { grantReward } from './economy';
import { AGUAS_GAME, AGUAS_WON_STAT, gameInfo, winGame, type GameInfo, type GameResult } from './games';
import { stageOf } from './siblings';

const C = CONFIG.aguas;

// ───────────────────────────── waters and glasses ─────────────────────────────

/** Every water, in the order in which they come to the stand. Never rename one: recipes and recordings know them. */
export const FLAVORS = ['sandia', 'limon', 'mango', 'horchata', 'uva', 'fresa', 'jamaica', 'pina', 'naranja', 'coco', 'pepino', 'mora'] as const;
export type FlavorId = (typeof FLAVORS)[number];
/** Waters of about the same colour: two of a family never stand on the counter together. */
const FAMILY: Record<FlavorId, number> = { sandia: 0, fresa: 0, jamaica: 0, limon: 1, pepino: 1, mango: 2, pina: 2, naranja: 2, horchata: 3, coco: 3, uva: 4, mora: 4 };

export interface Pour { flavor: FlavorId; marks: number }
export interface Drink {
  /** From the bottom up; two neighbours are never the same water. */
  pours: Pour[];
  ice: number;
  slices: number;
  straw: boolean;
  umbrella: boolean;
}
export interface Order extends Drink {
  /** Marks of the glass it is served in (2, 3 or 4). */
  parts: number;
}
export const emptyDrink = (): Drink => ({ pours: [], ice: 0, slices: 0, straw: false, umbrella: false });
export const marksIn = (d: Drink): number => d.pours.reduce((n, p) => n + p.marks, 0);

/** One more mark (or several) of a water on top of what is there. */
export function pourInto(d: Drink, flavor: FlavorId, marks = 1): Drink {
  const last = d.pours[d.pours.length - 1];
  const pours = last?.flavor === flavor ? [...d.pours.slice(0, -1), { flavor, marks: last.marks + marks }] : [...d.pours, { flavor, marks }];
  return { ...d, pours };
}

/** The first thing that is not as it was ordered. */
export type Miss =
  /** There is a water nobody asked for. */
  | { what: 'other'; flavor: FlavorId }
  /** One is missing altogether. */
  | { what: 'lacks'; flavor: FlavorId }
  /** The right waters, in another order. */
  | { what: 'upside'; bottom: FlavorId }
  /** The right waters in their order: too much or too little of one (marks). */
  | { what: 'amount'; flavor: FlavorId; want: number; got: number }
  | { what: 'ice' | 'slices'; want: number; got: number }
  | { what: 'straw' | 'umbrella'; want: boolean };

/** What the customer notices when they get the glass; null = just as they asked. */
export function missing(order: Order, d: Drink): Miss | null {
  const want = order.pours, got = d.pours, asked = new Set(want.map(p => p.flavor)), there = new Set(got.map(p => p.flavor));
  const other = got.find(p => !asked.has(p.flavor)); if (other) return { what: 'other', flavor: other.flavor };
  const lacks = want.find(p => !there.has(p.flavor)); if (lacks) return { what: 'lacks', flavor: lacks.flavor };
  if (got.length !== want.length || got.some((p, i) => p.flavor !== want[i]!.flavor)) return { what: 'upside', bottom: want[0]!.flavor };
  for (let i = 0; i < want.length; i++) if (got[i]!.marks !== want[i]!.marks) return { what: 'amount', flavor: want[i]!.flavor, want: want[i]!.marks, got: got[i]!.marks };
  if (d.ice !== order.ice) return { what: 'ice', want: order.ice, got: d.ice };
  if (d.slices !== order.slices) return { what: 'slices', want: order.slices, got: d.slices };
  if (d.straw !== order.straw) return { what: 'straw', want: order.straw };
  if (d.umbrella !== order.umbrella) return { what: 'umbrella', want: order.umbrella };
  return null;
}

// ───────────────────────────── a game: who comes and what they want ─────────────────────────────

export type MoneyKind = 'none' | 'count' | 'take' | 'change' | 'sum' | 'times' | 'off' | 'english';
export interface AguaCost { glass: number; ice: number; slice: number; straw: number; umbrella: number }
export interface AguaLevel {
  parts: number; mix: number; less: boolean; ice: readonly [number, number]; slices: readonly [number, number]; extras: number;
  lang: Lang | 'both'; tell: 'words' | 'fraction' | 'decimal'; money: readonly MoneyKind[]; pay: readonly number[];
  cost: { glass: readonly number[]; ice: number; slice: number; straw: number; umbrella: number };
}
const clamp = (n: number): number => Math.min(CONFIG.games.maxLevel, Math.max(1, Math.floor(n) || 1));
export const aguaLevel = (stage: ProfileStage, level: number): AguaLevel => C.levels[stage][clamp(level) - 1]! as unknown as AguaLevel;
export const aguaClients = (level: number): number => (clamp(level) === CONFIG.games.maxLevel ? C.rush : C.clients);
/** Hearts that win a game of so many customers. */
export const aguaPass = (clients: number): number => Math.ceil(clients * 2 * C.pass);

export interface Bill {
  kind: MoneyKind;
  /** One glass, by the board. */
  each: number;
  /** All that is to be paid. */
  total: number;
  /** How many equal glasses ('times'), and the discount in percent ('off'). */
  glasses: number; off: number;
  /** What the customer puts on the counter, biggest first ('count', 'change', 'english'). */
  paid: number[];
  /** Three answers to choose from ('count', 'sum', 'times', 'off', 'english'). */
  options: number[]; right: number;
  /** An amount to put together ('take' out of their purse, 'change' out of the till): `coins` are there once each, or as many as one likes. */
  build: { target: number; coins: number[]; once: boolean } | null;
}
export interface Ticket {
  /** Who orders: one of the ids given to `aguaRound`. */
  who: string;
  order: Order;
  lang: Lang;
  bill: Bill;
}
export interface AguaRound { stage: ProfileStage; level: number; tell: AguaLevel['tell']; jars: FlavorId[]; cost: AguaCost; tickets: Ticket[] }

/** What stands on the counter: one of each colour, the newest water nearly always among them. */
function pickJars(level: number, rng: Rng): FlavorId[] {
  const known = FLAVORS.slice(0, C.pool[clamp(level) - 1]!), out: FlavorId[] = [], fresh = known[known.length - 1]!;
  for (const f of [...(rng.chance(0.75) ? [fresh] : []), ...rng.shuffle(known)]) if (out.length < C.jars && !out.some(o => FAMILY[o] === FAMILY[f])) out.push(f);
  return rng.shuffle(out);
}

/** How the marks are shared among the waters of a glass. */
function shares(parts: number, mix: number, less: boolean, rng: Rng): number[] {
  if (mix === 1) return [less ? rng.int(1, parts) : parts];
  const all: number[][] = [];
  const fill = (left: number, n: number, got: number[]): void => { if (n === 1) { all.push([...got, left]); return; } for (let k = 1; k <= left - n + 1; k++) fill(left - k, n - 1, [...got, k]); };
  fill(parts, mix, []);
  return rng.pick(all);
}

function makeOrder(L: AguaLevel, jars: readonly FlavorId[], before: Order | null, rng: Rng): Order {
  // the last glass is never asked for again at once: another water at the bottom
  const pool = jars.filter(f => f !== before?.pours[0]?.flavor), first = rng.pick(pool.length ? pool : jars);
  const mix = Math.min(L.mix, L.parts, jars.length, L.mix > 2 ? rng.int(2, L.mix) : L.mix > 1 && L.less && rng.chance(0.25) ? 1 : L.mix);
  const waters = [first, ...rng.shuffle(jars.filter(f => f !== first))].slice(0, mix), marks = shares(L.parts, mix, L.less && mix === 1, rng);
  const some = L.extras ? rng.shuffle(['slices', 'straw', 'umbrella']).slice(0, L.extras) : ['slices'];
  return {
    parts: L.parts, pours: waters.map((flavor, i) => ({ flavor, marks: marks[i]! })), ice: rng.int(L.ice[0], L.ice[1]), slices: L.slices[0] || some.includes('slices') ? rng.int(L.slices[0], L.slices[1]) : 0,
    straw: some.includes('straw') && rng.chance(0.75), umbrella: some.includes('umbrella') && rng.chance(0.65),
  };
}

const round2 = (n: number): number => Math.round(n * 2) / 2;
/** What a glass costs, line by line of the board (only what it has): a glass that is not full costs its part. */
export const priceLines = (o: Order, c: AguaCost): number[] =>
  [round2((c.glass * marksIn(o)) / o.parts), o.ice * c.ice, o.slices * c.slice, o.straw ? c.straw : 0, o.umbrella ? c.umbrella : 0].filter(n => n > 0);
export const priceOf = (o: Order, c: AguaCost): number => priceLines(o, c).reduce((a, b) => a + b, 0);

/** An amount in coins, biggest first; now and then a big one is broken into smaller ones, as it comes out of a pocket. */
export function coinsFor(amount: number, rng: Rng, most = Infinity, loose = 0.35): number[] {
  const out: number[] = [], least = amount % 1 ? 0 : 1; let left = round2(amount);
  while (left > 0) {
    const fit = C.coins.filter(c => c <= left && c <= most && c >= least), big = fit[fit.length - 1]; if (!big) break;
    const next = fit.length > 1 && rng.chance(loose) ? fit[fit.length - 2]! : big;
    out.push(next); left = round2(left - next);
  }
  return out.sort((a, b) => b - a);
}
/** Whether some of these coins make exactly that. */
export function canMake(target: number, coins: readonly number[]): boolean {
  let sums = new Set([0]);
  for (const c of coins) sums = new Set([...sums, ...[...sums].map(s => round2(s + c))]);
  return sums.has(round2(target));
}

/** Two wrong answers beside the right one: the ones a child would give, never the same twice. */
function three(good: number, bad: number[], rng: Rng): Pick<Bill, 'options' | 'right'> {
  const pool = [...new Set(bad.map(round2))].filter(b => b > 0 && b !== good);
  for (let k = 1; pool.length < 2; k++) for (const b of [good + k, good - k]) if (b > 0 && !pool.includes(b)) pool.push(b);
  const options = rng.shuffle(pool.slice(0, 4)).slice(0, 2), right = rng.int(0, 2);
  options.splice(right, 0, good);
  return { options, right };
}

function makeBill(kind: MoneyKind, stage: ProfileStage, L: AguaLevel, o: Order, c: AguaCost, n: number, rng: Rng): Bill {
  const each = priceOf(o, c), none: Bill = { kind, each, total: each, glasses: 1, off: 0, paid: [], options: [], right: 0, build: null };
  if (kind === 'none') return { ...none, paid: coinsFor(each, rng) };
  if (kind === 'count') { const paid = coinsFor(each, rng, Math.min(10, each - 1), 0.45); return { ...none, paid, ...three(each, [each + 1, each - 1, paid.length, each + 2, each - 2, each + 5], rng) }; }
  if (kind === 'take') {
    // (never the price in one coin: there is something to put together)
    const purse = coinsFor(each, rng, Math.min(10, each - 1)), extra = rng.shuffle([1, 2, 2, 5, 5, 10].filter(x => x !== each)).slice(0, Math.max(2, 6 - purse.length));
    return { ...none, build: { target: each, coins: rng.shuffle([...purse, ...extra]), once: true } };
  }
  if (kind === 'change' || kind === 'english') {
    const paid = L.pay.find(p => p > each) ?? C.coins.find(p => p > each) ?? each, change = round2(paid - each);
    if (kind === 'english') return { ...none, paid: [paid], ...three(change, [change + 10, change - 10, change + 1, change - 1, each], rng) };
    const most = C.till[stage], cents = change % 1 !== 0;
    return { ...none, paid: [paid], build: { target: change, coins: C.coins.filter(x => x <= most && x <= Math.max(5, change) && (cents || x >= 1)), once: false } };
  }
  if (kind === 'sum') {
    const extras = o.ice * c.ice + o.slices * c.slice + (o.straw ? c.straw : 0) + (o.umbrella ? c.umbrella : 0);
    return { ...none, ...three(each, [each - extras + o.ice + o.slices, each - o.ice * c.ice, each - o.slices * c.slice, each + c.slice, each - 1, each + 1], rng) };
  }
  if (kind === 'times') {
    const glasses = rng.int(C.times[0], C.times[1]), total = round2(each * glasses);
    return { ...none, glasses, total, ...three(total, [total + each, total - each, each + glasses, total + 10, total - 10], rng) };
  }
  // off: the price of the glass is a round one (its level says so), so every discount comes out in whole pesos
  const some = C.offs.filter(q => ((each * q) / 100) % 1 === 0), off = some[(n * 3 + Math.floor(each / 20)) % some.length]!, cut = (each * off) / 100, total = round2(each - cut);
  return { ...none, off, total, ...three(total, [cut, each - off, each + cut, total + 5, total - 5], rng) };
}

/** The money of an order: with several kinds in a level, one after the other; what cannot be asked with this price is asked in another way. */
function billOf(L: AguaLevel, stage: ProfileStage, o: Order, c: AguaCost, n: number, rng: Rng): Bill {
  const each = priceOf(o, c), fits = (k: MoneyKind): boolean =>
    k === 'off' ? each > 0 && each % 20 === 0 : k === 'times' ? !o.ice && !o.slices || each * C.times[1] <= 200 : k === 'change' ? L.pay.some(p => p > each) : k === 'sum' ? o.ice + o.slices > 0 : true;
  const turn = L.money.map((_, i) => L.money[(n + i) % L.money.length]!), kind = turn.find(fits) ?? 'change';
  return makeBill(kind, stage, L, o, c, n, rng);
}

const costOf = (L: AguaLevel, rng: Rng): AguaCost => ({ glass: rng.pick(L.cost.glass), ice: L.cost.ice, slice: L.cost.slice, straw: L.cost.straw, umbrella: L.cost.umbrella });
/** Discounts and equal glasses are asked with nothing but water in a full glass: the numbers stay round. */
const plain = (L: AguaLevel, n: number, o: Order): Order => {
  const kind = L.money[n % L.money.length]!;
  return kind === 'off' || (kind === 'times' && L.money.length > 1) ? { ...o, ice: 0, slices: 0, straw: false, umbrella: false, pours: marksIn(o) === o.parts ? o.pours : [{ ...o.pours[0]!, marks: o.parts }] } : o;
};

/**
 * A whole game: the jars of the counter, the prices of the board and a ticket for each customer. `who`: everybody who
 * may come (ids), each at most once unless there are too few of them.
 */
export function aguaRound(stage: ProfileStage, level: number, who: readonly string[], rng: Rng): AguaRound {
  const at = clamp(level), L = aguaLevel(stage, at), clients = aguaClients(at), line: string[] = [];
  while (line.length < clients) { const more = rng.shuffle(who.length ? who : ['']); if (more.length > 1 && more[0] === line[line.length - 1]) more.push(more.shift()!); line.push(...more); }
  const jars = pickJars(at, rng), cost = costOf(L, rng), tickets: Ticket[] = []; let before: Order | null = null;
  for (let i = 0; i < clients; i++) {
    const order: Order = plain(L, i, makeOrder(L, jars, before, rng)); before = order;
    tickets.push({ who: line[i]!, order, lang: L.lang === 'both' ? (i % 2 ? 'en' : 'es') : L.lang, bill: billOf(L, stage, order, cost, i, rng) });
  }
  return { stage, level: at, tell: L.tell, jars, cost, tickets };
}

// ───────────────────────────── inventing a water ─────────────────────────────

/** Secret recipes: these waters together, in any order and amount, and nothing else. Never rename or reuse an id. */
export const RECIPES = {
  atardecer: ['mango', 'fresa'], sirena: ['uva', 'limon'], nube: ['coco', 'horchata'], volcan: ['jamaica', 'naranja'], selva: ['pina', 'coco'],
  dragon: ['pepino', 'limon', 'pina'], unicornio: ['fresa', 'mora', 'horchata'], galaxia: ['mora', 'uva', 'coco'],
} as const satisfies Record<string, readonly FlavorId[]>;
export type RecipeId = keyof typeof RECIPES;
export const RECIPE_IDS = Object.keys(RECIPES) as RecipeId[];
export function recipeOf(d: Drink): RecipeId | null {
  const has = new Set(d.pours.map(p => p.flavor));
  return RECIPE_IDS.find(id => RECIPES[id].length === has.size && RECIPES[id].every(f => has.has(f))) ?? null;
}

// ───────────────────────────── the stand ─────────────────────────────

export const STAND = Object.keys(C.stand) as StandId[];
export type StandId = keyof typeof C.stand;
export const GLASSES = Object.keys(C.glasses) as GlassId[];
export type GlassId = keyof typeof C.glasses;

const whole = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0);
export const CAJA_STAT = 'aguas:caja', SOLD_STAT = 'aguas:sold', SERVED_STAT = 'aguas:served', GLASS_ON_STAT = 'glass:on';
const standKey = (id: StandId): string => `stand:${id}`, glassKey = (id: GlassId): string => `glass:${id}`, recipeKey = (id: RecipeId): string => `recipe:${id}`;
export const hasStand = (p: Profile, id: StandId): boolean => whole(p.stats[standKey(id)]) > 0;
export const hasGlass = (p: Profile, id: GlassId): boolean => !C.glasses[id] || whole(p.stats[glassKey(id)]) > 0;
export const glassOf = (p: Profile): GlassId => { const g = GLASSES[Math.floor(whole(p.stats[GLASS_ON_STAT]))]; return g && hasGlass(p, g) ? g : GLASSES[0]!; };
export const hasRecipe = (p: Profile, id: RecipeId): boolean => whole(p.stats[recipeKey(id)]) > 0;

export interface AguasInfo {
  game: GameInfo<typeof AGUAS_GAME>;
  stage: ProfileStage;
  daily: Reward;
  /** Levels won ever, and customers served. */
  wins: number; served: number;
  /** Pretend pesos in the piggy bank now, and all that were ever earned. */
  caja: number; sold: number;
  stand: { id: StandId; cost: number; owned: boolean }[];
  glasses: { id: GlassId; price: number; owned: boolean; on: boolean }[];
  recipes: { id: RecipeId; found: boolean }[];
  /** The waters known at the level that is played now. */
  known: FlavorId[];
  pearls: number;
}
export function aguasInfo(p: Profile, day: DayKey): AguasInfo {
  const game = gameInfo(p, day, AGUAS_GAME), stage = stageOf(p), on = glassOf(p);
  return {
    game, stage, daily: { pearls: CONFIG.games.daily.pearls, xp: CONFIG.games.daily.xp }, wins: Math.floor(whole(p.stats[AGUAS_WON_STAT])), served: Math.floor(whole(p.stats[SERVED_STAT])),
    caja: whole(p.stats[CAJA_STAT]), sold: whole(p.stats[SOLD_STAT]),
    stand: STAND.map(id => ({ id, cost: C.stand[id][stage], owned: hasStand(p, id) })),
    glasses: GLASSES.map(id => ({ id, price: C.glasses[id], owned: hasGlass(p, id), on: id === on })),
    recipes: RECIPE_IDS.map(id => ({ id, found: hasRecipe(p, id) })), known: FLAVORS.slice(0, C.pool[game.level - 1]!), pearls: p.wallet.pearls,
  };
}

export interface AguasEnd { level: number; /** Customers served, and hearts got (two each at most). */ clients: number; hearts: number; /** Pretend pesos they paid. */ pesos: number }
export interface AguasResult { won: boolean; /** Null when the level was not won. */ game: GameResult<typeof AGUAS_GAME> | null; pesos: number; caja: number }

/** The last customer went away happy. The pesos stay in the piggy bank, won or not. */
export function finishAguas(save: SaveFile, ctx: Ctx, profileId: ProfileId, end: AguasEnd): Result<AguasResult> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const { level, clients, hearts, pesos } = end, now = gameInfo(p, ctx.day, AGUAS_GAME);
  if (!Number.isInteger(level) || level < 1 || level > now.level || clients !== aguaClients(level)) return fail('invalid');
  if (!Number.isInteger(hearts) || hearts < 0 || hearts > clients * 2 || !(pesos >= 0) || pesos > clients * C.most || (pesos * 2) % 1 !== 0) return fail('invalid');
  let game: AguasResult['game'] = null;
  if (hearts >= aguaPass(clients)) {
    const r = winGame(save, ctx, profileId, AGUAS_GAME, level);
    if (!r.ok) return r;
    game = r.value;
  }
  p.stats[CAJA_STAT] = whole(p.stats[CAJA_STAT]) + pesos;
  p.stats[SOLD_STAT] = whole(p.stats[SOLD_STAT]) + pesos;
  p.stats[SERVED_STAT] = whole(p.stats[SERVED_STAT]) + clients;
  return ok({ won: !!game, game, pesos, caja: p.stats[CAJA_STAT]! });
}

/** Something new for the stand, paid with what it earned. */
export function buyStand(save: SaveFile, _ctx: Ctx, profileId: ProfileId, id: StandId): Result<{ id: StandId; cost: number; caja: number }> {
  const p = getProfile(save, profileId), def = C.stand[id];
  if (!p || !def) return fail('not_found');
  if (hasStand(p, id)) return fail('already_done');
  const cost = def[stageOf(p)], caja = whole(p.stats[CAJA_STAT]);
  if (caja < cost) return fail('not_allowed');
  p.stats[CAJA_STAT] = caja - cost;
  p.stats[standKey(id)] = 1;
  return ok({ id, cost, caja: caja - cost });
}

/** A new glass, paid with pearls; it is used from now on. */
export function buyGlass(save: SaveFile, _ctx: Ctx, profileId: ProfileId, id: GlassId): Result<{ id: GlassId; cost: number }> {
  const p = getProfile(save, profileId), cost = C.glasses[id], at = GLASSES.indexOf(id);
  if (!p || at < 0) return fail('not_found');
  if (hasGlass(p, id)) return fail('already_done');
  if (!spendPearls(p, cost)) return fail('not_enough_pearls');
  p.stats.pearlsSpent = (p.stats.pearlsSpent ?? 0) + cost;
  p.stats[glassKey(id)] = 1;
  p.stats[GLASS_ON_STAT] = at;
  return ok({ id, cost });
}
export function chooseGlass(save: SaveFile, _ctx: Ctx, profileId: ProfileId, id: GlassId): Result<{ id: GlassId }> {
  const p = getProfile(save, profileId), at = GLASSES.indexOf(id);
  if (!p || at < 0) return fail('not_found');
  if (!hasGlass(p, id)) return fail('not_owned');
  p.stats[GLASS_ON_STAT] = at;
  return ok({ id });
}

/** A water was invented: which secret recipe it is, and what is paid the first time (nothing for any other mixture). */
export function tryRecipe(save: SaveFile, ctx: Ctx, profileId: ProfileId, drink: Drink): Result<{ recipe: RecipeId | null; first: boolean; reward: Reward }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (drink.pours.some(q => !FLAVORS.includes(q.flavor))) return fail('invalid');
  const recipe = recipeOf(drink);
  if (!recipe || hasRecipe(p, recipe)) return ok({ recipe, first: false, reward: {} });
  p.stats[recipeKey(recipe)] = 1;
  const r = grantReward(save, ctx, profileId, { pearls: C.recipe.pearls, xp: C.recipe.xp }, 'other', 'Receta secreta');
  if (!r.ok) return r;
  return ok({ recipe, first: true, reward: r.value });
}
