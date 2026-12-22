/**
 * Boutique (daily rotation of outfit pieces, same for every profile, filtered by level and season,
 * the player's newest shop tier first),
 * Tiendita de Tito (fixed seeds and treats; buys finds; and the daily Muebles, see core/home.ts),
 * Castor's wallpapers and floors (core/home.ts) and Premios (real-life coupons).
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { Catalogs } from '../data/schema';
import type { CouponInstance, ItemDef, ItemId, Profile, ProfileId, SaveFile } from './types';
import { storyKit } from './campaignStep';
import { addItem, clone, getProfile, itemDef, itemInSeason, removeItem, shelfFor, spendPearls } from './common';
import { grantReward } from './economy';
import { furnitureShopStock, gardenShopStock, gardenStyleShopStock, styleShopStock } from './home';
import { ensureDay } from './quests';
import { isRidePiece, rideShelf } from './rides';
import { askedToday, isClothes, wishGranted, withAsked } from './wishes';
import { uid } from './util/id';
import { createRng, seedFrom } from './util/rng';
import { dayKey, weekStart } from './util/time';

/** `asked`: the piece the player wished for (core/wishes.ts), first on the shelf. */
export interface StockEntry { item: ItemId; price: number; owned: number; asked?: boolean }

/** The day's full Boutique order (before the level filter): same for every profile. */
export function boutiqueRotation(ctx: Ctx): ItemDef[] {
  const pool = ctx.data.itemList
    .filter(d => d.kind === 'outfit' && !isRidePiece(d) && d.sources.includes('shop') && typeof d.price === 'number' && d.price > 0 &&
      d.rarity <= 3 && itemInSeason(d, ctx.day))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return createRng(seedFrom('boutique', ctx.day)).shuffle(pool);
}

/**
 * Today's Boutique pieces for a profile: the shared rotation, keeping the pieces its level allows,
 * with unowned pieces of its newest shop tier first (common.shelfFor). A wished piece comes before them.
 */
export function boutiqueStock(save: SaveFile, ctx: Ctx, profileId: ProfileId): StockEntry[] {
  const p = getProfile(save, profileId);
  if (!p) return [];
  const asked = askedToday(p, ctx, isClothes);
  return withAsked(shelfFor(boutiqueRotation(ctx), p, CONFIG.prices.boutiqueSize, CONFIG.prices.boutiqueNewFirst), asked)
    .map(d => ({ item: d.id, price: d.price!, owned: p.inventory[d.id] ?? 0, ...(d === asked ? { asked: true } : {}) }));
}

export function tienditaStock(save: SaveFile, ctx: Ctx, profileId: ProfileId): StockEntry[] {
  const p = getProfile(save, profileId);
  return ctx.data.tiendita
    .map(id => itemDef(ctx, id))
    .filter((d): d is ItemDef => !!d && typeof d.price === 'number' && d.price > 0 && itemInSeason(d, ctx.day))
    .map(d => ({ item: d.id, price: d.price!, owned: p?.inventory[d.id] ?? 0 }));
}

/** Kinds that can be owned only once: outfit pieces, wallpapers, floors, fences and garden grounds. */
export const ownedOnce = (def: ItemDef): boolean => def.kind === 'outfit' || def.kind === 'wall' || def.kind === 'floor' || def.kind === 'fence' || def.kind === 'ground';

/**
 * Buy from today's Boutique, its "Para pasear" (rides), the Tiendita, Tito's Muebles, Tito's garden pieces or Castor's wallpapers, floors, fences and grounds.
 * Outfit pieces, wallpapers, floors, fences and grounds can be owned only once; furniture any number of times.
 */
export function buyItem(save: SaveFile, ctx: Ctx, profileId: ProfileId, item: ItemId, qty = 1): Result<{ spent: number }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const n = Math.floor(qty);
  if (!(n >= 1)) return fail('invalid');
  const entry = boutiqueStock(save, ctx, profileId).find(e => e.item === item)
    ?? rideShelf(save, ctx, profileId).find(e => e.item === item && e.open)
    ?? tienditaStock(save, ctx, profileId).find(e => e.item === item)
    ?? furnitureShopStock(save, ctx, profileId).find(e => e.item === item)
    ?? gardenShopStock(save, ctx, profileId).find(e => e.item === item)
    ?? styleShopStock(save, ctx, profileId).find(e => e.item === item)
    ?? gardenStyleShopStock(save, ctx, profileId).find(e => e.item === item);
  if (!entry) return fail('not_found');
  const def = itemDef(ctx, item)!;
  if (ownedOnce(def) && (n > 1 || (p.inventory[item] ?? 0) > 0)) return fail('already_done');
  const cost = entry.price * n;
  if (!spendPearls(p, cost)) return fail('not_enough_pearls');
  addItem(ctx, p, item, n);
  wishGranted(p, ctx, item, 'asked' in entry && entry.asked === true);
  p.stats.pearlsSpent = (p.stats.pearlsSpent ?? 0) + cost;
  return ok({ spent: cost });
}

