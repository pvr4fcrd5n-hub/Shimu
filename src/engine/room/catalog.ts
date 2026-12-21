/**
 * What the room needs to know about items: the catalog (src/data) plus a small dev-only overlay so
 * tools can show furniture shapes and wallpapers that have no catalog item yet
 * (`devFurnitureItem('fu_sofa', ['#FFC9A3'])` → an item id that works everywhere in the room).
 */
import type { FurnitureSpec, Hex, ItemDef, ItemId } from '../../core/types';
import type { ItemLookup } from '../../core/room';
import { CATALOGS, itemDef } from '../../data';
import { ALL_FURNITURE_MODELS, type FurnitureModel } from '../../data/modelKit';

const MODELS = new Map<string, FurnitureModel>(ALL_FURNITURE_MODELS.map(m => [m.id, m]));

/** The modelKit entry of a furniture shape (English word, height, colour slots…). */
export const furnitureModel = (shape: string): FurnitureModel | undefined => MODELS.get(shape);

const dev: Record<ItemId, ItemDef> = {};
let merged: ItemLookup | null = null;

/** Every item the room rules may look up (catalog + dev overlay). Stable object while nothing is added. */
export function roomItems(): ItemLookup {
  if (!merged) merged = Object.keys(dev).length ? { ...CATALOGS.items, ...dev } : CATALOGS.items;
  return merged;
}

export function roomItem(id: ItemId): ItemDef | undefined { return dev[id] ?? itemDef(id); }

export interface PieceInfo {
  spec: FurnitureSpec;
  shape: string;
  model: FurnitureModel | undefined;
  colors: Hex[];
  /** Spanish item name and English word (ambient English when tapped). */
  es: string;
  en: string;
}

export function pieceInfo(id: ItemId): PieceInfo | null {
  const def = roomItem(id);
  const spec = def?.kind === 'furniture' ? def.furniture : undefined;
  if (!def || !spec) return null;
  const model = MODELS.get(spec.model);
  return { spec, shape: spec.model, model, colors: spec.colors ?? [], es: def.name, en: model?.en ?? '' };
}

const STYLE_KINDS = new Set(['wall', 'floor', 'fence', 'ground']);

/** Wallpaper / floor / fence / ground look of an item (null = not a style item). */
export function styleOf(id: ItemId | null): { pattern: string; colors: Hex[] } | null {
  if (!id) return null;
  const def = roomItem(id);
  return def && STYLE_KINDS.has(def.kind) && def.style ? def.style : null;
}

const short = (es: string): string => { const s = es.split(/[,:(]/)[0].trim(); return s.charAt(0).toUpperCase() + s.slice(1); };

/** Dev only: an item for a furniture shape with these colours (created once, then reused). */
export function devFurnitureItem(shape: string, colors: Hex[] = []): ItemId {
  const m = MODELS.get(shape);
  if (!m) throw new Error(`room: unknown furniture shape "${shape}"`);
  const id = `dev_${shape}${colors.length ? '_' + colors.map(c => c.replace('#', '')).join('') : ''}`;
  if (!dev[id]) {
    const furniture: FurnitureSpec = { model: shape, w: m.w, d: m.d, kind: m.kind, colors: colors.length ? colors : undefined };
    if (m.top !== undefined) furniture.top = m.top;
    if (m.glow) furniture.glow = true;
    if (m.seat) furniture.seat = true;
    if (shape.startsWith('ga_')) furniture.outdoor = true;
    dev[id] = { id, kind: 'furniture', name: short(m.es), rarity: 1, sources: [], furniture };
    merged = null;
  }
  return id;
}

/** Dev only: a wallpaper, floor, fence or ground item with this pattern and colours. */
export function devStyleItem(kind: 'wall' | 'floor' | 'fence' | 'ground', pattern: string, colors: Hex[]): ItemId {
  const id = `dev_${kind}_${pattern}_${colors.map(c => c.replace('#', '')).join('')}`;
  if (!dev[id]) { dev[id] = { id, kind, name: `${{ wall: 'Papel', floor: 'Piso', fence: 'Cerca', ground: 'Suelo' }[kind]} ${pattern}`, rarity: 1, sources: [], style: { pattern, colors } }; merged = null; }
  return id;
}
