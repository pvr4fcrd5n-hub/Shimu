/**
 * Juegos de pensar: the rules of src/core/games.ts (levels, daily prize, level boxes) and the three
 * round generators (Parejas, Luces de Lumi, ¿Qué sigue?), checked over every level and many seeds.
 * No save field of its own: best level `stats['game:<id>']`, wins ever `stats.games`, "paid today"
 * `world.collected['game:<id>'] = day`.
 */
import { describe, expect, it } from 'vitest';
import {
  GAME_IDS, gameInfo, lucesRound, parejasDeck, patronRound, tokenKey, winGame,
  type GameId, type PatternPuzzle, type Token,
} from '../../src/core/games';
import { games as gamesView } from '../../src/core/selectors';
import { CONFIG } from '../../src/core/config';
import { createRng } from '../../src/core/util/rng';
import { loadSave, writeSave, type StorageLike } from '../../src/core/save/persist';
import type { SaveFile } from '../../src/core/types';
import { CATALOGS } from '../../src/data';
import { createHarness, localMs, prof, type Harness } from './fixtures';

const G = CONFIG.games;
const MAX = G.maxLevel;
const LEVELS = Array.from({ length: MAX }, (_, i) => i + 1);
const at = <T>(table: readonly T[], level: number): T => table[level - 1];

const harness = (): Harness => createHarness({ profiles: 2, now: localMs(2027, 3, 1, 10), data: CATALOGS });
const win = (h: Harness, id: GameId, level: number, i = 0) => h.run((s, ctx) => winGame(s, ctx, h.pid(i), id, level));
const ourBoxes = (h: Harness, i = 0) => prof(h, i).boxes.filter(b => b.source === 'other');
const snapshot = (h: Harness) => JSON.stringify(h.save);

/** Win every level of `id` from 1 to `upTo`. */
function climb(h: Harness, id: GameId, upTo: number, i = 0): void {
  for (let l = 1; l <= upTo; l++) expect(win(h, id, l, i).ok, `${id} ${l}`).toBe(true);
}

class MemStorage implements StorageLike {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.has(k) ? this.map.get(k)! : null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}

// ───────────────────────────── rules ─────────────────────────────

