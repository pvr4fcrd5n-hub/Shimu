/** `after`: a pack that waits for another one, over a month beside maths and Spanish; a parent starting it; circles. */
import { describe, expect, it } from 'vitest';
import type { ContentPack, Profile } from '../../src/core/types';
import { correctAnswer, createLearning, startNowKey, type LearningEngine } from '../../src/core/learning';
import { createRng, seedFrom } from '../../src/core/util/rng';
import { addDays } from '../../src/core/util/time';
import { makeProfile, mcq } from './fixtures';

const START = '2026-12-28';
const small = (id: string, subject: ContentPack['subject'], skills: number, over: Partial<ContentPack> = {}): ContentPack => ({
  id, version: 1, title: `Título ${id}`, subject, promptLang: 'es', targetLang: 'es', audience: 'all',
  units: [0, 1].map(u => ({
    id: `u${u}`, title: `Unidad ${u}`,
    skills: Array.from({ length: skills / 2 }, (_, s) => ({ id: `s${s}`, title: `Tema ${u}-${s}`, items: Array.from({ length: 8 }, (_x, i) => mcq(`${u}-${s}-${i}`)) })),
  })),
  ...over,
});
const OTHERS = [small('mate', 'mate', 8), small('esp', 'espanol', 8)];
const REPASO = small('en-a', 'ingles', 6, { pace: 'repaso' }), NEXT = small('en-b', 'ingles', 6, { after: 'en-a' });
const engine = (...english: ContentPack[]) => createLearning([...OTHERS, ...english]);
const learner = (L: LearningEngine, over: Record<string, 'all' | string[]> = {}) =>
  makeProfile({ packs: { ...Object.fromEntries(L.lib.packs().map(p => [p.id, 'all' as const])), ...over } });
const planOf = (L: LearningEngine, p: Profile, day: string, taken: Parameters<LearningEngine['planStudyTargets']>[4] = []) =>
  L.planStudyTargets(p, day, createRng(seedFrom('study', day, p.id)), 3 - taken.length, taken);
const opened = (L: LearningEngine, p: Profile, id: string) =>
  L.lib.skillRefs(id, 'all').filter(ref => L.lib.itemKeys(ref).some(k => p.learning.items[k])).length;

/** A whole lesson, all right. */
function play(L: LearningEngine, p: Profile, t: Parameters<LearningEngine['buildSession']>[1], day: string): void {
  const now = Date.parse(`${day}T18:00:00Z`);
  const plan = L.buildSession(p, t, day, createRng(seedFrom('s', day, t.packId, p.learning.sessions.length)));
  expect(plan.items.length).toBeGreaterThan(0);
  const run = L.startRun(plan, { now });
  for (let g = 0; g < 200 && !run.isDone(); g++) {
    const s = run.current();
    if (s.kind === 'question') {
      const o = run.answer(correctAnswer(s.item.question), now);
      if (o.record) L.recordAnswer(p.learning, o.record.key, o.record.ok, o.record.firstTry, day, now);
    }
    run.next(now);
  }
  expect(run.isDone()).toBe(true);
  L.storeResult(p.learning, L.summarize(plan, run.answers(), now, now + 60_000));
}

interface Day { day: string; packs: string[]; waits: string | null }
/** Three lessons a day, all right; after each one the day is planned again as the game does (`taken`). */
function month(L: LearningEngine, p: Profile, days = 30, each: (d: number) => void = () => {}): Day[] {
  const out: Day[] = [];
  for (let d = 0; d < days; d++) {
    each(d);
    const day = addDays(START, d), waits = L.packWaitsFor(p, 'en-b');
    const targets = planOf(L, p, day);
    expect(targets).toHaveLength(3);
    targets.forEach((t, i) => {
      play(L, p, t, day);
      // a parent asks for two more lessons in the middle of the day: the pack that waited this morning does not slip in
      if (waits) {
        const more = L.planStudyTargets(p, day, createRng(1), 2, targets.slice(i + 1));
        expect(more.map(x => x.packId), `${day}, after lesson ${i + 1}`).not.toContain('en-b');
      }
    });
    out.push({ day, packs: targets.map(t => t.packId), waits });
  }
  return out;
}
const first = (days: Day[], id: string) => days.findIndex(d => d.packs.includes(id));
const last = (days: Day[], id: string) => days.map(d => d.packs.includes(id)).lastIndexOf(true);

