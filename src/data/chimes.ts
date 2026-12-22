/**
 * Cristales que cantan: what Cuarzo says beside his eight crystals. The songs are in ./songs.ts, the rules in
 * src/core/chimes.ts. One bubble each; never telling the player's gender.
 */
import type { NpcId } from '../core/types';

export const CHIMES_HOST: NpcId = 'cuarzo';

export const CHIMES_SAY = {
  first: 'Oh… ¡hola! Descubrí que mis cristales cantan. Toca uno con el dedo… ¿lo oyes?',
  hello: ['¡Volviste! Los cristales te estaban esperando calladitos.', 'Hoy amanecieron afinados. Les limpié el polvo con mi cola.', 'Shhh… ¿oyes? El chiquito ya quiere cantar.'],
  /** After a song, by how it went. */
  praise: ['¡Qué bonito sonó! Se me enchinó el caparazón.', '¡Hasta la laguna se puso a bailar!', '¡Otra vez, otra vez! Digo… si quieres.', 'Tocas como si los cristales fueran tus amigos.'],
  /** A song with many slips, and an echo that got tangled: nothing was lost. */
  kind: ['Yo también me enredo a veces. ¿Lo intentamos otra vez?', 'Llegaste hasta el final, y eso ya es música.', 'Cada vez los cristales te conocen mejor.'],
  /** Three stars, and the longest echo of all. */
  feast: ['¡Ni una nota se te escapó! ¡Me hice bolita de la emoción!', '¡Guau! Los ocho cristales están brillando por ti.'],
  end: ['Gracias por tocar conmigo. Bailar me quita la pena.', 'Voy a tararear eso todo el día. ¡La, la, laaa!', 'Vuelve cuando quieras: los cristales no se cansan.'],
} as const;

/** All of it, for the list of lines to record (tools/voces/lines.ts). */
export const CHIMES_LINES: readonly string[] = Object.values(CHIMES_SAY).flat();

/** The colours of the eight crystals: the deep one of the foot and the pale one of the tip (as in the island's model). */
export const CRYSTALS: readonly (readonly [string, string])[] = [
  ['#E2477F', '#FFB9D3'], ['#EE7434', '#FFD0A6'], ['#EDA520', '#FFEA9C'], ['#4DB95A', '#CFF6BC'],
  ['#1FB3AE', '#B2F5EB'], ['#3C86E6', '#BEDFFF'], ['#8357DA', '#DACAFF'], ['#EE6FB0', '#FFE2F1'],
];
/** What a crystal is called in English-speaking schools. */
export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'] as const;
