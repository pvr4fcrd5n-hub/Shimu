/**
 * The sounds of Laguna Cristal's games: the voice of the crystals that sing (Cristales que cantan) and the
 * wood and glass of Cuarzo's alley. Same rules as sfx.ts: nothing shrill, everything stops by itself, and the same
 * recipe is heard live and measured offline (audio lab).
 */
import { canPlay, getGraph } from './engine';
import { audioClockTimer, glide, glock, marimba, midiToFreq, noiseBuffer, noiseSweep, softKick, woodblock } from './instruments';

// ───────────────────────────── the crystals ─────────────────────────────

/** do re mi fa sol la si do, from C5: high enough for glass, low enough to stay round. */
const SCALE = [72, 74, 76, 77, 79, 81, 83, 84];
/** What is in the sound of one: [times the note, how loud, how long it lasts against the note]. The first below it is warmth, the last ones are the glass. */
const BODY: readonly (readonly [number, number, number])[] = [[0.5, 0.17, 0.62], [1, 1, 1], [1.0035, 0.26, 1.12], [2.003, 0.13, 0.46], [2.76, 0.085, 0.26], [5.18, 0.03, 0.09]];
const LEVEL = 0.4;

export interface CrystalOpts {
  /** How hard it is touched (1 = as always). */
  gain?: number;
  /** Seconds the note is held in a song: short notes ring shorter, so a quick tune stays clear. */
  hold?: number;
  /** Seconds from now (a tune is told a little before it sounds). */
  delay?: number;
}

/** One crystal (1 … 8) on any context. Returns its end, and how to let it go early. */
export function crystalInto(ctx: BaseAudioContext, dest: AudioNode, n: number, time: number, o: CrystalOpts = {}): { end: number; hush(at: number): void } {
  const i = Math.min(8, Math.max(1, Math.round(n))) - 1, f = midiToFreq(SCALE[i]!), t = time;
  // the tall ones ring longer
  const ring = (3.3 - i * 0.17) * (o.hold === undefined ? 1 : Math.min(1.1, 0.5 + o.hold * 0.55));
  const out = ctx.createGain(), top = ctx.createBiquadFilter(), nodes: AudioNode[] = [out, top];
  // (the high ones are a little softer: the ear hears them louder)
  out.gain.value = LEVEL * (1 - i * 0.022) * Math.max(0, o.gain ?? 1);
  top.type = 'lowpass'; top.frequency.value = 4600; top.Q.value = 0.3;
  let last: AudioNode = out;
  if (typeof ctx.createStereoPanner === 'function') { const p = ctx.createStereoPanner(); p.pan.value = (i - 3.5) * 0.11; out.connect(p); nodes.push(p); last = p; }
  last.connect(dest); top.connect(out);
  let end = t;
  for (const [ratio, amp, long] of BODY) {
    const hz = f * ratio; if (hz > 6000) continue;
    const osc = ctx.createOscillator(), g = ctx.createGain(), stop = t + 0.006 + ring * long;
    osc.type = 'sine'; osc.frequency.value = hz;
    // a felt mallet: a few thousandths to bloom, then a quick fall to the ring and a long one to nothing
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + (ratio <= 1 ? 0.007 : 0.004));
    g.gain.exponentialRampToValueAtTime(amp * 0.5, t + 0.007 + ring * long * 0.15);
    g.gain.exponentialRampToValueAtTime(amp * 0.0015, stop); g.gain.linearRampToValueAtTime(0, stop + 0.012);
    osc.connect(g); g.connect(top); osc.start(t); osc.stop(stop + 0.02);
    nodes.push(osc, g); end = Math.max(end, stop + 0.02);
  }
  // the touch of the mallet itself, barely there
  const tap = ctx.createBufferSource(), band = ctx.createBiquadFilter(), tg = ctx.createGain();
  tap.buffer = noiseBuffer(ctx); band.type = 'bandpass'; band.frequency.value = 1500 + i * 120; band.Q.value = 0.9;
  tg.gain.setValueAtTime(0, t); tg.gain.linearRampToValueAtTime(0.09, t + 0.002); tg.gain.exponentialRampToValueAtTime(0.0005, t + 0.03); tg.gain.linearRampToValueAtTime(0, t + 0.034);
  tap.connect(band); band.connect(tg); tg.connect(out); tap.start(t, i * 0.07); tap.stop(t + 0.04);
  nodes.push(tap, band, tg);
  audioClockTimer(ctx, end + 0.03, () => { for (const x of nodes) x.disconnect(); });
  return { end, hush: at => { const p = out.gain, v = p.value; p.cancelScheduledValues(at); p.setValueAtTime(v, at); p.setTargetAtTime(0, at, 0.045); } };
}

