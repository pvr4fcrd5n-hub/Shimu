/**
 * The study actions of the game façade with the real learning engine and the shipped packs:
 * offerPacks, recordStudyAnswer, markTaught, finishStudy, setStudyPlan, and the study selectors.
 */
import { describe, expect, it } from 'vitest';
import { produce } from 'immer';
import { CATALOGS } from '../../src/data';
import { createGame, createManualClock, type Game } from '../../src/core/game';
import { SAVE_VERSION, type GameEvent, type ProfileId, type ProfileStage, type SaveFile, type StudyQuest } from '../../src/core/types';
import * as sel from '../../src/core/selectors';
import { CONFIG } from '../../src/core/config';
import { applyCommand, commandText, emptyCloud, parseCommandBody } from '../../src/core/cloud';
import type { Ctx } from '../../src/core/ctx';
import { correctAnswer, createLearning, type LearningEngine } from '../../src/core/learning';
import { createRng, seedFrom } from '../../src/core/util/rng';
import { localMs, MemoryStorage, expectOk } from '../integration/helpers';
import { shippedPacks } from '../learning/fixtures';

const AV = { species: 'conejito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot' } as const;
const START = localMs(2026, 12, 21, 9, 0);

const PEQUE_PACKS = shippedPacks().filter(p => p.default && (p.audience ?? 'all') !== 'grande').map(p => p.id).sort();
const GRANDE_PACKS = shippedPacks().filter(p => p.default && (p.audience ?? 'all') !== 'peque').map(p => p.id).sort();

interface Rig { game: Game; learning: LearningEngine; clock: ReturnType<typeof createManualClock>; storage: MemoryStorage; events: GameEvent[]; ids: ProfileId[] }

function rig(opts: { packs?: boolean; stages?: ProfileStage[]; storage?: MemoryStorage } = {}): Rig {
  const learning = createLearning(opts.packs === false ? [] : shippedPacks());
  const clock = createManualClock(START);
  const storage = opts.storage ?? new MemoryStorage();
  const game = createGame({ storage, data: CATALOGS, clock, seed: 5, scheduler: null, strict: true, learning });
  const events: GameEvent[] = [];
  game.bus.on(e => { events.push(e); });
  const names = ['Luna', 'Sol', 'Mar', 'Rio'];
  const ids = (opts.stages ?? []).map((stage, i) => expectOk(game.actions.createProfile({ name: names[i]!, avatar: AV, stage }), 'createProfile'));
  // (the lessons of the plan alone: the "Refuerzo" has its own file, boost.test.ts)
  for (const id of ids) expectOk(game.actions.setStudyPlan(id, { boost: 'none' }), 'setStudyPlan');
  return { game, learning, clock, storage, events, ids };
}

const studyOf = (s: SaveFile, pid: ProfileId): StudyQuest[] =>
  s.profiles[pid]!.day.quests.filter((q): q is StudyQuest => q.kind === 'study' && q.day === s.profiles[pid]!.day.day);

/** Play a whole lesson for a study quest with right answers through the real run. */
function playLesson(r: Rig, pid: ProfileId, q: StudyQuest, wrongFirst = false) {
  const save = r.game.store.get();
  const day = r.game.env().day;
  const plan = r.learning.buildSession(save.profiles[pid]!, q, day, createRng(seedFrom('lesson', q.id)));
  expect(plan.items.length).toBeGreaterThan(0);
  const run = r.learning.startRun(plan, { now: r.clock.now() });
  let taught = 0, recorded = 0;
  for (let guard = 0; guard < 500; guard++) {
    const step = run.current();
    if (step.kind === 'done') break;
    r.clock.advance(4000);
    if (step.kind === 'teach') {
      run.next(r.clock.now());
      if (step.lastOfSkill && step.skill) { expectOk(r.game.actions.markTaught(step.skill), 'markTaught'); taught++; }
      continue;
    }
    const answer = wrongFirst && step.comeback === 0 && step.index === 0 ? '__nope__' : correctAnswer(step.item.question);
    const o = run.answer(answer, r.clock.now());
    if (o.record) { expectOk(r.game.actions.recordStudyAnswer(o.record.key, o.record.ok, o.record.firstTry), 'recordStudyAnswer'); recorded++; }
    run.next(r.clock.now());
  }
  expect(run.isDone()).toBe(true);
  const result = r.learning.summarize(plan, run.answers(), run.startedAt, r.clock.now());
  return { plan, run, result, taught, recorded };
}

