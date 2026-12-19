import { describe, expect, it } from 'vitest';
import { addFriendPoints, friendLevelFor, gift, talk } from '../../src/core/friends';
import { canSendCarinito, claimLetterGift, deliverLetter, readLetter, sendCarinito } from '../../src/core/mail';
import { grantReward } from '../../src/core/economy';
import type { IslandQuest } from '../../src/core/types';
import { CONFIG } from '../../src/core/config';
import { createHarness, localMs, prof } from './fixtures';

describe('friendship', () => {
  it('heart levels at 4, 12, 26, 46, 72 points', () => {
    expect([0, 3, 4, 11, 12, 25, 26, 45, 46, 71, 72, 500].map(friendLevelFor)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  });

  it('first talk of the day pays +4 below 3 hearts (+2 from 3 hearts on) and 4 XP, later talks pay nothing; first meeting dialogue once', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 3, 10, 10) });
    const xp0 = prof(h).xp;
    const first = h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    expect(first).toMatchObject({ ok: true, value: { kind: 'first', paid: true, lines: ['¡Hola! Soy Tula.', '¡Mucho gusto!'] } });
    expect(first.ok && first.value.reward?.friendship).toEqual({ npc: 'tula', points: CONFIG.friendship.talkPointsEarly });
    const second = h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    expect(second).toMatchObject({ ok: true, value: { kind: 'level', level: 1, paid: false } }); // 4 points: 1 heart
    expect(h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'))).toMatchObject({ ok: true, value: { kind: 'daily', paid: false } });
    expect(prof(h).friends.tula.points).toBe(4);
    expect(prof(h).xp).toBe(xp0 + 4);
    h.advanceDays(1);
    expect(h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'))).toMatchObject({ ok: true, value: { paid: true } });
    expect(prof(h).friends.tula.points).toBe(8);
    // from heart level 3 on the first talk gives the normal points
    h.run((s, ctx) => addFriendPoints(s, ctx, h.pid(), 'tula', 26 - 8)); // 26 → level 3
    expect(prof(h).friends.tula.level).toBe(CONFIG.friendship.earlyBelowLevel);
    h.advanceDays(1);
    const later = h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    expect(later.ok && later.value.reward?.friendship).toEqual({ npc: 'tula', points: CONFIG.friendship.talkPoints });
    expect(prof(h).friends.tula.points).toBe(26 + CONFIG.friendship.talkPoints);
  });

  it('a reached heart level shows its beat once, then daily chat again', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 3, 10, 10) });
    h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    h.run((s, ctx) => addFriendPoints(s, ctx, h.pid(), 'tula', 2)); // 4 → level 1
    const a = h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    h.run((s, ctx) => addFriendPoints(s, ctx, h.pid(), 'tula', 8)); // 12 → level 2
    const b = h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    const c = h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    expect(a.ok && a.value).toMatchObject({ kind: 'level', level: 1 });
    expect(b.ok && b.value).toMatchObject({ kind: 'level', level: 2 });
    expect(c.ok && c.value).toMatchObject({ kind: 'daily' });
  });

  it('when several heart levels were reached at once, the beat of the highest one is said, not an old one', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 3, 10, 10) });
    h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    h.run((s, ctx) => addFriendPoints(s, ctx, h.pid(), 'tula', 30)); // 32 → level 3 in one go
    const a = h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    const b = h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    expect(a.ok && a.value).toMatchObject({ kind: 'level', level: 3 });
    expect(b.ok && b.value).toMatchObject({ kind: 'daily' });
  });

  it('fiesta chats in season, mixed with the daily lines', () => {
    const h = createHarness({ profiles: 1, now: localMs(2026, 12, 20, 10) });
    h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula')); // level beat (1 heart)
    const kinds = new Set<string>();
    for (let d = 0; d < 4; d++) {
      let r = h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
      if (r.ok && r.value.kind === 'level') r = h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
      expect(r.ok).toBe(true);
      if (!r.ok) continue;
      kinds.add(r.value.kind);
      if (r.value.kind === 'fiesta') expect(r.value.lines).toEqual(['Tula: ¡felices fiestas!']);
      h.advanceDays(1);
    }
    expect([...kinds].sort()).toEqual(['daily', 'fiesta']);
  });

  it('every heart level pays its reward exactly once (levels 3 and 5: friend pieces)', () => {
    const h = createHarness({ profiles: 1 });
    const pearls0 = prof(h).wallet.pearls;
    const boxes0 = prof(h).boxes.length;
    h.clearEvents();
    h.run((s, ctx) => addFriendPoints(s, ctx, h.pid(), 'tula', 100));
    const p = prof(h);
    expect(p.friends.tula.level).toBe(5);
    expect(h.eventsOf('friend_level').map(e => e.level)).toEqual([1, 2, 3, 4, 5]);
    expect(p.wallet.pearls).toBe(pearls0 + 20);
    expect(p.boxes.slice(boxes0).map(b => b.tier)).toEqual(['small', 'medium']);
    expect(p.inventory.tula_1).toBe(1);
    expect(p.inventory.tula_2).toBe(1);
    expect(p.inventory.stk_tula).toBe(1);
    expect(p.mailbox.filter(l => l.from.kind === 'npc' && l.from.id === 'tula')).toHaveLength(1);
    h.run((s, ctx) => addFriendPoints(s, ctx, h.pid(), 'tula', 100));
    expect(prof(h).inventory.tula_1).toBe(1);
    expect(prof(h).wallet.pearls).toBe(pearls0 + 20);
  });

  it('gifts: one per friend per day, loved items double, outfits cannot be given', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 3, 10, 10) });
    // only the daily gift counts here (a "deliver a cupcake to Tula" Aventura drawn today would add its own points)
    h.run(s => { const p = s.profiles[h.pid()]; p.day.quests = p.day.quests.filter(q => q.kind !== 'island'); });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { items: [{ item: 'cupcake', qty: 3 }, { item: 'shell_a', qty: 2 }] }, 'other'));
    expect(h.run((s, ctx) => gift(s, ctx, h.pid(), 'tula', 'cupcake'))).toMatchObject({ ok: true, value: { loved: true, points: 6 } });
    expect(h.run((s, ctx) => gift(s, ctx, h.pid(), 'tula', 'cupcake'))).toEqual({ ok: false, error: 'limit_reached' });
    expect(prof(h).inventory.cupcake).toBe(2);
    expect(h.run((s, ctx) => gift(s, ctx, h.pid(), 'tito', 'shell_a'))).toMatchObject({ ok: true, value: { loved: false, points: 3 } });
    expect(h.run((s, ctx) => gift(s, ctx, h.pid(), 'tito', 'st_shirt'))).toEqual({ ok: false, error: 'not_allowed' });
    expect(h.run((s, ctx) => gift(s, ctx, h.pid(), 'robin', 'gem'))).toEqual({ ok: false, error: 'not_owned' });
    h.advanceDays(1);
    expect(h.run((s, ctx) => gift(s, ctx, h.pid(), 'tula', 'cupcake')).ok).toBe(true);
    expect(prof(h).friends.tula.points).toBe(12);
  });

  it('a deliver quest can be handed in even after the daily gift was used', () => {
    const h = createHarness({ profiles: 1, now: localMs(2027, 3, 10, 10) });
    h.run((s, ctx) => grantReward(s, ctx, h.pid(), { items: [{ item: 'cupcake', qty: 2 }] }, 'other'));
    h.run(s => {
      const p = s.profiles[h.pid()];
      const q: IslandQuest = {
        id: `${p.day.day}:island:d`, day: p.day.day, kind: 'island', title: 'Pastelito', icon: 'gift', status: 'open',
        reward: { pearls: 10, xp: 12, friendship: { npc: 'tula', points: 3 } }, order: 5, template: 't_deliver', island: 'shimu',
        goal: { type: 'deliver', item: 'cupcake', npc: 'tula' }, progress: 0, target: 1, npc: 'tula',
      };
      p.day.quests = [q];
    });
    h.run((s, ctx) => gift(s, ctx, h.pid(), 'tula', 'cupcake'));
    // first gift was both the daily gift and the delivery
    expect(prof(h).day.quests[0].status).toBe('done');
    expect(prof(h).friends.tula.points).toBe(6 + 3);
  });
});

