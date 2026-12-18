/**
 * The day's plan serves every pack in turn and keeps new material coming
 * (docs/LEARNING.md §3 "Fair turns" and "New material keeps coming").
 */
import { describe, expect, it } from 'vitest';
import type { LearningState, Profile, SessionResult, StudyMode } from '../../src/core/types';
import { createLearning, isDue, isNew, LEARNING_CONFIG, type LearningEngine } from '../../src/core/learning';
import { createRng } from '../../src/core/util/rng';
import { addDays } from '../../src/core/util/time';
import { englishPack, makeProfile, mcq, testPack } from './fixtures';

const DAY = '2027-01-10';
const rng = (s: number | string = 1) => createRng(s);

function seeAll(l: LearningState, keys: string[], due: string, box: 1 | 2 | 3 | 4 = 2) {
  for (const k of keys) l.items[k] = { box, due, seen: 1, right: 1, wrong: 0, run: 1, last: 0 };
}

/** A finished lesson as the history keeps it (only id, pack and mode matter to the planner). */
function done(packId: string, day: string, mode: StudyMode = 'review', n = 1): SessionResult {
  return { id: `s_${day}_${packId}_${n}`, packId, skills: [], mode, startedAt: 0, endedAt: 0, total: 0, firstTry: 0, stars: 1, answers: [] };
}

const spanishPack = () => testPack({ id: 'es1', title: 'Español de prueba', subject: 'espanol' });
const L3 = createLearning([testPack(), englishPack(), spanishPack()]);
const ALL3 = { tp: 'all', en1: 'all', es1: 'all' } as const;

/** Every item of every active pack, and how many are due / unseen today. */
function counts(L: LearningEngine, p: Profile, day: string) {
  let due = 0, unseen = 0;
  for (const [packId, units] of Object.entries(p.study.packs)) {
    if (Array.isArray(units) && !units.length) continue;
    for (const ref of L.lib.skillRefs(packId, units)) {
      for (const k of L.lib.itemKeys(ref)) {
        if (isNew(p.learning.items[k])) unseen++;
        else if (isDue(p.learning.items[k], day)) due++;
      }
    }
  }
  return { due, unseen };
}

/**
 * Play `days` days: every planned lesson is done, each answer right with chance `right` (seeded),
 * and the result is kept in the history the way the game keeps it.
 */
function play(L: LearningEngine, p: Profile, start: string, days: number, lessons: number, right = 0.8) {
  const log: { day: string; targets: { packId: string; mode: StudyMode; skills: string[]; questions: number }[]; due: number; unseen: number }[] = [];
  const luck = rng('answers');
  for (let d = 0; d < days; d++) {
    const day = addDays(start, d);
    const before = counts(L, p, day);
    const targets = L.planStudyTargets(p, day, rng(`plan${d}`), lessons);
    for (const [i, t] of targets.entries()) {
      const plan = L.buildSession(p, t, day, rng(`s${d}:${i}`));
      const answers = plan.items.map(it => {
        const ok = luck.next() < right;
        L.recordAnswer(p.learning, it.key, ok, ok, day, d * 1000 + i);
        return { key: it.key, ok, tries: 1, ms: 1000, hint: false };
      });
      L.storeResult(p.learning, L.summarize(plan, answers, d * 1000 + i, d * 1000 + i + 1));
    }
    log.push({ day, targets: targets.map(t => ({ packId: t.packId, mode: t.mode, skills: t.skills, questions: t.questions })), ...before });
  }
  return log;
}

