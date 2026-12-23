/** La abejita que deletrea: every word dealt can be spelled, and jars, stars and prizes are never lost, skipped or paid twice. */
import { describe, expect, it } from 'vitest';
import { BEE_CONTEST_STAT, beeInfo, beeStarKey, beeStars, dealBee, winBee, type BeeRound, type BeeTurn } from '../../src/core/bee';
import { CONFIG } from '../../src/core/config';
import { createRng } from '../../src/core/util/rng';
import { CATALOGS } from '../../src/data';
import { BEE_LEVELS } from '../../src/data/beeWords';
import { createHarness, prof, type Harness } from './fixtures';

const C = CONFIG.bee, LEVELS = BEE_LEVELS.map(l => l.level), ROUNDS: BeeRound[] = [...LEVELS, 'concurso'];
const deal = (level: BeeRound, seed: number, last: string[] = []): BeeTurn[] => dealBee(level, createRng(seed), last, BEE_LEVELS);
const words = (t: BeeTurn[]): string[] => t.map(x => x.word.w);
const jarOf = (w: string): number => BEE_LEVELS.find(l => l.words.some(x => x.w === w))!.level;
const win = (h: Harness, level: BeeRound, misses = 0) => h.run((s, ctx) => winBee(s, ctx, h.pid(), level, misses));
const won = (h: Harness, level: BeeRound, misses = 0) => { const r = win(h, level, misses); if (!r.ok) throw new Error(r.error); return r.value; };
const info = (h: Harness) => beeInfo(prof(h), h.ctx().day);

describe('a round', () => {
  it('different words, the shortest first, each with every letter it needs, no flower twice and wrong ones among them', () => {
    for (const level of ROUNDS) for (let seed = 1; seed <= 200; seed++) {
      const turns = deal(level, seed), why = `${level} #${seed} ${JSON.stringify(turns)}`, contest = level === 'concurso';
      if (turns.length !== (contest ? C.contestWords : C.words) || new Set(words(turns)).size !== turns.length) throw new Error(`words: ${why}`);
      if (turns.some((t, i) => i > 0 && t.word.w.length < turns[i - 1]!.word.w.length)) throw new Error(`order: ${why}`);
      if (contest ? new Set(words(turns).map(jarOf)).size !== C.contestWords : words(turns).some(w => jarOf(w) !== level)) throw new Error(`jars: ${why}`);
      for (const { word: { w }, petals, ghost, hidden } of turns) {
        if ([...w].some(l => !petals.includes(l))) throw new Error(`${w} cannot be spelled: ${why}`);
        if (new Set(petals).size !== petals.length || petals.some(l => !/^[a-z]$/.test(l))) throw new Error(`${w}, flowers: ${why}`);
        if (petals.length > 10 || petals.length - new Set(w).size < 2 || (!contest && petals.length < C.petals[level - 1]!)) throw new Error(`${w}, how many: ${why}`);
        if (ghost !== (level === 1) || hidden !== contest) throw new Error(`${w}, shown: ${why}`);
      }
    }
  });

  it('the likeliest mistake of the level is there: T with "duck", V with "bird"', () => {
    const has = (level: number, w: string, l: string): void => { for (let seed = 1; seed <= 60; seed++) for (const t of deal(level, seed)) if (t.word.w === w) expect(t.petals, w).toContain(l); };
    has(2, 'duck', 't'); has(5, 'bird', 'v'); has(5, 'van', 'b'); has(4, 'fox', 's'); has(6, 'sheep', 'c');
  });

  it('words of the round before do not come back while there are others, and never run out', () => {
    for (const level of ROUNDS) {
      const seen: string[] = [];
      for (let seed = 1; seed <= 40; seed++) {
        const now = words(deal(level, seed, seen));
        expect(now.filter(w => seen.slice(-5).includes(w)), `${level} #${seed}`).toEqual([]);
        seen.push(...now);
      }
      if (level !== 'concurso') expect(new Set(seen).size, `every word of ${level} comes`).toBe(BEE_LEVELS[level - 1]!.words.length);
    }
  });
});