describe('offerPacks', () => {
  it('adds the default packs by play style and plans today once; a second call changes nothing', () => {
    const r = rig({ packs: false, stages: ['peque', 'peque', 'grande'] });
    const before = r.game.store.get();
    for (const pid of r.ids) {
      expect(Object.keys(before.profiles[pid]!.study.packs)).toEqual([]);
      expect(studyOf(before, pid)).toEqual([]);
    }

    // the content arrives after the day was built
    r.learning.setPacks(shippedPacks());
    const res = expectOk(r.game.actions.offerPacks(), 'offerPacks');
    expect(res.added[r.ids[0]!]!.slice().sort()).toEqual(PEQUE_PACKS);
    expect(res.added[r.ids[1]!]!.slice().sort()).toEqual(PEQUE_PACKS);
    expect(res.added[r.ids[2]!]!.slice().sort()).toEqual(GRANDE_PACKS);
    expect(res.planned.slice().sort()).toEqual(r.ids.slice().sort());

    const s = r.game.store.get();
    for (const pid of r.ids) {
      const qs = studyOf(s, pid);
      expect(qs.length).toBeGreaterThan(0);
      expect(qs.length).toBeLessThanOrEqual(sel.studyPlanInfo(s, r.game.env(), pid)!.perDay);
      const allowed = s.profiles[pid]!.stage === 'grande' ? GRANDE_PACKS : PEQUE_PACKS;
      for (const q of qs) {
        expect(allowed).toContain(q.packId);
        expect(q.status).toBe('open');
        expect(new Set(qs.map(x => x.id)).size).toBe(qs.length);
      }
    }
    // Mi día counts them
    expect(sel.questLog(s, r.game.env(), r.ids[0]!)!.study.length).toBe(studyOf(s, r.ids[0]!).length);

    // safe to call often: nothing changes the second time
    const again = expectOk(r.game.actions.offerPacks(), 'offerPacks');
    expect(again).toEqual({ added: {}, planned: [] });
    expect(r.game.store.get()).toBe(s);
  });

  it('never re-adds a pack a parent turned off and never touches an existing study quest', () => {
    const r = rig({ stages: ['peque'] });
    const pid = r.ids[0]!;
    const off = PEQUE_PACKS[0]!;
    expectOk(r.game.actions.setStudyPlan(pid, { packs: { [off]: [] } }), 'setStudyPlan');
    const s1 = r.game.store.get();
    expect(s1.profiles[pid]!.study.packs[off]).toEqual([]);
    const quests1 = studyOf(s1, pid);
    expectOk(r.game.actions.offerPacks(), 'offerPacks');
    const s2 = r.game.store.get();
    expect(s2.profiles[pid]!.study.packs[off]).toEqual([]);
    expect(studyOf(s2, pid)).toEqual(quests1);
  });

  it('gives a player created later the packs known at that moment, with study quests the same day', () => {
    const r = rig({ stages: ['peque'] });
    const late = expectOk(r.game.actions.createProfile({ name: 'Rio', avatar: AV, stage: 'grande' }), 'createProfile');
    const s = r.game.store.get();
    expect(Object.keys(s.profiles[late]!.study.packs).sort()).toEqual(GRANDE_PACKS);
    expect(studyOf(s, late).length).toBeGreaterThan(0);
    const today = sel.studyToday(s, r.game.env(), late)!;
    expect(today.cards.length).toBe(studyOf(s, late).length);
    for (const c of today.cards) {
      expect(c.npc).toBeTruthy();
      expect(c.npcName).toBe(CATALOGS.npcs[c.npc]!.name);
      expect(c.key).toBe(sel.studyQuestKey(c.quest));
      expect(c.stars).toBeNull();
    }
  });
});

