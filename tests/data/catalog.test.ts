import { describe, expect, it } from 'vitest';
import { SHELVES } from '../../src/data/stories';
import { SPECIES, OUTFIT_SLOTS, type ItemDef, type Rarity } from '../../src/core/types';
import {
  FENCE_PATTERNS, FIND_MODELS, FLOOR_PATTERNS, FURNITURE_MODELS, GARDEN_MODELS, GROUND_PATTERNS, MISC_MODELS, OUTFIT_MODELS, PRODUCE_FOR_GARDEN, WALL_PATTERNS,
} from '../../src/data/modelKit';
import {
  CATALOGS, ITEM_COLORS, boxPool, collectionOfItem, furnitureItems, gardenItems, gardenStyleItems, furnitureModel, furnitureWord, itemColors, itemDef,
  itemEnglish, itemModel, rarityName, roomStyleItems, shopPool,
} from '../../src/data/index';
import { isFindCollection, isFurnitureCollection } from '../../src/data/collections';
import { canPlace, normalizeRoom } from '../../src/core/room';
import type { RoomState } from '../../src/core/types';
import { CORAL_SPOTS, CUMBRE_SPOTS, LAGUNA_SPOTS, SHIMU_SPOTS } from '../../src/data/questTemplates';
import { CONFIG } from '../../src/core/config';

// ── Design numbers (docs/GAME_DESIGN.md §10, §11). Repeated here on purpose: the test is the check. ──
const OUTFIT_PRICE: Record<1 | 2 | 3, [number, number]> = { 1: [30, 60], 2: [80, 140], 3: [180, 260] };
const FIND_SELL: Record<Rarity, number> = { 1: 3, 2: 6, 3: 12, 4: 25 };
const SEED_PRICE: [number, number] = [10, 20];
const TREAT_PRICE: [number, number] = [12, 30];
const SHOP_TIERS = [1, 3, 6, 9, 12, 15, 20];
/** Pieces of the two high tiers are only ever bought: a gift box must not hand out the thing a player is saving for. */
const HIGH_TIERS = [15, 20];
/** One gift piece at each of these levels ("Luces de Aurora"). */
const GIFT_LEVELS = [15, 20, 25, 30];
const FURNITURE_PRICE: Record<1 | 2 | 3, [number, number]> = { 1: [20, 70], 2: [80, 160], 3: [180, 320] };
const ROOM_STYLE_PRICE: [number, number] = [60, 180];
const ISLAND_STARS: Record<string, number> = { shimu: 0, coral: 12, bosque: 40, cumbre: 130, numeros: 200 };
const SOON: string[] = [];
const FIESTA = { from: '12-16', to: '01-06' };
const SHIMU_FRIENDS = ['tula', 'robin', 'castor', 'luna', 'coco', 'tito', 'brisa', 'mimi'];
const FRIEND_SPECIES: Record<string, string> = {
  tula: 'tortuga', robin: 'petirrojo', castor: 'castor', luna: 'ajolote',
  coco: 'capibara', tito: 'mapache', brisa: 'pelicano', mimi: 'colibri',
};
const NPC_SPECIES = ['tortuga', 'castor', 'petirrojo', 'capibara', 'mapache', 'pelicano', 'colibri', 'borreguito', 'zorrillo', 'armadillo'];

const ICONS = new Set(('explore quests boxes bag outfits fly map home shop pearl star heart xp streak freeze check ' +
  'close back next plus minus edit trash lock unlock speaker mute music settings mail gift parent calendar clock ' +
  'camera hand info refresh sparkle search play pause hint flag pin save eye swap undo hogar estudio lectura ' +
  'cuerpo familia creatividad habito otro ingles mate espanol ciencias shirt hat sofa shell bug fish fruit ' +
  'flower seed boxSmall boxMedium boxBig coupon balloon lighthouse book pencil bed broom tooth plate paw sun ' +
  'moon cloud rain snow trophy medal crown key bell note dice puzzle water tree pet shower clothes trashbin dish ' +
  'backpack ball bike paint piano pray hug sleep apple glass tv phone telescope cart bolt').split(' '));

const C = CATALOGS;
// (the Paseos, slot 'ride', have rules of their own: tests/data/rides.test.ts)
const outfits = C.itemList.filter(i => i.kind === 'outfit' && i.outfit?.slot !== 'ride');
// Island finds. The Gran Telescopio's constellations (tag 'constelacion') are finds of the Álbum only:
// they never spawn and are not sold; tests/data/constellations.test.ts checks them.
const finds = C.itemList.filter(i => i.kind === 'find' && i.find?.tag !== 'constelacion');
// indoor pieces (the garden has its own checks below)
const furniture = C.itemList.filter(i => i.kind === 'furniture' && !i.furniture?.outdoor);
const garden = C.itemList.filter(i => i.kind === 'furniture' && i.furniture?.outdoor);
const gardenStyles = C.itemList.filter(i => i.kind === 'fence' || i.kind === 'ground');
const styles = C.itemList.filter(i => i.kind === 'wall' || i.kind === 'floor');
const outfitCollections = C.collections.filter(c => !isFurnitureCollection(c) && !isFindCollection(c));
const furnitureCollections = C.collections.filter(c => isFurnitureCollection(c) && c.theme?.startsWith('room:'));
const gardenCollections = C.collections.filter(c => isFurnitureCollection(c) && c.theme?.startsWith('garden:'));
const outfitModel = new Map(OUTFIT_MODELS.map(m => [m.id, m]));
const findModel = new Map(FIND_MODELS.map(m => [m.id, m]));
const miscModel = new Map(MISC_MODELS.map(m => [m.id, m]));
const islandIds = new Set(C.islands.map(i => i.id));
const openIslands = new Set(C.islands.filter(i => !i.soon).map(i => i.id));
const npcIds = new Set(C.npcList.map(n => n.id));

const special = new Set<string>([
  ...C.starterOutfit, ...C.teamPieces, ...C.fiestaPieces, C.reyesCrown, ...(C.levelGifts ?? []),
  ...Object.values(C.friendGifts).flatMap(g => [g.piece1, g.piece2]),
]);

const HEX = /^#[0-9A-F]{6}$/i;
function isSoftHex(h: string): boolean {
  if (!HEX.test(h)) return false;
  const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  return !(r === g && g === b); // never pure black, white or grey
}

const MMDD = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
function validSeason(s: { from: string; to: string } | undefined): boolean {
  if (!s) return true;
  return MMDD.test(s.from) && MMDD.test(s.to);
}

const inBand = (n: number | undefined, [lo, hi]: [number, number]) => n !== undefined && n >= lo && n <= hi;

