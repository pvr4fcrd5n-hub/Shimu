import { describe, expect, it } from 'vitest';
import type { AnswerRecord, SessionPlan, SessionResult } from '../../src/core/types';
import { createLearning, gradeFor, LEARNING_CONFIG, starsFor } from '../../src/core/learning';
import { createRng } from '../../src/core/util/rng';
import { englishPack, makeProfile, testPack } from './fixtures';

const DAY = '2027-01-10';
const L = createLearning([testPack(), englishPack()]);
const ans = (key: string, ok: boolean, tries = 1, hint = false): AnswerRecord => ({ key, ok, tries, ms: 1000, hint });
const planOf = (mode: 'learn' | 'exam', skills = ['tp/u2/s4']): SessionPlan =>
  L.buildSession(makeProfile(), { packId: 'tp', skills, mode, questions: 4 }, DAY, createRng(1));
/** Local-time ms of a day at noon. */
const noon = (day: string) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12).getTime(); };

describe('stars and grades', () => {
  it('3 stars at >= 0.9 first-try, 2 at >= 0.7, else 1 (always at least 1)', () => {
    expect(starsFor(9, 10)).toBe(3);
    expect(starsFor(10, 10)).toBe(3);
    expect(starsFor(8, 10)).toBe(2);
    expect(starsFor(7, 10)).toBe(2);
    expect(starsFor(6, 10)).toBe(1);
    expect(starsFor(0, 10)).toBe(1);
    expect(starsFor(0, 0)).toBe(1);
  });
  it('grade = 10 × ratio with one decimal', () => {
    expect(gradeFor(7, 8)).toBe(8.8);
    expect(gradeFor(2, 3)).toBe(6.7);
    expect(gradeFor(8, 8)).toBe(10);
    expect(gradeFor(0, 8)).toBe(0);
  });
  it('summarize: first-try = right, one try, no hint; grade only in exam', () => {
    const p = planOf('learn');
    const res = L.summarize(p, [ans('a', true), ans('b', true, 2), ans('c', true, 1, true), ans('d', false, 3)], 1000, 61000);
    expect(res).toMatchObject({ id: p.id, packId: 'tp', mode: 'learn', total: 4, firstTry: 1, stars: 1, startedAt: 1000, endedAt: 61000 });
    expect(res.grade).toBeUndefined();
    const ex = L.summarize(planOf('exam'), [ans('a', true), ans('b', true), ans('c', true), ans('d', false)], 0, 1);
    expect(ex).toMatchObject({ mode: 'exam', firstTry: 3, stars: 2, grade: 7.5 });
  });
});

describe('storeResult', () => {
  const result = (i: number, extra: Partial<SessionResult> = {}): SessionResult => ({
    id: `s${i}`, packId: 'tp', skills: ['tp/u2/s4'], mode: 'learn', startedAt: i, endedAt: i + 1, total: 1, firstTry: 1, stars: 3,
    answers: [ans('tp/c1', true)], ...extra,
  });
  it('keeps the last 60 sessions', () => {
    const p = makeProfile();
    for (let i = 0; i < 70; i++) L.storeResult(p.learning, result(i));
    expect(p.learning.sessions.length).toBe(LEARNING_CONFIG.maxSessions);
    expect(p.learning.sessions[0].id).toBe('s10');
    expect(p.learning.sessions[59].id).toBe('s69');
  });
  it('the same result stored twice is kept once', () => {
    const p = makeProfile();
    L.storeResult(p.learning, result(1));
    L.storeResult(p.learning, result(1));
    expect(p.learning.sessions.length).toBe(1);
  });
  it('keeps the best exam grade per skill', () => {
    const p = makeProfile();
    L.storeResult(p.learning, result(1, { mode: 'exam', grade: 7.5, skills: ['tp/u2/s4', 'tp/u2/s5'] }));
    L.storeResult(p.learning, result(2, { mode: 'exam', grade: 6, skills: ['tp/u2/s4'] }));
    L.storeResult(p.learning, result(3, { mode: 'exam', grade: 9.1, skills: ['tp/u2/s5'] }));
    L.storeResult(p.learning, result(4, { mode: 'learn', grade: 10 }));
    expect(p.learning.bestGrade).toEqual({ 'tp/u2/s4': 7.5, 'tp/u2/s5': 9.1 });
  });
  it('markTaught', () => {
    const p = makeProfile();
    L.markTaught(p.learning, 'tp/u1/s1');
    expect(p.learning.taught).toEqual({ 'tp/u1/s1': true });
  });
});

