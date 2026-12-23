import { useId } from 'preact/hooks';
import type { CSSProperties } from 'preact';
import { GLYPHS, type Glyph } from './glyphs';
import './icon.css';

/** Every icon name, in catalogue order. */
export const ICON_NAMES = [
  'explore', 'quests', 'boxes', 'bag', 'outfits', 'fly', 'map', 'home', 'shop',
  'pearl', 'star', 'heart', 'xp', 'streak', 'freeze',
  'check', 'close', 'back', 'next', 'up', 'down', 'plus', 'minus', 'edit', 'trash', 'lock', 'unlock',
  'speaker', 'mute', 'music', 'settings', 'mail', 'gift', 'parent', 'calendar', 'clock', 'camera',
  'hand', 'info', 'refresh', 'sparkle', 'search', 'play', 'pause', 'hint', 'flag', 'pin', 'save',
  'eye', 'eyeOff', 'swap', 'undo',
  'hogar', 'estudio', 'lectura', 'cuerpo', 'familia', 'creatividad', 'habito', 'otro',
  'ingles', 'mate', 'espanol', 'ciencias',
  'shirt', 'hat', 'sofa', 'shell', 'bug', 'fish', 'fruit', 'flower', 'seed',
  'boxSmall', 'boxMedium', 'boxBig', 'coupon', 'balloon', 'lighthouse',
  'book', 'pencil', 'bed', 'broom', 'tooth', 'plate', 'paw', 'sun', 'moon', 'cloud', 'rain', 'snow',
  'trophy', 'medal', 'crown', 'key', 'bell', 'note', 'dice', 'puzzle', 'water', 'tree', 'pet',
  'shower', 'clothes', 'trashbin', 'dish', 'backpack', 'ball', 'bike', 'paint', 'piano', 'pray',
  'hug', 'sleep', 'apple', 'glass', 'tv', 'phone', 'telescope', 'potion', 'popcorn', 'shovel',
  'ride', 'wheel', 'cart', 'bolt', 'geode', 'gem', 'hammer', 'bowl', 'grapes', 'firework',
  'drop', 'coin', 'film', 'leaf', 'smile', 'pose', 'frame',
  'santa',
] as const;

export type IconName = (typeof ICON_NAMES)[number];

// Compile-time check: every name has a glyph and every glyph has a name.
const TABLE: Record<IconName, Glyph> = GLYPHS;
type _NoExtraGlyphs = Exclude<keyof typeof GLYPHS, IconName> extends never ? true : never;
const _noExtra: _NoExtraGlyphs = true;
void _noExtra;

export function isIconName(name: string): name is IconName {
  return Object.prototype.hasOwnProperty.call(TABLE, name);
}

export interface IconProps {
  /** Icon name. Unknown names render a neutral dot (never throw). */
  name: IconName | (string & {});
  /** Pixel size (number) or any CSS length. Default 24. */
  size?: number | string;
  /** Single-colour line version (fills off, outline = currentColor). */
  mono?: boolean;
  /** Accessible name. Without it the icon is decorative (aria-hidden). */
  title?: string;
  class?: string;
  style?: CSSProperties | string;
}

/** Our own icon set: inline SVG on a 24 grid, ink outline + soft palette fills. */
export function Icon({ name, size = 24, mono, title, class: cls, style }: IconProps) {
  const uid = 'i' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const glyph = isIconName(name) ? TABLE[name] : null;
  const s = typeof size === 'number' ? `${size}px` : size;
  return (
    <svg
      class={`k-icon${mono ? ' k-icon--mono' : ''}${cls ? ' ' + cls : ''}`}
      viewBox="0 0 24 24"
      width={s}
      height={s}
      style={style}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : 'true'}
      focusable="false"
      data-icon={glyph ? name : 'unknown'}
    >
      {glyph ? glyph(uid) : <circle class="k-icon__dot" cx={12} cy={12} r={4.5} />}
    </svg>
  );
}
