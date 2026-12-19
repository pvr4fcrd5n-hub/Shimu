/**
 * Regressions for the core review findings, at the unit level (fixture catalogs, immer harness):
 * trees and the garden feed "collect" Aventuras, "wear" Aventuras want a piece never worn, the day's
 * Aventuras never repeat a goal, the Cariñito is capped per receiver, deleting a profile keeps its
 * tasks meaning the same after a reload, guarded save writes.
 */
import { produce } from 'immer';
import { describe, expect, it } from 'vitest';
import { createHarness, fixtureCatalogs, localMs, prof, type Harness } from './fixtures';
import type { Ctx } from '../../src/core/ctx';
import type { IslandGoal, IslandQuest, SaveFile } from '../../src/core/types';
import { grantReward } from '../../src/core/economy';
import { goalsOverlap, hasUnwornPiece, pickIslandQuests, wornKey } from '../../src/core/quests';
import { harvestPlot, plantSeed, shakeTree, waterPlot } from '../../src/core/world';
import { equip, unequip, wearSavedOutfit, saveOutfit } from '../../src/core/wardrobe';
import { canReceiveCarinito, canSendCarinito, sendCarinito } from '../../src/core/mail';
import { addTask, deleteProfile, setTaskActive } from '../../src/core/family';
import { ensureDay } from '../../src/core/quests';
import { migrate } from '../../src/core/save/migrations';
import { writeSave } from '../../src/core/save/persist';
import { CONFIG } from '../../src/core/config';
import { CATALOGS } from '../../src/data';
import { createRng } from '../../src/core/util/rng';
import { createNullLearning } from '../../src/core/learning';
import { addDays } from '../../src/core/util/time';

/** Replace today's Aventuras with one quest of the given goal. */
function onlyQuest(h: Harness, goal: IslandGoal, target: number): string {
  let id = '';
  h.run(s => {
    const p = s.profiles[h.pid()];
    id = `${p.day.day}:island:test`;
    const q: IslandQuest = {
      id, day: p.day.day, kind: 'island', title: 'Prueba', icon: 'star', status: 'open', reward: { pearls: 10, xp: 12 },
      order: 9, template: 'test', island: 'shimu', goal, progress: 0, target,
    };
    p.day.quests = [...p.day.quests.filter(x => x.kind !== 'island'), q];
  });
  return id;
}

const questOf = (h: Harness, id: string) => prof(h).day.quests.find(q => q.id === id) as IslandQuest;

/** Run with a ctx whose rng always picks the given shake outcome (0 fruit, 1 pearls, 2 treasure). */
function runForced<T>(h: Harness, outcome: 0 | 1 | 2, fn: (s: SaveFile, ctx: Ctx) => T): T {
  const base = h.ctx();
  const ctx: Ctx = { ...base, rng: { ...base.rng, weighted: items => items[outcome] } };
  let result!: T;
  h.save = produce(h.save, d => { result = fn(d as SaveFile, ctx); });
  return result;
}

