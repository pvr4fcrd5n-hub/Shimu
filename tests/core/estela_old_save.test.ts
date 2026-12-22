/**
 * Estela (Cumbre Estelar) arrived after families already had saves. A profile saved before she
 * existed has no friend state for her: it must load unchanged (no save version bump, no migration
 * step) and still meet her, talk, gain hearts and get her pieces and sticker.
 */
import { describe, expect, it } from 'vitest';
import { setActiveProfile } from '../../src/core/family';
import { addFriendPoints, friendProgress, talk } from '../../src/core/friends';
import { migrate } from '../../src/core/save/migrations';
import { SAVE_VERSION, type SaveFile } from '../../src/core/types';
import { CATALOGS } from '../../src/data';
import { createHarness, localMs, prof } from './fixtures';
import { CONFIG } from '../../src/core/config';

describe('Estela and saves made before her', () => {
  it('an old profile without her friend state loads, meets her and reaches five hearts', () => {
    const now = localMs(2026, 12, 20, 10);
    const h = createHarness({ profiles: 1, now, data: CATALOGS });
    // the save as it was: friendships with the earlier friends only
    h.run((s, ctx) => talk(s, ctx, h.pid(), 'tula'));
    h.run((s, ctx) => addFriendPoints(s, ctx, h.pid(), 'pino', 14));
    const old = JSON.parse(JSON.stringify(h.save)) as SaveFile;
    delete old.profiles[h.pid()].friends.estela;
    expect(Object.keys(old.profiles[h.pid()].friends).sort()).toEqual(['pino', 'tula']);

    const loaded = migrate(JSON.parse(JSON.stringify(old)), now)!;
    expect(loaded).not.toBeNull();
    expect(loaded.v).toBe(SAVE_VERSION);
    expect(loaded.v).toBe(old.v);
    expect(loaded.profiles[h.pid()].friends).toEqual(old.profiles[h.pid()].friends);
    expect(loaded.profiles[h.pid()].friends.estela).toBeUndefined();
    expect(friendProgress(loaded.profiles[h.pid()].friends.estela)).toMatchObject({ level: 0, points: 0 });

    h.save = loaded;
    const first = h.run((s, ctx) => talk(s, ctx, h.pid(), 'estela'));
    expect(first.ok && first.value).toMatchObject({ npc: 'estela', kind: 'first', paid: true });
    expect(prof(h).friends.estela).toMatchObject({ met: true, points: CONFIG.friendship.talkPointsEarly });
    // the earlier friendships are untouched
    expect(prof(h).friends.pino.points).toBe(old.profiles[h.pid()].friends.pino.points);

    h.run((s, ctx) => addFriendPoints(s, ctx, h.pid(), 'estela', 70));
    const p = prof(h);
    expect(p.friends.estela.level).toBe(5);
    const gifts = CATALOGS.friendGifts.estela;
    expect(gifts).toEqual({ piece1: 'o_friend_estela_cap', piece2: 'o_friend_estela_scarf' });
    expect(p.inventory[gifts.piece1]).toBe(1);
    expect(p.inventory[gifts.piece2]).toBe(1);
    expect(p.album.stickers).toContain('st_friend_estela');

    // and the result survives a save/load round trip
    const again = migrate(JSON.parse(JSON.stringify(h.save)), h.now)!;
    expect(again.profiles[h.pid()].friends.estela).toEqual(p.friends.estela);
  });

  it('Estela is a lamb on Cumbre Estelar who wears her own star cap', () => {
    const e = CATALOGS.npcs.estela!;
    expect(e).toMatchObject({ name: 'Estela', island: 'cumbre', avatar: { species: 'borreguito', eyes: 'sparkle' } });
    expect(Object.values(e.outfit ?? {})).toEqual(['o_friend_estela_cap']);
    expect(CATALOGS.stickers['friend:estela']).toBe('st_friend_estela');
    expect(CATALOGS.dialogue.estela).toBeDefined();
  });
});

describe('Cumbre Estelar and players who already have the stars', () => {
  it('opens when the player comes in, once, with the pilot\'s letter; never a "soon" island', () => {
    const now = localMs(2026, 12, 20, 10);
    const h = createHarness({ profiles: 1, now, data: CATALOGS });
    const price = CATALOGS.islands.find(i => i.id === 'cumbre')!.stars;
    // the save as the earlier version left it: stars past the price, the island not known yet
    h.run(s => {
      const p = s.profiles[h.pid()];
      p.wallet.stars = price + 12;
      p.islands.unlocked = ['shimu', 'coral', 'bosque'];
    });
    expect(prof(h).islands.unlocked).not.toContain('cumbre');
    const letters = prof(h).mailbox.length;

    h.run((s, ctx) => setActiveProfile(s, ctx, h.pid()));
    expect(prof(h).islands.unlocked).toEqual(['shimu', 'coral', 'bosque', 'cumbre']);
    expect(h.eventsOf('island_unlocked').map(e => e.island)).toEqual(['cumbre']);
    expect(prof(h).mailbox.length).toBe(letters + 1);

    h.run((s, ctx) => setActiveProfile(s, ctx, h.pid()));
    expect(h.eventsOf('island_unlocked')).toHaveLength(1);
    expect(prof(h).mailbox.length).toBe(letters + 1);
    expect(prof(h).islands.unlocked).not.toContain('numeros');
  });

  it('Laguna Cristal opens the same way for whoever already has its stars, together with Cumbre, once', () => {
    const h = createHarness({ profiles: 1, now: localMs(2026, 12, 23, 10), data: CATALOGS });
    h.run(s => { const p = s.profiles[h.pid()]; p.wallet.stars = CATALOGS.islands.find(i => i.id === 'numeros')!.stars; p.islands.unlocked = ['shimu', 'coral', 'bosque']; });
    h.run((s, ctx) => setActiveProfile(s, ctx, h.pid()));
    h.run((s, ctx) => setActiveProfile(s, ctx, h.pid()));
    expect(prof(h).islands.unlocked).toEqual(['shimu', 'coral', 'bosque', 'cumbre', 'numeros']);
    expect(h.eventsOf('island_unlocked').map(e => e.island)).toEqual(['cumbre', 'numeros']);
  });

  it('stays closed for a player below the price', () => {
    const h = createHarness({ profiles: 1, now: localMs(2026, 12, 20, 10), data: CATALOGS });
    h.run((s, ctx) => setActiveProfile(s, ctx, h.pid()));
    expect(prof(h).islands.unlocked).not.toContain('cumbre');
    expect(h.eventsOf('island_unlocked')).toHaveLength(0);
  });
});
