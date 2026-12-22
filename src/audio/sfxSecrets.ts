/**
 * The sounds of the secrets (Secretos): rubber ducks, a sneeze, a fountain that burps, Don Pulpo's tap
 * dance… Same rules as sfx.ts, which plays them: short recipes, nothing shrill, everything stops by itself.
 * All of it, tunes included, is our own.
 */
import { flute, glide, glock, type Instrument, marimba, midiToFreq, musicBox, noiseSweep, pad, shaker, softBass, softKick, softPluck, woodblock } from './instruments';

export const SECRET_SFX = [
  'quack', 'bigQuack', 'sneeze', 'burp', 'gurgle', 'boing', 'knock', 'creak', 'mutter', 'squeak', 'slurp',
  'tapToe', 'tapTune', 'sheep', 'chirp', 'thud', 'ripple', 'sea', 'whisper', 'lampNote', 'fairyTune',
  'fountainTune', 'titleNote', 'titleTune', 'slide',
] as const;
export type SecretSfx = (typeof SECRET_SFX)[number];

interface Cue { ctx: BaseAudioContext; out: AudioNode; t: number; p: number }
type Recipe = (c: Cue) => number;

const play = (c: Cue, inst: Instrument, m: number, dt: number, dur: number, gain: number, pan?: number): number =>
  inst(c.ctx, c.out, { freq: m > 0 ? midiToFreq(m) * c.p : 0, time: c.t + dt, dur, gain, pan });
/** A line of notes, `beat` seconds each step: [midi, start, length] in beats. */
const line = (c: Cue, inst: Instrument, notes: readonly (readonly [number, number, number])[], beat: number, gain: number): number =>
  Math.max(c.t, ...notes.map(([m, at, len]) => play(c, inst, m, at * beat, len * beat * 0.95, gain)));

/**
 * A little throat: a reedy wave through two resonances (`f1`, `f2`), its pitch going from `from` to `to`.
 * `shake` = [times a second, how much] makes it bleat or gargle.
 */
function voice(c: Cue, o: { from: number; to: number; dt?: number; dur: number; gain: number; f1: number; f2: number; shake?: [number, number]; type?: OscillatorType }): number {
  const { ctx } = c, t = c.t + (o.dt ?? 0), end = t + o.dur;
  const osc = ctx.createOscillator(), a = ctx.createBiquadFilter(), b = ctx.createBiquadFilter(), g = ctx.createGain(), mix = ctx.createGain(), top = ctx.createBiquadFilter();
  osc.type = o.type ?? 'sawtooth';
  osc.frequency.setValueAtTime(o.from, t); osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), end);
  a.type = b.type = 'bandpass'; a.frequency.value = o.f1; b.frequency.value = o.f2; a.Q.value = 3; b.Q.value = 5;
  top.type = 'lowpass'; top.frequency.value = 3800;
  mix.gain.value = 1.7;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.gain, t + Math.min(0.02, o.dur * 0.2)); g.gain.setValueAtTime(o.gain, t + o.dur * 0.55); g.gain.exponentialRampToValueAtTime(0.002, end); g.gain.linearRampToValueAtTime(0, end + 0.01);
  osc.connect(a); osc.connect(b); a.connect(mix); b.connect(mix); mix.connect(top); top.connect(g); g.connect(c.out);
  const nodes: AudioNode[] = [osc, a, b, mix, top, g];
  if (o.shake) {
    const lfo = ctx.createOscillator(), k = ctx.createGain();
    lfo.frequency.value = o.shake[0]; k.gain.value = o.from * o.shake[1]; lfo.connect(k); k.connect(osc.frequency);
    lfo.start(t); lfo.stop(end + 0.02); nodes.push(lfo, k);
  }
  osc.onended = () => { for (const x of nodes) x.disconnect(); };
  osc.start(t); osc.stop(end + 0.02);
  return end;
}
const drops = (c: Cue, list: readonly (readonly [number, number])[], gain: number): number =>
  Math.max(...list.map(([f, dt]) => glide(c.ctx, c.out, { freq: f * c.p, to: f * 2.1 * c.p, time: c.t + dt, dur: 0.07, gain })));

/** One dancing beat of Don Pulpo (the same as BEAT in src/engine/world/octopus.ts) and one of the fountain. */
const TAP = 0.24, WALTZ = 0.5;

