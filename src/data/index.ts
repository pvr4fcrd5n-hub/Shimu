/**
 * The game's static catalogs, assembled into `CATALOGS: Catalogs` (src/data/schema.ts), plus small
 * lookup helpers for the UI, engine and app. Core logic never imports this file: it receives the
 * catalogs as `ctx.data`.
 */
import type {
  CollectionDef, Hex, IslandId, IslandMeta, ItemDef, ItemId, NpcDef, NpcId, OutfitSlot, Rarity,
} from '../core/types';
import type { Catalogs, IslandQuestTemplate, NpcDialogue } from './schema';
import { OUTFITS, STARTER, TEAM, FIESTA, REYES_CROWN, FRIEND_PIECES, LEVEL_GIFTS } from './items/outfits';
import { WARDROBE } from './items/wardrobe';
import { RIDES, WON_RIDES } from './items/rides';
import { FINDS, FIND_COLORS, TREE_TREASURES } from './items/finds';
import { MISC, MISC_COLORS, CANDY, STICKERS, TIENDITA } from './items/misc';
import { FURNITURE as FURNITURE_BASE, ROOM_STYLES as ROOM_STYLES_BASE, STARTER_FURNITURE, STARTER_ROOM } from './items/furniture';
import { ROOM_FURNITURE, ROOM_LOOKS } from './items/rooms';
import { GARDEN_PIECES, GARDEN_STYLES, STARTER_GARDEN, STARTER_GARDEN_SPOTS } from './items/garden';
import { ALL_FURNITURE_MODELS, MISC_MODELS, type FurnitureModel } from './modelKit';
import { COLLECTIONS } from './collections';
import { NPC_LIST, NPCS } from './npcs';
import { DIALOGUE } from './dialogue';
import { ISLANDS } from './islandMeta';
import { QUEST_TEMPLATES } from './questTemplates';
import { ROUTINES, TASK_SUGGESTIONS } from './routines';
import { COUPONS } from './coupons';
import { CONSTELLATIONS, CONSTELLATION_ITEMS } from './constellations';
import { FISHING } from './fishing';
import { POTIONS, POTION_CATALOG } from './potions';
import { SHELVES, STORIES } from './stories';
import { DYES } from './dyes';
// (the one rule module the catalogs read: what a drawing id, a painted piece, looks like)
import { dyedColors, splitId } from '../core/dye';
import { SECRET_CATALOG } from './secrets';
import { CAMPAIGN } from './campaign/chapters';
import { GIFTS, clothesEnglish } from './gifts';
import { CHATS } from './chats';
import { GRAPES } from './grapes';
import { ROSCA_DOLLS } from './rosca';
import { PHOTO_FRAMES } from './photo';

const FURNITURE: ItemDef[] = [...FURNITURE_BASE, ...ROOM_FURNITURE], ROOM_STYLES: ItemDef[] = [...ROOM_STYLES_BASE, ...ROOM_LOOKS];
const ITEM_LIST: ItemDef[] = [...OUTFITS, ...WARDROBE, ...RIDES, ...WON_RIDES, ...FINDS, ...CONSTELLATION_ITEMS, ...MISC, ...FURNITURE, ...ROOM_STYLES, ...GARDEN_PIECES, ...GARDEN_STYLES, ...POTIONS];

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
  levelGifts: LEVEL_GIFTS.map(p => p.id),
  starterOutfit: STARTER.map(p => p.id),
  starterFurniture: [...STARTER_FURNITURE],
  starterRoom: STARTER_ROOM.map(p => ({ ...p })),
  starterGarden: [...STARTER_GARDEN],
  starterGardenSpots: STARTER_GARDEN_SPOTS.map(p => ({ ...p })),
  tiendita: TIENDITA,
  treeTreasures: TREE_TREASURES,
  candy: CANDY.id,
  stickers: Object.fromEntries(Object.entries(STICKERS).map(([key, item]) => [key, item.id])),
  routines: ROUTINES,
  taskSuggestions: TASK_SUGGESTIONS,
  coupons: COUPONS,
  constellations: CONSTELLATIONS,
  potions: POTION_CATALOG,
  library: { stories: STORIES, shelves: SHELVES },
  fishing: FISHING,
  dyes: DYES,
  secrets: SECRET_CATALOG,
  campaign: CAMPAIGN,
  gifts: GIFTS,
  grapes: GRAPES,
  rosca: { crown: REYES_CROWN.id, dolls: ROSCA_DOLLS.map(d => d.item), slice: 't_rosca', tamal: 't_tamal' },
  chats: CHATS,
  photoFrames: PHOTO_FRAMES,
};

/**
 * Colours of non-outfit items whose model has colour slots (finds, treats, seeds, stickers), in the
 * order of the model's slots. Outfit colours live in `ItemDef.outfit.colors`.
 * (Kept here until ItemDef gains a generic `colors` field.)
 */
export const ITEM_COLORS: Record<ItemId, Hex[]> = { ...FIND_COLORS, ...MISC_COLORS };

