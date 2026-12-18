# Writing study content for Shimu

Study packs are JSON files in `public/content/packs/<id>.json`, listed in
`public/content/index.json`. The app loads the index at launch, so a new or updated pack reaches
the children without reinstalling anything. This guide covers the format, the rules that keep the
children's progress safe, and how to write good questions for 7-9 year-olds ('peque') and for 10+
('grande'). How the engine uses packs is described in `docs/LEARNING.md`.

Packs are written from the family's school material (a worksheet, the unit of the English book, a
spelling list). **Write our own questions about the same topics. Never copy textbook pages,
exercises word for word, pictures or scans.** The repository is public: no real names of the
children, teachers, schools or places. Invented first names (Ana, Leo, Mía, Tomás…) are fine.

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
          "teach": [ { "title": "Animales", "text": "Escucha y repite: cow, pig, hen.", "visual": { "kind": "emoji", "value": "🐄" } } ],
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
| `grade`, `description`, `icon`, `color` | optional; `color` is `"#RRGGBB"`. |
| `passages`   | texts that questions point at (§5). |
| `units`      | at least one; each with `id`, `title`, optional `description`, and `skills`. |

A **skill** has `id`, `title`, an optional `goal` (one line the parent reads), optional `teach`
cards, and `items` and/or `generators` (at least one item or one generator).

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

Good ids are short and readable: `col-red`, `fam-mom`, `faro-q1`, `acento-arbol`.

## 3. Questions

Every question has `id`, `type`, `prompt` and optionally:

| field     | meaning |
|-----------|---------|
| `lang`    | language of the prompt if it differs from the pack's `promptLang` (an English sentence in a Spanish-prompt pack). |
| `say`     | `{ "text": "cat", "lang": "en" }`: the sound to play (the English word, a sentence). |
| `autoSay` | `true`: play `say` when the question appears (listening questions). Needs `say`. |
| `visual`  | a picture built in code (§4). |
| `hint`    | a nudge shown on request ('learn'/'review' only; a hinted answer does not count as first try). |
| `explain` | shown after a miss: the why, in one kind sentence. |
| `level`   | 1 easy … 3 hard. |
| `tags`    | free labels; `"acentos"` makes Spanish accents count in typed answers. |
| `passage` | id of a passage this question is about (§5). |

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

### tf: true or false

```json
{ "id": "col-banana", "type": "tf", "prompt": "The banana is yellow.", "lang": "en",
  "visual": { "kind": "emoji", "value": "🍌" }, "say": { "text": "The banana is yellow.", "lang": "en" },
  "answer": true, "explain": "Sí: el plátano es amarillo, yellow." }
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

`word`: letters, spaces and apostrophes only. `extraLetters` (0-8) adds distractor tiles. Older
players may type instead of using tiles.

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
double spaces, `'` vs `’` and a final period do not matter. Spanish accents are optional, unless the
question has `"tags": ["acentos"]`: then «arbol» is wrong for «árbol» and the child is told to look
at the accents. Number questions accept `1000`, `1 000`, `1,000` and the number in words in Spanish
or English. Choices (mcq, tf, match, sort, order, bank) are exact.

## 4. Visuals (pictures made in code)

```json
{ "kind": "emoji", "value": "🐢" }
{ "kind": "text", "value": "7 × 8" }
{ "kind": "clock", "h": 3, "m": 30 }                                       // h 1-12, m 0-59
{ "kind": "fraction", "shape": "circle", "parts": 4, "filled": 3 }         // circle | bar | square; parts ≤ 12; filled ≤ parts
{ "kind": "dots", "rows": 3, "cols": 4 }                                   // 1-12 each: "3 groups of 4"
{ "kind": "numberline", "min": 0, "max": 20, "step": 2, "mark": 14 }       // at most 20 ticks; mark inside
{ "kind": "icon", "id": "subject_mate" }                                   // an icon of the app
```

Use them on questions (`visual`), options and pairs, teach cards and passages.

## 5. Passages: several questions about one text

```json
"passages": [
  { "id": "faro", "title": "La luz del faro", "lang": "es",
    "text": "En la punta de la isla vive Tomás, el guardián del faro…" }
],
…
{ "id": "faro-q1", "type": "mcq", "passage": "faro", "prompt": "¿Dónde vive Tomás?", "options": ["En el faro", "En el muelle", "En el bosque"], "answer": 0 }
```

- Questions with the same `passage` always appear together, in pack order, with the text above
  them. Keep them in one skill. 4-5 questions per passage is a good size.
- Length: up to 120 words for 'peque', up to 350 for 'grande' (the validator warns over). For
  10+ a reading of 120-200 words works well in one session.
- `lang` defaults to the pack's `targetLang` (an English story in an English pack needs nothing).

## 6. Teach cards

```json
{ "title": "La tabla del 4", "text": "Multiplicar por 4 es sacar el doble del doble.",
  "example": "4 × 6: el doble de 6 es 12, y el doble de 12 es 24.", "visual": { "kind": "dots", "rows": 4, "cols": 6 },
  "say": { "text": "four times six is twenty-four", "lang": "en" } }
```

Shown once, before the first questions of a skill. 1-3 cards per skill, one idea per card.
`text` is read in `lang` (default `promptLang`), `example` in `targetLang`.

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
  { "kind": "compare", "id": "cmp", "max": 1000 }
]
```

Mind the size: a session brings at most 5 new items, and the next skill of a pack opens only
when every item of the current one has been seen once. A generator with 144 facts keeps the child
in one skill for weeks. Prefer several small skills (one table, one step of the clock) over one
huge one.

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
- `explain` kind and concrete: «Red es rojo 🔴.», never «¡Mal!».

For 10+ ('grande'):

- Readings of 120-200 words, 4-5 questions: literal, vocabulary in context, inference, sequence.
- Typing is fine (fill without bank, number, spell typed). Tag spelling-rule items with `"acentos"`.
- Word problems with two steps, real numbers (pesos, minutes, kilometres).
- Exams use the same items: write enough per skill for a fair sample.

Always: correct Spanish of Mexico and natural school English; no brands, no real people, no scary or
sad content; everyone can win (no trick questions).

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
6. `npm run build` and deploy. The app picks up the new index at the next launch.

Errors name the exact place, for example
`units[0].skills[1].items[3] (id "cow-mcq"): answer must be the index of the right option, 0-3 (0 = first), not 4`.
