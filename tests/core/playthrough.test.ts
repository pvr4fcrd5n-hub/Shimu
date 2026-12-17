/**
 * Three weeks of winter break for both twins, through the public functions only. Guards the
 * invariants that matter for the kids: nothing negative, no duplicates from boxes, Cayo Coral on
 * day 2, the save survives migrate and export/import unchanged.
 */
import { describe, expect, it } from 'vitest';
import { addTask, type TaskInput } from '../../src/core/family';
import { claimDailyGift, claimDayComplete, completeLifeQuest, ensureDay, islandEvent, type IslandWorldEvent } from '../../src/core/quests';
import { talk, gift } from '../../src/core/friends';
import { openBox } from '../../src/core/boxes';
import { collectFind, shakeTree, hitPinata } from '../../src/core/world';
import { sendCarinito, claimLetterGift } from '../../src/core/mail';
import { claimTeamMilestone, claimableMilestones } from '../../src/core/team';
import { migrate } from '../../src/core/save/migrations';
import { exportCode, importCode } from '../../src/core/save/persist';
import type { IslandQuest } from '../../src/core/types';
import { createHarness, localMs, prof, type Harness } from './fixtures';

const task = (title: string, effort: 1 | 2 | 3): TaskInput => ({ title, icon: 'star', category: 'hogar', effort, schedule: { kind: 'daily' } });

function eventFor(q: IslandQuest): IslandWorldEvent | null {
  const g = q.goal;
  switch (g.type) {
    case 'collect': return { type: 'collect', tag: g.tag };
    case 'water': return { type: 'water' };
    case 'shake': return { type: 'shake' };
    case 'visit': return { type: 'visit', spot: g.spot };
    case 'emote': return { type: 'emote', npc: g.npc };
    case 'wear': return { type: 'wear', slot: g.slot ?? 'head', item: 'st_cap' };
    default: return null; // talk / deliver are driven through talk() and gift()
  }
}

function playDay(h: Harness, i: number): void {
  const pid = h.pid(i);
  h.run((s, ctx) => ensureDay(s, ctx, pid));
  h.run((s, ctx) => claimDailyGift(s, ctx, pid));
  for (const q of prof(h, i).day.quests.filter(x => x.kind === 'life' && x.status === 'open')) {
    expect(h.run((s, ctx) => completeLifeQuest(s, ctx, pid, q.id)).ok).toBe(true);
  }
  expect(h.run((s, ctx) => claimDayComplete(s, ctx, pid)).ok).toBe(true);
  h.run((s, ctx) => talk(s, ctx, pid, 'tula'));
  h.run((s, ctx) => talk(s, ctx, pid, 'tito'));
  for (const q of prof(h, i).day.quests.filter((x): x is IslandQuest => x.kind === 'island' && x.status === 'open')) {
    if (q.goal.type === 'deliver') {
      h.run(s => { const p = s.profiles[pid]; p.inventory.cupcake = (p.inventory.cupcake ?? 0) + 1; });
      h.run((s, ctx) => gift(s, ctx, pid, 'tula', 'cupcake'));
      continue;
    }
    const ev = eventFor(q);
    for (let k = 0; ev && k < q.target; k++) h.run((s, ctx) => islandEvent(s, ctx, pid, ev));
  }
  for (let t = 0; t < 5; t++) h.run((s, ctx) => shakeTree(s, ctx, pid, `tree_${t}`, 'apple'));
  for (let f = 0; f < 6; f++) h.run((s, ctx) => collectFind(s, ctx, pid, `spawn_${f}`, ['shell_a', 'shell_b', 'bug_a', 'daisy'], 0.8));
  h.run((s, ctx) => hitPinata(s, ctx, pid));
  h.run((s, ctx) => sendCarinito(s, ctx, pid, h.pid(1 - i)));
  for (const l of prof(h, i).mailbox.filter(x => !x.claimed)) h.run((s, ctx) => claimLetterGift(s, ctx, pid, l.id));
  for (const m of h.run((s, ctx) => claimableMilestones(s, ctx, pid))) h.run((s, ctx) => claimTeamMilestone(s, ctx, pid, m));
  while (prof(h, i).boxes.length) {
    const id = prof(h, i).boxes[0].id;
    const r = h.run((s, ctx) => openBox(s, ctx, pid, id));
    if (!r.ok) throw new Error(r.error);
  }
}

describe('three-week playthrough', () => {
  it('keeps every invariant', () => {
    const h = createHarness({ profiles: 2, now: localMs(2026, 12, 19, 9) });
    for (const [t, e] of [['Tender la cama', 1], ['Leer', 2], ['Recoger', 2], ['Ayudar', 3]] as const) h.run((s, ctx) => addTask(s, ctx, task(t, e)));

    const starsByDay: number[] = [];
    let coralDay = -1;
    for (let d = 0; d < 21; d++) {
      for (const i of [0, 1]) playDay(h, i);
      const p = prof(h, 0);
      starsByDay.push(p.history[p.day.day].stars);
      if (coralDay < 0 && p.islands.unlocked.includes('coral')) coralDay = d + 1;
      for (const pid of h.save.order) {
        const x = h.save.profiles[pid];
        expect(x.wallet.pearls).toBeGreaterThanOrEqual(0);
        expect(Object.values(x.inventory).every(n => n > 0)).toBe(true);
      }
      h.advanceDays(1);
    }

    const p = prof(h, 0);
    // 4 mixed tasks (1+2+2+3 stars) + Día completo = 9 stars a day
    expect(starsByDay.every(s => s === 9)).toBe(true);
    expect(coralDay).toBe(2);
    expect(p.islands.unlocked).toContain('bosque');
    expect(p.streak.current).toBe(21);
    // outfit pieces are never duplicated by boxes
    const outfits = Object.entries(p.inventory).filter(([id]) => h.data.items[id]?.kind === 'outfit');
    expect(outfits.every(([, n]) => n === 1)).toBe(true);
    expect(p.level).toBeGreaterThanOrEqual(10);

    // the save is a fixed point of migrate, and survives a backup code
    const plain = JSON.parse(JSON.stringify(h.save));
    expect(migrate(plain, 0)).toEqual(plain);
    const back = importCode(exportCode(h.save), 0);
    expect(back.ok && back.value).toEqual(plain);
  });
});
