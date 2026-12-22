/** Ropa: equip/unequip, saved outfits, Colecciones and "nuevo" marks. */
import { CONFIG } from './config';
import { fail, ok, okVoid, type Ctx, type Result } from './ctx';
import type { EquippedOutfit, ItemId, OutfitSlot, ProfileId, Reward, SaveFile } from './types';
import { OUTFIT_SLOTS } from './types';
import { clone, cleanText, collectedPiece, getProfile, itemDef } from './common';
import { grantReward } from './economy';
import { islandEvent, markWorn } from './quests';

export function equip(save: SaveFile, ctx: Ctx, profileId: ProfileId, item: ItemId): Result<{ slot: OutfitSlot; changed: boolean }> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const def = itemDef(ctx, item);
  if (!def || def.kind !== 'outfit' || !def.outfit) return fail('invalid');
  if ((p.inventory[item] ?? 0) <= 0) return fail('not_owned');
  const slot = def.outfit.slot;
  p.fresh = p.fresh.filter(f => f !== item);
  if (p.outfit[slot] === item) return ok({ slot, changed: false });
  p.outfit[slot] = item;
  // "wear" Aventuras ask for something new: only a piece worn for the first time counts
  if (markWorn(p, item)) islandEvent(save, ctx, p.id, { type: 'wear', slot, item });
  return ok({ slot, changed: true });
}

export function unequip(save: SaveFile, _ctx: Ctx, profileId: ProfileId, slot: OutfitSlot): Result {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  if (!OUTFIT_SLOTS.includes(slot)) return fail('invalid');
  delete p.outfit[slot];
  return okVoid;
}

/** Keep only owned outfit pieces in their right slots. */
function cleanOutfit(ctx: Ctx, inv: Record<ItemId, number>, outfit: EquippedOutfit): EquippedOutfit {
  const out: EquippedOutfit = {};
  for (const slot of OUTFIT_SLOTS) {
    const id = outfit[slot];
    if (!id) continue;
    const def = itemDef(ctx, id);
    if (def?.kind === 'outfit' && def.outfit?.slot === slot && (inv[id] ?? 0) > 0) out[slot] = id;
  }
  return out;
}

/** Save the current look. Replaces the outfit at `index` when given, otherwise appends (up to the limit). */
export function saveOutfit(save: SaveFile, ctx: Ctx, profileId: ProfileId, name?: string, index?: number): Result<number> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const outfit = cleanOutfit(ctx, p.inventory, p.outfit);
  if (index !== undefined) {
    if (!p.savedOutfits[index]) return fail('not_found');
    p.savedOutfits[index] = { name: cleanText(name, CONFIG.limits.outfitNameMax) || p.savedOutfits[index].name, outfit };
    return ok(index);
  }
  if (p.savedOutfits.length >= CONFIG.limits.savedOutfits) return fail('limit_reached');
  p.savedOutfits.push({ name: cleanText(name, CONFIG.limits.outfitNameMax) || `Atuendo ${p.savedOutfits.length + 1}`, outfit });
  return ok(p.savedOutfits.length - 1);
}

export function wearSavedOutfit(save: SaveFile, ctx: Ctx, profileId: ProfileId, index: number): Result {
  const p = getProfile(save, profileId);
  const saved = p?.savedOutfits[index];
  if (!p || !saved) return fail('not_found');
  const next = cleanOutfit(ctx, p.inventory, saved.outfit);
  const changedSlots = OUTFIT_SLOTS.filter(s => next[s] && next[s] !== p.outfit[s]);
  p.outfit = next;
  for (const slot of changedSlots) {
    if (markWorn(p, next[slot]!)) islandEvent(save, ctx, p.id, { type: 'wear', slot, item: next[slot]! });
  }
  return okVoid;
}

export function deleteSavedOutfit(save: SaveFile, _ctx: Ctx, profileId: ProfileId, index: number): Result {
  const p = getProfile(save, profileId);
  if (!p || !p.savedOutfits[index]) return fail('not_found');
  p.savedOutfits.splice(index, 1);
  return okVoid;
}

export interface CollectionProgress {
  id: string;
  name: string;
  pieces: { item: ItemId; owned: boolean }[];
  owned: number;
  total: number;
  complete: boolean;
  claimed: boolean;
  bonus: Reward;
}

export function collectionProgress(save: SaveFile, ctx: Ctx, profileId: ProfileId): CollectionProgress[] {
  const p = getProfile(save, profileId);
  if (!p) return [];
  return ctx.data.collections.map(c => {
    const pieces = c.pieces.map(item => ({ item, owned: collectedPiece(ctx, p, item) }));
    const owned = pieces.filter(x => x.owned).length;
    return {
      id: c.id, name: c.name, pieces, owned, total: pieces.length,
      complete: pieces.length > 0 && owned === pieces.length,
      claimed: p.collectionsClaimed.includes(c.id),
      bonus: clone(c.bonus),
    };
  });
}

/** Pay a completed collection's bonus (once). */
export function claimCollection(save: SaveFile, ctx: Ctx, profileId: ProfileId, collectionId: string): Result<Reward> {
  const p = getProfile(save, profileId);
  const c = ctx.data.collections.find(x => x.id === collectionId);
  if (!p || !c) return fail('not_found');
  if (p.collectionsClaimed.includes(c.id)) return fail('already_done');
  if (c.pieces.length === 0 || !c.pieces.every(id => collectedPiece(ctx, p, id))) return fail('not_allowed');
  p.collectionsClaimed.push(c.id);
  return grantReward(save, ctx, p.id, clone(c.bonus), 'collection', c.name, { boxSource: `collection:${c.id}` });
}

/** Clear "nuevo" marks for some items, or all. */
export function markSeen(save: SaveFile, _ctx: Ctx, profileId: ProfileId, items: ItemId[] | 'all'): Result {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  p.fresh = items === 'all' ? [] : p.fresh.filter(f => !items.includes(f));
  return okVoid;
}
