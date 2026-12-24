// Small synthesized instruments. Each one schedules a single note on any BaseAudioContext
// (live or offline), cleans up its own nodes when it ends, and returns the time it goes silent.
//
// Rules kept everywhere: attack from 0 with setValueAtTime before any ramp, exponential ramps only
// toward small positive values followed by a short linear ramp to 0, partials above ~7 kHz are
// dropped so nothing gets shrill, and every source is stopped.

export interface NoteOpts {
  /** Hz */
  freq: number;
  /** context time (s) */
  time: number;
  /** nominal length (s); plucked instruments ring on a bit, sustained ones release after it */
  dur: number;
  /** approximate peak linear gain */
  gain: number;
  /** -1..1 */
  pan?: number;
}

export type Instrument = (ctx: BaseAudioContext, dest: AudioNode, o: NoteOpts) => number;

const MAX_PARTIAL_HZ = 7000;
const FLOOR = 0.0006;

export function midiToFreq(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}

// ───────────────────────────── voice helper ─────────────────────────────

class Voice {
  private nodes: AudioNode[] = [];
  private live = 0;
  readonly out: GainNode;

  constructor(readonly ctx: BaseAudioContext, dest: AudioNode, gain: number, pan?: number) {
    this.out = ctx.createGain();
    this.out.gain.value = gain;
    this.nodes.push(this.out);
    if (pan && typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      this.out.connect(p);
      p.connect(dest);
      this.nodes.push(p);
    } else {
      this.out.connect(dest);
    }
  }

  gainNode(): GainNode {
    const g = this.ctx.createGain();
    g.gain.value = 0;
    this.nodes.push(g);
    return g;
  }

  filter(type: BiquadFilterType, freq: number, q = 0.7): BiquadFilterNode {
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = Math.min(freq, this.ctx.sampleRate * 0.45);
    f.Q.value = q;
    this.nodes.push(f);
    return f;
  }

  osc(type: OscillatorType, freq: number, t0: number, t1: number, detune = 0): OscillatorNode {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    if (detune) o.detune.value = detune;
    this.track(o, t0, t1);
    return o;
  }

  noise(t0: number, t1: number): AudioBufferSourceNode {
    const s = this.ctx.createBufferSource();
    const buf = noiseBuffer(this.ctx);
    s.buffer = buf;
    s.loop = true;
    const offset = Math.random() * (buf.duration - 0.05);
    this.nodes.push(s);
    this.live++;
    s.onended = () => this.ended();
    s.start(t0, offset);
    s.stop(Math.max(t1, t0 + 0.01));
    return s;
  }

  private track(src: AudioScheduledSourceNode, t0: number, t1: number): void {
    this.nodes.push(src);
    this.live++;
    src.onended = () => this.ended();
    src.start(t0);
    src.stop(Math.max(t1, t0 + 0.01));
  }

  private ended(): void {
    this.live--;
    if (this.live > 0) return;
    for (const n of this.nodes) {
      try { n.disconnect(); } catch { /* already gone */ }
    }
    this.nodes.length = 0;
  }
}

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();

/** One second of deterministic white noise per context. */
export function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const hit = noiseCache.get(ctx);
  if (hit) return hit;
  const len = ctx.sampleRate;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let seed = 0x9e3779b9;
  for (let i = 0; i < len; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    d[i] = seed / 4294967296 * 2 - 1;
  }
  noiseCache.set(ctx, buf);
  return buf;
}

// ───────────────────────────── envelopes ─────────────────────────────

/** Percussive: 0 → peak in `attack`, exponential fall to silence over `decay`. Returns end. */
function strike(p: AudioParam, t: number, peak: number, attack: number, decay: number): number {
  const end = t + attack + decay;
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + attack);
  p.exponentialRampToValueAtTime(Math.max(peak * 0.001, 1e-5), end);
  p.linearRampToValueAtTime(0, end + 0.01);
  return end + 0.01;
}

