# How to write a chat in English

A chat is five little turns with a friend of the islands who says something in English and waits for an answer: with words, with a thing, with a movement or by building a
sentence. Data only: `src/data/chats/base.ts` (level 1), `libro1.ts` (level 2) and `libro2.ts` (level 3), in the order in which they open. The shapes are in `src/data/schema.ts`
(`ChatDef` and what is above it), the model is `robin-1`, and `CHAT=<id> npx vitest run tests/data/chats.test.ts` says what is missing.

## What a turn is
- **`say`**: the player answers with one of two or three sentences; the one that is touched is said aloud by the player's character.
- **`give`**: the friend needs something; two or three things as 3D pictures without words. The one that is touched flies from hand to hand. `thing.is` is a name of `src/data/lessonThings.ts` that can
  be carried (no scenes of several, no part of a body, nobody doing something), `n` 1–5 of them, `color` only when the colour is what is asked.
- **`do`**: the friend asks for a movement and the player's character does the one that is touched, right or wrong.
- **`build`**: the player puts the words in order. `words` in their right order, `end` its last sign, `also` any other order that is right too.

`ask` is what the friend says; `back` what the friend answers to each option; `feel` the gesture with which it is said. `{you}` is the player's name (in a line, or a whole tile).
A wrong answer never ends anything: the friend plays along, the same question comes back without that option, and after two misses the good one glows.

## What makes a good one
- **It is a story, not a test.** Somebody wants something, it gets out of hand, it ends with a smile. The five turns belong to each other; the last line makes one want to see this friend again.
- **The friend is that friend**: the way of talking of `src/data/npcs.ts`, their job, their place, their weakness.
- **The wrong answers are the best jokes.** They are sensible things to touch by mistake, or gloriously silly ones, and the friend takes them at their word ("A bed! It is not sleepy. It is hungry!"). The line that comes back shows
  why it is not that one, so the child finds the answer alone. Never "wrong", "no, try again", nor a correction from a teacher.
- **Every sentence that can be heard is right English.** An option is wrong because of what it means or because it does not answer, never because of its grammar: the character says it aloud.
- **The English alone decides.** What is asked can be understood with the words of the lessons in `needs`, those that come before them, and what one sees. One good answer, unless two really are good.
- **Things that move**: two turns at least are `give` or `do`; three kinds of turn at least; the good answer is not always in the same place.
- Real conversations have questions where anything goes ("Do you like cats or dogs?"): one a chat at most.

## Limits (the test checks them)
Level 1 / 2 / 3: a line up to 60 / 76 / 92 letters; a sentence up to 10 / 13 / 15 words; an answer up to 34 / 42 / 48 letters; 3–5 / 6 / 7 tiles. Title in Spanish, up to 30 letters.
No digits, no abbreviations, no sounds that a voice can not say (Brrr, Shh, Mmm, Zzz): the lines are read aloud. Straight quotes and apostrophes, `…` for dots, no long dash. US English.
The Spanish is what a Mexican would say, not word by word, and never says whether the player is a boy or a girl ("Tengo sueño", not "Estoy cansada").
No brands, no real people, nothing from another book, film, song or game, nobody laughed at, nothing frightening, no food that is an animal. An `id` is for ever once it is online: the stamps are saved by it.

## Stamps and what they bring
Every chat leaves one stamp in the Pasaporte de inglés. `prizes` in `src/data/chats/index.ts` says how many stamps bring which thing: 5 a name tag, 13 an aviator's cap, 26 a little suitcase, 39 the flying
suitcase to ride on. They are won there only (no shop, no wish, no surprise present: `tests/core/chats.test.ts`). With more chats, add new steps at the end; never move one that is online.

## After writing or changing a chat
Its lines are recorded, for nothing, with the voices of the friends (docs/VOICES.md, "The chats: recorded here"): change one letter of a line in English and it needs its recording again.
`npx vitest run tests/audio/voces_lines.test.ts` says which ones are missing.
