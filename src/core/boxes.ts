/**
 * Cajita / Caja / Cajota. Each piece: roll a rarity from the tier's odds, then pick uniformly among
 * box pieces of that rarity the profile does not own (in season); if none, try lower then higher
 * rarities; if the profile owns everything, pay pearls instead. Pity: after `pityBoxes` boxes
 * without a Raro or better, the next box's first piece is Raro or better.
 * Box pieces are outfit pieces and furniture (docs/GAME_DESIGN.md §8b: "a piece not owned yet"):
 * a furniture piece counts as owned once the player has at least one copy, standing or not.
 */
import { CONFIG, type RarityOdds } from './config';
import { fail, ok, type Ctx, type Result } from './ctx';
import type { BoxLoot, BoxTier, ItemDef, ItemGrant, ProfileId, Rarity, SaveFile } from './types';
import type { Rng } from './ctx';
import { clone, getProfile, itemInSeason } from './common';
import { grantReward } from './economy';
import type { DayKey } from './types';

export const PITY_STAT = 'boxesSinceRare';
const RARITIES: readonly Rarity[] = [1, 2, 3, 4];

export function rollRarity(rng: Rng, odds: RarityOdds): Rarity {
  return rng.weighted(RARITIES, r => odds[r - 1]);
}

/** Kinds of items a gift box can hold. */
export const BOX_KINDS: readonly ItemDef['kind'][] = ['outfit', 'furniture'];

/** Outfit pieces and furniture that boxes can give today. */
export function boxPool(ctx: Pick<Ctx, 'data'>, day: DayKey): ItemDef[] {
  return ctx.data.itemList.filter(d => BOX_KINDS.includes(d.kind) && d.sources.includes('box') && itemInSeason(d, day));
}

/** Rarity search order after rolling `r`: the roll, then lower, then higher (pity keeps Raro+ first). */
function searchOrder(r: Rarity, pity: boolean): Rarity[] {
  const lower = RARITIES.filter(x => x < r).reverse();
  const higher = RARITIES.filter(x => x > r);
  if (!pity) return [r, ...lower, ...higher];
  const rare = [r, ...higher, ...lower].filter(x => x >= 3);
  return [...rare, ...RARITIES.filter(x => x < 3).reverse()];
}

export function pityActive(save: SaveFile, profileId: ProfileId): boolean {
  return (getProfile(save, profileId)?.stats[PITY_STAT] ?? 0) >= CONFIG.boxes.pityBoxes;
}

/** Roll a box's contents without granting them (exported for tests and previews). */
export function rollBox(
  ctx: Ctx, tier: BoxTier, inventory: Record<string, number>, pity: boolean, day: DayKey,
): { loot: BoxLoot; rare: boolean } {
  const cfg = CONFIG.boxes.tiers[tier];
  const pool = boxPool(ctx, day);
  const items: ItemGrant[] = [];
  const converted: ItemGrant[] = [];
  const taken = new Set<string>();
  let pearls = ctx.rng.int(cfg.pearls[0], cfg.pearls[1]);
  let rare = false;

  for (let i = 0; i < cfg.pieces; i++) {
    const forced = i === 0 && pity;
    let odds: RarityOdds = i === 0 ? cfg.firstOdds : cfg.odds;
    if (forced) {
      const o: [number, number, number, number] = [0, 0, odds[2], odds[3]];
      odds = o[2] + o[3] > 0 ? o : [0, 0, 1, 0];
    }
    const rolled = rollRarity(ctx.rng, odds);
    let given: ItemDef | undefined;
    for (const r of searchOrder(rolled, forced)) {
      const candidates = pool.filter(d => d.rarity === r && !taken.has(d.id) && (inventory[d.id] ?? 0) <= 0);
      if (candidates.length) { given = ctx.rng.pick(candidates); break; }
    }
    if (given) {
      taken.add(given.id);
      items.push({ item: given.id, qty: 1 });
      if (given.rarity >= 3) rare = true;
    } else {
      pearls += CONFIG.boxes.ownedAllPearls[rolled - 1] ?? 0;
      const same = pool.filter(d => d.rarity === rolled);
      if (same.length) converted.push({ item: ctx.rng.pick(same).id, qty: 1 });
      if (rolled >= 3) rare = true;
    }
  }
  return { loot: { tier, pearls, items, duplicatesConverted: converted }, rare };
}

export function openBox(save: SaveFile, ctx: Ctx, profileId: ProfileId, boxId: string): Result<BoxLoot> {
  const p = getProfile(save, profileId);
  if (!p) return fail('not_found');
  const idx = p.boxes.findIndex(b => b.id === boxId);
  if (idx < 0) return fail('not_found');
  const box = p.boxes[idx];
  const { loot, rare } = rollBox(ctx, box.tier, p.inventory, pityActive(save, profileId), ctx.day);
  p.boxes.splice(idx, 1);
  p.stats[PITY_STAT] = rare ? 0 : (p.stats[PITY_STAT] ?? 0) + 1;
  p.stats.boxesOpened = (p.stats.boxesOpened ?? 0) + 1;
  ctx.emit({ type: 'box_opened', profile: p.id, loot: clone(loot) });
  grantReward(save, ctx, p.id, { pearls: loot.pearls, items: loot.items }, 'box', undefined, { silent: true });
  return ok(loot);
}
