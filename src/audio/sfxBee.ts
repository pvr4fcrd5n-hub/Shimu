/**
 * The sounds of "La abejita que deletrea": Abecé flying from flower to flower, the letters that land in the honeycomb, the
 * jar of honey and the contest. One door for all, `audio.bee(what, { at, step, of })`.
 *
 * All of it is in G major, like its music. The letters of a word are a small melody: they climb G A B D E by step and always
 * land on the same high G, however long the word is, because they are counted back from its last letter (`of` = how many
 * letters the word has). `word` plays that same melody again, quick and with bells.
 * A voice says words all the time, so everything here is short and round, and the newest touch is always the one that is heard.
 */
import { canPlay, getGraph } from './engine';
import { audioClockTimer, brushes, glide, type Instrument, marimba, midiToFreq, noiseBuffer, noiseSweep, reed, softKick, softPluck, woodblock } from './instruments';
import { duck } from './music';
import { crackle, pearl, tok } from './sfxGifts';
import { Kit } from './sfxUvas';

export const BEE_SOUNDS = ['fly', 'pluck', 'place', 'no', 'hint', 'up', 'word', 'loop', 'drip', 'lid', 'shelf', 'curtain'] as const;
export type BeeSound = (typeof BEE_SOUNDS)[number];
export interface BeeOpts {
  /** Where: −1 left … 1 right. */
  at?: number;
  /** `place`: which letter of the word (0, 1, 2 …). `drip`: how full the jar is (0 … 4). */
  step?: number;
  /** `place` and `word`: how many letters the word has. The last one (step = of − 1) arrives home. Without it `place` only climbs. */
  of?: number;
}

/** `p` moves the pitch of what has no note of its own. */
interface Cue { ctx: BaseAudioContext; out: AudioNode; t: number; p: number; step: number; of: number }
const clamp = (v: number, lo: number, hi: number): number => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
const vary = (most: number): number => 1 - most + Math.random() * most * 2;
const n = (c: Cue, inst: Instrument, m: number, dt: number, dur: number, gain: number, pan = 0): number =>
  inst(c.ctx, c.out, { freq: midiToFreq(m), time: c.t + dt, dur, gain, pan });
const slip = (c: Cue, dt: number, from: number, to: number, dur: number, gain: number, attack = 0.01, type: OscillatorType = 'sine', pan = 0): number =>
  glide(c.ctx, c.out, { freq: from * c.p, to: to * c.p, time: c.t + dt, dur, gain, attack, type, pan });
const air = (c: Cue, dt: number, from: number, to: number, dur: number, gain: number, attack = 0.01, q = 0.9, pan = 0): number =>
  noiseSweep(c.ctx, c.out, { freq: from * c.p, to: to * c.p, time: c.t + dt, dur, gain, attack, q, pan });
/** A small bell that is soon over. */
const ting = (c: Cue, m: number, dt: number, long: number, gain: number, pan = 0): number => pearl({ ...c, p: 1 }, midiToFreq(m), dt, long, gain, pan);

// ───────────────────────────── the notes ─────────────────────────────

/** Home (the high G) and the way down from it; and the way up when nobody says how long the word is. */
const DOWN = [79, 76, 74, 71, 69, 67, 64, 62, 59] as const, UP = [67, 69, 71, 74, 76, 79, 81, 83, 86] as const;
/** The note of a letter. */
export function noteOf(step: number, of = 0): number {
  const i = Math.floor(clamp(step, 0, 99));
  return of > 0 ? DOWN[clamp(Math.floor(of) - 1 - i, 0, DOWN.length - 1)]! : UP[Math.min(i, UP.length - 1)]!;
}

// ───────────────────────────── the bee ─────────────────────────────

/** `[when, note (Hz), how loud]` */
type Turn = readonly [number, number, number];
/**
 * Abecé's voice: a kazoo made of wool. Low (it stays under D4), its edge taken off, its wings a soft flutter and not a rattle;
 * two of it a hair apart make it plump. `path` is the way it flies, `side` how it crosses from left to right.
 */
