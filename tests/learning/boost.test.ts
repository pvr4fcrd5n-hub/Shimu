/** "Refuerzo": one or two lessons more a day of one subject (docs/LEARNING.md §3 "One or two more lessons"). */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { applyCommand, commandText, emptyCloud, isNewerCommand, parseCommandBody } from '../../src/core/cloud';
import { CONFIG } from '../../src/core/config';
import type { Ctx } from '../../src/core/ctx';
import { createGame, createManualClock } from '../../src/core/game';
import { boostCount, boostOptions, boostSubject, boostWish, correctAnswer, createLearning, LEARNING_CONFIG, planBoostTarget, type StudyTarget } from '../../src/core/learning';
import { wholeDaySince } from '../../src/core/pet';
import { dayStatusOf, isBoostQuest, replanStudyQuests } from '../../src/core/quests';
import { migrate } from '../../src/core/save/migrations';
import * as sel from '../../src/core/selectors';
import { SAVE_VERSION, type ContentPack, type ItemMastery, type Profile, type ProfileStage, type StudyQuest } from '../../src/core/types';
import { createRng, seedFrom } from '../../src/core/util/rng';
import { addDays } from '../../src/core/util/time';
import { boostMeaning, boostToast, everyDayLine, todayLine } from '../../src/ui/screens/parent/studyText';
import { expectOk, localMs, MemoryStorage, moveDays } from '../integration/helpers';
import { englishPack, makeProfile, mcq, shippedPacks } from './fixtures';

const DAY = '2026-12-21';
const AV = { species: 'gatito', fur: '#FFD9A8', belly: '#FFF6E4', accent: '#FF9CC0', eyes: 'dot' } as const;
const rng = () => createRng(1);

/** English with four skills in two units. */
const book = (over: Partial<ContentPack> = {}): ContentPack => englishPack({
  id: 'en', pace: 'repaso', default: true,
  units: ['u1', 'u2'].map(u => ({ id: u, title: u, skills: ['a', 'b'].map(s => ({ id: s, title: `${u}${s}`, items: [1, 2, 3, 4, 5, 6].map(i => mcq(`${u}${s}${i}`)) })) })),
  ...over,
});
const known = (p: Profile, keys: readonly string[], due: string): void => {
  for (const k of keys) p.learning.items[k] = { box: 2, due, seen: 1, right: 1, wrong: 0, run: 1, last: 0 } as ItemMastery;
};
const setup = (packs: ContentPack[], stage: ProfileStage = 'peque', lessons = 3) => {
  const L = createLearning(packs), p = makeProfile({ stage }); L.offerPacks(p);
  // `extra`: the only one of the day; `two`: what the game deals when the plan asks for two
  const day = (d = DAY): { plan: StudyTarget[]; extra: StudyTarget | null; two: StudyTarget[] } => {
    const plan = L.planStudyTargets(p, d, rng(), lessons);
    p.study.boostLessons = 1;
    const extra = planBoostTarget(L.lib, p, d, plan);
    if (boostSubject(L.lib, p)) expect(L.planBoostTargets!(p, d, plan)).toEqual(extra ? [extra] : []);
    p.study.boostLessons = 2;
    return { plan, extra, two: L.planBoostTargets!(p, d, plan) };
  };
  return { L, p, day };
};

