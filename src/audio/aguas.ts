/**
 * What the drinks stand sounds like (sfxAguas.ts is its door): the water that runs into a glass, and the small sounds
 * of glass, ice, fruit, coins and customers. Same rules as sfx.ts, which lists the small ones. All of it is in D major,
 * like the music of Cayo Coral, so that a busy counter sounds like one tune; the glass never goes above a soft F#6.
 */
import { glideParam } from './engine';
import { audioClockTimer, glide, glock, type Instrument, marimba, midiToFreq, musicBox, noiseBuffer, noiseSweep, softKick, softPluck, woodblock } from './instruments';

// ───────────────────────────── the water ─────────────────────────────

const clamp01 = (v: number): number => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0);
/** The air left in the glass sings: the fuller, the higher. */
const airOf = (level: number): number => 430 * Math.pow(2.9, clamp01(level));
const bubblesOf = (level: number): number => 0.78 * Math.pow(1.9, clamp01(level));
/** Seconds it takes to fall silent when the finger is lifted. */
export const WATER_ENDS = 0.09;
/** How loud it runs: it is heard more than anything else of the game, so it stays under the rest. */
const WATER = 0.46;

const bubbleCache = new WeakMap<BaseAudioContext, AudioBuffer>();
/** A few seconds of bubbles that go round: little sines that slide up, never two alike. Made once. */
function bubbles(ctx: BaseAudioContext): AudioBuffer {
  const hit = bubbleCache.get(ctx); if (hit) return hit;
  const rate = ctx.sampleRate, len = Math.floor(rate * 2.7), buf = ctx.createBuffer(1, len, rate), d = buf.getChannelData(0);
  let seed = 0x51f15e; const rnd = (): number => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let at = 0; at < 2.6; at += 0.035 + rnd() * 0.075) {
    const f = 380 + rnd() * rnd() * 620, up = 1.35 + rnd() * 0.7, long = 0.035 + rnd() * 0.05, loud = 0.35 + rnd() * 0.65, n = Math.floor(long * rate), from = Math.floor(at * rate);
    for (let i = 0, ph = 0; i < n; i++) {
      const x = i / n; ph += (2 * Math.PI * f * (1 + (up - 1) * x * x)) / rate;
      d[(from + i) % len]! += Math.sin(ph) * loud * Math.min(1, x * 7) * (1 - x) * (1 - x);
    }
  }
  bubbleCache.set(ctx, buf);
  return buf;
}

export interface Water {
  /** The glass is this full now (0 … 1): the sound climbs there. */
  level(to: number, at: number): void;
  /** The finger is lifted: gone in `WATER_ENDS`, with a drop falling in (`plup`). Returns when it is over. */
  close(at: number, plup?: boolean): number;
  /** Away at once (nobody hears it: the page went to the back). */
  cut(): void;
}
/** Water starts to run into a glass, on any context. It runs until it is closed: whoever opens it must close it. */
export function waterInto(ctx: BaseAudioContext, dest: AudioNode, time: number, start: number): Water {
  const t = time, from = clamp01(start - 0.18), out = ctx.createGain(), nodes: AudioNode[] = [out];
  let now = clamp01(start), over = false;
  const keep = <T extends AudioNode>(n: T): T => { nodes.push(n); return n; };
  const amount = (v: number): GainNode => { const g = keep(ctx.createGain()); g.gain.value = v; return g; };
  const band = (type: BiquadFilterType, hz: number, q: number): BiquadFilterNode => { const f = keep(ctx.createBiquadFilter()); f.type = type; f.frequency.value = hz; f.Q.value = q; return f; };
  out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(WATER, t + 0.014);
  const stream = keep(ctx.createBufferSource()), gurgle = keep(ctx.createBufferSource()), sway = keep(ctx.createOscillator());
  stream.buffer = noiseBuffer(ctx); stream.loop = true; gurgle.buffer = bubbles(ctx); gurgle.loop = true;
  // the stream: a narrow band that is the air of the glass, a wide soft one that is the water itself
  const air = band('bandpass', airOf(from), 5.5), wet = band('bandpass', airOf(from) * 2, 0.9), soft = band('lowpass', 3600, 0.4), airG = amount(1.5), wetG = amount(0.3), gurgleG = amount(0.5), body = amount(0.85), swayG = amount(0.16);
  stream.connect(air); air.connect(airG); airG.connect(body); stream.connect(wet); wet.connect(wetG); wetG.connect(body);
  gurgle.connect(gurgleG); gurgleG.connect(soft); body.connect(soft); soft.connect(out); out.connect(dest);
  // it never runs quite evenly
  sway.type = 'sine'; sway.frequency.value = 6.3; sway.connect(swayG); swayG.connect(body.gain);
  gurgle.playbackRate.setValueAtTime(bubblesOf(from), t);
  const climb = (to: number, at: number, tau: number): void => { glideParam(air.frequency, airOf(to), at, tau); glideParam(wet.frequency, Math.min(3000, airOf(to) * 2), at, tau); glideParam(gurgle.playbackRate, bubblesOf(to), at, tau); };
  climb(now, t, 0.2);
  stream.start(t, 0.13); gurgle.start(t, Math.random() * 2); sway.start(t);
  const stop = (at: number): void => { for (const s of [stream, gurgle, sway]) { try { s.stop(at); } catch { /* it had ended */ } } };
  const free = (): void => { for (const n of nodes) n.disconnect(); };
  return {
    level(to, at) { if (over) return; now = clamp01(to); climb(now, at, 0.16); },
    close(at, plup = true) {
      if (over) return at;
      over = true;
      glideParam(out.gain, 0, at, WATER_ENDS / 5); stop(at + WATER_ENDS + 0.05);
      let end = at + WATER_ENDS + 0.05;
      if (plup) { const f = 330 + 260 * now; end = Math.max(end, glide(ctx, dest, { freq: f, to: f * 1.9, time: at + 0.045, dur: 0.085, gain: 0.26, attack: 0.007 })); }
      audioClockTimer(ctx, at + WATER_ENDS + 0.08, free);
      return end;
    },
    cut() { over = true; stop(0); free(); },
  };
}