describe('a lesson: recordStudyAnswer, markTaught, finishStudy', () => {
  it('plays a whole lesson, stores mastery and pays once', () => {
    const r = rig({ stages: ['peque', 'grande'] });
    const pid = r.ids[0]!;
    const q = studyOf(r.game.store.get(), pid)[0]!;
    const pearls0 = r.game.store.get().profiles[pid]!.wallet.pearls;
    const { result, taught, recorded, plan } = playLesson(r, pid, q);

    const mid = r.game.store.get().profiles[pid]!;
    expect(Object.keys(mid.learning.items).length).toBe(recorded);
    expect(recorded).toBe(plan.items.length);
    if (plan.teach.length) expect(taught).toBeGreaterThan(0);
    expect(Object.keys(mid.learning.taught).length).toBe(taught);

    const paid = expectOk(r.game.actions.finishStudy(q.id, result), 'finishStudy');
    expect(paid.extra).toBe(false);
    expect(paid.reward.pearls).toBeGreaterThan(0);
    const after = r.game.store.get();
    const done = after.profiles[pid]!.day.quests.find(x => x.id === q.id) as StudyQuest;
    expect(done.status).toBe('done');
    expect(done.result?.stars).toBe(3);
    expect(after.profiles[pid]!.wallet.pearls).toBe(pearls0 + (paid.reward.pearls ?? 0));
    expect(after.profiles[pid]!.learning.sessions).toHaveLength(1);
    expect(r.events.some(e => e.type === 'quest_done')).toBe(true);

    const card = sel.studyToday(after, r.game.env(), pid)!.cards.find(c => c.id === q.id)!;
    expect(card.status).toBe('done');
    expect(card.stars).toBe(3);

    // the same quest again: already done, nothing paid
    const twice = r.game.actions.finishStudy(q.id, result);
    expect(twice).toEqual({ ok: false, error: 'already_done' });
    expect(r.game.store.get().profiles[pid]!.wallet.pearls).toBe(pearls0 + (paid.reward.pearls ?? 0));
    expect(sel.errorText('already_done', 'finishStudy')).toMatch(/lección/);
  });

  it('extra practice (no quest) pays pearls for the first few a day, then nothing', () => {
    const r = rig({ stages: ['peque'] });
    const pid = r.ids[0]!;
    const q = studyOf(r.game.store.get(), pid)[0]!;
    const { result } = playLesson(r, pid, q);
    for (let i = 0; i < CONFIG.study.maxPaidExtraPerDay; i++) {
      const v = expectOk(r.game.actions.finishStudy(null, { ...result, id: `${result.id}-x${i}` }), 'finishStudy');
      expect(v).toEqual({ extra: true, reward: { pearls: CONFIG.study.extraPearls, xp: CONFIG.study.extraXp } });
    }
    expect(sel.studyToday(r.game.store.get(), r.game.env(), pid)!.extraPays).toBe(false);
    expect(expectOk(r.game.actions.finishStudy(null, { ...result, id: 'last' }), 'finishStudy')).toEqual({ extra: true, reward: {} });
  });

  it('extra practice is kept apart from the planned lessons and never changes tomorrow\'s plan', () => {
    const plain = rig({ stages: ['grande'] });
    const extra = rig({ stages: ['grande'] });
    const tomorrow = (r: Rig, practise: boolean) => {
      const pid = r.ids[0]!;
      const quests = studyOf(r.game.store.get(), pid);
      expect(quests.length).toBeGreaterThan(1);
      for (const q of quests) expectOk(r.game.actions.finishStudy(q.id, playLesson(r, pid, q).result), 'finishStudy');
      if (practise) {
        // practise the pack of the first lesson again (the kind of thing a child does with a favourite subject)
        const again = playLesson(r, pid, { ...quests[0]!, mode: 'review' });
        expect(expectOk(r.game.actions.finishStudy(null, again.result), 'finishStudy').extra).toBe(true);
      }
      const kept = r.game.store.get().profiles[pid]!.learning.sessions;
      expect(kept.filter(s => s.id.startsWith('s_'))).toHaveLength(quests.length);
      expect(kept.filter(s => s.id.startsWith('x_'))).toHaveLength(practise ? 1 : 0);
      r.clock.advance(24 * 3600 * 1000);
      r.game.actions.tick();
      return studyOf(r.game.store.get(), pid).map(q => ({ packId: q.packId, mode: q.mode, skills: q.skills }));
    };
    const a = tomorrow(plain, false);
    const b = tomorrow(extra, true);
    expect(a.length).toBeGreaterThan(1);
    expect(b.map(q => q.packId)).toEqual(a.map(q => q.packId));
  });

  it('refuses malformed input', () => {
    const r = rig({ stages: ['peque'] });
    expect(r.game.actions.recordStudyAnswer('', true, true)).toEqual({ ok: false, error: 'invalid' });
    expect(r.game.actions.markTaught(42 as unknown as string)).toEqual({ ok: false, error: 'invalid' });
    expect(r.game.actions.finishStudy(null, { nope: true } as never)).toEqual({ ok: false, error: 'invalid' });
    expect(r.game.actions.finishStudy('nope', null as never)).toEqual({ ok: false, error: 'invalid' });
  });
});

