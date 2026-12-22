import { describe, expect, it } from 'vitest';
import { PINS, bowlAsk, bowlLevel, bowlWorths, bowlingInfo, finishBowling, turnPins, turnPoints, type BowlEnd, type BowlTurn } from '../../src/core/bowling';
import { CONFIG } from '../../src/core/config';
import { createRng } from '../../src/core/util/rng';
import { createHarness, prof, type Harness } from './fixtures';

const C = CONFIG.bowling, EN = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

/** What the right answer must be, worked out apart from the maker of the questions. */
function truth(kind: string, prompt: string, t: BowlTurn): string {
  const n = turnPins(t);
  if (kind === 'left') return `${10 - n}`;
  if (kind === 'english') return EN[10 - n]!;
  if (kind === 'sum') return `${n}`;
  if (kind === 'so_far') return `${t.before + n * t.worth}`;
  if (kind === 'to_goal') return `${50 - t.before - n}`;
  if (kind === 'part') return prompt.includes('decimal') ? `0.${n}` : `${n}/10`;
  if (kind === 'percent' && prompt.includes('porcentaje')) return `${(prompt.includes('cayó') ? n : 10 - n) * 10} %`;
  return `${n * t.worth}`;
}
/** Two answers that mean the same amount would both be right. */
const value = (o: string): number | string => { if (EN.includes(o)) return EN.indexOf(o); if (o.includes('/')) { const [a, b] = o.split('/').map(Number); return a! / b!; } return parseFloat(o); };

describe('Boliche de Cuarzo: the questions', () => {
  it('ten levels each, that a level is what it says', () => {
    for (const stage of ['peque', 'grande'] as const) {
      expect(C.levels[stage].length).toBe(CONFIG.games.maxLevel);
      for (let lv = 1; lv <= 10; lv++) for (let seed = 1; seed < 40; seed++) {
        const w = bowlWorths(stage, lv, createRng(seed)), def = bowlLevel(stage, lv);
        expect(w.length).toBe(C.turns);
        for (const x of w) expect(def.worth).toContain(x);
        if (def.worth.length > 1) w.forEach((x, i) => { if (i) expect(x).not.toBe(w[i - 1]); });
      }
    }
  });

  it('hundreds of games: one right answer, three that differ, the numbers of the lane, and every place', () => {
    for (const stage of ['peque', 'grande'] as const) for (let lv = 1; lv <= 10; lv++) {
      const places = [0, 0, 0], ranks = [0, 0, 0], def = bowlLevel(stage, lv);
      for (let seed = 1; seed <= 300; seed++) {
        const rng = createRng(seed * 31 + lv), worths = bowlWorths(stage, lv, rng);
        let before = 0;
        for (const worth of worths) {
          const a = rng.int(0, PINS), fell = def.rolls === 2 && a < PINS ? [a, rng.int(0, PINS - a)] : [a], t: BowlTurn = { fell, worth, before };
          const q = bowlAsk(stage, lv, t, rng), why = `${stage} ${lv} fell ${fell} ×${worth} +${before}: ${q.prompt} [${q.options}] ${q.right}`;
          expect(q.options.length, why).toBe(3);
          expect(new Set(q.options.map(value)).size, why).toBe(3);
          expect(q.options[q.right], why).toBe(truth(q.kind, q.prompt, t));
          for (const o of q.options) { expect(o, why).not.toMatch(/NaN|undefined|-/); expect(o.length, why).toBeGreaterThan(0); }
          expect(q.lang, why).toBe(q.kind === 'english' ? 'en' : 'es');
          // counting the pins one by one gives the right answer
          if (q.count && q.kind !== 'english') {
            const k = q.count.of === 'up' ? PINS - turnPins(t) : turnPins(t);
            expect(`${Number((q.count.from + q.count.step * k).toFixed(1))}${q.count.tail}`, why).toBe(q.options[q.right]!.replace(/^0\.0$/, '0'));
          }
          if (q.easy) expect(turnPins(t), why).toBe(PINS);
          if (!q.easy) { places[q.right]!++; ranks[[...q.options].map(value).sort((x, y) => Number(x) - Number(y)).indexOf(value(q.options[q.right]!))]!++; }
          before += turnPoints(t);
        }
      }
      const all = places[0]! + places[1]! + places[2]!;
      for (const n of places) expect(n / all, `${stage} ${lv} places ${places}`).toBeGreaterThan(0.25);
      // neither is it always the one in the middle
      for (const n of ranks) expect(n / all, `${stage} ${lv} ranks ${ranks}`).toBeLessThan(0.72);
    }
  });
});

