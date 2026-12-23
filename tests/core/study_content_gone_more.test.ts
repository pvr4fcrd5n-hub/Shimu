/**
 * More on "an open lesson whose content is gone goes" (src/core/quests.ts): lessonPlayable on odd
 * save shapes, the null engine, a skill of another pack, packs listed but not loaded, and a fuzz
 * property over offerPacks.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { createGame, createManualClock, type Game } from '../../src/core/game';
import type { ContentPack, ProfileId, ProfileStage, SaveFile, StudyQuest } from '../../src/core/types';
import { lessonPlayable } from '../../src/core/quests';
import { createLearning, type LearningEngine } from '../../src/core/learning';
import { createNullLearning } from '../../src/core/learning/null';
import { createRng, seedFrom } from '../../src/core/util/rng';
import { localMs, MemoryStorage, expectOk } from '../integration/helpers';
import { shippedPacks, starterPacks } from '../learning/fixtures';

const AV = { species: 'conejito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot' } as const;
const START = localMs(2026, 12, 21, 9, 0);

interface Rig { game: Game; learning: LearningEngine; pid: ProfileId; pid2: ProfileId }

function rig(stage: ProfileStage, sessionsPerDay: number): Rig {
  const learning = createLearning(shippedPacks());
  const clock = createManualClock(START);
  const game = createGame({ storage: new MemoryStorage(), data: CATALOGS, clock, seed: 7, scheduler: null, strict: true, learning });
  const pid = expectOk(game.actions.createProfile({ name: 'Mar', avatar: AV, stage }), 'createProfile');
  const pid2 = expectOk(game.actions.createProfile({ name: 'Sol', avatar: AV, stage: stage === 'grande' ? 'peque' : 'grande' }), 'createProfile');
  expectOk(game.actions.offerPacks(), 'offerPacks');
  // (the lessons of the plan alone: the "Refuerzo" has its own file, boost.test.ts)
  expectOk(game.actions.setStudyPlan(pid, { sessionsPerDay, boost: 'none' }), 'setStudyPlan');
  expectOk(game.actions.setStudyPlan(pid2, { boost: 'none' }), 'setStudyPlan');
  return { game, learning, pid, pid2 };
}

const studyOf = (s: SaveFile, pid: ProfileId): StudyQuest[] =>
  s.profiles[pid]!.day.quests.filter((q): q is StudyQuest => q.kind === 'study' && q.day === s.profiles[pid]!.day.day);

describe('lessonPlayable on every shape a save can hold', () => {
  const learning = createLearning(shippedPacks());
  const pack = shippedPacks()[0]!;
  const other = shippedPacks()[1]!;
  const ref = learning.lib.skillRefs(pack.id)[0]!;
  const otherRef = learning.lib.skillRefs(other.id)[0]!;

  it('skills that are not an array, or hold non-strings, are not playable and never throw', () => {
    for (const skills of [undefined, null, 'x', 3, {}, [null], [3], [{}]] as unknown[]) {
      expect(lessonPlayable(learning, { packId: pack.id, skills: skills as string[] })).toBe(false);
    }
  });
  it('a pack id that names an Object.prototype member is not a pack', () => {
    for (const id of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      expect(lessonPlayable(learning, { packId: id, skills: [ref] })).toBe(false);
    }
  });
  it('the null engine (empty library) says nothing', () => {
    expect(lessonPlayable(createNullLearning(), { packId: pack.id, skills: [ref] })).toBe(true);
  });
  it('a library whose only pack is invalid counts as empty', () => {
    const bad = { ...pack, units: [] } as ContentPack;
    const l = createLearning([bad]);
    expect(l.lib.packs()).toEqual([]);
    expect(lessonPlayable(l, { packId: pack.id, skills: [ref] })).toBe(true);
  });
  // buildSession only takes the skills of the lesson's own pack: a skill that exists only in ANOTHER
  // pack gives an empty plan ("Esta lección todavía no tiene preguntas"), so it does not count
  it('a skill of another pack does not make the lesson playable (its session would be empty)', () => {
    const q = { packId: pack.id, skills: [otherRef], mode: 'review' as const, questions: 6 };
    expect(lessonPlayable(learning, q)).toBe(false);
    expect(lessonPlayable(learning, { ...q, skills: [otherRef, ref] })).toBe(true);
    const profile = { learning: { items: {}, sessions: [] } } as never;
    const plan = learning.buildSession(profile, q, '2026-12-21', createRng(1));
    expect(plan.items.length + plan.teach.length).toBe(0);
  });
});

/** The packs, with some packs and some units taken out (never all units of a pack). */
function cut(seed: number): ContentPack[] {
  const rng = createRng(seed);
  const out: ContentPack[] = [];
  for (const p of shippedPacks()) {
    const r = rng.int(0, 9);
    if (r < 3) continue; // pack gone
    if (r < 6 && p.units.length > 1) {
      const units = p.units.filter(() => rng.int(0, 1) === 1);
      out.push({ ...p, units: units.length ? units : [p.units[0]!] });
      continue;
    }
    out.push(p);
  }
  return out;
}