describe('setStudyPlan', () => {
  it('clamps the numbers and re-plans today: done + open = sessions per day (capped by the family rule)', () => {
    const r = rig({ stages: ['peque'] });
    const pid = r.ids[0]!;
    expectOk(r.game.actions.setStudyPlan(pid, { sessionsPerDay: 99, questionsPerSession: 1 }), 'setStudyPlan');
    let s = r.game.store.get();
    expect(s.profiles[pid]!.study.sessionsPerDay).toBe(CONFIG.study.sessionsPerDayMax);
    expect(s.profiles[pid]!.study.questionsPerSession).toBe(CONFIG.study.questionsMin);
    const cap = s.family.options.maxStudyQuestsPerDay;
    expect(studyOf(s, pid).length).toBeLessThanOrEqual(Math.min(cap, 5));
    for (const q of studyOf(s, pid)) expect(q.questions).toBe(CONFIG.study.questionsMin);

    expectOk(r.game.actions.setStudyPlan(pid, { sessionsPerDay: -3, questionsPerSession: 500 }), 'setStudyPlan');
    s = r.game.store.get();
    expect(s.profiles[pid]!.study.sessionsPerDay).toBe(0);
    expect(s.profiles[pid]!.study.questionsPerSession).toBe(CONFIG.study.questionsMax);
    expect(studyOf(s, pid)).toEqual([]);

    expectOk(r.game.actions.setStudyPlan(pid, { sessionsPerDay: 2 }), 'setStudyPlan');
    s = r.game.store.get();
    expect(studyOf(s, pid)).toHaveLength(2);
    const info = sel.studyPlanInfo(s, r.game.env(), pid)!;
    expect(info).toMatchObject({ sessionsPerDay: 2, perDay: 2, here: true, limits: { sessionsPerDay: { min: 0, max: 5 }, questionsPerSession: { min: 4, max: 20 } } });

    expect(r.game.actions.setStudyPlan(pid, {} as never)).toEqual({ ok: false, error: 'invalid' });
    expect(r.game.actions.setStudyPlan(pid, { packs: { __proto__: 'all', constructor: 'all' } as never })).toEqual({ ok: false, error: 'invalid' });
    expect(r.game.actions.setStudyPlan('nobody', { sessionsPerDay: 1 })).toEqual({ ok: false, error: 'not_found' });
  });

  it('turning a pack off removes its open quests and keeps the done ones', () => {
    const r = rig({ stages: ['peque'] });
    const pid = r.ids[0]!;
    // one quest per pack would be ideal: ask for the maximum the family allows
    expectOk(r.game.actions.setStudyPlan(pid, { sessionsPerDay: 3 }), 'setStudyPlan');
    const first = studyOf(r.game.store.get(), pid)[0]!;
    const { result } = playLesson(r, pid, first);
    expectOk(r.game.actions.finishStudy(first.id, result), 'finishStudy');

    expectOk(r.game.actions.setStudyPlan(pid, { packs: { [first.packId]: [] } }), 'setStudyPlan');
    const s = r.game.store.get();
    expect(s.profiles[pid]!.study.packs[first.packId]).toEqual([]);
    const qs = studyOf(s, pid);
    const done = qs.filter(q => q.status === 'done');
    expect(done.map(q => q.id)).toEqual([first.id]);
    for (const q of qs.filter(x => x.status === 'open')) expect(q.packId).not.toBe(first.packId);
    expect(qs.length).toBeLessThanOrEqual(3);
    expect(new Set(qs.map(q => q.id)).size).toBe(qs.length);

    // turning it on again brings it back into the plan (the done quest stays done)
    expectOk(r.game.actions.setStudyPlan(pid, { packs: { [first.packId]: 'all' } }), 'setStudyPlan');
    const s2 = r.game.store.get();
    expect(studyOf(s2, pid).find(q => q.id === first.id)!.status).toBe('done');
  });

  it('is deterministic for the same day and plan, and a repeated call keeps the same quests', () => {
    const play = () => {
      const r = rig({ stages: ['peque', 'grande'] });
      expectOk(r.game.actions.setStudyPlan(r.ids[1]!, { sessionsPerDay: 2, questionsPerSession: 10 }), 'setStudyPlan');
      return { r, quests: studyOf(r.game.store.get(), r.ids[1]!) };
    };
    const a = play(), b = play();
    expect(a.quests).toEqual(b.quests);
    expectOk(a.r.game.actions.setStudyPlan(a.r.ids[1]!, { sessionsPerDay: 2, questionsPerSession: 10 }), 'setStudyPlan');
    expect(studyOf(a.r.game.store.get(), a.r.ids[1]!)).toEqual(a.quests);
  });
});

