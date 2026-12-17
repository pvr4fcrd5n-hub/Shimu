/**
 * What a kid can pick in the creator: the 8 species with their Spanish names and a nice default
 * look each, and friendly colour swatches (palette colours from the art bible, data/palette.ts).
 */
import { P, X } from '../../../data/palette';
import type { AvatarSpec, Hex, SpeciesId } from '../../../core/types';

export const SPECIES_INFO: { id: SpeciesId; name: string; look: Omit<AvatarSpec, 'species' | 'eyes'> }[] = [
  { id: 'gatito', name: 'Gatito', look: { fur: X.tan, belly: P.cream, accent: P.rose } },
  { id: 'conejito', name: 'Conejito', look: { fur: P.cloud, belly: P.cream, accent: X.bubblegum } },
  { id: 'osito', name: 'Osito', look: { fur: X.chestnut, belly: P.vanilla, accent: P.coral } },
  { id: 'zorrito', name: 'Zorrito', look: { fur: X.tangerine, belly: P.cream, accent: P.cocoa } },
  { id: 'ajolote', name: 'Ajolote', look: { fur: P.rose, belly: P.cream, accent: P.berry } },
  { id: 'perrito', name: 'Perrito', look: { fur: P.sand, belly: P.cream, accent: X.chestnut } },
  { id: 'panda', name: 'Panda', look: { fur: P.cloud, belly: P.cream, accent: P.ink } },
  { id: 'unicornio', name: 'Unicornio', look: { fur: P.lilac, belly: P.cloud, accent: P.lemon } },
];

export const speciesName = (id: SpeciesId): string => SPECIES_INFO.find(s => s.id === id)?.name ?? id;

export interface Swatch { hex: Hex; name: string }

export const FUR: Swatch[] = [
  { hex: P.cloud, name: 'Nube' }, { hex: P.cream, name: 'Crema' }, { hex: P.vanilla, name: 'Vainilla' },
  { hex: P.sand, name: 'Arena' }, { hex: X.tan, name: 'Galleta' }, { hex: X.chestnut, name: 'Castaña' },
  { hex: P.cocoa, name: 'Chocolate' }, { hex: P.peach, name: 'Durazno' }, { hex: X.tangerine, name: 'Mandarina' },
  { hex: P.coral, name: 'Coral' }, { hex: P.rose, name: 'Rosa' }, { hex: X.bubblegum, name: 'Chicle' },
  { hex: P.lilac, name: 'Lila' }, { hex: P.sky, name: 'Cielo' }, { hex: X.denim, name: 'Mezclilla' },
  { hex: P.mint, name: 'Menta' }, { hex: P.leaf, name: 'Hojita' }, { hex: P.lemon, name: 'Limón' },
];

export const BELLY: Swatch[] = [
  { hex: P.cloud, name: 'Nube' }, { hex: P.cream, name: 'Crema' }, { hex: P.vanilla, name: 'Vainilla' },
  { hex: P.sand, name: 'Arena' }, { hex: P.peach, name: 'Durazno' }, { hex: X.bubblegum, name: 'Chicle' },
  { hex: P.rose, name: 'Rosa' }, { hex: P.lilac, name: 'Lila' }, { hex: P.sky, name: 'Cielo' },
  { hex: X.seafoam, name: 'Espuma' }, { hex: P.mint, name: 'Menta' }, { hex: P.lemon, name: 'Limón' },
];

export const ACCENT: Swatch[] = [
  { hex: P.berry, name: 'Frambuesa' }, { hex: X.rosaMexicano, name: 'Rosa mexicano' }, { hex: P.rose, name: 'Rosa' },
  { hex: P.coral, name: 'Coral' }, { hex: X.cherry, name: 'Cereza' }, { hex: X.tangerine, name: 'Mandarina' },
  { hex: P.honey, name: 'Miel' }, { hex: P.lemon, name: 'Limón' }, { hex: P.leaf, name: 'Hojita' },
  { hex: X.jade, name: 'Jade' }, { hex: P.aqua, name: 'Agua' }, { hex: P.teal, name: 'Mar' },
  { hex: X.denim, name: 'Mezclilla' }, { hex: P.violet, name: 'Violeta' }, { hex: X.plum, name: 'Ciruela' },
  { hex: P.cocoa, name: 'Chocolate' }, { hex: P.ink, name: 'Tinta' }, { hex: P.cloud, name: 'Nube' },
];

export const EYES: { id: AvatarSpec['eyes']; name: string }[] = [
  { id: 'dot', name: 'Puntitos' },
  { id: 'oval', name: 'Ovalados' },
  { id: 'sparkle', name: 'Brillosos' },
  { id: 'sleepy', name: 'Dormilones' },
];

const pickOne = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** A species' own nice look (used when the kid picks a species). */
export function speciesLook(id: SpeciesId, eyes: AvatarSpec['eyes']): AvatarSpec {
  const info = SPECIES_INFO.find(s => s.id === id) ?? SPECIES_INFO[0];
  return { species: info.id, ...info.look, eyes };
}

/** "¡Sorpréndeme!": a random but always pretty look. */
export function randomLook(keepSpecies?: SpeciesId): AvatarSpec {
  let fur = pickOne(FUR).hex, belly = pickOne(BELLY).hex, accent = pickOne(ACCENT).hex;
  if (belly === fur) belly = P.cream;
  if (accent === fur) accent = P.berry;
  return { species: keepSpecies ?? pickOne(SPECIES_INFO).id, fur, belly, accent, eyes: pickOne(EYES).id };
}

export const sameHex = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();