describe('which subject', () => {
  it('nothing said: English for a peque with an active English pack, nothing for a grande', () => {
    const { L, p } = setup(shippedPacks());
    expect([boostWish(p), boostSubject(L.lib, p)]).toEqual(['ingles', 'ingles']);
    expect(boostOptions(L.lib, p)).toEqual(['ingles', 'mate', 'espanol']);
    for (const id of Object.keys(p.study.packs)) if (id.startsWith('ingles')) p.study.packs[id] = [];
    expect(boostSubject(L.lib, p)).toBeNull();
    expect(boostOptions(L.lib, p)).toEqual(['mate', 'espanol']);
    const g = setup(shippedPacks(), 'grande');
    expect(boostSubject(g.L.lib, g.p)).toBeNull();
    g.p.study.boost = 'mate';
    expect(g.day().extra).toBeNull(); // a pack without `pace` has one skill to offer a new player, and the plan has it
    known(g.p, g.L.lib.itemKeys(g.L.lib.skillRefs('mate-grande')[0]!), DAY);
    known(g.p, g.L.lib.itemKeys(g.L.lib.skillRefs('mate-grande')[3]!), DAY);
    expect(g.day().extra?.subject).toBe('mate');
  });
  it('how many: two for a peque, one for a grande who has a subject; none is none whatever the number says', () => {
    const p = makeProfile({ stage: 'peque' }), g = makeProfile({ stage: 'grande' });
    expect([boostCount(p), boostCount(g)]).toEqual([2, 0]);
    g.study.boost = 'mate';
    expect(boostCount(g)).toBe(1);
    for (const odd of [0, 3, 1.5, '2', null, {}, NaN]) { p.study.boostLessons = odd as never; expect(boostCount(p), String(odd)).toBe(2); }
    for (const n of [1, 2] as const) {
      p.study.boost = 'ingles'; p.study.boostLessons = n; expect(boostCount(p)).toBe(n);
      p.study.boost = 'none'; expect(boostCount(p)).toBe(0);
    }
  });
  it("'none' is none; a value this version does not know counts as missing, and stays in the save", () => {
    const { L, p, day } = setup(shippedPacks());
    p.study.boost = 'none';
    expect([day().extra, day().two]).toEqual([null, []]);
    for (const odd of ['musica', 3, null, {}, '__proto__']) { p.study.boost = odd as never; expect(boostSubject(L.lib, p)).toBe('ingles'); }
    const game = createGame({ storage: new MemoryStorage(), data: CATALOGS, clock: createManualClock(localMs(2026, 12, 21, 9)), seed: 5, scheduler: null });
    const pid = expectOk(game.actions.createProfile({ name: 'Luna', avatar: AV, stage: 'peque' }));
    const raw = JSON.parse(JSON.stringify(game.store.get()));
    expect(['boost', 'boostLessons'].some(k => k in raw.profiles[pid].study)).toBe(false); // an old save simply has none
    raw.profiles[pid].study.boostLessons = 7; // of a newer version: it stays too
    for (const v of ['mate', 'none', 'musica']) {
      raw.profiles[pid].study.boost = v;
      const back = migrate(JSON.parse(JSON.stringify(raw)), localMs(2026, 12, 21, 9)) as unknown;
      expect(JSON.stringify(back)).toContain(`"boostLessons":7,"boost":"${v}"`);
    }
  });
});

