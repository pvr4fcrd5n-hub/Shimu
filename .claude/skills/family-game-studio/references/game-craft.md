# Making it look and play well

The family's brief was "amazing to look at, amazing to play". This is what produced that, and it
is the part of the work that stays with the lead.

## Order of work

1. **Design doc**: the loop in one paragraph, every rule, every number, a glossary of the words
   players will read. For this family: the quest log is the children's real day — chores a parent
   adds, short study sessions, island adventures — and finishing real things opens islands,
   outfits and friends.
2. **Art bible**: palette, proportions, materials, light, what a character's face is made of, and
   the originality rule. Helpers read it before modelling anything.
3. **Look-dev before content**: two or three variants of the same small scene (materials, light,
   sky, water), compared side by side; the lead picks and merges the best ideas. This is the one
   place where parallel variants pay for themselves.
4. **A kit, then things made from the kit**: model kit before props, UI kit (tokens, buttons,
   cards, sheets) before screens. Screens built without the kit had to be redone.
5. **One complete place** (one island with its village, friends, finds, day and night) before a
   second one. Later islands were fast because the first one settled the rules.
6. **Content last and in bulk**: dialogue lines, adventures, items — batches a cheaper helper can
   write to a format, the lead reading a sample.

## How the lead reviews pictures

- Always a contact sheet (`scripts/sheet.py`): the same view at phone and tablet, by day, at
  sunset and at night. One look catches what twenty separate pictures hide.
- Ask of every picture: is the thing the child should look at the brightest, clearest thing? Is
  anything in front of a face? Does text sit on a calm background? Does it read at arm's length
  on a phone?
- Dialogue camera: both speakers side-on, nothing between them and the camera, at every time of
  day and both screen shapes.
- Look again after merging two helpers' work; conflicts in look do not show up as merge conflicts.
- The world's own controls are part of the picture: at every screen shape the player (filmed a
  little under the middle of the screen) must stand clear of cards, bars and hints. A phone held
  sideways is low and wide, so its controls become one low bar: menu buttons at the left, the
  next-step card at the right, the action button above it; what floats (a hint, a word bubble)
  goes up under the top row. Judge it with the real 3D world, at the size of a small phone and of
  a large one with its notch.

## For children who are new readers

- Short, warm sentences in their own language and country's usage; one idea per line.
- Touch targets at least 52 px; nothing important near the screen edge; every sheet scrolls.
- No fail state that punishes: a wrong answer teaches and comes back later; a missed day costs
  little (a kind streak with a free pass).
- Celebrate out loud: a card, a sound, a gift box — and make sure its button is on the screen at
  every size.
- Fair turns: when siblings share goals, the rules must not let one child's pace block another.
- A parent area behind a gate, with tasks, study settings and a report in plain words.

## Feel

- Every tap answers within a frame: a squash, a sound, a small particle.
- Movement is forgiving: generous interaction ranges, paths that cannot trap the player, stepping
  stones on slopes.
- The world lives: day and night from the real clock, weather, a seasonal fiesta, friends with
  enough lines not to repeat themselves for weeks.
- Performance is part of feel: light characters in the world, quality tiers, and a "stub" mode so
  tests of screens do not pay for 3D.

## Pacing

- Simulate before tuning: a script that plays weeks of typical days and prints when each island,
  level and prize arrives. Tune the numbers in one config file, never in scattered code.
- Plan content for the whole season the family will play (here: a school holiday), then check the
  simulation never shows a week with nothing new.

## Late game: something to look forward to

- A level that only pays "a box and some pearls" stops mattering. Give a few high levels a piece
  nothing else gives (one set, one piece per gift level), show it on the level-up card, and let the
  menu name the next one ("Regalo del nivel 20 · Te faltan 5 niveles").
- Keep the last shop tiers sold-only (never in a gift box), so pearls still have a use late.
- New things must be seen the day they open: the first places of each daily shelf go to unowned
  pieces of the player's newest tier, with a "Nuevo" mark. A big rotation hides a new tier for days.
- A gift added by an update is owed to players who already passed that level: give it once on
  coming in, with a letter. Never promise on a card what did not really open.
- Where a note says where more comes from ("X vende…"), make the note a button to that shop.

## Stories, picture books, little films

- Make the story **data** (words plus a scene told by names: place, time, things, who does what) and
  write one engine that draws it. Then cheap helpers can write in bulk to a checker (words per page by
  level, one or two marked words, questions whose answer is on a page), and the lead reads the texts and
  looks at one contact sheet. Write two model stories first: the helpers copy their tone.
- A page is a place in three or four layers, at most three characters, and one thing that changed since
  the page before. If the words name a thing (a castle, a map, a root), make that thing: a stand-in
  shows.
- **Another time of day is a turn of the hue, not a mix.** Blending every colour towards orange or
  blue gives mud. Send water to lavender and grass to sage at dusk, greens to teal and warm colours to
  violet at night, and let what shines (moon, stars, lamps) shine by itself.
- **Judge a scene inside its final frame, at every shape.** Films staged on a book page looked perfect there;
  on the real stage the curtain hid the very thing the words named, and only on tablets. When a scene is shown
  through a frame, photograph every page through that frame, upright and wide, before the work is called done.
- For pictures of many pages keep one browser open, let the page be told "go to page n, standing", and
  photograph: a whole book takes seconds. Loading the site once per picture takes minutes.
- Few words on a page get bigger letters. A word in a coloured chip is a box of its own: the line can
  break between it and its full stop, so keep the signs that touch it in one unbreakable piece.
- Something that hides in the world is photographed at every one of its spots from where the player
  comes, and its spots are checked on the walk map: trees and roofs hide more than one expects.

## Originality and privacy

- In the spirit of a genre, never a copy: no existing game's characters, names, art, music, map
  or signature look, even renamed.
- Study material is our own questions about the school topics, never copies of textbook pages.
- Names in examples and stories come from a neutral list; the players' names live only on their
  devices.