/** Sustained: attack, settle to `sus`, hold until t+dur, exponential release. Returns end. */
function swell(p: AudioParam, t: number, peak: number, attack: number, sus: number, dur: number, release: number): number {
  const a = Math.min(attack, Math.max(0.005, dur * 0.8));
  const hold = Math.max(t + a, t + dur);
  p.setValueAtTime(0, t);
  p.linearRampToValueAtTime(peak, t + a);
  if (hold > t + a + 0.01) p.linearRampToValueAtTime(peak * sus, Math.min(hold, t + a + Math.max(0.05, attack)));
  p.setValueAtTime(peak * (hold > t + a + 0.01 ? sus : 1), hold);
  p.exponentialRampToValueAtTime(Math.max(peak * 0.002, 1e-5), hold + release);
  p.linearRampToValueAtTime(0, hold + release + 0.01);
  return hold + release + 0.01;
}

interface Partial { ratio: number; amp: number; decay: number }

/** Sum of decaying sine partials (bars, tines, bells). */
function partials(ctx: BaseAudioContext, dest: AudioNode, o: NoteOpts, list: Partial[], attack: number, lowpass?: number): number {
  const v = new Voice(ctx, dest, o.gain, o.pan);
  let target: AudioNode = v.out;
  if (lowpass) {
    const f = v.filter('lowpass', lowpass, 0.5);
    f.connect(v.out);
    target = f;
  }
  let end = o.time;
  for (const pt of list) {
    const f = o.freq * pt.ratio;
    if (f > MAX_PARTIAL_HZ) continue;
    const g = v.gainNode();
    const e = strike(g.gain, o.time, pt.amp, attack, pt.decay);
    v.osc('sine', f, o.time, e).connect(g);
    g.connect(target);
    end = Math.max(end, e);
  }
  if (end === o.time) {
    // Everything was above the partial limit: still schedule a silent source so cleanup runs.
    v.osc('sine', 440, o.time, o.time + 0.01).connect(v.gainNode());
  }
  return end;
}

/** High notes decay faster, like real bars and tines. */
function decayFor(freq: number, low: number, high: number): number {
  const x = Math.min(1, Math.max(0, (Math.log2(freq) - Math.log2(130)) / 4));
  return low + (high - low) * x;
}

// ───────────────────────────── tuned instruments ─────────────────────────────

export const musicBox: Instrument = (ctx, dest, o) => {
  const d = decayFor(o.freq, 2.2, 1.1);
  return partials(ctx, dest, o, [
    { ratio: 1, amp: 1, decay: d },
    { ratio: 2, amp: 0.16, decay: d * 0.35 },
    { ratio: 4.97, amp: 0.05, decay: 0.12 },
  ], 0.002);
};

export const marimba: Instrument = (ctx, dest, o) => {
  const d = decayFor(o.freq, 1.0, 0.45);
  return partials(ctx, dest, o, [
    { ratio: 1, amp: 1, decay: d },
    { ratio: 3.93, amp: 0.13, decay: 0.07 },
    { ratio: 9.2, amp: 0.025, decay: 0.03 },
  ], 0.003, 4200);
};

export const glock: Instrument = (ctx, dest, o) => {
  const d = decayFor(o.freq, 1.6, 0.9);
  return partials(ctx, dest, o, [
    { ratio: 1, amp: 1, decay: d },
    { ratio: 2.76, amp: 0.18, decay: d * 0.25 },
    { ratio: 5.4, amp: 0.05, decay: 0.07 },
  ], 0.0015, 6000);
};

/** Ukulele-ish pluck: a soft sawtooth whose low-pass closes quickly. */
export const softPluck: Instrument = (ctx, dest, o) => {
  const v = new Voice(ctx, dest, o.gain, o.pan);
  const t = o.time;
  const ring = Math.max(0.35, Math.min(1.2, o.dur + 0.5));
  const lp = v.filter('lowpass', Math.min(o.freq * 7, 4200), 0.9);
  lp.frequency.setValueAtTime(Math.min(o.freq * 7, 4200), t);
  lp.frequency.exponentialRampToValueAtTime(Math.max(o.freq * 1.6, 220), t + 0.22);
  const g = v.gainNode();
  const end = strike(g.gain, t, 0.55, 0.004, ring);
  v.osc('sawtooth', o.freq, t, end).connect(lp);
  const body = v.gainNode();
  strike(body.gain, t, 0.45, 0.004, ring * 0.8);
  v.osc('triangle', o.freq, t, end).connect(body);
  lp.connect(g);
  g.connect(v.out);
  body.connect(v.out);
  return end;
};