describe('which lesson', () => {
  it('a review book: both lessons open a skill, never the same one, whichever is done first', () => {
    const { L, p, day } = setup([book()], 'peque', 1);
    const { plan, extra } = day();
    expect(plan.map(t => [t.mode, t.skills])).toEqual([['learn', ['en/u1/a']]]);
    expect([extra!.mode, extra!.skills, extra!.title]).toEqual(['learn', ['en/u1/b'], 'Aprende: u1b']);
    // the extra one first: tomorrow goes on with the one that was left
    known(p, L.lib.itemKeys('en/u1/b'), addDays(DAY, 3));
    expect(day(addDays(DAY, 1)).plan[0]!.skills[0]).toBe('en/u1/a');
    expect(day(addDays(DAY, 1)).extra!.skills).toContain('en/u2/a');
  });
  it('a big pile this morning: the second is a "Repasa" of what waits, all review', () => {
    const { L, p, day } = setup([book()], 'peque', 1);
    const n = LEARNING_CONFIG.boost.learnMaxDueLessons * p.study.questionsPerSession;
    const keys = [...L.lib.itemKeys('en/u1/a'), ...L.lib.itemKeys('en/u1/b')];
    known(p, keys.slice(0, n), DAY);
    expect(day().extra!.mode).toBe('learn'); // a small one does not stop it
    known(p, keys.slice(0, n + 1), DAY);
    const { plan, extra } = day();
    expect(plan[0]!.mode).toBe('learn');
    // the first lesson took all that waits: nothing is left for a review, so the book goes on
    expect(plan[0]!.skills).toHaveLength(3);
    expect(extra!.skills).toEqual(['en/u2/b']);
    const alone = planBoostTarget(L.lib, p, DAY, [])!;
    expect([alone.mode, alone.skills]).toEqual(['review', ['en/u1/a', 'en/u1/b']]);
    const s = L.buildSession(p, { ...alone, extra: true }, DAY, rng());
    expect(s.items.every(i => i.review)).toBe(true);
    expect(L.buildSession(p, alone, DAY, rng()).items.some(i => !i.review)).toBe(true);
  });
  it('the book of the class: "Aprende" and "Repasa" the same day, each once', () => {
    const { L, p, day } = setup([book({ pace: 'clase' })], 'peque', 1);
    expect(day().extra).toBeNull(); // the first day there is nothing to review yet
    known(p, L.lib.itemKeys('en/u1/a'), addDays(DAY, 5));
    const a = day();
    expect([a.plan[0]!.mode, a.extra!.mode]).toEqual(['learn', 'review']);
    expect(a.extra!.skills.some(s => a.plan[0]!.skills.includes(s))).toBe(false);
    known(p, L.lib.itemKeys('en/u1/a'), DAY);
    p.learning.sessions = [{ id: `s_${addDays(DAY, -1)}_en_1`, packId: 'en', skills: ['en/u1/a'], mode: 'learn', startedAt: 0, endedAt: 1, total: 8, firstTry: 8, stars: 3, answers: [] }];
    const b = day();
    expect([b.plan[0]!.mode, b.extra!.mode]).toEqual(['review', 'learn']);
  });
  it('the pack that waits for another one gets no lesson, until its day', () => {
    const { L, p, day } = setup([book(), book({ id: 'en2', after: 'en' })], 'peque', 1);
    for (const s of L.lib.skillRefs('en').slice(0, 3)) known(p, L.lib.itemKeys(s), addDays(DAY, 4));
    const { plan, extra } = day();
    expect([...plan, extra!].every(t => t.packId === 'en')).toBe(true);
    // the last skill of the first book was opened today: the next one still waits for tomorrow
    known(p, L.lib.itemKeys('en/u2/b'), addDays(DAY, 4));
    expect(planBoostTarget(L.lib, p, DAY, plan)?.packId).not.toBe('en2');
    expect(day(addDays(DAY, 1)).extra?.packId).toBe('en2');
  });
  it('two: the first goes on whatever waits, the second reviews what waits', () => {
    const { L, p, day } = setup([book()], 'peque', 1);
    // the first day nothing waits: both open a skill
    expect(day().two.map(t => [t.mode, t.skills[0]])).toEqual([['learn', 'en/u1/b'], ['learn', 'en/u2/a']]);
    // a pile the first lesson cannot take whole
    p.study.questionsPerSession = 4;
    const three = book({ units: ['u1', 'u2', 'u3', 'u4'].map(u => ({ id: u, title: u, skills: ['a', 'b'].map(s => ({ id: s, title: `${u}${s}`, items: [1, 2, 3, 4, 5, 6].map(i => mcq(`${u}${s}${i}`)) })) })) });
    L.setPacks([three]);
    for (const s of ['u1/a', 'u1/b', 'u2/a', 'u2/b', 'u3/a']) known(p, L.lib.itemKeys(`en/${s}`), DAY);
    const { plan, two } = day();
    expect([...plan, ...two].map(t => t.mode)).toEqual(['learn', 'learn', 'review']);
    expect([plan[0]!.title, two[0]!.title]).toEqual(['Aprende: u3b', 'Aprende: u4a']);
    const s = L.buildSession(p, { ...two[1]!, extra: true }, DAY, rng());
    expect(s.items.length).toBeGreaterThan(0);
    expect(s.items.every(i => i.review)).toBe(true);
    const refs = [...plan, ...two].flatMap(t => t.skills);
    expect(new Set(refs).size).toBe(refs.length);
  });
  it('two: with nothing left to open the first reviews too; with nothing waiting either, there is no second', () => {
    const { L, p, day } = setup([book()], 'peque', 1);
    const all = L.lib.skillRefs('en');
    for (const s of all) known(p, L.lib.itemKeys(s), addDays(DAY, 5));
    expect(day().two.map(t => t.mode)).toEqual(['review']);
    for (const s of all) known(p, L.lib.itemKeys(s), DAY);
    const { plan, two } = day();
    expect(plan[0]!.mode).toBe('review');
    expect(two.map(t => t.mode)).toEqual(['review']); // the last unit; nothing else waits
    p.study.packs = { en: [] };
    expect(day().two).toEqual([]);
  });
  it('one of the two is there: the one missing is of the other kind', () => {
    const { L, p } = setup([book()], 'peque', 1);
    known(p, L.lib.itemKeys('en/u1/a'), DAY);
    const has = (mode: 'learn' | 'review', skill: string) => L.planBoostTargets!(p, DAY, [{ packId: 'en', mode, skills: [skill], extra: true }]).map(t => [t.mode, t.skills[0]]);
    expect(has('learn', 'en/u1/b')).toEqual([['review', 'en/u1/a']]);
    expect(has('review', 'en/u1/a')).toEqual([['learn', 'en/u1/b']]);
    p.study.boostLessons = 1;
    expect(has('review', 'en/u1/a')).toEqual([]);
  });
  it('two: the last skill of a book opened by an extra lesson never starts the next book the same day', () => {
    const { L, p, day } = setup([book(), book({ id: 'en2', after: 'en' })], 'peque', 1);
    known(p, L.lib.itemKeys('en/u1/a'), DAY);
    known(p, L.lib.itemKeys('en/u1/b'), addDays(DAY, 4));
    const { plan, two } = day(); // the plan opens the third skill, the first extra lesson the fourth and last
    expect([plan[0]!.title, two[0]!.title]).toEqual(['Aprende: u2a', 'Aprende: u2b']);
    expect(two.every(t => t.packId === 'en')).toBe(true);
    known(p, L.lib.itemKeys('en/u2/a'), addDays(DAY, 3));
    known(p, L.lib.itemKeys('en/u2/b'), addDays(DAY, 3));
    // both done: a re-plan of the same day still knows
    expect(L.planBoostTargets!(p, DAY, [...plan, { ...two[0]!, extra: true }]).every(t => t.packId === 'en')).toBe(true);
    expect(L.planStudyTargets(p, addDays(DAY, 1), rng(), 2).map(t => t.packId)).toContain('en2');
  });
});

