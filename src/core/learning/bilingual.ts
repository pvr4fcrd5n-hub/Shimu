/**
 * An English lesson explains in Spanish: "Pen es pluma, pero hen es gallina". Read by one voice, the English word comes
 * out as a Spanish one, so such a text is cut into pieces and each is said in its own language (by the voice that can say
 * it, or by its recording). Nobody marks anything in a pack: its English words are the ones of its own English texts
 * (`targetWords`), and the words that exist in both languages follow the words beside them. Pure.
 */
import type { ChoiceLike, ContentPack, Lang, Speak } from '../types';
import { isLetter, letterName, speechText, unstar } from './words';

/** The words some packs use in the language they teach. */
export interface TargetWords {
  /** Lower case → as it is written inside a sentence ("monday" → "Monday"). */
  readonly words: ReadonlyMap<string, string>;
  /** Two words that stand side by side in those texts ("excuse me", "a robot"). */
  readonly pairs: ReadonlySet<string>;
  /** People: always with a capital letter. They belong to both languages. */
  readonly names: ReadonlySet<string>;
}

/** Spanish words, too, that must have an English word they are known to go with at their side. */
const SPANISH_TOO = new Set(('a base cave come comes complete den dice dime e el en fin hay i la lance las lo los mate me no note o once pan pie pose real '
  + 'sea se si sin solo son su tan te tire u un una use va van ve vine vote y es').split(' '));
/** Spelled alike and mean the same: in a Spanish sentence they are Spanish. */
const ALIKES = new Set(('actor animal bar burrito cable canada capital central cereal chef chefs chocolate club color doctor donut fan fans final gas general '
  + 'halloween hospital hotel idea karate kilo kimono koala local mango metal mexico miss mosquito musical natural normal panda patio piano picnic pizza plan popular '
  + 'puebla puma radio red robot robots rodeo salsa sandwich taco ticket tickets tortilla total video').split(' '));
/** Always with a capital letter in English, and nobody's name. */
const CAPITAL = new Set(("i i'm i'll i've i'd monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december "
  + 'christmas english spanish mr mrs tv t').split(' '));
const alike = (w: string): boolean => ALIKES.has(w) || (/[aeiou]s$/.test(w) && ALIKES.has(w.slice(0, -1)));
/** What a word explained in Spanish does: "Red es rojo", "Donut empieza con D". */
const SAYS = new Set('es significa quiere empieza termina acaba lleva rima suena'.split(' '));
const NEVER_ALONE = new Set('a no me en se te'.split(' '));
const PEOPLE = new Set('ana leo mia beto lupe nico caro memo vale dani tomas pau tula robin tito mora coco lumi castor mimi olita pino estela brisa nana miss'.split(' '));

