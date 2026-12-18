import { describe, expect, it } from 'vitest';
import { claimTeamMilestone, claimableMilestones, familyStars, lighthouseGlow, teamMilestones } from '../../src/core/team';
import {
  claimCollection, collectionProgress, deleteSavedOutfit, equip, markSeen, saveOutfit, unequip, wearSavedOutfit,
} from '../../src/core/wardrobe';
import { grantReward } from '../../src/core/economy';
import { CONFIG } from '../../src/core/config';
import type { IslandQuest } from '../../src/core/types';
import { createHarness, prof } from './fixtures';

describe('team (Faro de Estrellas)', () => {
  it('family total, glow clamped, each profile claims its own copy once', () => {
    const h = createHarness({ profiles: 2 });
    expect(lighthouseGlow(h.save)).toBe(0);
    h.run((s, ctx) => grantReward(s, ctx, h.pid(0), { stars: 30 }, 'parent'));
    h.run((s, ctx) => grantReward(s, ctx, h.pid(1), { stars: 25 }, 'parent'));
    expect(familyStars(h.save)).toBe(55);
    expect(lighthouseGlow(h.save)).toBeCloseTo(Math.sqrt(55 / 1600));
    expect(h.run((s, ctx) => claimableMilestones(s, ctx, h.pid(1)))).toEqual(['team20', 'team50']);
    expect(h.run((s, ctx) => claimTeamMilestone(s, ctx, h.pid(1), 'team100'))).toEqual({ ok: false, error: 'locked' });
    const r = h.run((s, ctx) => claimTeamMilestone(s, ctx, h.pid(1), 'team50'));
    expect(r).toEqual({ ok: true, value: { items: [{ item: 'team_0', qty: 1 }] } });
    expect(h.run((s, ctx) => claimTeamMilestone(s, ctx, h.pid(1), 'team50'))).toEqual({ ok: false, error: 'already_done' });
    expect(prof(h, 1).inventory.team_0).toBe(1);
    // the other twin still has its own copy waiting
    expect(h.run((s, ctx) => claimableMilestones(s, ctx, h.pid(0)))).toEqual(['team20', 'team50']);
    expect(h.run((s, ctx) => claimTeamMilestone(s, ctx, h.pid(0), 'team50')).ok).toBe(true);
    expect(prof(h, 0).inventory.team_0).toBe(1);
  });

  it('team500 still pays the "Faro encendido" sticker; the ladder goes on to 1600', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { stars: 900 }, 'parent'));
    expect(lighthouseGlow(h.save)).toBeCloseTo(Math.sqrt(900 / 1600));
    const views = h.run((s, ctx) => teamMilestones(s, ctx, h.pid()));
    expect(views.find(m => m.id === 'team500')).toMatchObject({ reached: true, claimed: false, reward: { boxes: ['big'], items: [{ item: 'stk_faro', qty: 1 }] } });
    expect(views.find(m => m.id === 'team950')).toMatchObject({ reached: false });
    expect(h.run((s, ctx) => claimableMilestones(s, ctx, h.pid()))).toEqual(['team20', 'team50', 'team100', 'team170', 'team260', 'team370', 'team500', 'team700']);
    expect(h.run((s, ctx) => claimTeamMilestone(s, ctx, h.pid(), 'team950'))).toEqual({ ok: false, error: 'locked' });
  });

  it('the long ladder: three more team pieces, a Cajota and the "Faro dorado" sticker at 1600; glow tops at 1', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { stars: 1700 }, 'parent'));
    expect(lighthouseGlow(h.save)).toBe(1);
    const views = h.run((s, ctx) => teamMilestones(s, ctx, h.pid()));
    expect(views.map(m => m.id)).toEqual(['team20', 'team50', 'team100', 'team170', 'team260', 'team370', 'team500', 'team700', 'team950', 'team1250', 'team1600']);
    expect(views.find(m => m.id === 'team700')!.reward).toEqual({ items: [{ item: 'team_4', qty: 1 }] });
    expect(views.find(m => m.id === 'team950')!.reward).toEqual({ boxes: ['big'] });
    expect(views.find(m => m.id === 'team1250')!.reward).toEqual({ items: [{ item: 'team_5', qty: 1 }], boxes: ['medium'] });
    expect(views.at(-1)!.reward).toEqual({ items: [{ item: 'team_6', qty: 1 }, { item: 'stk_faro_oro', qty: 1 }], boxes: ['big'] });
    for (const id of CONFIG.team.milestones.map(x => x.id)) expect(h.run((s, ctx) => claimTeamMilestone(s, ctx, h.pid(), id)).ok).toBe(true);
    expect(prof(h).album.stickers).toEqual(expect.arrayContaining(['stk_faro', 'stk_faro_oro']));
    expect([0, 1, 2, 3, 4, 5, 6].every(i => prof(h).inventory[`team_${i}`] === 1)).toBe(true);
  });

  it('a family at 80 stars keeps about the glow it had (sqrt curve over 1600)', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { stars: 80 }, 'parent'));
    expect(Math.abs(lighthouseGlow(h.save) - 80 / 500)).toBeLessThan(0.07);
  });

  it('claims stored before the ladder grew stay valid; the new milestones open for everyone', () => {
    const h = createHarness({ profiles: 2 });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(0), { stars: 400 }, 'parent'));
    h.run((s, ctx) => grantReward(s, ctx, h.pid(1), { stars: 320 }, 'parent'));
    h.run(s => { s.family.team.claimed[h.pid(0)] = ['team20', 'team50', 'team100', 'team170', 'team260', 'team370', 'team500']; });
    expect(h.run((s, ctx) => claimableMilestones(s, ctx, h.pid(0)))).toEqual(['team700']);
    expect(h.run((s, ctx) => claimTeamMilestone(s, ctx, h.pid(0), 'team700')).ok).toBe(true);
    expect(prof(h, 0).inventory.team_4).toBe(1);
  });
});

