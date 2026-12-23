/**
 * Two exceptions to "an open lesson whose content is gone goes" (src/core/quests.ts):
 *  - the lesson on screen (`offerPacks({ inUse })`): it was already built on the device, so the
 *    child finishes it as a normal lesson; once its screen closes, the next offer (without it)
 *    removes it if it is still unfinished;
 *  - a pack the index still lists but that could not be loaded (`setPacks(packs, { missing })`):
 *    not gone, only late; its lessons wait and nothing new is dealt from it.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { createGame, createManualClock, type Game } from '../../src/core/game';
import type { ContentPack, ProfileId, ProfileStage, SaveFile, StudyQuest } from '../../src/core/types';
import { dayCompleteStatus, lessonPlayable, studyReward } from '../../src/core/quests';
import { correctAnswer, createLearning, createLibrary, type LearningEngine } from '../../src/core/learning';
import { createNullLearning } from '../../src/core/learning/null';
import { createRng, seedFrom } from '../../src/core/util/rng';
import { localMs, MemoryStorage, expectOk } from '../integration/helpers';
import { shippedPacks, starterPacks } from '../learning/fixtures';

const AV = { species: 'conejito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot' } as const;
const START = localMs(2026, 12, 21, 9, 0);

interface Rig { game: Game; learning: LearningEngine; clock: ReturnType<typeof createManualClock>; pid: ProfileId; pid2: ProfileId }

function rig(stage: ProfileStage = 'grande', sessionsPerDay = 2, packs: ContentPack[] = shippedPacks()): Rig {
  const learning = createLearning(packs);
  const clock = createManualClock(START);
  const game = createGame({ storage: new MemoryStorage(), data: CATALOGS, clock, seed: 5, scheduler: null, strict: true, learning });
  const pid = expectOk(game.actions.createProfile({ name: 'Mar', avatar: AV, stage }), 'createProfile');
  const pid2 = expectOk(game.actions.createProfile({ name: 'Rio', avatar: AV, stage }), 'createProfile');
  expectOk(game.actions.offerPacks(), 'offerPacks');
  // (the lessons of the plan alone: the "Refuerzo" has its own file, boost.test.ts)
  expectOk(game.actions.setStudyPlan(pid, { sessionsPerDay, boost: 'none' }), 'setStudyPlan');
  expectOk(game.actions.setStudyPlan(pid2, { sessionsPerDay, boost: 'none' }), 'setStudyPlan');
  expect(game.store.get().activeProfile).toBe(pid);
  return { game, learning, clock, pid, pid2 };
}

const studyOf = (s: SaveFile, pid: ProfileId): StudyQuest[] =>
  s.profiles[pid]!.day.quests.filter((q): q is StudyQuest => q.kind === 'study' && q.day === s.profiles[pid]!.day.day);
const all = (r: Rig, pid = r.pid) => studyOf(r.game.store.get(), pid).slice().sort((a, b) => a.order - b.order);
const open = (r: Rig, pid = r.pid) => all(r, pid).filter(q => q.status === 'open');
const without = (...ids: string[]): ContentPack[] => shippedPacks().filter(p => !ids.includes(p.id));
const me = (r: Rig) => r.game.store.get().profiles[r.pid]!;

/** Play a lesson to its end with right answers; the plan is built BEFORE the content changes when `plan` is given. */
function playAndFinish(r: Rig, q: StudyQuest, planIn?: ReturnType<LearningEngine['buildSession']>) {
  const plan = planIn ?? r.learning.buildSession(me(r), q, r.game.env().day, createRng(seedFrom('lesson', q.id)));
  const run = r.learning.startRun(plan, { now: r.clock.now() });
  for (let guard = 0; guard < 500; guard++) {
    const step = run.current();
    if (step.kind === 'done') break;
    r.clock.advance(3000);
    if (step.kind === 'teach') { run.next(r.clock.now()); continue; }
    const o = run.answer(correctAnswer(step.item.question), r.clock.now());
    if (o.record) expectOk(r.game.actions.recordStudyAnswer(o.record.key, o.record.ok, o.record.firstTry), 'recordStudyAnswer');
    run.next(r.clock.now());
  }
  const result = r.learning.summarize(plan, run.answers(), run.startedAt, r.clock.now());
  return { result, out: expectOk(r.game.actions.finishStudy(q.id, result), 'finishStudy') };
}