function buzz(c: Cue, path: readonly Turn[], gain: number, side: readonly number[] = []): number {
  const k = new Kit(c.ctx), dur = path[path.length - 1]![0], end = c.t + dur, stop = end + 0.02;
  const wings = k.gain(0.76), nose = k.band('bandpass', 620, 0.9), chest = k.band('lowpass', 760, 0.5), soft = k.band('lowpass', 1700, 0.4), noseG = k.gain(1.7), chestG = k.gain(0.5), env = k.gain(), out = k.gain(gain);
  const flap = k.osc('sine', 27 * c.p, c.t, stop), depth = k.gain(0.24); flap.connect(depth); depth.connect(wings.gain);
  for (const [type, off, loud] of [['sawtooth', 1, 0.42], ['sawtooth', 1.009, 0.3], ['triangle', 0.998, 0.6]] as const) {
    const o = k.osc(type, path[0]![1] * off, c.t, stop), g = k.gain(loud); o.connect(g); g.connect(wings);
    path.forEach(([dt, hz], i) => { if (i) o.frequency.exponentialRampToValueAtTime(hz * c.p * off, c.t + dt); else o.frequency.setValueAtTime(hz * c.p * off, c.t); });
  }
  const wool = k.play(noiseBuffer(c.ctx), c.t, stop), woolB = k.band('bandpass', 480, 0.7), woolG = k.gain(0.16); wool.connect(woolB); woolB.connect(woolG); woolG.connect(wings);
  // when it climbs it opens its mouth a little
  path.forEach(([dt, hz], i) => { const f = 430 + hz * 1.3; if (i) nose.frequency.linearRampToValueAtTime(f, c.t + dt); else nose.frequency.setValueAtTime(f, c.t); });
  wings.connect(nose); wings.connect(chest); nose.connect(noseG); noseG.connect(env); chest.connect(chestG); chestG.connect(env); env.connect(soft); soft.connect(out);
  env.gain.setValueAtTime(0, c.t); env.gain.linearRampToValueAtTime(path[0]![2], c.t + 0.04);
  path.forEach(([dt, , loud], i) => { if (i) env.gain.linearRampToValueAtTime(i === path.length - 1 ? 0 : loud, c.t + dt); });
  if (side.length && typeof c.ctx.createStereoPanner === 'function') {
    const p = k.keep(c.ctx.createStereoPanner()); p.pan.setValueAtTime(side[0]!, c.t); side.forEach((v, i) => { if (i) p.pan.linearRampToValueAtTime(v, c.t + (dur * i) / (side.length - 1)); });
    out.connect(p); p.connect(c.out);
  } else out.connect(c.out);
  return k.done(stop);
}

/** A spring of paper: a note that wobbles and settles. */
function spring(c: Cue, dt: number, hz: number, dur: number, gain: number): number {
  const k = new Kit(c.ctx), t = c.t + dt, end = t + dur, o = k.osc('triangle', hz, t, end + 0.01), sway = k.osc('sine', 21, t, end + 0.01), depth = k.gain(), soft = k.band('lowpass', 2200, 0.4), g = k.gain();
  o.frequency.setValueAtTime(hz * 0.55, t); o.frequency.exponentialRampToValueAtTime(hz, t + 0.07);
  depth.gain.setValueAtTime(hz * 0.28, t); depth.gain.exponentialRampToValueAtTime(hz * 0.012, end); sway.frequency.setValueAtTime(15, t); sway.frequency.linearRampToValueAtTime(24, end); sway.connect(depth); depth.connect(o.frequency);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.012); g.gain.exponentialRampToValueAtTime(gain * 0.01, end); g.gain.linearRampToValueAtTime(0, end + 0.008);
  o.connect(soft); soft.connect(g); g.connect(c.out);
  return k.done(end + 0.01);
}

/** Two jars that touch: glass is not a bell, its voices do not agree. */
function glass(c: Cue, dt: number, hz: number, gain: number, pan = 0, long = 0.3): number {
  let end = c.t;
  for (const [ratio, amp, fall] of [[1, 1, 1], [1.53, 0.36, 0.6], [2.32, 0.3, 0.45], [3.4, 0.12, 0.22]] as const) if (hz * ratio < 5200) end = Math.max(end, ting(c, 69 + 12 * Math.log2((hz * c.p * ratio) / 440), dt, long * fall, gain * amp, pan));
  return end;
}