describe('wardrobe', () => {
  it('equip owned outfit pieces only, in their slot; unequip', () => {
    const h = createHarness({ profiles: 1 });
    expect(h.run((s, ctx) => equip(s, ctx, h.pid(), 'o_r1_0'))).toEqual({ ok: false, error: 'not_owned' });
    expect(h.run((s, ctx) => equip(s, ctx, h.pid(), 'shell_a'))).toEqual({ ok: false, error: 'invalid' });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { items: [{ item: 'o_r1_0', qty: 1 }] }, 'other'));
    expect(prof(h).fresh).toContain('o_r1_0');
    expect(h.run((s, ctx) => equip(s, ctx, h.pid(), 'o_r1_0'))).toEqual({ ok: true, value: { slot: 'head', changed: true } });
    expect(prof(h).outfit.head).toBe('o_r1_0');
    expect(prof(h).fresh).not.toContain('o_r1_0');
    expect(h.run((s, ctx) => equip(s, ctx, h.pid(), 'o_r1_0'))).toEqual({ ok: true, value: { slot: 'head', changed: false } });
    h.run((s, ctx) => unequip(s, ctx, h.pid(), 'head'));
    expect(prof(h).outfit.head).toBeUndefined();
  });

  it('wearing something new advances a "wear" Aventura', () => {
    const h = createHarness({ profiles: 1 });
    h.run(s => {
      const p = s.profiles[h.pid()];
      const q: IslandQuest = {
        id: `${p.day.day}:island:w`, day: p.day.day, kind: 'island', title: 'Estrena', icon: 'shirt', status: 'open',
        reward: { pearls: 10, xp: 12 }, order: 3, template: 't_wear', island: 'shimu', goal: { type: 'wear', slot: 'neck' }, progress: 0, target: 1,
      };
      p.day.quests = [q];
    });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { items: [{ item: 'o_r1_0', qty: 1 }, { item: 'o_r1_2', qty: 1 }] }, 'other'));
    h.run((s, ctx) => equip(s, ctx, h.pid(), 'o_r1_0')); // head: not the asked slot
    expect(prof(h).day.quests[0].status).toBe('open');
    h.run((s, ctx) => equip(s, ctx, h.pid(), 'o_r1_2')); // neck
    expect(prof(h).day.quests[0].status).toBe('done');
  });

  it('saved outfits: limit, and pieces no longer owned are dropped when worn', () => {
    const h = createHarness({ profiles: 1 });
    for (let i = 0; i < CONFIG.limits.savedOutfits; i++) expect(h.run((s, ctx) => saveOutfit(s, ctx, h.pid())).ok).toBe(true);
    expect(h.run((s, ctx) => saveOutfit(s, ctx, h.pid(), 'otro'))).toEqual({ ok: false, error: 'limit_reached' });
    expect(prof(h).savedOutfits[0].name).toBe('Atuendo 1');
    h.run(s => { delete s.profiles[h.pid()].inventory.st_cap; s.profiles[h.pid()].outfit = {}; });
    h.run((s, ctx) => wearSavedOutfit(s, ctx, h.pid(), 0));
    expect(prof(h).outfit).toEqual({ body: 'st_shirt', feet: 'st_shoes' });
    h.run((s, ctx) => deleteSavedOutfit(s, ctx, h.pid(), 0));
    expect(prof(h).savedOutfits).toHaveLength(CONFIG.limits.savedOutfits - 1);
  });

  it('collections: progress, bonus paid once and only when complete', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { items: ['o_r1_0', 'o_r1_1', 'o_r1_2'].map(item => ({ item, qty: 1 })) }, 'other'));
    expect(h.run((s, ctx) => collectionProgress(s, ctx, h.pid()))[0]).toMatchObject({ owned: 3, total: 4, complete: false });
    expect(h.run((s, ctx) => claimCollection(s, ctx, h.pid(), 'c_test'))).toEqual({ ok: false, error: 'not_allowed' });
    h.clearEvents();
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { items: [{ item: 'o_r1_3', qty: 1 }] }, 'other'));
    expect(h.eventsOf('collection_complete').map(e => e.collection)).toEqual(['c_test']);
    const p0 = prof(h).wallet.pearls;
    expect(h.run((s, ctx) => claimCollection(s, ctx, h.pid(), 'c_test')).ok).toBe(true);
    expect(h.run((s, ctx) => claimCollection(s, ctx, h.pid(), 'c_test'))).toEqual({ ok: false, error: 'already_done' });
    expect(prof(h).wallet.pearls).toBe(p0 + 50);
  });

  it('markSeen clears "nuevo" marks', () => {
    const h = createHarness({ profiles: 1 });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { items: [{ item: 'shell_a', qty: 1 }, { item: 'gem', qty: 1 }] }, 'other'));
    h.run((s, ctx) => markSeen(s, ctx, h.pid(), ['gem']));
    expect(prof(h).fresh).toEqual(['shell_a']);
    h.run((s, ctx) => markSeen(s, ctx, h.pid(), 'all'));
    expect(prof(h).fresh).toEqual([]);
  });
});
