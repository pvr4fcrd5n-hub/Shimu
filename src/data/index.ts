/**
 * The game's static catalogs, assembled into `CATALOGS: Catalogs` (src/data/schema.ts), plus small
 * lookup helpers for the UI, engine and app. Core logic never imports this file: it receives the
 * catalogs as `ctx.data`.
 */
import type {
  CollectionDef, Hex, IslandId, IslandMeta, ItemDef, ItemId, NpcDef, NpcId, OutfitSlot, Rarity,
} from '../core/types';
import type { Catalogs, IslandQuestTemplate, NpcDialogue } from './schema';
import { OUTFITS, STARTER, TEAM, FIESTA, REYES_CROWN, FRIEND_PIECES } from './items/outfits';
import { FINDS, FIND_COLORS, TREE_TREASURES } from './items/finds';
import { MISC, MISC_COLORS, CANDY, STICKERS, TIENDITA } from './items/misc';
import { COLLECTIONS } from './collections';
import { NPC_LIST, NPCS } from './npcs';
import { DIALOGUE } from './dialogue';
import { ISLANDS } from './islandMeta';
import { QUEST_TEMPLATES } from './questTemplates';
import { ROUTINES, TASK_SUGGESTIONS } from './routines';
import { COUPONS } from './coupons';

const ITEM_LIST: ItemDef[] = [...OUTFITS, ...FINDS, ...MISC];

const ITEMS: Record<ItemId, ItemDef> = {};
for (const item of ITEM_LIST) {
  if (ITEMS[item.id]) throw new Error(`duplicate item id ${item.id}`);
  ITEMS[item.id] = item;
}

export const CATALOGS: Catalogs = {
  items: ITEMS,
  itemList: ITEM_LIST,
  collections: COLLECTIONS,
  npcs: NPCS,
  npcList: NPC_LIST,
  islands: ISLANDS,
  questTemplates: QUEST_TEMPLATES,
  dialogue: DIALOGUE,
  friendGifts: Object.fromEntries(
    Object.entries(FRIEND_PIECES).map(([npc, p]) => [npc, { piece1: p.piece1.id, piece2: p.piece2.id }]),
  ),
  teamPieces: TEAM.map(p => p.id),
  fiestaPieces: FIESTA.map(p => p.id),
  reyesCrown: REYES_CROWN.id,
  starterOutfit: STARTER.map(p => p.id),
  tiendita: TIENDITA,
  treeTreasures: TREE_TREASURES,
  candy: CANDY.id,
  stickers: Object.fromEntries(Object.entries(STICKERS).map(([key, item]) => [key, item.id])),
  routines: ROUTINES,
  taskSuggestions: TASK_SUGGESTIONS,
  coupons: COUPONS,
};

/**
 * Colours of non-outfit items whose model has colour slots (finds, treats, seeds, stickers), in the
 * order of the model's slots. Outfit colours live in `ItemDef.outfit.colors`.
 * (Kept here until ItemDef gains a generic `colors` field.)
 */
export const ITEM_COLORS: Record<ItemId, Hex[]> = { ...FIND_COLORS, ...MISC_COLORS };

// ───────────────────────── lookups ─────────────────────────

export const itemDef = (id: ItemId): ItemDef | undefined => ITEMS[id];

/** The 3D model id that shows an item (outfit, find, seed bag, treat, sticker). */
export function itemModel(id: ItemId): string | undefined {
  const it = ITEMS[id];
  if (!it) return undefined;
  return it.outfit?.model ?? it.find?.model ?? it.model;
}

/** Colours to pass to the item's model factory (empty = the model's fixed colours). */
export function itemColors(id: ItemId): Hex[] {
  const it = ITEMS[id];
  return it?.outfit?.colors ?? ITEM_COLORS[id] ?? [];
}

export const npcDef = (id: NpcId): NpcDef | undefined => NPCS[id];

export const npcDialogue = (id: NpcId): NpcDialogue | undefined => DIALOGUE[id];

const COLLECTION_OF = new Map<ItemId, CollectionDef>();
for (const c of COLLECTIONS) for (const p of c.pieces) COLLECTION_OF.set(p, c);

export const collectionOfItem = (id: ItemId): CollectionDef | undefined => COLLECTION_OF.get(id);

export const collectionDef = (id: string): CollectionDef | undefined => COLLECTIONS.find(c => c.id === id);

export const islandMeta = (id: IslandId): IslandMeta | undefined => ISLANDS.find(i => i.id === id);

export const questTemplate = (id: string): IslandQuestTemplate | undefined => QUEST_TEMPLATES.find(q => q.id === id);

const RARITY_NAMES: Record<Rarity, string> = { 1: 'Común', 2: 'Especial', 3: 'Raro', 4: 'Legendario' };
/** Badge colours per rarity (palette: mint, sky, lilac, lemon). */
const RARITY_COLORS: Record<Rarity, Hex> = { 1: '#B6ECC4', 2: '#A8DDF5', 3: '#C9B4F4', 4: '#FFE27A' };

export const rarityName = (r: Rarity): string => RARITY_NAMES[r];
export const rarityColor = (r: Rarity): Hex => RARITY_COLORS[r];

const SLOT_NAMES: Record<OutfitSlot, string> = {
  head: 'Cabeza', face: 'Cara', neck: 'Cuello', body: 'Cuerpo', back: 'Espalda', hand: 'Mano', feet: 'Pies',
};
export const slotName = (s: OutfitSlot): string => SLOT_NAMES[s];

const TAG_NAMES: Record<string, string> = {
  concha: 'Conchas', bicho: 'Bichos', pez: 'Peces', fruta: 'Frutas', flor: 'Flores', tesoro: 'Tesoros',
};
/** Álbum section name for a find tag. */
export const findTagName = (tag: string): string => TAG_NAMES[tag] ?? tag;

/** Outfit pieces the boxes can give (source 'box'). Seasonal filtering is the caller's job. */
export const boxPool = (): ItemDef[] => ITEM_LIST.filter(i => i.kind === 'outfit' && i.sources.includes('box'));

/** Outfit pieces the boutique can show (source 'shop', priced). */
export const shopPool = (): ItemDef[] =>
  ITEM_LIST.filter(i => i.kind === 'outfit' && i.sources.includes('shop') && i.price !== undefined);

export const outfitsBySlot = (slot: OutfitSlot): ItemDef[] =>
  ITEM_LIST.filter(i => i.kind === 'outfit' && i.outfit?.slot === slot);

export const findsOn = (island: IslandId): ItemDef[] => FINDS.filter(f => f.find!.islands.includes(island));