describe('winGame and gameInfo', () => {
  it('a new player is at level 1 of every game, nothing paid yet', () => {
    const h = harness();
    for (const id of GAME_IDS) {
      expect(gameInfo(prof(h), h.ctx().day, id)).toEqual({ id, best: 0, level: 1, max: MAX, paidToday: false });
    }
    const view = gamesView(h.save, { day: h.ctx().day } as never, h.pid());
    expect(view.games.map(g => g.id)).toEqual([...GAME_IDS]);
    expect(view.wins).toBe(0);
    expect(view.daily).toEqual({ pearls: G.daily.pearls, xp: G.daily.xp });
  });

  it('refuses an unknown game, an unknown player and levels out of range, changing nothing', () => {
    const h = harness();
    climb(h, 'luces', 2);
    const before = snapshot(h);
    const bad: [string, number][] = [
      ['ajedrez', 1], ['', 1], ['luces', 0], ['luces', -1], ['luces', 4], ['luces', 1.5], ['luces', Number.NaN],
      ['luces', Number.POSITIVE_INFINITY], ['parejas', 2], ['patron', MAX + 1],
    ];
    for (const [id, level] of bad) {
      const r = win(h, id as GameId, level);
      expect(r, `${id} ${level}`).toEqual({ ok: false, error: 'invalid' });
    }
    expect(h.run((s, ctx) => winGame(s, ctx, 'p_nadie', 'luces', 1))).toEqual({ ok: false, error: 'not_found' });
    expect(snapshot(h)).toBe(before);
  });

  it('levels open one at a time, up to maxLevel and never above', () => {
    const h = harness();
    for (let l = 1; l <= MAX; l++) {
      expect(win(h, 'parejas', l + 1).ok, `skip to ${l + 1}`).toBe(false);
      const r = win(h, 'parejas', l);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      expect(r.value).toMatchObject({ id: 'parejas', level: l, best: l, levelUp: true, next: Math.min(MAX, l + 1) });
      expect(gameInfo(prof(h), h.ctx().day, 'parejas')).toMatchObject({ best: l, level: Math.min(MAX, l + 1) });
    }
    expect(win(h, 'parejas', MAX + 1).ok).toBe(false);
    // replaying the last level and an early one: no level-up, best stays
    for (const l of [MAX, 2]) {
      const r = win(h, 'parejas', l);
      expect(r.ok && r.value).toMatchObject({ level: l, best: MAX, levelUp: false, next: MAX });
    }
    expect(prof(h).stats['game:parejas']).toBe(MAX);
  });

  it('a replay of a cleared level is not a level-up and leaves best alone', () => {
    const h = harness();
    climb(h, 'patron', 4);
    const r = win(h, 'patron', 2);
    expect(r.ok && r.value).toMatchObject({ level: 2, best: 4, levelUp: false, next: 5 });
    expect(prof(h).stats['game:patron']).toBe(4);
  });

  it('pays the daily prize once per game per game day, and again the next day', () => {
    const h = harness();
    const p0 = prof(h);
    const pearls = p0.wallet.pearls, xp = p0.xp;
    const first = win(h, 'luces', 1);
    expect(first.ok && first.value.reward).toEqual({ pearls: G.daily.pearls, xp: G.daily.xp });
    expect(prof(h).wallet.pearls).toBe(pearls + G.daily.pearls);
    expect(prof(h).xp).toBe(xp + G.daily.xp);
    expect(prof(h).world.collected['game:luces']).toBe(h.ctx().day);
    expect(gameInfo(prof(h), h.ctx().day, 'luces').paidToday).toBe(true);
    // later the same day: no prize (level 2 is a level-up but pays no box)
    for (const l of [2, 1, 2]) {
      const r = win(h, 'luces', l);
      expect(r.ok && r.value.reward, `level ${l}`).toEqual({});
    }
    expect(prof(h).wallet.pearls).toBe(pearls + G.daily.pearls);
    // the next day it is due again
    h.advanceDays(1);
    expect(gameInfo(prof(h), h.ctx().day, 'luces').paidToday).toBe(false);
    const next = win(h, 'luces', 1);
    expect(next.ok && next.value.reward).toEqual({ pearls: G.daily.pearls, xp: G.daily.xp });
    expect(prof(h).wallet.pearls).toBe(pearls + 2 * G.daily.pearls);
  });

  it('each game has its own daily prize', () => {
    const h = harness();
    const pearls = prof(h).wallet.pearls;
    for (const id of GAME_IDS) {
      const r = win(h, id, 1);
      expect(r.ok && r.value.reward.pearls, id).toBe(G.daily.pearls);
    }
    expect(prof(h).wallet.pearls).toBe(pearls + GAME_IDS.length * G.daily.pearls);
    for (const id of GAME_IDS) expect(gameInfo(prof(h), h.ctx().day, id).paidToday, id).toBe(true);
  });

  it('pays a level box only on the first clear of the box levels', () => {
    expect(Object.keys(G.levelBoxes).map(Number).sort((a, b) => a - b)).toEqual([3, 6, 10]);
    const h = harness();
    const want: string[] = [];
    for (let l = 1; l <= MAX; l++) {
      const r = win(h, 'patron', l);
      expect(r.ok).toBe(true);
      const boxes = G.levelBoxes[l] ?? [];
      want.push(...boxes);
      expect(r.ok && (r.value.reward.boxes ?? []), `level ${l}`).toEqual(boxes);
      expect(ourBoxes(h).map(b => b.tier), `after level ${l}`).toEqual(want);
    }
    // replays of the box levels, today and on another day: no box again
    for (const later of [0, 1]) for (const l of [3, 6, 10]) {
      if (later && l === 3) h.advanceDays(1);
      const r = win(h, 'patron', l);
      expect(r.ok && r.value.reward.boxes, `replay ${l}`).toBeUndefined();
    }
    expect(ourBoxes(h).map(b => b.tier)).toEqual(want);
    // another game pays its own boxes
    climb(h, 'luces', 3);
    expect(ourBoxes(h)).toHaveLength(want.length + (G.levelBoxes[3] ?? []).length);
  });

  it('counts every win in stats.games and leaves other profiles untouched', () => {
    const h = harness();
    const other = JSON.stringify(prof(h, 1));
    climb(h, 'parejas', 3);
    win(h, 'luces', 1);
    win(h, 'parejas', 1);
    expect(win(h, 'luces', 5).ok).toBe(false); // a refused win does not count
    expect(prof(h).stats.games).toBe(5);
    expect(JSON.stringify(prof(h, 1))).toBe(other);
    expect(gamesView(h.save, { day: h.ctx().day } as never, h.pid()).wins).toBe(5);
    // the second player starts from scratch, with their own prize
    const r = win(h, 'parejas', 1, 1);
    expect(r.ok && r.value).toMatchObject({ best: 1, levelUp: true, reward: { pearls: G.daily.pearls } });
    expect(win(h, 'parejas', 3, 1).ok).toBe(false);
  });

  it('the best levels, the wins and the paid-today marks survive saving and loading the save', () => {
    const h = harness();
    climb(h, 'parejas', 4);
    climb(h, 'patron', 1);
    win(h, 'luces', 1, 1);
    const day = h.ctx().day;
    const st = new MemStorage();
    expect(writeSave(st, h.save, h.now)).toBe(true);
    const { save, status } = loadSave(st, h.now + 1000);
    expect(status).toBe('loaded');
    const p: SaveFile['profiles'][string] = save.profiles[h.pid(0)];
    const q = save.profiles[h.pid(1)];
    expect(p.stats['game:parejas']).toBe(4);
    expect(p.stats['game:patron']).toBe(1);
    expect(p.stats.games).toBe(5);
    expect(p.world.collected['game:parejas']).toBe(day);
    expect(p.world.collected['game:patron']).toBe(day);
    expect(q.stats['game:luces']).toBe(1);
    expect(q.world.collected['game:luces']).toBe(day);
    expect(gameInfo(p, day, 'parejas')).toEqual({ id: 'parejas', best: 4, level: 5, max: MAX, paidToday: true });
    expect(gameInfo(p, day, 'luces')).toEqual({ id: 'luces', best: 0, level: 1, max: MAX, paidToday: false });
  });

  it('a damaged best level is read safely (never above maxLevel, never below 0)', () => {
    const h = harness();
    const day = h.ctx().day;
    h.run(s => { s.profiles[h.pid()].stats['game:luces'] = 99; s.profiles[h.pid()].stats['game:patron'] = -3; });
    expect(gameInfo(prof(h), day, 'luces')).toMatchObject({ best: MAX, level: MAX });
    expect(gameInfo(prof(h), day, 'patron')).toMatchObject({ best: 0, level: 1 });
  });
});

