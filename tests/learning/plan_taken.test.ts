/**
 * planStudyTargets with `taken`: lessons of today that already exist (the open study quests) keep
 * their turns and skills, and only new lessons are dealt on top of them.
 */
import { describe, expect, it } from 'vitest';
import type { LearningState, SessionResult, StudyMode } from '../../src/core/types';
import { createLearning, LEARNING_CONFIG } from '../../src/core/learning';
import { createRng } from '../../src/core/util/rng';
import { addDays } from '../../src/core/util/time';
import { makeProfile, mcq, testPack } from './fixtures';

const DAY = '2027-01-10';
const rng = () => createRng(1);
const P = LEARNING_CONFIG.plan;
const bigPack = (id: string, subject: 'mate' | 'ingles' | 'espanol', units = 6, skills = 3) => testPack({
  id, title: `Pack ${id}`, subject,
  units: Array.from({ length: units }, (_, u) => ({
    id: `u${u + 1}`, title: `Unidad ${u + 1}`,
    skills: Array.from({ length: skills }, (_, s) => ({
      id: `s${s + 1}`, title: `Tema ${u + 1}.${s + 1}`, items: Array.from({ length: 8 }, (_, i) => mcq(`${id}q${u}${s}${i}`)),
    })),
  })),
});
const done = (packId: string, day: string, mode: StudyMode = 'review', n = 1): SessionResult =>
  ({ id: `s_${day}_${packId}_${n}`, packId, skills: [], mode, startedAt: 0, endedAt: 0, total: 0, firstTry: 0, stars: 1, answers: [] });
const see = (l: LearningState, keys: string[], due: string) => { for (const k of keys) l.items[k] = { box: 2, due, seen: 1, right: 1, wrong: 0, run: 1, last: 0 }; };
const key = (t: { packId: string; skills: string[]; mode: string }) => `${t.packId}|${t.mode}|${t.skills.join(',')}`;

function world() {
  const L = createLearning([bigPack('ma', 'mate'), bigPack('en', 'ingles'), bigPack('es', 'espanol')]);
  const p = makeProfile({ packs: { ma: 'all', en: 'all', es: 'all' } });
  for (const id of ['ma', 'en', 'es']) {
    see(p.learning, ['s1', 's2', 's3'].flatMap(s => L.lib.itemKeys(`${id}/u1/${s}`)), addDays(DAY, -1));
    see(p.learning, ['s1', 's2'].flatMap(s => L.lib.itemKeys(`${id}/u2/${s}`)), addDays(DAY, -2));
  }
  p.learning.sessions = [done('ma', addDays(DAY, -1), 'learn'), done('en', addDays(DAY, -1), 'learn'), done('es', addDays(DAY, -1), 'learn')];
  return { L, p };
}

describe('planStudyTargets with taken lessons', () => {
  it('nothing changed: the lessons added are the next ones of the morning plan', () => {
    const { L, p } = world();
    const morning = L.planStudyTargets(p, DAY, rng(), 6);
    expect(morning).toHaveLength(6);
    for (let n = 0; n < 6; n++) {
      expect(L.planStudyTargets(p, DAY, rng(), 6 - n, morning.slice(0, n)).map(key)).toEqual(morning.slice(n).map(key));
    }
  });

  it('a taken lesson is never dealt again, whatever its place in the ranking now', () => {
    const { L, p } = world();
    const morning = L.planStudyTargets(p, DAY, rng(), 3);
    // the child answered the open lessons' items without finishing them (lessons left half-way):
    // the planner alone would now deal other skills in these turns
    for (const t of morning) for (const ref of t.skills) see(p.learning, L.lib.itemKeys(ref), addDays(DAY, 20));
    const alone = L.planStudyTargets(p, DAY, rng(), 3);
    expect(alone.map(key)).not.toEqual(morning.map(key));
    const added = L.planStudyTargets(p, DAY, rng(), 2, morning);
    expect(added).toHaveLength(2);
    const takenSkills = new Set(morning.flatMap(t => t.skills));
    for (const t of added) for (const ref of t.skills) expect(takenSkills.has(ref)).toBe(false);
    // one lesson per pack was taken, so the two added ones come from two different packs (turns go on)
    expect(new Set(added.map(t => t.packId)).size).toBe(2);
  });

  it('finished sessions come first in a pack\'s turns, then the taken ones', () => {
    const { L, p } = world();
    const morning = L.planStudyTargets(p, DAY, rng(), 6);
    const first = morning[0];
    p.learning.sessions.push({ ...done(first.packId, DAY, first.mode, 7), skills: first.skills.slice() });
    const rest = morning.slice(1, 4);
    expect(L.planStudyTargets(p, DAY, rng(), 2, rest).map(key)).toEqual(morning.slice(4).map(key));
  });

  it('a taken "Aprende" is today\'s "Aprende": no pack is forced to lead with new items on top of it', () => {
    const L = createLearning([bigPack('ma', 'mate', 1, 6), bigPack('en', 'ingles')]);
    const p = makeProfile({ packs: { ma: 'all', en: 'all' }, questions: 8 });
    for (let s = 1; s <= 6; s++) see(p.learning, L.lib.itemKeys(`ma/u1/s${s}`), s <= 2 ? addDays(DAY, -1) : addDays(DAY, 30));
    see(p.learning, L.lib.itemKeys('en/u1/s1').slice(0, 2), addDays(DAY, 30));
    p.learning.sessions = [done('en', addDays(DAY, -P.learnWithinDays), 'learn')];
    for (let d = P.learnWithinDays - 1; d >= 1; d--) p.learning.sessions.push(done('ma', addDays(DAY, -d)));
    const morning = L.planStudyTargets(p, DAY, rng(), 2);
    const learn = morning.filter(t => t.mode === 'learn');
    expect(learn).toHaveLength(1);
    const added = L.planStudyTargets(p, DAY, rng(), 2, morning);
    for (const t of added) for (const ref of t.skills) expect(morning.some(m => m.skills.includes(ref))).toBe(false);
    // the pack whose "Aprende" is open is not promoted a second time
    expect(added.filter(t => t.packId === learn[0].packId && t.mode === 'learn')).toEqual([]);
  });

  it('odd taken entries are ignored', () => {
    const { L, p } = world();
    const morning = L.planStudyTargets(p, DAY, rng(), 3);
    const odd = [null, 7, { packId: 5 }, { packId: 'nope', skills: ['x'], mode: 'review' }, { packId: 'ma', skills: 'zz', mode: 'review' }] as never[];
    expect(() => L.planStudyTargets(p, DAY, rng(), 3, odd)).not.toThrow();
    // an unknown pack takes no turn; a taken lesson of 'ma' without usable skills still takes ma's first turn
    const got = L.planStudyTargets(p, DAY, rng(), 3, odd);
    expect(got).toHaveLength(3);
    expect(got.filter(t => t.packId === 'ma').length).toBeLessThanOrEqual(morning.filter(t => t.packId === 'ma').length);
  });
});