describe('copies (players of another device)', () => {
  function linked() {
    const r = rig({ stages: ['peque', 'peque'] });
    const [here, there] = r.ids as [ProfileId, ProfileId];
    // link the save with only the first player local: the second is a copy
    r.game.store.replace(produce(r.game.store.get(), (d: SaveFile) => { d.cloud = emptyCloud('ABCDEFGHJK', [here]); }));
    return { r, here, there };
  }

  it('offerPacks leaves copies alone', () => {
    const { r, there } = linked();
    r.game.store.replace(produce(r.game.store.get(), (d: SaveFile) => {
      d.profiles[there]!.study.packs = {};
      d.profiles[there]!.day.quests = d.profiles[there]!.day.quests.filter(q => q.kind !== 'study');
    }));
    const res = expectOk(r.game.actions.offerPacks(), 'offerPacks');
    expect(res.added[there]).toBeUndefined();
    expect(res.planned).not.toContain(there);
    expect(r.game.store.get().profiles[there]!.study.packs).toEqual({});
  });

  it('a lesson is only played where the player lives', () => {
    const { r, there } = linked();
    const q = studyOf(r.game.store.get(), there)[0]!;
    // force the copy active (selectProfile refuses it) to prove the actions refuse too
    r.game.store.replace(produce(r.game.store.get(), (d: SaveFile) => { d.activeProfile = there; }));
    const fake = { id: 's1', packId: q.packId, skills: q.skills, mode: q.mode, startedAt: 1, endedAt: 2, total: 1, firstTry: 1, stars: 3, answers: [] } as const;
    expect(r.game.actions.recordStudyAnswer('mate-tablas/x', true, true)).toEqual({ ok: false, error: 'not_allowed' });
    expect(r.game.actions.markTaught(q.skills[0]!)).toEqual({ ok: false, error: 'not_allowed' });
    expect(r.game.actions.finishStudy(q.id, { ...fake, skills: [...fake.skills], answers: [] })).toEqual({ ok: false, error: 'not_allowed' });
    expect(Object.keys(r.game.store.get().profiles[there]!.learning.items)).toEqual([]);
  });
});

