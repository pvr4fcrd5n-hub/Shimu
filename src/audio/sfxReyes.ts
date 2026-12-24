/**
 * The sounds of the Rosca de Reyes: dough, sugar, porcelain, wood and friends. One door for all, `playReyes(what, at, hard)`: what
 * the world says in `reyesSound` (the words of `RoscaSound` in src/engine/api.ts).
 *
 * All of it is in A major, like the tune of that table, and lives in the warm middle: whatever is dry or bright (a crust, a
 * plate, a bell) is short and round. Several of them come many times in a row (sixteen toppings, eight guests walking, eight
 * bites): no two are quite alike, and each kind has few voices (`REYES_MOST`).
 */
import { canPlay, getGraph } from './engine';
import { audioClockTimer, glide, glock, type Instrument, marimba, midiToFreq, musicBox, noiseSweep, pad, shaker, softBass, softKick, woodblock } from './instruments';
import { duck } from './music';
import { Kit } from './sfxUvas';

export const REYES_SFX = ['land', 'off', 'doll', 'spin', 'oven', 'ding', 'knife', 'crack', 'no', 'step', 'plate', 'bite', 'found', 'cheer'] as const;
export type ReyesSfx = (typeof REYES_SFX)[number];

interface Cue { ctx: BaseAudioContext; out: AudioNode; t: number; hard: number }
const clamp = (v: number, lo: number, hi: number): number => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);
const vary = (most: number): number => 1 - most + Math.random() * most * 2;
const n = (c: Cue, inst: Instrument, m: number, dt: number, dur: number, gain: number, pan = 0): number =>
  inst(c.ctx, c.out, { freq: m > 0 ? midiToFreq(m) : 0, time: c.t + dt, dur, gain, pan });
const slip = (c: Cue, dt: number, from: number, to: number, dur: number, gain: number, attack = 0.01, type: OscillatorType = 'sine', pan = 0): number =>
  glide(c.ctx, c.out, { freq: from, to, time: c.t + dt, dur, gain, attack, type, pan });
const brush = (c: Cue, dt: number, from: number, to: number, dur: number, gain: number, attack = 0.01, q = 0.9, pan = 0): number =>
  noiseSweep(c.ctx, c.out, { freq: from, to, time: c.t + dt, dur, gain, attack, q, pan });
const thump = (c: Cue, dt: number, hz: number, gain: number): number => softKick(c.ctx, c.out, { freq: hz, time: c.t + dt, dur: 0.1, gain });
const wood = (c: Cue, dt: number, hz: number, gain: number, pan = 0): number => woodblock(c.ctx, c.out, { freq: hz, time: c.t + dt, dur: 0.05, gain, pan });

/** Something that rings: `[Hz, how loud, how long]` for each of its voices. Porcelain, glass, a small bell. */
function ring(c: Cue, dt: number, voices: readonly (readonly [number, number, number])[], attack = 0.003): number {
  const k = new Kit(c.ctx), t = c.t + dt; let end = t;
  for (const [hz, amp, fall] of voices) {
    const g = k.gain(), stop = t + attack + fall;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + attack); g.gain.exponentialRampToValueAtTime(amp * 0.001, stop); g.gain.linearRampToValueAtTime(0, stop + 0.01);
    k.osc('sine', hz, t, stop + 0.01).connect(g); g.connect(c.out); end = Math.max(end, stop + 0.01);
  }
  return k.done(end);
}
const china = (c: Cue, dt: number, p: number, gain: number, long: number): number =>
  ring(c, dt, [[1244 * p, gain, long], [2093 * p, gain * 0.55, long * 0.6], [3480 * p, gain * 0.2, long * 0.3]]);

