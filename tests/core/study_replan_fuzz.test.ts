/**
 * Random days of a child and a parent (finish, leave half-way, pass, change lessons a day, questions,
 * packs, units, the family cap): after every re-plan finished lessons are untouched, the open lessons
 * still in the plan are kept (first by order, as many as needed; only their questions change), new
 * ones come after them with fresh ids and no skill dealt twice, the day is full whenever the planner
 * has more to give, and the same change twice changes nothing.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { createGame, createManualClock, type Game } from '../../src/core/game';
import type { ProfileId, SaveFile, StudyQuest } from '../../src/core/types';
import { correctAnswer, createLearning, type LearningEngine } from '../../src/core/learning';
import { createRng, seedFrom } from '../../src/core/util/rng';
import { studyQuestCount } from '../../src/core/quests';
import { localMs, MemoryStorage, expectOk } from '../integration/helpers';
import { shippedPacks } from '../learning/fixtures';

const AV = { species: 'conejito', fur: '#F2B880', belly: '#FFF3E2', accent: '#F49AC1', eyes: 'dot' } as const;
const START = localMs(2026, 12, 21, 9, 0);
interface Rig { game: Game; learning: LearningEngine; clock: ReturnType<typeof createManualClock>; pid: ProfileId }

function rig(stage: 'grande' | 'peque'): Rig {
  const learning = createLearning(shippedPacks());
  const clock = createManualClock(START);
  const game = createGame({ storage: new MemoryStorage(), data: CATALOGS, clock, seed: 5, scheduler: null, strict: true, learning });
  const pid = expectOk(game.actions.createProfile({ name: 'Mar', avatar: AV, stage }), 'createProfile');
  expectOk(game.actions.offerPacks(), 'offerPacks');
  // (the lessons of the plan alone: the "Refuerzo" has its own file, boost.test.ts)
  expectOk(game.actions.setStudyPlan(pid, { boost: 'none' }), 'setStudyPlan');
  return { game, learning, clock, pid };
}
const studyOf = (s: SaveFile, pid: ProfileId): StudyQuest[] =>
  s.profiles[pid]!.day.quests.filter((q): q is StudyQuest => q.kind === 'study' && q.day === s.profiles[pid]!.day.day);

function play(r: Rig, q: StudyQuest, finish: boolean, upTo = 999): void {
  const save = r.game.store.get();
  const plan = r.learning.buildSession(save.profiles[r.pid]!, q, r.game.env().day, createRng(seedFrom('lesson', q.id)));
  const run = r.learning.startRun(plan, { now: r.clock.now() });
  let n = 0;
  for (let guard = 0; guard < 500 && n < upTo; guard++) {
    const step = run.current();
    if (step.kind === 'done') break;
    r.clock.advance(3000);
    if (step.kind === 'teach') { run.next(r.clock.now()); continue; }
    const o = run.answer(correctAnswer(step.item.question), r.clock.now());
    if (o.record) expectOk(r.game.actions.recordStudyAnswer(o.record.key, o.record.ok, o.record.firstTry), 'rec');
    run.next(r.clock.now());
    n++;
  }
  if (finish) {
    for (let guard = 0; guard < 500; guard++) {
      const st = run.current();
      if (st.kind === 'done') break;
      if (st.kind === 'teach') { run.next(r.clock.now()); continue; }
      run.answer(correctAnswer(st.item.question), r.clock.now());
      run.next(r.clock.now());
    }
    expectOk(r.game.actions.finishStudy(q.id, r.learning.summarize(plan, run.answers(), run.startedAt, r.clock.now())), 'finishStudy');
  }
}

const inPlan = (s: SaveFile, pid: ProfileId, q: StudyQuest): boolean => {
  const sel = s.profiles[pid]!.study.packs[q.packId];
  if (sel === 'all') return true;
  return Array.isArray(sel) && q.skills.length > 0 && q.skills.every(ref => sel.includes(ref.split('/')[1]!));
};

describe('re-plans under random parent changes', () => {
  for (const stage of ['grande', 'peque'] as const) {
    it(`random parent changes keep invariants (${stage})`, () => {
      for (let seed = 1; seed <= 25; seed++) {
        const r = rig(stage);
        const rnd = createRng(seed * 7919);
        const packIds = Object.keys(r.game.store.get().profiles[r.pid]!.study.packs);
        const all = shippedPacks();
        for (let stepNo = 0; stepNo < 14; stepNo++) {
          const before = studyOf(r.game.store.get(), r.pid);
          const beforeJson = JSON.parse(JSON.stringify(before)) as StudyQuest[];
          const action = rnd.int(0, 9);
          const openNow = before.filter(q => q.status === 'open').sort((a, b) => a.order - b.order);
          if (action <= 1 && openNow.length) { play(r, openNow[rnd.int(0, openNow.length - 1)]!, true); continue; }
          if (action === 2 && openNow.length) { play(r, openNow[rnd.int(0, openNow.length - 1)]!, false, rnd.int(1, 5)); continue; }
          if (action === 3 && openNow.length) { r.game.actions.passQuest(openNow[rnd.int(0, openNow.length - 1)]!.id); continue; }
          if (action === 4) { r.game.actions.setOptions({ maxStudyQuestsPerDay: rnd.int(0, 5) }); }
          const patch: Record<string, unknown> = {};
          const kind = rnd.int(0, 3);
          if (kind === 0) patch.sessionsPerDay = rnd.int(0, 5);
          else if (kind === 1) patch.questionsPerSession = rnd.int(4, 20);
          else if (kind === 2) {
            const id = packIds[rnd.int(0, packIds.length - 1)]!;
            const pk = all.find(p => p.id === id)!;
            const roll = rnd.int(0, 2);
            patch.packs = { [id]: roll === 0 ? 'all' : roll === 1 ? [] : pk.units.filter(() => rnd.int(0, 1)).map(u => u.id) };
          } else { patch.sessionsPerDay = rnd.int(1, 5); patch.questionsPerSession = rnd.int(4, 20); }
          const res = r.game.actions.setStudyPlan(r.pid, patch as never);
          if (!res.ok) continue;
          const s = r.game.store.get();
          const p = s.profiles[r.pid]!;
          const after = studyOf(s, r.pid);
          const tag = `seed ${seed} step ${stepNo} ${JSON.stringify(patch)}`;
          // finished never change
          for (const f of beforeJson.filter(q => q.status !== 'open')) expect(after.find(q => q.id === f.id), tag).toEqual(f);
          const finished = after.filter(q => q.status !== 'open');
          const open = after.filter(q => q.status === 'open').sort((a, b) => a.order - b.order);
          const total = studyQuestCount(s, p);
          expect(finished.length + open.length <= Math.max(total, finished.length), tag).toBe(true);
          // open ones in plan kept, first by order, as many as needed
          const need = Math.max(0, total - finished.length);
          const expectKept = beforeJson.filter(q => q.status === 'open').sort((a, b) => a.order - b.order).filter(q => inPlan(s, r.pid, q)).slice(0, need);
          for (const k of expectKept) {
            const now = after.find(q => q.id === k.id);
            expect(now, tag).toBeTruthy();
            expect({ ...now!, questions: 0 }, tag).toEqual({ ...k, questions: 0 });
          }
          // removed open ones are exactly the others
          for (const q of beforeJson.filter(q => q.status === 'open' && !expectKept.some(k => k.id === q.id))) {
            const now = after.find(x => x.id === q.id);
            if (now) expect(JSON.stringify({ ...now, questions: 0, order: 0, title: '' }) === JSON.stringify({ ...q, questions: 0, order: 0, title: '' }), `${tag} reused id ${q.id} for same target?`).toBe(false);
          }
          // open ones all have the plan's questions
          for (const q of open) expect(q.questions, tag).toBe(Math.min(20, Math.max(4, p.study.questionsPerSession)));
          // ids unique
          expect(new Set(after.map(q => q.id)).size, tag).toBe(after.length);
          // new after kept in order
          const fresh = open.filter(q => !expectKept.some(k => k.id === q.id));
          const maxKept = Math.max(-1, ...finished.map(q => q.order), ...expectKept.map(q => q.order));
          for (const q of fresh) expect(q.order, tag).toBeGreaterThan(maxKept);
          // no skill twice in today's lessons (open)
          const skills = open.flatMap(q => q.skills);
          expect(new Set(skills).size, tag).toBe(skills.length);
          // open don't repeat finished skills of a pack still in plan (unless the finished was not in plan when dealt)
          const finSkills = new Set(finished.flatMap(q => q.skills));
          for (const q of fresh) for (const ref of q.skills) expect(finSkills.has(ref), `${tag} fresh repeats finished ${ref}`).toBe(false);
          // short of total only if the planner has nothing more
          if (finished.length + open.length < total) {
            const more = r.learning.planStudyTargets(p, s.profiles[r.pid]!.day.day, createRng(seedFrom('study', p.day.day, p.id)), 1, [...finished.filter(q => !q.result), ...open]);
            expect(more.filter(t => !after.some(q => q.packId === t.packId && q.skills.join() === t.skills.join())), `${tag} could deal more`).toEqual([]);
          }
          // same call again changes nothing
          const snap = JSON.stringify(studyOf(r.game.store.get(), r.pid));
          r.game.actions.setStudyPlan(r.pid, patch as never);
          expect(JSON.stringify(studyOf(r.game.store.get(), r.pid)), `${tag} second call`).toBe(snap);
        }
      }
    });
  }
});
