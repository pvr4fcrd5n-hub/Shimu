/**
 * Strict validation of study packs and of the content index (docs/CONTENT_FORMAT.md).
 * Packs are written quickly from school material, so this is the safety net: every message names
 * the exact place ("units[2].skills[0].items[3] (id "c5").options[1]") and says what is wrong.
 *
 * Errors make a pack unusable; warnings are advice (long prompts for new readers, small skills…).
 * Loaded by tools/validate-content.mjs through Node's type stripping: keep imports relative and
 * the syntax erasable.
 */
import type { ContentIndex, ContentPack } from '../types';
import {
  ACCENT_TAG, AUDIENCES, GENERATOR_KINDS, ID_PATTERN, LANGS, LEARNING_CONFIG, QUESTION_TYPES, RESERVED_IDS, SUBJECT_IDS,
} from './config';
import { chatLine, gapsOf } from './sheet';
import { isLetter, normalizeText } from './words';
import { isDayKey } from '../util/time';

export type PackValidation = { ok: true; pack: ContentPack; warnings: string[] } | { ok: false; errors: string[]; warnings: string[] };
export type IndexValidation = { ok: true; index: ContentIndex; warnings: string[] } | { ok: false; errors: string[]; warnings: string[] };

/** A list of names (a Set, or a plain list). */
export type NameList = ReadonlySet<string> | readonly string[];
/**
 * What the 3D pictures may name (src/data/lessonNames.ts makes it: the core cannot import data): every thing, the
 * ones for the hand, the ones that hang on a wall, the people ('you' included), the places and what a person does.
 */
export interface PackNames { things: NameList; held: NameList; walls: NameList; people: NameList; places: NameList; acts: NameList }

type Obj = Record<string, unknown>;
const V = LEARNING_CONFIG.validation;

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const nonEmpty = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);
/** Own-key lookup (never an inherited Object.prototype member such as "constructor" or "__proto__"). */
const own = <T>(table: Record<string, T>, key: string): T | undefined =>
  Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;
const q = (s: string) => JSON.stringify(s);
const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
export const BLANK = /_{3,}/g;

class Report {
  errors: string[] = [];
  warnings: string[] = [];
  /** The names the 3D pictures may use (absent: only their shape is checked). */
  names?: PackNames;
  /** Ids in `pictures`, and the ones some visual shows. */
  pictures = new Set<string>();
  usedPictures = new Set<string>();
  err(path: string, msg: string) { this.errors.push(`${path}: ${msg}`); }
  warn(path: string, msg: string) { this.warnings.push(`${path}: ${msg}`); }
  unknownKeys(o: Obj, path: string, known: readonly string[]) {
    for (const k of Object.keys(o)) if (!known.includes(k)) this.warn(path, `unknown field ${q(k)} (typo?)`);
  }
}

function checkId(r: Report, path: string, v: unknown, what = 'id'): v is string {
  if (!isStr(v) || !v) { r.err(path, `${what} is missing (lowercase letters, digits, "_" or "-")`); return false; }
  if (!ID_PATTERN.test(v)) { r.err(path, `${what} ${q(v)} may only use lowercase letters a-z, digits, "_" and "-"`); return false; }
  if (v.length > V.idMaxLength) { r.err(path, `${what} ${q(v)} is longer than ${V.idMaxLength} characters`); return false; }
  if (RESERVED_IDS.includes(v)) { r.err(path, `${what} ${q(v)} is a reserved word, choose another id`); return false; }
  return true;
}

function checkLang(r: Report, path: string, v: unknown, field: string, required: boolean) {
  if (v === undefined && !required) return;
  if (!LANGS.includes(v as never)) r.err(path, `${field} must be "es" or "en"${v === undefined ? ' (missing)' : `, not ${JSON.stringify(v)}`}`);
}

function checkSpeak(r: Report, path: string, v: unknown) {
  if (v === undefined) return;
  if (!isObj(v)) { r.err(path, 'say must be an object { "text": "...", "lang": "en" }'); return; }
  if (!nonEmpty(v.text)) r.err(path, 'say.text is empty');
  checkLang(r, path, v.lang, 'say.lang', true);
  r.unknownKeys(v, `${path}.say`, ['text', 'lang']);
}

const VISUAL_KEYS: Record<string, readonly string[]> = {
  emoji: ['kind', 'value'], text: ['kind', 'value'], clock: ['kind', 'h', 'm'],
  fraction: ['kind', 'shape', 'parts', 'filled'], dots: ['kind', 'rows', 'cols'],
  numberline: ['kind', 'min', 'max', 'step', 'mark'], icon: ['kind', 'id'],
  column: ['kind', 'op', 'a', 'b', 'solved'],
  thing: ['kind', 'is'], picture: ['kind', 'id'], week: ['kind', 'on', 'is'],
};

const KNOWN_BY: Record<keyof PackNames, [what: string, list: string]> = {
  things: ['thing', 'LESSON_THINGS'], held: ['thing for the hand', 'LESSON_THINGS, with "held"'], walls: ['thing for the wall', 'LESSON_THINGS, with "wall"'],
  people: ['person', 'LESSON_PEOPLE, the friends\' ids and "you"'], places: ['place', 'LESSON_PLACES'], acts: ['act', 'LESSON_ACTS'],
};

const inList = (list: NameList, v: string): boolean => (Array.isArray(list) ? list.includes(v) : (list as ReadonlySet<string>).has(v));

/** A name of one of the lists; `field` = where it is written ("is", "who", "holds"…). */
function checkName(r: Report, path: string, v: unknown, field: string, kind: keyof PackNames): boolean {
  const [what, list] = KNOWN_BY[kind];
  if (!nonEmpty(v)) { r.err(path, `${field} must be the name of a ${what}${v === undefined ? ' (missing)' : ''}`); return false; }
  if (!r.names || inList(r.names[kind], v)) return true;
  if (kind === 'held' && inList(r.names.things, v)) r.err(path, `${field} ${q(v)} cannot be held (${list} in src/data/lessonThings.ts can)`);
  else r.err(path, `${field}: there is no ${what} called ${q(v)} (the names are in src/data/lessonThings.ts: ${list})`);
  return false;
}

