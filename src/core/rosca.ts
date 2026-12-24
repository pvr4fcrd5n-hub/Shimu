/**
 * La Rosca de Reyes (docs/GAME_DESIGN.md "La Rosca de Reyes"): Nana Coco's long table across from the shops of Isla Shimu from
 * Jan 5 to Jan 10. The bread is adorned (patterns), cut in equal parts as people arrive (fractions), and three little
 * porcelain dolls hide in it.
 *
 *  - Sharing one pays once a day: the first of each year with the crown (once ever), the sticker and slices to give.
 *  - The first round ever always finds a doll; afterwards about every other day, and never more than two paid days in a
 *    row without one. Which day it is depends on the player and the day alone, so leaving and coming back changes nothing.
 *  - Nothing can be lost: a wrong cut closes again, and it can be played as often as one likes.
 *
 * No save field of its own. `Profile.stats` (a missing number is 0; an older version ignores them): 'roscaYear' the last
 * year in which one was shared, 'roscaDays' on how many days of that year, 'roscaDry' paid days since the last doll,
 * 'roscaTops' how the last one was adorned (packTops), 'roscaInvited' and 'roscaTamales' the year of the last letter of
 * each kind; and the daily counter 'rosca'. The flag 'roscaDone' is from before: that player has the crown already.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result, type Rng } from './ctx';
import type { Catalogs, RoscaTop } from '../data/schema';
import type { DayKey, ItemId, Profile, ProfileId, Reward, SaveFile } from './types';
import { bumpDaily, dailyCount, getProfile } from './common';
import { grantReward } from './economy';
import { sendSystemLetter } from './mail';
import { createRng, seedFrom } from './util/rng';
import { inSeason } from './util/time';

const C = CONFIG.rosca;
const KEY = 'rosca';

/** The table is out. */
export const roscaOpen = (day: DayKey): boolean => inSeason(day, C.season);

// ───────────────────────────── the cuts ─────────────────────────────

export interface RoscaStep {
  people: number;
  /** Marks round the ring. */
  of: number;
  /** Where it must be cut now, in any order. */
  cuts: number[];
  part: 'half' | 'third' | 'quarter' | 'sixth' | 'eighth';
}
export interface RoscaRound {
  /** The cut at mark 0 is already there. */
  steps: RoscaStep[];
  /** Seat (0 = the player) → doll; three different seats. */
  dolls: Record<number, 0 | 1 | 2>;
  /** The seats in the order in which they bite. */
  order: number[];
}

const PART: Record<number, RoscaStep['part']> = { 2: 'half', 3: 'third', 4: 'quarter', 6: 'sixth', 8: 'eighth' };

/** From one step to the next, only the cuts that are not there yet. */
function plan(of: number, people: readonly number[]): RoscaStep[] {
  const made = new Set([0]);
  return people.map(n => {
    const cuts = Array.from({ length: n }, (_, i) => (i * of) / n).filter(at => !made.has(at));
    cuts.forEach(at => made.add(at));
    return { people: n, of, cuts, part: PART[n]! };
  });
}

/**
 * One round. The very first is cut 2 → 4 → 8; from then on the days take turns with 3 → 6. `mine`: the player finds a
 * doll (`doll`: which one). The bites are never dull: whoever finds a doll is the last to bite; that is the player when
 * they have one, and when they have none a doll is still in the bread as they bite.
 */
export function roscaRound(o: { first: boolean; days: number; mine: boolean; doll?: 0 | 1 | 2 | null }, rng: Rng): RoscaRound {
  const p = o.first || o.days % 2 === 0 ? C.plans.halves : C.plans.thirds, steps = plan(p.of, p.people);
  const seats = p.people[p.people.length - 1]!, others = rng.shuffle(Array.from({ length: seats - 1 }, (_, i) => i + 1));
  const kinds = rng.shuffle([0, 1, 2] as const);
  if (o.mine && o.doll != null) kinds.sort((a, b) => Number(b === o.doll) - Number(a === o.doll)); // theirs goes first: to seat 0
  const lucky = o.mine ? [0, ...others.slice(0, 2)] : others.slice(0, 3);
  const dolls: Record<number, 0 | 1 | 2> = {};
  lucky.forEach((seat, i) => { dolls[seat] = kinds[i]!; });
  if (o.mine) return { steps, dolls, order: [...rng.shuffle(others), 0] };
  const last = rng.pick(lucky), order = rng.shuffle(others.filter(s => s !== last));
  order.splice(rng.int(1, order.length), 0, 0); // somebody bites before the player, and a doll is left for the end
  return { steps, dolls, order: [...order, last] };
}

/** `at` is one of the cuts of this step and was not made yet. */
export const cutOk = (step: RoscaStep, made: readonly number[], at: number): boolean => step.cuts.includes(at) && !made.includes(at);

// ───────────────────────────── the toppings ─────────────────────────────

/** Saved by their place in this list, which is that of ROSCA_TOPS (src/data/rosca.ts): never reorder, add at the end only with a new way of saving. */
export const ROSCA_ORDER: readonly RoscaTop[] = ['cherry', 'red', 'green', 'orange', 'fig', 'sugar', 'pink', 'nut'];
type Tops = (RoscaTop | null)[];
const BASE = ROSCA_ORDER.length + 1;

