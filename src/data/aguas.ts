/**
 * Puesto de Aguas Frescas, in words: the waters, how each order is asked for in Spanish and in English, what the
 * customer says when something is missing, the money, the secret recipes, the pieces of the stand and what Nana Coco and
 * the friends say. The rules are in src/core/aguas.ts, the numbers in CONFIG.aguas. Never telling the player's gender.
 *
 * `text` is what the card shows, `say` what is read aloud (fractions in words). Orders are made up in each game, so the
 * voice of the device reads them; what the friends and Nana Coco answer is recorded (`AGUA_LINES`).
 */
import { type Bill, type FlavorId, type GlassId, type Miss, type Order, type RecipeId, type StandId } from '../core/aguas';
import { englishNumber } from '../core/geodes';
import type { NpcId, ProfileStage } from '../core/types';

export const AGUAS_HOST: NpcId = 'coco';

// ───────────── the waters ─────────────

export interface AguaFlavor { es: string; en: string; color: string; /** The same water where the light goes through it. */ light: string }
export const AGUA_FLAVORS: Record<FlavorId, AguaFlavor> = {
  sandia: { es: 'sandía', en: 'watermelon', color: '#FF5D6E', light: '#FF9AA0' },
  limon: { es: 'limón', en: 'lime', color: '#A9DE58', light: '#DDF7A0' },
  mango: { es: 'mango', en: 'mango', color: '#FFAA28', light: '#FFD36B' },
  horchata: { es: 'horchata', en: 'horchata', color: '#FBEBCB', light: '#FFF9EA' },
  uva: { es: 'uva', en: 'grape', color: '#8A55CC', light: '#BC92F0' },
  fresa: { es: 'fresa', en: 'strawberry', color: '#FF76A6', light: '#FFB1CB' },
  jamaica: { es: 'jamaica', en: 'hibiscus', color: '#B3123F', light: '#E9496F' },
  pina: { es: 'piña', en: 'pineapple', color: '#FFDD3F', light: '#FFF08C' },
  naranja: { es: 'naranja', en: 'orange', color: '#FF8426', light: '#FFB566' },
  coco: { es: 'coco', en: 'coconut', color: '#EDF4FA', light: '#FFFFFF' },
  pepino: { es: 'pepino', en: 'cucumber', color: '#7CC68E', light: '#B7EBBF' },
  mora: { es: 'mora azul', en: 'blueberry', color: '#5673E4', light: '#93ABFF' },
};
const es = (f: FlavorId): string => AGUA_FLAVORS[f].es, en = (f: FlavorId): string => AGUA_FLAVORS[f].en;

// ───────────── how much of the glass ─────────────

export type Tell = 'words' | 'fraction' | 'decimal';
interface Said { text: string; say: string }
const both = (text: string): Said => ({ text, say: text });
const SIGN: Record<string, string> = { '1/2': '½', '1/3': '⅓', '2/3': '⅔', '1/4': '¼', '3/4': '¾' };
const PART: Record<string, string> = { '1/2': 'la mitad', '1/3': 'un tercio', '2/3': 'dos tercios', '1/4': 'un cuarto', '3/4': 'tres cuartos' };
const POINT: Record<string, string> = { '1/2': 'cero punto cinco', '1/4': 'cero punto veinticinco', '3/4': 'cero punto setenta y cinco' };
const PART_EN: Record<string, string> = { '1/2': 'half', '1/3': 'one third', '2/3': 'two thirds', '1/4': 'one quarter', '3/4': 'three quarters' };
/** 2 of 4 marks → "1/2"; a whole glass → "1". */
export const shareKey = (marks: number, parts: number): string => (marks >= parts ? '1' : marks * 2 === parts ? '1/2' : `${marks}/${parts}`);
/** "¾", "0.75" or "la mitad": what the card and the marks of the glass show. */
export function shareText(marks: number, parts: number, tell: Tell): Said {
  const k = shareKey(marks, parts);
  if (k === '1') return both(tell === 'words' ? 'todo el vaso' : 'el vaso lleno');
  if (tell === 'words') return both(PART[k]!);
  return tell === 'decimal' && POINT[k] ? { text: String(marks / parts), say: POINT[k] } : { text: SIGN[k]!, say: PART[k]! };
}

// ───────────── an order ─────────────

