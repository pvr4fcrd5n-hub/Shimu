/**
 * The sounds of Modo foto: a toy camera, friends who pose, a picture that comes out, stickers. One door for all,
 * `audio.photo(what, { at, hard })`.
 *
 * Children touch these dozens of times in a row, so they are short, quiet and never quite the same twice, and the newest
 * touch is always heard: when there are too many of a kind the oldest one steps aside (`MOST`, `ALL`).
 * The notes are G A B D E, the five that the islands' C and D major share.
 */
import { canPlay, getGraph } from './engine';
import { audioClockTimer, glide, glock, type Instrument, marimba, midiToFreq, musicBox, noiseBuffer, noiseSweep, softKick, softPluck, woodblock } from './instruments';
import { duck } from './music';
import { crackle, pearl, tok } from './sfxGifts';
import { Kit } from './sfxUvas';

export const PHOTO_SFX = [
  'open', 'close', 'focus', 'pose', 'face', 'light', 'tick', 'shutter', 'print', 'shake',
  'frame', 'filter', 'stick', 'peel', 'drag', 'drop', 'keep', 'bin',
] as const;
export type PhotoSfx = (typeof PHOTO_SFX)[number];
export interface PhotoOpts {
  /** Where: −1 left … 1 right. */
  at?: number;
  /** How strong, 0 … 1. For `tick`: how near the shot is. */
  hard?: number;
}

/** `p` moves the pitch of what has no note of its own. */
interface Cue { ctx: BaseAudioContext; out: AudioNode; t: number; p: number; hard: number }
const clamp = (v: number, lo: number, hi: number): number => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
const vary = (most: number): number => 1 - most + Math.random() * most * 2;
const n = (c: Cue, inst: Instrument, m: number, dt: number, dur: number, gain: number, pan = 0): number =>
  inst(c.ctx, c.out, { freq: midiToFreq(m), time: c.t + dt, dur, gain, pan });
const slip = (c: Cue, dt: number, from: number, to: number, dur: number, gain: number, attack = 0.01, type: OscillatorType = 'sine'): number =>
  glide(c.ctx, c.out, { freq: from * c.p, to: to * c.p, time: c.t + dt, dur, gain, attack, type });
const brush = (c: Cue, dt: number, from: number, to: number, dur: number, gain: number, attack = 0.01, q = 0.9, pan = 0): number =>
  noiseSweep(c.ctx, c.out, { freq: from * c.p, to: to * c.p, time: c.t + dt, dur, gain, attack, q, pan });
const wood = (c: Cue, dt: number, hz: number, gain: number): number => woodblock(c.ctx, c.out, { freq: hz * c.p, time: c.t + dt, dur: 0.05, gain });
/** A soft fingertip on paper or cardboard. */
const pat = (c: Cue, dt: number, hz: number, gain: number): number => Math.max(
  softKick(c.ctx, c.out, { freq: hz * 0.45 * c.p, time: c.t + dt, dur: 0.08, gain: gain * 0.1 }), slip(c, dt, hz, hz * 0.7, 0.05, gain * 0.7, 0.004, 'triangle'), brush(c, dt, 1400, 620, 0.055, gain * 1.2, 0.004, 0.8),
);
/** A tiny round note that is over as soon as it is wanted. */
const blip = (c: Cue, m: number, dt: number, long: number, gain: number, pan = 0): number => pearl({ ...c, p: 1 }, midiToFreq(m), dt, long, gain, pan);

/** One of the list, never the same as the last time. */
const lastOf = new WeakMap<readonly unknown[], number>();
function other<T>(list: readonly T[]): T {
  const before = lastOf.get(list) ?? -1; let i = Math.floor(Math.random() * (list.length - (before < 0 ? 0 : 1))); if (before >= 0 && i >= before) i++;
  lastOf.set(list, i); return list[i]!;
}