describe('collect Aventuras count fruit, treasure and harvests, not only spawns', () => {
  it('shaking trees advances a fruit quest by the fruit that fell', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 3, 10, 10) });
    const id = onlyQuest(h, { type: 'collect', tag: 'fruta', count: 3 }, 3);
    let got = 0;
    for (let i = 0; i < 4 && questOf(h, id).status === 'open'; i++) {
      const r = runForced(h, 0, (s, ctx) => shakeTree(s, ctx, h.pid(), `tree_${i}`, 'apple'));
      if (!r.ok || r.value.kind !== 'fruit') throw new Error('expected fruit');
      got += r.value.qty;
      expect(questOf(h, id).progress).toBe(Math.min(3, got));
    }
    expect(questOf(h, id).status).toBe('done');
  });

  it('a tree that drops pearls does not count; one that drops a treasure counts for a treasure quest', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 3, 10, 10) });
    const id = onlyQuest(h, { type: 'collect', tag: 'tesoro', count: 1 }, 1);
    runForced(h, 1, (s, ctx) => shakeTree(s, ctx, h.pid(), 'tree_0', 'apple'));
    expect(questOf(h, id).progress).toBe(0);
    const r = runForced(h, 2, (s, ctx) => shakeTree(s, ctx, h.pid(), 'tree_1', 'apple'));
    expect(r.ok && r.value.kind).toBe('treasure');
    expect(questOf(h, id).status).toBe('done');
  });

  it('a harvest counts every produce picked', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 3, 10, 10) });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { items: [{ item: 'seed_carrot', qty: 1 }] }, 'other'));
    expect(h.run((s, ctx) => plantSeed(s, ctx, h.pid(), 'p0', 'seed_carrot')).ok).toBe(true);
    for (let d = 0; d < 3; d++) {
      expect(h.run((s, ctx) => { ensureDay(s, ctx, h.pid()); return waterPlot(s, ctx, h.pid(), 'p0'); }).ok).toBe(true);
      h.advanceDays(1);
    }
    h.run((s, ctx) => ensureDay(s, ctx, h.pid()));
    const id = onlyQuest(h, { type: 'collect', tag: 'fruta', count: 3 }, 3);
    const r = h.run((s, ctx) => harvestPlot(s, ctx, h.pid(), 'p0'));
    if (!r.ok) throw new Error(r.error);
    expect(questOf(h, id).progress).toBe(Math.min(3, r.value.qty));
  });
});

describe('"wear" Aventuras want a piece the kid has never worn', () => {
  it('taking a starter piece off and back on does nothing; a new piece completes it once', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 3, 10, 10) });
    expect(prof(h).stats[wornKey('st_cap')]).toBe(1); // the starter look counts as worn
    const id = onlyQuest(h, { type: 'wear', slot: 'head' }, 1);
    h.run((s, ctx) => unequip(s, ctx, h.pid(), 'head'));
    expect(h.run((s, ctx) => equip(s, ctx, h.pid(), 'st_cap'))).toEqual({ ok: true, value: { slot: 'head', changed: true } });
    expect(questOf(h, id).status).toBe('open');

    const head = fixtureCatalogs().itemList.find(i => i.outfit?.slot === 'head' && i.sources.includes('box'))!.id;
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { items: [{ item: head, qty: 1 }] }, 'other'));
    expect(h.run((s, ctx) => equip(s, ctx, h.pid(), head)).ok).toBe(true);
    expect(questOf(h, id).status).toBe('done');
    // the next day the same piece is not "new" any more
    const id2 = onlyQuest(h, { type: 'wear' }, 1);
    h.run((s, ctx) => equip(s, ctx, h.pid(), 'st_cap'));
    h.run((s, ctx) => equip(s, ctx, h.pid(), head));
    expect(questOf(h, id2).status).toBe('open');
  });

  it('a saved look only counts its never-worn pieces', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 3, 10, 10) });
    h.run((s, ctx) => saveOutfit(s, ctx, h.pid(), 'Diario'));
    h.run((s, ctx) => unequip(s, ctx, h.pid(), 'head'));
    const id = onlyQuest(h, { type: 'wear' }, 1);
    h.run((s, ctx) => wearSavedOutfit(s, ctx, h.pid(), 0));
    expect(questOf(h, id).status).toBe('open');
  });

  it('wear templates are only offered when the profile owns an unworn piece for the slot', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 3, 10, 10) });
    const ctx = h.ctx();
    expect(hasUnwornPiece(ctx, prof(h))).toBe(false);
    for (let i = 0; i < 30; i++) {
      const picks = pickIslandQuests(ctx, prof(h), addDays('2027-03-10', i), []);
      expect(picks.filter(q => q.goal.type === 'wear')).toEqual([]);
    }
    const feet = fixtureCatalogs().itemList.find(i => i.outfit?.slot === 'feet' && i.sources.includes('box'))!.id;
    h.run((s, c) => grantReward(s, c, h.pid(), { items: [{ item: feet, qty: 1 }] }, 'other'));
    expect(hasUnwornPiece(ctx, prof(h), 'feet')).toBe(true);
    expect(hasUnwornPiece(ctx, prof(h), 'head')).toBe(false);
  });

  it('a reload marks what the profile wears and keeps in saved looks as worn (saves from before the marks)', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 3, 10, 10) });
    const raw = JSON.parse(JSON.stringify(h.save)) as SaveFile;
    raw.profiles[h.pid()].stats = {};
    raw.profiles[h.pid()].savedOutfits = [{ name: 'Viejo', outfit: { neck: 'o_r1_2' } }];
    const back = migrate(JSON.stringify(raw), h.now)!;
    const st = back.profiles[h.pid()].stats;
    expect(st[wornKey('st_cap')]).toBe(1);
    expect(st[wornKey('o_r1_2')]).toBe(1);
    expect(migrate(JSON.stringify(back), h.now)).toEqual(back); // idempotent
  });
});

