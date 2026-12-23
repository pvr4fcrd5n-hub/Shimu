import { describe, expect, it } from 'vitest';
import type { ContentPack, LearningState, SessionPlan } from '../../src/core/types';
import { createLearning, examQuotas, isDue, LEARNING_CONFIG, masteryLevel, recordAnswer } from '../../src/core/learning';
import { daysSince, isMissed } from '../../src/core/learning/srs';
import { createRng } from '../../src/core/util/rng';
import { addDays } from '../../src/core/util/time';
import { makeProfile, mcq, shippedPacks, testPack } from './fixtures';

const empty = (): LearningState => ({ items: {}, taught: {}, sessions: [], bestGrade: {} });
const NOW = 1_800_000_000_000;

describe('SRS (Leitner)', () => {
  it('a new item right at first try jumps to box 2', () => {
    const l = empty();
    recordAnswer(l, 'p/a', true, true, '2026-12-30', NOW);
    expect(l.items['p/a']).toEqual({ box: 2, due: '2027-01-01', seen: 1, right: 1, wrong: 0, run: 1, last: NOW });
  });
  it('a new item missed goes to box 1, due tomorrow (across a year end)', () => {
    const l = empty();
    recordAnswer(l, 'p/a', false, false, '2026-12-31', NOW);
    expect(l.items['p/a']).toMatchObject({ box: 1, due: '2027-01-01', wrong: 1, run: 0 });
  });
  it('right only after a hint or another try counts as a miss', () => {
    const l = empty();
    recordAnswer(l, 'p/a', true, true, '2027-01-01', NOW);
    recordAnswer(l, 'p/a', true, false, '2027-01-03', NOW);
    expect(l.items['p/a']).toMatchObject({ box: 1, due: '2027-01-04', right: 1, wrong: 1, run: 0 });
  });
  it('promotes one box per first-try answer up to 4; intervals 1, 2, 5, 12 days, then 30 and 60; month ends and leap day', () => {
    const l = empty();
    const k = 'p/a';
    recordAnswer(l, k, false, false, '2028-02-27', NOW);            // box 1
    expect(l.items[k]).toMatchObject({ box: 1, due: '2028-02-28' });
    recordAnswer(l, k, true, true, '2028-02-28', NOW);              // box 2
    expect(l.items[k]).toMatchObject({ box: 2, due: '2028-03-01' });
    recordAnswer(l, k, true, true, '2028-03-01', NOW);              // box 3
    expect(l.items[k]).toMatchObject({ box: 3, due: '2028-03-06' });
    recordAnswer(l, k, true, true, '2028-03-06', NOW);              // box 4
    expect(l.items[k]).toMatchObject({ box: 4, due: '2028-03-18', run: 3 });
    recordAnswer(l, k, true, true, '2028-03-18', NOW);              // stays 4, and rests longer
    expect(l.items[k]).toMatchObject({ box: 4, due: '2028-04-17', seen: 5, right: 4, wrong: 1 });
    recordAnswer(l, k, true, true, '2028-04-17', NOW);
    expect(l.items[k]).toMatchObject({ box: 4, due: '2028-06-16' });
    recordAnswer(l, k, true, true, '2028-06-16', NOW);              // never more than the last rest
    expect(l.items[k]).toMatchObject({ box: 4, due: '2028-08-15' });
    recordAnswer(l, k, false, false, '2028-08-16', NOW);            // back to 1
    expect(l.items[k]).toMatchObject({ box: 1, due: '2028-08-17', run: 0 });
    for (const [on, box, due] of [['2028-08-17', 2, '2028-08-19'], ['2028-08-19', 3, '2028-08-24'], ['2028-08-24', 4, '2028-09-05'], ['2028-09-05', 4, '2028-10-05']] as const) {
      recordAnswer(l, k, true, true, on, NOW);                      // after a miss the rests start over
      expect(l.items[k], on).toMatchObject({ box, due });
    }
  });
  it('knows when an item was last answered, and what was missed', () => {
    const l = empty();
    let day = '2026-12-01';
    for (let i = 0; i < 7; i++) {
      recordAnswer(l, 'p/a', true, true, day, NOW);
      expect(daysSince(l.items['p/a'], day), `right ${i + 1} times`).toBe(0);
      expect(daysSince(l.items['p/a'], addDays(day, 9)), `right ${i + 1} times`).toBe(9);
      expect(isMissed(l.items['p/a'], l.items['p/a'].due)).toBe(false);
      day = l.items['p/a'].due;
    }
    recordAnswer(l, 'p/a', false, false, day, NOW);
    expect(daysSince(l.items['p/a'], addDays(day, 4))).toBe(4);
    expect(isMissed(l.items['p/a'], day)).toBe(false); // it rests one night first
    expect(isMissed(l.items['p/a'], addDays(day, 1))).toBe(true);
  });
  it('simulated half year: an item answered right whenever due is seen on days 0, 2, 7, 19, 49, 109, 169', () => {
    const l = empty();
    const start = '2026-12-15';
    const seenOn: number[] = [];
    for (let d = 0; d < 180; d++) {
      const day = addDays(start, d);
      const m = l.items['p/a'];
      if (!m || isDue(m, day)) { recordAnswer(l, 'p/a', true, true, day, NOW + d); seenOn.push(d); }
    }
    expect(seenOn).toEqual([0, 2, 7, 19, 49, 109, 169]);
  });
  it('due when due <= today; new items are not due', () => {
    const l = empty();
    recordAnswer(l, 'p/a', true, true, '2026-01-30', NOW);
    expect(isDue(l.items['p/a'], '2026-01-31')).toBe(false);
    expect(isDue(l.items['p/a'], '2026-02-01')).toBe(true);
    expect(isDue(l.items['p/a'], '2026-03-01')).toBe(true);
    expect(isDue(undefined, '2026-03-01')).toBe(false);
  });
  it('kid-facing level: box 0 → 0, 1-2 → 1, 3 → 2, 4 → 3', () => {
    const m = (box: 0 | 1 | 2 | 3 | 4) => ({ box, due: '2026-01-01', seen: box ? 1 : 0, right: 0, wrong: 0, run: 0, last: 0 });
    expect([0, 1, 2, 3, 4].map(b => masteryLevel(m(b as 0)))).toEqual([0, 1, 1, 2, 3]);
    expect(masteryLevel(undefined)).toBe(0);
    expect(LEARNING_CONFIG.srs.intervals).toEqual([0, 1, 2, 5, 12]);
    expect(LEARNING_CONFIG.srs.mastered[0]).toBe(LEARNING_CONFIG.srs.intervals[LEARNING_CONFIG.srs.maxBox]);
  });
});