const BLIPS = [[79, 83], [81, 86], [83, 88], [76, 81]] as const;
const HOPS = [67, 69, 71, 74, 76] as const;
const FACES = [62, 64, 67, 69, 71] as const;
const DROPS = [76, 79, 81, 83, 86] as const;
const KNOCKS = [392, 440, 494] as const;
const STICKS = [79, 81, 83, 86, 88] as const;
const SHIMMERS = [[79, 83, 86, 91], [81, 86, 88, 93], [83, 86, 91, 95], [76, 81, 86, 88]] as const;
/** The count: a step higher each time, over the five notes. */
export const TICKS = [74, 76, 79, 81, 83] as const;
export const tickOf = (hard: number): number => TICKS[Math.round(clamp(hard, 0, 1) * (TICKS.length - 1))]!;

/** A little rubber face: it jumps to its note, goes past it and trembles there until it is still. */
function boing(c: Cue, m: number, gain: number): number {
  const k = new Kit(c.ctx), hz = midiToFreq(m), t = c.t, end = t + 0.3, o = k.osc('triangle', hz, t, end + 0.02), over = k.osc('sine', hz * 2, t, end + 0.02), wave = k.osc('sine', 15, t, end + 0.02), deep = k.gain(), deep2 = k.gain(2), soft = k.gain(0.22), g = k.gain();
  [o, over].forEach((x, i) => { const f = hz * (i + 1); x.frequency.setValueAtTime(f * 0.62, t); x.frequency.exponentialRampToValueAtTime(f * 1.1, t + 0.055); x.frequency.exponentialRampToValueAtTime(f, t + 0.1); });
  deep.gain.setValueAtTime(0, t); deep.gain.linearRampToValueAtTime(hz * 0.16, t + 0.08); deep.gain.linearRampToValueAtTime(0, end);
  wave.frequency.setValueAtTime(13, t); wave.frequency.linearRampToValueAtTime(21, end);
  wave.connect(deep); deep.connect(o.frequency); deep.connect(deep2); deep2.connect(over.frequency);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.linearRampToValueAtTime(gain * 0.62, t + 0.16); g.gain.linearRampToValueAtTime(0, end); o.connect(g); over.connect(soft); soft.connect(g); g.connect(c.out);
  return k.done(end + 0.02);
}

/** The little motor that pushes the photo out: "rrrrrr", climbing from G to D, with its small rubber wheels. */
function motor(c: Cue, dur: number, gain: number): number {
  const k = new Kit(c.ctx), t = c.t, end = t + dur, warm = k.band('lowpass', 1150, 0.5), beat = k.gain(0.62), depth = k.gain(0.36), turns = k.osc('triangle', 19, t, end + 0.02), g = k.gain();
  turns.frequency.setValueAtTime(17, t); turns.frequency.linearRampToValueAtTime(30, end); turns.connect(depth); depth.connect(beat.gain);
  for (const [m, amp] of [[55, 0.62], [67, 0.42], [74, 0.12]] as const) {
    const o = k.osc('triangle', midiToFreq(m), t, end + 0.02), a = k.gain(amp); o.frequency.setValueAtTime(midiToFreq(m) * 0.94, t); o.frequency.exponentialRampToValueAtTime(midiToFreq(m), t + 0.12); o.frequency.exponentialRampToValueAtTime(midiToFreq(m + 7), end);
    o.connect(a); a.connect(beat);
  }
  const rub = k.play(noiseBuffer(c.ctx), t, end + 0.02), band = k.band('bandpass', 900, 0.8), air = k.gain(0.42); band.frequency.setValueAtTime(800, t); band.frequency.linearRampToValueAtTime(1500, end); rub.connect(band); band.connect(air); air.connect(beat);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.07); g.gain.linearRampToValueAtTime(gain * 0.8, end - 0.08); g.gain.linearRampToValueAtTime(0, end);
  beat.connect(warm); warm.connect(g); g.connect(c.out);
  return k.done(end + 0.02);
}

