/**
 * Review of the fair-turns / extra-practice / review-pile change: re-plans keep open lessons when
 * a review or practice opens a skill or the child finishes a pack's later lesson first; the history
 * cap drops extra practice first; and the rules no other test pinned down.
 */
import { describe, expect, it } from 'vitest';
import type { LearningState, SessionResult, StudyMode } from '../../src/core/types';
import { createLearning, LEARNING_CONFIG } from '../../src/core/learning';
import { createRng } from '../../src/core/util/rng';
import { addDays } from '../../src/core/util/time';
import { makeProfile, mcq, testPack } from './fixtures';

const DAY = '2027-01-10';
const rng = (s: number | string = 1) => createRng(s);
const P = LEARNING_CONFIG.plan;
const bigPack = (id: string, subject: 'mate' | 'ingles', units = 6, skills = 3) => testPack({
  id, title: `Pack ${id}`, subject,
  units: Array.from({ length: units }, (_, u) => ({
    id: `u${u + 1}`, title: `Unidad ${u + 1}`,
    skills: Array.from({ length: skills }, (_, s) => ({
      id: `s${s + 1}`, title: `Tema ${u + 1}.${s + 1}`, items: Array.from({ length: 8 }, (_, i) => mcq(`${id}q${u}${s}${i}`)),
    })),
  })),
});
const done = (packId: string, day: string, mode: StudyMode = 'review', n = 1, practice = false): SessionResult =>
  ({ id: `${practice ? 'x' : 's'}_${day}_${packId}_${n}`, packId, skills: [], mode, startedAt: 0, endedAt: 0, total: 0, firstTry: 0, stars: 1, answers: [] });
const see = (l: LearningState, keys: string[], due: string) => { for (const k of keys) l.items[k] = { box: 2, due, seen: 1, right: 1, wrong: 0, run: 1, last: 0 }; };

type L = ReturnType<typeof createLearning>;
function finish(L: L, p: ReturnType<typeof makeProfile>, t: { packId: string; skills: string[]; mode: StudyMode; questions: number }, practice = false) {
  const plan = L.buildSession(p, t, DAY, rng('s' + t.skills.join()));
  const answers = plan.items.map(it => { L.recordAnswer(p.learning, it.key, true, true, DAY, 5); return { key: it.key, ok: true, tries: 1, ms: 1, hint: false }; });
  L.storeResult(p.learning, L.summarize(plan, answers, 5, 6), practice);
}

describe('a re-plan keeps the open lessons', () => {
  it('a review that opens the skill being opened does not bring the next skill into the day', () => {
    const L = createLearning([bigPack('ma', 'mate')]);
    const p = makeProfile({ packs: { ma: 'all' } });
    see(p.learning, L.lib.itemKeys('ma/u1/s1').slice(0, 2), addDays(DAY, -1)); // 2 due: tier 3
    see(p.learning, L.lib.itemKeys('ma/u1/s1').slice(2), addDays(DAY, 9));
    see(p.learning, [...L.lib.itemKeys('ma/u1/s2'), ...L.lib.itemKeys('ma/u1/s3')], addDays(DAY, 9));
    see(p.learning, L.lib.itemKeys('ma/u2/s1'), addDays(DAY, -1)); // 8 due: leads
    see(p.learning, L.lib.itemKeys('ma/u2/s2').slice(0, 7), addDays(DAY, 9)); // being opened, 1 left
    p.learning.sessions = [done('ma', addDays(DAY, -1), 'learn')];
    const morning = L.planStudyTargets(p, DAY, rng(), 2);
    expect(morning.map(t => t.skills)).toEqual([['ma/u2/s1', 'ma/u2/s2'], ['ma/u1/s1']]);
    finish(L, p, morning[0]); // its new item opens u2/s2
    expect(L.planStudyTargets(p, DAY, rng(), 2)[0]).toEqual(morning[1]);
  });

  it('finishing the pack\'s later lesson first keeps its "Aprende", and a lesson added then is no second one', () => {
    const L = createLearning([bigPack('ma', 'mate')]);
    const p = makeProfile({ packs: { ma: 'all' } });
    // two due in each skill of the first unit: two of the skills come along with the "Aprende", the third is the next lesson
    for (const s of ['s1', 's2', 's3']) {
      see(p.learning, L.lib.itemKeys(`ma/u1/${s}`).slice(0, 2), addDays(DAY, -1));
      see(p.learning, L.lib.itemKeys(`ma/u1/${s}`).slice(2), addDays(DAY, 9));
    }
    see(p.learning, L.lib.itemKeys('ma/u2/s1').slice(0, 3), addDays(DAY, 9)); // in progress
    p.learning.sessions = [done('ma', addDays(DAY, -1), 'review')];
    const morning = L.planStudyTargets(p, DAY, rng(), 2);
    expect(morning.map(t => [t.mode, t.skills])).toEqual([['learn', ['ma/u1/s1', 'ma/u1/s2', 'ma/u2/s1']], ['review', ['ma/u1/s3']]]);
    finish(L, p, morning[1]);
    // (the open lessons are handed over as they are: the plan only adds to them, and here nothing is left for today)
    expect(L.planStudyTargets(p, DAY, rng(), 1, [morning[0]!])).toEqual([]);
    see(p.learning, L.lib.itemKeys('ma/u2/s2').slice(0, 2), addDays(DAY, -1));
    expect(L.planStudyTargets(p, DAY, rng(), 1, [morning[0]!]).map(t => [t.mode, t.skills])).toEqual([['review', ['ma/u2/s2']]]);
  });

  it('extra practice of today takes no turn back', () => {
    const L = createLearning([bigPack('ma', 'mate'), bigPack('en', 'ingles')]);
    const p = makeProfile({ packs: { ma: 'all', en: 'all' } });
    for (const id of ['ma', 'en']) see(p.learning, ['s1', 's2', 's3'].flatMap(s => L.lib.itemKeys(`${id}/u1/${s}`)), addDays(DAY, -1));
    const morning = L.planStudyTargets(p, DAY, rng(), 3);
    p.learning.sessions.push({ ...done(morning[0].packId, DAY, 'review', 9, true), skills: ['zz'] });
    expect(L.planStudyTargets(p, DAY, rng(), 3)).toEqual(morning);
  });
});

