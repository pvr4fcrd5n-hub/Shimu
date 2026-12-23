/**
 * La abejita que deletrea: the ten jars of Abecé, their words, and what the voices say. The rules are in src/core/bee.ts.
 *
 *  - Every word is one a second grader knows, in US spelling, and its picture (`LESSON_THINGS`, looked at one by one)
 *    shows that word and no other: no "hen" (a child says "chicken"), no "tent", no "desk" (it looks like a table).
 *  - A word lives in one jar only, and has at most eight different letters (ten flowers: two of them must be wrong).
 *  - A narrator's recording is found by its exact text: the word is said as it is written here, in lower case and
 *    without a full stop, like the loose words of the lessons ("duck"), so both share one recording.
 */

import { ENGLISH_LETTERS } from '../core/learning/words';
import type { BeeLevel, BeeWord } from './schema';
export type { BeeLevel, BeeWord };

const b = (w: string, es: string, is = w): BeeWord => ({ w, es, is });

export const BEE_LEVELS: readonly BeeLevel[] = [
  {
    level: 1, name: 'Tres letras', tip: 'Cat, dog, bus… ¡Las primeras palabras!', near: 'oe', ghost: true,
    words: [
      b('cat', 'gato'), b('dog', 'perro'), b('bus', 'camión'), b('sun', 'sol'), b('pig', 'cerdito'), b('cow', 'vaca'),
      b('bed', 'cama'), b('bee', 'abeja'), b('owl', 'búho'), b('car', 'coche'), b('box', 'caja'), b('net', 'red'),
    ],
  },
  {
    level: 2, name: 'D y T', tip: 'La D suena suavecita. La T suena como un golpecito.', near: 'dtb',
    words: [
      b('duck', 'pato'), b('drum', 'tambor'), b('door', 'puerta'), b('doll', 'muñeca'), b('dice', 'dados'), b('donut', 'dona'),
      b('medal', 'medalla'), b('table', 'mesa'), b('truck', 'camión de carga'), b('turtle', 'tortuga'), b('ticket', 'boleto'), b('robot', 'robot'),
    ],
  },
  {
    level: 3, name: 'N y NK', tip: 'Al final: ¿N, como en spoon, o NK, como en drink?', near: 'nkmg',
    words: [
      b('drink', 'bebida'), b('skunk', 'zorrillo'), b('sink', 'fregadero'), b('bank', 'banco'), b('nest', 'nido'), b('nuts', 'nueces'),
      b('knife', 'cuchillo'), b('plant', 'planta'), b('corn', 'maíz'), b('crown', 'corona'), b('spoon', 'cuchara'), b('lantern', 'farolito'),
    ],
  },
  {
    level: 4, name: 'S y F', tip: 'La S silba como serpiente. La F sopla como el viento.', near: 'sfzc',
    words: [
      b('soup', 'sopa'), b('socks', 'calcetines'), b('snake', 'serpiente'), b('snail', 'caracol'), b('spider', 'araña'), b('slide', 'resbaladilla'), b('swing', 'columpio'),
      b('fox', 'zorro'), b('frog', 'rana'), b('fork', 'tenedor'), b('farm', 'granja'), b('fence', 'cerca'),
    ],
  },
  {
    level: 5, name: 'B y V', tip: 'B: los labios se juntan. V: los dientes tocan el labio.', near: 'vbf',
    words: [
      b('van', 'camioneta'), b('vase', 'florero'), b('video', 'video'), b('cave', 'cueva'), b('stove', 'estufa'), b('beehive', 'colmena'),
      b('bird', 'pájaro'), b('bear', 'oso'), b('bike', 'bici'), b('boat', 'barco'), b('bowl', 'tazón'), b('basket', 'canasta'),
    ],
  },
  {
    level: 6, name: 'SH y CH', tip: 'SH pide silencio: ¡shhh! CH suena como en chocolate.', near: 'shctj',
    words: [
      b('fish', 'pez'), b('bush', 'arbusto'), b('sheep', 'oveja'), b('shoes', 'zapatos'), b('shell', 'concha'), b('shirt', 'playera'),
      b('chair', 'silla'), b('chick', 'pollito'), b('cheese', 'queso'), b('bench', 'banca'),
    ],
  },
  {
    level: 7, name: 'Vocales juntas', tip: 'Dos vocales van de la mano: ee, oo, oa, ou…', near: 'eoaui',
    words: [
      b('tree', 'árbol'), b('deer', 'venado'), b('moon', 'luna'), b('book', 'libro'), b('cookie', 'galleta'), b('goat', 'cabra'),
      b('soap', 'jabón'), b('train', 'tren'), b('cloud', 'nube'), b('mouse', 'ratón'), b('juice', 'jugo'), b('coin', 'moneda'),
    ],
  },
  {
    level: 8, name: 'Letras gemelas', tip: 'Una letra va dos veces seguidas: apple, ball, rabbit…', near: 'eaiu',
    words: [
      b('ball', 'pelota'), b('eggs', 'huevos'), b('apple', 'manzana'), b('dress', 'vestido'), b('pizza', 'pizza'), b('puzzle', 'rompecabezas'),
      b('rabbit', 'conejo'), b('carrot', 'zanahoria'), b('mirror', 'espejo'), b('bottle', 'botella'), b('letter', 'carta'), b('balloon', 'globo'),
    ],
  },
  {
    level: 9, name: 'Animales y comida', tip: 'De todo un poco: animales y cosas ricas.', near: 'eaioy',
    words: [
      b('wolf', 'lobo'), b('horse', 'caballo'), b('dolphin', 'delfín'), b('milk', 'leche'), b('cake', 'pastel'), b('mango', 'mango'),
      b('candy', 'dulce'), b('honey', 'miel'), b('banana', 'plátano'), b('orange', 'naranja'), b('popcorn', 'palomitas'), b('pumpkin', 'calabaza'),
    ],
  },
  {
    level: 10, name: 'Palabras largas', tip: 'Ve por partes: rain… bow. ¡Tú puedes!', near: 'eaiou',
    words: [
      b('rainbow', 'arcoíris'), b('snowman', 'mono de nieve'), b('ladybug', 'catarina'), b('cupcake', 'panquecito'), b('starfish', 'estrella de mar'), b('backpack', 'mochila'), b('notebook', 'cuaderno'),
      b('umbrella', 'paraguas'), b('sandwich', 'sándwich'), b('squirrel', 'ardilla'), b('computer', 'computadora'), b('pancakes', 'hot cakes'), b('scissors', 'tijeras'), b('butterfly', 'mariposa'),
    ],
  },
];

