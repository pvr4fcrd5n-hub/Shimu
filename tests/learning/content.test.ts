/** The shipped content: every pack validates cleanly, the index matches, and the packs work over a holiday. */
import { describe, expect, it } from 'vitest';
import type { ChoiceLike, ContentPack, Profile, Question } from '../../src/core/types';
import { correctAnswer, createLearning, LEARNING_CONFIG, QUESTION_TYPES, validateIndex, validatePack } from '../../src/core/learning';
import { createRng, seedFrom } from '../../src/core/util/rng';
import { addDays } from '../../src/core/util/time';
import { makeProfile, shippedIndex, shippedPacks } from './fixtures';

const packs = shippedPacks();
const byId = (id: string) => packs.find(p => p.id === id)!;
const questions = (p: ContentPack): Question[] => p.units.flatMap(u => u.skills.flatMap(s => s.items ?? []));

describe('shipped packs', () => {
  it('the index validates and lists the packs in the order they are offered', () => {
    const v = validateIndex(shippedIndex());
    expect(v.ok && v.warnings).toEqual([]);
    expect(packs.map(p => p.id)).toEqual([
      'mate-tablas', 'ingles-inicio', 'ingles2-repaso', 'ingles2-nuevo',
      'mate2-sumas-restas', 'mate2-series-problemas', 'esp2-verbos', 'esp2-palabras', 'esp2-lecturas',
      'mate-grande', 'lectura-grande', 'ingles-grande',
    ]);
  });

  it.each(packs.map(p => [p.id, p] as const))('%s validates with zero errors and zero warnings', (_id, pack) => {
    const v = validatePack(pack);
    if (!v.ok) throw new Error(v.errors.join('\n'));
    expect(v.warnings).toEqual([]);
  });

  it('index entries match their packs', () => {
    for (const e of shippedIndex().packs as Record<string, unknown>[]) {
      const p = byId(e.id as string);
      expect(e.version).toBe(p.version);
      expect(e.title).toBe(p.title);
      expect(e.subject).toBe(p.subject);
      expect(e.audience ?? 'all').toBe(p.audience ?? 'all');
      expect(e.default ?? false).toBe(p.default ?? false);
    }
  });

  it('audiences and defaults', () => {
    expect(packs.map(p => [p.id, p.audience, p.default, p.pace])).toEqual([
      ['mate-tablas', 'peque', true, undefined],
      // second-grade English: the basics, then the book they finished, then the one they start
      ['ingles-inicio', 'peque', true, 'repaso'], ['ingles2-repaso', 'peque', true, 'repaso'], ['ingles2-nuevo', 'peque', true, 'clase'],
      // the second-grade holiday review: school work the children already saw
      ['mate2-sumas-restas', 'peque', true, 'repaso'], ['mate2-series-problemas', 'peque', true, 'repaso'],
      ['esp2-verbos', 'peque', true, 'repaso'], ['esp2-palabras', 'peque', true, 'repaso'], ['esp2-lecturas', 'peque', true, 'repaso'],
      ['mate-grande', 'grande', true, undefined], ['lectura-grande', 'grande', true, undefined], ['ingles-grande', 'grande', true, undefined],
    ]);
  });

  it('English goes one step at a time: the basics, the review, the new book', () => {
    expect(packs.filter(p => p.after).map(p => [p.id, p.after])).toEqual([['ingles2-repaso', 'ingles-inicio'], ['ingles2-nuevo', 'ingles2-repaso']]);
  });

  it('a prompt is read by the voice of its own language', () => {
    const en = /\b(the|is|are|what|which|who|where|choose|look|listen|find|put|complete|read|how|many|does|right|words?|sentence)\b/gi;
    const es = /[áéíóúñ¿¡«»]|\b(el|la|los|las|que|un|una|de|en|y|es|son|ordena|escucha|escribe|une|completa|elige|toca)\b/i;
    const wrong: string[] = [];
    for (const p of packs) for (const q of questions(p)) {
      const lang = q.lang ?? p.promptLang, says = q.prompt.replace(/\b(Mía|Tomás)\b/g, '');
      if (lang === 'es' ? (says.match(en) ?? []).length >= 2 && !es.test(says) : es.test(says)) wrong.push(`${p.id}/${q.id} (${lang}): ${q.prompt}`);
    }
    expect(wrong).toEqual([]);
  });

  it('the English books: short texts, a picture or a sound for most questions, every scene used', () => {
    for (const id of ['ingles2-repaso', 'ingles2-nuevo']) {
      const p = byId(id), qs = questions(p), used = JSON.stringify([p.units, p.passages]);
      for (const ps of p.passages!) expect(ps.text.split(/\s+/).filter(Boolean).length, ps.id).toBeLessThanOrEqual(120);
      for (const pic of p.pictures!) expect(used.includes(`"${pic.id}"`), `${id}: ${pic.id}`).toBe(true);
      expect(new Set(qs.map(q => q.type)).size, id).toBeGreaterThanOrEqual(8);
      for (const q of qs) expect(q.explain, q.id).toBeTruthy();
    }
  });

  it('the second-grade review: column sums one generator per skill, passages short enough for a new reader', () => {
    const sums = byId('mate2-sumas-restas');
    expect(sums.units.map(u => [u.id, u.skills.map(s => s.id)])).toEqual([['dos-cifras', ['suma-2', 'resta-2']], ['tres-cifras', ['suma-3', 'resta-3']]]);
    for (const s of sums.units.flatMap(u => u.skills)) {
      expect(s.generators?.length, s.id).toBe(1);
      expect(s.generators![0]!.kind).toBe('column_op');
      expect(s.teach?.length, s.id).toBeGreaterThan(0);
    }
    for (const ps of byId('esp2-lecturas').passages!) {
      expect(ps.text.split(/\s+/).filter(Boolean).length, ps.id).toBeLessThanOrEqual(120);
    }
  });

  it('mate-tablas: one unit per table in the order 2, 5, 10, 3, 4, 6, 9, 8, 7, then a mixed unit; every table has tricks', () => {
    const p = byId('mate-tablas');
    expect(p.units.map(u => u.id)).toEqual(['tabla-2', 'tabla-5', 'tabla-10', 'tabla-3', 'tabla-4', 'tabla-6', 'tabla-9', 'tabla-8', 'tabla-7', 'revueltas']);
    for (const u of p.units.slice(0, 9)) expect(u.skills[0].teach?.length).toBeGreaterThan(0);
  });

  it('ingles-inicio uses every question type, and its English words can be heard', () => {
    const qs = questions(byId('ingles-inicio'));
    expect(new Set(qs.map(q => q.type))).toEqual(new Set(QUESTION_TYPES));
    expect(qs.some(q => q.type === 'fill' && q.bank)).toBe(true);
    // a side of a question either speaks or is silent as a whole: silent only where hearing it would give the answer away,
    // or where it is Spanish, a letter or a number
    const silent = (c: ChoiceLike): boolean => typeof c === 'string' || !!(c.text && !c.say);
    let heard = 0, quiet = 0;
    for (const q of qs) {
      const sides: ChoiceLike[][] = q.type === 'mcq' ? [q.options] : q.type === 'match' ? [q.pairs.map(x => x.left), q.pairs.map(x => x.right)]
        : q.type === 'memory' ? [q.pairs.map(x => x.a), q.pairs.map(x => x.b)] : q.type === 'sort' ? [q.groups.flatMap(g => g.items)] : [];
      for (const side of sides) {
        const n = side.filter(silent).length;
        expect(n === 0 || n === side.length, `${q.id}: some of its options speak and some do not`).toBe(true);
        if (n) quiet++; else heard++;
      }
    }
    expect(heard / (heard + quiet)).toBeGreaterThan(0.85);
    for (const q of qs.filter(x => x.type === 'spell')) expect(q.say?.lang).toBe('en');
  });

  it('every authored question is answerable with its own right answer', () => {
    const L = createLearning(packs);
    for (const p of packs) for (const q of questions(p)) expect(L.checkAnswer(q, correctAnswer(q)).ok, `${p.id}/${q.id}`).toBe(true);
  });

  it('lectura-grande: three passages of 120-200 words with 4-5 questions each; accent items are tagged', () => {
    const p = byId('lectura-grande');
    expect(p.passages!.length).toBe(3);
    for (const ps of p.passages!) {
      const words = ps.text.split(/\s+/).filter(Boolean).length;
      expect(words, ps.id).toBeGreaterThanOrEqual(120);
      expect(words, ps.id).toBeLessThanOrEqual(200);
      const n = questions(p).filter(q => q.passage === ps.id).length;
      expect(n).toBeGreaterThanOrEqual(4);
      expect(n).toBeLessThanOrEqual(5);
    }
    expect(questions(p).filter(q => q.tags?.includes('acentos')).length).toBeGreaterThanOrEqual(5);
  });
});