const RECIPES: Record<PhotoSfx, (c: Cue) => number> = {
  /** The lens comes out in three small steps, clicks into place, and two warm notes: here we go. */
  open: c => Math.max(
    brush(c, 0, 480, 1500, 0.19, 0.24, 0.09), ...[0.02, 0.075, 0.125].map((dt, i) => wood(c, dt, 440 + i * 70, 0.05 + i * 0.012)), tok(c, 0.18, 440, 0.2),
    n(c, musicBox, 69, 0.21, 0.3, 0.2, -0.12), n(c, softPluck, 57, 0.21, 0.2, 0.07), n(c, musicBox, 74, 0.33, 0.4, 0.21, 0.12), n(c, glock, 86, 0.33, 0.3, 0.035, 0.12),
  ),
  /** … and goes home: the same, backwards and shorter. */
  close: c => Math.max(n(c, marimba, 74, 0, 0.1, 0.23, 0.12), n(c, marimba, 69, 0.075, 0.1, 0.25, -0.12), brush(c, 0.05, 1400, 480, 0.15, 0.22, 0.03), wood(c, 0.09, 520, 0.05), wood(c, 0.135, 440, 0.045), tok(c, 0.18, 370, 0.2)),
  /** Blip-blip: I see you. */
  focus: c => { const [a, b] = other(BLIPS); return Math.max(blip(c, a, 0, 0.09, 0.2), blip(c, b, 0.075, 0.13, 0.2)); },
  /** Cloth that turns, and a hop that lands on its note. */
  pose: c => {
    const m = other(HOPS), hz = midiToFreq(m), side = Math.random() < 0.5 ? -0.2 : 0.2;
    return Math.max(brush(c, 0, 480, 1650, 0.17, 0.3, 0.07, 0.9, side), brush(c, 0.12, 1300, 560, 0.09, 0.1, 0.02, 0.8, -side), slip({ ...c, p: 1 }, 0.045, hz * 0.56, hz, 0.1, 0.17, 0.02, 'triangle'), n(c, marimba, m, 0.145, 0.08, 0.17));
  },
  face: c => boing(c, other(FACES), 0.3),
  /** The hour turns: a few grains of light, one after the other, and warm air. */
  light: c => Math.max(brush(c, 0, 700, 2300, 0.42, 0.075, 0.2, 0.8), ...other(SHIMMERS).map((m, i) => blip(c, m, 0.02 + i * 0.062 + Math.random() * 0.012, 0.34 + i * 0.05, 0.13 - i * 0.014, i * 0.28 - 0.42))),
  /** A wooden bead. */
  tick: c => { const m = tickOf(c.hard), hz = midiToFreq(m), loud = 0.8 + c.hard * 0.2, d = { ...c, p: 1 }; return Math.max(wood(d, 0, hz, 0.24 * loud), n(d, marimba, m, 0, 0.08, 0.22 * loud), brush(d, 0, 1200, 700, 0.03, 0.1, 0.003)); },
  /** Cha-CLACK! A spring, a round wooden snap, and the flash lets its breath go. */
  shutter: c => Math.max(
    brush(c, 0, 900, 2000, 0.06, 0.34, 0.012), wood(c, 0.004, 523, 0.17), slip(c, 0, 300, 420, 0.045, 0.12, 0.006, 'triangle'),
    tok(c, 0.082, 392, 0.52), wood(c, 0.086, 784, 0.12), softKick(c.ctx, c.out, { freq: 185 * c.p, time: c.t + 0.082, dur: 0.1, gain: 0.2 }), wood(c, 0.122, 587, 0.07),
    brush(c, 0.125, 2300, 800, 0.4, 0.42, 0.035, 0.6), blip(c, 86, 0.15, 0.32, 0.06, -0.25), blip(c, 91, 0.2, 0.4, 0.045, 0.25),
  ),
  /** The photo comes out, and it is free. */
  print: c => Math.max(motor(c, 0.9, 0.42), brush(c, 0.87, 1000, 2900, 0.12, 0.5, 0.05, 0.9), crackle(c, 0.87, 0.12, 0.3, 1500, 2600, 0.4), pat(c, 1, 470, 0.14)),
  /** Waved twice, to one side and to the other. */
  shake: c => Math.max(...[0, 0.21].flatMap((dt, i) => {
    const up = i ? 1.1 : 1, side = i ? 0.35 : -0.35;
    return [brush(c, dt, 520 * up, 1500 * up, 0.17, 0.42, 0.07, 0.8, side), crackle(c, dt + 0.03, 0.14, 0.42, 1300 * up, 1900 * up, 0.35, side), slip(c, dt + 0.05, 235 * up, 165 * up, 0.09, 0.055, 0.025, 'triangle')];
  })),
  /** It slides on, and fits: tok. */
  frame: c => Math.max(brush(c, 0, 600, 1200, 0.07, 0.13, 0.04), tok(c, 0.06, other(KNOCKS), 0.55), pat(c, 0.06, 420, 0.2), wood(c, 0.125, 660, 0.05)),
  /** A drop of colour falls in: bloop, and its small ring. */
  filter: c => {
    const m = other(DROPS), hz = midiToFreq(m), d = { ...c, p: 1 };
    return Math.max(slip(d, 0, hz * 0.95, hz * 0.45, 0.05, 0.16, 0.006), slip(d, 0.045, hz * 0.42, hz, 0.085, 0.34, 0.012), slip(d, 0.14, hz * 0.8, hz * 1.5, 0.045, 0.08, 0.008), brush(c, 0.03, 700, 1300, 0.09, 0.07, 0.03, 1.4));
  },
  /** Off its sheet, and pressed on with a finger. */
  stick: c => Math.max(brush(c, 0, 1200, 2700, 0.085, 0.22, 0.045, 1.1), crackle(c, 0, 0.09, 0.5, 1500, 2600, 0.5), pat(c, 0.095, 540, 0.36), blip(c, other(STICKS), 0.1, 0.13, 0.055)),
  /** It lets go little by little, and "pip". */
  peel: c => Math.max(crackle(c, 0, 0.15, 0.6, 1300, 2700, 0.7), brush(c, 0, 900, 2500, 0.15, 0.2, 0.1, 1.1), slip(c, 0.12, 340, 660, 0.05, 0.2, 0.008)),
  drag: c => Math.max(slip(c, 0, 294, 460, 0.06, 0.24, 0.012, 'triangle'), brush(c, 0, 800, 1600, 0.06, 0.13, 0.025)),
  drop: c => pat(c, 0, 494, 0.38),
  /** Up the steps, into the Álbum, and the page turns over it. */
  keep: c => {
    let end = Math.max(brush(c, 0, 500, 1900, 0.34, 0.09, 0.22), n(c, softPluck, 55, 0, 0.3, 0.1));
    [67, 71, 74, 79, 83].forEach((m, i) => { const pan = i * 0.14 - 0.28; end = Math.max(end, n(c, marimba, m, i * 0.068, 0.12, 0.24 + i * 0.012, pan), blip(c, m + 12, i * 0.068 + 0.004, 0.3, 0.05, pan)); });
    return Math.max(end, blip(c, 91, 0.35, 0.5, 0.09, 0.2), brush(c, 0.4, 650, 2300, 0.19, 0.6, 0.12, 0.8, 0.25), crackle(c, 0.42, 0.18, 0.7, 1400, 2300, 0.5, 0.1), brush(c, 0.57, 1700, 600, 0.12, 0.5, 0.02, 0.8, -0.25), pat(c, 0.6, 440, 0.3));
  },
  /** Made into a little ball, which bounces twice in the basket. */
  bin: c => Math.max(
    ...[0, 0.12, 0.22].flatMap((dt, i) => [crackle(c, dt, 0.13, 0.85 - i * 0.12, 1500 + i * 130, 2100 + i * 130, 0.4, i % 2 ? 0.2 : -0.2), brush(c, dt, 800, 1500, 0.11, 0.12, 0.05)]),
    pat(c, 0.42, 494, 0.32), pat(c, 0.54, 587, 0.18), blip(c, 74, 0.42, 0.14, 0.06), blip(c, 79, 0.54, 0.2, 0.06),
  ),
};

