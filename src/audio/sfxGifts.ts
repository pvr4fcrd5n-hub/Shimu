/**
 * The sounds of the wrapped presents (Regalos): tissue, cardboard, crisp paper, satin, Mimi's wings and the moment the
 * thing comes out. Same rules as sfx.ts, which plays them (`audio.gift(what)`): nothing shrill, everything stops by itself.
 * The notes are G A B D E, the five that G major (the `shop` music of the table) shares with the islands' C and D major,
 * so a present that hops at a door is in tune there too.
 */
import { audioClockTimer, glide, glock, type Instrument, marimba, midiToFreq, musicBox, noiseSweep, pad, softBass, softKick, softPluck, woodblock } from './instruments';

/** What is heard at the wrapping table: every `GiftSound` of src/engine/api.ts (src/audio cannot import it; tests/audio/gifts.test.ts keeps both the same) and three of the screens' own. */
export type GiftNoise =
  | 'pop' | 'in' | 'lid' | 'paper' | 'ribbon' | 'bow' | 'puff' | 'wings' | 'lift' | 'untie' | 'rip' | 'tremble' | 'lidoff' | 'tada' | 'pearls' | 'hop'
  | 'card' | 'pick' | 'coin';

export const GIFT_SFX = [
  'giftPop', 'giftIn', 'giftLid', 'giftPaper', 'giftRibbon', 'giftBow', 'giftPuff', 'giftWings', 'giftLift', 'giftUntie', 'giftRip', 'giftTremble', 'giftLidoff', 'giftTada', 'giftPearls', 'giftHop',
  'giftCard', 'giftPick', 'giftCoin',
] as const;
export type GiftSfx = (typeof GIFT_SFX)[number];
export const GIFT_NOISES: Readonly<Record<GiftNoise, GiftSfx>> = {
  pop: 'giftPop', in: 'giftIn', lid: 'giftLid', paper: 'giftPaper', ribbon: 'giftRibbon', bow: 'giftBow', puff: 'giftPuff', wings: 'giftWings', lift: 'giftLift', untie: 'giftUntie', rip: 'giftRip',
  tremble: 'giftTremble', lidoff: 'giftLidoff', tada: 'giftTada', pearls: 'giftPearls', hop: 'giftHop', card: 'giftCard', pick: 'giftPick', coin: 'giftCoin',
};

interface Cue { ctx: BaseAudioContext; out: AudioNode; t: number; p: number }
const n = (c: Cue, inst: Instrument, m: number, dt: number, dur: number, gain: number, pan?: number): number =>
  inst(c.ctx, c.out, { freq: midiToFreq(m) * c.p, time: c.t + dt, dur, gain, pan });
const slip = (c: Cue, dt: number, from: number, to: number, dur: number, gain: number, attack = 0.01, type: OscillatorType = 'sine', pan?: number): number =>
  glide(c.ctx, c.out, { freq: from * c.p, to: to * c.p, time: c.t + dt, dur, gain, attack, type, pan });
const brush = (c: Cue, dt: number, from: number, to: number, dur: number, gain: number, attack = 0.01, q = 0.9, pan?: number): number =>
  noiseSweep(c.ctx, c.out, { freq: from * c.p, to: to * c.p, time: c.t + dt, dur, gain, attack, q, pan });
const thud = (c: Cue, dt: number, freq: number, gain: number): number => softKick(c.ctx, c.out, { freq: freq * c.p, time: c.t + dt, dur: 0.1, gain });
const vary = (most: number): number => 1 - most + Math.random() * most * 2;

// ───────────────────────────── paper, cardboard, wings, pearls ─────────────────────────────

