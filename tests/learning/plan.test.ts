import { describe, expect, it } from 'vitest';
import type { LearningState, SessionResult } from '../../src/core/types';
import { createLearning, LEARNING_CONFIG } from '../../src/core/learning';
import { createRng } from '../../src/core/util/rng';
import { englishPack, makeProfile, mcq, testPack } from './fixtures';

const DAY = '2027-01-10';
const rng = (s: number | string = 1) => createRng(s);

function seeAll(l: LearningState, keys: string[], due: string, box: 1 | 2 | 3 | 4 = 2) {
  for (const k of keys) l.items[k] = { box, due, seen: 1, right: 1, wrong: 0, run: 1, last: 0 };
}

/** A finished "Aprende" lesson of a pack, as the history keeps it. */
function learnSession(packId: string, day: string): SessionResult {
  return { id: `s_${day}_${packId}_1`, packId, skills: [], mode: 'learn', startedAt: 0, endedAt: 0, total: 0, firstTry: 0, stars: 1, answers: [] };
}

describe('planStudyTargets', () => {
  const L = createLearning([testPack(), englishPack()]);
  const s1Keys = L.lib.itemKeys('tp/u1/s1');

  it('a fresh player starts with the first skill of the first unit (learn)', () => {
    const p = makeProfile({ packs: { tp: 'all' } });
    const t = L.planStudyTargets(p, DAY, rng(), 3);
    expect(t).toEqual([{
      subject: 'mate', packId: 'tp', skills: ['tp/u1/s1'], mode: 'learn', questions: 8,
      title: 'Aprende: Habilidad uno', subtitle: 'Pack de prueba',
    }]);
  });

  it('skills are opened in order: the next skill only when the earlier one has nothing new', () => {
    const p = makeProfile({ packs: { tp: 'all' } });
    seeAll(p.learning, s1Keys.slice(0, 4), '2027-01-20');
    // s1 still has new items: it is in progress, s2 does not open (the last tp lesson was an
    // "Aprende", so s1 comes back as a review; see plan_fair.test.ts for the other case)
    p.learning.sessions.push(learnSession('tp', '2027-01-09'));
    let t = L.planStudyTargets(p, DAY, rng(), 1);
    expect(t[0]).toMatchObject({ skills: ['tp/u1/s1'], mode: 'review', title: 'Repasa: Habilidad uno' });
    // with no lesson of the pack kept and nothing due, s1 leads with its new items
    p.learning.sessions = [];
    expect(L.planStudyTargets(p, DAY, rng(), 1)[0]).toMatchObject({ skills: ['tp/u1/s1'], mode: 'learn', title: 'Aprende: Habilidad uno' });
    seeAll(p.learning, s1Keys, '2027-01-20');
    t = L.planStudyTargets(p, DAY, rng(), 1);
    expect(t[0]).toMatchObject({ skills: ['tp/u1/s2'], mode: 'learn', title: 'Aprende: La tabla del 3' });
  });

  it('due reviews lead (with the next new skill of the same unit joining)', () => {
    const p = makeProfile({ packs: { tp: 'all' } });
    seeAll(p.learning, s1Keys, '2027-01-09');
    const t = L.planStudyTargets(p, DAY, rng(), 1);
    expect(t[0].skills).toEqual(['tp/u1/s1', 'tp/u1/s2']);
    expect(t[0].mode).toBe('learn');
  });

  it('a few due items (fewer than minDueToLead) do not block the next new skill: they are asked beside it, whatever their unit', () => {
    const p = makeProfile({ packs: { tp: 'all' } });
    const lk = [...s1Keys, ...L.lib.itemKeys('tp/u1/s2'), ...L.lib.itemKeys('tp/u1/s3')];
    seeAll(p.learning, lk, '2027-01-20');
    p.learning.items['tp/a1'].due = '2027-01-01';
    const t = L.planStudyTargets(p, DAY, rng(), 2);
    expect(t[0]).toMatchObject({ skills: ['tp/u1/s1', 'tp/u2/s4'], mode: 'learn', title: 'Aprende: Habilidad cuatro' });
    expect(L.buildSession(p, t[0]!, DAY, rng()).items.map(i => i.key)).toContain('tp/a1');
    // the pack's next lesson of the day keeps the rest awake
    expect(t[1]).toMatchObject({ skills: ['tp/u1/s2', 'tp/u1/s3'], mode: 'review' });
  });

  it('only skills of ONE unit per target, at most 3 skills', () => {
    const p = makeProfile({ packs: { tp: 'all' } });
    const lk = [...s1Keys, ...L.lib.itemKeys('tp/u1/s2'), ...L.lib.itemKeys('tp/u1/s3'), ...L.lib.itemKeys('tp/u2/s4')];
    seeAll(p.learning, lk, '2027-01-01');
    const t = L.planStudyTargets(p, DAY, rng(), 5);
    for (const x of t) {
      expect(x.skills.length).toBeGreaterThanOrEqual(1);
      expect(x.skills.length).toBeLessThanOrEqual(3);
      expect(new Set(x.skills.map(s => s.split('/')[1])).size).toBe(1);
    }
    expect(t[0].skills).toEqual(['tp/u1/s1', 'tp/u1/s2', 'tp/u1/s3']);
    expect(t[0].title).toBe('Repasa: Unidad 1');
    expect(t[1].skills[0].startsWith('tp/u2/')).toBe(true);
  });

  it('spreads targets across packs and subjects before a second target for a pack', () => {
    const p = makeProfile({ packs: { tp: 'all', en1: 'all' } });
    const t = L.planStudyTargets(p, DAY, rng(), 2);
    expect(t.map(x => x.packId).sort()).toEqual(['en1', 'tp']);
    const three = createLearning([testPack(), testPack({ id: 'tp2', title: 'Otro pack de mate' }), englishPack()]);
    const q = makeProfile({ packs: { tp: 'all', tp2: 'all', en1: 'all' } });
    for (let s = 0; s < 20; s++) {
      const two = three.planStudyTargets(q, DAY, rng(s), 2);
      expect(new Set(two.map(x => x.subject)).size, `seed ${s}`).toBe(2);
    }
  });

  it('a second target for the same pack takes other skills', () => {
    const p = makeProfile({ packs: { tp: 'all' } });
    seeAll(p.learning, [...s1Keys, ...L.lib.itemKeys('tp/u1/s2'), ...L.lib.itemKeys('tp/u1/s3'), ...L.lib.itemKeys('tp/u2/s4')], '2027-01-05');
    const t = L.planStudyTargets(p, DAY, rng(), 3);
    const all = t.flatMap(x => x.skills);
    expect(new Set(all).size).toBe(all.length);
    expect(t.length).toBe(2);
  });

  it('respects the units chosen by a parent', () => {
    const p = makeProfile({ packs: { tp: ['u2'] } });
    expect(L.planStudyTargets(p, DAY, rng(), 3)[0].skills).toEqual(['tp/u2/s4']);
  });

  it('mastered packs still give a gentle review', () => {
    const p = makeProfile({ packs: { en1: 'all' } });
    seeAll(p.learning, [...L.lib.itemKeys('en1/colors/c'), ...L.lib.itemKeys('en1/animals/a')], '2027-02-01', 4);
    const t = L.planStudyTargets(p, DAY, rng(), 1);
    expect(t[0]).toMatchObject({ packId: 'en1', mode: 'review' });
  });

  it('questions = questionsPerSession clamped to 4-20', () => {
    expect(L.planStudyTargets(makeProfile({ packs: { tp: 'all' }, questions: 50 }), DAY, rng(), 1)[0].questions).toBe(20);
    expect(L.planStudyTargets(makeProfile({ packs: { tp: 'all' }, questions: 1 }), DAY, rng(), 1)[0].questions).toBe(4);
    expect(L.planStudyTargets(makeProfile({ packs: { tp: 'all' }, questions: NaN }), DAY, rng(), 1)[0].questions).toBe(8);
  });

  it('deterministic for the same profile, day and seed', () => {
    const p = makeProfile({ packs: { tp: 'all', en1: 'all' } });
    seeAll(p.learning, s1Keys, '2027-01-05');
    for (let s = 0; s < 10; s++) expect(L.planStudyTargets(p, DAY, rng(s), 3)).toEqual(L.planStudyTargets(p, DAY, rng(s), 3));
  });

  it('empty plans: no packs, turned off, unknown packs or units, count 0', () => {
    expect(L.planStudyTargets(makeProfile(), DAY, rng(), 3)).toEqual([]);
    expect(L.planStudyTargets(makeProfile({ packs: { tp: [] } }), DAY, rng(), 3)).toEqual([]);
    expect(L.planStudyTargets(makeProfile({ packs: { gone: 'all' } }), DAY, rng(), 3)).toEqual([]);
    expect(L.planStudyTargets(makeProfile({ packs: { tp: ['nope'] } }), DAY, rng(), 3)).toEqual([]);
    expect(L.planStudyTargets(makeProfile({ packs: { tp: 'all' } }), DAY, rng(), 0)).toEqual([]);
    expect(createLearning().planStudyTargets(makeProfile({ packs: { tp: 'all' } }), DAY, rng(), 3)).toEqual([]);
  });

  describe('a long skill does not hold the pack back (plan.openAfter)', () => {
    // one long generator skill (the tables of 2-5 up to 10: 40 facts), then a small skill
    const longPack = testPack({
      id: 'lp', title: 'Pack largo',
      units: [{
        id: 'u1', title: 'Unidad 1',
        skills: [
          { id: 'big', title: 'Muchas tablas', teach: [{ text: 'Mira.' }], generators: [{ kind: 'times_table', id: 'tt', tables: [2, 3, 4, 5], max: 10 }] },
          { id: 'small', title: 'Lo que sigue', items: [mcq('n1'), mcq('n2'), mcq('n3'), mcq('n4')] },
        ],
      }],
    });
    const LL = createLearning([longPack]);
    const big = LL.lib.itemKeys('lp/u1/big');
    const after = LEARNING_CONFIG.plan.openAfter;

    it('the fixture is long enough', () => { expect(big.length).toBeGreaterThan(after * 2); });

    it('below the threshold the long skill is still the only one offered', () => {
      const p = makeProfile({ packs: { lp: 'all' } });
      seeAll(p.learning, big.slice(0, after - 1), '2027-01-20');
      p.learning.sessions.push(learnSession('lp', '2027-01-09'));
      const t = LL.planStudyTargets(p, DAY, rng(), 3);
      expect(t.map(x => x.skills)).toEqual([['lp/u1/big']]);
      expect(t[0].mode).toBe('review');
    });

    it('once enough of it was seen, the next skill opens while the long one still has new items', () => {
      const p = makeProfile({ packs: { lp: 'all' } });
      seeAll(p.learning, big.slice(0, after), '2027-01-20');
      const t = LL.planStudyTargets(p, DAY, rng(), 3);
      expect(t[0]).toMatchObject({ mode: 'learn', title: 'Aprende: Lo que sigue' });
      expect(t[0].skills).toContain('lp/u1/small');
      // the long skill rides along in the same unit, so its new facts keep arriving
      expect(t[0].skills).toContain('lp/u1/big');
    });

    it('a skill shorter than the threshold opens the next one only when all of it was seen', () => {
      const p = makeProfile({ packs: { tp: 'all' } });
      seeAll(p.learning, s1Keys.slice(0, s1Keys.length - 1), '2027-01-20');
      expect(L.planStudyTargets(p, DAY, rng(), 1)[0].skills).toEqual(['tp/u1/s1']);
    });

    it('played day after day, every fact of the long skill is reached and the small skill is not kept waiting', () => {
      const p = makeProfile({ packs: { lp: 'all' } });
      let smallDay = -1, allDay = -1;
      for (let d = 0; d < 40 && allDay < 0; d++) {
        const day = `2027-02-${String(d + 1).padStart(2, '0')}`.replace(/2027-02-(29|3\d|4\d)/, (_m, n) => `2027-03-${String(+n - 28).padStart(2, '0')}`);
        for (const t of LL.planStudyTargets(p, day, rng(d), 1)) {
          const plan = LL.buildSession(p, t, day, rng(100 + d));
          for (const it of plan.items) LL.recordAnswer(p.learning, it.key, true, true, day, 1000 + d);
        }
        if (smallDay < 0 && LL.lib.itemKeys('lp/u1/small').every(k => p.learning.items[k])) smallDay = d;
        if (big.every(k => p.learning.items[k])) allDay = d;
      }
      // 5 new facts a session: the small skill starts in the first week instead of after all 40 facts
      expect(smallDay).toBeGreaterThanOrEqual(0);
      expect(smallDay).toBeLessThanOrEqual(5);
      expect(allDay).toBeGreaterThan(smallDay);
      expect(allDay).toBeLessThan(40);
    });
  });

  it("a 'grande' player meets more new items in one session than a 'peque' one", () => {
    const longPack = testPack({
      id: 'lp', title: 'Pack largo',
      units: [{ id: 'u1', title: 'Unidad 1', skills: [{ id: 'big', title: 'Muchas tablas', generators: [{ kind: 'times_table', id: 'tt', tables: [2, 3, 4, 5], max: 10 }] }] }],
    });
    const LL = createLearning([longPack]);
    const newIn = (stage: 'peque' | 'grande') => {
      const p = makeProfile({ stage, packs: { lp: 'all' }, questions: 12 });
      // some reviews are waiting, so the session is not "new items only because nothing else is left"
      seeAll(p.learning, LL.lib.itemKeys('lp/u1/big').slice(0, 20), '2027-01-01');
      const [t] = LL.planStudyTargets(p, DAY, rng(), 1);
      return LL.buildSession(p, t, DAY, rng(3)).items.filter(i => !i.review).length;
    };
    expect(LEARNING_CONFIG.session.maxNewPerSessionGrande).toBeGreaterThan(LEARNING_CONFIG.session.maxNewPerSession);
    expect(newIn('peque')).toBeLessThanOrEqual(LEARNING_CONFIG.session.maxNewPerSession);
    expect(newIn('grande')).toBeLessThanOrEqual(LEARNING_CONFIG.session.maxNewPerSessionGrande);
  });

  it('a plan target builds a session of the planned size', () => {
    const p = makeProfile({ packs: { tp: 'all' } });
    const [t] = L.planStudyTargets(p, DAY, rng(), 1);
    const plan = L.buildSession(p, t, DAY, rng(5));
    expect(plan.items.length).toBe(7); // s1 has 7 items
    expect(plan.teach.length).toBe(2);
  });
});
