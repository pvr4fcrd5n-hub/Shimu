/**
 * Small pieces shared by the "friends and shops" screens (Talk, Visitor, Shop, Boutique, Mail,
 * Garden, Fiesta): item pictures that fetch their own 3D thumbnail, the friend who hosts a screen
 * with a speech line, reward pills, the gentle "no" shake, and each friend's colour.
 */
import type { ComponentChildren } from 'preact';
import { useRef, useState } from 'preact/hooks';
import type { ItemId, NpcId, Rarity, Reward } from '../../../core/types';
import { splitId } from '../../../core/dye';
import { useApp, useThumb } from '../../app/context';
import { AvatarFrame, Icon, ItemTile, cx, formatNumber, uiSound, type FxPoint, type IconName, type ItemTileProps, type Tone } from '../../kit';
import './parts.css';

/** Each friend's colour (name tag, portrait ring, host bubble). */
export const NPC_TONE: Record<string, Tone> = {
  tula: 'leaf', robin: 'coral', castor: 'peach', luna: 'berry', coco: 'honey',
  tito: 'lilac', brisa: 'sky', mimi: 'leaf', olita: 'coral', pino: 'leaf', mora: 'lilac',
};
export const npcTone = (npc: NpcId | undefined): Tone => (npc && NPC_TONE[npc]) || 'lilac';