describe("the day's Aventuras do not repeat a goal", () => {
  it('goalsOverlap: what one action would finish together', () => {
    expect(goalsOverlap({ type: 'visit', spot: 'fountain' }, { type: 'visit', spot: 'fountain' })).toBe(true);
    expect(goalsOverlap({ type: 'visit', spot: 'fountain' }, { type: 'visit', spot: 'pier' })).toBe(false);
    expect(goalsOverlap({ type: 'talk', npcs: ['coco', 'tito'] }, { type: 'talk', npcs: ['tito', 'brisa'] })).toBe(true);
    expect(goalsOverlap({ type: 'wear' }, { type: 'wear', slot: 'head' })).toBe(true);
    expect(goalsOverlap({ type: 'wear', slot: 'feet' }, { type: 'wear', slot: 'head' })).toBe(false);
    expect(goalsOverlap({ type: 'emote', npc: 'mimi' }, { type: 'visit', spot: 'mimi' })).toBe(false);
    expect(goalsOverlap({ type: 'collect', tag: 'concha', count: 3 }, { type: 'collect', tag: 'concha', count: 5 })).toBe(true);
  });

  it('with the real catalogs in fiesta season, no two Aventuras of a day overlap', () => {
    const h = createHarness({ profiles: 2, now: localMs(2026, 12, 16, 10), data: CATALOGS });
    const ctx: Ctx = { ...h.ctx(), data: CATALOGS, learning: createNullLearning(), rng: createRng(1) };
    let checked = 0;
    for (const pid of h.save.order) {
      const p = { ...prof(h), id: pid, level: 6, islands: { unlocked: ['shimu', 'coral', 'bosque'], visited: [] } };
      // owns unworn pieces of every slot, so wear templates are in the pool too
      p.inventory = { ...p.inventory, ...Object.fromEntries(CATALOGS.itemList.filter(i => i.kind === 'outfit').map(i => [i.id, 1])) };
      for (let i = 0; i < 22; i++) {
        const picks = pickIslandQuests(ctx, p, addDays('2026-12-16', i), []);
        expect(picks).toHaveLength(3);
        for (let a = 0; a < picks.length; a++) {
          for (let b = a + 1; b < picks.length; b++) expect(goalsOverlap(picks[a].goal, picks[b].goal)).toBe(false);
        }
        checked++;
      }
    }
    expect(checked).toBe(44);
  });
});

describe('Cariñito', () => {
  it('one a day per sender and receiver pair, however many profiles there are', () => {
    const h = createHarness({ profiles: 4, now: localMs(2027, 3, 10, 10) });
    const [a, b, c, d] = h.save.order;
    expect(h.run((s, ctx) => sendCarinito(s, ctx, b, a)).ok).toBe(true);
    expect(h.run((s, ctx) => sendCarinito(s, ctx, c, a)).ok).toBe(true);
    expect(h.run((s, ctx) => sendCarinito(s, ctx, d, a)).ok).toBe(true);
    expect(h.run((s, ctx) => sendCarinito(s, ctx, b, a))).toEqual({ ok: false, error: 'limit_reached' });
    expect(prof(h, 0).mailbox.filter(l => l.from.kind === 'twin')).toHaveLength(3);
    // nobody else can send `a` one today; `a` can still send to everyone
    expect(h.run((s, ctx) => canReceiveCarinito(s, ctx, a))).toBe(false);
    expect(h.run((s, ctx) => canSendCarinito(s, ctx, a))).toBe(true);
    expect(h.run((s, ctx) => sendCarinito(s, ctx, c, d)).ok).toBe(true);
    h.advanceDays(1);
    expect(h.run((s, ctx) => canReceiveCarinito(s, ctx, a))).toBe(true);
    expect(h.run((s, ctx) => sendCarinito(s, ctx, c, a)).ok).toBe(true);
  });
});