/** Airy pad: detuned triangles under a gentle low-pass, slow in and out. */
export const pad: Instrument = (ctx, dest, o) => {
  const v = new Voice(ctx, dest, o.gain, o.pan);
  const t = o.time;
  const lp = v.filter('lowpass', Math.min(1600, o.freq * 5), 0.4);
  const g = v.gainNode();
  const end = swell(g.gain, t, 1, 0.7, 0.85, o.dur, 1.1);
  for (const cents of [-7, 7]) {
    v.osc('triangle', o.freq, t, end, cents).connect(lp);
  }
  const sub = v.gainNode();
  sub.gain.value = 0.5;
  v.osc('sine', o.freq, t, end).connect(sub);
  sub.connect(lp);
  lp.connect(g);
  g.connect(v.out);
  return end;
};

/** Round bass with a little octave so it still reads on phone speakers. */
export const softBass: Instrument = (ctx, dest, o) => {
  const v = new Voice(ctx, dest, o.gain, o.pan);
  const t = o.time;
  const g = v.gainNode();
  const end = swell(g.gain, t, 1, 0.012, 0.7, o.dur, 0.16);
  v.osc('sine', o.freq, t, end).connect(g);
  const oct = v.gainNode();
  oct.gain.value = 0.28;
  v.osc('sine', o.freq * 2, t, end).connect(oct);
  oct.connect(g);
  g.connect(v.out);
  return end;
};

/** Soft flute / whistle: sine with delayed vibrato and a breath of noise at the start. */
export const flute: Instrument = (ctx, dest, o) => {
  const v = new Voice(ctx, dest, o.gain, o.pan);
  const t = o.time;
  const g = v.gainNode();
  const end = swell(g.gain, t, 1, 0.07, 0.82, o.dur, 0.18);
  const main = v.osc('sine', o.freq, t, end);
  const lfo = v.osc('sine', 5.2, t, end);
  const depth = v.gainNode();
  depth.gain.setValueAtTime(0, t);
  depth.gain.linearRampToValueAtTime(0, t + 0.18);
  depth.gain.linearRampToValueAtTime(o.freq * 0.005, t + 0.45);
  lfo.connect(depth);
  depth.connect(main.frequency);
  main.connect(g);
  const h = v.gainNode();
  h.gain.value = 0.12;
  v.osc('triangle', o.freq * 2, t, end).connect(h);
  h.connect(g);
  g.connect(v.out);
  // chiff
  const bp = v.filter('bandpass', Math.min(o.freq * 2.5, 5000), 1.6);
  const ng = v.gainNode();
  const ne = strike(ng.gain, t, 0.12, 0.02, 0.12);
  v.noise(t, ne).connect(bp);
  bp.connect(ng);
  ng.connect(v.out);
  return end;
};

/** A wooden reed, like a small clarinet in its low voice: a square whose edges are gone, a slow breath in, almost no vibrato. */
export const reed: Instrument = (ctx, dest, o) => {
  const v = new Voice(ctx, dest, o.gain, o.pan);
  const t = o.time;
  const g = v.gainNode();
  const end = swell(g.gain, t, 1, 0.045, 0.8, o.dur, 0.14);
  const lp = v.filter('lowpass', Math.min(o.freq * 2.4, 1500), 0.4);
  const main = v.osc('square', o.freq, t, end);
  const wood = v.gainNode();
  wood.gain.value = 0.4;
  main.connect(wood);
  wood.connect(lp);
  const body = v.gainNode();
  body.gain.value = 0.5;
  v.osc('sine', o.freq, t, end).connect(body);
  body.connect(lp);
  const lfo = v.osc('sine', 4.6, t, end);
  const depth = v.gainNode();
  depth.gain.setValueAtTime(0, t + 0.25);
  depth.gain.linearRampToValueAtTime(o.freq * 0.0035, t + 0.6);
  lfo.connect(depth);
  depth.connect(main.frequency);
  lp.connect(g);
  g.connect(v.out);
  return end;
};