describe('a month with an English pack after another', () => {
  it('waiting and finished: no lesson of it until the one before has every topic opened, then both share the turns', () => {
    const L = engine(REPASO, NEXT), p = learner(L), days = month(L, p);
    const from = first(days, 'en-b'), free = days.findIndex(d => !d.waits);
    expect(days[0]!.waits).toBe('en-a');
    expect(from).toBeGreaterThan(2);
    expect(from).toBeGreaterThanOrEqual(free);
    expect(from - free).toBeLessThanOrEqual(1); // it begins as soon as it may
    // English had a lesson every day, and maths and Spanish kept theirs
    for (const d of days.slice(0, from)) expect([...d.packs].sort()).toEqual(['en-a', 'esp', 'mate']);
    for (const id of ['mate', 'esp']) expect(days.filter(d => d.packs.includes(id)).length).toBeGreaterThanOrEqual(28);
    expect(opened(L, p, 'en-a')).toBe(6);
    expect(opened(L, p, 'en-b')).toBeGreaterThanOrEqual(4); // it shares the turns with the reviews of the first
    expect(last(days, 'en-a')).toBeGreaterThan(from); // the first one keeps its reviews
  });
  it('without `after` both start in the first days (what it changes)', () => {
    const L = engine(REPASO, { ...NEXT, after: undefined }), days = month(L, learner(L), 6);
    expect(first(days, 'en-b')).toBeLessThanOrEqual(1);
  });
  it('the one before turned off, out of the plan or not loaded: it goes on as usual', () => {
    const L = engine(REPASO, NEXT);
    expect(first(month(L, learner(L, { 'en-a': [] }), 3), 'en-b')).toBe(0);
    const out = learner(L); delete out.study.packs['en-a'];
    expect(first(month(L, out, 3), 'en-b')).toBe(0);
    const alone = engine(NEXT);
    expect(first(month(alone, learner(alone), 3), 'en-b')).toBe(0);
    // turned off in the middle of the month: from that day on
    const p = learner(L), days = month(L, p, 6, d => { if (d === 2) p.study.packs['en-a'] = []; });
    expect(first(days, 'en-b')).toBe(2);
  });
  it('only the chosen units of the one before count', () => {
    const L = engine(REPASO, NEXT);
    const half = first(month(L, learner(L, { 'en-a': ['u0'] })), 'en-b'), all = first(month(L, learner(L)), 'en-b');
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(all);
  });
  it('started by a parent: from that day; back to waiting: no new lesson of it', () => {
    const L = engine(REPASO, NEXT), p = learner(L);
    const days = month(L, p, 9, d => {
      if (d === 2) p.stats[startNowKey('en-b')] = 1;
      if (d === 5) delete p.stats[startNowKey('en-b')];
    });
    expect([2, 3].includes(first(days, 'en-b'))).toBe(true);
    expect(days.slice(5).filter(d => d.waits).every(d => !d.packs.includes('en-b'))).toBe(true);
    expect(days[5]!.waits).toBe('en-a');
  });
});

describe('packWaitsFor', () => {
  const chain = [small('w1', 'ingles', 2), small('w2', 'ingles', 2, { after: 'w1' }), small('w3', 'ingles', 2, { after: 'w2' }), small('w4', 'ingles', 2, { after: 'w3' })];
  const finish = (L: LearningEngine, p: Profile, id: string, day = START) => { for (const r of L.lib.skillRefs(id, 'all')) for (const k of L.lib.itemKeys(r)) L.recordAnswer(p.learning, k, true, true, day, 1); };
  it('three waits in a row open one by one', () => {
    const L = createLearning(chain), p = learner(L), waits = () => chain.map(k => L.packWaitsFor(p, k.id));
    expect(waits()).toEqual([null, 'w1', 'w2', 'w3']);
    expect(planOf(L, p, START).every(t => t.packId === 'w1')).toBe(true);
    finish(L, p, 'w1');
    expect(waits()).toEqual([null, null, 'w2', 'w3']);
    finish(L, p, 'w2'); finish(L, p, 'w3');
    expect(waits()).toEqual([null, null, null, null]);
  });
  it('finished today, the next one begins tomorrow: planning today again changes nothing', () => {
    const L = createLearning(chain), p = learner(L);
    play(L, p, { packId: 'w1', skills: L.lib.skillRefs('w1', 'all'), mode: 'learn', questions: 16 }, START);
    expect(L.packWaitsFor(p, 'w2')).toBeNull(); // what a parent sees now
    expect(planOf(L, p, START).map(t => t.packId)).not.toContain('w2');
    expect(planOf(L, p, addDays(START, 1)).map(t => t.packId)).toContain('w2');
  });
  it('the last topic opened in the middle of a lesson that is still open does not start the next pack today', () => {
    const L = createLearning(chain), p = learner(L);
    const t = { packId: 'w1', skills: L.lib.skillRefs('w1', 'all'), mode: 'learn' as const, questions: 16 };
    finish(L, p, 'w1'); // every answer is in, the lesson is not stored yet
    expect(L.packWaitsFor(p, 'w2')).toBeNull();
    expect(L.planStudyTargets(p, START, createRng(1), 3, [t]).map(x => x.packId)).not.toContain('w2');
  });
  it('a circle freezes nobody: the first of the list goes, the others follow', () => {
    const ring = [small('r1', 'ingles', 2, { after: 'r3' }), small('r2', 'ingles', 2, { after: 'r1' }), small('r3', 'ingles', 2, { after: 'r2' }), small('tail', 'ingles', 2, { after: 'r3' })];
    const L = createLearning(ring), p = learner(L);
    expect(ring.map(k => L.packWaitsFor(p, k.id))).toEqual([null, 'r1', 'r2', 'r3']);
    expect(planOf(L, p, START)[0]!.packId).toBe('r1');
    finish(L, p, 'r1');
    expect(L.packWaitsFor(p, 'r2')).toBeNull();
    const self = createLearning([small('me', 'ingles', 2, { after: 'me' })]);
    expect(self.packWaitsFor(learner(self), 'me')).toBeNull();
  });
  it('`unstarted` tells which one it would wait for; unknown packs wait for nobody', () => {
    const L = createLearning(chain), p = learner(L);
    p.stats[startNowKey('w2')] = 1;
    expect([L.packWaitsFor(p, 'w2'), L.packWaitsFor(p, 'w2', { unstarted: true })]).toEqual([null, 'w1']);
    expect(L.packWaitsFor(p, 'nope')).toBeNull();
    expect(L.packWaitsFor(p, 'constructor')).toBeNull();
  });
  it('the report says which pack each one waits for', () => {
    const L = createLearning(chain), p = learner(L);
    expect(L.parentReport(p, START).packs.map(k => k.waits)).toEqual([undefined, { packId: 'w1', title: 'Título w1' }, { packId: 'w2', title: 'Título w2' }, { packId: 'w3', title: 'Título w3' }]);
  });
});
