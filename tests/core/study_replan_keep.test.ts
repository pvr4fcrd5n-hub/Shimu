/**
 * A re-plan during the day (a parent changes the study plan) never swaps a lesson that is still
 * open: open study quests stay as they are while their pack and units are in the plan; only missing
 * lessons are added, and a lower number of lessons removes the last ones.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { createGame, createManualClock, type Game } from '../../src/core/game';
import type { ProfileId, ProfileStage, SaveFile, StudyQuest } from '../../src/core/types';
import { CONFIG } from '../../src/core/config';
import { studyQuestKey } from '../../src/core/selectors';
import { correctAnswer, createLearning, type LearningEngine } from '../../src/core/learning';
import { createRng, seedFrom } from '../../src/core/util/rng';
import { localMs, MemoryStorage, expectOk } from '../integration/helpers';
import { shippedPacks } from '../learning/fixtures';

const AV = { species: 'conejito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot' } as const;
const START = localMs(2026, 12, 21, 9, 0);

interface Rig { game: Game; learning: LearningEngine; clock: ReturnType<typeof createManualClock>; pid: ProfileId }

function rig(stage: ProfileStage = 'grande'): Rig {
  const learning = createLearning(shippedPacks());
  const clock = createManualClock(START);
  const game = createGame({ storage: new MemoryStorage(), data: CATALOGS, clock, seed: 5, scheduler: null, strict: true, learning });
  const pid = expectOk(game.actions.createProfile({ name: 'Mar', avatar: AV, stage }), 'createProfile');
  expectOk(game.actions.offerPacks(), 'offerPacks');
  return { game, learning, clock, pid };
}

const studyOf = (s: SaveFile, pid: ProfileId): StudyQuest[] =>
  s.profiles[pid]!.day.quests.filter((q): q is StudyQuest => q.kind === 'study' && q.day === s.profiles[pid]!.day.day);
const open = (r: Rig) => studyOf(r.game.store.get(), r.pid).filter(q => q.status === 'open').sort((a, b) => a.order - b.order);
const brief = (q: StudyQuest) => ({ id: q.id, packId: q.packId, skills: q.skills, mode: q.mode, title: q.title });

/** Answer every question of a lesson without finishing it (the child left it half-way). */
function answerWithoutFinishing(r: Rig, q: StudyQuest): void {
  const save = r.game.store.get();
  const plan = r.learning.buildSession(save.profiles[r.pid]!, q, r.game.env().day, createRng(seedFrom('lesson', q.id)));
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
}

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