/** Trims, by measurement: offline renders beside `tap` and the presents (tests have no ears). */
const LEVEL: Record<PhotoSfx, number> = {
  open: 0.85, close: 0.95, focus: 1.6, pose: 0.95, face: 0.64, light: 1.6, tick: 1.65, shutter: 1.35, print: 0.8, shake: 2.2,
  frame: 1, filter: 1, stick: 1.8, peel: 1.2, drag: 2.5, drop: 2.7, keep: 0.9, bin: 1.6,
};
/** The music steps back a little: [how much, for how long (ms)]. */
const DUCKS: Partial<Record<PhotoSfx, readonly [number, number]>> = { shutter: [0.3, 600], keep: [0.25, 900] };

// ───────────────────────────── voices ─────────────────────────────

/** How many of each may sound at once, and how many in all. */
export const MOST: Record<PhotoSfx, number> = {
  open: 1, close: 1, focus: 2, pose: 2, face: 2, light: 2, tick: 2, shutter: 1, print: 1, shake: 1,
  frame: 2, filter: 2, stick: 3, peel: 2, drag: 2, drop: 2, keep: 1, bin: 2,
};
export const ALL = 7;
/** Two of a kind closer than this (s) are one touch. */
const SAME = 0.03;
interface Voice { what: PhotoSfx; t: number; end: number; out: GainNode }