export function sellPrice(def: ItemDef): number {
  if (def.kind !== 'find') return 0;
  return typeof def.sell === 'number' && def.sell > 0 ? def.sell : CONFIG.prices.findSell[def.rarity - 1] ?? 0;
}

// ───────────── selling: Tito's daily basket ─────────────

/** Units of a find Tito can buy: what the story needs now stays in the bag. */
export const sellQty = (p: Profile, data: Catalogs, item: ItemId): number =>
  Math.max(0, (p.inventory[item] ?? 0) - (storyKit(data, p).find(x => x.item === item)?.qty ?? 0));

export interface SellBasket {
  /** Most pearls Tito pays for finds in one game day. */
  cap: number;
  /** Pearls earned by selling today. */
  sold: number;
  /** cap − sold (never below 0). */
  left: number;
}

/** Tito's basket for today (a day state from an earlier day counts as empty). */
export function sellBasket(save: SaveFile, ctx: Ctx, profileId: ProfileId): SellBasket {
  const p = getProfile(save, profileId);
  const cap = CONFIG.prices.sellPearlsPerDay;
  const sold = p && p.day.day === ctx.day ? p.day.soldPearls : 0;
  return { cap, sold, left: Math.max(0, cap - sold) };
}

export interface SellResult {
  pearls: number;
  /** Units actually sold (whole units that fit in today's basket). */
  sold: number;
  /** Fewer than asked were sold because the basket filled up. */
  capped: boolean;
}

/**
 * Sell finds at the Tiendita (only finds; outfits can never be sold). Sells as many whole units as
 * fit in today's basket; nothing fits → 'limit_reached' (the basket is full for this find).
 */
export function sellItem(save: SaveFile, ctx: Ctx, profileId: ProfileId, item: ItemId, qty = 1): Result<SellResult> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const def = itemDef(ctx, item);
  if (!def) return fail('not_found');
  if (def.kind !== 'find') return fail('not_allowed');
  const n = Math.floor(qty);
  if (!(n >= 1)) return fail('invalid');
  const price = sellPrice(def);
  if (price <= 0) return fail('not_allowed');
  if (sellQty(p, ctx.data, item) < n) return fail('not_owned');
  ensureDay(save, ctx, p.id);
  const fit = Math.min(n, Math.floor(sellBasket(save, ctx, p.id).left / price));
  if (fit < 1) return fail('limit_reached');
  if (!removeItem(p, item, fit)) return fail('not_owned');
  const pearls = price * fit;
  p.day.soldPearls += pearls;
  grantReward(save, ctx, p.id, { pearls }, 'sell', def.name);
  return ok({ pearls, sold: fit, capped: fit < n });
}

export interface SellManyResult {
  pearls: number;
  /** Units sold. */
  sold: number;
  /** Units of valid sellable rows that did not fit in today's basket (they stay in the bag). */
  left: number;
  /** The basket filled up before everything was sold. */
  capped: boolean;
}

/**
 * "Vender todo": sells the rows in the given order until the basket is full. Unknown or unsellable
 * rows are skipped. Nothing sold → 'limit_reached' when the basket stopped it, else 'empty'.
 */
export function sellMany(save: SaveFile, ctx: Ctx, profileId: ProfileId, list: readonly { item: ItemId; qty: number }[]): Result<SellManyResult> {
  if (!Array.isArray(list)) return fail('invalid');
  let pearls = 0, sold = 0, left = 0;
  for (const row of list.slice(0, CONFIG.limits.sellManyMax)) {
    const want = Math.floor(row?.qty);
    const r = sellItem(save, ctx, profileId, row?.item, row?.qty);
    if (r.ok) { pearls += r.value.pearls; sold += r.value.sold; left += want - r.value.sold; }
    else if (r.error === 'limit_reached') left += want;
  }
  if (sold > 0) return ok({ pearls, sold, left, capped: left > 0 });
  return fail(left > 0 ? 'limit_reached' : 'empty');
}

