/**
 * The songs of the crystals that sing (Laguna Cristal, docs/GAME_DESIGN.md "Cristales que cantan").
 *
 * Eight crystals, one octave: 1 = do (the tallest) … 8 = the high do. Every melody here is in the public
 * domain (each `from` says why) and fits those eight notes as it is. A line is written as the notes and,
 * under them, one syllable or word for each note:
 *
 *   ['3 2 1- 3 2 1-', 'Hot cross buns, hot cross buns,']
 *
 * A number is one beat; `-` after it holds one beat more, `.` makes it half a beat, `'` a beat and a half.
 * Words are parted with `|` inside a word (`lit|tle`), so that each piece falls on its own note.
 * `words` in the language of the song; `null` = the names of the notes (do, re, mi…).
 */
export interface SongLine { notes: string; words: string | null }
export interface SongDef {
  id: string;
  /** The title in Spanish, and in English. */
  es: string;
  en: string;
  /** Beats a minute. */
  bpm: number;
  /** The language of the words (the voice and the little flag of the card); null = the names of the notes. */
  lang: 'es' | 'en' | null;
  lines: SongLine[];
  /** The same melody with words in the other language. */
  also?: { lang: 'es' | 'en'; words: string[] };
  /** Where it comes from, for whoever checks the rights. */
  from: string;
}

const l = (notes: string, words: string | null = null): SongLine => ({ notes, words });

