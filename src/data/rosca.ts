/**
 * La Rosca de Reyes (docs/GAME_DESIGN.md "La Rosca de Reyes"): from Jan 5 to Jan 10 Nana Coco's long table waits on the
 * meadow across from the shops. The bread is adorned, baked, cut in equal parts as people arrive, and three little porcelain dolls hide in it.
 *
 * Ids are forever: a player's adorned bread is saved by the place of each topping in this list, the dolls by theirs.
 */
import type { NpcId } from '../core/types';
import type { RoscaTop } from './schema';

export const ROSCA_HOST: NpcId = 'coco';

/** The toppings, in the order of the buttons. `model`: its picture (`{ kind: 'model', model }`). */
export const ROSCA_TOPS: { id: RoscaTop; es: string; en: string; model: string }[] = [
  { id: 'cherry', es: 'cereza', en: 'cherry', model: 'rosca_top_cherry' },
  { id: 'red', es: 'ate rojo', en: 'red', model: 'rosca_top_red' },
  { id: 'green', es: 'ate verde', en: 'green', model: 'rosca_top_green' },
  { id: 'orange', es: 'naranja', en: 'orange', model: 'rosca_top_orange' },
  { id: 'fig', es: 'higo', en: 'fig', model: 'rosca_top_fig' },
  { id: 'sugar', es: 'azúcar', en: 'sugar', model: 'rosca_top_sugar' },
  { id: 'pink', es: 'azúcar rosa', en: 'pink sugar', model: 'rosca_top_pink' },
  { id: 'nut', es: 'nuez', en: 'nut', model: 'rosca_top_nut' },
];

/** The three little dolls, in the order in which they are found; each one is a keepsake for the casita. */
export const ROSCA_DOLLS: { item: string; name: string }[] = [
  { item: 'fu_rosca_doll_sol', name: 'Muñequito Sol' },
  { item: 'fu_rosca_doll_luna', name: 'Muñequito Luna' },
  { item: 'fu_rosca_doll_estrella', name: 'Muñequito Estrella' },
];

// ───────────────────────────── what is said ─────────────────────────────

/** Nana Coco, one bubble each. Everything here is said just as it is written: a recording is found by its exact text. */
export const ROSCA_SAY = {
  /** The very first one; another day; and when today's was already paid. */
  hello: '¡Llegaron los Reyes! ¿Hacemos una rosca para toda la isla?',
  day: '¡Hay masa fresca, corazón! ¿Hacemos la rosca de hoy?',
  again: 'El premio de hoy ya es tuyo. ¿Hacemos otra por puro gusto?',
  half: 'Aquí te guardé tu rosca. ¿Le seguimos?',

  adorn: 'Escoge un adorno y toca la masa. ¡Ponlos donde quieras!',
  same: 'Así te quedó la última vez. ¿La hacemos igual?',
  off: 'Toca lo que quieras quitar.',
  /** «Sorpréndeme» in a ring with no place left. */
  noRoom: 'Ya no cabe nada más. Quita algunos y yo relleno los huecos.',
  eight: '¡Ya va al horno cuando quieras! O ponle más.',
  full: '¡Qué preciosa quedó! ¿La metemos al horno?',

  hide: 'Tres muñequitos se esconden en la masa. ¡Y a girar!',
  bake: '¡Al horno! Mmm… ya huele a pan dulce.',
  first: '¡Salió doradita! El primer corte lo hago yo.',
  coming: '¡Mira quién llega!',
  right: ['¡Eso! Justo ahí.', '¡Muy bien, corazón!', '¡Qué buen ojo!', '¡Así, parejito!'],
  taken: 'Ahí ya hay un corte. Busca otro lugar.',
  /** A piece that already is what one gets; one mark away; two equal parts when three are needed. */
  enough: 'Ese pedazo ya es del tamaño justo. Corta uno más grande.',
  near: '¡Casi, casi! Es una marca de al lado.',
  two: 'Así quedan dos partes iguales… ¡pero somos tres!',

  noName: ['Esa no. Cuenta los pedazos de la rosca.', '¡Casi! Busca el dibujo con los mismos pedazos.', 'Mmm, esa no. ¿En cuántas partes está la rosca?'],
  noMany: ['Mira los dibujos: tienen que ocupar lo mismo.', '¡Casi! Compara tu dibujo con el de arriba.'],

  choose: 'Escoge tu pedazo. ¿Dónde estará el muñequito?',
  served: '¡A morder! Despacito… puede haber un muñequito.',
  mine: 'Te toca, corazón. ¡Muerde despacito!',
  notYet: 'Mmm… nada todavía. ¿Otra mordida?',
  found: '¡Un muñequito!',
  crumbs: '¡Pura miga! ¿Quién tendrá al muñequito?',
  /** (every doll is out already) */
  onlyBread: '¡Pura miga! Pero qué rica quedó, ¿verdad?',

  /** On the prize card. */
  invite: '¡Tú invitas los tamales el 2 de febrero! Yo te ayudo.',
  others: 'Los muñequitos salieron en otros pedazos. ¡Esta vez te invitan los tamales!',
  keep: '¡Ya tienes los tres! Este se queda conmigo para otra rosca.',
  fun: '¡Esta rosca fue por puro gusto! Tu premio de hoy ya lo tenías.',
  funFound: '¡Qué suerte! Este muñequito regresa a la masa: tu premio de hoy ya lo tenías.',
} as const;