export const SECRET_RECIPES: Record<SecretSfx, Recipe> = {
  // a squeeze of rubber: it has a clear note, so twelve of them play tunes
  quack: c => Math.max(
    voice(c, { from: 392 * c.p, to: 330 * c.p, dur: 0.17, gain: 0.5, f1: 900 * Math.sqrt(c.p), f2: 1750 * Math.sqrt(c.p) }),
    play(c, marimba, 67, 0.005, 0.2, 0.3),
    noiseSweep(c.ctx, c.out, { freq: 2200, to: 900, time: c.t + 0.13, dur: 0.08, gain: 0.07 }),
  ),
  bigQuack: c => Math.max(
    voice(c, { from: 116 * c.p, to: 82 * c.p, dur: 0.75, gain: 0.75, f1: 340, f2: 820, shake: [7, 0.02] }),
    play(c, softBass, 41, 0, 0.7, 0.35), noiseSweep(c.ctx, c.out, { freq: 500, to: 160, time: c.t + 0.5, dur: 0.5, gain: 0.12 }),
  ),
  // "a… a…" (two breaths in), a silence, "¡ACHÍS!" with stars in it: the burst falls at 1.55 s
  sneeze: c => {
    voice(c, { from: 520, to: 660, dur: 0.22, gain: 0.26, f1: 900, f2: 1500, type: 'triangle' });
    voice(c, { from: 600, to: 860, dt: 0.55, dur: 0.34, gain: 0.32, f1: 950, f2: 1600, type: 'triangle' });
    noiseSweep(c.ctx, c.out, { freq: 700, to: 2600, time: c.t + 0.55, dur: 0.32, gain: 0.08 });
    noiseSweep(c.ctx, c.out, { freq: 3600, to: 700, time: c.t + 1.55, dur: 0.4, gain: 0.6, attack: 0.01 });
    voice(c, { from: 900, to: 340, dt: 1.55, dur: 0.3, gain: 0.45, f1: 1100, f2: 2000 });
    return line(c, glock, [[96, 0, 3], [91, 1, 3], [88, 2, 3], [93, 3, 3], [84, 4, 3], [89, 5, 3], [81, 6, 4], [84, 8, 5]].map(([m, a, l]) => [m!, a! + 13.5, l!] as const), 0.12, 0.17);
  },
  burp: c => Math.max(
    voice(c, { from: 150 * c.p, to: 88 * c.p, dur: 0.55, gain: 0.7, f1: 380, f2: 760, shake: [31, 0.14] }),
    drops(c, [[300, 0.5], [420, 0.6], [360, 0.72]], 0.12),
  ),
  gurgle: c => drops(c, [[180, 0], [220, 0.16], [200, 0.33], [270, 0.5], [240, 0.66], [330, 0.8], [300, 0.95], [420, 1.08], [390, 1.2], [520, 1.32]], 0.26),
  boing: c => Math.max(
    voice(c, { from: 170 * c.p, to: 330 * c.p, dur: 0.42, gain: 0.35, f1: 500, f2: 1000, shake: [17, 0.12], type: 'triangle' }),
    play(c, softKick, 0, 0, 0.12, 0.3),
  ),
  knock: c => Math.max(play(c, woodblock, 62, 0, 0.09, 0.6), play(c, softKick, 0, 0, 0.09, 0.4)),
  creak: c => voice(c, { from: 210 * c.p, to: 390 * c.p, dur: 0.42, gain: 0.2, f1: 700, f2: 1500, shake: [38, 0.1] }),
  // somebody grumbling behind a wall: three syllables
  mutter: c => Math.max(...[[190, 215], [230, 205], [205, 150]].map(([a, b], i) => voice(c, { from: a! * c.p, to: b! * c.p, dt: i * 0.15, dur: 0.14, gain: 0.32, f1: 420, f2: 780 }))),
  squeak: c => Math.max(...[[1150, 1650], [1450, 1250], [1300, 1900]].map(([a, b], i) => glide(c.ctx, c.out, { freq: a! * c.p, to: b! * c.p, time: c.t + i * 0.11, dur: 0.09, gain: 0.13, type: 'triangle' }))),
  slurp: c => Math.max(noiseSweep(c.ctx, c.out, { freq: 700 * c.p, to: 2600 * c.p, time: c.t, dur: 0.42, gain: 0.26, q: 3 }), drops(c, [[620, 0.44], [820, 0.52]], 0.09)),
  // the sole of a boot on boards
  tapToe: c => Math.max(play(c, woodblock, 74, 0, 0.05, 0.55), noiseSweep(c.ctx, c.out, { freq: 2600 * c.p, to: 1400, time: c.t, dur: 0.035, gain: 0.32, attack: 0.002 }), play(c, softKick, 0, 0, 0.05, 0.2)),
  // thirty-two beats of tap: a walking bass, off-beat plucks and a cheeky tune that leaves holes for the feet
  tapTune: c => {
    const bass = [48, 55, 52, 55, 45, 52, 48, 52, 50, 57, 53, 57, 55, 50, 47, 50], roots = [60, 57, 62, 59];
    bass.forEach((m, i) => play(c, softBass, m, i * 2 * TAP, TAP * 1.6, 0.36));
    for (let i = 0; i < 16; i++) { const r = roots[Math.floor(i / 4)]!; for (const k of [0, 4, 7]) play(c, softPluck, r + (r === 57 || r === 62 ? (k === 4 ? 3 : k) : r === 59 && k === 7 ? 6 : r === 59 && k === 4 ? 3 : k), (i * 2 + 1.12) * TAP, TAP * 0.6, 0.085); }
    line(c, marimba, [[79, 0, 1], [76, 1, 1], [79, 2, 1], [84, 3, 2], [81, 8, 1], [79, 9, 1], [76, 10, 1], [72, 11, 2], [74, 16, 1], [77, 17, 1], [81, 18, 1], [84, 19, 2], [83, 24, 1], [81, 25, 1], [79, 26, 1], [77, 27, 1], [76, 28, 1], [74, 29, 1], [72, 30, 2]], TAP, 0.3);
    return Math.max(...[72, 76, 79, 84].map((m, i) => play(c, glock, m, 31 * TAP + i * 0.03, 0.8, 0.14)));
  },
  sheep: c => voice(c, { from: 330 * c.p, to: 285 * c.p, dur: 0.55, gain: 0.34, f1: 780, f2: 1500, shake: [9, 0.07] }),
  chirp: c => Math.max(...[[1500, 2300], [1900, 1500], [1700, 2500]].map(([a, b], i) => glide(c.ctx, c.out, { freq: a! * c.p, to: b! * c.p, time: c.t + i * 0.1 + (i > 1 ? 0.05 : 0), dur: 0.075, gain: 0.13 }))),
  thud: c => Math.max(softKick(c.ctx, c.out, { freq: 95 * c.p, time: c.t, dur: 0.3, gain: 0.8 }), noiseSweep(c.ctx, c.out, { freq: 600, to: 180, time: c.t, dur: 0.2, gain: 0.3, attack: 0.008 })),
  ripple: c => Math.max(line(c, musicBox, [[72, 0, 3], [79, 1, 3], [84, 2, 5]], 0.09, 0.26), drops(c, [[420, 0], [560, 0.09]], 0.14)),
  sea: c => { noiseSweep(c.ctx, c.out, { freq: 300, to: 1500, time: c.t, dur: 1.5, gain: 0.3, attack: 0.8, q: 0.8 }); return noiseSweep(c.ctx, c.out, { freq: 1400, to: 260, time: c.t + 1.2, dur: 1.6, gain: 0.24, attack: 0.3, q: 0.8 }); },
  whisper: c => Math.max(...[0, 0.13, 0.24, 0.42].map((dt, i) => noiseSweep(c.ctx, c.out, { freq: [4200, 3600, 3900, 3200][i]!, to: 2600, time: c.t + dt, dur: 0.12, gain: 0.17, q: 1.6 }))),
  lampNote: c => Math.max(play(c, musicBox, 72, 0, 0.7, 0.34), play(c, glock, 84, 0, 0.5, 0.08)),
  // eight lights in step round a dancer: about eight seconds
  fairyTune: c => {
    const B = 0.375;
    for (const [i, ch] of [[72, 76, 79], [69, 72, 76], [65, 69, 72], [67, 71, 74], [72, 76, 79]].entries()) for (const m of ch) play(c, pad, m - 12, i * 4 * B, 4 * B, 0.035);
    line(c, musicBox, [[84, 0, 1], [88, 1, 1], [91, 2, 2], [88, 4, 1], [84, 5, 1], [81, 6, 2], [81, 8, 1], [84, 9, 1], [89, 10, 2], [88, 12, 1], [86, 13, 1], [83, 14, 2], [84, 16, 1], [88, 17, 1], [91, 18, 1], [96, 19, 3]], B, 0.24);
    return line(c, softPluck, [[60, 0, 1], [67, 2, 1], [57, 4, 1], [64, 6, 1], [53, 8, 1], [60, 10, 1], [55, 12, 1], [62, 14, 1], [60, 16, 1], [67, 18, 2]], B, 0.18);
  },
  // the fountain's waltz: eight bars of three, twelve seconds with its last chord
  fountainTune: c => {
    const B = WALTZ, roots: readonly (readonly [number, number, number])[] = [[48, 64, 67], [45, 60, 64], [53, 60, 65], [55, 59, 65], [52, 59, 67], [45, 60, 64], [50, 60, 65], [55, 59, 65]];
    roots.forEach(([b, x, y], i) => { play(c, softBass, b, i * 3 * B, B, 0.32); for (const k of [1, 2]) { play(c, softPluck, x, (i * 3 + k) * B, B * 0.5, 0.11); play(c, softPluck, y, (i * 3 + k) * B, B * 0.5, 0.11); play(c, shaker, 0, (i * 3 + k) * B, 0.05, 0.07); } });
    line(c, musicBox, [
      [76, 0, 1], [79, 1, 1], [84, 2, 1], [83, 3, 1.5], [81, 4.5, 0.5], [76, 5, 1], [77, 6, 1], [81, 7, 1], [84, 8, 1], [83, 9, 2], [79, 11, 1],
      [79, 12, 1], [83, 13, 1], [88, 14, 1], [86, 15, 1.5], [84, 16.5, 0.5], [81, 17, 1], [77, 18, 1], [81, 19, 0.5], [84, 19.5, 0.5], [86, 20, 1], [83, 21, 1], [79, 22, 1], [83, 23, 1],
    ], B, 0.34);
    line(c, flute, [[72, 12, 3], [74, 15, 3], [69, 18, 3], [71, 21, 2.5]], B, 0.06);
    return Math.max(...[60, 72, 76, 79, 84].map((m, i) => play(c, glock, m, 24 * B - 0.05 + i * 0.04, 1, 0.13)));
  },
  // the five letters of the title: do re mi fa sol in the key of the title's own music
  titleNote: c => Math.max(play(c, glock, 77, 0, 0.6, 0.3), play(c, marimba, 65, 0, 0.25, 0.32)),
  // the first phrase of the title's music, in a hurry and in its Sunday best (about four seconds and a half)
  titleTune: c => {
    const B = 0.15;
    const m = [[72, 0, 3], [69, 3, 1], [72, 4, 2], [77, 6, 2], [76, 8, 3], [74, 11, 1], [72, 12, 4], [74, 16, 2], [77, 18, 2], [81, 20, 3], [79, 23, 1], [77, 24, 6]] as const;
    line(c, glock, m.map(([n, a, l]) => [n + 12, a, l] as const), B, 0.24); line(c, marimba, m, B, 0.3);
    line(c, softBass, [[41, 0, 3], [48, 4, 3], [40, 8, 3], [48, 12, 3], [38, 16, 3], [46, 20, 3], [41, 24, 5]], B, 0.32);
    for (let i = 1; i < 12; i += 2) for (const k of [60, 65, 69]) play(c, softPluck, k, i * 2 * B, B, 0.08);
    return Math.max(...[77, 81, 84, 89].map((n, i) => play(c, musicBox, n, 24 * B + i * 0.05, 1.1, 0.16)));
  },
  slide: c => Math.max(
    glide(c.ctx, c.out, { freq: 1100 * c.p, to: 330 * c.p, time: c.t, dur: 1.5, gain: 0.2, type: 'triangle' }),
    line(c, glock, [[96, 0, 1], [94, 1, 1], [92, 2, 1], [91, 3, 1], [89, 4, 1], [87, 5, 1], [84, 6, 1], [82, 7, 1], [80, 8, 1], [79, 9, 1]], 0.15, 0.09),
  ),
};
export const SECRET_LEVEL: Partial<Record<SecretSfx, number>> = { bigQuack: 0.9, burp: 0.85, tapTune: 0.75, titleTune: 0.8, ripple: 0.8, boing: 2, tapToe: 1.7, slurp: 2.2, sea: 1.6, squeak: 1.6, chirp: 1.5, whisper: 1.4 };
/** The tunes: the island's music steps back while they play. */
export const SECRET_DUCKS: Partial<Record<SecretSfx, number>> = { fountainTune: 0.85, tapTune: 0.85, titleTune: 0.9, fairyTune: 0.75, sneeze: 0.4 };
