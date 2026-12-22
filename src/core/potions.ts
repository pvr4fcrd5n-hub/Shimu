/**
 * Pociones de Mora (docs/GAME_DESIGN.md "Pociones"): the child drops finds into Mora's cauldron and
 * a potion comes out; drinking one changes how the player looks for `CONFIG.potions.lastsMs`.
 *
 *  - A recipe asks for a number of each ingredient (a "part"); any find listed under that part will
 *    do. One find may fit two parts of the same recipe (a coconut is a "coco" and a "fruta"), so
 *    both checking a brew and choosing finds for it are a small matching problem, not a lookup.
 *  - Bottles are ordinary items in the Mochila (kind 'potion'). The save only remembers the recipe
 *    book (`made`), the potion working now (`on`), the pages whose prize was paid, and the day's
 *    paid brews (`paid`).
 *  - A potion only changes looks and movement; it never changes what anything costs, pays or needs.
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { Catalogs, PotionPageDef, PotionPartDef, PotionRecipeDef } from '../data/schema';
import type { DayKey, ItemId, Ms, PotionEffect, PotionState, Profile, ProfileId, Reward, SaveFile } from './types';
import { addItem, bumpStat, getProfile, itemDef, owned, removeItem } from './common';
import { grantReward } from './economy';
import { islandEvent } from './quests';
import { storyWants } from './campaignStep';

const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

/** A device clock set back must not leave an effect on for days: more than this above `lastsMs` is not trusted. */
const CLOCK_SLACK_MS = 60_000;

export const POTIONS_STAT = 'potions';

// ───────────── the catalog ─────────────

export function recipeOf(data: Catalogs, item: ItemId): PotionRecipeDef | null {
  if (typeof item !== 'string') return null;
  return data.potions?.recipes.find(r => r.item === item) ?? null;
}

export function partOf(data: Catalogs, id: string): PotionPartDef | null {
  if (typeof id !== 'string') return null;
  return data.potions?.parts.find(x => x.id === id) ?? null;
}

export function pageOf(data: Catalogs, page: number): PotionPageDef | null {
  return data.potions?.pages[page] ?? null;
}

/** A page of the book is open when its island is unlocked for the player. */
export function pageOpen(p: Profile, data: Catalogs, page: number): boolean {
  const def = pageOf(data, page);
  return !!def && p.islands.unlocked.includes(def.island);
}

export const newPotionState = (): PotionState => ({ made: {}, on: null, prizes: [], paid: null });

/** How many bottles of a potion the player has brewed so far (the recipe book). */
export const madeOf = (p: Profile, item: ItemId): number => (p.potions && has(p.potions.made, item) ? p.potions.made[item] : 0);

// ───────────── matching finds to parts ─────────────

interface Need { part: string; n: number; items: readonly ItemId[] }

function needsOf(data: Catalogs, r: PotionRecipeDef): Need[] | null {
  const out: Need[] = [];
  for (const x of r.parts) {
    const part = partOf(data, x.part);
    if (!part) return null;
    out.push({ part: x.part, n: x.n, items: part.items });
  }
  return out;
}

/**
 * Can `avail` (finds by id) fill every need? Each unit of a need takes one find of its part; one find
 * is never counted twice. Small bipartite matching with capacities (a find fitting two parts is why
 * a greedy pass by part is not enough).
 */
function canFill(needs: readonly { n: number; items: readonly ItemId[] }[], avail: Readonly<Record<ItemId, number>>): boolean {
  const slots: (readonly ItemId[])[] = [];
  for (const nd of needs) for (let i = 0; i < nd.n; i++) slots.push(nd.items);
  const taken: Record<ItemId, number[]> = {};
  const place = (s: number, seen: Set<ItemId>): boolean => {
    for (const it of slots[s]) {
      const cap = has(avail, it) ? avail[it] : 0;
      if (cap <= 0 || seen.has(it)) continue;
      seen.add(it);
      const list = taken[it] ?? (taken[it] = []);
      if (list.length < cap) { list.push(s); return true; }
      for (let k = 0; k < list.length; k++) {
        const other = list[k];
        if (place(other, seen)) { list[k] = s; return true; }
      }
    }
    return false;
  };
  for (let s = 0; s < slots.length; s++) if (!place(s, new Set())) return false;
  return true;
}

const countOf = (used: readonly ItemId[]): Record<ItemId, number> => {
  const m: Record<ItemId, number> = Object.create(null);
  for (const id of used) m[id] = (m[id] ?? 0) + 1;
  return m;
};

