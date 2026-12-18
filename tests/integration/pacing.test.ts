/**
 * 21 days of winter break (Dec 19 – Jan 8) through `createGame` with the real catalogs: the design's
 * pacing targets (§10) checked against simulated kids (see sim.ts for the play styles), with
 * day-by-day tables and income breakdowns printed as test output.
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { CONFIG } from '../../src/core/config';
import { avg, EAGER, LIGHT, POOL_SIZE, report, simulate, summary, TYPICAL } from './sim';

const data = CATALOGS;

describe('21-day pacing: typical + light twins (real catalogs)', () => {
  const { t, pa, pb, A: T, B: L, minPearls } = simulate(TYPICAL, LIGHT);
  console.log(`\n${report('typical kid', T)}\n\n${report('light kid', L)}\n\n${summary('typical', T)}\n${summary('light', L)}\n`);
  const full = T.rows;

  it('typical: 9 stars every day (4 mixed tasks + Día completo)', () => {
    expect(full.every(r => r.dayStars === CONFIG.pacing.starsPerDay)).toBe(true);
  });

  it('typical: Cayo Coral on day 2, Bosque Susurro around day 5 (±1)', () => {
    expect(T.unlockDay.coral).toBe(CONFIG.pacing.coralByDay);
    expect(Math.abs(T.unlockDay.bosque - CONFIG.pacing.bosqueAroundDay)).toBeLessThanOrEqual(1);
  });

  it('typical: level 9 around day 7 and 15 around day 21 (±1 level)', () => {
    expect(Math.abs(full[6].level - 9)).toBeLessThanOrEqual(1);
    expect(Math.abs(full[20].level - 15)).toBeLessThanOrEqual(1);
  });

  it('typical: about 160 XP a day (±20%)', () => {
    const xp = avg(full, r => r.dayXp);
    expect(xp).toBeGreaterThan(CONFIG.pacing.xpPerDay * 0.8);
    expect(xp).toBeLessThan(CONFIG.pacing.xpPerDay * 1.2);
  });

  // KNOWN DESIGN GAP (reported to the lead, not retuned): the design's own reward table pays a
  // typical kid ~265 pearls/day (quests 58, finds sold ~73, boxes ~39, Aventuras 18, collections 18,
  // piñata 14, level-ups 14, Día completo 10, friends 10, Regalo 8, Cariñito 5). Remove `.fails`
  // once the target or the numbers change; this test then guards the new balance.
  it.fails('typical: about 150 pearls a day (±25%) [known gap]', () => {
    const pearls = avg(full, r => r.income);
    expect(pearls).toBeGreaterThan(CONFIG.pacing.pearlsPerDay * 0.75);
    expect(pearls).toBeLessThan(CONFIG.pacing.pearlsPerDay * 1.25);
  });

  // KNOWN DESIGN GAP (reported): the 55–65 estimate leaves out heart-level boxes (~11 pieces) and
  // team-milestone boxes (~5), so a typical kid gets ~77. Remove `.fails` once fixed.
  it.fails('typical: 55–65 box pieces in 21 days (±10) [known gap]', () => {
    const [lo, hi] = CONFIG.pacing.boxPiecesIn21Days;
    expect(T.boxPieces).toBeGreaterThanOrEqual(lo - 10);
    expect(T.boxPieces).toBeLessThanOrEqual(hi + 10);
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
    expect(T.boxOutfits).toBeGreaterThan(T.boxFurniture);
  });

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
    expect(E.rows.every(r => r.dayStars === 9)).toBe(true);
  });
});
