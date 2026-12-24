// Sound effects: a typed catalogue of small synthesized recipes. The same recipe renders live
// (through the sfx bus) and offline (audio lab), so what we measure is what kids hear.

import { canPlay, getGraph } from './engine';
import {
  audioClockTimer, flute, glide, glock, type Instrument, marimba, midiToFreq, musicBox, noiseSweep,
  pad, shaker, softBass, softKick, softPluck, woodblock,
} from './instruments';
import { AGUA_LEVEL, AGUA_RECIPES, AGUA_SFX } from './aguas';
import { BOWL_DUCKS, BOWL_LEVEL, BOWL_RECIPES, BOWL_SFX } from './crystals';
import { duck } from './music';
import { RIDE_RECIPES, RIDE_SFX_NAMES } from './rides';
import { GEODE_DUCKS, GEODE_LEVEL, GEODE_RECIPES, GEODE_SFX } from './sfxGeodes';
import { GIFT_DUCKS, GIFT_LEVEL, GIFT_RECIPES, GIFT_SFX } from './sfxGifts';
import { VISITOR_LEVEL, VISITOR_RECIPES, VISITOR_SFX } from './sfxVisitors';
import { LIGHT_DUCKS, LIGHT_LEVEL, LIGHT_RECIPES, LIGHT_SFX } from './sfxLight';
import { SECRET_DUCKS, SECRET_LEVEL, SECRET_RECIPES, SECRET_SFX } from './sfxSecrets';

export const SFX_NAMES = [
  'tap', 'toggle', 'open', 'close', 'tabSwitch', 'error', 'success',
  'step', 'jump', 'land',
  'collect', 'pearl', 'star', 'heart', 'xp', 'equip', 'buy', 'sell',
  'boxShake', 'boxOpen', 'rare', 'levelUp', 'questDone', 'dayComplete',
  'correct', 'wrong', 'hint', 'cardFlip', 'matchPair',
  'typewriter', 'talkOpen', 'letter',
  'whoosh', 'balloon', 'splash', 'treeShake', 'fruitDrop', 'water', 'butterfly',
  'pinataHit', 'pinataBreak', 'chime', 'notification', 'unlock', 'gift', 'sticker',
  'bubble', 'magic', 'drink',
  'page', 'bookOpen', 'bookClose', 'popUp', 'giggle',
  'curtain', 'projector', 'leader', 'popcorn',
  'teehee', 'rustle', 'found', 'dig',
  ...RIDE_SFX_NAMES,
  ...SECRET_SFX,
  ...GEODE_SFX,
  'raceCount', 'raceGo', 'raceBolt', 'raceFull', 'raceTurbo', 'racePad', 'raceJump', 'raceLand', 'raceBump', 'raceRight', 'raceWrong', 'raceLap', 'racePass', 'raceFinish',
  ...BOWL_SFX,
  ...LIGHT_SFX,
  ...AGUA_SFX,
  ...GIFT_SFX,
  ...VISITOR_SFX,
  'stamp',
] as const;

export type SfxName = (typeof SFX_NAMES)[number];

export interface SfxOpts {
  /** Frequency ratio: 1 = normal, 2 ** (n / 12) = n semitones up. Clamped to 0.25..4. */
  pitch?: number;
  /** Linear gain multiplier (default 1). */
  gain?: number;
}

/** What a recipe receives. `t` is the start time, `p` the pitch ratio. */
interface Cue {
  ctx: BaseAudioContext;
  out: AudioNode;
  t: number;
  p: number;
}

type Recipe = (c: Cue) => number;

/** Play `inst` at midi note `m` (pitch-shifted), `dt` seconds after the cue start. */
function n(c: Cue, inst: Instrument, m: number, dt: number, dur: number, gain: number, pan?: number): number {
  // m <= 0: percussion at its own default pitch.
  return inst(c.ctx, c.out, { freq: m > 0 ? midiToFreq(m) * c.p : 0, time: c.t + dt, dur, gain, pan });
}

/** Several notes in sequence: [midi, dt] pairs. */
function run(c: Cue, inst: Instrument, notes: Array<[number, number]>, dur: number, gain: number, spread = 0): number {
  let end = c.t;
  notes.forEach(([m, dt], i) => {
    const pan = spread ? (i / Math.max(1, notes.length - 1) - 0.5) * spread : undefined;
    end = Math.max(end, n(c, inst, m, dt, dur, gain, pan));
  });
  return end;
}

function chord(c: Cue, inst: Instrument, notes: number[], dt: number, dur: number, gain: number, strum = 0): number {
  let end = c.t;
  notes.forEach((m, i) => { end = Math.max(end, n(c, inst, m, dt + i * strum, dur, gain)); });
  return end;
}

let stepFlip = false;