/** One friend who says "¡eeeh!": a throat (two reeds that shake a little) and the three doors of the vowel, opening. */
function eh(c: Cue, dt: number, hz: number, dur: number, gain: number, mouth: number, pan: number): number {
  const k = new Kit(c.ctx), t = c.t + dt, end = t + dur + 0.03, throat = k.gain(1), env = k.gain(), out = k.gain(gain), soft = k.band('lowpass', 3300, 0.4);
  const shake = k.osc('sine', 4.6 + Math.random() * 1.6, t, end), deep = k.gain(hz * 0.012); shake.connect(deep);
  for (const [type, off, amp] of [['sawtooth', 1, 0.55], ['triangle', 1.006, 0.5]] as const) {
    const o = k.osc(type, hz * off, t, end), g = k.gain(amp); deep.connect(o.frequency);
    // up into the joy of it, held, and falling at the end as a breath does
    o.frequency.setValueAtTime(hz * off * 0.8, t); o.frequency.exponentialRampToValueAtTime(hz * off * 1.04, t + dur * 0.24); o.frequency.exponentialRampToValueAtTime(hz * off, t + dur * 0.6); o.frequency.exponentialRampToValueAtTime(hz * off * 0.84, t + dur);
    o.connect(g); g.connect(throat);
  }
  for (const [from, to, q, amp] of [[380, 520, 3.4, 1], [1500, 1900, 5, 1.3], [2500, 2650, 6, 0.7]] as const) {
    const f = k.band('bandpass', from * mouth, q), g = k.gain(amp);
    f.frequency.setValueAtTime(from * mouth, t); f.frequency.linearRampToValueAtTime(to * mouth, t + dur * 0.22);
    throat.connect(f); f.connect(g); g.connect(env);
  }
  env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(1, t + 0.09); env.gain.linearRampToValueAtTime(0.85, t + dur * 0.55); env.gain.linearRampToValueAtTime(0, t + dur);
  env.connect(soft); soft.connect(out);
  if (typeof c.ctx.createStereoPanner === 'function') { const p = k.keep(c.ctx.createStereoPanner()); p.pan.value = pan; out.connect(p); p.connect(c.out); } else out.connect(c.out);
  return k.done(end);
}

/** The sixteen places, from the first cherry to the last: five notes that never clash, three times higher and home. */
export const LAND_NOTES = [57, 59, 61, 64, 66, 69, 71, 73, 76, 78, 81, 83, 85, 88, 90, 93] as const;
export const landOf = (hard: number): number => Math.round(clamp(hard, 0, 1) * (LAND_NOTES.length - 1));
let foot = false, turn = 0;