const listEs = (a: string[]): string => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} y ${a[a.length - 1]}`);
const listEn = (a: string[]): string => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const PLACE = ['abajo', 'en medio', 'arriba'], PLACE_EN = ['at the bottom', 'in the middle', 'on top'];
const placeOf = (i: number, n: number): number => (i === 0 ? 0 : i === n - 1 ? 2 : 1);

/** One piece for each water, from the bottom up. */
function watersEs(o: Order, tell: Tell): Said[] {
  const n = o.pours.length, first = o.pours[0]!;
  if (n === 1) {
    const k = shareKey(first.marks, o.parts), s = shareText(first.marks, o.parts, tell), of = `de ${es(first.flavor)}`;
    if (k === '1') return [both(`un vaso lleno ${of}`)];
    return [k === '1/2' && tell !== 'decimal' ? both(`medio vaso ${of}`) : { text: `${s.text} de vaso ${of}`, say: `${s.say} de vaso ${of}` }];
  }
  return o.pours.map((p, i) => {
    const s = shareText(p.marks, o.parts, tell), of = `de ${es(p.flavor)} ${PLACE[placeOf(i, n)]}`;
    return { text: `${tell === 'words' ? 'mitad' : s.text} ${of}`, say: `${s.say === 'la mitad' ? 'mitad' : s.say} ${of}` };
  });
}
/** `iceMay`: in this game some want ice, so no ice is said as well. */
function restEs(o: Order, iceMay: boolean): string {
  const with_: string[] = [];
  if (o.ice) with_.push(o.ice === 1 ? '1 hielo' : `${o.ice} hielos`);
  if (o.slices) with_.push(o.slices === 1 ? '1 rodaja' : `${o.slices} rodajas`);
  if (o.straw) with_.push('popote');
  if (o.umbrella) with_.push('sombrillita');
  return (!o.ice && iceMay ? ', sin hielo' : '') + (with_.length ? `, con ${listEs(with_)}` : '');
}
/** How a friend begins: `~` is the order itself. */
const ASK = ['¡Hola! Quiero ~, por favor.', 'Se me antoja ~.', '¿Me das ~?', 'Hoy quiero ~.', 'Para mí, ~, por favor.', '¡Qué calor! Dame ~, por favor.'];
export function orderEs(o: Order, tell: Tell, iceMay: boolean, n = 0): Said {
  const w = watersEs(o, tell), rest = restEs(o, iceMay), ask = ASK[((n % ASK.length) + ASK.length) % ASK.length]!;
  return { text: ask.replace('~', () => listEs(w.map(p => p.text)) + rest), say: ask.replace('~', () => listEs(w.map(p => p.say)) + rest) };
}

function watersEn(o: Order): string[] {
  const n = o.pours.length, first = o.pours[0]!, k = shareKey(first.marks, o.parts);
  if (n === 1) return [`${k === '1' ? 'a full glass' : k === '1/2' ? 'half a glass' : `${PART_EN[k]} of a glass`} of ${en(first.flavor)} water`];
  return o.pours.map((p, i) => `${PART_EN[shareKey(p.marks, o.parts)]} ${en(p.flavor)} ${PLACE_EN[placeOf(i, n)]}`);
}
const upTo = ['no', 'one', 'two', 'three', 'four', 'five'];
const iceEn = (n: number): string => (n ? `${upTo[n]} ice ${n === 1 ? 'cube' : 'cubes'}` : 'no ice'), sliceEn = (n: number): string => `${upTo[n]} fruit ${n === 1 ? 'slice' : 'slices'}`;
const ASK_EN = ['Hello! Can I have ~, please?', 'I would like ~, please.', 'Hi! I want ~, please.', 'Can I get ~, please?'];
export function orderEn(o: Order, iceMay: boolean, n = 0): string {
  const rest = [...(o.ice || iceMay ? [iceEn(o.ice)] : []), ...(o.slices ? [sliceEn(o.slices)] : []), ...(o.straw ? ['a straw'] : []), ...(o.umbrella ? ['a little umbrella'] : [])];
  return ASK_EN[((n % ASK_EN.length) + ASK_EN.length) % ASK_EN.length]!.replace('~', () => listEn(watersEn(o)) + (rest.length ? `, with ${listEn(rest)}` : ''));
}

/** The pieces of an English order with what they mean, for a tap on "¿Qué dice?". */
export function orderWords(o: Order, tell: Tell, iceMay: boolean): { en: string; es: string }[] {
  const mine = watersEs(o, tell);
  return [
    ...watersEn(o).map((e, i) => ({ en: e, es: mine[i]!.text })),
    ...(o.ice || iceMay ? [{ en: iceEn(o.ice), es: o.ice ? (o.ice === 1 ? '1 hielo' : `${o.ice} hielos`) : 'sin hielo' }] : []),
    ...(o.slices ? [{ en: sliceEn(o.slices), es: o.slices === 1 ? '1 rodaja de fruta' : `${o.slices} rodajas de fruta` }] : []),
    ...(o.straw ? [{ en: 'a straw', es: 'un popote' }] : []), ...(o.umbrella ? [{ en: 'a little umbrella', es: 'una sombrillita' }] : []),
  ];
}

// ───────────── what is missing ─────────────

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
const quote = (s: string): string => `«${cap(s)}»`;
/** What the customer says about a glass that is not what they asked for. After an order in English it also says what the word means. */
export function missText(m: Miss, o: Order, tell: Tell, lang: 'es' | 'en'): Said {
  const english = lang === 'en';
  switch (m.what) {
    case 'other': return both(`Aquí hay agua de ${es(m.flavor)}, y yo no pedí esa.`);
    case 'lacks': return both(english && en(m.flavor) !== es(m.flavor) ? `Pedí ${quote(en(m.flavor))}: es agua de ${es(m.flavor)}.` : `Le falta el agua de ${es(m.flavor)}.`);
    case 'upside': {
      // (the whole order, not only the bottom: with three waters, or one poured twice, the bottom may be the right one)
      const n = o.pours.length, all = listEs(o.pours.map((p, i) => `${es(p.flavor)} ${PLACE[placeOf(i, n)]}`));
      return both(english ? `${quote('at the bottom')} es abajo y ${quote('on top')} es arriba: ${all}.` : `Van en otro orden: ${all}.`);
    }
    case 'amount': {
      const want = shareText(m.want, o.parts, tell), got = shareText(m.got, o.parts, tell), k = shareKey(m.want, o.parts);
      if (english) { const w = k === '1' ? 'a full glass' : PART_EN[k]!; return { text: `${quote(w)} es ${want.text}. Aquí hay ${got.text}.`, say: `${quote(w)} es ${want.say}. Aquí hay ${got.say}.` }; }
      return { text: `De ${es(m.flavor)} quiero ${want.text}. Aquí hay ${got.text}.`, say: `De ${es(m.flavor)} quiero ${want.say}. Aquí hay ${got.say}.` };
    }
    case 'ice': return both(countMiss(english ? iceEn(m.want) : null, m.want, m.got, ['hielo', 'hielos'], 'Lo quiero sin hielo.', '«No ice» es sin hielo.', 'No trae hielo.'));
    case 'slices': return both(countMiss(english && m.want ? sliceEn(m.want) : null, m.want, m.got, ['rodaja', 'rodajas'], 'No pedí rodajas.', 'No pedí rodajas.', 'No trae rodajas.'));
    case 'straw': return both(m.want ? (english ? '«A straw» es un popote. ¿Me pones uno?' : 'Me falta mi popote.') : 'No pedí popote.');
    case 'umbrella': return both(m.want ? (english ? '«A little umbrella» es una sombrillita. ¿Me pones una?' : 'Me falta mi sombrillita.') : 'No pedí sombrillita.');
  }
}
function countMiss(word: string | null, want: number, got: number, [one, many]: readonly [string, string], none: string, noneEn: string, empty: string): string {
  if (!want) return word ? noneEn : none;
  const w = `${want} ${want === 1 ? one : many}`, g = got ? `Aquí hay ${got}.` : empty;
  return word ? `${quote(word)} ${want === 1 ? 'es' : 'son'} ${w}. ${g}` : `Pedí ${w}. ${g}`;
}

// ───────────── the money ─────────────

/** 12.5 → "$12.50", 12 → "$12". */
export const pesos = (n: number): string => `$${n % 1 ? n.toFixed(2) : n}`;
/** The same, said: "12 pesos con 50 centavos", "50 centavos". */
export const pesosSay = (n: number): string => { const w = Math.floor(n), half = n % 1 !== 0; return !w && half ? '50 centavos' : `${w} ${w === 1 ? 'peso' : 'pesos'}${half ? ' con 50 centavos' : ''}`; };

/** The question of the money panel. */
export function billAsk(b: Bill): Said {
  const p = pesos, s = pesosSay;
  switch (b.kind) {
    case 'none': return { text: `Son ${p(b.total)}.`, say: `Son ${s(b.total)}.` };
    case 'count': return both('¿Cuánto dinero hay aquí?');
    case 'take': return { text: `Cuesta ${p(b.total)}. Toma lo justo.`, say: `Cuesta ${s(b.total)}. Toma lo justo.` };
    case 'change': return { text: `Cuesta ${p(b.total)} y paga con ${p(b.paid[0]!)}. ¿Cuánto le das de cambio?`, say: `Cuesta ${s(b.total)} y paga con ${s(b.paid[0]!)}. ¿Cuánto le das de cambio?` };
    case 'sum': return both('¿Cuánto es todo?');
    case 'times': return { text: `Quiere ${b.glasses} vasos iguales. Cada uno cuesta ${p(b.each)}. ¿Cuánto es todo?`, say: `Quiere ${b.glasses} vasos iguales. Cada uno cuesta ${s(b.each)}. ¿Cuánto es todo?` };
    case 'off': return { text: `Cuesta ${p(b.each)} y hoy hay ${b.off}% de descuento. ¿Cuánto paga?`, say: `Cuesta ${s(b.each)} y hoy hay ${b.off} por ciento de descuento. ¿Cuánto paga?` };
    case 'english': return both(billEn(b));
  }
}
const dollars = (n: number): string => `${englishNumber(n)} ${n === 1 ? 'peso' : 'pesos'}`;
export const billEn = (b: Bill): string => `It costs ${dollars(b.total)}. I pay with ${dollars(b.paid[0]!)}. How much is my change?`;
/** What an answer says on its button. */
export const optionText = (b: Bill, n: number): string => (b.kind === 'english' ? dollars(n) : pesos(n));

/** The operation, shown after an answer that was not right (`lines`: those of the board, `priceLines`). */
export function billHow(b: Bill, lines: readonly number[] = []): string {
  const p = pesos;
  switch (b.kind) {
    case 'count': return `${b.paid.map(p).join(' + ')} = ${p(b.total)}`;
    case 'change': case 'english': return `${p(b.paid[0]!)} − ${p(b.total)} = ${p(b.paid[0]! - b.total)}`;
    case 'sum': return `${lines.map(p).join(' + ')} = ${p(b.total)}`;
    case 'times': return `${b.glasses} × ${p(b.each)} = ${p(b.total)}`;
    case 'off': { const cut = b.each - b.total; return b.off === 50 ? `La mitad de ${p(b.each)} es ${p(b.total)}.` : b.off === 25 ? `25% es la cuarta parte: ${p(cut)}. ${p(b.each)} − ${p(cut)} = ${p(b.total)}` : `10% de ${p(b.each)} es ${p(b.each / 10)}. ${b.off === 20 ? `El doble es ${p(cut)}. ` : ''}${p(b.each)} − ${p(cut)} = ${p(b.total)}`; }
    default: return '';
  }
}
/** Coins that do not make the amount yet, or go over it. */
export const buildMiss = (b: Bill, has: number): string => { const t = b.build?.target ?? 0; return has < t ? `Llevas ${pesos(has)}. ¡Falta un poquito!` : `Llevas ${pesos(has)}. Es más de lo que va.`; };

// ───────────── levels, recipes, the stand ─────────────

export const AGUA_LEVELS: Record<ProfileStage, readonly string[]> = {
  peque: ['Vasos llenos', 'Contar monedas', 'Lleno o a la mitad', 'Mitad y mitad', 'Pedidos en inglés', 'Dar cambio de $10', 'Sumar la cuenta', 'Dar cambio de $20', 'Mitades en inglés', 'La hora del calor'],
  grande: ['Cuartos de vaso', 'Tres sabores', 'Pedidos en inglés', 'Vasos iguales', 'Tercios de vaso', 'Precios con centavos', 'Con punto decimal', 'Descuentos', 'Todo en inglés', 'La hora del calor'],
};
export const AGUA_RECIPES: Record<RecipeId, { name: string; hint: string; line: string }> = {
  atardecer: { name: 'Atardecer en la playa', hint: 'Mango con algo rojo y dulce.', line: '¡Sabe a las seis de la tarde!' },
  sirena: { name: 'Cola de sirena', hint: 'Uva con algo muy ácido.', line: 'Dicen que la inventó una sirena con sed.' },
  nube: { name: 'Nube en un vaso', hint: 'Dos aguas blancas juntas.', line: 'Tan suave que casi flota.' },
  volcan: { name: 'Volcán dormido', hint: 'Una flor roja y una fruta redonda.', line: '¡Parece lava, pero está bien fría!' },
  selva: { name: 'Fiesta en la selva', hint: 'Piña con algo blanco.', line: 'Con sombrillita sabe mejor.' },
  dragon: { name: 'Jugo de dragón', hint: 'Dos aguas verdes y una con corona.', line: 'Verde y valiente. ¡Grrr!' },
  unicornio: { name: 'Sueño de unicornio', hint: 'Fresa, mora azul y arroz con canela.', line: 'Se toma con los ojos cerrados.' },
  galaxia: { name: 'Galaxia', hint: 'Las dos moradas y una nube.', line: 'Si miras bien, adentro hay estrellas.' },
};
export const AGUA_STAND: Record<StandId, { name: string; line: string }> = {
  papel: { name: 'Papel picado', line: 'Baila cuando pasa el viento.' }, macetas: { name: 'Macetas con flores', line: 'Las abejas ya son clientas.' },
  letrero: { name: 'Letrero pintado', line: 'Se ve desde el muelle.' }, luces: { name: 'Focos de colores', line: 'Se prenden cuando oscurece.' },
  mesitas: { name: 'Mesitas con sombrilla', line: 'Para tomarse el agua sin prisa.' }, toldo: { name: 'Toldo nuevo', line: 'Rayas grandes y sombra fresca.' },
  azulejos: { name: 'Azulejos pintados', line: 'Cada uno con su flor.' }, fuente: { name: 'Fuente de agua', line: 'Hace glu, glu, glu todo el día.' },
};
export const AGUA_GLASSES: Record<GlassId, string> = { clasico: 'Clásico', rayas: 'De rayas', tarro: 'Tarro con asa', tulipan: 'Tulipán', estrellas: 'Con estrellas', gatito: 'Con orejitas' };

// ───────────── Nana Coco and the friends ─────────────

export const AGUA_SAY = {
  first: 'Te presto mi puesto. Tú sirves, y yo cuido que no falte nada.',
  hello: ['¡Qué bueno que llegas! Ya hay fila.', 'Las frutas están recién cortadas. ¿Abrimos?', 'Con este calor, todos quieren agua fresca.', 'Ya lavé los vasos. ¡Brillan de limpios!'],
  /** The level was won. */
  praise: ['¡Nadie se fue con sed! Qué buen trabajo.', '¡Mira qué contentos se fueron todos!', 'Sirves igualito que mi abuela. ¡Y ella era la mejor!', '¡Cuentas claras y agua fresca! Así se hace.'],
  /** Not won: it can be tried again; what was sold stays in the piggy bank. */
  kind: ['La próxima sale mejor. Las monedas ya están en la alcancía.', 'A mí también se me voltean los vasos. ¡Otra vez!', 'Con calma y sin prisa. Aquí nadie se enoja.'],
  /** Something new was bought for the stand. */
  bought: ['¡Ay, qué bonito quedó nuestro puesto!', '¡Mira nada más! Van a venir de todas las islas.'],
  /** A secret recipe. */
  recipe: '¡Esa receta era un secreto! La apunto en mi cuaderno.',
  mix: 'Inventa la que quieras. Yo la pruebo.',
  yum: ['¡Qué rica! Esa no la conocía.', 'Mmm… rara y rica. ¡Como yo!', '¡Me gusta! Sabe a vacaciones.'],
} as const;

/** What a friend says when their glass is just as they asked. */
export const AGUA_THANKS: Partial<Record<NpcId, readonly [string, string]>> = {
  tula: ['¡Qué rica! Sabe a cuento con final feliz.', 'Gracias. La voy a tomar a sorbitos, página por página.'],
  robin: ['Delicious! ¡Eso quiere decir delicioso!', 'Thank you! Te ganaste una estrellita.'],
  castor: ['¡Perfecta! Ni una gota chueca.', 'Bien medida y bien servida. ¡Así me gusta!'],
  luna: ['¡Fascinante! El hielo flota. ¡Siempre flota!', 'Gracias. La tomaré por la ciencia… y por la sed.'],
  tito: ['¡Qué ricura! Cuesta poquito y sabe a mucho.', '¡Uy! Con esto vendo el doble en la tarde.'],
  brisa: ['¡Ajá! Con esta agua subo hasta las nubes.', '¡Bien fría! Allá arriba nadie sirve así.'],
  mimi: ['¡Gracias! Me la tomo rápido, que traigo cartas.', '¡Llegó mi pedido, y sin estampilla!'],
  olita: ['¡Splash! ¡Digo… gracias!', 'Hace burbujitas, igual que mi poza.'],
  pino: ['Había una vez un vaso… ¡y ya se acabó!', 'Gracias. Voy a contar esto junto a la fogata.'],
  estela: ['¡Brrr! Está fría como mi cumbre. ¡Me encanta!', 'La noche se ve mejor con agua fresca.'],
  cuarzo: ['¡Qué colores! Parece una geoda que se toma.', 'Mmm… gracias. ¿Los hielos también son cristales?'],
  mora: ['¡Sin caldero y sin humo! ¿Cómo le haces?', 'Mejor que mis pociones. Pero no les digas.'],
};
/** The thanks of an animal without lines of their own (somebody of the family). */
export const AGUA_THANKS_ANY = ['¡Qué rica! ¡Gracias!', '¡Está bien fría! ¡Mmm!'] as const;

// ───────────── for the list of lines to record (tools/voces/lines.ts) ─────────────

/** What is said in the voice of somebody of the island. */
export const AGUA_LINES: { who: NpcId; text: string }[] = [
  ...(Object.values(AGUA_SAY).flat() as string[]).map(text => ({ who: AGUAS_HOST, text })),
  ...Object.values(AGUA_RECIPES).map(r => ({ who: AGUAS_HOST, text: r.line })),
  ...(Object.entries(AGUA_THANKS) as [NpcId, readonly string[]][]).flatMap(([who, list]) => list.map(text => ({ who, text }))),
];

// ───────────── words of the screen itself (src/ui/screens/Aguas.tsx) ─────────────

export const AGUA_UI = {
  open: '¡Abrir el puesto!', stand: 'Mi puesto', glasses: 'Vasos', mix: 'Inventa tu agua', words: '¿Qué dice?', wordsOff: 'Pedido',
  coming: 'Ahí viene…', hold: 'Deja el dedo en un frasco', full: '¡Ya está lleno!', empty: 'Vaciar', serve: '¡Listo!',
  charge: 'Cobrar', change: 'Dar cambio', plate: 'Toca las monedas', plateFull: 'Ya no caben. Prueba con una más grande.', on: (n: number) => `Llevas ${pesos(n)}`, exact: '¡Justo!', pays: 'Paga con', costs: 'Cuesta',
  closed: '¡Puesto cerrado!', good: '¡Buen trabajo!', customers: 'clientes', hearts: 'corazones', saved: 'en la alcancía', need: (n: number) => `Con ${n} corazones ganas el nivel`,
  put: 'Poner', use: 'Usar', using: 'En uso', yours: '¡Ya está en tu puesto!', missing: (n: number) => `Te faltan ${pesos(n)}`, ask: (n: number) => `¿Comprar por ${n} perlas?`, fewPearls: (n: number) => `Te faltan ${n} perlas`,
  fruits: 'Otras frutas', pick: 'Elige cuatro aguas', pickDone: '¡Estas!', taste: 'Probar', again: 'Otra mezcla', book: 'Recetas secretas', bookShort: 'Recetas', found: (n: number, of: number) => `${n} de ${of}`, invented: '¡Agua inventada!', known: 'Ya está en tu cuaderno',
} as const;
/** What was not right the first time, in a few words, for the list at the end: what it was about and how it should have been. */
export function missShort(m: Miss, o: Order, tell: Tell, lang: 'es' | 'en'): string {
  const also = (word: string): string => (lang === 'en' ? ` (${word})` : '');
  switch (m.what) {
    case 'other': return `Sin agua de ${es(m.flavor)}${also(`no ${en(m.flavor)}`)}`;
    case 'lacks': return `Con agua de ${es(m.flavor)}${lang === 'en' && en(m.flavor) !== es(m.flavor) ? also(en(m.flavor)) : ''}`;
    case 'upside': return `Abajo, ${es(m.bottom)}${also('at the bottom')}`;
    case 'amount': { const k = shareKey(m.want, o.parts); return `${cap(es(m.flavor))}: ${shareText(m.want, o.parts, tell).text}${also(k === '1' ? 'a full glass' : PART_EN[k]!)}`; }
    case 'ice': return `${m.want ? `${m.want} ${m.want === 1 ? 'hielo' : 'hielos'}` : 'Sin hielo'}${also(iceEn(m.want))}`;
    case 'slices': return `${m.want ? `${m.want} ${m.want === 1 ? 'rodaja' : 'rodajas'}` : 'Sin rodajas'}${also(m.want ? sliceEn(m.want) : 'no slices')}`;
    case 'straw': return m.want ? `Con popote${also('a straw')}` : 'Sin popote';
    case 'umbrella': return m.want ? `Con sombrillita${also('a little umbrella')}` : 'Sin sombrillita';
  }
}
