/**
 * Turns between packs count whole days, never the order in which the child finishes the lessons of
 * one day; and with a big pile of reviews waiting, forced new material comes once a week
 * (docs/LEARNING.md §3 "Fair turns" and "New material keeps coming").
 */
import { describe, expect, it } from 'vitest';
import type { LearningState, Profile, SessionResult, StudyMode } from '../../src/core/types';
import { createLearning, LEARNING_CONFIG, type LearningEngine } from '../../src/core/learning';
import type { StudyTarget } from '../../src/core/learning/api';
import { createRng } from '../../src/core/util/rng';
import { addDays } from '../../src/core/util/time';
import { makeProfile, mcq, testPack } from './fixtures';

const DAY = '2027-01-10';
const rng = (s: number | string = 1) => createRng(s);
const P = LEARNING_CONFIG.plan;

/** A pack with plenty of material: `units` units of `skills` skills of 8 questions. */
const bigPack = (id: string, subject: 'mate' | 'ingles' | 'espanol', units = 6, skills = 3) => testPack({
  id, title: `Pack ${id}`, subject,
  units: Array.from({ length: units }, (_, u) => ({
    id: `u${u + 1}`, title: `Unidad ${u + 1}`,
    skills: Array.from({ length: skills }, (_, s) => ({
      id: `s${s + 1}`, title: `Tema ${u + 1}.${s + 1}`, items: Array.from({ length: 8 }, (_, i) => mcq(`${id}q${u}${s}${i}`)),
    })),
  })),
});

function done(packId: string, day: string, mode: StudyMode = 'review', n = 1): SessionResult {
  return { id: `s_${day}_${packId}_${n}`, packId, skills: [], mode, startedAt: 0, endedAt: 0, total: 0, firstTry: 0, stars: 1, answers: [] };
}

function seeAll(l: LearningState, keys: string[], due: string) {
  for (const k of keys) l.items[k] = { box: 2, due, seen: 1, right: 1, wrong: 0, run: 1, last: 0 };
}

/** Do one lesson the way the game does: build it, answer it, keep the result in the history. */
function finish(L: LearningEngine, p: Profile, t: Pick<StudyTarget, 'packId' | 'skills' | 'mode' | 'questions'>, day: string, seed: string, right: () => boolean, at = 0, practice = false) {
  const plan = L.buildSession(p, t, day, rng(seed));
  const answers = plan.items.map(it => {
    const ok = right();
    L.recordAnswer(p.learning, it.key, ok, ok, day, at);
    return { key: it.key, ok, tries: 1, ms: 1000, hint: false };
  });
  L.storeResult(p.learning, L.summarize(plan, answers, at, at + 1), practice);
}

/** The child already knows the first two units of each pack (so several skills are open from day one). */
function warm(L: LearningEngine, p: Profile, ids: string[]) {
  for (const id of ids) {
    for (const u of ['u1', 'u2']) for (const s of ['s1', 's2', 's3']) seeAll(p.learning, L.lib.itemKeys(`${id}/${u}/${s}`), addDays(DAY, -1));
  }
}

type Order = (targets: StudyTarget[]) => StudyTarget[];

/** Play `days` days of `lessons` planned lessons, finished in the order `order` gives; optionally one extra practice a day of `extra`. */
function play(L: LearningEngine, p: Profile, days: number, lessons: number, order: Order, extra?: string) {
  const luck = rng('answers');
  const right = () => luck.next() < 0.75;
  const perDay: Record<string, number>[] = [];
  for (let d = 0; d < days; d++) {
    const day = addDays(DAY, d);
    const targets = L.planStudyTargets(p, day, rng(`plan${d}`), lessons);
    expect(targets.length).toBe(lessons);
    const count: Record<string, number> = {};
    for (const t of targets) count[t.packId] = (count[t.packId] ?? 0) + 1;
    perDay.push(count);
    order(targets).forEach((t, i) => finish(L, p, t, day, `s${d}:${i}`, right, d * 1000 + i));
    if (extra) {
      const mine = targets.filter(t => t.packId === extra);
      const skills = [...new Set(mine.flatMap(t => t.skills))];
      finish(L, p, { packId: extra, skills: skills.length ? skills : L.lib.skillRefs(extra, 'all').slice(0, 1), mode: 'review', questions: 8 }, day, `x${d}`, right, d * 1000 + 900, true);
    }
  }
  const total = (id: string, from = 0, to = days) => perDay.slice(from, to).reduce((a, c) => a + (c[id] ?? 0), 0);
  return { perDay, total };
}

const asDealt: Order = t => t;
const reversed: Order = t => t.slice().reverse();
const first = (id: string): Order => t => [...t.filter(x => x.packId === id), ...t.filter(x => x.packId !== id)];
const last = (id: string): Order => t => [...t.filter(x => x.packId !== id), ...t.filter(x => x.packId === id)];

