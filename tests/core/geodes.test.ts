import { describe, expect, it } from 'vitest';
import { numberEn } from '../../src/audio/say';
import { CONFIG } from '../../src/core/config';
import { GEMS, bigGem, dealGeodes, englishNumber, fewest, figures, gemCount, gemDue, gemKey, gemOrder, gemsFound, geodeStarKey, nextGem, winGeodes, type GemId, type GeodeStone } from '../../src/core/geodes';
import { gameInfo } from '../../src/core/games';
import { geodes as view } from '../../src/core/selectors';
import type { Profile } from '../../src/core/types';
import { createRng } from '../../src/core/util/rng';
import { CATALOGS } from '../../src/data';
import { GEM_WORDS } from '../../src/data/gems';
import { GEODE_LEVELS } from '../../src/data/geodes';
import { GEM_IDS, GEM_LOOK } from '../../src/engine/kit/cut';
import { createHarness, localMs, prof, type Harness } from './fixtures';

const C = CONFIG.geodes, LEVELS = Array.from({ length: CONFIG.games.maxLevel }, (_, i) => i + 1);
const make = (): Harness => createHarness({ profiles: 2, now: localMs(2027, 3, 1, 10), data: CATALOGS });
type H = Harness;
const today = (h: H) => h.run((_s, ctx) => ctx.day) as string;
const deal = (p: Profile, level: number, seed: number, day = '2027-03-01', last: number[] = []): GeodeStone[] => dealGeodes(p, level, createRng(seed), day, last);
const win = (h: H, level: number, gems: readonly GemId[], stars = 0) => h.run((s, ctx) => winGeodes(s, ctx, h.pid(), { level, gems, stars }));
/** Play a round as the game does: the stones it deals, and their gems. */
const play = (h: H, level: number, seed: number, stars = 0) => { const s = deal(prof(h), level, seed, today(h)); const r = win(h, level, s.map(q => q.gem), stars); if (!r.ok) throw new Error(r.error); return { stones: s, r: r.value }; };

/** What a stone says, worked out from its text alone. */
function worth(s: GeodeStone): number {
  const t = s.say.text.replace(/,/g, '');
  if (s.say.kind === 'number') return Number(t);
  if (s.say.kind === 'english') { for (let n = 0; n <= 100; n++) if (englishNumber(n) === t) return n; return -1; }
  const m = /^(\d+) ([+−×÷]) (\d+)$/.exec(t);
  if (m) { const a = Number(m[1]), b = Number(m[3]); return m[2] === '+' ? a + b : m[2] === '−' ? a - b : m[2] === '×' ? a * b : a / b; }
  const w = /^(la mitad de|el doble de|un cuarto de) (\d+)$/.exec(t);
  if (w) return Number(w[2]) * { 'la mitad de': 0.5, 'el doble de': 2, 'un cuarto de': 0.25 }[w[1] as 'el doble de'];
  const p = /^(\d+) % de (\d+)$/.exec(t);
  return p ? (Number(p[1]) * Number(p[2])) / 100 : NaN;
}

