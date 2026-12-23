/**
 * The two nights when somebody crosses the sky (src/engine/world/visitors.ts): the bells of a sleigh that comes, goes
 * round and leaves, the slow walk of three camels, and a hello for whoever touches them. Same rules as sfx.ts, which plays
 * them (`audio.visitor(what)`). The notes are G A B D E, in tune with the music of every island.
 */
import { flute, glide, glock, type Instrument, marimba, midiToFreq, musicBox, noiseSweep, softKick, softPluck } from './instruments';

/** What `visitor` says in src/engine/api.ts. */
export type VisitorNoise = 'sleigh' | 'kings' | 'hello';
export const VISITOR_SFX = ['skySleigh', 'skyKings', 'skyHello'] as const;
export type VisitorSfx = (typeof VISITOR_SFX)[number];
export const VISITOR_NOISES: Readonly<Record<VisitorNoise, VisitorSfx>> = { sleigh: 'skySleigh', kings: 'skyKings', hello: 'skyHello' };

interface Cue { ctx: BaseAudioContext; out: AudioNode; t: number; p: number }
const n = (c: Cue, inst: Instrument, m: number, dt: number, dur: number, gain: number, pan?: number): number =>
  inst(c.ctx, c.out, { freq: midiToFreq(m) * c.p, time: c.t + dt, dur, gain, pan });

/** A strap of little bells shaken once: a breath of metal, and four of the bells heard one by one. */
function shake(c: Cue, dt: number, gain: number, pan: number): number {
  noiseSweep(c.ctx, c.out, { freq: 4300, to: 3500, time: c.t + dt, dur: 0.075, gain: gain * 0.5, attack: 0.004, q: 1.7, pan });
  let end = 0;
  for (const [f, g, d] of [[2093, 1, 0.16], [2637, 0.7, 0.13], [3136, 0.5, 0.1], [3951, 0.26, 0.07]] as const) {
    const at = f * (1 + (Math.random() - 0.5) * 0.012);
    end = Math.max(end, glide(c.ctx, c.out, { freq: at, to: at * 0.998, time: c.t + dt + Math.random() * 0.012, dur: d, gain: gain * g * 0.34, attack: 0.003, type: 'sine', pan }));
  }
  return end;
}
/** How near they are, from 0 to 1, along `long` seconds. */
const near = (t: number, long: number): number => Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t / long))), 0.7);

const SLEIGH = 6.6, WALK = 8.4;
/** The tune the bells of the harness leave behind: down, and up again. */
const TUNE: [number, number][] = [[88, 1.15], [86, 1.5], [83, 1.85], [79, 2.2], [81, 2.9], [83, 3.25], [86, 3.6], [91, 4.3], [88, 4.65]];
const ROAD: [number, number, number][] = [[74, 1.0, 0.9], [76, 2.0, 0.45], [79, 2.5, 0.9], [81, 3.5, 0.45], [79, 4.0, 0.45], [76, 4.5, 0.45], [74, 5.0, 1.3], [71, 6.4, 0.45], [74, 6.9, 1.1]];

export const VISITOR_RECIPES: Record<VisitorSfx, (c: Cue) => number> = {
  /** Trot, trot: it comes on the left, goes round and leaves. */
  skySleigh: c => {
    let end = 0;
    for (let i = 0, dt = 0; dt < SLEIGH; i++, dt = i * 0.175) { const k = near(dt, SLEIGH), pan = Math.sin((dt / SLEIGH) * Math.PI * 2 - 1.4) * 0.6; end = Math.max(end, shake(c, dt, (i % 2 ? 0.085 : 0.15) * k, pan)); }
    TUNE.forEach(([m, dt], i) => { end = Math.max(end, n(c, glock, m, dt, 0.5, 0.11 * near(dt, SLEIGH), (i % 2 ? 1 : -1) * 0.25)); n(c, musicBox, m - 12, dt, 0.4, 0.05); });
    noiseSweep(c.ctx, c.out, { freq: 420, to: 1500, time: c.t + 0.9, dur: 2.2, gain: 0.05, attack: 1.2, q: 0.8, pan: -0.2 });
    return Math.max(end, noiseSweep(c.ctx, c.out, { freq: 1500, to: 380, time: c.t + 3.1, dur: 2.4, gain: 0.05, attack: 0.3, q: 0.8, pan: 0.2 }));
  },
  /** Big soft steps, two low bells that take turns, and a flute a long way off. */
  skyKings: c => {
    let end = 0;
    for (let i = 0, dt = 0; dt < WALK; i++, dt = i * 0.5) {
      const k = near(dt, WALK);
      softKick(c.ctx, c.out, { freq: i % 2 ? 98 : 82, time: c.t + dt, dur: 0.16, gain: 0.12 * k });
      end = Math.max(end, n(c, marimba, i % 2 ? 62 : 55, dt + 0.02, 0.24, 0.13 * k, i % 2 ? 0.2 : -0.2), n(c, softPluck, i % 4 < 2 ? 50 : 52, dt, 0.4, 0.07 * k));
      if (i % 2) shake(c, dt + 0.25, 0.035 * k, 0.25);
    }
    for (const [m, dt, dur] of ROAD) { end = Math.max(end, n(c, flute, m, dt, dur, 0.075 * near(dt + 0.4, WALK), 0.1)); n(c, glock, m + 12, dt, 0.4, 0.022); }
    return end;
  },
  /** They wave: up the bells, and one good shake. */
  skyHello: c => Math.max(...[79, 83, 86, 91].map((m, i) => n(c, glock, m, i * 0.075, 0.42, 0.13, (i - 1.5) * 0.2)), shake(c, 0.3, 0.16, -0.2), shake(c, 0.42, 0.12, 0.2), n(c, musicBox, 79, 0.3, 0.5, 0.08)),
};
/** Set by measuring in the audio lab: they are heard over the music, and no more than that. */
export const VISITOR_LEVEL: Partial<Record<VisitorSfx, number>> = { skySleigh: 1.5, skyKings: 1.4, skyHello: 1.5 };
