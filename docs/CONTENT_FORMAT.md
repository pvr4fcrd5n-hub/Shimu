# Writing study content for Shimu

Study packs are JSON files in `public/content/packs/<id>.json`, listed in
`public/content/index.json`. The app loads the index at launch, so a new or updated pack reaches
the children without reinstalling anything. This guide covers the format, the rules that keep the
children's progress safe, and how to write good questions for 7-9 year-olds ('peque') and for 10+
('grande'). How the engine uses packs is described in `docs/LEARNING.md`.

Packs are written from the family's school material (a worksheet, the unit of the English book, a
spelling list). **Write our own questions about the same topics. Never copy textbook pages,
exercises word for word, pictures or scans.** The repository is public: no real names of the
children, teachers or schools, and no private places (the family's town, street, school or
classroom). Real cities and countries as general knowledge ("Mérida", "México") are fine, and so
are invented first names (Ana, Leo, Mía, Tomás…) and the island's characters (Tula, Miss Robin,
Castor, la Doctora Luna…).

(Stories for the library are another format: `docs/STORIES.md`.)

## 1. The shape of a pack

```json
{
  "id": "ingles-animales",
  "version": 1,
  "title": "Los animales en inglés",
  "subject": "ingles",
  "promptLang": "es",
  "targetLang": "en",
  "grade": "2.º de primaria",
  "description": "Animales de la granja y del mar, para escuchar y escribir.",
  "icon": "subject_ingles",
  "color": "#6FB7E8",
  "audience": "peque",
  "default": true,
  "passages": [],
  "units": [
    {
      "id": "granja",
      "title": "En la granja",
      "description": "Vaca, cerdo, gallina…",
      "skills": [
        {
          "id": "nombres",
          "title": "Los nombres",
          "goal": "Reconoce 8 animales de la granja en inglés",
          "teach": [ { "title": "Animales", "text": "Escucha y repite.", "words": [
            { "text": "cow", "means": "vaca", "visual": { "kind": "thing", "is": "cow" } } ] } ],
          "items": [ ],
          "generators": [ ]
        }
      ]
    }
  ]
}
```

| field        | rules |
|--------------|-------|
| `id`         | `[a-z0-9_-]`, at most 40 characters. Same as the file name. Never changes. |
| `version`    | positive integer. **Bump it on every change.** |
| `title`      | Spanish, short; the children see it as the quest subtitle. |
| `subject`    | `ingles`, `mate`, `espanol`, `ciencias` or `otros` (picks the teacher on the island). |
| `promptLang` | language the prompts are written in (`es` or `en`). Usually `es`. |
| `targetLang` | language of the answers / being learned. Options are read aloud in it by default. |
| `audience`   | `peque` (7-9), `grande` (10+) or `all` (default `all`). |
| `default`    | `true`: offered automatically to every player the audience fits (see §8). |
| `pace`       | For school work. `"repaso"`: the child already saw it (a holiday review notebook, a finished book): every lesson opens the next skill, two when it goes well. `"clase"`: the class is seeing it now (the book just begun): one lesson to learn a skill, one to practise it. Leave it out for anything else (the tables, a language from zero). See "Pace" below. |
| `after`      | id of the pack that goes before this one: this pack waits until that one has no skill left to start. See "One pack after another" below. |
| `pictures`   | 3D scenes that questions, cards and texts show (§4b). |
| `words`      | English words that only the Spanish explanations use ("No se dice mouses"), so that they are read in English too. Every word of an English question, option, `say` or `example` is known already. |
| `grade`, `description`, `icon`, `color` | optional; `color` is `"#RRGGBB"`. |
| `passages`   | texts that questions point at (§5). |
| `units`      | at least one; each with `id`, `title`, optional `description`, and `skills`. |

A **skill** has `id`, `title`, an optional `goal` (one line the parent reads), optional `teach`
cards, and `items` and/or `generators` (at least one item or one generator).

**Titles become quest titles.** The child sees "Aprende: <skill title>" or "Repasa: <skill title>"
(several skills of one unit: the unit title). So skill and unit titles are Spanish (also in an
English pack), read well after "Aprende:", and have no colon of their own: "Las tablas revueltas
del 2, 5 y 10", "La hora en punto y la media hora", "El día de Tomás". Not "Revueltas: 2, 5 y 10",
"Reading: Tomás's day" or "En punto y y media" (the validator warns about ":" and "y y").

Unknown fields produce a warning ("typo?"): they are ignored by the app.

## 2. Ids are forever

The children's progress (Leitner boxes) is keyed by item ids: `"<packId>/<itemId>"`, and for
generated facts `"<packId>/<generatorId>:<factId>"`.

- Item ids and generator ids are unique **in the whole pack**; unit ids unique in the pack; skill ids
  unique in their unit; passage ids unique in the pack. Same charset and length as the pack id.
- **Never reuse an id for a different question.** To fix a typo in a question, keep its id. To
  replace a question with a different one, give the new one a new id and delete the old one (its
  saved progress is kept, harmlessly).
- Never rename a pack, unit, skill, item or generator id once published. Titles can change freely.
- Moving an item to another skill is fine (the key does not contain the skill).
- Changing a generator's range (for example `max` of a `compare` generator) changes its facts:
  prefer adding a new generator with a new id.