describe('a re-plan keeps the open lessons', () => {
  it('lessons left half-way stay as they are when a parent adds a lesson', () => {
    const r = rig();
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 2 }), 'setStudyPlan');
    const before = open(r);
    expect(before).toHaveLength(2);
    for (const q of before) answerWithoutFinishing(r, q);
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 3 }), 'setStudyPlan');
    const after = open(r);
    expect(after).toHaveLength(3);
    expect(after.slice(0, 2).map(brief)).toEqual(before.map(brief));
    const added = after[2]!;
    expect(before.some(q => q.id === added.id)).toBe(false);
    for (const ref of added.skills) expect(before.some(q => q.skills.includes(ref))).toBe(false);
    expect(added.order).toBeGreaterThan(before[1]!.order);
  });

  it('fewer lessons a day removes the last open ones; more adds after the ones kept', () => {
    const r = rig();
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 3 }), 'setStudyPlan');
    const three = open(r);
    expect(three).toHaveLength(3);
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 1 }), 'setStudyPlan');
    expect(open(r).map(brief)).toEqual(three.slice(0, 1).map(brief));
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 3 }), 'setStudyPlan');
    const again = open(r);
    expect(again.slice(0, 1).map(brief)).toEqual(three.slice(0, 1).map(brief));
    // nothing else changed in between, so the lessons that come back are the same lessons
    expect(again.slice(1).map(q => [q.packId, q.mode, q.skills])).toEqual(three.slice(1).map(q => [q.packId, q.mode, q.skills]));
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 0 }), 'setStudyPlan');
    expect(open(r)).toEqual([]);
  });

  it('a finished lesson and the open ones stay; the number of questions follows the plan', () => {
    const r = rig();
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 3, questionsPerSession: 6 }), 'setStudyPlan');
    const [first, ...rest] = open(r);
    finish(r, first!);
    const keys = rest.map(q => studyQuestKey(q));
    expectOk(r.game.actions.setStudyPlan(r.pid, { questionsPerSession: 10 }), 'setStudyPlan');
    // the key of a lesson (its draft's key) does not move with the number: a lesson already begun goes on
    expect(open(r).map(q => studyQuestKey(q))).toEqual(keys);
    for (const k of keys) expect(k).not.toMatch(/\|\d+\|/);
    const all = studyOf(r.game.store.get(), r.pid);
    const done = all.find(q => q.id === first!.id)!;
    expect(done.status).toBe('done');
    expect(done.questions).toBe(6);
    expect(open(r).map(q => q.id)).toEqual(rest.map(q => q.id));
    expect(open(r).map(q => q.skills)).toEqual(rest.map(q => q.skills));
    for (const q of open(r)) expect(q.questions).toBe(10);
    expect(CONFIG.study.questionsMax).toBeGreaterThanOrEqual(10);
  });

  it('a pack turned off loses its open lessons; the others stay and the missing ones are dealt again', () => {
    const r = rig();
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 3 }), 'setStudyPlan');
    const before = open(r);
    const off = before[0]!.packId;
    const others = before.filter(q => q.packId !== off);
    expect(others.length).toBeGreaterThan(0);
    expectOk(r.game.actions.setStudyPlan(r.pid, { packs: { [off]: [] } }), 'setStudyPlan');
    const after = open(r);
    expect(after.some(q => q.packId === off)).toBe(false);
    expect(after.slice(0, others.length).map(brief)).toEqual(others.map(brief));
    expect(after.length).toBeGreaterThanOrEqual(others.length);
    expect(after.length).toBeLessThanOrEqual(3);
    const skills = after.flatMap(q => q.skills);
    expect(new Set(skills).size).toBe(skills.length);
  });

  it('units taken out of the plan: an open lesson of such a unit goes, one of a unit still chosen stays', () => {
    const r = rig();
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 3 }), 'setStudyPlan');
    const before = open(r);
    const q = before[0]!;
    const unit = q.skills[0]!.split('/')[1]!;
    const pack = shippedPacks().find(p => p.id === q.packId)!;
    const otherUnits = pack.units.map(u => u.id).filter(u => u !== unit);
    expect(otherUnits.length).toBeGreaterThan(0);
    expectOk(r.game.actions.setStudyPlan(r.pid, { packs: { [q.packId]: otherUnits } }), 'setStudyPlan');
    const after = open(r);
    expect(after.some(x => x.id === q.id && x.skills.join() === q.skills.join())).toBe(false);
    for (const x of after) if (x.packId === q.packId) for (const ref of x.skills) expect(otherUnits).toContain(ref.split('/')[1]);
    const untouched = before.filter(x => x.packId !== q.packId);
    for (const x of untouched) expect(after.map(brief)).toContainEqual(brief(x));
    // choosing the same units again changes nothing more
    const snap = open(r).map(brief);
    expectOk(r.game.actions.setStudyPlan(r.pid, { packs: { [q.packId]: otherUnits } }), 'setStudyPlan');
    expect(open(r).map(brief)).toEqual(snap);
  });

  it('a lesson passed by a parent keeps its turn: its skills are not dealt again', () => {
    const r = rig();
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 2 }), 'setStudyPlan');
    const [a, b] = open(r);
    expectOk(r.game.actions.passQuest(a!.id), 'passQuest');
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 3 }), 'setStudyPlan');
    const now = open(r);
    expect(now).toHaveLength(2);
    expect(brief(now[0]!)).toEqual(brief(b!));
    for (const ref of now[1]!.skills) expect(a!.skills.includes(ref) || b!.skills.includes(ref)).toBe(false);
    const all = studyOf(r.game.store.get(), r.pid);
    expect(all.find(q => q.id === a!.id)?.status).not.toBe('open');
  });

  it('the same call twice changes nothing the second time', () => {
    const r = rig();
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 2 }), 'setStudyPlan');
    answerWithoutFinishing(r, open(r)[1]!);
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 3 }), 'setStudyPlan');
    const snap = JSON.stringify(studyOf(r.game.store.get(), r.pid));
    expect(open(r)).toHaveLength(3);
    expectOk(r.game.actions.setStudyPlan(r.pid, { sessionsPerDay: 3 }), 'setStudyPlan');
    expect(JSON.stringify(studyOf(r.game.store.get(), r.pid))).toBe(snap);
  });
});