/** One golden drop: slow and thick on its way down, round when it closes over itself. */
function glop(c: Cue, dt: number, hz: number, gain: number, pan = 0): number {
  const slow = vary(0.14);
  return Math.max(
    slip(c, dt, hz * 1.25, hz * 0.62, 0.17 * slow, gain * 0.55, 0.05, 'sine', pan), slip(c, dt + 0.15 * slow, hz * 0.7, hz * 1.5, 0.13 * slow, gain, 0.022, 'sine', pan),
    slip(c, dt + 0.15 * slow, hz * 1.4, hz * 3, 0.13 * slow, gain * 0.42, 0.02, 'sine', pan), air(c, dt + 0.12 * slow, 420, 240, 0.13, gain * 0.3, 0.04, 0.8, pan),
  );
}

// ───────────────────────────── the sounds ─────────────────────────────

const G3 = 196, B3 = 247, D4 = 294;
let turn = 0;

const RECIPES: Record<BeeSound, (c: Cue) => number> = {
  /** Up, over and down on the flower; every other time by another way. */
  fly: c => buzz(c, turn++ % 2 ? [[0, G3 * 0.8, 0.6], [0.16, D4, 1], [0.34, B3 * 1.04, 0.8], [0.54, B3 * 0.94, 0]] : [[0, G3 * 0.78, 0.6], [0.13, B3, 0.9], [0.27, D4 * 1.04, 1], [0.4, B3, 0.7], [0.56, G3 * 1.08, 0]], 0.5),
  /** It lets go with a pop, and a drop of nectar jumps after it. */
  pluck: c => Math.max(slip(c, 0, 330, 880, 0.06, 0.42, 0.005), air(c, 0, 1900, 1200, 0.035, 0.2, 0.003, 1.1), n(c, softPluck, 74, 0.008, 0.08, 0.14), ting(c, [86, 83, 88][turn++ % 3]!, 0.045, 0.32, 0.16), slip(c, 0.095, 620, 1050, 0.05, 0.13, 0.01)),
  /**
   * Wax: a dull knock, a round note in it, and honey that closes around. The low ones carry
   * their octave, for small speakers. The last one is home: it rings, with a third and a fifth below.
   */
  place: c => {
    const m = noteOf(c.step, c.of), home = c.of > 0 && c.step >= c.of - 1, hz = midiToFreq(m);
    let end = Math.max(tok(c, 0, 210 + c.step * 9, 0.4), n(c, marimba, m, 0.004, 0.2, home ? 0.55 : m < 69 ? 0.3 : 0.4), n(c, marimba, m < 69 ? m + 12 : m - 12, 0.004, 0.2, home ? 0.3 : 0.2), ting(c, m < 69 ? m + 12 : m, 0.006, home ? 0.75 : 0.3, home ? 0.26 : m < 69 ? 0.24 : 0.1), glide(c.ctx, c.out, { freq: hz * 0.5, to: hz * 0.56, time: c.t + 0.05, dur: 0.11, gain: 0.08, attack: 0.03 }));
    if (home) end = Math.max(end, ting(c, 71, 0.03, 0.7, 0.13, -0.25), ting(c, 74, 0.05, 0.7, 0.13, 0.25), ting(c, 91, 0.075, 0.6, 0.08, 0.2));
    return end;
  },
  /** The flower shakes its head: to one side, to the other, and a shy little one. Petals brush, the stem knocks. */
  no: c => {
    let end = c.t;
    ([[0, 392, -0.35, 1], [0.13, 330, 0.35, 0.9], [0.27, 349, -0.12, 0.55]] as const).forEach(([dt, hz, pan, loud]) => {
      end = Math.max(end, woodblock(c.ctx, c.out, { freq: hz * c.p, time: c.t + dt, dur: 0.1, gain: 0.34 * loud, pan }), slip(c, dt + 0.004, hz * 0.8, hz * 0.62, 0.1, 0.2 * loud, 0.012, 'triangle', pan), air(c, dt, 1500, 2300, 0.12, 0.3 * loud, 0.05, 0.8, pan));
    });
    return end;
  },
  /** "¿Aquí…?": two notes that go up and stay in the air (D, never home). */
  hint: c => Math.max(n(c, reed, 69, 0, 0.17, 0.2), n(c, reed, 74, 0.21, 0.34, 0.22), ting(c, 81, 0.01, 0.35, 0.06, -0.2), ting(c, 86, 0.22, 0.6, 0.08, 0.2), air(c, 0.1, 900, 2200, 0.45, 0.07, 0.25, 0.8)),
  /** Paper that unfolds, and the spring under it. */
  up: c => Math.max(crackle(c, 0, 0.13, 0.55, 1300, 2300, 0.4), air(c, 0, 500, 1900, 0.15, 0.32, 0.09), tok(c, 0.09, 260, 0.22), spring(c, 0.09, [392, 440, 494][turn++ % 3]! * c.p, 0.42, 0.26)),
  /** The word's own melody, quick, with a bell on every letter, and the whole hive on the last. Over in 1.35 s. */
  word: c => {
    const many = Math.round(clamp(c.of || 4, 2, 9)), gap = Math.min(0.115, 0.56 / (many - 1)), last = gap * (many - 1); let end = c.t;
    for (let i = 0; i < many; i++) { const m = noteOf(i, many), at = i * gap, pan = (i / (many - 1) - 0.5) * 0.9; end = Math.max(end, n(c, marimba, m, at, 0.1, 0.26, pan), ting(c, m + 12, at + 0.004, 0.3, 0.12, pan)); }
    [67, 71, 74, 79].forEach((m, i) => { end = Math.max(end, n(c, softPluck, m, last + 0.09 + i * 0.022, 0.05, 0.11, i * 0.2 - 0.3), ting(c, m + 12, last + 0.1 + i * 0.045, 0.5, 0.1, 0.4 - i * 0.25)); });
    return Math.max(end, slip(c, last + 0.09, 98 / c.p, 98 / c.p, 0.22, 0.16, 0.012));
  },
  /** Round and round once: it climbs, hangs upside down, comes down and is pleased with itself. */
  loop: c => Math.max(buzz(c, [[0, G3 * 0.85, 0.6], [0.22, B3, 0.9], [0.42, 370, 1], [0.6, D4, 0.8], [0.78, G3 * 0.9, 0.75], [0.9, B3, 0.9], [1.04, D4, 0]], 0.46, [0, 0.55, 0.1, -0.55, 0, 0.1]), ting(c, 86, 0.42, 0.4, 0.07, 0.2), ting(c, 91, 0.94, 0.45, 0.08)),
  /** The fuller the jar the higher it lands; now and then a small one hurries after it. */
  drip: c => {
    const hz = midiToFreq([55, 57, 59, 62, 64][Math.round(clamp(c.step, 0, 4))]!), more = Math.random();
    let end = Math.max(glop(c, 0, hz, 0.42), n(c, marimba, [67, 69, 71, 74, 76][Math.round(clamp(c.step, 0, 4))]!, 0.19, 0.2, 0.2));
    if (more > 0.4) end = Math.max(end, glop(c, 0.24 + more * 0.1, hz * 1.5, 0.17, more > 0.7 ? 0.25 : -0.25));
    return end;
  },
  /** The lid touches the rim, turns twice, and the cork says "pop". */
  lid: c => {
    let end = Math.max(glass(c, 0, 1180, 0.15, -0.1), tok(c, 0.005, 300, 0.25));
    [0.13, 0.29].forEach((dt, i) => { end = Math.max(end, air(c, dt, 900 + i * 200, 1500 + i * 250, 0.12, 0.3, 0.05, 2.4, i ? 0.15 : -0.15), glass(c, dt + 0.11, 1320 + i * 90, 0.045, i ? 0.2 : -0.2, 0.12)); });
    return Math.max(end, slip(c, 0.47, 240, 620, 0.065, 0.3, 0.007), tok(c, 0.478, 230, 0.2), n(c, marimba, 79, 0.485, 0.15, 0.14), ting(c, 91, 0.5, 0.4, 0.05));
  },
  /** Set down on wood, and it says hello to its neighbour. */
  shelf: c => Math.max(tok(c, 0, 190, 0.42), glass(c, 0.045, 1175, 0.17, -0.2, 0.42), glass(c, 0.13, 1397, 0.1, 0.25, 0.5), glass(c, 0.2, 1175, 0.045, -0.1, 0.3)),
  /** Soft mallets that come nearer, the cloth that opens, and a pinch of gold. */
  curtain: c => {
    let end = c.t, dt = 0;
    for (let i = 0; i < 17; i++) { const near = i / 16; end = Math.max(end, n(c, marimba, i % 2 ? 50 : 55, dt, 0.1, 0.05 + 0.15 * near, i % 2 ? 0.25 : -0.25), n(c, marimba, i % 2 ? 62 : 67, dt, 0.1, 0.04 + 0.17 * near, i % 2 ? 0.25 : -0.25), brushes(c.ctx, c.out, { freq: 0, time: c.t + dt, dur: 0.06, gain: 0.04 + 0.12 * near })); dt += 0.092 - 0.04 * near; }
    end = Math.max(end, softKick(c.ctx, c.out, { freq: 98, time: c.t + dt, dur: 0.2, gain: 0.42 }), air(c, dt - 0.25, 420, 1700, 0.75, 0.4, 0.33, 0.8));
    [55, 67, 71, 74, 79].forEach((m, i) => { end = Math.max(end, n(c, softPluck, m, dt + i * 0.018, 0.4, 0.13, i * 0.18 - 0.36)); });
    [79, 83, 86, 91, 95].forEach((m, i) => { end = Math.max(end, ting(c, m, dt + 0.06 + i * 0.07, 0.75, 0.13 - i * 0.012, (i % 2 ? 1 : -1) * 0.12 * i)); });
    return end;
  },
};