describe('turns do not depend on how the day\'s lessons are finished', () => {
  const twoPacks = () => {
    const L = createLearning([bigPack('ma', 'mate'), bigPack('en', 'ingles')]);
    const p = makeProfile({ packs: { ma: 'all', en: 'all' } });
    warm(L, p, ['ma', 'en']);
    return { L, p };
  };
  const cases: [string, Order, string | undefined][] = [
    ['in the order they were dealt', asDealt, undefined],
    ['last one first', reversed, undefined],
    ['always English first', first('en'), undefined],
    ['always English last', last('en'), undefined],
    ['with extra practice of English every day', asDealt, 'en'],
    ['with extra practice of math every day', asDealt, 'ma'],
    ['English first and extra math practice', first('en'), 'ma'],
  ];
  for (const [name, order, extra] of cases) {
    it(`two packs, three lessons a day, ${name}: each subject gets half`, () => {
      const { L, p } = twoPacks();
      const { perDay, total } = play(L, p, 14, 3, order, extra);
      expect(total('ma') + total('en')).toBe(42);
      expect(Math.abs(total('ma') - total('en'))).toBeLessThanOrEqual(1);
      // and week by week too
      for (const from of [0, 7]) expect(Math.abs(total('ma', from, from + 7) - total('en', from, from + 7))).toBeLessThanOrEqual(1);
      // the pack with two lessons one day has one the next
      for (let d = 1; d < perDay.length; d++) expect(perDay[d].ma).not.toBe(perDay[d - 1].ma);
    });
  }

  it('three packs, four lessons a day, finished in any order: the extra lesson goes round', () => {
    for (const order of [asDealt, reversed, first('en'), last('en')]) {
      const L = createLearning([bigPack('ma', 'mate'), bigPack('en', 'ingles'), bigPack('es', 'espanol')]);
      const p = makeProfile({ packs: { ma: 'all', en: 'all', es: 'all' } });
      warm(L, p, ['ma', 'en', 'es']);
      const { total } = play(L, p, 15, 4, order);
      const n = ['ma', 'en', 'es'].map(id => total(id));
      expect(n.reduce((a, b) => a + b, 0)).toBe(60);
      expect(Math.max(...n) - Math.min(...n)).toBeLessThanOrEqual(1);
    }
  });

  it('three packs, two lessons a day, with extra practice of one subject: nobody is left out', () => {
    const L = createLearning([bigPack('ma', 'mate'), bigPack('en', 'ingles'), bigPack('es', 'espanol')]);
    const p = makeProfile({ packs: { ma: 'all', en: 'all', es: 'all' } });
    warm(L, p, ['ma', 'en', 'es']);
    const { total } = play(L, p, 21, 2, reversed, 'en');
    const n = ['ma', 'en', 'es'].map(id => total(id));
    expect(n.reduce((a, b) => a + b, 0)).toBe(42);
    // extra practice is on top of the plan: the planned lessons stay evenly shared
    expect(Math.max(...n) - Math.min(...n)).toBeLessThanOrEqual(1);
  });
});

describe('the count of recent lessons decides who goes first', () => {
  const L = createLearning([bigPack('ma', 'mate'), bigPack('en', 'ingles')]);
  const makeWarm = () => {
    const p = makeProfile({ packs: { ma: 'all', en: 'all' } });
    warm(L, p, ['ma', 'en']);
    return p;
  };

  it('fewer lessons in the last plan.fairDays days goes first, even if its last lesson is the newest', () => {
    const p = makeWarm();
    p.learning.sessions = [done('ma', addDays(DAY, -3)), done('ma', addDays(DAY, -2), 'review', 2), done('ma', addDays(DAY, -2), 'review', 3), done('en', addDays(DAY, -1))];
    expect(L.planStudyTargets(p, DAY, rng(), 1)[0].packId).toBe('en');
    expect(L.planStudyTargets(p, DAY, rng(), 3).map(t => t.packId)).toEqual(['en', 'ma', 'en']);
  });

  it('the position in the history does not matter, only the days', () => {
    const p = makeWarm();
    const y = addDays(DAY, -1);
    p.learning.sessions = [done('ma', y, 'review', 1), done('en', y, 'review', 2), done('ma', y, 'review', 3)];
    const a = L.planStudyTargets(p, DAY, rng(), 3).map(t => t.packId);
    p.learning.sessions = [done('ma', y, 'review', 3), done('ma', y, 'review', 1), done('en', y, 'review', 2)];
    const b = L.planStudyTargets(p, DAY, rng(), 3).map(t => t.packId);
    expect(a).toEqual(['en', 'ma', 'en']);
    expect(b).toEqual(a);
  });

  it('lessons older than plan.fairDays days are not counted', () => {
    const p = makeWarm();
    const old = addDays(DAY, -(P.fairDays + 1));
    p.learning.sessions = [1, 2, 3, 4].map(n => done('ma', old, 'review', n));
    p.learning.sessions.push(done('en', addDays(DAY, -1)));
    // ma: nothing in the window (and its last lesson is the oldest) → first
    expect(L.planStudyTargets(p, DAY, rng(), 1)[0].packId).toBe('ma');
    // inside the window the four lessons count
    p.learning.sessions = [1, 2, 3, 4].map(n => done('ma', addDays(DAY, -P.fairDays), 'review', n));
    p.learning.sessions.push(done('en', addDays(DAY, -1)));
    expect(L.planStudyTargets(p, DAY, rng(), 1)[0].packId).toBe('en');
  });

  it('a history without days (odd ids) is ignored for the turns and never throws', () => {
    const p = makeWarm();
    p.learning.sessions = [{ ...done('ma', DAY), id: 'weird' }, { ...done('en', DAY), id: 's_not-a-day_en_1' }];
    const t = L.planStudyTargets(p, DAY, rng(), 2);
    expect(t.map(x => x.packId).sort()).toEqual(['en', 'ma']);
  });
});