/** A clean ring of `CONFIG.rosca.places`. */
const ring = (tops: unknown): Tops => {
  const l = Array.isArray(tops) ? tops as unknown[] : [];
  return Array.from({ length: C.places }, (_, i) => (ROSCA_ORDER.includes(l[i] as RoscaTop) ? l[i] as RoscaTop : null));
};

/** One digit in base 9 for each place (0 = nothing), place 0 the smallest: with 16 places, exact in a double. */
export const packTops = (tops: Tops): number => ring(tops).reduceRight((n, t) => n * BASE + (t ? ROSCA_ORDER.indexOf(t) + 1 : 0), 0);
export function unpackTops(n: number): Tops {
  let left = Number.isSafeInteger(n) && n > 0 && n < BASE ** C.places ? n : 0;
  return Array.from({ length: C.places }, () => { const d = left % BASE; left = (left - d) / BASE; return d ? ROSCA_ORDER[d - 1]! : null; });
}
/** The same as text, for the table in the world: '0' nothing, '1' – '8' the topping. */
export const topsCode = (tops: Tops): string => ring(tops).map(t => (t ? ROSCA_ORDER.indexOf(t) + 1 : 0)).join('');

/**
 * What stands at each place of a unit `k` long that begins at `from` and goes round once, or null if the ring contradicts
 * it. (16 places are not whole threes or fives: such a pattern has one seam, where it began.)
 */
function unitAt(tops: readonly (RoscaTop | null)[], k: number, from: number): { unit: Tops; again: number } | null {
  const unit: Tops = Array.from({ length: k }, () => null);
  let again = 0;
  for (let i = 0; i < tops.length; i++) {
    const t = tops[(from + i) % tops.length]!;
    if (!t) continue;
    const had = unit[i % k];
    if (had && had !== t) return null;
    if (had) again++; else unit[i % k] = t;
  }
  return { unit, again };
}
const varied = (unit: Tops): boolean => new Set(unit).size > 1;

/** The shortest unit (2 – 5 long, at least 2 different) that repeats all the way round a full ring, from wherever it began; null if there is none. */
export function patternOf(tops: Tops): RoscaTop[] | null {
  if (!tops.length || tops.some(t => !t)) return null;
  for (let k = C.unit.min; k <= C.unit.max; k++) for (let from = 0; from < tops.length; from++) {
    const u = unitAt(tops, k, from);
    if (u && varied(u.unit)) return u.unit as RoscaTop[];
  }
  return null;
}

/** Fills what is empty, never touching what is there: goes on with the pattern if one can be seen, else a nice one that goes with it. */
export function surprise(tops: Tops, rng: Rng): Tops {
  const lay = (unit: Tops, from: number): Tops => tops.map((t, i) => t ?? unit[(i - from + tops.length) % tops.length % unit.length]!);
  // one that is already there, whole, and seen at least twice in part
  for (let k = C.unit.min; k <= C.unit.max; k++) for (let from = 0; from < tops.length; from++) {
    const u = unitAt(tops, k, from);
    if (u && u.again > 0 && u.unit.every(Boolean) && varied(u.unit)) return lay(u.unit, from);
  }
  // else one that agrees with what is there: AB, ABAC or ABCD, which close the ring without a seam, before AAB and the like
  const complete = (unit: Tops): Tops => {
    const free = rng.shuffle(ROSCA_ORDER.filter(t => !unit.includes(t))), echo = unit.length === 4 && rng.chance(0.5);
    const out = [...unit];
    out.forEach((t, i) => { if (!t) out[i] = echo && i >= 2 && i % 2 === 0 && out[0] ? out[0] : free.pop() ?? rng.pick(ROSCA_ORDER); });
    return out;
  };
  for (const k of [...rng.shuffle([2, 4]), 3, 5]) for (let from = 0; from < tops.length; from++) {
    const u = unitAt(tops, k, from), unit = u && complete(u.unit);
    if (unit && varied(unit)) return lay(unit, from);
  }
  // no pattern fits any more: two toppings, by turns, between what is there
  const two = rng.shuffle(ROSCA_ORDER).slice(0, 2);
  let n = 0;
  return tops.map(t => t ?? two[n++ % 2]!);
}

// ───────────────────────────── what is known of a player ─────────────────────────────

const num = (p: Profile, key: string): number => { const v = p.stats[key]; return typeof v === 'number' && v > 0 && v < Infinity ? Math.floor(v) : 0; };
const yearOf = (day: DayKey): number => Number(day.slice(0, 4));

export interface RoscaInfo {
  /** The long table is out: Jan 5 – Jan 10. */
  open: boolean;
  /** Never shared one, in any year. */
  first: boolean;
  /** Today's was already paid. */
  today: boolean;
  /** On how many days of this year one was shared. */
  days: number;
  /** The dolls at home. */
  dolls: ItemId[];
  /** The doll that would be found now; null: all three are home. */
  next: 0 | 1 | 2 | null;
  /** Today's paid round finds a doll (the same all day; false once it was paid). */
  lucky: boolean;
  /** How this year's last one was adorned; null: none yet. */
  tops: Tops | null;
}

