/**
 * Six-week vacation pacing for one family of three (Luna, Sol, Mar), 5 seeds per scenario.
 *
 * HOW TO RUN (repository root; not part of `npm test`, takes about a minute on one core):
 *
 *   npm run sim:pacing        (= npx vitest run --config tools/sim/vitest.config.ts --maxWorkers=1)
 *
 * Output in tools/sim/out/ (not committed; override the folder with SHIMU_SIM_OUT=/some/dir):
 *   data.json     raw day-by-day records of every run + the summaries
 *   tables.md     the summary tables (medians and ranges over seeds)
 *   catalog.json  static catalog numbers for hand arithmetic
 *
 * Scenarios (see pacing.ts for the players and the stand-ins; tools/sim/README.md for how to read them):
 *   real     READ THIS ONE FIRST. Base players, but they learn with practice, buy up to 3 things a
 *            day, send a Cariñito to every sibling, and Luna explores her newest side island
 *   base     Luna typical, Sol eager, Mar grande; one shop purchase a day (the policy as written)
 *   light    Luna plays 4 days a week, tasks 0.6, one lesson (plan 1); Sol and Mar as in base
 *   premios  base players; the parent turns on the suggested Premios; each child buys one
 *            200-pearl Premio a week before anything else
 *   greedy   base players; repeat "buy the most expensive new thing she can afford" while
 *            something is affordable (bounds how fast the shops run dry)
 *   pass     base, but Luna uses her one "Hoy no" when one quest is all that stops ¡Día completo!
 *   mar3     base, but Mar keeps the default plan (3 lessons a day) and does all three
 *   collector  real, but Luna collects everything: every find on every island she has, every
 *            tree, every day (Tito's daily basket decides how much of it turns into pearls)
 *   collector_nobasket  the same, with Tito's basket switched off for the run (the rule before
 *            the basket existed): a counterfactual to size the basket, not the game as it is
 * Parents: approve pending quests every morning; no bonus stars and no letter gifts.
 */
import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LUNA, LUNA_COLLECTOR, LUNA_LIGHT, LUNA_PASS, LUNA_REAL, MAR, MAR_PLAN3, MAR_REAL, SOL, SOL_REAL, runScenario, type RunResult, type Scenario } from './pacing';
import { CONFIG } from '../../src/core/config';
import { markdown, staticSupply, summarizePlayer, teamMilestones } from './analyze';
import { catalogNumbers } from './catalog';

const OUT = process.env.SHIMU_SIM_OUT ?? fileURLToPath(new URL('./out', import.meta.url));
const SEEDS = [1, 2, 3, 4, 5];
const DAYS = 42;

const SCENARIOS: Scenario[] = [
  { id: 'real', label: 'learn with practice, up to 3 purchases a day, Cariñito to every sibling, Luna explores', players: [LUNA_REAL, SOL_REAL, MAR_REAL], policy: 'items', days: DAYS, keep: 30, buy: 'one' },
  { id: 'base', label: 'Luna typical, Sol eager, Mar grande; one purchase a day', players: [LUNA, SOL, MAR], policy: 'items', days: DAYS, keep: 30, buy: 'one' },
  { id: 'light', label: 'Luna light (4 days a week, tasks 0.6, 1 lesson)', players: [LUNA_LIGHT, SOL, MAR], policy: 'items', days: DAYS, keep: 30, buy: 'one' },
  { id: 'premios', label: 'Premios on: one 200-pearl Premio a week first', players: [LUNA, SOL, MAR], policy: 'premios', days: DAYS, keep: 30, buy: 'one' },
  { id: 'greedy', label: 'buys every new thing she can afford each day', players: [LUNA, SOL, MAR], policy: 'items', days: DAYS, keep: 30, buy: 'all' },
  { id: 'pass', label: 'Luna uses "Hoy no" on the last leftover quest', players: [LUNA_PASS, SOL, MAR], policy: 'items', days: DAYS, keep: 30, buy: 'one' },
  { id: 'mar3', label: 'Mar on the default plan (3 lessons a day, does all)', players: [LUNA, SOL, MAR_PLAN3], policy: 'items', days: DAYS, keep: 30, buy: 'one' },
  { id: 'collector', label: 'real, Luna collects every find and tree on every island she has', players: [LUNA_COLLECTOR, SOL_REAL, MAR_REAL], policy: 'items', days: DAYS, keep: 30, buy: 'one' },
  { id: 'collector_nobasket', label: 'collector with Tito\'s basket off (counterfactual: the rule before the basket)', players: [LUNA_COLLECTOR, SOL_REAL, MAR_REAL], policy: 'items', days: DAYS, keep: 30, buy: 'one' },
];

/** Counterfactual scenarios: a CONFIG value changed for their runs only (restored right after). */
const OVERRIDES: Record<string, () => () => void> = {
  collector_nobasket: () => {
    const prices = CONFIG.prices as { sellPearlsPerDay: number };
    const was = prices.sellPearlsPerDay;
    prices.sellPearlsPerDay = Number.MAX_SAFE_INTEGER;
    return () => { prices.sellPearlsPerDay = was; };
  },
};

describe('six-week pacing (real core, catalogs, islands, learning engine)', () => {
  const byScenario: Record<string, { label: string; runs: RunResult[] }> = {};

  for (const sc of SCENARIOS) {
    it(`${sc.id}: ${sc.label}`, () => {
      const restore = OVERRIDES[sc.id]?.();
      let runs: RunResult[], again: RunResult;
      try {
        runs = SEEDS.map(seed => runScenario(sc, seed));
        again = runScenario(sc, SEEDS[0]);
      } finally { restore?.(); }
      for (const r of runs) expect(r.reconcileErrors).toEqual([]);
      // deterministic by seed
      expect(JSON.stringify(again)).toBe(JSON.stringify(runs[0]));
      byScenario[sc.id] = { label: sc.label, runs };
    });
  }

  it('writes data.json and tables.md', () => {
    mkdirSync(OUT, { recursive: true });
    const summaries: Record<string, unknown> = {};
    for (const [id, { label, runs }] of Object.entries(byScenario)) {
      summaries[id] = {
        label,
        team: teamMilestones(runs),
        players: Object.fromEntries(Object.keys(runs[0].players).map(n => [n, summarizePlayer(runs, n)])),
      };
    }
    writeFileSync(`${OUT}/data.json`, JSON.stringify({ generated: 'tools/sim/pacing.sim.test.ts', seeds: SEEDS, days: DAYS, static: staticSupply(), summaries, runs: byScenario }));
    writeFileSync(`${OUT}/tables.md`, markdown(byScenario));
    writeFileSync(`${OUT}/catalog.json`, JSON.stringify(catalogNumbers(), null, 1));
  });
});
