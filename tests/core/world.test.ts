import { describe, expect, it } from 'vitest';
import {
  collectFind, cutRosca, harvestPlot, hitPinata, islandViews, plantSeed, plotView, shakeTree, spawnItem, spawnsToday,
  travel, waterPlot,
} from '../../src/core/world';
import { grantReward } from '../../src/core/economy';
import { createHarness, localMs, prof } from './fixtures';

const SPAWN = { id: 'beach_1', items: ['shell_a', 'shell_b'], chance: 1 };

describe('finds', () => {
  it('the daily pick is the same for both twins and changes across days', () => {
    const h = createHarness({ profiles: 2 });
    const a = h.run((s, ctx) => spawnsToday(s, ctx, h.pid(0), [SPAWN]));
    const b = h.run((s, ctx) => spawnsToday(s, ctx, h.pid(1), [SPAWN]));
    expect(a[0].item).toEqual(b[0].item);
    const picks = new Set<string | null>();
    for (let d = 0; d < 30; d++) picks.add(spawnItem(`2027-01-${String(d + 1).padStart(2, '0')}`, 'beach_1', SPAWN.items));
    expect(picks.size).toBe(2);
  });

  it('chance controls presence (~50% over many days, deterministic)', () => {
    let present = 0;
    for (let d = 0; d < 400; d++) {
      const day = new Date(Date.UTC(2027, 0, 1 + d)).toISOString().slice(0, 10);
      if (spawnItem(day, 'rare', ['gem'], 0.5)) present++;
      expect(spawnItem(day, 'rare', ['gem'], 0.5)).toBe(spawnItem(day, 'rare', ['gem'], 0.5));
    }
    expect(present).toBeGreaterThan(160);
    expect(present).toBeLessThan(240);
  });

  it('collect once per day per spawn; first find of a type pays XP and fills the Álbum', () => {
    const h = createHarness({ profiles: 2 });
    const xp0 = prof(h).xp;
    const r = h.run((s, ctx) => collectFind(s, ctx, h.pid(0), SPAWN.id, SPAWN.items, 1));
    if (!r.ok) throw new Error(r.error);
    expect(r.value.first).toBe(true);
    expect(r.value.english).toBeDefined();
    expect(prof(h).xp).toBe(xp0 + 5);
    expect(prof(h).album.finds[r.value.item]).toBe(1);
    expect(h.run((s, ctx) => collectFind(s, ctx, h.pid(0), SPAWN.id, SPAWN.items, 1))).toEqual({ ok: false, error: 'already_done' });
    // the twin collects the same spawn independently
    const t = h.run((s, ctx) => collectFind(s, ctx, h.pid(1), SPAWN.id, SPAWN.items, 1));
    expect(t.ok && t.value.item).toBe(r.value.item);
    h.advanceDays(1);
    const again = h.run((s, ctx) => collectFind(s, ctx, h.pid(0), 'other_spawn', [r.value.item], 1));
    expect(again.ok && again.value.first).toBe(false);
    expect(prof(h).xp).toBe(xp0 + 5);
  });

  it('an empty spawn cannot be collected', () => {
    const h = createHarness({ profiles: 1 });
    expect(h.run((s, ctx) => collectFind(s, ctx, h.pid(), 'x', ['gem'], 0))).toEqual({ ok: false, error: 'empty' });
  });
});

describe('fruit trees', () => {
  it('once a day per tree; drop table is roughly 80/15/5', () => {
    const h = createHarness({ profiles: 1 });
    expect(h.run((s, ctx) => shakeTree(s, ctx, h.pid(), 'tree_1', 'apple')).ok).toBe(true);
    expect(h.run((s, ctx) => shakeTree(s, ctx, h.pid(), 'tree_1', 'apple'))).toEqual({ ok: false, error: 'already_done' });
    expect(h.run((s, ctx) => shakeTree(s, ctx, h.pid(), 'tree_2', 'apple')).ok).toBe(true);
    const kinds = { fruit: 0, pearls: 0, treasure: 0 };
    for (let i = 0; i < 1000; i++) {
      const r = h.run((s, ctx) => shakeTree(s, ctx, h.pid(), `t${i}`, 'apple'));
      if (!r.ok) throw new Error(r.error);
      kinds[r.value.kind as keyof typeof kinds]++;
      if (r.value.kind === 'fruit') expect([1, 2]).toContain(r.value.qty);
    }
    expect(kinds.fruit / 1000).toBeGreaterThan(0.75);
    expect(kinds.pearls / 1000).toBeGreaterThan(0.11);
    expect(kinds.treasure / 1000).toBeGreaterThan(0.02);
    expect(kinds.treasure / 1000).toBeLessThan(0.08);
  });
});

