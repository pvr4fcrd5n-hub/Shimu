/**
 * Boutique (daily rotation of outfit pieces, same for every profile, filtered by level and season),
 * Tiendita de Tito (fixed seeds and treats; buys finds; and the daily Muebles, see core/home.ts),
 * Castor's wallpapers and floors (core/home.ts) and Premios (real-life coupons).
 */
import { CONFIG } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { CouponInstance, ItemDef, ItemId, ProfileId, SaveFile } from './types';
import { addItem, clone, getProfile, itemDef, itemInSeason, removeItem, spendPearls } from './common';
import { grantReward } from './economy';
import { furnitureShopStock, styleShopStock } from './home';
import { uid } from './util/id';
import { createRng, seedFrom } from './util/rng';
import { dayKey, weekStart } from './util/time';

export interface StockEntry { item: ItemId; price: number; owned: number }

/** The day's full Boutique order (before the level filter): same for every profile. */
export function boutiqueRotation(ctx: Ctx): ItemDef[] {
  const pool = ctx.data.itemList
    .filter(d => d.kind === 'outfit' && d.sources.includes('shop') && typeof d.price === 'number' && d.price > 0 &&
      d.rarity <= 3 && itemInSeason(d, ctx.day))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return createRng(seedFrom('boutique', ctx.day)).shuffle(pool);
}

/** Today's 8 Boutique pieces for a profile (the shared rotation, keeping the pieces its level allows). */
export function boutiqueStock(save: SaveFile, ctx: Ctx, profileId: ProfileId): StockEntry[] {
  const p = getProfile(save, profileId);
  if (!p) return [];
  return boutiqueRotation(ctx)
    .filter(d => (d.minLevel ?? 1) <= p.level)
    .slice(0, CONFIG.prices.boutiqueSize)
    .map(d => ({ item: d.id, price: d.price!, owned: p.inventory[d.id] ?? 0 }));
}

export function tienditaStock(save: SaveFile, ctx: Ctx, profileId: ProfileId): StockEntry[] {
  const p = getProfile(save, profileId);
  return ctx.data.tiendita
    .map(id => itemDef(ctx, id))
    .filter((d): d is ItemDef => !!d && typeof d.price === 'number' && d.price > 0 && itemInSeason(d, ctx.day))
    .map(d => ({ item: d.id, price: d.price!, owned: p?.inventory[d.id] ?? 0 }));
}

/** Kinds that can be owned only once: outfit pieces, wallpapers and floors. */
export const ownedOnce = (def: ItemDef): boolean => def.kind === 'outfit' || def.kind === 'wall' || def.kind === 'floor';

/**
 * Buy from today's Boutique, the Tiendita, Tito's Muebles or Castor's wallpapers and floors.
 * Outfit pieces, wallpapers and floors can be owned only once; furniture any number of times.
 */
export function buyItem(save: SaveFile, ctx: Ctx, profileId: ProfileId, item: ItemId, qty = 1): Result<{ spent: number }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const n = Math.floor(qty);
  if (!(n >= 1)) return fail('invalid');
  const entry = boutiqueStock(save, ctx, profileId).find(e => e.item === item)
    ?? tienditaStock(save, ctx, profileId).find(e => e.item === item)
    ?? furnitureShopStock(save, ctx, profileId).find(e => e.item === item)
    ?? styleShopStock(save, ctx, profileId).find(e => e.item === item);
  if (!entry) return fail('not_found');
  const def = itemDef(ctx, item)!;
  if (ownedOnce(def) && (n > 1 || (p.inventory[item] ?? 0) > 0)) return fail('already_done');
  const cost = entry.price * n;
  if (!spendPearls(p, cost)) return fail('not_enough_pearls');
  addItem(ctx, p, item, n);
  p.stats.pearlsSpent = (p.stats.pearlsSpent ?? 0) + cost;
  return ok({ spent: cost });
}

export function sellPrice(def: ItemDef): number {
  if (def.kind !== 'find') return 0;
  return typeof def.sell === 'number' && def.sell > 0 ? def.sell : CONFIG.prices.findSell[def.rarity - 1] ?? 0;
}

/** Sell finds at the Tiendita (only finds; outfits can never be sold). */
export function sellItem(save: SaveFile, ctx: Ctx, profileId: ProfileId, item: ItemId, qty = 1): Result<{ pearls: number }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const def = itemDef(ctx, item);
  if (!def) return fail('not_found');
  if (def.kind !== 'find') return fail('not_allowed');
  const n = Math.floor(qty);
  if (!(n >= 1)) return fail('invalid');
  const price = sellPrice(def);
  if (price <= 0) return fail('not_allowed');
  if (!removeItem(p, item, n)) return fail('not_owned');
  const pearls = price * n;
  grantReward(save, ctx, p.id, { pearls }, 'sell', def.name);
  return ok({ pearls });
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
