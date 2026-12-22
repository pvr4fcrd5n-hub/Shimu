# Shimu — Voices

**Record only what never changes and is heard often**: the stories, the films, their English words, what the
friends say, hide-and-seek. Lessons, chores, letters and anything a parent types are read by the device: a new
task must never need a recording.

# Recorded voices

Everything the game reads aloud goes through `audio.say(text, lang, { who?, plain? })`. If there is a
recording of that exact line it is played; if there is none, or it does not sound within 1.2 s, the
device's own voice says the line, as it always did. Never both, never a change in the middle of a line.
With an empty `public/voces/index.json` the game is exactly the one without recordings.

- A recording is found by its text: `clipId(lang, text, who)` (`src/audio/clipId.ts`; white space and the way
  an accent is written do not count, everything else does). **Change one letter of a line and it loses its
  recording** until it is recorded again. Never change `clipId`: every recording is called by it.
- `public/voces/<id>.<hash>.mp3`, and `index.json` = `{ "v": 1, "clips": { "<id>": ["<hash>", bytes] } }`.
  The start of every word is inside the MP3 (an ID3 tag called `w`): it lights the words as they are said.
- `who` is a friend with a voice of their own (npc id, or `lumi`): theirs first, then the narrator's.
  In a lesson what is in Spanish is said by the friend who teaches the subject (the one on the screen), and what is
  in English by the English narrator (`byTeacher` in `src/ui/spoken.ts`).
- **Names are never recorded** (this repository is public, and names differ in every family). Those lines
  keep the device's voice, unless they can be said without the name: `plain` is that line ("¡Hola! Soy
  Lumi." for "¡Hola, Ana! Soy Lumi."), and then it is what is heard. In a story `unnamedText`
  (`src/data/stories/read.ts`) makes that line, and gives none when the page makes no sense without the name.
- Recordings are not files of the build (`src/app/offlineFiles.ts`): an update never downloads them. The
  service worker keeps each one when it is first heard (cache `shimu-voces-v1`), and Zona de papás → Opciones →
  "Voces grabadas" keeps them all. The page drops from there the ones that `index.json` no longer has.
- Another set of recordings (one family's own, with their names) would be one more `ClipSource`
  (`src/audio/clipSet.ts`) given to `addClipSource`.

## From a recording to the game

Work in a folder outside the repository. The tools need `ffmpeg`; `cut` (without a words file) and `check`
need a python with `faster-whisper` and `numpy`: `export VOCES_PYTHON=/path/to/python`.

```
node tools/voces/collect.mjs --out work/lines.json                     # every line the game can say
node tools/voces/pack.mjs --lines work/lines.json --out work \
     --group cuentos,cine,palabras,amigos --skip ajustes --missing      # batch-01.txt, batch-01.json, …
# record each batch-NN.txt in ONE take, a short rest at every blank line → work/batch-NN.mp3 (or .wav)
node tools/voces/cut.mjs work/batch-01.json work/batch-02.json …       # → public/voces
node tools/voces/check.mjs --lines work/batch-01.doubts.json           # listens again to the ones in doubt
npm test && npm run build && node tools/check-offline.mjs
```

- Groups: `cuentos` (with the Lunaria chapters, `lu_…`), `cine`, `palabras` (English), `lecciones`
  (`--skip :calc:` leaves out the sums made up by the game), `amigos` (each friend their own batches: `--who tula`). One batch = one voice, one language, one group.
- What is read is not always what is written: `pack` writes numbers, signs and "Ji, ji" as they are said
  (`tools/voces/say.mjs`); the id is still that of the line as the game has it.
- `cut` finds the lines by their words and, where those are in doubt, by the pauses and the length of each line (a
  voice that mixes two languages). What it heard differently goes to `batch-NN.doubts.json`. A line in two
  languages, a "Rrrr… ¡fiuuu!" or a loose word like "knee" is nearly always a false alarm.
- If the studio gives the time of every word, save it as `batch-NN.words.json`
  (`[{"w":"Había","s":0.31,"e":0.62}, …]`, seconds): it is quicker and better than the recogniser.
- Record at a natural, calm speed: it is the setting's normal one (0.95); the others stretch it without changing
  the pitch. Loudness is levelled by `cut` (one gain for a batch, one for each loose word).
- `check` prints what it did not understand and ends with an error: listen to those. A name or an "¡Aaah!" may
  be a false alarm. It also names the recordings that no line asks for any more (delete them and their entry).
- **Replace** a voice or a line: record that batch again and `cut` it again: only its lines change, with a new
  name, so every device fetches them again. For one line: `pack --only farolito:3`. To take a line out, delete its
  entry in `index.json` and its file.
- `tools/voces/free_voice.py` is a free local PLACEHOLDER to try all this without a studio. Never put it online.
- In a real browser: `node tools/play.mjs --port 5173 --stub --preset tablet --scenario tools/scenarios/voces.mjs --out shots`
  (needs the recordings of `farolito` and `film_gota`).

## A new thing that speaks

Its line must be in `tools/voces/lines.ts`, made by the same function as on the screen: data from `src/data`,
or a function in `src/ui/spoken.ts` (never a string built inside a component). `tests/audio/voces_lines.test.ts`
compares both. Call `audio.prepare(lines)` when the screen knows what comes next, so it starts at once.