- Bump `version` on every change, in the pack and in `index.json`.
- Taking a pack out of `index.json`, or a unit out of a pack, is safe on any day: what the children
  learned in it stays in their saved game (and counts again if it ever comes back). A lesson of today
  that was made from it and is still open goes the next time the game loads the content; another
  takes its place when the plan has one to give, otherwise the day has one lesson less and Día
  completo counts the lessons that are left. A child who is inside that lesson at that moment
  finishes it as a normal lesson; one who leaves it unfinished finds it gone (or replaced) right
  away. A pack that is still listed but could not be downloaded this time is not taken out: its
  lessons wait until it arrives.

Good ids are short and readable: `col-red`, `fam-mom`, `faro-q1`, `acento-arbol`.

## 3. Questions

Every question has `id`, `type`, `prompt` and optionally:

(`id`: never `__proto__`, `constructor` or `prototype`; the validator refuses them for every id.)

| field     | meaning |
|-----------|---------|
| `lang`    | language of the prompt if it differs from the pack's `promptLang` (an English sentence in a Spanish-prompt pack). |
| `say`     | `{ "text": "cat", "lang": "en" }`: the sound to play (the English word, a sentence). |
| `autoSay` | `true`: play `say` when the question appears (listening questions). Needs `say`. |
| `visual`  | a picture built in code (§4). |
| `hint`    | a nudge shown on request ('learn'/'review' only; a hinted answer does not count as first try). |
| `explain` | shown after a miss: the why, in one kind sentence, in the child's language (the pack's `promptLang`, usually Spanish), quoting the English when needed: «Ten to nine son las 8:50». |
| `level`   | 1 easy … 3 hard. |
| `tags`    | free labels; `"acentos"` makes Spanish accents count in typed answers. |
| `passage` | id of a passage this question is about (§5). |
| `gap`     | the gap of that passage this `mcq` fills (§5, "Sheets with gaps"). |

Options and pairs are written as a plain string (`"blue"`) or an object
`{ "text": "blue", "say": { "text": "blue", "lang": "en" }, "visual": { … } }`.

### mcq: multiple choice (2-6 options, no duplicates)

```json
{ "id": "col-red", "type": "mcq", "prompt": "Escucha y elige el color.",
  "say": { "text": "red", "lang": "en" }, "autoSay": true,
  "options": [ { "visual": { "kind": "emoji", "value": "🔴" } }, { "visual": { "kind": "emoji", "value": "🔵" } },
               { "visual": { "kind": "emoji", "value": "🟢" } }, { "visual": { "kind": "emoji", "value": "🟡" } } ],
  "answer": 0, "explain": "Red es rojo 🔴." }
```

`answer` is the index of the right option in the list as written. Options are shuffled on screen
unless `"shuffle": false` (use it for ordered scales such as "poco / algo / mucho").

A spelling question ("Which one is spelled correctly?" with `forty / fourty / fortee`) has **no
`say` on its options**: a voice reads the misspellings exactly like the right word, so the sound
does not help and makes the misspellings sound like real words.

### tf: true or false

```json
{ "id": "col-banana", "type": "tf", "prompt": "The banana is yellow.", "lang": "en",
  "visual": { "kind": "emoji", "value": "🍌" }, "say": { "text": "The banana is yellow.", "lang": "en" },
  "answer": true, "explain": "Sí: el plátano es amarillo, yellow." }
```

**Yes / No.** `"words": "yes"` writes Yes and No on the two cards. For a sentence to judge, put it in the
prompt itself after a line break; the whole prompt is read aloud:

```json
{ "id": "park-cat", "type": "tf", "words": "yes", "prompt": "Is it right?\nThere is a cat under the bench.",
  "visual": { "kind": "picture", "id": "park" }, "answer": false, "explain": "El gato está sobre la banca: on, no under." }
```

### match: join pairs (2-8 pairs, all lefts different, all rights different)

```json
{ "id": "col-match", "type": "match", "prompt": "Une cada palabra con su color.",
  "pairs": [ { "left": { "text": "yellow", "say": { "text": "yellow", "lang": "en" } }, "right": { "visual": { "kind": "emoji", "value": "🟡" } } },
             { "left": { "text": "green",  "say": { "text": "green",  "lang": "en" } }, "right": { "visual": { "kind": "emoji", "value": "🟢" } } } ] }
```

### order: put tokens in order (at least 2 tokens; optional distractors)

```json
{ "id": "sal-order", "type": "order", "prompt": "Ordena la frase.",
  "tokens": ["My", "name", "is", "Leo."], "distractors": ["are"] }
```

The right answer is `tokens` in the order written; distractors are mixed in and must not be used.
A distractor may not equal a token, compared without caring about capitals or spaces (`"the"` next
to the token `"The"` is refused: tapping either would look right).

### fill: complete the blanks

```json
{ "id": "col-sky", "type": "fill", "prompt": "Completa: el cielo es azul.",
  "text": "The sky is ___.", "answers": [["blue"]], "bank": ["blue", "red", "green"] }
```

- One `___` (three or more underscores) per blank; `answers` has one list of accepted answers per
  blank, in order (`[["is", "'s"]]` accepts both).
- With `bank` the child taps words; the first accepted answer of every blank must be in the bank.
  Without `bank` the child types (slow for 'peque': the validator warns).

### spell: build a word from letter tiles

```json
{ "id": "col-spell-red", "type": "spell", "prompt": "Escribe «rojo» en inglés.",
  "visual": { "kind": "emoji", "value": "🔴" }, "say": { "text": "red", "lang": "en" },
  "word": "red", "extraLetters": 2 }
```

