/**
 * The lesson planner over six weeks: the `real` scenario of pacing.sim.test.ts (same players, same
 * seeds, so the same runs), measured for study pacing only.
 *
 * HOW TO RUN (repository root; not part of `npm test`, about 15 s):
 *
 *   npx vitest run --config tools/sim/vitest.config.ts --maxWorkers=1 tools/sim/planner.sim.test.ts
 *
 * Writes `planner.md` to tools/sim/out/ (or SHIMU_SIM_OUT). It adds what tables.md does not show:
 *   - due items at the start of each day (the review backlog), per player: max and by week;
 *   - new items met per week, weeks with no new item while unseen items remain;
 *   - lessons per subject per week, the longest gap (days) between two lessons of one subject;
 *   - days on which the planner offered fewer lessons than the plan.
 *
 * The due count is read from the profile the game hands to `planStudyTargets` when it builds the
 * day (a read-only wrapper around the real learning engine: nothing is written, the plan is the
 * engine's own).
 */
import { describe, expect, it, vi } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Profile } from '../../src/core/types';

/** Per run: player name → day → items due at the first plan of that day (per subject too). */
const dueLog: Map<string, { total: number; bySubject: Record<string, number> }> = new Map();
let runTag = '';

vi.mock('../../src/core/learning', async importOriginal => {
  const real = await importOriginal<typeof import('../../src/core/learning')>();
  return {
    ...real,
    createLearning: (packs?: Parameters<typeof real.createLearning>[0]) => {
      const engine = real.createLearning(packs);
      const plan = engine.planStudyTargets.bind(engine);
      engine.planStudyTargets = (profile: Profile, day, rng, count, taken) => {
        const key = `${runTag}|${profile.name}|${day}`;
        if (!dueLog.has(key)) {
          const bySubject: Record<string, number> = {};
          let total = 0;
          for (const [packId, units] of Object.entries(profile.study?.packs ?? {})) {
            if (Array.isArray(units) && units.length === 0) continue;
            const pack = engine.lib.pack(packId);
            if (!pack) continue;
            for (const ref of engine.lib.skillRefs(packId, units)) {
              for (const k of engine.lib.itemKeys(ref)) {
                if (real.isDue(profile.learning.items[k], day)) { total++; bySubject[pack.subject] = (bySubject[pack.subject] ?? 0) + 1; }
              }
            }
          }
          dueLog.set(key, { total, bySubject });
        }
        return plan(profile, day, rng, count, taken);
      };
      return engine;
    },
  };
});

const { LUNA_REAL, MAR_REAL, SOL_REAL, runScenario } = await import('./pacing');
type RunResult = ReturnType<typeof runScenario>;

const OUT = process.env.SHIMU_SIM_OUT ?? fileURLToPath(new URL('./out', import.meta.url));
const SEEDS = [1, 2, 3, 4, 5];
const DAYS = 42;
const WEEKS = Math.ceil(DAYS / 7);

const med = (a: number[]) => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
const fmt = (a: number[]) => { const lo = Math.min(...a), hi = Math.max(...a); return lo === hi ? `${lo}` : `${med(a)} (${lo}–${hi})`; };

interface PlayerStats {
  plan: number;
  subjects: string[];
  lessons: Record<string, number[]>; // subject → per week
  learn: number[];
  newItems: number[];
  dueMax: number;
  dueWeekMax: number[];
  unseen21: number; unseen42: number; total: number;
  shortPlanned: number; shortDone: number;
  weeksNoNew: number; weeksNoLearn: number;
  longestGap: Record<string, number>;
}

function playerStats(run: RunResult, tag: string, name: string, plan: number, subjectOf: (packId: string) => string): PlayerStats {
  const days = run.players[name].days;
  const lessons: Record<string, number[]> = {};
  const learn = Array(WEEKS).fill(0), newItems = Array(WEEKS).fill(0), dueWeekMax = Array(WEEKS).fill(0);
  const lastDay: Record<string, number> = {}, longestGap: Record<string, number> = {};
  let shortPlanned = 0, shortDone = 0, dueMax = 0;
  const subjects = new Set<string>();
  days.forEach((d, i) => {
    const w = Math.floor(i / 7);
    for (const t of d.study.titles) {
      const packId = t.slice(1).split(':')[0];
      subjects.add(subjectOf(packId));
    }
    for (const t of d.study.titles) {
      if (!t.startsWith('+')) continue;
      const s = subjectOf(t.slice(1).split(':')[0]);
      (lessons[s] ??= Array(WEEKS).fill(0))[w]++;
      longestGap[s] = Math.max(longestGap[s] ?? 0, i - (lastDay[s] ?? -1) - 1);
      lastDay[s] = i;
      if (t.includes(':Aprende')) learn[w]++;
    }
    const prevFresh = i === 0 ? d.study.freshTotal : days[i - 1].study.freshLeft;
    newItems[w] += prevFresh - d.study.freshLeft;
    if (d.study.planned < plan) shortPlanned++;
    if (d.played && d.study.done < plan) shortDone++;
    const due = dueLog.get(`${tag}|${name}|${d.date}`)?.total ?? 0;
    dueMax = Math.max(dueMax, due);
    dueWeekMax[w] = Math.max(dueWeekMax[w], due);
  });
  for (const s of subjects) {
    lessons[s] ??= Array(WEEKS).fill(0);
    longestGap[s] = Math.max(longestGap[s] ?? 0, days.length - (lastDay[s] ?? -1) - 1);
  }
  let weeksNoNew = 0, weeksNoLearn = 0;
  for (let w = 0; w < WEEKS; w++) {
    const startFresh = w === 0 ? days[0].study.freshTotal : days[w * 7 - 1].study.freshLeft;
    if (startFresh > 0 && newItems[w] === 0) weeksNoNew++;
    if (startFresh > 0 && learn[w] === 0) weeksNoLearn++;
  }
  return {
    plan, subjects: [...subjects].sort(), lessons, learn, newItems, dueMax, dueWeekMax,
    unseen21: days[20].study.freshLeft, unseen42: days[DAYS - 1].study.freshLeft, total: days[0].study.freshTotal,
    shortPlanned, shortDone, weeksNoNew, weeksNoLearn, longestGap,
  };
}

