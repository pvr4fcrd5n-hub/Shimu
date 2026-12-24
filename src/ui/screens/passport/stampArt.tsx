/**
 * What is cut in the rubber of each stamp of the Pasaporte de inglés: a drawing for each friend, one word or two in English for each chat, and
 * the shape of its edge. One ink only (`currentColor`), lines as thick as a real stamp's.
 */
import type { ComponentChildren } from 'preact';
import type { NpcId } from '../../../core/types';

const line = { fill: 'none', stroke: 'currentColor', 'stroke-width': 5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' } as const;
const ink = { fill: 'currentColor', stroke: 'none' } as const;

const star = (x: number, y: number, r: number): string => Array.from({ length: 10 }, (_, i) => {
  const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.46 : r;
  return `${i ? 'L' : 'M'}${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`;
}).join('') + 'Z';

/** In a box of 100 × 100. */
export const MOTIFS: Partial<Record<NpcId, ComponentChildren>> = {
  // a little bird that sings
  robin: <><path {...line} d="M27 60C25 41 38 28 54 29C64 30 70 36 71 44L83 49L71 54C70 69 57 77 43 75C35 74 28 69 27 60Z" /><path {...ink} d="M37 57C45 48 57 50 59 60C54 69 41 69 37 57Z" /><circle {...ink} cx="59" cy="41" r="3.8" /><path {...line} d="M28 63L13 73L31 72M45 76V87M55 74V86M85 17V32C90 21 93 23 94 28" stroke-width="4.4" /><circle {...ink} cx="81" cy="33" r="4.6" /></>,
  // a letter that flies
  mimi: <><rect {...line} x="28" y="35" width="44" height="33" rx="4" /><path {...line} d="M30 39L50 55L70 39" /><path {...line} d="M25 42C14 33 6 36 5 44C9 47 13 47 16 49C12 54 16 60 25 58M75 42C86 33 94 36 95 44C91 47 87 47 84 49C88 54 84 60 75 58" stroke-width="4.6" /></>,
  // a hammer and a ruler
  castor: <><g transform="rotate(-42 50 52)"><rect {...line} x="43" y="12" width="14" height="78" rx="2.5" stroke-width="4.4" /><path {...line} d="M43 26H50M43 38H52M43 50H50M43 62H52M43 74H50" stroke-width="3.6" /></g><g transform="rotate(42 50 52)"><rect x="42.5" y="30" width="15" height="62" rx="7" fill="var(--stamp-paper, #fffaf0)" /><rect {...ink} x="45.5" y="32" width="9" height="57" rx="4.5" /><path {...ink} d="M27 13H60C68 13 73 18 75 27H62V34H27Z" /></g></>,
  // a cauldron that bubbles
  mora: <><path {...line} d="M23 48C20 66 31 82 50 82C69 82 80 66 77 48" /><rect {...ink} x="17" y="40" width="66" height="9.5" rx="4.7" /><path {...line} d="M34 80L29 89M66 80L71 89" /><path {...ink} d={star(50, 64, 10)} /><circle {...line} cx="39" cy="27" r="5" stroke-width="4" /><circle {...line} cx="56" cy="17" r="7.5" stroke-width="4" /><circle {...ink} cx="66" cy="31" r="3.4" /></>,
  // a pine and the moon
  pino: <><path {...ink} d="M44 16L60 38H52L66 56H57L72 76H16L31 56H22L36 38H28Z" /><rect {...ink} x="39.500" y="76" width="9" height="12" rx="2" /><path {...ink} d="M80 14A15 15 0 1 0 93 34A12 12 0 0 1 80 14Z" /><path {...ink} d={star(83, 56, 5)} /></>,
  // a flask with bubbles
  luna: <><path {...line} d="M40 15H60M44 16V40L24 74C20 81 24 87 32 87H68C76 87 80 81 76 74L56 40V16" /><path {...ink} d="M35 63C42 58 50 68 65 62L73 76C75 81 73 84 68 84H32C27 84 25 81 27 76Z" /><circle {...ink} cx="50" cy="48" r="3.6" /><circle {...line} cx="76" cy="30" r="5.4" stroke-width="4" /><circle {...ink} cx="84" cy="15" r="3" /></>,
  // a star over the mountains
  estela: <><path {...line} d="M8 82L35 44L49 62L65 38L92 82Z" /><path {...ink} d="M35 44L26 57L34 54L42 58L45 57Z" /><path {...ink} d="M65 38L54 55L63 50L71 56L77 57Z" /><path {...ink} d={star(33, 22, 13)} /><path {...ink} d={star(76, 20, 6)} /></>,
  // an open book
  tula: <><path {...line} d="M50 38C40 29 24 29 12 33V79C24 75 40 75 50 83C60 75 76 75 88 79V33C76 29 60 29 50 38ZM50 38V82" /><path {...line} d="M23 45C29 43 35 44 41 47M23 58C29 56 35 57 41 60M59 47C65 44 71 43 77 45M59 60C65 57 71 56 77 58" stroke-width="4" /><path {...ink} d={star(50, 16, 9)} /></>,
  // a cup of something hot
  coco: <><path {...ink} d="M20 43H68V58C68 74 58 80 44 80C30 80 20 74 20 58Z" /><path {...line} d="M69 49C85 46 85 69 66 67M13 89H77" /><path {...line} d="M32 33C27 27 37 21 32 13M45 33C40 27 50 21 45 13M58 33C53 27 63 21 58 13" stroke-width="4.4" /></>,
  // a balloon
  brisa: <><path {...line} d="M50 10C72 10 83 27 81 42C79 55 66 62 59 70H41C34 62 21 55 19 42C17 27 28 10 50 10Z" /><path {...line} d="M50 10C39 22 37 52 46 70M50 10C61 22 63 52 54 70" stroke-width="4" /><rect {...ink} x="40" y="79" width="20" height="13" rx="3" /><path {...line} d="M42 71L43 79M58 71L57 79" stroke-width="3.6" /></>,
  // a cut stone
  cuarzo: <><path {...line} d="M29 27H71L89 47L50 88L11 47Z" /><path {...line} d="M12 47H88M36 47L50 87L64 47M29 28L36 47L50 28L64 47L71 28" stroke-width="4" /><path {...line} d="M50 6V15M22 12L27 18M78 12L73 18" stroke-width="4.4" /></>,
  // a wave and the sun
  olita: <><path {...line} d="M6 72C16 72 20 62 28 52C39 38 60 31 75 41C85 48 83 61 74 62C67 63 63 57 66 51C56 48 48 57 49 66C50 73 55 77 62 77H94" /><path {...line} d="M8 90C18 85 26 94 36 90C46 85 54 94 64 90C74 85 84 93 92 90" stroke-width="4.400" /><circle {...ink} cx="26" cy="24" r="8.500" /><path {...line} d="M26 6V9M44 24H41M8 24H11M39 11L37 13M13 11L15 13M13 37L15 35" stroke-width="4" /></>,
  // his shop
  tito: <><path {...line} d="M17 33L25 14H75L83 33" /><path {...ink} d="M15 32H85V37C85 49 68 49 67.500 38C67 49 50.500 49 50 38C49.500 49 33 49 32.500 38C32 49 15 49 15 37Z" /><path {...line} d="M22 50V86H78V50" /><rect {...ink} x="55" y="58" width="15" height="28" rx="2" /><rect {...line} x="31" y="59" width="15" height="13" rx="1.500" stroke-width="4" /></>,
};

/** What the stamp says one can talk about now (in capitals, up to 14 letters). */
export const TOPICS: Readonly<Record<string, string>> = {
  'robin-1': 'HELLO!', 'mimi-1': 'COLORS', 'castor-1': 'ONE, TWO, TEN', 'mora-1': 'FEELINGS', 'pino-1': 'MY FAMILY', 'luna-1': 'MY BODY', 'estela-1': 'WARM CLOTHES', 'tula-1': 'MY HOUSE',
  'coco-1': 'YUMMY FOOD', 'brisa-1': 'ANIMALS', 'cuarzo-1': 'BIG & SMALL', 'olita-1': 'JUMP! RUN!', 'tito-1': 'WHAT IS IT?',
  'mimi-2': 'SEVEN DAYS', 'tito-2': 'A, AN, THE', 'robin-2': 'TALENT SHOW', 'mora-2': 'PINK DRINK', 'castor-2': 'THERE IS…', 'pino-2': 'IN THE FOREST', 'tula-2': 'WHAT? WOW!', 'cuarzo-2': 'NO, I DON’T',
  'luna-2': 'WHAT TIME?', 'olita-2': 'I CAN LEARN', 'coco-2': 'ALWAYS SOUP', 'estela-2': 'FIRST PLACE', 'brisa-2': 'WEEKEND',
  'coco-3': 'MY LIST', 'castor-3': 'TURN IT ON', 'robin-3': 'IN CLASS', 'mimi-3': 'WHO? WHERE?', 'cuarzo-3': 'ROUND & BLUE', 'pino-3': 'AFTER SCHOOL', 'olita-3': 'TWO GEESE', 'tula-3': 'THIS & THAT',
  'estela-3': 'ARE THEY…?', 'mora-3': 'YESTERDAY', 'tito-3': 'SOME & ANY', 'luna-3': 'THE ODD ONE', 'brisa-3': 'TURN LEFT',
};
/** How they say their name in English. */
export const ENGLISH_NAMES: Partial<Record<NpcId, string>> = {
  tula: 'Tula', robin: 'Miss Robin', castor: 'Castor', luna: 'Doctor Luna', coco: 'Nana Coco', tito: 'Tito', brisa: 'Captain Brisa', mimi: 'Mimi', olita: 'Olita', pino: 'Pino', estela: 'Estela', cuarzo: 'Cuarzo', mora: 'Mora',
};
/** What each of them is: "I am a turtle." */
export const IS_A: Partial<Record<NpcId, readonly [a: 'a' | 'an', en: string, es: string]>> = {
  tula: ['a', 'turtle', 'tortuga'], robin: ['a', 'robin', 'petirrojo'], castor: ['a', 'beaver', 'castor'], luna: ['an', 'axolotl', 'ajolote'], coco: ['a', 'capybara', 'capibara'], tito: ['a', 'raccoon', 'mapache'],
  brisa: ['a', 'pelican', 'pelícano'], mimi: ['a', 'hummingbird', 'colibrí'], olita: ['a', 'puppy', 'perrito'], pino: ['a', 'little bear', 'osito'], estela: ['a', 'little sheep', 'borreguito'], cuarzo: ['an', 'armadillo', 'armadillo'],
  mora: ['a', 'skunk', 'zorrillo'],
};

const at = (a: number, r: number): string => `${(100 + Math.cos(a) * r).toFixed(1)} ${(100 + Math.sin(a) * r).toFixed(1)}`;
const TAU = Math.PI * 2;
/** A polygon with round corners. */
function polygon(n: number, R: number, round: number, turn = 0): string {
  const p = Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * TAU; return [100 + Math.cos(a) * R, 100 + Math.sin(a) * R] as const; });
  return p.map((q, i) => {
    const a = p[(i + n - 1) % n]!, b = p[(i + 1) % n]!, L = Math.hypot(a[0] - q[0], a[1] - q[1]);
    const u = [q[0] + ((a[0] - q[0]) * round) / L, q[1] + ((a[1] - q[1]) * round) / L], v = [q[0] + ((b[0] - q[0]) * round) / L, q[1] + ((b[1] - q[1]) * round) / L];
    return `${i ? 'L' : 'M'}${u[0]!.toFixed(1)} ${u[1]!.toFixed(1)}Q${q[0].toFixed(1)} ${q[1].toFixed(1)} ${v[0]!.toFixed(1)} ${v[1]!.toFixed(1)}`;
  }).join('') + 'Z';
}
/** Half circles all round, outwards. */
const scallops = (n: number, R: number): string => {
  const r = R * Math.sin(Math.PI / n) * 1.02;
  return Array.from({ length: n + 1 }, (_, i) => `${i ? `A${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ` : 'M'}${at((i / n) * TAU - Math.PI / 2, R)}`).join('') + 'Z';
};
const burst = (n: number, R: number, q: number): string => Array.from({ length: n * 2 }, (_, i) => `${i ? 'L' : 'M'}${at((i / (n * 2)) * TAU - Math.PI / 2, i % 2 ? q : R)}`).join('') + 'Z';

/** The edges, in a box of 200 × 200; the band with the words is always the same circle inside. */
export const EDGES: readonly string[] = [
  `M${at(0, 95)}A95 95 0 1 1 ${at(Math.PI, 95)}A95 95 0 1 1 ${at(0, 95)}Z`,
  scallops(20, 90),
  polygon(8, 101, 12, Math.PI / 8),
  burst(28, 97, 88),
  polygon(6, 107, 16, Math.PI / 6),
  scallops(9, 80),
  polygon(4, 124, 34, Math.PI / 4),
];
