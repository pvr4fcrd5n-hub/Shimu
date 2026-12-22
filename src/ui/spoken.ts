/**
 * What the screens read aloud and is not in a catalogue (src/data) or a study pack. It lives here, apart
 * from the screens, so the tool that lists every line to record (tools/voces/lines.ts) asks the same
 * functions as the game: a recording is found by its exact text. Pure: no DOM, no preact.
 */
import type { NpcDef, NpcId, Speak, SubjectId } from '../core/types';
import type { PotionPartDef } from '../data/schema';

// ───────────── Lumi's welcome ─────────────

export type LumiMood = 'happy' | 'cheer';
/** `plain`: the same line without the player's name (names are never recorded). */
export interface WelcomeLine { text: string; plain?: string; mood: LumiMood }

export function welcomeLines(name: string): WelcomeLine[] {
  const hello = (to: string): string => `¡Hola${to}! Soy Lumi, la estrellita de la isla. ¡Te voy a ayudar!`;
  return [
    { text: hello(`, ${name}`), plain: hello(''), mood: 'cheer' },
    { text: 'Tu día está aquí: tus tareas, tus aventuras y un regalo cada día.', mood: 'happy' },
    { text: 'Toca Mi día para empezar.', mood: 'cheer' },
  ];
}

// ───────────── a friend, besides their own dialogue ─────────────

export const WAVE_BACK = ['¡Hola, hola! ¡Qué bonito saludo!', '¡Hola! Me alegra mucho verte.', '¡Hola! ¡Qué gusto que vinieras!', '¡Eso! Un saludo así me pone de buenas.'];
export const GIFT_DEFAULT = { loved: '¡Me encanta! ¡Muchas gracias!', liked: '¡Qué detalle! Muchas gracias.' };
export const GIFT_ALREADY = '¡Hoy ya me diste un regalo! Gracias. Mañana con gusto recibo otro.';
export const GIFT_EMPTY = '¡Tu Mochila está vacía! Busca cosas por la isla o compra algo en la Tiendita de Tito.';
export const TALK_HELLO = '¡Hola! ¡Qué gusto verte!';
export const talkIntro = (name: string): string => `¡Hola! Soy ${name}.`;

// ───────────── lessons ─────────────

/** The friend who teaches a subject. */
export const teacherOf = (npcs: readonly NpcDef[], subject: SubjectId | undefined): NpcId | undefined =>
  (subject ? npcs.find(n => n.subject === subject)?.id : undefined);
/** Who says a line of a lesson: what is in Spanish, the friend who teaches it; what is in English, the narrator. */
export const byTeacher = (l: Speak, teacher: NpcId | undefined): Speak & { who?: string } => ({ text: l.text, lang: l.lang, ...(l.lang === 'es' && teacher ? { who: teacher } : {}) });

// ───────────── the cinema and Ajustes ─────────────

export const filmToday = (title: string): string => `Hoy hay película: ${title}`;
export const VOICE_TRY = '¡Hola! Así leo las palabras.';

// ───────────── Escondidas ─────────────

/** Miss Robin counts along while the player's eyes are covered… */
export const HIDE_COUNT = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** …and calls. The hints, the place words and what each friend says are in src/data/hide.ts. */
export const HIDE_CALL = 'Ready or not, here I come!';

// ───────────── Mora's cauldron ─────────────

export type BrewPart = Pick<PotionPartDef, 'one' | 'many' | 'english'> & { need: number };
export interface BrewStir { turns: number; dir: 'right' | 'left' }

const NUM = ['zero', 'one', 'two', 'three', 'four', 'five', 'six'];
export const numberEn = (n: number): string => NUM[n] ?? String(n);
const listEs = (a: string[]): string => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} y ${a[a.length - 1]}`);
const listEn = (a: string[]): string => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
export const partEs = (p: BrewPart): string => `${p.need} ${p.need === 1 ? p.one : p.many}`;
export const partEn = (p: BrewPart): string => `${p.need} ${p.english[p.need === 1 ? 0 : 1]}`;

export const brewAddEs = (parts: BrewPart[]): string => `Echa ${listEs(parts.map(partEs))}.`;
export const brewAddEn = (parts: BrewPart[]): string => listEn(parts.map(partEn));
/** Counted as they fall in: "one shell", "two shells". */
export const brewCount = (n: number, english: readonly [string, string]): string => `${numberEn(n)} ${english[n === 1 ? 0 : 1]}`;
export const brewStirEs = (s: BrewStir): string => `Revuelve ${s.turns} vueltas a la ${s.dir === 'right' ? 'derecha' : 'izquierda'}.`;
export const brewStirEn = (s: BrewStir): string => `Stir ${s.turns} times to the ${s.dir === 'right' ? 'right' : 'left'}`;
export const brewOtherWay = (s: BrewStir): string => (s.dir === 'right' ? 'To the right!' : 'To the left!');
export const brewWordEs = (es: string): string => `La palabra mágica: ¿cómo se dice «${es}» en inglés?`;