/** Everything of the photo that sounds on one context. */
export class PhotoVoices {
  private voices: Voice[] = [];
  constructor(private readonly ctx: BaseAudioContext, private readonly dest: AudioNode) {}
  live(t: number, what?: PhotoSfx): number { this.voices = this.voices.filter(v => v.end > t); return what ? this.voices.filter(v => v.what === what).length : this.voices.length; }
  private hush(v: Voice, t: number): void { v.out.gain.setTargetAtTime(0, t, 0.018); this.voices.splice(this.voices.indexOf(v), 1); }
  /** Starts it at `t`; returns when it is over, or null when it is the same touch again. */
  play(what: PhotoSfx, t: number, opts: PhotoOpts = {}): number | null {
    const recipe = RECIPES[what]; if (!recipe) return null;
    const { ctx } = this, at = clamp(opts.at ?? 0, -1, 1), hard = clamp(opts.hard ?? 0.6, 0, 1), own = this.live(t) ? this.voices.filter(v => v.what === what) : [];
    if (own.some(v => t - v.t < SAME)) return null;
    if (own.length >= MOST[what]) this.hush(own[0]!, t); else if (this.voices.length >= ALL) this.hush(this.voices[0]!, t);
    // the same thing again and again gets a little softer, so thirty stickers are no louder than three
    const crowd = 1 / Math.sqrt(1 + 0.35 * own.length), out = ctx.createGain(); out.gain.value = LEVEL[what] * crowd * (what === 'tick' ? 1 : 0.76 + hard * 0.4);
    let place: AudioNode = out;
    if (at && typeof ctx.createStereoPanner === 'function') { const p = ctx.createStereoPanner(); p.pan.value = at * 0.7; out.connect(p); place = p; }
    place.connect(this.dest);
    const end = recipe({ ctx, out, t, p: vary(0.045), hard });
    this.voices.push({ what, t, end, out });
    audioClockTimer(ctx, end + 0.06, () => { out.disconnect(); place.disconnect(); });
    return end;
  }
}

let camera: PhotoVoices | null = null, home: BaseAudioContext | null = null;
export function playPhoto(what: PhotoSfx, opts?: PhotoOpts): void {
  try {
    if (!canPlay()) return;
    const g = getGraph(); if (!g) return;
    if (!camera || home !== g.ctx) { camera = new PhotoVoices(g.ctx, g.sfx); home = g.ctx; }
    const heard = camera.play(what, g.ctx.currentTime + 0.005, opts), d = DUCKS[what];
    if (heard !== null && d) duck(d[0], d[1]);
  } catch { /* the picture is taken in silence */ }
}
