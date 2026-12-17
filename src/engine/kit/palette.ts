/**
 * Shimu palette (docs/ART_BIBLE.md §4) and colour helpers. Hex strings are sRGB; `col()` returns
 * a three Color in the linear working space, ready for vertex colours.
 */
import { Color } from 'three';

export const PAL = {
  cream: '#FFF6E4', vanilla: '#FFE9B8', sand: '#F6D9A0', peach: '#FFC9A3', coral: '#FF9E8A',
  rose: '#FF9CC0', berry: '#E86A9E', lilac: '#C9B4F4', violet: '#9B84DC', sky: '#A8DDF5',
  aqua: '#6FD3D8', teal: '#3FAFC0', mint: '#B6ECC4', leaf: '#7FD494', moss: '#4FAE7B',
  lemon: '#FFE27A', honey: '#F7B94C', cocoa: '#9A6B4F', ink: '#4A3B5C', cloud: '#FDFBFF',
  // working extras (derived, same family)
  white: '#FFFFFF', wood: '#C9976B', woodDark: '#8A5E45', woodLight: '#E6BE8E', stone: '#D9D2E0',
  stoneDark: '#B3A9C4', roof: '#F08F7A', roofDark: '#D96F66', blush: '#FF8FA8', night: '#3B3A78',
  grass: '#9BE08A', grassDark: '#6CCB7C', sandWet: '#E6C386', straw: '#F5D98B', red: '#F0606A',
  orange: '#FFAA5C', blue: '#7DB6F2', deep: '#2F8FB3', plum: '#7A5C9E', brick: '#E2876F',
} as const;

export type PalName = keyof typeof PAL;
export type ColorLike = string | number | Color;

const cache = new Map<string | number, Color>();

/** Linear-space Color for an sRGB hex / palette name. Cached: never mutate the result. */
export function col(c: ColorLike): Color {
  if (c instanceof Color) return c;
  let v = cache.get(c);
  if (!v) {
    const key = typeof c === 'string' && c in PAL ? PAL[c as PalName] : c;
    v = new Color(key as string | number);
    cache.set(c, v);
  }
  return v;
}

/** Mix two colours in linear space (new Color). */
export function mix(a: ColorLike, b: ColorLike, t: number): Color {
  return col(a).clone().lerp(col(b), t);
}
export const lighten = (c: ColorLike, t: number): Color => mix(c, '#FFFFFF', t);
export const darken = (c: ColorLike, t: number): Color => mix(c, '#3A2A55', t);

/** Shift hue/saturation/lightness (HSL in sRGB space), returns new Color. */
export function hsl(c: ColorLike, dh: number, ds: number, dl: number): Color {
  const out = col(c).clone();
  const h = { h: 0, s: 0, l: 0 };
  out.getHSL(h, 'srgb');
  out.setHSL((h.h + dh + 1) % 1, Math.min(1, Math.max(0, h.s + ds)), Math.min(1, Math.max(0, h.l + dl)), 'srgb');
  return out;
}

export function hexOf(c: ColorLike): string {
  return '#' + col(c).getHexString('srgb');
}

/** A soft shadow tone of a colour: darker and shifted toward lilac (art bible: never grey). */
export const shade = (c: ColorLike, t = 0.25): Color => mix(c, '#7B63B8', t);
