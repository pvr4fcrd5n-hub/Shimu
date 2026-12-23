/** The sounds of the twelve grapes: the same names as the world's contract, twelve bells that climb home, and never too many at once. How they sound was measured in the audio lab. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { audio } from '../../src/audio';
import { MUSIC_TRACKS, passEvents, trackInfo } from '../../src/audio/music';
import { BELL_NOTES, bellOf, MOST, UVAS_SFX, type UvasSfx, UvasVoices } from '../../src/audio/sfxUvas';
import type { GrapeSound } from '../../src/engine/api';

const OWN = ['pop', 'giggle', 'pick', 'unpick', 'write'] as const;
// (the type checker says it too: neither list may have a word the other does not)
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const same: Same<UvasSfx, GrapeSound | (typeof OWN)[number]> = true;

/** A stand-in for the sound card: it writes down what is started and until when, and which nodes were never let go. */
function deck() {
  const sources: { from: number; to: number; heard: boolean; end: (() => void) | null }[] = [], held = new Set<object>();
  const highest = { hz: 0 };
  const node = (more: object = {}): object => { const me: object = Object.assign(Object.create(null) as object, more, { connect: () => { held.add(me); }, disconnect: () => { held.delete(me); } }); return me; };
  const param = (seen: (v: number) => void = () => undefined): object => {
    const note = (v: number): void => { if (!Number.isFinite(v)) throw new Error('not a number'); seen(v); };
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
    createOscillator: () => source(true, { frequency: param(v => { highest.hz = Math.max(highest.hz, v); }), detune: param(), type: '' }),
    createBufferSource: () => source(true, { buffer: null, loop: false, playbackRate: param() }), createConstantSource: () => source(false, { offset: param() }),
    createBuffer: (n: number, len: number, rate: number) => { const d = Array.from({ length: n }, () => new Float32Array(len)); return { duration: len / rate, getChannelData: (i: number) => d[i]! }; },
  };
  return { ctx: ctx as unknown as BaseAudioContext, sources, held, highest, finish: () => { for (const s of [...sources].sort((a, b) => a.to - b.to)) s.end?.(); } };
}
/** How long each may take, its ring included (s). */
const LONGEST: Partial<Record<UvasSfx, number>> = { bell: 9.2, wake: 3.4, loose: 3.8, willow: 4.6, write: 3.2, burst: 1.6, crackle: 1.6 };

describe('the sounds of the twelve grapes', () => {
  it('has every sound the world can ask for, and the five of the screen', () => {
    const line = /export type GrapeSound = ([^;]+);/.exec(readFileSync('src/engine/api.ts', 'utf8'))![1]!;
    expect(same).toBe(true);
    expect([...UVAS_SFX].sort()).toEqual([...[...line.matchAll(/'(\w+)'/g)].map(m => m[1]!), ...OWN].sort());
    for (const w of [...UVAS_SFX, 'something newer' as UvasSfx]) expect(() => audio.uvas(w, { at: 0.5, hard: 1 })).not.toThrow();
  });

  it('the twelve bells climb, are home with the sixth, and end at home, longest of all', () => {
    const heard = Array.from({ length: 12 }, (_, i) => BELL_NOTES[bellOf((i + 1) / 12)]!);
    for (let i = 1; i < 12; i++) expect(heard[i]!).toBeGreaterThan(heard[i - 1]!);
    for (const i of [0, 5, 11]) expect(heard[i]! % 12).toBe(2); // D
    const { ctx } = deck(), long = heard.map((_, i) => new UvasVoices(ctx, ctx.destination).play('bell', 0, { hard: (i + 1) / 12 })!);
    expect(Math.max(...long.slice(0, 11))).toBeLessThan(long[11]! * 0.7);
  });

  it('every one begins at once, stops by itself, stays round and leaves nothing behind', () => {
    for (const w of UVAS_SFX) for (let again = 0; again < 6; again++) {
      const d = deck(), end = new UvasVoices(d.ctx, d.ctx.destination).play(w, 1, { at: again / 3 - 1, hard: again / 5 })!, heard = d.sources.filter(s => s.heard), last = Math.max(...heard.map(s => s.to));
      expect(Math.min(...heard.map(s => s.from)), w).toBeGreaterThanOrEqual(1); expect(Math.min(...heard.map(s => s.from)), w).toBeLessThanOrEqual(1.15);
      expect(last, w).toBeLessThanOrEqual(1 + (LONGEST[w] ?? 1.8)); expect(Math.abs(end - last), w).toBeLessThan(0.3);
      expect(d.highest.hz, w).toBeLessThanOrEqual(7000);
      d.finish(); expect(d.held.size, w).toBe(0);
    }
  });

  it('two hundred rockets never sound all together, and a bell always rings', () => {
    const d = deck(), v = new UvasVoices(d.ctx, d.ctx.destination);
    for (let i = 0; i < 200; i++) for (const w of ['launch', 'burst', 'crackle', 'willow'] as const) { const t = i * 0.05; v.play(w, t); expect(v.live(t, w)).toBeLessThanOrEqual(MOST[w]); }
    for (let i = 1; i <= 12; i++) { expect(v.play('bell', 10 + i * 0.2, { hard: i / 12 })).not.toBeNull(); expect(v.live(10 + i * 0.2, 'bell')).toBeLessThanOrEqual(MOST.bell); }
    d.finish(); expect(d.held.size).toBe(0);
  });

  it('its two tunes are one: same key, twice the pulse; quiet has no drums, and the party does not tire soon', () => {
    const quiet = trackInfo('uvas'), party = trackInfo('uvasFiesta');
    expect(MUSIC_TRACKS).toContain('uvas'); expect(quiet.problems).toEqual([]); expect(party.problems).toEqual([]);
    expect(party.key).toBe(quiet.key); expect(party.meter).toBe('3/4'); expect(party.bpm).toBe(quiet.bpm * 2);
    expect(quiet.loopSeconds).toBeGreaterThan(70); expect(party.loopSeconds).toBeGreaterThan(90);
    expect(passEvents('uvas', 0).some(e => ['softKick', 'shaker', 'woodblock'].includes(e.inst))).toBe(false);
    const lead = (t: 'uvas' | 'uvasFiesta', inst: string): number[] => passEvents(t, 0).filter(e => e.inst === inst && e.beat < 23.5 && Math.abs(e.pan) < 0.5).map(e => e.midi);
    expect(lead('uvasFiesta', 'glock').slice(0, 12)).toEqual(lead('uvas', 'musicBox').slice(0, 12));
  });
});
