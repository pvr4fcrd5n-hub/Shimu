/**
 * Catálogo de la Boutique (read only): every piece the shop can sell, set by set and then the loose
 * ones, with what a child needs to save up for it. And the words' numbers: how far away a price is.
 */
import { CONFIG } from './config';
import type { Ctx } from './ctx';
import type { ItemDef, ItemId, OutfitSlot, Profile, ProfileId, Rarity, SaveFile } from './types';
import { getProfile, itemInSeason, owned } from './common';
import { furnitureShopStock, gardenShopStock } from './home';
import { boutiqueStock } from './shop';
import { isClothes, wishable, wishesOf, wishWhen, type WishWhen } from './wishes';

type View = Pick<Ctx, 'data' | 'day'>;

export interface CatalogueRow {
  item: ItemId;
  name: string;
  slot: OutfitSlot;
  rarity: Rarity;
  price: number;
  /** Level it asks for (1 = none). */
  level: number;
  /** The player has not reached that level. */
  locked: boolean;
  owned: boolean;
  wish: boolean;
  /** On today's shelf: it can be bought now. */
  today: boolean;
}

export interface CatalogueGroup { id: string; name: string; rows: CatalogueRow[] }

/** A wish with everything its little card says. */
export interface WishRow { item: ItemId; name: string; price: number; level: number; clothes: boolean; when: WishWhen; missing: number }

function row(p: Profile, d: ItemDef, today: ReadonlySet<ItemId>, hearts: ReadonlySet<ItemId>): CatalogueRow {
  const level = d.minLevel ?? 1;
  return {
    item: d.id, name: d.name, slot: d.outfit!.slot, rarity: d.rarity, price: d.price!, level, locked: level > p.level,
    owned: owned(p, d.id) > 0, wish: hearts.has(d.id), today: today.has(d.id),
  };
}

/** Every piece on sale (in season), by set in the catalog's order, then the loose ones; cheap ones first inside each. */
export function catalogue(save: SaveFile, view: View, pid: ProfileId): CatalogueGroup[] {
  const p = getProfile(save, pid);
  if (!p) return [];
  const today = new Set(boutiqueStock(save, view as Ctx, pid).map(e => e.item));
  const hearts = new Set(wishesOf(p, view).map(d => d.id));
  const sold = view.data.itemList.filter(d => isClothes(d) && wishable(d) && itemInSeason(d, view.day));
  const byPrice = (a: ItemDef, b: ItemDef): number => (a.minLevel ?? 1) - (b.minLevel ?? 1) || a.price! - b.price!;
  const taken = new Set<ItemId>();
  const out: CatalogueGroup[] = [];
  for (const c of view.data.collections) {
    const own = new Set(c.pieces);
    const list = sold.filter(d => own.has(d.id) && !taken.has(d.id));
    if (!list.length) continue;
    list.forEach(d => taken.add(d.id));
    out.push({ id: c.id, name: c.name, rows: list.sort(byPrice).map(d => row(p, d, today, hearts)) });
  }
  const loose = sold.filter(d => !taken.has(d.id)).sort(byPrice);
  if (loose.length) out.push({ id: 'loose', name: 'Piezas sueltas', rows: loose.map(d => row(p, d, today, hearts)) });
  return out;
}

/** The player's wishes (clothes and furniture), the first one asked first. */
export function wishes(save: SaveFile, view: View, pid: ProfileId): WishRow[] {
  const p = getProfile(save, pid);
  const list = p ? wishesOf(p, view) : [];
  if (!p || !list.length) return [];
  // (the day's luck may have brought it already)
  const ctx = view as Ctx;
  const here = new Set([
    ...(list.some(isClothes) ? boutiqueStock(save, ctx, pid) : []),
    ...(list.some(d => !isClothes(d)) ? [...furnitureShopStock(save, ctx, pid), ...gardenShopStock(save, ctx, pid)] : []),
  ].map(e => e.item));
  return list.map(d => ({
    item: d.id, name: d.name, price: d.price!, level: d.minLevel ?? 1, clothes: isClothes(d), when: here.has(d.id) ? { when: 'here' } : wishWhen(p, view, d),
    missing: Math.max(0, d.price! - p.wallet.pearls),
  }));
}

/** How far a number of pearls is, in things a child does: some tasks, or (when that is many) some days. */
export function pearlsAway(missing: number): { tasks: number } | { days: number } {
  const tasks = Math.max(1, Math.ceil(missing / CONFIG.wishes.pearlsPerTask));
  return tasks <= CONFIG.wishes.tasksMax ? { tasks } : { days: Math.max(1, Math.ceil(missing / CONFIG.wishes.pearlsPerDay)) };
}
