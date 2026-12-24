# Shimu — World brief (level design and world props)

Creative direction for islands. Layouts are data (`src/data/islandDef.ts`); x east, z south
(toward the camera). The camera looks north with a fixed yaw, so: **put tall things north of
where kids walk, keep the south side of every place open, and make building fronts face south.**

## Design rules for every island

- Compact and dense: a kid should reach anything in under 15 seconds of walking. Home island
  walkable area about 44 x 44 units; later islands 34–40.
- One landmark visible from everywhere (silhouette at the north).
- Paths form a loop plus short spokes; no dead ends longer than 6 units; path width 2.2–3.
- Every interactive place has clear standing room (radius >= 1.8) south of it.
- Nothing solid within 2.5 units of a spawn, an NPC home spot or a spot.
- Ground stays calm: scatter small flowers/grass tufts/pebbles, keep them off paths.
- 6–10 daily finds per island spread across zones so collecting means exploring.
- Each object that a kid can tap should have a Spanish + English label (ambient English).

## Home island — "Isla Shimu"

Mood: a tiny cheerful village on a round green island with a sandy south beach. Key accent
colours rose + mint + lemon. Layout (north at top):

```
                 [ Faro de Estrellas on a low hill ]
      [Biblioteca de Tula]                 [Taller de Castor] ~pond~
            orchard        ( PLAZA )         [Nido de Miss Robin]
   [Café de Nana Coco]    fountain+board   [Boutique] [Tiendita de Tito]
      garden plots                              [Observatorio de Luna]
   [Casa 1][Casa 2] buzón (main path)    balloon deck (Capitán Brisa)
   [Casa 3] ·lane· [Casa 4]  (fronts to the beach, stepping-stone lane between them)
   ~~~~~~~~~~~~~~~~~~~~~~  beach, pier, shells  ~~~~~~~~~~~~~~~~~~~~~~
```

- **Plaza** (centre, slightly north of the middle): round paved pad r≈5.5 with a small star
  fountain in the middle, the **Tablón de misiones** (quest board) on its north-west edge,
  two benches, four lamp posts, flower planters. The twin's avatar and Mimi hang around here.
  Seasonal dressing (Dec 16 – Jan 6): string lights between lamp posts, a big decorated pine
  with a star, a star-shaped piñata hanging from a post arch, a little table with Rosca de
  Reyes (from Jan 5 to Jan 10 the long table of its game, `reyes_table`).
- **Faro de Estrellas** (north, on a hill ~1.2 high): chunky lighthouse, cream and rose
  stripes, its lamp glows brighter with the family's lifetime stars; tiny star lanterns light
  up along its path as milestones are reached. Spot service `lighthouse`.
- **Biblioteca de Tula** (north-west): a cottage shaped like a stack of big books with a
  rounded roof; reading bench outside. Tula (tortoise librarian, Español) stands by the door.
- **Taller de Castor** (north-east) beside a small **pond** with a mini dam, lily pads and
  reeds; wooden workshop with a big abacus sign. Castor (beaver, Matemáticas).
- **Nido de Miss Robin** (east of plaza): a tall round birdhouse-school with a little bell
  and an "ABC" flag. Miss Robin (robin, English).
- **Observatorio de Luna** (south-east): small dome with a telescope and a paper-moon sign.
  Doctora Luna (axolotl, Ciencias).
- **Café de Nana Coco** (west): teapot-shaped café with striped awning and two outdoor tables.
  Nana Coco (capybara) gives the real-life (Vida) encouragement and sells nothing.
- **Boutique** (east-south-east): round shop with a giant bow-less ribbon spool sign and a
  mannequin stand outside (service `boutique`). **Tiendita de Tito** next to it: market stall
  with crates and a parasol (service `shop`). Tito (raccoon).