// ───────────────────────────── the small ones ─────────────────────────────

export const AGUA_SFX = [
  'aguaRun', 'aguaSlide', 'aguaMark', 'aguaFull', 'aguaIce', 'aguaSlice', 'aguaStraw', 'aguaUmbrella', 'aguaOut', 'aguaPour', 'aguaGrab', 'aguaGulp', 'aguaAhh', 'aguaNo', 'aguaCoin', 'aguaStep', 'aguaHop',
  'aguaBell', 'aguaTill', 'aguaHeart',
] as const;
export type AguaPlain = (typeof AGUA_SFX)[number];

interface Cue { ctx: BaseAudioContext; out: AudioNode; t: number; p: number }
const n = (c: Cue, inst: Instrument, m: number, dt: number, dur: number, gain: number, pan?: number): number =>
  inst(c.ctx, c.out, { freq: midiToFreq(m) * c.p, time: c.t + dt, dur, gain, pan });
const slip = (c: Cue, dt: number, from: number, to: number, dur: number, gain: number, attack = 0.01, type: OscillatorType = 'sine', pan?: number): number =>
  glide(c.ctx, c.out, { freq: from * c.p, to: to * c.p, time: c.t + dt, dur, gain, attack, type, pan });
const brush = (c: Cue, dt: number, from: number, to: number, dur: number, gain: number, attack = 0.01, q = 0.9): number =>
  noiseSweep(c.ctx, c.out, { freq: from, to, time: c.t + dt, dur, gain, attack, q });
const thud = (c: Cue, dt: number, freq: number, gain: number): number => softKick(c.ctx, c.out, { freq, time: c.t + dt, dur: 0.1, gain });
const vary = (most: number): number => 1 - most + Math.random() * most * 2;

/** A touch on glass: short, with the two modes of a drinking glass over the note, and dark enough to hear it all day. */
function glass(c: Cue, hz: number, dt: number, ring: number, gain: number, pan = 0): number {
  const { ctx } = c, t = c.t + dt, out = ctx.createGain(), top = ctx.createBiquadFilter(), nodes: AudioNode[] = [out, top]; let end = t, last: AudioNode = out;
  out.gain.value = gain; top.type = 'lowpass'; top.frequency.value = 5200; top.Q.value = 0.3; top.connect(out);
  if (pan && typeof ctx.createStereoPanner === 'function') { const p = ctx.createStereoPanner(); p.pan.value = pan; out.connect(p); nodes.push(p); last = p; }
  last.connect(c.out);
  for (const [ratio, amp, long] of [[1, 1, 1], [2.32, 0.2, 0.4], [4.25, 0.05, 0.16]] as const) {
    const f = hz * c.p * ratio; if (f > 6500) continue;
    const osc = ctx.createOscillator(), g = ctx.createGain(), stop = t + 0.003 + ring * long;
    osc.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.003); g.gain.exponentialRampToValueAtTime(amp * 0.001, stop); g.gain.linearRampToValueAtTime(0, stop + 0.008);
    osc.connect(g); g.connect(top); osc.start(t); osc.stop(stop + 0.01); nodes.push(osc, g); end = Math.max(end, stop + 0.01);
  }
  audioClockTimer(ctx, end + 0.02, () => { for (const x of nodes) x.disconnect(); });
  return end;
}