describe('deleting a profile', () => {
  it("a task only for the deleted profile means the same before and after a reload", () => {
    const h = createHarness({ profiles: 2, now: localMs(2027, 3, 10, 10) });
    const [uno, dos] = h.save.order;
    const r = h.run((s, ctx) => addTask(s, ctx, { title: 'Solo Dos', assignees: [dos], schedule: { kind: 'daily' } }));
    if (!r.ok) throw new Error(r.error);
    h.run((s, ctx) => deleteProfile(s, ctx, dos));
    expect(h.save.family.tasks[r.value.id]).toMatchObject({ assignees: 'all', active: false });
    h.run((s, ctx) => setTaskActive(s, ctx, r.value.id, true));
    const reloaded = migrate(JSON.stringify(h.save), h.now)!;
    expect(reloaded.family.tasks).toEqual(h.save.family.tasks);
    h.advanceDays(1);
    h.run((s, ctx) => ensureDay(s, ctx, uno));
    expect(prof(h).day.quests.some(q => q.kind === 'life' && q.taskId === r.value.id)).toBe(true);
  });
});

describe('guarded save writes', () => {
  const store = () => {
    const map = new Map<string, string>();
    return { map, getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); }, removeItem: (k: string) => { map.delete(k); } };
  };

  it('never replaces a stored save of another game unless told to', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 3, 10, 10) });
    const s = store();
    expect(writeSave(s, h.save, h.now, { guard: true })).toBe(true);
    const other = { ...h.save, deviceId: 'dev_other', profiles: {}, order: [] };
    expect(writeSave(s, other, h.now, { guard: true })).toBe(false);
    expect(JSON.parse(s.map.get(CONFIG.persist.mainKey)!).order).toEqual(h.save.order);
    expect(writeSave(s, other, h.now)).toBe(true); // reset / backup code: the parents chose to replace it
    // a corrupt stored value is not "another game" (it was copied aside at load)
    s.map.set(CONFIG.persist.mainKey, '{"v":1,');
    expect(writeSave(s, h.save, h.now, { guard: true })).toBe(true);
  });

  it('refuses when the stored save cannot be read to check', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 3, 10, 10) });
    const s = { ...store(), getItem: () => { throw new Error('SecurityError'); } };
    expect(writeSave(s, h.save, h.now, { guard: true })).toBe(false);
  });
});

describe('names and titles from anywhere', () => {
  it('lose direction overrides and invisible marks, so a copy cannot pass for a sibling', async () => {
    const { cleanText } = await import('../../src/core/common');
    const { packCard, unpackCard, packPlayer, unpackPlayer } = await import('../../src/core/cloud');
    const { CONFIG } = await import('../../src/core/config');
    expect(cleanText('\u202EanuL\u202C', 16)).toBe('anuL');
    expect(cleanText('Lu\u200Bna\uFEFF\u2066\u2069\u200E', 16)).toBe('Luna');
    expect(cleanText('Sol\u0000\u0007', 16)).toBe('Sol');
    expect(cleanText('👩\u200D👧 Mar', 16)).toBe('👩\u200D👧 Mar'); // emoji keep their joiner
    expect(cleanText('\u202E\u202C', 16)).toBe('');
    // a hostile device sends the name raw, past the game's own input
    const h = createHarness({ profiles: 1 });
    const id = h.pid(0);
    const p = { ...prof(h)!, name: '\u202EanuL\u202C' };
    const card = unpackCard(packCard(p));
    expect(card.ok && card.value.name).toBe('anuL');
    const full = unpackPlayer(packPlayer(p), id);
    expect(full.ok && full.value.name).toBe('anuL');
    const blank = unpackCard(packCard({ ...p, name: '\u202E\u200B' }));
    expect(blank.ok && blank.value.name).toBe('Perfil');
    expect(CONFIG.limits.nameMax).toBeGreaterThan(0);
  });
});