describe('mail', () => {
  it('letters with gifts are claimed once', () => {
    const h = createHarness({ profiles: 1 });
    const l = h.run((s, ctx) => deliverLetter(s, ctx, h.pid(), { from: { kind: 'parent', name: 'Mamá' }, title: 'Hola', body: 'Te quiero', gift: { pearls: 30 } }));
    if (!l.ok) throw new Error(l.error);
    const p0 = prof(h).wallet.pearls;
    expect(h.run((s, ctx) => claimLetterGift(s, ctx, h.pid(), l.value.id)).ok).toBe(true);
    expect(h.run((s, ctx) => claimLetterGift(s, ctx, h.pid(), l.value.id))).toEqual({ ok: false, error: 'already_done' });
    expect(prof(h).wallet.pearls).toBe(p0 + 30);
    expect(prof(h).mailbox[0].read).toBe(true);
    const plain = h.run((s, ctx) => deliverLetter(s, ctx, h.pid(), { from: { kind: 'system', name: 'Lumi' }, title: 'x', body: 'y' }));
    if (!plain.ok) throw new Error(plain.error);
    expect(plain.value.claimed).toBe(true);
    expect(h.run((s, ctx) => claimLetterGift(s, ctx, h.pid(), plain.value.id))).toEqual({ ok: false, error: 'empty' });
    expect(h.run((s, ctx) => readLetter(s, ctx, h.pid(), plain.value.id)).ok).toBe(true);
  });

  it('Cariñito: once per day per sender and receiver pair, cannot be farmed, takes nothing from the sender', () => {
    const h = createHarness({ profiles: 2 });
    const [a, b] = [h.pid(0), h.pid(1)];
    const pa = prof(h, 0).wallet.pearls;
    expect(h.run((s, ctx) => sendCarinito(s, ctx, a, b)).ok).toBe(true);
    expect(h.run((s, ctx) => sendCarinito(s, ctx, a, b))).toEqual({ ok: false, error: 'limit_reached' });
    expect(h.run((s, ctx) => sendCarinito(s, ctx, a, a))).toEqual({ ok: false, error: 'not_allowed' });
    expect(h.run((s, ctx) => canSendCarinito(s, ctx, a))).toBe(false);
    expect(prof(h, 0).wallet.pearls).toBe(pa);
    expect(prof(h, 0).xp).toBe(2);
    // the receiver can send back once
    expect(h.run((s, ctx) => sendCarinito(s, ctx, b, a)).ok).toBe(true);
    // receiver claims 5 pearls + 2 XP, only once
    const letter = prof(h, 1).mailbox.find(l => l.from.kind === 'twin')!;
    const pb = prof(h, 1).wallet.pearls;
    h.run((s, ctx) => claimLetterGift(s, ctx, b, letter.id));
    h.run((s, ctx) => claimLetterGift(s, ctx, b, letter.id));
    expect(prof(h, 1).wallet.pearls).toBe(pb + 5);
    // a day later it works again; across 10 days at most 10 letters
    for (let d = 0; d < 10; d++) {
      h.advanceDays(1);
      h.run((s, ctx) => sendCarinito(s, ctx, a, b));
      h.run((s, ctx) => sendCarinito(s, ctx, a, b));
    }
    expect(prof(h, 1).mailbox.filter(l => l.from.kind === 'twin')).toHaveLength(11);
  });
});