/** Play `days` days, the lessons of the plan and the ones the "Refuerzo" adds on its own, with everything answered right (or with a miss pattern); returns the profile. `watch` sees every lesson before it is played. */
function holiday(stage: 'peque' | 'grande', days: number, miss = (_k: string, _d: number) => false, watch?: (packId: string, day: number, p: Profile, L: ReturnType<typeof createLearning>) => void): { p: Profile; L: ReturnType<typeof createLearning> } {
  const L = createLearning(packs);
  const p = makeProfile({ stage });
  L.offerPacks(p);
  let now = 1_800_000_000_000;
  for (let d = 0; d < days; d++) {
    const day = addDays('2026-12-14', d);
    const targets = L.planStudyTargets(p, day, createRng(seedFrom('study', day, p.id)), 3);
    expect(targets.length).toBeGreaterThan(0);
    const extras = L.planBoostTargets!(p, day, targets).map(t => ({ ...t, extra: true }));
    for (const t of [...targets.map(x => ({ ...x, extra: false })), ...extras]) {
      watch?.(t.packId, d + 1, p, L);
      const plan = L.buildSession(p, t, day, createRng(seedFrom('session', day, t.packId, t.skills.join())));
      expect(plan.items.length).toBeGreaterThan(0);
      const run = L.startRun(plan, { now });
      const start = now;
      for (let g = 0; g < 500 && !run.isDone(); g++) {
        const s = run.current();
        if (s.kind === 'teach') {
          run.next((now += 2000));
          if (s.lastOfSkill && s.skill) L.markTaught(p.learning, s.skill);
          continue;
        }
        if (s.kind !== 'question') break;
        const wrong = s.comeback === 0 && miss(s.item.key, d);
        const o = run.answer(wrong ? '__nope__' : correctAnswer(s.item.question), (now += 4000));
        if (o.record) L.recordAnswer(p.learning, o.record.key, o.record.ok, o.record.firstTry, day, now);
        run.next((now += 500));
      }
      expect(run.isDone()).toBe(true);
      L.storeResult(p.learning, L.summarize(plan, run.answers(), start, now), t.extra);
    }
    now += 86_400_000;
  }
  return { p, L };
}

