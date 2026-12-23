/**
 * Re-plans during the day and the turns of finished lessons: a finished lesson takes its turn once
 * (from the history, or handed over when the history does not show it), and the open lessons kept
 * are the first ones by `order`, whatever their place in the quest list.
 */
import { describe, expect, it } from 'vitest';
import type { SessionResult, StudyQuest } from '../../src/core/types';
import { createLearning } from '../../src/core/learning';
import { finishStudy, offerAndPlan, setStudyPlan } from '../../src/core/quests';
import { createHarness, prof, type Harness } from './fixtures';
import { shippedPacks } from '../learning/fixtures';
import { addDays } from '../../src/core/util/time';

function rig(): Harness {
  const learning = createLearning(shippedPacks());
  const h = createHarness({ profiles: 1, learning });
  // (the lessons of the plan alone: the "Refuerzo" has its own file, boost.test.ts)
  h.run(s => { s.family.options.maxStudyQuestsPerDay = 5; s.profiles[h.pid()]!.study.boost = 'none'; });
  // offer the packs (the day's study quests are planned now), then give the player some history:
  // every skill of the first two units seen, due today, so each pack has several lessons to deal
  h.run((s, ctx) => offerAndPlan(s, ctx, h.pid()));
  h.run((s, ctx) => {
    const p = s.profiles[h.pid()]!;
    for (const id of Object.keys(p.study.packs)) {
      for (const unit of learning.lib.pack(id)?.units.slice(0, 2) ?? []) {
        for (const skill of unit.skills) {
          for (const k of learning.lib.itemKeys(`${id}/${unit.id}/${skill.id}`)) {
            p.learning.items[k] = { box: 2, due: addDays(ctx.day, -1), seen: 1, right: 1, wrong: 0, run: 1, last: 0 };
          }
        }
      }
    }
  });
  // the lessons planned before that history existed could not be dealt the same way again: only
  // the first one stays, the others are dealt (and dealt again) with the history in place
  expect(h.run((s, ctx) => setStudyPlan(s, ctx, h.pid(), { sessionsPerDay: 1 })).ok).toBe(true);
  return h;
}
const study = (h: Harness): StudyQuest[] =>
  prof(h).day.quests.filter((q): q is StudyQuest => q.kind === 'study' && q.day === prof(h).day.day);
const open = (h: Harness) => study(h).filter(q => q.status === 'open').sort((a, b) => a.order - b.order);
const plan = (h: Harness, patch: object) => {
  const r = h.run((s, ctx) => setStudyPlan(s, ctx, h.pid(), patch));
  expect(r.ok).toBe(true);
};
const what = (q: StudyQuest) => [q.packId, q.mode, q.skills.join(',')].join('|');
/** Finish a lesson without answers: its turn is used, the items stay as they were. */
function finishBare(h: Harness, q: StudyQuest): SessionResult {
  const result: SessionResult = {
    id: `s_${q.day}_${q.packId}_t${q.order}`, packId: q.packId, skills: q.skills.slice(), mode: q.mode,
    startedAt: h.now - 60_000, endedAt: h.now, total: 0, firstTry: 0, stars: 2, answers: [],
  };
  expect(h.run((s, ctx) => finishStudy(s, ctx, h.pid(), q.id, result)).ok).toBe(true);
  return result;
}

describe('re-plans and the turns of finished lessons', () => {
  it('a finished lesson takes its turn once: the lessons added back are the ones removed', () => {
    const h = rig();
    plan(h, { sessionsPerDay: 4 });
    const four = open(h);
    expect(four).toHaveLength(4);
    expect(new Set(four.map(q => q.packId)).size).toBeGreaterThan(1);
    plan(h, { sessionsPerDay: 2 });
    finishBare(h, four[0]!);
    plan(h, { sessionsPerDay: 4 });
    expect(open(h).map(what)).toEqual(four.slice(1).map(what));
  });

  it('a finished lesson whose result left the history is handed over: same lessons added back', () => {
    const h = rig();
    plan(h, { sessionsPerDay: 4 });
    const four = open(h);
    plan(h, { sessionsPerDay: 2 });
    const res = finishBare(h, four[0]!);
    // the history no longer holds it (as when the shelf of planned lessons is full)
    h.run(s => { const l = s.profiles[h.pid()]!.learning; l.sessions = l.sessions.filter(x => x.id !== res.id); });
    plan(h, { sessionsPerDay: 4 });
    expect(open(h).map(what)).toEqual(four.slice(1).map(what));
  });

  it('the open lessons kept are the first by order, not by their place in the list', () => {
    const h = rig();
    plan(h, { sessionsPerDay: 3 });
    const three = open(h);
    h.run(s => { s.profiles[h.pid()]!.day.quests.reverse(); });
    plan(h, { sessionsPerDay: 1 });
    expect(open(h).map(q => q.id)).toEqual([three[0]!.id]);
  });
});
