// Sounds of the Paseos (one small loop-able "step" for each ride, asked for every so often while it
// moves) and of the town's building site. Quiet on purpose: they live under the music.

import { glide, glock, marimba, midiToFreq, musicBox, noiseSweep, shaker, softKick, softPluck, woodblock } from './instruments';

/** Same as what a recipe of sfx.ts receives: `t` the start time, `p` the pitch ratio. */
interface Cue { ctx: BaseAudioContext; out: AudioNode; t: number; p: number }
type Recipe = (c: Cue) => number;

export const RIDE_SFX_NAMES = [
  'rideSkate', 'rideScooter', 'rideTrike', 'rideDonut', 'rideLeaf', 'rideSnail', 'rideCarpet', 'rideBee', 'rideCloud', 'rideMoon', 'rideCase',
  'rideBell', 'rideOn', 'build',
] as const;
export type RideSfxName = (typeof RIDE_SFX_NAMES)[number];

/** Its running sound, by model. */
export const RIDE_SFX: Record<string, RideSfxName> = {
  ride_skate: 'rideSkate', ride_scooter: 'rideScooter', ride_trike: 'rideTrike', ride_donut: 'rideDonut', ride_leaf: 'rideLeaf',
  ride_snail: 'rideSnail', ride_carpet: 'rideCarpet', ride_bee: 'rideBee', ride_cloud: 'rideCloud', ride_moon: 'rideMoon', ride_suitcase: 'rideCase',
};

/** Pitched instruments, in midi. */
const at = (c: Cue, inst: typeof glock, m: number, dt: number, dur: number, gain: number, pan = 0): number =>
  inst(c.ctx, c.out, { freq: midiToFreq(m) * c.p, time: c.t + dt, dur, gain, pan });
const air = (c: Cue, freq: number, to: number, dt: number, dur: number, gain: number, q = 1, attack = 0.08): number =>
  noiseSweep(c.ctx, c.out, { freq: freq * c.p, to: to * c.p, time: c.t + dt, dur, gain, q, attack });
const slide = (c: Cue, freq: number, to: number, dt: number, dur: number, gain: number, attack = 0.02): number =>
  glide(c.ctx, c.out, { freq: freq * c.p, to: to * c.p, time: c.t + dt, dur, gain, attack });
/** A little tune that goes on from one step to the next, so a long ride does not repeat one note. */
const turn = (notes: readonly number[]): (() => number) => { let i = 0; return () => notes[i++ % notes.length]!; };
const leaf = turn([79, 84, 81, 86]), carpet = turn([76, 79, 83, 81, 86, 83]), moon = turn([84, 88, 91, 95, 91, 88]);
const cloud = turn([72, 76, 74, 79]), snail = turn([67, 71, 69, 74]), trip = turn([72, 76, 79, 84, 81, 79, 76, 74]);

export const RIDE_RECIPES: Record<RideSfxName, Recipe> = {
  // wheels over the paving: a soft roll and its two clicks
  rideSkate: c => Math.max(
    air(c, 340, 300, 0, 0.6, 0.16, 1.2, 0.12),
    woodblock(c.ctx, c.out, { freq: 520 * c.p, time: c.t + 0.1, dur: 0.04, gain: 0.05 }),
    woodblock(c.ctx, c.out, { freq: 470 * c.p, time: c.t + 0.2, dur: 0.04, gain: 0.04 })),
  // small fast wheels and ribbons in the wind
  rideScooter: c => Math.max(air(c, 620, 760, 0, 0.6, 0.11, 1.6, 0.14), air(c, 2200, 2700, 0.15, 0.3, 0.035, 2, 0.12)),
  // pedals: tic, tac
  rideTrike: c => Math.max(
    woodblock(c.ctx, c.out, { freq: 820 * c.p, time: c.t, dur: 0.04, gain: 0.07, pan: -0.15 }),
    woodblock(c.ctx, c.out, { freq: 700 * c.p, time: c.t + 0.31, dur: 0.04, gain: 0.06, pan: 0.15 }),
    air(c, 420, 380, 0, 0.55, 0.06, 1, 0.12)),
  // boing
  rideDonut: c => Math.max(slide(c, 210, 390, 0, 0.17, 0.12, 0.01), softKick(c.ctx, c.out, { freq: 130 * c.p, time: c.t, dur: 0.1, gain: 0.12 })),
  rideLeaf: c => Math.max(air(c, 900, 1500, 0, 0.55, 0.07, 1.1, 0.2), at(c, softPluck, leaf(), 0.1, 0.3, 0.07)),
  // a round "bloop", unhurried
  rideSnail: c => Math.max(slide(c, 260, 380, 0, 0.13, 0.08), slide(c, 330, 470, 0.2, 0.11, 0.055), at(c, marimba, snail(), 0.02, 0.2, 0.06)),
  rideCarpet: c => Math.max(air(c, 500, 1100, 0, 0.5, 0.05, 1, 0.2), at(c, musicBox, carpet(), 0.08, 0.5, 0.07), at(c, shaker, 69, 0.3, 0.05, 0.05)),
  // bzzz, round and low
  rideBee: c => Math.max(
    glide(c.ctx, c.out, { freq: 142 * c.p, to: 156 * c.p, time: c.t, dur: 0.34, gain: 0.085, type: 'triangle', attack: 0.09 }),
    glide(c.ctx, c.out, { freq: 160 * c.p, to: 146 * c.p, time: c.t + 0.3, dur: 0.34, gain: 0.075, type: 'triangle', attack: 0.09 }),
    glide(c.ctx, c.out, { freq: 287 * c.p, to: 312 * c.p, time: c.t + 0.04, dur: 0.5, gain: 0.03, type: 'triangle', attack: 0.12 })),
  // a sleepy little snore of air and one soft note
  rideCloud: c => Math.max(air(c, 380, 240, 0, 0.58, 0.09, 0.8, 0.22), at(c, softPluck, cloud(), 0.05, 0.4, 0.055)),
  // two beats of its wings, and a note of the song it travels with
  rideCase: c => Math.max(air(c, 520, 260, 0, 0.2, 0.12, 0.9, 0.05), air(c, 560, 280, 0.29, 0.2, 0.1, 0.9, 0.05), at(c, softPluck, trip(), 0.05, 0.42, 0.06), at(c, glock, trip() + 12, 0.33, 0.35, 0.022)),
  rideMoon: c => Math.max(at(c, glock, moon(), 0, 0.6, 0.05, 0.2), at(c, musicBox, moon() - 12, 0.3, 0.5, 0.045, -0.2)),

  rideBell: c => Math.max(at(c, glock, 91, 0, 0.35, 0.12), at(c, glock, 91, 0.13, 0.5, 0.13), at(c, glock, 95, 0.13, 0.5, 0.06)),
  // it appears (or folds away) under the rider
  rideOn: c => Math.max(slide(c, 330, 620, 0, 0.14, 0.12), air(c, 700, 1600, 0, 0.18, 0.07, 1, 0.04), at(c, glock, 84, 0.1, 0.3, 0.07)),
  // three hammer taps
  build: c => {
    let end = c.t;
    [0, 0.19, 0.38].forEach((dt, i) => {
      end = Math.max(end, woodblock(c.ctx, c.out, { freq: (560 - i * 30) * c.p, time: c.t + dt, dur: 0.06, gain: 0.28, pan: i % 2 ? 0.2 : -0.2 }),
        softKick(c.ctx, c.out, { freq: 170 * c.p, time: c.t + dt, dur: 0.09, gain: 0.22 }));
    });
    return end;
  },
};
