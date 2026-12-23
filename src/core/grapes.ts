/**
 * Las doce uvas (docs/GAME_DESIGN.md "Las doce uvas"): the party of the last night of the year, on the beach
 * of Isla Shimu from Dec 31 to Jan 6. Twelve grapes, one for each month; whoever eats them all may ask for three wishes.
 *
 *  - Eating the twelve pays once a day: the first day of the season with the midnight hat and a sticker, the third
 *    with the moon clock. As many times as one likes besides, for the fun of it.
 *  - The three wishes belong to the year that begins (`year`). While the party lasts they can be changed; from
 *    Feb 1 Mimi brings them back in a letter, once. A parent sees them in the Zona de papás.
 *  - There is nothing to lose: a wrong grape only says which month it is.
 *
 * No save field of its own (`world.flags`, reserved in core/world.ts): 'uvasYear' the year whose grapes were eaten,
 * 'uvasDays' on how many days, 'uvas@day' the last one, 'uvasWishes' "<year>:<id>,<id>,<id>", 'uvasInvited' and
 * 'uvasReminded' the year of the last letter of each kind. What is said is in src/data/grapes.ts.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result, type Rng } from './ctx';
import type { GrapeWish } from '../data/schema';
import type { DayKey, ItemId, Profile, ProfileId, ProfileStage, Reward, SaveFile } from './types';
import { bumpDaily, dailyCount, getProfile } from './common';
import { grantReward } from './economy';
import { sendSystemLetter } from './mail';
import { inSeason, monthDay, seasonYear } from './util/time';

const C = CONFIG.grapes;
const KEY = 'uvas';
/** The flags only this file writes. */
export const GRAPES_FLAGS = ['uvasYear', 'uvasDays', 'uvasWishes', 'uvasInvited', 'uvasReminded'] as const;

/** The party is on. */
export const grapesOpen = (day: DayKey): boolean => inSeason(day, C.season);
/** The year that begins with the party `day` is in (Dec 31, 2026 → 2027); outside of it, the year of that day. */
export const grapesYear = (day: DayKey): number => (grapesOpen(day) ? seasonYear(day, C.season) + 1 : Number(day.slice(0, 4)));

// ───────────────────────────── the grapes ─────────────────────────────

/** How a month is asked for: by its name, by one of its clues (0, 1), or by the clue in English. */
export type GrapeHow = 'name' | 0 | 1 | 'en';
export interface GrapeAsk { month: number; how: GrapeHow }
export interface GrapeRound {
  /** The month (0 – 11) of each grape of the bunch, from the top. */
  bunch: number[];
  /** The twelve months, in the order in which they are asked for. */
  asks: GrapeAsk[];
}

/**
 * Twelve grapes. The first time the months come one after the other by their name: the year, from beginning to end.
 * Afterwards in any order, half of them with a clue; the older players get all of them with a clue, half in English.
 */
export function grapeRound(stage: ProfileStage, again: boolean, rng: Rng): GrapeRound {
  const all = Array.from({ length: 12 }, (_, i) => i), older = stage === 'grande';
  // no month stands where it would in a calendar: they are to be read, not counted
  let bunch = rng.shuffle(all);
  for (let k = 0; k < 40 && bunch.some((m, i) => m === i); k++) bunch = rng.shuffle(all);
  if (!again && !older) return { bunch, asks: all.map(month => ({ month, how: 'name' })) };
  const order = again ? rng.shuffle(all) : all, special = new Set(rng.shuffle(all).slice(0, 6));
  return { bunch, asks: order.map(month => ({ month, how: older ? (special.has(month) ? 'en' : rng.int(0, 1) as 0 | 1) : special.has(month) ? rng.int(0, 1) as 0 | 1 : 'name' })) };
}

// ───────────────────────────── what is known of a player ─────────────────────────────

export interface GrapesInfo {
  /** The table is out: Dec 31 – Jan 6. */
  open: boolean;
  /** The year that begins (or, out of season, the year it is). */
  year: number;
  /** All twelve eaten for that year. */
  eaten: boolean;
  /** Today's were already paid. */
  today: boolean;
  /** On how many days of the party. */
  days: number;
  /** Asked for that year: none, or `CONFIG.grapes.wishes` of them. */
  wishes: GrapeWish[];
}

export function grapesInfo(p: Profile, day: DayKey, wishes: readonly GrapeWish[]): GrapesInfo {
  const year = grapesYear(day), f = p.world.flags, eaten = Number(f.uvasYear) === year;
  const [of, ids] = String(f.uvasWishes ?? '').split(':');
  const mine = Number(of) === year ? (ids ?? '').split(',').flatMap(id => wishes.find(w => w.id === id) ?? []) : [];
  return { open: grapesOpen(day), year, eaten, today: dailyCount(p, KEY, day) > 0, days: eaten ? Number(f.uvasDays) || 1 : 0, wishes: mine };
}

