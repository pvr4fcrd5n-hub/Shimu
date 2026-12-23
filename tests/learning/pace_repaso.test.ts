/**
 * School work (docs/LEARNING.md "School work"). `pace: 'repaso'`, a pack the child already saw at school,
 * opens a skill with every lesson, two of them when the lesson before went well. `pace: 'clase'`, the book the
 * class is on, takes one lesson to learn and one to practise. Both keep half of each review for fresh
 * exercises and give them to the least practised skill. The same pack without `pace` keeps the pace for
 * brand-new material.
 */
import { describe, expect, it } from 'vitest';
import type { ContentPack, Profile, StudyMode } from '../../src/core/types';
import { correctAnswer, createLearning, LEARNING_CONFIG, validatePack } from '../../src/core/learning';
import { createRng, seedFrom } from '../../src/core/util/rng';
import { addDays } from '../../src/core/util/time';
import { makeProfile, mcq } from './fixtures';

const many = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => mcq(`${prefix}${i + 1}`));

/** Two units: u1 has a long skill (20 items) and a second skill, u2 two short ones. */
function pack(pace?: 'repaso' | 'clase'): ContentPack {
  return {
    id: 'rp', version: 1, title: 'Repaso de prueba', subject: 'mate', promptLang: 'es', targetLang: 'es', audience: 'peque',
    ...(pace ? { pace } : {}),
    units: [
      { id: 'u1', title: 'Unidad 1', skills: [
        { id: 'a', title: 'A', teach: [{ text: 'Así.' }], items: many('a', 20) },
        { id: 'b', title: 'B', teach: [{ text: 'Así.' }], items: many('b', 20) },
      ] },
      { id: 'u2', title: 'Unidad 2', skills: [
        { id: 'c', title: 'C', items: many('c', 8) },
        { id: 'd', title: 'D', items: many('d', 8) },
      ] },
    ],
  };
}

interface Lesson { day: string; mode: StudyMode; title: string; skills: string[]; fresh: number; total: number; taught: string[]; halves: boolean }

/** One lesson of the pack every `every` days; `wrong` says which answers miss (none by default). What each lesson was. */
function play(p: ContentPack, lessons: number, opt: { every?: number; questions?: number; wrong?: (lesson: number, item: number) => boolean } = {}): { log: Lesson[]; profile: Profile; seen: (skill: string) => number } {
  const L = createLearning([p]), every = opt.every ?? 3;
  const profile = makeProfile({ stage: 'peque', packs: { [p.id]: 'all' }, ...(opt.questions ? { questions: opt.questions } : {}) });
  const log: Lesson[] = [];
  let now = 1_800_000_000_000;
  for (let i = 0; i < lessons; i++) {
    const day = addDays('2026-12-21', i * every);
    const [t] = L.planStudyTargets(profile, day, createRng(seedFrom('study', day)), 1);
    expect(t, `a lesson on ${day}`).toBeDefined();
    const plan = L.buildSession(profile, t!, day, createRng(seedFrom('session', day)));
    const fresh = plan.items.filter(it => !profile.learning.items[it.key]).length;
    log.push({
      day, mode: t!.mode, title: t!.title, skills: t!.skills.map(s => s.split('/').pop()!), fresh, total: plan.items.length,
      taught: L.teachSkillsOf(plan).map(x => x.ref.split('/').pop()!), halves: !!plan.teachAt,
    });
    const run = L.startRun(plan, { now });
    const start = now;
    for (let g = 0; g < 500 && !run.isDone(); g++) {
      const s = run.current();
      if (s.kind === 'teach') { run.next((now += 2000)); if (s.lastOfSkill && s.skill) L.markTaught(profile.learning, s.skill); continue; }
      if (s.kind !== 'question') break;
      const miss = s.comeback === 0 && !!opt.wrong?.(i, s.index);
      const o = run.answer(miss ? '__nope__' : correctAnswer(s.item.question), (now += 4000));
      if (o.record) L.recordAnswer(profile.learning, o.record.key, o.record.ok, o.record.firstTry, day, now);
      run.next((now += 500));
    }
    L.storeResult(profile.learning, L.summarize(plan, run.answers(), start, now));
    now += every * 86_400_000;
  }
  const unitOf = (skill: string) => p.units.find(u => u.skills.some(x => x.id === skill))!.id;
  const seen = (skill: string) => L.lib.itemKeys(`${p.id}/${unitOf(skill)}/${skill}`).filter(k => profile.learning.items[k]).length;
  return { log, profile, seen };
}
const share = (part: number) => Math.ceil(8 * part);

