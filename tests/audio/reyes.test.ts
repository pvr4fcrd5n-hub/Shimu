/** The sounds of the Rosca de Reyes and the stamp of the passport: the world's own words, a ring that climbs home, nothing left behind, and a tune that is only ours. How they sound was measured in the audio lab. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { audio, SFX_NAMES } from '../../src/audio';
import { MUSIC_TRACKS, type MusicTrack, passEvents, trackInfo } from '../../src/audio/music';
import { renderSfxInto } from '../../src/audio/sfx';
import { LAND_NOTES, landOf, REYES_MOST, REYES_SFX, type ReyesSfx, ReyesVoices } from '../../src/audio/sfxReyes';
import type { RoscaSound } from '../../src/engine/api';

// (the type checker says it too: neither list may have a word the other does not)
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const same: Same<ReyesSfx, RoscaSound> = true;

/** A stand-in for the sound card: what is started, until when, how high, and which nodes were never let go. */
function deck() {
  const sources: { from: number; to: number; end: (() => void) | null; heard: boolean }[] = [], held = new Set<object>(), highest = { hz: 0 };
  const node = (more: object = {}): object => { const me: object = Object.assign(Object.create(null) as object, more, { connect: () => { held.add(me); }, disconnect: () => { held.delete(me); } }); return me; };
  const param = (seen: (v: number) => void = () => undefined): object => {
    const note = (v: number): void => { if (!Number.isFinite(v)) throw new Error('not a number'); seen(v); };
    return { set value(v: number) { note(v); }, setValueAtTime: note, linearRampToValueAtTime: note, setTargetAtTime: note, exponentialRampToValueAtTime: (v: number) => { if (!(v > 0)) throw new Error('an exponential ramp to nothing'); note(v); } };
  };
  const source = (heard: boolean, more: object): object => {
    const s = { from: NaN, to: Infinity, end: null as (() => void) | null, heard }; sources.push(s);
    const me = node({ ...more, start: (t: number) => { s.from = t; }, stop: (t: number) => { s.to = t; } });
    Object.defineProperty(me, 'onended', { set: (f: () => void) => { s.end = f; } });
    return me;
  };
  const ctx = {
    sampleRate: 8000, currentTime: 0, destination: {},
    createGain: () => node({ gain: param() }), createStereoPanner: () => node({ pan: param() }), createBiquadFilter: () => node({ frequency: param(), Q: param(), type: '' }),
    createOscillator: () => source(true, { frequency: param(v => { highest.hz = Math.max(highest.hz, v); }), detune: param(), type: '' }),
    createBufferSource: () => source(true, { buffer: null, loop: false, playbackRate: param() }), createConstantSource: () => source(false, { offset: param() }),
    createBuffer: (_: number, len: number, rate: number) => { const d = new Float32Array(len); return { duration: len / rate, getChannelData: () => d }; },
  };
  return { ctx: ctx as unknown as BaseAudioContext, sources, held, highest, finish: () => { for (const s of [...sources].sort((a, b) => a.to - b.to)) s.end?.(); } };
}
/** How long each may take, its ring included (s). */
const LONGEST: Partial<Record<RoscaSound, number>> = { land: 1.3, spin: 2.1, oven: 2.7, ding: 1.8, found: 2.2, cheer: 2.1 };

