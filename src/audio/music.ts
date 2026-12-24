// Music: hand-composed loops stored as compact note data, played by a look-ahead scheduler.
//
// Notation (all original melodies, written for Shimu):
//   melody tokens  "c5:3"  note c5 lasting 3 eighths (default 2 = a quarter)
//                  "bb4" "f#5"  flats/sharps;  "r:2" rest;  "_:4" extend previous note
//                  suffix "~"  ornament (grace note) on alternate passes
//                  suffix "?"  note left out on alternate passes (sparser variation)
//   bars separated by "|"; chords per bar ("F | C/E | Gm7 C7"): two chords split the bar.
//   form: section letters, e.g. "AABA".
//
// Every pass through the loop changes a little: ornaments vs. plain, sparser melody, the lead
// moving to another instrument every third pass, a doubling part on some passes, percussion
// resting for half a loop every fourth pass. The scheduler computes every event time from the
// track start and an integer pass count, so it never drifts; after the timer was throttled it
// jumps to "now" instead of playing the missed notes in a pile.

import { getContext, getGraph, glideParam, isRunning, onEngineChange } from './engine';
import { INSTRUMENTS, type InstrumentName, midiToFreq } from './instruments';

export const MUSIC_TRACKS = [
  'title', 'home_day', 'home_evening', 'home_night', 'shop', 'lesson', 'festive', 'balloon_ride', 'coral', 'bosque', 'cumbre', 'wheel', 'race', 'race_last', 'laguna', 'laguna_night', 'uvas', 'uvasFiesta', 'abeja', 'abejaConcurso', 'reyes',
] as const;

export type MusicTrack = (typeof MUSIC_TRACKS)[number];

type When = 'always' | 'odd' | 'even' | 'third' | 'later';
type CompStyle = 'arp8' | 'arp4' | 'strum' | 'waltz' | 'island' | 'halves' | 'lullaby' | 'twinkle';
type BassStyle = 'whole' | 'rootFifth' | 'waltz' | 'island' | 'lilt';

interface Section {
  chords: string; melody: string;
  /** This section holds its breath: no thirds, no doubling, a quiet pulse of plucked eighths over long low notes. */
  hold?: true;
  /** Somebody else sings this section, and how loud (instead of the lead). */
  by?: [InstrumentName, number];
}

interface TrackDef {
  key: string;
  /** pitch class of the tonic (C = 0) and scale, for diatonic thirds and grace notes */
  tonic: number;
  minor?: boolean;
  bpm: number;
  meter: 3 | 4;
  /** delay of off-beat eighths, in beats */
  swing?: number;
  level?: number;
  form: string;
  sections: Record<string, Section>;
  lead: { inst: InstrumentName; gain: number; alt?: InstrumentName; octave?: number; thirds?: boolean; pan?: number; roll?: boolean };
  double?: { inst: InstrumentName; gain: number; octave: number; when: When; pan?: number };
  comp?: { style: CompStyle; inst: InstrumentName; gain: number; low: number; when?: When };
  pad?: { gain: number; low?: number; inst?: InstrumentName };
  bass?: { style: BassStyle; gain: number };
  perc?: { pattern: string[]; gain: number; from?: number };
  /** Now and then, far away: two or three high notes of the chord ringing by themselves (once in every `every` bars). */
  far?: { inst: InstrumentName; gain: number; every: number };
}

// ───────────────────────────── the tracks ─────────────────────────────

/** Carrera de Planetitas: skipping round a little planet. Marimba hopping up and down the chord, ukulele chops, a running middle. */
const RACE: TrackDef = {
  key: 'G major', tonic: 7, bpm: 150, meter: 4, form: 'AABAC',
  sections: {
    A: {
      chords: 'G | G | C | D | G | Em | C D | G',
      melody: 'd5:1 b4:1 d5:1 g5:2 d5:1 b4:2 | d5:1 b4:1 d5:1 a5:2 g5:1 d5:2 | e5:1 g5:1 e5:1 c5:2 e5:1 g5:2 | f#5:3 e5:1 d5:4~ | d5:1 b4:1 d5:1 g5:2 a5:1 b5:2 | g5:2 e5:1 b4:2 e5:1 g5:2? | c5:1 e5:1 g5:2 a5:1 f#5:1 d5:2 | g5:4~ r:4',
    },
    B: {
      chords: 'C | D | Bm | Em | C | D | Am7 | D7',
      melody: 'e5:1 g5:1 c6:3 b5:1 g5:2 | a5:2 f#5:1 d5:3 a5:2? | b5:2 a5:1 f#5:2 d5:1 f#5:2 | g5:6~ r:2 | e5:1 g5:1 c6:3 b5:1 a5:2 | f#5:1 a5:1 d6:3 c6:1 a5:2 | c6:2 a5:1 e5:2 a5:1 g5:2 | f#5:2 a5:2 f#5:2 d5:2',
    },
    C: {
      chords: 'G | D | Em | C | G | D | C | D',
      melody: 'g5:1 a5:1 b5:1 g5:1 d5:2 g5:2 | a5:1 b5:1 a5:1 f#5:1 d5:4 | g5:1 f#5:1 g5:1 b5:1 e5:2 g5:2 | e5:1 g5:1 e5:1 c5:1 g4:4 | b4:1 d5:1 g5:1 b5:1 d6:3 b5:1 | a5:2 f#5:1 a5:2 d5:3 | c5:1 e5:1 g5:1 c6:1 b5:2 g5:2 | a5:4 f#5:2 r:2',
    },
  },
  lead: { inst: 'marimba', gain: 0.29, alt: 'glock' },
  double: { inst: 'glock', gain: 0.06, octave: 12, when: 'odd' },
  comp: { style: 'strum', inst: 'softPluck', gain: 0.08, low: 55 },
  pad: { gain: 0.02 },
  bass: { style: 'rootFifth', gain: 0.27 },
  perc: { pattern: ['k.s.k.sS', 'k.s.kws.'], gain: 0.12 },
};

// Las doce uvas: one melody of our own, that climbs like the bells and always comes down home.
const UVAS_A: Section = {
  chords: 'D | Bm7 | G | A | D | F#m | A7 | D',
  melody: 'f#5:2 e5:1 f#5:1 a5:2 | f#5:4 d5:2 | b4:2 d5:2 g5:2 | e5:6~ | f#5:2 e5:1 f#5:1 b5:2 | a5:4 f#5:2? | g5:2 e5:2 c#5:2 | d5:6~',
};
const UVAS_B: Section = {
  chords: 'G | A | F#m | Bm7 | Em7 | A7 | D | A7',
  melody: 'b5:3 a5:1 g5:2 | a5:4 e5:2? | f#5:2 a5:2 c#6:2 | b5:6~ | g5:3 f#5:1 e5:2 | c#5:2 e5:2 a5:2 | f#5:3 e5:1 d5:2 | e5:5 r:1',
};

// La abejita que deletrea: a small turn around a note, as a bee goes round a flower, a hop down, and a silence. Every
// phrase breathes, so that there is room for the words. The contest plays the same A and B.
const BEE_A = 'b4:1 c5:1 b4:2 d5:1 b4:1 g4:2 | e4:2 g4:1 b4:3~ r:2 | c5:1 d5:1 c5:2 e5:1 c5:1 a4:2 | f#4:2 a4:1 d5:3~ r:2 | b4:1 c5:1 b4:2 d5:1 g5:3 | f#5:2 d5:1 b4:3 r:2 | c5:1 b4:1 a4:2 f#4:1 a4:1 c5:2?';
const BEE_B: Section = {
  chords: 'C | G/B | Am7 | D7 | C | G/B | A7 | D7',
  melody: 'e5:4 c5:2 e5:2? | d5:5~ r:3 | c5:2 b4:1 a4:3 c5:2 | b4:2 a4:4 r:2 | e5:3 f#5:1 g5:4~ | d5:3 b4:1 g4:4 | a4:2 c#5:2 e5:2 g5:2? | f#5:5 r:3',
};
/** The flowers talk and the bee answers: half of it is empty. */
const BEE_D: Section = {
  chords: 'G | C/G | G | D/F# | Em7 | C | Am7 | D7',
  melody: 'r:4 d5:2 b4:2 | r:4 e5:2 c5:2 | r:4 d5:1 e5:1 b4:2 | r:4 a4:4~ | r:4 g4:2 b4:2 | r:4 c5:2 e5:2 | r:4 c5:1 b4:1 a4:2 | r:4 d5:4',
};