`word`: letters, spaces and apostrophes only. `extraLetters` (0-8) adds distractor tiles (letters
that are not in the word). Older players may type instead of using tiles.

Accents: every accented letter of the word brings its plain twin as an extra tile automatically
(«canción» gives the tiles c a n c i ó n **and o**), so the tiles never give the accent away. Even
so, do not show the accented word in the prompt of an accent question: say it instead.

```json
{ "id": "ac-cancion", "type": "spell", "tags": ["acentos"],
  "prompt": "Escucha y escribe la palabra. Fíjate en el acento.",
  "say": { "text": "canción", "lang": "es" }, "autoSay": true, "visual": { "kind": "emoji", "value": "🎵" },
  "word": "canción", "extraLetters": 2, "explain": "Canción es aguda y termina en n: lleva acento." }
```

### number: type a number

```json
{ "id": "n10-listen", "type": "number", "prompt": "Escucha y escribe el número.",
  "say": { "text": "seven", "lang": "en" }, "autoSay": true, "answer": 7 }
```

`answer` is a finite number; `unit` (optional) is shown after the box ("cm", "pesos").

### sort: put items in groups (2-4 groups, each with items; labels different)

```json
{ "id": "n20-sort", "type": "sort", "prompt": "¿Es menos de 10 o más de 10?",
  "groups": [ { "label": "Menos de 10", "items": ["three", "seven", "nine"] },
              { "label": "Más de 10",   "items": ["twelve", "fifteen", "twenty"] } ] }
```

### memory: find the pairs (2-8 pairs)

```json
{ "id": "col-memory", "type": "memory", "prompt": "Memoria: encuentra las parejas.",
  "pairs": [ { "a": { "text": "white", "say": { "text": "white", "lang": "en" } }, "b": { "visual": { "kind": "emoji", "value": "⚪" } } },
             { "a": { "text": "black", "say": { "text": "black", "lang": "en" } }, "b": { "visual": { "kind": "emoji", "value": "⚫" } } } ] }
```

### How typed answers are checked

Typed answers (fill without bank, spell typed, number) are forgiving: spaces at the ends, capitals,
double spaces, `'` vs `’` and a final period do not matter. Spanish accents may be left out
(«arbol» for «árbol»), but an accent that is not in the answer is wrong («rábbit», «cáncion»).
With `"tags": ["acentos"]` the accents must be exactly right: «arbol» is wrong for «árbol» and the
child is told to look at the accents. Number questions accept `1000`, `1 000`, `1,000`, `−5` and the
number in words in Spanish or English (not `1 01`). Choices (mcq, tf, match, sort, order, bank) are
exact.

## 4. Visuals (pictures made in code)

```json
{ "kind": "emoji", "value": "🐢" }
{ "kind": "text", "value": "7 × 8" }
{ "kind": "clock", "h": 3, "m": 30 }                                       // h 1-12, m 0-59
{ "kind": "fraction", "shape": "circle", "parts": 4, "filled": 3 }         // circle | bar | square; parts ≤ 12; filled ≤ parts
{ "kind": "dots", "rows": 3, "cols": 4 }                                   // 1-12 each: "3 groups of 4"
{ "kind": "numberline", "min": 0, "max": 20, "step": 2, "mark": 14 }       // at most 20 ticks; mark inside
{ "kind": "column", "op": "sub", "a": 503, "b": 247 }                     // add | sub; 0-9999; for sub a ≥ b; "solved": true also shows the answer
{ "kind": "icon", "id": "subject_mate" }                                   // an icon of the app
{ "kind": "thing", "is": "drum" }                                          // one 3D thing alone (names: LESSON_THINGS)
{ "kind": "week", "on": [1, 3, 5], "is": "soccer_ball" }                   // the seven days, the thing on some: 0 = Sunday … 6 = Saturday
{ "kind": "picture", "id": "park" }                                        // a 3D scene of the pack's `pictures` (§4b)
```

`thing` is better than an emoji for a word of the lesson: it looks the same on every device. An option can be the
picture alone, or `{ "visual": …, "text": "drum" }`. `week` is for habits: "She plays soccer on Mondays."

`column` writes a sum or subtraction the school way, one number under the other with a column per
place (C D U). Use it for "sumas y restas en columna"; with `"solved": true` (teach cards, `explain`
pictures) it also shows the answer and the little carried / borrowed numbers.

A `number` question whose `visual` is a `column` (not `solved`) is answered **inside the picture**:
the child taps the digits into the answer boxes one column at a time, starting at the units, as on
paper (any box can be tapped to fix it). After a miss the picture shows the solved work (the carried
1, the crossed-out digits). `column_op` questions do this by themselves; a hand-written one needs
only `"type": "number"`, the `column` visual and `answer` = the result.

Use them on questions (`visual`), options and pairs, teach cards and passages.

## 4b. 3D pictures

A scene with the people and things of the game, described once in the pack's `pictures` and shown by any number
of questions, cards or texts:

```json
"pictures": [
  { "id": "park", "place": "park", "time": "day",
    "alt": "Leo waves next to a bench. A cat sleeps on the bench.",
    "things": [ { "is": "tree", "x": -3, "z": -1.4 },
                { "is": "bench", "x": 0, "z": 0.4 },
                { "is": "cat", "x": 0, "z": 0, "on": "bench", "how": "sleep" } ],
    "cast":   [ { "who": "leo", "x": 1.4, "z": 0.8, "does": "wave", "holds": "balloon" } ] }
]
```

