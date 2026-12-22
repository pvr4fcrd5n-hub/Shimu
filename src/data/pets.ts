/**
 * Mi mascota: what each kind of pet and its egg are called and how they look.
 * Rules live in src/core/pet.ts, numbers in CONFIG.pet; the models are in
 * src/engine/critter/species.ts (the pets) and src/engine/critter/egg.ts (the eggs).
 */
import type { CritterLook, PetNeed, PetSpeciesId, PetTrick } from '../core/types';

/** What is painted on an egg's shell. */
export type EggPattern = 'dots' | 'scales' | 'stars' | 'leaves';

export interface PetEggDef {
  /** Player-facing name ("Huevo sol"). */
  name: string;
  /** One short line shown while choosing. It never says what is inside. */
  hint: string;
  /** Shell colours, bottom and top. */
  shell: [string, string];
  /** Colour of the pattern, and of its small second mark. */
  mark: string;
  mark2: string;
  pattern: EggPattern;
}

export interface PetDef {
  id: PetSpeciesId;
  /** Player-facing name of the species ("Pollito"). */
  name: string;
  /** With its article, for sentences ("un pollito"). */
  a: string;
  egg: PetEggDef;
  /** Colour variants (`PetState.variant` is an index here; CONFIG.pet.variants of them). */
  looks: readonly CritterLook[];
  /** What it loves to eat, for sentences ("la fruta"). */
  loves: string;
  /** Names offered when it hatches (the player can type their own). */
  names: readonly string[];
}

export const PETS: Record<PetSpeciesId, PetDef> = {
  pollito: {
    id: 'pollito',
    name: 'Pollito',
    a: 'un pollito',
    egg: { name: 'Huevo sol', hint: 'Está calientito como el sol.', shell: ['#FFE9A8', '#FFF6D6'], mark: '#FFB54A', mark2: '#FF8F6B', pattern: 'dots' },
    looks: [
      { species: 'pollito', fur: '#FFE27A', belly: '#FFF6D2', accent: '#FFA54A', eyes: 'dot' },
      { species: 'pollito', fur: '#FFCDB4', belly: '#FFF3E8', accent: '#FF8F6B', eyes: 'dot' },
      { species: 'pollito', fur: '#FFF9EE', belly: '#FFFFFF', accent: '#FFB04A', eyes: 'oval' },
    ],
    loves: 'la fruta',
    names: ['Pío', 'Maíz', 'Solecito', 'Plumita', 'Yema', 'Chispa'],
  },
  dragoncito: {
    id: 'dragoncito',
    name: 'Dragoncito',
    a: 'un dragoncito',
    egg: { name: 'Huevo menta', hint: 'Huele a menta y hace cosquillas.', shell: ['#B4ECD4', '#E2FBEF'], mark: '#FF9CB8', mark2: '#FFD36A', pattern: 'scales' },
    looks: [
      { species: 'dragoncito', fur: '#A8E6CF', belly: '#FFF6DC', accent: '#FF9CB8', eyes: 'sparkle' },
      { species: 'dragoncito', fur: '#CDB8F5', belly: '#FFF3FA', accent: '#FFD36A', eyes: 'sparkle' },
      { species: 'dragoncito', fur: '#9CCDF2', belly: '#FFF6E0', accent: '#FF9A7A', eyes: 'sparkle' },
    ],
    loves: 'las flores',
    names: ['Chispa', 'Humito', 'Menta', 'Trueno', 'Brasa', 'Nube'],
  },
  pinguinito: {
    id: 'pinguinito',
    name: 'Pingüinito',
    a: 'un pingüinito',
    egg: { name: 'Huevo cielo', hint: 'Está fresquito, como una nube.', shell: ['#BFD9F8', '#EAF4FF'], mark: '#FFFFFF', mark2: '#FFE27A', pattern: 'stars' },
    looks: [
      { species: 'pinguinito', fur: '#8FA6D6', belly: '#FFFFFF', accent: '#FFB04A', eyes: 'dot' },
      { species: 'pinguinito', fur: '#F2A9C6', belly: '#FFFFFF', accent: '#FFB04A', eyes: 'dot' },
      { species: 'pinguinito', fur: '#7CC4C8', belly: '#FFFFFF', accent: '#FF9E5E', eyes: 'dot' },
    ],
    loves: 'los peces',
    names: ['Copo', 'Hielito', 'Pingo', 'Nieve', 'Burbuja', 'Polo'],
  },
  ranita: {
    id: 'ranita',
    name: 'Ranita',
    a: 'una ranita',
    egg: { name: 'Huevo hoja', hint: 'Brinca solito cuando nadie lo ve.', shell: ['#C6EBA4', '#EEFAD6'], mark: '#7CC76E', mark2: '#FF9FB4', pattern: 'leaves' },
    looks: [
      { species: 'ranita', fur: '#B4E39A', belly: '#FBF7D4', accent: '#FF9FB4', eyes: 'dot' },
      { species: 'ranita', fur: '#9FE0D0', belly: '#F6FBE2', accent: '#FFB86A', eyes: 'dot' },
      { species: 'ranita', fur: '#FFB9C9', belly: '#FFF4E6', accent: '#FF7F9F', eyes: 'dot' },
    ],
    loves: 'los bichos',
    names: ['Brinco', 'Charco', 'Hojita', 'Croac', 'Lima', 'Gotita'],
  },
};

/** How grown it looks: just hatched, growing, grown. */
export const petStage = (grow: number): 0 | 1 | 2 => (grow < 0.3 ? 0 : grow < 0.7 ? 1 : 2);

const LOOKS = new Map<string, CritterLook>();
/**
 * How a pet of `species` and `variant` looks at that `grow` (0 just hatched … 1 grown). A variant out
 * of range wraps around. The same pet always gets the same object, so it can be compared with `===`.
 */
export function petLook(species: PetSpeciesId, variant: number, grow = 0.5): CritterLook {
  const looks = PETS[species].looks, stage = petStage(grow);
  const i = Number.isFinite(variant) ? ((Math.floor(variant) % looks.length) + looks.length) % looks.length : 0;
  const key = `${species}/${i}/${stage}`;
  let look = LOOKS.get(key);
  if (!look) LOOKS.set(key, look = { ...looks[i]!, stage });
  return look;
}

/** Player-facing names of the needs and of the tricks. */
export const PET_NEED_NAME: Record<PetNeed, string> = { food: 'Pancita', clean: 'Limpieza', fun: 'Alegría' };
export const PET_TRICK_NAME: Record<PetTrick, string> = { spin: 'Girar', dance: 'Bailar' };
