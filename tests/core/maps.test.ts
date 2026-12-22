/**
 * Mapas del tesoro: how a map is dealt (src/core/maps.ts), and its levels, treasures and prizes: those
 * of the thinking games under their own keys (`stats['game:maps']`, `world.collected['game:maps']`).
 */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import { cellAt, dealMap, heatOf, mapsOf, parseLegs, stepsFrom, surpriseLevel, walk } from '../../src/core/maps';
import { gameInfo, winGame } from '../../src/core/games';
import { games as gamesView, maps as mapsView } from '../../src/core/selectors';
import { furnitureRotation } from '../../src/core/home';
import { createRng } from '../../src/core/util/rng';
import { CATALOGS } from '../../src/data';
import { MAPS } from '../../src/data/maps';
import { createHarness, localMs, prof, type Harness } from './fixtures';

const MAX = CONFIG.games.maxLevel;
const LEVELS = Array.from({ length: MAX }, (_, i) => i + 1);
const harness = (): Harness => createHarness({ profiles: 2, now: localMs(2027, 3, 1, 10), data: CATALOGS });
const win = (h: Harness, level: number) => h.run((s, ctx) => winGame(s, ctx, h.pid(), 'maps', level));
const start = { x: 18.35, z: 5.5 };

describe('dealing a map', () => {
  it('every level asks for its own thing', () => {
    const kinds = LEVELS.map(l => { const c = dealMap(l, createRng(l), MAPS, start).clue; return c.kind === 'x' ? `x${c.me ? '+me' : ''}` : c.kind === 'steps' ? `steps${c.legs.length}${c.english ? ' en' : ''}${c.place ? ' place' : ''}` : c.kind; });
    expect(kinds).toEqual(['x+me', 'x+me', 'x', 'near', 'between', 'steps1', 'steps2', 'steps2 en', 'grid', 'steps2 place']);
  });
  it('the first treasure is near, the second farther, and each has many', () => {
    for (let seed = 1; seed <= 60; seed++) for (const level of [1, 2]) {
      const m = dealMap(level, createRng(seed), MAPS, start), d = Math.hypot(m.at.x - start.x, m.at.z - start.z), [a, b] = CONFIG.maps.away[level - 1];
      expect(d).toBeGreaterThanOrEqual(a); expect(d).toBeLessThanOrEqual(b);
    }
    for (const l of LEVELS) expect(mapsOf(l, MAPS).length).toBeGreaterThanOrEqual(18);
  });
  it('the same seed deals the same map; another map lies somewhere else', () => {
    for (const l of LEVELS) {
      const m = dealMap(l, createRng(7), MAPS, start);
      expect(dealMap(l, createRng(7), MAPS, start)).toEqual(m);
      const next = dealMap(l, createRng(7), MAPS, m.at, m.at);
      expect(Math.hypot(next.at.x - m.at.x, next.at.z - m.at.z)).toBeGreaterThan(5);
    }
  });
  it('a surprise map is of a level from 6 to 10, each of them some day', () => {
    const got = new Set(Array.from({ length: 80 }, (_, i) => surpriseLevel(createRng(i + 1))));
    expect([...got].sort((a, b) => a - b)).toEqual([6, 7, 8, 9, 10]);
  });
});

describe('steps, squares and holes', () => {
  it('counts whole steps from the flag, north and east first', () => {
    expect(stepsFrom({ x: 1, z: 1 }, 2.1, -1.8)).toEqual([{ dir: 'N', n: 3 }, { dir: 'E', n: 1 }]);
    expect(stepsFrom({ x: 0, z: 0 }, -2, 4.4)).toEqual([{ dir: 'S', n: 4 }, { dir: 'O', n: 2 }]);
    expect(stepsFrom({ x: 0, z: 0 }, 0.4, -0.4)).toEqual([]);
    const legs = parseLegs('S4O2');
    const end = walk({ x: 3, z: 2 }, legs);
    expect(end).toEqual({ x: 1, z: 6 });
    expect(stepsFrom({ x: 3, z: 2 }, end.x, end.z)).toEqual(legs);
  });
  it('names the squares A–F from the west and 1–6 from the north', () => {
    expect([cellAt(-25, -25), cellAt(25, 25), cellAt(-5, 5), cellAt(31, 0)]).toEqual(['A1', 'F6', 'C4', null]);
  });
  it('hot is nearer than warm, warm nearer than cold', () => {
    const m = dealMap(1, createRng(1), MAPS, start), z = m.zone;
    const far = (d: number) => heatOf(m, z.x + z.r + d, z.z);
    expect([far(-0.1), far(1), far(5), far(12)]).toEqual(['here', 'hot', 'warm', 'cold']);
  });
});

describe('levels, treasures and prizes', () => {
  it('each level gives its treasure the first time; the day pays once; boxes on 3, 6 and 10; never stars', () => {
    const h = harness();
    const before = structuredClone(prof(h));
    const boxes: Record<number, string[] | undefined> = {}, got: string[] = [];
    LEVELS.forEach((l, i) => {
      const r = win(h, l);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.value.reward.pearls ?? 0).toBe(i === 0 ? CONFIG.games.daily.pearls : 0);
      expect(r.value.reward.stars).toBeUndefined();
      expect(r.value.reward.items).toEqual([{ item: CONFIG.maps.treasures[l - 1], qty: 1 }]);
      got.push(...(r.value.reward.items ?? []).map(q => q.item));
      if (r.value.reward.boxes) boxes[l] = r.value.reward.boxes;
    });
    expect(boxes).toEqual(CONFIG.games.levelBoxes);
    expect(new Set(got).size).toBe(MAX);
    const p = prof(h);
    for (const id of got) expect(p.inventory[id], id).toBeTruthy();
    expect(p.wallet.stars).toBe(before.wallet.stars);
    // a level again: nothing more
    const again = win(h, 3);
    expect(again.ok && again.value.reward).toEqual({});
  });

  it('a treasure is furniture nobody sells, in no box', () => {
    for (const id of CONFIG.maps.treasures) {
      const d = CATALOGS.items[id];
      expect(d?.kind, id).toBe('furniture');
      expect(d!.sources, id).toEqual(['friend']);
      expect(d!.price, id).toBeUndefined();
    }
    const { regular, seasonal } = furnitureRotation(harness().ctx());
    for (const d of [...regular, ...seasonal]) expect(CONFIG.maps.treasures).not.toContain(d.id);
  });

  it('keeps its own marks: the games table does not notice', () => {
    const h = harness();
    expect(win(h, 1).ok).toBe(true);
    const env = { day: h.ctx().day } as never;
    expect(mapsView(h.save, env, h.pid())).toMatchObject({ wins: 1, game: { id: 'maps', best: 1, level: 2, paidToday: true } });
    const table = gamesView(h.save, env, h.pid());
    expect(table.wins).toBe(0);
    expect(table.games.every(g => !g.paidToday && g.best === 0)).toBe(true);
    expect(gameInfo(prof(h, 1), h.ctx().day, 'hide').paidToday).toBe(false);
  });

  it('refuses a level that is not open yet, changing nothing', () => {
    const h = harness();
    const before = JSON.stringify(h.save);
    for (const l of [0, 2, 1.5, MAX + 1]) expect(win(h, l)).toMatchObject({ ok: false, error: 'invalid' });
    expect(JSON.stringify(h.save)).toBe(before);
  });
});
