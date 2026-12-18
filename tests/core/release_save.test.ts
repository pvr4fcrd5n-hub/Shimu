/**
 * The safety net for the children's real saves: `tests/fixtures/save-release-1.json` was written by
 * the first released version (save v3) after a small family (Luna, Sol, Mar) played three days
 * through the real game façade. It must load through the normal load/migrate path of the current
 * code with nothing lost, and keep playing. Every expected value is read from the fixture itself,
 * so this test keeps working when later versions add fields.
 */
import { describe, expect, it } from 'vitest';
import releaseJson from '../fixtures/save-release-1.json';
import { CATALOGS } from '../../src/data';
import { CONFIG } from '../../src/core/config';
import { createGame, createManualClock } from '../../src/core/game';
import { migrate } from '../../src/core/save/migrations';
import { loadSave } from '../../src/core/save/persist';
import { SAVE_VERSION, type SaveFile } from '../../src/core/types';
import { expectOk, localMs, MemoryStorage } from '../integration/helpers';

// the JSON import is typed from the file; the tests treat it as an old, untyped save
const RELEASE = releaseJson as unknown as Record<string, any>;
const fresh = (): Record<string, any> => JSON.parse(JSON.stringify(RELEASE));

function storageWith(raw: unknown): MemoryStorage {
  const disk = new MemoryStorage();
  disk.map.set(CONFIG.persist.mainKey, JSON.stringify(raw));
  return disk;
}

/** Everything the kids earned, per player, as the fixture stores it. */
function progressOf(p: Record<string, any>) {
  return {
    id: p.id,
    name: p.name,
    stage: p.stage,
    avatar: p.avatar,
    outfit: p.outfit,
    savedOutfits: p.savedOutfits,
    wallet: p.wallet,
    xp: p.xp,
    level: p.level,
    inventory: p.inventory,
    boxes: p.boxes,
    islands: p.islands,
    history: p.history,
    streak: p.streak,
    friends: Object.fromEntries(Object.entries(p.friends as Record<string, any>).map(([npc, f]) => [npc, {
      points: f.points, level: f.level, met: f.met, lastTalkDay: f.lastTalkDay, lastGiftDay: f.lastGiftDay, seen: f.seen,
    }])),
    mailbox: p.mailbox,
    coupons: p.coupons,
    study: p.study,
    learning: p.learning,
    album: p.album,
    collectionsClaimed: p.collectionsClaimed,
    story: p.story,
    stats: p.stats,
    room: p.world.room,
    collected: p.world.collected,
    plants: p.world.plants,
    flags: p.world.flags,
    dayQuests: p.day.quests,
    received: p.received,
  };
}