describe('the stones', () => {
  it('every level, both play styles, hundreds of rounds: right numbers, solvable, never tiring, never twice', () => {
    for (const stage of ['peque', 'grande'] as const) for (const level of LEVELS) {
      const p = structuredClone(prof(make())); p.stage = stage;
      const def = C.levels[stage][level - 1]!, seen = new Set<string>();
      let last: number[] = [];
      for (let seed = 1; seed <= 300; seed++) {
        const stones = deal(p, level, seed, '2027-03-01', last), where = `${stage} ${level} ${seed}: ${stones.map(s => `${s.from}>${s.say.text}`).join(' | ')}`;
        expect(stones.length, where).toBe(3);
        expect(new Set(stones.map(s => s.target)).size, where).toBe(3);
        expect(stones.some(s => last.includes(s.target)), where).toBe(false);
        // one of them at least is not only the big hammer again and again
        expect(stones.some(s => (s.target - s.from) % s.tools[0]! !== 0), where).toBe(true);
        for (const s of stones) {
          expect(worth(s), where).toBe(s.target);
          expect(Number.isInteger(s.target) && s.from >= 0 && s.from < s.target, where).toBe(true);
          const best = fewest(s.target - s.from, s.tools);
          expect(best.reduce((a, b) => a + b, 0), where).toBe(s.target - s.from);
          expect(best.length >= C.minBlows && best.length <= C.maxBlows, where).toBe(true);
          expect(s.tools, where).toEqual([...s.tools].sort((a, b) => b - a));
          expect(s.say.text.length, where).toBeLessThanOrEqual(20);
          const [lo, hi] = s.say.kind === 'english' && def.english ? def.english : def.to;
          if (!def.deal.some(k => ['over', 'bigTimes', 'half', 'double', 'quarter', 'percent'].includes(k))) expect(s.target >= lo && s.target <= hi, where).toBe(true);
          if (s.from) { expect(def.deal.includes('part'), where).toBe(true); expect(s.from).toBeGreaterThanOrEqual(C.partFrom); }
          seen.add(s.say.kind);
        }
        last = stones.map(s => s.target);
      }
      if (def.deal.includes('english')) expect(seen.has('english'), `${stage} ${level}`).toBe(true);
    }
  });

  it('what each level promises', () => {
    const p = structuredClone(prof(make()));
    const kinds = (stage: 'peque' | 'grande', level: number, seed: number) => { p.stage = stage; return deal(p, level, seed); };
    for (let seed = 1; seed <= 60; seed++) {
      expect(kinds('peque', 1, seed).every(s => s.target <= 20 && s.tools.join() === '10,1')).toBe(true);
      expect(kinds('peque', 5, seed).every(s => s.from > 0 && s.target <= 50)).toBe(true);
      expect(kinds('peque', 7, seed).every(s => s.say.kind === 'english' && s.target <= 50)).toBe(true);
      expect(kinds('peque', 8, seed).every(s => { const [a, b] = s.say.text.split(' + ').map(Number); return a! % 10 + b! % 10 >= 10; })).toBe(true);
      expect(kinds('peque', 9, seed).every(s => s.tools.join() === '100,10,1')).toBe(true);
      expect(kinds('peque', 10, seed).filter(s => s.say.kind === 'english').length).toBe(1);
      expect(kinds('grande', 7, seed).map(s => s.say.text.split(' ')[1]).sort()).toEqual(['cuarto', 'doble', 'mitad']);
      expect(kinds('grande', 9, seed).every(s => s.tools.join() === '1000,100,10' && s.target % 10 === 0)).toBe(true);
      expect(kinds('grande', 10, seed).some(s => s.say.text.includes('%'))).toBe(true);
    }
    for (const stage of ['peque', 'grande'] as const) expect(GEODE_LEVELS[stage].length).toBe(CONFIG.games.maxLevel);
  });

  it('the fewest blows are really the fewest, whatever the hammers', () => {
    for (const tools of [[10, 1], [10, 5, 1], [100, 10, 1]]) {
      const best = [0];
      for (let n = 1; n <= 999; n++) best[n] = 1 + Math.min(...tools.filter(t => t <= n).map(t => best[n - t]!));
      for (let n = 1; n <= 999; n++) expect(fewest(n, tools).length, `${n} with ${tools}`).toBe(best[n]);
    }
    expect(fewest(34, [10, 5, 1])).toEqual([10, 10, 10, 1, 1, 1, 1]);
    expect(fewest(35, [100, 10])).toEqual([]);
    // worked out by hand, one for each set of hammers
    expect([fewest(47, [10, 1]), fewest(98, [10, 5, 1]), fewest(306, [100, 10, 1]), fewest(4350, [1000, 100, 10]), fewest(640 - 275, [100, 10, 1])].map(l => l.length)).toEqual([11, 13, 9, 12, 14]);
  });

  it('English numbers and figures are written right', () => {
    for (let n = 0; n < 100; n++) expect(englishNumber(n)).toBe(numberEn(n));
    expect([32, 40, 14, 100].map(englishNumber)).toEqual(['thirty-two', 'forty', 'fourteen', 'one hundred']);
    expect([7, 999, 4350, 1010].map(figures)).toEqual(['7', '999', '4,350', '1,010']);
  });
});