describe('fair turns between packs', () => {
  it('fewer lessons than packs: the pack served longest ago goes first, a pack never served before all', () => {
    const p = makeProfile({ packs: { ...ALL3 } });
    p.learning.sessions.push(done('es1', '2027-01-07'), done('tp', '2027-01-08'), done('en1', '2027-01-09'));
    expect(L3.planStudyTargets(p, DAY, rng(), 1)[0].packId).toBe('es1');
    expect(L3.planStudyTargets(p, DAY, rng(), 2).map(t => t.packId)).toEqual(['es1', 'tp']);
    p.learning.sessions = [done('tp', '2027-01-08'), done('es1', '2027-01-09')];
    expect(L3.planStudyTargets(p, DAY, rng(), 1)[0].packId).toBe('en1');
  });

  it('the rng does not change the turns (deterministic for the day and the profile)', () => {
    const p = makeProfile({ packs: { ...ALL3 } });
    p.learning.sessions.push(done('en1', '2027-01-08'), done('tp', '2027-01-09'));
    const first = L3.planStudyTargets(p, DAY, rng(0), 2);
    for (let s = 1; s < 10; s++) expect(L3.planStudyTargets(p, DAY, rng(s), 2)).toEqual(first);
  });

  it('with no history to tell, the first pack rotates with the day', () => {
    const p = makeProfile({ packs: { ...ALL3 } });
    const firsts = [0, 1, 2].map(d => L3.planStudyTargets(p, addDays(DAY, d), rng(), 1)[0].packId);
    expect(new Set(firsts).size).toBe(3);
    // and the same day gives the same pack
    expect(L3.planStudyTargets(p, DAY, rng(7), 1)[0].packId).toBe(firsts[0]);
  });

  it('three packs and two lessons a day: every subject comes up at least every other day', () => {
    const p = makeProfile({ packs: { ...ALL3 } });
    const log = play(L3, p, DAY, 21, 2);
    const per: Record<string, number> = {};
    const last: Record<string, number> = {};
    let gap = 0;
    log.forEach((day, d) => {
      expect(day.targets.length).toBe(2);
      for (const t of day.targets) {
        per[t.packId] = (per[t.packId] ?? 0) + 1;
        gap = Math.max(gap, d - (last[t.packId] ?? -1) - 1);
        last[t.packId] = d;
      }
    });
    expect(Object.keys(per).sort()).toEqual(['en1', 'es1', 'tp']);
    for (const n of Object.values(per)) { expect(n).toBeGreaterThanOrEqual(13); expect(n).toBeLessThanOrEqual(15); }
    expect(gap).toBeLessThanOrEqual(1);
  });

  it('two packs of one subject and one of another: subjects take turns first', () => {
    const L = createLearning([testPack(), testPack({ id: 'tp2', title: 'Otro pack de mate' }), englishPack()]);
    const p = makeProfile({ packs: { tp: 'all', tp2: 'all', en1: 'all' } });
    const log = play(L, p, DAY, 10, 2);
    for (const day of log) expect(new Set(day.targets.map(t => t.packId === 'en1' ? 'ingles' : 'mate')).size).toBe(2);
    const math = log.flatMap(d => d.targets.map(t => t.packId)).filter(id => id !== 'en1');
    expect(Math.abs(math.filter(id => id === 'tp').length - math.filter(id => id === 'tp2').length)).toBeLessThanOrEqual(1);
  });

  it('a pack turned off stays off however long ago it was served; chosen units are respected', () => {
    const p = makeProfile({ packs: { tp: ['u2'], en1: [], es1: 'all' } });
    p.learning.sessions.push(done('en1', '2026-12-01'), done('es1', '2027-01-09'), done('tp', '2027-01-09', 'review', 2));
    for (const lessons of [1, 3, 5]) {
      const t = L3.planStudyTargets(p, DAY, rng(), lessons);
      expect(t.some(x => x.packId === 'en1')).toBe(false);
      expect(t.filter(x => x.packId === 'tp').every(x => x.skills.every(s => s.startsWith('tp/u2/')))).toBe(true);
    }
  });

  it('a resting pack (all seen, nothing due) waits behind the packs with work', () => {
    const p = makeProfile({ packs: { tp: 'all', en1: 'all' } });
    seeAll(p.learning, [...L3.lib.itemKeys('en1/colors/c'), ...L3.lib.itemKeys('en1/animals/a')], '2027-02-01', 4);
    p.learning.sessions.push(done('tp', '2027-01-09'));
    expect(L3.planStudyTargets(p, DAY, rng(), 1)[0].packId).toBe('tp');
  });
});