describe('a save written by the released version (save-release-1)', () => {
  it('is a real played save of version 3 (the fixture itself is sound)', () => {
    expect(RELEASE.v).toBe(3);
    expect(RELEASE.order).toHaveLength(3);
    const players = RELEASE.order.map((id: string) => RELEASE.profiles[id]);
    expect(players.map((p: any) => p.name)).toEqual(['Luna', 'Sol', 'Mar']);
    expect(players.map((p: any) => p.stage)).toEqual(['peque', 'peque', 'grande']);
    for (const p of players) {
      expect(p.wallet.pearls).toBeGreaterThan(0);
      expect(p.wallet.stars).toBeGreaterThan(0);
      expect(p.level).toBeGreaterThan(1);
      expect(Object.keys(p.inventory).length).toBeGreaterThan(5);
      expect(p.boxes.length).toBeGreaterThan(0);
      expect(p.islands.unlocked.length).toBeGreaterThan(1);
      expect(Object.keys(p.friends).length).toBeGreaterThan(3);
      expect(p.streak.current).toBeGreaterThan(0);
      expect(p.mailbox.length).toBeGreaterThan(0);
      expect(Object.keys(p.learning.items).length).toBeGreaterThan(0);
      expect(p.stats.boxesOpened).toBeGreaterThan(0);
      expect(p.stats.pearlsSpent).toBeGreaterThan(0);
    }
    expect(Object.keys(RELEASE.family.tasks).length).toBeGreaterThan(3);
    expect(Object.keys(RELEASE.family.team.claimed).length).toBeGreaterThan(0);
  });

  it('loads through loadSave at the current SAVE_VERSION with nothing lost', () => {
    const { save, status } = loadSave(storageWith(RELEASE), RELEASE.updatedAt + 60_000);
    expect(status).toBe('loaded');
    expect(save.v).toBe(SAVE_VERSION);
    expect(save.createdAt).toBe(RELEASE.createdAt);
    expect(save.deviceId).toBe(RELEASE.deviceId);
    expect(save.order).toEqual(RELEASE.order);
    expect(save.activeProfile).toBe(RELEASE.activeProfile);
    expect(save.settings).toEqual(RELEASE.settings);
    expect(save.family).toEqual(expect.objectContaining({
      pin: RELEASE.family.pin,
      setupDone: RELEASE.family.setupDone,
      tasks: RELEASE.family.tasks,
      coupons: RELEASE.family.coupons,
      team: RELEASE.family.team,
    }));
    for (const [key, value] of Object.entries(RELEASE.family.options)) expect((save.family.options as any)[key]).toEqual(value);
    expect(Object.keys(save.profiles).sort()).toEqual(Object.keys(RELEASE.profiles).sort());
    for (const id of RELEASE.order) {
      const before = RELEASE.profiles[id];
      const after = save.profiles[id] as unknown as Record<string, any>;
      // every stored value is still there (later versions may add fields, never drop or change these)
      expect(progressOf(after)).toMatchObject(progressOf(before));
      expect(Object.keys(after.inventory).sort()).toEqual(Object.keys(before.inventory).sort());
      expect(Object.keys(after.friends).sort()).toEqual(Object.keys(before.friends).sort());
      expect(Object.keys(after.learning.items).sort()).toEqual(Object.keys(before.learning.items).sort());
      // no field of the old player went missing
      for (const key of Object.keys(before)) expect(after).toHaveProperty(key);
      for (const npc of Object.keys(before.friends)) for (const key of Object.keys(before.friends[npc])) expect(after.friends[npc]).toHaveProperty(key);
    }
  });

  it('migrates the same way from an object, and loading twice changes nothing', () => {
    const once = migrate(fresh(), RELEASE.updatedAt)!;
    expect(once).not.toBeNull();
    expect(once.v).toBe(SAVE_VERSION);
    expect(migrate(JSON.parse(JSON.stringify(once)), RELEASE.updatedAt + 1)).toEqual(once);
    const { save } = loadSave(storageWith(RELEASE), RELEASE.updatedAt + 60_000);
    expect(save).toEqual(once);
  });

  it('keeps playing in the current game: the next days roll over and nothing goes down', () => {
    const storage = storageWith(RELEASE);
    const day = RELEASE.profiles[RELEASE.order[0]].day.day as string;
    const [y, m, d] = day.split('-').map(Number);
    const clock = createManualClock(localMs(y!, m!, d! + 1, 10));
    const game = createGame({ storage, data: CATALOGS, clock, seed: 'release', scheduler: null, strict: true });
    expect(game.status).toBe('loaded');
    for (let k = 0; k < 2; k++) {
      expectOk(game.actions.tick(), 'tick');
      for (const id of RELEASE.order) {
        expectOk(game.actions.selectProfile(id), 'select');
        expectOk(game.actions.claimDailyGift(), 'daily gift');
        for (const npc of Object.keys(RELEASE.profiles[id].friends)) expectOk(game.actions.talk(npc), `talk ${npc}`);
        const p = game.store.get().profiles[id]!;
        for (const q of p.day.quests.filter(x => x.kind === 'life' && x.status === 'open')) expectOk(game.actions.completeQuest(q.id), 'quest');
      }
      clock.set(clock.now() + 24 * 3600_000);
    }
    game.flush();
    const s = game.store.get() as SaveFile;
    expect(s.v).toBe(SAVE_VERSION);
    for (const id of RELEASE.order) {
      const before = RELEASE.profiles[id];
      const after = s.profiles[id]!;
      expect(after.name).toBe(before.name);
      expect(after.wallet.pearls).toBeGreaterThanOrEqual(before.wallet.pearls);
      expect(after.wallet.stars).toBeGreaterThan(before.wallet.stars);
      expect(after.xp).toBeGreaterThan(before.xp);
      expect(after.level).toBeGreaterThanOrEqual(before.level);
      expect(after.boxes.length).toBeGreaterThanOrEqual(before.boxes.length);
      expect(after.streak.current).toBeGreaterThan(before.streak.current);
      for (const isl of before.islands.unlocked) expect(after.islands.unlocked).toContain(isl);
      for (const [npc, f] of Object.entries(before.friends as Record<string, any>)) {
        expect(after.friends[npc]!.points).toBeGreaterThan(f.points);
        expect(after.friends[npc]!.level).toBeGreaterThanOrEqual(f.level);
      }
      for (const [item, n] of Object.entries(before.inventory as Record<string, number>)) {
        // sold or given away only by the player: these two days do neither
        expect(after.inventory[item] ?? 0).toBeGreaterThanOrEqual(n);
      }
      for (const key of Object.keys(before.learning.items)) expect(after.learning.items[key]).toEqual(before.learning.items[key]);
      for (const day of Object.keys(before.history)) expect(after.history[day]).toBeDefined();
    }
    expect(s.family.team.claimed).toEqual(expect.objectContaining(RELEASE.family.team.claimed));
    // and what the game wrote loads again
    const again = loadSave(storage, clock.now());
    expect(again.status).toBe('loaded');
    expect(again.save).toEqual(s);
  });
});
