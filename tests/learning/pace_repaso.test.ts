/**
 * `pace: 'repaso'` (docs/LEARNING.md "School review"): a pack of school work the child already saw
 * opens a skill with every lesson, keeps half of each review for fresh exercises and gives them to
 * the least practised skill. The same pack without `pace` keeps the pace for brand-new material.
 */
import { describe, expect, it } from 'vitest';
import type { ContentPack, Profile, StudyMode } from '../../src/core/types';
import { correctAnswer, createLearning, LEARNING_CONFIG, validatePack } from '../../src/core/learning';
import { createRng, seedFrom } from '../../src/core/util/rng';
import { addDays } from '../../src/core/util/time';
import { makeProfile, mcq } from './fixtures';

const many = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => mcq(`${prefix}${i + 1}`));

/** Two units: u1 has a long skill (20 items) and a second skill, u2 two short ones. */
function pack(pace?: 'repaso'): ContentPack {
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

interface Lesson { day: string; mode: StudyMode; skills: string[]; fresh: number; total: number }

/** One lesson of the pack every `every` days, all answered right; what each lesson was. */
function play(p: ContentPack, lessons: number, every = 3): { log: Lesson[]; profile: Profile; seen: (skill: string) => number } {
  const L = createLearning([p]);
  const profile = makeProfile({ stage: 'peque', packs: { [p.id]: 'all' } });
  const log: Lesson[] = [];
  let now = 1_800_000_000_000;
  for (let i = 0; i < lessons; i++) {
    const day = addDays('2026-12-21', i * every);
    const [t] = L.planStudyTargets(profile, day, createRng(seedFrom('study', day)), 1);
    expect(t, `a lesson on ${day}`).toBeDefined();
    const plan = L.buildSession(profile, t!, day, createRng(seedFrom('session', day)));
    const fresh = plan.items.filter(it => !profile.learning.items[it.key]).length;
    log.push({ day, mode: t!.mode, skills: t!.skills.map(s => s.split('/').pop()!), fresh, total: plan.items.length });
    const run = L.startRun(plan, { now });
    const start = now;
    for (let g = 0; g < 500 && !run.isDone(); g++) {
      const s = run.current();
      if (s.kind === 'teach') { run.next((now += 2000)); if (s.lastOfSkill && s.skill) L.markTaught(profile.learning, s.skill); continue; }
      if (s.kind !== 'question') break;
      const o = run.answer(correctAnswer(s.item.question), (now += 4000));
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

describe("pace: 'repaso'", () => {
  it('the validator takes "repaso" and nothing else', () => {
    expect(validatePack(pack('repaso')).ok).toBe(true);
    const bad = validatePack({ ...pack(), pace: 'rapido' } as never);
    expect(bad.ok).toBe(false);
    if (!bad.ok) expect(bad.errors.join('\n')).toMatch(/pace must be "repaso"/);
  });

  it('every lesson opens the next skill until all are open, then the reviews lead', () => {
    const { log, seen } = play(pack('repaso'), 7);
    // four skills, four "Aprende" in a row, each led by the next skill in pack order
    expect(log.slice(0, 4).map(l => l.mode)).toEqual(['learn', 'learn', 'learn', 'learn']);
    expect(log.slice(0, 4).map(l => l.skills[l.skills.length - 1])).toEqual(['a', 'b', 'c', 'd']);
    for (const s of ['a', 'b', 'c', 'd']) expect(seen(s), s).toBeGreaterThanOrEqual(LEARNING_CONFIG.plan.openAfterRepaso);
    // the lesson on a skill is mostly that skill, even with reviews of the unit waiting
    expect(log[1]!.skills).toEqual(['a', 'b']);
    expect(log[1]!.fresh).toBeGreaterThanOrEqual(Math.ceil(8 * LEARNING_CONFIG.session.learnNewShareRepaso));
    // afterwards the usual turns are back: the lesson after an "Aprende" is a review
    expect(log[4]!.mode).toBe('review');
    expect(log[4]!.skills).toEqual(['a', 'b']);
  });

  it('a review still brings fresh exercises, and the least practised skill of the lesson gets them', () => {
    const { log, seen } = play(pack('repaso'), 9);
    const reviewsOfUnit1 = log.slice(4).filter(l => l.skills.includes('a') || l.skills.includes('b'));
    expect(reviewsOfUnit1.length).toBeGreaterThan(0);
    for (const l of reviewsOfUnit1) expect(l.fresh, l.day).toBeGreaterThanOrEqual(Math.ceil(8 * LEARNING_CONFIG.session.reviewNewShareRepaso));
    // 'a' was opened first, yet 'b' is not left behind
    expect(Math.abs(seen('a') - seen('b'))).toBeLessThanOrEqual(4);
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