/** `used` fills the recipe exactly, part by part, whatever the order and whichever part a shared find counts for. */
export function fitsRecipe(data: Catalogs, r: PotionRecipeDef, used: readonly ItemId[]): boolean {
  const needs = needsOf(data, r);
  if (!needs) return false;
  const total = needs.reduce((a, x) => a + x.n, 0);
  return used.length === total && canFill(needs, countOf(used));
}

/** What the player owns of each find of a part, most owned first, then the commonest. */
function ownedOptions(p: Profile, data: Catalogs, items: readonly ItemId[]): { item: ItemId; qty: number; rarity: number; at: number }[] {
  const out: { item: ItemId; qty: number; rarity: number; at: number }[] = [];
  items.forEach((item, at) => {
    const qty = owned(p, item);
    if (qty > 0 && has(data.items, item)) out.push({ item, qty, rarity: data.items[item].rarity, at });
  });
  return out.sort((a, b) => b.qty - a.qty || a.rarity - b.rarity || a.at - b.at);
}

export interface PartStatus {
  part: string;
  need: number;
  /** How many owned finds fit this part (a find that fits two parts counts for both). */
  have: number;
  options: { item: ItemId; qty: number; rarity: number }[];
}

/** For each part of a recipe: what it needs, what the player has for it and which finds. */
export function partsStatus(p: Profile, data: Catalogs, r: PotionRecipeDef): PartStatus[] {
  return r.parts.map(x => {
    const items = partOf(data, x.part)?.items ?? [];
    const options = ownedOptions(p, data, items).map(({ item, qty, rarity }) => ({ item, qty, rarity }));
    return { part: x.part, need: x.n, have: options.reduce((a, o) => a + o.qty, 0), options };
  });
}

/** Room for one more bottle. The story's own brew always fits: it may never wait for a bottle to be drunk. */
export const roomForBottle = (p: Profile, data: Catalogs, item: ItemId): boolean =>
  owned(p, item) < CONFIG.potions.maxEach + (storyWants(data, p, 'brew') ? 1 : 0);

/** Ready exactly when `brewPotion` would accept some choice of finds (page open, room for a bottle, enough finds). */
export function recipeReady(p: Profile, data: Catalogs, r: PotionRecipeDef): boolean {
  if (!pageOpen(p, data, r.page) || !roomForBottle(p, data, r.item)) return false;
  return pickFor(p, data, r) !== null;
}

/**
 * A valid list of finds for the recipe from what the player owns, or null. A rare find is never
 * taken when a common one will do (rarity first, then the one the player has most of); the choice
 * is always one that still lets every other part be filled.
 */
export function pickFor(p: Profile, data: Catalogs, r: PotionRecipeDef): ItemId[] | null {
  const needs = needsOf(data, r);
  if (!needs) return null;
  const avail: Record<ItemId, number> = Object.create(null);
  for (const nd of needs) for (const it of nd.items) if (!(it in avail)) avail[it] = has(data.items, it) ? owned(p, it) : 0;
  if (!canFill(needs, avail)) return null;
  const left = needs.map(x => x.n);
  const used: ItemId[] = [];
  needs.forEach((nd, i) => {
    const order = ownedOptions(p, data, nd.items).sort((a, b) => a.rarity - b.rarity || b.qty - a.qty || a.at - b.at);
    while (left[i] > 0) {
      let took = false;
      for (const o of order) {
        if (avail[o.item] <= 0) continue;
        avail[o.item]--; left[i]--;
        if (canFill(needs.map((x, k) => ({ n: left[k], items: x.items })), avail)) { used.push(o.item); took = true; break; }
        avail[o.item]++; left[i]++;
      }
      if (!took) return; // cannot happen: canFill said the rest fits
    }
  });
  return used.length === needs.reduce((a, x) => a + x.n, 0) ? used : null;
}

// ───────────── brewing ─────────────

export interface BrewResult {
  item: ItemId;
  /** First time this recipe is brewed. */
  first: boolean;
  /** How many of it were brewed so far, this one included. */
  made: number;
  /** Bottles of it the player owns now. */
  left: number;
  /** What was paid on top of the bottle (exactly what `grantReward` applied). */
  reward: Reward;
  page: number;
  /** This brew finished the page: its prize was paid now. */
  pageDone: boolean;
  /** The prize item given now (null when none, or when the player already owned it: then only the box). */
  prize: ItemId | null;
}

