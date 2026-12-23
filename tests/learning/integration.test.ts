/**
 * The real game (createGame) with the real learning engine and the shipped packs, through the
 * game's study actions (docs/LEARNING.md §12):
 * offer packs → roll the day → study quests with the subject's teacher → run a lesson (with a
 * draft saved after every step, closed and resumed halfway) → finishStudy pays the reward.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { createGame, createManualClock } from '../../src/core/game';
import type { GameEvent, ProfileId, SaveFile, StudyQuest } from '../../src/core/types';
import { isBoostQuest, studyReward } from '../../src/core/quests';
import { gameDay } from '../../src/core/selectors';
import { createRng, seedFrom } from '../../src/core/util/rng';
import { correctAnswer, createLearning, type SessionRun } from '../../src/core/learning';
import { localMs, MemoryStorage, moveDays, expectOk } from '../integration/helpers';
import { shippedPacks } from './fixtures';

const AV = { species: 'conejito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot' } as const;

function setup() {
  const learning = createLearning(shippedPacks());
  const clock = createManualClock(localMs(2026, 12, 21, 9, 0));
  const game = createGame({ storage: new MemoryStorage(), data: CATALOGS, clock, seed: 11, scheduler: null, strict: true, learning });
  const events: GameEvent[] = [];
  game.bus.on(e => { events.push(e); });
  return { learning, clock, game, events };
}

const studyQuests = (s: SaveFile, pid: ProfileId) => s.profiles[pid].day.quests.filter((q): q is StudyQuest => q.kind === 'study');
const teacherOf = (subject: string) => CATALOGS.npcList.find(n => n.subject === subject)!.id;

describe('the real game with the learning engine', () => {
  it('offers the right packs, plans study quests with the teacher of each subject, and pays a finished lesson', () => {
    const { learning, clock, game } = setup();
    const peque = expectOk(game.actions.createProfile({ name: 'Uno', avatar: AV, stage: 'peque' }));
    const grande = expectOk(game.actions.createProfile({ name: 'Tres', avatar: { ...AV, species: 'panda' }, stage: 'grande' }));
    expectOk(game.actions.selectProfile(peque));

    // createProfile already offers the default packs that fit; offerPacks (the content loader calls it
    // after every load) adds nothing new and never re-adds a pack a parent turned off
    const packsOf = (pid: ProfileId) => Object.keys(game.store.get().profiles[pid].study.packs).sort();
    expect(packsOf(peque)).toEqual([
      'esp2-lecturas', 'esp2-palabras', 'esp2-verbos', 'ingles-inicio', 'ingles2-nuevo', 'ingles2-repaso', 'mate-tablas', 'mate2-series-problemas', 'mate2-sumas-restas',
    ]);
    expect(packsOf(grande)).toEqual(['ingles-grande', 'lectura-grande', 'mate-grande']);
    expect(expectOk(game.actions.offerPacks()).added).toEqual({});

    // roll to the next day: study quests appear
    moveDays(clock, 1, 9);
    expectOk(game.actions.tick());
    const s = game.store.get();
    const qs = studyQuests(s, peque);
    // 3 lessons a day, one per subject (a fresh pack has only one skill to offer: skills open in order)
    expect(Math.min(s.family.options.maxStudyQuestsPerDay, s.profiles[peque].study.sessionsPerDay)).toBe(3);
    // and two more of English, last ("Refuerzo": the default of a `peque`)
    expect(qs.map(q => isBoostQuest(q))).toEqual([false, false, false, true, true]);
    expect(qs[3]!.subject).toBe('ingles');
    for (const q of qs) {
      expect(q.npc).toBe(teacherOf(q.subject));
      expect(q.title).toMatch(/^(Aprende|Repasa): /);
      expect(q.status).toBe('open');
      expect(packsOf(peque)).toContain(q.packId);
    }
    expect(new Set(qs.map(q => q.subject))).toEqual(new Set(['mate', 'espanol', 'ingles']));
    const gq = studyQuests(s, grande);
    expect(new Set(gq.map(q => q.packId))).toEqual(new Set(['mate-grande', 'lectura-grande', 'ingles-grande']));
    expect(gq.find(q => q.subject === 'espanol')!.npc).toBe(teacherOf('espanol'));

    // play the first quest's lesson, all right at first try
    const quest = qs[0];
    const day = gameDay(s, clock.now());
    const plan = learning.buildSession(s.profiles[peque], quest, day, createRng(seedFrom('session', quest.id)));
    expect(plan.items.length).toBeGreaterThan(0);
    const startedAt = clock.now();
    // the screen keeps a draft (plan + snapshot) after every step; halfway the app "closes"
    let draft = { plan, snapshot: null as unknown };
    let run: SessionRun = learning.startRun(plan, { now: startedAt });
    let t = startedAt;
    let answered = 0, resumed = false;
    for (let guard = 0; guard < 500 && !run.isDone(); guard++) {
      const step = run.current();
      if (step.kind === 'teach') {
        run.next((t += 3000));
        if (step.lastOfSkill && step.skill) expectOk(game.actions.markTaught(step.skill));
        draft = { plan, snapshot: run.snapshot() };
        continue;
      }
      if (step.kind !== 'question') break;
      clock.set((t += 5000));
      const o = run.answer(correctAnswer(step.item.question), t);
      if (o.record) expectOk(game.actions.recordStudyAnswer(o.record.key, o.record.ok, o.record.firstTry));
      draft = { plan, snapshot: run.snapshot() }; // saved right after answer(), with the recorded answer
      answered++;
      if (answered === 2 && !resumed) {
        // closed before "Seguir": the restored run shows the answered question and reports nothing twice
        resumed = true;
        const back = learning.restoreRun(draft.plan, JSON.parse(JSON.stringify(draft.snapshot)), t + 60_000, {
          learning: game.store.get().profiles[peque].learning,
        });
        expect(back).not.toBeNull();
        run = back!;
        const again = run.current();
        expect(again.kind === 'question' && again.answered?.record).toBe(null);
      }
      run.next((t += 500));
      draft = { plan, snapshot: run.snapshot() };
    }
    clock.set(t);
    const result = learning.summarize(plan, run.answers(), startedAt, t);
    expect(result.stars).toBe(3);

    const before = game.store.get().profiles[peque].wallet;
    const value = expectOk(game.actions.finishStudy(quest.id, result));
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
    // every item was recorded exactly once, although the lesson was resumed halfway
    for (const it of plan.items) expect(after.learning.items[it.key].seen).toBe(1);
    if (plan.teach.length) expect(Object.keys(after.learning.taught).length).toBeGreaterThan(0);

    // tomorrow's plan builds on today: the reviews come back as due items later
    const report = learning.parentReport(after, day, game.store.get().family.options.dayStartHour);
    expect(report.sessionsLast7Days).toBe(1);
    expect(report.packs.map(p => p.packId).sort()).toEqual(packsOf(peque));
  });
});