function checkVisual(r: Report, path: string, v: unknown) {
  if (v === undefined) return;
  if (!isObj(v)) { r.err(path, 'visual must be an object with a "kind"'); return; }
  const kind = v.kind;
  const keys = isStr(kind) ? own(VISUAL_KEYS, kind) : undefined;
  if (!isStr(kind) || !keys) { r.err(path, `visual.kind must be one of ${Object.keys(VISUAL_KEYS).join(', ')}`); return; }
  r.unknownKeys(v, `${path}.visual`, keys);
  switch (kind) {
    case 'emoji': case 'text':
      if (!nonEmpty(v.value)) r.err(path, `visual ${kind} needs a non-empty "value"`);
      break;
    case 'icon':
      if (!nonEmpty(v.id)) r.err(path, 'visual icon needs an "id"');
      break;
    case 'clock':
      if (!isInt(v.h) || v.h < 1 || v.h > 12) r.err(path, `clock visual: h must be a whole number 1-12, not ${JSON.stringify(v.h)}`);
      if (!isInt(v.m) || v.m < 0 || v.m > 59) r.err(path, `clock visual: m must be a whole number 0-59, not ${JSON.stringify(v.m)}`);
      break;
    case 'fraction':
      if (!['circle', 'bar', 'square'].includes(v.shape as string)) r.err(path, 'fraction visual: shape must be "circle", "bar" or "square"');
      if (!isInt(v.parts) || v.parts < 1 || v.parts > V.fractionPartsMax) r.err(path, `fraction visual: parts must be 1-${V.fractionPartsMax}`);
      else if (!isInt(v.filled) || v.filled < 0 || v.filled > v.parts) r.err(path, `fraction visual: filled must be 0-${v.parts} (not more than parts)`);
      break;
    case 'dots':
      if (!isInt(v.rows) || v.rows < 1 || v.rows > V.dotsMax) r.err(path, `dots visual: rows must be 1-${V.dotsMax}`);
      if (!isInt(v.cols) || v.cols < 1 || v.cols > V.dotsMax) r.err(path, `dots visual: cols must be 1-${V.dotsMax}`);
      break;
    case 'numberline': {
      const { min, max, step, mark } = v;
      if (typeof min !== 'number' || typeof max !== 'number' || !Number.isFinite(min) || !Number.isFinite(max) || min >= max) {
        r.err(path, 'numberline visual: needs numbers min < max');
      } else if (typeof step !== 'number' || !(step > 0)) {
        r.err(path, 'numberline visual: step must be a positive number');
      } else if ((max - min) / step > V.numberlineMaxTicks) {
        r.err(path, `numberline visual: at most ${V.numberlineMaxTicks} steps from min to max`);
      } else if (mark !== undefined && (typeof mark !== 'number' || mark < min || mark > max)) {
        r.err(path, 'numberline visual: mark must be between min and max');
      }
      break;
    }
    case 'column': {
      const { op, a, b } = v;
      if (op !== 'add' && op !== 'sub') r.err(path, 'column visual: op must be "add" or "sub"');
      const okA = isInt(a) && a >= 0 && a <= V.columnMax, okB = isInt(b) && b >= 0 && b <= V.columnMax;
      if (!okA) r.err(path, `column visual: a must be a whole number 0-${V.columnMax}, not ${JSON.stringify(a)}`);
      if (!okB) r.err(path, `column visual: b must be a whole number 0-${V.columnMax}, not ${JSON.stringify(b)}`);
      if (okA && okB && op === 'sub' && a < b) r.err(path, `column visual: for "sub" a (${a}) may not be smaller than b (${b})`);
      if (v.solved !== undefined && typeof v.solved !== 'boolean') r.err(path, 'column visual: solved must be true or false');
      break;
    }
    case 'thing':
      checkName(r, path, v.is, 'thing visual: is', 'things');
      break;
    case 'week':
      if (!Array.isArray(v.on) || v.on.some(d => !isInt(d) || d < 0 || d > 6)) r.err(path, 'week visual: on must be a list of days 0-6 (0 = Sunday … 6 = Saturday)');
      else if (new Set(v.on).size !== v.on.length) r.err(path, 'week visual: on has the same day twice');
      checkName(r, path, v.is, 'week visual: is', 'things');
      break;
    case 'picture':
      if (!isStr(v.id) || !r.pictures.has(v.id)) r.err(path, `picture ${JSON.stringify(v.id)} does not exist in "pictures"`);
      else r.usedPictures.add(v.id);
      break;
  }
}

/** The words of a teach card: a tile each. */
function checkWords(r: Report, path: string, v: unknown) {
  if (v === undefined) return;
  if (!Array.isArray(v) || !v.length) { r.err(path, 'words must be a list of { "text", "means", "visual" }'); return; }
  const letters = v.every(w => isObj(w) && isLetter(w.text));
  if (v.length > V.cardWordsMax && !letters) r.warn(path, `${v.length} words are too many for one card (at most ${V.cardWordsMax}): make two cards`);
  const seen = new Set<string>();
  v.forEach((w, i) => {
    const at = `${path}[${i}]`;
    if (!isObj(w)) { r.err(at, 'a word must be an object { "text" }'); return; }
    r.unknownKeys(w, at, ['text', 'means', 'visual', 'say']);
    if (!nonEmpty(w.text)) { r.err(at, 'text is empty'); return; }
    for (const f of ['means', 'say'] as const) if (w[f] !== undefined && !nonEmpty(w[f])) r.err(at, `${f} is empty`);
    checkVisual(r, at, w.visual);
    checkStars(r, `${at}.text`, w.text);
    if (hasStar(w.means) || hasStar(w.say)) r.warn(at, 'only the word itself may have stars (*)');
    if (w.means === undefined && w.visual === undefined && !letters) r.warn(at, `${q(w.text)} has no meaning and no picture`);
    const twice = `${w.text}|${w.means ?? ''}`; // (short: «bajito» and «corto»)
    if (seen.has(twice)) r.err(at, `${q(w.text)} is there twice`);
    seen.add(twice);
  });
}

