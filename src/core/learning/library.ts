/**
 * The content library: the loaded packs, indexed by skill ref and item key.
 * Skill ref "packId/unitId/skillId"; item key "packId/itemId" or "packId/genId:factId".
 * Packs are validated on the way in: an invalid pack is left out (see `rejected()`), it never throws.
 */
import type { ContentPack, GeneratorSpec, Passage, PackId, Question, Skill, Unit } from '../types';
import type { Rng } from '../ctx';
import type { ContentLibrary, ItemKey, SkillRef } from './api';
import { validatePack } from './validate';
import { sheetText } from './sheet';
import { factLabel, generatorFacts, makeFactQuestion, type GenContext } from './generators';

/** Where an item key points. */
export type ItemEntry =
  | { kind: 'item'; key: ItemKey; ref: SkillRef; pack: ContentPack; question: Question; order: number }
  | { kind: 'fact'; key: ItemKey; ref: SkillRef; pack: ContentPack; spec: GeneratorSpec; factId: string; order: number };

export interface Library extends ContentLibrary {
  /** Look up an item key (undefined for keys of removed content). */
  item(key: ItemKey): ItemEntry | undefined;
  /** A concrete question for an item key: authored items are copied, facts are generated with `rng`. */
  question(key: ItemKey, rng: Rng): Question | undefined;
  /** Readable one-line form of an item for parents (prompt plus what it is about). */
  describe(key: ItemKey): string;
  passage(packId: PackId, id: string): Passage | undefined;
  /** Packs that were left out because they did not validate. */
  rejected(): { id: string; errors: string[] }[];
  /** Listed by the content index but not loaded this time (`createLibrary(packs, { missing })`). */
  missing(id: PackId): boolean;
}

export const skillRefOf = (packId: string, unitId: string, skillId: string): SkillRef => `${packId}/${unitId}/${skillId}`;

/** "packId/x" → "packId". */
export const packOfKey = (key: string): string => {
  const i = key.indexOf('/');
  return i < 0 ? key : key.slice(0, i);
};