- **Names.** Things, people, places and acts are the lists of `src/data/lessonThings.ts` (`LESSON_THINGS`,
  `LESSON_PEOPLE`, `LESSON_PLACES`, `LESSON_ACTS`); people are also the island friends' ids (`tula`, `robin`…) and
  `"you"`, the player's own character. `holds` takes the things marked `held`. The validator knows them all.
- **Units.** One character is 1 tall. `x` goes from -4 (left) to 4 (right), `z` from -2 (back) to 2 (front).
  A `map` may be wider. `turn` is in degrees, `size` a factor, `y` lifts something off the floor.
- **`on`.** `"on": "table"` puts it on top of the table of the picture; its `x` and `z` then count from the middle of
  the table. With two tables, `"table#2"` is the second in the list.
- **Things**: `how` (animals: `sleep`, `sit`, `eat`), `color` (`"#RRGGBB"`), `label` (a short tag). **The picture**:
  `time` (`day`, `sunset`, `night`), `sign` (words on the place's sign), `view` (`x`, `y`, `z` to look at, `zoom` 1-2,
  `high` 12-70 degrees). Leave `view` out unless the picture needs it.
- **Light and weather**: a `lantern` at `night` glows around it. For a rainy day indoors use `rainy_window` instead of
  `window`: grey sky, drops on the glass, and no patch of sun on the wall. Outdoors, a `rain` or `storm` cloud (lifted
  with `y`) makes it a rainy day: grey sky, falling drops, puddles. The place `snow` is a winter day of its own.
- **The place's sign** hangs over the `stage` and on the `classroom`'s board; outdoors it is a wooden board on two posts
  that finds a spot where nobody stands ("MAY", "THE BIG RACE").
- **Clothes and parts of the body**: a piece of clothing takes the `color` of the picture; the parts of the body
  (`hand`, `ears`, `knee`…) are a friendly bear with that part painted and pointed at. They are for options and cards.
- **`alt`** (always): the whole picture in one or two sentences. It is what a child who cannot see it gets.

Laying one out so that it reads on a phone:

- 5 to 10 things and people in all (the validator warns over 14). A picture is read at a glance.
- People and what matters at `z` 0.3 … 1.6; big things (trees, a slide, a bookshelf) at `z` -1.6 … -0.4.
- 1.1 between the middles of two people, 1.4 between big things. Nothing in front of what matters.
- Every sentence about it is true or false at a glance too: no "maybe", nothing half hidden, no doubtful colour.
  Give the `color` when a sentence names it: red `#F2706B`, blue `#6FA8E8`, green `#7FD494`, yellow `#FFD84F`, orange
  `#FFAA5C`, purple `#9B84DC`, pink `#FF9CC0`, white `#FFFDF8`, brown `#9A6B4F`.
- Do not put a child and an animal of the same kind together (Leo is a dog, Mía and Memo are cats, Ana is a
  rabbit, Beto and Nico are bears, Lupe is a fox).
- Reuse each picture in 4 to 8 questions: two or three are plenty for a skill. Look at every one in the game.

## 5. Passages: several questions about one text

```json
"passages": [
  { "id": "faro", "title": "La luz del faro", "lang": "es",
    "text": "Tomás vive en el faro, en la punta de la isla. Cada tarde sube a encender la luz…" }
],
…
{ "id": "faro-q1", "type": "mcq", "passage": "faro", "prompt": "¿Dónde vive Tomás?", "options": ["En el faro", "En el muelle", "En el bosque"], "answer": 0 }
```

- Questions with the same `passage` always appear together, in pack order, with the text above
  them. Keep them in one skill. 3-5 questions per passage is a good size (the validator warns when a
  passage has fewer than 3 questions, or when its questions are split across skills).
- When a passage has more questions than the child's session (a parent can set 4), the engine asks
  the most needed ones and the rest another day; still, 5 questions is a safe maximum.
- Every question must be answerable from the text alone, in one way only: if the text says "the
  wind put the light out" and later "he changed the burned bulb", "¿Por qué se apagó la luz?" has
  two answers. Read the text once more with each question in mind.
- Length: up to 120 words for 'peque', up to 350 for 'grande' (the validator warns over). For
  10+ a reading of 120-200 words works well in one session.
- `lang` defaults to the pack's `targetLang` (an English story in an English pack needs nothing).

### Sheets with gaps

A text whose words are missing, filled one by one: `{1}`, `{2}`, `{3}`… in the text, in reading order, and one `mcq`
for each with its `gap`:

```json
{ "id": "my-day", "title": "A day at the park", "text": "I {1} Ana. I {2} a dog. We {3} the slide." }
…
{ "id": "day-01", "type": "mcq", "passage": "my-day", "gap": 1, "prompt": "Which word goes in the gap?",
  "options": ["is", "am", "are"], "answer": 1, "explain": "Con «I» va «am»: I am Ana." }
```

- The gaps are asked in their order, one after another; other questions about the same text come after them.
- An answered gap shows its word (in an exam, the word that was chosen). When the lesson is shorter than the
  sheet, the gaps it does not ask are already filled.
- Every gap has exactly one question, always `mcq`, and its right option has a text. Three options work best.
- The rest of the text must decide each gap, and no other gap may give it away.
- At most 6 gaps in one text, 8 in the longest (the validator warns over), and 60-110 words.
- Read aloud, a gap is a short pause until it has its word.

### Chats and notes