function rig(stage: ProfileStage = 'peque', packs = shippedPacks()) {
  const learning = createLearning(packs), clock = createManualClock(localMs(2026, 12, 21, 9));
  const game = createGame({ storage: new MemoryStorage(), data: CATALOGS, clock, seed: 5, scheduler: null, strict: true, learning });
  const pid = expectOk(game.actions.createProfile({ name: 'Luna', avatar: AV, stage }));
  const p = () => game.store.get().profiles[pid]!;
  const study = () => p().day.quests.filter((q): q is StudyQuest => q.kind === 'study');
  const plan = () => study().filter(q => !isBoostQuest(q)), extras = () => study().filter(isBoostQuest).sort((a, b) => a.order - b.order), extra = () => extras()[0];
  const set = (patch: object) => expectOk(game.actions.setStudyPlan(pid, patch as never), 'setStudyPlan');
  const play = (q: StudyQuest, finish = true) => {
    const s = learning.buildSession(p(), { ...q, extra: isBoostQuest(q) }, p().day.day, createRng(seedFrom('lesson', q.id)));
    const run = learning.startRun(s, { now: clock.now() });
    for (let i = 0, answered = 0; i < 500 && !run.isDone() && (finish || answered < 5); i++) {
      const at = run.current();
      clock.advance(2000);
      if (at.kind === 'question') { const o = run.answer(correctAnswer(at.item.question), clock.now()); answered++; if (o.record) expectOk(game.actions.recordStudyAnswer(o.record.key, o.record.ok, o.record.firstTry)); }
      run.next(clock.now());
    }
    return finish ? expectOk(game.actions.finishStudy(q.id, learning.summarize(s, run.answers(), run.startedAt, clock.now())), 'finishStudy') : null;
  };
  return { learning, clock, game, pid, p, study, plan, extra, extras, set, play };
}
const what = (q: StudyQuest) => ({ id: q.id, packId: q.packId, skills: q.skills, mode: q.mode, title: q.title, order: q.order });