// MIDI reference: C4 = 60, C5 = 72, C6 = 84.
const RECIPES: Record<SfxName, Recipe> = {
  // ── UI ──
  tap: (c) => n(c, marimba, 84, 0, 0.1, 0.5),
  toggle: (c) => run(c, marimba, [[79, 0], [86, 0.05]], 0.1, 0.42),
  open: (c) => Math.max(
    run(c, marimba, [[72, 0], [76, 0.045], [79, 0.09]], 0.15, 0.38),
    noiseSweep(c.ctx, c.out, { freq: 500, to: 1600, time: c.t, dur: 0.16, gain: 0.08 }),
  ),
  close: (c) => Math.max(
    run(c, marimba, [[79, 0], [76, 0.045], [72, 0.09]], 0.15, 0.36),
    noiseSweep(c.ctx, c.out, { freq: 1500, to: 450, time: c.t, dur: 0.16, gain: 0.07 }),
  ),
  tabSwitch: (c) => Math.max(n(c, marimba, 81, 0, 0.1, 0.4), n(c, woodblock, 0, 0, 0.05, 0.08)),
  error: (c) => run(c, softPluck, [[64, 0], [60, 0.13]], 0.16, 0.3),
  success: (c) => run(c, musicBox, [[72, 0], [76, 0.07], [79, 0.14], [84, 0.21]], 0.3, 0.36, 0.5),

  // ── movement ──
  step: (c) => {
    stepFlip = !stepFlip;
    const r = (stepFlip ? 1 : 0.88) * (0.96 + Math.random() * 0.08);
    const cc = { ...c, p: c.p * r };
    return Math.max(
      noiseSweep(c.ctx, c.out, { freq: 900 * cc.p, to: 380 * cc.p, time: c.t, dur: 0.07, gain: 0.32, q: 1.1, attack: 0.006 }),
      n(cc, softKick, 0, 0, 0.06, 0.12),
    );
  },
  jump: (c) => glide(c.ctx, c.out, { freq: 330 * c.p, to: 700 * c.p, time: c.t, dur: 0.16, gain: 0.26, type: 'triangle' }),
  land: (c) => Math.max(
    softKick(c.ctx, c.out, { freq: 150 * c.p, time: c.t, dur: 0.15, gain: 0.5 }),
    noiseSweep(c.ctx, c.out, { freq: 700, to: 250, time: c.t, dur: 0.12, gain: 0.25, attack: 0.008 }),
  ),

  // ── rewards ──
  collect: (c) => run(c, glock, [[84, 0], [91, 0.07]], 0.3, 0.3),
  pearl: (c) => Math.max(
    run(c, glock, [[86, 0], [91, 0.05], [95, 0.1]], 0.4, 0.24, 0.6),
    glide(c.ctx, c.out, { freq: 700 * c.p, to: 1400 * c.p, time: c.t, dur: 0.12, gain: 0.08 }),
  ),
  star: (c) => Math.max(
    run(c, glock, [[84, 0], [88, 0.06], [91, 0.12], [96, 0.18]], 0.6, 0.24, 0.8),
    chord(c, pad, [72, 76, 79], 0, 0.3, 0.05),
  ),
  heart: (c) => Math.max(
    run(c, softPluck, [[76, 0], [81, 0.12]], 0.4, 0.36),
    chord(c, pad, [69, 73, 76], 0.05, 0.35, 0.05),
  ),
  xp: (c) => run(c, marimba, [[72, 0], [74, 0.035], [76, 0.07], [79, 0.105], [81, 0.14]], 0.12, 0.28),
  equip: (c) => Math.max(
    run(c, softPluck, [[67, 0], [74, 0.08]], 0.3, 0.34),
    noiseSweep(c.ctx, c.out, { freq: 400, to: 1800, time: c.t, dur: 0.22, gain: 0.1 }),
  ),
  buy: (c) => Math.max(
    n(c, woodblock, 0, 0, 0.05, 0.22),
    run(c, glock, [[79, 0.05], [84, 0.12]], 0.4, 0.3),
  ),
  sell: (c) => Math.max(
    n(c, woodblock, 0, 0, 0.05, 0.22),
    run(c, glock, [[84, 0.05], [79, 0.12]], 0.4, 0.28),
  ),

  // ── gift boxes ──
  boxShake: (c) => {
    let end = c.t;
    [0, 0.09, 0.18, 0.3].forEach((dt, i) => {
      const f = (i % 2 ? 760 : 640) * c.p;
      end = Math.max(end, woodblock(c.ctx, c.out, { freq: f, time: c.t + dt, dur: 0.05, gain: 0.28, pan: i % 2 ? 0.3 : -0.3 }));
      end = Math.max(end, shaker(c.ctx, c.out, { freq: 0, time: c.t + dt + 0.01, dur: 0.05, gain: 0.3 }));
    });
    return end;
  },
  boxOpen: (c) => Math.max(
    run(c, glock, [[72, 0], [74, 0.06], [76, 0.12], [79, 0.18], [81, 0.24], [84, 0.3], [88, 0.36], [91, 0.42]], 0.5, 0.2, 1),
    chord(c, pad, [60, 67, 72, 76], 0, 0.5, 0.05),
    noiseSweep(c.ctx, c.out, { freq: 600, to: 3000, time: c.t, dur: 0.45, gain: 0.06 }),
  ),
  rare: (c) => Math.max(
    chord(c, pad, [60, 64, 67, 71, 74], 0, 1.1, 0.055),
    run(c, glock, [[84, 0.05], [88, 0.13], [91, 0.21], [95, 0.29], [96, 0.37]], 0.8, 0.18, 1.2),
    run(c, musicBox, [[79, 0.55], [83, 0.75], [84, 0.95]], 1, 0.26),
    n(c, softBass, 48, 0, 1.1, 0.25),
  ),
  levelUp: (c) => {
    const s = 0.09;
    return Math.max(
      run(c, marimba, [[67, 0], [72, s], [76, 2 * s], [79, 3 * s]], 0.2, 0.34),
      chord(c, softPluck, [64, 67, 72], 4 * s, 0.6, 0.2, 0.012),
      chord(c, glock, [84, 88, 91], 4 * s, 0.8, 0.14, 0.03),
      n(c, softBass, 48, 4 * s, 0.6, 0.3),
      n(c, softKick, 0, 4 * s, 0.1, 0.25),
    );
  },
  questDone: (c) => {
    const e = 0.11; // eighth note at ~136 bpm
    return Math.max(
      run(c, marimba, [[67, 0], [72, e], [74, 2 * e], [76, 3 * e], [74, 4 * e], [76, 5 * e]], 0.25, 0.34),
      n(c, marimba, 79, 6 * e, 0.4, 0.38),
      chord(c, softPluck, [60, 64, 67], 0, 0.3, 0.16, 0.01),
      chord(c, softPluck, [62, 67, 71], 4 * e, 0.2, 0.15, 0.01),
      chord(c, softPluck, [64, 67, 72], 6 * e, 0.5, 0.18, 0.01),
      n(c, softBass, 48, 0, 0.4, 0.28),
      n(c, softBass, 43, 4 * e, 0.2, 0.26),
      n(c, softBass, 48, 6 * e, 0.5, 0.3),
      n(c, glock, 84, 6 * e, 0.5, 0.14),
    );
  },
  dayComplete: (c) => {
    const e = 0.125; // eighth at 120 bpm
    const mel: Array<[number, number]> = [
      [72, 0], [76, 1], [79, 2], [81, 3], [79, 4], [76, 5],
      [77, 6], [81, 7], [84, 8], [83, 9], [79, 10], [74, 11],
    ];
    let end = run(c, marimba, mel.map(([m, i]) => [m, i * e] as [number, number]), 0.25, 0.3);
    end = Math.max(end, run(c, musicBox, [[84, 12 * e], [88, 13 * e], [91, 14 * e]], 0.6, 0.28));
    const chords: Array<[number[], number, number]> = [
      [[60, 64, 67], 48, 0], [[60, 65, 69], 53, 6], [[62, 67, 71], 55, 9], [[64, 67, 72], 48, 12],
    ];
    for (const [notes, bass, step] of chords) {
      const last = step === 12;
      end = Math.max(end, chord(c, softPluck, notes, step * e, last ? 1 : 0.5, 0.13, 0.012));
      end = Math.max(end, n(c, softBass, bass, step * e, last ? 1 : 0.6, 0.26));
      end = Math.max(end, chord(c, pad, notes, step * e, last ? 1.2 : 0.7, 0.035));
    }
    end = Math.max(end, run(c, glock, [[96, 12 * e], [91, 12.5 * e], [96, 15 * e]], 0.8, 0.1, 1));
    for (let i = 0; i < 12; i += 2) end = Math.max(end, n(c, shaker, 0, (i + 1) * e, 0.05, 0.14));
    end = Math.max(end, n(c, softKick, 0, 0, 0.1, 0.2), n(c, softKick, 0, 12 * e, 0.1, 0.24));
    return end;
  },

  // ── lessons ──
  correct: (c) => run(c, musicBox, [[79, 0], [84, 0.07]], 0.35, 0.36),
  wrong: (c) => Math.max(
    glide(c.ctx, c.out, { freq: 247 * c.p, to: 196 * c.p, time: c.t, dur: 0.28, gain: 0.22, type: 'triangle', attack: 0.02 }),
    n(c, softBass, 43, 0.02, 0.2, 0.14),
  ),
  hint: (c) => run(c, glock, [[81, 0], [86, 0.12]], 0.35, 0.24),
  cardFlip: (c) => Math.max(
    noiseSweep(c.ctx, c.out, { freq: 2400 * c.p, to: 900 * c.p, time: c.t, dur: 0.07, gain: 0.22, attack: 0.01 }),
    n(c, marimba, 79, 0.03, 0.08, 0.16),
  ),
  matchPair: (c) => Math.max(
    chord(c, musicBox, [84, 88], 0, 0.4, 0.22),
    n(c, glock, 91, 0.1, 0.5, 0.22),
  ),

  // ── dialogue ──
  typewriter: (c) => glide(c.ctx, c.out, { freq: 520 * c.p, to: 560 * c.p, time: c.t, dur: 0.045, gain: 0.16, type: 'triangle', attack: 0.004 }),
  talkOpen: (c) => Math.max(
    glide(c.ctx, c.out, { freq: 330 * c.p, to: 520 * c.p, time: c.t, dur: 0.12, gain: 0.2 }),
    n(c, softPluck, 79, 0.08, 0.2, 0.26),
  ),
  letter: (c) => Math.max(
    noiseSweep(c.ctx, c.out, { freq: 1800, to: 700, time: c.t, dur: 0.18, gain: 0.14 }),
    run(c, glock, [[79, 0.12], [88, 0.22]], 0.5, 0.24),
  ),

  // ── world ──
  whoosh: (c) => noiseSweep(c.ctx, c.out, { freq: 300 * c.p, to: 1800 * c.p, time: c.t, dur: 0.42, gain: 0.34, q: 1.4, attack: 0.2 }),
  balloon: (c) => Math.max(
    glide(c.ctx, c.out, { freq: 392 * c.p, to: 880 * c.p, time: c.t, dur: 0.85, gain: 0.18, attack: 0.08 }),
    noiseSweep(c.ctx, c.out, { freq: 400, to: 1500, time: c.t, dur: 0.8, gain: 0.12, attack: 0.3 }),
    run(c, glock, [[84, 0.5], [91, 0.65]], 0.4, 0.14),
  ),
  splash: (c) => {
    let end = noiseSweep(c.ctx, c.out, { freq: 1600 * c.p, to: 400 * c.p, time: c.t, dur: 0.38, gain: 0.34, q: 0.8, attack: 0.012 });
    [0.08, 0.15, 0.24].forEach((dt, i) => {
      end = Math.max(end, glide(c.ctx, c.out, { freq: (420 + i * 130) * c.p, to: (900 + i * 200) * c.p, time: c.t + dt, dur: 0.06, gain: 0.12, attack: 0.005 }));
    });
    return end;
  },
  treeShake: (c) => {
    let end = c.t;
    for (let i = 0; i < 7; i++) {
      const dt = i * 0.065 + (i % 2) * 0.012;
      end = Math.max(end, noiseSweep(c.ctx, c.out, { freq: 1500 + (i % 3) * 300, to: 900, time: c.t + dt, dur: 0.12, gain: 0.5 * (1 - i * 0.08), q: 1.1, attack: 0.025, pan: i % 2 ? 0.35 : -0.35 }));
    }
    return end;
  },
  fruitDrop: (c) => Math.max(
    glide(c.ctx, c.out, { freq: 620 * c.p, to: 300 * c.p, time: c.t, dur: 0.12, gain: 0.22, attack: 0.004 }),
    softKick(c.ctx, c.out, { freq: 160 * c.p, time: c.t + 0.1, dur: 0.1, gain: 0.34 }),
  ),
  water: (c) => {
    let end = c.t;
    [0, 0.07, 0.16, 0.22, 0.33].forEach((dt, i) => {
      const f = (380 + ((i * 173) % 400)) * c.p;
      end = Math.max(end, glide(c.ctx, c.out, { freq: f, to: f * 1.9, time: c.t + dt, dur: 0.07, gain: 0.15, attack: 0.006, pan: (i % 3 - 1) * 0.3 }));
    });
    return end;
  },
  butterfly: (c) => {
    let end = c.t;
    [88, 91, 88, 93, 91].forEach((m, i) => {
      end = Math.max(end, n(c, glock, m, i * 0.075, 0.2, 0.11 + (i % 2) * 0.03, (i % 2 ? 0.4 : -0.4)));
    });
    return end;
  },
  pinataHit: (c) => Math.max(
    softKick(c.ctx, c.out, { freq: 170 * c.p, time: c.t, dur: 0.12, gain: 0.5 }),
    woodblock(c.ctx, c.out, { freq: 560 * c.p, time: c.t, dur: 0.05, gain: 0.22 }),
    shaker(c.ctx, c.out, { freq: 0, time: c.t + 0.02, dur: 0.05, gain: 0.32 }),
  ),
  pinataBreak: (c) => {
    let end = Math.max(
      softKick(c.ctx, c.out, { freq: 150 * c.p, time: c.t, dur: 0.15, gain: 0.5 }),
      noiseSweep(c.ctx, c.out, { freq: 2000, to: 500, time: c.t, dur: 0.35, gain: 0.22, attack: 0.01 }),
      chord(c, pad, [60, 64, 67, 72], 0.05, 0.9, 0.04),
    );
    const fall = [96, 93, 91, 88, 86, 84, 81, 79, 76, 72];
    fall.forEach((m, i) => {
      end = Math.max(end, n(c, i % 2 ? marimba : glock, m, 0.08 + i * 0.06, 0.3, i % 2 ? 0.22 : 0.14, (i % 3 - 1) * 0.5));
    });
    return end;
  },
  chime: (c) => run(c, musicBox, [[79, 0], [84, 0.18], [88, 0.36], [91, 0.6]], 1.2, 0.26, 0.8),
  notification: (c) => run(c, musicBox, [[86, 0], [91, 0.11]], 0.5, 0.28),
  unlock: (c) => {
    let end = chord(c, pad, [60, 67, 72, 76], 0, 1.6, 0.05);
    end = Math.max(end, n(c, softBass, 48, 0, 1.6, 0.22));
    end = Math.max(end, run(c, flute, [[72, 0.15], [74, 0.45], [79, 0.75]], 0.3, 0.18));
    end = Math.max(end, n(c, flute, 84, 1.05, 0.8, 0.2));
    end = Math.max(end, run(c, glock, [[84, 1.05], [88, 1.13], [91, 1.21], [96, 1.29]], 0.8, 0.13, 1));
    return end;
  },
  gift: (c) => Math.max(
    run(c, softPluck, [[67, 0], [72, 0.07], [76, 0.14], [79, 0.21]], 0.35, 0.26),
    n(c, glock, 88, 0.28, 0.6, 0.2),
  ),
  sticker: (c) => Math.max(
    glide(c.ctx, c.out, { freq: 900 * c.p, to: 420 * c.p, time: c.t, dur: 0.05, gain: 0.26, attack: 0.003 }),
    n(c, glock, 88, 0.05, 0.4, 0.2),
  ),

  // ── potions ──
  /** Three bubbles come up through something thick and pop. */
  bubble: (c) => {
    let end = c.t;
    [[210, 0], [290, 0.09], [250, 0.2]].forEach(([f, dt], i) => {
      end = Math.max(end, glide(c.ctx, c.out, { freq: f! * c.p, to: f! * 2.7 * c.p, time: c.t + dt!, dur: 0.11, gain: 0.24 - i * 0.04, attack: 0.008, pan: (i - 1) * 0.3 }));
    });
    return end;
  },
  /** The magic word: a soft breath, a pad that opens and stars running up. */
  magic: (c) => Math.max(
    noiseSweep(c.ctx, c.out, { freq: 500 * c.p, to: 4200 * c.p, time: c.t, dur: 0.75, gain: 0.13, q: 1.2, attack: 0.35 }),
    chord(c, pad, [62, 69, 74, 78], 0.05, 1.3, 0.05),
    run(c, glock, [[74, 0.1], [78, 0.18], [81, 0.26], [86, 0.34], [90, 0.42], [93, 0.5], [98, 0.6]], 0.7, 0.16, 1),
    run(c, musicBox, [[86, 0.72], [93, 0.86]], 1, 0.2, 0.8),
  ),
  /** Glug, glug, glug… and a tingle. */
  drink: (c) => {
    let end = c.t;
    [0, 0.17, 0.33].forEach((dt, i) => {
      const f = (330 - i * 26) * c.p;
      end = Math.max(end, glide(c.ctx, c.out, { freq: f, to: f * 0.52, time: c.t + dt, dur: 0.1, gain: 0.3, attack: 0.012 }));
      end = Math.max(end, glide(c.ctx, c.out, { freq: f * 0.6, to: f * 1.5, time: c.t + dt + 0.085, dur: 0.05, gain: 0.14, attack: 0.006 }));
    });
    return Math.max(end, run(c, glock, [[81, 0.58], [86, 0.66], [90, 0.74], [93, 0.82]], 0.6, 0.16, 1));
  },

  // ── Biblioteca Mágica ──
  /** A leaf turns: the paper lifts, swishes over and lands. */
  page: (c) => Math.max(
    noiseSweep(c.ctx, c.out, { freq: 900 * c.p, to: 5200 * c.p, time: c.t, dur: 0.26, gain: 0.2, q: 0.8, attack: 0.09 }),
    noiseSweep(c.ctx, c.out, { freq: 3400 * c.p, to: 700 * c.p, time: c.t + 0.22, dur: 0.2, gain: 0.15, q: 0.9, attack: 0.02 }),
    n(c, softKick, 0, 0.36, 0.1, 0.1),
  ),
  /** A thick book lands on a cloud and opens: a soft thud, the pages, and a little light coming out. */
  bookOpen: (c) => Math.max(
    n(c, softKick, 0, 0, 0.2, 0.36),
    noiseSweep(c.ctx, c.out, { freq: 700 * c.p, to: 3600 * c.p, time: c.t + 0.08, dur: 0.42, gain: 0.15, q: 0.8, attack: 0.16 }),
    chord(c, pad, [60, 67, 74], 0.2, 1.1, 0.045),
    run(c, glock, [[79, 0.34], [84, 0.44], [86, 0.54], [91, 0.66]], 0.8, 0.13, 1),
  ),
  bookClose: (c) => Math.max(
    noiseSweep(c.ctx, c.out, { freq: 3000 * c.p, to: 500 * c.p, time: c.t, dur: 0.26, gain: 0.15, q: 0.8, attack: 0.03 }),
    n(c, softKick, 0, 0.2, 0.2, 0.36),
    n(c, musicBox, 72, 0.28, 0.6, 0.12),
  ),
  /** The scene stands up: little paper steps going up. */
  popUp: (c) => Math.max(
    run(c, marimba, [[64, 0], [69, 0.07], [71, 0.14], [76, 0.22], [81, 0.31]], 0.18, 0.16, 0.6),
    noiseSweep(c.ctx, c.out, { freq: 1500 * c.p, to: 4600 * c.p, time: c.t, dur: 0.34, gain: 0.06, q: 1.2, attack: 0.1 }),
  ),
  /** Velvet curtains on their rail: a long soft brush and the little rings. */
  curtain: (c) => {
    const end = Math.max(
      noiseSweep(c.ctx, c.out, { freq: 420 * c.p, to: 1500 * c.p, time: c.t, dur: 1.35, gain: 0.17, q: 0.5, attack: 0.5 }),
      noiseSweep(c.ctx, c.out, { freq: 1900 * c.p, to: 900 * c.p, time: c.t + 0.25, dur: 1.0, gain: 0.05, q: 0.7, attack: 0.4 }),
    );
    for (let i = 0; i < 6; i++) n(c, glock, 96 + (i % 3) * 2, 0.12 + i * 0.17, 0.12, 0.018, i % 2 ? 0.4 : -0.4);
    return Math.max(end, n(c, softKick, 0, 1.25, 0.2, 0.2));
  },
  /** The projector starts: a click and its quick soft purr. */
  projector: (c) => {
    let end = n(c, woodblock, 0, 0, 0.06, 0.2);
    for (let i = 0; i < 30; i++) end = Math.max(end, n(c, shaker, 0, 0.12 + i * 0.075, 0.03, 0.05 * Math.min(1, (30 - i) / 10) * (i % 2 ? 0.7 : 1)));
    return end;
  },
  /** 3, 2, 1. */
  leader: (c) => Math.max(n(c, marimba, 76, 0, 0.16, 0.2), n(c, softKick, 0, 0, 0.12, 0.16)),
  /** A crunchy mouthful. */
  popcorn: (c) => {
    let end = c.t;
    [0, 0.05, 0.15, 0.2, 0.34, 0.38, 0.5].forEach((dt, i) => {
      end = Math.max(end, noiseSweep(c.ctx, c.out, { freq: (2600 + (i * 677) % 1500) * c.p, to: 1300 * c.p, time: c.t + dt, dur: 0.045, gain: 0.2 - i * 0.012, q: 1.6, attack: 0.002, pan: i % 2 ? 0.15 : -0.15 }));
    });
    return Math.max(end, n(c, woodblock, 0, 0.02, 0.04, 0.05));
  },
  /** A runaway book laughs and gets away. */
  giggle: (c) => {
    let end = c.t;
    [[880, 0], [1040, 0.1], [930, 0.2], [1180, 0.31]].forEach(([f, dt], i) => {
      end = Math.max(end, glide(c.ctx, c.out, { freq: f! * c.p, to: f! * 1.22 * c.p, time: c.t + dt!, dur: 0.08, gain: 0.15, attack: 0.012, pan: (i % 2 ? 0.25 : -0.25) }));
    });
    return Math.max(end, noiseSweep(c.ctx, c.out, { freq: 700 * c.p, to: 2600 * c.p, time: c.t + 0.36, dur: 0.4, gain: 0.14, q: 0.9, attack: 0.12 }));
  },
  /** Escondidas: somebody in hiding tries not to laugh (a little "ji, ji, ji" behind a paw). */
  teehee: (c) => {
    let end = c.t;
    [[820, 0], [900, 0.11], [840, 0.21], [1010, 0.34], [930, 0.43]].forEach(([f, dt], i) => {
      end = Math.max(end, glide(c.ctx, c.out, { freq: f! * c.p, to: f! * 1.16 * c.p, time: c.t + dt!, dur: 0.07, gain: 0.17 - i * 0.018, attack: 0.014, type: 'triangle', pan: i % 2 ? 0.2 : -0.2 }));
    });
    return end;
  },
  /** Escondidas: leaves move where somebody hides. */
  rustle: (c) => {
    let end = c.t;
    [0, 0.07, 0.12, 0.21].forEach((dt, i) => {
      end = Math.max(end, noiseSweep(c.ctx, c.out, { freq: (2300 - i * 260) * c.p, to: 1100 * c.p, time: c.t + dt, dur: 0.1, gain: 0.34 * (1 - i * 0.16), q: 1.2, attack: 0.02, pan: i % 2 ? 0.3 : -0.3 }));
    });
    return end;
  },
  /** Escondidas: found! A hop and a bright little fanfare. */
  found: (c) => Math.max(
    glide(c.ctx, c.out, { freq: 380 * c.p, to: 860 * c.p, time: c.t, dur: 0.15, gain: 0.2, type: 'triangle' }),
    run(c, marimba, [[79, 0.1], [84, 0.17], [88, 0.24]], 0.2, 0.34, 0.4),
    run(c, glock, [[91, 0.31], [96, 0.38]], 0.45, 0.2, 0.6),
  ),
  /** Mapas del tesoro: the shovel comes down (a round thump) and the sand rains back. */
  dig: (c) => Math.max(
    noiseSweep(c.ctx, c.out, { freq: 1100 * c.p, to: 2100 * c.p, time: c.t, dur: 0.12, gain: 0.08, q: 0.8, attack: 0.08 }),
    softKick(c.ctx, c.out, { freq: 128 * c.p, time: c.t + 0.13, dur: 0.2, gain: 0.62 }),
    noiseSweep(c.ctx, c.out, { freq: 1700 * c.p, to: 480 * c.p, time: c.t + 0.13, dur: 0.15, gain: 0.36, q: 0.7, attack: 0.006 }),
    noiseSweep(c.ctx, c.out, { freq: 3000 * c.p, to: 1900 * c.p, time: c.t + 0.27, dur: 0.26, gain: 0.08, q: 0.9, attack: 0.06 }),
  ),

  // ── paseos and building site (./rides) ──
  ...RIDE_RECIPES,

  // ── Secretos (sfxSecrets.ts) ──
  ...SECRET_RECIPES,

  // ── Geodas (sfxGeodes.ts) ──
  ...GEODE_RECIPES,

  // ── Boliche de Cuarzo (crystals.ts) ──
  ...BOWL_RECIPES,

  // ── the light nobody sees (sfxLight.ts) ──
  ...LIGHT_RECIPES,

  // ── Puesto de Aguas Frescas (aguas.ts) ──
  ...AGUA_RECIPES,

  // ── Regalos (sfxGifts.ts) ──
  ...GIFT_RECIPES,
  // ── who crosses the sky (sfxVisitors.ts) ──
  ...VISITOR_RECIPES,

  // ── the English passport ──
  /** The rubber stamp comes down: its wood, the paper under it, and far away two happy notes. Heard many times: small, and never twice the same. */
  stamp: (c) => {
    const p = 0.96 + Math.random() * 0.08, [a, b] = [[76, 81], [79, 84], [74, 79]][Math.floor(Math.random() * 3)]!;
    return Math.max(
      softKick(c.ctx, c.out, { freq: 150 * p * c.p, time: c.t, dur: 0.12, gain: 0.3 }),
      woodblock(c.ctx, c.out, { freq: 310 * p * c.p, time: c.t + 0.003, dur: 0.05, gain: 0.2 }),
      noiseSweep(c.ctx, c.out, { freq: 1200 * p, to: 520, time: c.t, dur: 0.09, gain: 0.34, q: 0.8, attack: 0.006 }),
      noiseSweep(c.ctx, c.out, { freq: 1500 * p, to: 2300, time: c.t + 0.13, dur: 0.1, gain: 0.07, q: 0.9, attack: 0.05 }),
      n(c, marimba, a!, 0.15, 0.2, 0.09, -0.2), n(c, marimba, b!, 0.235, 0.25, 0.08, 0.2),
    );
  },

  // ── Carrera de Planetitas ── (the bolt, the bump and the pad play again and again: short and soft)
  raceCount: (c) => Math.max(n(c, marimba, 72, 0, 0.22, 0.5), n(c, woodblock, 0, 0, 0.05, 0.14)),
  raceGo: (c) => Math.max(
    chord(c, marimba, [72, 76, 79, 84], 0, 0.34, 0.24, 0.018),
    run(c, glock, [[91, 0.06], [96, 0.13]], 0.5, 0.18, 0.5),
    noiseSweep(c.ctx, c.out, { freq: 420, to: 1900, time: c.t, dur: 0.34, gain: 0.12, attack: 0.05 }),
  ),
  raceBolt: (c) => Math.max(n(c, glock, 79, 0, 0.18, 0.2), n(c, marimba, 79, 0, 0.09, 0.2)),
  raceFull: (c) => Math.max(
    run(c, glock, [[79, 0], [83, 0.05], [86, 0.1], [91, 0.15], [95, 0.2]], 0.42, 0.19, 0.7),
    chord(c, pad, [67, 71, 74], 0.05, 0.4, 0.05),
  ),
  raceTurbo: (c) => Math.max(
    noiseSweep(c.ctx, c.out, { freq: 260, to: 2100, time: c.t, dur: 0.62, gain: 0.34, q: 0.7, attack: 0.16 }),
    glide(c.ctx, c.out, { freq: 196 * c.p, to: 588 * c.p, time: c.t, dur: 0.46, gain: 0.13, type: 'triangle', attack: 0.06 }),
    run(c, glock, [[86, 0.2], [91, 0.27], [98, 0.34]], 0.4, 0.12, 0.8),
  ),
  racePad: (c) => Math.max(
    glide(c.ctx, c.out, { freq: 330 * c.p, to: 760 * c.p, time: c.t, dur: 0.2, gain: 0.13, type: 'triangle', attack: 0.03 }),
    noiseSweep(c.ctx, c.out, { freq: 700, to: 1900, time: c.t, dur: 0.22, gain: 0.14, attack: 0.05 }),
  ),
  raceJump: (c) => Math.max(
    glide(c.ctx, c.out, { freq: 262 * c.p, to: 880 * c.p, time: c.t, dur: 0.34, gain: 0.2, type: 'triangle', attack: 0.02 }),
    glide(c.ctx, c.out, { freq: 524 * c.p, to: 1760 * c.p, time: c.t + 0.02, dur: 0.32, gain: 0.04 }),
  ),
  raceLand: (c) => Math.max(
    softKick(c.ctx, c.out, { freq: 118 * c.p, time: c.t, dur: 0.2, gain: 0.52 }),
    noiseSweep(c.ctx, c.out, { freq: 620, to: 230, time: c.t, dur: 0.15, gain: 0.2, attack: 0.012 }),
  ),
  /** A rubber "boing": down a little and up again, never a crash. */
  raceBump: (c) => Math.max(
    glide(c.ctx, c.out, { freq: 250 * c.p, to: 150 * c.p, time: c.t, dur: 0.09, gain: 0.26, type: 'triangle', attack: 0.008 }),
    glide(c.ctx, c.out, { freq: 160 * c.p, to: 330 * c.p, time: c.t + 0.08, dur: 0.17, gain: 0.2, type: 'triangle', attack: 0.012 }),
    softKick(c.ctx, c.out, { freq: 104 * c.p, time: c.t, dur: 0.12, gain: 0.26 }),
  ),
  raceRight: (c) => Math.max(
    run(c, marimba, [[79, 0], [83, 0.065], [86, 0.13]], 0.16, 0.32),
    run(c, glock, [[91, 0.13], [95, 0.2]], 0.42, 0.17, 0.5),
  ),
  raceWrong: (c) => run(c, softPluck, [[67, 0], [64, 0.13]], 0.24, 0.27),
  raceLap: (c) => Math.max(run(c, glock, [[86, 0], [91, 0.09], [86, 0.18], [94, 0.27]], 0.42, 0.18, 0.6), chord(c, softPluck, [67, 71, 74], 0, 0.3, 0.14, 0.02)),
  racePass: (c) => run(c, marimba, [[74, 0], [79, 0.06], [83, 0.12]], 0.13, 0.26),
  /** Home! Up the chord, a breath, and the last one held. */
  raceFinish: (c) => Math.max(
    run(c, marimba, [[67, 0], [71, 0.11], [74, 0.22], [79, 0.33], [76, 0.52], [79, 0.63]], 0.22, 0.36, 0.4),
    chord(c, musicBox, [79, 83, 86, 91], 0.8, 1, 0.17, 0.03),
    chord(c, pad, [55, 62, 67, 71], 0.8, 1, 0.07),
    run(c, glock, [[95, 0.92], [98, 1], [103, 1.08]], 0.6, 0.11, 0.8),
  ),
};