const WORD = /[\p{L}]+(?:['’][\p{L}]+)*/gu;
const low = (w: string): string => w.toLowerCase().replace(/’/g, "'");
/** What may stand between two words of one phrase. */
const near = (gap: string): boolean => /^(?:\s+|-|,\s+)$/.test(gap);

interface Token { text: string; key: string; from: number; to: number; /** What stands before it, up to the word before. */ gap: string }
function tokens(text: string): Token[] {
  const out: Token[] = [];
  let end = 0;
  for (const m of text.matchAll(WORD)) {
    const from = m.index ?? 0;
    out.push({ text: m[0], key: low(m[0]), from, to: from + m[0].length, gap: text.slice(end, from) });
    end = from + m[0].length;
  }
  return out;
}

/**
 * The words of the language these packs teach, taken from their own texts in it (all the packs together: the word one
 * explains is used by another). Null when nothing is explained in another language.
 */
export function targetWords(packs: readonly ContentPack[], target: Lang): TargetWords | null {
  const from = packs.filter(p => p.targetLang === target && p.promptLang !== target);
  if (!from.length) return null;
  const forms = new Map<string, Map<string, number>>(), pairs = new Set<string>(), inner = new Set<string>();
  const read = (text: unknown): void => {
    if (typeof text !== 'string') return;
    let before: Token | null = null;
    for (const t of tokens(unstar(text))) {
      if (/[^a-z']/.test(t.key)) { before = null; continue; } // (a Spanish word, or a name with an accent)
      const f = forms.get(t.key) ?? new Map<string, number>();
      f.set(t.text, (f.get(t.text) ?? 0) + 1);
      forms.set(t.key, f);
      if (before && near(t.gap)) {
        if (!t.gap.startsWith(',') || before.key === 'yes' || before.key === 'no') pairs.add(`${before.key} ${t.key}`);
        if (t.text !== t.key) inner.add(t.key);
      }
      before = t;
    }
  };
  const walk = (o: unknown): void => {
    if (Array.isArray(o)) { o.forEach(walk); return; }
    if (!o || typeof o !== 'object') return;
    const x = o as Record<string, unknown> & { say?: Speak };
    if (x.say?.lang === target) read(x.say.text);
    if (x.lang === target) read(x.prompt);
    if (x.type === 'fill') read(x.text);
    if (typeof x.example === 'string' && !x.example.includes(' = ')) read(x.example);
    Object.values(x).forEach(walk);
  };
  const choice = (o: ChoiceLike): void => read(typeof o === 'string' ? o : o.text);
  for (const pack of from) {
    walk(pack.units);
    // a question asked in that language: its answers are in it, too (not the pairs: one side may be the translation)
    for (const u of pack.units) for (const k of u.skills) for (const t of k.teach ?? []) for (const w of t.words ?? []) if (!isLetter(w.text)) read(w.text);
    for (const u of pack.units) for (const k of u.skills) for (const q of k.items ?? []) {
      if (q.lang !== target) continue;
      if (q.type === 'mcq') q.options.forEach(choice);
      if (q.type === 'fill') q.bank?.forEach(read);
      if (q.type === 'order') read(q.tokens.join(' '));
      if (q.type === 'spell') read(q.word);
      if (q.type === 'sort') for (const g of q.groups) g.items.forEach(choice);
    }
    for (const p of pack.passages ?? []) if ((p.lang ?? target) === target) { read(p.title); read(p.text); }
    pack.words?.forEach(read);
  }
  const words = new Map<string, string>(), names = new Set<string>();
  for (const [key, f] of forms) {
    const best = [...f].sort((a, b) => b[1] - a[1])[0]![0];
    const small = f.has(key);
    if (PEOPLE.has(key.replace(/'s$/, '')) || (!small && inner.has(key) && !CAPITAL.has(key))) names.add(key);
    words.set(key, CAPITAL.has(key) || names.has(key) ? best : key);
  }
  return { words, pairs, names };
}

/** Which of the words are said in the other language. */
function foreign(list: Token[], tw: TargetWords): boolean[] {
  // ("TH" is two letters, said in Spanish like the SH and the CH beside it, not a word)
  const has = (t: Token): boolean => tw.words.has(t.key) && (t.key.length === 1 || CAPITAL.has(t.key) || /[aeiouy]/.test(t.key));
  const named = (t: Token): boolean => tw.names.has(t.key) || PEOPLE.has(t.key.replace(/'s$/, ''));
  const letter = (t: Token): boolean => t.key.length === 1;
  // a word that is only of that language
  const out = list.map(t => has(t) && !letter(t) && !SPANISH_TOO.has(t.key) && !alike(t.key) && !named(t));
  const start = (i: number): boolean => i === 0 || !near(list[i].gap);
  const end = (i: number): boolean => i === list.length - 1 || !near(list[i + 1].gap);
  const pair = (i: number, j: number): boolean => tw.pairs.has(`${list[i].key} ${list[j].key}`);
  for (let again = true, n = 0; again && n < 8; n++) {
    again = false;
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (out[i] || !(has(t) || named(t))) continue;
      const L = !start(i) && out[i - 1], R = !end(i) && out[i + 1];
      const next = list[i + 1]?.key ?? '', before = start(i) ? '' : list[i - 1].key;
      let yes = false;
      if (t.text === 'I') yes = (R && list[i + 1].gap === ' ') || (L && t.gap === ' ') || ((start(i) || before === 'con' || before === 'palabra') && !(i + 1 < list.length && letter(list[i + 1]) && near(list[i + 1].gap)));
      else if (letter(t) && t.key !== 'a') yes = (list[i + 1]?.gap === '-' && R) || (t.gap === '-' && L);
      // "It is a.", "a kite", but "am cambia a was"
      else if (t.key === 'a') yes = R ? list[i + 1].gap === ' ' && list[i + 1].key !== 'i' && pair(i, i + 1) : L && pair(i - 1, i) && (end(i) || has(list[i + 1]));
      else if (named(t)) yes = (L && R) || (R && start(i) && list[i + 1].gap === ' ') || (L && end(i) && t.gap === ' ');
      else {
        yes = (L && (pair(i - 1, i) || (alike(t.key) && /^(?:a|an|the)$/.test(before)))) || (R && pair(i, i + 1));
        const gap = list[i + 1]?.gap ?? '', listed = before === 'y' && !!out[i - 2] && near(list[i - 1].gap);
        // "Red es rojo", "brown es café y red es rojo"
        if (!yes && !NEVER_ALONE.has(t.key)) yes = (start(i) || t.gap === ', ' || (before === 'y' && list.slice(0, i).some((_, k) => out[k]))) && !end(i) && SAYS.has(next);
        // "Van, vase y video empiezan con V", "vote, con V, es votar", "boat y vote, berry y very"
        if (!yes && !NEVER_ALONE.has(t.key)) yes = (start(i) && gap.startsWith(',') && (R || next === 'con')) || (listed && (alike(t.key) || i === list.length - 1 || !/^\s+$/.test(gap)));
      }
      if (yes) { out[i] = true; again = true; }
    }
  }
  return out;
}

/** A word spelled out, "b-e-a-c-h" or "c, a, t", or a stretch of the alphabet, "D, E, F, G". */
const SPELLED = /(^|[^\p{L}-])((?:\p{L}(?:-|, )){2,}\p{L})(?![\p{L}-]| y \p{L}(?!\p{L}))/gu;

/** A stretch of a text in the other language; `one`: a single word, as it is written inside a sentence; `letters`: a word spelled out. */
interface Run { from: number; to: number; one: string | null; letters?: string[] }

/** Where a text (without stars) is in the other language. */
function runs(text: string, tw: TargetWords): Run[] {
  const out: Run[] = [];
  let from = 0;
  for (const m of text.matchAll(SPELLED)) {
    const at = (m.index ?? 0) + m[1].length, letters = m[2].split(/-|, /);
    if (!tw.words.has(letters.join('').toLowerCase()) && !letters.every(l => l !== l.toLowerCase())) continue;
    out.push(...wordRuns(text.slice(from, at), tw, from), { from: at, to: at + m[2].length, one: null, letters });
    from = at + m[2].length;
  }
  return [...out, ...wordRuns(text.slice(from), tw, from)];
}
function wordRuns(text: string, tw: TargetWords, at: number): Run[] {
  const out: Run[] = [];
  const put = (list: Token[], a: number, b: number, at: number): void => {
    out.push({ from: at + list[a].from, to: at + list[b].to, one: a === b ? tw.words.get(list[a].key) ?? list[a].text : null });
  };
  const part = (t: string, at: number): void => {
    const list = tokens(t), f = foreign(list, tw);
    for (let i = 0; i < list.length; i++) {
      if (!f[i]) continue;
      let j = i;
      while (j + 1 < list.length && f[j + 1] && !/[=·/()«».:;!?…\n]/.test(list[j + 1].gap)) j++;
      put(list, i, j, at);
      i = j;
    }
  };
  for (const pair of text.split(/(\s+·\s+)/)) {
    // "red = rojo": the whole first side is of the other language (digits on both sides: a sum)
    const cut = /\d\s*=\s*\d/.test(pair) ? null : /\s+=\s+/.exec(pair), one = cut ? tokens(pair.slice(0, cut.index)) : [];
    if (cut && one.length && one.every(t => tw.words.has(t.key))) {
      put(one, 0, one.length - 1, at);
      part(pair.slice(cut.index), at + cut.index);
    } else part(pair, at);
    at += pair.length;
  }
  return out;
}

/**
 * `text`, written in `lang`, in pieces to read one after another; the words of `tw` in `target`. A pair "red = rojo" is its
 * two sides, without the sign.
 */
export function bilingual(text: string, lang: Lang, target: Lang, tw: TargetWords): Speak[] {
  const plain = unstar(text), out: Speak[] = [];
  const add = (t: string, l: Lang): void => { if (/[\p{L}\d]/u.test(t)) out.push({ text: t, lang: l }); };
  const own = (t: string): void => add(speechText(t.replace(/^[\s,.;:!?)»”"·=]+/, '').replace(/[\s«“"(¿¡·=]+$/, ''), lang).trim(), lang);
  let from = 0;
  for (const r of runs(plain, tw)) {
    own(plain.slice(from, r.from));
    if (r.letters) { for (const l of r.letters) add(letterName(l, target), target); from = r.to; continue; }
    const tail = /^[!?]+/.exec(plain.slice(r.to))?.[0] ?? ''; // (a question sounds like one)
    add(speechText(r.one ?? plain.slice(r.from, r.to), target) + tail, target);
    from = r.to + tail.length;
  }
  own(plain.slice(from));
  return out;
}

/** A piece of a text as it is drawn. */
export interface Span { text: string; /** Letters to notice (between stars). */ mark: boolean; /** In the language the pack teaches. */ target: boolean }

/** A text cut where its look changes: the letters between stars, and the words of the language that is taught. */
export function textSpans(text: string, tw: TargetWords | null): Span[] {
  const cut = text.split(/(\*[^*\s](?:[^*]*[^*\s])?\*)/).map((t, i) => ({ text: i % 2 ? t.slice(1, -1) : t, mark: i % 2 === 1 }));
  const plain = cut.map(c => c.text).join('');
  // the sign that closes an English phrase is part of it: "How are you?", "I'm fine. = Estoy bien."
  const other = tw ? runs(plain, tw).map(r => ({ from: r.from, to: r.to + (/^(?:[?!]+|\.(?=\s*[=·]))/.exec(plain.slice(r.to))?.[0].length ?? 0) })) : [];
  const out: Span[] = [];
  let at = 0;
  for (const c of cut) {
    const end = at + c.text.length, edges = [at, ...other.flatMap(r => [r.from, r.to]).filter(x => x > at && x < end), end];
    for (let i = 0; i + 1 < edges.length; i++) {
      if (edges[i] === edges[i + 1]) continue;
      out.push({ text: c.text.slice(edges[i] - at, edges[i + 1] - at), mark: c.mark, target: other.some(r => r.from <= edges[i] && edges[i + 1] <= r.to) });
    }
    at = end;
  }
  return out;
}