const CREASES = 2.4;
const creaseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
/** Paper that gives way: tiny creases, each a round little click of its own, most of them faint and a few clear, with silence between them (that is what tells it from static). Made once. */
function creases(ctx: BaseAudioContext): AudioBuffer {
  const hit = creaseCache.get(ctx); if (hit) return hit;
  const rate = ctx.sampleRate, len = Math.floor(rate * CREASES), buf = ctx.createBuffer(1, len, rate), d = buf.getChannelData(0);
  let seed = 0x2b7e15; const rnd = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let at = 0; at < CREASES; at += 0.003 + rnd() * rnd() * 0.034) {
    const f = 950 + rnd() * 2300, fall = 0.0016 + rnd() * 0.0045, loud = 0.12 + 0.6 * Math.pow(rnd(), 3), long = Math.floor(fall * 6 * rate), from = Math.floor(at * rate), ph = rnd() * 6.28;
    for (let i = 0; i < long; i++) { const s = i / rate; d[(from + i) % len]! += Math.sin(6.283 * f * s + ph) * Math.exp(-s / fall) * Math.min(1, s / 0.0005) * loud; }
  }
  creaseCache.set(ctx, buf);
  return buf;
}
/** Paper crackles for `dur` seconds, its colour going from `from` to `to` (Hz); loudest at `top` (0 … 1 of the way). */
export function crackle(c: Cue, dt: number, dur: number, gain: number, from = 1700, to = 2400, top = 0.3, pan = 0): number {
  const { ctx } = c, t = c.t + dt, end = t + dur, src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), g = ctx.createGain(), nodes: AudioNode[] = [src, band, g];
  src.buffer = creases(ctx); src.loop = true; src.playbackRate.value = c.p * vary(0.06);
  band.type = 'bandpass'; band.Q.value = 0.6; band.frequency.setValueAtTime(from, t); band.frequency.exponentialRampToValueAtTime(to, end);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + dur * top); g.gain.exponentialRampToValueAtTime(gain * 0.02, end); g.gain.linearRampToValueAtTime(0, end + 0.01);
  src.connect(band); band.connect(g);
  let last: AudioNode = g;
  if (pan && typeof ctx.createStereoPanner === 'function') { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); nodes.push(p); last = p; }
  last.connect(c.out); src.start(t, Math.random() * (CREASES - 0.1)); src.stop(end + 0.02);
  audioClockTimer(ctx, end + 0.04, () => { for (const x of nodes) x.disconnect(); });
  return end + 0.02;
}

/** A knock on a cardboard box: hollow, dull, soon over. `hz` = how big the box sounds. */
export const tok = (c: Cue, dt: number, hz: number, gain: number, pan = 0): number => Math.max(
  woodblock(c.ctx, c.out, { freq: hz * c.p, time: c.t + dt, dur: 0.05, gain: gain * 0.6, pan }), slip(c, dt, hz * 0.98, hz * 0.76, 0.07, gain * 0.45, 0.003, 'triangle', pan), brush(c, dt, 1500, 700, 0.045, gain * 0.8, 0.003, 0.8, pan),
);

/** A pearl on the glass of a bowl: a short round ring that never goes over ~5 kHz. */
export function pearl(c: Cue, hz: number, dt: number, ring: number, gain: number, pan = 0): number {
  const { ctx } = c, t = c.t + dt, out = ctx.createGain(), nodes: AudioNode[] = [out]; let end = t, last: AudioNode = out;
  out.gain.value = gain;
  if (pan && typeof ctx.createStereoPanner === 'function') { const p = ctx.createStereoPanner(); p.pan.value = pan; out.connect(p); nodes.push(p); last = p; }
  last.connect(c.out);
  for (const [ratio, amp, long] of [[1, 1, 1], [2.41, 0.16, 0.35]] as const) {
    const osc = ctx.createOscillator(), g = ctx.createGain(), stop = t + 0.003 + ring * long;
    osc.frequency.value = Math.min(5000, hz * c.p * ratio); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.003); g.gain.exponentialRampToValueAtTime(amp * 0.001, stop); g.gain.linearRampToValueAtTime(0, stop + 0.008);
    osc.connect(g); g.connect(out); osc.start(t); osc.stop(stop + 0.01); nodes.push(osc, g); end = Math.max(end, stop + 0.01);
  }
  audioClockTimer(ctx, end + 0.02, () => { for (const x of nodes) x.disconnect(); });
  return end;
}

/**
 * Little wings go by: soft air and a round low hum that flutter together, faster in the middle, from one side to the
 * other. The beats are slow enough to be heard one by one ("prrrr"), which keeps it a bird and not a bee.
 */
