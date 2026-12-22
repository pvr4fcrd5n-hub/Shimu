/**
 * The family of the Cuentos de Lunaria. The stories were written by a family for their girls, so their
 * people are the players themselves: the texts here say {a}, {b}, {bro}… and the names are put in when a
 * page is shown. They live only in the family's save (`FamilyOptions.storyFamily`, set in Zona de papás);
 * nothing in this repository says them.
 *
 *   {a} {b} {c}   the twin who climbs trees, the twin who keeps pretty words, the older cousin
 *   {bro}         the older brother
 *   {papa} {Papa} {pa}   'papá Luis', 'Papá Luis', 'Luis' (without a name: 'papá', 'Papá', 'papá')
 *   {mama} {Mama} {ma}   the same for the mom
 *   {fox} {FOX}   the crystal fox's new name, said and shouted
 *   {boy}         the boy of the mirrors
 */
import type { AvatarSpec, EquippedOutfit, HeroineView, Hex, StoryFamilyView } from '../../core/types';

/** What a page's braces can say. `nombre` is the player who reads. */
export type FamilyNames = Readonly<Record<string, string>>;

/** Who can be `who` in a scene of these stories without being in the story's `cast`. */
export const ROLES = ['a', 'b', 'c', 'bro', 'papa', 'mama', 'abuela'] as const;
export type RoleId = (typeof ROLES)[number];

/** Who is who, with the book's own names and looks where the family said nothing (`familyCast`). */
export interface FamilyCast {
  a: { name: string; avatar: AvatarSpec; outfit: EquippedOutfit };
  b: { name: string; avatar: AvatarSpec; outfit: EquippedOutfit };
  c: { name: string; avatar: AvatarSpec; outfit: EquippedOutfit };
  /** '' = no name was given. */
  bro: string; pa: string; ma: string; fox: string; boy: string;
}

/** Names of the book itself, for whoever the family did not name. */
export const BOOK_NAMES = { a: 'Mía', b: 'Vale', c: 'Caro', bro: 'Memo', fox: 'Beto', boy: 'Nico' } as const;

/** How a heroine looks when she is not a player of this device. */
export const BOOK_LOOKS: Record<'a' | 'b' | 'c', AvatarSpec> = {
  a: { species: 'gatito', fur: '#F7C08A', belly: '#FFF3E0', accent: '#FF9CC0', eyes: 'sparkle' },
  b: { species: 'conejito', fur: '#F3E3DA', belly: '#FFFFFF', accent: '#FFB8CE', eyes: 'oval' },
  c: { species: 'perrito', fur: '#D9A877', belly: '#FFF3E0', accent: '#C9B4F4', eyes: 'oval' },
};

/** From what the save says (src/core/selectors.ts `storyFamily`) to people with a name and a face. */
export function familyCast(v: StoryFamilyView): FamilyCast {
  const who = (k: 'a' | 'b' | 'c', h: HeroineView): FamilyCast['a'] => ({ name: h.name || BOOK_NAMES[k], avatar: h.avatar ?? BOOK_LOOKS[k], outfit: h.outfit });
  return { a: who('a', v.a), b: who('b', v.b), c: who('c', v.c), bro: v.bro, pa: v.pa, ma: v.ma, fox: v.fox, boy: v.boy };
}

const cap = (s: string): string => s.charAt(0).toLocaleUpperCase('es-MX') + s.slice(1);

/** Everything a page's braces can say, for the player who reads. */
export function familyNames(f: FamilyCast, reader: string): FamilyNames {
  const papa = f.pa ? `papá ${f.pa}` : 'papá', mama = f.ma ? `mamá ${f.ma}` : 'mamá', fox = f.fox || BOOK_NAMES.fox;
  return {
    nombre: reader, a: f.a.name, b: f.b.name, c: f.c.name, bro: f.bro || BOOK_NAMES.bro,
    papa, Papa: cap(papa), pa: f.pa || 'papá', mama, Mama: cap(mama), ma: f.ma || 'mamá',
    fox, FOX: fox.toLocaleUpperCase('es-MX'), boy: f.boy || BOOK_NAMES.boy,
  };
}

/** How each of them looks on the page. */
export interface RoleLook { avatar: AvatarSpec; outfit: EquippedOutfit; costume?: Record<string, Hex[]>; size: number; es: string; en: string }
