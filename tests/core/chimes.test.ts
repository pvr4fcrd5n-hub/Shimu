import { describe, expect, it } from 'vitest';
import { RESTS, chimesInfo, echoMelody, finishEcho, finishSong, songKey, starsFor } from '../../src/core/chimes';
import { CONFIG } from '../../src/core/config';
import { createRng } from '../../src/core/util/rng';
import { SONGS, songNotes } from '../../src/data/songs';
import { createHarness, prof, type Harness } from './fixtures';

const C = CONFIG.chimes, order = [...C.songs];
const setup = () => { const h = createHarness({ profiles: 1 }); return { h, p: () => prof(h) }; };
const actions = (h: Harness) => ({
  finishSong: (end: { song: string; misses: number }) => h.run((s, ctx) => finishSong(s, ctx, h.pid(), end)),
  finishEcho: (n: number) => h.run((s, ctx) => finishEcho(s, ctx, h.pid(), n)),
});

describe('Cristales que cantan: the songs', () => {
  it('the list of the rules is the list of the songs, and every note has its piece of a word', () => {
    expect(order).toEqual(SONGS.map(s => s.id));
    for (const s of SONGS) {
      s.lines.forEach((l, i) => {
        for (const words of [l.words, s.also?.words[i]]) {
          if (typeof words !== 'string') continue;
          expect(words.split(' ').flatMap(w => w.split('|')).length, `${s.id}: ${words}`).toBe(l.notes.split(' ').length);
        }
        for (const n of songNotes(l)) { expect(n.n).toBeGreaterThanOrEqual(1); expect(n.n).toBeLessThanOrEqual(8); }
      });
      if (s.also) expect(s.also.words.length).toBe(s.lines.length);
    }
  });

  it('three are open; each new one finished opens the next; the stars never go down', () => {
    const { h, p } = setup();
    expect(chimesInfo(p(), h.ctx().day).songs.filter(s => s.open).map(s => s.id)).toEqual(order.slice(0, 3));
    expect(actions(h).finishSong({ song: order[3]!, misses: 0 })).toMatchObject({ ok: false, error: 'locked' });
    const a = actions(h).finishSong({ song: order[1]!, misses: 2 });
    expect(a).toMatchObject({ ok: true, value: { stars: 2, before: 0, opened: [order[3]] } });
    const b = actions(h).finishSong({ song: order[1]!, misses: 30 });
    expect(b).toMatchObject({ ok: true, value: { stars: 1, before: 2, opened: [] } });
    expect(p().stats[songKey(order[1]!)]).toBe(2);
    expect(p().stats.songs).toBe(2);
    for (let i = 0; i < order.length; i++) expect(actions(h).finishSong({ song: order[i]!, misses: 0 }).ok, order[i]).toBe(true);
    expect(chimesInfo(p(), h.ctx().day)).toMatchObject({ done: 14, nextBox: null });
  });

  it('nonsense is refused', () => {
    const { h, p } = setup(), a = actions(h);
    for (const end of [{ song: 'nada', misses: 0 }, { song: 'buns', misses: -1 }, { song: 'buns', misses: 0.5 }, { song: '__proto__', misses: 0 }]) expect(a.finishSong(end).ok).toBe(false);
    for (const n of [0, 1, 10, 2.5, NaN]) expect(a.finishEcho(n).ok).toBe(false);
    expect(p().stats.songs).toBeUndefined();
    expect([starsFor(0), starsFor(1), starsFor(3), starsFor(4)]).toEqual([3, 2, 2, 1]);
  });

  it('one prize a day, by a song or by an echo of four; boxes at 4, 8 and 14 songs, once', () => {
    const { h, p } = setup(), a = actions(h), pearls = () => p().wallet.pearls, start = pearls();
    expect(a.finishEcho(3)).toMatchObject({ ok: true, value: { best: 3, record: true, reward: {} } });
    expect(a.finishEcho(4)).toMatchObject({ ok: true, value: { reward: { pearls: 5, xp: 5 } } });
    expect(a.finishEcho(5)).toMatchObject({ ok: true, value: { reward: {} } });
    expect(a.finishSong({ song: order[0]!, misses: 0 })).toMatchObject({ ok: true, value: { reward: {} } });
    expect(pearls() - start).toBe(5);
    expect(a.finishEcho(2)).toMatchObject({ ok: true, value: { best: 5, record: false } });
    const boxes: number[] = [];
    for (const id of order) { const r = a.finishSong({ song: id, misses: 0 }); if (r.ok && r.value.reward.boxes) boxes.push(chimesInfo(p(), h.ctx().day).done); }
    expect(boxes).toEqual([4, 8, 14]);
    const again = a.finishSong({ song: order[13]!, misses: 0 });
    expect(again.ok && again.value.reward).toEqual({});
  });

  it('an old save, or one with strange numbers, reads as nothing played', () => {
    const { h, p } = setup();
    expect(chimesInfo(p(), h.ctx().day)).toMatchObject({ done: 0, echo: 0, paidToday: false, nextBox: 4 });
    h.run(s => { const q = s.profiles[h.pid()]!; Object.assign(q.stats, { [songKey('buns')]: NaN, [songKey('luna')]: 99, 'song:eco': -4 }); });
    expect(chimesInfo(p(), h.ctx().day)).toMatchObject({ done: 1, echo: 0 });
    expect(finishSong(h.save, h.ctx(), 'nadie' as never, { song: 'buns', misses: 0 }).ok).toBe(false);
    expect(finishEcho(h.save, h.ctx(), 'nadie' as never, 3).ok).toBe(false);
  });
});

describe('Cristales que cantan: the echo', () => {
  it('grows by one, begins as the one before, walks in small steps and comes to rest', () => {
    for (const stage of ['peque', 'grande'] as const) for (let seed = 1; seed <= 400; seed++) {
      const rng = createRng(seed);
      let last: number[] = [];
      for (let n = C.echo.from; n <= C.echo.to; n++) {
        const m = echoMelody(n, last, stage, rng), why = `${stage} ${seed}: ${last} → ${m}`;
        expect(m.length, why).toBe(n);
        expect(RESTS, why).toContain(m[n - 1]);
        const small = stage === 'peque' && n < C.echo.allFrom, set: readonly number[] = small ? C.echo.first : [1, 2, 3, 4, 5, 6, 7, 8];
        for (const [i, k] of m.entries()) {
          expect(set, why).toContain(k);
          if (i) expect(Math.abs(k - m[i - 1]!), why).toBeLessThanOrEqual(3); // (3: from 5 to the high do, for the small ones)
          if (i > 1) expect(k === m[i - 1] && k === m[i - 2], why).toBe(false);
        }
        last = m;
      }
    }
  });

  it('is not always the same', () => {
    const all = new Set(Array.from({ length: 60 }, (_, i) => echoMelody(6, [], 'grande', createRng(i + 1)).join()));
    expect(all.size).toBeGreaterThan(30);
  });
});
