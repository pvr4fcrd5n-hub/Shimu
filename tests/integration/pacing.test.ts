/**
 * 21 days of winter break (Dec 19 – Jan 8) through `createGame` with the real catalogs: the design's
 * pacing targets (§10) checked against simulated kids (see sim.ts for the play styles), with
 * day-by-day tables and income breakdowns printed as test output. This simulation plays home tasks
 * only (no lessons), so it is held to `CONFIG.pacing.tasksOnly`; the with-lessons targets come from
 * the six-week simulation (tools/sim).
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { CONFIG } from '../../src/core/config';
import { avg, EAGER, LIGHT, POOL_SIZE, report, simulate, summary, TYPICAL } from './sim';

const data = CATALOGS;
const P = CONFIG.pacing.tasksOnly;

describe('21-day pacing: typical + light twins (real catalogs)', () => {
  const { t, pa, pb, A: T, B: L, minPearls } = simulate(TYPICAL, LIGHT);
  console.log(`\n${report('typical kid', T)}\n\n${report('light kid', L)}\n\n${summary('typical', T)}\n${summary('light', L)}\n`);
  const full = T.rows;

  it('typical: 9 stars every day (4 mixed tasks + Día completo)', () => {
    expect(full.every(r => r.dayStars === P.starsPerDay)).toBe(true);
  });

  it('typical: Cayo Coral on day 2, Bosque Susurro around day 5 (±1)', () => {
    expect(T.unlockDay.coral).toBe(CONFIG.pacing.coralByDay);
    expect(Math.abs(T.unlockDay.bosque - P.bosqueAroundDay)).toBeLessThanOrEqual(1);
  });

  it('typical: level 9 around day 7 and 15 around day 21 (±1 level)', () => {
    expect(Math.abs(full[P.level9AroundDay - 1].level - 9)).toBeLessThanOrEqual(1);
    expect(Math.abs(full[P.level15AroundDay - 1].level - 15)).toBeLessThanOrEqual(1);
  });

  it('typical: about 155 XP a day without lessons (±20%)', () => {
    const xp = avg(full, r => r.dayXp);
    expect(xp).toBeGreaterThan(P.xpPerDay * 0.8);
    expect(xp).toBeLessThan(P.xpPerDay * 1.2);
  });

  // The old 150 target predated lessons and the piñata; the design's own reward table pays ~265 a
  // day without lessons (quests ~58, finds sold ~66 — under Tito's 120-a-day basket —, boxes ~41,
  // Aventuras ~22, collections ~16, …). The target was moved to what the design pays.
  it('typical: about 265 pearls a day without lessons (±15%); selling stays under Tito\'s basket', () => {
    const pearls = avg(full, r => r.income);
    expect(pearls).toBeGreaterThan(P.pearlsPerDay * 0.85);
    expect(pearls).toBeLessThan(P.pearlsPerDay * 1.15);
  });

  // The old 55–65 estimate left out heart-level boxes and team-milestone boxes; the target now
  // counts them (the six-week simulation's typical child: 73, this one: ~81).
  it('typical: box pieces in 21 days inside the target range', () => {
    const [lo, hi] = CONFIG.pacing.boxPiecesIn21Days;
    expect(T.boxPieces).toBeGreaterThanOrEqual(lo);
    expect(T.boxPieces).toBeLessThanOrEqual(hi);
  });

  it('the box pool never runs dry and holds at least 90 pieces', () => {
    expect(POOL_SIZE).toBeGreaterThanOrEqual(CONFIG.pacing.boxPoolMin);
    expect(T.converted + L.converted).toBe(0);
  });

  it('box pieces are outfit pieces and furniture (both in the pool); still mostly outfit pieces', () => {
    for (const log of [T, L]) {
      expect(log.boxOutfits + log.boxFurniture).toBe(log.boxPieces);
      expect(log.boxFurniture).toBeGreaterThan(0);
      expect(log.boxOutfits).toBeGreaterThan(0);
    }
    // one child's 21 days are too few boxes to tell (about a third of the seeds go the other way): sixteen of them
    let outfits = 0, furniture = 0;
    for (let seed = 1; seed <= 16; seed++) { const { A } = simulate(TYPICAL, LIGHT, data, 21, seed); outfits += A.boxOutfits; furniture += A.boxFurniture; }
    expect(outfits).toBeGreaterThan(furniture);
  }, 60_000);

  it('the typical kid can furnish: owns more than the starter furniture by the end', () => {
    const p = t.game.store.get().profiles[pa];
    const furniture = Object.keys(p.inventory).filter(id => data.items[id]?.kind === 'furniture');
    expect(furniture.length).toBeGreaterThan(data.starterFurniture!.length + 10);
    for (const id of data.starterFurniture!) expect(p.inventory[id]).toBeGreaterThanOrEqual(1);
  });

  it('pearls never negative, no duplicate outfit pieces, nothing left unopened', () => {
    expect(minPearls).toBeGreaterThanOrEqual(0);
    const s = t.game.store.get();
    for (const pid of [pa, pb]) {
      const p = s.profiles[pid];
      for (const [id, n] of Object.entries(p.inventory)) {
        expect(n).toBeGreaterThan(0);
        if (data.items[id]?.kind === 'outfit') expect(n).toBe(1);
      }
      expect(p.boxes.length).toBe(0);
    }
  });

  it('typical keeps a 21-day streak; the light kid\'s first skipped day is covered by the Comodín', () => {
    expect(full[20].streak).toBe(21);
    const l = L.rows;
    expect(l[9].streak).toBe(l[7].streak + 1); // day 9 missed (Comodín), day 10 continues
    expect(l[20].streak).toBeGreaterThan(0);
  });

  it('light kid still progresses: Cayo Coral in the first week, a few levels, no negatives', () => {
    expect(L.unlockDay.coral).toBeLessThanOrEqual(7);
    expect(L.rows[20].level).toBeGreaterThanOrEqual(5);
    expect(L.rows.every(r => r.pearls >= 0)).toBe(true);
  });
});

describe('21-day pacing: an eager kid (reported, invariants only)', () => {
  const { t, pa, A: E, minPearls } = simulate(EAGER, LIGHT);
  console.log(`\n${report('eager kid', E)}\n\n${summary('eager', E)}\n`);

  it('never runs the box pool dry, never goes negative, no duplicates', () => {
    expect(E.converted).toBe(0);
    expect(E.boxPieces).toBeLessThan(POOL_SIZE);
    expect(minPearls).toBeGreaterThanOrEqual(0);
    const p = t.game.store.get().profiles[pa];
    for (const [id, n] of Object.entries(p.inventory)) if (data.items[id]?.kind === 'outfit') expect(n).toBe(1);
  });

  it('still earns exactly 9 stars a day: play never buys effort', () => {
    expect(E.rows.every(r => r.dayStars === P.starsPerDay)).toBe(true);
  });
});