describe('the gems', () => {
  it('are the twelve of the world, with the same colours, and each has its words', () => {
    expect([...GEMS]).toEqual(GEM_IDS);
    for (const id of GEMS) { expect([...GEM_WORDS[id].look]).toEqual(GEM_LOOK[id]); expect(GEM_WORDS[id].fact.length).toBeLessThanOrEqual(76); }
    expect(new Set(GEMS.map(id => GEM_WORDS[id].en)).size).toBe(12);
  });

  it('come in an order of each player, never by luck', () => {
    const h = make(), [a, b] = [prof(h, 0), prof(h, 1)];
    expect([...gemOrder(a)].sort()).toEqual([...GEMS].sort());
    expect(gemOrder(a)).toEqual(gemOrder(structuredClone(a)));
    expect(gemOrder(a)).not.toEqual(gemOrder(b));
    for (let seed = 1; seed < 40; seed++) expect(deal(a, 1, seed)[2]!.gem, 'the same whatever the numbers').toBe(nextGem(a, deal(a, 1, seed).slice(0, 2).map(s => s.gem)));
  });

  it('a new one with the first round of the day and with each new level; the rest are gems already found', () => {
    const h = make();
    const one = play(h, 1, 5);
    expect(one.stones.every(s => s.fresh)).toBe(true);
    expect(one.r.fresh.length).toBe(3);
    expect(one.stones.slice(0, 2).every(s => (C.firstGems as readonly string[]).includes(s.gem))).toBe(true);
    // the same level again today: nothing new, and nothing paid
    const again = play(h, 1, 6);
    expect(again.stones.some(s => s.fresh)).toBe(false);
    expect([again.r.fresh, again.r.found, again.r.reward]).toEqual([[], 3, {}]);
    // a new level: one more; and tomorrow, one more at any level
    expect(play(h, 2, 7).r.fresh.length).toBe(1);
    h.advanceDays(1);
    const p = prof(h);
    expect(gemDue(p, today(h), 1)).toBe(true);
    const d = play(h, 1, 8);
    expect([d.r.fresh.length, d.r.found, d.r.reward.pearls]).toEqual([1, 5, CONFIG.games.daily.pearls]);
    expect(gemDue(prof(h), today(h), 1)).toBe(false);
    expect(gemDue(prof(h), today(h), 3)).toBe(true);
  });

  it('a round dealt yesterday and finished today still brings the gem of today', () => {
    const h = make();
    play(h, 1, 5);
    const old = deal(prof(h), 1, 6, today(h));
    expect(bigGem(prof(h), 1, today(h), old)).toBe(old);
    h.advanceDays(1);
    const now = bigGem(prof(h), 1, today(h), old);
    expect([now[2]!.fresh, now[2]!.target, now[2]!.gem]).toEqual([true, old[2]!.target, nextGem(prof(h))]);
    const r = win(h, 1, now.map(s => s.gem));
    expect(r.ok && [r.value.fresh.length, r.value.found]).toEqual([1, 4]);
  });

  it('all twelve in the ten levels, each announced once, never lost, and then no more new ones', () => {
    const h = make();
    let all = 0, sum = 0;
    for (const level of LEVELS) { const { r } = play(h, level, level * 11, 3); all += Number(r.all); sum += 3; expect(gemsFound(prof(h)).length).toBe(Math.min(12, level + 2)); }
    expect(all).toBe(1);
    expect(GEMS.reduce((n, id) => n + gemCount(prof(h), id), 0)).toBe(sum);
    expect(nextGem(prof(h))).toBe(null);
    h.advanceDays(1);
    const more = play(h, 10, 99);
    expect(more.stones.some(s => s.fresh)).toBe(false);
    expect([more.r.all, more.r.prize, more.r.found]).toEqual([false, more.r.prize, 12]);
  });

  it('the prize for the twelve is given once, and only when the catalogue has it', () => {
    const run = (has: boolean): { prizes: (string | null)[]; owned: number } => {
      const data = { ...CATALOGS, items: { ...CATALOGS.items } };
      if (has) data.items[C.prize] ??= { ...CATALOGS.items['o_friend_cuarzo_pendant']!, id: C.prize, name: 'Corona de Gemas' }; else delete data.items[C.prize];
      const h = createHarness({ profiles: 1, now: localMs(2027, 3, 1, 10), data });
      const prizes = [...LEVELS, 10, 10].map((l, i) => play(h, l, i + 1).r.prize);
      return { prizes: prizes.filter(Boolean), owned: prof(h).inventory[C.prize] ?? 0 };
    };
    expect(run(true)).toEqual({ prizes: [C.prize], owned: 1 });
    expect(run(false)).toEqual({ prizes: [], owned: 0 });
  });

  it('a gem out of its place is not counted, and a round that is not possible changes nothing', () => {
    const h = make();
    play(h, 1, 3);
    const p = prof(h), [new1, new2] = GEMS.filter(id => !gemsFound(p).includes(id)) as [GemId, GemId], old = gemsFound(p)[0]!;
    const before = structuredClone(p);
    for (const bad of [{ level: 5, gems: [old, old, old], stars: 0 }, { level: 1, gems: [old], stars: 0 }, { level: 1, gems: [old, old, 'gold' as GemId], stars: 0 }, { level: 1, gems: [old, old, old], stars: 4 }, { level: 1.5, gems: [old, old, old], stars: 1 }]) {
      expect(h.run((s, ctx) => winGeodes(s, ctx, h.pid(), bad)).ok).toBe(false);
    }
    expect(prof(h)).toEqual(before);
    const r = win(h, 1, [new1, old, new2]); // today's was already won: no new gem is due
    expect(r.ok && [r.value.fresh, r.value.found]).toEqual([[], 3]);
    expect(gemCount(prof(h), old)).toBe(gemCount(before, old) + 1);
  });
});

