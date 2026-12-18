/**
 * Save v5 (Tito's daily basket): `DayState.soldPearls`. The released save (v3) and a v4 save load
 * with an empty basket and nothing else changed; a v5 value survives a reload.
 */
import { describe, expect, it } from 'vitest';
import releaseJson from '../fixtures/save-release-1.json';
import { migrate } from '../../src/core/save/migrations';
import { SAVE_VERSION } from '../../src/core/types';
import { CONFIG } from '../../src/core/config';

const RELEASE = releaseJson as unknown as Record<string, any>;
const fresh = (): Record<string, any> => JSON.parse(JSON.stringify(RELEASE));

describe('save v5: soldPearls', () => {
  it('the released v3 save loads with soldPearls 0 on every player and the rest of the day intact', () => {
    const s = migrate(fresh(), RELEASE.updatedAt)!;
    expect(s.v).toBe(SAVE_VERSION);
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(5);
    for (const id of RELEASE.order) {
      const before = RELEASE.profiles[id];
      const after = s.profiles[id];
      expect(after.day.soldPearls).toBe(0);
      expect(after.day.day).toBe(before.day.day);
      expect(after.day.quests.map(q => q.id)).toEqual(before.day.quests.map((q: { id: string }) => q.id));
      expect(after.day.completeClaimed).toBe(before.day.completeClaimed);
      expect(after.wallet).toEqual(before.wallet);
      expect(after.inventory).toEqual(before.inventory);
    }
  });

  it('a v4 save (no soldPearls) gets 0; nothing it stored is lost', () => {
    const v4 = migrate(fresh(), RELEASE.updatedAt)! as unknown as Record<string, any>;
    v4.v = 4;
    for (const p of Object.values<Record<string, any>>(v4.profiles)) delete p.day.soldPearls;
    const s = migrate(JSON.parse(JSON.stringify(v4)), RELEASE.updatedAt)!;
    expect(s.v).toBe(SAVE_VERSION);
    for (const [id, p] of Object.entries<Record<string, any>>(v4.profiles)) {
      expect(s.profiles[id].day).toEqual({ ...p.day, soldPearls: 0 });
      expect(s.profiles[id].wallet).toEqual(p.wallet);
      expect(s.profiles[id].questSeen).toEqual(p.questSeen);
    }
  });

  it('a stored basket survives a reload; a broken value becomes 0', () => {
    const s = migrate(fresh(), RELEASE.updatedAt)! as unknown as Record<string, any>;
    const [a, b] = RELEASE.order as string[];
    s.profiles[a].day.soldPearls = 45;
    if (b) s.profiles[b].day.soldPearls = -3;
    const again = migrate(JSON.parse(JSON.stringify(s)), RELEASE.updatedAt)!;
    expect(again.profiles[a].day.soldPearls).toBe(45);
    if (b) expect(again.profiles[b].day.soldPearls).toBe(0);
  });

  it('a huge stored value loads as a full basket (capped at the daily limit)', () => {
    const s = migrate(fresh(), RELEASE.updatedAt)! as unknown as Record<string, any>;
    const [a] = RELEASE.order as string[];
    s.profiles[a!].day.soldPearls = 1e15;
    const again = migrate(JSON.parse(JSON.stringify(s)), RELEASE.updatedAt)!;
    expect(again.profiles[a!].day.soldPearls).toBe(CONFIG.prices.sellPearlsPerDay);
  });
});