/** The note of the glass when it is this full (0 … 1), against the one `aguaMark` plays: F#5, A5, D6, F#6. */
const MARKS = [74, 74, 78, 81, 81, 86, 86, 86, 90], MARK = 78;
export const markPitch = (level: number): number => Math.pow(2, (MARKS[Math.round(clamp01(level) * 8)]! - MARK) / 12);

export const AGUA_RECIPES: Record<AguaPlain, (c: Cue) => number> = {
  /** A whole pour of a glass in two halves, as a plain effect (the audio lab measures it; the game opens and closes the water itself). */
  aguaRun: c => { const w = waterInto(c.ctx, c.out, c.t, 0.5); w.level(1, c.t + 0.45); return w.close(c.t + 0.95); },
  /** The glass slides over the planks and stops. */
  aguaSlide: c => Math.max(brush(c, 0, 520, 900, 0.24, 0.3, 0.07, 1.4), slip(c, 0.02, 250, 300, 0.2, 0.07, 0.07, 'triangle'), n(c, woodblock, 62, 0.22, 0.05, 0.2), glass(c, 1175, 0.225, 0.16, 0.07)),
  aguaMark: c => Math.max(glass(c, midiToFreq(MARK), 0, 0.42, 0.3), n(c, marimba, MARK - 12, 0, 0.1, 0.1)),
  /** Up to the brim: it swells and rests. */
  aguaFull: c => Math.max(slip(c, 0, 290, 520, 0.13, 0.2, 0.02), n(c, marimba, 69, 0.09, 0.3, 0.26), n(c, marimba, 74, 0.17, 0.4, 0.28), glass(c, midiToFreq(86), 0.17, 0.5, 0.09)),
  /** In it goes, and rolls against the glass. */
  aguaIce: c => {
    const f = 1480 * vary(0.12), gap = 0.055 + Math.random() * 0.03, side = Math.random() < 0.5 ? -0.2 : 0.2;
    return Math.max(slip(c, 0, 430 * vary(0.1), 760, 0.075, 0.24, 0.006), brush(c, 0, 1500, 600, 0.07, 0.12, 0.004), glass(c, f, 0.035, 0.17, 0.17, side), glass(c, f * (1.12 + Math.random() * 0.12), 0.035 + gap, 0.2, 0.12, -side));
  },
  aguaSlice: c => Math.max(brush(c, 0, 1300 * vary(0.1), 520, 0.075, 0.42, 0.004), slip(c, 0, 420, 250, 0.07, 0.22, 0.005), glass(c, 1175, 0.03, 0.12, 0.05)),
  /** Down it goes through the ice: "fiu, tic". */
  aguaStraw: c => Math.max(slip(c, 0, 440, 880, 0.12, 0.17, 0.02, 'triangle'), glass(c, 1480 * vary(0.05), 0.12, 0.14, 0.13), n(c, marimba, 81, 0.12, 0.08, 0.14)),
  /** A little paper roof opens. */
  aguaUmbrella: c => Math.max(brush(c, 0, 900, 2800, 0.16, 0.18, 0.06), ...[74, 78, 81].map((m, i) => n(c, marimba, m, 0.05 + i * 0.05, 0.1, 0.24, (i - 1) * 0.25)), glass(c, midiToFreq(86), 0.21, 0.24, 0.08)),
  aguaOut: c => Math.max(slip(c, 0, 310, 740, 0.12, 0.25, 0.012, 'triangle'), n(c, marimba, 74, 0.12, 0.1, 0.16)),
  /** The glass is emptied over the flowers: it falls, patters on the leaves, and one drop is left. */
  aguaPour: c => {
    let end = Math.max(brush(c, 0, 1500, 520, 0.72, 0.42, 0.09, 0.8), slip(c, 0, 520, 240, 0.4, 0.05, 0.08));
    for (let i = 0; i < 9; i++) { const f = 620 - i * 32 + Math.random() * 130; end = Math.max(end, slip(c, 0.08 + i * 0.066, f, f * 1.7, 0.055, 0.15 - i * 0.009, 0.006, 'sine', (i % 3 - 1) * 0.3)); }
    return Math.max(end, slip(c, 0.8, 520, 980, 0.075, 0.18, 0.006));
  },
  aguaGrab: c => Math.max(thud(c, 0, 150, 0.2), brush(c, 0, 900, 500, 0.07, 0.16, 0.01), glass(c, 1175 * vary(0.03), 0.02, 0.2, 0.13)),
  /** Three happy gulps, each a little higher. */
  aguaGulp: c => Math.max(...[0, 0.2, 0.39].flatMap((dt, i) => { const f = 270 + i * 34; return [slip(c, dt, f * 1.25, f * 0.72, 0.09, 0.32, 0.012), slip(c, dt + 0.08, f * 0.8, f * 1.75, 0.06, 0.18, 0.006)]; })),
  /** "Aaah": two notes that sink together with a breath round them. */
  aguaAhh: c => Math.max(brush(c, 0, 1250, 640, 0.62, 0.2, 0.12, 0.8), slip(c, 0.02, 622, 440, 0.56, 0.13, 0.12, 'triangle'), slip(c, 0.02, 784, 587, 0.56, 0.1, 0.14), glass(c, midiToFreq(86), 0.5, 0.45, 0.04)),
  /** "Mm-mm", kindly. */
  aguaNo: c => Math.max(slip(c, 0, 392, 370, 0.17, 0.24, 0.035, 'triangle'), slip(c, 0.22, 330, 294, 0.24, 0.24, 0.04, 'triangle')),
  /** A coin falls into the clay pig among the others. */
  aguaCoin: c => {
    const m = [86, 88, 90][Math.floor(Math.random() * 3)]!, f = midiToFreq(m) * vary(0.012);
    return Math.max(n(c, woodblock, 65, 0, 0.05, 0.16), n(c, marimba, 62, 0, 0.1, 0.2), glass(c, f, 0.004, 0.24, 0.17), glass(c, f * 1.335, 0.05 + Math.random() * 0.02, 0.16, 0.08));
  },
  /** Paws on the sand. */
  aguaStep: c => { const v = vary(0.09); return Math.max(brush(c, 0, 760 * v, 360 * v, 0.075, 0.26, 0.012, 1), thud(c, 0, 105 * v, 0.1)); },
  aguaHop: c => Math.max(slip(c, 0, 300, 560, 0.13, 0.22, 0.014, 'triangle'), thud(c, 0.19, 120, 0.26), brush(c, 0.19, 620, 300, 0.08, 0.14)),
  /** The little brass bell over the counter: "tilín". */
  aguaBell: c => Math.max(glass(c, midiToFreq(86), 0, 0.9, 0.24, -0.1), glass(c, midiToFreq(90), 0.13, 1, 0.22, 0.1), n(c, musicBox, 74, 0.13, 0.4, 0.08)),
  /** Coins go down into the pig one after another, and it is glad. */
  aguaTill: c => Math.max(
    ...[86, 90, 88, 86].map((m, i) => glass(c, midiToFreq(m), i * 0.065, 0.2, 0.14, (i % 2 ? 0.2 : -0.2))), ...[0, 0.065, 0.13, 0.195].map(dt => n(c, woodblock, 65, dt, 0.04, 0.1)),
    n(c, marimba, 74, 0.29, 0.2, 0.26), n(c, marimba, 81, 0.36, 0.3, 0.26), glass(c, midiToFreq(86), 0.36, 0.6, 0.12),
  ),
  aguaHeart: c => Math.max(n(c, softPluck, 78, 0, 0.2, 0.28), n(c, softPluck, 81, 0.09, 0.2, 0.28), n(c, softPluck, 86, 0.18, 0.4, 0.3), n(c, glock, 90, 0.2, 0.4, 0.08), n(c, marimba, 62, 0, 0.3, 0.16)),
};
/** Set by measuring in the audio lab (audio-lab.html), beside the sounds of the other games. */
export const AGUA_LEVEL: Partial<Record<AguaPlain, number>> = {
  aguaSlide: 1.5, aguaMark: 1.2, aguaFull: 0.65, aguaIce: 1.7, aguaSlice: 2.4, aguaUmbrella: 0.75, aguaPour: 1.2, aguaGrab: 1.7, aguaGulp: 0.85, aguaNo: 0.8, aguaCoin: 1.3, aguaStep: 1.6, aguaTill: 0.7, aguaHeart: 0.85,
};
