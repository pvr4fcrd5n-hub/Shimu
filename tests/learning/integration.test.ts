/**
 * The real game (createGame) with the real learning engine and the shipped packs:
 * offer packs → roll the day → study quests with the subject's teacher → run a lesson →
 * finishStudy pays the reward.
 *
 * There is no game action yet for offerPacks nor for finishStudy, so the test runs them inside
 * `game.store.update` with a Ctx built like the game's (see the report: two actions are needed).
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { createGame, createManualClock } from '../../src/core/game';
import type { Ctx } from '../../src/core/ctx';
import type { GameEvent, ProfileId, SaveFile, StudyQuest } from '../../src/core/types';
import { finishStudy, studyReward } from '../../src/core/quests';
import { gameDay } from '../../src/core/selectors';
import { createRng, seedFrom } from '../../src/core/util/rng';
import { correctAnswer, createLearning } from '../../src/core/learning';
import { localMs, MemoryStorage, moveDays, expectOk } from '../integration/helpers';
import { shippedPacks } from './fixtures';

const AV = { species: 'conejito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot' } as const;

function setup() {
  const learning = createLearning(shippedPacks());
  const clock = createManualClock(localMs(2026, 12, 21, 9, 0));
  const game = createGame({ storage: new MemoryStorage(), data: CATALOGS, clock, seed: 11, scheduler: null, strict: true, learning });
  const events: GameEvent[] = [];
  game.bus.on(e => { events.push(e); });
  const ctxFor = (s: SaveFile): Ctx => ({
    now: clock.now(), day: gameDay(s, clock.now()), data: CATALOGS, learning,
    rng: createRng(seedFrom('test', clock.now())), emit: e => { events.push(e); },
  });
  return { learning, clock, game, events, ctxFor };
}

const studyQuests = (s: SaveFile, pid: ProfileId) => s.profiles[pid].day.quests.filter((q): q is StudyQuest => q.kind === 'study');
const teacherOf = (subject: string) => CATALOGS.npcList.find(n => n.subject === subject)!.id;

describe('the real game with the learning engine', () => {
  it('offers the right packs, plans study quests with the teacher of each subject, and pays a finished lesson', () => {
    const { learning, clock, game, ctxFor } = setup();
    const peque = expectOk(game.actions.createProfile({ name: 'Uno', avatar: AV, stage: 'peque' }));
    const grande = expectOk(game.actions.createProfile({ name: 'Tres', avatar: { ...AV, species: 'panda' }, stage: 'grande' }));
    expectOk(game.actions.selectProfile(peque));

    // offer packs (inside a store update, like a game action would)
    let added: Record<string, string[]> = {};
    game.store.update(d => {
      added = { [peque]: learning.offerPacks(d.profiles[peque]), [grande]: learning.offerPacks(d.profiles[grande]) };
    });
    expect(added[peque].sort()).toEqual(['ingles-inicio', 'mate-tablas']);
    expect(added[grande].sort()).toEqual(['ingles-grande', 'lectura-grande', 'mate-grande']);

    // roll to the next day: study quests appear
    moveDays(clock, 1, 9);
    expectOk(game.actions.tick());
    const s = game.store.get();
    const qs = studyQuests(s, peque);
    // 3 allowed, but a fresh pack has only one skill to offer (skills open in order): one quest per pack today
    expect(Math.min(s.family.options.maxStudyQuestsPerDay, s.profiles[peque].study.sessionsPerDay)).toBe(3);
    expect(qs.length).toBe(2);
    for (const q of qs) {
      expect(q.npc).toBe(teacherOf(q.subject));
      expect(q.title).toMatch(/^(Aprende|Repasa): /);
      expect(q.status).toBe('open');
      expect(['mate-tablas', 'ingles-inicio']).toContain(q.packId);
    }
    expect(new Set(qs.map(q => q.subject))).toEqual(new Set(['mate', 'ingles']));
    const gq = studyQuests(s, grande);
    expect(new Set(gq.map(q => q.packId))).toEqual(new Set(['mate-grande', 'lectura-grande', 'ingles-grande']));
    expect(gq.find(q => q.subject === 'espanol')!.npc).toBe(teacherOf('espanol'));

    // play the first quest's lesson, all right at first try
    const quest = qs[0];
    const day = gameDay(s, clock.now());
    const plan = learning.buildSession(s.profiles[peque], quest, day, createRng(seedFrom('session', quest.id)));
    expect(plan.items.length).toBeGreaterThan(0);
    const startedAt = clock.now();
    const run = learning.startRun(plan, { now: startedAt });
    let t = startedAt;
    while (!run.isDone()) {
      const step = run.current();
      if (step.kind === 'teach') {
        run.next((t += 3000));
        if (step.lastOfSkill && step.skill) game.store.update(d => learning.markTaught(d.profiles[peque].learning, step.skill!));
        continue;
      }
      if (step.kind !== 'question') break;
      const o = run.answer(correctAnswer(step.item.question), (t += 5000));
      if (o.record) {
        const r = o.record;
        game.store.update(d => learning.recordAnswer(d.profiles[peque].learning, r.key, r.ok, r.firstTry, day, t));
      }
      run.next((t += 500));
    }
    clock.set(t);
    const result = learning.summarize(plan, run.answers(), startedAt, t);
    expect(result.stars).toBe(3);

    const before = game.store.get().profiles[peque].wallet;
    let outcome: ReturnType<typeof finishStudy> | null = null;
    game.store.update(d => { outcome = finishStudy(d, ctxFor(d), peque, quest.id, result); });
    const value = expectOk(outcome!);
    expect(value.extra).toBe(false);
    expect(value.reward).toEqual(studyReward(result));
    expect(value.reward).toEqual({ pearls: 24, stars: 2, xp: 22 });

    const after = game.store.get().profiles[peque];
    expect(after.wallet.pearls).toBe(before.pearls + 24);
    expect(after.wallet.stars).toBe(before.stars + 2);
    const done = after.day.quests.find(q => q.id === quest.id) as StudyQuest;
    expect(done.status).toBe('done');
    expect(done.result?.stars).toBe(3);
    expect(after.learning.sessions.map(x => x.id)).toEqual([plan.id]);
    expect(Object.keys(after.learning.items).length).toBe(plan.items.length);
    if (plan.teach.length) expect(Object.keys(after.learning.taught).length).toBeGreaterThan(0);

    // tomorrow's plan builds on today: the reviews come back as due items later
    const report = learning.parentReport(after, day);
    expect(report.sessionsLast7Days).toBe(1);
    expect(report.packs.map(p => p.packId).sort()).toEqual(['ingles-inicio', 'mate-tablas']);
  });
});
