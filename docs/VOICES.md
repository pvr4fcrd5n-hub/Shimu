# Shimu — Voices: the recordings and the natural voice

**Record only what never changes and is heard often**: the stories, the films, their English words, what the
friends say, hide-and-seek, the treasure maps. Lessons, chores, letters and anything a parent types are read by the
natural voice that lives on the device: a new task must never need a recording. One thing of the lessons is recorded:
the English they make a player listen to (`say` in a question or in an answer), because how it sounds is what is being
learned. A new word works without it too, with the device's voice.

Everything the game reads aloud goes through `audio.say(text, lang, { who?, plain? })`. If there is a
recording of that exact line it is played; if there is none, or it does not sound within 1.2 s, the natural voice
says it where a parent downloaded it (below), and the device's own voice everywhere else, as it always did. Never
two at once, and `onEnd` once.
With an empty `public/voces/index.json` the game is exactly the one without recordings.

- A recording is found by its text: `clipId(lang, text, who)` (`src/audio/clipId.ts`; white space and the way
  an accent is written do not count, everything else does). **Change one letter of a line and it loses its
  recording** until it is recorded again. Never change `clipId`: every recording is called by it.
- `public/voces/<id>.<hash>.mp3`, and `index.json` = `{ "v": 1, "clips": { "<id>": ["<hash>", bytes] } }`.
  The start of every word is inside the MP3 (an ID3 tag called `w`): it lights the words as they are said.
- `who` is a friend with a voice of their own (npc id, or `lumi`; in El secreto del Faro also `bruma` and the
  seven colours: `rojo`, `naranja`, `amarillo`, `verde`, `azul`, `anil`, `violeta`, and `ultra`): theirs first, then the narrator's.
  Lessons are read by one voice, whoever teaches the subject.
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
  (`src/audio/say.ts`); the id is still that of the line as the game has it.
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

### The chats: recorded here, for nothing

What the friends say in their chats in English (`from` = `platica:…`) never changes, and it is what is being learned: it has
to sound well on every device, at once, also where nobody downloaded the natural voice. So those lines are made with that
same voice, each friend with the voice and the tone of `WHO_ENGLISH`, by a tool that runs on this computer:

```
node tools/voces/collect.mjs --out work/lines.json
node tools/voces/pack.mjs --lines work/lines.json --out work --only platica --missing --natural --max 3200      # (or --only platica:tito-2)
python tools/voces/natural_voice.py --model <model folder> --voices <voices folder> work/batch-*.json   # → work/batch-NN.wav
VOCES_MODEL=base node tools/voces/cut.mjs work/batch-*.json                                             # → public/voces
```

(the folders are those of `pack.mjs` of the natural voice, below; a python with `phonon-tts`.) A line in doubt: `--take 2` makes it
again, a little different. Give `--skip platica` to `pack` when the lines are for a studio. Lines with the player's name are recorded
without it ("Hello! Look at my robot!"); where the natural voice lives on the device it says them whole, with the name, in the
same voice (`betterWhole` in `src/audio/voices.ts`). A test fails if a chat has a line without its recording.
- In a real browser: `node tools/play.mjs --port 5173 --stub --preset tablet --scenario tools/scenarios/voces.mjs --out shots`
  (needs the recordings of `farolito` and `film_gota`).

## The natural voice

A small neural voice (Phonon) that runs on the device and reads whatever has no recording: lessons, the tasks a parent
types, letters, lines with a name. Nothing has to be recorded when a task or a lesson is added. A parent downloads it
once per device (Zona de papás → Opciones → "Voz natural", 86 MB); from then on it works without a connection, and
nothing that is read leaves the device. A device without the download is exactly as before: no request, no memory.

- `src/audio/natural.ts`: when it is used, what it makes first, starting and freeing it. `naturalLine.ts`: a line in
  pieces, in words (`say.ts`, shared with the tools below), and when each word is said (an estimate from the length of
  the words and the rests in the sound: the voice does not tell). `vozFiles.ts`: the files, in a cache of their own
  (`shimu-voz-v1`) that only the page writes and no update touches. The sound is played by `clipPlayer.ts`.