describe('family cloud: setStudyPlan for a player on another device', () => {
  const ctxOf = (r: Rig, events: GameEvent[] = []): Ctx => ({
    now: r.clock.now(), day: r.game.env().day, data: CATALOGS, learning: r.learning,
    rng: createRng(seedFrom('cmd', r.clock.now())), emit: e => { events.push(e); },
  });

  it('parse: a study body is cleaned like the action, an empty one is null', () => {
    expect(parseCommandBody({ t: 'study', sessionsPerDay: 99, questionsPerSession: 2, packs: { 'mate-tablas': [], __proto__: 'all', 'BAD ID': 'all' } }))
      .toEqual({ t: 'study', sessionsPerDay: 5, questionsPerSession: 4, packs: { 'mate-tablas': [] } });
    for (const bad of [{ t: 'study' }, { t: 'study', packs: 3 }, { t: 'study', sessionsPerDay: 'x' }]) expect(parseCommandBody(bad)).toBeNull();
  });

  it('shown here at once (silently), one command queued, applied at most once on the device that plays the player', () => {
    // device A: linked, the second player is a copy
    const a = rig({ stages: ['peque', 'peque'] });
    const [here, there] = a.ids as [ProfileId, ProfileId];
    a.game.store.replace(produce(a.game.store.get(), (d: SaveFile) => { d.cloud = emptyCloud('ABCDEFGHJK', [here]); }));
    const off = PEQUE_PACKS[0]!;
    a.events.length = 0;
    expectOk(a.game.actions.setStudyPlan(there, { sessionsPerDay: 1, packs: { [off]: [] } }), 'setStudyPlan');
    const sa = a.game.store.get();
    expect(sa.profiles[there]!.study.sessionsPerDay).toBe(1);
    expect(sa.profiles[there]!.study.packs[off]).toEqual([]);
    expect(studyOf(sa, there).length).toBeLessThanOrEqual(1);
    expect(a.events.filter(e => (e as { profile?: string }).profile === there)).toEqual([]);
    expect(sa.cloud!.outbox.map(c => [c.to, c.body])).toEqual([[there, { t: 'study', sessionsPerDay: 1, packs: { [off]: [] } }]]);
    // a local player: no command
    expectOk(a.game.actions.setStudyPlan(here, { sessionsPerDay: 2 }), 'setStudyPlan');
    expect(a.game.store.get().cloud!.outbox).toHaveLength(1);
    expect(sel.studyPlanInfo(a.game.store.get(), a.game.env(), there)!.here).toBe(false);

    // device B: plays that player
    const b = rig({ stages: ['peque'] });
    const pid = b.ids[0]!;
    const cmd = sa.cloud!.outbox[0]!;
    let applied = false;
    b.game.store.update(d => { applied = applyCommand(d as SaveFile, ctxOf(b), pid, cmd.id, commandText(cmd.body)); });
    expect(applied).toBe(true);
    const sb = b.game.store.get();
    expect(sb.profiles[pid]!.study.sessionsPerDay).toBe(1);
    expect(sb.profiles[pid]!.study.packs[off]).toEqual([]);
    const qs = studyOf(sb, pid);
    expect(qs.length).toBe(1);
    expect(qs[0]!.packId).not.toBe(off);
    expect(sb.profiles[pid]!.received).toContain(cmd.id);

    // at most once: the same id again changes nothing
    b.game.store.update(d => { applied = applyCommand(d as SaveFile, ctxOf(b), pid, cmd.id, commandText({ t: 'study', sessionsPerDay: 3 } as never)); });
    expect(applied).toBe(false);
    expect(b.game.store.get().profiles[pid]!.study.sessionsPerDay).toBe(1);
    // a malformed study body is consumed and ignored
    b.game.store.update(d => { applied = applyCommand(d as SaveFile, ctxOf(b), pid, 'bad1', '{"t":"study"}'); });
    expect(applied).toBe(true);
    expect(b.game.store.get().profiles[pid]!.study.sessionsPerDay).toBe(1);
  });
});

describe('saved data', () => {
  it('adds no persisted field of its own: the same keys, and an older save loads with its progress', () => {
    // a save written before any content existed
    const storage = new MemoryStorage();
    const old = rig({ packs: false, stages: ['peque'], storage });
    old.game.actions.devGrant({ pearls: 77 });
    old.game.flush();
    const blankKeys = Object.keys(old.game.store.get().profiles[old.ids[0]!]!).sort();
    const studyKeys = Object.keys(old.game.store.get().profiles[old.ids[0]!]!.study).sort();

    // the same storage opened by a game with content
    const learning = createLearning(shippedPacks());
    const game = createGame({ storage, data: CATALOGS, clock: createManualClock(START + 3600_000), seed: 5, scheduler: null, strict: true, learning });
    const pid = old.ids[0]!;
    expect(game.store.get().profiles[pid]!.wallet.pearls).toBe(old.game.store.get().profiles[pid]!.wallet.pearls);
    expectOk(game.actions.offerPacks(), 'offerPacks');
    const p = game.store.get().profiles[pid]!;
    expect(Object.keys(p).sort()).toEqual(blankKeys);
    expect(Object.keys(p.study).sort()).toEqual(studyKeys);
    expect(Object.keys(p.study.packs).sort()).toEqual(PEQUE_PACKS);
    expect(studyOf(game.store.get(), pid).length).toBeGreaterThan(0);
    expect(game.store.get().v).toBe(SAVE_VERSION);
  });
});