// ───────────────────────────── Parejas ─────────────────────────────

const SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919 + 13);

describe('Parejas decks', () => {
  it('have the pairs of CONFIG, every pair exactly twice, the right faces, no item or word twice', () => {
    const { pairs, words, wordMax } = G.parejas;
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        const d = parejasDeck(level, createRng(seed), CATALOGS);
        const tag = `level ${level} seed ${seed}`;
        expect(d.pairs, tag).toBe(at(pairs, level));
        expect(d.words, tag).toBe(at(words, level));
        expect(d.cards, tag).toHaveLength(2 * d.pairs);
        const byPair = new Map<number, typeof d.cards>();
        for (const c of d.cards) byPair.set(c.pair, [...(byPair.get(c.pair) ?? []), c]);
        expect(byPair.size, tag).toBe(d.pairs);
        const items = new Set<string>(), englishes = new Set<string>();
        for (const [, two] of byPair) {
          expect(two, tag).toHaveLength(2);
          expect(two[0].item, tag).toBe(two[1].item);
          const faces = two.map(c => c.face).sort();
          expect(faces, tag).toEqual(d.words ? ['pic', 'word'] : ['pic', 'pic']);
          const item = two[0].item, def = CATALOGS.items[item];
          expect(def?.find?.english, `${tag} ${item}`).toBeTruthy();
          const en = (def?.find?.english ?? '').trim().toLowerCase();
          if (d.words) expect(en.length, `${tag} ${en}`).toBeLessThanOrEqual(wordMax);
          expect(items.has(item), `${tag} ${item} twice`).toBe(false);
          expect(englishes.has(en), `${tag} "${en}" twice`).toBe(false);
          items.add(item);
          englishes.add(en);
        }
      }
    }
  });

  it('are deterministic for a seed and shuffled between seeds', () => {
    for (const level of LEVELS) {
      expect(parejasDeck(level, createRng(42), CATALOGS)).toEqual(parejasDeck(level, createRng(42), CATALOGS));
      const orders = new Set(SEEDS.slice(0, 20).map(s => JSON.stringify(parejasDeck(level, createRng(s), CATALOGS).cards)));
      expect(orders.size, `level ${level}`).toBeGreaterThan(15);
    }
  });
});