describe('extra practice and the turns', () => {
  const L = createLearning([bigPack('ma', 'mate'), bigPack('en', 'ingles')]);
  const warm = () => {
    const p = makeProfile({ packs: { ma: 'all', en: 'all' } });
    for (const id of ['ma', 'en']) see(p.learning, ['s1', 's2', 's3'].flatMap(s => L.lib.itemKeys(`${id}/u1/${s}`)), addDays(DAY, 30));
    return p;
  };
  it('a practice does not make its pack\'s last lesson newer (whatever the day number)', () => {
    for (let shift = 0; shift < 2; shift++) {
      const day = addDays(DAY, shift);
      const p = warm();
      p.learning.sessions = [done('ma', addDays(day, -2)), done('en', addDays(day, -1)), done('ma', addDays(day, -1), 'review', 2, true)];
      expect(L.planStudyTargets(p, day, rng(), 1)[0].packId).toBe('ma');
    }
  });
  it('a practice still counts as the pack\'s newest session for the "Aprende" alternation', () => {
    const p = warm();
    see(p.learning, L.lib.itemKeys('ma/u2/s1').slice(0, 3), addDays(DAY, 30)); // in progress: a review unless promoted
    p.learning.sessions = [done('en', addDays(DAY, -2), 'learn'), done('ma', addDays(DAY, -1), 'learn'), done('ma', addDays(DAY, -1), 'review', 2, true)];
    const t = L.planStudyTargets(p, DAY, rng(), 2);
    expect(t.find(x => x.packId === 'ma')?.mode).toBe('learn');
  });
});

describe('the review pile', () => {
  const setup = (dueSkills: number) => {
    const L = createLearning([bigPack('ma', 'mate', 1, 6), bigPack('en', 'ingles')]);
    const p = makeProfile({ packs: { ma: 'all', en: 'all' }, questions: 8 });
    for (let s = 1; s <= 6; s++) see(p.learning, L.lib.itemKeys(`ma/u1/s${s}`), s <= dueSkills ? addDays(DAY, -1) : addDays(DAY, 30));
    see(p.learning, L.lib.itemKeys('en/u1/s1').slice(0, 2), addDays(DAY, 30));
    p.learning.sessions = [done('en', addDays(DAY, -P.learnWithinDays), 'learn')];
    for (let d = P.learnWithinDays - 1; d >= 1; d--) p.learning.sessions.push(done('ma', addDays(DAY, -d)));
    return { L, p };
  };
  it('exactly busyDueLessons lessons\' worth is not yet a big pile', () => {
    const { L, p } = setup(5); // 40 = 5 × 8
    expect(L.planStudyTargets(p, DAY, rng(), 2).find(t => t.mode === 'learn')?.packId).toBe('en');
  });
  it('new items met today in a practice do not count as pile', () => {
    const { L, p } = setup(5);
    const morning = L.planStudyTargets(p, DAY, rng(), 2);
    const learn = morning.find(t => t.mode === 'learn')!;
    expect(learn.packId).toBe('en');
    finish(L, p, { packId: 'en', skills: ['en/u1/s2'], mode: 'review', questions: 8 }, true); // 8 new items
    expect(L.planStudyTargets(p, DAY, rng(), 2).find(t => t.packId === 'en')).toEqual(learn);
  });
});

