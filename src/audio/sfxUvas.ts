/**
 * The sounds of the twelve grapes (Las doce uvas): the far bell, the bites, the paper moon that talks in its sleep, and the
 * fireworks. One door for all, `playUvas(what, { at, hard })`: what the world says in `uvasSound` (the words of `GrapeSound`
 * in src/engine/api.ts) and five of the screen's own.
 *
 * All of it is in D major, like its music. The twelve bells are a melody: they leave home (D), are home again an octave up with
 * the sixth and two octaves up with the twelfth, which comes by step (B, C#, D) and rings the longest.
 * A rocket opens far away and at night: round and deep, with a soft beginning, never a bang. A child sends dozens of them, so
 * no two are alike, each kind has few voices (`MOST`), and the more that sound at once the softer each one is (`crowd`).
 * Sparks are not hundreds of little notes: they are one recording made here once (`sparks`), played from another place each time.
 */
import { canPlay, getGraph } from './engine';
import { audioClockTimer, glide, glock, type Instrument, marimba, midiToFreq, musicBox, noiseBuffer, noiseSweep, pad, softBass, softPluck } from './instruments';
import { duck } from './music';

export const UVAS_SFX = [
  'bell', 'munch', 'mumble', 'wake', 'loose', 'launch', 'burst', 'crackle', 'willow',
  'pop', 'giggle', 'pick', 'unpick', 'write',
] as const;
export type UvasSfx = (typeof UVAS_SFX)[number];
export interface UvasOpts {
  /** Where: −1 left … 1 right. */
  at?: number;
  /** How strong, 0 … 1. For a bell: how many of the twelve lamps are lit (n / 12). */
  hard?: number;
}

interface Cue { ctx: BaseAudioContext; out: AudioNode; t: number; at: number; hard: number }
const clamp = (v: number, lo: number, hi: number): number => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
const vary = (most: number): number => 1 - most + Math.random() * most * 2;
const any = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)]!;
const n = (c: Cue, inst: Instrument, m: number, dt: number, dur: number, gain: number, pan = 0): number =>
  inst(c.ctx, c.out, { freq: midiToFreq(m), time: c.t + dt, dur, gain, pan });
const slip = (c: Cue, dt: number, from: number, to: number, dur: number, gain: number, attack = 0.01, type: OscillatorType = 'sine', pan = 0): number =>
  glide(c.ctx, c.out, { freq: from, to, time: c.t + dt, dur, gain, attack, type, pan });
const brush = (c: Cue, dt: number, from: number, to: number, dur: number, gain: number, attack = 0.01, q = 0.9, pan = 0): number =>
  noiseSweep(c.ctx, c.out, { freq: from, to, time: c.t + dt, dur, gain, attack, q, pan });

// ───────────────────────────── building blocks ─────────────────────────────

/** Nodes of one sound: let go together when it is over. */
export class Kit {
  private nodes: AudioNode[] = [];
  constructor(readonly ctx: BaseAudioContext) {}
  keep<T extends AudioNode>(x: T): T { this.nodes.push(x); return x; }
  gain(v = 0): GainNode { const g = this.keep(this.ctx.createGain()); g.gain.value = v; return g; }
  band(type: BiquadFilterType, hz: number, q = 0.7): BiquadFilterNode { const f = this.keep(this.ctx.createBiquadFilter()); f.type = type; f.frequency.value = hz; f.Q.value = q; return f; }
  osc(type: OscillatorType, hz: number, from: number, to: number): OscillatorNode { const o = this.keep(this.ctx.createOscillator()); o.type = type; o.frequency.value = hz; o.start(from); o.stop(to); return o; }
  play(buffer: AudioBuffer, from: number, to: number, rate = 1): AudioBufferSourceNode {
    const s = this.keep(this.ctx.createBufferSource()); s.buffer = buffer; s.loop = true; s.playbackRate.value = rate; s.start(from, Math.random() * (buffer.duration - 0.1)); s.stop(to); return s;
  }
  done(end: number): number { audioClockTimer(this.ctx, end + 0.03, () => { for (const x of this.nodes) x.disconnect(); }); return end; }
}
/** From nothing to `peak`, and away like something that rings. Returns when it is silent. */
function ring(p: AudioParam, t: number, peak: number, attack: number, fall: number): number {
  p.setValueAtTime(0, t); p.linearRampToValueAtTime(peak, t + attack); p.exponentialRampToValueAtTime(peak * 0.001, t + attack + fall); p.linearRampToValueAtTime(0, t + attack + fall + 0.01);
  return t + attack + fall + 0.01;
}

