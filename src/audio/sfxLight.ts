/**
 * The sounds of the light nobody sees ("El secreto del Faro", chapter 9), on the crystals of Laguna Cristal.
 * Same rules as sfx.ts, which plays them: nothing shrill, never loud, everything stops by itself.
 *   glint   somebody on tiptoe: a small glass note for each stone that lights up, up and away
 *   seen    there she is: a high crystal that keeps ringing and opens into a chord
 *   bloom   the seven notes of the scale, a breath, and the eighth, which completes it; a wide soft chord under it
 */
import { crystalInto } from './crystals';
import { flute, glock, type Instrument, midiToFreq, musicBox, noiseSweep, pad } from './instruments';

export const LIGHT_SFX = ['glint', 'seen', 'bloom'] as const;
export type LightSfx = (typeof LIGHT_SFX)[number];

interface Cue { ctx: BaseAudioContext; out: AudioNode; t: number; p: number }
type Recipe = (c: Cue) => number;

const play = (c: Cue, inst: Instrument, m: number, dt: number, dur: number, gain: number, pan?: number): number =>
  inst(c.ctx, c.out, { freq: midiToFreq(m) * c.p, time: c.t + dt, dur, gain, pan });
const crystal = (c: Cue, n: number, dt: number, gain: number, hold?: number): number => crystalInto(c.ctx, c.out, n, c.t + dt, { gain, hold }).end;

/** The steps of `glint`: [note, when]. Not quite even: she stops to look. */
const TIPTOE: readonly (readonly [number, number])[] = [[84, 0], [86, 0.34], [88, 0.66], [91, 1.12], [93, 1.42], [96, 1.74]];
/** Where the eighth note of `bloom` falls (s). */
const EIGHTH = 2.62;

export const LIGHT_RECIPES: Record<LightSfx, Recipe> = {
  glint: c => Math.max(...TIPTOE.map(([m, at], i) => {
    const far = 1 - i * 0.12, pan = -0.45 + i * 0.18;
    play(c, glock, m - 12, at, 0.3, 0.05 * far, pan);
    return play(c, musicBox, m, at, 0.8, 0.2 * far, pan);
  })),
  seen: c => {
    crystal(c, 8, 0, 0.75);
    play(c, glock, 96, 0.02, 1.4, 0.05);
    // the chord comes up from under it, one note after another
    [[72, 0.62], [76, 0.74], [79, 0.86], [83, 0.98]].forEach(([m, at], i) => play(c, musicBox, m!, at!, 1.4, 0.15, -0.3 + i * 0.2));
    [48, 60, 64, 67, 71].forEach((m, i) => play(c, pad, m, 0.55 + i * 0.04, 2.1, 0.04));
    return play(c, glock, 91, 1.3, 1.3, 0.05, 0.3);
  },
  bloom: c => {
    for (let i = 0; i < 7; i++) {
      const at = i * 0.3 + i * i * 0.004;
      crystal(c, i + 1, at, 0.42 + i * 0.025, 0.6);
      play(c, musicBox, 72 + [0, 2, 4, 5, 7, 9, 11][i]!, at, 0.5, 0.07, -0.42 + i * 0.12);
    }
    [48, 55, 64].forEach(m => play(c, pad, m, 0, 2.1, 0.022));
    // the eighth
    crystal(c, 8, EIGHTH, 1.3);
    noiseSweep(c.ctx, c.out, { freq: 480, to: 2600, time: c.t + EIGHTH - 0.05, dur: 2.6, gain: 0.05, q: 0.7, attack: 0.9 });
    [36, 48, 55, 60, 64, 67, 72, 76].forEach((m, i) => play(c, pad, m, EIGHTH + i * 0.03, 3.1, m < 50 ? 0.075 : 0.06));
    [[72, 0.05], [76, 0.13], [79, 0.21], [84, 0.29]].forEach(([m, dt], i) => play(c, musicBox, m!, EIGHTH + dt!, 1.6, 0.13, -0.4 + i * 0.27));
    // the flowers, near and far, as the ring reaches them
    [[91, 0.75], [88, 1.1], [96, 1.45], [93, 1.85], [91, 2.3], [96, 2.8]].forEach(([m, dt], i) => play(c, glock, m!, EIGHTH + dt!, 0.8, 0.055 - i * 0.006, i % 2 ? 0.5 : -0.5));
    return Math.max(play(c, flute, 72, EIGHTH + 0.2, 2.7, 0.035), c.t + EIGHTH + 3.4);
  },
};
export const LIGHT_LEVEL: Partial<Record<LightSfx, number>> = {};
/** The island's music steps back for them. */
export const LIGHT_DUCKS: Partial<Record<LightSfx, number>> = { glint: 0.4, seen: 0.6, bloom: 0.85 };