describe('the history cap', () => {
  it('extra practice has its own shelf: it never pushes planned lessons out, so finishing order cannot tilt the turns', () => {
    const L = createLearning([bigPack('ma', 'mate'), bigPack('en', 'ingles')]);
    const run = (enFirst: boolean) => {
      const p = makeProfile({ packs: { ma: 'all', en: 'all' } });
      for (let d = 7; d >= 1; d--) {
        const day = addDays(DAY, -d);
        (enFirst ? ['en', 'en', 'ma', 'ma'] : ['ma', 'ma', 'en', 'en']).forEach((id, i) => L.storeResult(p.learning, done(id, day, 'review', i)));
        for (let x = 0; x < 9; x++) L.storeResult(p.learning, done('ma', day, 'review', 10 + x), true);
      }
      // 28 planned lessons (all kept) and 63 practices (the newest maxPractice kept)
      expect(p.learning.sessions.filter(s => s.id.startsWith('s_')).length).toBe(28);
      expect(p.learning.sessions.filter(s => s.id.startsWith('x_')).length).toBe(LEARNING_CONFIG.maxPractice);
      return L.planStudyTargets(p, DAY, rng(), 1)[0].packId;
    };
    expect(run(true)).toBe(run(false));
  });

  it('planned lessons never push the practice out (yesterday\'s practice survives today\'s lessons)', () => {
    const L = createLearning([bigPack('ma', 'mate')]);
    const p = makeProfile({ packs: { ma: 'all' } });
    for (let n = 0; n < LEARNING_CONFIG.maxSessions; n++) L.storeResult(p.learning, done('ma', addDays(DAY, -40 + Math.floor(n / 2)), 'review', n));
    L.storeResult(p.learning, done('ma', addDays(DAY, -1), 'review', 900), true);
    for (let n = 0; n < 5; n++) L.storeResult(p.learning, done('ma', DAY, 'review', 100 + n));
    expect(p.learning.sessions.filter(s => s.id.startsWith('s_')).length).toBe(LEARNING_CONFIG.maxSessions);
    expect(p.learning.sessions.filter(s => s.id.startsWith('x_')).map(s => s.id)).toEqual([`x_${addDays(DAY, -1)}_ma_900`]);
    // the newest planned lessons are the ones kept
    expect(p.learning.sessions.filter(s => s.id.startsWith('s_')).slice(-5).map(s => s.id)).toEqual([0, 1, 2, 3, 4].map(n => `s_${DAY}_ma_${100 + n}`));
  });

  it('each shelf drops its own oldest first and keeps storage order', () => {
    const L = createLearning([bigPack('ma', 'mate')]);
    const p = makeProfile({ packs: { ma: 'all' } });
    for (let n = 0; n < LEARNING_CONFIG.maxPractice + 3; n++) {
      L.storeResult(p.learning, done('ma', DAY, 'review', n), true);
      if (n % 10 === 0) L.storeResult(p.learning, done('ma', DAY, 'review', 500 + n));
    }
    const kept = p.learning.sessions.filter(s => s.id.startsWith('x_')).map(s => Number(s.id.split('_').pop()));
    expect(kept).toEqual(Array.from({ length: LEARNING_CONFIG.maxPractice }, (_, i) => i + 3));
    expect(p.learning.sessions.filter(s => s.id.startsWith('s_')).length).toBe(4);
    // a result stored again (same id and start) replaces its old copy instead of adding one
    const before = p.learning.sessions.length;
    L.storeResult(p.learning, done('ma', DAY, 'review', 20), true);
    expect(p.learning.sessions.length).toBe(before);
    expect(p.learning.sessions[p.learning.sessions.length - 1].id).toBe(`x_${DAY}_ma_20`);
  });
});