const RECIPES: Record<ReyesSfx, (c: Cue) => number> = {
  /** A cherry on soft dough: "puf", and its note. */
  land: c => {
    const i = landOf(c.hard), m = LAND_NOTES[i]!, p = vary(0.06);
    // a low note speaks through its octave: a small speaker has no others
    const low = clamp((76 - m) / 19, 0, 1);
    let end = Math.max(thump(c, 0, 185 * p, 0.3), brush(c, 0, 900 * p, 340, 0.09, 0.42, 0.006, 0.8), n(c, marimba, m, 0.012, 0.16, 0.27 + low * 0.13), low ? n(c, marimba, m + 12, 0.012, 0.12, low * 0.16) : 0);
    if (i === LAND_NOTES.length - 1) end = Math.max(end, n(c, glock, 85, 0.11, 0.6, 0.08, -0.25), n(c, glock, 88, 0.19, 0.7, 0.08, 0.25)); // the ring is full
    return end;
  },
  off: c => { const p = vary(0.08); return Math.max(slip(c, 0, 400 * p, 860 * p, 0.06, 0.3, 0.006), brush(c, 0, 900, 500, 0.05, 0.12, 0.005), slip(c, 0.07, 620 * p, 500 * p, 0.04, 0.08, 0.008)); },
  /** Tic: porcelain feet. And two notes of somebody who is going to hide. Each of the three laughs a little higher. */
  doll: c => {
    const up = [1, 1.122, 1.335][Math.min(2, Math.floor(c.hard * 3 - 0.01))] ?? 1, p = up * vary(0.02);
    let end = Math.max(china(c, 0, 0.9 * p, 0.2, 0.2), brush(c, 0.02, 600, 320, 0.07, 0.16, 0.006));
    [[0.12, 587, 698], [0.225, 740, 932]].forEach(([dt, from, to], i) => { end = Math.max(end, slip(c, dt!, from! * p, to! * p, 0.085, 0.2 - i * 0.03, 0.014, 'triangle'), slip(c, dt!, from! * 2 * p, to! * 2 * p, 0.07, 0.035, 0.014)); });
    return end;
  },
  /** The tray goes round: each turn slower and lower than the one before, and it stops on its wood. */
  spin: c => {
    let end = c.t, at = 0;
    [0.2, 0.23, 0.28, 0.35, 0.46].forEach((long, i) => {
      end = Math.max(end, brush(c, at, (520 - i * 60) * vary(0.03), 1500 - i * 210, long * 0.62, 0.5 - i * 0.06, long * 0.3, 0.9, -0.35), brush(c, at + long * 0.45, 1500 - i * 210, 420 - i * 45, long * 0.7, 0.44 - i * 0.05, long * 0.2, 0.9, 0.35));
      at += long;
    });
    return Math.max(end, wood(c, at + 0.06, 330, 0.16), thump(c, at + 0.06, 120, 0.2));
  },
  /** The glass dome comes down on its plate, and inside it gets warm. */
  oven: c => {
    const k = new Kit(c.ctx), t = c.t + 0.12, top = t + 1.75, end = t + 2.35, warm = k.band('lowpass', 420, 0.5), env = k.gain();
    warm.frequency.setValueAtTime(320, t); warm.frequency.linearRampToValueAtTime(900, top); warm.connect(env); env.connect(c.out);
    env.gain.setValueAtTime(0, t); env.gain.linearRampToValueAtTime(0.35, t + 0.7); env.gain.linearRampToValueAtTime(1, top); env.gain.linearRampToValueAtTime(0, end);
    for (const [m, amp, off] of [[45, 0.2, 1], [52, 0.13, 1.002], [57, 0.12, 0.998], [61, 0.075, 1.003], [64, 0.06, 0.997]] as const) { const g = k.gain(amp); k.osc('triangle', midiToFreq(m) * off, t, end + 0.01).connect(g); g.connect(warm); }
    return Math.max(k.done(end + 0.01), thump(c, 0, 150, 0.26), ring(c, 0.004, [[1318, 0.2, 0.75], [1985, 0.12, 0.5], [3120, 0.05, 0.22]]), ring(c, 0.1, [[1318, 0.06, 0.4], [1985, 0.035, 0.3]]), brush(c, 0.3, 260, 700, 1.9, 0.12, 1.3, 0.7));
  },
  /** ¡Ding! The little bell on the kitchen counter, and its own echo. */
  ding: c => Math.max(ring(c, 0, [[1760, 0.36, 1.7], [1763.5, 0.12, 1.5], [880, 0.12, 0.9], [3520, 0.09, 0.6], [4860, 0.04, 0.2]], 0.0025), ring(c, 0.17, [[1760, 0.09, 1.1]]), wood(c, 0, 620, 0.06)),
  /** Down through the bread, softly, and the board under it. */
  knife: c => { const p = vary(0.07); return Math.max(brush(c, 0, 2300 * p, 900 * p, 0.19, 0.42, 0.05, 1), brush(c, 0.05, 900, 420, 0.15, 0.3, 0.05, 0.8), wood(c, 0.185, 300 * p, 0.15), thump(c, 0.185, 135, 0.13)); },
  /** The crust gives way here and there, the crumb opens, and out comes the steam. */
  crack: c => {
    let end = c.t;
    [0, 0.055 + Math.random() * 0.02, 0.13 + Math.random() * 0.03, 0.175 + Math.random() * 0.03].forEach((dt, i) => {
      const p = [1, 1.25, 0.82, 1.1][i]! * vary(0.1), loud = [1, 0.7, 0.85, 0.5][i]!, pan = (i % 2 ? 0.2 : -0.2);
      end = Math.max(end, brush(c, dt, 2100 * p, 1200 * p, 0.03, 0.6 * loud, 0.002, 1.2, pan), wood(c, dt, 520 * p, 0.13 * loud, pan));
    });
    return Math.max(end, brush(c, 0.1, 700, 380, 0.24, 0.22, 0.06, 0.8), brush(c, 0.2, 1100, 2500, 0.62, 0.13, 0.2, 0.6));
  },
  /** "Mm-mm": two wooden notes that shake their head, and smile. */
  no: c => Math.max(n(c, marimba, 64, 0, 0.16, 0.34), wood(c, 0, 330, 0.07, -0.15), n(c, marimba, 61, 0.17, 0.2, 0.34), wood(c, 0.17, 277, 0.07, 0.15), slip(c, 0.01, 330, 311, 0.11, 0.05, 0.02, 'triangle'), slip(c, 0.18, 277, 262, 0.15, 0.05, 0.02, 'triangle')),
  step: c => { foot = !foot; const p = (foot ? 1 : 0.87) * vary(0.07); return Math.max(brush(c, 0, 760 * p, 380 * p, 0.06, 0.3, 0.007, 0.9), thump(c, 0, 125 * p, 0.09), wood(c, 0.004, 290 * p, 0.03)); },
  /** A soft slice on a porcelain plate. */
  plate: c => { const p = vary(0.05); return Math.max(thump(c, 0, 170, 0.15), brush(c, 0, 800, 360, 0.09, 0.26, 0.006), china(c, 0.008, p, 0.13, 0.3), china(c, 0.075, p * 1.02, 0.035, 0.18)); },
  /** The sugar crunches, and the rest is soft: ñam, ñam. */
  bite: c => {
    const p = vary(0.1); let end = c.t;
    [0, 0.022, 0.05, 0.085].forEach((dt, i) => { end = Math.max(end, brush(c, dt, (1900 + (i * 617) % 900) * p, 1000 * p, 0.035, 0.42 - i * 0.06, 0.003, 1.2, i % 2 ? 0.12 : -0.12)); });
    end = Math.max(end, thump(c, 0.01, 175 * p, 0.2));
    [0.2, 0.37].forEach((dt, i) => { const loud = 1 - i * 0.3; end = Math.max(end, brush(c, dt, 820 * p, 380 * p, 0.09, 0.34 * loud, 0.02, 1.1), slip(c, dt + 0.01, 250 * p, 175 * p, 0.09, 0.13 * loud, 0.018), brush(c, dt + 0.015, 1700 * p, 1100 * p, 0.03, 0.1 * loud, 0.004, 1.3)); });
    return end;
  },
  /** Tic!… and light comes out of the bread, a step at a time, up to where everybody can see it. */
  found: c => {
    let end = Math.max(china(c, 0, 1.06, 0.24, 0.3), n(c, softBass, 45, 0.5, 0.6, 0.18), brush(c, 0.1, 700, 3000, 0.6, 0.08, 0.35, 0.9));
    [69, 73, 76, 81, 85, 88].forEach((m, i) => { const at = 0.12 + i * 0.075, pan = i * 0.16 - 0.4; end = Math.max(end, n(c, musicBox, m, at, 0.4, 0.17 + i * 0.012, pan), n(c, glock, m + 12, at + 0.03, 0.4, 0.04, -pan)); });
    [57, 64, 69, 73].forEach((m, i) => { end = Math.max(end, n(c, pad, m, 0.12, 0.55, 0.055, i * 0.25 - 0.4)); });
    return Math.max(end, n(c, glock, 93, 0.6, 0.6, 0.13, 0.2), n(c, glock, 88, 0.7, 0.5, 0.07, -0.3), n(c, glock, 93, 0.8, 0.5, 0.06, 0.4));
  },
  /** ¡Eeeh! Nobody starts together, big voices and small ones on the notes of one chord; hands and two maracas under them. */
  cheer: c => {
    let end = c.t;
    // [note, late, how long, how loud, mouth (a small one is brighter), where]
    ([[57, 0.03, 1.15, 0.5, 0.94, -0.45], [61, 0.1, 1.05, 0.46, 0.98, 0.4], [64, 0, 1.25, 0.42, 1.05, -0.1], [69, 0.07, 1.1, 0.36, 1.14, 0.6], [73, 0.14, 0.95, 0.28, 1.2, -0.65], [76, 0.05, 0.85, 0.2, 1.24, 0.15]] as const).forEach(([m, late, dur, gain, mouth, pan]) => {
      end = Math.max(end, eh(c, late + Math.random() * 0.04, midiToFreq(m) * vary(0.014), dur * vary(0.06), gain, mouth, pan));
    });
    // hands: three people, each with their own time
    [0.31, 0.27, 0.34].forEach((every, who) => { for (let at = 0.16 + who * 0.07; at < 1.5; at += every * vary(0.06)) { const loud = Math.min(1, (1.75 - at) / 0.8), pan = (who - 1) * 0.5; end = Math.max(end, brush(c, at, (1150 + who * 170) * vary(0.06), 780, 0.055, 0.34 * loud, 0.003, 1, pan), brush(c, at + 0.011, 1500, 900, 0.04, 0.14 * loud, 0.003, 1.2, pan)); } });
    for (let i = 0; i < 10; i++) end = Math.max(end, shaker(c.ctx, c.out, { freq: 0, time: c.t + 0.1 + i * 0.145, dur: 0.05, gain: (i % 3 ? 0.07 : 0.12) * Math.min(1, (11 - i) / 5), pan: i % 2 ? 0.55 : -0.55 }));
    [69, 76, 81].forEach((m, i) => { end = Math.max(end, n(c, marimba, m, 0.02 + i * 0.07, 0.25, 0.13, i * 0.3 - 0.3)); });
    turn++;
    return Math.max(end, n(c, glock, turn % 2 ? 93 : 88, 0.3, 0.6, 0.05));
  },
};