describe('the jars', () => {
  it('stars by misses, one always', () => {
    expect([0, 2, 3, 6, 7, 99].map(m => beeStars(m, 5))).toEqual([3, 3, 2, 2, 1, 1]);
    expect([3, 4, 9, 10].map(m => beeStars(m, 8))).toEqual([3, 2, 2, 1]);
  });

  it('a level cannot be skipped, the contest waits for ten jars, and a bad call changes nothing', () => {
    const h = createHarness({ profiles: 1 }), before = JSON.stringify(h.save);
    for (const [level, misses] of [[2, 0], [0, 0], [1.5, 0], [NaN, 0], ['concurso', 0], [1, -1], [1, 0.5], [1, NaN]] as [BeeRound, number][]) expect(win(h, level, misses).ok, `${level} ${misses}`).toBe(false);
    expect(JSON.stringify(h.save)).toBe(before);
    for (const level of LEVELS) {
      expect(info(h)).toMatchObject({ jars: level - 1, level, contest: false });
      expect(win(h, 'concurso').ok).toBe(false);
      expect(won(h, level)).toMatchObject({ levelUp: true, opened: level === 10, contest: false });
    }
    expect(info(h)).toMatchObject({ jars: 10, contest: true, contestStars: 0, stars: Array(10).fill(3) });
  });

  it('the best stars stay, under their own keys', () => {
    const h = createHarness({ profiles: 1 });
    expect(won(h, 1, 7)).toMatchObject({ stars: 1, before: 0 });
    expect(won(h, 1, 0)).toMatchObject({ stars: 3, before: 1 });
    expect(won(h, 1, 5)).toMatchObject({ stars: 2, before: 3 });
    expect(prof(h).stats).toMatchObject({ 'game:bee': 1, bee: 3, 'bee:star:1': 3 });
    expect(info(h).stars).toEqual([3, ...Array(9).fill(0)]);
    // what an odd or older save may hold: a full jar always has a star
    h.run(s => { Object.assign(s.profiles[h.pid()]!.stats, { 'game:bee': 10, [beeStarKey(1)]: 99, [beeStarKey(2)]: NaN, [beeStarKey(3)]: -4, [BEE_CONTEST_STAT]: NaN }); });
    expect(info(h)).toMatchObject({ jars: 10, stars: [3, ...Array(9).fill(1)], contestStars: 0 });
  });

  it('a jar past the last one, from a newer version, counts as the last and cannot be played', () => {
    const h = createHarness({ profiles: 1 });
    h.run(s => { s.profiles[h.pid()]!.stats['game:bee'] = 14; });
    expect(info(h)).toMatchObject({ best: 10, level: 10, jars: 10, contest: true });
    expect(win(h, 11).ok).toBe(false);
    expect(won(h, 10)).toMatchObject({ next: 10, levelUp: false, opened: false });
    expect(prof(h).stats['game:bee']).toBe(14);
  });

  it('the prize is paid once a day, with the contest too, and a box once for its level', () => {
    const h = createHarness({ profiles: 1 }), daily = CONFIG.games.daily.pearls;
    expect(won(h, 1).reward.pearls).toBe(daily);
    for (const level of LEVELS) expect(won(h, level).reward).toEqual(level > 1 && CONFIG.games.levelBoxes[level] ? { boxes: CONFIG.games.levelBoxes[level] } : {});
    expect(won(h, 'concurso').reward).toEqual({});
    h.advanceDays(1);
    const pearls = prof(h).wallet.pearls;
    expect(won(h, 'concurso', 4)).toMatchObject({ contest: true, level: 10, levelUp: false, opened: false, stars: 2, before: 3, reward: { pearls: daily } });
    expect(won(h, 10).reward).toEqual({});
    expect(prof(h).wallet.pearls - pearls).toBe(daily);
    expect(prof(h).stats).toMatchObject({ [BEE_CONTEST_STAT]: 3, 'game:bee': 10 });
  });

  it('the 4th, the 8th and the 10th jar bring their thing once, and only when the catalogue has it', () => {
    const ids = Object.values(C.prizes);
    expect(C.prizes).toEqual({ 4: 'o_wand_honey', 8: 'o_pack_honeypot', 10: 'o_crown_comb' });
    for (const id of ids) { expect(CATALOGS.items[id], id).toMatchObject({ kind: 'outfit', sources: ['friend'] }); expect(CATALOGS.items[id]!.price, id).toBeUndefined(); }
    const h = createHarness({ profiles: 1, data: CATALOGS });
    expect(LEVELS.map(l => won(h, l).prize)).toEqual([null, null, null, ids[0], null, null, null, ids[1], null, ids[2]]);
    for (const again of [...LEVELS, 'concurso'] as BeeRound[]) { h.advanceDays(1); expect(won(h, again).prize, `${again}`).toBeNull(); }
    for (const id of ids) expect(prof(h).inventory[id], id).toBe(1);
    const old = createHarness({ profiles: 1 }); // a catalogue without them
    expect(LEVELS.map(l => won(old, l).prize).filter(Boolean)).toEqual([]);
    for (const id of ids) expect(prof(old).inventory[id], id).toBeUndefined();
  });
});