describe('fuzz: offerPacks after the library changes', () => {
  it('every open lesson is playable or waits for a listed pack, counts stay right, ids are fresh, a second offer changes nothing', () => {
    let replaced = 0, emptied = 0, waited = 0;
    for (let seed = 1; seed <= 120; seed++) {
      const stage: ProfileStage = seed % 2 ? 'grande' : 'peque';
      const r = rig(stage, 1 + (seed % 3));
      // finish (pass) some of today's lessons first, like a parent might
      const before = studyOf(r.game.store.get(), r.pid);
      if (seed % 4 === 0 && before[0]) expectOk(r.game.actions.passQuest(before[0].id), 'passQuest');
      const beforeOpen = studyOf(r.game.store.get(), r.pid).filter(q => q.status === 'open');
      const beforeIds = new Set(beforeOpen.map(q => q.id));
      // every fifth seed: the packs cut out are still listed by the index, only not loaded this time
      // (and three times every pack of the player's age is gone: a day left without any lesson)
      const partial = () => seed % 40 === 7 ? shippedPacks().filter(p => p.audience !== stage) : cut(seed * 31);
      const cutPacks = partial();
      const missing = seed % 5 === 0 ? shippedPacks().map(p => p.id).filter(id => !cutPacks.some(p => p.id === id)) : [];
      r.learning.setPacks(cutPacks, { missing });
      expectOk(r.game.actions.offerPacks(), 'offerPacks');
      const s = r.game.store.get();
      for (const pid of [r.pid, r.pid2]) {
        const study = studyOf(s, pid);
        const p = s.profiles[pid]!;
        const total = Math.min(s.family.options.maxStudyQuestsPerDay, p.study.sessionsPerDay);
        expect(study.length).toBeLessThanOrEqual(Math.max(total, study.filter(q => q.status !== 'open').length));
        expect(new Set(study.map(q => q.id)).size).toBe(study.length);
        if (r.learning.lib.packs().length) {
          for (const q of study.filter(x => x.status === 'open')) expect(lessonPlayable(r.learning, q), `${seed} ${q.id}`).toBe(true);
        }
        // every open lesson really builds (an empty library: nothing can, nothing is touched)
        if (r.learning.lib.packs().length) for (const q of study.filter(x => x.status === 'open' && !missing.includes(x.packId))) {
          const plan = r.learning.buildSession(p, q, p.day.day, createRng(seedFrom('lesson', q.id)));
          expect(plan.items.length + plan.teach.length, `${seed} ${q.id}`).toBeGreaterThan(0);
        }
      }
      const after = studyOf(s, r.pid);
      const removedIds = [...beforeIds].filter(id => !after.some(q => q.id === id && q.status === 'open'));
      const added = after.filter(q => !beforeIds.has(q.id) && q.status === 'open');
      // a pack listed but not loaded: its open lessons wait, and no new lesson is dealt from it
      waited += beforeOpen.filter(x => missing.includes(x.packId)).length;
      for (const q of beforeOpen.filter(x => missing.includes(x.packId))) expect(after.some(x => x.id === q.id && x.status === 'open'), `${seed} ${q.id}`).toBe(true);
      for (const q of added) expect(missing, `${seed} ${q.id}`).not.toContain(q.packId);
      if (removedIds.length) replaced++;
      for (const q of added) expect(removedIds).not.toContain(q.id);
      // no quest of the new day takes the id of one removed in this call (a reused id would be "kept" above)
      for (const q of after.filter(x => x.status === 'open')) expect(removedIds, `${seed} ${q.id}`).not.toContain(q.id);
      const snap = JSON.stringify(s.profiles);
      expectOk(r.game.actions.offerPacks(), 'offerPacks');
      expect(JSON.stringify(r.game.store.get().profiles), `seed ${seed}`).toBe(snap);
      // and the same partial library offered again after a re-set (a new library object) too
      r.learning.setPacks(partial(), { missing });
      expectOk(r.game.actions.offerPacks(), 'offerPacks');
      expect(JSON.stringify(r.game.store.get().profiles), `seed ${seed} again`).toBe(snap);
      // the full library comes back: nothing changes (no flapping) for a player who still has a
      // study quest; one left with none gets new ones (the "no study today" rule)
      const emptyDay = [r.pid, r.pid2].some(pid => studyOf(r.game.store.get(), pid).length === 0);
      if (emptyDay) emptied++;
      r.learning.setPacks(shippedPacks());
      expectOk(r.game.actions.offerPacks(), 'offerPacks');
      if (!emptyDay) expect(JSON.stringify(r.game.store.get().profiles), `seed ${seed} back`).toBe(snap);
    }
    expect(replaced).toBeGreaterThan(20);
    expect(emptied).toBeGreaterThanOrEqual(3);
    expect(waited).toBeGreaterThan(3);
  }, 60_000); // (it loads and checks every pack hundreds of times)

  it('determinism: two rigs with the same cut end with the same lessons', () => {
    for (const seed of [3, 8, 13]) {
      const a = rig('grande', 2), b = rig('grande', 2);
      a.learning.setPacks(cut(seed)); b.learning.setPacks(cut(seed));
      expectOk(a.game.actions.offerPacks(), 'offerPacks'); expectOk(b.game.actions.offerPacks(), 'offerPacks');
      const strip = (r: Rig) => studyOf(r.game.store.get(), r.pid).map(q => ({ ...q, npc: q.npc }));
      expect(strip(a)).toEqual(strip(b));
    }
  });
});