describe('a taken Aprende that was answered half-way', () => {
  // one pack, skills s1..s5 of 14 items; s1 is known and resting; yesterday was a review
  const five = () => testPack({ id: 'ma', title: 'ma', subject: 'mate', passages: [],
    units: [{ id: 'u1', title: 'U1', skills: Array.from({ length: 5 }, (_, s) => ({ id: `s${s + 1}`, title: `T${s + 1}`, items: Array.from({ length: 14 }, (_, i) => mcq(`maq${s}${i}`)) })) }] });
  const start = () => {
    const L = createLearning([five()]);
    const p = makeProfile({ packs: { ma: 'all' }, questions: 8 });
    see(p.learning, L.lib.itemKeys('ma/u1/s1'), addDays(DAY, 9));
    p.learning.sessions = [done('ma', addDays(DAY, -1), 'review')];
    return { L, p };
  };

  it('does not open the skill after it as a second Aprende of the pack', () => {
    const { L, p } = start();
    const morning = L.planStudyTargets(p, DAY, rng(), 2);
    expect(morning.map(key)).toEqual(['ma|learn|ma/u1/s2', 'ma|review|ma/u1/s1']);
    // had the Aprende been finished, the lesson added after it is the morning's second one
    const finished = start();
    for (const ref of morning[0]!.skills) see(finished.p.learning, finished.L.lib.itemKeys(ref), addDays(DAY, 1));
    finished.p.learning.sessions.push({ ...done('ma', DAY, 'learn'), skills: morning[0]!.skills.slice(), answers: finished.L.lib.itemKeys(morning[0]!.skills[0]!).map(k => ({ key: k })) as never });
    const afterFinished = finished.L.planStudyTargets(finished.p, DAY, rng(), 1);
    expect(afterFinished.map(key)).toEqual(['ma|review|ma/u1/s1']);
    // answered to the end but not finished: the items are seen, no session is stored
    for (const ref of morning[0]!.skills) see(p.learning, L.lib.itemKeys(ref), addDays(DAY, 1));
    const added = L.planStudyTargets(p, DAY, rng(), 1, morning.slice(0, 1));
    expect(added.map(key)).toEqual(afterFinished.map(key));
    expect(added.some(t => t.mode === 'learn')).toBe(false);
    // and asking for more than the pack can give today still opens nothing new
    const more = L.planStudyTargets(p, DAY, rng(), 4, morning.slice(0, 1));
    expect(more.some(t => t.mode === 'learn')).toBe(false);
    expect(more.flatMap(t => t.skills)).not.toContain('ma/u1/s3');
  });

  it('tomorrow the next skill is on offer again', () => {
    const { L, p } = start();
    const morning = L.planStudyTargets(p, DAY, rng(), 2);
    for (const ref of morning[0]!.skills) see(p.learning, L.lib.itemKeys(ref), addDays(DAY, 1));
    p.learning.sessions.push({ ...done('ma', DAY, 'learn'), skills: morning[0]!.skills.slice() });
    const next = L.planStudyTargets(p, addDays(DAY, 1), rng(), 3);
    expect(next.flatMap(t => t.skills)).toContain('ma/u1/s3');
  });
});