const SPARKS = 3.1;
const sparkCache = new WeakMap<BaseAudioContext, AudioBuffer>();
/** Three seconds of a sky full of sparks: small round ticks, most of them faint and a few clear, each with its place between left and right. Made once. */
function sparks(ctx: BaseAudioContext): AudioBuffer {
  const hit = sparkCache.get(ctx); if (hit) return hit;
  const rate = ctx.sampleRate, len = Math.floor(rate * SPARKS), buf = ctx.createBuffer(2, len, rate), l = buf.getChannelData(0), r = buf.getChannelData(1);
  let seed = 0x7a11e5; const rnd = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let at = 0; at < SPARKS; at += 0.004 + rnd() * rnd() * 0.05) {
    const f = 1300 + rnd() * 3300, fall = 0.002 + rnd() * rnd() * 0.012, loud = 0.1 + 0.75 * Math.pow(rnd(), 3), side = 0.15 + rnd() * 0.7, long = Math.floor(fall * 6 * rate), from = Math.floor(at * rate), ph = rnd() * 6.28;
    for (let i = 0; i < long; i++) {
      const s = i / rate, v = Math.sin(6.283 * f * s + ph) * Math.exp(-s / fall) * Math.min(1, s / 0.0006) * loud, k = (from + i) % len;
      l[k]! += v * Math.sqrt(1 - side); r[k]! += v * Math.sqrt(side);
    }
  }
  sparkCache.set(ctx, buf);
  return buf;
}
/** Sparks for `dur` seconds, loudest at `top` (0 … 1 of the way); their colour goes from `from` to `to` (Hz). */
function sparkle(c: Cue, dt: number, dur: number, gain: number, from: number, to: number, top = 0.1, rate = 1): number {
  const k = new Kit(c.ctx), t = c.t + dt, end = t + dur, s = k.play(sparks(c.ctx), t, end + 0.02, rate), band = k.band('lowpass', from, 0.4), g = k.gain();
  band.frequency.setValueAtTime(from, t); band.frequency.exponentialRampToValueAtTime(to, end);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + dur * top); g.gain.exponentialRampToValueAtTime(gain * 0.02, end); g.gain.linearRampToValueAtTime(0, end + 0.01);
  s.connect(band); band.connect(g); g.connect(c.out);
  return k.done(end + 0.02);
}

/** A little voice with no words: `[when, how long, from, to (Hz), vowel from, vowel to (0 = "m", 1 = "a"), how loud]`. The moon, and a grape that laughs. */
type Syllable = readonly [number, number, number, number, number, number, number];
function babble(c: Cue, says: readonly Syllable[], gain: number, mouth: number, paper = 0): number {
  const k = new Kit(c.ctx), last = says[says.length - 1]!, end = c.t + last[0] + last[1] + 0.08;
  const o = k.osc('sawtooth', says[0]![2], c.t, end), round = k.osc('triangle', says[0]![2], c.t, end), low = k.band('bandpass', 300 * mouth, 3.2), high = k.band('bandpass', 900 * mouth, 4), soft = k.band('lowpass', 2100 * Math.max(1, mouth * 0.8), 0.4), env = k.gain(), lowG = k.gain(1.1), highG = k.gain(0.5), body = k.gain(0.34), out = k.gain(gain);
  o.connect(low); o.connect(high); low.connect(lowG); high.connect(highG); round.connect(body); lowG.connect(env); highG.connect(env); body.connect(env); env.connect(soft); soft.connect(out); out.connect(c.out);
  if (paper) { const rub = k.play(noiseBuffer(c.ctx), c.t, end), f = k.band('bandpass', 2300, 0.8), g = k.gain(paper); rub.connect(f); f.connect(g); g.connect(env); }
  env.gain.setValueAtTime(0, c.t);
  for (const [dt, dur, from, to, open, shut, loud] of says) {
    const t = c.t + dt, stop = t + dur, a = Math.min(0.045, dur * 0.35);
    for (const p of [o.frequency, round.frequency]) { p.setValueAtTime(from, t); p.exponentialRampToValueAtTime(to, stop); }
    low.frequency.setValueAtTime((290 + 430 * open) * mouth, t); low.frequency.linearRampToValueAtTime((290 + 430 * shut) * mouth, stop);
    high.frequency.setValueAtTime((850 + 450 * open) * mouth, t); high.frequency.linearRampToValueAtTime((850 + 450 * shut) * mouth, stop);
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(loud, t + a); env.gain.setValueAtTime(loud, stop - dur * 0.4); env.gain.linearRampToValueAtTime(0, stop);
  }
  return k.done(end);
}

