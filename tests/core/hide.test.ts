/**
 * Escondidas: how a game is dealt (src/core/hide.ts), and its levels and prizes, which are those of
 * the thinking games under their own keys (`stats['game:hide']`, `world.collected['game:hide']`).
 */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import { dealHide, hideCount } from '../../src/core/hide';
import { gameInfo, winGame } from '../../src/core/games';
import { games as gamesView, hide as hideView } from '../../src/core/selectors';
import { createRng } from '../../src/core/util/rng';
import { CATALOGS } from '../../src/data';
import { HIDERS, HIDE_PLACES } from '../../src/data/hide';
import { createHarness, localMs, prof, type Harness } from './fixtures';

const MAX = CONFIG.games.maxLevel;
const LEVELS = Array.from({ length: MAX }, (_, i) => i + 1);
const harness = (): Harness => createHarness({ profiles: 2, now: localMs(2027, 3, 1, 10), data: CATALOGS });
const win = (h: Harness, level: number) => h.run((s, ctx) => winGame(s, ctx, h.pid(), 'hide', level));

describe('dealing a game', () => {
  it('3 friends at level 1, 7 at the last, never fewer than the level before', () => {
    expect(hideCount(1)).toBe(3);
    expect(hideCount(MAX)).toBe(7);
    for (const l of LEVELS.slice(1)) expect(hideCount(l)).toBeGreaterThanOrEqual(hideCount(l - 1));
  });

  it('on every level and many seeds: the right number, nobody and no place twice, only allowed distances, everybody fits', () => {
    for (const level of LEVELS) for (let seed = 1; seed <= 60; seed++) {
      const deal = dealHide(level, createRng(seed * 31 + level), HIDE_PLACES, HIDERS);
      expect(deal).toHaveLength(hideCount(level));
      expect(new Set(deal.map(d => d.friend)).size).toBe(deal.length);
      expect(new Set(deal.map(d => d.place.id)).size).toBe(deal.length);
      for (const d of deal) {
        expect(CONFIG.hide.near[level - 1]).toContain(d.place.near);
        expect(d.place.not ?? []).not.toContain(d.friend);
      }
      // the hints teach: at least three different place words
      expect(new Set(deal.map(d => d.place.word)).size).toBeGreaterThanOrEqual(3);
    }
  });

  it('the next game hides them somewhere else when it can', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const rng = createRng(seed);
      const one = dealHide(1, rng, HIDE_PLACES, HIDERS).map(d => d.place.id);
      const two = dealHide(1, rng, HIDE_PLACES, HIDERS, one).map(d => d.place.id);
      expect(two.filter(id => one.includes(id))).toEqual([]);
    }
  });

  it('with few friends around, only they hide', () => {
    expect(dealHide(10, createRng(3), HIDE_PLACES, ['tula', 'coco']).map(d => d.friend).sort()).toEqual(['coco', 'tula']);
  });
});

describe('levels and prizes', () => {
  it('pays the first win of the day, once; boxes on levels 3, 6 and 10 the first time; never stars or friendship', () => {
    const h = harness();
    const before = structuredClone(prof(h));
    const boxes: Record<number, string[] | undefined> = {};
    LEVELS.forEach((l, i) => {
      const r = win(h, l);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.value.reward.pearls ?? 0).toBe(i === 0 ? CONFIG.games.daily.pearls : 0);
      expect(r.value.reward.xp ?? 0).toBe(i === 0 ? CONFIG.games.daily.xp : 0);
      expect(r.value.reward.stars).toBeUndefined();
      if (r.value.reward.boxes) boxes[l] = r.value.reward.boxes;
    });
    expect(boxes).toEqual(CONFIG.games.levelBoxes);
    const p = prof(h);
    expect(p.wallet.stars).toBe(before.wallet.stars);
    expect(p.friends).toEqual(before.friends);
    // a level again: nothing more, not even its box
    const again = win(h, 3);
    expect(again.ok && again.value.reward).toEqual({});
  });

  it('keeps its own marks: the games table does not notice', () => {
    const h = harness();
    expect(win(h, 1).ok).toBe(true);
    const env = { day: h.ctx().day } as never;
    expect(hideView(h.save, env, h.pid())).toMatchObject({ wins: 1, game: { id: 'hide', best: 1, level: 2, paidToday: true } });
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
