/**
 * The sounds of Geodas: three hammers (a deep wooden one, a round one, a light little one), the stone that cracks,
 * the glassy bloom when it opens, the gem that comes out, and the rubbery hop when it was one blow too many.
 * Same rules as sfx.ts, which plays them. The blows come one after another, fast: short, and never shrill.
 */
import { glide, glock, type Instrument, marimba, midiToFreq, musicBox, noiseSweep, pad, softBass, softKick, softPluck, woodblock } from './instruments';

export const GEODE_SFX = ['geodeBig', 'geodeMid', 'geodeSmall', 'geodeCrack', 'geodeOpen', 'geodeGem', 'geodeOver', 'geodeDrop'] as const;
export type GeodeSfx = (typeof GEODE_SFX)[number];

interface Cue { ctx: BaseAudioContext; out: AudioNode; t: number; p: number }
type Recipe = (c: Cue) => number;
const n = (c: Cue, inst: Instrument, m: number, dt: number, dur: number, gain: number, pan?: number): number =>
  inst(c.ctx, c.out, { freq: midiToFreq(m) * c.p, time: c.t + dt, dur, gain, pan });

export const GEODE_RECIPES: Record<GeodeSfx, Recipe> = {
  // ten at once: a big mallet on a hollow stone, with a little glass answering
  geodeBig: c => Math.max(
    softKick(c.ctx, c.out, { freq: 112 * c.p, time: c.t, dur: 0.17, gain: 0.6 }),
    n(c, marimba, 53, 0, 0.26, 0.5), n(c, woodblock, 55, 0, 0.07, 0.34), n(c, glock, 84, 0.015, 0.3, 0.07),
  ),
  geodeMid: c => Math.max(
    softKick(c.ctx, c.out, { freq: 150 * c.p, time: c.t, dur: 0.11, gain: 0.34 }),
    n(c, marimba, 65, 0, 0.2, 0.46), n(c, woodblock, 65, 0, 0.05, 0.26), n(c, glock, 89, 0.012, 0.26, 0.07),
  ),
  geodeSmall: c => Math.max(n(c, marimba, 77, 0, 0.12, 0.34), n(c, woodblock, 77, 0, 0.035, 0.18), n(c, glock, 89, 0.008, 0.28, 0.13)),
  // it gives way: dry little ticks that run round the stone
  geodeCrack: c => Math.max(
    noiseSweep(c.ctx, c.out, { freq: 1500 * c.p, to: 620, time: c.t, dur: 0.13, gain: 0.26, attack: 0.004 }),
    ...[0, 0.055, 0.1, 0.17, 0.21, 0.3].map((dt, i) => n(c, woodblock, 74 + ((i * 5) % 9), dt, 0.03, 0.24 - i * 0.025, i % 2 ? 0.35 : -0.35)),
  ),
  // light comes out: a chord of glass that opens upwards
  geodeOpen: c => Math.max(
    n(c, softBass, 41, 0, 0.8, 0.26),
    ...[53, 60, 65, 69].map(m => n(c, pad, m, 0, 1.1, 0.055)),
    ...[77, 81, 84, 89, 93].map((m, i) => n(c, musicBox, m, 0.03 + i * 0.055, 0.9, 0.2, (i - 2) * 0.2)),
    noiseSweep(c.ctx, c.out, { freq: 1200, to: 3600, time: c.t, dur: 0.6, gain: 0.05, q: 0.8, attack: 0.18 }),
  ),
  // the gem, up in the light
  geodeGem: c => Math.max(...[[89, 0], [96, 0.09], [93, 0.2], [101, 0.31]].map(([m, dt], i) => n(c, glock, m!, dt!, 0.7, 0.2 - i * 0.02, i % 2 ? 0.25 : -0.25)), n(c, musicBox, 77, 0, 0.8, 0.2)),
  // a rubber hop, and it closes laughing
  geodeOver: c => Math.max(
    glide(c.ctx, c.out, { freq: 190 * c.p, to: 420 * c.p, time: c.t, dur: 0.17, gain: 0.26, type: 'triangle', attack: 0.012 }),
    glide(c.ctx, c.out, { freq: 400 * c.p, to: 215 * c.p, time: c.t + 0.19, dur: 0.16, gain: 0.22, type: 'triangle', attack: 0.012 }),
    softKick(c.ctx, c.out, { freq: 105 * c.p, time: c.t + 0.42, dur: 0.13, gain: 0.36 }),
    ...[[74, 0.5], [71, 0.58], [74, 0.66]].map(([m, dt]) => n(c, softPluck, m!, dt!, 0.09, 0.15)),
  ),
  // a stone comes to rest on its cushion
  geodeDrop: c => Math.max(softKick(c.ctx, c.out, { freq: 92 * c.p, time: c.t, dur: 0.18, gain: 0.5 }), n(c, marimba, 48, 0, 0.16, 0.24), noiseSweep(c.ctx, c.out, { freq: 520, to: 210, time: c.t, dur: 0.12, gain: 0.14, attack: 0.01 })),
};
/** Set by measuring in the audio lab (audio-lab.html): beside the other sounds of the games, the crack was too shy. */
export const GEODE_LEVEL: Partial<Record<GeodeSfx, number>> = { geodeCrack: 1.3 };
export const GEODE_DUCKS: Partial<Record<GeodeSfx, number>> = { geodeOpen: 0.45 };