/** A round note that swells, climbs and fades: something big goes up. */
function rise(c: Cue, dt: number, from: number, to: number, dur: number, gain: number): number {
  const k = new Kit(c.ctx), t = c.t + dt, end = t + dur, g = k.gain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + dur * 0.45); g.gain.linearRampToValueAtTime(0, end); g.connect(c.out);
  for (const ratio of [1, 2.005]) { const o = k.osc('triangle', from * ratio, t, end + 0.01); o.frequency.setValueAtTime(from * ratio, t); o.frequency.exponentialRampToValueAtTime(to * ratio, end); o.connect(g); }
  return k.done(end + 0.01);
}

// ───────────────────────────── the bell ─────────────────────────────

/** The twelve strokes: D E F# A B, the same an octave up, and home by step. */
export const BELL_NOTES = [50, 52, 54, 57, 59, 62, 64, 66, 69, 71, 73, 74] as const;
export const bellOf = (hard: number): number => Math.round(clamp(hard, 1 / 12, 1) * 12) - 1;
/** Over D, G and A the bell sings a major third and over the others a minor one, so it never leaves D major. */
const WIDE = new Set([2, 7, 9]);

function bell(c: Cue): number {
  const i = bellOf(c.hard), home = i === 11, m = BELL_NOTES[i]!, hz = midiToFreq(m), third = WIDE.has(m % 12) ? 1.26 : 1.189, k = new Kit(c.ctx), t = c.t, far = k.band('lowpass', 3000, 0.4), out = k.gain(1);
  const long = home ? 9 : 5.4 - i * 0.08, clear = 1 + (11 - i) * 0.17; // a low one speaks through its upper voices: a small speaker has no others
  let end = t; far.connect(out); out.connect(c.out);
  // hum, prime, third, fifth, octave, twelfth, double octave: the high ones first to go, as in a real one
  for (const [ratio, amp, fall] of [[0.5, 0.4 / clear, 1], [1, 0.62, 0.72], [third, 0.22, 0.5], [1.498, 0.13, 0.36], [2, 0.4 * clear, 0.42], [3.01, 0.14 * clear, 0.24], [4.07, 0.07 * clear, 0.15]] as const) {
    const f = hz * ratio, g = k.gain(), stop = ring(g.gain, t, amp, ratio < 1 ? 0.03 : 0.007, long * fall);
    k.osc('sine', f, t, stop).connect(g); g.connect(far); end = Math.max(end, stop);
    // two of them a hair apart: the slow beating of a big bell
    if (ratio === 0.5 || ratio === 1) { const g2 = k.gain(); ring(g2.gain, t, amp * 0.4, 0.02, long * fall); k.osc('sine', f + (home ? 0.7 : 1.1), t, stop).connect(g2); g2.connect(far); }
  }
  // the clapper in its felt, and a little gold dust on top
  brush(c, 0, 900, 300, 0.09, 0.16, 0.006, 0.7);
  const dust = home ? [[86, 0.1], [90, 0.2], [93, 0.3], [98, 0.42], [93, 1.0], [98, 1.14]] as const : [[any([86, 93]), 0.09], [any([90, 98]), 0.2]] as const;
  dust.forEach(([note, dt], j) => { end = Math.max(end, n(c, glock, note, dt, 0.8, home ? 0.045 : 0.032, j % 2 ? 0.45 : -0.45)); });
  // the last one: home below as well
  if (home) end = Math.max(end, n(c, pad, 50, 0.05, 2.6, 0.12), n(c, pad, 57, 0.05, 2.4, 0.06, -0.3), n(c, pad, 66, 0.1, 2.2, 0.045, 0.3));
  return k.done(end);
}