- **Casitas** (south-west): four cozy round cottages, one lot per sibling (docs/GAME_DESIGN.md §8
  "Casitas"; the first player's is "Mi casita", the others "Casita de <name>", empty lots show
  nothing). Casas 1 and 2 (`home`, `home_twin`) stand side by side north of the main path, with a
  shared **buzón** (mailbox) between them and 6 **garden plots** to the north. Casas 3 and 4
  (`home_3`, `home_4`) stand south of that path in the meadow by the beach, doors facing the sea,
  with a stepping-stone lane running between them from the main path to a walk along their doors
  (doors turned toward the lane: variant 1 mirrors the house). Each lot has its own default roof
  and door colours, a `home` spot in front of the door, and its little garden in props whose id
  starts with the lot id plus `_` (`home_3_planter`, `home_3_flowers`, `home_4_planter`,
  `home_4_flowers`) so the app can hide an empty lot together with its garden. Never hang shared
  decoration on a lot. A kid walking the main path right behind casas 3 and 4 is partly hidden by
  their roofs (the camera looks north): the lots keep clear of the mailbox and the doors of casas 1
  and 2 for that reason. Services `home`, `mailbox`, `plot`.
- **Balloon deck** (south-east coast): wooden deck with Capitán Brisa's patchwork hot-air
  balloon tethered (service `balloon`). Capitán Brisa (pelican).
- **Orchard** (west-north-west): 5 fruit trees (service `tree`, shake once a day).
- **Beach** (whole south coast): pier with a little rowboat, parasol and towel, sandcastle,
  shells and starfish finds; butterflies over the flower meadow near the garden.

Spawn: on the path just south of the plaza, facing north (the plaza, board and lighthouse are
in the first view).

## World props needed for the home island (model ids)

Buildings: `lighthouse`, `casita` (params: colour), `library_books`, `workshop_castor`,
`nest_school`, `observatory`, `cafe_teapot`, `boutique`, `market_stall`, `balloon_deck`,
`balloon`.
Plaza and street: `fountain_star`, `quest_board`, `bench`, `lamp_post`, `signpost`,
`mailbox`, `planter`, `fence_low`, `arch_post`, `cafe_table`, `crate_stack`, `mannequin`.
Nature: `tree_round`, `tree_puff`, `tree_pine`, `tree_fruit` (params: fruit), `palm`,
`bush`, `bush_berry`, `flower_patch` (params: colour), `tulips`, `mushrooms`, `rock`,
`rock_big`, `grass_tuft`, `reeds`, `lily_pads`, `log`, `stump`, `garden_plot`.
Beach: `pier`, `rowboat`, `parasol`, `sandcastle`, `beach_ball`, `starfish_deco`.
Seasonal (fiesta): `pine_festive`, `string_lights`, `pinata_star`, `rosca_table`,
`gift_pile`, `snowman_sand` (a sand "snowman", it is a warm island).
Ambient life (engine-driven, not props): butterflies, little birds, fish ripples in the pond,
fireflies at night, Lumi.

## Later islands (same rules, one accent and one landmark each)

- **Cayo Palabras** (English): pastel alphabet village on sandbars; landmark = giant open
  storybook-windmill whose sails are letters. Accent sky + coral.
- **Arrecife Números** (math): tide pools and crystal number stones, stepping-stone number
  line across a lagoon; landmark = abacus tower. Accent aqua + honey.
- **Bosque de Cuentos** (Spanish/reading): giant mushrooms and pencil trees, a story stage;
  landmark = a great inkwell-tree. Accent leaf + violet.
- **Cumbre Estelar** (science): rocky hilltop with an observatory, an orrery (Sun-Earth-Moon)
  you can spin, glowing night plants; landmark = big telescope dome. Accent violet + lemon.
- **Villa Fiesta** (seasonal, Dec 16 – Jan 6): lantern-lit plaza, piñata yard, ponche stand,
  papel picado everywhere; landmark = giant star piñata on a pole. Accent berry + lemon.
