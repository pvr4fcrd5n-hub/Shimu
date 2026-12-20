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
import { normalizeText } from './words';
import { isDayKey } from '../util/time';

export type PackValidation = { ok: true; pack: ContentPack; warnings: string[] } | { ok: false; errors: string[]; warnings: string[] };
export type IndexValidation = { ok: true; index: ContentIndex; warnings: string[] } | { ok: false; errors: string[]; warnings: string[] };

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
};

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
  }
}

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

const BASE_KEYS = ['id', 'type', 'prompt', 'lang', 'say', 'autoSay', 'visual', 'hint', 'explain', 'level', 'tags', 'passage'];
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
 * the input becomes an error.
 */
export function validatePack(raw: unknown): PackValidation {
  try {
    return checkPack(raw);
  } catch (e) {
    return { ok: false, errors: [`pack: could not be checked (${e instanceof Error ? e.message : String(e)})`], warnings: [] };
  }
}

function checkPack(raw: unknown): PackValidation {
  const r = new Report();
  if (!isObj(raw)) return { ok: false, errors: ['pack: must be a JSON object'], warnings: [] };
  const P = 'pack';
  r.unknownKeys(raw, P, ['id', 'version', 'title', 'subject', 'promptLang', 'targetLang', 'grade', 'description', 'icon', 'color', 'audience', 'default', 'pace', 'passages', 'units']);
  checkId(r, P, raw.id, 'pack id');
  if (!isInt(raw.version) || raw.version < 1) r.err(P, `version must be a positive whole number, not ${JSON.stringify(raw.version)}`);
  if (!nonEmpty(raw.title)) r.err(P, 'title is empty');
  if (!SUBJECT_IDS.includes(raw.subject as never)) r.err(P, `subject must be one of ${SUBJECT_IDS.join(', ')}, not ${JSON.stringify(raw.subject)}`);
  checkLang(r, P, raw.promptLang, 'promptLang', true);
  checkLang(r, P, raw.targetLang, 'targetLang', true);
  for (const f of ['grade', 'description', 'icon'] as const) if (raw[f] !== undefined && !isStr(raw[f])) r.err(P, `${f} must be a text`);
  if (raw.color !== undefined && (!isStr(raw.color) || !/^#[0-9a-fA-F]{6}$/.test(raw.color))) r.err(P, 'color must be "#RRGGBB"');
  if (raw.audience !== undefined && !AUDIENCES.includes(raw.audience as never)) r.err(P, `audience must be "peque", "grande" or "all", not ${JSON.stringify(raw.audience)}`);
  if (raw.pace !== undefined && raw.pace !== 'repaso') r.err(P, `pace must be "repaso" (or left out), not ${JSON.stringify(raw.pace)}`);
  if (raw.default !== undefined && typeof raw.default !== 'boolean') r.err(P, 'default must be true or false');
  const forPeque = audienceIncludesPeque(raw.audience);
  const c: PackCtx = { r, forPeque, passages: new Set(), usedPassages: new Set(), itemIds: new Map(), skill: '', passageUse: new Map() };

  if (raw.passages !== undefined) {
    if (!Array.isArray(raw.passages)) r.err(P, 'passages must be a list');
    else raw.passages.forEach((p, i) => {
      const pp = `passages[${i}]`;
      if (!isObj(p)) { r.err(pp, 'must be an object { "id", "text" }'); return; }
      const path = isStr(p.id) && p.id ? `${pp} (id ${q(p.id)})` : pp;
      r.unknownKeys(p, path, ['id', 'title', 'text', 'lang', 'visual']);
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
      }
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
            r.unknownKeys(t, tp, ['title', 'text', 'lang', 'say', 'visual', 'example']);
            if (!nonEmpty(t.text)) r.err(tp, 'text is empty');
            if (t.title !== undefined && !nonEmpty(t.title)) r.err(tp, 'title is empty');
            if (t.example !== undefined && !nonEmpty(t.example)) r.err(tp, 'example is empty');
            checkLang(r, tp, t.lang, 'lang', false);
            checkSpeak(r, tp, t.say);
            checkVisual(r, tp, t.visual);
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