/** The last voice of each crystal, so that touching it again starts it anew instead of piling up. */
const ringing: ({ end: number; hush(at: number): void } | undefined)[] = [];
/** Live. The touch is heard at once: nothing waits in line, and every crystal has its own place. */
export function playCrystal(n: number, o: CrystalOpts = {}): void {
  try {
    if (!canPlay()) return;
    const g = getGraph(); if (!g) return;
    const at = g.ctx.currentTime + 0.002 + Math.max(0, o.delay ?? 0), was = ringing[n];
    if (was && was.end > at) was.hush(at);
    ringing[n] = crystalInto(g.ctx, g.sfx, n, at, o);
  } catch { /* sound must never break the game */ }
}

// ───────────────────────────── the alley ─────────────────────────────

export const BOWL_SFX = ['bowlCurl', 'bowlPin', 'bowlWall', 'bowlStop', 'bowlStand', 'bowlAll'] as const;
export type BowlSfx = (typeof BOWL_SFX)[number];
interface Cue { ctx: BaseAudioContext; out: AudioNode; t: number; p: number }
const note = (c: Cue, inst: typeof marimba, m: number, dt: number, dur: number, gain: number, pan?: number): number => inst(c.ctx, c.out, { freq: midiToFreq(m) * c.p, time: c.t + dt, dur, gain, pan });

export const BOWL_RECIPES: Record<BowlSfx, (c: Cue) => number> = {
  /** He tucks in (a round "blup"), and then the lane rumbles under him, coming and going. */
  bowlCurl: c => {
    glide(c.ctx, c.out, { freq: 300 * c.p, to: 520 * c.p, time: c.t + 0.18, dur: 0.16, gain: 0.26, type: 'triangle', attack: 0.012 });
    noiseSweep(c.ctx, c.out, { freq: 150, to: 330, time: c.t + 0.52, dur: 1.75, gain: 0.55, q: 0.8, attack: 0.3 });
    let end = c.t;
    for (let i = 0; i < 9; i++) end = Math.max(end, softKick(c.ctx, c.out, { freq: 92 - (i % 2) * 14, time: c.t + 0.6 + i * 0.15, dur: 0.1, gain: 0.2 - i * 0.012 }));
    return Math.max(end, c.t + 2.3);
  },
  /** A pin: a wooden "toc" with a drop of glass in it. */
  bowlPin: c => Math.max(
    woodblock(c.ctx, c.out, { freq: 520 * c.p, time: c.t, dur: 0.1, gain: 0.5 }),
    note(c, marimba, 74, 0.004, 0.18, 0.3), note(c, glock, 86, 0.012, 0.3, 0.13),
  ),
  bowlWall: c => Math.max(
    glide(c.ctx, c.out, { freq: 210 * c.p, to: 300 * c.p, time: c.t, dur: 0.15, gain: 0.3, type: 'triangle', attack: 0.008 }),
    softKick(c.ctx, c.out, { freq: 120, time: c.t, dur: 0.12, gain: 0.32 }),
  ),
  /** Into the cushions: a big soft "puf". */
  bowlStop: c => Math.max(
    softKick(c.ctx, c.out, { freq: 96 * c.p, time: c.t, dur: 0.3, gain: 0.62 }),
    noiseSweep(c.ctx, c.out, { freq: 700, to: 190, time: c.t, dur: 0.38, gain: 0.34, attack: 0.02 }),
  ),
  /** Ten little feet on the wood, one after the other, up the scale. */
  bowlStand: c => Math.max(...[67, 69, 71, 74, 76, 79, 81, 83, 86, 88].map((m, i) => note(c, marimba, m, 0.52 + i * 0.085, 0.14, 0.2 - i * 0.006, (i / 9 - 0.5) * 0.7))),
  /** ¡Chuza!: the chord of the crystals, opened like a fan. */
  bowlAll: c => Math.max(
    ...[72, 76, 79, 84, 88, 91].map((m, i) => note(c, glock, m, i * 0.07, 0.9, 0.17, (i / 5 - 0.5) * 0.8)),
    ...[60, 67, 72, 76].map((m, i) => note(c, marimba, m, 0.42 + i * 0.012, 0.8, 0.2)),
  ),
};
export const BOWL_LEVEL: Partial<Record<BowlSfx, number>> = { bowlAll: 0.7, bowlPin: 0.9 };
/** Jingles that push the music down. */
export const BOWL_DUCKS: Partial<Record<BowlSfx, number>> = { bowlAll: 0.5 };