const ONES = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho'];
/** Eight toppings at least; `n` are missing. */
export const roscaFew = (n: number): string => (n === 1 ? '¡Ya casi! Le falta un adorno para ir al horno.' : `Todavía le faltan ${ONES[n] ?? n} adornos para ir al horno.`);
export const roscaAsk = (people: number, more: boolean): string => `${more ? `¡Llegaron más! Ya somos ${people}` : `Somos ${people}`}. ¿Dónde corto para que queden ${people} partes iguales?`;
export const roscaDone = (people: number): string => `¡${people} partes iguales! A cada quien le toca lo mismo.`;
/** How to think about each step, when «Pista» is asked for. */
export const ROSCA_HINT: Record<number, string> = {
  2: 'La mitad está justo enfrente del primer corte.',
  3: 'Son 12 marcas para 3: a cada quien le tocan 4.',
  4: 'Corta cada mitad por en medio.',
  6: 'Corta cada pedazo por en medio.',
  8: 'Corta cada pedazo por en medio.',
};
/** A cut that leaves a piece of `a` marks and another of `b` (the drawing shows them). */
export const roscaUneven = (a: number, b: number, k: number): string => [
  `Quedaría un pedazo de ${Math.min(a, b)} y otro de ${Math.max(a, b)}: no son iguales.`,
  `Mira: uno de ${Math.max(a, b)} y otro de ${Math.min(a, b)}. ¿A quién le toca el chiquito?`,
][k % 2]!;
/** The same when the bread is for three: a third is not half of anything. `each`: the marks of one part, `got`: those of the smallest piece. */
export const roscaShare = (each: number, got: number): string => `A cada quien le tocan ${each} marcas, y ahí ${got === 1 ? 'queda 1' : `quedan ${got}`}.`;
/** «¡Hiciste un patrón! Cereza, azúcar, cereza, azúcar…» */
export function roscaPattern(unit: readonly RoscaTop[]): string {
  const names = unit.map(t => ROSCA_TOPS.find(x => x.id === t)!.es), said = (unit.length < 4 ? [...names, ...names] : names).join(', ');
  return `¡Hiciste un patrón! ${said[0]!.toUpperCase()}${said.slice(1)}…`;
}

// ───────────────────────────── the parts ─────────────────────────────

export type RoscaPart = 'half' | 'third' | 'quarter' | 'sixth' | 'eighth';
/** `n`: in how many equal parts the whole is. */
export const ROSCA_PARTS: Record<RoscaPart, { n: number; es: string; many: string; en: string; manyEn: string }> = {
  half: { n: 2, es: 'un medio', many: 'medios', en: 'one half', manyEn: 'halves' },
  third: { n: 3, es: 'un tercio', many: 'tercios', en: 'one third', manyEn: 'thirds' },
  quarter: { n: 4, es: 'un cuarto', many: 'cuartos', en: 'one quarter', manyEn: 'quarters' },
  sixth: { n: 6, es: 'un sexto', many: 'sextos', en: 'one sixth', manyEn: 'sixths' },
  eighth: { n: 8, es: 'un octavo', many: 'octavos', en: 'one eighth', manyEn: 'eighths' },
};
export const ROSCA_NAME = '¿Qué parte de la rosca es cada pedazo?';
export const roscaIs = (part: RoscaPart): string => `¡Sí! Cada pedazo es ${ROSCA_PARTS[part].es}.`;
/** The older players' last question: «¿Cuántos octavos hacen un cuarto?» */
export const roscaMany = (small: RoscaPart, big: RoscaPart): string => `¿Cuántos ${ROSCA_PARTS[small].many} hacen ${ROSCA_PARTS[big].es}?`;
export function roscaManyIs(small: RoscaPart, big: RoscaPart): { n: number; es: string; en: string } {
  const s = ROSCA_PARTS[small], b = ROSCA_PARTS[big], n = s.n / b.n, en = ['', 'One', 'Two', 'Three', 'Four'][n] ?? String(n);
  return { n, es: `¡Exacto! ${ONES[n]![0]!.toUpperCase()}${ONES[n]!.slice(1)} ${s.many} hacen ${b.es}.`, en: `${en} ${s.manyEn} make ${b.en}.` };
}