// ───────────────────────────── the sounds ─────────────────────────────

const MUMBLES: readonly (readonly Syllable[])[] = [
  // "mmm… ñam, ñam"
  [[0, 0.34, 150, 172, 0, 0.12, 0.8], [0.42, 0.2, 196, 150, 0.1, 0.9, 1], [0.66, 0.24, 176, 128, 0.9, 0.05, 0.8]],
  // "¿mm-uáh?"
  [[0, 0.2, 140, 150, 0, 0.1, 0.7], [0.25, 0.36, 150, 236, 0.05, 1, 1], [0.66, 0.22, 170, 126, 0.3, 0, 0.6]],
  // "blu-blu-mmm"
  [[0, 0.13, 168, 190, 0.2, 0.7, 0.9], [0.17, 0.13, 186, 204, 0.2, 0.7, 0.9], [0.36, 0.44, 176, 118, 0.6, 0, 0.8]],
];
const GIGGLES: readonly (readonly number[])[] = [[0, 3, 1, 5], [2, 0, 4, 7], [0, 2, 5, 3, 7]];
let turn = 0;

const RECIPES: Record<UvasSfx, (c: Cue) => number> = {
  bell,
  /** Three small juicy bites; the friends are never quite together. */
  munch: c => {
    let end = c.t;
    [[-0.45, 0], [0.4, 0.045], [0.05, 0.1]].forEach(([pan, late], who) => [0, 0.17, 0.33].forEach((dt, i) => {
      const at = dt + late! + Math.random() * 0.03, p = [1, 1.22, 0.86][who]! * vary(0.06), loud = (1 - i * 0.2) * (who ? 0.7 : 1);
      end = Math.max(end, brush(c, at, 1500 * p, 520 * p, 0.055, 0.42 * loud, 0.005, 1.3, pan), slip(c, at + 0.012, 470 * p, 235 * p, 0.075, 0.2 * loud, 0.007, 'sine', pan), slip(c, at + 0.075, 300 * p, 560 * p, 0.05, 0.075 * loud, 0.01, 'sine', pan));
    }));
    return end;
  },
  mumble: c => {
    const p = vary(0.07), says = MUMBLES[turn++ % MUMBLES.length]!.map(([a, b, f, g, x, y, l]) => [a, b, f * p, g * p, x, y, l] as const), last = says[says.length - 1]!;
    // … and it lets the air out through its paper lips
    return Math.max(babble(c, says, 0.6, 1, 0.13), brush(c, last[0] + last[1] * 0.8, 900, 420, 0.42, 0.16, 0.14, 0.8));
  },
  /** It breathes in, a yawn that turns into wonder, and its two eyes open: plin, plin. */
  wake: c => {
    let end = Math.max(brush(c, 0, 320, 1900, 1.05, 0.34, 0.85, 0.9), babble(c, [[0.62, 0.72, 165, 294, 0, 1, 0.75]], 0.4, 1.1, 0.1));
    [50, 57, 62, 64, 66, 69].forEach((m, i) => { end = Math.max(end, n(c, pad, m, 0.15 + i * 0.12, 1.7 - i * 0.1, 0.055, (i % 2 ? 1 : -1) * 0.12 * i)); });
    [62, 66, 69, 74, 78, 81].forEach((m, i) => { end = Math.max(end, n(c, musicBox, m, 0.3 + i * 0.13, 0.5, 0.1 + i * 0.012, i * 0.16 - 0.4)); });
    return Math.max(end, n(c, glock, 86, 1.22, 0.8, 0.17, -0.25), n(c, glock, 90, 1.4, 0.9, 0.17, 0.25));
  },
  /** Satin that slips, the last knot, and a big paper lantern that fills with warm air and goes up. */
  loose: c => {
    let end = Math.max(brush(c, 0, 1200, 3100, 0.32, 0.3, 0.2, 1.4), n(c, softPluck, 57, 0.33, 0.2, 0.2), n(c, softPluck, 69, 0.36, 0.2, 0.12), brush(c, 0.36, 1500, 500, 0.14, 0.2, 0.01));
    end = Math.max(end, brush(c, 0.42, 190, 620, 1.5, 0.85, 0.6, 0.8), brush(c, 1.3, 320, 1100, 1.7, 0.5, 0.7, 0.7), rise(c, 0.45, 110, 220, 2.3, 0.2));
    [[62, 0.6], [69, 0.85], [74, 1.1], [78, 1.35], [81, 1.6]].forEach(([m, dt], i) => { end = Math.max(end, n(c, pad, m!, dt!, 1.7 - i * 0.2, 0.05, i * 0.2 - 0.4)); });
    return end;
  },
  /** A soft whistle that climbs to a note of the music, with the air it leaves behind. */
  launch: c => {
    const top = midiToFreq(any([78, 81, 83, 86])) * vary(0.012), dur = 0.5 + Math.random() * 0.2, k = new Kit(c.ctx), t = c.t, end = t + dur, o = k.osc('sine', top * 0.42, t, end + 0.02), wave = k.osc('sine', 9 + Math.random() * 5, t, end + 0.02), deep = k.gain(top * 0.012), g = k.gain();
    o.frequency.setValueAtTime(top * 0.42, t); o.frequency.exponentialRampToValueAtTime(top * 0.86, t + dur * 0.6); o.frequency.exponentialRampToValueAtTime(top, end); wave.connect(deep); deep.connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + dur * 0.35); g.gain.linearRampToValueAtTime(0.05, t + dur * 0.8); g.gain.linearRampToValueAtTime(0, end); o.connect(g); g.connect(c.out);
    return Math.max(k.done(end + 0.02), brush(c, 0, 420, 2100, dur, 0.22, dur * 0.3, 0.9), slip(c, 0, 130, 78, 0.12, 0.09, 0.012));
  },
  /** Velvet: a deep round "pum" that swells in 14 ms, its air, its echo over the sea, and a pinch of sparks. */
  burst: c => {
    const size = c.hard, k = new Kit(c.ctx), t = c.t + 0.03 + Math.random() * 0.05, p = vary(0.1) * (1.22 - size * 0.4), long = 0.42 + size * 0.5, warm = k.band('lowpass', 900, 0.4), end = t + long + 0.4;
    warm.connect(c.out);
    const hit = (at: number, amp: number): void => {
      // the chest, and an octave and a half above it what a small speaker can say
      for (const [from, to, loud, fall] of [[112, 48, 0.72, long], [225, 118, 0.46, long * 0.6], [440, 245, 0.34, long * 0.4]] as const) {
        const o = k.osc('sine', from * p, at, at + fall + 0.03), g = k.gain(); o.frequency.setValueAtTime(from * p, at); o.frequency.exponentialRampToValueAtTime(to * p, at + 0.18);
        ring(g.gain, at, loud * amp, 0.014, fall); o.connect(g); g.connect(warm);
      }
      const air = k.play(noiseBuffer(c.ctx), at, at + long * 0.8 + 0.03), low = k.band('lowpass', 1100, 0.3), g = k.gain(); low.frequency.setValueAtTime(1100 * p, at); low.frequency.exponentialRampToValueAtTime(170, at + long * 0.7);
      ring(g.gain, at, 1.05 * amp, 0.02, long * 0.8); air.connect(low); low.connect(g); g.connect(warm);
    };
    const loud = 0.55 + size * 0.45; hit(t, loud); hit(t + 0.24 + Math.random() * 0.08, loud * 0.16);
    return Math.max(k.done(end), sparkle(c, t - c.t + 0.09, 0.45 + size * 0.45, 0.3 + size * 0.15, 5200, 2200, 0.12, vary(0.12)));
  },
  crackle: c => Math.max(sparkle(c, 0, 0.9 + c.hard * 0.5, 0.5, 6000, 3000, 0.3, vary(0.15)), sparkle(c, 0.15, 0.8, 0.2, 2600, 1600, 0.4, 0.62)),
  /** Gold that hangs in the air and comes down slowly: small notes that fall, sparks that go warm, a breath of air. */
  willow: c => {
    const fall = [98, 93, 95, 90, 86, 88, 83, 81, 78, 76, 74], shift = Math.random() * 0.08; let end = Math.max(sparkle(c, 0, 3.1, 0.34, 6200, 1300, 0.12, vary(0.08)), brush(c, 0.05, 3000, 600, 2.8, 0.09, 0.5, 0.7));
    fall.forEach((m, i) => { if (Math.random() < 0.18 && i) return; end = Math.max(end, n(c, i < 4 ? glock : musicBox, m, shift + i * 0.19 + i * i * 0.007 + Math.random() * 0.05, 0.6, 0.075 * (1 - i * 0.055), Math.sin(i * 2.1) * 0.55)); });
    return end;
  },

  // ── the screen's ──
  /** A grape comes off its little stem: a kiss of a sound, with its drop of juice. */
  pop: c => {
    const p = vary(0.09);
    return Math.max(slip(c, 0, 360 * p, 1020 * p, 0.065, 0.42, 0.006), brush(c, 0, 2100 * p, 1300 * p, 0.03, 0.22, 0.003, 1.2), slip(c, 0.07, 820 * p, 1230 * p, 0.05, 0.15, 0.008), n(c, marimba, any([74, 78, 81]), 0.012, 0.1, 0.16));
  },
  /** A grape that is tickled: it laughs with you, and ends looking up. */
  giggle: c => {
    const steps = GIGGLES[turn++ % GIGGLES.length]!, p = vary(0.05), says = steps.map((s, i) => { const f = 470 * p * Math.pow(2, s / 12); return [i * 0.115 + (i === steps.length - 1 ? 0.03 : 0), i === steps.length - 1 ? 0.15 : 0.085, f, f * 1.16, 0.35, 0.75, 1 - i * 0.08] as const; });
    return Math.max(babble(c, says, 0.5, 1.9), slip(c, 0, 300 * p, 420 * p, 0.09, 0.12, 0.012));
  },
  /** A wish gets its star. */
  pick: c => Math.max(n(c, musicBox, 81, 0, 0.4, 0.22, -0.15), n(c, glock, 86, 0.075, 0.5, 0.17, 0.05), n(c, glock, 90, 0.15, 0.6, 0.12, 0.25), slip(c, 0, 520, 900, 0.09, 0.1)),
  /** … and gives it back: the same two steps down, softer. */
  unpick: c => Math.max(n(c, musicBox, 81, 0, 0.3, 0.17, 0.1), n(c, musicBox, 74, 0.09, 0.4, 0.17, -0.1), slip(c, 0.02, 700, 430, 0.1, 0.08)),
  /** Four figures light up in the sky, one after the other, and stay: D, F#, A, D. */
  write: c => {
    let end = Math.max(sparkle(c, 0, 1.5, 0.26, 3000, 6500, 0.55), n(c, softBass, 50, 0.72, 1, 0.16));
    [74, 78, 81, 86].forEach((m, i) => { const at = i * 0.24, pan = i * 0.3 - 0.45; end = Math.max(end, n(c, musicBox, m, at, 0.8, 0.22, pan), n(c, glock, m + 12, at + 0.05, 0.6, 0.075, pan), brush(c, at, 900, 2600, 0.2, 0.09, 0.06, 1, pan)); });
    [62, 69, 74, 78].forEach((m, i) => { end = Math.max(end, n(c, pad, m, 0.72, 1.1, 0.06, i * 0.25 - 0.4)); });
    return end;
  },
};