export function roscaInfo(p: Profile, day: DayKey, cat: NonNullable<Catalogs['rosca']>): RoscaInfo {
  const has = (item: ItemId): boolean => (p.inventory[item] ?? 0) > 0, year = num(p, 'roscaYear'), mine = year === yearOf(day);
  const open = roscaOpen(day), today = dailyCount(p, KEY, day) > 0, next = cat.dolls.findIndex(d => !has(d));
  return {
    open, first: !year, today, days: mine ? num(p, 'roscaDays') : 0,
    dolls: cat.dolls.filter(has), next: next < 0 ? null : next as 0 | 1 | 2,
    lucky: open && !today && (!year || num(p, 'roscaDry') >= C.dry || createRng(seedFrom(KEY, p.id, day)).chance(C.luck)),
    tops: mine ? unpackTops(num(p, 'roscaTops')) : null,
  };
}

export interface RoscaResult {
  /** The first one of this year. */
  first: boolean;
  /** What it paid (empty when today's was already paid). */
  reward: Reward;
  /** The crown is in it. */
  crown: boolean;
  /** The doll that goes home, if there is one. */
  doll: ItemId | null;
}

/** The bread was shared: pays once a day, and the table keeps looking the way it was adorned. `found` only counts when `lucky` said so. */
export function shareRosca(save: SaveFile, ctx: Ctx, profileId: ProfileId, input: { tops: Tops; found: boolean }): Result<RoscaResult> {
  const p = getProfile(save, profileId), cat = ctx.data.rosca;
  if (!p || !cat) return fail('not_found');
  if (!roscaOpen(ctx.day)) return fail('out_of_season');
  if (!Array.isArray(input?.tops)) return fail('invalid');
  const info = roscaInfo(p, ctx.day, cat), first = info.days === 0;
  p.stats.roscaTops = packTops(input.tops);
  if (info.today) return ok({ first: false, reward: {}, crown: false, doll: null });
  bumpDaily(p, KEY, ctx.day);
  p.stats.roscaYear = yearOf(ctx.day);
  p.stats.roscaDays = info.days + 1;
  const found = info.lucky && input.found === true, doll = found && info.next !== null ? cat.dolls[info.next] ?? null : null;
  p.stats.roscaDry = found ? 0 : num(p, 'roscaDry') + 1;
  const crown = first && (p.inventory[cat.crown] ?? 0) <= 0 && !p.world.flags.roscaDone;
  const sticker = first ? ctx.data.stickers[C.sticker] : undefined;
  const items = [
    ...(crown ? [{ item: cat.crown, qty: 1 }] : []), ...(doll ? [{ item: doll, qty: 1 }] : []),
    ...(sticker && !p.album.stickers.includes(sticker) ? [{ item: sticker, qty: 1 }] : []), ...(first ? [{ item: cat.slice, qty: C.slices }] : []),
  ];
  const r = grantReward(save, ctx, p.id, { ...(first ? C.first : C.again), ...(items.length ? { items } : {}) }, 'other', 'Rosca de Reyes');
  return r.ok ? ok({ first, reward: r.value, crown, doll }) : r;
}

// ───────────────────────────── letters ─────────────────────────────

/** Once a day with the new day (core/quests.ts), each once a year: Nana Coco's invitation, and in February the tamales for who shared a rosca. */
export function roscaLetters(save: SaveFile, ctx: Ctx, profileId: ProfileId): void {
  const p = getProfile(save, profileId), cat = ctx.data.rosca;
  if (!p || !cat) return;
  const info = roscaInfo(p, ctx.day, cat), year = yearOf(ctx.day);
  if (info.open && !info.days && num(p, 'roscaInvited') !== year) {
    p.stats.roscaInvited = year;
    sendSystemLetter(save, ctx, p.id, '¡Ven a partir la Rosca!',
      'Castor hizo una mesa larguísima frente a las tiendas, ¡y la masa ya está lista! Ven a adornarla. Luego la partimos en pedazos iguales, para que a todos nos toque lo mismo.\n\n' +
      'Adentro se esconden tres muñequitos. ¿Quién los encontrará? Te espero hasta el 10 de enero. Con cariño, Nana Coco.', undefined, 'Nana Coco');
  }
  if (inSeason(ctx.day, C.tamales) && info.days && num(p, 'roscaTamales') !== year) {
    p.stats.roscaTamales = year;
    sendSystemLetter(save, ctx, p.id, '¡Tamales para toda la isla!',
      'El 2 de febrero es el Día de la Candelaria: a quien le sale el muñequito en la Rosca, le toca invitar los tamales. ¡Y en esta isla los invitamos entre todos!\n\n' +
      `Te mando ${C.tamales.qty}, recién salidos de la olla. Regálalos a tus amigos: saben mejor acompañados. Con cariño, Nana Coco.`,
      { items: [{ item: cat.tamal, qty: C.tamales.qty }] }, 'Nana Coco');
  }
}