describe('skillProgress and parentReport', () => {
  it('skillProgress counts levels, due and seen', () => {
    const p = makeProfile();
    const m = (box: 1 | 2 | 3 | 4, due: string) => ({ box, due, seen: 1, right: 1, wrong: 0, run: 1, last: 0 });
    p.learning.items['tp/c1'] = m(4, '2027-02-01');
    p.learning.items['tp/c2'] = m(3, '2027-01-10');
    p.learning.items['tp/c3'] = m(1, '2027-01-09');
    const sp = L.skillProgress(p, 'tp/u2/s4', DAY)!;
    expect(sp).toEqual({ ref: 'tp/u2/s4', title: 'Habilidad cuatro', total: 4, byLevel: [1, 1, 1, 1], pct: (3 + 2 + 1) / 12, due: 2, seen: 3 });
    expect(L.skillProgress(p, 'tp/u9/x', DAY)).toBeUndefined();
    expect(L.skillProgress(p, 'tp/u1/s2', DAY)!.total).toBe(10);
  });

  it('parentReport: packs in the plan with units and skills, trouble list, recent, last 7 days', () => {
    const p = makeProfile({ packs: { tp: 'all', en1: [] } });
    const sessions: SessionResult[] = [
      // 10 days ago: inside the trouble window (14) but outside the 7-day window
      { id: 'old', packId: 'tp', skills: [], mode: 'learn', startedAt: noon('2026-12-31'), endedAt: noon('2026-12-31') + 600_000, total: 2, firstTry: 0, stars: 1,
        answers: [ans('tp/c1', false, 3), ans('tp/t3:3x7', true, 2)] },
      { id: 'a', packId: 'tp', skills: [], mode: 'learn', startedAt: noon('2027-01-08'), endedAt: noon('2027-01-08') + 300_000, total: 3, firstTry: 1, stars: 1,
        answers: [ans('tp/c1', false, 3), ans('tp/t3:3x7', false, 3), ans('tp/c2', true)] },
      { id: 'b', packId: 'tp', skills: [], mode: 'learn', startedAt: noon('2027-01-10'), endedAt: noon('2027-01-10') + 420_000, total: 3, firstTry: 1, stars: 1,
        answers: [ans('tp/c1', true, 1, true), ans('tp/t3:3x7', true), ans('tp/c2', false, 2)] },
      // 30 days ago: ignored everywhere but `recent`
      { id: 'ancient', packId: 'tp', skills: [], mode: 'learn', startedAt: noon('2026-12-10'), endedAt: noon('2026-12-10') + 60_000, total: 1, firstTry: 0, stars: 1,
        answers: [ans('tp/c4', false, 3), ans('tp/c4', false, 3)] },
    ];
    p.learning.sessions = [sessions[3], sessions[0], sessions[1], sessions[2]];
    p.learning.items['tp/c1'] = { box: 1, due: '2027-01-11', seen: 3, right: 0, wrong: 3, run: 0, last: 0 };
    p.learning.items['en1/e1'] = { box: 2, due: '2027-01-11', seen: 1, right: 1, wrong: 0, run: 1, last: 0 };
    const r = L.parentReport(p, DAY);
    expect(r.packs.map(x => x.packId)).toEqual(['tp', 'en1']); // en1 is off but has progress
    expect(r.packs[0].units.map(u => u.id)).toEqual(['u1', 'u2']);
    expect(r.packs[0].units[1].skills.map(s => s.ref)).toEqual(['tp/u2/s4', 'tp/u2/s5']);
    expect(r.trouble).toEqual([
      { key: 'tp/c1', prompt: 'Pregunta c1', wrong: 3, right: 0 },
      { key: 'tp/t3:3x7', prompt: '3 × 7', wrong: 2, right: 1 },
    ]);
    expect(r.sessionsLast7Days).toBe(2);
    expect(r.minutesLast7Days).toBe(12);
    expect(r.recent.map(s => s.id)).toEqual(['b', 'a', 'old', 'ancient']);
  });

  it('parentReport is empty and safe for a new player', () => {
    expect(L.parentReport(makeProfile(), DAY)).toEqual({ packs: [], trouble: [], recent: [], minutesLast7Days: 0, sessionsLast7Days: 0 });
  });
});