/**
 * What "vender todo" would sell today, without selling: the rows in order until the basket is full
 * (for the confirm dialog). Rows that cannot be sold at all are ignored.
 */
export function sellPreview(save: SaveFile, ctx: Ctx, profileId: ProfileId, list: readonly { item: ItemId; qty: number }[]): SellManyResult {
  const p = getProfile(save, profileId);
  let room = sellBasket(save, ctx, profileId).left;
  let pearls = 0, sold = 0, left = 0;
  for (const row of list.slice(0, CONFIG.limits.sellManyMax)) {
    const def = itemDef(ctx, row.item);
    const want = Math.floor(row.qty);
    const price = def ? sellPrice(def) : 0;
    if (!p || price <= 0 || !(want >= 1) || sellQty(p, ctx.data, row.item) < want) continue;
    const fit = Math.min(want, Math.floor(room / price));
    room -= fit * price; pearls += fit * price; sold += fit; left += want - fit;
  }
  return { pearls, sold, left, capped: left > 0 };
}

// ───────────── Premios ─────────────

export function couponWeekCount(save: SaveFile, profileId: ProfileId, couponId: string, today: string): number {
  const p = getProfile(save, profileId);
  if (!p) return 0;
  const week = weekStart(today);
  const dsh = save.family.options.dayStartHour;
  return p.coupons.filter(c => c.couponId === couponId && weekStart(dayKey(c.boughtAt, dsh)) === week).length;
}

export interface CouponView { id: string; title: string; icon: string; price: number; weeklyLimit: number; boughtThisWeek: number; canBuy: boolean }

export function couponList(save: SaveFile, ctx: Ctx, profileId: ProfileId): CouponView[] {
  const p = getProfile(save, profileId);
  return Object.values(save.family.coupons).filter(c => c.active).map(c => {
    const bought = couponWeekCount(save, profileId, c.id, ctx.day);
    const underLimit = c.weeklyLimit <= 0 || bought < c.weeklyLimit;
    return {
      id: c.id, title: c.title, icon: c.icon, price: c.price, weeklyLimit: c.weeklyLimit,
      boughtThisWeek: bought, canBuy: !!p && underLimit && p.wallet.pearls >= c.price,
    };
  });
}

export function buyCoupon(save: SaveFile, ctx: Ctx, profileId: ProfileId, couponId: string): Result<CouponInstance> {
  const p = getProfile(save, profileId);
  const c = save.family.coupons[couponId];
  if (!p || !c) return fail('not_found');
  if (!c.active) return fail('not_allowed');
  if (c.weeklyLimit > 0 && couponWeekCount(save, profileId, couponId, ctx.day) >= c.weeklyLimit) return fail('limit_reached');
  if (!spendPearls(p, c.price)) return fail('not_enough_pearls');
  const inst: CouponInstance = { id: uid('cpn', ctx.rng), couponId: c.id, title: c.title, boughtAt: ctx.now, status: 'pending' };
  p.coupons.push(inst);
  p.stats.pearlsSpent = (p.stats.pearlsSpent ?? 0) + c.price;
  return ok(clone(inst));
}

/** The parent marks a bought Premio as delivered in real life. */
export function deliverCoupon(save: SaveFile, ctx: Ctx, profileId: ProfileId, instanceId: string): Result {
  const p = getProfile(save, profileId);
  const inst = p?.coupons.find(c => c.id === instanceId);
  if (!p || !inst) return fail('not_found');
  if (inst.status === 'delivered') return fail('already_done');
  inst.status = 'delivered';
  inst.deliveredAt = ctx.now;
  return { ok: true, value: undefined };
}

/** Premios bought and not delivered yet, across profiles (parent area). */
export function pendingCoupons(save: SaveFile): { profileId: ProfileId; coupon: CouponInstance }[] {
  const out: { profileId: ProfileId; coupon: CouponInstance }[] = [];
  for (const pid of save.order) {
    for (const c of save.profiles[pid]?.coupons ?? []) if (c.status === 'pending') out.push({ profileId: pid, coupon: clone(c) });
  }
  return out.sort((a, b) => a.coupon.boughtAt - b.coupon.boughtAt);
}