/** Somebody hums with a full mouth (a hive, far away): low, woolly, with a slow flutter. */
export const hum: Instrument = (ctx, dest, o) => {
  const v = new Voice(ctx, dest, o.gain, o.pan);
  const t = o.time;
  const g = v.gainNode();
  const end = swell(g.gain, t, 1, 0.45, 0.85, o.dur, 0.5);
  const lp = v.filter('lowpass', Math.min(620, o.freq * 3.2), 0.5);
  for (const cents of [-6, 5]) {
    const wool = v.gainNode();
    wool.gain.value = 0.5;
    v.osc('sawtooth', o.freq, t, end, cents).connect(wool);
    wool.connect(lp);
  }
  const wings = v.gainNode();
  wings.gain.value = 0.85;
  const flap = v.osc('sine', 6.5, t, end);
  const depth = v.gainNode();
  depth.gain.value = 0.15;
  flap.connect(depth);
  depth.connect(wings.gain);
  lp.connect(wings);
  wings.connect(g);
  g.connect(v.out);
  return end;
};

/** A guitar with nylon strings, plucked with the thumb: round and dark, the string brighter for an instant, and it rings on. */
export const nylon: Instrument = (ctx, dest, o) => {
  const v = new Voice(ctx, dest, o.gain, o.pan), t = o.time, ring = Math.max(0.6, Math.min(1.7, o.dur + 0.8));
  const lp = v.filter('lowpass', 1400, 0.6), g = v.gainNode(), end = strike(g.gain, t, 0.5, 0.005, ring);
  lp.frequency.setValueAtTime(Math.min(o.freq * 5.5, 3400), t); lp.frequency.exponentialRampToValueAtTime(Math.max(o.freq * 1.5, 260), t + 0.16);
  v.osc('sawtooth', o.freq, t, end).connect(lp); lp.connect(g); g.connect(v.out);
  const body = v.gainNode(); strike(body.gain, t, 0.6, 0.006, ring * 0.85);
  v.osc('triangle', o.freq * 1.0015, t, end).connect(body); body.connect(v.out);
  // the box of the guitar answers, very short
  const box = v.gainNode(); strike(box.gain, t, 0.12, 0.004, 0.09);
  v.osc('sine', Math.min(o.freq, 196), t, t + 0.12).connect(box); box.connect(v.out);
  return end;
};

/** A small accordion that breathes: two reeds a hair apart, so they shimmer, with their edges rounded off. */
export const bellows: Instrument = (ctx, dest, o) => {
  const v = new Voice(ctx, dest, o.gain, o.pan), t = o.time, g = v.gainNode(), end = swell(g.gain, t, 1, 0.28, 0.75, o.dur, 0.32), lp = v.filter('lowpass', Math.min(1700, o.freq * 4.5), 0.4);
  for (const [cents, amp] of [[-5, 0.4], [6, 0.34]] as const) { const r = v.gainNode(); r.gain.value = amp; v.osc('sawtooth', o.freq, t, end, cents).connect(r); r.connect(lp); }
  const deep = v.gainNode(); deep.gain.value = 0.35; v.osc('sine', o.freq, t, end).connect(deep); deep.connect(lp);
  lp.connect(g); g.connect(v.out);
  return end;
};

// ───────────────────────────── percussion ─────────────────────────────

/** Wire brushes on a small drum: a soft "ch" with no edge. `dur` is how long the stroke is. */
export const brushes: Instrument = (ctx, dest, o) => {
  const v = new Voice(ctx, dest, o.gain, o.pan);
  const t = o.time;
  const dur = Math.max(0.05, o.dur);
  const bp = v.filter('bandpass', 2100, 0.5);
  const lp = v.filter('lowpass', 3600, 0.4);
  const g = v.gainNode();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(1, t + Math.min(0.03, dur * 0.3));
  g.gain.exponentialRampToValueAtTime(0.002, t + dur + 0.08);
  g.gain.linearRampToValueAtTime(0, t + dur + 0.09);
  v.noise(t, t + dur + 0.1).connect(bp);
  bp.connect(lp);
  lp.connect(g);
  g.connect(v.out);
  return t + dur + 0.1;
};

export const shaker: Instrument = (ctx, dest, o) => {
  const v = new Voice(ctx, dest, o.gain, o.pan);
  const t = o.time;
  const bp = v.filter('bandpass', 3400, 1.1);
  const lp = v.filter('lowpass', 5200, 0.5);
  const g = v.gainNode();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(1, t + 0.018);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  g.gain.linearRampToValueAtTime(0, t + 0.1);
  v.noise(t, t + 0.1).connect(bp);
  bp.connect(lp);
  lp.connect(g);
  g.connect(v.out);
  return t + 0.1;
};