describe('offerPacks', () => {
  const lib = createLearning([
    testPack({ id: 'all1', default: true, audience: 'all' }),
    testPack({ id: 'none', default: true, audience: undefined }),
    testPack({ id: 'peq', default: true, audience: 'peque' }),
    testPack({ id: 'gra', default: true, audience: 'grande' }),
    testPack({ id: 'nodef', audience: 'all' }),
  ]);
  it('adds default packs whose audience fits the play style', () => {
    const p = makeProfile({ stage: 'peque' });
    expect(lib.offerPacks(p).sort()).toEqual(['all1', 'none', 'peq']);
    expect(p.study.packs).toEqual({ all1: 'all', none: 'all', peq: 'all' });
    const g = makeProfile({ stage: 'grande' });
    expect(lib.offerPacks(g).sort()).toEqual(['all1', 'gra', 'none']);
  });
  it('a missing stage counts as peque', () => {
    const p = makeProfile();
    delete (p as { stage?: string }).stage;
    expect(lib.offerPacks(p)).toContain('peq');
  });
  it('never re-adds a pack turned off and never touches existing keys', () => {
    const p = makeProfile({ packs: { peq: [], all1: ['u2'] } });
    expect(lib.offerPacks(p).sort()).toEqual(['none']);
    expect(p.study.packs).toEqual({ peq: [], all1: ['u2'], none: 'all' });
    expect(lib.offerPacks(p)).toEqual([]);
  });
});

describe('setPacks', () => {
  it('replaces the library; mastery for items that no longer exist is kept untouched; unknown packs are ignored', () => {
    const eng = createLearning([testPack()]);
    const p = makeProfile({ packs: { tp: 'all', gone: 'all' } });
    p.learning.items['tp/a1'] = { box: 3, due: '2027-01-01', seen: 4, right: 4, wrong: 0, run: 4, last: 0 };
    p.learning.items['tp/removed'] = { box: 4, due: '2027-01-01', seen: 9, right: 9, wrong: 0, run: 9, last: 0 };
    const before = JSON.stringify(p.learning);
    const v2 = testPack({ version: 2 });
    v2.units[1].skills[0].items!.push({ id: 'c5', type: 'tf', prompt: 'Nueva', answer: true });
    eng.setPacks([v2]);
    expect(eng.lib.pack('tp')!.version).toBe(2);
    expect(eng.lib.itemKeys('tp/u2/s4')).toContain('tp/c5');
    const t = eng.planStudyTargets(p, DAY, createRng(1), 3);
    const plan = eng.buildSession(p, t[0], DAY, createRng(1));
    eng.parentReport(p, DAY);
    expect(plan.items.length).toBeGreaterThan(0);
    expect(JSON.stringify(p.learning)).toBe(before);
    eng.setPacks([]);
    expect(eng.planStudyTargets(p, DAY, createRng(1), 3)).toEqual([]);
    expect(p.learning.items['tp/removed'].box).toBe(4);
  });
  it('invalid packs are left out (and reported), never thrown', () => {
    const eng = createLearning([testPack(), { id: 'broken', units: [] } as never, null as never]);
    expect(eng.lib.packs().map(p => p.id)).toEqual(['tp']);
    expect(eng.lib.rejected().map(r => r.id)).toEqual(['broken', '?']);
  });
});