/** Trims, by measurement (tests/audio/uvas.test.ts has no ears: the numbers come from offline renders). */
const LEVEL: Record<UvasSfx, number> = { bell: 0.42, munch: 1.8, mumble: 0.68, wake: 1, loose: 0.85, launch: 0.85, burst: 0.6, crackle: 1.7, willow: 1.9, pop: 1.5, giggle: 0.72, pick: 1, unpick: 1, write: 0.9 };
/** The music steps back a little: [how much, for how long (ms)]. */
const DUCKS: Partial<Record<UvasSfx, readonly [number, number]>> = { bell: [0.22, 900], wake: [0.45, 2200], loose: [0.35, 2400], write: [0.3, 1300] };

// ───────────────────────────── voices ─────────────────────────────

/** How many of each may sound at once. A bell always rings (the oldest one steps back); of the rest, what is too much is not heard. */
export const MOST: Record<UvasSfx, number> = { bell: 4, munch: 2, mumble: 1, wake: 1, loose: 1, launch: 5, burst: 6, crackle: 3, willow: 2, pop: 3, giggle: 2, pick: 3, unpick: 3, write: 1 };
const SKY = new Set<UvasSfx>(['launch', 'burst', 'crackle', 'willow']);
interface Voice { what: UvasSfx; t: number; end: number; out: GainNode }