// ───────────────────────────── Luces de Lumi ─────────────────────────────

describe('Luces de Lumi rounds', () => {
  it('have the lamps, length and pace of CONFIG, values in range, never three equal lamps in a row, growing steps', () => {
    const c = G.luces;
    for (const level of LEVELS) {
      for (const seed of SEEDS) {
        const r = lucesRound(level, createRng(seed));
        const tag = `level ${level} seed ${seed}`;
        expect(r.lamps, tag).toBe(at(c.lamps, level));
        expect(r.sequence, tag).toHaveLength(at(c.length, level));
        expect(r.stepMs, tag).toBe(at(c.stepMs, level));
        expect(r.lives, tag).toBe(c.lives);
        for (const n of r.sequence) {
          expect(Number.isInteger(n) && n >= 0 && n < r.lamps, `${tag} ${n}`).toBe(true);
        }
        for (let i = 2; i < r.sequence.length; i++) {
          expect(r.sequence[i] === r.sequence[i - 1] && r.sequence[i] === r.sequence[i - 2], `${tag} at ${i}`).toBe(false);
        }
        expect(r.steps.length, tag).toBeGreaterThan(0);
        expect(r.steps[r.steps.length - 1], tag).toBe(r.sequence.length);
        for (let i = 1; i < r.steps.length; i++) expect(r.steps[i], tag).toBeGreaterThan(r.steps[i - 1]);
        expect(r.steps[0], tag).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('are deterministic for a seed', () => {
    for (const level of LEVELS) expect(lucesRound(level, createRng(7))).toEqual(lucesRound(level, createRng(7)));
  });
});

// ───────────────────────────── ¿Qué sigue? ─────────────────────────────

type Shape = Extract<Token, { kind: 'shape' }>;
const isNum = (t: Token | null): t is Extract<Token, { kind: 'num' }> => !!t && t.kind === 'num';

/**
 * Independent checkers: from the row alone (with its hole), what the rule says goes in the hole.
 * Each also checks that every known token agrees with the rule; a row that breaks it returns null.
 */

/** The row repeats a unit: the shortest period every known token agrees with, and the hole's token from it. */
function byPeriod(row: (Token | null)[]): Token | null {
  const hole = row.indexOf(null);
  for (let p = 1; p <= Math.floor(row.length / 2); p++) {
    let fits = true;
    for (let i = 0; i < row.length && fits; i++) for (let j = i + p; j < row.length && fits; j += p) {
      const a = row[i], b = row[j];
      if (a && b && tokenKey(a) !== tokenKey(b)) fits = false;
    }
    if (!fits) continue;
    for (let j = hole % p; j < row.length; j += p) if (row[j]) return row[j];
    return null; // the shortest period leaves the hole undetermined
  }
  return null;
}

/** Shapes repeat every 2 and colours every 3 (each attribute on its own). */
function byTwo(row: (Token | null)[]): Token | null {
  const hole = row.indexOf(null);
  const known = row.map((t, i) => [t, i] as const).filter((x): x is [Shape, number] => !!x[0] && x[0].kind === 'shape');
  if (known.length !== row.length - 1) return null;
  for (const [a, i] of known) for (const [b, j] of known) {
    if ((i - j) % 2 === 0 && a.shape !== b.shape) return null;
    if ((i - j) % 3 === 0 && a.color !== b.color) return null;
    if (a.size !== b.size) return null;
  }
  const s = known.find(([, i]) => (i - hole) % 2 === 0);
  const c = known.find(([, i]) => (i - hole) % 3 === 0);
  if (!s || !c) return null;
  return { kind: 'shape', shape: s[0].shape, color: c[0].color, size: s[0].size };
}

/** The numbers of the row, with `undefined` in the hole; null when a token is not a number. */
function numbers(row: (Token | null)[]): (number | undefined)[] | null {
  if (row.some(t => t && t.kind !== 'num')) return null;
  return row.map(t => (isNum(t) ? t.n : undefined));
}

/** Try every candidate for the hole; return the one(s) for which the full row satisfies `ok`. */
function solveNumbers(row: (Token | null)[], ok: (v: number[]) => boolean, candidates: number[]): number[] {
  const v = numbers(row);
  if (!v) return [];
  const hole = v.indexOf(undefined);
  return candidates.filter(c => { const full = v.slice() as number[]; full[hole] = c; return ok(full); });
}

const diffs = (v: number[]) => v.slice(1).map((x, i) => x - v[i]);
const allEqual = (v: number[]) => v.every(x => x === v[0]);
const RULE_OK: Record<'step' | 'double' | 'grow' | 'weave' | 'updown' | 'square', (v: number[]) => boolean> = {
  step: v => allEqual(diffs(v)) && diffs(v)[0] !== 0,
  double: v => v[0] > 0 && v.every((x, i) => i === 0 || x === 2 * v[i - 1]),
  grow: v => { const d = diffs(v); return diffs(d).every(x => x === 1); },
  weave: v => {
    const ev = v.filter((_, i) => i % 2 === 0), od = v.filter((_, i) => i % 2 === 1);
    return allEqual(diffs(ev)) && allEqual(diffs(od));
  },
  updown: v => {
    const d = diffs(v);
    const up = d.filter((_, i) => i % 2 === 0), down = d.filter((_, i) => i % 2 === 1);
    return allEqual(up) && allEqual(down) && up[0] > 0 && down[0] < 0 && up[0] > -down[0];
  },
  square: v => v.every((x, i) => { const r = Math.round(Math.sqrt(x)); return r * r === x && (i === 0 || r === Math.round(Math.sqrt(v[i - 1])) + 1); }),
};

/** The options that fit the rule of the puzzle (should be exactly the answer). */
function fitting(p: PatternPuzzle): Token[] {
  switch (p.rule) {
    case 'repeat':
    case 'size': {
      const want = byPeriod(p.row);
      return want ? p.options.filter(o => tokenKey(o) === tokenKey(want)) : [];
    }
    case 'two': {
      const want = byTwo(p.row);
      return want ? p.options.filter(o => tokenKey(o) === tokenKey(want)) : [];
    }
    default: {
      const ok = RULE_OK[p.rule];
      const fits = new Set(solveNumbers(p.row, ok, p.options.filter(isNum).map(o => o.n)));
      return p.options.filter(o => isNum(o) && fits.has(o.n));
    }
  }
}

describe('¿Qué sigue? rounds', () => {
  const PATRON_SEEDS = SEEDS.slice(0, 120);

  it('deal the puzzles of CONFIG, each with one hole, distinct options, the answer once, small numbers, short rows', () => {
    for (const level of LEVELS) {
      const count = at(G.patron.options, level);
      for (const seed of PATRON_SEEDS) {
        const round = patronRound(level, createRng(seed));
        const tagR = `level ${level} seed ${seed}`;
        expect(round, tagR).toHaveLength(G.patron.puzzles);
        const rows = new Set(round.map(p => p.row.map(t => (t ? tokenKey(t) : '?')).join(' ')));
        expect(rows.size, `${tagR}: a row came twice`).toBe(round.length);
        for (const p of round) {
          const tag = `${tagR} ${p.rule} [${p.row.map(t => (t ? tokenKey(t) : '?')).join(' ')}]`;
          expect(p.row.filter(t => t === null), tag).toHaveLength(1);
          expect(p.row.length, tag).toBeLessThanOrEqual(10);
          expect(p.options, tag).toHaveLength(count);
          const keys = p.options.map(tokenKey);
          expect(new Set(keys).size, tag).toBe(keys.length);
          expect(keys.filter(k => k === tokenKey(p.answer)), tag).toHaveLength(1);
          const nums = [...p.row, ...p.options, p.answer].filter(isNum).map(t => t.n);
          for (const n of nums) {
            expect(Number.isInteger(n) && n >= 0, `${tag} ${n}`).toBe(true);
            expect(String(n).length, `${tag} ${n}`).toBeLessThanOrEqual(3);
          }
          // a row is all numbers or all shapes, and so are its options
          const kinds = new Set([...p.row.filter(Boolean), ...p.options].map(t => (t as Token).kind));
          expect(kinds.size, tag).toBe(1);
          // levels 1–4 are shapes only
          if (level <= 4) expect(kinds.has('shape'), tag).toBe(true);
        }
      }
    }
  });

  it('every answer is what its rule gives, and no other option fits that rule', () => {
    const rulesSeen = new Set<string>();
    for (const level of LEVELS) {
      for (const seed of PATRON_SEEDS) {
        for (const p of patronRound(level, createRng(seed))) {
          rulesSeen.add(p.rule);
          const tag = `level ${level} seed ${seed} ${p.rule} [${p.row.map(t => (t ? tokenKey(t) : '?')).join(' ')}] options ${p.options.map(tokenKey).join(',')}`;
          const fits = fitting(p);
          expect(fits.map(tokenKey), tag).toEqual([tokenKey(p.answer)]);
        }
      }
    }
    expect([...rulesSeen].sort()).toEqual(['double', 'grow', 'repeat', 'size', 'square', 'step', 'two', 'updown', 'weave']);
  });

  it('the checkers themselves catch a wrong answer', () => {
    const n = (x: number): Token => ({ kind: 'num', n: x });
    expect(solveNumbers([n(2), n(4), n(6), null], RULE_OK.step, [7, 8, 9])).toEqual([8]);
    expect(solveNumbers([n(1), n(2), n(4), null], RULE_OK.double, [6, 8])).toEqual([8]);
    expect(solveNumbers([n(1), n(4), n(9), null], RULE_OK.square, [14, 16])).toEqual([16]);
    const a: Token = { kind: 'shape', shape: 'star', color: 'teal', size: 2 };
    const b: Token = { kind: 'shape', shape: 'moon', color: 'berry', size: 2 };
    expect(byPeriod([a, b, a, b, null])).toEqual(a);
    expect(byPeriod([a, b, b, a, null])).toBeNull();
  });

  it('is deterministic for a seed', () => {
    for (const level of LEVELS) expect(patronRound(level, createRng(99))).toEqual(patronRound(level, createRng(99)));
  });
});
