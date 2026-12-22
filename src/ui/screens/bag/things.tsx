/**
 * Shared bits of the "things" screens (Ropa, Mochila, Caja, Álbum, Mi casita): item tiles that
 * fetch their own 3D thumbnail, slot and box-tier names, and small helpers.
 */
import type { ComponentChildren } from 'preact';
import type { BoxTier, ItemId, OutfitSlot, Rarity } from '../../../core/types';
import { splitId } from '../../../core/dye';
import { useApp, useThumb } from '../../app/context';
import { ItemTile, RARITY_NAMES, cx, type IconName, type Tone } from '../../kit';
import './things.css';

export const SLOT_INFO: Record<OutfitSlot, { label: string; icon: IconName; empty: string }> = {
  head: { label: 'Cabeza', icon: 'hat', empty: 'para la cabeza' },
  face: { label: 'Cara', icon: 'eye', empty: 'para la cara' },
  neck: { label: 'Cuello', icon: 'medal', empty: 'para el cuello' },
  body: { label: 'Cuerpo', icon: 'shirt', empty: 'para el cuerpo' },
  back: { label: 'Espalda', icon: 'backpack', empty: 'para la espalda' },
  hand: { label: 'Mano', icon: 'hand', empty: 'para la mano' },
  feet: { label: 'Pies', icon: 'paw', empty: 'para los pies' },
  ride: { label: 'Paseo', icon: 'ride', empty: 'para pasear' },
};

export const TIER_INFO: Record<BoxTier, { name: string; icon: IconName; tone: Tone; pieces: number }> = {
  small: { name: 'Cajita', icon: 'boxSmall', tone: 'sky', pieces: 1 },
  medium: { name: 'Caja', icon: 'boxMedium', tone: 'berry', pieces: 2 },
  big: { name: 'Cajota', icon: 'boxBig', tone: 'honey', pieces: 3 },
};

export const RARITY_TONE: Record<Rarity, Tone> = { 1: 'paper', 2: 'leaf', 3: 'lilac', 4: 'honey' };

export function rarityName(r: Rarity): string { return RARITY_NAMES[r]; }

/** Small rarity ribbon ("Raro") in the rarity colour. */
export function RarityTag({ rarity, class: cls }: { rarity: Rarity; class?: string }) {
  return <span class={cx('t-rarity', `t-rarity--r${rarity}`, cls)}>{RARITY_NAMES[rarity]}</span>;
}

export interface ThingTileProps {
  item: ItemId;
  size?: 'sm' | 'md' | 'lg';
  thumbSize?: number;
  label?: string;
  showLabel?: boolean;
  count?: number;
  isNew?: boolean;
  locked?: boolean;
  selected?: boolean;
  owned?: boolean;
  /** Draw the picture as a dark silhouette (Álbum: not found yet). */
  silhouette?: boolean;
  /** Replace the thumbnail (e.g. a "?" for unknown things). */
  art?: ComponentChildren;
  onClick?: () => void;
  class?: string;
}

/** ItemTile with the item's 3D thumbnail, rarity and name taken from the catalog. `item` may be a drawing id (a painted piece, core/dye.ts). */
export function ThingTile({ item, size = 'md', thumbSize, label, showLabel, count, isNew, locked, selected, owned, silhouette, art, onClick, class: cls }: ThingTileProps) {
  const app = useApp();
  const def = app.game.data.items[splitId(item).item];
  const px = thumbSize ?? (size === 'lg' ? 128 : size === 'sm' ? 72 : 96);
  const thumb = useThumb(art ? null : { kind: 'item', item, size: px });
  const rarity = (def?.rarity ?? 1) as Rarity;
  return (
    <ItemTile
      thumb={art ?? thumb ?? <span class="t-thumb-wait" />}
      label={label ?? def?.name ?? item}
      showLabel={showLabel}
      rarity={rarity}
      count={count}
      isNew={isNew}
      locked={locked}
      selected={selected}
      owned={owned}
      size={size}
      onClick={onClick}
      class={cx(silhouette && 't-silhouette', cls)}
    />
  );
}

/** Kid-readable count: "1 pieza", "3 piezas". */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