/** Per-sfx level trims (set by measurement: see the audio lab). */
const LEVEL: Partial<Record<SfxName, number>> = {
  toggle: 0.75, open: 0.72, close: 0.72, cardFlip: 1.6, step: 1.5, typewriter: 3.6, jump: 1.25, land: 1.3,
  whoosh: 1.9, splash: 2, water: 1.6, xp: 0.72, buy: 0.8, sell: 0.85, correct: 0.8, success: 0.8,
  wrong: 0.85, questDone: 0.8, dayComplete: 0.8, levelUp: 0.82, rare: 0.85, unlock: 0.88, boxShake: 1.3, treeShake: 2.4, rustle: 1.9,
  ...SECRET_LEVEL, ...GEODE_LEVEL, ...BOWL_LEVEL, ...LIGHT_LEVEL, ...AGUA_LEVEL, ...GIFT_LEVEL, ...VISITOR_LEVEL,
  raceCount: 0.75, raceBolt: 0.5, racePad: 1.4, raceWrong: 1.2,
  stamp: 1.9,
};

/** Jingles that push the music down while they play: [duck amount, extra ms]. */
const DUCKS: Partial<Record<SfxName, number>> = {
  levelUp: 0.55, questDone: 0.55, dayComplete: 0.65, rare: 0.55, unlock: 0.6, raceFinish: 0.6, boxOpen: 0.35, pinataBreak: 0.4,
  ...SECRET_DUCKS, ...GEODE_DUCKS, ...BOWL_DUCKS, ...LIGHT_DUCKS, ...GIFT_DUCKS,
};