describe('the lesson on screen (offerPacks({ inUse }))', () => {
  it('its pack leaves: the lesson stays; finished, it pays the full lesson reward and counts for the day', () => {
    const r = rig('grande', 1);
    const [a] = open(r);
    expect(a).toBeDefined();
    // the child opened it: the run is built from the content as it was
    const plan = r.learning.buildSession(me(r), a!, r.game.env().day, createRng(seedFrom('lesson', a!.id)));
    expect(plan.items.length + plan.teach.length).toBeGreaterThan(0);
    r.learning.setPacks(without(a!.packId));
    expect(lessonPlayable(r.learning, a!)).toBe(false);
    const before = all(r);
    expectOk(r.game.actions.offerPacks({ inUse: [a!.id] }), 'offerPacks');
    expect(all(r)).toEqual(before); // nothing changed for the child in the lesson
    const w0 = { ...me(r).wallet };
    const streak0 = me(r).streak.current;
    const { result, out } = playAndFinish(r, a!, plan);
    expect(out.extra).toBe(false);
    const want = studyReward(result);
    expect(out.reward).toEqual(want);
    expect(me(r).wallet.pearls - w0.pearls).toBeGreaterThanOrEqual(want.pearls!);
    expect(me(r).wallet.stars - w0.stars).toBeGreaterThanOrEqual(want.stars!);
    expect(me(r).day.extraSessions).toBe(0);
    const done = all(r).find(q => q.id === a!.id)!;
    expect(done.status).toBe('done');
    expect(me(r).streak.current).toBe(streak0 + 1);
    const day = r.game.env().day;
    expect(me(r).history[day]!.studyTotal).toBe(1);
    expect(me(r).history[day]!.studyDone).toBe(1);
    // the screen closed: an offer without inUse takes nothing back
    const after = all(r);
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    expect(all(r)).toEqual(after);
  });

  it('without inUse the same lesson goes (the contrast)', () => {
    const r = rig('grande', 1);
    const [a] = open(r);
    r.learning.setPacks(without(a!.packId));
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    expect(all(r).some(q => q.id === a!.id)).toBe(false);
  });

  it('peque, 2 lessons, the one on screen leaves with its pack: Día completo once both are finished', () => {
    const r = rig('peque', 2);
    const [a, b] = open(r);
    expect(a!.packId).not.toBe(b!.packId);
    const plan = r.learning.buildSession(me(r), a!, r.game.env().day, createRng(seedFrom('lesson', a!.id)));
    r.learning.setPacks(without(a!.packId));
    expectOk(r.game.actions.offerPacks({ inUse: [a!.id] }), 'offerPacks');
    expect(open(r).map(q => q.id)).toEqual([a!.id, b!.id]);
    const ctx = { day: r.game.env().day } as never;
    expect(playAndFinish(r, a!, plan).out.extra).toBe(false);
    expect(dayCompleteStatus(r.game.store.get(), ctx, r.pid).ready).toBe(false);
    playAndFinish(r, b!);
    expect(dayCompleteStatus(r.game.store.get(), ctx, r.pid).ready).toBe(true);
    expect(me(r).history[r.game.env().day]!.studyDone).toBe(2);
  });

  it('another gone lesson is still replaced while the one on screen stays', () => {
    const r = rig('grande', 3);
    const [a, b, c] = open(r);
    expect(new Set([a!.packId, b!.packId, c!.packId]).size).toBe(3);
    r.learning.setPacks(without(a!.packId, b!.packId));
    expectOk(r.game.actions.offerPacks({ inUse: [a!.id] }), 'offerPacks');
    const now = open(r);
    expect(now.some(q => q.id === a!.id)).toBe(true);
    expect(now.some(q => q.id === b!.id)).toBe(false);
    expect(now.some(q => q.id === c!.id)).toBe(true);
    for (const q of now.filter(x => x.id !== a!.id)) expect(lessonPlayable(r.learning, q)).toBe(true);
  });

  it('leaving it unfinished: the next offer without inUse removes it (replaced or gone)', () => {
    const r = rig('grande', 2);
    const [a, b] = open(r);
    r.learning.setPacks(without(a!.packId));
    expectOk(r.game.actions.offerPacks({ inUse: [a!.id] }), 'offerPacks');
    expect(open(r).some(q => q.id === a!.id)).toBe(true);
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    const now = open(r);
    expect(now.some(q => q.id === a!.id)).toBe(false);
    expect(now.some(q => q.id === b!.id)).toBe(true);
    for (const q of now) expect(lessonPlayable(r.learning, q)).toBe(true);
    // and again: nothing more changes
    const s = r.game.store.get();
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    expect(r.game.store.get()).toBe(s);
  });

  it('leaving a normal lesson (content still there): the extra offer changes nothing, the very same save', () => {
    const r = rig('grande', 2);
    const [a] = open(r);
    expectOk(r.game.actions.offerPacks({ inUse: [a!.id] }), 'offerPacks');
    const s = r.game.store.get();
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    expect(r.game.store.get()).toBe(s);
  });

  it('the lesson on screen does not make the offer re-plan the day (it is not "stuck")', () => {
    const two = starterPacks(); // two packs for a 'peque'
    const r = rig('peque', 2, two);
    const [a, b] = open(r);
    expect(a!.packId).not.toBe(b!.packId);
    // b's pack leaves and nothing can take its place: the day is one lesson short
    r.learning.setPacks(two.filter(p => p.id !== b!.packId));
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    expect(open(r).map(q => q.id)).toEqual([a!.id]);
    // b's pack is back while a's leaves, and the child is inside a: nothing is re-planned now
    r.learning.setPacks(two.filter(p => p.id !== a!.packId));
    const s = r.game.store.get().profiles[r.pid];
    expectOk(r.game.actions.offerPacks({ inUse: [a!.id] }), 'offerPacks');
    expect(r.game.store.get().profiles[r.pid]).toBe(s);
  });

  it('does not protect a lesson the plan no longer has', () => {
    const r = rig('grande', 3);
    const [a, b] = open(r);
    // the plan turned a's pack off without a re-plan yet (as a plan that arrives from another device)
    const next = structuredClone(r.game.store.get()) as SaveFile;
    next.profiles[r.pid]!.study.packs[a!.packId] = [];
    r.game.store.replace(next);
    expect(open(r).some(q => q.id === a!.id)).toBe(true);
    // b's pack leaves too, so the offer re-plans
    r.learning.setPacks(without(a!.packId, b!.packId));
    expectOk(r.game.actions.offerPacks({ inUse: [a!.id] }), 'offerPacks');
    expect(open(r).some(q => q.id === a!.id)).toBe(false);
  });

  it('an inUse id that is no lesson of today changes nothing', () => {
    const r1 = rig('grande', 2), r2 = rig('grande', 2);
    const gone = open(r1)[0]!.packId;
    // with every pack there: the very same save
    const s = r1.game.store.get();
    expectOk(r1.game.actions.offerPacks({ inUse: ['2020-01-01:study:9', 'nope'] }), 'offerPacks');
    expect(r1.game.store.get()).toBe(s);
    // with a pack gone: the same result as no inUse at all
    r1.learning.setPacks(without(gone)); r2.learning.setPacks(without(gone));
    expectOk(r1.game.actions.offerPacks({ inUse: ['nope', 7 as never] }), 'offerPacks');
    expectOk(r2.game.actions.offerPacks(), 'offerPacks');
    expect(all(r1)).toEqual(all(r2));
  });

  it('belongs to the active player only (quest ids repeat between players)', () => {
    const r = rig('grande', 2);
    const theirs = open(r, r.pid2)[0]!;
    expect(open(r, r.pid).some(q => q.id === theirs.id)).toBe(true); // same id, the active player's lesson
    r.learning.setPacks(without(theirs.packId));
    expectOk(r.game.actions.offerPacks({ inUse: [theirs.id] }), 'offerPacks');
    expect(open(r, r.pid2).some(q => q.id === theirs.id && q.packId === theirs.packId)).toBe(false);
  });
});

