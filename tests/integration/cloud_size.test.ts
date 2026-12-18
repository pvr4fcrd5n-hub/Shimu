/**
 * Family cloud limits a real family can hit (server/store.ts LIMITS): the packed size of a player
 * after long play against the server's 900 kB `data` limit and 16 kB `card` limit, and of the
 * family document against 200 kB. Prints the measured numbers.
 */
import { describe, expect, it } from 'vitest';
import { LIMITS } from '../../server/store';
import { CATALOGS } from '../../src/data';
import { CONFIG } from '../../src/core/config';
import { familyDoc, packCard, packDocText, packPlayer } from '../../src/core/cloud';
import type { Letter, Profile } from '../../src/core/types';
import { EAGER, TYPICAL, simulate } from './sim';

const kb = (n: number) => `${(n / 1000).toFixed(1)} kB`;

describe('sizes after long play', () => {
  it('a player after 60 days of eager play, then a worst-case mailbox and message memory, stays far below the server limits', () => {
    const { t, pa } = simulate(EAGER, TYPICAL, CATALOGS, 60);
    const save = t.game.store.get();
    const p = save.profiles[pa]!;
    const played = packPlayer(p).length;
    const raw = JSON.stringify(p).length;
    // worst case on top: a child who never opens the Buzón (unread letters are never pruned) gets
    // two long parent letters and two Cariñitos a day for 60 days; message memory full
    const heavy = JSON.parse(JSON.stringify(p)) as Profile;
    const letters: Letter[] = [];
    for (let i = 0; i < 240; i++) {
      letters.push({
        id: `l_${i.toString(36)}_${(i * 7919).toString(36)}`, from: { kind: 'parent', name: 'Papás' }, title: `Carta número ${i} para ti, con mucho cariño`,
        body: `Hoy ${i % 3 ? 'ordenaste' : 'leíste'} muy bien. `.repeat(20).slice(0, CONFIG.limits.letterBodyMax), at: 1_800_000_000_000 + i * 3_600_000,
        read: false, claimed: false, gift: { pearls: 50 },
      } as unknown as Letter);
    }
    heavy.mailbox = [...heavy.mailbox, ...letters];
    heavy.received = Array.from({ length: CONFIG.cloud.receivedMax + CONFIG.cloud.serverWaitingMax }, (_, i) => `cmd_${(i * 104729).toString(36).padStart(12, 'x')}`);
    const worst = packPlayer(heavy).length;
    const card = packCard(p).length;
    const doc = packDocText(familyDoc(save)).length;
    console.log(`[cloud sizes] 60-day eager player: ${kb(played)} packed (${kb(raw)} JSON); worst case ${kb(worst)}; card ${card} B; family document ${kb(doc)}; limits data ${kb(LIMITS.data)}, card ${kb(LIMITS.card)}, doc ${kb(LIMITS.doc)}`);
    expect(played).toBeLessThan(LIMITS.data / 10);
    expect(worst).toBeLessThan(LIMITS.data / 3);
    expect(card).toBeLessThan(LIMITS.card / 10);
    expect(doc).toBeLessThan(LIMITS.doc / 10);
  }, 120_000);
});
