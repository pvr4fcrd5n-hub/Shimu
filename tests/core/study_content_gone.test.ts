/**
 * Content that changes under an open lesson: a pack taken out of the library, or rebuilt without the
 * lesson's unit, leaves a lesson nobody could ever finish. The next time the content is offered
 * (every content load does it) that lesson is replaced. Finished lessons, lessons that can still be
 * played and an empty library (the content could not be loaded) are left alone.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { createGame, createManualClock, type Game } from '../../src/core/game';
import type { ContentPack, ProfileId, ProfileStage, SaveFile, StudyQuest } from '../../src/core/types';
import { lessonPlayable } from '../../src/core/quests';
import { correctAnswer, createLearning, type LearningEngine } from '../../src/core/learning';
import { createRng, seedFrom } from '../../src/core/util/rng';
import { localMs, MemoryStorage, expectOk } from '../integration/helpers';
import { shippedPacks } from '../learning/fixtures';

const AV = { species: 'conejito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot' } as const;
const START = localMs(2026, 12, 21, 9, 0);
const DAY_MS = 24 * 60 * 60 * 1000;

interface Rig { game: Game; learning: LearningEngine; clock: ReturnType<typeof createManualClock>; pid: ProfileId }

function rig(stage: ProfileStage = 'grande', sessionsPerDay = 2): Rig {
  const learning = createLearning(shippedPacks());
  const clock = createManualClock(START);
  const game = createGame({ storage: new MemoryStorage(), data: CATALOGS, clock, seed: 5, scheduler: null, strict: true, learning });
  const pid = expectOk(game.actions.createProfile({ name: 'Mar', avatar: AV, stage }), 'createProfile');
  expectOk(game.actions.offerPacks(), 'offerPacks');
  expectOk(game.actions.setStudyPlan(pid, { sessionsPerDay }), 'setStudyPlan');
  return { game, learning, clock, pid };
}

const studyOf = (s: SaveFile, pid: ProfileId): StudyQuest[] =>
  s.profiles[pid]!.day.quests.filter((q): q is StudyQuest => q.kind === 'study' && q.day === s.profiles[pid]!.day.day);
const all = (r: Rig) => studyOf(r.game.store.get(), r.pid).slice().sort((a, b) => a.order - b.order);
const open = (r: Rig) => all(r).filter(q => q.status === 'open');
const brief = (q: StudyQuest) => ({ id: q.id, packId: q.packId, skills: q.skills, mode: q.mode, title: q.title });
const without = (id: string): ContentPack[] => shippedPacks().filter(p => p.id !== id);
/** The pack with one unit taken out (the pack is still there, the lesson's skills are not). */
const withoutUnit = (packId: string, unit: string): ContentPack[] =>
  shippedPacks().map(p => (p.id === packId ? { ...p, units: p.units.filter(u => u.id !== unit) } : p));

function finish(r: Rig, q: StudyQuest): void {
  const save = r.game.store.get();
  const plan = r.learning.buildSession(save.profiles[r.pid]!, q, r.game.env().day, createRng(seedFrom('lesson', q.id)));
  const run = r.learning.startRun(plan, { now: r.clock.now() });
  for (let guard = 0; guard < 500; guard++) {
    const step = run.current();
    if (step.kind === 'done') break;
    r.clock.advance(3000);
    if (step.kind === 'teach') {
      run.next(r.clock.now());
      if (step.lastOfSkill && step.skill) expectOk(r.game.actions.markTaught(step.skill), 'markTaught');
      continue;
    }
    const o = run.answer(correctAnswer(step.item.question), r.clock.now());
    if (o.record) expectOk(r.game.actions.recordStudyAnswer(o.record.key, o.record.ok, o.record.firstTry), 'recordStudyAnswer');
    run.next(r.clock.now());
  }
  expectOk(r.game.actions.finishStudy(q.id, r.learning.summarize(plan, run.answers(), run.startedAt, r.clock.now())), 'finishStudy');
}