function purr(c: Cue, dur: number, gain: number): number {
  const { ctx } = c, t = c.t, end = t + dur, mid = t + dur * 0.45, out = ctx.createGain(), beat = ctx.createGain(), depth = ctx.createGain(), wing = ctx.createOscillator(), nodes: AudioNode[] = [out, beat, depth, wing];
  out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(gain, mid); out.gain.linearRampToValueAtTime(gain * 0.75, t + dur * 0.62); out.gain.linearRampToValueAtTime(0, end);
  beat.gain.value = 0.52; depth.gain.value = 0.46; wing.frequency.setValueAtTime(21, t); wing.frequency.linearRampToValueAtTime(29, mid); wing.frequency.linearRampToValueAtTime(23, end);
  wing.connect(depth); depth.connect(beat.gain); beat.connect(out);
  let last: AudioNode = out;
  if (typeof ctx.createStereoPanner === 'function') { const p = ctx.createStereoPanner(); p.pan.setValueAtTime(-0.6, t); p.pan.linearRampToValueAtTime(0.6, end); out.connect(p); nodes.push(p); last = p; }
  last.connect(c.out);
  // the hum: G and the octave over it, a hair higher as it comes and lower as it goes
  for (const [hz, amp] of [[196, 0.3], [392, 0.5]] as const) {
    const osc = ctx.createOscillator(), g = ctx.createGain(); osc.type = 'triangle'; g.gain.value = amp;
    osc.frequency.setValueAtTime(hz * 1.03 * c.p, t); osc.frequency.linearRampToValueAtTime(hz * c.p, mid); osc.frequency.linearRampToValueAtTime(hz * 0.95 * c.p, end);
    osc.connect(g); g.connect(beat); osc.start(t); osc.stop(end + 0.02); nodes.push(osc, g);
  }
  wing.start(t); wing.stop(end + 0.02);
  noiseSweep(ctx, beat, { freq: 700 * c.p, to: 950 * c.p, time: t, dur, gain: 1.7, attack: dur * 0.5, q: 0.8 });
  audioClockTimer(ctx, end + 0.06, () => { for (const x of nodes) x.disconnect(); });
  return end + 0.02;
}

// ───────────────────────────── the sounds ─────────────────────────────

/** Up the harp for `tada`. */
const HARP = [67, 69, 71, 74, 76, 79, 81, 83, 86] as const;
/** When its chord lands (s). */
const LANDS = 0.4;
/** The pearls that fall in the bowl: [note, when]; close together at first, then the last ones that bounce. */
const HANDFUL: readonly (readonly [number, number])[] = [[86, 0], [91, 0.05], [83, 0.085], [88, 0.14], [86, 0.18], [91, 0.24], [83, 0.31], [88, 0.37], [86, 0.47], [91, 0.6], [91, 0.69], [91, 0.75]];