describe('in the day', () => {
  it('comes on top of the plan and of the cap, last; none with 0 lessons, or none allowed', () => {
    const r = rig();
    expect([r.plan().length, r.extras().map(q => q.subject)]).toEqual([3, ['ingles', 'ingles']]);
    expect(r.extras().map(q => [q.id, q.order])).toEqual([0, 1].map(n => [`${r.p().day.day}:refuerzo:${n}`, CONFIG.study.boostOrder + n]));
    expect(sel.studyToday(r.game.store.get(), r.game.env(), r.pid)!.cards.map(c => c.extra)).toEqual([false, false, false, true, true]);
    r.set({ sessionsPerDay: 5 });
    expect([r.plan().length, r.extras().length]).toEqual([CONFIG.familyOptions.maxStudyQuestsPerDay, 2]);
    r.set({ sessionsPerDay: 0 });
    expect(r.study()).toEqual([]);
    r.set({ sessionsPerDay: 1 });
    expect([r.plan().length, r.extras().length]).toEqual([1, 2]);
    expectOk(r.game.actions.setOptions({ maxStudyQuestsPerDay: 0 }));
    r.set({ questionsPerSession: 9 });
    expect(r.study()).toEqual([]);
    expect(rig('grande').extra()).toBeUndefined();
  });

  it.each([1, 2])('the lessons of the plan are the same with %i and without any, through the days and the changes', many => {
    const a = rig(), b = rig();
    a.set({ boostLessons: many }); b.set({ boost: 'none' });
    for (let d = 0; d < 12; d++) {
      expect(a.plan().map(what), `day ${d}`).toEqual(b.plan().map(what));
      expect([a.extras().length, b.extras().length]).toEqual([many, 0]);
      const list = a.plan();
      if (d % 3 === 1) for (const n of [2, 3]) { a.set({ sessionsPerDay: n }); b.set({ sessionsPerDay: n }); }
      expect(a.plan().map(({ packId, skills, mode, title }) => ({ packId, skills, mode, title })), `day ${d}, 2 and back to 3`)
        .toEqual(list.map(({ packId, skills, mode, title }) => ({ packId, skills, mode, title })));
      for (const r of [a, b]) for (const q of r.plan().slice(d % 2)) r.play(q);
      for (const r of [a, b]) { moveDays(r.clock, 1, 9); expectOk(r.game.actions.tick()); }
    }
  });

  it('doing them takes no turn from any subject', () => {
    const turns = (boost: string, boostLessons = 2): Record<string, number> => {
      const r = rig(), out: Record<string, number> = {};
      r.set({ boost, boostLessons });
      for (let d = 0; d < 15; d++) {
        for (const q of r.plan()) out[q.subject] = (out[q.subject] ?? 0) + 1;
        const [x, y] = r.extras();
        if (x && d % 2) r.play(x);
        for (const q of r.plan()) r.play(q);
        if (x && d % 2 === 0) r.play(x);
        if (y && d % 3) r.play(y);
        const all = r.study().flatMap(q => q.skills);
        expect(new Set(all).size, `day ${d}`).toBe(all.length);
        moveDays(r.clock, 1, 9); expectOk(r.game.actions.tick());
      }
      return out;
    };
    expect(turns('ingles')).toEqual({ mate: 15, espanol: 15, ingles: 15 });
    expect(turns('ingles', 1)).toEqual(turns('none'));
    expect(turns('ingles')).toEqual(turns('none'));
  });

  it('one a day, and a parent changes its subject: the open one follows, a finished one is the one of today', () => {
    const r = rig();
    r.set({ boostLessons: 1 });
    const before = r.plan().map(what), first = r.extra()!;
    r.play(first, false); // begun, not finished
    r.set({ questionsPerSession: 6 });
    expect({ ...what(r.extra()!), q: r.extra()!.questions }).toEqual({ ...what(first), q: 6 });
    r.set({ boost: 'mate' });
    expect([r.extra()!.subject, r.extra()!.id === first.id]).toEqual(['mate', false]);
    r.set({ boost: 'none' });
    expect(r.extra()).toBeUndefined();
    r.set({ boost: 'ingles' });
    expect(r.plan().map(what)).toEqual(before);
    r.play(r.extra()!);
    for (const boost of ['none', 'mate', 'ingles']) {
      r.set({ boost });
      expect(r.study().filter(isBoostQuest).map(q => [q.subject, q.status])).toEqual([['ingles', 'done']]);
      expect(r.plan().map(what)).toEqual(before);
    }
    // its subject switched off: the open one goes
    const s = rig();
    s.set({ packs: Object.fromEntries(Object.keys(s.p().study.packs).filter(id => id.startsWith('ingles')).map(id => [id, []])) });
    expect(s.extra()).toBeUndefined();
  });

  it('the number changes during the day: raising adds one of the other kind, lowering takes an open one', () => {
    const r = rig();
    for (let d = 0; d < 3; d++) { for (const q of r.study()) r.play(q); moveDays(r.clock, 1, 9); expectOk(r.game.actions.tick()); }
    const plan = r.plan().map(what), ids = new Set(r.extras().map(q => q.id));
    expect(r.extras().map(q => q.mode)).toEqual(['learn', 'review']);
    // none begun: the one that stays is what one a day would be; the other comes back under a new id
    const [go, back] = r.extras();
    r.set({ boostLessons: 1 });
    const only = r.extras();
    expect(only).toHaveLength(1);
    expect([go!.id, back!.id]).toContain(only[0]!.id);
    r.set({ boostLessons: 2 });
    expect(r.extras().map(q => q.mode).sort()).toEqual(['learn', 'review']);
    expect(r.extras().filter(q => ids.has(q.id)).map(what)).toEqual([what(only[0]!)]);
    // one begun, whichever it is: it is the one that stays
    for (const mode of ['learn', 'review'] as const) {
      const s = rig();
      for (let d = 0; d < 3; d++) { for (const q of s.study()) s.play(q); moveDays(s.clock, 1, 9); expectOk(s.game.actions.tick()); }
      const mine = s.extras().find(q => q.mode === mode)!;
      s.play(mine, false);
      s.set({ boostLessons: 1 });
      expect(s.extras().map(what), mode).toEqual([what(mine)]);
      s.play(mine);
      s.set({ boostLessons: 2 }); // one finished: the other kind is added, once
      expect(s.extras().map(q => [q.mode, q.status]).sort()).toEqual([[mode, 'done'], [mode === 'learn' ? 'review' : 'learn', 'open']].sort());
      s.set({ boostLessons: 1 });
      expect(s.extras().map(q => q.status)).toEqual(['done']);
    }
    // the one on screen stays, whatever its kind
    for (const i of [0, 1]) {
      const s = rig(), mine = s.extras()[i]!;
      s.game.store.update(d => {
        d.profiles[s.pid]!.study.boostLessons = 1;
        replanStudyQuests(d as never, { ...s.game.env(), data: CATALOGS, learning: s.learning, now: s.clock.now(), rng: rng(), emit: () => {} } as unknown as Ctx, s.pid, { inUse: [mine.id] });
      });
      expect(s.extras().map(what)).toEqual([what(mine)]);
    }
    expect(r.plan().map(what)).toEqual(plan);
    // both done: nothing takes them back
    for (const q of r.extras()) r.play(q);
    const done = r.extras();
    for (const patch of [{ boostLessons: 1 }, { boost: 'mate' }, { boost: 'none' }, { boost: 'ingles', boostLessons: 2 }]) { r.set(patch); expect(r.extras()).toEqual(done); }
    expect(r.plan().map(what)).toEqual(plan);
  });

  it('another subject with one finished: it counts, and one of the new subject comes; an id is never used twice in the day', () => {
    const r = rig(), ids = new Set(r.extras().map(q => q.id)), plan = r.plan().map(what);
    r.play(r.extras()[0]!);
    for (const boost of ['mate', 'none', 'mate', 'ingles', 'none', 'ingles']) {
      const had = r.extras().map(q => q.id);
      r.set({ boost });
      expect(r.extras().map(q => [q.subject, q.status])).toEqual([['ingles', 'done'], ...(boost === 'none' ? [] : [[boost, 'open']])]);
      for (const q of r.extras()) if (!had.includes(q.id)) { expect(ids.has(q.id), q.id).toBe(false); ids.add(q.id); }
      expect(r.plan().map(what)).toEqual(plan);
    }
    moveDays(r.clock, 1, 9); expectOk(r.game.actions.tick());
    expect(r.extras().map(q => q.id)).toEqual([0, 1].map(n => `${r.p().day.day}:refuerzo:${n}`));
  });

  it('a day built when there was one: nothing moves until a re-plan, and then the second is added', () => {
    const r = rig();
    r.set({ boostLessons: 1 });
    r.game.store.update(d => { delete d.profiles[r.pid]!.study.boostLessons; });
    const was = r.study().map(what);
    expectOk(r.game.actions.tick()); expectOk(r.game.actions.offerPacks());
    expect(r.study().map(what)).toEqual(was);
    r.set({ questionsPerSession: 8 });
    expect(r.extras()).toHaveLength(2);
    expect(r.study().map(what)).toEqual(expect.arrayContaining(was));
  });

  it('random changes and lessons, half done or done: two at most, never a skill twice, an open one of the plan never moves', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const r = rig(), rnd = createRng(seed * 7919), ids = Object.keys(r.p().study.packs);
      for (let step = 0; step < 16; step++) {
        const tag = `seed ${seed} step ${step}`, open = r.study().filter(q => q.status === 'open'), roll = rnd.int(0, 8), was = r.study();
        if (roll <= 2 && open.length) { r.play(open[rnd.int(0, open.length - 1)]!, roll > 0); continue; }
        if (roll === 3) { moveDays(r.clock, 1, 9); expectOk(r.game.actions.tick()); }
        else if (roll === 4) r.set({ boost: ['none', 'ingles', 'mate', 'espanol'][rnd.int(0, 3)] });
        else if (roll === 8) r.set({ boostLessons: rnd.int(1, 2) });
        else if (roll === 5) r.set({ packs: { [ids[rnd.int(0, ids.length - 1)]!]: rnd.int(0, 1) ? 'all' : [] } });
        else r.set({ sessionsPerDay: rnd.int(0, 3) });
        const now = r.study(), skills = now.flatMap(q => q.skills);
        expect(now.filter(isBoostQuest).length, tag).toBeLessThanOrEqual(Math.max(boostCount(r.p()), roll === 3 ? 0 : was.filter(q => isBoostQuest(q) && q.status !== 'open').length));
        expect(new Set(skills).size, `${tag} ${skills.join()}`).toBe(skills.length);
        expect(new Set(now.map(q => q.id)).size, tag).toBe(now.length);
        if (roll === 4 || roll === 8) expect(now.filter(q => !isBoostQuest(q)), tag).toEqual(was.filter(q => !isBoostQuest(q)));
        for (const q of was.filter(x => x.status !== 'open' && roll !== 3)) expect(now.find(x => x.id === q.id), tag).toEqual(q);
      }
    }
  });

  it('while the content has not arrived the open ones wait; when their pack is gone they go', () => {
    const r = rig(), was = r.extras().map(what);
    r.learning.setPacks([]);
    r.set({ questionsPerSession: 7 });
    expect(r.extras().map(what)).toEqual(was);
    r.learning.setPacks(shippedPacks().filter(p => p.subject !== 'ingles'));
    expectOk(r.game.actions.offerPacks());
    expect(r.extra()).toBeUndefined();
  });

  it('two reviews of one unit do not share a name: the later one is called after its skill', () => {
    const skills = [...'abcdefgh'], pack = book({ units: [{ id: 'u', title: 'Los colores', skills: skills.map(k => ({ id: k, title: `Parte ${k}`, items: [1, 2, 3, 4].map(i => mcq(`${k}${i}`)) })) }] });
    const r = rig('peque', [pack]);
    r.set({ sessionsPerDay: 1 });
    for (const k of r.learning.lib.skillRefs('en').flatMap(ref => r.learning.lib.itemKeys(ref))) expectOk(r.game.actions.recordStudyAnswer(k, true, true));
    moveDays(r.clock, 9, 9); expectOk(r.game.actions.tick());
    const titles = r.study().map(q => q.title);
    expect(titles[0]).toBe('Repasa: Los colores');
    expect(titles.slice(1)).toEqual(r.extras().map(q => `Repasa: Parte ${q.skills[0]!.slice(-1)}`));
    expect([titles.length, new Set(titles).size]).toEqual([3, 3]);
  });

  it('pays like the others, even past the cap, and Día completo never needs them', () => {
    const r = rig();
    for (const q of r.plan()) expect(r.play(q)!.extra).toBe(false);
    const st = dayStatusOf(r.p(), r.p().day.day);
    expect(st).toMatchObject({ total: 5, done: 3, needed: 3, neededOpen: 0, extraOpen: 2, complete: true, ready: true });
    expect(sel.dayProgress(r.game.store.get(), r.game.env(), r.pid)).toMatchObject({ ready: true, ownOpen: 0 });
    // left open and never claimed: the history still remembers a whole day (the egg, the story)
    const day = r.p().day.day;
    expect(r.p().history[day]).toMatchObject({ studyDone: 3, studyTotal: 3 });
    expect(wholeDaySince({ ...r.p(), day: { ...r.p().day, day: addDays(day, -1) } }, day)).toBe(true);
    const pearls = r.p().wallet.pearls, out = r.play(r.extra()!)!;
    expect(out.extra).toBe(false);
    expect(out.reward.stars).toBe(CONFIG.study.stars);
    expect(r.p().wallet.pearls).toBeGreaterThanOrEqual(pearls + CONFIG.study.pearls);
    expect(r.p().history[day]).toMatchObject({ studyDone: 4, studyTotal: 4 });
    expect(r.play(r.extras()[1]!)!.reward.stars).toBe(CONFIG.study.stars);
    expect(r.p().history[day]).toMatchObject({ studyDone: 5, studyTotal: 5 });
    // the extra ones first, with the cap at 3: the three of the plan still pay
    const s = rig();
    expect([...s.extras(), ...s.plan()].map(q => s.play(q)!.extra)).toEqual([false, false, false, false, false]);
  });
});