/** Trims, by measurement: offline renders beside the photo, the grapes and the drinks (tests have no ears). */
const LEVEL: Record<BeeSound, number> = { fly: 0.78, pluck: 1.5, place: 0.8, no: 1.5, hint: 0.6, up: 1, word: 0.95, loop: 0.76, drip: 0.58, lid: 1.2, shelf: 1.7, curtain: 0.75 };
/** The music steps back a little: [how much, for how long (ms)]. */
const DUCKS: Partial<Record<BeeSound, readonly [number, number]>> = { word: [0.3, 1200], curtain: [0.4, 1700] };

// ───────────────────────────── voices ─────────────────────────────

/** How many of each may sound at once, and how many in all. */
export const MOST: Record<BeeSound, number> = { fly: 1, pluck: 2, place: 3, no: 2, hint: 1, up: 1, word: 1, loop: 1, drip: 3, lid: 1, shelf: 2, curtain: 1 };
export const ALL = 6;
/** Two of a kind closer than this (s) are one touch. */
const SAME = 0.03;
interface Voice { what: BeeSound; t: number; end: number; out: GainNode }

/** Everything of the bee that sounds on one context. */
export class BeeVoices {
  private voices: Voice[] = [];
  constructor(private readonly ctx: BaseAudioContext, private readonly dest: AudioNode) {}
  live(t: number, what?: BeeSound): number { this.voices = this.voices.filter(v => v.end > t); return what ? this.voices.filter(v => v.what === what).length : this.voices.length; }
  private hush(v: Voice, t: number): void { v.out.gain.setTargetAtTime(0, t, 0.018); this.voices.splice(this.voices.indexOf(v), 1); }
  /** Starts it at `t`; returns when it is over, or null when it is the same touch again. */
  play(what: BeeSound, t: number, opts: BeeOpts = {}): number | null {
    const recipe = RECIPES[what]; if (!recipe) return null;
    this.live(t);
    const { ctx } = this, at = clamp(opts.at ?? 0, -1, 1), own = this.voices.filter(v => v.what === what);
    if (own.some(v => t - v.t < SAME)) return null;
    if (own.length >= MOST[what]) this.hush(own[0]!, t); else if (this.voices.length >= ALL) this.hush(this.voices[0]!, t);
    const out = ctx.createGain(); out.gain.value = LEVEL[what] / Math.sqrt(1 + 0.35 * own.length);
    let place: AudioNode = out;
    if (at && typeof ctx.createStereoPanner === 'function') { const p = ctx.createStereoPanner(); p.pan.value = at * 0.7; out.connect(p); place = p; }
    place.connect(this.dest);
    const end = recipe({ ctx, out, t, p: vary(0.04), step: clamp(opts.step ?? 0, 0, 99), of: clamp(opts.of ?? 0, 0, 99) });
    this.voices.push({ what, t, end, out });
    audioClockTimer(ctx, end + 0.06, () => { out.disconnect(); place.disconnect(); });
    return end;
  }
}

let hive: BeeVoices | null = null, home: BaseAudioContext | null = null;
export function playBee(what: BeeSound, opts?: BeeOpts): void {
  try {
    if (!canPlay()) return;
    const g = getGraph(); if (!g) return;
    if (!hive || home !== g.ctx) { hive = new BeeVoices(g.ctx, g.sfx); home = g.ctx; }
    const heard = hive.play(what, g.ctx.currentTime + 0.005, opts), d = DUCKS[what];
    if (heard !== null && d) duck(d[0], d[1]);
  } catch { /* the bee spells in silence */ }
}
