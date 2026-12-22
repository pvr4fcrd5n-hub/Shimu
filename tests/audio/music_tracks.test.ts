import { describe, expect, it } from 'vitest';
import { MUSIC_TRACKS, passEvents, trackInfo } from '../../src/audio/music';
import { ISLAND_DEFS } from '../../src/data/islands';

describe('music tracks', () => {
  it('every track parses cleanly (bars add up, chords and notes are valid)', () => {
    for (const t of MUSIC_TRACKS) expect(trackInfo(t).problems, t).toEqual([]);
  });

  it('every island plays registered tracks', () => {
    for (const def of Object.values(ISLAND_DEFS)) {
      for (const part of ['day', 'evening', 'night'] as const) {
        expect(MUSIC_TRACKS as readonly string[], `${def.id} ${part}`).toContain(def.ambient.music[part]);
      }
    }
  });

  it('cumbre: a slow night-sky lullaby, long enough not to tire, no drums', () => {
    expect(MUSIC_TRACKS).toContain('cumbre');
    const info = trackInfo('cumbre');
    expect(info.bpm).toBeGreaterThanOrEqual(60);
    expect(info.bpm).toBeLessThanOrEqual(72);
    expect(info.bars).toBeGreaterThanOrEqual(32);
    expect(ISLAND_DEFS.cumbre?.ambient.music).toEqual({ day: 'cumbre', evening: 'cumbre', night: 'cumbre' });
    const loopBeats = info.bars * 4;
    for (let pass = 0; pass < 6; pass++) {
      const ev = passEvents('cumbre', pass);
      expect(ev.length).toBeGreaterThan(100);
      expect(ev.some(e => e.inst === 'softKick' || e.inst === 'shaker' || e.inst === 'woodblock')).toBe(false);
      // a glassy glock twinkle now and then, never wall to wall
      const glock = ev.filter(e => e.inst === 'glock').length;
      if (pass % 3 !== 2) { expect(glock).toBeGreaterThan(0); expect(glock).toBeLessThan(ev.length / 4); }
      // everything starts inside the loop, so the loop point is seamless
      for (const e of ev) { expect(e.beat).toBeGreaterThanOrEqual(-0.2); expect(e.beat).toBeLessThan(loopBeats); }
    }
    // passes are not identical (variation keeps a 20-minute visit fresh)
    expect(passEvents('cumbre', 1).length).not.toBe(passEvents('cumbre', 0).length);
  });

  it('laguna: a slow waltz by day and a slower one by night, no drums, a far crystal now and then, seamless', () => {
    expect(ISLAND_DEFS.numeros?.ambient.music).toEqual({ day: 'laguna', evening: 'laguna', night: 'laguna_night' });
    for (const t of ['laguna', 'laguna_night'] as const) {
      const info = trackInfo(t);
      expect(info.meter).toBe('3/4'); expect(info.bpm).toBeLessThanOrEqual(92); expect(info.loopSeconds).toBeGreaterThan(80);
      for (let pass = 0; pass < 6; pass++) {
        const ev = passEvents(t, pass);
        expect(ev.some(e => e.inst === 'softKick' || e.inst === 'shaker' || e.inst === 'woodblock')).toBe(false);
        for (const e of ev) { expect(e.beat).toBeGreaterThanOrEqual(-0.2); expect(e.beat).toBeLessThan(info.bars * 3); expect(Number.isFinite(e.midi)).toBe(true); }
      }
    }
  });
});