- A line is made sentence by sentence: the first one is played while the next is made. `audio.prepare(lines)` makes ahead
  how the next lines begin. If the first sentence does not sound after 2.5 s the device says the line; if a later one
  fails, the device goes on from there. On a slow device the pieces are shorter, so each is made while the one before
  sounds. Out of sight nothing starts to sound: the line waits for the page.
- What a parent types without spaces ("7+5=12", "5pm", "2do", "$20", "<3") is written in words first (`typedRules` in
  `naturalLine.ts`; a new one goes there, with a line in `tests/audio/natural.test.ts`). A line whose words do not add up
  after that is left to the device.
- Who reads: each friend has the voice nearest to their recording, and the pages of stories and films (`who: 'cuento'`)
  have Nico (`WHO` in `natural.ts`); the rest, the voice the parent chose (Ximena at first); English, Zoey. In their
  chats each friend has an American voice of their own (`WHO_ENGLISH`; `you` is what the player says).
- `'hadley*1.24'` is a voice and its **tone**: these are the voices of grown people and a hummingbird is smaller, so the
  sound is made shorter and higher and then played slower by as much: another pitch at the same speed. From 0.88 to
  1.24 every word is still understood (tried with a recogniser); further it starts to sound like a toy. The tones come
  from measuring how high each friend's recordings are.
- **A word it says wrong in English** gets a line in `SAID_EN` (`src/audio/spellEnglish.ts`): the word, and a spelling with
  which the voice says it right ("Lupe" was "Loop": `loopay`). One word for one word, never in the content, and nobody
  sees it; what is recorded with these voices uses it too (`pack.mjs --natural`). `ALONE_EN` is for words that only fail
  as a whole text. Try a spelling in several sentences and with several voices, and listen: what helps one word ("kight")
  ruins another. The voice has no table of sounds of its own: spelling is all there is.
- It loads in a quiet moment after the first screen, and is freed after a minute out of sight or when reading aloud is
  turned off. There is never a second program beside one that is starting. Its speed is measured at the start and while
  it is used: under 1.3 times real time it is left off (by the sentence in the middle, not the average: a device that
  slept half way through one is not slow). A mark is kept while it starts: if the page dies twice there (little
  memory), it stays off. The parents' page says both kindly, and lets them try again. All this lives in localStorage
  (`shimu.voz`), never in the game's save.
- It needs two things from `public/_headers`: `'wasm-unsafe-eval'` (WebAssembly) and `blob:` in `connect-src` (it reads its
  own copy). Nothing else is open: the page still talks only to its own site.

**To change a voice or add one**: the voices are `<Name>.safetensors` files of `gradium/phonon-voices` (Hugging Face); the
model is `model.q8.gguf`, `tokenizer.json` and `config.json` of `gradium/phonon-40m-multilingual`. Put them in two
folders outside the repository, change the list `VOICES` in the tool, and:

```
node tools/voz/pack.mjs <model folder> <voices folder>    # makes public/voz again
npm run build && node tools/voz/check.mjs                 # download, speak, no connection, update, delete: in a real browser
node tools/play.mjs --port 5173 --stub --preset phone --scenario tools/scenarios/natural.mjs --out shots    # the parents' page
```

File names carry a hash. A device that has the voice brings only the files that changed: by itself, in a quiet moment, when
they only add up to 6 MB to what it has (new voices), and they speak from the next start on; anything else, when a
parent touches "Descargar lo nuevo". A new version of the package `phonon-tts` is packed the same way: its code
travels in `public/voz` with the model, not in the build, so the two always match.

**Licences** (`public/voz/LICENSE.md`): the model is CC BY-NC 4.0 (Gradium; built on Kyutai's Pocket TTS and Mimi): it asks
for the credit, which the parents' page shows ("Voz: Phonon, de Gradium"), and it may not be used to make money. The
voices are Apache-2.0 and the program MIT or Apache-2.0. The recordings of the chats were made with it: the same applies to them.

## A new thing that speaks

Its line must be in `tools/voces/lines.ts`, made by the same function as on the screen: data from `src/data`,
or a function in `src/ui/spoken.ts` (never a string built inside a component). `tests/audio/voces_lines.test.ts`
compares both. Call `audio.prepare(lines)` when the screen knows what comes next, so it starts at once.