const TRACKS: Record<MusicTrack, TrackDef> = {
  // Inviting, a little magical: music box over a soft ukulele arpeggio.
  title: {
    key: 'F major', tonic: 5, bpm: 92, meter: 4, form: 'AB',
    sections: {
      A: {
        chords: 'F | C/E | Dm | Bb | F | Am | Gm7 | C7',
        melody: 'c5:3 a4:1 c5:2 f5:2 | e5:3 d5:1 c5:4 | d5:2 f5:2 a5:3 g5:1? | f5:6~ r:2 | c5:3 a4:1 c5:2 a5:2 | g5:3 e5:1? c5:4 | bb4:2 d5:2 f5:2 e5:2 | g5:6~ r:2',
      },
      B: {
        chords: 'Bb | C | Am | Dm | Gm7 | C | Am | Bb C7',
        melody: 'd5:2 f5:2 bb5:3 a5:1 | g5:4~ e5:2 c5:2 | a5:2 g5:2 e5:3 c5:1? | d5:6~ r:2 | bb5:2 a5:2 g5:2 f5:2 | e5:3 f5:1 g5:4 | a5:3 g5:1? f5:2 c5:2 | d5:3 c5:1 bb4:2 g4:2',
      },
    },
    lead: { inst: 'musicBox', gain: 0.3, alt: 'glock' },
    comp: { style: 'arp8', inst: 'softPluck', gain: 0.11, low: 57 },
    pad: { gain: 0.045 },
    bass: { style: 'rootFifth', gain: 0.26 },
    perc: { pattern: ['..s...s.'], gain: 0.1, from: 8 },
  },

  // Sunny morning on the island: bouncy marimba, ukulele back-beat, shaker.
  home_day: {
    key: 'C major', tonic: 0, bpm: 100, meter: 4, form: 'AABA',
    sections: {
      A: {
        chords: 'C | Am | F | G | C | Em | F G | C',
        melody: 'g4:1 c5:1 e5:2 d5:1 c5:1 e5:2 | a5:3 g5:1 e5:4~ | f5:1 e5:1 d5:2 c5:2 a4:2? | b4:2 d5:2 g5:4~ | g4:1 c5:1 e5:2 d5:1 c5:1 g5:2 | g5:3 e5:1 b4:4 | a4:1 c5:1 f5:2 d5:1 b4:1 g5:2 | c5:4~ r:2 g4:2',
      },
      B: {
        chords: 'F | G | Em | Am | Dm7 | G | Dm | G7',
        melody: 'a5:3 g5:1 f5:2 e5:2 | d5:3 e5:1 g5:4~ | e5:2 b4:2 e5:2 g5:2 | a5:6~ r:2 | f5:3 e5:1 d5:2 c5:2? | b4:2 d5:2 g5:2 f5:2 | a5:3 g5:1 f5:2 d5:2 | g5:4 f5:2 d5:2',
      },
    },
    lead: { inst: 'marimba', gain: 0.32, alt: 'musicBox' },
    double: { inst: 'glock', gain: 0.07, octave: 12, when: 'third' },
    comp: { style: 'strum', inst: 'softPluck', gain: 0.085, low: 57 },
    pad: { gain: 0.03 },
    bass: { style: 'rootFifth', gain: 0.27 },
    perc: { pattern: ['k.s.w.s.', 'k.s.wss.'], gain: 0.12, from: 2 },
  },

  // Golden hour: slow flute, ukulele arpeggio, warm pad.
  home_evening: {
    key: 'Bb major', tonic: 10, bpm: 84, meter: 4, form: 'AB',
    sections: {
      A: {
        chords: 'Bb | Gm | Eb | F | Bb | Dm | Eb Cm7 | F',
        melody: 'd5:4~ f5:2 d5:2 | c5:6 bb4:2 | g4:2 bb4:2 eb5:3 d5:1 | c5:8 | d5:4~ f5:2 g5:2 | a5:4 f5:2? d5:2 | g5:3 f5:1 eb5:2 d5:2 | c5:6 r:2',
      },
      B: {
        chords: 'Eb | F | Dm | Gm | Cm7 | F | Ebmaj7 | F',
        melody: 'g5:3 f5:1 eb5:4~ | f5:3 eb5:1 c5:4 | d5:2 f5:2 a5:4~ | g5:6 r:2 | eb5:3 d5:1 c5:2 bb4:2? | c5:2 f5:2 a4:4 | bb4:3 c5:1 d5:2 eb5:2 | c5:6 r:2',
      },
    },
    lead: { inst: 'flute', gain: 0.2, alt: 'musicBox' },
    comp: { style: 'arp8', inst: 'softPluck', gain: 0.095, low: 55 },
    pad: { gain: 0.04 },
    bass: { style: 'whole', gain: 0.25 },
    perc: { pattern: ['..s...s.'], gain: 0.07, from: 8 },
  },

  // Lullaby: music box, very sparse, no drums.
  home_night: {
    key: 'D major', tonic: 2, bpm: 72, meter: 3, form: 'AB', level: 0.95,
    sections: {
      A: {
        chords: 'D | G/D | D | A | Bm | G | A | D',
        melody: 'f#5:4 a5:2? | b5:2 a5:2? g5:2 | f#5:6~ | e5:6 | d5:4 f#5:2? | e5:2 d5:2? b4:2 | c#5:4 e5:2 | d5:6~',
      },
      B: {
        chords: 'Bm | G | D | A | G | D | Em7 A | D',
        melody: 'd5:2 f#5:2 b5:2 | a5:4~ g5:2? | f#5:4 d5:2 | e5:6 | d5:2 e5:2? g5:2 | f#5:4 a4:2 | b4:3 a4:1? c#5:2 | d5:6~',
      },
    },
    lead: { inst: 'musicBox', gain: 0.24, alt: 'glock' },
    comp: { style: 'lullaby', inst: 'musicBox', gain: 0.07, low: 55 },
    pad: { gain: 0.04 },
    bass: { style: 'whole', gain: 0.2 },
  },

  // The shop: playful, a little swing, woodblock ticks and chromatic turns.
  shop: {
    key: 'G major', tonic: 7, bpm: 108, meter: 4, swing: 0.08, form: 'AB',
    sections: {
      A: {
        chords: 'G | Em | Am7 | D7 | G | E7 | Am7 D7 | G',
        melody: 'd5:1 e5:1 g5:2 r:1 b4:1 d5:2 | e5:3 d5:1 b4:2 g4:2 | a4:1 c5:1 e5:2 g5:2 e5:2? | f#5:3 e5:1 d5:2 c5:2 | b4:1 d5:1 g5:2 r:1 a5:1 b5:2 | g#5:3 f#5:1 e5:2 d5:2 | c5:2 e5:2 f#5:2 a5:2 | g5:4~ r:2 d5:1 d#5:1',
      },
      B: {
        chords: 'C | Cm | G | E7 | Am7 | D7 | G Em | Am7 D7',
        melody: 'e5:2 g5:2 c6:3 b5:1 | a5:3 g5:1 eb5:4~ | d5:2 g5:2 b5:2 a5:2? | g#5:6 r:2 | a5:1 g5:1 e5:2 c5:2 e5:2 | f#5:3 e5:1 d5:2 c5:2 | b4:2 d5:2 g5:2 b5:2 | a5:2 c6:2 f#5:2 r:2',
      },
    },
    lead: { inst: 'marimba', gain: 0.3, alt: 'musicBox' },
    double: { inst: 'glock', gain: 0.06, octave: 0, when: 'odd' },
    comp: { style: 'strum', inst: 'softPluck', gain: 0.08, low: 57 },
    pad: { gain: 0.025 },
    bass: { style: 'rootFifth', gain: 0.26 },
    perc: { pattern: ['k.w.k.ws', 'k.w.k.w.'], gain: 0.11 },
  },

  // Study time: pads and a slow music-box line, nothing busy.
  lesson: {
    key: 'F major', tonic: 5, bpm: 76, meter: 4, form: 'AB', level: 0.9,
    sections: {
      A: {
        chords: 'Fmaj7 | Am7 | Bbmaj7 | Csus4 C | Dm7 | Am7 | Bbmaj7 | Csus4 C',
        melody: 'r:4 a5:4 | g5:4 e5:4? | r:4 d5:4 | c5:8 | r:4 f5:4 | e5:4 c5:4? | r:4 a4:4 | g4:8',
      },
      B: {
        chords: 'Bbmaj7 | C | Am7 | Dm7 | Gm7 | C | Fmaj7 | Csus4 C',
        melody: 'r:4 d5:4 | e5:4? g5:4 | r:4 e5:4 | f5:4? a5:4 | r:4 bb5:4 | g5:8 | r:4 a5:4 | g5:4 c5:4?',
      },
    },
    lead: { inst: 'musicBox', gain: 0.2, alt: 'glock' },
    comp: { style: 'halves', inst: 'softPluck', gain: 0.075, low: 53 },
    pad: { gain: 0.045 },
    bass: { style: 'whole', gain: 0.22 },
  },

  // Fiesta: marimba in parallel thirds, waltz-time guitar plucks, shaker and woodblock.
  festive: {
    key: 'D major', tonic: 2, bpm: 108, meter: 3, form: 'AABB',
    sections: {
      A: {
        chords: 'D | G | A7 | D | D | G | A7 | D',
        melody: 'f#5:1 g5:1 a5:2 f#5:2 | g5:1 a5:1 b5:2 g5:2 | a5:2 g5:1 f#5:1 e5:2 | f#5:4~ d5:2 | f#5:1 g5:1 a5:2 d6:2 | b5:3 a5:1 g5:2 | e5:2 c#5:1 e5:1 g5:2 | f#5:4~ r:2',
      },
      B: {
        chords: 'G | D | A7 | D | Bm | Em | A7 | D',
        melody: 'd6:2 b5:2 g5:2 | a5:2 f#5:2 d5:2 | e5:1 f#5:1 g5:2 e5:2 | f#5:2 a5:4~ | b5:2 a5:1 g5:1 f#5:2 | g5:2 f#5:1 e5:1 d5:2 | c#5:2 e5:2 a5:2 | d5:4~ r:2',
      },
    },
    lead: { inst: 'marimba', gain: 0.26, thirds: true, roll: true },
    double: { inst: 'glock', gain: 0.06, octave: 0, when: 'odd' },
    comp: { style: 'waltz', inst: 'softPluck', gain: 0.085, low: 57 },
    pad: { gain: 0.02 },
    bass: { style: 'waltz', gain: 0.27 },
    perc: { pattern: ['k.s.s.', 'k.s.ws'], gain: 0.12 },
  },

  // Floating over the sea: a lilting waltz, flute and glock.
  balloon_ride: {
    key: 'Eb major', tonic: 3, bpm: 96, meter: 3, form: 'AB',
    sections: {
      A: {
        chords: 'Eb | Ab | Eb | Bb | Cm | Ab | Bb | Eb',
        melody: 'g5:4 bb5:2 | c6:4~ ab5:2 | g5:2 f5:2 eb5:2 | f5:6 | g5:4 eb5:2? | ab5:2 g5:2 f5:2 | d5:2 f5:2 bb5:2 | g5:6~',
      },
      B: {
        chords: 'Ab | Bb | Gm | Cm | Fm7 | Bb | Ab Bb | Eb',
        melody: 'c6:3 bb5:1 ab5:2 | bb5:4~ f5:2 | g5:2 bb5:2 d6:2 | c6:6 | ab5:3 g5:1 f5:2? | d5:2 f5:2 ab5:2 | c6:3 bb5:3 | eb5:6~',
      },
    },
    lead: { inst: 'flute', gain: 0.2, octave: -12, alt: 'musicBox' },
    double: { inst: 'glock', gain: 0.07, octave: 0, when: 'odd' },
    comp: { style: 'waltz', inst: 'softPluck', gain: 0.08, low: 55 },
    pad: { gain: 0.04 },
    bass: { style: 'waltz', gain: 0.24 },
    perc: { pattern: ['...s.s'], gain: 0.08, from: 8 },
  },

  // La Rueda de la Fortuna: a music-box waltz that goes round and round, a flute answering it.
  wheel: {
    key: 'G major', tonic: 7, bpm: 112, meter: 3, form: 'AABA',
    sections: {
      A: {
        chords: 'G | Em | C | D | G | Em | D7 | G',
        melody: 'd5:2 b4:1 d5:1 g5:2 | f#5:1 e5:1 b4:4 | e5:2 c5:1 e5:1 a5:2 | g5:1 f#5:1 d5:4~ | b5:2 g5:1 b5:1 d6:2 | c6:1 b5:1 g5:4 | a5:2 f#5:2 d5:2? | g5:6~',
      },
      B: {
        chords: 'C | D | Bm | Em | C | Am | D7 | G',
        melody: 'e5:1 g5:1 c6:4~ | b5:1 a5:1 f#5:4 | d5:1 f#5:1 b5:4~ | a5:1 g5:1 e5:4 | e5:2 g5:2 c6:2 | c6:2 b5:2? a5:2 | f#5:3 a5:1 c6:2 | b5:4~ r:2',
      },
    },
    lead: { inst: 'musicBox', gain: 0.28, alt: 'flute' },
    double: { inst: 'glock', gain: 0.05, octave: 0, when: 'odd' },
    comp: { style: 'waltz', inst: 'softPluck', gain: 0.095, low: 55 },
    pad: { gain: 0.03 },
    bass: { style: 'waltz', gain: 0.27 },
    perc: { pattern: ['..s.s.'], gain: 0.07, from: 8 },
  },

  // Cayo Coral: beachy ukulele off-beats, marimba, light shaker.
  coral: {
    key: 'D major', tonic: 2, bpm: 104, meter: 4, swing: 0.06, form: 'AB',
    sections: {
      A: {
        chords: 'D | Bm | G | A | D | Bm | Em7 | A7',
        melody: 'r:1 a4:1 d5:1 f#5:2 e5:1 d5:2 | f#5:3 e5:1 d5:2 b4:2 | r:1 b4:1 d5:1 g5:2 f#5:1 e5:2 | e5:6~ r:2 | r:1 a4:1 d5:1 f#5:2 a5:1 b5:2 | a5:3 f#5:1 d5:4~ | e5:2 g5:2 b5:2 a5:2? | a5:3 g5:1 e5:2 c#5:2',
      },
      B: {
        chords: 'G | A | F#m | Bm | G | A | Bm | Em7 A7',
        melody: 'b5:3 a5:1 g5:2 d5:2 | c#5:3 e5:1 a5:4~ | a5:2 f#5:2 c#5:2 e5:2? | d5:6~ r:2 | r:1 d5:1 g5:1 b5:2 a5:1 g5:2 | a5:3 g5:1 e5:2 c#5:2 | d5:2 f#5:2 b5:3 a5:1 | g5:2 e5:2 c#5:2 r:2',
      },
    },
    lead: { inst: 'marimba', gain: 0.3, alt: 'glock' },
    comp: { style: 'island', inst: 'softPluck', gain: 0.075, low: 57 },
    pad: { gain: 0.025 },
    bass: { style: 'island', gain: 0.26 },
    perc: { pattern: ['k.sS.ss.', '..sS.ss.'], gain: 0.1, from: 2 },
  },

  // Bosque: woodland, minor-ish and gentle, flute and pluck, a woodblock now and then.
  bosque: {
    key: 'E minor', tonic: 4, minor: true, bpm: 80, meter: 4, form: 'AB',
    sections: {
      A: {
        chords: 'Em | D | Cmaj7 | D | Em | Am7 | C | D',
        melody: 'b4:2 e5:2 g5:3 f#5:1 | f#5:4~ d5:2 a4:2 | g5:2 e5:2 b4:2 c5:2? | d5:6~ r:2 | b4:2 e5:2 g5:2 a5:2 | b5:3 a5:1 g5:2 e5:2? | g5:3 f#5:1 e5:2 c5:2 | d5:6 r:2',
      },
      B: {
        chords: 'G | D | Em | C | G | D | Am7 | B7',
        melody: 'd5:2 g5:2 b5:3 a5:1 | a5:4~ f#5:2 d5:2 | e5:3 f#5:1 g5:4 | e5:6~ r:2 | d5:2 g5:2 a5:2 b5:2? | a5:3 g5:1 f#5:4 | e5:2 c5:2 a4:2 c5:2 | d#5:4 f#5:2 b4:2',
      },
    },
    lead: { inst: 'flute', gain: 0.2, alt: 'marimba' },
    comp: { style: 'arp8', inst: 'softPluck', gain: 0.09, low: 52 },
    pad: { gain: 0.04 },
    bass: { style: 'whole', gain: 0.24 },
    perc: { pattern: ['k...w...', '....w.w.'], gain: 0.1, from: 4 },
  },
  // Cumbre Estelar: a night-sky lullaby. Music box over a wide pad, a lydian shimmer (A over G),
  // sparse low notes, and now and then a glassy glock "twinkle" running up the chord. No drums.
  cumbre: {
    key: 'G major (lydian colour)', tonic: 7, bpm: 66, meter: 4, form: 'ABAC', level: 1.2,
    sections: {
      A: {
        chords: 'G | A/G | Em7 | Cmaj7 | G | A/G | Am7 | Dsus4 D',
        melody: 'd5:3 e5:1 g5:4 | e5:3 f#5:1 a5:4~ | g5:4 e5:2 d5:2? | e5:6~ r:2 | d5:3 e5:1 g5:2 b5:2 | a5:3 c#6:1? b5:4 | a5:2 g5:2 e5:2 c5:2 | d5:6~ r:2',
      },
      B: {
        chords: 'Cmaj7 | D/C | Bm7 | Em7 | Am7 | D | Gsus2 | G',
        melody: 'e5:2 g5:2 b5:4~ | a5:4 f#5:2 d5:2 | f#5:3 a5:1 b5:4 | g5:6~ r:2 | e5:2 a5:2 c6:3 b5:1? | a5:4 f#5:2? d5:2 | e5:3 d5:1 a4:4 | b4:6~ r:2',
      },
      C: {
        chords: 'Em7 | Cmaj7 | G | A/G | Cmaj7 | Bm7 | Am7 | Dsus4 D',
        melody: 'b5:4 a5:2 g5:2 | e5:4~ g5:4 | d5:2 g5:2 b5:2 d6:2 | c#6:6 r:2 | b5:3 a5:1 g5:4 | f#5:3 d5:1 b4:4? | c5:2 e5:2 a5:2 g5:2 | a5:6 r:2',
      },
    },
    lead: { inst: 'musicBox', gain: 0.25, alt: 'glock' },
    double: { inst: 'flute', gain: 0.06, octave: -12, when: 'odd', pan: -0.25 },
    comp: { style: 'twinkle', inst: 'musicBox', gain: 0.06, low: 55 },
    pad: { gain: 0.05, low: 52 },
    bass: { style: 'whole', gain: 0.2 },
  },
  // Laguna Cristal by day: a slow waltz. Marimba ripples under a glass melody that climbs three steps and falls
  // like a drop (a d f#); the borrowed G minor and B flat are the secret inside the stone. The lagoon has no
  // sound of its own: the ripples are the water, and `far` is a crystal that rings by itself across it.
  laguna: {
    key: 'D major (borrowed Bb)', tonic: 2, bpm: 88, meter: 3, form: 'ABACDB', level: 1.15,
    sections: {
      A: {
        chords: 'Dmaj7 | Bm7 | Gmaj7 | A | Dmaj7 | F#m7 | Gmaj7 | Asus4',
        melody: 'a4:2 d5:1 f#5:3 | e5:1 f#5:1 d5:4 | b4:2 d5:1 g5:3 | f#5:1 e5:5~ | a4:2 d5:1 f#5:3 | a5:3 f#5:1 c#5:2 | d5:2 e5:1 b4:3 | e5:5~ r:1',
      },
      B: {
        chords: 'Bm7 | Gmaj7 | Em7 | A | Gm | D/F# | Em7 | A7',
        melody: 'f#5:2 b5:1 a5:3 | g5:1 f#5:1 d5:4 | e5:2 g5:1 b5:3 | a5:5~ r:1 | bb5:2 a5:1 g5:3 | f#5:2 a5:1 d5:3 | e5:1 f#5:1? g5:2 e5:2 | c#5:5 r:1',
      },
      C: {
        chords: 'Gmaj7 | A/G | F#m7 | Bm7 | Gmaj7 | D/F# | Em7 | Asus4',
        melody: 'b5:3 d6:1 b5:2 | c#6:3 a5:3 | a5:2 c#6:1? f#5:3 | d5:1 e5:1 f#5:4~ | g5:2 b5:1 d6:3 | a5:3 f#5:1 d5:2 | e5:2 g5:1 f#5:1 e5:2 | a5:5 r:1',
      },
      D: {
        chords: 'Dmaj7 | Bbmaj7 | Dmaj7 | Bbmaj7 | Gm | D/F# | Em7 | A7',
        melody: 'f#5:6 | r:2 a5:1 f5:3 | f#5:4 a4:2 | r:2 d5:1 f5:3 | g5:2 bb5:1 d5:3 | f#5:5 r:1 | g5:2 e5:1 b4:3 | a4:2 c#5:2 e5:2',
      },
    },
    lead: { inst: 'musicBox', gain: 0.22, alt: 'glock' },
    double: { inst: 'flute', gain: 0.05, octave: -12, when: 'odd', pan: -0.2 },
    comp: { style: 'arp8', inst: 'marimba', gain: 0.075, low: 54 },
    pad: { gain: 0.04, low: 52 },
    bass: { style: 'whole', gain: 0.17 },
    far: { inst: 'glock', gain: 0.045, every: 4 },
  },
  // by night the same tune, half asleep: fewer notes, the water almost still
  laguna_night: {
    key: 'B minor / D major', tonic: 2, bpm: 68, meter: 3, form: 'ABACB', level: 1.05,
    sections: {
      A: {
        chords: 'Bm7 | Gmaj7 | D | A/C# | Bm7 | Gmaj7 | Em7 | F#m7',
        melody: 'f#5:4 d5:2 | b4:5 r:1 | a4:2 d5:1 f#5:3 | e5:5~ r:1 | f#5:4 a5:2 | g5:2 f#5:1 d5:3 | e5:2 g5:1? b4:3 | c#5:5 r:1',
      },
      B: {
        chords: 'Gmaj7 | D/F# | Em7 | D | Gm | D | Em7 | Asus4',
        melody: 'b5:4 a5:2 | f#5:5~ r:1 | g5:2 e5:1 b4:3 | a4:2 d5:1 f#5:3 | bb5:4 g5:2 | a5:4 f#5:2 | e5:2 f#5:1 g5:3 | e5:5 r:1',
      },
      C: {
        chords: 'Dmaj7 | Bbmaj7 | Dmaj7 | Bbmaj7 | Gmaj7 | F#m7 | Em7 | Asus4',
        melody: 'a5:6 | r:2 f5:1 d5:3 | f#5:6 | r:2 a5:1? f5:3 | d5:2 b4:1 g5:3 | f#5:1 e5:1 c#5:4 | b4:2 e5:1 g5:3 | e5:5 r:1',
      },
    },
    lead: { inst: 'musicBox', gain: 0.18 },
    comp: { style: 'lullaby', inst: 'marimba', gain: 0.08, low: 54 },
    pad: { gain: 0.05, low: 50 },
    bass: { style: 'whole', gain: 0.17 },
    far: { inst: 'glock', gain: 0.05, every: 3 },
  },
  // Las doce uvas, while they eat: a quiet night waltz. A music box, a few soft strings, a low note far below; no drums,
  // and room for the bells (they are in D too) and for Miss Robin.
  uvas: {
    key: 'D major', tonic: 2, bpm: 76, meter: 3, form: 'ABAC',
    sections: {
      A: UVAS_A, B: UVAS_B,
      // it waits for something
      C: {
        chords: 'Em7 | A7 | D/F# | G | Em7 | D/F# | Em7 | Asus4',
        melody: 'e5:2 g5:1 b5:3 | a5:4 g5:2? | f#5:2 a5:1 d6:3 | b5:5~ r:1 | e5:1 f#5:1 g5:2 b5:2 | a5:4 f#5:2? | g5:2 e5:2 b4:2 | e5:5 r:1',
      },
    },
    lead: { inst: 'musicBox', gain: 0.2 },
    comp: { style: 'arp4', inst: 'softPluck', gain: 0.065, low: 54 },
    pad: { gain: 0.035, low: 54 },
    bass: { style: 'whole', gain: 0.17 },
    far: { inst: 'glock', gain: 0.03, every: 8 },
  },
  // … and from midnight on: twice as quick (so the beats of both fall together), the same melody with everybody in it.
  uvasFiesta: {
    key: 'D major', tonic: 2, bpm: 152, meter: 3, form: 'AABDACEBDD',
    sections: {
      A: UVAS_A, B: UVAS_B,
      C: {
        chords: 'Em7 | A7 | D/F# | G | Em7 | A7 | D | D',
        melody: 'e5:2 g5:1 b5:3 | a5:4 g5:2? | f#5:2 a5:1 d6:3 | b5:5~ r:1 | e5:1 f#5:1 g5:2 b5:2 | a5:2 g5:2 e5:2 | f#5:2 a5:2 f#5:2 | d5:4 r:2',
      },
      // round and round, hands together
      D: {
        chords: 'D | G | D | A7 | D | G | A7 | D',
        melody: 'd5:1 f#5:1 a5:1 f#5:1 d6:2 | b5:1 d6:1 b5:1 a5:1 g5:2 | f#5:1 a5:1 d6:2 a5:2 | e5:1 g5:1 c#6:2 a5:2 | d5:1 f#5:1 a5:1 f#5:1 d6:2 | b5:1 a5:1 g5:2 b5:2? | a5:1 g5:1 e5:2 c#5:2 | d5:4~ r:2',
      },
      // everybody looks up
      E: {
        chords: 'G | D/F# | Em7 | D | G | Gm | D | A7',
        melody: 'd6:4 b5:2 | a5:6~ | g5:4 e5:2 | f#5:6~ | b5:4 d6:2 | bb5:4 g5:2 | a5:6 | c#5:2 e5:2 g5:2',
      },
    },
    lead: { inst: 'marimba', gain: 0.24, alt: 'musicBox', thirds: true },
    double: { inst: 'glock', gain: 0.075, octave: 0, when: 'always' },
    comp: { style: 'waltz', inst: 'softPluck', gain: 0.085, low: 57 },
    pad: { gain: 0.04 },
    bass: { style: 'waltz', gain: 0.27 },
    perc: { pattern: ['k.s.s.', 'k.s.sS'], gain: 0.11, from: 4 },
    far: { inst: 'glock', gain: 0.05, every: 4 },
  },
  // A garden in the sun: a wooden reed that hums to itself, plucked strings, brushes, a hive somewhere behind the flowers.
  abeja: {
    key: 'G major', tonic: 7, bpm: 96, meter: 4, swing: 0.07, form: 'ABACDA',
    sections: {
      A: { chords: 'G | Em7 | C | D | G | Bm7 | C D | G', melody: `${BEE_A} | b4:1 a4:1 g4:4~ r:2` },
      B: BEE_B, D: BEE_D,
      // a nap in the shade
      C: {
        chords: 'Em7 | Bm7 | C | G | Am7 | Em7 | Cmaj7 | Dsus4 D',
        melody: 'g4:1 a4:1 b4:4 r:2 | f#4:1 a4:1 d5:4 r:2 | e4:1 g4:1 c5:3 b4:1 g4:2 | b4:6~ r:2 | e5:2 c5:1 a4:3 r:2 | d5:2 b4:1 g4:3 r:2 | e4:2 g4:2 b4:2 c5:2? | a4:6 r:2',
      },
    },
    lead: { inst: 'reed', gain: 0.155, alt: 'marimba' },
    double: { inst: 'musicBox', gain: 0.045, octave: 12, when: 'odd' },
    comp: { style: 'strum', inst: 'softPluck', gain: 0.07, low: 55 },
    pad: { gain: 0.022, low: 47, inst: 'hum' },
    bass: { style: 'rootFifth', gain: 0.24 },
    perc: { pattern: ['..b...b.', '..b..bb.'], gain: 0.09, from: 2 },
  },
  // … and the day of the contest: the verse on tiptoe over the minor, and everybody in when it turns.
  abejaConcurso: {
    key: 'G major', tonic: 7, bpm: 120, meter: 4, swing: 0.05, form: 'HKBAHDBA',
    sections: {
      A: { chords: 'G | Em7 | C | D | G | Bm7 | C D | G', melody: `${BEE_A} | b4:1 a4:1 g4:4~ r:2` },
      H: { hold: true, chords: 'Em | Em7 | Am7 | B7 | Em | Bm7 | Am7 D7 | Em', melody: `${BEE_A.replace('f#4:2 a4:1 d5:3~', 'f#4:2 a4:1 b4:3')} | b4:1 a4:1 g4:4 r:2` },
      // the same question once more, and now the door opens
      K: { hold: true, chords: 'Em | C | Am7 | B7 | Em | Bm7 | Am7 | D7', melody: `${BEE_A.replace('f#4:2 a4:1 d5:3~', 'f#4:2 b4:1 d#5:3')} | d5:1 e5:1 f#5:2 a5:4` },
      B: BEE_B, D: BEE_D,
    },
    lead: { inst: 'reed', gain: 0.145, alt: 'marimba', thirds: true },
    double: { inst: 'glock', gain: 0.06, octave: 12, when: 'always' },
    comp: { style: 'strum', inst: 'softPluck', gain: 0.085, low: 55 },
    pad: { gain: 0.022, low: 47, inst: 'hum' },
    bass: { style: 'rootFifth', gain: 0.26 },
    perc: { pattern: ['k.b.k.b.', 'k.b.k.bb'], gain: 0.11 },
    far: { inst: 'glock', gain: 0.035, every: 8 },
  },
  // La Rosca de Reyes: a January afternoon round a long table, two slow beats of three in every bar. Somebody far away comes
  // walking (an ocarina, in the minor); the door opens (the major) and the marimba sets the table; the guitar and the ocarina tell
  // each other things; and at the end everybody sings.
  reyes: {
    key: 'A major (borrowed A minor)', tonic: 9, bpm: 106, meter: 3, form: 'SABACD',
    sections: {
      S: {
        by: ['flute', 0.15],
        chords: 'Am | Dm | Am/E | E7 | Am | F | Dm E7 | Asus4 A',
        melody: 'a4:3 e5:3 | f5:1 e5:1 d5:4~ | e5:2 c5:1 a4:3 | b4:2 d5:1 g#4:2 r:1 | a4:3 e5:3 | a5:2 g5:1 f5:3 | d5:2 a4:1 g#4:2 b4:1 | d5:3 c#5:2 r:1',
      },
      A: {
        chords: 'A | A | D | E7 | A | F#m | Bm7 E7 | A',
        melody: 'c#5:1 e5:1 c#5:1 a5:2 e5:1 | f#5:1 e5:1 c#5:1 e5:3 | d5:1 f#5:1 d5:1 b5:2 a5:1 | g#5:2 f#5:1? e5:3 | c#5:1 e5:1 c#5:1 a5:2 c#6:1 | b5:1 a5:1 f#5:1 a5:3~ | d5:2 f#5:1 g#5:1 f#5:1 d5:1 | c#5:3 a4:2 r:1',
      },
      B: {
        by: ['nylon', 0.34],
        chords: 'D | A/C# | Bm7 | A | D | C#m | Bm7 | E7',
        melody: 'f#5:2 a5:2 d6:2 | c#6:3 a5:3~ | b5:2 a5:2 f#5:2 | e5:5 r:1 | f#5:2 a5:2 b5:2 | g#5:3 e5:3 | d5:1 f#5:1 a5:1 b5:2 a5:1? | g#5:3 b5:2 r:1',
      },
      C: {
        by: ['flute', 0.14],
        chords: 'Dm | A | Dm | A | F | C | Bm7 | E7',
        melody: 'a5:3 f5:2 d5:1 | e5:5 r:1 | d5:2 e5:1 f5:2 a5:1 | c#5:5 r:1 | c5:2 f5:1 a5:3 | g5:2 e5:1 c5:3 | d5:1 f#5:1 b5:1 a5:2 f#5:1 | g#5:3 e5:2 r:1',
      },
      D: {
        chords: 'A | D | A | E7 | F#m | D | Bm7 E7 | A',
        melody: 'e5:1 a5:1 c#6:1 b5:1 a5:1 e5:1 | f#5:1 a5:1 d6:1 a5:3 | c#6:2 b5:1 a5:2 e5:1 | g#5:1 b5:1 g#5:1 e5:3 | a5:2 c#6:1 f#5:3 | d6:2 c#6:1 b5:1 a5:1 f#5:1? | d5:1 f#5:1 b5:1 g#5:2 e5:1 | a5:4~ r:2',
      },
    },
    lead: { inst: 'marimba', gain: 0.27, alt: 'nylon' },
    double: { inst: 'musicBox', gain: 0.05, octave: 0, when: 'odd' },
    comp: { style: 'arp8', inst: 'nylon', gain: 0.085, low: 52 },
    pad: { gain: 0.03, low: 54, inst: 'bellows' },
    bass: { style: 'lilt', gain: 0.24 },
    perc: { pattern: ['b..b..', 'b..b.b'], gain: 0.09, from: 8 },
    far: { inst: 'glock', gain: 0.03, every: 8 },
  },
  race: RACE,
  // the last lap: the same tune, a little quicker
  race_last: { ...RACE, bpm: 168 },
};