describe('prizes and saves', () => {
  it('pays once a day like the other games, boxes at 3, 6 and 10, stars only get better', () => {
    const h = make();
    const pearls = prof(h).wallet.pearls;
    expect(play(h, 1, 1, 1).r.reward).toMatchObject({ pearls: 5, xp: 5 });
    expect(play(h, 2, 2, 3).r.reward.pearls).toBeUndefined();
    expect(prof(h).wallet.pearls).toBe(pearls + 5);
    expect(play(h, 3, 3).r.reward.boxes).toEqual(['small']);
    expect(play(h, 3, 4).r.reward.boxes).toBeUndefined();
    expect(play(h, 2, 5, 1).r).toMatchObject({ stars: 1, before: 3, levelUp: false });
    expect(prof(h).stats[geodeStarKey(2)]).toBe(3);
    expect(prof(h).stats.geodes).toBe(5);
    expect(gameInfo(prof(h), today(h), 'geodes')).toMatchObject({ best: 3, level: 4, paidToday: true });
  });

  it('an old save (nothing written) and a strange one both open the card and can be played', () => {
    const h = make(), pid = h.pid();
    const look = () => view(h.save, h.ctx(), pid)!;
    expect(look()).toMatchObject({ game: { best: 0, level: 1 }, wins: 0, found: 0, fresh: { next: true, again: true } });
    expect(look().stars).toEqual(Array(10).fill(0));
    // levels but no gems, and nonsense in the numbers
    h.run(s => { Object.assign(s.profiles[pid]!.stats, { 'game:geodes': 4, [gemKey('ruby')]: NaN, [gemKey('jade')]: -3, [geodeStarKey(1)]: 99 }); });
    expect(look()).toMatchObject({ found: 0, game: { best: 4, level: 5 } });
    expect(look().stars[0]).toBe(3);
    expect(play(h, 1, 1).r.found).toBe(3);
  });
});
