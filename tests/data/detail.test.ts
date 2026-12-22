import { describe, expect, it } from 'vitest';
import { pictureText } from '../../src/ui/screens/parent/PictureRow';
import { DETAIL_RULES, DetailKeeper, readDetail, type Detail, type DetailMemory } from '../../src/engine/render/detail';

/** Plays `secs` on a device that needs `cost[q]` ms a frame and shows them in steps of `step` ms (never faster than `cap`). */
type Device = { cost: Record<Detail, number>; cap?: number; step?: number };
const FRAME = 1000 / 60;
const takes = (d: Device, q: Detail): number => { const step = d.step ?? FRAME, ms = Math.max(d.cost[q], d.cap ?? 0); return Math.ceil(ms / step - 1e-6) * step; };
function play(k: DetailKeeper, d: Device, secs: number): Detail[] {
  const path: Detail[] = [];
  for (let t = 0; t < secs * 1000;) { const ms = takes(d, k.q); t += ms; if (k.frame(ms)) path.push(k.q); }
  return path;
}
const quick: Device = { cost: { high: 9, medium: 6, low: 3 } };
const slow: Device = { cost: { high: 30, medium: 14, low: 7 } };
const slower: Device = { cost: { high: 60, medium: 40, low: 15 } };
const saving: Device = { cost: { high: 9, medium: 6, low: 3 }, cap: 1000 / 30 };
const poor: Device = { cost: { high: 120, medium: 90, low: 45 } };
let clock = 1_800_000_000_000;
const now = (): number => clock;
const DAY = 86_400_000;

describe('the detail of the picture ("Auto")', () => {
  it('stays high where it can, and has nothing to write down', () => {
    const k = new DetailKeeper(null, now);
    expect(play(k, quick, 120)).toEqual([]);
    expect(k.q).toBe('high'); expect(k.settled()).toBeNull(); expect(k.ms).toBeCloseTo(FRAME, 1);
  });
  it('goes down one step when that is enough, and remembers it', () => {
    const k = new DetailKeeper(null, now);
    expect(play(k, slow, 30)).toEqual(['medium']);
    expect(k.settled()).toEqual({ v: DETAIL_RULES, q: 'medium', floor: 0, at: clock });
    expect(k.settled()).toBeNull();
    // the next time it starts there: no slow seconds
    const again = new DetailKeeper({ v: DETAIL_RULES, q: 'medium', floor: 0, at: clock }, now);
    expect(play(again, slow, 60)).toEqual([]);
  });
  it('goes down two steps when one is not enough', () => {
    const k = new DetailKeeper(null, now);
    expect(play(k, slower, 30)).toEqual(['medium', 'low']);
    expect(k.settled()?.q).toBe('low');
  });
  it('a tablet that saves its battery keeps its looks', () => {
    const k = new DetailKeeper(null, now);
    expect(play(k, saving, 60)).toEqual(['medium', 'low', 'high']);
    const m = k.settled()!;
    expect(m.q).toBe('high'); expect(m.floor).toBeCloseTo(33.3, 1);
    // the next day, still saving: nothing moves
    const again = new DetailKeeper(m, now);
    expect(play(again, saving, 300)).toEqual([]);
    // charged: the floor is forgotten, and a heavy place may lower it as in any other
    const full = new DetailKeeper(m, now);
    expect(play(full, quick, 20)).toEqual([]);
    expect(full.floor).toBe(0); expect(full.settled()).toMatchObject({ q: 'high', floor: 0 });
    expect(play(full, slow, 20)).toEqual(['medium']);
  });
  it('saving its battery and slow too: only as low as it helps', () => {
    const k = new DetailKeeper(null, now);
    expect(play(k, { cost: { high: 50, medium: 25, low: 8 }, cap: 1000 / 30 }, 60)).toEqual(['medium', 'low', 'medium']);
    expect(k.settled()).toMatchObject({ q: 'medium' });
  });
  it('a device that is slow with everything stays with the lightest, as it is faster there', () => {
    const k = new DetailKeeper(null, now);
    expect(play(k, poor, 60)).toEqual(['medium', 'low']);
    expect(k.settled()?.q).toBe('low');
    expect(play(k, poor, 120)).toEqual([]);
  });
  it('a step up is tried when the island changes, after minutes at full speed; it goes back if it does not hold', () => {
    const k = new DetailKeeper({ v: DETAIL_RULES, q: 'medium', floor: 0, at: clock }, now);
    play(k, slow, 60);
    expect(k.scene()).toBe(false); // too soon
    play(k, slow, 200);
    expect(k.scene()).toBe(true); expect(k.q).toBe('high');
    expect(play(k, slow, 20)).toEqual(['medium']);
    play(k, slow, 400);
    expect(k.scene()).toBe(false); // it was tried: not again while the game is open
    // a device that was only hot gets its looks back for good
    const hot = new DetailKeeper({ v: DETAIL_RULES, q: 'medium', floor: 0, at: clock }, now);
    play(hot, quick, 200); expect(hot.scene()).toBe(true);
    expect(play(hot, quick, 60)).toEqual([]); expect(hot.q).toBe('high'); expect(hot.settled()?.q).toBe('high');
  });
  it('a lowered device tries again after a week', () => {
    const m: DetailMemory = { v: DETAIL_RULES, q: 'low', floor: 0, at: clock - 8 * DAY };
    const k = new DetailKeeper(m, now);
    expect(k.q).toBe('medium');
    expect(play(k, { cost: { high: 60, medium: 40, low: 15 } }, 20)).toEqual(['low']);
    expect(k.settled()).toMatchObject({ q: 'low', at: clock });
  });
  it('a hitch, or coming back to the page, moves nothing', () => {
    const k = new DetailKeeper(null, now);
    for (let i = 0; i < 40; i++) { play(k, quick, 1); k.frame(180); k.frame(4000); }
    expect(k.q).toBe('high');
  });
  it('reads only what it wrote', () => {
    expect(readDetail(null)).toBeNull(); expect(readDetail('{')).toBeNull(); expect(readDetail('null')).toBeNull();
    expect(readDetail(JSON.stringify({ v: DETAIL_RULES + 1, q: 'low', floor: 0, at: 5 }))).toBeNull();
    expect(readDetail(JSON.stringify({ v: DETAIL_RULES, q: 'ultra', floor: 0, at: 5 }))).toBeNull();
    expect(readDetail(JSON.stringify({ v: DETAIL_RULES, q: 'low', floor: 'x', at: 5 }))).toEqual({ v: DETAIL_RULES, q: 'low', floor: 0, at: 5 });
  });
});

describe('what the parents read about it', () => {
  it('says it in words, with the numbers', () => {
    expect(pictureText({ fps: 0, detail: 'high', auto: true, limit: 0 }).says).toContain('Jueguen un momento');
    expect(pictureText({ fps: 60, detail: 'high', auto: true, limit: 0 })).toEqual({ says: 'Se mueve muy suave: 60 cuadros por segundo, con detalle alto.', tip: '' });
    expect(pictureText({ fps: 30, detail: 'high', auto: true, limit: 30 }).tip).toContain('ahorro de batería');
    expect(pictureText({ fps: 24, detail: 'low', auto: true, limit: 0 }).tip).toContain('otras apps');
    expect(pictureText({ fps: 24, detail: 'high', auto: false, limit: 0 })).toMatchObject({ says: 'Va lento: 24 cuadros por segundo, con detalle alto (elegido en Ajustes).', tip: expect.stringContaining('Auto') });
  });
});