// ───────────────────────────── parsing ─────────────────────────────

const PC: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

function pitchClass(letter: string, acc: string | undefined): number {
  return (PC[letter.toLowerCase()] + (acc === '#' ? 1 : acc === 'b' ? -1 : 0) + 12) % 12;
}

const QUALITIES: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10],
  sus2: [0, 2, 7], sus4: [0, 5, 7], add9: [0, 4, 7, 14], '6': [0, 4, 7, 9], dim: [0, 3, 6],
};

interface Chord { root: number; bass: number; intervals: number[] }

function parseChord(sym: string): Chord | null {
  const m = /^([A-G])(#|b)?(maj7|m7|sus2|sus4|add9|dim|m|7|6)?(?:\/([A-G])(#|b)?)?$/.exec(sym);
  if (!m) return null;
  const root = pitchClass(m[1], m[2]);
  const bass = m[4] ? pitchClass(m[4], m[5]) : root;
  return { root, bass, intervals: QUALITIES[m[3] ?? ''] };
}

interface MelNote { beat: number; len: number; midi: number; orn: boolean; opt: boolean }
interface ChordSpan { beat: number; len: number; chord: Chord }
interface ParsedSection { hold: boolean; by?: [InstrumentName, number]; bars: number; notes: MelNote[]; chords: ChordSpan[] }
interface Parsed { sections: Record<string, ParsedSection>; bars: number; loopBeats: number; problems: string[] }

const parsedCache = new Map<MusicTrack, Parsed>();

function parseTrack(name: MusicTrack): Parsed {
  const hit = parsedCache.get(name);
  if (hit) return hit;
  const def = TRACKS[name];
  const problems: string[] = [];
  const sections: Record<string, ParsedSection> = {};
  for (const [key, sec] of Object.entries(def.sections)) {
    const melBars = sec.melody.split('|').map((s) => s.trim());
    const chordBars = sec.chords.split('|').map((s) => s.trim());
    if (melBars.length !== chordBars.length) problems.push(`${name}.${key}: ${melBars.length} melody bars vs ${chordBars.length} chord bars`);
    const notes: MelNote[] = [];
    const chords: ChordSpan[] = [];
    chordBars.forEach((bar, bi) => {
      const syms = bar.split(/\s+/).filter(Boolean);
      const len = def.meter / Math.max(1, syms.length);
      syms.forEach((s, i) => {
        const c = parseChord(s);
        if (!c) problems.push(`${name}.${key} bar ${bi + 1}: bad chord "${s}"`);
        else chords.push({ beat: bi * def.meter + i * len, len, chord: c });
      });
    });
    melBars.forEach((bar, bi) => {
      let pos = 0; // eighths
      for (const tok of bar.split(/\s+/).filter(Boolean)) {
        const m = /^(r|_|([a-g])(#|b)?(\d))(?::(\d+(?:\.\d+)?))?([~?]*)$/.exec(tok);
        if (!m) { problems.push(`${name}.${key} bar ${bi + 1}: bad token "${tok}"`); continue; }
        const len = m[5] ? parseFloat(m[5]) : 2;
        const beat = bi * def.meter + pos / 2;
        if (m[1] === '_') {
          const prev = notes[notes.length - 1];
          if (prev) prev.len += len / 2;
        } else if (m[1] !== 'r') {
          const midi = 12 * (parseInt(m[4], 10) + 1) + pitchClass(m[2], m[3]);
          notes.push({ beat, len: len / 2, midi, orn: m[6].includes('~'), opt: m[6].includes('?') });
        }
        pos += len;
      }
      if (pos !== def.meter * 2) problems.push(`${name}.${key} bar ${bi + 1}: ${pos} eighths, expected ${def.meter * 2}`);
    });
    sections[key] = { hold: !!sec.hold, by: sec.by, bars: chordBars.length, notes, chords };
  }
  let bars = 0;
  for (const ch of def.form) {
    const s = sections[ch];
    if (!s) problems.push(`${name}: form uses missing section ${ch}`);
    else bars += s.bars;
  }
  const parsed = { sections, bars, loopBeats: bars * def.meter, problems };
  parsedCache.set(name, parsed);
  return parsed;
}

// ───────────────────────────── arranging one pass ─────────────────────────────

interface MusicEvent { beat: number; inst: InstrumentName; midi: number; dur: number; gain: number; pan: number }

function rngFor(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function when(w: When | undefined, pass: number): boolean {
  switch (w ?? 'always') {
    case 'odd': return pass % 2 === 1;
    case 'even': return pass % 2 === 0;
    case 'third': return pass % 3 === 1;
    case 'later': return pass >= 1;
    default: return true;
  }
}

/** Close voicing of the chord's pitch classes inside [low, low + 12). */
function voicing(c: Chord, low: number): number[] {
  const out = c.intervals.map((iv) => {
    const pc = (c.root + iv) % 12;
    return low + ((pc - low) % 12 + 12) % 12;
  });
  return Array.from(new Set(out)).sort((a, b) => a - b);
}

function bassNote(pc: number): number {
  return 40 + ((pc - 40) % 12 + 12) % 12; // E2..D#3
}

function scaleOf(def: TrackDef): number[] {
  const steps = def.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  return steps.map((s) => (s + def.tonic) % 12);
}

/** Move `midi` by `steps` scale degrees (null when the note is outside the scale). */
function diatonic(scale: number[], midi: number, steps: number): number | null {
  const idx = scale.indexOf(midi % 12);
  if (idx < 0) return null;
  const target = idx + steps;
  const oct = Math.floor(target / 7);
  const deg = ((target % 7) + 7) % 7;
  const base = midi - (midi % 12) + oct * 12;
  let m = base + scale[deg];
  // scale pcs are not sorted when the tonic is not C: fix the octave.
  if (steps < 0 && m >= midi) m -= 12;
  if (steps > 0 && m <= midi) m += 12;
  return m;
}

const PERC_BASE: Record<string, [InstrumentName, number, number]> = {
  k: ['softKick', 0, 1],
  s: ['shaker', 0, 0.55],
  S: ['shaker', 0, 0.9],
  w: ['woodblock', 880, 0.45],
  W: ['woodblock', 1175, 0.4],
  b: ['brushes', 0, 1],
};

function buildPass(name: MusicTrack, pass: number): MusicEvent[] {
  const def = TRACKS[name];
  const parsed = parseTrack(name);
  const scale = scaleOf(def);
  const rnd = rngFor(pass * 7919 + name.length * 131 + name.charCodeAt(0));
  const ev: MusicEvent[] = [];
  const add = (beat: number, inst: InstrumentName, midi: number, dur: number, gain: number, pan = 0): void => {
    if (gain > 0) ev.push({ beat, inst, midi, dur, gain, pan });
  };
  const odd = pass % 2 === 1;
  const leadInst = def.lead.alt && pass % 3 === 2 ? def.lead.alt : def.lead.inst;
  const leadGain = def.lead.gain * (leadInst === def.lead.inst ? 1 : 0.85);
  const leadOct = leadInst === def.lead.inst ? def.lead.octave ?? 0 : 0;
  const half = parsed.loopBeats / 2;
  const percRest = pass % 4 === 3;
  const seen: Record<string, number> = {};
  let offset = 0;
  let barNo = 0;

  for (const key of def.form) {
    const sec = parsed.sections[key];
    if (!sec) continue;
    const occurrence = (seen[key] = (seen[key] ?? -1) + 1);
    const ornaments = occurrence % 2 === 1 ? !odd : odd;
    const [who, loud, up] = sec.by ? [sec.by[0], sec.by[1], 0] as const : [leadInst, leadGain, leadOct] as const;

    // melody
    for (const n of sec.notes) {
      if (n.opt && odd) continue;
      const beat = offset + n.beat + (rnd() - 0.5) * 0.012;
      const g = loud * (0.92 + rnd() * 0.14);
      const dur = n.len * 0.92;
      add(beat, who, n.midi + up, dur, g, def.lead.pan ?? 0);
      const third = def.lead.thirds && !sec.hold ? diatonic(scale, n.midi, -2) : null;
      if (third !== null) add(beat + 0.008, who, third + up, dur, g * 0.7, 0.15);
      if (def.lead.roll && n.len >= 1.5) {
        // Marimba roll: soft repeats keep long notes alive (a marimba bar decays fast).
        for (let r = 1 / 3; r < n.len - 0.2; r += 1 / 3) {
          const rg = g * (0.42 - 0.1 * Math.min(1, r / n.len));
          add(beat + r, who, n.midi + up, 0.3, rg, -0.1);
          if (third !== null) add(beat + r + 0.02, who, third + up, 0.3, rg * 0.7, 0.15);
        }
      }
      if (n.orn && ornaments) {
        const grace = diatonic(scale, n.midi, 1);
        if (grace !== null) add(beat - 0.14, who, grace + up, 0.12, g * 0.5, def.lead.pan ?? 0);
      }
      if (def.double && !sec.hold && when(def.double.when, pass)) {
        add(beat, def.double.inst, n.midi + def.double.octave, dur, def.double.gain, def.double.pan ?? 0.3);
      }
    }

    // pad: merge repeated chords
    if (def.pad) {
      const spans: ChordSpan[] = [];
      for (const c of sec.chords) {
        const last = spans[spans.length - 1];
        if (last && last.chord.root === c.chord.root && last.chord.intervals.join() === c.chord.intervals.join() && last.chord.bass === c.chord.bass) {
          last.len += c.len;
        } else {
          spans.push({ ...c });
        }
      }
      for (const s of spans) {
        voicing(s.chord, def.pad.low ?? 55).forEach((m, i, all) => {
          add(offset + s.beat, def.pad!.inst ?? 'pad', m, s.len, def.pad!.gain, (i / Math.max(1, all.length - 1) - 0.5) * 0.6);
        });
      }
    }

    // bass and comping per chord span
    for (const s of sec.chords) {
      const bar = Math.floor(s.beat / def.meter);
      const inBar = s.beat - bar * def.meter;
      const fullBar = s.len >= def.meter - 1e-6;
      const root = bassNote(s.chord.bass);
      const fifth = bassNote((s.chord.root + 7) % 12);
      const b0 = offset + s.beat;
      if (def.bass) {
        const g = def.bass.gain;
        switch (sec.hold ? 'whole' : def.bass.style) {
          case 'whole':
            add(b0, 'softBass', root, s.len * 0.95, g);
            break;
          case 'rootFifth':
            if (s.len >= 4) { add(b0, 'softBass', root, 1.8, g); add(b0 + 2, 'softBass', fifth, 1.8, g * 0.85); }
            else add(b0, 'softBass', root, s.len * 0.9, g);
            break;
          case 'waltz':
            add(b0, 'softBass', fullBar && (barNo + bar) % 2 === 1 ? fifth : root, Math.min(1.4, s.len * 0.9), g);
            break;
          case 'lilt': // two slow beats of three
            add(b0, 'softBass', root, Math.min(1.3, s.len * 0.9), g);
            if (fullBar) add(b0 + 1.5, 'softBass', fifth, 0.9, g * 0.62);
            break;
          case 'island':
            if (fullBar) {
              add(b0, 'softBass', root, 1.2, g);
              add(b0 + 1.5, 'softBass', root, 0.4, g * 0.7);
              add(b0 + 2, 'softBass', fifth, 1, g * 0.85);
              add(b0 + 3.5, 'softBass', root, 0.4, g * 0.6);
            } else {
              add(b0, 'softBass', root, 1.2, g);
              if (s.len >= 2) add(b0 + 1.5, 'softBass', root, 0.4, g * 0.7);
            }
            break;
        }
      }
      if (def.comp && when(def.comp.when, pass)) {
        const v = voicing(s.chord, def.comp.low);
        const ext = [...v, v[0] + 12];
        const g = def.comp.gain;
        const inst = def.comp.inst;
        const strumAt = (beat: number, amp: number): void => {
          if (beat < inBar - 1e-6 || beat >= inBar + s.len - 1e-6) return;
          v.forEach((m, i) => add(offset + bar * def.meter + beat + i * 0.035, inst, m, 0.45, g * amp * (i === 0 ? 1 : 0.8), -0.2 + i * 0.15));
        };
        switch (sec.hold ? 'arp8' : def.comp.style) {
          case 'arp8': {
            const pat = ext.length >= 4 ? [0, 1, 2, 3, 2, 1] : [0, 1, 2, 1];
            for (let i = 0; i * 0.5 < s.len - 1e-6; i++) {
              const m = ext[pat[i % pat.length]];
              add(b0 + i * 0.5, inst, m, 0.5, g * (i % 2 ? 0.7 : 1), (i % 3 - 1) * 0.3);
            }
            break;
          }
          case 'arp4':
            for (let i = 0; i < s.len - 1e-6; i++) add(b0 + i, inst, ext[[0, 1, 2, 1][i % 4]], 1, g);
            break;
          case 'strum':
            for (const [b, a] of [[1, 0.8], [2.5, 0.55], [3, 0.9]] as Array<[number, number]>) strumAt(b, a);
            break;
          case 'waltz':
            strumAt(1, 0.85); strumAt(2, 0.7);
            break;
          case 'island':
            for (const [b, a] of [[0.5, 0.7], [1.5, 0.9], [2.5, 0.7], [3.5, 0.9]] as Array<[number, number]>) strumAt(b, a);
            break;
          case 'halves':
            add(b0, inst, v[0], 1.8, g, -0.25);
            if (s.len >= 2) add(b0 + 2, inst, v[Math.min(2, v.length - 1)], 1.8, g * 0.8, 0.25);
            break;
          case 'lullaby':
            if (s.len >= 2) {
              add(b0 + 1, inst, v[1] ?? v[0], 0.9, g, -0.3);
              add(b0 + 2, inst, v[2] ?? v[0], 0.9, g * 0.85, 0.3);
            } else {
              add(b0 + 0.5, inst, v[1] ?? v[0], 0.9, g * 0.9, 0);
            }
            break;
          case 'twinkle': {
            // a soft music-box pulse on the chord, and on the held bars a glassy glock run upward
            if (s.len >= 2) {
              add(b0 + 1, inst, v[1] ?? v[0], 1.2, g, -0.3);
              if (s.len >= 3.5) add(b0 + 2.5, inst, v[2] ?? v[0], 1.2, g * 0.8, 0.3);
            } else {
              add(b0 + 0.5, inst, v[1] ?? v[0], 1, g * 0.85, 0);
            }
            const inSec = bar % 8;
            const run = s.beat + s.len >= (bar + 1) * def.meter - 1e-6 && (inSec === 3 || (inSec === 7 && odd));
            if (run) {
              const hi = voicing(s.chord, 76);
              const notes = [...hi, hi[0] + 12];
              const down = pass % 3 === 2;
              for (let i = 0; i < notes.length; i++) {
                const k = down ? notes.length - 1 - i : i;
                add(offset + bar * def.meter + 2 + i * 0.25, 'glock', notes[k], 1.4, g * (0.95 - i * 0.08), -0.4 + i * 0.25);
              }
            }
            break;
          }
        }
      }
    }

    // the far crystal: somewhere in every few bars, never on the melody's own beats
    if (def.far) for (let bar = 0; bar < sec.bars; bar += def.far.every) {
      const b = Math.min(sec.bars - 1, bar + Math.floor(rnd() * def.far.every)), at = b * def.meter + 1.25 + rnd() * 0.5;
      const span = [...sec.chords].reverse().find(c => c.beat <= at + 1e-6);
      if (!span) continue;
      const hi = voicing(span.chord, 81), n = 2 + Math.floor(rnd() * 2), from = Math.floor(rnd() * hi.length), pan = rnd() < 0.5 ? -0.7 : 0.7;
      for (let i = 0; i < n; i++) add(offset + at + i * 0.4, def.far.inst, hi[(from + i) % hi.length]!, 1.6, def.far.gain * (1 - i * 0.22), pan);
    }

    // percussion
    if (def.perc) {
      for (let bar = 0; bar < sec.bars; bar++) {
        const abs = barNo + bar;
        if (abs < (pass === 0 ? def.perc.from ?? 0 : 0)) continue;
        const barBeat = offset + bar * def.meter;
        if (percRest && barBeat < half) continue;
        const pat = def.perc.pattern[abs % def.perc.pattern.length];
        for (let i = 0; i < pat.length; i++) {
          const spec = PERC_BASE[pat[i]];
          if (!spec) continue;
          const [inst, midi, amp] = spec;
          add(barBeat + i * 0.5, inst, midi, 0.1, def.perc.gain * amp * (0.9 + rnd() * 0.2), inst === 'shaker' ? 0.25 : 0);
        }
      }
    }

    offset += sec.bars * def.meter;
    barNo += sec.bars;
  }
  ev.sort((a, b) => a.beat - b.beat);
  return ev;
}

// ───────────────────────────── scheduler ─────────────────────────────

function playEvent(ctx: BaseAudioContext, dest: AudioNode, e: MusicEvent, time: number, spb: number, level: number): void {
  const inst = INSTRUMENTS[e.inst];
  // Percussion uses `midi` as a raw frequency hint (0 = default).
  const isPerc = e.inst === 'shaker' || e.inst === 'woodblock' || e.inst === 'softKick' || e.inst === 'brushes';
  inst(ctx, dest, { freq: isPerc ? e.midi : midiToFreq(e.midi), time, dur: e.dur * spb, gain: e.gain * level, pan: e.pan });
}

class Player {
  private pass = 0;
  private idx = 0;
  private events: MusicEvent[];
  private lastTime: number;
  readonly spb: number;
  readonly loopBeats: number;
  stopAt = Infinity;

  constructor(readonly ctx: BaseAudioContext, readonly dest: AudioNode, readonly name: MusicTrack, readonly start: number) {
    const def = TRACKS[name];
    this.spb = 60 / def.bpm;
    this.loopBeats = parseTrack(name).loopBeats;
    this.events = buildPass(name, 0);
    this.lastTime = start;
  }

  /** When its next beat falls, at `t` or later. */
  nextBeat(t: number): number { return this.start + Math.ceil(Math.max(0, t - this.start) / this.spb) * this.spb; }

  private timeOf(beat: number): number {
    const def = TRACKS[this.name];
    const frac = beat - Math.floor(beat);
    const swing = def.swing && Math.abs(frac - 0.5) < 0.02 ? def.swing : 0;
    return this.start + (this.pass * this.loopBeats + beat + swing) * this.spb;
  }

  /** Schedule every event in [from, to). Late events are dropped, never piled up. */
  schedule(from: number, to: number): void {
    if (this.loopBeats <= 0) return;
    const level = TRACKS[this.name].level ?? 1;
    const next = this.idx < this.events.length ? this.timeOf(this.events[this.idx].beat) : this.lastTime;
    if (next < from - 0.5 && from > this.start) {
      // The timer slept (throttled tab): jump to where the music should be now.
      const elapsed = (from - this.start) / this.spb;
      const pass = Math.floor(elapsed / this.loopBeats);
      if (pass !== this.pass) { this.pass = pass; this.events = buildPass(this.name, pass); }
      const within = elapsed - pass * this.loopBeats;
      this.idx = this.events.findIndex((e) => e.beat >= within);
      if (this.idx < 0) this.idx = this.events.length;
      this.lastTime = from;
    }
    for (let guard = 0; guard < 4096; guard++) {
      if (this.idx >= this.events.length) {
        this.pass++;
        this.events = buildPass(this.name, this.pass);
        this.idx = 0;
        if (this.events.length === 0) return;
      }
      const e = this.events[this.idx];
      const t = this.timeOf(e.beat);
      if (t >= to || t >= this.stopAt) return;
      if (t >= from - 0.03) playEvent(this.ctx, this.dest, e, Math.max(t, from), this.spb, level);
      this.lastTime = t;
      this.idx++;
    }
  }
}

/** Test helper: the arranged events of one pass (beats from the loop start). */
export function passEvents(track: MusicTrack, pass: number): ReadonlyArray<Readonly<MusicEvent>> {
  return buildPass(track, pass);
}

/** Offline / test helper: schedule `seconds` of a track on any context. */
export function renderTrackInto(ctx: BaseAudioContext, dest: AudioNode, track: MusicTrack, start: number, seconds: number): void {
  new Player(ctx, dest, track, start).schedule(start, start + seconds);
}

export function trackInfo(track: MusicTrack): { key: string; bpm: number; meter: string; bars: number; loopSeconds: number; form: string; problems: string[] } {
  const def = TRACKS[track];
  const p = parseTrack(track);
  return { key: def.key, bpm: def.bpm, meter: `${def.meter}/4`, bars: p.bars, loopSeconds: p.loopBeats * 60 / def.bpm, form: def.form, problems: p.problems };
}

// ───────────────────────────── live manager ─────────────────────────────

const LOOKAHEAD = 0.4;
const TICK_MS = 50;
const TAIL = 4;

interface Playing { name: MusicTrack; player: Player; gain: GainNode }

const UVAS = new Set<MusicTrack>(['uvas', 'uvasFiesta']);
let desired: MusicTrack | null = null;
let desiredFade = 1.2;
let current: Playing | null = null;
const fading: Playing[] = [];
let timer: ReturnType<typeof setInterval> | null = null;
let hooked = false;

function hook(): void {
  if (hooked) return;
  hooked = true;
  onEngineChange(() => {
    if (isRunning()) { apply(); ensureTimer(); }
    else stopTimer();
  });
}

function fadeParam(param: AudioParam, value: number, now: number, secs: number): void {
  const p = param as AudioParam & { cancelAndHoldAtTime?: (t: number) => AudioParam };
  if (typeof p.cancelAndHoldAtTime === 'function') p.cancelAndHoldAtTime(now);
  else { const v = param.value; param.cancelScheduledValues(now); param.setValueAtTime(v, now); }
  param.linearRampToValueAtTime(value, now + Math.max(0.03, secs));
}

function apply(): void {
  const g = getGraph();
  const ctx = getContext();
  if (!g || !ctx || !isRunning()) return;
  if (current?.name === desired) return;
  const now = ctx.currentTime;
  // the two of Las doce uvas are one melody: the new one comes in on a beat of the old one, with its full voice
  const oneTune = !!current && !!desired && UVAS.has(current.name) && UVAS.has(desired);
  const beat = oneTune ? current!.player.nextBeat(now + 0.08) : now + 0.08;
  if (current) {
    fadeParam(current.gain.gain, 0, now, desiredFade);
    current.player.stopAt = now + desiredFade;
    fading.push(current);
    current = null;
  }
  if (desired) {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(g.music);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + (oneTune ? 0.08 : Math.max(0.03, desiredFade)));
    current = { name: desired, player: new Player(ctx, gain, desired, beat), gain };
  }
  ensureTimer();
  tick();
}

function tick(): void {
  const ctx = getContext();
  if (!ctx || !isRunning()) return;
  const now = ctx.currentTime;
  try {
    current?.player.schedule(now, now + LOOKAHEAD);
    for (let i = fading.length - 1; i >= 0; i--) {
      const f = fading[i];
      if (now > f.player.stopAt + TAIL) {
        f.gain.disconnect();
        fading.splice(i, 1);
      } else {
        f.player.schedule(now, now + LOOKAHEAD);
      }
    }
  } catch { /* never let a bad note kill the timer */ }
  if (!current && fading.length === 0) stopTimer();
}

function ensureTimer(): void {
  if (timer !== null || (!current && fading.length === 0)) return;
  timer = setInterval(tick, TICK_MS);
}

function stopTimer(): void {
  if (timer !== null) { clearInterval(timer); timer = null; }
}

/** Cross-fade to `track` (or to silence). Safe before unlock: it starts once audio runs. */
export function setMusic(track: MusicTrack | null, opts?: { fadeMs?: number }): void {
  hook();
  desired = track;
  desiredFade = Math.max(0, opts?.fadeMs ?? 1200) / 1000;
  apply();
}

export function currentMusic(): MusicTrack | null {
  return desired;
}

// ───────────────────────────── ducking ─────────────────────────────

const holds = new Map<string, number>();
let duckSeq = 0;

function applyDuck(): void {
  const g = getGraph();
  const ctx = getContext();
  if (!g || !ctx) return;
  let amount = 0;
  for (const a of holds.values()) amount = Math.max(amount, a);
  const level = 1 - Math.min(0.9, Math.max(0, amount));
  const goingDown = level < g.duck.gain.value;
  glideParam(g.duck.gain, level, ctx.currentTime, goingDown ? 0.04 : 0.25);
}

/** Lower the music by `amount` (0..1) for `ms`, then bring it back gently. */
export function duck(amount: number, ms: number): void {
  const key = `d${++duckSeq}`;
  holds.set(key, amount);
  applyDuck();
  setTimeout(() => { holds.delete(key); applyDuck(); }, Math.max(0, ms));
}

/** Hold the music down until `duckRelease(key)` (used while speaking). */
export function duckHold(key: string, amount: number): void {
  holds.set(key, amount);
  applyDuck();
}

export function duckRelease(key: string): void {
  if (holds.delete(key)) applyDuck();
}
