/** The sounds of the bee that spells: every name sounds, stops and lets go; a word of any length climbs and arrives home; never too many at once. How they sound was measured in offline renders. */
import { describe, expect, it } from 'vitest';
import { audio } from '../../src/audio';
import { passEvents, trackInfo } from '../../src/audio/music';
import { ALL, BEE_SOUNDS, type BeeSound, BeeVoices, MOST, noteOf } from '../../src/audio/sfxBee';

/** A stand-in for the sound card: what is started and until when, and which nodes were never let go. */
function deck() {
  const sources: { from: number; to: number; heard: boolean; end: (() => void) | null }[] = [], held = new Set<object>();
  const node = (more: object = {}): object => { const me: object = Object.assign(Object.create(null) as object, more, { connect: () => { held.add(me); }, disconnect: () => { held.delete(me); } }); return me; };
  const param = (): object => {
    const note = (v: number): void => { if (!Number.isFinite(v)) throw new Error('not a number'); };
    return { set value(v: number) { note(v); }, setValueAtTime: note, linearRampToValueAtTime: note, setTargetAtTime: note, exponentialRampToValueAtTime: (v: number) => { if (!(v > 0)) throw new Error('an exponential ramp to nothing'); note(v); } };
  };
  const source = (heard: boolean, more: Record<string, object | boolean | string | null>): object => {
    const s = { from: NaN, to: Infinity, heard, end: null as (() => void) | null }; sources.push(s);
    const me = node({ ...more, start: (t: number) => { s.from = t; }, stop: (t: number) => { s.to = t; } });
    Object.defineProperty(me, 'onended', { set: (f: () => void) => { s.end = f; } });
    return me;
  };
  const ctx = {
    sampleRate: 8000, currentTime: 0, destination: {},
    createGain: () => node({ gain: param() }), createStereoPanner: () => node({ pan: param() }), createBiquadFilter: () => node({ frequency: param(), Q: param(), type: '' }),
    createOscillator: () => source(true, { frequency: param(), detune: param(), type: '' }),
    createBufferSource: () => source(true, { buffer: null, loop: false, playbackRate: param() }), createConstantSource: () => source(false, { offset: param() }),
    createBuffer: (n: number, len: number, rate: number) => { const d = Array.from({ length: n }, () => new Float32Array(len)); return { duration: len / rate, getChannelData: (i: number) => d[i]! }; },
  };
  return { ctx: ctx as unknown as BaseAudioContext, sources, held, finish: () => { for (const s of [...sources].sort((a, b) => a.to - b.to)) s.end?.(); } };
}

describe('the sounds of the bee that spells', () => {
  it('every name begins at once, stops by itself and leaves nothing behind', () => {
    for (const w of BEE_SOUNDS) for (let step = 0; step < 9; step++) {
      const d = deck(), end = new BeeVoices(d.ctx, d.ctx.destination).play(w, 1, { at: step / 4 - 1, step, of: 9 })!, heard = d.sources.filter(s => s.heard);
      expect(Math.min(...heard.map(s => s.from)), w).toBeGreaterThanOrEqual(1); expect(Math.min(...heard.map(s => s.from)), w).toBeLessThan(1.03);
      expect(Math.max(...heard.map(s => s.to), end), w).toBeLessThan(1 + (w === 'word' ? 1.4 : w === 'curtain' ? 3 : 1.6));
      d.finish(); expect(d.held.size, w).toBe(0);
    }
  });

  it('is safe with no sound card, a newer name or a strange number', () => {
    for (const w of [...BEE_SOUNDS, 'something newer' as BeeSound]) expect(() => audio.bee(w, { at: NaN, step: -3, of: 99 })).not.toThrow();
    const d = deck(); for (const w of ['place', 'word', 'drip'] as const) expect(new BeeVoices(d.ctx, d.ctx.destination).play(w, 0, { at: NaN, step: NaN, of: NaN })).not.toBeNull();
  });

  it('a word climbs with every letter and lands on the same home, with 3 letters or with 9', () => {
    for (let of = 3; of <= 9; of++) {
      const tune = Array.from({ length: of }, (_, i) => noteOf(i, of));
      for (let i = 1; i < of; i++) { const up = tune[i]! - tune[i - 1]!; expect(up).toBeGreaterThan(0); expect(up).toBeLessThanOrEqual(3); }
      expect(tune[of - 1]).toBe(79);
      expect(tune.slice(0, -1).filter(m => m === 79)).toEqual([]);
    }
    for (let i = 1; i < 9; i++) expect(noteOf(i)).toBeGreaterThan(noteOf(i - 1)); // nobody said how long it is
  });

  it('never too many at once, and the newest touch is always heard', () => {
    const d = deck(), v = new BeeVoices(d.ctx, d.ctx.destination);
    for (let i = 0; i < 300; i++) {
      const w = BEE_SOUNDS[(i * 7) % BEE_SOUNDS.length]!, t = i * 0.04;
      expect(v.play('place', t, { step: i % 5, of: 5 })).not.toBeNull(); v.play(w, t);
      for (const x of ['place', w] as const) expect(v.live(t, x)).toBeLessThanOrEqual(MOST[x]);
      expect(v.live(t)).toBeLessThanOrEqual(ALL);
    }
    d.finish(); expect(d.held.size).toBe(0);
  });

  it('its two tunes are one melody; the garden breathes and does not tire soon', () => {
    const garden = trackInfo('abeja'), show = trackInfo('abejaConcurso');
    expect(garden.problems).toEqual([]); expect(show.problems).toEqual([]); expect(show.key).toBe(garden.key); expect(show.bpm).toBeGreaterThan(garden.bpm);
    expect(garden.loopSeconds).toBeGreaterThan(100); expect(show.loopSeconds).toBeGreaterThan(100);
    const lead = (t: 'abeja' | 'abejaConcurso'): number[] => passEvents(t, 0).filter(e => e.inst === 'reed').map(e => e.midi);
    expect(lead('abejaConcurso').slice(0, 12)).toEqual(lead('abeja').slice(0, 12));
    // no reed in a good part of it: that is where the words fit
    const notes = passEvents('abeja', 0).filter(e => e.inst === 'reed'), sung = notes.reduce((a, e) => a + e.dur, 0);
    expect(sung / (garden.bars * 4)).toBeLessThan(0.8);
  });
});