describe('new material keeps coming', () => {
  // tp: unit 1 fully seen, some of s1 due; the next skill to open is u2/s4 (another unit), so
  // without the rule the due reviews of unit 1 would lead alone
  const setup = (dueCount: number) => {
    const p = makeProfile({ packs: { tp: 'all' } });
    seeAll(p.learning, ['tp/u1/s1', 'tp/u1/s2', 'tp/u1/s3'].flatMap(r => L3.lib.itemKeys(r)), '2027-01-20');
    for (const k of L3.lib.itemKeys('tp/u1/s1').slice(0, dueCount)) p.learning.items[k].due = '2027-01-09';
    return p;
  };

  it('after a review, the next new skill leads ("Aprende") even with enough due to lead', () => {
    const p = setup(LEARNING_CONFIG.plan.minDueToLead);
    p.learning.sessions.push(done('tp', '2027-01-09', 'review'));
    const t = L3.planStudyTargets(p, DAY, rng(), 2);
    expect(t[0]).toMatchObject({ skills: ['tp/u2/s4'], mode: 'learn', title: 'Aprende: Habilidad cuatro' });
    // the due reviews still get the pack's next lesson
    expect(t[1]).toMatchObject({ skills: ['tp/u1/s1'], mode: 'review' });
  });

  it('after an "Aprende", reviews lead again', () => {
    const p = setup(LEARNING_CONFIG.plan.minDueToLead);
    p.learning.sessions.push(done('tp', '2027-01-09', 'learn'));
    const [t] = L3.planStudyTargets(p, DAY, rng(), 1);
    expect(t).toMatchObject({ skills: ['tp/u1/s1'], mode: 'review', title: 'Repasa: Habilidad uno' });
  });

  it('a big backlog keeps reviews first (more than plan.newLeadMaxDueLessons lessons due)', () => {
    const p = makeProfile({ packs: { tp: 'all' }, questions: 4 });
    const s1 = L3.lib.itemKeys('tp/u1/s1');
    seeAll(p.learning, s1, '2027-01-09');
    expect(s1.length).toBeGreaterThan(LEARNING_CONFIG.plan.newLeadMaxDueLessons * 4);
    seeAll(p.learning, L3.lib.itemKeys('tp/u1/s2').slice(0, 2), '2027-01-20');
    p.learning.sessions.push(done('tp', '2027-01-09', 'review'));
    const [t] = L3.planStudyTargets(p, DAY, rng(), 1);
    expect(t.mode).toBe('review');
    // the same backlog with longer lessons is small enough: new material leads
    p.study.questionsPerSession = 20;
    expect(L3.planStudyTargets(p, DAY, rng(), 1)[0].mode).toBe('learn');
  });

  it('with no skill left to open, the rest of a long skill leads', () => {
    const longPack = testPack({
      id: 'lp', title: 'Pack largo',
      units: [{ id: 'u1', title: 'Unidad 1', skills: [
        { id: 'small', title: 'Lo primero', items: [mcq('n1'), mcq('n2'), mcq('n3'), mcq('n4')] },
        { id: 'big', title: 'Muchas tablas', generators: [{ kind: 'times_table', id: 'tt', tables: [2, 3, 4, 5], max: 10 }] },
      ] }],
    });
    const L = createLearning([longPack]);
    const p = makeProfile({ packs: { lp: 'all' } });
    seeAll(p.learning, L.lib.itemKeys('lp/u1/small'), '2027-01-09');
    seeAll(p.learning, L.lib.itemKeys('lp/u1/big').slice(0, LEARNING_CONFIG.plan.openAfter), '2027-01-20');
    p.learning.sessions.push(done('lp', '2027-01-09', 'review'));
    const [t] = L.planStudyTargets(p, DAY, rng(), 1);
    expect(t).toMatchObject({ mode: 'learn', title: 'Aprende: Muchas tablas' });
    const plan = L.buildSession(p, t, DAY, rng(2));
    expect(plan.items.some(i => !i.review)).toBe(true);
  });

  it('no "Aprende" for plan.learnWithinDays days: one comes back whatever the backlog', () => {
    const days = LEARNING_CONFIG.plan.learnWithinDays;
    const p = makeProfile({ packs: { tp: 'all' }, questions: 4 });
    seeAll(p.learning, L3.lib.itemKeys('tp/u1/s1'), '2027-01-01'); // a big backlog
    seeAll(p.learning, L3.lib.itemKeys('tp/u1/s2').slice(0, 2), '2027-01-20');
    const history = (lastLearn: number) => {
      p.learning.sessions = [];
      for (let d = lastLearn; d >= 1; d--) p.learning.sessions.push(done('tp', addDays(DAY, -d), d === lastLearn ? 'learn' : 'review'));
    };
    history(days - 1);
    expect(L3.planStudyTargets(p, DAY, rng(), 1)[0].mode).toBe('review');
    history(days);
    const [t] = L3.planStudyTargets(p, DAY, rng(), 1);
    expect(t.mode).toBe('learn');
    expect(t.skills).toContain('tp/u1/s2');
    // a history too short to tell (only reviews, all recent) does not force it
    p.learning.sessions = [done('tp', addDays(DAY, -1), 'review')];
    expect(L3.planStudyTargets(p, DAY, rng(), 1)[0].mode).toBe('review');
  });

  it('nothing new left: no "Aprende" is made up', () => {
    const p = makeProfile({ packs: { en1: 'all' } });
    seeAll(p.learning, [...L3.lib.itemKeys('en1/colors/c'), ...L3.lib.itemKeys('en1/animals/a')], '2027-01-09');
    p.learning.sessions = [done('en1', '2026-12-20', 'review')];
    for (const t of L3.planStudyTargets(p, DAY, rng(), 3)) expect(t.mode).toBe('review');
  });

  it('played for three weeks: never four days without new material while some is left, every skill at most once a day', () => {
    // a bigger pack so new material lasts: three copies of the test pack's units under one pack
    const big = testPack({
      id: 'bp', title: 'Pack grande',
      units: [1, 2, 3, 4].map(u => ({
        id: `u${u}`, title: `Unidad ${u}`,
        skills: [1, 2].map(s => ({ id: `s${s}`, title: `Tema ${u}.${s}`, items: Array.from({ length: 8 }, (_, i) => mcq(`q${u}${s}${i}`)) })),
      })),
    });
    const L = createLearning([big, englishPack()]);
    const p = makeProfile({ packs: { bp: 'all', en1: 'all' }, questions: 6 });
    const log = play(L, p, DAY, 21, 2, 0.7);
    let sinceNew = 0, longest = 0;
    for (const day of log) {
      for (const t of day.targets) expect(t.questions).toBe(6);
      const skills = day.targets.flatMap(t => t.skills);
      expect(new Set(skills).size).toBe(skills.length);
      if (day.unseen === 0) break;
      sinceNew = day.targets.some(t => t.mode === 'learn') ? 0 : sinceNew + 1;
      longest = Math.max(longest, sinceNew);
    }
    expect(longest).toBeLessThan(LEARNING_CONFIG.plan.learnWithinDays);
    // and the backlog stays within a few lessons' worth
    expect(Math.max(...log.map(d => d.due))).toBeLessThanOrEqual(6 * 2 * 3);
  });
});

