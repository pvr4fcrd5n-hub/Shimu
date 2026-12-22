/**
 * Geodas: what Cuarzo says at his workbench, and what each level is about. The rules are in src/core/geodes.ts,
 * the names of the gems in src/data/gems.ts. One bubble each, never telling the player's gender.
 */
import type { NpcId, ProfileStage } from '../core/types';

export const GEODES_HOST: NpcId = 'cuarzo';

export const GEODES_SAY = {
  first: 'Cada piedra se abre con su número exacto. Un golpe del martillo azul cuenta diez. ¿Qué habrá adentro?',
  hello: [
    '¿Qué habrá adentro? Yo digo que algo que brilla.',
    'Sacudí las piedras, y una hizo «tilín». ¿La abrimos?',
    'Me hice bolita de la emoción… Ya, ya salí. ¿Empezamos?',
    'Guardé tres piedras para ti. Una es grandota.',
  ],
  /** Every level is cleared. */
  master: '¡Ya abres todas mis piedras! Escoge la que quieras.',
  over: ['¡Brincó! Creo que le dio cosquillas.', 'Se cerró. A mí también me pasa cuando me da pena.', 'No pasa nada: la piedra sigue enterita.'],
  opened: ['¡Mira cómo brilla!', '¡Ay, qué bonita!', '¡Justo, justo! Se abrió solita.', 'Ohhh… Sabía que había algo.'],
  fresh: ['¡Esa no la tenías! Ya brilla junto al Gran Cristal.', '¡Una gema nueva! Me asomé y casi me hago bolita.', '¡Nunca había visto una así de cerca!'],
  /** The same in a small stone of the very first round: the gems are counted when the three are open. */
  freshSmall: ['¡Una gema nueva! ¿Qué habrá en la que sigue?', '¡Ay, qué brillo! Vamos por la siguiente.'],
  all: '¡Las doce gemas! Me hice bolita… ¡de pura felicidad!',
  end: ['Gracias por abrirlas conmigo. A mí me daba pena.', '¡Cuánto brillo junto! ¿Abrimos más?', 'Voy a guardar los pedacitos. También son bonitos.', 'Contigo, las piedras se abren más contentas.'],
};
/** All of them, for the recordings (tools/voces/lines.ts). */
export const GEODES_LINES: string[] = Object.values(GEODES_SAY).flat();

/** What each level is about, short enough for one line. */
export const GEODE_LEVELS: Record<ProfileStage, readonly string[]> = {
  peque: [
    'Hasta 20, con 10 y 1', 'Hasta 50, con 10 y 1', 'Hasta 50, con 10, 5 y 1', 'Hasta 100', 'Piedras ya empezadas',
    'Ya empezadas, hasta 100', 'El número, en inglés', 'El número es una suma', 'Hasta 500, con 100, 10 y 1', 'Hasta 999, y una en inglés',
  ],
  grande: [
    'Hasta 100, con 10, 5 y 1', 'Hasta 999, con 100, 10 y 1', 'Piedras ya empezadas', 'Tablas de multiplicar', 'El número, en inglés',
    'Restas', 'Mitad, doble y cuarto', 'Divisiones, y tablas del 11 y 12', 'Miles, con 1,000, 100 y 10', 'Porcentajes y de todo un poco',
  ],
};