/** One 3D scene of `pictures` (docs/CONTENT_FORMAT.md "3D pictures"). */
function checkPicture(r: Report, path0: string, raw: unknown) {
  const P = V.picture;
  if (!isObj(raw)) { r.err(path0, 'must be an object { "id", "alt", "place" }'); return; }
  const path = isStr(raw.id) && raw.id ? `${path0} (id ${q(raw.id)})` : path0;
  r.unknownKeys(raw, path, ['id', 'alt', 'place', 'time', 'sign', 'things', 'cast', 'view']);
  if (!nonEmpty(raw.alt)) r.err(path, 'alt is missing: say in one or two sentences what the picture shows');
  checkName(r, path, raw.place, 'place', 'places');
  if (raw.time !== undefined && !['day', 'sunset', 'night'].includes(raw.time as string)) r.err(path, 'time must be "day", "sunset" or "night" (or left out)');
  if (raw.sign !== undefined && !nonEmpty(raw.sign)) r.err(path, 'sign is empty');
  const num = (at: string, o: Obj, field: string, required = false): void => {
    const v = o[field];
    if (v === undefined ? required : typeof v !== 'number' || !Number.isFinite(v)) r.err(at, `${field} must be a number${v === undefined ? ' (missing)' : `, not ${JSON.stringify(v)}`}`);
  };
  if (raw.view !== undefined) {
    if (!isObj(raw.view)) r.err(path, 'view must be an object { "x", "y", "z", "zoom", "high" }');
    else {
      const at = `${path}.view`;
      r.unknownKeys(raw.view, at, ['x', 'y', 'z', 'zoom', 'high']);
      for (const f of ['x', 'y', 'z', 'zoom', 'high']) num(at, raw.view, f);
      for (const f of ['zoom', 'high'] as const) {
        const v = raw.view[f];
        if (typeof v === 'number' && (v < P[f].min || v > P[f].max)) r.warn(at, `${f} goes from ${P[f].min} to ${P[f].max}, not ${v}`);
      }
    }
  }
  for (const f of ['things', 'cast'] as const) if (raw[f] !== undefined && !Array.isArray(raw[f])) r.err(path, `${f} must be a list`);
  const things = Array.isArray(raw.things) ? raw.things : [];
  const cast = Array.isArray(raw.cast) ? raw.cast : [];
  /** `on` → the place in `things` of what it names ("table#2" = the second table), or -1. */
  const standsOn = (on: string): number => {
    const m = /^([^#]+)(?:#([1-9]\d?))?$/.exec(on);
    if (!m) return -1;
    const same = things.flatMap((t, i) => (isObj(t) && t.is === m[1] ? [i] : []));
    return same[Number(m[2] ?? 1) - 1] ?? -1;
  };
  interface Placed { name: string; at: string; x: number; z: number }
  const floor: Placed[] = [];
  const check = (o: unknown, at: string, i: number, person: boolean): void => {
    if (!isObj(o)) { r.err(at, `must be an object { "${person ? 'who' : 'is'}", "x", "z" }`); return; }
    const both = ['x', 'z', 'y', 'on', 'turn', 'size', 'label'];
    r.unknownKeys(o, at, person ? ['who', 'does', 'holds', ...both] : ['is', 'how', 'color', ...both]);
    if (person) {
      checkName(r, at, o.who, 'who', 'people');
      if (o.does !== undefined) checkName(r, at, o.does, 'does', 'acts');
      if (o.holds !== undefined) checkName(r, at, o.holds, 'holds', 'held');
    } else {
      checkName(r, at, o.is, 'is', 'things');
      if (o.how !== undefined && !['sleep', 'sit', 'eat'].includes(o.how as string)) r.err(at, 'how must be "sleep", "sit" or "eat" (or left out: standing)');
      if (o.color !== undefined && (!isStr(o.color) || !/^#[0-9a-fA-F]{6}$/.test(o.color))) r.err(at, 'color must be "#RRGGBB"');
    }
    num(at, o, 'x', true);
    num(at, o, 'z', true);
    for (const f of ['y', 'turn', 'size']) num(at, o, f);
    if (typeof o.size === 'number' && o.size <= 0) r.err(at, 'size must be more than 0');
    if (o.label !== undefined && !nonEmpty(o.label)) r.err(at, 'label must be a text');
    if (o.on !== undefined) {
      if (!nonEmpty(o.on) || standsOn(o.on) < 0) {
        r.err(at, `on: there is no ${q(String(o.on))} among the things of this picture (write its name, "table", or "table#2" for the second one)`);
      } else {
        // up to the floor: a thing that stands on itself, through others or not, has no place
        const under = new Set(person ? [] : [i]);
        for (let k = standsOn(o.on); k >= 0;) {
          if (under.has(k)) { r.err(at, `on: ${q(o.on)} stands on it, or is the same thing: one of them has to be on the floor`); break; }
          under.add(k);
          const next = things[k];
          k = isObj(next) && isStr(next.on) ? standsOn(next.on) : -1;
        }
      }
      return; // its x and z count from what it stands on
    }
    if (typeof o.x !== 'number' || typeof o.z !== 'number') return;
    const name = String(person ? o.who : o.is);
    // (at the beach the sea is behind: that is where one swims)
    const back = raw.place === 'beach' && person && o.does === 'swim' ? P.z * 2.5 : P.z;
    if (raw.place !== 'map' && (Math.abs(o.x) > P.x || o.z > P.z || o.z < -back)) {
      r.warn(at, `${q(name)} is out of the picture (${o.x}, ${o.z}): x goes from -${P.x} to ${P.x} and z from -${P.z} to ${P.z}`);
    }
    if (!r.names) return; // what hangs on a wall is not known
    if ((typeof o.y === 'number' && o.y > P.floats) || (!person && (P.flat.includes(name) || inList(r.names.walls, name)))) return;
    for (const b of floor) {
      const d = Math.hypot(b.x - o.x, b.z - o.z);
      if (d < P.apart && !(d < P.apart / 2 && !person && P.shelter.includes(b.name))) r.warn(at, `${q(name)} and ${q(b.name)} (${b.at}) are one inside the other (${d.toFixed(2)} apart; leave at least ${P.apart}, or use "on")`);
    }
    floor.push({ name, at: at.slice(path.length + 1), x: o.x, z: o.z });
  };
  things.forEach((t, i) => check(t, `${path}.things[${i}]`, i, false));
  cast.forEach((c, i) => check(c, `${path}.cast[${i}]`, i, true));
  if (things.length + cast.length === 0) r.warn(path, 'has nobody and nothing in it');
  // (many alike in one heap are seen as "a lot of them", not one by one)
  const heaps = new Map<string, number>();
  for (const t of things) if (isObj(t)) { const k = `${String(t.is)}|${String(t.on)}`; heaps.set(k, (heaps.get(k) ?? 0) + 1); }
  const seen = cast.length + [...heaps].reduce((a, [k, m]) => a + (k.endsWith('|undefined') ? m : Math.min(m, P.heap)), 0);
  if (seen > P.max) r.warn(path, `${seen} things and people (over ${P.max} cannot be read at a glance on a phone)`);
}

const STAR = '*';
/** A text of a teach card: its stars go in pairs, around the letters to notice. */
function checkStars(r: Report, path: string, text: unknown) {
  if (isStr(text) && (text.split(STAR).length - 1) % 2) r.warn(path, 'has a star without its pair (write them around the letters to notice: "*d*rum")');
}
/** Is there a star in any text of this? */
function hasStar(v: unknown): boolean {
  if (typeof v === 'string') return v.includes(STAR);
  if (!v || typeof v !== 'object') return false;
  for (const k in v) if (k !== 'tags' && hasStar((v as Obj)[k])) return true;
  return false;
}
const ONLY_CARDS = 'has a star (*): they mark letters in teach cards only, and are shown as they are anywhere else';

/** Comparable key of a choice (two options with the same key look the same to a child). */
export function choiceKey(c: unknown): string {
  // case matters: "Leo" and "leo" are different options in a capital-letters question
  if (isStr(c)) return 't:' + c.trim().replace(/\s+/g, ' ');
  if (isObj(c)) {
    if (nonEmpty(c.text)) return 't:' + c.text.trim().replace(/\s+/g, ' ');
    if (c.visual !== undefined) return 'v:' + JSON.stringify(c.visual);
  }
  return '?:' + JSON.stringify(c);
}

function choiceText(c: unknown): string {
  return isStr(c) ? c : isObj(c) && isStr(c.text) ? c.text : '';
}

function checkChoice(r: Report, path: string, c: unknown) {
  if (isStr(c)) { if (!c.trim()) r.err(path, 'is an empty text'); return; }
  if (!isObj(c)) { r.err(path, 'must be a text or an object { "text", "visual", "say" }'); return; }
  r.unknownKeys(c, path, ['text', 'visual', 'say']);
  if (c.text !== undefined && !nonEmpty(c.text)) r.err(path, 'text is empty');
  if (c.text === undefined && c.visual === undefined) r.err(path, 'needs a "text" or a "visual"');
  checkVisual(r, path, c.visual);
  checkSpeak(r, path, c.say);
}

function checkChoiceList(r: Report, path: string, list: unknown[], what: string, forPeque: boolean): void {
  const keys = new Map<string, number>();
  list.forEach((c, i) => {
    const p = `${path}[${i}]`;
    checkChoice(r, p, c);
    const k = choiceKey(c);
    if (keys.has(k)) r.err(p, `same ${what} as ${path}[${keys.get(k)}]`);
    else keys.set(k, i);
    const t = choiceText(c);
    if (forPeque && t.length > V.peque.optionMax) r.warn(p, `option is ${t.length} characters (over ${V.peque.optionMax} is long for new readers)`);
  });
}

const BASE_KEYS = ['id', 'type', 'prompt', 'lang', 'say', 'autoSay', 'visual', 'hint', 'explain', 'level', 'tags', 'passage', 'gap', 'words'];
const TYPE_KEYS: Record<string, readonly string[]> = {
  mcq: ['options', 'answer', 'shuffle'], tf: ['answer'], match: ['pairs'], order: ['tokens', 'distractors'],
  fill: ['text', 'answers', 'bank'], spell: ['word', 'extraLetters'], number: ['answer', 'unit'], sort: ['groups'],
  memory: ['pairs'],
};

interface PackCtx {
  r: Report;
  forPeque: boolean;
  passages: Set<string>;
  usedPassages: Set<string>;
  itemIds: Map<string, string>;
  /** Path of the skill being checked, and per passage: how many questions use it, from which skills. */
  skill: string;
  passageUse: Map<string, { count: number; skills: Set<string> }>;
  /** Sheets: passage id → its gaps, and `id#n` → the question that asks for it. */
  gaps: Map<string, number[]>;
  gapUse: Map<string, string>;
}

/** The question of one gap of a sheet. */
function checkGap(c: PackCtx, path: string, path0: string, raw: Obj) {
  const { r } = c;
  const n = raw.gap;
  if (raw.type !== 'mcq') r.err(path, 'a gap is asked with an "mcq" question');
  else if (Array.isArray(raw.options) && isInt(raw.answer) && raw.options[raw.answer] !== undefined && !choiceText(raw.options[raw.answer]).trim()) {
    r.err(path, 'the right option of a gap needs a text: it is written in the gap');
  }
  if (!isInt(n) || n < 1) { r.err(path, `gap must be the number of a gap of its passage, not ${JSON.stringify(n)}`); return; }
  if (raw.passage === undefined) { r.err(path, `gap ${n} needs a "passage" whose text has {${n}}`); return; }
  if (!isStr(raw.passage) || !c.passages.has(raw.passage)) return; // said above
  if (!(c.gaps.get(raw.passage) ?? []).includes(n)) { r.err(path, `there is no {${n}} in the text of passage ${q(raw.passage)}`); return; }
  const k = `${raw.passage}#${n}`;
  const prev = c.gapUse.get(k);
  if (prev) r.err(path, `gap {${n}} of ${q(raw.passage)} is already asked by ${prev} (one question per gap)`);
  else c.gapUse.set(k, path0);
}

function checkQuestion(c: PackCtx, path0: string, raw: unknown) {
  const { r } = c;
  if (!isObj(raw)) { r.err(path0, 'question must be an object'); return; }
  const id = raw.id;
  const path = isStr(id) && id ? `${path0} (id ${q(id)})` : path0;
  if (checkId(r, path, id, 'question id')) {
    const prev = c.itemIds.get(id as string);
    if (prev) r.err(path, `id ${q(id)} is already used by ${prev} (item and generator ids must be unique in the whole pack)`);
    else c.itemIds.set(id as string, path0);
  }
  const type = raw.type;
  if (!QUESTION_TYPES.includes(type as never)) {
    r.err(path, `type must be one of ${QUESTION_TYPES.join(', ')}${type === undefined ? ' (missing)' : `, not ${JSON.stringify(type)}`}`);
    return;
  }
  r.unknownKeys(raw, path, [...BASE_KEYS, ...(own(TYPE_KEYS, type as string) ?? [])]);
  if (!nonEmpty(raw.prompt)) r.err(path, 'prompt is empty');
  else if (c.forPeque && raw.prompt.length > V.peque.promptMax) r.warn(path, `prompt is ${raw.prompt.length} characters (over ${V.peque.promptMax} is long for new readers)`);
  checkLang(r, path, raw.lang, 'lang', false);
  checkSpeak(r, path, raw.say);
  if (raw.autoSay !== undefined && typeof raw.autoSay !== 'boolean') r.err(path, 'autoSay must be true or false');
  if (raw.autoSay === true && raw.say === undefined) r.warn(path, 'autoSay without "say": nothing to play');
  checkVisual(r, path, raw.visual);
  if (raw.hint !== undefined && !nonEmpty(raw.hint)) r.err(path, 'hint is empty');
  if (raw.explain !== undefined && !nonEmpty(raw.explain)) r.err(path, 'explain is empty');
  if (raw.level !== undefined && raw.level !== 1 && raw.level !== 2 && raw.level !== 3) r.err(path, 'level must be 1, 2 or 3');
  if (raw.tags !== undefined && (!Array.isArray(raw.tags) || raw.tags.some(t => !nonEmpty(t)))) r.err(path, 'tags must be a list of non-empty texts');
  if (raw.passage !== undefined) {
    if (!isStr(raw.passage) || !c.passages.has(raw.passage)) r.err(path, `passage ${JSON.stringify(raw.passage)} does not exist in "passages"`);
    else {
      c.usedPassages.add(raw.passage);
      const use = c.passageUse.get(raw.passage) ?? { count: 0, skills: new Set<string>() };
      use.count++;
      use.skills.add(c.skill);
      c.passageUse.set(raw.passage, use);
    }
  }
  if (raw.gap !== undefined) checkGap(c, path, path0, raw);
  if (raw.words !== undefined) {
    if (type !== 'tf') r.err(path, 'words is only for "tf" questions');
    else if (raw.words !== 'yes') r.err(path, `words must be "yes" (the cards say Yes and No) or left out, not ${JSON.stringify(raw.words)}`);
  }
  if (hasStar(raw)) r.warn(path, ONLY_CARDS);

  switch (type) {
    case 'mcq': {
      const opts = raw.options;
      if (!Array.isArray(opts) || opts.length < V.mcqMinOptions || opts.length > V.mcqMaxOptions) {
        r.err(path, `mcq needs ${V.mcqMinOptions}-${V.mcqMaxOptions} options`);
        break;
      }
      checkChoiceList(r, `${path}.options`, opts, 'option', c.forPeque);
      if (!isInt(raw.answer) || raw.answer < 0 || raw.answer >= opts.length) {
        r.err(path, `answer must be the index of the right option, 0-${opts.length - 1} (0 = first), not ${JSON.stringify(raw.answer)}`);
      }
      if (raw.shuffle !== undefined && typeof raw.shuffle !== 'boolean') r.err(path, 'shuffle must be true or false');
      break;
    }
    case 'tf':
      if (typeof raw.answer !== 'boolean') r.err(path, `tf answer must be true or false, not ${JSON.stringify(raw.answer)}`);
      break;
    case 'match':
    case 'memory': {
      const pairs = raw.pairs;
      const [ka, kb] = type === 'match' ? ['left', 'right'] : ['a', 'b'];
      if (!Array.isArray(pairs) || pairs.length < V.minPairs || pairs.length > V.maxPairs) {
        r.err(path, `${type} needs ${V.minPairs}-${V.maxPairs} pairs`);
        break;
      }
      const seen = new Map<string, string>();
      pairs.forEach((p, i) => {
        const pp = `${path}.pairs[${i}]`;
        if (!isObj(p)) { r.err(pp, `must be an object { "${ka}": …, "${kb}": … }`); return; }
        r.unknownKeys(p, pp, [ka, kb]);
        for (const side of [ka, kb]) {
          if (p[side] === undefined) { r.err(pp, `"${side}" is missing`); continue; }
          checkChoice(r, `${pp}.${side}`, p[side]);
          // match: lefts distinct, rights distinct; memory: every card distinct
          const k = (type === 'match' ? side + ':' : '') + choiceKey(p[side]);
          if (seen.has(k)) r.err(`${pp}.${side}`, `same as ${seen.get(k)} (the sides must be distinct)`);
          else seen.set(k, `${pp}.${side}`);
          const t = choiceText(p[side]);
          if (c.forPeque && t.length > V.peque.optionMax) r.warn(`${pp}.${side}`, `is ${t.length} characters (long for new readers)`);
        }
      });
      break;
    }
    case 'order': {
      const tokens = raw.tokens;
      if (!Array.isArray(tokens) || tokens.length < 2) { r.err(path, 'order needs at least 2 tokens'); break; }
      tokens.forEach((t, i) => { if (!nonEmpty(t)) r.err(`${path}.tokens[${i}]`, 'is empty'); });
      if (raw.distractors !== undefined) {
        if (!Array.isArray(raw.distractors)) r.err(path, 'distractors must be a list of texts');
        else raw.distractors.forEach((d, i) => {
          if (!nonEmpty(d)) r.err(`${path}.distractors[${i}]`, 'is empty');
          // compared the way answers are checked (case and spacing ignored), so "the" vs "The" is ambiguous too
          else if (tokens.some(t => isStr(t) && normalizeText(t, true) === normalizeText(d, true))) {
            r.err(`${path}.distractors[${i}]`, `${q(d)} is also a token (the answer would be ambiguous)`);
          }
        });
      }
      break;
    }
    case 'fill': {
      if (!nonEmpty(raw.text)) { r.err(path, 'fill needs a "text" with "___" blanks'); break; }
      const blanks = (raw.text.match(BLANK) ?? []).length;
      const answers = raw.answers;
      if (blanks === 0) r.err(path, 'text has no "___" blank');
      if (!Array.isArray(answers)) { r.err(path, 'answers must be a list (one list of accepted answers per blank)'); break; }
      if (answers.length !== blanks) r.err(path, `text has ${blanks} blank(s) but answers has ${answers.length} entr${answers.length === 1 ? 'y' : 'ies'}`);
      answers.forEach((a, i) => {
        if (!Array.isArray(a) || a.length === 0 || a.some(x => !nonEmpty(x))) {
          r.err(`${path}.answers[${i}]`, 'must be a non-empty list of accepted answers, e.g. ["blue"]');
        }
      });
      if (raw.bank !== undefined) {
        if (!Array.isArray(raw.bank) || raw.bank.length < 2 || raw.bank.some(x => !nonEmpty(x))) {
          r.err(path, 'bank must be a list of at least 2 non-empty words');
        } else {
          const lower = raw.bank.map(x => (x as string).trim().toLowerCase());
          lower.forEach((w, i) => { if (lower.indexOf(w) !== i) r.err(`${path}.bank[${i}]`, `${q(w)} appears twice`); });
          answers.forEach((a, i) => {
            if (Array.isArray(a) && nonEmpty(a[0]) && !lower.includes(a[0].trim().toLowerCase())) {
              r.err(`${path}.answers[${i}]`, `first accepted answer ${q(a[0])} is not in the bank`);
            }
          });
        }
      } else if (c.forPeque) {
        r.warn(path, 'fill without a bank: typing is slow for small children (add "bank")');
      }
      break;
    }
    case 'spell': {
      const w = raw.word;
      if (!isStr(w) || !w.trim()) r.err(path, 'spell needs a non-empty "word"');
      else if (w !== w.trim() || !/^\p{L}[\p{L} ']*$/u.test(w) || /\s{2,}/.test(w)) {
        r.err(path, `word ${q(w)} may only contain letters (single spaces and apostrophes allowed)`);
      }
      if (raw.extraLetters !== undefined && (!isInt(raw.extraLetters) || raw.extraLetters < 0 || raw.extraLetters > V.maxExtraLetters)) {
        r.err(path, `extraLetters must be a whole number 0-${V.maxExtraLetters}`);
      }
      break;
    }
    case 'number':
      if (typeof raw.answer !== 'number' || !Number.isFinite(raw.answer)) r.err(path, `number answer must be a finite number, not ${JSON.stringify(raw.answer)}`);
      if (raw.unit !== undefined && !nonEmpty(raw.unit)) r.err(path, 'unit is empty');
      break;
    case 'sort': {
      const groups = raw.groups;
      if (!Array.isArray(groups) || groups.length < V.minGroups || groups.length > V.maxGroups) {
        r.err(path, `sort needs ${V.minGroups}-${V.maxGroups} groups`);
        break;
      }
      const labels = new Map<string, number>();
      const items = new Map<string, string>();
      groups.forEach((g, i) => {
        const gp = `${path}.groups[${i}]`;
        if (!isObj(g)) { r.err(gp, 'must be an object { "label", "items" }'); return; }
        r.unknownKeys(g, gp, ['label', 'items']);
        if (!nonEmpty(g.label)) r.err(gp, 'label is empty');
        else {
          const k = g.label.trim().toLowerCase();
          if (labels.has(k)) r.err(gp, `label ${q(g.label)} is the same as groups[${labels.get(k)}]`);
          else labels.set(k, i);
        }
        if (!Array.isArray(g.items) || g.items.length === 0) { r.err(gp, 'needs at least one item'); return; }
        g.items.forEach((it, j) => {
          const ip = `${gp}.items[${j}]`;
          checkChoice(r, ip, it);
          const k = choiceKey(it);
          if (items.has(k)) r.err(ip, `same item as ${items.get(k)}`);
          else items.set(k, ip);
        });
      });
      break;
    }
  }
}

function checkGenerator(c: PackCtx, path0: string, raw: unknown) {
  const { r } = c;
  if (!isObj(raw)) { r.err(path0, 'generator must be an object'); return; }
  const id = raw.id;
  const path = isStr(id) && id ? `${path0} (id ${q(id)})` : path0;
  if (checkId(r, path, id, 'generator id')) {
    const prev = c.itemIds.get(id as string);
    if (prev) r.err(path, `id ${q(id)} is already used by ${prev} (item and generator ids must be unique in the whole pack)`);
    else c.itemIds.set(id as string, path0);
  }
  const kind = raw.kind;
  if (!GENERATOR_KINDS.includes(kind as never)) {
    r.err(path, `kind must be one of ${GENERATOR_KINDS.join(', ')}${kind === undefined ? ' (missing)' : `, not ${JSON.stringify(kind)}`}`);
    return;
  }
  const subset = (field: string, allowed: readonly string[]) => {
    const v = raw[field];
    if (v === undefined) return;
    if (!Array.isArray(v) || v.length === 0 || v.some(x => !allowed.includes(x as string)) || new Set(v).size !== v.length) {
      r.err(path, `${field} must be a non-empty list without repeats of ${allowed.map(a => q(a)).join(', ')}`);
    }
  };
  const intRange = (field: string, min: number, max: number, required: boolean) => {
    const v = raw[field];
    if (v === undefined && !required) return;
    if (!isInt(v) || v < min || v > max) r.err(path, `${field} must be a whole number ${min}-${max}${v === undefined ? ' (missing)' : `, not ${JSON.stringify(v)}`}`);
  };
  const intList = (field: string, min: number, max: number) => {
    const v = raw[field];
    if (!Array.isArray(v) || v.length === 0 || v.some(x => !isInt(x) || x < min || x > max) || new Set(v).size !== v.length) {
      r.err(path, `${field} must be a non-empty list of different whole numbers ${min}-${max}`);
    }
  };
  switch (kind) {
    case 'times_table':
      r.unknownKeys(raw, path, ['kind', 'id', 'tables', 'max', 'forms']);
      intList('tables', V.timesTable.min, V.timesTable.max);
      intRange('max', 1, V.timesTable.max, false);
      subset('forms', ['product', 'missing', 'groups']);
      break;
    case 'add_sub':
      r.unknownKeys(raw, path, ['kind', 'id', 'op', 'max', 'carry']);
      if (!['add', 'sub', 'mixed'].includes(raw.op as string)) r.err(path, 'op must be "add", "sub" or "mixed"');
      intRange('max', 2, V.addSubMax, true);
      if (raw.carry !== undefined && typeof raw.carry !== 'boolean') r.err(path, 'carry must be true or false');
      break;
    case 'clock':
      r.unknownKeys(raw, path, ['kind', 'id', 'lang', 'step', 'ask']);
      checkLang(r, path, raw.lang, 'lang', true);
      if (![60, 30, 15, 5].includes(raw.step as number)) r.err(path, `step must be 60, 30, 15 or 5, not ${JSON.stringify(raw.step)}`);
      subset('ask', ['read', 'choose_clock']);
      break;
    case 'fraction':
      r.unknownKeys(raw, path, ['kind', 'id', 'denominators', 'shapes']);
      intList('denominators', V.denominators.min, V.denominators.max);
      subset('shapes', ['circle', 'bar', 'square']);
      break;
    case 'number_words':
      r.unknownKeys(raw, path, ['kind', 'id', 'lang', 'min', 'max']);
      checkLang(r, path, raw.lang, 'lang', true);
      intRange('min', V.numberWords.min, V.numberWords.max, true);
      intRange('max', V.numberWords.min, V.numberWords.max, true);
      if (isInt(raw.min) && isInt(raw.max) && raw.min > raw.max) r.err(path, `min (${raw.min}) is greater than max (${raw.max})`);
      break;
    case 'compare':
      r.unknownKeys(raw, path, ['kind', 'id', 'max']);
      intRange('max', V.compareMax.min, V.compareMax.max, true);
      break;
    case 'column_op':
      r.unknownKeys(raw, path, ['kind', 'id', 'op', 'digits', 'regroup']);
      if (raw.op !== 'add' && raw.op !== 'sub') r.err(path, 'op must be "add" or "sub"');
      if (raw.digits !== 2 && raw.digits !== 3) r.err(path, `digits must be 2 or 3, not ${JSON.stringify(raw.digits)}`);
      if (raw.regroup !== undefined && typeof raw.regroup !== 'boolean') r.err(path, 'regroup must be true or false');
      break;
    case 'series': {
      const S = V.series;
      r.unknownKeys(raw, path, ['kind', 'id', 'step', 'max']);
      intRange('step', S.stepMin, S.stepMax, true);
      intRange('max', 1, S.max, true);
      if (isInt(raw.step) && isInt(raw.max) && raw.max < raw.step * S.minSteps) {
        r.err(path, `max (${raw.max}) must be at least ${S.minSteps} × step (${raw.step * S.minSteps})`);
      }
      break;
    }
  }
}

/** Does this pack's audience include new readers ('peque')? */
export function audienceIncludesPeque(audience: unknown): boolean {
  return audience === undefined || audience === 'all' || audience === 'peque';
}

/** Skill and unit titles become quest titles ("Aprende: <title>"), so a few shapes read badly. */
function titleAdvice(r: Report, path: string, title: string) {
  if (title.includes(':')) r.warn(path, `title ${q(title)} has ":"; quest titles already start with "Aprende:" or "Repasa:"`);
  if (/\by y\b/i.test(title)) r.warn(path, `title ${q(title)} has "y y" (typo?)`);
}

/**
 * Validate a study pack (parsed JSON). On success the pack is returned (a deep copy) with the
 * warnings; on failure every error is listed with its path. Never throws: anything unexpected in
 * the input becomes an error. `names`: what the 3D pictures may name; without it only their shape is checked.
 */
export function validatePack(raw: unknown, names?: PackNames): PackValidation {
  try {
    return checkPack(raw, names);
  } catch (e) {
    return { ok: false, errors: [`pack: could not be checked (${e instanceof Error ? e.message : String(e)})`], warnings: [] };
  }
}

function checkPack(raw: unknown, names?: PackNames): PackValidation {
  const r = new Report();
  r.names = names;
  if (!isObj(raw)) return { ok: false, errors: ['pack: must be a JSON object'], warnings: [] };
  const P = 'pack';
  r.unknownKeys(raw, P, ['id', 'version', 'title', 'subject', 'promptLang', 'targetLang', 'grade', 'description', 'icon', 'color', 'audience', 'default', 'pace', 'after', 'passages', 'pictures', 'words', 'units']);
  if (raw.words !== undefined && !(Array.isArray(raw.words) && raw.words.every(nonEmpty))) r.err(P, 'words must be a list of words of targetLang');
  checkId(r, P, raw.id, 'pack id');
  if (!isInt(raw.version) || raw.version < 1) r.err(P, `version must be a positive whole number, not ${JSON.stringify(raw.version)}`);
  if (!nonEmpty(raw.title)) r.err(P, 'title is empty');
  if (!SUBJECT_IDS.includes(raw.subject as never)) r.err(P, `subject must be one of ${SUBJECT_IDS.join(', ')}, not ${JSON.stringify(raw.subject)}`);
  checkLang(r, P, raw.promptLang, 'promptLang', true);
  checkLang(r, P, raw.targetLang, 'targetLang', true);
  for (const f of ['grade', 'description', 'icon'] as const) if (raw[f] !== undefined && !isStr(raw[f])) r.err(P, `${f} must be a text`);
  if (raw.color !== undefined && (!isStr(raw.color) || !/^#[0-9a-fA-F]{6}$/.test(raw.color))) r.err(P, 'color must be "#RRGGBB"');
  if (raw.audience !== undefined && !AUDIENCES.includes(raw.audience as never)) r.err(P, `audience must be "peque", "grande" or "all", not ${JSON.stringify(raw.audience)}`);
  if (raw.pace !== undefined && raw.pace !== 'repaso' && raw.pace !== 'clase') r.err(P, `pace must be "repaso" or "clase" (or left out), not ${JSON.stringify(raw.pace)}`);
  if (raw.after !== undefined && checkId(r, P, raw.after, 'after') && raw.after === raw.id) r.err(P, 'after may not be the pack itself (write the id of the pack that goes before)');
  if (raw.default !== undefined && typeof raw.default !== 'boolean') r.err(P, 'default must be true or false');
  const forPeque = audienceIncludesPeque(raw.audience);
  const c: PackCtx = { r, forPeque, passages: new Set(), usedPassages: new Set(), itemIds: new Map(), skill: '', passageUse: new Map(), gaps: new Map(), gapUse: new Map() };

  if (raw.pictures !== undefined) {
    if (!Array.isArray(raw.pictures)) r.err(P, 'pictures must be a list');
    else raw.pictures.forEach((p, i) => {
      const pp = `pictures[${i}]`;
      if (isObj(p) && checkId(r, pp, p.id, 'picture id')) {
        if (r.pictures.has(p.id as string)) r.err(pp, `picture id ${q(p.id as string)} is used twice`);
        r.pictures.add(p.id as string);
      }
      checkPicture(r, pp, p);
    });
  }

  if (raw.passages !== undefined) {
    if (!Array.isArray(raw.passages)) r.err(P, 'passages must be a list');
    else raw.passages.forEach((p, i) => {
      const pp = `passages[${i}]`;
      if (!isObj(p)) { r.err(pp, 'must be an object { "id", "text" }'); return; }
      const path = isStr(p.id) && p.id ? `${pp} (id ${q(p.id)})` : pp;
      r.unknownKeys(p, path, ['id', 'title', 'text', 'lang', 'visual', 'style']);
      if (checkId(r, path, p.id, 'passage id')) {
        if (c.passages.has(p.id as string)) r.err(path, `passage id ${q(p.id)} is used twice`);
        c.passages.add(p.id as string);
      }
      if (p.title !== undefined && !nonEmpty(p.title)) r.err(path, 'title is empty');
      if (!nonEmpty(p.text)) r.err(path, 'text is empty');
      else {
        const words = wordCount(p.text);
        if (forPeque && words > V.peque.passageWords) r.warn(path, `${words} words (over ${V.peque.passageWords} is long for new readers)`);
        else if (!forPeque && words > V.grande.passageWords) r.warn(path, `${words} words (over ${V.grande.passageWords} is long for one session)`);
        const gaps = gapsOf(p.text);
        if (isStr(p.id) && gaps.length) c.gaps.set(p.id, gaps);
        if (new Set(gaps).size !== gaps.length) r.err(path, 'the same gap is twice in the text (each {n} once)');
        else if (gaps.some((n, k) => n !== k + 1)) r.warn(path, 'number the gaps {1}, {2}, {3}… as they come in the text: they are asked in that order');
        if (gaps.length > V.sheetGapsMax) r.warn(path, `${gaps.length} gaps (over ${V.sheetGapsMax} is too much for one lesson)`);
        if (/[{}]/.test(p.text.replace(/\{\d{1,2}\}/g, ''))) r.warn(path, 'has a brace that is not a gap (write {1}, without spaces)');
        if (p.style === 'chat') p.text.trim().split('\n').forEach((line, k) => {
          if (!chatLine(line)) r.err(path, `line ${k + 1} of the chat must be "Name: what they say", not ${q(line)}`);
        });
      }
      if (p.style !== undefined && p.style !== 'chat' && p.style !== 'note') r.err(path, `style must be "chat" or "note" (or left out), not ${JSON.stringify(p.style)}`);
      if (hasStar([p.title, p.text])) r.warn(path, ONLY_CARDS);
      checkLang(r, path, p.lang, 'lang', false);
      checkVisual(r, path, p.visual);
    });
  }

  if (!Array.isArray(raw.units) || raw.units.length === 0) {
    r.err(P, 'units must be a non-empty list');
  } else {
    const unitIds = new Set<string>();
    raw.units.forEach((u, ui) => {
      const up0 = `units[${ui}]`;
      if (!isObj(u)) { r.err(up0, 'unit must be an object'); return; }
      const up = isStr(u.id) && u.id ? `${up0} (id ${q(u.id)})` : up0;
      r.unknownKeys(u, up, ['id', 'title', 'description', 'skills']);
      if (checkId(r, up, u.id, 'unit id')) {
        if (unitIds.has(u.id as string)) r.err(up, `unit id ${q(u.id)} is used twice`);
        unitIds.add(u.id as string);
      }
      if (!nonEmpty(u.title)) r.err(up, 'title is empty');
      else titleAdvice(r, up, u.title);
      if (u.description !== undefined && !isStr(u.description)) r.err(up, 'description must be a text');
      if (!Array.isArray(u.skills) || u.skills.length === 0) { r.err(up, 'skills must be a non-empty list'); return; }
      const skillIds = new Set<string>();
      u.skills.forEach((s, si) => {
        const sp0 = `${up0}.skills[${si}]`;
        if (!isObj(s)) { r.err(sp0, 'skill must be an object'); return; }
        const sp = isStr(s.id) && s.id ? `${sp0} (id ${q(s.id)})` : sp0;
        r.unknownKeys(s, sp, ['id', 'title', 'goal', 'teach', 'items', 'generators']);
        if (checkId(r, sp, s.id, 'skill id')) {
          if (skillIds.has(s.id as string)) r.err(sp, `skill id ${q(s.id)} is used twice in this unit`);
          skillIds.add(s.id as string);
        }
        if (!nonEmpty(s.title)) r.err(sp, 'title is empty');
        else titleAdvice(r, sp, s.title);
        c.skill = sp0;
        if (s.goal !== undefined && !isStr(s.goal)) r.err(sp, 'goal must be a text');
        if (s.teach !== undefined) {
          if (!Array.isArray(s.teach)) r.err(sp, 'teach must be a list of cards');
          else s.teach.forEach((t, ti) => {
            const tp = `${sp0}.teach[${ti}]`;
            if (!isObj(t)) { r.err(tp, 'teach card must be an object { "text" }'); return; }
            r.unknownKeys(t, tp, ['title', 'text', 'lang', 'say', 'visual', 'example', 'words', 'perRow']);
            if (t.perRow !== undefined && (t.words === undefined || ![2, 3, 4].includes(t.perRow as number))) r.err(tp, 'perRow is 2, 3 or 4, on a card with words');
            if (!nonEmpty(t.text)) r.err(tp, 'text is empty');
            if (t.title !== undefined && !nonEmpty(t.title)) r.err(tp, 'title is empty');
            if (t.example !== undefined && !nonEmpty(t.example)) r.err(tp, 'example is empty');
            checkLang(r, tp, t.lang, 'lang', false);
            checkSpeak(r, tp, t.say);
            checkVisual(r, tp, t.visual);
            for (const f of ['title', 'text', 'example']) checkStars(r, `${tp}.${f}`, t[f]);
            if (hasStar(t.say)) r.warn(tp, 'say has a star (*): what is heard has none');
            checkWords(r, `${tp}.words`, t.words);
            if (t.words !== undefined && t.say !== undefined) r.warn(tp, 'say is not needed: a card with words says them one by one');
          });
        }
        const items = s.items;
        const gens = s.generators;
        if (items !== undefined && !Array.isArray(items)) r.err(sp, 'items must be a list');
        if (gens !== undefined && !Array.isArray(gens)) r.err(sp, 'generators must be a list');
        const nItems = Array.isArray(items) ? items.length : 0;
        const nGens = Array.isArray(gens) ? gens.length : 0;
        if (nItems + nGens === 0) r.err(sp, 'skill has no items and no generators');
        else if (nGens === 0 && nItems < V.minItemsPerSkill) r.warn(sp, `only ${nItems} item(s) and no generator (at least ${V.minItemsPerSkill} make a useful skill)`);
        if (Array.isArray(items)) items.forEach((it, ii) => checkQuestion(c, `${sp0}.items[${ii}]`, it));
        if (Array.isArray(gens)) gens.forEach((g, gi) => checkGenerator(c, `${sp0}.generators[${gi}]`, g));
      });
    });
  }
  for (const id of c.passages) if (!c.usedPassages.has(id)) r.warn(`passages (id ${q(id)})`, 'no question uses this passage');
  for (const [id, use] of c.passageUse) {
    if (use.skills.size > 1) {
      r.warn(`passages (id ${q(id)})`, `its questions are split across ${[...use.skills].join(', ')}: keep them in one skill`);
    }
    if (use.count < V.minPassageQuestions) {
      r.warn(`passages (id ${q(id)})`, `only ${use.count} question(s) use it (a text is worth ${V.minPassageQuestions}-5 questions)`);
    }
  }

  for (const [id, gaps] of c.gaps) for (const n of new Set(gaps)) {
    if (!c.gapUse.has(`${id}#${n}`)) r.err(`passages (id ${q(id)})`, `no question asks for gap {${n}} (an "mcq" with "passage": ${q(id)} and "gap": ${n})`);
  }
  for (const id of r.pictures) if (!r.usedPictures.has(id)) r.warn(`pictures (id ${q(id)})`, 'nothing shows this picture');

  if (r.errors.length) return { ok: false, errors: r.errors, warnings: r.warnings };
  return { ok: true, pack: JSON.parse(JSON.stringify(raw)) as ContentPack, warnings: r.warnings };
}

/** "packs/a.json", "v1.2/a.b.json": relative, lowercase, no empty or dot-leading folder (so no "//", "..", "/x"). */
const INDEX_FILE = /^(?:[a-z0-9_-][a-z0-9_.-]*\/)*[a-z0-9_-][a-z0-9_.-]*\.json$/;

/** Validate `public/content/index.json`. Never throws. */
export function validateIndex(raw: unknown): IndexValidation {
  try {
    return checkIndex(raw);
  } catch (e) {
    return { ok: false, errors: [`index: could not be checked (${e instanceof Error ? e.message : String(e)})`], warnings: [] };
  }
}

function checkIndex(raw: unknown): IndexValidation {
  const r = new Report();
  if (!isObj(raw)) return { ok: false, errors: ['index: must be a JSON object'], warnings: [] };
  r.unknownKeys(raw, 'index', ['updated', 'packs']);
  if (!isDayKey(raw.updated)) r.err('index', `updated must be a real date "YYYY-MM-DD", not ${JSON.stringify(raw.updated)}`);
  if (!Array.isArray(raw.packs)) {
    r.err('index', 'packs must be a list');
  } else {
    const ids = new Map<string, number>();
    const files = new Map<string, number>();
    raw.packs.forEach((p, i) => {
      const pp0 = `index.packs[${i}]`;
      if (!isObj(p)) { r.err(pp0, 'must be an object'); return; }
      const pp = isStr(p.id) && p.id ? `${pp0} (id ${q(p.id)})` : pp0;
      r.unknownKeys(p, pp, ['id', 'file', 'version', 'title', 'subject', 'default', 'audience', 'grade']);
      if (checkId(r, pp, p.id, 'pack id')) {
        if (ids.has(p.id as string)) r.err(pp, `pack ${q(p.id)} is listed twice (also index.packs[${ids.get(p.id as string)}])`);
        else ids.set(p.id as string, i);
      }
      if (!nonEmpty(p.file) || !INDEX_FILE.test(p.file)) {
        r.err(pp, `file must be a relative path like "packs/${isStr(p.id) ? p.id : 'my-pack'}.json"`);
      } else if (files.has(p.file)) {
        r.err(pp, `file ${q(p.file)} is listed twice`);
      } else files.set(p.file, i);
      if (!isInt(p.version) || p.version < 1) r.err(pp, 'version must be a positive whole number');
      if (!nonEmpty(p.title)) r.err(pp, 'title is empty');
      if (!SUBJECT_IDS.includes(p.subject as never)) r.err(pp, `subject must be one of ${SUBJECT_IDS.join(', ')}`);
      if (p.default !== undefined && typeof p.default !== 'boolean') r.err(pp, 'default must be true or false');
      if (p.audience !== undefined && !AUDIENCES.includes(p.audience as never)) r.err(pp, 'audience must be "peque", "grande" or "all"');
      if (p.grade !== undefined && !isStr(p.grade)) r.err(pp, 'grade must be a text');
    });
  }
  if (r.errors.length) return { ok: false, errors: r.errors, warnings: r.warnings };
  return { ok: true, index: JSON.parse(JSON.stringify(raw)) as ContentIndex, warnings: r.warnings };
}

/** Is a question tagged so that Spanish accents count? */
export function accentsCount(tags: readonly string[] | undefined): boolean {
  return !!tags && tags.includes(ACCENT_TAG);
}
