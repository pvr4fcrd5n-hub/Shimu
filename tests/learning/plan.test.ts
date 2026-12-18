import { describe, expect, it } from 'vitest';
import type { LearningState } from '../../src/core/types';
import { createLearning } from '../../src/core/learning';
import { createRng } from '../../src/core/util/rng';
import { englishPack, makeProfile, testPack } from './fixtures';

const DAY = '2027-01-10';
const rng = (s: number | string = 1) => createRng(s);

function seeAll(l: LearningState, keys: string[], due: string, box: 1 | 2 | 3 | 4 = 2) {
  for (const k of keys) l.items[k] = { box, due, seen: 1, right: 1, wrong: 0, run: 1, last: 0 };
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
    // s1 still has new items: it is in progress, s2 does not open
    let t = L.planStudyTargets(p, DAY, rng(), 1);
    expect(t[0]).toMatchObject({ skills: ['tp/u1/s1'], mode: 'review', title: 'Repasa: Habilidad uno' });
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

  it('a few due items (fewer than minDueToLead) do not block the next new skill', () => {
    const p = makeProfile({ packs: { tp: 'all' } });
    const lk = [...s1Keys, ...L.lib.itemKeys('tp/u1/s2'), ...L.lib.itemKeys('tp/u1/s3')];
    seeAll(p.learning, lk, '2027-01-20');
    p.learning.items['tp/a1'].due = '2027-01-01';
    const t = L.planStudyTargets(p, DAY, rng(), 2);
    expect(t[0]).toMatchObject({ skills: ['tp/u2/s4'], mode: 'learn' });
    // the few due items still get their own target later
    expect(t[1]).toMatchObject({ skills: ['tp/u1/s1'], mode: 'review' });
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

  it('a plan target builds a session of the planned size', () => {
    const p = makeProfile({ packs: { tp: 'all' } });
    const [t] = L.planStudyTargets(p, DAY, rng(), 1);
    const plan = L.buildSession(p, t, DAY, rng(5));
    expect(plan.items.length).toBe(7); // s1 has 7 items
    expect(plan.teach.length).toBe(2);
  });
});
