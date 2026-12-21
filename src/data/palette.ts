/**
 * Catalog colours. The core palette mirrors docs/ART_BIBLE.md §4 (the engine keeps its own copy in
 * src/engine/kit/palette.ts; data may not import the engine). `X` holds a few extra hues that
 * harmonise with it (mid-saturation, high value) for things the core palette cannot say: an apple
 * red, an orange, a denim blue, a warm brown. Never pure black, grey or white.
 */
import type { Hex } from '../core/types';

export const P = {
  cream: '#FFF6E4',
  vanilla: '#FFE9B8',
  sand: '#F6D9A0',
  peach: '#FFC9A3',
  coral: '#FF9E8A',
  rose: '#FF9CC0',
  berry: '#E86A9E',
  lilac: '#C9B4F4',
  violet: '#9B84DC',
  sky: '#A8DDF5',
  aqua: '#6FD3D8',
  teal: '#3FAFC0',
  mint: '#B6ECC4',
  leaf: '#7FD494',
  moss: '#4FAE7B',
  lemon: '#FFE27A',
  honey: '#F7B94C',
  cocoa: '#9A6B4F',
  ink: '#4A3B5C',
  cloud: '#FDFBFF',
} as const satisfies Record<string, Hex>;

/** Extra harmonising hues (still soft, never neon). */
export const X = {
  cherry: '#F2706B',
  tangerine: '#FFAA5C',
  denim: '#7FA7E0',
  plum: '#7B62B8',
  chestnut: '#B98A6B',
  tan: '#D9B48A',
  bubblegum: '#FFB8DA',
  seafoam: '#A6EBDD',
  gold: '#F5C542',
  night: '#5B4C8A',
  rosaMexicano: '#E0559A',
  jade: '#3FB892',
  stone: '#D6CCE2',
  slate: '#B4A7CC',
  brick: '#E8A08A',
} as const satisfies Record<string, Hex>;