describe('items', () => {
  it('ids are unique and the record matches the list', () => {
    const ids = C.itemList.map(i => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(Object.keys(C.items).sort()).toEqual([...ids].sort());
    for (const [id, item] of Object.entries(C.items)) expect(item.id).toBe(id);
  });

  it('every item has a Spanish name, a valid rarity, sources and a valid season', () => {
    for (const i of C.itemList) {
      expect(i.name.trim().length, i.id).toBeGreaterThan(0);
      expect([1, 2, 3, 4], i.id).toContain(i.rarity);
      expect(i.sources.length, i.id).toBeGreaterThan(0);
      expect(validSeason(i.season), i.id).toBe(true);
    }
  });

  it('colours are soft #RRGGBB hexes (never pure black, white or grey)', () => {
    for (const i of outfits) for (const h of i.outfit!.colors ?? []) expect(isSoftHex(h), `${i.id} ${h}`).toBe(true);
    for (const [id, cs] of Object.entries(ITEM_COLORS)) for (const h of cs) expect(isSoftHex(h), `${id} ${h}`).toBe(true);
    for (const i of furniture) for (const h of i.furniture!.colors ?? []) expect(isSoftHex(h), `${i.id} ${h}`).toBe(true);
    for (const i of styles) for (const h of i.style!.colors) expect(isSoftHex(h), `${i.id} ${h}`).toBe(true);
    for (const n of C.npcList) {
      for (const h of [n.avatar.fur, n.avatar.belly, n.avatar.accent]) expect(isSoftHex(h), `${n.id} ${h}`).toBe(true);
    }
    for (const isl of C.islands) expect(isSoftHex(isl.accent), isl.id).toBe(true);
  });
});

describe('outfits', () => {
  it('has at least 150 pieces over all seven slots', () => {
    expect(outfits.length).toBeGreaterThanOrEqual(150);
    for (const slot of OUTFIT_SLOTS) if (slot !== 'ride') expect(outfits.some(o => o.outfit!.slot === slot), slot).toBe(true);
  });

  it('every piece uses a kit model in its slot, with no more colours than the model has slots', () => {
    for (const o of outfits) {
      const m = outfitModel.get(o.outfit!.model);
      expect(m, `${o.id} model ${o.outfit!.model}`).toBeDefined();
      expect(o.outfit!.slot, o.id).toBe(m!.slot);
      const n = o.outfit!.colors?.length ?? 0;
      expect(n, o.id).toBeGreaterThan(0);
      expect(n, o.id).toBeLessThanOrEqual(m!.colors.length);
    }
  });

  it('uses every outfit model at least once', () => {
    const used = new Set(outfits.map(o => o.outfit!.model));
    expect(OUTFIT_MODELS.filter(m => !used.has(m.id)).map(m => m.id)).toEqual([]);
  });

  it('two pieces never look identical (same model and colours)', () => {
    const seen = new Map<string, string>();
    for (const o of outfits) {
      const key = `${o.outfit!.model}|${(o.outfit!.colors ?? []).join(',').toUpperCase()}`;
      expect(seen.get(key), `${o.id} looks like ${seen.get(key)}`).toBeUndefined();
      seen.set(key, o.id);
    }
  });

  it('outfits cannot be sold', () => {
    for (const o of outfits) expect(o.sell, o.id).toBeUndefined();
  });

  it('prices sit inside the rarity band; Legendario is never sold', () => {
    for (const o of outfits) {
      if (o.rarity === 4) {
        expect(o.price, o.id).toBeUndefined();
        expect(o.sources, o.id).not.toContain('shop');
        continue;
      }
      if (o.price !== undefined) expect(inBand(o.price, OUTFIT_PRICE[o.rarity as 1 | 2 | 3]), `${o.id} ${o.price}`).toBe(true);
    }
  });

  it('a piece is in the boutique exactly when it has a price and a shop tier', () => {
    for (const o of outfits) {
      const inShop = o.sources.includes('shop');
      expect(o.price !== undefined, o.id).toBe(inShop);
      if (inShop) expect(SHOP_TIERS, o.id).toContain(o.minLevel);
    }
  });

  it('box pool holds at least 95 pieces of every rarity; Legendario only comes from boxes', () => {
    const box = boxPool();
    expect(box.length).toBeGreaterThanOrEqual(95);
    for (const r of [1, 2, 3, 4] as Rarity[]) expect(box.filter(o => o.rarity === r).length, `rarity ${r}`).toBeGreaterThan(4);
    // The exceptions, never sold or boxed: the team ladder's last piece (earned together), Mora's page prize (earned brewing), Tula's shelf prize (earned reading), Bruma's cape (the end of the story), the crown of the twelve gems, the hat of the twelve grapes, the crown of the ten jars.
    for (const o of outfits.filter(o => o.rarity === 4 && !['o_team_crown', 'o_potion_broom', 'o_wings_story', 'o_glasses_secret', 'o_hat_duck', 'o_camp_cape', 'o_gem_crown', 'o_midnight_hat', 'o_crown_comb'].includes(o.id))) expect(o.sources, o.id).toEqual(['box']);
    // Enough Común/Especial so a 21-day break (55–65 pieces, mostly low rarity) never runs dry of new ones.
    expect(box.filter(o => o.rarity <= 2).length).toBeGreaterThanOrEqual(65);
  });

  it('boutique pool holds at least 45 pieces over all shop tiers, enough to fill a day at level 1', () => {
    const shop = shopPool();
    expect(shop.length).toBeGreaterThanOrEqual(45);
    for (const t of SHOP_TIERS) expect(shop.some(o => o.minLevel === t), `tier ${t}`).toBe(true);
    expect(shop.filter(o => o.minLevel === 1).length).toBeGreaterThanOrEqual(8);
  });

  it('pool pieces are never seasonal and never special', () => {
    for (const o of [...boxPool(), ...shopPool()]) {
      expect(special.has(o.id), o.id).toBe(false);
      expect(o.season, o.id).toBeUndefined();
    }
  });
});

describe('special pieces', () => {
  it('starter: three Común pieces in different slots, owned from the start, never sold or boxed', () => {
    expect(C.starterOutfit).toHaveLength(3);
    const defs = C.starterOutfit.map(id => itemDef(id)!);
    expect(new Set(defs.map(d => d.outfit!.slot)).size).toBe(3);
    for (const d of defs) {
      expect(d.kind).toBe('outfit');
      expect(d.rarity).toBe(1);
      expect(d.price).toBeUndefined();
      expect(d.sources).toEqual(['starter']);
    }
  });

  it('team "Guardianes del Faro": seven pieces, a collection, only from team milestones', () => {
    expect(C.teamPieces).toHaveLength(7);
    expect(C.stickers.faro_oro).toBe('st_faro_oro');
    for (const m of CONFIG.team.milestones) if (m.teamPiece !== undefined) expect(C.teamPieces[m.teamPiece], m.id).toBeDefined();
    for (const id of C.teamPieces) expect(itemDef(id)!.outfit!.collection, id).toBe('col_team');
    expect(new Set(C.teamPieces.map(id => itemDef(id)!.outfit!.slot)).size).toBe(6);
    const col = C.collections.find(c => c.id === 'col_team')!;
    expect(col.bonus.boxes).toEqual(['big']);
    expect(col.name).toBe('Guardianes del Faro');
    expect(col.pieces).toEqual(C.teamPieces);
    for (const id of C.teamPieces) expect(itemDef(id)!.sources).toEqual(['event']);
  });

  it('fiesta: four piñata pieces in the fiesta season, a collection, plus the Reyes crown', () => {
    expect(C.fiestaPieces).toHaveLength(4);
    const col = collectionOfItem(C.fiestaPieces[0]!)!;
    expect(col.pieces).toEqual(C.fiestaPieces);
    for (const id of C.fiestaPieces) {
      const d = itemDef(id)!;
      expect(d.season).toEqual(FIESTA);
      expect(d.sources).toEqual(['event']);
    }
    const crown = itemDef(C.reyesCrown)!;
    expect(crown.outfit!.slot).toBe('head');
    expect(crown.sources).toEqual(['event']);
    expect(C.fiestaPieces).not.toContain(C.reyesCrown);
  });

  it('level gifts "Luces de Aurora": one piece per gift level, four slots, only from levelling up', () => {
    const gifts = C.levelGifts ?? [];
    expect(CONFIG.levels.gifts.map(g => g.level)).toEqual(GIFT_LEVELS);
    expect(gifts).toHaveLength(GIFT_LEVELS.length);
    // every gift level points at its own piece, and is a level the card already celebrates
    expect(CONFIG.levels.gifts.map(g => g.piece)).toEqual(gifts.map((_, i) => i));
    for (const g of CONFIG.levels.gifts) expect(CONFIG.levels.bigLevels, `level ${g.level}`).toContain(g.level);
    expect(Math.max(...GIFT_LEVELS)).toBeLessThanOrEqual(CONFIG.levels.max);
    const col = C.collections.find(c => c.id === 'col_aurora')!;
    expect(col.name).toBe('Luces de Aurora');
    expect(col.pieces).toEqual(gifts);
    expect(new Set(gifts.map(id => itemDef(id)!.outfit!.slot)).size).toBe(4);
    for (const id of gifts) {
      const d = itemDef(id)!;
      expect(d.kind, id).toBe('outfit');
      expect(d.sources, id).toEqual(['level']);
      expect(d.price, id).toBeUndefined();
      expect(d.minLevel, id).toBeUndefined();
      expect(d.season, id).toBeUndefined();
      expect(d.rarity, id).toBe(3); // Legendario stays a thing of the boxes
      expect(d.desc, id).toMatch(/nivel (15|20|25|30)/);
      expect(d.outfit!.collection, id).toBe('col_aurora');
    }
    // the only pieces that come from levelling up
    expect(C.itemList.filter(i => i.sources.includes('level')).map(i => i.id).sort()).toEqual([...gifts].sort());
  });

  it('high tiers (levels 15 and 20): only ever bought, never in a gift box, in all three shops', () => {
    const high = C.itemList.filter(i => i.minLevel !== undefined && HIGH_TIERS.includes(i.minLevel));
    for (const i of high) {
      expect(i.sources, i.id).toEqual(['shop']);
      expect(i.price, i.id).toBeDefined();
      expect(i.season, i.id).toBeUndefined();
      expect(i.rarity, i.id).toBeGreaterThanOrEqual(2); // worth saving for
    }
    for (const t of HIGH_TIERS) {
      // enough new things for "lo nuevo primero" to fill its places on the day the tier opens
      expect(outfits.filter(o => o.minLevel === t).length, `outfits ${t}`).toBeGreaterThanOrEqual(CONFIG.prices.boutiqueNewFirst);
      expect(furniture.filter(f => f.minLevel === t).length, `furniture ${t}`).toBeGreaterThanOrEqual(CONFIG.room.shopNewFirst);
      expect(styles.filter(x => x.minLevel === t).length, `styles ${t}`).toBeGreaterThanOrEqual(CONFIG.room.styleShopNewFirst);
    }
    // one showpiece with moving parts per high tier
    expect(itemDef('fu_aquarium')!.minLevel).toBe(15);
    expect(itemDef('fu_carousel')!.minLevel).toBe(20);
  });

  it('every friend has two own pieces, different from each other, only from friendship', () => {
    for (const n of C.npcList) {
      const g = C.friendGifts[n.id];
      expect(g, n.id).toBeDefined();
      expect(g!.piece1).not.toBe(g!.piece2);
      for (const id of [g!.piece1, g!.piece2]) {
        const d = itemDef(id);
        expect(d?.kind, id).toBe('outfit');
        expect(d!.sources, id).toEqual(['friend']);
        expect(d!.rarity, id).toBeLessThan(4);
      }
    }
    expect(Object.keys(C.friendGifts).sort()).toEqual([...npcIds].sort());
  });
});

describe('collections', () => {
  it('at least 22 collections with unique ids and names', () => {
    expect(C.collections.length).toBeGreaterThanOrEqual(22);
    expect(new Set(C.collections.map(c => c.id)).size).toBe(C.collections.length);
    expect(new Set(C.collections.map(c => c.name)).size).toBe(C.collections.length);
  });

  it('outfit sets hold exactly 4 existing outfit pieces in different slots, tagged with the collection', () => {
    // col_team grew with the long team ladder (7 pieces; its crown shares the head slot): checked in "special pieces".
    for (const c of outfitCollections.filter(c => c.id !== 'col_team')) {
      expect(c.pieces, c.id).toHaveLength(4);
      const defs = c.pieces.map(id => itemDef(id));
      for (const d of defs) {
        expect(d?.kind, c.id).toBe('outfit');
        expect(d!.outfit!.collection, d!.id).toBe(c.id);
      }
      expect(new Set(defs.map(d => d!.outfit!.slot)).size, c.id).toBe(4);
      expect((c.bonus.pearls ?? 0) + (c.bonus.xp ?? 0), c.id).toBeGreaterThan(0);
      expect(c.bonus.stars, c.id).toBeUndefined(); // stars only come from real-life effort
    }
  });

  it('a piece belongs to at most one collection and every tagged piece is listed', () => {
    const all = C.collections.flatMap(c => c.pieces);
    expect(new Set(all).size).toBe(all.length);
    for (const o of outfits) {
      if (o.outfit!.collection) expect(collectionOfItem(o.id)?.id, o.id).toBe(o.outfit!.collection);
    }
    for (const f of furniture) expect(collectionOfItem(f.id)?.id, f.id).toBe(f.furniture!.collection);
  });

  it('has a themed collection for coral and for bosque', () => {
    expect(C.collections.some(c => c.theme === 'island:coral')).toBe(true);
    expect(C.collections.some(c => c.theme === 'island:bosque')).toBe(true);
  });

  it('"Brillos de la Laguna": eight finds of Laguna Cristal in the Álbum win the Geode Lamp, given nowhere else', () => {
    const c = C.collections.find(isFindCollection)!;
    expect(c.id).toBe('col_laguna');
    expect(new Set(c.pieces).size).toBe(8);
    for (const id of c.pieces) { const it = itemDef(id)!; expect(it.kind, id).toBe('find'); expect(it.find!.islands, id).toEqual(['numeros']); expect(it.find!.tag, id).not.toBe('pez'); }
    expect(c.bonus.items).toEqual([{ item: 'fu_lamp_geode', qty: 1 }]);
    expect(itemDef('fu_lamp_geode')!.sources).toEqual(['collection']);
  });

  it('regular outfit collections can actually be completed from boxes', () => {
    // Not from boxes on purpose: the team ladder, the season's shop, and the gifts of the high levels.
    for (const c of outfitCollections.filter(c => !['col_team', 'col_fiesta', 'col_aurora'].includes(c.id))) {
      for (const id of c.pieces) expect(itemDef(id)!.sources, `${c.id} ${id}`).toContain('box');
    }
  });
});

describe('finds and other things', () => {
  it('at least 48 finds; each uses a find model with its tag, an English word and its sell price', () => {
    expect(finds.length).toBeGreaterThanOrEqual(48);
    for (const f of finds) {
      const m = findModel.get(f.find!.model);
      expect(m, f.id).toBeDefined();
      expect(f.find!.tag, f.id).toBe(m!.tag);
      expect(f.find!.english?.trim().length, f.id).toBeGreaterThan(0);
      expect(f.sell, f.id).toBe(FIND_SELL[f.rarity]);
      expect(f.price, f.id).toBeUndefined();
    }
  });

  it('finds appear on existing, open islands; every other island has exclusives', () => {
    for (const f of finds) {
      expect(f.find!.islands.length, f.id).toBeGreaterThan(0);
      for (const isl of f.find!.islands) expect(openIslands.has(isl), `${f.id} ${isl}`).toBe(true);
    }
    for (const isl of ['shimu', 'coral', 'bosque', 'cumbre', 'numeros']) {
      const only = finds.filter(f => f.find!.islands.length === 1 && f.find!.islands[0] === isl);
      expect(only.length, isl).toBeGreaterThanOrEqual(4);
    }
  });

  it('colour variants only colour models that have colour slots, within their count', () => {
    for (const [id, cs] of Object.entries(ITEM_COLORS)) {
      const model = itemModel(id)!;
      const m = findModel.get(model) ?? miscModel.get(model);
      expect(m, id).toBeDefined();
      expect(cs.length, id).toBeGreaterThan(0);
      expect(cs.length, id).toBeLessThanOrEqual(m!.colors.length);
    }
    // Variants of one find model must differ in colour.
    const seen = new Set<string>();
    for (const f of finds) {
      const key = `${f.find!.model}|${itemColors(f.id).join(',')}`;
      expect(seen.has(key), f.id).toBe(false);
      seen.add(key);
    }
  });

  it('non-outfit, non-find, non-room items use misc models from the kit', () => {
    const room = new Set(['furniture', 'wall', 'floor', 'fence', 'ground']);
    for (const i of C.itemList.filter(i => i.kind !== 'outfit' && i.kind !== 'find' && !room.has(i.kind))) {
      expect(miscModel.has(i.model ?? ''), `${i.id} ${i.model}`).toBe(true);
    }
  });

  it('seeds grow garden produce with the design days and prices', () => {
    const seeds = C.itemList.filter(i => i.kind === 'seed');
    expect(seeds.length).toBeGreaterThanOrEqual(PRODUCE_FOR_GARDEN.length);
    const produced = new Set<string>();
    for (const s of seeds) {
      const grows = itemDef(s.seed!.grows);
      expect(grows?.kind, s.id).toBe('find');
      expect(PRODUCE_FOR_GARDEN, s.id).toContain(grows!.find!.model);
      expect(miscModel.has(s.seed!.model), s.id).toBe(true);
      expect(s.seed!.days, s.id).toBe(grows!.find!.tag === 'flor' ? 2 : 3);
      expect(inBand(s.price, SEED_PRICE), s.id).toBe(true);
      // A harvest of 2 must at least pay the seed back.
      expect(2 * grows!.sell!, s.id).toBeGreaterThanOrEqual(s.price!);
      produced.add(grows!.find!.model);
    }
    expect([...produced].sort()).toEqual([...PRODUCE_FOR_GARDEN].sort());
  });

  it('at least 8 treats priced within the band; the candy is a non-sold gift', () => {
    const treats = C.itemList.filter(i => i.kind === 'gift' && i.id !== C.candy);
    expect(treats.length).toBeGreaterThanOrEqual(8);
    for (const t of treats) expect(inBand(t.price, TREAT_PRICE), t.id).toBe(true);
    const candy = itemDef(C.candy)!;
    expect(candy.kind).toBe('gift');
    expect(candy.price).toBeUndefined();
  });

  it('tiendita sells only priced seeds and treats; tree treasures are treasure finds', () => {
    expect(C.tiendita.length).toBeGreaterThan(0);
    for (const id of C.tiendita) {
      const d = itemDef(id);
      expect(['seed', 'gift'], id).toContain(d?.kind);
      expect(d!.price, id).toBeDefined();
    }
    expect(C.tiendita).not.toContain(C.candy);
    expect(C.treeTreasures.length).toBeGreaterThan(0);
    for (const id of C.treeTreasures) {
      const d = itemDef(id)!;
      expect(d.find?.tag, id).toBe('tesoro');
      expect(d.find!.islands, id).toContain('shimu');
    }
  });

  it('stickers exist for the streak, the lighthouse and every friend', () => {
    // 'constelaciones': all 12 constellations of the Gran Telescopio (CONFIG.telescope.allSticker).
    const keys = ['streak14', 'faro', 'faro_oro', 'constelaciones', 'uvas', 'rosca', 'fotos', ...[...npcIds].map(n => `friend:${n}`)];
    expect(Object.keys(C.stickers).sort()).toEqual(keys.sort());
    for (const id of Object.values(C.stickers)) expect(itemDef(id)?.kind, id).toBe('sticker');
  });
});

describe('furniture (Muebles)', () => {
  const shape = new Map(FURNITURE_MODELS.map(m => [m.id, m]));
  const fiestaShapes = ['fu_fiesta_tree', 'fu_gifts', 'fu_nochebuena', 'fu_pinata', 'fu_wreath', 'fu_lantern_paper', 'fu_snow_globe'];

  it('about 180 pieces with fu_ ids, each copying its shape from the model kit', () => {
    expect(furniture.length).toBeGreaterThanOrEqual(100);
    expect(furniture.length).toBeLessThanOrEqual(190);
    expect(furnitureItems().map(i => i.id)).toEqual(furniture.map(i => i.id));
    for (const f of furniture) {
      expect(f.id, f.id).toMatch(/^fu_[a-z0-9_]+$/);
      const spec = f.furniture!;
      const m = shape.get(spec.model);
      expect(m, `${f.id} shape ${spec.model}`).toBeDefined();
      expect(f.model, f.id).toBe(spec.model);
      expect(itemModel(f.id), f.id).toBe(spec.model);
      expect({ kind: spec.kind, w: spec.w, d: spec.d, top: spec.top, glow: !!spec.glow, seat: !!spec.seat }, f.id)
        .toEqual({ kind: m!.kind, w: m!.w, d: m!.d, top: m!.top, glow: !!m!.glow, seat: !!m!.seat });
      expect(spec.colors?.length, f.id).toBe(m!.colors.length);
      for (const h of spec.colors!) expect(h, f.id).toMatch(HEX);
      expect(itemColors(f.id), f.id).toEqual(spec.colors);
      expect(f.sell, f.id).toBeUndefined(); // furniture cannot be sold
    }
  });

  it('uses every furniture shape at least once', () => {
    const used = new Set(furniture.map(f => f.furniture!.model));
    expect(FURNITURE_MODELS.filter(m => !used.has(m.id)).map(m => m.id)).toEqual([]);
  });

  it('two pieces never look identical (same shape and colours)', () => {
    const seen = new Map<string, string>();
    for (const f of furniture) {
      const key = `${f.furniture!.model}|${f.furniture!.colors!.join(',').toUpperCase()}`;
      expect(seen.get(key), `${f.id} looks like ${seen.get(key)}`).toBeUndefined();
      seen.set(key, f.id);
    }
  });

  it('prices inside the rarity band and a shop tier when sold; Legendario only from boxes', () => {
    for (const f of furniture) {
      if (f.rarity === 4) {
        expect(f.price, f.id).toBeUndefined();
        expect(f.minLevel, f.id).toBeUndefined();
        expect(f.sources, f.id).toEqual([SHELVES.some(q => q.prize === f.id) ? 'friend' : f.id === 'fu_camp_faro' ? 'quest' : f.id === 'fu_moon_clock' || f.id.startsWith('fu_rosca_doll') ? 'event' : 'box']); // a shelf's prize is earned reading (or at the cinema), the story's at its end, the moon clock with the twelve grapes
        continue;
      }
      expect(f.price !== undefined, f.id).toBe(f.sources.includes('shop'));
      if (f.price !== undefined) {
        expect(inBand(f.price, FURNITURE_PRICE[f.rarity as 1 | 2 | 3]), `${f.id} ${f.price}`).toBe(true);
        expect(SHOP_TIERS, f.id).toContain(f.minLevel);
      }
    }
  });

  it('rarity mix of what is sold or comes in a box within 10 points of 45 / 33 / 17 / 5 %', () => {
    const target: Record<Rarity, number> = { 1: 45, 2: 33, 3: 17, 4: 5 }, found = furniture.filter(f => f.price !== undefined || f.sources.includes('box'));
    for (const r of [1, 2, 3, 4] as Rarity[]) {
      const pct = (100 * found.filter(f => f.rarity === r).length) / found.length;
      expect(Math.abs(pct - target[r]), `${rarityName(r)} ${pct.toFixed(1)}%`).toBeLessThanOrEqual(10);
    }
  });

  it('most pieces are sold by Tito and in the boxes; every tier has pieces, plenty at level 1', () => {
    const sold = furniture.filter(f => f.price !== undefined);
    const boxed = furniture.filter(f => f.sources.includes('box'));
    const earned = furniture.filter(f => f.price === undefined && !f.sources.includes('box') && (f.sources.includes('friend') || f.sources.includes('quest'))); // prizes of Mora, Tula, the cinema and the story, and Capitán Brisa's treasures
    expect(sold.length / (furniture.length - earned.length)).toBeGreaterThan(0.8);
    expect(boxed.length / (furniture.length - earned.length)).toBeGreaterThan(0.8);
    for (const t of SHOP_TIERS) expect(sold.some(f => f.minLevel === t), `tier ${t}`).toBe(true);
    expect(sold.filter(f => f.minLevel === 1 && !f.season).length).toBeGreaterThanOrEqual(CONFIG.room.shopSize * 2);
    for (const r of [1, 2, 3, 4] as Rarity[]) expect(boxed.some(f => f.rarity === r), `box rarity ${r}`).toBe(true);
    // box pieces are never seasonal or starter pieces
    for (const f of boxed) {
      expect(f.season, f.id).toBeUndefined();
      expect(f.sources, f.id).not.toContain('starter');
    }
  });

  it('fiesta shapes: fiesta season, sold only by Tito', () => {
    for (const f of furniture.filter(f => fiestaShapes.includes(f.furniture!.model))) {
      expect(f.season, f.id).toEqual(FIESTA);
      expect(f.sources, f.id).toEqual(['shop']);
    }
    for (const f of furniture.filter(f => f.season)) expect(fiestaShapes, f.id).toContain(f.furniture!.model);
  });

  it('five starter pieces: owned from the start, also sold for a second copy', () => {
    expect(C.starterFurniture).toEqual(['fu_bed', 'fu_rug_round', 'fu_table', 'fu_lamp_floor', 'fu_plant']);
    for (const id of C.starterFurniture!) {
      const d = itemDef(id)!;
      expect(d.kind, id).toBe('furniture');
      expect(d.rarity, id).toBe(1);
      expect(d.sources, id).toEqual(['starter', 'shop']);
      expect(d.price, id).toBeDefined();
      expect(d.furniture!.collection, id).toBeUndefined();
    }
  });

  it('the starter room places the five starter pieces, each one valid after the ones before it', () => {
    const room: RoomState = { size: CONFIG.room.sizes[0]!, wall: null, floor: null, placed: [] };
    expect(C.starterRoom!.map(p => p.item).sort()).toEqual([...C.starterFurniture!].sort());
    C.starterRoom!.forEach((p, i) => {
      expect(canPlace(room, C.items, p), p.item).toEqual({ ok: true });
      room.placed.push({ uid: `s${i}`, ...p });
    });
    expect(normalizeRoom(room, C.items).removed).toEqual([]);
    // the plant stands on the table; the bed is in the back corner
    const table = C.starterRoom!.find(p => p.item === 'fu_table')!;
    const plant = C.starterRoom!.find(p => p.item === 'fu_plant')!;
    expect(plant.x - table.x).toBeGreaterThanOrEqual(0);
    expect(plant.x - table.x).toBeLessThan(2);
    expect(plant.z - table.z).toBeGreaterThanOrEqual(0);
    expect(plant.z - table.z).toBeLessThan(2);
    expect(C.starterRoom!.find(p => p.item === 'fu_bed')).toMatchObject({ x: 0, z: 0 });
  });

  it('lookups: the shape, the English word, the colours', () => {
    expect(furnitureModel('fu_bed_rosa')?.id).toBe('fu_bed');
    expect(furnitureWord('fu_bed_rosa')).toBe('bed');
    expect(furnitureWord('fu_rug_round')).toBe('round rug');
    expect(itemEnglish('fu_lamp_floor')).toBe('floor lamp');
    expect(itemEnglish(finds[0]!.id)).toBe(finds[0]!.find!.english);
    expect(furnitureModel(outfits[0]!.id)).toBeUndefined();
    expect(furnitureWord('nope')).toBeUndefined();
  });
});

describe('wallpapers and floors (Papel tapiz, Piso)', () => {
  const walls = roomStyleItems('wall');
  const floors = roomStyleItems('floor');

  it('about 14 wallpapers (rw_) and 11 floors (rf_) with known patterns and 2–3 colours', () => {
    expect(walls.length).toBeGreaterThanOrEqual(10);
    expect(floors.length).toBeGreaterThanOrEqual(8);
    expect([...walls, ...floors].map(i => i.id).sort()).toEqual(styles.map(i => i.id).sort());
    for (const w of walls) {
      expect(w.id).toMatch(/^rw_[a-z0-9_]+$/);
      expect(WALL_PATTERNS, w.id).toContain(w.style!.pattern);
    }
    for (const f of floors) {
      expect(f.id).toMatch(/^rf_[a-z0-9_]+$/);
      expect(FLOOR_PATTERNS, f.id).toContain(f.style!.pattern);
    }
    for (const s of styles) {
      expect(s.style!.colors.length, s.id).toBeGreaterThanOrEqual(2);
      expect(s.style!.colors.length, s.id).toBeLessThanOrEqual(3);
      expect(itemColors(s.id), s.id).toEqual(s.style!.colors);
      expect(itemModel(s.id), s.id).toBeUndefined();
    }
    expect(new Set(walls.map(w => w.style!.pattern)).size).toBeGreaterThanOrEqual(8);
  });

  it('sold by Castor at the room-style price, rarity 1–2, on shop tiers', () => {
    for (const s of styles) {
      expect(s.sources, s.id).toEqual(['shop']);
      expect(inBand(s.price, ROOM_STYLE_PRICE), `${s.id} ${s.price}`).toBe(true);
      expect([1, 2], s.id).toContain(s.rarity);
      expect(SHOP_TIERS, s.id).toContain(s.minLevel);
      expect(s.season, s.id).toBeUndefined();
    }
    expect(styles.filter(s => s.minLevel === 1).length).toBeGreaterThanOrEqual(CONFIG.room.styleShopSize);
  });
});

describe('garden (Mi jardín): pieces, fences and grounds', () => {
  const shape = new Map(GARDEN_MODELS.map(m => [m.id, m]));
  const fences = gardenStyleItems('fence');
  const grounds = gardenStyleItems('ground');

  it('every garden piece is outdoor furniture (ga_ ids) copying its shape from the garden kit', () => {
    expect(garden.length).toBeGreaterThanOrEqual(40);
    expect(gardenItems().map(i => i.id)).toEqual(garden.map(i => i.id));
    for (const g of garden) {
      expect(g.id, g.id).toMatch(/^ga_[a-z0-9_]+$/);
      const spec = g.furniture!;
      expect(spec.outdoor, g.id).toBe(true);
      const m = shape.get(spec.model);
      expect(m, `${g.id} shape ${spec.model}`).toBeDefined();
      expect({ kind: spec.kind, w: spec.w, d: spec.d, top: spec.top, glow: !!spec.glow, seat: !!spec.seat }, g.id)
        .toEqual({ kind: m!.kind, w: m!.w, d: m!.d, top: m!.top, glow: !!m!.glow, seat: !!m!.seat });
      expect(spec.kind, g.id).not.toBe('wallhang'); // nothing hangs outdoors
      expect(spec.colors?.length, g.id).toBe(m!.colors.length);
      for (const h of spec.colors!) expect(h, g.id).toMatch(HEX);
      expect(g.sell, g.id).toBeUndefined();
    }
    // and no indoor piece is marked outdoor
    for (const f of furniture) expect(f.furniture!.outdoor, f.id).toBeUndefined();
  });

  it('uses every garden shape at least once; two pieces never look identical', () => {
    const used = new Set(garden.map(g => g.furniture!.model));
    expect(GARDEN_MODELS.filter(m => !used.has(m.id)).map(m => m.id)).toEqual([]);
    const seen = new Map<string, string>();
    for (const g of garden) {
      const key = `${g.furniture!.model}|${g.furniture!.colors!.join(',').toUpperCase()}`;
      expect(seen.get(key), `${g.id} looks like ${seen.get(key)}`).toBeUndefined();
      seen.set(key, g.id);
    }
  });

  it('fences and grounds: known patterns (or the plain default), 2–3 colours, no model', () => {
    expect(fences.length).toBeGreaterThanOrEqual(5);
    expect(grounds.length).toBeGreaterThanOrEqual(6);
    expect([...fences, ...grounds].map(i => i.id).sort()).toEqual(gardenStyles.map(i => i.id).sort());
    for (const f of fences) {
      expect(f.id).toMatch(/^fe_[a-z0-9_]+$/);
      expect(FENCE_PATTERNS, f.id).toContain(f.style!.pattern);
    }
    for (const g of grounds) {
      expect(g.id).toMatch(/^gr_[a-z0-9_]+$/);
      expect(GROUND_PATTERNS, g.id).toContain(g.style!.pattern);
    }
    for (const x of gardenStyles) {
      expect(x.style!.colors.length, x.id).toBeGreaterThanOrEqual(2);
      expect(x.style!.colors.length, x.id).toBeLessThanOrEqual(3);
      expect(itemColors(x.id), x.id).toEqual(x.style!.colors);
      expect(itemModel(x.id), x.id).toBeUndefined();
    }
    // every pattern the shader draws is used by something (the plain default needs no item)
    const used = new Set(fences.map(f => f.style!.pattern));
    expect(FENCE_PATTERNS.filter(x => x !== FENCE_PATTERNS[0] && !used.has(x))).toEqual([]);
    const usedG = new Set(grounds.map(f => f.style!.pattern));
    expect(GROUND_PATTERNS.filter(x => x !== GROUND_PATTERNS[0] && !usedG.has(x))).toEqual([]);
  });

  it('prices inside the rarity band and a shop tier; Legendario only from boxes', () => {
    for (const g of garden) {
      if (g.rarity === 4) {
        expect(g.price, g.id).toBeUndefined();
        expect(g.minLevel, g.id).toBeUndefined();
        expect(g.sources, g.id).toEqual(['box']);
        continue;
      }
      expect(g.price !== undefined, g.id).toBe(g.sources.includes('shop'));
      expect(inBand(g.price, FURNITURE_PRICE[g.rarity as 1 | 2 | 3]), `${g.id} ${g.price}`).toBe(true);
      expect(SHOP_TIERS, g.id).toContain(g.minLevel);
    }
    for (const x of gardenStyles) {
      expect(x.sources, x.id).toEqual(['shop']);
      expect(inBand(x.price, ROOM_STYLE_PRICE), `${x.id} ${x.price}`).toBe(true);
      expect([1, 2], x.id).toContain(x.rarity);
      expect(SHOP_TIERS, x.id).toContain(x.minLevel);
      expect(x.season, x.id).toBeUndefined();
    }
  });

  it('tiers 15 and 20 are only bought, never in a box; every tier has something new for the garden', () => {
    for (const x of [...garden, ...gardenStyles].filter(i => i.minLevel !== undefined && HIGH_TIERS.includes(i.minLevel))) {
      expect(x.sources, x.id).toEqual(['shop']);
      expect(x.season, x.id).toBeUndefined();
    }
    for (const t of HIGH_TIERS) {
      expect(garden.filter(g => g.minLevel === t).length, `garden ${t}`).toBeGreaterThanOrEqual(CONFIG.garden.shopNewFirst);
    }
    // no level gap: Tito has a garden piece of every tier, and enough at level 1 to fill the shelf twice
    for (const t of SHOP_TIERS) expect(garden.some(g => g.minLevel === t), `tier ${t}`).toBe(true);
    expect(garden.filter(g => g.minLevel === 1 && !g.season).length).toBeGreaterThanOrEqual(CONFIG.garden.shopSize * 2);
    // Castor has fences and grounds from level 1 up to the tier 15
    for (const t of SHOP_TIERS.filter(t => t <= 15)) expect(gardenStyles.some(x => x.minLevel === t), `styles ${t}`).toBe(true);
    expect(gardenStyles.filter(x => x.minLevel === 1).length).toBeGreaterThanOrEqual(CONFIG.garden.styleShopSize);
    expect(gardenStyles.filter(x => x.minLevel === 15).length).toBeGreaterThanOrEqual(CONFIG.garden.styleShopNewFirst);
  });

  it('boxes hold garden pieces too, but no fence or ground', () => {
    const boxed = garden.filter(g => g.sources.includes('box'));
    expect(boxed.length / garden.length).toBeGreaterThan(0.5);
    for (const g of boxed) { expect(g.season, g.id).toBeUndefined(); expect(g.sources, g.id).not.toContain('starter'); }
    for (const x of gardenStyles) expect(x.sources, x.id).not.toContain('box');
  });

  it('the welcome garden: five pieces owned from the start, three stretches of path, also sold', () => {
    expect(C.starterGarden).toEqual(['ga_tree', 'ga_bench', 'ga_tulips', 'ga_lamp', 'ga_path_stone', 'ga_path_stone', 'ga_path_stone']);
    for (const id of new Set(C.starterGarden!)) {
      const d = itemDef(id)!;
      expect(d.furniture!.outdoor, id).toBe(true);
      expect(d.rarity, id).toBe(1);
      expect(d.sources, id).toEqual(['starter', 'shop']);
      expect(d.price, id).toBeDefined();
      expect(d.furniture!.collection, id).toBeUndefined();
    }
  });

  it('the welcome garden stands piece by piece (canPlace) at every garden size', () => {
    for (const size of CONFIG.garden.sizes) {
      const room: RoomState = { size, wall: null, floor: null, placed: [], outdoor: true };
      expect(C.starterGardenSpots!.map(p => p.item).sort()).toEqual([...C.starterGarden!].sort());
      C.starterGardenSpots!.forEach((p, i) => {
        expect(canPlace(room, C.items, p), `${p.item} in ${size}`).toEqual({ ok: true });
        room.placed.push({ uid: `s${i}`, ...p });
      });
      expect(normalizeRoom(room, C.items).removed).toEqual([]);
    }
  });

  it('two garden sets of 5 pieces, tagged, outdoor, no piece in two sets', () => {
    expect(gardenCollections.map(c => c.name)).toEqual(['Jardín de Cuento', 'Patio de Juegos']);
    const all = [...furnitureCollections, ...gardenCollections].flatMap(c => c.pieces);
    expect(new Set(all).size).toBe(all.length);
    for (const c of gardenCollections) {
      expect(c.pieces.length, c.id).toBeGreaterThanOrEqual(5);
      expect(c.pieces.length, c.id).toBeLessThanOrEqual(6);
      const defs = c.pieces.map(id => itemDef(id)!);
      for (const d of defs) {
        expect(d.kind, d.id).toBe('furniture');
        expect(d.furniture!.outdoor, d.id).toBe(true);
        expect(d.furniture!.collection, d.id).toBe(c.id);
      }
      const sum = defs.reduce((n, d) => n + d.rarity, 0);
      expect(c.bonus, c.id).toEqual({ pearls: 20 + 10 * sum, xp: 25 });
      for (const d of defs) expect(d.sources.includes('box') || d.price !== undefined, d.id).toBe(true);
    }
  });
});

describe('furniture sets (Colecciones)', () => {
  it('eight sets of 5–6 existing furniture pieces and the captain\'s ten treasures, tagged, no piece in two sets', () => {
    expect(furnitureCollections.map(c => c.name)).toEqual([
      'Cuarto de Nubes', 'Cuarto Marino', 'Cuarto del Bosque', 'Cuarto Estelar', 'Cuarto de Juegos', 'Tesoros del Capitán', 'Cuarto de Posada',
      'Cuarto de Castillo', 'Cuarto de Dinosaurios',
    ]);
    const all = furnitureCollections.flatMap(c => c.pieces);
    expect(new Set(all).size).toBe(all.length);
    for (const c of furnitureCollections) {
      if (c.id === 'col_room_capitan') expect(c.pieces).toEqual(CONFIG.maps.treasures);
      else { expect(c.pieces.length, c.id).toBeGreaterThanOrEqual(5); expect(c.pieces.length, c.id).toBeLessThanOrEqual(6); }
      const defs = c.pieces.map(id => itemDef(id)!);
      for (const d of defs) {
        expect(d?.kind, `${c.id} ${d?.id}`).toBe('furniture');
        expect(d.furniture!.collection, d.id).toBe(c.id);
      }
      expect(new Set(defs.map(d => d.furniture!.kind)).size, `${c.id} mixes kinds`).toBeGreaterThanOrEqual(2);
      const sum = defs.reduce((n, d) => n + d.rarity, 0);
      expect(c.bonus, c.id).toEqual({ pearls: 20 + 10 * sum, xp: 25 });
    }
  });

  it('every set can be completed: from boxes or Tito, the treasures by finding them, the posada set in the fiesta season', () => {
    for (const c of furnitureCollections) {
      for (const id of c.pieces) {
        const d = itemDef(id)!;
        expect(d.sources.includes('box') || d.price !== undefined || (CONFIG.maps.treasures as readonly string[]).includes(id), `${c.id} ${id}`).toBe(true);
      }
    }
    const posada = furnitureCollections.find(c => c.name === 'Cuarto de Posada')!;
    for (const id of posada.pieces) expect(itemDef(id)!.season, id).toEqual(FIESTA);
  });

  it('the set pieces of the design', () => {
    const models = (name: string) => furnitureCollections.find(c => c.name === name)!.pieces.map(id => itemDef(id)!.furniture!.model).sort();
    expect(models('Cuarto de Nubes')).toEqual(['fu_armchair', 'fu_bed_cloud', 'fu_lamp_moon', 'fu_mobile', 'fu_rug_cloud']);
    expect(models('Cuarto Marino')).toEqual(['fu_bed_shell', 'fu_fishbowl', 'fu_hammock', 'fu_poster_boat', 'fu_rug_wave', 'fu_treasure_chest']);
    expect(models('Cuarto del Bosque')).toEqual(['fu_lamp_mushroom', 'fu_log_table', 'fu_mushroom_stool', 'fu_plant_big', 'fu_rug_leaf', 'fu_tree_pot']);
    expect(models('Cuarto Estelar')).toEqual(['fu_lamp_star', 'fu_poster_star', 'fu_rug_star', 'fu_star_jar', 'fu_telescope', 'fu_wall_stars']);
    expect(models('Cuarto de Juegos')).toEqual(['fu_blocks', 'fu_rocking_horse', 'fu_teddy', 'fu_tent', 'fu_toy_chest', 'fu_train']);
    expect(models('Cuarto de Posada')).toEqual(['fu_fiesta_tree', 'fu_gifts', 'fu_lantern_paper', 'fu_nochebuena', 'fu_pinata', 'fu_wreath']);
    expect(models('Cuarto de Castillo')).toEqual(['fu_bed_castle', 'fu_candelabra', 'fu_dragon_plush', 'fu_mirror_magic', 'fu_shield', 'fu_throne']);
    expect(models('Cuarto de Dinosaurios')).toEqual(['fu_bed_egg', 'fu_chair_print', 'fu_fossil', 'fu_lamp_volcano', 'fu_plant_giant', 'fu_table_roots']);
  });
});

describe('the whole catalog', () => {
  it('ids and names are unique across every kind of item', () => {
    const names = C.itemList.map(i => i.name.trim().toLowerCase());
    const dup = names.filter((n, i) => names.indexOf(n) !== i);
    expect(dup).toEqual([]);
    const ids = C.itemList.map(i => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('npcs', () => {
  it('the eight friends of the design live on shimu with their species and services', () => {
    for (const id of SHIMU_FRIENDS) {
      const n = C.npcs[id];
      expect(n, id).toBeDefined();
      expect(n!.island).toBe('shimu');
      expect(n!.avatar.species).toBe(FRIEND_SPECIES[id]);
    }
    expect(C.npcs.tito!.service).toBe('shop');
    expect(C.npcs.brisa!.service).toBe('balloon');
    expect(C.npcs.mimi!.service).toBe('mail');
    expect(C.npcs.coco!.service).toBe('cafe');
  });

  it('one more friend on coral and one on bosque, both of player species', () => {
    for (const isl of ['coral', 'bosque']) {
      const here = C.npcList.filter(n => n.island === isl);
      expect(here.length, isl).toBeGreaterThanOrEqual(1);
      for (const n of here) expect((SPECIES as readonly string[]).includes(n.avatar.species), n.id).toBe(true);
    }
  });

  it('npcs are consistent: ids, islands, species, loved items, outfit', () => {
    expect(Object.keys(C.npcs).sort()).toEqual(C.npcList.map(n => n.id).sort());
    for (const n of C.npcList) {
      expect(islandIds.has(n.island), n.id).toBe(true);
      expect([...SPECIES, ...NPC_SPECIES], n.id).toContain(n.avatar.species);
      expect(n.voice.length, n.id).toBeGreaterThan(10);
      expect(n.loves.length, n.id).toBeGreaterThanOrEqual(2);
      for (const id of n.loves) expect(['gift', 'find'], `${n.id} loves ${id}`).toContain(itemDef(id)?.kind);
      for (const [slot, id] of Object.entries(n.outfit ?? {})) expect(itemDef(id!)?.outfit?.slot, `${n.id} ${id}`).toBe(slot);
    }
  });

  it('every friend has complete dialogue with short bubbles', () => {
    expect(Object.keys(C.dialogue).sort()).toEqual([...npcIds].sort());
    for (const n of C.npcList) {
      const d = C.dialogue[n.id]!;
      expect(d.first.length, n.id).toBeGreaterThanOrEqual(2);
      expect(d.first.length, n.id).toBeLessThanOrEqual(4);
      expect(d.daily.length, n.id).toBeGreaterThanOrEqual(10);
      for (const set of d.daily) expect(set.length, n.id).toBeGreaterThanOrEqual(1);
      for (const set of d.daily) expect(set.length, n.id).toBeLessThanOrEqual(3);
      expect(Object.keys(d.levels).map(Number).sort(), n.id).toEqual([1, 2, 3, 4, 5]);
      for (const lv of [1, 2, 3, 4, 5]) expect(d.levels[lv]!.length, `${n.id} L${lv}`).toBeGreaterThan(0);
      expect(d.giftLoved.length, n.id).toBeGreaterThanOrEqual(3);
      expect(d.giftLiked.length, n.id).toBeGreaterThanOrEqual(3);
      expect(d.thanks.length, n.id).toBeGreaterThanOrEqual(3);
      expect(d.cheerTodo.length, n.id).toBeGreaterThanOrEqual(4);
      expect(d.cheerDone.length, n.id).toBeGreaterThanOrEqual(4);
      expect(d.fiesta?.length ?? 0, n.id).toBeGreaterThanOrEqual(5);
    }
  });

  it('every bubble is non-empty, at most 90 characters, and never mentions study yet', () => {
    for (const [id, d] of Object.entries(C.dialogue)) {
      const bubbles = [
        ...d.first, ...d.daily.flat(), ...Object.values(d.levels).flat(), ...d.giftLoved, ...d.giftLiked,
        ...d.thanks, ...d.cheerTodo, ...d.cheerDone, ...(d.fiesta ?? []).flat(),
      ];
      for (const b of bubbles) {
        expect(b.trim().length, `${id}: ${b}`).toBeGreaterThan(0);
        expect([...b].length, `${id}: ${b}`).toBeLessThanOrEqual(90);
        expect(/(?<![a-zñáéíóú])(lecci[oó]n|sesi[oó]n|estudi|examen)/i.test(b), `${id}: ${b}`).toBe(false);
      }
    }
  });

  it('Estela never says a bubble another friend says (her voice is her own)', () => {
    const all = (d: NonNullable<typeof C.dialogue[string]>) => [
      ...d.first, ...d.daily.flat(), ...Object.values(d.levels).flat(), ...d.giftLoved, ...d.giftLiked,
      ...d.thanks, ...d.cheerTodo, ...d.cheerDone, ...(d.fiesta ?? []).flat(),
    ];
    const others = new Set(Object.entries(C.dialogue).filter(([id]) => id !== 'estela').flatMap(([, d]) => all(d)));
    const mine = all(C.dialogue.estela!);
    expect(mine.filter(b => others.has(b))).toEqual([]);
    expect(mine.filter((b, i) => mine.indexOf(b) !== i)).toEqual([]);
  });

  it('Estela (Cumbre Estelar) has the richest set: 14+ daily chats, 8+ fiesta chats', () => {
    const d = C.dialogue.estela!;
    const most = (f: (x: typeof d) => number) => Math.max(...Object.entries(C.dialogue).filter(([id]) => id !== 'estela').map(([, x]) => f(x)));
    expect(d.daily.length).toBeGreaterThanOrEqual(Math.max(14, most(x => x.daily.length)));
    expect(d.fiesta!.length).toBeGreaterThanOrEqual(Math.max(8, most(x => x.fiesta?.length ?? 0)));
    for (const k of ['giftLoved', 'giftLiked', 'thanks', 'cheerTodo', 'cheerDone'] as const) {
      expect(d[k].length, k).toBeGreaterThanOrEqual(most(x => x[k].length));
    }
    // two of her loves come from her own island, one is a treat
    const loves = C.npcs.estela!.loves.map(id => itemDef(id)!);
    expect(loves.filter(i => i.find?.islands.includes('cumbre')).length).toBeGreaterThanOrEqual(2);
    expect(loves.some(i => i.kind === 'gift')).toBe(true);
  });

  it('Miss Robin speaks some English in her daily chats', () => {
    const daily = C.dialogue.robin!.daily.flat().join(' ');
    for (const w of ['Hello', 'Good morning', 'Thank you']) expect(daily.includes(w) || C.dialogue.robin!.first.join(' ').includes(w), w).toBe(true);
  });
});

describe('islands', () => {
  it('match the design: ids, star prices, soon flags', () => {
    expect(C.islands.map(i => i.id)).toEqual(Object.keys(ISLAND_STARS));
    for (const i of C.islands) {
      expect(i.stars, i.id).toBe(ISLAND_STARS[i.id]);
      expect(!!i.soon, i.id).toBe(SOON.includes(i.id));
      expect(i.name.length, i.id).toBeGreaterThan(0);
      expect(i.tagline.length, i.id).toBeGreaterThan(0);
      expect(validSeason(i.season), i.id).toBe(true);
    }
  });
});

describe('island quest templates', () => {
  const Q = C.questTemplates;

  it('at least 34 with unique ids, short Spanish titles and known icons', () => {
    expect(Q.length).toBeGreaterThanOrEqual(34);
    expect(new Set(Q.map(q => q.id)).size).toBe(Q.length);
    for (const q of Q) {
      expect([...q.title].length, q.title).toBeLessThanOrEqual(34);
      if (q.subtitle) expect([...q.subtitle].length, q.id).toBeLessThanOrEqual(60);
      expect(ICONS.has(q.icon), `${q.id} icon ${q.icon}`).toBe(true);
      expect(validSeason(q.season), q.id).toBe(true);
      if (q.minLevel !== undefined) expect(q.minLevel, q.id).toBeGreaterThanOrEqual(1);
    }
  });

  it('cover every goal type, mostly on shimu, some on coral and bosque, some seasonal', () => {
    const types = new Set(Q.map(q => q.goal.type));
    for (const t of ['collect', 'deliver', 'talk', 'water', 'shake', 'visit', 'emote', 'wear']) expect(types.has(t as never), t).toBe(true);
    const by = (isl: string) => Q.filter(q => q.island === isl).length;
    expect(by('shimu')).toBeGreaterThan(Q.length / 2);
    expect(by('coral')).toBeGreaterThanOrEqual(3);
    expect(by('bosque')).toBeGreaterThanOrEqual(3);
    expect(Q.filter(q => q.season).length).toBeGreaterThanOrEqual(3);
  });

  it('enough non-seasonal templates on shimu alone so a new profile never repeats yesterday', () => {
    const base = Q.filter(q => q.island === 'shimu' && !q.season && !q.minLevel);
    expect(base.length).toBeGreaterThanOrEqual(6);
  });

  it('reference existing islands, npcs, items, find tags and spots', () => {
    for (const q of Q) {
      expect(openIslands.has(q.island), `${q.id} island`).toBe(true);
      if (q.npc) {
        expect(npcIds.has(q.npc), `${q.id} npc`).toBe(true);
      }
      const g = q.goal;
      switch (g.type) {
        case 'collect': {
          expect(g.count, q.id).toBeGreaterThan(0);
          const here = finds.filter(f => f.find!.tag === g.tag && f.find!.islands.includes(q.island));
          expect(here.length, `${q.id}: ${g.tag} on ${q.island}`).toBeGreaterThan(0);
          break;
        }
        case 'deliver': {
          const item = itemDef(g.item);
          expect(item, `${q.id} item`).toBeDefined();
          expect(npcIds.has(g.npc), `${q.id} npc`).toBe(true);
          expect(C.npcs[g.npc]!.island === q.island || q.island === 'shimu', `${q.id} npc lives elsewhere`).toBe(true);
          // The item can be found on an unlocked island or bought at the Tiendita.
          const obtainable = C.tiendita.includes(g.item) || (item!.find?.islands ?? []).some(i => openIslands.has(i));
          expect(obtainable, `${q.id} item obtainable`).toBe(true);
          if (q.npc) expect(q.npc, q.id).toBe(g.npc);
          break;
        }
        case 'talk':
          expect(g.npcs.length, q.id).toBeGreaterThan(0);
          for (const n of g.npcs) {
            expect(npcIds.has(n), `${q.id} ${n}`).toBe(true);
            expect(C.npcs[n]!.island, `${q.id} ${n}`).toBe(q.island);
          }
          break;
        case 'emote':
          expect(npcIds.has(g.npc), q.id).toBe(true);
          expect(C.npcs[g.npc]!.island, q.id).toBe(q.island);
          if (q.npc) expect(q.npc, q.id).toBe(g.npc);
          break;
        case 'visit': {
          const spots: Partial<Record<string, readonly string[]>> = { shimu: SHIMU_SPOTS, cumbre: CUMBRE_SPOTS, numeros: LAGUNA_SPOTS, coral: CORAL_SPOTS };
          expect(spots[q.island], `${q.id}: no visit spots listed for ${q.island}`).toBeDefined();
          expect(spots[q.island], q.id).toContain(g.spot);
          break;
        }
        case 'water':
          expect(g.count, q.id).toBeGreaterThan(0);
          expect(g.count, q.id).toBeLessThanOrEqual(6); // six plots
          expect(q.island, q.id).toBe('shimu');
          break;
        case 'shake':
          expect(g.count, q.id).toBeGreaterThan(0);
          expect(g.count, q.id).toBeLessThanOrEqual(5); // five orchard trees
          break;
        case 'wear':
          if (g.slot) expect(OUTFIT_SLOTS, q.id).toContain(g.slot);
          break;
      }
    }
  });

  it('Cumbre Estelar: eleven Aventuras on its own spots; its spot ids never clash with Isla Shimu\'s', () => {
    const cu = Q.filter(q => q.island === 'cumbre');
    expect(cu).toHaveLength(11);
    for (const q of cu) expect(q.id.startsWith('q_cumbre_'), q.id).toBe(true);
    for (const q of cu) expect([...q.title].length, q.id).toBeLessThanOrEqual(28);
    // visit events carry no island: a spot id must belong to one island only
    expect(CUMBRE_SPOTS.filter(s => (SHIMU_SPOTS as readonly string[]).includes(s))).toEqual([]);
  });

  it('Cumbre Estelar finds: snow and sky things, no shells or fish, one legendary', () => {
    const cu = finds.filter(f => f.find!.islands.includes('cumbre'));
    expect(cu.length).toBeGreaterThanOrEqual(10);
    expect(cu.filter(f => f.find!.tag === 'concha' || f.find!.tag === 'pez')).toEqual([]);
    for (const tag of ['flor', 'fruta', 'bicho', 'tesoro']) expect(cu.filter(f => f.find!.tag === tag).length, tag).toBeGreaterThanOrEqual(2);
    expect(cu.filter(f => f.rarity === 4).map(f => f.id)).toEqual(['f_star_fragment']);
  });

  it('Laguna Cristal: fourteen Aventuras on its own spots; eleven finds of every kind with one legendary, six fish', () => {
    const la = Q.filter(q => q.island === 'numeros');
    expect(la).toHaveLength(14);
    for (const q of la) { expect(q.id.startsWith('q_laguna_'), q.id).toBe(true); expect([...q.title].length, q.id).toBeLessThanOrEqual(28); }
    expect(LAGUNA_SPOTS.filter(s => ([...SHIMU_SPOTS, ...CUMBRE_SPOTS] as string[]).includes(s))).toEqual([]);
    const mine = finds.filter(f => f.find!.islands.length === 1 && f.find!.islands[0] === 'numeros');
    expect(mine.filter(f => f.find!.tag === 'pez')).toHaveLength(6);
    for (const tag of ['flor', 'fruta', 'bicho', 'tesoro']) expect(mine.filter(f => f.find!.tag === tag).length, tag).toBeGreaterThanOrEqual(2);
    expect(mine.filter(f => f.find!.tag !== 'pez' && f.rarity === 4).map(f => f.id)).toEqual(['f_moon_drop']);
  });

  it('seasonal deliveries ask for items that are on sale in that same season', () => {
    for (const q of Q.filter(q => q.goal.type === 'deliver')) {
      const g = q.goal as { item: string };
      const item = itemDef(g.item)!;
      if (item.season) expect(q.season, `${q.id} needs a season for ${item.id}`).toEqual(item.season);
    }
  });
});

describe('parent defaults', () => {
  it('"Vacaciones" comes first and matches the design', () => {
    const v = C.routines[0]!;
    expect(v.name).toBe('Vacaciones');
    expect(v.tasks.map(t => [t.title, t.effort, t.timeOfDay])).toEqual([
      ['Tender la cama', 1, 'manana'],
      ['Lavarme los dientes en la mañana', 1, 'manana'],
      ['Leer 20 minutos', 2, 'tarde'],
      ['Recoger mi cuarto', 2, 'tarde'],
      ['Ayudar a poner la mesa', 1, 'tarde'],
      ['Lavarme los dientes en la noche', 1, 'noche'],
    ]);
    for (const t of v.tasks) expect(t.schedule).toEqual({ kind: 'daily' });
  });

  it('at least five routines and 36 suggestions covering every category, with valid fields', () => {
    expect(C.routines.length).toBeGreaterThanOrEqual(5);
    expect(new Set(C.routines.map(r => r.id)).size).toBe(C.routines.length);
    expect(C.taskSuggestions.length).toBeGreaterThanOrEqual(36);
    const cats = new Set(C.taskSuggestions.map(t => t.category));
    for (const c of ['hogar', 'estudio', 'lectura', 'cuerpo', 'familia', 'creatividad', 'habito', 'otro']) {
      expect(cats.has(c as never), c).toBe(true);
    }
    for (const t of [...C.routines.flatMap(r => r.tasks), ...C.taskSuggestions]) {
      expect([1, 2, 3], t.title).toContain(t.effort);
      expect(ICONS.has(t.icon), `${t.title} icon ${t.icon}`).toBe(true);
      expect(t.title.length, t.title).toBeLessThanOrEqual(40);
      if (t.schedule.kind === 'weekly') {
        expect(t.schedule.weekdays.length, t.title).toBeGreaterThan(0);
        for (const d of t.schedule.weekdays) expect(d >= 0 && d <= 6, t.title).toBe(true);
      }
    }
  });

  it('suggested Premios match the design', () => {
    expect(C.coupons.map(c => [c.title, c.price, c.weeklyLimit])).toEqual([
      ['30 minutos de videojuego', 200, 2],
      ['Elegir la película', 150, 2],
      ['Postre especial', 120, 2],
      ['Dormir 30 minutos más tarde', 180, 2],
      ['Salida al parque', 250, 2],
      ['Elegir la cena', 200, 2],
    ]);
    for (const c of C.coupons) expect(ICONS.has(c.icon), c.title).toBe(true);
  });
});

describe('helpers', () => {
  it('look things up', () => {
    expect(rarityName(1)).toBe('Común');
    expect(rarityName(4)).toBe('Legendario');
    const piece = C.collections[0]!.pieces[0]!;
    expect(collectionOfItem(piece)?.id).toBe(C.collections[0]!.id);
    expect(collectionOfItem(C.starterOutfit[0]!)).toBeUndefined();
    expect(itemDef('nope')).toBeUndefined();
    const anyOutfit: ItemDef = outfits[0]!;
    expect(itemModel(anyOutfit.id)).toBe(anyOutfit.outfit!.model);
    expect(itemColors(anyOutfit.id)).toEqual(anyOutfit.outfit!.colors);
  });
});