describe('replacement ids and the cap on lessons', () => {
  const without = (id: string): ContentPack[] => shippedPacks().filter(p => p.id !== id);

  it('the replacement of a removed lesson gets a new id (never the removed one)', () => {
    const r = rig('grande', 2);
    const before = studyOf(r.game.store.get(), r.pid).sort((a, b) => a.order - b.order);
    expect(before).toHaveLength(2);
    r.learning.setPacks(without(before[0]!.packId));
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    const after = studyOf(r.game.store.get(), r.pid);
    expect(after).toHaveLength(2);
    expect(after.map(q => q.id)).not.toContain(before[0]!.id);
    expect(after.map(q => q.id)).toContain(before[1]!.id);
  });

  it('more open lessons than the cap (the family lowered it): a gone one does not cost a playable one its place', () => {
    const r = rig('grande', 3);
    const before = studyOf(r.game.store.get(), r.pid).sort((a, b) => a.order - b.order);
    expect(before).toHaveLength(3);
    expect(new Set(before.map(q => q.packId)).size).toBe(3);
    expectOk(r.game.actions.setOptions({ maxStudyQuestsPerDay: 2 }), 'setOptions');
    expect(studyOf(r.game.store.get(), r.pid)).toHaveLength(3); // setOptions does not re-plan
    r.learning.setPacks(without(before[0]!.packId));
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    const after = studyOf(r.game.store.get(), r.pid).sort((a, b) => a.order - b.order);
    expect(after.map(q => q.id)).toEqual([before[1]!.id, before[2]!.id]);
  });
});

describe('Día completo when the lessons of the day drop', () => {
  it('peque, 1 of 2 lessons finished, the other pack leaves: nothing replaces it and Día completo is ready', async () => {
    const { correctAnswer } = await import('../../src/core/learning');
    const { dayCompleteStatus } = await import('../../src/core/quests');
    const learning = createLearning(starterPacks()); // two packs for a 'peque'
    const clock = createManualClock(START);
    const game = createGame({ storage: new MemoryStorage(), data: CATALOGS, clock, seed: 5, scheduler: null, strict: true, learning });
    const pid = expectOk(game.actions.createProfile({ name: 'Luna', avatar: AV, stage: 'peque' }), 'createProfile');
    expectOk(game.actions.offerPacks(), 'offerPacks');
    expectOk(game.actions.setStudyPlan(pid, { sessionsPerDay: 2, boost: 'none' }), 'setStudyPlan');
    const [a, b] = studyOf(game.store.get(), pid).sort((x, y) => x.order - y.order);
    expect(a!.packId).not.toBe(b!.packId);
    // finish lesson a for real
    const plan = learning.buildSession(game.store.get().profiles[pid]!, a!, game.env().day, createRng(seedFrom('lesson', a!.id)));
    const run = learning.startRun(plan, { now: clock.now() });
    for (let g = 0; g < 500; g++) {
      const step = run.current();
      if (step.kind === 'done') break;
      clock.advance(3000);
      if (step.kind === 'teach') { run.next(clock.now()); continue; }
      run.answer(correctAnswer(step.item.question), clock.now());
      run.next(clock.now());
    }
    expectOk(game.actions.finishStudy(a!.id, learning.summarize(plan, run.answers(), run.startedAt, clock.now())), 'finishStudy');
    const ctx = { day: game.env().day } as never;
    expect(dayCompleteStatus(game.store.get(), ctx, pid).ready).toBe(false);
    learning.setPacks(starterPacks().filter(p => p.id !== b!.packId));
    expectOk(game.actions.offerPacks(), 'offerPacks');
    const now = studyOf(game.store.get(), pid);
    expect(now.map(q => q.id)).toEqual([a!.id]); // the day is now 1 lesson: the plan had none to give in its place
    expect(dayCompleteStatus(game.store.get(), ctx, pid).ready).toBe(true);
    expect(game.store.get().profiles[pid]!.history[game.env().day]!.studyTotal).toBe(1);
  });
});