describe("pace: 'repaso'", () => {
  it('the validator takes "repaso", "clase" and nothing else', () => {
    expect(validatePack(pack('repaso')).ok).toBe(true);
    expect(validatePack(pack('clase')).ok).toBe(true);
    const bad = validatePack({ ...pack(), pace: 'rapido' } as never);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors.join('\n')).toMatch(/pace must be "repaso" or "clase"/);
  });

  it('every lesson opens the next skill until all are open, then the reviews lead', () => {
    // two misses in every lesson: one skill at a time
    const { log, seen } = play(pack('repaso'), 7, { wrong: (_, item) => item < 2 });
    // four skills, four "Aprende" in a row, each led by the next skill in pack order
    expect(log.slice(0, 4).map(l => [l.mode, l.title])).toEqual([['learn', 'Aprende: A'], ['learn', 'Aprende: B'], ['learn', 'Aprende: C'], ['learn', 'Aprende: D']]);
    for (const s of ['a', 'b', 'c', 'd']) expect(seen(s), s).toBeGreaterThanOrEqual(LEARNING_CONFIG.plan.openAfterSchool);
    // the lesson on a skill is mostly that skill, even with reviews waiting
    expect(log[1]!.skills).toEqual(['a', 'b']);
    expect(log[1]!.fresh).toBeGreaterThanOrEqual(share(LEARNING_CONFIG.session.learnNewShareSchool));
    // its reviews come from any unit: whatever has waited the longest
    expect(log[2]!.skills).toContain('c');
    expect(log[2]!.skills.some(s => s === 'a' || s === 'b')).toBe(true);
    // afterwards the usual turns are back: the lesson after an "Aprende" is a review
    expect(log[4]!.mode).toBe('review');
    expect(log[4]!.title).toBe('Repasa: Unidad 1');
  });

  it('after a lesson that went well, the next one opens two skills of a unit, each with its own cards', () => {
    const three: ContentPack = {
      ...pack('repaso'),
      units: ['1', '2'].map(u => ({ id: `u${u}`, title: `Unidad ${u}`, skills: ['x', 'y', 'z'].map(s => ({ id: s + u, title: (s + u).toUpperCase(), teach: [{ text: `Así va ${s}${u}.` }], items: many(s + u, 8) })) })),
    };
    const well = play(three, 5);
    // the first lesson has nothing to go by; never two units in one lesson
    expect(well.log.map(l => l.taught)).toEqual([['x1'], ['y1', 'z1'], ['x2', 'y2'], ['z2'], []]);
    expect(well.log.map(l => l.halves)).toEqual([false, true, true, false, false]);
    expect(well.log[1]!.title).toBe('Aprende: Y1');
    for (const s of ['x1', 'y1', 'z1', 'x2', 'y2', 'z2']) expect(well.seen(s), s).toBeGreaterThanOrEqual(LEARNING_CONFIG.plan.openAfterSchool);
    // two of eight missed: one at a time again
    const so = play(three, 5, { wrong: (_, item) => item < 2 });
    expect(so.log.map(l => l.taught)).toEqual([['x1'], ['y1'], ['z1'], ['x2'], ['y2']]);
    // four questions a lesson cannot open two
    const short = play(three, 3, { questions: 4 });
    expect(short.log.map(l => l.taught)).toEqual([['x1'], ['y1'], ['z1']]);
  });

  it('a review still brings fresh exercises, and the least practised skill of the lesson gets them', () => {
    const { log, seen } = play(pack('repaso'), 9);
    const reviewsOfUnit1 = log.slice(3).filter(l => l.mode === 'review' && l.skills.includes('a') && l.skills.includes('b'));
    expect(reviewsOfUnit1.length).toBeGreaterThan(0);
    for (const l of reviewsOfUnit1) expect(l.fresh, l.day).toBeGreaterThanOrEqual(share(LEARNING_CONFIG.session.reviewNewShareSchool));
    // 'a' was opened first, yet 'b' is never more than one "Aprende" behind
    expect(Math.abs(seen('a') - seen('b'))).toBeLessThanOrEqual(share(LEARNING_CONFIG.session.learnNewShareSchool));
    expect(seen('a') + seen('b')).toBeGreaterThan(20);
  });

  it('without pace the same pack takes its time: the second skill waits until the first is opened', () => {
    const { log, seen } = play(pack(), 4);
    expect(log[0]!.mode).toBe('learn');
    expect(log[1]!.skills).toEqual(['a']); // still on the first skill
    expect(seen('c') + seen('d')).toBe(0);
    expect(seen('a')).toBeGreaterThanOrEqual(seen('b'));
  });
});

describe("pace: 'clase'", () => {
  it('one lesson to learn a skill and one to practise it, one skill at a time, whatever is due', () => {
    for (const wrong of [undefined, (_: number, item: number) => item % 3 === 0]) {
      const { log, seen } = play(pack('clase'), 8, { wrong });
      expect(log.map(l => l.mode)).toEqual(['learn', 'review', 'learn', 'review', 'learn', 'review', 'learn', 'review']);
      expect(log.filter(l => l.mode === 'learn').map(l => l.title)).toEqual(['Aprende: A', 'Aprende: B', 'Aprende: C', 'Aprende: D']);
      expect(log.some(l => l.halves)).toBe(false);
      for (const s of ['a', 'b', 'c', 'd']) expect(seen(s), s).toBeGreaterThanOrEqual(LEARNING_CONFIG.plan.openAfterSchool);
    }
  });
});
