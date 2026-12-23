/** The sounds of Modo foto: every name sounds, stops and lets go; the newest touch is always heard and there are never too many. How they sound was measured in offline renders. */
import { describe, expect, it } from 'vitest';
import { audio } from '../../src/audio';
import { ALL, MOST, PHOTO_SFX, type PhotoSfx, PhotoVoices, tickOf } from '../../src/audio/sfxPhoto';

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

describe('the sounds of Modo foto', () => {
  it('every name begins at once, stops by itself and leaves nothing behind', () => {
    for (const w of PHOTO_SFX) for (let again = 0; again < 6; again++) {
      const d = deck(), end = new PhotoVoices(d.ctx, d.ctx.destination).play(w, 1, { at: again / 2.5 - 1, hard: again / 5 })!, heard = d.sources.filter(s => s.heard);
      expect(Math.min(...heard.map(s => s.from)), w).toBeGreaterThanOrEqual(1); expect(Math.min(...heard.map(s => s.from)), w).toBeLessThan(1.03);
      expect(Math.max(...heard.map(s => s.to)), w).toBeLessThan(3); expect(end, w).toBeLessThan(3);
      d.finish(); expect(d.held.size, w).toBe(0);
    }
  });

  it('is safe with no sound card, a newer name or a strange number', () => {
    for (const w of [...PHOTO_SFX, 'something newer' as PhotoSfx]) expect(() => audio.photo(w, { at: NaN, hard: 9 })).not.toThrow();
    const d = deck(); expect(new PhotoVoices(d.ctx, d.ctx.destination).play('stick', 0, { at: NaN, hard: NaN })).not.toBeNull();
  });

  it('never too many at once, and the newest touch is always heard', () => {
    const d = deck(), v = new PhotoVoices(d.ctx, d.ctx.destination);
    for (let i = 0; i < 300; i++) {
      const w = PHOTO_SFX[(i * 7) % PHOTO_SFX.length]!, t = i * 0.04;
      for (const x of ['stick', w] as const) { v.play(x, t); expect(v.live(t, x)).toBeLessThanOrEqual(MOST[x]); }
      expect(v.live(t)).toBeLessThanOrEqual(ALL);
    }
    for (const w of PHOTO_SFX) { expect(v.play(w, 100)).not.toBeNull(); expect(v.play(w, 100.01)).toBeNull(); expect(v.play(w, 100.2)).not.toBeNull(); }
    d.finish(); expect(d.held.size).toBe(0);
  });

  it('the count climbs, whether it is counted from 0 or from a third', () => {
    for (const steps of [[0, 0.5, 1], [1 / 3, 2 / 3, 1]]) { const m = steps.map(tickOf); expect(m[1]!).toBeGreaterThan(m[0]!); expect(m[2]!).toBeGreaterThan(m[1]!); }
  });
});