/** Trims, by measurement (offline renders: nobody has ears here). */
const LEVEL: Record<ReyesSfx, number> = { land: 0.9, off: 3, doll: 1.65, spin: 1.9, oven: 0.95, ding: 0.62, knife: 1.8, crack: 1.9, no: 0.9, step: 3, plate: 1.9, bite: 2.5, found: 0.95, cheer: 1.25 };
/** The music steps back a little: [how much, for how long (ms)]. */
const DUCKS: Partial<Record<ReyesSfx, readonly [number, number]>> = { ding: [0.25, 900], found: [0.4, 1400], cheer: [0.35, 1500] };
/** How many of each may sound at once; what is too much is not heard. */
export const REYES_MOST: Record<ReyesSfx, number> = { land: 5, off: 3, doll: 3, spin: 1, oven: 1, ding: 1, knife: 2, crack: 2, no: 1, step: 4, plate: 4, bite: 3, found: 1, cheer: 1 };

/** Everything of the table that sounds on one context. */
export class ReyesVoices {
  private voices: { what: ReyesSfx; end: number }[] = [];
  constructor(private readonly ctx: BaseAudioContext, private readonly dest: AudioNode) {}
  live(t: number, what: ReyesSfx): number { this.voices = this.voices.filter(v => v.end > t); return this.voices.filter(v => v.what === what).length; }
  /** Starts it at `t`; returns when it is over, or null when there are enough already. */
  play(what: ReyesSfx, t: number, at = 0, hard = 0.6): number | null {
    const recipe = RECIPES[what]; if (!recipe || this.live(t, what) >= REYES_MOST[what]) return null;
    const { ctx } = this, side = clamp(at, -1, 1), out = ctx.createGain(); out.gain.value = LEVEL[what];
    let place: AudioNode = out;
    if (side && typeof ctx.createStereoPanner === 'function') { const p = ctx.createStereoPanner(); p.pan.value = side * 0.6; out.connect(p); place = p; }
    place.connect(this.dest);
    const end = recipe({ ctx, out, t, hard: clamp(hard, 0, 1) });
    this.voices.push({ what, end });
    audioClockTimer(ctx, end + 0.06, () => { out.disconnect(); place.disconnect(); });
    return end;
  }
}

let table: ReyesVoices | null = null, home: BaseAudioContext | null = null;
export function playReyes(what: ReyesSfx, at?: number, hard?: number): void {
  try {
    if (!canPlay()) return;
    const g = getGraph(); if (!g) return;
    if (!table || home !== g.ctx) { table = new ReyesVoices(g.ctx, g.sfx); home = g.ctx; }
    const heard = table.play(what, g.ctx.currentTime + 0.005, at, hard), d = DUCKS[what];
    if (heard !== null && d) duck(d[0], d[1]);
  } catch { /* the party goes on in silence */ }
}