/**
 * Brew `item` from `used` (one entry per find dropped in). Fails with `not_found` (unknown player or
 * recipe), `locked` (page closed), `invalid` (not a list, or it does not match the recipe exactly),
 * `not_owned` (the player does not own that many) and `limit_reached` (already `maxEach` bottles).
 */
export function brewPotion(save: SaveFile, ctx: Ctx, profileId: ProfileId, item: ItemId, used: ItemId[]): Result<BrewResult> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const r = recipeOf(ctx.data, item);
  if (!r || !itemDef(ctx, item)?.potion) return fail('not_found');
  if (!pageOpen(p, ctx.data, r.page)) return fail('locked');
  if (!Array.isArray(used) || used.some(x => typeof x !== 'string') || !fitsRecipe(ctx.data, r, used)) return fail('invalid');
  const counts = countOf(used);
  for (const id of Object.keys(counts)) if (owned(p, id) < counts[id]) return fail('not_owned');
  if (!roomForBottle(p, ctx.data, item)) return fail('limit_reached');

  // every check is done: from here the brew cannot fail
  const C = CONFIG.potions;
  for (const id of Object.keys(counts)) removeItem(p, id, counts[id]);
  addItem(ctx, p, item, 1);
  const st = p.potions ?? (p.potions = newPotionState());
  const first = madeOf(p, item) === 0;
  st.made[item] = madeOf(p, item) + 1;

  const reward: Reward = {};
  if (first) reward.xp = C.firstXp;
  else {
    const today = st.paid && st.paid.day === ctx.day ? st.paid.n : 0;
    if (today < C.xpPerDay) { reward.xp = C.xp; st.paid = { day: ctx.day as DayKey, n: today + 1 }; }
  }

  const page = r.page;
  const pageDef = pageOf(ctx.data, page)!;
  const pageRecipes = (ctx.data.potions?.recipes ?? []).filter(x => x.page === page);
  let pageDone = false;
  let prize: ItemId | null = null;
  if (!st.prizes.includes(page) && pageRecipes.every(x => madeOf(p, x.item) > 0)) {
    pageDone = true;
    st.prizes.push(page);
    if (owned(p, pageDef.prize) <= 0 && has(ctx.data.items, pageDef.prize)) { prize = pageDef.prize; reward.items = [{ item: prize, qty: 1 }]; }
    reward.boxes = C.pageBoxes.slice();
  }

  const granted = grantReward(save, ctx, p.id, reward, 'friend', itemDef(ctx, item)?.name);
  bumpStat(p, POTIONS_STAT);
  islandEvent(save, ctx, p.id, { type: 'brew', item });
  return ok({
    item, first, made: st.made[item], left: owned(p, item), reward: granted.ok ? granted.value : reward,
    page, pageDone, prize,
  });
}

// ───────────── drinking ─────────────

export interface DrinkResult { item: ItemId; effect: PotionEffect; until: Ms }

/** Drink a bottle: it is used up and its effect lasts `lastsMs` (another potion simply takes its place). */
export function drinkPotion(save: SaveFile, ctx: Ctx, profileId: ProfileId, item: ItemId): Result<DrinkResult> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const effect = typeof item === 'string' && has(ctx.data.items, item) ? ctx.data.items[item].potion?.effect : undefined;
  if (!effect) return fail('not_found');
  if (owned(p, item) < 1) return fail('not_owned');
  removeItem(p, item, 1);
  const until = ctx.now + CONFIG.potions.lastsMs;
  (p.potions ?? (p.potions = newPotionState())).on = { item, until };
  return ok({ item, effect, until });
}

/** End the effect now (fine when nothing was on). */
export function stopPotion(save: SaveFile, _ctx: Ctx, profileId: ProfileId): Result<null> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (p.potions?.on) p.potions.on = null;
  return ok(null);
}

export interface PotionOn { item: ItemId; effect: PotionEffect; until: Ms; left: Ms }

/**
 * The potion working at `now`, or null: it ran out, the item is unknown, or its end is further away
 * than a potion lasts (the device clock was set back after drinking).
 */
export function potionOn(p: Profile, data: Catalogs, now: Ms): PotionOn | null {
  const on = p.potions?.on;
  if (!on || typeof on.item !== 'string' || typeof on.until !== 'number' || !Number.isFinite(on.until)) return null;
  const effect = has(data.items, on.item) ? data.items[on.item].potion?.effect : undefined;
  if (!effect) return null;
  const left = on.until - now;
  if (left <= 0 || left > CONFIG.potions.lastsMs + CLOCK_SLACK_MS) return null;
  return { item: on.item, effect, until: on.until, left };
}
