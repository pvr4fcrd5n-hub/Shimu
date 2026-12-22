# Cómo escribir un cuento para la Biblioteca Mágica

A story is one file, `src/data/stories/text/<id>.ts`, plus its line in `src/data/stories/meta.ts`
(title, English title, shelf, level, cover). The file exports one `StoryBody`
(`src/data/stories/types.ts`). It is drawn as a pop-up book: every page is a paper background with
things and characters that stand up out of it. Nothing else has to be programmed.

Models to copy from: `text/farolito.ts` (level 1) and `text/calcetin.ts` (level 2).

```
STORY=<id> npx vitest run tests/data/stories.test.ts     # checks one story (without STORY: all of them)
gallery.html?view=story&id=<id>&page=<n>&fmt=tall|wide   # one page, with the dev server running
```

## The words

- Spanish (Mexico), warm, clear and funny, for children of 6 to 10. Show what happens; no lecture and
  no "moraleja" at the end (one last line that makes you smile is perfect).
- Every page changes something: a try, a surprise, a joke, a clue. It must be good to hear aloud:
  sounds ("¡Plop!"), things that repeat with a small change, short dialogue with a long dash
  (`—¡Hola! —dijo Tito.`).
- Our own stories: no plots, names or phrases from existing tales, films, shows or games. No brands.
- Nothing frightening, nobody made fun of, nobody hurt. Food is never an animal (animals are friends).
- The player is `{nombre}` and stands on the page as `who: 'you'` (their own character); their pet is
  `'pet'`. Say nothing that shows if the player is a girl or a boy ("{nombre} se rio", not "contenta").
- `[palabra|word]` marks a word that can be tapped to hear it in English: one or two on every page,
  simple words a child learns first (things, colours, numbers, actions). Best when the page shows that
  thing: a tap makes it jump. The English must be right for that sentence (`[tres|three]`).

| level | pages | words on a page | longest sentence | questions |
| --- | --- | --- | --- | --- |
| 1 | 7–9 | 7–26 | 13 words | 2–3 |
| 2 | 8–10 | 12–38 | 17 words | 3 |
| 3 | 10–12 | 20–50 | 20 words | 3 |

## The scenes

`{ set, time, fx, props, cast }`. The same names on several pages keep the place; change `set` or
`time` when the story moves.

- Places: `x` −1 left edge … 1 right edge, `z` −1 back … 1 front, `y` how high it floats (1 = as high
  as a character is tall). `size` 1 is the usual size; 0.7 … 1.4 is a good range.
- A phone shows a narrow page: at most 3 characters (4 if small) and 1 to 4 things. Leave 0.5 between
  two neighbours in `x`, or put one clearly behind (`z` 0.7 less) and to the side. Nothing in front of
  a face: big things go to the back (`z` −0.6 … −0.2) and small ones to the front (`z` 0.4 … 0.8).
- The hero is near the middle, a little to the front (`z` 0 … 0.3), and bigger (`size` 1.1–1.2).
  Two who talk look at each other (`look: 'right'` / `'left'`).
- Every page must look different from the one before: someone comes, something falls, it gets dark.
- `cast` of the island (`who`): tula (turtle, librarian), robin (robin, "Miss Robin", teaches
  English), castor (beaver, builder), luna (axolotl, "Doctora Luna", science), coco (capybara, "Nana
  Coco", the café), tito (raccoon, the shop), brisa (pelican, "Capitán Brisa", the balloon), mimi
  (hummingbird, the mail), olita (puppy, the beach), pino (sleepy little bear, storyteller), estela
  (lamb, stars and numbers), mora (skunk, little witch), lumi (a little star). How each one talks:
  `voice` in `src/data/npcs.ts`.
- A story's own characters go in `cast: { nombre: … }` at the top: an animal (`critter`: a species of
  `AnySpeciesId`, with its colours) or a paper character with a face (`cutout`: star, cloud, moon, sun,
  drop, seed (and what it grows into: seed_root, seedling, bud, sunflower), leaf, snowflake, lighthouse, boat, whale, octopus, book, island, kite, lamp). One that
  changes colour is two entries.
- Things: the names in `src/data/stories/props.ts`. Backgrounds (`set`), what moves in the air (`fx`),
  what a character does (`does`) and its `mood`: `types.ts`. A place already brings its own scenery
  (trees in the forest, houses in the town, waves on the beach): do not add more of the same.

## The questions

Three options each, about something said on `page` (the book opens there again after a wrong
answer). One can be about why something happened. Short answers (up to 44 letters), all of them
possible; the right one uses the page's own words. No tricks.

## Rules

Ids are forever (progress is saved by id). A `wild` story flies away first: it must be caught on the
island. When a shelf is complete its prize arrives, so a new story on an old shelf does not take the
prize back; for many new stories make a new shelf with its own prize.

The repository and the site are public: no real names, and only texts that are ours to publish.
