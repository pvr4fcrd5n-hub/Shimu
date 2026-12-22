# Shimu — Art bible

Shimu is an **original** cozy island life-sim for two 7–9 year-old twins. Real-life tasks and study
sessions are the quest log; finishing them unlocks islands, outfits and decor. This file is the
single source of truth for how the game looks. Everything is generated in code (no model files,
no image files): geometry from primitives, colour from vertex colours and tiny canvas textures.

## 0. Originality (hard rule)

Genre and mood are "cozy island life-sim". The **content is ours**. Never reproduce or imitate a
specific existing game's characters, names, buildings, UI art or music. In particular:

- No Sanrio-like characters (no white puppy with giant floppy ears, no white cat with a bow, no
  hooded bunny), no Animal Crossing villagers, items, logos, leaf icons, bells or music.
- Our critters, NPC names, islands, outfits and icons are invented here. Generic ideas (a cat, a
  mushroom, a lighthouse, a mailbox) are fine; a recognisable copy of someone's design is not.

## 1. Mood in one sentence

A hand-made **toy diorama** floating on a sparkling sea: soft, round, matte "vinyl toy" shapes in
warm pastel colours, gentle light, tiny motions everywhere (leaves sway, water glitters, critters
blink and bob). It should make a kid say "aww" within one second and feel calm, never busy.

## 2. Shape language

- Everything is **round and chunky**. No sharp corners: bevel every box (radius >= 12% of the
  smallest side), round every tip, fatten every stick. Minimum feature thickness 0.06 units.
- Big simple silhouettes, few details. One "hero" detail per object (a heart window, a striped
  awning, a sleepy chimney). Slight asymmetry and tilt (2–6 degrees) so it feels hand-made.
- Proportions are squashed and bottom-heavy (things look stable and huggable).
- Trees are lollipops or stacked blobs, never realistic branches. Leaves are puffy balls.
- Buildings look like toys: thick walls, oversized round doors and windows, puffy roofs.

## 3. Scale

1 unit = 1 "toy metre".

| Thing | Size |
| --- | --- |
| Player / NPC critter | 1.0 tall (head ~0.58 of the height) |
| Lumi (floating star companion) | 0.28 |
| Flower, mushroom | 0.2–0.4 |
| Bush, mailbox, sign | 0.6–1.1 |
| Tree | 2.2–3.6 |
| House | 3–4.5 tall, 3–5 wide |
| Landmark (lighthouse, balloon) | 6–9 |
| Home island walkable area | about 44 x 44 |

Walk speed 3.2 u/s, run 5 u/s.

## 4. Colour

Pastel but **not washed out**: mid-saturation, high value, with a few saturated accents.
Shadows shift toward lilac/blue, highlights toward warm cream. Never pure black, grey or white.

Core palette (sRGB hex; `src/engine/kit/palette.ts` exports these names):

| Name | Hex | Use |
| --- | --- | --- |
| cream | #FFF6E4 | highlights, walls, UI paper |
| vanilla | #FFE9B8 | sand light, wood light |
| sand | #F6D9A0 | beach, paths |
| peach | #FFC9A3 | roofs, fruit, warm accent |
| coral | #FF9E8A | accents, flowers |
| rose | #FF9CC0 | blossoms, hearts |
| berry | #E86A9E | strong accent, UI primary |
| lilac | #C9B4F4 | shadows on light things, far hills |
| violet | #9B84DC | deep shadow accent, night |
| sky | #A8DDF5 | sky, water light |
| aqua | #6FD3D8 | shallow water |
| teal | #3FAFC0 | deep water |
| mint | #B6ECC4 | grass light |
| leaf | #7FD494 | grass, leaves |
| moss | #4FAE7B | leaf shadow, bushes |
| lemon | #FFE27A | stars, lights, Lumi |
| honey | #F7B94C | wood warm, coins |
| cocoa | #9A6B4F | trunks, wood dark |
| ink | #4A3B5C | eyes, outlines, text (never #000) |
| cloud | #FDFBFF | clouds, foam |

Rules: each object uses 2–3 hues plus one accent. Ground is calm (mint/leaf/sand) so characters
and items pop. Each island gets its own key accent (home: rose + mint; later islands differ).
Laguna Cristal: peach sand, turquoise water and lilac rock; its five crystal colours are pink, amber, mint, sky and
lilac (`GEMS`). Its finds follow the crystals (flat facets, a lighter tip, a small inner light) but keep a soft round
part each (a leaf, a shell, a drop), so they read as living things or treats among the props, never as another crystal bunch.