// ───────────────────────────── the guests ─────────────────────────────

/** What each friend says after a bite: only bread, or a doll. */
export const ROSCA_BITES: Partial<Record<NpcId, { none: string; found: string }>> = {
  coco: { none: '¡Esponjosita… y sin muñequito!', found: '¡Ay, qué alegría! ¡Me tocó a mí!' },
  tula: { none: 'Mmm… pura miga, y qué rica.', found: '¡Vaya, vaya! Un muñequito.' },
  robin: { none: 'Nothing! ¡Nada, pero delicioso!', found: 'A little doll! ¡Me tocó!' },
  castor: { none: 'Revisado paso a pasito: ¡nada!', found: '¡Manos a los tamales! ¡Me tocó!' },
  luna: { none: 'Dato curioso: ¡aquí no hay nada!', found: '¡Descubrimiento! ¡Un muñequito!' },
  tito: { none: '¡Nada brillante por aquí!', found: '¡Qué tesoro! ¡Me tocó a mí!' },
  brisa: { none: '¡Sin novedad a bordo!', found: '¡Muñequito a la vista!' },
  mimi: { none: '¡Zum, zum! ¡Me la acabé y nada!', found: '¡Zum! ¡Correo urgente: me tocó!' },
  olita: { none: '¡Nada! ¡Pero qué ola de sabor!', found: '¡Qué ola! ¡Un muñequito!' },
  pino: { none: 'Aaah… pura miga suavecita.', found: 'Shhh… aquí hay uno dormidito.' },
  estela: { none: 'Una, dos, tres mordidas… ¡y nada!', found: '¡Uno! ¡Conté un muñequito!' },
  cuarzo: { none: '¿Qué habrá adentro? ¡Más pan!', found: '¡Adentro había una sorpresa!' },
  mora: { none: '¡Blup! Ni un muñequito.', found: '¡Blup, blup, magia! ¡Me tocó!' },
};
/** The brothers and sisters, by turns. */
export const ROSCA_BITES_ANY = { none: ['Mmm… ¡nada!', '¡Pura miga!', '¡Nada, pero qué rico!'], found: '¡Me tocó! ¡Un muñequito!' } as const;

/** Every line above that a friend says aloud, as it is said (for the recordings: `who` null = the narrator, in English). */
export const ROSCA_LINES: { who: NpcId | null; lang: 'es' | 'en'; text: string }[] = [
  ...[
    ...Object.values(ROSCA_SAY).flat(), ...Array.from({ length: 8 }, (_, i) => roscaFew(i + 1)), roscaAsk(2, false), roscaAsk(3, false), roscaAsk(4, true), roscaAsk(6, true), roscaAsk(8, true),
    // (one mark away it is «¡Casi, casi!»)
    ...[1, 2, 3, 4, 5, 6].flatMap(a => [0, 1].map(k => roscaUneven(a, 16 - a, k))), ...[1, 2].flatMap(a => [0, 1].map(k => roscaUneven(a, 8 - a, k))), roscaShare(4, 1), roscaShare(4, 2),
    ...[2, 3, 4, 6, 8].map(roscaDone), ...new Set(Object.values(ROSCA_HINT)), ROSCA_NAME, ...(Object.keys(ROSCA_PARTS) as RoscaPart[]).map(roscaIs),
    roscaMany('eighth', 'quarter'), roscaMany('sixth', 'third'), roscaManyIs('eighth', 'quarter').es, roscaManyIs('sixth', 'third').es,
  ].map(text => ({ who: ROSCA_HOST, lang: 'es' as const, text })),
  ...Object.entries(ROSCA_BITES).flatMap(([who, l]) => [l!.none, l!.found].map(text => ({ who: who as NpcId, lang: 'es' as const, text }))),
  ...[...ROSCA_TOPS.map(t => t.en), ...Object.values(ROSCA_PARTS).map(p => p.en), roscaManyIs('eighth', 'quarter').en, roscaManyIs('sixth', 'third').en].map(text => ({ who: null, lang: 'en' as const, text })),
];