describe('to another device', () => {
  it('a change arrives; a device that does not know it leaves it waiting instead of losing it', () => {
    const body = parseCommandBody({ t: 'study', boost: 'mate' })!;
    expect(body).toEqual({ t: 'study', boost: 'mate' });
    expect(parseCommandBody({ t: 'study', boost: 'musica' })).toBeNull();
    // the number alone says the same, and is cleaned like the rest
    const many = parseCommandBody({ t: 'study', boostLessons: 1, sessionsPerDay: 2 })!;
    expect(many).toEqual({ t: 'study', boostLessons: 1, sessionsPerDay: 2 });
    for (const odd of [0, 3, '2', true]) expect(parseCommandBody({ t: 'study', boostLessons: odd })).toBeNull();
    expect(JSON.parse(commandText(many)).v).toBe(SAVE_VERSION + 1);
    expect([isNewerCommand(commandText(many)), isNewerCommand(JSON.stringify({ t: 'study', boostLessons: 1, v: SAVE_VERSION + 2 }))]).toEqual([false, true]);
    expect(JSON.parse(commandText(parseCommandBody({ t: 'study', sessionsPerDay: 2 })!)).v).toBe(SAVE_VERSION);
    const text = commandText(body);
    // the versions online take up to half a version more (`now`, letters with a day) and would drop `boost`
    expect(Math.floor(JSON.parse(text).v)).toBeGreaterThan(SAVE_VERSION);
    expect(isNewerCommand(text)).toBe(false);
    expect(isNewerCommand(JSON.stringify({ t: 'study', sessionsPerDay: 2, v: SAVE_VERSION + 1 }))).toBe(true);
    expect(isNewerCommand(JSON.stringify({ t: 'study', boost: 'mate', v: SAVE_VERSION + 2 }))).toBe(true);
    const r = rig();
    const apply = (id: string, sent: string): boolean => {
      let applied = false;
      r.game.store.update(d => {
        d.cloud ??= emptyCloud('ABCDEFGHJK', [r.pid]);
        applied = applyCommand(d as never, { ...r.game.env(), data: CATALOGS, learning: r.learning, now: r.clock.now(), rng: rng(), emit: () => {} } as unknown as Ctx, r.pid, id, sent);
      });
      return applied;
    };
    expect([apply('c1', text), r.p().study.boost, r.extra()?.subject]).toEqual([true, 'mate', 'mate']);
    r.set({ boost: 'ingles' });
    expect([apply('c2', commandText(many)), r.p().study.boostLessons, r.extras().length, r.plan().length]).toEqual([true, 1, 1, 2]);
  });
});