describe('lesson planner over six weeks (real scenario)', () => {
  it('measures the real scenario and writes planner.md', async () => {
    const { createLearning } = await import('../../src/core/learning');
    const { shippedPacks } = await import('./pacing');
    const lib = createLearning(shippedPacks()).lib;
    const subjectOf = (packId: string) => lib.pack(packId)?.subject ?? packId;
    const players = [LUNA_REAL, SOL_REAL, MAR_REAL];
    const sc = { id: 'real', label: 'real', players, policy: 'items' as const, days: DAYS, keep: 30, buy: 'one' as const };
    const stats: Record<string, PlayerStats[]> = {};
    for (const seed of SEEDS) {
      runTag = `real|${seed}`;
      const run = runScenario(sc, seed);
      expect(run.reconcileErrors).toEqual([]);
      for (const p of players) (stats[p.name] ??= []).push(playerStats(run, runTag, p.name, p.plan ?? 3, subjectOf));
    }
    const lines: string[] = ['# Lesson planner, real scenario (5 seeds; median (min–max))', ''];
    for (const p of players) {
      const ss = stats[p.name];
      const subjects = [...new Set(ss.flatMap(s => s.subjects))].sort();
      lines.push(`## ${p.name} (plan ${ss[0].plan} lessons a day)`, '');
      lines.push(`| | ${Array.from({ length: WEEKS }, (_, w) => `w${w + 1}`).join(' | ')} | 42 d |`);
      lines.push(`|---|${'---|'.repeat(WEEKS + 1)}`);
      for (const s of subjects) {
        lines.push(`| lessons: ${s} | ${Array.from({ length: WEEKS }, (_, w) => fmt(ss.map(x => x.lessons[s]?.[w] ?? 0))).join(' | ')} | ${fmt(ss.map(x => (x.lessons[s] ?? []).reduce((a, b) => a + b, 0)))} |`);
      }
      lines.push(`| "Aprende" done | ${Array.from({ length: WEEKS }, (_, w) => fmt(ss.map(x => x.learn[w]))).join(' | ')} | ${fmt(ss.map(x => x.learn.reduce((a, b) => a + b, 0)))} |`);
      lines.push(`| new items met | ${Array.from({ length: WEEKS }, (_, w) => fmt(ss.map(x => x.newItems[w]))).join(' | ')} | ${fmt(ss.map(x => x.newItems.reduce((a, b) => a + b, 0)))} |`);
      lines.push(`| due at day start (week max) | ${Array.from({ length: WEEKS }, (_, w) => fmt(ss.map(x => x.dueWeekMax[w]))).join(' | ')} | ${fmt(ss.map(x => x.dueMax))} |`);
      lines.push('');
      lines.push(`- unseen items: day 21 ${fmt(ss.map(x => x.unseen21))}, day 42 ${fmt(ss.map(x => x.unseen42))} (of ${ss[0].total})`);
      lines.push(`- longest gap between two lessons of a subject (days): ${subjects.map(s => `${s} ${fmt(ss.map(x => x.longestGap[s] ?? DAYS))}`).join(', ')}`);
      lines.push(`- days with fewer lessons planned than the plan: ${fmt(ss.map(x => x.shortPlanned))}; days played with fewer done: ${fmt(ss.map(x => x.shortDone))}`);
      lines.push(`- weeks with unseen items left but no new item met: ${fmt(ss.map(x => x.weeksNoNew))}; with no "Aprende" done: ${fmt(ss.map(x => x.weeksNoLearn))}`);
      lines.push('');
    }
    mkdirSync(OUT, { recursive: true });
    writeFileSync(`${OUT}/planner.md`, lines.join('\n'));
    writeFileSync(`${OUT}/planner.json`, JSON.stringify(stats));
  });
});
