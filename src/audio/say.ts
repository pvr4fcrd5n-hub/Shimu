/**
 * How a line is said: what is given to the voice to read, with every number and sign in words
 * ("49 + 11 = 60" → "Cuarenta y nueve más once es igual a sesenta."). A voice reads figures its own way
 * ("19,704" as "diecinueve coma…"), so nothing is left to it.
 *
 * `sayLine(text, lang)` → { said, from }: the text to read and, for each of its words, which word of the
 * line it stands for (as the game counts them: letters or figures in a row), or −1 for a word of a sign.
 *
 * Pure and without imports: the game (./natural.ts) and the tools of the recordings (tools/voces) use it.
 */

type Lang = 'es' | 'en';
type Form = 'one' | 'm' | 'f';

// ───────────── numbers ─────────────

const ES = 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve'.split(' ');
const ES_TENS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const ES_HUNDREDS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
const EN = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

/** `form`: 'one' alone (uno), 'm' before a masculine noun (un), 'f' before a feminine one (una, doscientas). */
export function numberEs(n: number, form: Form = 'one'): string {
  const last = (w: string): string => (form === 'one' ? w : form === 'f' ? w.replace(/uno$/, 'una') : w.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un'));
  if (n < 30) return last(ES[n]);
  if (n < 100) return ES_TENS[Math.floor(n / 10)] + (n % 10 ? ` y ${last(ES[n % 10])}` : '');
  if (n === 100) return 'cien';
  if (n < 1000) return (form === 'f' ? ES_HUNDREDS[Math.floor(n / 100)].replace(/os$/, 'as') : ES_HUNDREDS[Math.floor(n / 100)]) + (n % 100 ? ` ${numberEs(n % 100, form)}` : '');
  if (n < 1e6) { const k = Math.floor(n / 1000); return (k === 1 ? 'mil' : `${numberEs(k, form === 'f' ? 'f' : 'm')} mil`) + (n % 1000 ? ` ${numberEs(n % 1000, form)}` : ''); }
  throw new Error(`a number too large to say: ${n}`);
}
export function numberEn(n: number): string {
  if (n < 20) return EN[n];
  if (n < 100) return EN_TENS[Math.floor(n / 10)] + (n % 10 ? `-${EN[n % 10]}` : '');
  if (n < 1000) return `${EN[Math.floor(n / 100)]} hundred` + (n % 100 ? ` and ${numberEn(n % 100)}` : '');
  if (n < 1e6) return `${numberEn(Math.floor(n / 1000))} thousand` + (n % 1000 ? ` ${numberEn(n % 1000)}` : '');
  throw new Error(`a number too large to say: ${n}`);
}

/** The nouns the lines count that are feminine ("1 concha" → "una concha"). */
const FEMININE = new Set(('concha flor fruta pluma piña manzana roja verde galleta canica estampa estrella piedra bolsa fresa mesa silla cesta cubeta maceta hilera palmera caja fila nieve '
  + 'lancha persona tabla perla página centena decena vez veces vuelta rebanada parte cifra canasta hora luna noche moneda carta vela letra palabra semana unidad').split(' ').flatMap(w => [w, `${w}s`, `${w}es`]));
const MASCULINE = new Set(('coco honguito cristal cristales libro libros pan panes niño niños dedo dedos pez peces mango mangos paso pasos día días minuto minutos metro metros grupo grupos plato platos amigo amigos '
  + 'peso pesos viaje viajes millón millones caracol caracoles número números año años lugar lugares punto puntos').split(' '));
/** (a noun of a task a parent typed, by its ending: "1 taza", "1 cuento"; short words and these are no nouns) */
const NO_NOUN = /^(?:para|hasta|contra|como|pero|cuando|solo|cada|entonces|menos|era|sería|quedan?|sobra|falta|suma|resta)$/;
const formBefore = (word: string): Form => (FEMININE.has(word) ? 'f' : MASCULINE.has(word) ? 'm' : word.length < 4 || NO_NOUN.test(word) ? 'one' : /as?$/.test(word) ? 'f' : /os?$/.test(word) ? 'm' : 'one');
const PART: Record<string, string> = { 2: 'medio', 3: 'tercio', 4: 'cuarto', 5: 'quinto', 6: 'sexto', 7: 'séptimo', 8: 'octavo', 9: 'noveno', 10: 'décimo', 12: 'doceavo' };
const PART_EN: Record<string, string> = { 2: 'half', 3: 'third', 4: 'quarter', 5: 'fifth', 6: 'sixth', 7: 'seventh', 8: 'eighth', 9: 'ninth', 10: 'tenth', 12: 'twelfth' };

const SIGNS: Record<Lang, Record<string, string>> = {
  es: { '×': 'por', '+': 'más', '−': 'menos', '÷': 'entre', '=': 'es igual a', '>': 'es mayor que', '<': 'es menor que' },
  en: { '×': 'times', '+': 'plus', '−': 'minus', '÷': 'divided by', '=': 'equals', '>': 'is greater than', '<': 'is less than' },
};

const WORD = /[\p{L}\p{N}]+/gu;
/** How many words (runs of letters and figures) a text has. */
export const countWords = (s: string): number => (s.match(WORD) ?? []).length;
const int = (s: string): number => Number(s.replace(/,/g, ''));

/** How a number or an hour in words begins, in English. */
const IN_WORDS = new Set([...EN, ...EN_TENS, 'quarter', 'half']);

/** The parts of a line that are not said as they are written, first match first. Each is given what it
 * matched, its groups and the line before and after, and returns what is said (null: not here). */
type Rule = [RegExp, (...m: string[]) => string | null];
const RULES: Record<Lang, Rule[]> = {
  es: [
    // "A > B: A es mayor que B" and "A < B: B es mayor que A" say the same twice
    [/^([\d,]+) [><] ([\d,]+): (?=(?:\1 es m\w+ que \2|\2 es m\w+ que \1))/, () => ''],
    // "2 = two": the figure, a rest, the word
    [/^(\d+) = (?=[a-z])/, (m, n) => `${numberEs(int(n))}: `],
    [/(\d{1,2}):(\d\d)(?!\d)/, (m, h, min, before) => {
      const hour = numberEs(+h).replace(/uno$/, 'una'), said = `${hour}${+min ? ` ${numberEs(+min)}` : ' en punto'}`;
      return /\blas? $/i.test(before) ? said : `${+h === 1 ? 'la' : 'las'} ${said}`;
    }],
    [/(\d+)\/(\d+)/, (m, a, b) => (PART[b] ? `${numberEs(+a, 'm')} ${PART[b]}${+a > 1 ? 's' : ''}` : `${numberEs(+a)} sobre ${numberEs(+b)}`)],
    [/(\d+)D\b/, (m, n) => `${numberEs(+n)} D`],
    // a square of a map: "B3"
    [/(\p{Lu})(\d{1,2})(?![\p{L}\p{N}])/u, (m, letter, n, before) => (/[\p{L}\p{N}]$/u.test(before) ? null : `${letter} ${numberEs(+n)}`)],
    // a list with numbers: "1. Lee… 2. Busca…"
    [/(\d+)\. (?=\p{Lu})/u, (m, n, before) => (before && !/[.:] $/.test(before) ? null : `${numberEs(+n)}: `)],
    [/\d{1,3}(?:,\d{3})+(?!\d)|\d+/, (m, before, after) => {
      const n = int(m), next = after.match(/^ (\p{L}+)/u)?.[1]?.toLowerCase() ?? '';
      if (/\blas? $/i.test(before)) return numberEs(n, 'f');
      if (/^ de \d+ partes/.test(after)) return numberEs(n, 'f');
      return numberEs(n, formBefore(next));
    }],
    [/ → /, () => ': '],
    [/ \/ /, () => ', '],
  ],
  en: [
    // "14 fourteen", "3:20 twenty past three", "fourteen equals 14": the words are enough
    [/\d+(?::\d\d)? (?=[a-z-]+(?: [a-z-]+)*(?:,|$))/, (m, before, after) => (IN_WORDS.has(after.match(/^[a-z]+/)?.[0] ?? '-') ? '' : null)],
    [/ equals \d+/, () => ''],
    [/(\d{1,2}):(\d\d)(?!\d)/, (m, h, min) => `${numberEn(+h)} ${+min ? (+min < 10 ? 'oh ' : '') + numberEn(+min) : "o'clock"}`],
    [/(\d+)\/(\d+)/, (m, a, b) => (PART_EN[b] ? `${numberEn(+a)} ${+a > 1 ? PART_EN[b].replace(/f$/, 've') + 's' : PART_EN[b]}` : `${numberEn(+a)} over ${numberEn(+b)}`)],
    [/\d{1,3}(?:,\d{3})+(?!\d)|\d+/, m => numberEn(int(m))],
  ],
};

const EMOJI = /\s*[\p{Extended_Pictographic}\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]+/gu;

export function sayLine(text: string, lang: Lang): { said: string; from: number[] } {
  // what does not sound at all, and «fourTEEN», which would be spelled out
  let left = text.replace(EMOJI, '').replace(/\b(?:[a-z]+[A-Z]{2,}|[A-Z]{2,}[a-z]+)\b/g, w => w.toLowerCase()).replace(/(^|\s)-(?=(?:teen|ty)\b)/g, '$1').replace(/(\S.*\S|\S+) \(\1\)/, '$1').replace(/[^\S\n]+/g, ' ').trim();
  // (a repeated word in brackets is the only thing above that takes words away; they are its last ones)
  const dropped = countWords(text) - countWords(left), dropAt = dropped ? countWords(text.slice(0, text.indexOf('('))) : 0;
  const parts: { said: string; from: number; words?: number }[] = [];
  let word = 0, before = '';
  const plain = (s: string): void => { for (const m of s.matchAll(/[\p{L}\p{N}]+|[^\p{L}\p{N}]+/gu)) parts.push(/^[\p{L}\p{N}]/u.test(m[0]) ? { said: m[0], from: word++ } : { said: m[0], from: -1 }); };
  while (left) {
    let hit: { at: number; len: number; said: string } | null = null;
    for (const [re, say] of RULES[lang]) {
      const g = new RegExp(re.source, re.flags.replace('g', '') + 'g');
      // (only where the rest of the line begins: ^ means the line's start)
      if (re.source.startsWith('^') && before) continue;
      for (const m of left.matchAll(g)) {
        const said = say(...m.filter(x => typeof x === 'string'), before + left.slice(0, m.index), left.slice(m.index + m[0].length));
        if (said === null) continue;
        if (!hit || m.index < hit.at) hit = { at: m.index, len: m[0].length, said };
        break;
      }
    }
    if (!hit) { plain(left); break; }
    plain(left.slice(0, hit.at));
    const was = left.slice(hit.at, hit.at + hit.len), n = countWords(was);
    // (a figure that begins a sentence begins it as a word)
    if (hit.said && /^\d/.test(was) && /(?:^|[.!?][»)]? )[¡¿«(—]*$/.test(parts.map(p => p.said).join(''))) hit.said = hit.said[0].toUpperCase() + hit.said.slice(1);
    if (hit.said) parts.push({ said: hit.said, from: n ? word : -1, words: n });
    word += n; before += left.slice(0, hit.at + hit.len); left = left.slice(hit.at + hit.len);
  }
  let said = '';
  const from: number[] = [];
  for (const p of parts) {
    let s = p.said;
    if (p.from < 0) s = s.replace(/ ([×+−÷=><]) /g, (m, c) => ` ${SIGNS[lang][c]} `);
    // each word said stands for its word in the line (the last one, when it takes more words to say it)
    (s.match(WORD) ?? []).forEach((w, i) => { const at = p.from < 0 ? -1 : p.words ? Math.min(p.from + i, p.from + p.words - 1) : p.from; from.push(at < 0 ? -1 : at >= dropAt && dropped ? at + dropped : at); });
    said += s;
  }
  said = said.replace(/[^\S\n]+/g, ' ').replace(/ +([,.:;])/g, '$1').trim();
  // a loose word is read as a sentence of its own, not as the start of a list
  if (/[\p{L}\p{N}»)]$/u.test(said)) said += '.';
  return { said, from };
}

// ───────────── the pieces of a line ─────────────

const MAX_CHUNK = 180;

/** Split into sentences, then split long sentences at commas or spaces. */
export function chunkText(text: string): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const sentences = clean.match(/[^.!?…]+[.!?…]+["'»)]*\s*|[^.!?…]+$/g) ?? [clean];
  const out: string[] = [];
  for (const raw of sentences) {
    let s = raw.trim();
    while (s.length > MAX_CHUNK) {
      let cut = s.lastIndexOf(',', MAX_CHUNK);
      if (cut < MAX_CHUNK / 3) cut = s.lastIndexOf(' ', MAX_CHUNK);
      if (cut < MAX_CHUNK / 3) cut = MAX_CHUNK;
      out.push(s.slice(0, cut + 1).trim());
      s = s.slice(cut + 1).trim();
    }
    if (s) out.push(s);
  }
  // Merge very short pieces ("¡Hola!") with the next one so the voice flows.
  const merged: string[] = [];
  for (const piece of out) {
    const last = merged[merged.length - 1];
    if (last !== undefined && last.length < 24 && last.length + piece.length < MAX_CHUNK) merged[merged.length - 1] = `${last} ${piece}`;
    else merged.push(piece);
  }
  return merged;
}