it('what a parent reads', () => {
  expect(todayLine(3, 3, 2, ['ingles'])).toBe('Hoy: 3 lecciones + 1 de inglés en «Mi día».');
  expect(todayLine(3, 3, 2, ['ingles', 'ingles'])).toBe('Hoy: 3 lecciones + 2 de inglés en «Mi día».');
  expect(todayLine(3, 3, 2, ['mate', 'ingles'])).toBe('Hoy: 3 lecciones + 1 de matemáticas + 1 de inglés en «Mi día».');
  expect(todayLine(3, 3, 2)).toBe('Hoy: 3 lecciones en «Mi día».');
  expect(everyDayLine(1, ['mate'])).toBe('Cada día: 1 lección + 1 de matemáticas.');
  expect(everyDayLine(3, ['ingles', 'ingles'])).toBe('Cada día: 3 lecciones + 2 de inglés.');
  expect(boostToast('Luna', 'espanol', 1, true)).toBe('Luna: 1 lección más de español al día');
  expect(boostToast('Luna', 'ingles', 2, false)).toBe('Luna: 2 lecciones más de inglés desde mañana');
  expect(boostToast('Luna', 'none', 0, false)).toBe('Luna: sin refuerzo');
  expect(boostMeaning(2)).toMatch(/nuevo.*repasa/);
});