describe('a lesson whose content is gone', () => {
  it('a pack taken out of the library: its open lesson goes, another takes its place, the rest stays', () => {
    const r = rig();
    const before = open(r);
    expect(before).toHaveLength(2);
    const gone = before[0]!.packId;
    const others = before.filter(q => q.packId !== gone);
    expect(others.length).toBeGreaterThan(0);
    r.learning.setPacks(without(gone));
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    const after = open(r);
    expect(after.some(q => q.packId === gone)).toBe(false);
    expect(after).toHaveLength(2);
    for (const q of others) expect(after.map(brief)).toContainEqual(brief(q));
    for (const q of after) expect(lessonPlayable(r.learning, q)).toBe(true);
    // every lesson left can really be built
    const p = r.game.store.get().profiles[r.pid]!;
    for (const q of after) {
      const plan = r.learning.buildSession(p, q, r.game.env().day, createRng(seedFrom('lesson', q.id)));
      expect(plan.items.length + plan.teach.length).toBeGreaterThan(0);
    }
    const skills = after.flatMap(q => q.skills);
    expect(new Set(skills).size).toBe(skills.length);
  });

  it('a pack rebuilt without the unit of an open lesson: that lesson goes, the others stay', () => {
    const r = rig();
    const before = open(r);
    const q = before[0]!;
    const unit = q.skills[0]!.split('/')[1]!;
    expect(q.skills.every(ref => ref.split('/')[1] === unit)).toBe(true);
    r.learning.setPacks(withoutUnit(q.packId, unit));
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    const after = open(r);
    expect(after.some(x => x.skills.some(ref => q.skills.includes(ref)))).toBe(false);
    expect(after).toHaveLength(2);
    for (const x of before.slice(1)) expect(after.map(brief)).toContainEqual(brief(x));
    for (const x of after) expect(lessonPlayable(r.learning, x)).toBe(true);
  });

  it('an empty library changes nothing: the content could not be loaded', () => {
    const r = rig();
    const snap = JSON.stringify(all(r));
    r.learning.setPacks([]);
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    expect(JSON.stringify(all(r))).toBe(snap);
    // a parent who opens the study page meanwhile does not lose them either
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 2 }), 'setStudyPlan');
    expect(JSON.stringify(all(r))).toBe(snap);
    // the content is back: still the same lessons
    r.learning.setPacks(shippedPacks());
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    expect(JSON.stringify(all(r))).toBe(snap);
  });

  it('a finished lesson of a pack that is gone stays finished and counts for the day', () => {
    const r = rig();
    const [a, b] = open(r);
    finish(r, a!);
    const done = all(r).find(q => q.id === a!.id)!;
    expect(done.status).not.toBe('open');
    r.learning.setPacks(without(a!.packId));
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    const now = all(r);
    expect(now).toHaveLength(2);
    expect(now.find(q => q.id === a!.id)).toEqual(done);
    expect(now.filter(q => q.status === 'open').map(brief)).toEqual([brief(b!)]);
  });

  it('offering the content again changes nothing the second time', () => {
    const r = rig('grande', 3);
    const gone = open(r)[0]!.packId;
    r.learning.setPacks(without(gone));
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    const snap = JSON.stringify(all(r));
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    expect(JSON.stringify(all(r))).toBe(snap);
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 3 }), 'setStudyPlan');
    expect(JSON.stringify(all(r))).toBe(snap);
  });

  it("a parent's plan change replaces it too, before the content is offered again", () => {
    const r = rig();
    const before = open(r);
    const gone = before[0]!.packId;
    r.learning.setPacks(without(gone));
    expectOk(r.game.actions.setStudyPlan(r.pid, { questionsPerSession: 6 }), 'setStudyPlan');
    const after = open(r);
    expect(after.some(q => q.packId === gone)).toBe(false);
    for (const q of after) expect(lessonPlayable(r.learning, q)).toBe(true);
  });

  it('with every pack of the plan gone and other content there, the day has no open lesson left', () => {
    const r = rig();
    const mine = new Set(open(r).map(q => q.packId));
    const plan = Object.keys(r.game.store.get().profiles[r.pid]!.study.packs);
    // only packs this player was never offered remain (they fit another play style)
    const rest = shippedPacks().filter(p => !plan.includes(p.id));
    expect(rest.length).toBeGreaterThan(0);
    r.learning.setPacks(rest.map(p => ({ ...p, default: false })));
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    expect(open(r).filter(q => mine.has(q.packId))).toEqual([]);
    expect(open(r)).toEqual([]);
  });

  it('the pack comes back the next day: it is in the plan again and what was learned is kept', () => {
    const r = rig();
    const [a] = open(r);
    finish(r, a!);
    const learned = JSON.stringify(r.game.store.get().profiles[r.pid]!.learning.items);
    expect(learned.length).toBeGreaterThan(2);
    r.learning.setPacks(without(a!.packId));
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    expect(JSON.stringify(r.game.store.get().profiles[r.pid]!.learning.items)).toBe(learned);
    expect(r.game.store.get().profiles[r.pid]!.study.packs[a!.packId]).toBe('all');
    r.learning.setPacks(shippedPacks());
    r.clock.advance(DAY_MS);
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    const next = open(r);
    expect(next.length).toBeGreaterThan(0);
    for (const q of next) expect(lessonPlayable(r.learning, q)).toBe(true);
  });
});

describe('lessonPlayable', () => {
  const learning = createLearning(shippedPacks());
  const pack = shippedPacks()[0]!;
  const refs = learning.lib.skillRefs(pack.id);

  it('a lesson of a known pack and skill can be played', () => {
    expect(lessonPlayable(learning, { packId: pack.id, skills: [refs[0]!] })).toBe(true);
  });
  it('an unknown pack, or a pack without any of the skills, cannot', () => {
    expect(lessonPlayable(learning, { packId: 'no-such-pack', skills: [refs[0]!] })).toBe(false);
    expect(lessonPlayable(learning, { packId: pack.id, skills: [`${pack.id}/nope/nope`] })).toBe(false);
    expect(lessonPlayable(learning, { packId: pack.id, skills: [] })).toBe(false);
  });
  it('a lesson of several skills stays while one of them is still there', () => {
    expect(lessonPlayable(learning, { packId: pack.id, skills: [`${pack.id}/nope/nope`, refs[0]!] })).toBe(true);
  });
  it('an empty library says nothing: every lesson waits for the content', () => {
    expect(lessonPlayable(createLearning([]), { packId: 'anything', skills: [] })).toBe(true);
  });
  it('a library that throws is treated as not loaded', () => {
    const broken = { lib: { packs: () => { throw new Error('boom'); } } } as unknown as LearningEngine;
    expect(lessonPlayable(broken, { packId: pack.id, skills: [refs[0]!] })).toBe(true);
  });
});