/**
 * The American name of each letter, written so that any voice reads it right (the narrator's, or the device's when there
 * is no recording). Where the name of a letter is also an English word, that word: no voice gets it wrong, and "bee",
 * "see" and "you" were recorded already. "E" stays a capital: alone, "e" may be read as a sound. "ell", "ess", "eff"
 * and not "el", "es", "ef", which are Spanish words or can be. Never "I": as a word it can come out weak.
 */
export const LETTER_SAY: Readonly<Record<string, string>> = ENGLISH_LETTERS;

/** What Miss Robin says beside the hive, in English and in her own voice (`BEE_HOST`). */
export const BEE_HOST = 'robin' as const;
export const BEE_ROBIN = { listen: 'Listen!', spell: 'Spell it!', done: 'Well done!' } as const;
/** And in Spanish, on the cards (written there too). */
export const BEE_TALK = {
  /** The first time, when a jar waits, and when the ten are full. */
  first: 'Abecé hace miel con palabras. ¿Le ayudas a deletrear?',
  hello: ['¡Abecé ya calentó sus alitas! ¿Qué frasco llenamos?', 'Hoy el jardín está lleno de letras.', 'Escucha con calma y toca las letras en orden.'],
  all: ['¡Diez frascos llenos! El Gran Concurso te espera.', 'Ya hay miel para todo el año. ¿Jugamos otra vez?'],
  /** Over the first word of all. */
  how: 'Escucha la palabra y toca sus letras en orden.',
  /** At the end, by stars, and after the contest. */
  end: { 1: 'Letra por letra se llena el frasco. ¡Bien hecho!', 2: '¡Qué buen oído! Casi todas a la primera.', 3: '¡De la primera letra a la última! Abecé está feliz.' },
  won: '¡Ganaste el Gran Concurso! Todo el jardín te aplaude.',
} as const;
/** What Abecé says of herself, in English. */
export const ABECE_SAYS = { hello: 'A, B, C… A bee, see?', done: 'Buzz! You did it!' } as const;