/** Schedule `name` on any context. Returns the time it ends (before reverb tail). */
export function renderSfxInto(ctx: BaseAudioContext, dest: AudioNode, name: SfxName, time: number, opts?: SfxOpts): number {
  const recipe = RECIPES[name];
  if (!recipe) return time;
  const p = Math.min(4, Math.max(0.25, opts?.pitch ?? 1));
  const out = ctx.createGain();
  out.gain.value = Math.max(0, (opts?.gain ?? 1) * (LEVEL[name] ?? 1));
  out.connect(dest);
  const end = recipe({ ctx, out, t: time, p });
  audioClockTimer(ctx, end + 0.05, () => out.disconnect());
  return end;
}

// ───────────────────────────── live playback ─────────────────────────────

const RATE_LIMIT_MS = 35;
const MAX_LIVE = 12;
const lastPlayed = new Map<SfxName, number>();
let live = 0;

export function isSfxName(x: string): x is SfxName {
  return (SFX_NAMES as readonly string[]).includes(x);
}

export function playSfx(name: SfxName, opts?: SfxOpts): void {
  try {
    if (!canPlay()) return;
    const g = getGraph();
    if (!g || !RECIPES[name]) return;
    const nowMs = performance.now();
    const last = lastPlayed.get(name);
    if (last !== undefined && nowMs - last < RATE_LIMIT_MS) return;
    // Bounded polyphony: under a storm of sounds, drop the small ones first.
    if (live >= MAX_LIVE && !DUCKS[name]) return;
    lastPlayed.set(name, nowMs);
    const ctx = g.ctx;
    const t = ctx.currentTime + 0.005;
    live++;
    const end = renderSfxInto(ctx, g.sfx, name, t, opts);
    audioClockTimer(ctx, end, () => { live = Math.max(0, live - 1); });
    const d = DUCKS[name];
    if (d) duck(d, (end - t) * 1000 + 150);
  } catch {
    // Audio must never break the game.
  }
}