export interface GrapesResult {
  /** The first time this year. */
  first: boolean;
  /** What it paid (empty when today's were already paid). */
  reward: Reward;
  /** The prize among it, if there is one. */
  prize: ItemId | null;
}

/** The twelfth grape was eaten. */
export function eatGrapes(save: SaveFile, ctx: Ctx, profileId: ProfileId): Result<GrapesResult> {
  const p = getProfile(save, profileId), cat = ctx.data.grapes;
  if (!p || !cat) return fail('not_found');
  if (!grapesOpen(ctx.day)) return fail('out_of_season');
  if (dailyCount(p, KEY, ctx.day) > 0) return ok({ first: false, reward: {}, prize: null });
  const year = grapesYear(ctx.day), first = Number(p.world.flags.uvasYear) !== year;
  const days = first ? 1 : (Number(p.world.flags.uvasDays) || 1) + 1;
  bumpDaily(p, KEY, ctx.day);
  p.world.flags.uvasYear = year;
  p.world.flags.uvasDays = days;
  const due = days === C.prizeDays.hat ? cat.hat : days === C.prizeDays.clock ? cat.clock : null;
  // (somebody who has it from another year gets the pearls alone)
  const prize = due && ctx.data.items[due] && (p.inventory[due] ?? 0) <= 0 ? due : null;
  const sticker = first ? ctx.data.stickers[C.sticker] : undefined;
  const items = [prize, sticker && !p.album.stickers.includes(sticker) ? sticker : null].flatMap(item => (item ? [{ item, qty: 1 }] : []));
  const r = grantReward(save, ctx, p.id, { ...(first ? C.first : C.again), ...(items.length ? { items } : {}) }, 'other', 'Las doce uvas');
  return r.ok ? ok({ first, reward: r.value, prize }) : r;
}

/** Three different wishes for the year that begins; asking again while the party lasts changes them. */
export function makeWishes(save: SaveFile, ctx: Ctx, profileId: ProfileId, ids: readonly string[]): Result<GrapeWish[]> {
  const p = getProfile(save, profileId), cat = ctx.data.grapes;
  if (!p || !cat) return fail('not_found');
  const info = grapesInfo(p, ctx.day, cat.wishes);
  if (!info.open) return fail('out_of_season');
  if (!info.eaten) return fail('not_allowed');
  const list = Array.isArray(ids) ? ids.map(id => cat.wishes.find(w => w.id === id)) : [];
  if (list.length !== C.wishes || new Set(ids).size !== C.wishes || list.some(w => !w)) return fail('invalid');
  p.world.flags.uvasWishes = `${info.year}:${ids.join(',')}`;
  return ok(list as GrapeWish[]);
}

// ───────────────────────────── letters ─────────────────────────────

/** Once a day with the new day (core/quests.ts): Miss Robin's invitation, and in February Mimi with the wishes. */
export function grapesLetters(save: SaveFile, ctx: Ctx, profileId: ProfileId): void {
  const p = getProfile(save, profileId), cat = ctx.data.grapes;
  if (!p || !cat) return;
  const info = grapesInfo(p, ctx.day, cat.wishes), f = p.world.flags;
  if (info.open && !info.eaten && Number(f.uvasInvited) !== info.year) {
    f.uvasInvited = info.year;
    const eve = monthDay(ctx.day) === C.season.from;
    sendSystemLetter(save, ctx, p.id, eve ? '¡Hoy se acaba el año!' : `¡Feliz ${info.year}!`,
      `${eve ? 'Vamos a despedirlo con una fiesta.' : 'Vamos a celebrarlo con una fiesta.'} En la playa, frente a las casitas, hay una luna de papel y doce uvas, una por cada mes. ` +
      'Quien se come las doce pide tres deseos. ¡Y hay fuegos artificiales! Te espero hasta el 6 de enero. Con cariño, Miss Robin.', undefined, 'Miss Robin');
  }
  if (!info.open && info.wishes.length && monthDay(ctx.day) >= C.remind.from && Number(f.uvasReminded) !== info.year) {
    f.uvasReminded = info.year;
    sendSystemLetter(save, ctx, p.id, 'Tus tres deseos',
      `¡Zum! Vengo volando desde el Año Nuevo. ¿Te acuerdas de lo que pediste con las uvas?\n\n${info.wishes.map(w => `★ ${w.text}`).join('\n')}\n\n` +
      '¿Cuál vas a empezar hoy? Cuéntaselo a alguien de tu familia. Con cariño, Mimi.', { pearls: C.remind.pearls }, 'Mimi');
  }
}