describe('a big pile of reviews: new material comes once a week', () => {
  // ma: three skills seen and all due (the pile), nothing unseen in the units chosen;
  // en: a skill in progress (two seen, not due) and the rest unseen; its last lesson was an "Aprende"
  const setup = (dueSkills: number) => {
    const L = createLearning([bigPack('ma', 'mate', 1, 4), bigPack('en', 'ingles')]);
    const p = makeProfile({ packs: { ma: 'all', en: 'all' }, questions: 4 });
    for (let s = 1; s <= 4; s++) seeAll(p.learning, L.lib.itemKeys(`ma/u1/s${s}`), s <= dueSkills ? addDays(DAY, -1) : addDays(DAY, 30));
    seeAll(p.learning, L.lib.itemKeys('en/u1/s1').slice(0, 2), addDays(DAY, 30));
    return { L, p };
  };
  const history = (p: Profile, lastLearn: number) => {
    p.learning.sessions = [done('en', addDays(DAY, -lastLearn), 'learn')];
    for (let d = lastLearn - 1; d >= 1; d--) p.learning.sessions.push(done('ma', addDays(DAY, -d), 'review'));
  };
  const busyItems = P.busyDueLessons * 4;

  it('a small pile: the wait is plan.learnWithinDays days', () => {
    const { L, p } = setup(2); // 16 due
    expect(16).toBeLessThanOrEqual(busyItems);
    history(p, P.learnWithinDays - 1);
    expect(L.planStudyTargets(p, DAY, rng(), 2).some(t => t.mode === 'learn')).toBe(false);
    history(p, P.learnWithinDays);
    const t = L.planStudyTargets(p, DAY, rng(), 2);
    expect(t.find(x => x.mode === 'learn')).toMatchObject({ packId: 'en' });
  });

  it('a big pile: the wait is plan.learnWithinDaysBusy days', () => {
    const { L, p } = setup(3); // 24 due
    expect(24).toBeGreaterThan(busyItems);
    for (let d = P.learnWithinDays; d < P.learnWithinDaysBusy; d++) {
      history(p, d);
      expect(L.planStudyTargets(p, DAY, rng(), 2).some(t => t.mode === 'learn')).toBe(false);
    }
    history(p, P.learnWithinDaysBusy);
    expect(L.planStudyTargets(p, DAY, rng(), 2).find(x => x.mode === 'learn')).toMatchObject({ packId: 'en' });
  });

  it('reviewing part of the pile during the day does not bring the "Aprende" forward (the morning pile counts)', () => {
    const { L, p } = setup(3);
    history(p, P.learnWithinDays);
    const morning = L.planStudyTargets(p, DAY, rng(), 2);
    expect(morning.map(t => t.mode)).toEqual(['review', 'review']);
    const mine = morning.find(t => t.packId === 'ma')!;
    finish(L, p, mine, DAY, 'today', () => true, 5);
    // 4 of the 24 are reviewed: 20 are due now, which alone would not be "a big pile"
    const dueNow = ['s1', 's2', 's3'].flatMap(s => L.lib.itemKeys(`ma/u1/${s}`)).filter(k => p.learning.items[k].due <= DAY).length;
    expect(dueNow).toBe(20);
    expect(dueNow).toBeLessThanOrEqual(busyItems);
    const again = L.planStudyTargets(p, DAY, rng(), 3);
    expect(again.some(t => t.mode === 'learn')).toBe(false);
    // the open English lesson is still the same one
    const open = morning.find(t => t.packId === 'en')!;
    expect(again.find(t => t.packId === 'en')).toEqual(open);
  });

  it('new items answered today do not count as pile', () => {
    const { L, p } = setup(2); // 16 due: not busy
    history(p, P.learnWithinDays);
    const morning = L.planStudyTargets(p, DAY, rng(), 2);
    const learn = morning.find(t => t.mode === 'learn')!;
    expect(learn).toBeTruthy();
    finish(L, p, learn, DAY, 'today', () => true, 5);
    // the "Aprende" is done: the rest of the day keeps its review, nothing flips
    const again = L.planStudyTargets(p, DAY, rng(), 3);
    expect(again.filter(t => t.packId === 'ma')[0]).toEqual(morning.find(t => t.packId === 'ma'));
  });
});