/** Everything of the party that sounds on one context. */
export class UvasVoices {
  private voices: Voice[] = [];
  constructor(private readonly ctx: BaseAudioContext, private readonly dest: AudioNode) {}
  live(t: number, what?: UvasSfx): number { this.voices = this.voices.filter(v => v.end > t); return what ? this.voices.filter(v => v.what === what).length : this.voices.length; }
  /** Starts it at `t`; returns when it is over, or null when there are enough already. */
  play(what: UvasSfx, t: number, opts: UvasOpts = {}): number | null {
    const recipe = RECIPES[what]; if (!recipe) return null;
    const { ctx } = this, at = clamp(opts.at ?? 0, -1, 1), hard = clamp(opts.hard ?? 0.6, 0, 1);
    if (this.live(t, what) >= MOST[what]) {
      if (what !== 'bell') return null;
      const old = this.voices.find(v => v.what === 'bell')!;
      old.out.gain.setTargetAtTime(0, t, 0.25); this.voices.splice(this.voices.indexOf(old), 1);
    }
    // a sky full of rockets is as loud as a few of them: only the last half second counts, the rest is already far
    const crowd = SKY.has(what) ? 1 / Math.sqrt(1 + 0.75 * this.voices.filter(v => SKY.has(v.what) && t - v.t < 0.5).length) : 1;
    const out = ctx.createGain(); out.gain.value = LEVEL[what] * crowd;
    let place: AudioNode = out;
    if (at && typeof ctx.createStereoPanner === 'function') { const p = ctx.createStereoPanner(); p.pan.value = at * 0.75; out.connect(p); place = p; }
    place.connect(this.dest);
    const end = recipe({ ctx, out, t, at, hard });
    this.voices.push({ what, t, end, out });
    audioClockTimer(ctx, end + 0.06, () => { out.disconnect(); place.disconnect(); });
    return end;
  }
}

let sky: UvasVoices | null = null, home: BaseAudioContext | null = null;
export function playUvas(what: UvasSfx, opts?: UvasOpts): void {
  try {
    if (!canPlay()) return;
    const g = getGraph(); if (!g) return;
    if (!sky || home !== g.ctx) { sky = new UvasVoices(g.ctx, g.sfx); home = g.ctx; }
    const heard = sky.play(what, g.ctx.currentTime + 0.005, opts), d = DUCKS[what];
    if (heard !== null && d) duck(d[0], d[1]);
  } catch { /* the party goes on in silence */ }
}
