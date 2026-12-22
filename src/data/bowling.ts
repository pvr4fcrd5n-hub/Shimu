/**
 * Boliche de Cuarzo: what he says at his alley, and what each level is called. The questions and the rules are in
 * src/core/bowling.ts, the numbers in CONFIG.bowling. One bubble each; never telling the player's gender.
 */
import type { NpcId } from '../core/types';

export const BOWL_HOST: NpcId = 'cuarzo';

export const BOWL_SAY = {
  first: 'Yo soy la bola. ¡Tú me dices para dónde!',
  hello: ['¿Rodamos? Ya calenté: di tres maromas.', 'Hoy pulí la pista con mi pancita. ¡Resbala riquísimo!', 'Los bolos dicen que hoy no se caen. ¿Tú qué crees?'],
  /** A turn with many pins, or a level won. */
  praise: ['¡Rodé como nunca! Tú sí sabes apuntar.', '¡Qué puntería, y qué bien cuentas!', '¡Pum, pum, pum! Me encanta ese ruidito.', '¡Contaste más rápido de lo que yo ruedo!'],
  /** The level was not won: it can be tried again, nothing was lost. */
  kind: ['Contar mareado es difícil. ¡Vamos otra vez!', 'Casi, casi. Los bolos ya se están acomodando para ti.', 'Yo cuento con las patitas. ¿Contamos juntos la próxima?'],
  /** Said over the lane: all of them with one roll, and the rest with the second. */
  feast: ['¡Los diez de un jalón!', '¡No quedó ni uno!'],
  end: ['Ay… todo me da vueltas. ¡Ji, ji! ¿Otra?', 'Veo doble… ¡así juegas el doble de bien!', 'Espera, que se me pase el mareo. ¡Listo, ya casi!'],
} as const;

/** What each level is called on the card. */
export const BOWL_LEVELS: Record<'peque' | 'grande', readonly string[]> = {
  peque: ['¿Cuántos quedan?', 'Dos tiros y a sumar', 'Cada bolo vale 2', 'Sumar turno por turno', 'Cada bolo vale 10', 'Cada bolo vale 5', '¿Cuántos faltan para 50?', 'En inglés', 'Valen 2, 5 o 10', 'Llegar a 100'],
  grande: ['Tabla del 3', 'Tabla del 4', 'Dos tiros y tabla del 6', 'Sumar hasta 300', 'Tabla del 7', 'Tabla del 8', 'Tabla del 9', 'Tabla del 12', 'Fracciones y decimales', 'Porcentajes'],
};

/** All of it, for the list of lines to record (tools/voces/lines.ts). */
export const BOWL_LINES: readonly string[] = Object.values(BOWL_SAY).flat();
