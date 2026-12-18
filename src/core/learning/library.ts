/**
 * The content library: the loaded packs, indexed by skill ref and item key.
 * Skill ref "packId/unitId/skillId"; item key "packId/itemId" or "packId/genId:factId".
 * Packs are validated on the way in: an invalid pack is left out (see `rejected()`), it never throws.
 */
import type { ContentPack, GeneratorSpec, Passage, PackId, Question, Skill, Unit } from '../types';
import type { Rng } from '../ctx';
import type { ContentLibrary, ItemKey, SkillRef } from './api';
import { validatePack } from './validate';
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
  if (q.visual && (q.visual.kind === 'text' || q.visual.kind === 'emoji')) parts.push(q.visual.value);
  if (q.type === 'spell') parts.push(`(${q.word})`);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export function createLibrary(packs: readonly unknown[] = []): Library {
  const byId = new Map<PackId, ContentPack>();
  const rejected: { id: string; errors: string[] }[] = [];
  for (const raw of packs) {
    const v = validatePack(raw);
    const id = typeof (raw as { id?: unknown })?.id === 'string' ? (raw as { id: string }).id : '?';
    if (!v.ok) { rejected.push({ id, errors: v.errors }); continue; }
    // a later copy of the same pack id replaces an earlier one
    byId.set(v.pack.id, v.pack);
  }
  const order = [...byId.values()];

  const skills = new Map<SkillRef, { pack: ContentPack; unit: Unit; skill: Skill }>();
  const keysOf = new Map<SkillRef, ItemKey[]>();
  const items = new Map<ItemKey, ItemEntry>();
  const passages = new Map<string, Passage>();
  for (const pack of order) {
    let n = 0;
    for (const p of pack.passages ?? []) passages.set(`${pack.id}/${p.id}`, p);
    for (const unit of pack.units) {
      for (const skill of unit.skills) {
        const ref = skillRefOf(pack.id, unit.id, skill.id);
        skills.set(ref, { pack, unit, skill });
        const keys: ItemKey[] = [];
        for (const question of skill.items ?? []) {
          const key = `${pack.id}/${question.id}`;
          items.set(key, { kind: 'item', key, ref, pack, question, order: n++ });
          keys.push(key);
        }
        for (const spec of skill.generators ?? []) {
          for (const f of generatorFacts(spec)) {
            const key = `${pack.id}/${spec.id}:${f.id}`;
            items.set(key, { kind: 'fact', key, ref, pack, spec, factId: f.id, order: n++ });
            keys.push(key);
          }
        }
        keysOf.set(ref, keys);
      }
    }
  }

  return {
    packs: () => order.slice(),
    pack: id => byId.get(id),
    skillRefs(packId, units = 'all') {
      const pack = byId.get(packId);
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
      if (e.kind === 'item') return describeQuestion(e.question);
      return factLabel(e.spec, e.factId);
    },
    passage: (packId, id) => passages.get(`${packId}/${id}`),
    rejected: () => rejected.map(r => ({ id: r.id, errors: r.errors.slice() })),
  };
}