`"style": "chat"` shows the text as messages: one line for each, always `Name: words`. 6-10 lines. Only the words are
read aloud, not the names. `"style": "note"` shows it on paper: a letter, a list, an invitation.

```json
{ "id": "plan", "title": "A plan", "style": "chat", "text": "Ana: Hi, Leo! Can you play?\nLeo: Yes, I can.\nAna: See you at 3:30!" }
{ "id": "note", "style": "note", "text": "Dear Mom,\nI am at the park with Leo.\nLove, Ana" }
```

## 6. Teach cards

```json
{ "title": "La tabla del 4", "text": "Multiplicar por 4 es sacar el doble del doble.",
  "example": "4 × 6: el doble de 6 es 12, y el doble de 12 es 24.", "visual": { "kind": "dots", "rows": 4, "cols": 6 } }
```

**Stars** mark the letters to notice, in `title`, `text` and `example`: `*d*rum`, `*kn*ife`, `the ball*s*`. They are shown in
colour and are not read aloud. Always in pairs, and only in teach cards (not in `say`): anywhere else a star is
shown as it is.

Fields: `text` (required), `title`, `lang`, `words`, `perRow`, `example`, `say`, `visual`. Shown once, before the first
questions of a skill. 1-3 cards per skill, one idea per card. `title` and `text` are read in `lang`
(default `promptLang`), then `say` in its own language, then `example` in `targetLang`: in an
English pack the example is the English model ("3:20 twenty past three"), in a Spanish pack it is
Spanish. Use `"lang": "en"` on a card whose text is English (a word list), and `say` only for the
English a Spanish card teaches. The English words inside a Spanish text (card, prompt, `hint`, `explain`) are read in
English and stand out in violet by themselves: write "Pen es pluma" or "pen = pluma" and mark nothing.

**Words** (`words`): what a language card teaches, one tile for each: its picture, the word, what it means, and its
sound when it is touched. Use them on every card that names words; the text then says only the idea, in one or two
short sentences.

```json
{ "title": "En mi salón", "text": "Toca cada cosa y dila.", "lang": "es",
  "words": [ { "text": "pencil", "means": "lápiz", "visual": { "kind": "thing", "is": "pencil" } },
             { "text": "*b*ook", "means": "libro", "visual": { "kind": "thing", "is": "book" } } ] }
```

- `text` is in the target language and may have stars; `means` is in the language of the explanations. `say` only when
  the letters are not enough (`{ "text": "a", "say": "uh" }`). A card with words needs no `say` of its own: they are read
  one by one after the text, and then the `example`.
- The card picks its shape: **tiles** (words), **rows** (when one of them ends in `.`, `!` or `?`, or is longer than 16
  letters) or a board of **keys** (single letters, up to 26: they need nothing else, and say their names).
- At most 6 tiles (9 when they are numbers or tiny words) and 5 rows. `perRow` (2, 3 or 4) puts them side by side on a
  phone; use 2 for pairs that are compared (`den` / `ten`, `one duck` / `two ducks`): a pair is never split.
- One word may be there twice with two meanings (`short`: "bajito", "corto").
- The names of the pictures are in `src/data/lessonThings.ts`: somebody doing it (`run`, `sad`), two of them for the
  plurals (`two_ducks`), where it is (`in_box`), parts of the day, places on a postcard (`beach`, `park`).

