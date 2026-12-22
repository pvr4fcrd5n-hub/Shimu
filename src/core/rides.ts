/** Paseos: the Boutique's "Para pasear", where every ride is always for sale (outfit slot `ride`). */
import type { Ctx } from './ctx';
import type { ItemDef, ItemId, ProfileId, SaveFile } from './types';
import { getProfile, owned } from './common';

/** A ride: an outfit piece of the slot `ride`. It never enters the daily rotation nor a gift box. */
export const isRidePiece = (def: ItemDef): boolean => def.kind === 'outfit' && def.outfit?.slot === 'ride';

export interface RideEntry { item: ItemId; price: number; owned: number; /** Level it opens at. */ level: number; open: boolean }

/** Every ride there is, in catalog order, with what this player has and which ones its level opens. */
export function rideShelf(save: SaveFile, ctx: Ctx, profileId: ProfileId): RideEntry[] {
  const p = getProfile(save, profileId);
  if (!p) return [];
  return ctx.data.itemList
    .filter(d => isRidePiece(d) && d.sources.includes('shop') && typeof d.price === 'number' && d.price > 0)
    .map(d => ({ item: d.id, price: d.price!, owned: owned(p, d.id), level: d.minLevel ?? 1, open: p.level >= (d.minLevel ?? 1) }));
}