/** Centre of an element now (before it re-renders away). */
export function centerOf(el: Element | null | undefined): FxPoint | undefined {
  if (!el) return undefined;
  const r = el.getBoundingClientRect();
  if (!r.width && !r.height) return undefined;
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/**
 * Wraps a button action so a quick double tap runs it once (the second tap lands before the screen
 * has re-rendered: it would buy twice, or answer with an error toast for something already done).
 */
export function useOnce(ms = 700): <A extends unknown[]>(fn: (...a: A) => void) => (...a: A) => void {
  const last = useRef(0);
  return fn => (...a) => {
    const now = performance.now();
    if (now - last.current < ms) return;
    last.current = now;
    fn(...a);
  };
}

/** `[key, shake]`: put `key` on the element that should shake and add `s-ppl-nope` while key > 0. */
export function useNope(): [number, () => void] {
  const [n, setN] = useState(0);
  return [n, () => { uiSound('error'); setN(v => v + 1); }];
}

/** ItemTile with the item's 3D thumbnail and catalog rarity/name. */
export function ThumbTile({ item, thumbSize, ...rest }: Omit<ItemTileProps, 'thumb' | 'label' | 'rarity'> & { item: ItemId; label?: string; thumbSize?: number }) {
  const app = useApp();
  const def = app.game.data.items[item];
  const px = thumbSize ?? (rest.size === 'lg' ? 160 : rest.size === 'sm' ? 80 : 112);
  const thumb = useThumb({ kind: 'item', item, size: px });
  return (
    <ItemTile
      {...rest}
      thumb={thumb ?? <span class="s-ppl__wait" />}
      label={rest.label ?? def?.name ?? item}
      rarity={(def?.rarity ?? 1) as Rarity}
    />
  );
}

/** A big item picture on a soft round disc (cards, reveals). Empty disc while the thumb renders. `item` may be a drawing id (core/dye.ts). */
export function ItemPic({ item, size = 120, tone = 'paper', class: cls, children }: { item: ItemId; size?: number; tone?: Tone; class?: string; children?: ComponentChildren }) {
  const app = useApp();
  const thumb = useThumb({ kind: 'item', item, size: Math.round(size * 1.5) });
  // clothes are drawn on a doll framed tight: fill the disc and clip round so a cropped doll reads as a zoom
  const worn = app.game.data.items[splitId(item).item]?.kind === 'outfit';
  return (
    <span class={cx('s-ppl__pic', `tone-${tone}`, worn && 'is-worn', cls)} style={{ '--d': `${size}px` } as Record<string, string>} aria-hidden="true">
      {thumb ? <img src={thumb} alt="" draggable={false} /> : <span class="s-ppl__wait" />}
      {children}
    </span>
  );
}

/** Round portrait of a friend (3D thumbnail). */
export function NpcPortrait({ npc, size = 72, label }: { npc: NpcId; size?: number; label?: string }) {
  const app = useApp();
  const thumb = useThumb({ kind: 'npc', npc, size: Math.round(size * 2) });
  return (
    <AvatarFrame src={thumb} label={label ?? app.game.data.npcs[npc]?.name} size={size} tone={npcTone(npc)}>
      {!thumb && <span class="s-ppl__wait" />}
    </AvatarFrame>
  );
}

/** The friend who runs this place, saying one short line (Tito in the Tiendita, Mimi in the Buzón…). */
export function Host({ npc, text, class: cls }: { npc: NpcId; text: string; class?: string }) {
  const app = useApp();
  const name = app.game.data.npcs[npc]?.name ?? '';
  const tone = npcTone(npc);
  return (
    <div class={cx('s-ppl__host', `tone-${tone}`, cls)}>
      <NpcPortrait npc={npc} size={68} />
      <p class="s-ppl__say" key={text}>
        <b>{name}</b>
        <span>{text}</span>
      </p>
    </div>
  );
}

/** Pearl amount with the pearl icon (prices). */
export function Price({ value, size = 24, class: cls }: { value: number; size?: number; class?: string }) {
  return (
    <span class={cx('s-ppl__price', cls)}>
      <Icon name="pearl" size={size} />
      <b>{formatNumber(value)}</b>
    </span>
  );
}

const BOX_NAME: Record<string, string> = { small: 'Cajita', medium: 'Caja', big: 'Cajota' };
const BOX_ICON: Record<string, IconName> = { small: 'boxSmall', medium: 'boxMedium', big: 'boxBig' };

/** What a reward holds, as friendly pills: perlas, estrellas, experiencia, cajas, cosas. */
export function RewardPills({ reward, class: cls }: { reward: Reward | undefined; class?: string }) {
  const app = useApp();
  if (!reward) return null;
  const pills: { icon: IconName; text: string }[] = [];
  if (reward.pearls) pills.push({ icon: 'pearl', text: `${formatNumber(reward.pearls)} perlas` });
  if (reward.stars) pills.push({ icon: 'star', text: `${formatNumber(reward.stars)} estrellas` });
  for (const b of reward.boxes ?? []) pills.push({ icon: BOX_ICON[b] ?? 'gift', text: BOX_NAME[b] ?? 'Caja' });
  for (const it of reward.items ?? []) pills.push({ icon: 'gift', text: `${it.qty > 1 ? `${it.qty} ` : ''}${app.game.data.items[it.item]?.name ?? 'Regalo'}` });
  if (reward.xp && !pills.length) pills.push({ icon: 'xp', text: `${formatNumber(reward.xp)} de experiencia` });
  if (!pills.length) return null;
  return (
    <span class={cx('s-ppl__pills', cls)}>
      {pills.map((p, i) => (
        <span key={i} class="s-ppl__pill"><Icon name={p.icon} size={24} />{p.text}</span>
      ))}
    </span>
  );
}

/** "1 concha", "3 conchas". */
export function plural(n: number, one: string, many: string): string {
  return `${formatNumber(n)} ${n === 1 ? one : many}`;
}

/** "Fresa" → "fresas", "Girasol" → "girasoles", "Tulipán morado" → "tulipanes morados" (n = 1 keeps it). */
export function pluralName(name: string, n: number): string {
  const low = name.toLowerCase();
  if (n === 1) return low;
  const one = (w: string): string => {
    if (/[aeiouáéíóú]$/.test(w)) return `${w}s`;
    if (/án$/.test(w)) return `${w.slice(0, -2)}anes`;
    if (/ón$/.test(w)) return `${w.slice(0, -2)}ones`;
    if (/z$/.test(w)) return `${w.slice(0, -1)}ces`;
    return `${w}es`;
  };
  const words = low.split(' ');
  // "semillas de fresa": only the head noun changes; a lone adjective after it changes too
  if (words.length === 2) return `${one(words[0])} ${one(words[1])}`;
  return [one(words[0]), ...words.slice(1)].join(' ');
}