describe('garden', () => {
  it('plant, water once a day (each watered day = one stage), harvest when ripe; never dies', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { items: [{ item: 'seed_daisy', qty: 1 }, { item: 'seed_carrot', qty: 1 }] }, 'other'));
    expect(h.run((s, ctx) => plantSeed(s, ctx, h.pid(), 'plot1', 'seed_daisy')).ok).toBe(true);
    expect(h.run((s, ctx) => plantSeed(s, ctx, h.pid(), 'plot1', 'seed_carrot'))).toEqual({ ok: false, error: 'already_done' });
    expect(prof(h).inventory.seed_daisy).toBeUndefined();
    const xp0 = prof(h).xp;
    expect(h.run((s, ctx) => waterPlot(s, ctx, h.pid(), 'plot1'))).toEqual({ ok: true, value: { stage: 1, ripe: false } });
    expect(h.run((s, ctx) => waterPlot(s, ctx, h.pid(), 'plot1'))).toEqual({ ok: false, error: 'already_done' });
    expect(prof(h).xp).toBe(xp0 + 3);
    expect(h.run((s, ctx) => harvestPlot(s, ctx, h.pid(), 'plot1'))).toEqual({ ok: false, error: 'not_allowed' });
    h.advanceDays(9); // long neglect: still alive, same stage
    expect(h.run((s, ctx) => plotView(s, ctx, h.pid(), 'plot1'))).toMatchObject({ ripe: false, plant: { stage: 1 } });
    expect(h.run((s, ctx) => waterPlot(s, ctx, h.pid(), 'plot1'))).toEqual({ ok: true, value: { stage: 2, ripe: true } });
    const r = h.run((s, ctx) => harvestPlot(s, ctx, h.pid(), 'plot1'));
    if (!r.ok) throw new Error(r.error);
    expect(r.value.item).toBe('daisy');
    expect([2, 3]).toContain(r.value.qty);
    expect(prof(h).inventory.daisy).toBe(r.value.qty);
    expect(prof(h).world.plants.plot1).toBeUndefined();
  });

  it('six plots at most', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { items: [{ item: 'seed_daisy', qty: 7 }] }, 'other'));
    for (let i = 1; i <= 6; i++) expect(h.run((s, ctx) => plantSeed(s, ctx, h.pid(), `plot${i}`, 'seed_daisy')).ok).toBe(true);
    expect(h.run((s, ctx) => plantSeed(s, ctx, h.pid(), 'plot7', 'seed_daisy'))).toEqual({ ok: false, error: 'limit_reached' });
  });
});

describe('islands and travel', () => {
  it('locked, open and soon islands', () => {
    const h = createHarness({ profiles: 1 });
    const views = () => Object.fromEntries(h.run((s, ctx) => islandViews(s, ctx, h.pid())).map(v => [v.id, v.state]));
    expect(views()).toEqual({ shimu: 'open', coral: 'locked', bosque: 'locked', cumbre: 'soon', numeros: 'soon' });
    expect(h.run((s, ctx) => travel(s, ctx, h.pid(), 'coral'))).toEqual({ ok: false, error: 'locked' });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { stars: 1000 }, 'parent'));
    expect(views()).toMatchObject({ coral: 'open', bosque: 'open', cumbre: 'soon' });
    expect(h.run((s, ctx) => travel(s, ctx, h.pid(), 'cumbre'))).toEqual({ ok: false, error: 'locked' });
    expect(h.run((s, ctx) => travel(s, ctx, h.pid(), 'coral')).ok).toBe(true);
    expect(prof(h).world.island).toBe('coral');
    expect(prof(h).islands.visited).toContain('coral');
  });
});

describe('fiesta', () => {
  it('piñata: once a day in season; fiesta pieces on hit days 1, 4, 8, 12', () => {
    const h = createHarness({ profiles: 1, now: localMs(2026, 12, 16, 10) });
    const pieces: string[] = [];
    for (let d = 1; d <= 14; d++) {
      const r = h.run((s, ctx) => hitPinata(s, ctx, h.pid()));
      if (!r.ok) throw new Error(r.error);
      expect(r.value.pearls).toBe(15);
      expect(r.value.items[0]).toBe('candy');
      pieces.push(...r.value.items.slice(1).map(i => `${d}:${i}`));
      expect(h.run((s, ctx) => hitPinata(s, ctx, h.pid()))).toEqual({ ok: false, error: 'already_done' });
      h.advanceDays(1);
    }
    expect(pieces).toEqual(['1:fiesta_0', '4:fiesta_1', '8:fiesta_2', '12:fiesta_3']);
    h.at(2027, 2, 1);
    expect(h.run((s, ctx) => hitPinata(s, ctx, h.pid()))).toEqual({ ok: false, error: 'out_of_season' });
  });

  it('rosca: only Jan 5–6, the crown once', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 1, 4, 10) });
    expect(h.run((s, ctx) => cutRosca(s, ctx, h.pid()))).toEqual({ ok: false, error: 'out_of_season' });
    h.at(2027, 1, 5, 10);
    expect(h.run((s, ctx) => cutRosca(s, ctx, h.pid()))).toEqual({ ok: true, value: 'reyes_crown' });
    h.at(2027, 1, 6, 10);
    expect(h.run((s, ctx) => cutRosca(s, ctx, h.pid()))).toEqual({ ok: false, error: 'already_done' });
    expect(prof(h).inventory.reyes_crown).toBe(1);
  });
});
