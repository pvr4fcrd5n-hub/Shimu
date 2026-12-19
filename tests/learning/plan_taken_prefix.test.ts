/**
 * planStudyTargets with `taken`, over many shapes (1-4 packs, 1-5 lessons, random histories): when
 * nothing changed since the morning, the lessons added on top of taken ones are the morning plan's
 * next lessons, however today's lessons are split between finished and taken; odd taken entries never
 * throw, and no skill is dealt twice. Plus a taken "Aprende" whose skill was answered half-way.
 */
import { describe, expect, it } from 'vitest';
import type { SessionResult, StudyMode } from '../../src/core/types';
import { createLearning } from '../../src/core/learning';
import { createRng } from '../../src/core/util/rng';
import { addDays } from '../../src/core/util/time';
import { makeProfile, mcq, testPack } from './fixtures';

const DAY = '2027-01-10';
const SUBJ = ['mate', 'ingles', 'espanol', 'mate'] as const;
const key = (t: { packId: string; skills: string[]; mode: string }) => `${t.packId}|${t.mode}|${t.skills.join(',')}`;

function world(seed: number) {
  const r = createRng(seed);
  const np = r.int(1, 4);
  const packs = Array.from({ length: np }, (_, i) => {
    const id = `p${i}`;
    return testPack({
      id, title: id, subject: SUBJ[i] as never, passages: [],
      units: Array.from({ length: r.int(1, 4) }, (_, u) => ({
        id: `u${u + 1}`, title: `U${u}`,
        skills: Array.from({ length: r.int(1, 4) }, (_, s) => ({
          id: `s${s + 1}`, title: `T${u}.${s}`, items: Array.from({ length: 6 }, (_, k) => mcq(`${id}q${u}${s}${k}`)),
        })),
      })),
    });
  });
  const L = createLearning(packs);
  const sel: Record<string, 'all' | string[]> = {};
  for (const p of packs) sel[p.id] = r.int(0, 3) === 0 ? p.units.slice(0, 1).map(u => u.id) : 'all';
  const p = makeProfile({ packs: sel, questions: [4, 6, 8, 10][r.int(0, 3)] });
  for (const pk of packs) for (const u of pk.units) for (const s of u.skills) {
    const roll = r.int(0, 3);
    if (roll === 0) continue;
    for (const k of L.lib.itemKeys(`${pk.id}/${u.id}/${s.id}`)) {
      p.learning.items[k] = { box: 2, due: addDays(DAY, roll === 1 ? -r.int(0, 5) : r.int(1, 9)), seen: 1, right: 1, wrong: 0, run: 1, last: 0 };
    }
  }
  const hist: SessionResult[] = [];
  const histDays = r.int(0, 10);
  for (let d = histDays; d >= 1; d--) {
    for (const pk of packs) if (r.int(0, 1)) {
      const mode: StudyMode = r.int(0, 2) === 0 ? 'learn' : 'review';
      hist.push({ id: `s_${addDays(DAY, -d)}_${pk.id}_${d}`, packId: pk.id, skills: [], mode, startedAt: 0, endedAt: 0, total: 0, firstTry: 0, stars: 1, answers: [] });
    }
  }
  p.learning.sessions = hist;
  return { L, p, r, n: r.int(1, 5) };
}