export const GIFT_RECIPES: Record<GiftSfx, (c: Cue) => number> = {
  /** Out of nowhere: a round bubble that lets go, and a glint. */
  giftPop: c => Math.max(slip(c, 0, 290, 880, 0.085, 0.34, 0.005), thud(c, 0, 170, 0.14), pearl(c, midiToFreq(86), 0.075, 0.24, 0.13, -0.15), pearl(c, midiToFreq(91), 0.125, 0.3, 0.09, 0.15)),
  /** It lands in tissue paper. */
  giftIn: c => Math.max(thud(c, 0, 165, 0.16), slip(c, 0, 392, 262, 0.09, 0.2, 0.005, 'triangle'), brush(c, 0, 1500, 650, 0.17, 0.34, 0.02, 0.7), crackle(c, 0.02, 0.24, 0.5, 1700, 1300, 0.2)),
  /** "Tok": the lid, and the air that leaves. */
  giftLid: c => Math.max(brush(c, 0, 420, 760, 0.06, 0.08, 0.04), tok(c, 0.05, 440, 0.6), thud(c, 0.05, 150, 0.12), brush(c, 0.06, 900, 420, 0.13, 0.08, 0.02)),
  /** Four folds, each a little higher: the sheet comes over, gives way and is pressed flat. */
  giftPaper: c => Math.max(...[0, 0.18, 0.36, 0.54].flatMap((dt, i) => {
    const up = 1 + i * 0.09, side = i % 2 ? 0.3 : -0.3;
    return [brush(c, dt, 950 * up, 2300 * up, 0.13, 0.09, 0.07, 0.8, side), crackle(c, dt + 0.01, 0.16, 0.62, 1500 * up, 2500 * up, 0.45, side), tok(c, dt + 0.12, 520 * up, 0.13, side), brush(c, dt + 0.12, 2300 * up, 1100 * up, 0.07, 0.19, 0.004, 0.9, side)];
  })),
  /** Satin runs round the box, up and up. */
  giftRibbon: c => Math.max(brush(c, 0, 650, 3000, 0.43, 0.3, 0.2, 1.5), slip(c, 0.02, 392, 784, 0.4, 0.075, 0.16, 'triangle', -0.1), slip(c, 0.1, 587, 1175, 0.33, 0.03, 0.16, 'sine', 0.1)),
  /** Pulled tight, "pip!", and it shines. */
  giftBow: c => Math.max(slip(c, 0, 440, 784, 0.055, 0.32, 0.005, 'triangle'), n(c, marimba, 79, 0.045, 0.1, 0.24), n(c, glock, 86, 0.11, 0.25, 0.17, -0.2), n(c, glock, 91, 0.18, 0.35, 0.15, 0.2)),
  /** Another look: a quick turn and a breath of paper, never twice the same. */
  giftPuff: c => {
    const v = vary(0.12), side = Math.random() < 0.5 ? -0.18 : 0.18, m = [67, 69, 71, 74, 76][Math.floor(Math.random() * 5)]!;
    return Math.max(brush(c, 0, 620 * v, 1900 * v, 0.17, 0.24, 0.08, 1, side), crackle(c, 0.03, 0.13, 0.16, 1500 * v, 2200 * v, 0.4, -side), slip(c, 0, 280 * v, 470 * v, 0.13, 0.11, 0.03, 'triangle', side), n(c, marimba, m, 0.12, 0.08, 0.17 * vary(0.12), -side));
  },
  /** Mimi goes by, with a little whistle of hers. */
  giftWings: c => Math.max(purr(c, 0.88, 0.5), slip(c, 0.33, 880, 1175, 0.09, 0.06, 0.02, 'sine', -0.05), slip(c, 0.45, 988, 1319, 0.11, 0.06, 0.02, 'sine', 0.15)),
  /** Up it goes. */
  giftLift: c => Math.max(slip(c, 0, 262, 784, 0.4, 0.2, 0.05, 'triangle'), brush(c, 0, 480, 2100, 0.46, 0.2, 0.22, 0.9), n(c, glock, 83, 0.32, 0.25, 0.07, -0.2), n(c, glock, 88, 0.4, 0.3, 0.07, 0.2)),
  /** The bow gives, and the satin slides off, down and down. */
  giftUntie: c => Math.max(n(c, marimba, 79, 0, 0.08, 0.16), brush(c, 0.02, 2700, 560, 0.4, 0.34, 0.06, 1.4), slip(c, 0.02, 784, 392, 0.36, 0.09, 0.05, 'triangle'), thud(c, 0.37, 130, 0.12), brush(c, 0.37, 700, 380, 0.08, 0.1)),
  /** The paper opens: one long glad crinkle, and its four sides fall on the table. */
  giftRip: c => Math.max(
    crackle(c, 0, 0.44, 1.05, 1300, 2700, 0.55), brush(c, 0, 700, 2300, 0.42, 0.09, 0.26, 0.8), ...[67, 71, 74, 79].map((m, i) => n(c, marimba, m, 0.06 + i * 0.085, 0.1, 0.07 + i * 0.012, (i - 1.5) * 0.2)),
    ...[0.4, 0.48, 0.55, 0.61].flatMap((dt, i) => { const v = 1 - i * 0.06, side = i % 2 ? 0.35 : -0.35; return [thud(c, dt, 150 * v, 0.08), brush(c, dt, 1350 * v, 560 * v, 0.085, 0.4 - i * 0.03, 0.008, 0.8, side), crackle(c, dt, 0.06, 0.14, 1500, 1200, 0.2, side)]; }),
  ),
  /** Something in there cannot wait: little knocks from side to side, quicker and quicker. */
  giftTremble: c => Math.max(...[0, 0.075, 0.14, 0.198, 0.25, 0.297, 0.34].map((dt, i) => Math.max(tok(c, dt, (i % 2 ? 494 : 440) * (1 + i * 0.025), 0.2 + i * 0.03, i % 2 ? 0.3 : -0.3), slip(c, dt, 330 + i * 22, 370 + i * 26, 0.04, 0.06, 0.008, 'triangle')))),
  /** "Pof!", round and full of air, and the little bubbles after it. */
  giftLidoff: c => {
    let end = Math.max(thud(c, 0, 210, 0.16), slip(c, 0, 330, 784, 0.085, 0.3, 0.005), brush(c, 0, 1600, 560, 0.2, 0.62, 0.006, 0.7), brush(c, 0.03, 600, 1900, 0.3, 0.07, 0.12, 0.9));
    for (let i = 0; i < 6; i++) { const f = (560 + i * 75) * vary(0.06); end = Math.max(end, slip(c, 0.11 + i * 0.047, f, f * 1.45, 0.045, 0.085 - i * 0.009, 0.006, 'sine', i % 2 ? 0.35 : -0.35)); }
    return end;
  },
  /** Here it is! Up the harp into a wide warm chord, a tune of three notes over it, and it rings away. */
  giftTada: c => {
    let end = 0;
    HARP.forEach((m, i) => { end = Math.max(end, n(c, softPluck, m, i * 0.043, 0.1, 0.12 + i * 0.008, -0.4 + i * 0.1)); n(c, musicBox, m, i * 0.043, 0.3, 0.05, -0.4 + i * 0.1); });
    brush(c, 0.05, 500, 2300, 0.42, 0.05, 0.33, 0.8);
    thud(c, LANDS, 130, 0.16); n(c, softBass, 43, LANDS, 0.8, 0.15); n(c, softBass, 55, LANDS, 0.8, 0.09);
    [55, 62, 67, 71].forEach(m => glide(c.ctx, c.out, { freq: midiToFreq(m) * c.p, to: midiToFreq(m) * c.p, time: c.t + LANDS - 0.06, dur: 1.25, gain: 0.045, attack: 0.09, type: 'triangle' }));
    [55, 62, 67, 71, 74].forEach((m, i) => { end = Math.max(end, n(c, softPluck, m, LANDS + i * 0.014, 0.9, 0.13, (i - 2) * 0.15)); });
    [[79, 0], [83, 0.13], [86, 0.26]].forEach(([m, dt], i) => { n(c, marimba, m!, LANDS + dt!, 0.3, 0.26); end = Math.max(end, n(c, glock, m!, LANDS + dt!, 0.5, 0.1, (i - 1) * 0.3)); });
    [[91, 0.42], [88, 0.52], [91, 0.62]].forEach(([m, dt], i) => { end = Math.max(end, pearl(c, midiToFreq(m!), LANDS + dt!, 0.6, 0.075, (i - 1) * 0.5)); });
    return end;
  },
  /** A handful of pearls into a glass bowl: they tumble, bounce and lie still. */
  giftPearls: c => Math.max(pearl(c, midiToFreq(79), 0, 0.7, 0.1), pearl(c, midiToFreq(74), 0.02, 0.6, 0.07), ...HANDFUL.map(([m, dt], i) => Math.max(pearl(c, midiToFreq(m) * vary(0.004), dt + Math.random() * 0.008, 0.22 + (i % 3) * 0.05, i > 8 ? 0.17 - (i - 8) * 0.03 : 0.17 + (i % 2) * 0.04, (i % 5 - 2) * 0.16), woodblock(c.ctx, c.out, { freq: 660 * c.p, time: c.t + dt, dur: 0.03, gain: i > 8 ? 0.02 : 0.05 })))),
  /** Open me! Two tiny knocks: up on one side, down on the other. */
  giftHop: c => Math.max(tok(c, 0, 494, 0.34, -0.12), slip(c, 0.01, 330, 440, 0.07, 0.07, 0.015, 'triangle'), tok(c, 0.13, 392, 0.46, 0.12), thud(c, 0.13, 140, 0.06)),

  /** A little card is chosen: a tick of paper and one note. */
  giftCard: c => Math.max(brush(c, 0, 1900, 1000, 0.05, 0.2, 0.006), n(c, marimba, 79, 0.015, 0.1, 0.32)),
  /** A paper, a ribbon or a bow is touched. */
  giftPick: c => Math.max(n(c, marimba, 74, 0, 0.08, 0.32), brush(c, 0, 1100 * vary(0.1), 1700, 0.06, 0.13, 0.02)),
  /** The pearls are paid: two of them on wood. */
  giftCoin: c => Math.max(woodblock(c.ctx, c.out, { freq: 420 * c.p, time: c.t, dur: 0.04, gain: 0.16 }), pearl(c, midiToFreq(83), 0.005, 0.2, 0.2, -0.1), pearl(c, midiToFreq(88), 0.075, 0.28, 0.19, 0.1), n(c, marimba, 67, 0, 0.1, 0.12)),
};
/** Set by measuring in the audio lab (audio-lab.html), beside the sounds of the other games. */
export const GIFT_LEVEL: Partial<Record<GiftSfx, number>> = {
  giftPop: 2.3, giftIn: 2, giftLid: 1.45, giftPaper: 2.2, giftRibbon: 1.6, giftBow: 1.15, giftPuff: 1.5, giftLift: 1.35, giftUntie: 1.5, giftRip: 1.4, giftTremble: 1.45, giftLidoff: 2.4,
  giftTada: 1, giftPearls: 1.35, giftHop: 1.5, giftCoin: 1.8,
};
/** The music steps back for the best moment of all. */
export const GIFT_DUCKS: Partial<Record<GiftSfx, number>> = { giftTada: 0.5 };