export function genContextOf(pack: ContentPack): GenContext {
  return { promptLang: pack.promptLang, targetLang: pack.targetLang, audience: pack.audience ?? 'all' };
}

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** One readable line for a question (used by reports): the prompt plus the text it is about. */
export function describeQuestion(q: Question): string {
  const parts = [q.prompt.trim()];
  if (q.type === 'fill') parts.push(q.text);
  const v = q.visual;
  const shown = !v ? '' : v.kind === 'text' || v.kind === 'emoji' ? v.value
    : v.kind === 'column' ? `${v.a} ${v.op === 'add' ? '+' : '−'} ${v.b}`
    : v.kind === 'thing' && !q.say ? `(${v.is.replace(/_/g, ' ')})` : '';
  if (shown) parts.push(shown);
  if (q.type === 'spell') parts.push(`(${q.word})`);
  else if (!shown && q.say && !q.prompt.toLowerCase().includes(q.say.text.toLowerCase())) {
    // listening items look alike ("Escucha. ¿Qué número es?"): say what was heard
    parts.push(`(${q.say.text})`);
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/** The sentence of the gap a question asks for (every gap has the same prompt): " (I … a dog.)". */
function gapLine(q: Question, p: Passage | undefined): string {
  if (!p || q.gap === undefined) return '';
  // (no lookbehind: older Safari on tablets cannot parse it)
  const line = (p.text.match(/[^.!?\n]+[.!?]*/g) ?? []).find(l => l.includes(`{${q.gap}}`));
  return line ? ` (${sheetText({ text: line }).trim()})` : '';
}

/** `missing`: pack ids the content index lists but that could not be loaded (see `ContentLibrary.missing`). */
export function createLibrary(packs: readonly unknown[] = [], opts: { missing?: readonly unknown[] } = {}): Library {
  const byId = new Map<PackId, ContentPack>();
  const rejected: { id: string; errors: string[] }[] = [];
  const idOf = (raw: unknown): string => {
    try {
      const id = (raw as { id?: unknown })?.id;
      return typeof id === 'string' ? id : '?';
    } catch { return '?'; }
  };
  for (const raw of Array.isArray(packs) ? packs : []) {
    const v = validatePack(raw);
    if (!v.ok) { rejected.push({ id: idOf(raw), errors: v.errors }); continue; }
    // a later copy of the same pack id replaces an earlier one
    byId.set(v.pack.id, v.pack);
  }

  const skills = new Map<SkillRef, { pack: ContentPack; unit: Unit; skill: Skill }>();
  const keysOf = new Map<SkillRef, ItemKey[]>();
  const items = new Map<ItemKey, ItemEntry>();
  const passages = new Map<string, Passage>();
  const order: ContentPack[] = [];
  for (const pack of byId.values()) {
    // index one pack at a time: if anything in it fails, only that pack is left out
    const pSkills: [SkillRef, { pack: ContentPack; unit: Unit; skill: Skill }][] = [];
    const pKeys: [SkillRef, ItemKey[]][] = [];
    const pItems: [ItemKey, ItemEntry][] = [];
    const pPassages: [string, Passage][] = [];
    try {
      let n = 0;
      for (const p of pack.passages ?? []) pPassages.push([`${pack.id}/${p.id}`, p]);
      for (const unit of pack.units) {
        for (const skill of unit.skills) {
          const ref = skillRefOf(pack.id, unit.id, skill.id);
          pSkills.push([ref, { pack, unit, skill }]);
          const keys: ItemKey[] = [];
          for (const question of skill.items ?? []) {
            const key = `${pack.id}/${question.id}`;
            pItems.push([key, { kind: 'item', key, ref, pack, question, order: n++ }]);
            keys.push(key);
          }
          for (const spec of skill.generators ?? []) {
            for (const f of generatorFacts(spec)) {
              const key = `${pack.id}/${spec.id}:${f.id}`;
              pItems.push([key, { kind: 'fact', key, ref, pack, spec, factId: f.id, order: n++ }]);
              keys.push(key);
            }
          }
          pKeys.push([ref, keys]);
        }
      }
    } catch (e) {
      rejected.push({ id: pack.id, errors: [`pack: could not be loaded (${e instanceof Error ? e.message : String(e)})`] });
      continue;
    }
    order.push(pack);
    for (const [k, v] of pSkills) skills.set(k, v);
    for (const [k, v] of pKeys) keysOf.set(k, v);
    for (const [k, v] of pItems) items.set(k, v);
    for (const [k, v] of pPassages) passages.set(k, v);
  }
  const loaded = new Map(order.map(p => [p.id, p] as const));
  const late = new Set((Array.isArray(opts?.missing) ? opts.missing : []).filter((id): id is string => typeof id === 'string' && !loaded.has(id)));

  return {
    packs: () => order.slice(),
    pack: id => loaded.get(id),
    missing: id => late.has(id),
    skillRefs(packId, units = 'all') {
      const pack = loaded.get(packId);
      if (!pack) return [];
      const out: SkillRef[] = [];
      for (const u of pack.units) {
        if (units !== 'all' && !units.includes(u.id)) continue;
        for (const s of u.skills) out.push(skillRefOf(pack.id, u.id, s.id));
      }
      return out;
    },
    skill: ref => skills.get(ref),
    itemKeys: ref => (keysOf.get(ref) ?? []).slice(),
    item: key => items.get(key),
    question(key, rng) {
      const e = items.get(key);
      if (!e) return undefined;
      if (e.kind === 'item') return clone(e.question);
      return makeFactQuestion(e.spec, e.factId, rng, genContextOf(e.pack));
    },
    describe(key) {
      const e = items.get(key);
      if (!e) return key;
      if (e.kind === 'item') return describeQuestion(e.question) + gapLine(e.question, passages.get(`${e.pack.id}/${e.question.passage}`));
      return factLabel(e.spec, e.factId);
    },
    passage: (packId, id) => passages.get(`${packId}/${id}`),
    rejected: () => rejected.map(r => ({ id: r.id, errors: r.errors.slice() })),
  };
}