describe('planStudyTargets with taken: the morning plan\'s tail', () => {
  it('taken = the first lessons of the morning: the rest of the morning is dealt', () => {
    let checked = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const { L, p, n } = world(seed);
      const morning = L.planStudyTargets(p, DAY, createRng(1), n);
      for (let k = 0; k <= morning.length; k++) {
        const got = L.planStudyTargets(p, DAY, createRng(1), morning.length - k, morning.slice(0, k));
        expect(got.map(key), `seed ${seed} k ${k}`).toEqual(morning.slice(k).map(key));
        checked++;
      }
      // asking for more than the morning: the first ones equal the morning's tail
      const more = L.planStudyTargets(p, DAY, createRng(1), n + 2);
      for (let k = 0; k <= morning.length; k++) {
        const got = L.planStudyTargets(p, DAY, createRng(1), n + 2 - k, more.slice(0, k));
        expect(got.map(key), `more seed ${seed} k ${k}`).toEqual(more.slice(k).map(key));
      }
    }
    expect(checked).toBeGreaterThan(400);
  });

  it('the first lessons split between finished today and taken, in any order: the same rest', () => {
    for (let seed = 1; seed <= 400; seed++) {
      const { L, p, r, n } = world(seed);
      const morning = L.planStudyTargets(p, DAY, createRng(1), n);
      for (let k = 0; k <= morning.length; k++) {
        const q = structuredClone(p);
        const taken: typeof morning = [];
        morning.slice(0, k).forEach((t, i) => {
          if (r.int(0, 1)) q.learning.sessions.push({ id: `s_${DAY}_${t.packId}_${i}`, packId: t.packId, skills: t.skills.slice(), mode: t.mode, startedAt: 0, endedAt: 0, total: 0, firstTry: 0, stars: 1, answers: [] });
          else taken.push(t);
        });
        // shuffle the taken ones
        for (let i = taken.length - 1; i > 0; i--) { const j = r.int(0, i); [taken[i], taken[j]] = [taken[j], taken[i]]; }
        const got = L.planStudyTargets(q, DAY, createRng(1), morning.length - k, taken);
        expect(got.map(key), `seed ${seed} k ${k}`).toEqual(morning.slice(k).map(key));
        const all = [...morning.slice(0, k), ...got].flatMap(t => t.skills);
        expect(new Set(all).size).toBe(all.length);
      }
    }
  });

  it('arbitrary and odd taken entries: never throws, never deals a skill twice', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { L, p, r, n } = world(seed);
      const pool = L.planStudyTargets(p, DAY, createRng(2), 8);
      const taken = pool.filter(() => r.int(0, 1) === 1);
      const extra = [{ packId: 'p0', skills: ['p0/zz/zz'], mode: 'exam' as never }, { packId: 'p0', skills: [] as string[], mode: 'learn' as const }];
      for (const tk of [taken, [...taken, ...extra], [...taken, ...taken]]) {
        let got: ReturnType<typeof L.planStudyTargets> = [];
        expect(() => { got = L.planStudyTargets(p, DAY, createRng(1), n, tk); }).not.toThrow();
        expect(got.length).toBeLessThanOrEqual(n);
        const takenSkills = new Set(tk.flatMap(t => t.skills));
        const s = got.flatMap(t => t.skills);
        expect(new Set(s).size).toBe(s.length);
        for (const ref of s) expect(takenSkills.has(ref), `seed ${seed}`).toBe(false);
      }
    }
  });
});

describe('a taken "Aprende" answered half-way', () => {
  it('its pack is not promoted again: an opened skill with unseen items stays a review', () => {
    const one = testPack({
      id: 'ma', title: 'ma', subject: 'mate', passages: [],
      units: [
        { id: 'u1', title: 'U1', skills: [{ id: 's1', title: 'T1', items: Array.from({ length: 14 }, (_, k) => mcq(`maq1${k}`)) }] },
        { id: 'u2', title: 'U2', skills: [{ id: 's2', title: 'T2', items: Array.from({ length: 14 }, (_, k) => mcq(`maq2${k}`)) }] },
      ],
    });
    const L = createLearning([one]);
    const p = makeProfile({ packs: { ma: 'all' }, questions: 8 });
    // s1 opened (12 of 14 seen, not due), s2 new; the last lesson was a review: ma leads with s2
    for (const k of L.lib.itemKeys('ma/u1/s1').slice(0, 12)) p.learning.items[k] = { box: 2, due: addDays(DAY, 5), seen: 1, right: 1, wrong: 0, run: 1, last: 0 };
    p.learning.sessions = [{ id: `s_${addDays(DAY, -1)}_ma_1`, packId: 'ma', skills: [], mode: 'review', startedAt: 0, endedAt: 0, total: 0, firstTry: 0, stars: 1, answers: [] }];
    const morning = L.planStudyTargets(p, DAY, createRng(1), 1);
    expect(morning.map(key)).toEqual(['ma|learn|ma/u2/s2']);
    // the child answered every item of the open "Aprende" without finishing it (no session kept)
    for (const k of L.lib.itemKeys('ma/u2/s2')) p.learning.items[k] = { box: 2, due: addDays(DAY, 1), seen: 1, right: 1, wrong: 0, run: 1, last: 0 };
    expect(L.planStudyTargets(p, DAY, createRng(1), 1, morning).map(key)).toEqual(['ma|review|ma/u1/s1']);
  });
});