/** In the order they open: from three notes to a whole song. */
export const SONGS: SongDef[] = [
  {
    id: 'buns', es: 'Panecitos calientes', en: 'Hot Cross Buns', bpm: 100, lang: 'en', from: 'English street cry, printed in 1798',
    lines: [
      l('3 2 1-', 'Hot cross buns,'), l('3 2 1-', 'hot cross buns,'),
      l('1. 1. 1. 1. 2. 2. 2. 2.', 'one a pen|ny, two a pen|ny,'), l('3 2 1-', 'hot cross buns!'),
    ],
  },
  {
    id: 'pollitos', es: 'Los pollitos', en: 'The Little Chicks', bpm: 104, lang: 'es', from: 'Ismael Parraguez (1883-1917), Chile, 1907; the tune is older',
    lines: [
      l('1 2 3 4 5- 5-', 'Los po|lli|tos di|cen'), l('6 6 6 6 5--', '«pí|o, pí|o, pío»,'),
      l('4 4 4 4 3- 3-', 'cuan|do tie|nen ham|bre,'), l('2 2 2 2 1--', 'cuan|do tie|nen frío.'),
    ],
  },
  {
    id: 'luna', es: 'Al claro de luna', en: 'By the Light of the Moon', bpm: 108, lang: 'es', from: 'Au clair de la lune, French, 18th century',
    lines: [
      l('1 1 1 2 3- 2-', 'Al cla|ro de lu|na,'), l('1 3 2 2 1--', 'mi_a|mi|go Pie|rrot,'),
      l('1 1 1 2 3- 2-', 'prés|ta|me tu plu|ma'), l('1 3 2 2 1--', 'pa|ra_es|cri|bir yo.'),
    ],
  },
  {
    id: 'estrellita', es: 'Estrellita, ¿dónde estás?', en: 'Twinkle, Twinkle, Little Star', bpm: 108, lang: 'en', from: 'French tune of 1761; words by Jane Taylor, 1806',
    lines: [
      l('1 1 5 5 6 6 5-', 'Twin|kle, twin|kle, lit|tle star,'), l('4 4 3 3 2 2 1-', 'how I won|der what you are!'),
      l('5 5 4 4 3 3 2-', 'Up a|bove the world so high,'), l('5 5 4 4 3 3 2-', 'like a dia|mond in the sky.'),
      l('1 1 5 5 6 6 5-', 'Twin|kle, twin|kle, lit|tle star,'), l('4 4 3 3 2 2 1-', 'how I won|der what you are!'),
    ],
    also: { lang: 'es', words: [
      'Es|tre|lli|ta, ¿dón|de_es|tás?', 'Me pre|gun|to quién se|rás.', 'En el cie|lo_o en el mar,', 'un dia|man|te de ver|dad.',
      'Es|tre|lli|ta, ¿dón|de_es|tás?', 'Me pre|gun|to quién se|rás.',
    ] },
  },
  {
    id: 'corderito', es: 'María tenía un corderito', en: 'Mary Had a Little Lamb', bpm: 112, lang: 'en', from: 'Sarah Josepha Hale, 1830',
    lines: [
      l("3' 2. 1 2 3 3 3-", 'Ma|ry had a lit|tle lamb,'), l('2 2 2-', 'lit|tle lamb,'), l('3 5 5-', 'lit|tle lamb,'),
      l("3' 2. 1 2 3 3 3 3", 'Ma|ry had a lit|tle lamb, its'), l('2 2 3 2 1--', 'fleece was white as snow.'),
    ],
  },
  {
    id: 'martinillo', es: 'Martinillo', en: 'Are You Sleeping?', bpm: 104, lang: 'es', from: 'Frère Jacques, French, 18th century',
    lines: [
      l('1 2 3 1', 'Mar|ti|ni|llo,'), l('1 2 3 1', 'Mar|ti|ni|llo,'), l('3 4 5-', '¿dón|de_es|tá?'), l('3 4 5-', '¿Dón|de_es|tá?'),
      l('5. 6. 5. 4. 3 1', 'To|ca la cam|pa|na,'), l('5. 6. 5. 4. 3 1', 'to|ca la cam|pa|na:'), l('1 5 1-', '¡din, don, dan!'), l('1 5 1-', '¡Din, don, dan!'),
    ],
    also: { lang: 'en', words: [
      'Are you sleep|ing,', 'are you sleep|ing,', 'Bro|ther John,', 'Bro|ther John?',
      'Morn|ing bells are ring|ing,', 'morn|ing bells are ring|ing:', 'ding, dang, dong!', 'Ding, dang, dong!',
    ] },
  },
  {
    id: 'abc', es: 'El abecedario en inglés', en: 'The ABC Song', bpm: 104, lang: 'en', from: 'The same tune of 1761; the letters since 1835',
    lines: [
      l('1 1 5 5 6 6 5-', 'A B C D E F G'), l('4 4 3 3 2. 2. 2. 2. 1-', 'H I J K L M N O P'),
      l('5 5 4-', 'Q R S'), l('3 3 2-', 'T U V'), l('5. 5. 5 4-', 'W_(dou|ble|u) X'), l('3 3 2-', 'Y and Z.'),
      l('1 1 5 5 6 6 5-', 'Now I know my A B Cs,'), l('4 4 3 3 2 2 1-', 'next time won’t you sing with me?'),
    ],
  },
  {
    id: 'bote', es: 'Rema, rema en tu bote', en: 'Row, Row, Row Your Boat', bpm: 116, lang: 'en', from: 'American, 1852',
    lines: [
      l("1' 1' 1 2. 3'", 'Row, row, row your boat,'), l('3 2. 3 4. 5--', 'gent|ly down the stream.'),
      l('8. 8. 8. 5. 5. 5. 3. 3. 3. 1. 1. 1.', 'Mer|ri|ly, mer|ri|ly, mer|ri|ly, mer|ri|ly,'), l('5 4. 3 2. 1--', 'life is but a dream.'),
    ],
  },
  {
    id: 'puente', es: 'El puente de Londres', en: 'London Bridge', bpm: 116, lang: 'en', from: 'English, 18th century',
    lines: [
      l("5' 6. 5 4 3 4 5-", 'Lon|don Bridge is fall|ing down,'), l('2 3 4-', 'fall|ing down,'), l('3 4 5-', 'fall|ing down,'),
      l("5' 6. 5 4 3 4 5-", 'Lon|don Bridge is fall|ing down,'), l('2- 5- 3 1--', 'my fair la|dy.'),
    ],
  },
  {
    id: 'viejo', es: 'Este viejito', en: 'This Old Man', bpm: 116, lang: 'en', from: 'English, traditional, printed in 1906',
    lines: [
      l('5 3 5-', 'This old man,'), l('5 3 5-', 'he played one,'), l('6 5 4 3 2 3 4-', 'he played knick|knack on my thumb.'),
      l('3. 4. 5 1. 1. 1. 1. 1. 2. 3. 4. 5-', 'With a knick|knack pad|dy|whack, give a dog a bone,'), l('5 2 2 4 3 2 1-', 'this old man came roll|ing home.'),
    ],
  },
  {
    id: 'cascabeles', es: 'Cascabeles', en: 'Jingle Bells', bpm: 132, lang: 'en', from: 'James Lord Pierpont, 1857',
    lines: [
      l('3 3 3-', 'Jin|gle bells,'), l('3 3 3-', 'jin|gle bells,'), l("3 5 1' 2. 3--", 'jin|gle all the way!'),
      l("4 4 4' 4. 4 3 3 3. 3.", 'Oh, what fun it is to ride in a'), l('3 2 2 3 2- 5-', 'one|horse o|pen sleigh, hey!'),
      l('3 3 3-', 'Jin|gle bells,'), l('3 3 3-', 'jin|gle bells,'), l("3 5 1' 2. 3--", 'jin|gle all the way!'),
      l("4 4 4' 4. 4 3 3 3. 3.", 'Oh, what fun it is to ride in a'), l('5 5 4 2 1--', 'one|horse o|pen sleigh!'),
    ],
  },
  {
    id: 'granja', es: 'En la granja', en: 'Old MacDonald', bpm: 120, lang: 'en', from: 'Traditional, printed in 1917',
    lines: [
      l('4 4 4 1 2 2 1-', 'Old Mac|Don|ald had a farm,'), l('6 6 5 5 4-', 'E I E I O!'),
      l('1 4 4 4 1 2 2 1-', 'And on that farm he had a cow,'), l('6 6 5 5 4-', 'E I E I O!'),
      l('1. 1. 4 4 4', 'With a moo, moo here'), l('1. 1. 4 4 4', 'and a moo, moo there,'),
      l('4. 4. 4', 'here a moo,'), l('4. 4. 4', 'there a moo,'), l('4. 4. 4. 4. 4 4', 'ev|’ry|where a moo, moo.'),
      l('4 4 4 1 2 2 1-', 'Old Mac|Don|ald had a farm,'), l('6 6 5 5 4-', 'E I E I O!'),
    ],
  },
  {
    id: 'alegria', es: 'Himno a la Alegría', en: 'Ode to Joy', bpm: 108, lang: null, from: 'Ludwig van Beethoven, 1824',
    lines: [
      l('3 3 4 5'), l('5 4 3 2'), l('1 1 2 3'), l("3' 2. 2-"),
      l('3 3 4 5'), l('5 4 3 2'), l('1 1 2 3'), l("2' 1. 1-"),
    ],
  },
  {
    id: 'cuna', es: 'Canción de cuna', en: 'Lullaby', bpm: 92, lang: null, from: 'Johannes Brahms, 1868',
    lines: [
      l("3. 3. 5-"), l("3. 3. 5-"), l("3. 5. 8 7' 6."), l('6 5'), l('2. 3. 4 2'), l('2. 3. 4-'), l('2. 4. 7. 6. 5 7 8-'),
      l('1. 1. 8-'), l('6. 4. 5-'), l('3. 1. 4 5 6 5-'), l('1. 1. 8-'), l('6. 4. 5-'), l('3. 1. 4 3 2 1-'),
    ],
  },
];

export interface SongNote { n: number; /** In beats. */ beats: number; word: string; /** Another piece of the same word follows. */ joins: boolean }

const NAMES = ['do', 're', 'mi', 'fa', 'sol', 'la', 'si', 'do'];
/** What a note is called: 1 = do … 8 = the high do. */
export const noteName = (n: number): string => NAMES[n - 1] ?? '';

/** The notes of a line with the piece of a word that each one sings. */
export function songNotes(line: SongLine, words: string | null = line.words): SongNote[] {
  const pieces = words === null ? null : words.split(' ').flatMap(w => { const p = w.split('|'); return p.map((t, i) => ({ t: t.replace(/_/g, ' '), joins: i < p.length - 1 })); });
  return line.notes.split(' ').map((t, i) => {
    const n = Number(t[0]), beats = t.includes('.') ? 0.5 : t.includes("'") ? 1.5 : 1 + (t.length - 1);
    return { n, beats, word: pieces ? pieces[i]?.t ?? '' : noteName(n), joins: pieces ? pieces[i]?.joins ?? false : false };
  });
}

export const songById = (id: string): SongDef | undefined => SONGS.find(s => s.id === id);