Math cards follow the engine's reading of a multiplication: **a × b = a groups of b** («3 × 5 son
tres manos de 5»; the dots picture of 3 × 5 has 3 rows of 5). Say "y es lo mismo al revés" when a
trick uses the other order. Write "=" only between equal amounts ("6 × 4: 3 × 4 = 12, y el doble de
12 es 24", never "6 × 4 = el doble de 12").

## 7. Generators: endless practice from a few lines

A generator lists a finite set of **facts** with stable ids. Each fact is an item for the
spaced repetition (its key is `"<packId>/<generatorId>:<factId>"`), and every time it is asked the
engine builds a question with a random look, so the same fact can look different another day.
Distractors come from common mistakes and are never equal to the answer.

| kind | fields | fact ids | forms |
|------|--------|----------|-------|
| `times_table` | `tables` (1-12), `max` (1-12, default 10), `forms` (`product`, `missing`, `groups`) | `"4x7"` = 4 × 7, for every table × 1…max | product: choose, number pad, or a tiny word problem in Spanish; missing: `___ × 7 = 28`; groups: a dots picture (count, or pick the multiplication) |
| `add_sub` | `op` (`add`, `sub`, `mixed`), `max` (≤ 100), `carry` (false: no carrying/borrowing) | `"8+5"`, `"13-5"` (sum ≤ max, no negatives) | choose, number pad, missing number, word problem |
| `clock` | `lang` (`en`/`es`), `step` (60, 30, 15, 5), `ask` (`read`, `choose_clock`) | `"3-30"` = 3:30, H 1-12 | read: a clock → pick the phrase; choose_clock: a phrase (shown and said) → pick the clock |
| `fraction` | `denominators` (2-12), `shapes` | `"3-4"` = 3/4, numerators 1…D-1 | name the picture, pick the picture, a story with food |
| `number_words` | `lang`, `min`, `max` (0-1000, min ≤ max) | `"16"` | write (number → word), read (word → number), listen, type the number, spell short words |
| `compare` | `max` (10-100000) | `"47-74"`: 30 fixed pairs chosen from `max` | pick `<`, `>`, `=`; pick the bigger / smaller number |
| `column_op` | `op` (`add`, `sub`), `digits` (2 or 3), `regroup` (default true: every fact carries / borrows; false: none does) | `"156+278"`, `"503-247"`: 40 fixed facts chosen from (op, digits, regroup), both numbers with `digits` digits | a `column` picture: number pad (3 in 5) or choose (2 in 5, wrong options are the real mistakes: no carrying, smaller digit from the bigger) |
| `series` | `step` (2-100), `max` (≤ 1000, at least 6 × step) | `"45"` = 45, 47, 49, 51 for step 2: 24 fixed starts chosen from (step, max) | the next number, a missing number (2nd or 3rd), "¿De cuánto en cuánto avanza?" |

**Generators and language.** `clock` and `number_words` are bilingual: their prompts follow the
pack's `promptLang` (and the clock's explanation too: «1:00 se dice «one o'clock».»). The math
generators (`times_table` word problems, `add_sub`, `fraction`, `compare`, `column_op`, `series`) write their prompts in
Spanish only, which fits the current math packs; do not use them in a pack whose `promptLang` is
`en` (the questions would mix languages). Numbers are shown the Mexican way (`19,704`) and minus as
`−`; the voice reads them right.

Phrases the clock uses:

- English: `three o'clock`, `half past three`, `quarter past three`, `quarter to four`,
  `five past three`, `twenty to four`.
- Spanish (México): `la una`, `las tres`, `las tres y media`, `las dos y cuarto`,
  `cuarto para las cuatro`, `veinte para las seis`, `la una y diez`.

Number words: Spanish `dieciséis, veintidós, treinta y uno, cien, ciento uno`; English
`twenty-one, forty, one hundred one` (shown; `one hundred and one` is accepted when typed).

Examples:

```json
"generators": [
  { "kind": "times_table", "id": "t4", "tables": [4], "max": 10 },
  { "kind": "clock", "id": "clk30", "lang": "en", "step": 30 },
  { "kind": "number_words", "id": "nw20", "lang": "en", "min": 11, "max": 20 },
  { "kind": "fraction", "id": "fr", "denominators": [2, 3, 4] },
  { "kind": "add_sub", "id": "as20", "op": "mixed", "max": 20, "carry": false },
  { "kind": "compare", "id": "cmp", "max": 1000 },
  { "kind": "column_op", "id": "suma3", "op": "add", "digits": 3 },
  { "kind": "series", "id": "de5", "step": 5, "max": 500 }
]
```

When to use the newer ones:

- `column_op`: "sumas y restas de transformación" (2nd grade): written sums and subtractions in
  columns. The facts arrive in teaching order: for 3 digits, carrying / borrowing only in the units,
  then only in the tens, then both (subtractions end with a 0 in the tens, like 503 − 247); for
  2 digits, small numbers first. Use `"regroup": false` for the first step, before carrying.
- `series`: counting on "de 2 en 2", "de 5 en 5", "de 10 en 10"…: one generator per step. The first
  facts start on a multiple of the step (0, 5, 10…), the later ones anywhere up to `max`.

Do not also write an authored item that asks exactly what a generator asks (a "Spell 40." item
next to a `number_words` generator that covers 40): vary it (listen and spell, with no numeral) or
leave it out.

Mind the size: a session brings at most 5 new items (8 for a 'grande' player), and the next skill
of a pack opens once 12 items of the current one were seen (or all of them, when it has fewer). A
generator with 144 facts no longer holds the pack back, but its facts still arrive a few at a time
over many days. Prefer several small skills (one table, one step of the clock) over one huge one:
each small skill gets its own "Aprende" lesson and its own progress bar.

### How the day's lessons are picked (in plain words)

A parent turns on some packs (or some units of a pack) and sets how many lessons a day. Every day:

- **Each subject takes its turn.** The pack that was practised longest ago comes first. With three
  packs and two lessons a day, every pack gets a lesson at least every other day. A new player (no
  lessons yet) still gets a different pack first each day.
- **New material keeps coming.** Inside a pack, a review lesson ("Repasa") is followed by a lesson
  with something new ("Aprende"), as long as the pack has unseen questions and not too many
  reviews are waiting (more than one lesson's worth). When many reviews wait, reviews come first.
  But never more than 4 days in a row without an "Aprende" while something new is left.
- **Topics go in order.** A pack teaches its skills in the order they are written; the next skill
  starts once 12 questions of the current one were seen (or all of it, if it is shorter).
- **Nothing is forgotten.** A review is led by the topic that has gone the longest without practice, and
  a topic with missed questions waits less. An "Aprende" also brings along a couple of questions of the
  topic that has waited the longest, from any unit. A missed question comes back in about a week or less.
- **Nothing is lost.** Packs and units that are turned off stay off. The number of questions per
  lesson is the parent's setting. Exams work as before.

**Pace: brand-new material, a review, or the book of the class.** The rules above suit things the child has
never seen (the tables, a language from zero): slow, with many reviews. School work moves on faster, and a
pack says which kind it is with `pace`:

- `"repaso"`: the child worked on every topic at school and the notebook touches all of them in a few weeks.
  Every lesson of the pack opens its next skill ("Aprende: …", mostly questions of that skill plus a couple of
  the earlier topic that waited the longest) until all its skills were started. When the lesson before went
  well (85 % right at the first try) and the next skill of the unit fits too, the lesson opens **two**: the
  cards and questions of one, then the cards and questions of the other;
- `"clase"`: the class is on this book now. One lesson learns a skill, the next one practises it, then the next
  skill, whatever is waiting: the book does not stop because reviews piled up;
- in both, a skill counts as started after 3 of its questions, half of every review is fresh exercises while
  the skills still have some, and the least practised skill of the lesson gets them (as many subtractions as
  sums);
- so put skills that belong together in one **unit** (a review lesson mixes up to three skills of one unit), in
  the order they are taught, with short skills that open in one lesson (a text and its questions count whole),
  and keep one generator per skill.

How many lessons a pack gets depends on the day: three lessons a day are one of each subject
(mathematics, Spanish, English), and the packs of a subject take turns. With three packs of
mathematics and three of Spanish for the little ones, each of those review packs has a lesson every
third day: seven lessons in three weeks, enough to start every skill of a pack with up to seven
skills. English goes one step at a time (the others wait, see below): the basics (`ingles-inicio`, about
two weeks with the two extra lessons a day of the "Refuerzo", which a little one has unless a parent says otherwise; three to four
with one or none), the review of the finished book (two weeks more; four with one or none), and only then the book of the class
(`tests/learning/content.test.ts` plays those weeks and checks the order). A parent who wants more of a
subject turns packs of the others off.

**One pack after another.** Two English books in a row, the review first and the new one after it? Give the second
pack `"after": "<id of the first>"`:

- while the first is in the child's plan and still has a skill to start (among the units turned on), the second
  gets no lesson. The parents' page says "Empieza al terminar «…»", with a button to start it now ("Empezar ya");
- once every skill of the first was started, the second begins the next day and gets two lessons for each one of
  the first, which keeps its reviews;
- with the first one turned off, not in the plan or not loaded, the second goes on as if it had no `after`;
- packs can wait in a row (a third after the second). A circle is a mistake: the first of the list goes.

The rules and numbers are in `docs/LEARNING.md` §3 and `src/core/learning/config.ts` (`plan`).

## 8. Audience and default: reaching the right child without names

Packs never name a child. Each player has a play style (`peque` for 7-9, `grande` for 10+).

- `audience: "peque" | "grande" | "all"` says who a pack is written for.
- `default: true` means: the first time a player whose play style fits meets this pack, it is added to
  their study plan with all its units. A parent can turn it off or pick units in the parent pages;
  a pack turned off is never offered again.
- `default: false` (or missing): the pack is only available when a parent turns it on.

So a pack for "the twins' English unit 4" is `audience: "peque"`, `default: true`; a pack for one
specific exam can stay `default: false` and the parent enables it for the right player.

## 9. Sizes

- A skill: 6-15 items (at least 4, or a generator). One idea per skill ("the colours",
  "half past", "words with tilde in the last syllable").
- A unit: 1-4 skills. A pack: what a school unit or a holiday topic covers.
- A session is 4-20 questions (the parent sets it; 8 by default), and the day brings up to 3
  study quests across subjects.

## 10. Do's and don'ts

For 7-9 ('peque'):

- Prompts short (under 140 characters; the validator warns), one instruction, words a new reader knows.
- Prefer taps over typing: mcq, tf, match, memory, sort, fill with `bank`, spell with tiles.
- Put `say` on every English word, and `autoSay` on listening questions. English options need
  `say` or are read in `targetLang` automatically; Spanish options in an English pack need `say`
  with `"lang": "es"` (otherwise they are read with an English voice).
- Use emoji pictures; avoid options that are only long sentences (under 60 characters).
- Distractors plausible but clearly wrong: the same category (colours with colours).
- `explain` kind and concrete, in Spanish: «Red es rojo 🔴.», never «¡Mal!».
- Ask only words the teach cards show (a word in a memory game or a bank counts too), and ask every
  word they show at least once.
- Sort by something that is always true: «¿Es «ella» o «él»?» for mom / dad, not «¿adulto o niño?»
  for sister / brother (a sister can be grown up).
- Pictures must show the answer: a blue sky (🌤️) for "blue", not a white cloud.

For 10+ ('grande'):

- Readings of 120-200 words, 4-5 questions: literal, vocabulary in context, inference, sequence.
- Typing is fine (fill without bank, number, spell typed). Tag spelling-rule items with `"acentos"`.
- Word problems with two steps, real numbers (pesos, minutes, kilometres).
- Exams use the same items: write enough per skill for a fair sample.

Always: correct Spanish of Mexico and natural school English, and **one variety of English: US**,
as Mexican schools teach it (soccer, comic book, "one hundred one"; "quarter" and "a quarter" are
both fine for the time). No brands, no real people, no scary or sad content, and nothing a parent
would wince at (a child alone in danger, a child eating a whole cake). Everyone can win: no trick
wording. Listening and spelling contrasts (thirteen / thirty, forty / fourty) are good practice once
a card has taught them.

## 10b. From a worksheet to a pack (worked example)

The worksheet: "Unit 4: telling the time (o'clock, half past) and the days of the week".

0. Is it new for the child, a review of school work or the book of the class? A review notebook
   ("cuaderno de repaso") or a finished book becomes packs with `"pace": "repaso"` (`mate2-sumas-restas`,
   `esp2-verbos` and `ingles2-repaso` are the model); the book the class is on, `"pace": "clase"`
   (`ingles2-nuevo`); anything else keeps the default pace.
1. One pack per school subject and topic; here the topic joins an existing pack: the **unit**
   `la-hora` ("La hora") of `ingles-inicio`, which only has the time. Add to it and bump the
   pack's `version`.
2. Split the unit into **skills**, one idea each: "La hora en punto y la media hora" (a `clock`
   generator, `step: 30`) and "Los días de la semana" (written items).
3. For each skill write 1-3 **teach cards** with their `words` (picture, meaning).
4. Write **6-15 items** per written skill, mixing types (listen and choose, match, memory, fill with
   a bank, spell); every English word has `say`; `explain` after a miss in Spanish.
5. Never copy the worksheet's sentences or pictures: write new ones about the same words.
6. Give every item a new short id (`dia-lunes`, `dia-match`) and never reuse one.
7. Update `index.json` (`version`, `updated`), run `node tools/validate-content.mjs` and `npm test`.

An `index.json` entry (the fields must match the pack; `version` 6 is the pack after this change,
it is 5 today):

```json
{ "id": "ingles-inicio", "file": "packs/ingles-inicio.json", "version": 6, "title": "Inglés para empezar",
  "subject": "ingles", "default": true, "audience": "peque", "grade": "1.º a 3.º de primaria" }
```

## 11. The remote tasks feed (`public/remote/tasks.json`)

Parents can publish real-life tasks and letters without touching the device. The app downloads
the feed and applies it with `game.actions.applyRemoteFeed(feed)` (`applyRemoteFeed` in
`src/core/family.ts`). Format (`RemoteFeed` in `src/core/types.ts`):

```json
{
  "updated": "2026-12-20",
  "tasks": [
    { "id": "tender-cama", "title": "Tender la cama", "icon": "bed", "category": "hogar",
      "schedule": { "kind": "daily" }, "effort": 1, "needsApproval": false,
      "timeOfDay": "manana", "assignees": "all" },
    { "id": "leer-20", "title": "Leer 20 minutos", "category": "lectura", "effort": 2,
      "schedule": { "kind": "weekly", "weekdays": [1, 3, 5] }, "assignees": [0, 1],
      "startDay": "2026-12-21", "endDay": "2027-01-08", "note": "Un libro que tú elijas" }
  ],
  "letters": [
    { "id": "carta-navidad", "to": "all", "from": "Papás", "title": "¡Qué buena semana!",
      "body": "Estamos muy orgullosos de ustedes.", "gift": { "pearls": 50, "boxes": ["small"] } }
  ]
}
```

Tasks (a `TaskDef` without `createdAt`, `source`, `active`):

- `id` (required): the task becomes `remote_<id>`. A feed id is applied **once**: it is remembered
  (`task:<id>`) and never applied again, even if the parent later deletes the task on the device.
  To change a published task, publish it with a new id.
- `title` (required, up to 60 characters) and `schedule`: `{ "kind": "daily" }` (default),
  `{ "kind": "once", "day": "YYYY-MM-DD" }` or `{ "kind": "weekly", "weekdays": [0-6] }` (0 = Sunday).
  A task without a usable title or schedule is skipped.
- Optional: `icon` (default `star`), `category` (`hogar`, `estudio`, `lectura`, `cuerpo`, `familia`,
  `creatividad`, `habito`, `otro`; default `otro`), `effort` 1-3 (default 1), `needsApproval`
  (default: the family option), `timeOfDay` (`manana`, `tarde`, `noche`), `startDay`, `endDay`,
  `note`.
- `assignees`: `"all"` (default) or positions in the device's player order (`0` = first player).
  If none of the positions exists yet, the task waits and is retried with the next feed.

Letters:

- `id` (required, applied once as `letter:<id>`), `title` (up to 60 characters) and `body` required
  (a letter without them is marked applied and skipped), `from` (default "Papás", up to 24
  characters), `to` like `assignees`.
- `gift`: `pearls` (0-100) and/or `boxes` (any non-empty list gives one small box).
- With family devices linked, each letter reaches each player once, on the device that plays them.

No free text from children ever leaves the device; the feed only flows from parents to the game.

## 12. Checklist: validate, test, build, publish

1. Write or update `public/content/packs/<id>.json`. New pack: `version: 1`. Change: `version + 1`.
2. List it in `public/content/index.json`: `id`, `file` (`packs/<id>.json`), `version`, `title`,
   `subject`, `default`, `audience`, `grade` exactly as in the pack. Bump the index's `updated`.
3. `node tools/validate-content.mjs` (the whole index), or
   `node tools/validate-content.mjs --pack path/to/new.json` for a pack not listed yet. Fix every
   error; read every warning (a warning you can fix is a weak question).
4. `npm test` (includes "every shipped pack validates") and `npm run typecheck`.
5. Play it: `npm run dev`, a profile of the right play style, the parent pages to turn the pack on.
6. Commit as work in progress (`[skip ci] …`). It goes online with the next release, cut as
   `docs/DEPLOY.md` §1 says when the family asks for one; the app then picks up the new index at
   the next launch.

**New pieces and older versions of the app.** A device that has not updated yet checks a pack with its own
validator. It leaves out, whole, a pack with a `thing`, a `week` or a `picture`, and the other lessons go on. But it only
warns about fields it does not know: a pack whose only new pieces are `gap`, `style`, `words`, stars or `after` is
accepted there, and that device shows `{1}` in the text and does not wait. So give such a pack at least one 3D
`visual`, or put it online after the version that knows them.

Errors name the exact place, for example
`units[0].skills[1].items[3] (id "cow-mcq"): answer must be the index of the right option, 0-3 (0 = first), not 4`.