describe('a pack the index lists but that could not be loaded (setPacks(packs, { missing }))', () => {
  it('its open lesson waits, nothing is replaced, and it plays when the pack is back', () => {
    const r = rig('grande', 2);
    const [a] = open(r);
    const snap = all(r);
    r.learning.setPacks(without(a!.packId), { missing: [a!.packId] });
    expect(r.learning.lib.missing(a!.packId)).toBe(true);
    expect(lessonPlayable(r.learning, a!)).toBe(true);
    const s = r.game.store.get();
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    expect(r.game.store.get()).toBe(s);
    r.learning.setPacks(shippedPacks());
    expect(r.learning.lib.missing(a!.packId)).toBe(false);
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    expect(all(r)).toEqual(snap);
    expect(playAndFinish(r, a!).out.extra).toBe(false);
  });

  it('the planner never deals a new lesson from it (a parent asks for more lessons meanwhile)', () => {
    const r = rig('grande', 1);
    const [a] = open(r);
    r.learning.setPacks(without(a!.packId), { missing: [a!.packId] });
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 3 }), 'setStudyPlan');
    const now = open(r);
    expect(now.length).toBeGreaterThan(1);
    expect(now.filter(q => q.packId === a!.packId).map(q => q.id)).toEqual([a!.id]);
    // a player whose only plan is that pack gets nothing new from it
    const next = structuredClone(r.game.store.get()) as SaveFile;
    const p2 = next.profiles[r.pid2]!;
    // only that pack on (every other one known and turned off, so none is offered again)
    p2.study.packs = Object.fromEntries(shippedPacks().map(x => [x.id, x.id === a!.packId ? 'all' : []]));
    p2.day.quests = p2.day.quests.filter(q => q.kind !== 'study');
    r.game.store.replace(next);
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    expect(open(r, r.pid2)).toEqual([]);
  });

  it('it does not hide a pack that is really gone', () => {
    const r = rig('grande', 3);
    const [a, b] = open(r);
    r.learning.setPacks(without(a!.packId, b!.packId), { missing: [a!.packId] });
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    const now = open(r);
    expect(now.some(q => q.id === a!.id)).toBe(true);
    expect(now.some(q => q.id === b!.id)).toBe(false);
  });

  it('old callers and the null engine: no missing packs', () => {
    const r = rig();
    r.learning.setPacks(without('x'));
    expect(r.learning.lib.missing(shippedPacks()[0]!.id)).toBe(false);
    const nul = createNullLearning();
    nul.setPacks([], { missing: ['a'] });
    expect(nul.lib.missing?.('a')).toBe(false);
    // a loaded pack is never "missing"; junk ids are dropped
    const p = shippedPacks()[0]!;
    const lib = createLibrary([p], { missing: [p.id, 'late', 3, null] });
    expect(lib.missing(p.id)).toBe(false);
    expect(lib.missing('late')).toBe(true);
    expect(lib.missing('3')).toBe(false);
    expect(createLibrary([p]).missing('late')).toBe(false);
  });
});