describe('Boliche de Cuarzo: the words', () => {
  it('one pin and none are said as one says them', () => {
    const say = (stage: 'peque' | 'grande', lv: number, n: number, before = 0) => { const q = bowlAsk(stage, lv, { fell: [n], worth: 7, before }, createRng(3)); return `${q.cap} ${q.help}`; };
    expect(say('grande', 5, 1)).toContain('Cayó 1 y vale 7');
    expect(say('grande', 5, 0)).toContain('No cayó ninguno');
    expect(say('grande', 5, 4)).toContain('Cayeron 4 y cada uno vale 7');
    for (let n = 0; n <= 10; n++) for (let seed = 1; seed < 20; seed++) for (const st of ['peque', 'grande'] as const) for (let lv = 1; lv <= 10; lv++) {
      const q = bowlAsk(st, lv, { fell: [n], worth: bowlLevel(st, lv).worth[0]!, before: 9 }, createRng(seed));
      expect(`${q.cap} ${q.help}`).not.toMatch(/Cayeron [01]\b|\bvan 1\.|\b1 puntos/);
    }
  });
});

const actions = (h: Harness) => ({ finishBowling: (end: BowlEnd) => h.run((s, ctx) => finishBowling(s, ctx, h.pid(), end)) });
describe('Boliche de Cuarzo: the prize', () => {
  it('four of five win the level; pins only make a record; once a day it pays', () => {
    const h = createHarness({ profiles: 1 }), a = actions(h), p = () => prof(h), start = p().wallet.pearls;
    expect(a.finishBowling({ level: 1, right: 3, pins: 41 })).toMatchObject({ ok: true, value: { won: false, game: null, best: 41, record: true } });
    expect(p().wallet.pearls).toBe(start);
    expect(a.finishBowling({ level: 1, right: 4, pins: 20 })).toMatchObject({ ok: true, value: { won: true, best: 41, record: false, game: { levelUp: true, next: 2, reward: { pearls: 5, xp: 5 } } } });
    expect(a.finishBowling({ level: 2, right: 5, pins: 50 })).toMatchObject({ ok: true, value: { won: true, record: true, game: { reward: {} } } });
    expect(p().wallet.pearls - start).toBe(5);
    expect(p().stats.bowls).toBe(2);
    const three = a.finishBowling({ level: 3, right: 5, pins: 1 });
    expect(three.ok && three.value.game?.reward.boxes?.length).toBe(1);
  });

  it('refuses what cannot be, and reads an old save', () => {
    const h = createHarness({ profiles: 1 }), a = actions(h);
    expect(bowlingInfo(prof(h), h.ctx().day)).toMatchObject({ wins: 0, best: 0, game: { level: 1, best: 0, paidToday: false } });
    for (const end of [{ level: 2, right: 5, pins: 5 }, { level: 1, right: 6, pins: 5 }, { level: 1, right: 5, pins: 51 }, { level: 0, right: 5, pins: 5 }, { level: 1, right: NaN, pins: 5 }]) expect(a.finishBowling(end).ok, JSON.stringify(end)).toBe(false);
    h.run(s => { const q = s.profiles[h.pid()]!; Object.assign(q.stats, { 'bowl:best': 1e9, bowls: NaN }); });
    expect(bowlingInfo(prof(h), h.ctx().day)).toMatchObject({ wins: 0, best: 50 });
  });
});
