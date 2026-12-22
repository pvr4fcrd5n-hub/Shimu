# Cómo escribir un cuento para la Biblioteca Mágica

A story is one file, `src/data/stories/text/<id>.ts`, plus its line in `src/data/stories/meta.ts`
(title, English title, shelf, level, cover). The file exports one `StoryBody`
(`src/data/stories/types.ts`). It is drawn as a pop-up book: every page is a paper background with
things and characters that stand up out of it. Nothing else has to be programmed.

Models to copy from: `text/farolito.ts` (level 1) and `text/calcetin.ts` (level 2).

```
STORY=<id> npx vitest run tests/data/stories.test.ts     # checks one story or film (without STORY: all of them)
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
| 4, in chapters | 24–48 | 5–56 | 64 words | 5–12, one or two a chapter |
| film | 11–15 | 8–26 | 18 words | 2–3 |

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

## A long story, in chapters

Level 4 (`text/lu_*.ts`, the Cuentos de Lunaria). Besides the pages it has `chapters: [{ title, from }]`
(`from` = the page it starts on; at least 3 pages each; `parts` in `meta.ts` = how many) and
`theatre: true`:

- **Theatre**: while `set` and `time` stay the same the paper stays up and only what changes moves. A
  character on both pages walks from one place to the other, a thing goes to its new spot, who is new comes
  in (`from: 'left' | 'right' | 'above' | 'below'`, or pops up) and who is gone leaves. So keep each one's place unless
  it has a reason to move, and put a new `set` or `time` where a leaf should turn.
- `src/data/stories/stage.ts` writes scenes shortly: `const gray = place('lunaria_gray', [always here])`, then
  `scene: gray([on('a', -0.5, 0.3, { look: 'right' })], [it('jar', 0.4, 0.5)], 'lights')`.
- Up to 9 characters and 9 things a page; nobody closer than 0.26 in `x` and 0.4 in `z` at once. The more there
  are, the smaller they all are drawn (one size for each place, so nobody shrinks in front of the reader).
- A chapter ends with its own questions; the reader goes on another day where the last one ended.
- Text: a line break starts a paragraph; `*…*` is whispered (slanted letters).
- `fx: 'lights'` and a mirror with `with: { ripple: true }` sound like magic when they begin.

**The family in the story.** The heroines are the players. In braces go names that only the family's own
devices know (Zona de papás → Jugadores → ¿Quién es quién?): `{a} {b}` the twins, `{c}` the older girl,
`{bro} {papa} {Papa} {pa} {mama} {Mama} {ma}` and the fox and the boy `{fox} {FOX} {boy}`. The same roles are
characters: `on('a', …)`, `'b' 'c' 'bro' 'papa' 'mama' 'abuela'`. Without names the book uses its own
(`BOOK_NAMES` in `family.ts`). **Never write a real name in a story file, a test or a commit.**

Places of Lunaria (`src/engine/library/lunaria/sets.ts`) and what `time` means in each:

| place | day | sunset | night |
| --- | --- | --- | --- |
| `attic`, `bedroom` | morning | evening / first light | moon in the window, a lamp |
| `dining` | day | evening | evening |
| `lunaria` | full of light | the stars are going out | hardly any left |
| `lunaria_gray` | without its names | — | the moon wrapped in grey cloth |
| `lunaria_snow` | winter, always night | | |
| `whispers`, `mist` | a clearer night | — | dark |
| `tower` | the jars are full of stars | — | empty jars, stars in the window |
| `loom` | moonlight to the bottom of the cave | — | no light |
| `silence` | the names are back | — | grey |
| `lookout` | cool | warm: the old fox shines again | cool; stand on the hill at `x 0.16, z -0.52, y 0.76` |

People and things of Lunaria: `src/data/stories/lunaria/cast.ts` and `props.ts` (each says what its `with` takes).

## A film for Cine Luciérnaga

A film is a story on the shelf `cine` (`text/film_*.ts`): told aloud, two or three minutes, with nothing to
read but its subtitles. It is always a theatre, without chapters.

- One idea, told in the order a child would ask it. Every fact must be true and checked; when the picture
  cannot be (sizes, distances, something invisible), the film says so.
- Its things move on by themselves: give the same thing on the next page with other numbers in `with`
  (`it('film_earth', 0.2, -0.2, { with: { lon: 40 } })`) and it goes smoothly from one to the other. Such a
  thing is declared `'calm'` in `src/data/stories/films/*.ts`.
- `shot: { x, y, zoom }` on a page moves the camera: `zoom` 1 is the whole stage, 1.8 the closest.
- The cinema's frame shows a little less than the page: keep who is on it within x ±0.7 and what the words name
  below the velvet at the top (about y 1.2 with `zoom` 1, less when closer). To compare things from one page to the
  next, give those pages the same `shot`. Always look at a film in the cinema itself, upright and lying down, and
  let its movements finish: the page alone hides what the frame cuts.
- The player and their friends can be in it (`you`, the islanders). One film opens each day, in the order of
  `meta.ts`: put a new one at the end.

## The questions

Three options each, about something said on `page` (the book opens there again after a wrong
answer). One can be about why something happened. Short answers (up to 44 letters), all of them
possible; the right one uses the page's own words. No tricks.

## Rules

Ids are forever (progress is saved by id). A `wild` story flies away first: it must be caught on the
island. When a shelf is complete its prize arrives, so a new story on an old shelf does not take the
prize back; for many new stories make a new shelf with its own prize.

The repository and the site are public: no real names, and only texts that are ours to publish.