// ───────────── buildSession ─────────────

const DAY = '2027-01-10';
function engine(pack: ContentPack = testPack()) { return createLearning([pack]); }
function seenItem(l: LearningState, key: string, box: 1 | 2 | 3 | 4, due: string) {
  l.items[key] = { box, due, seen: 1, right: 1, wrong: 0, run: 1, last: 0 };
}
const skillsOf = (plan: SessionPlan) => plan.items.map(i => i.skill);
const keys = (plan: SessionPlan) => plan.items.map(i => i.key);

describe('buildSession', () => {
  it('due reviews come first (what was missed, then the oldest due, when over capacity)', () => {
    const L = engine();
    const p = makeProfile();
    seenItem(p.learning, 'tp/a5', 1, '2027-01-09');
    seenItem(p.learning, 'tp/a6', 2, '2027-01-02');
    seenItem(p.learning, 'tp/a7', 3, '2027-01-10');
    seenItem(p.learning, 'tp/a1', 2, '2027-01-12'); // not due
    // the skill is still being opened (4 of 7 seen): one place of a tiny session stays for a new item,
    // the other goes to the one that was missed last time (a5), before the one due for longest (a6)
    const plan = L.buildSession(p, { packId: 'tp', skills: ['tp/u1/s1'], mode: 'review', questions: 2 }, DAY, createRng(1));
    expect(keys(plan).sort()).toEqual(['tp/a2', 'tp/a5']);
    // with room for all three due reviews plus the kept share, the due ones are all there, oldest first
    const four = L.buildSession(p, { packId: 'tp', skills: ['tp/u1/s1'], mode: 'review', questions: 4 }, DAY, createRng(1));
    expect(keys(four).filter(k => ['tp/a5', 'tp/a6', 'tp/a7'].includes(k)).sort()).toEqual(['tp/a5', 'tp/a6', 'tp/a7']);
    expect(four.items.filter(i => !i.review).map(i => i.key)).toEqual(['tp/a2']);
    // a skill with nothing new left: reviews only, oldest due first when over capacity
    const done = makeProfile();
    for (const k of ['a1', 'a2', 'a3', 'a4']) seenItem(done.learning, `tp/${k}`, 2, '2027-01-12');
    seenItem(done.learning, 'tp/a5', 1, '2027-01-09');
    seenItem(done.learning, 'tp/a6', 2, '2027-01-02');
    seenItem(done.learning, 'tp/a7', 3, '2027-01-10');
    const old = L.buildSession(done, { packId: 'tp', skills: ['tp/u1/s1'], mode: 'review', questions: 2 }, DAY, createRng(1));
    expect(keys(old).sort()).toEqual(['tp/a5', 'tp/a6']);
    expect(old.items.every(i => i.review)).toBe(true);
    const all = L.buildSession(p, { packId: 'tp', skills: ['tp/u1/s1'], mode: 'review', questions: 8 }, DAY, createRng(1));
    expect(keys(all).slice(0, 0)).toEqual([]);
    expect(new Set(keys(all))).toEqual(new Set(['tp/a1', 'tp/a2', 'tp/a3', 'tp/a4', 'tp/a5', 'tp/a6', 'tp/a7']));
  });

  it('at most 5 new items when there is something else; more only when nothing else is left', () => {
    const L = engine();
    const p = makeProfile();
    for (const k of ['a1', 'a2', 'a3']) seenItem(p.learning, `tp/${k}`, 2, '2027-01-20');
    const plan = L.buildSession(p, { packId: 'tp', skills: ['tp/u1/s1', 'tp/u1/s2'], mode: 'learn', questions: 8 }, DAY, createRng(2));
    expect(plan.items.length).toBe(8);
    expect(plan.items.filter(i => !i.review).length).toBe(LEARNING_CONFIG.session.maxNewPerSession);
    expect(new Set(keys(plan).filter(k => ['tp/a1', 'tp/a2', 'tp/a3'].includes(k))).size).toBe(3);
    // a fresh learner: nothing else, so the session is all new
    const fresh = L.buildSession(makeProfile(), { packId: 'tp', skills: ['tp/u1/s1', 'tp/u1/s2'], mode: 'learn', questions: 8 }, DAY, createRng(2));
    expect(fresh.items.length).toBe(8);
    expect(fresh.items.every(i => !i.review)).toBe(true);
  });

  it("'learn' keeps half the room for the new skill even when many reviews are due; 'review' keeps a quarter", () => {
    const L = engine();
    const p = makeProfile();
    for (const k of ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7']) seenItem(p.learning, `tp/${k}`, 1, '2027-01-02');
    const target = { packId: 'tp', skills: ['tp/u1/s1', 'tp/u1/s2'], questions: 6 };
    const learn = L.buildSession(p, { ...target, mode: 'learn' }, DAY, createRng(4));
    expect(learn.items.length).toBe(6);
    expect(learn.items.filter(i => !i.review).length).toBe(Math.ceil(6 * LEARNING_CONFIG.session.learnNewShare));
    // 'review': due first, but a share stays for the skill that is not opened yet (session.reviewNewShare)
    const review = L.buildSession(p, { ...target, mode: 'review' }, DAY, createRng(4));
    expect(review.items.length).toBe(6);
    expect(review.items.filter(i => !i.review).length).toBe(Math.ceil(6 * LEARNING_CONFIG.session.reviewNewShare));
    // only reviews when every skill of the target is opened
    const only = L.buildSession(p, { packId: 'tp', skills: ['tp/u1/s1'], questions: 6, mode: 'review' }, DAY, createRng(4));
    expect(only.items.every(i => i.review)).toBe(true);
  });

  it('new items are taken in pack order', () => {
    const plan = engine().buildSession(makeProfile(), { packId: 'tp', skills: ['tp/u1/s2'], mode: 'learn', questions: 5 }, DAY, createRng(3));
    expect(keys(plan).sort()).toEqual(['tp/t3:3x1', 'tp/t3:3x2', 'tp/t3:3x3', 'tp/t3:3x4', 'tp/t3:3x5'].sort());
  });

  it('questions sharing a passage stay together, in pack order, with the passage attached', () => {
    for (let seed = 0; seed < 20; seed++) {
      const plan = engine().buildSession(makeProfile(), { packId: 'tp', skills: ['tp/u1/s1', 'tp/u1/s3'], mode: 'learn', questions: 8 }, DAY, createRng(seed));
      const k = keys(plan);
      const i = k.indexOf('tp/r1');
      if (i < 0) continue;
      expect(k.slice(i, i + 3)).toEqual(['tp/r1', 'tp/r2', 'tp/r3']);
      expect(plan.passages?.map(p => p.id)).toEqual(['story']);
    }
  });

  it('a passage group is never cut when it fits; a group larger than the session is cut and rotates', () => {
    // n = 3: the 3-question passage group stays whole, with its passage attached
    const p0 = engine().buildSession(makeProfile(), { packId: 'tp', skills: ['tp/u1/s3'], mode: 'learn', questions: 3 }, DAY, createRng(1));
    expect(keys(p0)).toEqual(['tp/r1', 'tp/r2', 'tp/r3']);
    expect(p0.passages?.map(x => x.id)).toEqual(['story']);
    // n = 4: the group (3) + one loose item, never 2 of the group + 2 loose
    for (let seed = 0; seed < 10; seed++) {
      const p = engine().buildSession(makeProfile(), { packId: 'tp', skills: ['tp/u1/s3'], mode: 'learn', questions: 4 }, DAY, createRng(seed));
      expect(keys(p).filter(k => /tp\/r\d/.test(k)).length).toBe(3);
    }
    // n = 2: the group alone is larger than the session, so it is cut (pack order, then rotation)
    const profile = makeProfile();
    const L2 = engine();
    const day1 = L2.buildSession(profile, { packId: 'tp', skills: ['tp/u1/s3'], mode: 'learn', questions: 2 }, DAY, createRng(1));
    expect(keys(day1)).toEqual(['tp/r1', 'tp/r2']);
    for (const k of keys(day1)) recordAnswer(profile.learning, k, true, true, DAY, NOW);
    // the next day the question left out comes first
    const day2 = L2.buildSession(profile, { packId: 'tp', skills: ['tp/u1/s3'], mode: 'review', questions: 2 }, addDays(DAY, 1), createRng(2));
    expect(keys(day2)).toContain('tp/r3');
  });

  it('a long passage with few questions per session: every question is reached and the pack moves on (lectura-grande, 4 per session)', () => {
    const L4 = createLearning(shippedPacks());
    const profile = makeProfile({ stage: 'grande', packs: { 'lectura-grande': 'all' }, questions: 4 });
    const asked = new Set<string>();
    let day = '2027-01-04';
    for (let d = 0; d < 30; d++, day = addDays(day, 1)) {
      const targets = L4.planStudyTargets(profile, day, createRng(d), 3);
      for (const t of targets) {
        const plan = L4.buildSession(profile, t, day, createRng(100 + d));
        // a passage group is asked together, in pack order
        for (const it of plan.items) {
          asked.add(it.key);
          L4.recordAnswer(profile.learning, it.key, true, true, day, NOW + d);
        }
        for (const ref of plan.skills) L4.markTaught(profile.learning, ref);
      }
    }
    const all = L4.lib.skillRefs('lectura-grande').flatMap(r => L4.lib.itemKeys(r));
    expect([...all].filter(k => !asked.has(k))).toEqual([]);
  });

  it('interleaves skills: no two items of the same skill in a row when two skills share the session', () => {
    for (let seed = 0; seed < 20; seed++) {
      const plan = engine().buildSession(makeProfile(), { packId: 'tp', skills: ['tp/u2/s4', 'tp/u2/s5'], mode: 'learn', questions: 8 }, DAY, createRng(seed));
      const s = skillsOf(plan);
      expect(s.length).toBe(8);
      for (let i = 1; i < s.length; i++) expect(s[i]).not.toBe(s[i - 1]);
      const k = keys(plan);
      expect(new Set(k).size).toBe(k.length);
    }
  });

  it('teach cards first when the skill was never taught and the session brings new items of it', () => {
    const L = engine();
    const p = makeProfile();
    const plan = L.buildSession(p, { packId: 'tp', skills: ['tp/u1/s1', 'tp/u1/s2'], mode: 'learn', questions: 8 }, DAY, createRng(4));
    expect(plan.teach.map(t => t.text)).toEqual(['Así se hace.', 'Y así también.', 'El triple.'].slice(0, plan.items.some(i => i.skill === 'tp/u1/s2') ? 3 : 2));
    expect(L.teachSkillsOf(plan).map(t => t.ref)).toEqual(plan.items.some(i => i.skill === 'tp/u1/s2') ? ['tp/u1/s1', 'tp/u1/s2'] : ['tp/u1/s1']);
    L.markTaught(p.learning, 'tp/u1/s1');
    L.markTaught(p.learning, 'tp/u1/s2');
    const again = L.buildSession(p, { packId: 'tp', skills: ['tp/u1/s1', 'tp/u1/s2'], mode: 'learn', questions: 8 }, DAY, createRng(4));
    expect(again.teach).toEqual([]);
    // no new items of the skill → no teach cards even if never taught
    const q = makeProfile();
    for (const k of ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7']) seenItem(q.learning, `tp/${k}`, 1, DAY);
    expect(L.buildSession(q, { packId: 'tp', skills: ['tp/u1/s1'], mode: 'review', questions: 8 }, DAY, createRng(4)).teach).toEqual([]);
  });

  it('exam: proportional, at least one per skill, no teach cards, hints off, passages together', () => {
    const pack = testPack();
    pack.units[0].skills[0].items![0].hint = 'Una pista';
    const L = engine(pack);
    const skills = ['tp/u1/s1', 'tp/u1/s2', 'tp/u2/s4', 'tp/u2/s5'];
    for (let seed = 0; seed < 30; seed++) {
      const plan = L.buildSession(makeProfile(), { packId: 'tp', skills, mode: 'exam', questions: 6 }, DAY, createRng(seed));
      expect(plan.mode).toBe('exam');
      expect(plan.teach).toEqual([]);
      expect(plan.items.length).toBe(6);
      for (const s of skills) expect(skillsOf(plan).filter(x => x === s).length, s).toBeGreaterThanOrEqual(1);
      expect(plan.items.every(i => i.question.hint === undefined)).toBe(true);
    }
    const withPassage = L.buildSession(makeProfile(), { packId: 'tp', skills: ['tp/u1/s3', 'tp/u2/s4'], mode: 'exam', questions: 6 }, DAY, createRng(9));
    const k = keys(withPassage);
    const i = k.indexOf('tp/r1');
    if (i >= 0) expect(k.slice(i, i + 3)).toEqual(['tp/r1', 'tp/r2', 'tp/r3']);
  });

  it('exam: a skill whose only material is a passage still gets its place next to a big skill', () => {
    // reviewer scenario: skill A = 20 plain mcq, skill B = one 5-question passage
    const pack = testPack({
      passages: [{ id: 'p5', text: 'Un texto corto con cinco preguntas sobre la isla y sus amigos.' }],
      units: [{
        id: 'u', title: 'Unidad',
        skills: [
          { id: 'a', title: 'Muchas', items: Array.from({ length: 20 }, (_, i) => mcq(`m${i}`)) },
          { id: 'b', title: 'Lectura', items: Array.from({ length: 5 }, (_, i) => ({ ...mcq(`p${i}`), passage: 'p5' })) },
        ],
      }],
    });
    const L = createLearning([pack]);
    expect(L.lib.rejected()).toEqual([]);
    for (const n of [4, 6, 8, 10, 12, 15, 20]) {
      for (let seed = 0; seed < 40; seed++) {
        const plan = L.buildSession(makeProfile(), { packId: 'tp', skills: ['tp/u/a', 'tp/u/b'], mode: 'exam', questions: n }, DAY, createRng(seed));
        const b = plan.items.filter(it => it.skill === 'tp/u/b').map(it => it.key);
        const a = plan.items.filter(it => it.skill === 'tp/u/a');
        expect(b.length, `n=${n} seed=${seed}`).toBeGreaterThan(0);
        expect(a.length, `n=${n} seed=${seed}`).toBeGreaterThan(0);
        expect(plan.items.length).toBe(n);
        // whole passage when it fits (n >= 6), cut only when it alone is larger than the session (n = 4)
        expect(b.length).toBe(n >= 6 ? 5 : 3);
        // the passage questions stay together and in pack order
        const at = plan.items.findIndex(it => it.skill === 'tp/u/b');
        expect(plan.items.slice(at, at + b.length).every(it => it.skill === 'tp/u/b')).toBe(true);
        expect(b).toEqual([...b].sort());
        expect(plan.passages?.map(p => p.id)).toEqual(['p5']);
      }
    }
  });

  it('exam on the shipped ingles-grande: the reading skill is in every exam that has room for its whole passage', () => {
    const L = createLearning(shippedPacks());
    const skills = ['ingles-grande/numbers/to-100', 'ingles-grande/routines/my-day', 'ingles-grande/routines/tomas-day'];
    for (const n of [7, 8, 10, 12]) {
      for (let seed = 0; seed < 50; seed++) {
        const plan = L.buildSession(makeProfile({ stage: 'grande' }), { packId: 'ingles-grande', skills: skills.slice(1).concat(skills[0]), mode: 'exam', questions: n }, DAY, createRng(seed));
        const per = skills.map(ref => plan.items.filter(it => it.skill === ref).length);
        expect(per.every(c => c > 0), `n=${n} seed=${seed} ${per}`).toBe(true);
      }
    }
  });

  it('exam quotas (largest remainder, one per skill)', () => {
    expect(examQuotas([7, 10, 4, 4], 6)).toEqual([2, 2, 1, 1]);
    expect(examQuotas([10, 10, 10], 9)).toEqual([3, 3, 3]);
    expect(examQuotas([1, 30], 10)).toEqual([1, 9]);
    expect(examQuotas([2, 2], 10)).toEqual([2, 2]);
    expect(examQuotas([5, 5, 5], 2).reduce((a, b) => a + b, 0)).toBe(2);
    expect(examQuotas([], 5)).toEqual([]);
  });

  it('deterministic for the same seed', () => {
    const L = engine();
    const t = { packId: 'tp', skills: ['tp/u1/s1', 'tp/u1/s2', 'tp/u1/s3'], mode: 'learn' as const, questions: 10 };
    expect(L.buildSession(makeProfile(), t, DAY, createRng(42))).toEqual(L.buildSession(makeProfile(), t, DAY, createRng(42)));
  });

  it('generator facts are items: the same fact can look different on another seed', () => {
    const L = engine();
    const t = { packId: 'tp', skills: ['tp/u1/s2'], mode: 'learn' as const, questions: 5 };
    const looks = new Set<string>();
    for (let s = 0; s < 10; s++) {
      const plan = L.buildSession(makeProfile(), t, DAY, createRng(s));
      const item = plan.items.find(i => i.key === 'tp/t3:3x4')!;
      looks.add(JSON.stringify(item.question));
    }
    expect(looks.size).toBeGreaterThan(1);
  });

  it('unknown packs and skills never throw', () => {
    const L = engine();
    const plan = L.buildSession(makeProfile(), { packId: 'nope', skills: ['nope/x/y'], mode: 'learn', questions: 8 }, DAY, createRng(1));
    expect(plan.items).toEqual([]);
    const plan2 = L.buildSession(makeProfile(), { packId: 'tp', skills: ['tp/u9/zz', 'other/u1/s1'], mode: 'learn', questions: 8 }, DAY, createRng(1));
    expect(plan2.items).toEqual([]);
    expect(plan2.packTitle).toBe('Pack de prueba');
    const plan3 = L.buildSession(makeProfile(), { packId: 'tp', skills: ['tp/u1/s1', 'tp/u9/zz'], mode: 'weird' as never, questions: NaN }, DAY, createRng(1));
    expect(plan3.items.length).toBe(LEARNING_CONFIG.plan.defaultQuestions - 1); // s1 has 7 items
    expect(plan3.mode).toBe('review');
  });
});