describe('the sounds of the Rosca de Reyes', () => {
  it('has every sound the world can ask for, and nothing else', () => {
    const line = /export type RoscaSound = ([^;]+);/.exec(readFileSync('src/engine/api.ts', 'utf8'))![1]!;
    expect(same).toBe(true);
    expect([...REYES_SFX].sort()).toEqual([...line.matchAll(/'(\w+)'/g)].map(m => m[1]!).sort());
    for (const w of [...REYES_SFX, 'something newer' as RoscaSound]) expect(() => audio.reyes(w, 0.5, 1)).not.toThrow();
  });

  it('sixteen toppings are sixteen steps up, from home to home', () => {
    const heard = Array.from({ length: 16 }, (_, i) => LAND_NOTES[landOf(i / 15)]!);
    for (let i = 1; i < 16; i++) expect(heard[i]!).toBeGreaterThan(heard[i - 1]!);
    expect([heard[0]! % 12, heard[15]! % 12]).toEqual([9, 9]); // A
    expect(landOf(NaN)).toBe(0); expect(landOf(7)).toBe(15);
  });

  it('every one begins at once, stops by itself, stays round and leaves nothing behind', () => {
    for (const w of REYES_SFX) for (let again = 0; again < 6; again++) {
      const d = deck(), end = new ReyesVoices(d.ctx, d.ctx.destination).play(w, 1, again / 3 - 1, again / 5)!, heard = d.sources.filter(s => s.heard), first = Math.min(...heard.map(s => s.from)), last = Math.max(...heard.map(s => s.to));
      expect(first, w).toBeGreaterThanOrEqual(1); expect(first, w).toBeLessThanOrEqual(1.05);
      expect(last, w).toBeLessThanOrEqual(1 + (LONGEST[w] ?? 1.1)); expect(Math.abs(end - last), w).toBeLessThan(0.3);
      expect(d.highest.hz, w).toBeLessThanOrEqual(7000);
      d.finish(); expect(d.held.size, w).toBe(0);
    }
  });

  it('a finger that adorns very fast never makes a pile', () => {
    const d = deck(), v = new ReyesVoices(d.ctx, d.ctx.destination);
    for (let i = 0; i < 200; i++) for (const w of ['land', 'off', 'step', 'plate'] as const) { v.play(w, i * 0.02, 0, i / 200); expect(v.live(i * 0.02, w)).toBeLessThanOrEqual(REYES_MOST[w]); }
    d.finish(); expect(d.held.size).toBe(0);
  });

  it('the stamp of the passport is short, and quiet again at once', () => {
    expect(SFX_NAMES).toContain('stamp');
    for (let i = 0; i < 6; i++) { const d = deck(), end = renderSfxInto(d.ctx, d.ctx.destination, 'stamp', 1); expect(end).toBeLessThan(2.1); d.finish(); expect(d.held.size).toBe(0); }
  });

  it('its tune is long, in two slow beats of three, solemn first and with everybody later', () => {
    const info = trackInfo('reyes');
    expect(info.problems).toEqual([]); expect(info.meter).toBe('3/4');
    expect(info.loopSeconds).toBeGreaterThanOrEqual(60); expect(info.loopSeconds).toBeLessThanOrEqual(90);
    const drums = passEvents('reyes', 0).filter(e => ['softKick', 'shaker', 'woodblock', 'brushes'].includes(e.inst));
    expect(Math.min(...drums.map(e => e.beat))).toBeGreaterThanOrEqual(24); expect(drums.every(e => e.inst === 'brushes')).toBe(true);
    for (let pass = 0; pass < 6; pass++) for (const e of passEvents('reyes', pass)) { expect(e.beat).toBeGreaterThanOrEqual(-0.2); expect(e.beat).toBeLessThan(info.bars * 3); expect(Number.isFinite(e.midi)).toBe(true); }
    expect(passEvents('reyes', 1).length).not.toBe(passEvents('reyes', 0).length);
    // the marimba waits until the door opens
    expect(new Set(passEvents('reyes', 0).filter(e => e.beat < 23).map(e => e.inst)).has('marimba')).toBe(false);
  });

  it('no seven notes in a row of it are in another tune of the game, in any key', () => {
    const src = readFileSync('src/audio/music.ts', 'utf8');
    const PC: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
    const steps = (text: string): string[] => {
      const notes = [...text.matchAll(/(?:^|[\s|])([a-g])([#b]?)(\d)(?::\d+)?/g)].map(m => PC[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * Number(m[3]));
      const up = notes.slice(1).map((v, i) => v - notes[i]!);
      return up.slice(5).map((_, i) => up.slice(i, i + 6).join());
    };
    const from = src.indexOf('  reyes: {'), to = src.indexOf('  race: RACE,', from), tunes = (text: string): string[] => [...text.matchAll(/(?:melody: |BEE_A = )['`]([^'`]+)['`]/g)].flatMap(m => steps(m[1]!));
    const mine = tunes(src.slice(from, to)), others = new Set(tunes(src.slice(0, from) + src.slice(to)));
    expect(mine.length).toBeGreaterThanOrEqual(90); expect(others.size).toBeGreaterThan(600);
    expect(mine.filter(s => others.has(s))).toEqual([]);
    expect((MUSIC_TRACKS as readonly MusicTrack[]).includes('reyes')).toBe(true);
  });
});