describe('a three-week holiday with the shipped packs', () => {
  it('peque: every topic of the school review is reached, tables and English keep opening, and reviews come back', () => {
    const days = 22, { p, L } = holiday('peque', days, (k, d) => (k.length + d) % 5 === 0);
    const seenOf = (packId: string, unitId: string, skillId: string) =>
      L.lib.itemKeys(`${packId}/${unitId}/${skillId}`).filter(k => p.learning.items[k]).length;
    const started = (packId: string) => L.lib.packs().find(x => x.id === packId)!.units
      .filter(u => u.skills.some(s => seenOf(packId, u.id, s.id) > 0)).length;
    // three lessons a day are one of mathematics, one of Spanish and one of English, so each of the
    // packs of mathematics and Spanish has a lesson every third day at best: the review packs
    // (`pace: 'repaso'`) still reach every one of their skills
    // (English has the basics first; its review of the book ends after the three weeks, see below)
    for (const pack of packs.filter(x => x.pace === 'repaso' && x.id !== 'ingles2-repaso')) {
      for (const u of pack.units) for (const s of u.skills) expect(seenOf(pack.id, u.id, s.id), `${pack.id}/${s.id}`).toBeGreaterThanOrEqual(LEARNING_CONFIG.plan.openAfterSchool);
    }
    // as many subtractions as sums: fresh exercises go to the least practised skill of a lesson
    const sums = (u: string, s: string) => seenOf('mate2-sumas-restas', u, s);
    expect(Math.abs(sums('dos-cifras', 'suma-2') - sums('dos-cifras', 'resta-2'))).toBeLessThanOrEqual(4);
    expect(started('mate-tablas')).toBeGreaterThanOrEqual(2);
    // English is one step at a time: with the two lessons of the "Refuerzo" the basics are done and the review of the
    // first book is well on its way before the holiday ends; the new book waits
    expect(started('ingles-inicio')).toBe(byId('ingles-inicio').units.length);
    expect(started('ingles2-repaso')).toBeGreaterThanOrEqual(2);
    expect(started('ingles2-nuevo')).toBe(0);
    expect(Object.keys(p.learning.taught).length).toBeGreaterThanOrEqual(20);
    expect(Object.values(p.learning.items).some(m => m.seen >= 3)).toBe(true);
    const { maxSessions, maxPractice } = LEARNING_CONFIG;
    expect(p.learning.sessions.length).toBe(Math.min(maxSessions, days * 3) + Math.min(maxPractice, days * 2));
  });

  it('English: no lesson of a book before every topic of the step before it was started', () => {
    const chain = ['ingles-inicio', 'ingles2-repaso', 'ingles2-nuevo'], first = new Map<string, number>();
    holiday('peque', 45, (k, d) => (k.length + d) % 5 === 0, (packId, day, p, L) => {
      const i = chain.indexOf(packId);
      if (i < 0 || first.has(packId)) return;
      first.set(packId, day);
      for (const before of chain.slice(0, i)) for (const u of byId(before).units) for (const s of u.skills) {
        const keys = L.lib.itemKeys(`${before}/${u.id}/${s.id}`), seen = keys.filter(k => p.learning.items[k]).length;
        expect(seen, `${before}/${s.id} before ${packId}`).toBeGreaterThanOrEqual(Math.min(LEARNING_CONFIG.plan.openAfterSchool, keys.length));
      }
    });
    expect([...first.keys()]).toEqual(chain);
    // the days the family lives, with one miss in five: the basics inside the holiday (measured: 13 days), the first
    // book done in about four weeks (day 25), then the new one
    expect(first.get('ingles2-repaso')!).toBeLessThanOrEqual(16);
    expect(first.get('ingles2-nuevo')!).toBeLessThanOrEqual(30);
  });

  it('grande: all three packs progress', () => {
    const { p } = holiday('grande', 14);
    for (const id of ['mate-grande', 'lectura-grande', 'ingles-grande']) {
      expect(Object.keys(p.learning.items).some(k => k.startsWith(`${id}/`)), id).toBe(true);
    }
    expect(Object.keys(p.study.packs).sort()).toEqual(['ingles-grande', 'lectura-grande', 'mate-grande']);
  });
});