describe('lessons themselves are unchanged', () => {
  it('a promoted "Aprende" keeps the questions-per-lesson setting and builds a session of that size', () => {
    const p = makeProfile({ packs: { tp: 'all' }, questions: 5 });
    seeAll(p.learning, L3.lib.itemKeys('tp/u1/s1'), '2027-01-09');
    p.learning.sessions.push(done('tp', '2027-01-09', 'review'));
    const [t] = L3.planStudyTargets(p, DAY, rng(), 1);
    expect(t).toMatchObject({ mode: 'learn', questions: 5 });
    expect(L3.buildSession(p, t, DAY, rng(1)).items.length).toBeLessThanOrEqual(5);
  });

  it('exam mode is not touched by the planner rules', () => {
    const p = makeProfile({ packs: { tp: 'all' } });
    seeAll(p.learning, L3.lib.itemKeys('tp/u1/s1'), '2027-01-20');
    p.learning.sessions.push(done('tp', '2027-01-09', 'review'));
    const exam = L3.buildSession(p, { packId: 'tp', skills: ['tp/u1/s1'], mode: 'exam', questions: 5 }, DAY, rng(3));
    expect(exam.mode).toBe('exam');
    expect(exam.teach).toEqual([]);
    expect(exam.items.length).toBe(5);
  });
});
