/**
 * A re-plan later the same day keeps the lessons still open (docs/LEARNING.md §3 "Re-planning
 * during the day"): the child finishes a lesson, then a parent adds one (setStudyPlan, also sent from
 * a parent's phone through the family cloud). The open quests keep their ids and the new lesson is
 * added after them. Runs through the game façade with the real learning engine and shipped packs.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { createGame, createManualClock } from '../../src/core/game';
import type { ProfileId, ProfileStage, SaveFile, StudyQuest } from '../../src/core/types';
import { correctAnswer, createLearning } from '../../src/core/learning';
import { createRng, seedFrom } from '../../src/core/util/rng';
import { localMs, MemoryStorage, expectOk, moveDays } from '../integration/helpers';
import { shippedPacks } from './fixtures';

const AV = { species: 'conejito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot' } as const;

const studyOf = (s: SaveFile, pid: ProfileId): StudyQuest[] =>
  s.profiles[pid]!.day.quests.filter((q): q is StudyQuest => q.kind === 'study' && q.day === s.profiles[pid]!.day.day);

/**
 * Play `days` days with `lessons` lessons a day. Each day: the child finishes the first lesson,
 * a parent adds one, then the child finishes the rest (each answer right with chance `right`).
 * Returns the days on which an open quest was replaced by the added lesson's re-plan.
 */
function playDays(stage: ProfileStage, lessons: number, days: number, right: number, only?: string[]): string[] {
  const learning = createLearning(shippedPacks());
  const clock = createManualClock(localMs(2027, 1, 4, 8, 0));
  const game = createGame({ storage: new MemoryStorage(), data: CATALOGS, clock, seed: 5, scheduler: null, strict: true, learning });
  expectOk(game.actions.setOptions({ maxStudyQuestsPerDay: lessons + 1 }), 'setOptions');
  const pid = expectOk(game.actions.createProfile({ name: 'Luna', avatar: AV, stage }), 'createProfile');
  if (only) {
    const packs = game.store.get().profiles[pid]!.study.packs;
    expectOk(game.actions.setStudyPlan(pid, { packs: Object.fromEntries(Object.keys(packs).map(id => [id, only.includes(id) ? 'all' : []])) }), 'setStudyPlan');
  }
  const luck = createRng(`answers:${stage}:${lessons}`);
  const swapped: string[] = [];

  const finish = (q: StudyQuest) => {
    const day = game.env().day;
    const plan = learning.buildSession(game.store.get().profiles[pid]!, q, day, createRng(seedFrom('lesson', q.id)));
    const run = learning.startRun(plan, { now: clock.now() });
    for (let guard = 0; guard < 500 && run.current().kind !== 'done'; guard++) {
      const step = run.current();
      clock.advance(3000);
      if (step.kind === 'teach') {
        run.next(clock.now());
        if (step.lastOfSkill && step.skill) expectOk(game.actions.markTaught(step.skill), 'markTaught');
        continue;
      }
      if (step.kind !== 'question') break;
      const o = run.answer(luck.next() < right ? correctAnswer(step.item.question) : '__nope__', clock.now());
      if (o.record) expectOk(game.actions.recordStudyAnswer(o.record.key, o.record.ok, o.record.firstTry), 'recordStudyAnswer');
      run.next(clock.now());
    }
    expectOk(game.actions.finishStudy(q.id, learning.summarize(plan, run.answers(), run.startedAt, clock.now())), 'finishStudy');
  };

  for (let d = 0; d < days; d++) {
    if (d > 0) moveDays(clock, 1, 8);
    expectOk(game.actions.setStudyPlan(pid, { sessionsPerDay: lessons }), 'setStudyPlan');
    const morning = studyOf(game.store.get(), pid);
    expect(morning.length).toBeGreaterThan(0); // a fresh player has little open yet: fewer at first
    finish(morning[0]!);

    expectOk(game.actions.setStudyPlan(pid, { sessionsPerDay: lessons + 1 }), 'setStudyPlan');
    const after = studyOf(game.store.get(), pid);
    expect(after.length).toBeGreaterThanOrEqual(morning.length);
    const open = morning.slice(1).map(q => q.id);
    if (!open.every(id => after.some(q => q.id === id && q.status === 'open'))) swapped.push(game.env().day);
    // the same plan again changes nothing
    expectOk(game.actions.setStudyPlan(pid, { sessionsPerDay: lessons + 1 }), 'setStudyPlan');
    expect(studyOf(game.store.get(), pid)).toEqual(after);

    for (const q of after.filter(x => x.status === 'open')) finish(q);
  }
  return swapped;
}

describe('re-planning during the day keeps the open lessons', () => {
  it('two packs, three lessons a day (more lessons than packs): adding a lesson replaces none', () => {
    expect(playDays('peque', 3, 42, 0.8)).toEqual([]);
  }, 120_000);

  it('three packs, four lessons a day', () => {
    expect(playDays('grande', 4, 42, 0.8)).toEqual([]);
  }, 120_000);

  it('a player who misses half the answers, three packs and two lessons a day', () => {
    expect(playDays('grande', 2, 42, 0.5)).toEqual([]);
  }, 120_000);

  it('one pack, two lessons a day', () => {
    expect(playDays('peque', 2, 42, 0.8, ['mate-tablas'])).toEqual([]);
  }, 120_000);
});