## 5. Characters ("critters")

All critters share one rig and one proportion system; species differ by ears, tail, snout and
markings. They must read as **our own toy line**.

- Height 1.0. Head is a slightly squashed sphere, ~0.58 tall and ~0.66 wide; body is a small
  pear ~0.38 tall; legs are two short nubs (0.12); arms are short nubs that rest slightly out.
- They are **plush toys**: short fur you could stroke (`src/engine/kit/fur.ts`), hollow ears with a soft rim,
  paws with a thumb and pads, round toes. The turtle, the frog and the dragon are smooth rubber. Fur is short round
  the eyes and mouth, long on the cheeks and the crown, flat under clothes; `Part.fuzz` says how long, 0–1.7.
- Face sits **low** on the head (eye line ~40% up from the chin), eyes far apart (~0.42 of head
  width): ink ovals like glass beads, with two white lights and a warm glow at the bottom (brown, or the
  critter's own accent); tiny mouth close under the eye line; always two soft powder blushes. Big forehead = cute.
- Two-tone fur: body colour + lighter belly/muzzle patch. Colours come from the palette or a
  pastel the kid picks.
- The face is drawn by a shader on a skin that follows the head (`src/engine/critter/face.ts`): every expression is
  a set of numbers (`Mood`) that eases into the next, so nothing pops. Neutral, blink, happy (closed arcs), wow
  (small o), sad, sleepy; brows appear only when there is something to say. Blink every 2–5 s; the eyes move first
  and the head follows.
- Marks (patches, stripes, masks) melt into the fur round them: `H.mark`, never a sticker or a ball on top.
- Animation is procedural and bouncy: idle breathing + head sway; walk = hop-step with body bob,
  ear/tail lag (secondary motion), squash and stretch on landing; cheer = jump with arms up;
  wave; sit; think; dance. No stiff or sliding movement: feet must not skate.
- Starter species: gatito (cat), conejito (bunny), osito (bear), zorrito (fox), ajolote
  (axolotl), perrito (puppy), panda, unicornio. Make them distinct from famous mascots: give
  ours their own ear shapes, cheek tufts, tail forms and colour blocking.
- Outfit anchors on the rig: `headTop`, `face`, `neck`, `body`, `back`, `handL`, `handR`,
  `feet`. Outfit pieces are small geometry sets attached to anchors.
- Clothes on these bodies: soles cover the whole paw, a boot's cuff folds below the belly, wide skirts
  are lined and push the arms out a little, a frog's eyes stay on top of any hood, a mane lies flat under a hat.

## 6. Materials and light

- One shared soft material for almost everything: matte, vertex-coloured, wrap/half-lambert
  lighting so nothing goes dark, subtle rim light, soft contact shadow. Glossy variant for
  candy, water drops; emissive variant for lamps, stars, windows at night.
- Key light: warm directional with soft shadow. Fill: sky/ground hemisphere. Shadows are
  lilac-tinted, never grey-black. Every character has a soft blob shadow even without shadow maps.
- Time of day follows the device clock: dawn (peach), day (clear), golden hour, dusk (lilac),
  night (deep violet-blue with lemon lamps, fireflies, stars). Night must stay readable and cozy.
- Water: aqua → teal gradient, soft moving foam band hugging the shore, sun glitter. Sky: vertical
  gradient + drifting puffy clouds. A touch of bloom/glow on emissive things only.
- Post effects must be cheap (target: 60 fps on an iPad, 30+ on an older phone). No heavy passes.

## 7. Motion and juice

Everything interactive reacts: squash on tap, sparkles on collect, hearts when friends are happy,
confetti and a fanfare on quest complete, numbers that count up, items that arc into the bag.
Idle life: swaying trees, drifting clouds, butterflies, ripples, blinking NPCs.

## 8. UI

- Paper-like cream cards with thick rounded corners (20–28 px), soft drop shadows, pastel fills,
  chunky pill buttons with a darker "lip" (pressed = moves down 3 px).
- Fonts: **DynaPuff** for titles/numbers/buttons, **Andika** for reading text (designed for new
  readers). Min body size 17 px, min touch target 52 px.
- Icons are our own simple rounded glyphs (SVG), 2.5 px strokes, filled pastel shapes.
- Language: Spanish (Mexico), warm and short. English appears in English-learning content.
- Works in phone portrait (390x844), tablet landscape (1180x820) and desktop.

## 9. Performance budget

Draw calls < 160, triangles < 350k on screen, one 2048 shadow map max, device pixel ratio capped
at 2. Merge static geometry, instance repeated props, share materials.