export const woodblock: Instrument = (ctx, dest, o) => {
  const f = o.freq || 900;
  const v = new Voice(ctx, dest, o.gain, o.pan);
  const t = o.time;
  const g = v.gainNode();
  const end = strike(g.gain, t, 1, 0.0015, 0.09);
  const osc = v.osc('sine', f, t, end);
  osc.frequency.setValueAtTime(f * 1.04, t);
  osc.frequency.exponentialRampToValueAtTime(f, t + 0.03);
  osc.connect(g);
  const h = v.gainNode();
  strike(h.gain, t, 0.25, 0.0015, 0.035);
  v.osc('sine', f * 2.7, t, end).connect(h);
  h.connect(g);
  g.connect(v.out);
  return end;
};

export const softKick: Instrument = (ctx, dest, o) => {
  const f = o.freq || 110;
  const v = new Voice(ctx, dest, o.gain, o.pan);
  const t = o.time;
  const g = v.gainNode();
  const end = strike(g.gain, t, 1, 0.005, 0.26);
  const osc = v.osc('sine', f, t, end);
  osc.frequency.setValueAtTime(f, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(48, f * 0.45), t + 0.12);
  osc.connect(g);
  g.connect(v.out);
  return end;
};

// ───────────────────────────── sfx building blocks ─────────────────────────────

/** Pitch glide on a soft sine/triangle: jumps, balloons, pops, bubbles. */
export function glide(ctx: BaseAudioContext, dest: AudioNode, o: NoteOpts & { to: number; type?: OscillatorType; attack?: number }): number {
  const v = new Voice(ctx, dest, o.gain, o.pan);
  const t = o.time;
  const g = v.gainNode();
  const attack = o.attack ?? 0.01;
  const end = swell(g.gain, t, 1, attack, 0.8, Math.max(attack, o.dur - 0.06), 0.06);
  const osc = v.osc(o.type ?? 'sine', o.freq, t, end);
  osc.frequency.setValueAtTime(o.freq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + o.dur);
  osc.connect(g);
  g.connect(v.out);
  return end;
}

/** Band-passed noise with a moving centre: whooshes, splashes, rustles, paper. */
export function noiseSweep(ctx: BaseAudioContext, dest: AudioNode, o: NoteOpts & { to: number; q?: number; attack?: number }): number {
  const v = new Voice(ctx, dest, o.gain, o.pan);
  const t = o.time;
  const bp = v.filter('bandpass', o.freq, o.q ?? 1.2);
  bp.frequency.setValueAtTime(o.freq, t);
  bp.frequency.exponentialRampToValueAtTime(Math.max(40, o.to), t + o.dur);
  const lp = v.filter('lowpass', 5500, 0.5);
  const g = v.gainNode();
  const attack = Math.min(o.attack ?? o.dur * 0.35, o.dur * 0.8);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(1, t + attack);
  g.gain.exponentialRampToValueAtTime(0.002, t + o.dur);
  g.gain.linearRampToValueAtTime(0, t + o.dur + 0.01);
  v.noise(t, t + o.dur + 0.02).connect(bp);
  bp.connect(lp);
  lp.connect(g);
  g.connect(v.out);
  return t + o.dur + 0.02;
}

/** Silent tail source: fires `onEnd` on the audio clock (cleanup that survives suspension). */
export function audioClockTimer(ctx: BaseAudioContext, at: number, onEnd: () => void): void {
  try {
    const src = ctx.createConstantSource();
    src.offset.value = 0;
    const sink = ctx.createGain();
    sink.gain.value = 0;
    src.connect(sink);
    sink.connect(ctx.destination);
    src.onended = () => {
      src.disconnect();
      sink.disconnect();
      onEnd();
    };
    src.start(ctx.currentTime);
    src.stop(Math.max(at, ctx.currentTime + 0.01));
  } catch {
    setTimeout(onEnd, Math.max(0, (at - ctx.currentTime) * 1000) + 50);
  }
}

export const INSTRUMENTS = {
  musicBox, marimba, glock, softPluck, pad, softBass, flute, shaker, woodblock, softKick, reed, hum, brushes, nylon, bellows,
} as const;

export type InstrumentName = keyof typeof INSTRUMENTS;