// ───────────────────────── lookups ─────────────────────────

/** An item, also by the drawing id of a painted piece (core/dye.ts). */
export const itemDef = (id: ItemId): ItemDef | undefined => ITEMS[id] ?? ITEMS[splitId(id).item];

/**
 * The 3D model id that shows an item (outfit, find, furniture shape, seed bag, treat, sticker).
 * Wallpapers and floors have no model: they are drawn from `style` (see `itemColors`).
 */
export function itemModel(id: ItemId): string | undefined {
  const it = itemDef(id);
  if (!it) return undefined;
  return it.outfit?.model ?? it.find?.model ?? it.furniture?.model ?? it.model;
}

/**
 * Colours to pass to the item's model factory (empty = the model's fixed colours). Furniture gives
 * `furniture.colors` (one per colour slot of its shape); wallpapers and floors give `style.colors`.
 * A drawing id (a painted piece of clothing) gives its paint.
 */
export function itemColors(id: ItemId): Hex[] {
  const { item, packed } = splitId(id);
  const it = ITEMS[item];
  if (packed && it?.outfit?.colors) return dyedColors(it.outfit.colors, packed, DYES);
  return it?.outfit?.colors ?? it?.furniture?.colors ?? it?.style?.colors ?? it?.potion?.colors ?? ITEM_COLORS[id] ?? [];
}

const FURNITURE_MODEL = new Map<string, FurnitureModel>(ALL_FURNITURE_MODELS.map(m => [m.id, m]));

/** The furniture shape (model kit entry: kind, footprint, height, colour slots, words) of a furniture item. */
export function furnitureModel(id: ItemId): FurnitureModel | undefined {
  const model = ITEMS[id]?.furniture?.model;
  return model ? FURNITURE_MODEL.get(model) : undefined;
}

/** The English word shown when a furniture piece is tapped ("bed", "round rug"). */
export const furnitureWord = (id: ItemId): string | undefined => furnitureModel(id)?.en;

const MISC_WORDS = new Map<string, string>(MISC_MODELS.map(m => [m.id, m.en]));

/** The English word of any item that has one: a find, a furniture piece, clothes of the shops, a treat or a sticker. */
export function itemEnglish(id: ItemId): string | undefined {
  const it = ITEMS[id];
  if (!it) return undefined;
  if (it.find?.english) return it.find.english;
  if (it.furniture) return furnitureWord(id);
  if (it.outfit) return clothesEnglish(id, it.outfit.model);
  return it.model ? MISC_WORDS.get(it.model) : undefined;
}

/** Every furniture item for the inside of the house, in catalog order. (`gardenItems` has the pieces for outside.) */
export const furnitureItems = (): ItemDef[] => FURNITURE.slice();

/** Every piece that stands in the garden (kind 'furniture', `furniture.outdoor`), in catalog order. */
export const gardenItems = (): ItemDef[] => GARDEN_PIECES.slice();

/** Fences (kind 'fence') or garden grounds (kind 'ground'). */
export const gardenStyleItems = (kind: 'fence' | 'ground'): ItemDef[] => GARDEN_STYLES.filter(i => i.kind === kind);

/** Wallpapers (kind 'wall') or floors (kind 'floor'). */
export const roomStyleItems = (kind: 'wall' | 'floor'): ItemDef[] => ROOM_STYLES.filter(i => i.kind === kind);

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
  head: 'Cabeza', face: 'Cara', neck: 'Cuello', body: 'Cuerpo', back: 'Espalda', hand: 'Mano', feet: 'Pies', ride: 'Paseo',
};
export const slotName = (s: OutfitSlot): string => SLOT_NAMES[s];

const TAG_NAMES: Record<string, string> = {
  concha: 'Conchas', bicho: 'Bichos', pez: 'Pesca', fruta: 'Frutas', flor: 'Flores', tesoro: 'Tesoros',
  constelacion: 'Constelaciones',
};
/** Álbum section name for a find tag. */
export const findTagName = (tag: string): string => TAG_NAMES[tag] ?? tag;

/** Outfit pieces the boxes can give (source 'box'). Seasonal filtering is the caller's job. */
export const boxPool = (): ItemDef[] => ITEM_LIST.filter(i => i.kind === 'outfit' && i.sources.includes('box'));

/** Outfit pieces the boutique's daily rotation can show (source 'shop', priced; the rides have a shelf of their own). */
export const shopPool = (): ItemDef[] =>
  ITEM_LIST.filter(i => i.kind === 'outfit' && i.sources.includes('shop') && i.price !== undefined && i.outfit?.slot !== 'ride');

export const outfitsBySlot = (slot: OutfitSlot): ItemDef[] =>
  ITEM_LIST.filter(i => i.kind === 'outfit' && i.outfit?.slot === slot);

/** Finds that can be picked up on an island (constellations are not: they live in the telescope). */
export const findsOn = (island: IslandId): ItemDef[] => FINDS.filter(f => f.find!.islands.includes(island));

export const constellationDef = (id: string) => CONSTELLATIONS.find(c => c.id === id);
