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
import type { Letter, Profile, SessionResult } from '../../src/core/types';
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

  it('four players with 90 study sessions each (60 planned + 30 extra, the main line\'s cap), each with a kept copy, a full document and a full message box fit one family\'s allowance', () => {
    const { t, pa } = simulate(EAGER, TYPICAL, CATALOGS, 60);
    const p = JSON.parse(JSON.stringify(t.game.store.get().profiles[pa]!)) as Profile;
    // 90 results of about 850 bytes, with keys that do not repeat (packing cannot squeeze them)
    let seed = 12345;
    const rnd = (): string => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed.toString(36); };
    const sessions: SessionResult[] = [];
    for (let i = 0; i < 90; i++) {
      const answers = Array.from({ length: 8 }, () => ({ key: `pack_${rnd()}/item_${rnd()}`, ok: seed % 3 > 0, tries: 1 + (seed % 3), ms: seed % 60000, hint: seed % 5 === 0 }));
      sessions.push({
        id: `s_${rnd()}_${i}`, packId: `pack_${rnd()}`, skills: [`pack_${rnd()}/u_${rnd()}/k_${rnd()}`], mode: i % 9 ? 'practice' : 'exam',
        startedAt: 1_800_000_000_000 + i * 86_400_000, endedAt: 1_800_000_600_000 + i * 86_400_000, total: 8, firstTry: 6, stars: 2,
        ...(i % 9 ? {} : { grade: 8 }), answers,
      } as SessionResult);
    }
    const each = JSON.stringify(sessions).length / sessions.length;
    p.learning.sessions = sessions;
    const packed = packPlayer(p).length;
    const card = packCard(p).length;
    // the whole family at its fullest: every player's data and the copy a move keeps, the
    // document at its limit, the message box at its limit
    const family = 4 * (2 * packed + card) + LIMITS.doc + LIMITS.commandsPerFamily * LIMITS.commandBody;
    console.log(`[cloud sizes] 90 sessions (${each.toFixed(0)} B each): player ${kb(packed)} packed; 4 players at the fullest ${kb(family)} of ${kb(LIMITS.familyBytes)}`);
    expect(each).toBeGreaterThan(700);
    expect(packed).toBeLessThan(LIMITS.data / 3);
    expect(family).toBeLessThan(LIMITS.familyBytes);
  }, 120_000);
});
