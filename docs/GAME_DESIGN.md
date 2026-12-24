# Shimu — Game design (v1)

This document is the contract for game rules. Every number in section 10 is mirrored in
`src/core/config.ts`; if they differ, this file wins.

## 1. Pitch

**Shimu** is an original cozy 3D island life-sim for three siblings: two twins (7–9) and an
older one (10+), Spanish-speaking, learning English at school. The quest log is their **real** day: chores and habits a parent adds (and,
in a later layer, short study sessions built from their school material). Doing things in real
life makes the island bloom: pearls for outfits, stars that relight the Star Lighthouse and open
new islands, gift boxes, friends. A star mascot, **Lumi**, floats along as companion and guide.

Play pattern: 10–25 minutes a day during a 3-week winter break (Dec 19 – Jan 8) and after, on a
phone or tablet (touch first), up to four profiles on a device. Must also be fun to just wander in.

Pillars: (1) real effort is the only way forward, (2) always kind, never punishing, (3) a toy
world worth showing to a sibling, (4) the parent stays in control with almost no work.

## 2. Scope

**v1 (now):** profiles and avatar creator; home island with NPC friends, finds, fruit trees,
garden, shops, mailbox, quest board, lighthouse, balloon; real-life quests with optional parent
approval; island quests; pearls, stars, XP/levels, streak, gift boxes, outfits and collections,
friendship, letters; a second and third island unlocked by stars; seasonal fiesta dressing with
a daily piñata; parent area (tasks, approvals, real-life coupons, letters, bonus stars, backup);
the inside of the casita, decorated with furniture; visiting a sibling's casita; an older-sibling
play style with their own goals.

**Built since the first version:** study sessions given by the teacher friends (`StudyQuest`, the
learning engine in `core/learning`, content packs in `public/content`, the lesson player) and the
parents' "Estudio" page (lessons per day, subjects, how each child is doing).

**Later layers (do not build yet unless asked):** more islands; the family cloud is on (`docs/DEPLOY.md` §4): a
family code so siblings on different devices see each other and the parent manages tasks from their
own phone.
When no study pack is loaded, `ctx.learning.planStudyTargets` returns nothing and the day is made of
life quests + island quests. A parent can still add study as a normal task ("Repasar inglés").

## 3. Glossary (player-facing Spanish, use exactly these)

| Concept | Spanish | Notes |
| --- | --- | --- |
| pearls | **Perlas** | spendable |
| stars | **Estrellas** | lifetime effort, never spent |
| level / XP | **Nivel** / "experiencia" | |
| streak | **Racha** | "3 días seguidos" |
| streak freeze | **Comodín** | |
| gift boxes | **Cajita** (small), **Caja** (medium), **Cajota** (big) | |
| quest log | **Misiones** (panel), "Mi día" (title) | |
| life quests | **Tareas de hoy** | |
| study quests | **Estudio** | one short lesson each, given by a teacher friend |
| island quests | **Aventuras** | |
| done button | **¡Ya lo hice!** | |
| pass | **Hoy no** | |
| pending approval | **Esperando a papás** | |
| day complete | **¡Día completo!** | |
| inventory | **Mochila** | |
| wardrobe | **Ropa** | |
| collection | **Colección** | |
| album of finds | **Álbum** | |
| friendship | **Amistad** (corazones) | |
| mailbox / letter | **Buzón** / **Carta** | |
| balloon travel | **Volar** | |
| real-life coupons | **Premios** | |
| parent area | **Zona de papás** | |
| sibling's daily greeting | **Cariñito** | |
| wrapped present between siblings | **Regalo** | "Enviar", "Dar las gracias" |
| the inside of the house | **Mi casita** ("Casita de Sol" for a sibling's) | |
| decorate mode | **Decorar** | |
| furniture | **Muebles** | wallpaper "Papel tapiz", floor "Piso" |
| put a piece away | **A la Mochila** (one piece), **Guardar todo** (all, with a confirm) | back to the Mochila, never lost; never a bare "Guardar" on a piece (it reads as "save") |
| room upgrade | **Ampliar mi casita** | at Castor's |
| Castor's shop | **Taller de Castor** | tabs "Estilos" and "Ampliar"; the talk choice is "Taller" |
| a piece of the newest shop tier | **Nuevo** | a ribbon on the card, in the three shops |
| the level gifts | **Regalo del nivel 15** (20, 25, 30) | the set "Luces de Aurora" |
| visiting | **Visitar** | |
| an older player's own goals | **Mis metas** | |
| rarity 1–4 | Común, Especial, Raro, Legendario | |
| the summit telescope | **Gran Telescopio** | Cumbre Estelar, spot `cu_telescope` |
| the fifth island | **Laguna Cristal** | id `numeros`; its friend **Cuarzo**, the great floating crystal **Gran Cristal** |
| a collection of finds | **Brillos de la Laguna** | prize **Lámpara Geoda** |
| daily constellation | **Constelación del día** | "Mis constelaciones" (the row), "Repaso" (after all 12) |
| fishing | **Pesca** | the activity and its Álbum section |
| every piece the Boutique can sell | **Catálogo** | a tab of the Boutique, with "Hoy" and "Pintar" |
| a wish / its button | **Mis deseos** / **¡Lo quiero!** | a heart; on the shelf it wears "¡Lo pediste!" |
| painting clothes | **Pintar** (the screen: Taller de color) | "Volver al original" |
| a fishing spot | **Lugar de pesca** | one per island: Muelle de Isla Shimu, Muelle de Cayo Coral, Estanque de Bosque Susurro |
| the float | **flotador** | |
| the pull button | **¡Jala!** | press it when the flotador goes under |
| the thinking mini-games | **Juegos de pensar** | three games with Doctora Luna |
| the place to play them | **Mesa de juegos** | Isla Shimu, spot `sh_games` |
| hide-and-seek | **Escondidas** | Isla Shimu, spot `sh_hide`, with Miss Robin |
| where she waits | **la base** | the little arch with painted hands |
| start counting | **¡A contar!** | the player covers their eyes and counts to ten |
| finding somebody | **¡Te encontré!** | the action button next to a hidden friend |
| leaving a game | **Terminar** | any time, nothing is lost |
| the spelling bee | **La abejita que deletrea** | Isla Shimu, spot `sh_bee`; the bee is **Abecé** |
| a level of it / its last game | **frasco** (of honey) / **Gran Concurso** | ten jars; the contest opens with all of them full |
| a short chat in English / the button for it | **plática** / **En inglés** | with any friend; who has one for today wears a "Hi!" sign |
| what it leaves / where they are kept | **sello** / **Pasaporte de inglés** | a page for each friend, three places on each |
| the treasure hunt | **Mapas del tesoro** | Isla Shimu, spot `sh_maps`, with Capitán Brisa |
| where he keeps them | **Mesa de mapas** | a barrel with a map on it, by his balloon |
| going to look for it | **¡A buscar!** | the map rolls up into the small scroll |
| digging | **Cavar** | three taps make a hole |
| the cart races | **Carrera de Planetitas** (button **Carreras**) | Isla Shimu, spot `sh_race`, with Castor |
| starting one | **¡A correr!** | from the card with the planets and the carts |
| the full bar of bolts | **¡Turbo!** | ten **rayitos** fill it |
| how near a hole was | **Frío**, **Tibio**, **¡Caliente!** | said in English: Cold, Warm, Hot |
| what the chests hold | **Tesoros del Capitán** | ten pieces of furniture that cannot be bought |
| a player's pet | **Mi mascota** | one per player; hatches from an egg |
| the egg it comes from | **Huevo** (sol, menta, cielo, hoja) | the species inside is a surprise |
| the pet's needs | **Pancita**, **Limpieza**, **Alegría** | food, clean, fun |
| the bond with the pet | **Cariño** | points and levels 1–10; only goes up |
| care actions | **Comer**, **Bañar**, **Jugar**, **Vestir** | and a caress by touching it |
| free pet food | **Croquetas** | always there, so a pet can always eat |
| where the pet is cared for | **Rincón de la mascota** | the pet screen |
| the friendly little witch | **Mora** | "Brujita de las pociones", a skunk (zorrillo) with a leaf cape |
| where she lives | **El Claro de Mora** | Isla Shimu, next to the Faro; her cauldron is the spot `sh_cauldron` |
| what she teaches | **Pociones** | also the fifth tab of the Mochila |
| the recipes | **Libro de pociones** | four pages: Para empezar, Del mar, Del bosque, De la cumbre |
| the library | **Biblioteca Mágica** | on the island its label is just "Biblioteca"; kept by Tula |
| a story / its shelf | **cuento** / **estante** | "Cuentos de la isla", "Cuentos para soñar" |
| the parts of a long story | **capítulo** | "Cuentos de Lunaria" are read a chapter at a time |
| a story that escaped | **libro volador** | "Atrapar"; never "lost" or "forbidden" |
| the open-air cinema | **Cine Luciérnaga** | Isla Shimu; a film is a **película**, the new one is today's **estreno** |
| the memory game | **Parejas** | find the pairs |
| the sequence game | **Luces de Lumi** | repeat the lanterns |
| the pattern game | **¿Qué sigue?** | complete the pattern |
| things to ride | **Paseos** | the shelf is "Para pasear" |
| the family's Ferris wheel | **La Rueda de la Fortuna** | on its sign, **La Rueda** |
| the story in chapters | **El secreto del Faro** | nine chapters (**capítulos**): one mystery, and one more |
| where it is kept | **El cuaderno del Faro** | the round lighthouse button on the island |
| the seven who left | **los colores**: Rojo, Naranja, Amarillo, Verde, Azul, Añil, Violeta | each with a face and a voice |
| the shy little cloud | **Bruma** | who she is, is the secret: never named outside a scene before chapter 8 |
| the light nobody sees | **Ultravioleta** ("ella") | tagged «¿…?» and then «Nadie» until she gets her name in chapter 9; nothing hints at an eighth before it |
| the glasses that see what is not seen | **Lentes de Abeja** | from Doctora Luna, chapter 9 |
| a clue | **pista** | a card taped in the notebook |
| what opens a chapter | **la luz de tus tareas** | "1 de 2" |
| posing for a picture | **Modo foto** (button **Tomar una foto**) | anywhere on an island; what is kept is a **foto** |
| where the pictures are | **Fotos** | the second tab of the Álbum: "12 de 40" |
| what goes round a picture | **marco** | from the start, with an island, with the story, or for pearls |

Tone: warm, short, informal "tú", Mexican Spanish, no guilt, no pressure. Never gendered when it
can be avoided (the twins may be any gender): "¡Bien hecho!", not "¡Qué buen niño!".

## 4. Core loop (one day)

1. Pick profile → island loads at the real local time of day; Lumi greets; **Regalo del día**.
2. **Mi día** shows today's quests: **Tareas de hoy** (real life), **Aventuras** (in-game).
3. Kid does a real task, taps **¡Ya lo hice!** → reward burst (pearls, stars, XP).
4. All real tasks done → **¡Día completo!**: party, gift box, streak.
5. Spend and play: open boxes, dress up, buy at the boutique, talk and give gifts to friends,
   collect shells and fruit, tend the garden, hit the piñata (fiesta season), fly to other
   islands, check the lighthouse, read letters, trade pearls for real-life **Premios**.

The HUD always shows one suggested next quest with a big primary button.

## 5. Quest rules

**Life quests (Tareas de hoy).** Built each day per profile from the family's tasks: active,
assigned to the profile (or `all`), schedule matches the day (`once` = that day; `daily`;
`weekly` = weekday listed), inside `startDay..endDay`. A quest is a snapshot of the task (title,
icon, category, effort, needsApproval). Order: `timeOfDay` (mañana, tarde, noche, none), then
task creation time.
- **¡Ya lo hice!** → if the task needs approval the quest becomes `pending` (no reward yet), else
  `done` and pays at once.
- Parent approves a pending quest → `done`, pays the reward (also when approved on a later day;
  the reward goes to the wallet, the day's summary of the quest's own day is updated). Parent
  says "aún no" → no reward; if it is still the quest's day the quest goes back to `open` so the
  kid can do it properly, otherwise it becomes `rejected`. Pending quests survive day rollover
  (kept in the new day's list with their own `day`) and auto-approve after
  `approvalAutoDays`, except a player's own goals (Mis metas, `LifeQuest.self`), which keep waiting
  until a parent answers (they still count for ¡Día completo!). No clawbacks, ever.
- **Hoy no** (pass) → `passed`: no reward, not required for the day. Limited per day.
- When the parent edits tasks mid-day: missing quests are added, still-open quests are updated or
  removed to match; `done`/`pending`/`passed` quests are never touched or duplicated.

**Island quests (Aventuras).** A few per day, picked deterministically from templates (seed =
day + profile id breaks ties): the least recently offered first (never offered comes first;
`Profile.questSeen`, recorded once when the day is built), never yesterday's unless there are too
few others, only templates doable on islands the profile has unlocked. Goals: collect finds by
tag, deliver an item to an NPC, talk to NPCs, water plants, shake trees, visit a spot, do an emote
near an NPC, wear something new. Progress comes from world events; a quest completes and pays
automatically when progress reaches the target. They pay pearls and XP, never stars.

**Study quests (Estudio).** Each day a profile gets `study.sessionsPerDay` lessons (default 3),
planned by the learning layer from the packs the profile may use
(`docs/LEARNING.md`, `docs/CONTENT_FORMAT.md`): what is due for review first, then something new.
A parent changes the plan per player in Zona de papás → **Estudio** (§9): lessons per day 0–5,
questions per lesson 4–20, which subjects (packs) are on. The family option
`maxStudyQuestsPerDay` (default 3) caps the lessons of a day for everyone; the page says so and
offers to raise it. New topics open one at a time, so a new player can get fewer lessons than the
plan asks until they practise; the page shows today's real number.
A lesson is a handful of questions with a teacher friend; finishing it (`finishStudy`) pays the
quest once, and a lesson left half-way is kept and resumed. More lessons after the day's quests
are "práctica extra": a small reward, a few times a day. Study quests count for Día completo like
life quests do; a family that wants chores only sets the lessons per day to 0.
**Refuerzo**: one or two lessons more a day of one subject (the parent's choice; two of English for a `peque` who has it on,
nothing for a `grande`), last in the list with their tag. Of two, the first goes on with the next topic and the second
reviews. They are on top of the lessons a day and of `maxStudyQuestsPerDay`, pay like the others and count for everything a
lesson counts for, except that Día completo never needs them: with only they left, the top of Mi día says "¡Lo lograste!"
or "¡Día completo!" and "Lo que queda es extra." None with 0 lessons a day
(`docs/LEARNING.md` §3).

**Día completo.** The player's own goals ("Mis metas") never block it. "Needed" quests are
today's life/study quests that are not own goals nor the "Refuerzo". With at least one needed quest: every needed
quest in `done`/`pending`/`passed`, and at least one life/study quest `done` or `pending`. With only
own goals: every own goal settled the same way. Claimed once per day; an open own goal stays doable
after claiming, and the day's ring and "N de M" still count every quest.

**Day rollover** at `dayStartHour` local time. Undone quests simply disappear: no penalty.

## 6. Progression rules

- **Perlas**: from quests, day complete, boxes, selling finds, daily gift, letters. Spent on
  outfits (boutique), seeds and treats (Tiendita), Premios.
- **Estrellas**: only from real-life effort (life quests, study, day complete, parent bonus).
  Never spent. A profile's lifetime stars unlock islands. The family's total lights the
  **Faro de Estrellas** and reaches shared **team milestones** (each profile claims its copy of
  the reward): co-operation, never comparison. No rankings between profiles anywhere.
- **Nivel**: XP from everything. Level-up pays a box and pearls and widens the shops; levels 15,
  20, 25 and 30 also give a piece of the set **Luces de Aurora** that nothing else gives (§10).
- **Racha**: a day counts when at least one life/study quest was done (or is pending). The missed
  days of a gap are counted first: if the **Comodines** cover them all, that many are spent;
  otherwise none is spent and the streak restarts ("Tu racha descansó. ¡Hoy empieza una nueva!"
  when it was 2 days or longer; `best` is kept). Days on which the profile had no life/study
  quests at all neither count nor break it. Milestones pay boxes.
- **Cajas**: three tiers; contain outfit pieces and furniture by rarity plus pearls. Duplicate protection:
  roll a rarity, pick uniformly among pieces of that rarity the profile does not own (in season,
  source `box`); if none, try lower then higher rarities; if the profile owns everything, pay
  pearls instead. Pity: after `pityBoxes` boxes without a Raro or better, the next box's first
  piece is Raro or better. No real money anywhere.
- **Colecciones**: sets of 4 outfit pieces; completing one pays its bonus once. One set is made of finds
  (`col_laguna`, theme `finds:<island>`): a find counts once it is in the Álbum, even if it was sold or given away.
  The big wardrobe (`src/data/items/wardrobe.ts`) adds nine: Dinosaurio Dormilón, Tiburón Buena Onda,
  Baile de Listones, Noche de Gala, Súper Brinco, Abejita Trabajadora, Banda de Garage, Rancho Feliz
  and Patinaje de Invierno, plus loose pieces in other colours and three things to carry (papalote,
  ramo de flores, cámara).
- **Amistad**: per NPC. Points from the first talk of the day, a gift (one per day per NPC,
  loved gifts pay double), and quests involving the NPC. Each heart level pays a reward; levels
  3 and 5 pay that friend's own outfit pieces.
- **Álbum**: every find type collected is recorded; the first time pays XP and shows its English
  word (ambient English).

## 7. World and activities

Home island **Isla Shimu** (see `docs/WORLD_BRIEF.md`): plaza with star fountain and quest board,
Faro de Estrellas, friends' buildings, boutique, Tiendita, the two casitas with a mailbox and six
garden plots, orchard, beach with pier, balloon deck.

- **Finds**: each island has spawn points; each day a spawn holds one item chosen by seed (day +
  spawn id, same for both twins) and present with the spawn's `chance`. Collecting adds it to the
  Mochila and the Álbum. Finds are sold at the Tiendita or given to friends. (Constellations are
  Álbum-only finds from the Gran Telescopio; they never spawn.)
- **Fruit trees**: shake each tree once a day for fruit (sometimes pearls or a small treasure).
- **Garden**: plant a seed in a plot, water once a day; each watered day advances a stage; ripe
  plants are harvested for produce. Not watering never kills a plant.
- **Shops**: Boutique = daily rotation of outfit pieces (same for both twins, filtered by level
  and season); Tiendita de Tito = seeds and treats (fixed stock), the day's **Muebles** (its own
  tab) and it buys finds; **Taller de Castor** = the day's wallpapers, floors, fences and grounds ("Estilos")
  and **Ampliar mi casita**. Talking to Tito offers "Tiendita", talking to Castor "Taller".
  *Lo nuevo primero*: in the three level-filtered shelves (clothes, furniture, wallpapers/floors)
  the first places of the day go to pieces of the player's newest shop tier that it does not own
  yet (2 clothes, 2 pieces of furniture, 1 wallpaper or floor), each with a **Nuevo** ribbon, so
  a new tier is seen the day it opens; the rest of the shelf is the day's rotation.
- **Catálogo y deseos**: the Boutique's second tab shows every piece it can sell (by set, then the
  loose ones) with its price, its level and a stamp when owned. A heart, "¡Lo quiero!", on up to
  three things, clothes and Tito's furniture together. What is wished today comes to its shelf
  tomorrow ("Mañana llega a la Boutique"), first and with the ribbon "¡Lo pediste!", and stays there
  every day until it is bought or the heart is taken off. One wish per shelf and day, the oldest
  first; bought, the next one comes the next day. A wish that the day's rotation brings by itself can be
  bought too, and never takes the place of the asked one. A piece above the player's level can be wished:
  it comes when the level does. The rest of the shelf is the usual rotation, the same for everyone;
  buying is only from the day's shelf. A piece's sheet says how far it is in things a child does
  ("Te faltan 80 perlas: como 5 tareas"), and Zona de papás shows each child's wishes.
- **Taller de color** (third tab "Pintar", "Pintar" in Ropa and on an owned piece's sheet): the
  player wears one of its own pieces and paints each part by name from 24 pots. Trying is free, each
  part that gets a new colour costs 15 pearls, going back to the original is free. The speaker says
  the colour in English. The paint belongs to the player's own piece: siblings, visits, the pet that
  wears it, the library and the cinema all show it. Colours have fixed numbers (`src/data/dyes.ts`):
  add new ones, never change or reuse a number.
- **Buzón**: letters from parents (optionally with a gift), friends, the twin and the system.
- **Globo**: fly to unlocked islands; locked ones show their star price; islands marked `soon`
  show as "Próximamente".
- **Piñata** (fiesta season, Dec 16 – Jan 6): once a day per profile; pays pearls and a candy,
  and on fixed hit counts a piece of the fiesta collection. From Jan 5 on, the Rosca
  de Reyes has a chapter of its own below.
- **Lumi**: follows the player, points to the suggested quest, gives the daily gift.

NPC cast (original): Tula (tortoise, librarian), Miss Robin (robin, speaks simple English with
Spanish support), Castor (beaver, builder), Doctora Luna (axolotl, scientist), Nana Coco
(capybara, café; hosts **Premios**), Tito (raccoon, Tiendita), Capitán Brisa (pelican, balloon
pilot), Mimi (hummingbird, mail). When the study layer arrives Tula, Miss Robin, Castor and Luna
become the teachers of Español, English, Matemáticas and Ciencias.

Islands: `shimu` Isla Shimu (home), `coral` Cayo Coral (sandbars, tide pools, giant conch),
`bosque` Bosque Susurro (giant mushrooms, storybook forest), `cumbre` Cumbre Estelar (a gentle
mountain above the clouds) and `numeros` Laguna Cristal (a lagoon that shines at night; its own chapter
is "Laguna Cristal" below). No island is marked `soon` now.

**Cumbre Estelar.** Lilac rock, two snowy terraces and a summit star deck above a sea of clouds.
- Friend: **Estela**, a lamb (`borreguito`) who counts stars instead of sheep: curious, precise,
  full of wonder ("¡Una, dos, tres… mil estrellas!"); a few lines teach a true thing about the sky
  or the mountain. She stands by the Gran Telescopio, which Doctora Luna lent her. Loves: Cristal
  de hielo, Arándanos, Chocolate caliente.
- Landmarks (spot ids are fixed): `balloon_deck` Globo, `cu_cabin` Cabaña de Estela,
  `cu_hotspring` Poza tibia, `cu_lookout` Mirador, `cu_campfire` Fogata, `cu_snowman` Muñeco de
  nieve, `cu_crystals` Jardín de cristales, `cu_telescope` Gran Telescopio (Constelación del día:
  pearls and XP, never stars). Visit Aventuras use only `cu_` ids (`CUMBRE_SPOTS`): visit events
  carry no island, so Isla Shimu's `balloon_deck` would also count.
- Finds (no shells, no fish): flor Flor de nieve (1), Campanita lila (2); fruta Ciruela (1, from the
  plum trees, `tree_fruit` with `fruit: 'plum'`), Arándanos (2); bicho Luciérnaga (2, shared with
  Bosque Susurro), Mariposa de nieve (2); tesoro Cristal de hielo (1), Cuarzo lila (3), Piedra de
  luna (3), Pedacito de estrella (4, legendary).
- Aventuras (`q_cumbre_…`): collect 3 flor / 3 bicho / 3 fruta / 2 tesoro, talk to Estela, bring
  her a Cristal de hielo, dance with her, visit the telescope, the warm pond and the snowman, and a postcard (Modo foto).
- **Constelación del día** (Gran Telescopio, `src/core/telescope.ts`, data
  `src/data/constellations.ts`, numbers `CONFIG.telescope`): once a day per profile the telescope
  shows the first constellation not yet discovered, in a fixed order (Osa Mayor, Casiopea, Cruz del
  Sur, Orión, Lira, Cisne, Leo, Tauro, Géminis, Can Mayor, Escorpión, Pegaso). The child taps the
  numbered stars in order (a wrong tap only wiggles: no fail, no timer). Completing the chain
  discovers it: it goes to the Álbum (Hallazgos → Constelaciones; `album.finds`, never the Mochila,
  never sold or given) and pays 8 Perlas and 10 XP; the 4th and 8th discovery add a Cajita, the
  12th a Cajota and the Calcomanía Cuentaestrellas. Never stars. After all 12, each day offers one
  again as a Repaso (per-profile shuffle, not yesterday's): 3 Perlas only. "Done today" lives in
  `world.collected` under `cu_telescope` (plus `cu_telescope:new`, the day of the last new
  discovery), like finds: no save field of its own; it frees up the next day.
  Constellation items are `find`s with tag `constelacion`: they never spawn and are drawn as a
  small star map, not a 3D model.

### Pesca

Rules in `src/core/fishing.ts`, pools in `src/data/fishing.ts`, numbers in `CONFIG.fishing`.
- **Four places** (spot ids are fixed; each is a spot with service `fishing` and a `cast` point
  in the water): `sh_fish_pier` Muelle de Isla Shimu (sea fish), `co_fish_pier` Muelle de Cayo
  Coral (reef fish), `bo_fish_pond` Estanque de Bosque Susurro (pond life),
  `la_fish` Muelle de Laguna Cristal (tropical fresh water). Every pool has the same
  shape: two common fish, two uncommon, one rare, one legendary, the Bota vieja and one small
  treasure that was already in the game (Botella con mensaje, Moneda antigua, Llave vieja, Punta de cristal).
- **The day's school**: each place holds 3 catches a day, drawn from its pool by weight without
  repeats, seeded by day and place: the same for every player, like finds. At most one of the three
  is not a fish (the boot or the treasure), so every place gives at least 2 fish a day. Each one can be caught
  once a day per player; the next day brings a new school. "Caught today" is the per-day marker
  `world.collected['fish:<spot>:<slot>']`: no save field of its own.
- **The mini-game** lives in the fishing screen: cast → wait → bite → pull (¡Jala!, then a few
  pulls to bring it in; rarer fish give a little less time and need more pulls). It can never lose
  a fish for good: a missed bite only means casting again, and each miss gives more time for the
  next bite. Core is told only when a catch is out of the water.
- **Shadows** hint at what bites: each fish in the water shows a shadow of its size (1 small,
  2 medium, 3 big; `find.size`), in the world as much as on the screen. A fish's name is never
  shown before it is caught.
- **The picture**: while fishing the camera stands at the side of the rod hand (a wide screen) or
  behind that shoulder (an upright one), with the player on one side and the float on the other.
  When the catch is out, the camera comes round to the player's face for the card (picture, name,
  English word said aloud, rarity, one true fact, what was paid, "Pesca: N de 24").
- **A catch is a find**: it goes to the Mochila and the Álbum (fish in the section "Pesca"; the
  Bota vieja and the treasures with the Tesoros), the first of a kind pays the first-find XP, it
  can be sold to Tito or given to a friend like any find, it counts as a find, and it counts for
  "collect" Aventuras with its tag (fish `pez`, the boot `tesoro`). Each catch also pays +2 XP.
  Catches (items with a `find.size`) come only from fishing: no spawn, tree, box or shop gives one.
- **Milestones**: the catch that brings the different fish in the Álbum to 5 and 10 adds a
  Cajita, to 15 a Cajota (once each; the boot and the treasures do not count). Never stars.
- Aventuras: Pesca 2 peces (`q_fish2`, Isla Shimu), Peces del arrecife and Pesca 3 peces
  (`q_coral_fish2`, `q_coral_fish3`, Cayo Coral), Peces del estanque and Gran día de pesca
  (`q_bosque_fish2`, `q_bosque_fish4`, Bosque Susurro), Peces de la laguna (`q_laguna_fish2`). Like every Aventura they are only offered
  once their island is unlocked, and a fish counts wherever it was caught; none asks for more fish
  than the places open by then hold in a day.

### Juegos de pensar

Rules and round generators in `src/core/games.ts`, numbers in `CONFIG.games`. Doctora Luna's
Mesa de juegos stands on Isla Shimu (spot `sh_games`, service `games`); using it opens the games
screen and counts as visiting the spot. Three games, each with 10 levels:
- **Parejas**: turn the cards two at a time and find the pairs. The cards are finds of the islands;
  on some levels a pair is a picture and its English word, never two pairs with the same word.
- **Luces de Lumi**: the lanterns light up one after another; tap them in the same order. A round
  shows the sequence growing to its full length, and forgives a couple of mistakes.
- **¿Qué sigue?**: a row with a hole; choose what goes there. Shapes first (repeating units,
  sizes, shape and colour at once), numbers from level 5 (counting on by the same jump, doubling,
  jumps that grow, two rows taking turns, up and down, squares). Every puzzle has exactly one
  right choice.
- **Levels**: a win at a level opens the next one; any level reached can be replayed. Losing a round
  costs nothing and is never told to core: only a win counts.
- **Rewards**: the first win of each game on a game day pays Perlas and XP (once per game, so up to
  three a day); the first clear of levels 3, 6 and 10 of a game adds a box. After that, playing is
  for the fun and the levels. Never stars.
- **Saved**: no save field of its own. The highest level cleared is `stats['game:<id>']`, the wins
  ever `stats.games`, and "paid today" the per-day marker `world.collected['game:<id>']`.
- Aventuras: Juega en la mesa de juegos (`q_visit_games`) and Un rato de juegos de pensar
  (`q_visit_games_think`, from level 3), both visits to `sh_games` with Doctora Luna.

### Escondidas

Hide-and-seek all over Isla Shimu, to learn the English place words **in, on, under, behind, next to,
between, in front of**. Miss Robin invites at la base, a small arch with painted hands by her Nido (spot
`sh_hide`, service `hide`). Dealing and numbers: `src/core/hide.ts` and `CONFIG.hide`; places, hints
and the friends' lines: `src/data/hide.ts`; the island's part: `src/engine/world/hide.ts`; the screen:
`src/ui/screens/Hide.tsx`.
- **Her card**: the 10 levels as in the thinking games, and "¡A contar!".
- **Counting**: two paws over a soft dark curtain; one … ten come up big, each said in English; a tap
  brings the next one sooner. Then "Ready or not, here I come!" / "¡Listos o no, allá voy!".
- **Seeking**: 3 friends at level 1, 7 at level 10. They are the island's residents (never Miss Robin):
  meanwhile they are not at their usual place. Low levels hide near la base with a lot showing; high
  ones go farther and show less, but some part of a friend can always be seen. Every few seconds
  each one wiggles, leaves fly and it giggles, louder when the player is near; whoever is
  behind something leans out for a look.
- **Finding**: "¡Te encontré!" next to them, or a tap on the friend. It jumps out, says one of its own lines,
  its portrait lights up and it hops along in a line behind the player.
- **Hints**: a row of portraits, silhouettes until found. One tap says the hint in English
  with the Spanish under it ("Look behind the pink tree." / "Mira detrás del árbol rosa."), the speaker
  repeats it; a second tap makes the place sparkle and sends a trail of stars towards it. Free, no limit.
- **No clock, no losing, no scolding.** "Terminar" ends it at any time, without a prize. While it lasts
  shops, doors, talking and digging do not react and the task tracker is put away.
- **The end**: everybody back at la base for a little party; a card with the friends found, the place
  words of this game (tap to hear them), the prize, "Otra vez" and "Listo".
- **Rewards** as in the thinking games: the first win of a game day pays, levels 3, 6 and 10 add a
  box the first time, a win opens the next level. Never stars, no friendship points.
- **Saved**: nothing of a game in progress; closing the app or leaving the island ends it. The highest
  level is `stats['game:hide']`, the wins ever `stats.hides`, "paid today" the per-day marker
  `world.collected['game:hide']`. No save field of its own.
- **Hiding places** (21, hand-placed): what the hint says is what one sees. The camera looks from the south,
  so "behind" is north of the thing and a little to one side. A new place needs a true hint of at most
  8 words, 5 units to the others, and a look at it with `tools/scenarios/hide-places.mjs`.
- Aventuras: `q_visit_hide` and `q_visit_hide_count` (from level 3), visits to `sh_hide` with Miss Robin.

### Mapas del tesoro

Read a map of Isla Shimu, understand its clue, walk there and dig: compass points, counting steps, place
words, coordinates. Capitán Brisa waits at his table by the balloon (spot `sh_maps`, service `maps`).
Dealing and rules: `src/core/maps.ts` and `CONFIG.maps`; places, clues and what the captain says:
`src/data/maps.ts`; the island's part: `src/engine/world/maps.ts`; the screen: `src/ui/screens/Maps.tsx`,
with the drawing of the map in `src/ui/screens/maps/`.
- **His card**: ten maps hang from a string. A solved one is open, with its treasure and a paw stamp, and can be
  played again; the next one is closed with red wax; the others are rolled and quiet. After the ten,
  "Mapa sorpresa": a new map of one of the levels 6–10 every time.
- **The map** is this island, drawn by code from the same data as the island (coast, paths, houses, trees), so it
  is always true. A tap on a drawing says its name in English. "¡A buscar!" rolls it up into a small
  scroll; the scroll opens it again at any time.
- **The clues**, by level: 1 the X and "Tú estás aquí", near · 2 the same, farther · 3 only the X ·
  4 "Cava junto al…" · 5 "Cava entre … y …" · 6 steps one way from the banderín · 7 two ways ·
  8 the same in English (a tap shows the Spanish) · 9 a square of the map ("El tesoro está en C4.") · 10 a place
  to find first, and steps from its flag.
- **Counted steps**: on the flag it chimes, a compass with N, S, E, O lies down around the player and
  each step leaves a paw print and is counted ("Norte 3 · Este 1"). Going back to the flag starts again.
- **Digging**: "Cavar" shows wherever the ground can be dug; three taps make a hole. A wrong one throws out
  something silly (its name in both languages) and says **Cold**, **Warm** or **Hot**. It costs nothing
  and there is no limit. After 3 wrong holes the clue is said in a simpler way and its places are circled on
  the map; after 5 a string of stars leads to the X.
- **The chest** hops out, opens, and its treasure rises turning in the light. Whatever else the prize brings (a new
  level, the whole set) is celebrated once the hunt is closed: no card ever covers the chest.
- **No clock, no losing, no scolding.** "Terminar" ends it at any time, without a prize. While it lasts
  shops, doors, talking and finds do not react and the task tracker is put away.
- **Rewards** as in the thinking games: the first win of a game day pays, levels 3, 6 and 10 add a
  box the first time, a win opens the next level. The first time a level is solved its treasure is the
  player's: a piece of furniture of the set **Tesoros del Capitán**, which no shop and no box ever
  offers. Never stars.
- **Saved**: nothing of a hunt in progress. The highest level is `stats['game:maps']`, "paid today" the
  per-day marker `world.collected['game:maps']`, the treasures are in the inventory. No save field of its own.
- **A new place for the clues** (`MAP_PLACES`) needs to be the only one of its kind on the island, with ground that can
  be dug next to it; `tests/data/maps.test.ts` deals hundreds of maps and checks that every clue is true
  and in sight, with every casita grown to a mansion. (No clue digs by the Tiendita: its stall hides the ground behind it.) A new kind
  of prop needs a drawing in `src/ui/screens/maps/sketches.ts`, or it is not on the map.
- Aventuras: `q_visit_maps` and `q_visit_maps_steps` (from level 3), visits to `sh_maps` with Capitán Brisa.

### Carrera de Planetitas

Soap-box carts around tiny planets, answering with the lane one drives in. Castor waits at the globe with the little
flags (spot `sh_race`, service `race`). Rules: `src/core/race.ts` and `CONFIG.race`; names, words and Castor's lines:
`src/data/race.ts`; the race itself: `src/engine/world/race.ts` and `src/engine/race/`; the screen:
`src/ui/screens/Race.tsx` and `src/ui/screens/race/`.
- **The card**: the planet turns behind it. Arrows look at all five; a closed one says how many stars open it. Six carts:
  one is everybody's, the others are bought with pearls (the price is on the button) and are only a look: all are equally fast.
- **The race**: three laps against three friends, the player in the middle lane. A tap on a side, a drag or the arrow keys change lane;
  touching one of the three answers drives to its lane. The race waits under the pause and when the screen is locked or the game is left for a moment.
  Seven questions: one shows on top with its three answers, in the colours of the lanes, and the same words come on three
  bubbles. Through the right one: a push. Through another: a small wobble, and the right answer stays a moment. There is
  no clock to be seen on a question, nobody crashes and nothing is taken away.
- **The questions** suit the player (style, grade): sums by planet, words and pictures of their own album in English,
  and short multiple-choice questions of their active study packs (already seen ones first). Short enough to be read while
  driving (some 7 seconds: `wordsMax`), one right answer only (things that look alike never go together), never twice in a race, and not those of the last three races while there are others. They do **not** count for
  mastery: study is measured in lessons only. With "leer en voz alta" the question is read, and the English word when it is answered.
- **Stars** are for right answers, never for the place: one for finishing, two from 5, three with all 7. The stars of all
  planets together open the next ones. **Prizes**: see the numbers below. No Estrellas del Faro.
- **After it**: the place (a fourth place is "¡Qué carrera!"), the stars, exactly what was paid, and every missed question with its
  answer and a speaker. The pause asks before leaving; a race left half-way pays nothing and costs nothing.
- **Saved** in `profile.stats` and the per-day markers, with no save field of its own: `game:race` (races), the best stars of each
  planet, the bought carts and `race:on` (the cart in use: its place in `CONFIG.race.carts`, so that list only ever grows at the end).
- Aventuras: `q_race` (finish a race) and `q_race_5` (five right answers), goal type `race`.

### Mi mascota

Rules in `src/core/pet.ts`, looks in `src/data/pets.ts`, numbers in `CONFIG.pet`. One pet per
player (`Profile.pet`, absent until an egg is chosen). The tone is the whole point: **nothing bad
ever happens to a pet**. No sickness, no running away, no lost progress, no reminders outside the
game. A pet that was left alone is only sleepy and asks for what it needs.

- **The egg.** The player picks one of four eggs: Huevo sol (Pollito), Huevo menta (Dragoncito),
  Huevo cielo (Pingüinito), Huevo hoja (Ranita). The screen shows the egg, never the species: a
  surprise with a hint in the egg's pattern. A colour variant is drawn with the game's random
  source when it is chosen. The choice is for keeps.
- **Hatching.** The egg opens after the player completes 3 more quests of any kind (Tareas,
  Estudio, Aventuras), counted from the moment the egg was chosen: real effort hatches it. It never
  waits for something the player cannot do: a Tarea counts as soon as the player says "¡Ya lo hice!"
  (even while it waits for a grown-up's OK), and a whole day finished opens it, however few quests
  that day had. When it
  is ready the player opens it (needs start at 70), then names it (same cleaning and length rule
  as a player's name; it can be renamed at any time).
- **Needs.** Pancita, Limpieza and Alegría run from 0 to 100. They are stored with the time they
  were written and go down in a straight line with real time: from full to empty in 40 hours
  (Pancita), 72 hours (Limpieza) and 48 hours (Alegría), never below 0. One visit a day keeps a pet
  happy.
- **Mood.** By the lowest need: 60 or more "feliz", 30 or more "tranquila", less "necesita algo".
  Under 30 the pet asks for its lowest need (a thought bubble with that need's picture).
- **Care.** Each is one action, told to core when its little scene in the screen is done:
  - *Comer*: Croquetas (always available, free, +25 Pancita) or a food from the Mochila, which uses
    one up: any find tagged fruta or pez, and the finds of the species' favourite tag (+40; a
    favourite +55 and "¡le encanta!"). Favourites: Pollito fruta, Dragoncito flor, Pingüinito pez,
    Ranita bicho. Not while Pancita is 95 or more ("está llenito").
  - *Bañar*: Limpieza back to 100. Not while Limpieza is 90 or more.
  - *Jugar* (three throws of the ball): +45 Alegría. Not while Alegría is 95 or more.
  - *A caress* (touching the pet): +3 Alegría, at any time.
- **Cariño.** Points that only go up, earned by caring, with limits per game day: the first 2
  meals give 4 each (a favourite 6), the first bath 6, the first game 6, the first 4 caresses 1
  each. Levels 1 to 10 start at 0, 20, 50, 90, 140, 200, 270, 350, 440 and 540 points. Reaching a
  level pays once: every level a small box, except levels 5 and 8 (a medium box) and level 10 (the
  best box there is). Level 2 teaches the trick "girar", level 5 "bailar"; level 3 opens the daily
  gift. The pet is drawn a little bigger with each level.
- **Daily gift** (from level 3): once per game day the pet has found something for its player:
  half of the time 4 to 8 Perlas, the other half a common find tagged concha, flor or fruta from an
  island the player has opened.
- **Accessories.** The pet wears items the player owns in the slots head, face and neck. Wearing
  does not use the item up: the player can wear the same hat. An item the player no longer has
  comes off the pet.
- **Where it shows.** Once hatched it walks behind its player on every island, and a sibling sees
  it too (on a visit and next to the sibling's avatar): the pet is part of the profile, so it
  travels through the family cloud with the rest of the player's data and needs no server rule.
- **On screen.** A round button with the pet's face (an egg, or a paw before there is one) sits
  next to the player's name once the player has finished a first quest or has reached level 2. It
  carries a dot when there is something to do: an egg to choose, an egg ready to open, a pet that
  asks for something, a daily gift waiting. Tapping the button, or the pet itself on an island,
  opens Mi mascota: the pet in its corner of the garden with its three needs, Cariño, and the
  buttons Comer, Bañar, Jugar and Vestir. A bath is done by rubbing the pet with a finger until it
  is all foam (a "Tallar" button does the same), then "¡Enjuagar!". On a visit, the sibling's card
  shows the sibling's pet with its name and Cariño level.
- **Saved**: `Profile.pet` (`PetState`). Loading repairs a damaged pet (needs clamped to 0–100, an
  outfit limited to owned items in the pet's slots) and drops only what is not a pet at all. A pet
  of a species this version does not know (a newer version's, seen after a rollback) is kept
  exactly as stored and not shown: no button, no new egg over it, until the game is updated again.
  New species or colour variants therefore never need a save migration.

### Pociones de Mora

Rules in `src/core/potions.ts`, recipes in `src/data/potions.ts`, numbers in `CONFIG.potions`, looks
in `src/engine/world/potion.ts`. Mora is kind and a little forgetful; nothing in her clearing is
scary, and **no brew can fail**: a wrong step is only asked again.

- **What goes in.** Kinds of finds, not exact ones: conchas, flores, frutas, plumas, cocos,
  honguitos, piñas de pino, cristales de hielo. Never an animal (bugs, fish, starfish): Mora does not
  cook her friends. The game picks which finds to use: never a rare one when a common one will do,
  then the one the player has most of.
- **Making one** (screen `potions`), three short steps that are also practice:
  1. *Echar*: the player taps each find to throw it in, counted aloud in English ("two shells").
  2. *Revolver*: "Revuelve 3 vueltas a la izquierda", with a finger round the pot or the button
     "Revolver" (a quarter turn each). Going the wrong way does not count and gets a hint.
  3. *La palabra mágica*: the English word of the potion among three. A wrong one shows what it means
     and stays out; there is no limit of tries.
  The finds are used only when the potion is done: leaving halfway loses nothing.
- **Twelve potions, four pages.** A page opens with its island. Para empezar: Burbujas, Chiquita, Pies
  Ligeros. Del mar: Grandota, Arcoíris, Pasitos de Flor. Del bosque: Mariposas, Luciérnaga, Nubecita.
  De la cumbre: Nevadita, de Colores, Polvo de Estrellas. Brewing all three of a page gives its prize
  once: Caldero Burbujeante, Varita de Mora, Repisa de Pociones, Escoba Voladora, plus a Cajita.
- **Drinking one** works for 10 minutes of real time, in every island, and only changes how the
  player looks or moves; drinking another takes its place. A round button under the player's name
  shows the minutes left and can take the potion off. A potion never touches rewards, quests or
  lessons. Bottles wait in the Mochila (at most 5 of each).
- **Pays** XP only: 15 the first time a recipe is made, then 3 for the first 3 brews of a day.
- **Aventuras**: Prepara una poción, Prepara 2 pociones (level 4), Junta 3 flores para Mora, Lleva una
  pluma a Mora.
- **Saved**: `Profile.potions` (`PotionState`, absent until the first brew or drink). Loading drops
  what it cannot read; the bottles are ordinary Mochila items.

### Biblioteca Mágica

Rules in `src/core/library.ts`, stories in `src/data/stories/` (how to write one: `docs/STORIES.md`),
numbers in `CONFIG.library`, the hall and the pop-up books in `src/engine/library/`. Tula keeps it; it
opens on the first day, with no level or stars to reach.

- **The hall** is open to the night sky; the stories fly round Tula with their covers for wings. A book
  is picked in the air or on the list.
- **Reading** (screen `library`): the book lands and opens, and every page stands up in paper. Short
  text in large letters; the coloured words say their English name and make the thing on the page
  jump; "Escuchar" reads the page aloud with each word lit as it is said. Pages turn with the arrows
  or a swipe, back and forth, with no hurry. Leaving halfway keeps the page.
- The player and their pet are characters of some stories, with the clothes they are wearing.
- **Two or three questions** at the end, about what happened. A wrong answer goes back to the page
  that tells it, and the question is asked again: nobody fails a story.
- **Pays** the first time by level (12, 16 or 24 pearls, 1, 1 or 2 stars, and XP), and a little more when every
  question was right at the first try. Reading again always works; it pays a little once a day per
  story, for two stories a day.
- **Shelves.** "Cuentos de la isla" (prize: Lámpara de Cuentos) and "Cuentos para soñar" (prize: Alas de
  Cuento). Reading all of a shelf gives its prize once, plus a Cajita. The prizes are Legendario and
  come from nowhere else.
- **Stories in chapters** (level 4, "Cuentos de Lunaria") last several days. The place is saved with the
  player (page, chapters finished, answers), so they go on from there after closing the game. Each chapter pays a little
  once, on the first reading; starting over or reading again never pays it twice. Chapters cannot be skipped
  the first time, and the last one is the end of the story, which pays the rest. Who the people in them are
  is chosen by the family in Zona de papás (`FamilyOptions.storyFamily`, one shared option).
- **Books in English** ("Cuentos en inglés", eight; prize: Nido para Leer). Miss Robin takes Tula's cushion and asks the
  questions; the book is read aloud in English, and "¿Qué dice?" shows the page or the question in Spanish and back, as often as they
  like. A coloured word says itself in English and shows what it means. They pay like any other story of their level.
- **Runaway books.** Nine of the twenty-two stories without chapters escaped through the window. One of them at a time
  flies about on Isla Shimu, in a place that changes with the day; the library says where. It lets
  the player come near, laughs and flits away twice, then gets tired and can be caught with "Atrapar". It
  never gets lost: until then it is a shadow on the shelf.
- **Aventuras**: Un cuento con Tula (one reading, new or not), Tarde de cuentos (two), ¡Se escapó un
  libro! (catch one; only while a book is out).
- **Saved**: `Profile.library` (`LibraryState`, absent until the first story, mark, catch or film), save version 8;
  `marks`, `premiere` and `rewatched` since version 9.

### Cine Luciérnaga

On the sand south-east of the boardwalk: a cloth screen, cushions on a patchwork blanket, a projector whose beam
shows from dusk and a popcorn cart ("Ver la película"). Inside: the lobby (today's poster, the ticket card
**Mi boleto** with a hole per film, the films to repeat and the ones to come, asleep), 3-2-1, the film, "Fin",
its questions and what was won. The film goes on by itself: 0.9 s after the voice, or, without one, after a
reading time (0.42 s a word, at least 4 s). A touch brings pause, back, next, repeat and leave. A wrong answer
shows its scene again and asks again. It pauses when the app is hidden, and leaving in the middle loses nothing.
The ticket's prize is the **Proyector de Luciérnagas** (`fu_projector`).

Rules in `src/core/cinema.ts`, numbers in `CONFIG.cinema`. An open-air cinema on Isla Shimu. A film is a
story on a shelf with `film: true`; it is only watched here and counts for nothing in the library (not
its totals, prizes, runaway books or story Aventuras).

- **One premiere a day**: the first film not seen yet, in catalogue order. Once it is finished, the next
  new one opens the next day. Films already seen can always be watched again.
- **Pays** the first time, a little more when every question was right at the first try, and a little for
  watching again (once a day per film, two films a day, counted apart from the stories).
- Seeing all of them gives the shelf's prize once, plus a Cajita.
- **Aventuras**: Noche de cine (one film, new or not), Función doble (two, level 5). Never offered when
  fewer films than that can be watched that day (the ones seen and today's), so never while there are none.
- **Saved**: films seen go in `LibraryState.read`; `premiere` is the last new one and its day.

### Secretos

Small surprises hidden in the islands that make a child run to tell somebody. **The game never
announces them**: no marker, no letter, no line anywhere until this player has found one (or a duck).
With the first: a card "¡Encontraste un secreto!" and a new tab **Secretos** in the Álbum, a violet
notebook with the found ones as round stamps, the riddles of the next three (of open islands only, in
the catalogue's order) and "???" for the rest, plus the page of the ducks.

- Fifteen secrets and twelve rubber ducks: words, places and riddles in `src/data/secrets.ts`; rules in
  `src/core/secrets.ts`; what happens in `src/engine/world/secrets.ts` (when) and `secretActs.ts` (the
  scenes, one class each); what is said and shown in `src/ui/hud/secrets/`; sounds in `src/audio/sfxSecrets.ts`.
- A secret pays **once**, when it has been seen to its end: 25 pearls and 15 XP (`CONFIG.secrets`). It can be
  repeated for ever, for nothing. 5 found: a Cajita; 10: a Cajota; all: Lentes de Incógnito
  (`o_glasses_secret`). La puertita also gives `fu_mouse_chair` the first time.
- No secret needs luck, hurry, a date or a purchase, and none interrupts anything: they only happen while
  the player walks about freely, and end quietly when a screen opens. The two that need the night say so.
- The button **Gestos** (a hand, over the island) has six gestures: Saludar, Bailar, Sentarse, Festejar,
  Pensar, Girar. Dancing, sitting and waving in the right place is how several secrets are found; the button
  is there for everybody and says nothing about them.
- Un deseo de una perla: one pearl, price on the button. Eight answers **in a fixed order**, never by luck: the
  fish gives the pearl back, the boot is really yours (`f_boot`), the rest is only for fun.
- Los zapatos de Don Pulpo: at the pier with a Bota vieja in the Mochila a tentacle asks "¿Me la regalas?"
  (Sí / Hoy no; "Hoy no" costs nothing). One boot at a time, eight in all; its riddle is always in sight once
  begun, with "3 de 8 botas". With eight he comes out and tap-dances: that is when the secret counts. From
  then on he greets with one boot, and dances again for whoever dances on the pier.
- Los doce patitos: walking up to one finds it (nothing to press). It flies to the pond of Isla Shimu, where a
  tap makes it quack its note of a scale. Ducks pay nothing one by one; the twelfth brings Patito en la Cabeza
  (`o_hat_duck`) and the Pato Enorme, who arrives once from the horizon and stays in the bay (a lantern at night).
- La canción del título belongs to nobody while it is played: it counts for the player who enters next.
- Saved in `profile.stats` only (no new field, no migration): `sec:<id>` times seen, `duck:<id>`, `sec:boots`,
  `sec:wishes`, `sec:big`. Ids are forever.

Check: `node tools/play.mjs --port <p> --scenario tools/scenarios/secrets.mjs --out <dir>` (`PART=` one of its parts).

## 7b. Paseos (things to ride)

Ten rides, a piece of clothing like any other (outfit slot `ride`, "Paseo", the last tab of Ropa): Patineta
Caramelo, Triciclo con Canasta, Monopatín Veloz, Dona Inflable, Hoja Voladora, Caracol Turbo, Abejorro Peludo,
Nube de Paseo, Alfombra Voladora, Luna Creciente. Catalog `src/data/items/rides.ts` (`o_ride_…`), numbers
`CONFIG.ride`, models `src/engine/models/rides.ts`, movement `src/engine/world/ride.ts`.

- **Where they are sold**: the Boutique's own shelf "Para pasear", always all ten with their price (a locked one
  says its level). Never in the day's rotation, never in a gift box or any other surprise: what is seen is what
  is paid for. Prices by rarity 200–300 / 380–520 / 700–950, levels 2 to 15.
- **Riding is walking**: with a ride on, the character is on it on every island whenever it walks about or stands.
  All are equally fast, 1.25 times a run (a speed potion does not add to it). The pet and Lumi keep up.
  Without a ride nothing is missed: no place, quest or game asks for one.
- **It gets off by itself** (a small hop, the ride folds away in a puff) for everything else: talking, trees,
  fishing, games, emotes, entering anywhere, screens with a scene of their own, and the potions that float or
  shrink; it gets on again when it walks on. Not in Mi jardín or indoors.
- The siblings' characters ride theirs too. Pets do not ride.

## 7c. El pueblo: la Rueda de la Fortuna

Something big the family builds together, on a wooden stage over the shallow water west of the café. Data
`src/data/town.ts` (a list of projects, only this one), rules `src/core/town.ts`, numbers `CONFIG.town`.

- **Four stages**: Los cimientos 300, El armazón 600, Las cabinas 700, Las luces 800 (2,400 pearls). Until then it is
  Castor's building site. No chore, lesson, quest or other prize depends on it, nothing expires and nobody asks.
- **Putting pearls in**: 10, 50, 100, or exactly what the stage lacks, never more; always asked first ("¿Poner 50
  perlas?") with what would be left. Pearls put in stay in.
- **Whose they are**: each player's own total is in that player's `stats['town:wheel']`; what is built is the sum over
  the family's players, so it travels with each player's progress (family cloud, backups) and never counts twice.
  A sum over 2,400 (two devices paying the last pearls at once) is fine. The screen shows who put in how
  much in the family's order, never as a ranking.
- **Seeing it grow**: each player sees the wheel as they last saw it (`stats['town:wheel:seen']`); the new stage is
  built before their eyes (hammers, dust, Castor cheering) when they finish it or the next time they come near.
  A stage somebody has seen never comes down again, even if a player is removed or a copy is still on its way.
- **The ride**: finished, it turns always (40 s a turn, by the clock) with its own waltz near it; its lights dance at
  night. "Subir" gets into the cabin passing by, with the pet beside and the siblings waving from other cabins;
  the only button is "Bajar". It is free and goes on for as long as one stays.
### Dos noches del año

On the 24th of December and on the 5th of January, once it is dark (from about half past six until the game's day
ends at four), somebody crosses the sky: Santa's sleigh (an old white bear, two reindeer, a sack) or the three Kings on
their camels, over little stars, behind the big one. They come by themselves a few seconds after the player starts
walking about, on any island, go round the player and leave; again every minute or two.

- Nobody announces them and they give nothing: no pearls, no card, no secret in the Álbum. A finger on them and they
  say hello, with bells. The player looks up at them.
- They only pass while the player walks about freely, over the roofs and the trees, and wait if there is no room.
- `src/engine/world/visitors.ts` (loaded only on those nights), sounds in `src/audio/sfxVisitors.ts`, event `visitor`.
  Look at them in `gallery.html?view=sky&who=sleigh|kings`, play them with `tools/scenarios/visitas.mjs`.

### El secreto del Faro

One story in nine chapters through every island and nearly every activity. The Faro woke up without its seven
colours; every one that comes home tells one more true thing about Bruma, a cloud who thinks nobody wants
her near. The text is data (`src/data/campaign/chapters.ts`, its shape in `types.ts`); rules in
`src/core/campaign.ts` and `campaignStep.ts` (no DOM), numbers in `CONFIG.campaign`.

- **A chapter opens** when the one before is finished, the islands it goes to are open, and it has its light:
  2 quests done since the last one ended (`light`), counted as the pet's egg counts them (tasks, lessons and
  Aventuras; what waits for a parent counts at once, and only for that chapter). It also opens when nothing needed is left today or a whole day
  was finished, so it never sticks. The first chapter needs no light. Every player has their own story.
- **A step** is one thing to do and the scene that follows. Kinds: `meet` (use a friend), `go` (a place), `home` (take who
  came along to the Faro), `wear`, `decorate`, `shake`, `find`, `still`, `follow`, `catch`, `event` (a story read, a film
  seen, a potion brewed) and `count` (a counter that went up: Escondidas, Juegos de pensar, Mapas del tesoro).
  What was true before the step began counts at once (`wear`, `decorate`); no step waits for tomorrow, a tree already
  shaken today still counts, and what a step needs is given again if the player no longer has it. (The finds for the
  story's potion: while that step is open Tito does not buy them, so giving them again never pays.)
- **Scenes** start by themselves once the goal is met and nothing else is on screen, never over a reward card; only
  `meet` waits for the friend (its marker is the little rainbow lamp). One that belongs to a place (the light at the Faro)
  is told only there: from anywhere else "¡A ver qué pasa!" is the map or the walk to it. Fingers that tap on and on answer
  nothing, and the button of the chapter's card comes a little later than the card. A wrong guess gets its answer and the question
  again: there is no losing. Leaving in the middle loses nothing: the scene is told again from its first line. Only its
  last line closes the step (`sceneSeen`), so gifts are given once. "Saltar" shows only for a scene already seen to its
  end since the game was opened (a sister's).
- **The real day stays first**: in the next-step card the story comes after today's tasks and lessons and before the
  Aventuras. It also has a card on top of the Aventuras in Mi día, and a ribbon beside its round button while a step is open.
- **The notebook** says what a closed chapter needs, kindly; the titles of the ones after it are "???". The colours have
  their English word (a touch says it).
- **Only from the story**: the Gorra de Detective, the Capa de Siete Colores, the Lámpara Dormilona, seven Farolitos,
  the Farito con Niebla, the Lentes de Abeja and the Farolito secreto. Never in a shop or a box, never sold.
- **From the end of chapter 8** (`lit`) the case is solved and Bruma lives by the Faro: one line a day (`after`), in order, round
  and round. The ninth waits for Laguna Cristal (200 stars) with a sealed page like any other. When all is told the
  newest lines (`last`, Bruma's and Ultravioleta's) come first.
- **The ninth, «Nadie vive en la cueva»**: stones light up by themselves in Cuarzo's cave and a voice says «Nadie». She is
  ultraviolet light; bees do see it, and with it many flowers show secret drawings and some stones shine (all true).
  *Que no te vean no quiere decir que no estés.* Steps: Cuarzo, the cave, Doctora Luna (gives the glasses), put them on, a song on
  the crystals, a game of bowling (a lost one counts: `bowl:ends`), and home to the Faro, beside Violeta.
- **How much of her is seen** (`src/ui/screens/story/ultraLook.ts`): nothing until the `pop` of the scene of the crystals (a faint
  outline with "?"); whole during that scene; afterwards whole for whoever wears the Lentes de Abeja (`CONFIG.campaign.specs`) and an outline of
  dashes for the rest, in scenes, in the bubble on the island, on the card and in the notebook. Nothing depends on keeping them on.
  In the notebook she is a faint dashed band beside violet, only once she is home.
- **Saved** as plain numbers in `stats` (`camp:ch`, `camp:st`, `camp:on`, `camp:n`, `camp:met`, `camp:from`, `camp:day`): no
  field of its own, so an older version of the game keeps them without knowing them.
- **To write more**: `Beat`, `Step` and `Chapter` in `types.ts`. `tests/core/campaign.test.ts` plays all of it with a bot and
  `tests/data/campaign.test.ts` checks that every place, friend and thing exists and every point can be walked to.

## Laguna Cristal

### The island, its finds and its Aventuras

A half moon of peach sand open to the south, round a lagoon that shines at night (`src/data/islands/laguna.ts`). In the
middle an islet with the Gran Cristal, reached by two plank bridges; round it the round path, Cuarzo's geode
house and workbench, the cave, the crystal willows, the crystals that sing, the bowling alley. Opens with 200 stars; whoever has
them already finds it open the next time they come in, like every island (`checkIslandUnlocks`).
- Friend: **Cuarzo**, an armadillo (`armadillo`), shy and loving: he rolls into a ball when he is startled, peeps out,
  and wonders "¿Qué habrá adentro?" about everything. A few lines teach a true thing about stones, crystals or
  armadillos. Loves: Punta de cristal, Mini geoda, Galleta.
- Spots (ids are fixed): `balloon_deck`, `la_cave` Cueva Brillante, `la_islet` Gran Cristal, `la_bench` geodes, `la_chimes` crystals,
  `la_lane` bowling, `la_fish` the little pier, `la_tree1`–`la_tree4` (two pitaya, two tuna: the fruit is seen on the tree).
- Finds (30 places, eleven kinds): flor Nenúfar (1, floating at the edge of the lagoon, picked from the sand), Flor de cristal (2); fruta Pitaya (1), Tuna (2);
  bicho Caracol brillante (1), Libélula de cristal (2), Mariposa de luz (3); tesoro Piedrita lisa (1), Punta de cristal (2), Mini geoda (3),
  Gota de luna (4, legendary).
- **By the hour**: the Mariposa de luz is only out from 17:00 to 7:00 (`FindSpawn.hours`). Nothing asked of a child depends on
  it: no Aventura needs it (dragonflies and snails are enough by day) and it is not in the collection (`tests/data/lagunaLayout.test.ts`).
- Fish: Pez neón, Pez cristal (1), Pez disco, Pez betta (2), Pejelagarto (3), Carpa diamante (4, legendary).
- **Brillos de la Laguna** (`col_laguna`): eight of the finds in the Álbum win 60 pearls, 25 XP and the **Lámpara Geoda**, a lamp
  for the casita that is given nowhere else.
- Aventuras (`q_laguna_…`, fourteen): 3 flor / 3 bicho / 3 fruta / 2 tesoro / 2 pez, talk to Cuarzo, bring him a Punta de cristal,
  dance with him, visit the Gran Cristal and the cave, a postcard (Modo foto), and one for each game (geodes, crystals, bowling). Those three are
  `visit` goals counted when the child opens the game (`LAGUNA_SPOTS`, `src/app/bridge.ts`), like the telescope:
  walking past does not count and nothing has to be won.
- Music: `laguna` (a slow waltz of marimba ripples and glass) and, from 20:30 to 6:00, `laguna_night`.

### Geodas (Cuarzo's workbench)

A stone opens with an **exact** number of blows, and each hammer counts a different one: 10, 5 and 1 (100, 10 and 1 for
big numbers; 1,000, 100 and 10 for thousands). One too many and the stone hops, closes laughing, and starts again: nothing is lost.
Rules `src/core/geodes.ts`, numbers `CONFIG.geodes`, words `src/data/geodes.ts` and `src/data/gems.ts`.

- **A round** is three stones, the last one the biggest number (la piedra grande). A stone opened with the fewest
  blows gives a star. No stone needs more than 14 blows at its best, no number comes twice in a round (nor from the round before),
  and at least one is not only the big hammer again and again.
- **Ten levels, by play style.** `peque`: up to 20 and 50 with 10 and 1; 50 and 100 with 10, 5, 1; stones already begun ("Ya tiene 26. Se abre
  con 50") to 50 and to 100; the number in English; a sum with carrying; up to 500; up to 999 with one in English. `grande`: up to 100;
  up to 999; already begun; tables; English; subtractions; mitad, doble y cuarto; divisions and the tables of 11 and 12; thousands;
  percentages and a little of everything. English numbers are said on arrival, always.
- **What the stone has** is drawn in base-ten blocks, true to scale, in the colours of the hammers. "Quitar un golpe" takes one
  back and costs no star. After three tries on one stone the missing blocks appear as ghosts.
- **Prizes** are those of the small games (`winGame`): 5 pearls and 5 XP for the first round of the day, boxes at 3, 6 and 10. Only a
  finished round counts, and it is told with the blow that opens the third stone, whatever happens next; leaving before asks nothing.
- **The twelve gems are never luck.** The big stone holds one the player does not have in the first round won of a game day and
  whenever a level is cleared for the first time (the card says so before); the next one is fixed for each player. The other
  stones hold gems already found (in the very first round, two of a fixed three). So three come with the first round, and the twelve
  with the ten levels, or a day at a time. With the twelfth: a big celebration and the crown `o_gem_crown`.
- **Where they are seen**: "Mis gemas" on the card, the last section of Hallazgos in the Álbum, and round the Great Crystal.
- Saved in `profile.stats` only: `game:geodes`, `geodes` (rounds), `geode:star:<level>`, `gem:<id>`. Ids are forever.

Check: `node tools/play.mjs --port <p> --scenario tools/scenarios/geodes.mjs --out <dir> --stub` (`LEVELS=1`: every level of both styles).

### Cristales que cantan

Eight crystals in a row, do to do, are a xylophone (spot `la_chimes`, service `chimes`). Rules: `src/core/chimes.ts` and
`CONFIG.chimes`; the songs: `src/data/songs.ts`; what Cuarzo says: `src/data/chimes.ts`; the voice of the crystals:
`src/audio/crystals.ts`; the screen: `src/ui/screens/Chimes.tsx` and `src/ui/screens/chimes/`. They ring under a finger at any time,
also behind the cards (keys 1 to 8 on a keyboard), and the island's music goes almost silent while the screen is open.
- **Sigue la estrella**: fourteen songs. Three are open; every *different* song finished opens the next one. A star waits on the crystal that
  comes next and the words go along at the bottom: the piece of the next note lit in the colour of its crystal, with its number.
  There is no clock: the song waits for the player. A wrong crystal sounds very softly, shakes its head and costs nothing; one that is only
  touched while sliding to another, or together with the right one, does not count at all; two hands can play. After 10 seconds without a touch the star hops in its place.
  At the end the whole song plays by itself, in time, while the two dance (a touch goes on).
- **Stars**: one for finishing, two with up to 3 notes missed, three with none. They never go down. Some songs can be sung in both languages.
- **Escucha y repite**: Cuarzo plays, the player repeats; from 2 notes to 9. Each melody begins like the one before, walks in small steps and
  ends on do, mi, sol or the high do; the small ones hear only those four until 5 notes. The first slip of a round plays it again, slower; the second one ends it kindly.
  "Oír otra vez" as often as wanted.
- **Tocar libre**: numbers, do re mi or C D E over the crystals; up to 40 notes can be recorded and heard. Nothing of it is saved.
- **Prizes**: once a day `CONFIG.games.daily`, for the first song finished or the first echo of 4 notes, whichever comes first. Boxes when 4, 8 and 14
  different songs are done. It is told to the game at the last note (each round, in the echo), so leaving afterwards loses nothing.
- **Saved** in `profile.stats` and the per-day markers: `song:<id>` (best stars), `song:eco` (longest echo), `song:box` (last box step given),
  `songs` (songs finished, repeated ones too), `game:chimes` (the day the prize was paid).

### Boliche de Cuarzo

Cuarzo is the ball (spot `la_lane`, service `bowling`). Rules: `src/core/bowling.ts` and `CONFIG.bowling`; lines and level names:
`src/data/bowling.ts`; the lane: `src/engine/world/bowling.ts`; the screen: `src/ui/screens/Bowling.tsx` and `src/ui/screens/bowling/`.
- **A game** is five turns. The arrow swings, or a finger moves it; lifting the finger, "¡Rueda!" or the space bar sends him. What falls really is what he hits.
  After the turn there is one question about it with three answers, over a small drawing of the ten pins as they were left.
  Four right answers of five win the level; the number of pins is only for joy (the best game is remembered).
- **A wrong answer**: the right one is shown and the pins are counted one by one, by what each is worth, up the scale. "Seguir" when the player is ready.
- **¡Chuza!** (ten at once) and **¡Media chuza!** (the rest with the second roll) are a small feast; a question that would ask nothing then counts as right.
- **Levels for the small ones**: how many stand · two rolls together · worth 2 · the points so far · worth 10 · worth 5 · how many are missing for 50 ·
  in English · worth 2, 5 or 10, told each turn · up to 100. **For the older one**: tables of 3, 4, 6 (two rolls), up to 300, 7, 8, 9, 12, fractions and decimals, percentages.
- **Prizes** are those of the small games (`winGame`, id `bowling`): the first win of a day pays, boxes at levels 3, 6 and 10. A game left half-way pays and costs nothing.
- **Saved**: `game:bowling` (level, and the day in the per-day markers), `bowls` (games won), `bowl:best` (most pins in a game).

### Puesto de Aguas Frescas

Nana Coco lends her drinks stand on the beach of Cayo Coral (spot `co_aguas`, service `aguas`). Rules: `src/core/aguas.ts` and `CONFIG.aguas`; all the
words: `src/data/aguas.ts`; the stand while it is played: `src/engine/world/aguas.ts`; the screen: `src/ui/screens/Aguas.tsx` and `src/ui/screens/aguas/`;
the sounds: `src/audio/aguas.ts` (its door: `sfxAguas.ts`).
- **A game** is five customers (six in level 10): friends of the open islands and the siblings' animals. Each one orders a glass: one to three waters in layers from
  the bottom up, in halves, thirds or quarters, and ice (up to 5), fruit slices (up to 3), a straw, a little umbrella. The player holds a finger on a jar and the water runs in,
  mark by mark; adds the rest; serves. The orders of a game use only the four jars on the counter, all of another colour, and the same glass is never asked for twice running.
- **Then the money**, a different sum in each level: counting coins, taking the price out of a purse, giving change, adding up the board, equal glasses, a discount, the change in English.
  A glass that is not full costs its part of the price.
- **Two hearts for each customer**: the drink and the money, right the first time. 7 of 10 win the level (9 of 12 in level 10). There is no clock and nobody gets angry:
  the friend says what is not as they asked (after an order in English, also what the word means), and the same glass is put right. Asking "¿Qué dice?" costs nothing.
- **Orders in English** show the jars with their English names; the device's voice reads them.

| Level | Small ones: drink | money | Older one: drink | money |
|---|---|---|---|---|
| 1 | full glasses | nothing is asked ($5) | two waters in quarters, ice | change from $50 |
| 2 | with ice | count the coins | up to three waters, slices | change from $100 |
| 3 | full or half, slices | count the coins | in English, some not full, an extra | change from $50 |
| 4 | half and half | take the price out of the purse | two waters, an extra | 2 to 6 equal glasses |
| 5 | in English, ice | take the price | in thirds, up to three waters, two extras | add it up |
| 6 | half and half | change from $10 | up to three waters | change from $50, with 50¢ |
| 7 | with ice and slices | add it up | told as 0.25, 0.5, 0.75 | equal glasses, with 50¢ |
| 8 | some not full, straw, umbrella | change from $20 | decimals, up to three waters | 10, 20, 25 or 50% off |
| 9 | halves in English | take the price, change from $20 | all in English, up to three waters | the change, asked in English |
| 10 | Spanish and English, everything | change from $50, add up, take | Spanish and English, everything | change from $100 or $200, add up, equal glasses, discounts |

  Four waters are known at level 1 and one more comes with each level, up to twelve.
- **The piggy bank**: the pretend pesos the customers pay stay in it, won or not. They buy the eight pieces of the stand, which are really seen on it (small ones / older one, whose prices and sales are both higher):
  Papel picado 30 / 90 · Macetas con flores 45 / 130 · Letrero pintado 60 / 180 · Focos de colores 80 / 240 · Mesitas con sombrilla 100 / 300 · Toldo nuevo 125 / 380 · Azulejos pintados 150 / 450 · Fuente de agua 200 / 600.
  They are never pearls and cannot be exchanged.
- **Glasses** cost pearls: Clásico (everybody's), De rayas 60, Tarro con asa 80, Tulipán 100, Con estrellas 120, Con orejitas 150.
- **Inventa tu agua**: pour whatever one likes. Eight secret recipes hide among the mixtures (the right waters and no other, in any order and amount; a hint for each in the notebook); each pays 4 pearls and 5 XP the first time.
- **Prizes** are those of the small games (`winGame`, id `aguas`): the first win of a day pays, boxes at levels 3, 6 and 10. A game left half-way pays and costs nothing.
- **Aventura**: Aguas frescas con Nana Coco (`q_coral_aguas`), a visit to `co_aguas` (`CORAL_SPOTS`): counted when the child opens the game.
- **Saved** in `profile.stats` and the per-day markers: `game:aguas` (level, and the day), `aguas` (games won), `aguas:served` (customers), `aguas:caja` (pesos in the piggy bank), `aguas:sold` (all ever earned),
  `stand:<id>` (pieces), `glass:<id>` and `glass:on` (glasses, and the one in use), `recipe:<id>` (recipes found).

Check: `node tools/play.mjs --port <p> --scenario tools/scenarios/aguas.mjs --out <dir> --stub` (`STAGE=grande`, `LEVEL=9`, `KINDS=1`: every level of both styles).

### Las doce uvas

The party of the last night of the year, on the beach of Isla Shimu from Dec 31 to Jan 6 (spot `sh_uvas`, service `uvas`; out of those days neither the table nor its button exist). Rules: `src/core/grapes.ts` and
`CONFIG.grapes`; every word that is said: `src/data/grapes.ts`; the drawings of the rockets: `src/data/fireShapes.ts`; the screen: `src/ui/screens/Grapes.tsx` and `src/ui/screens/grapes/`; the table, the moon and the sky:
`src/engine/world/uvas.ts`; the sounds: `src/audio/sfxUvas.ts` (`audio.uvas`), the tracks `uvas` and `uvasFiesta`.
- **Twelve grapes, twelve months.** Miss Robin says a month in Spanish and the player touches its grape, which says it in English. A bell, a lamp around the paper moon, everybody eats one. The first time in the year they come from
  enero to diciembre; afterwards in any order and half of them with a clue ("El mes más cortito del año."). The older player always gets clues, half of them in English.
- **Nothing can be lost.** Another month's grape giggles and says which one it is; mistakes are not counted. After two, or 7 s without a touch, the right one glows. A finger faster than the bell counts as soon as the next month is asked for.
- **With the twelfth it is paid at once** (`eatGrapes`), then the moon wakes up and rises, the year is written in the sky and the fireworks begin. Who has seen it before may skip it ("Seguir").
- **Pay**, once a day: 40 pearls, 25 XP, the Sombrero de Medianoche and a sticker the first day; 10 pearls on the others; on the third day of eating them, the Reloj de la Luna. The grapes can be eaten again as often as one likes, without pay.
- **Three wishes** of twelve cards, for the year that begins (`makeWishes`). Each goes up as a rocket and opens in its own drawing. They can be left for later and changed ("Mis deseos") while the party lasts; from Feb 1 Mimi brings them back in a letter with 10 pearls, once.
- **The sky is the player's** at the end, and from the card at any time once the grapes were eaten: every finger on it sends a rocket; ten buttons choose its drawing (and say it in English).
- **Parents** see "Sus deseos para 2027" on each player's card in Zona de papás → Jugadores for as long as that year lasts; "Hacer tarea" opens the task editor filled in for that player, and nothing is made until it is saved.
- **Saved** in `world.flags`: `uvasYear`, `uvasDays`, `uvas@day`, `uvasWishes`, `uvasInvited`, `uvasReminded`.

Check: `node tools/play.mjs --port <p> --scenario tools/scenarios/uvas.mjs --out <dir> --stub` (`ONLY=night,again,older,clock,leave,season,parent,longest`).

### La Rosca de Reyes

Nana Coco's long table on the meadow across from the shops of Isla Shimu, from Jan 5 to Jan 10 (spot `sh_reyes`, service `reyes`, prop `reyes_table`). In the days of the fiesta before that, the little table `rosca_small` (spot `rosca`) stands by the plaza and only says
when the Rosca comes. Rules: `src/core/rosca.ts` and `CONFIG.rosca`; toppings, dolls and words: `src/data/rosca.ts`; the screen: `src/ui/screens/Reyes.tsx`; the table: `src/engine/world/reyes.ts`; the sounds: `src/audio/sfxReyes.ts`, the track `reyes`.
- **Adorn it**: 16 places, 8 toppings. A piece of 2 to 5 toppings that repeats all the way round is a pattern and is cheered (`patternOf`; 16 places are not whole threes or fives, so those may have one seam, where they began). «Sorpréndeme» fills
  what is empty: it goes on with the pattern that can be seen, or makes one that agrees with what is there, and never changes what the player put (`surprise`).
- **Equal parts**: the very first round is cut 2 → 4 → 8 on 16 marks; later the days take turns between that and 3 → 6 on 12. A wrong mark closes again and says why; after 2, or 9 s without a touch, the right ones glow.
- **Three little dolls** in three different seats. The last bite always finds one: it is the player's when they have one; if not, somebody bites before them and there is still one in the bread as they bite (`roscaRound`).
- **Luck** (`lucky`): the first round ever finds one; later half of the days, and always after two paid days without one. It depends on the player and the day alone: leaving and coming back changes nothing. The dolls come home in order (Sol, Luna,
  Estrella). With the three at home one still turns up, for the joy of it.
- **Pay**, once a day: 40 pearls, 25 XP, a sticker, 2 slices to share and the Corona de Reyes (once ever) on the first day of each year; 10 pearls on the others; and the doll. It can be played again as often as one likes, without pay.
- **The table remembers**: until the season ends the bread stands there the way this player adorned it last, already cut on the days it was shared.
- **Letters**, once a year each, signed Nana Coco: the invitation (from Jan 5, to who has not come yet) and, from Feb 2 to Feb 15, 4 tamales to give to friends, to who shared a rosca that January.
- **Saved** in `profile.stats`: `roscaYear`, `roscaDays`, `roscaDry`, `roscaTops` (one digit in base 9 for each place), `roscaInvited`, `roscaTamales`; and the daily counter `rosca`. The flag `roscaDone` is from the Rosca of before (that player got the crown there).

Try it: `await __shimu.dev.rosca()` (with `?debug=1`): Jan 6 at 17:00, at the table, with the game open.

### La abejita que deletrea

Abecé, a small round bee, spells English words with Miss Robin (Isla Shimu, spot `sh_bee`, service `bee`). Rules: `src/core/bee.ts` and `CONFIG.bee`; the words, the names of the letters
and what Miss Robin says: `src/data/beeWords.ts`; the sounds: `src/audio/sfxBee.ts` (`audio.bee`), the tracks `abeja` and `abejaConcurso`.
- **A round** is five words of a jar, the shortest first. The word is said with its thing in 3D in front; the player touches the flower of each letter and Abecé carries it to the next cell of the honeycomb.
  A flower stays after it is used: "apple" touches the P twice. Words of the rounds before wait until the others have come out.
- **The flowers**: every different letter of the word and at least two wrong ones, never over ten: 6 by level 1, 7 in 2 to 5, 8 in 6 to 8, 9 in 9 and 10 (a long word gets more). The wrong ones are first the letters that the jar mixes up, then those that look or sound like one of the word's.
- **A wrong flower** costs no more than stars. There is no clock, nothing can be lost, and a round left half-way pays and costs nothing.
- **Help**: 9 s without a touch and the word is said again; 17 s, or two wrong flowers for the same letter, and the right flower glows and says its letter. The speaker, the thing and Miss Robin say the word whenever they are touched.
  On a keyboard its letters are flowers too.
- **At the end** the card shows the jar, its stars, what was won, what opened, and the words of the round with their Spanish, to hear them again; then the next jar or "Otra vez", "Ver frascos" and "Salir". The jar is theirs from its last letter,
  even if they leave before the card. A level-up card waits until they are back on the island.
- **Stars** by wrong flowers in the whole round: three with up to 2, two with up to 6, one for filling the jar at all. They never go down.

| Jar | Name | What it practises |
|---|---|---|
| 1 | Tres letras | cat, dog, bus: the letters are printed faintly in the cells |
| 2 | D y T | duck, table |
| 3 | N y NK | spoon, drink; the silent K of knife |
| 4 | S y F | soup, frog |
| 5 | B y V | bird, van |
| 6 | SH y CH | fish, chair |
| 7 | Vocales juntas | tree, moon, goat, cloud |
| 8 | Letras gemelas | apple, ball, rabbit |
| 9 | Animales y comida | a little of everything |
| 10 | Palabras largas | rainbow, butterfly |

- **Gran Concurso**: opens for good when the ten jars are full, and is played whenever one likes (it belongs to no day or week). Eight words, each from another jar and one always from the tenth, nine flowers or more, and the picture
  waits until the word is done. Its own stars: three with up to 3 wrong flowers, two with up to 9.
- **Prizes** are those of the small games (`winGame`, id `bee`): 5 pearls and 5 XP for the first round of the day, a jar or the contest, and boxes at jars 3, 6 and 10. Besides, the first time they are full (`CONFIG.bee.prizes`), the 4th jar brings the
  **Palito de Miel** (`o_wand_honey`), the 8th the **Mochila de Miel** (`o_pack_honeypot`) and the 10th the **Corona de Panal** (`o_crown_comb`). They are never sold nor in a box, and filling a jar again never pays them twice.
- **Voices**: the words, the names of the letters and Abecé's two lines are the narrator's in English; "Listen!", "Spell it!" and "Well done!" are Miss Robin's.
- **Aventura**: Deletrea con Abecé (`q_visit_bee`), a visit to `sh_bee` with Miss Robin: counted when the child opens the game.
- **Saved** in `profile.stats` and the per-day markers: `game:bee` (jars full, and the day), `bee` (rounds won, the contest's too), `bee:star:<level>` and `bee:contest` (best stars).

### Pláticas en inglés

A friend says something in English and the player answers: with words, with a thing, with a movement or by building the sentence. Rules: `src/core/chats.ts`, `CONFIG.chats`; the chats: `src/data/chats/` (how to write one: docs/CHATS.md);
the screens: `src/ui/screens/Chat.tsx` and `Passport.tsx`.
- **39 chats**, three for each of the 13 friends (1 "Para empezar", 2 "Libro 1", 3 "Libro 2"), five turns each. A chat opens once every lesson in its `needs` was begun (its cards were seen); `grande` has them all from the start.
- **The "Hi!" sign**: two friends a day at most, on islands the player can go to: the first open chats without a stamp, and when all have one, two old ones, others each day. Once chosen they stay all day; while there are fewer than two, a chat that opens
  joins them at once. Any other sign goes first over the same friend, and the "Hi!" goes when that chat was had.
- **Any open chat, any time**: talking to that friend ("En inglés") or from the passport.
- **Nothing can be lost.** A wrong answer gets a kind, funny line and the same question again without it; after two the good one glows. No clock. Leaving half-way costs and pays nothing.
- **It pays** 12 pearls, 10 XP and 3 friendship points the first time it is had to its end, and leaves its stamp, in gold ink with one miss at most (a later time can turn it gold; it never goes back). One of today's two, had again: 3 pearls and 3 XP,
  once that day. Any other time it pays nothing.
- **Pasaporte de inglés**: so many stamps bring a thing (`ChatCatalog.prizes`, src/data/chats/index.ts), once each, never sold. One that was missed because it was added later comes with the next chat.
- **Parents** see "Pláticas en inglés: 5 de 39 sellos." in Zona de papás → Estudio, from the first stamp.
- **Saved** in `profile.stats`: `chat:<id>` (times), `chat:gold:<id>`, `chat:day:<id>` (the last day it was had), `chat:pick:<id>` (the last day its place among the two was kept), `chat:prize:<item>`. Days are numbers, since 1970.

### Modo foto

A picture anywhere: the player, up to three friends or siblings, the pet and Lumi, a pose, a face, a light; then a frame, stickers and words; then it is kept in the Álbum. Rules: `src/core/photo.ts`, `CONFIG.photo`;
frames, poses, words: `src/data/photo.ts`; the screen: `src/ui/screens/Photo.tsx`; the Álbum's page: `src/ui/screens/album/PhotosTab.tsx`; where the pictures are: docs/ARCHITECTURE.md "Photos".
- **It costs nothing and has no limit a day.** What counts is the photo that is kept. It pays no pearls, so that nobody takes forty to earn them.
- **Friends.** Each friend in a kept photo comes 1 point closer, once a day, if they have met. Company is at most three; the pet and Lumi do not count.
- **Frames.** Four from the start; one with each other island; "El Faro" when the light of the story is back (chapter 8); "Navidad" while the holidays last; six for pearls (60 to 250), once and for good.
- **Aventuras** (goal `photo`): any photo, with a friend, a group of three, with the pet, with a sibling, at night (the light of the picture, not the clock's), and a postcard from each island. At most one a day, and only one that can be
  done today: no pet, no pet photo. The card's button opens the camera.
- **Calcomanía Cámara** with 20 kept photos.
- **Fotos, in the Álbum**: a scrapbook, 40 for each player on each device. When it is full nothing is thrown away by itself: the player chooses what to delete.
- **The pictures stay on the device where they were taken**: not in the save, the backup or the family cloud, and the page says so. A child cannot send or take one out; a parent can, behind the PIN (`shimu-foto-<day>.jpg`, no name in it).
  Deleting a player deletes their photos on that device.
- **Saved** in `stats`: `photo:taken`, `photo:frame:<id>`, `photo:with:<friend>` (the day, as a number).

Check: `node tools/play.mjs --port <p> --stub --keep-save --scenario tools/scenarios/fotos-album.mjs --out <dir>` (`ONLY=page`, `size` or, in 3D, `camera`; `PHOTOS=<folder of png>` for real pictures).

## 8. Brothers and sisters

Up to four profiles, separate economies. Text never assumes how many siblings there are or their
gender: always the sibling's name.

- **Casitas.** Isla Shimu has four house lots. Each profile owns the lot of its position in the
  player list (the first player the first lot, and so on), so a casita is the same house no matter
  who is playing: mine says "Mi casita", the others "Casita de <name>", empty lots show nothing.
  Roof colour = the owner's accent colour.
- **Strolling.** The other players' animals stroll on your island wearing their current outfit.
  Tapping one: "Saludar" (Cariñito) and "Visitar su casita".
- **Visitar.** Walking into a sibling's casita shows their room exactly as they left it, with
  their animal inside (it waves; yours stands by the door), and a small "Su avance" card: level,
  stars, racha, friends' hearts, Álbum finds, collections, islands, and whether today is already
  ¡Día completo!. Nothing can be moved or taken. Not live: it is the sibling's last saved state.
  The first visit of the day to each sibling pays the visitor 2 XP and leaves the owner a short
  note in their Buzón ("Luna visitó tu casita"), at most one per visitor per day. No rankings and
  no side-by-side comparisons anywhere: you look at their world, not at a scoreboard.
- **Cariñito.** Once a day you can send each sibling a Cariñito: a system-made letter with a few
  pearls for them (nothing leaves the sender's wallet). One per sender and receiver pair per day.
- **Regalo.** A present bought with one's own pearls, wrapped and sent: see "Regalos" below.
- Shared team milestones at the lighthouse count everyone's stars.

**Play style** (`Profile.stage`, asked in the creator as an age, only the band is stored; a parent
can change it in Zona de papás):
- `peque` (about 5–9): the default. New-reader text, read-aloud on.
- `grande` (10+): more of a to-do list. Read-aloud is off unless they turn it on. They can add
  their own goals, **Mis metas**, from Mi día: a title, an effort (1–3) and "solo hoy" or "todos
  los días". A goal is a normal life quest for that player only; by default it waits for a parent's
  OK before paying (family option), and at most 6 are active and 3 are added per day. Parents see
  and can edit or remove them in Tareas. Starter routine "Hermana o hermano mayor" in
  `src/data/routines.ts`.

### Regalos

A reason to save pearls and the best use of a sibling's wishes, all year round (birthdays). Rules: `src/core/gifts.ts` and `CONFIG.gifts`; words, papers,
ribbons and bows: `src/data/gifts.ts` (`data.gifts`); selectors `gifts`, `doorGifts`, `present`.

- **Give.** What: clothes and furniture the shops sell for pearls (what can be wished for; never a ride). First the sibling's wishes, always possible, then what the giver's
  Boutique, Muebles and garden shelves have today. The giver pays the shop's price and needs the thing's level; the receiver's level does not matter (a present may be a treat).
  Clothes the sibling already has, or that already wait at their door, cannot be sent (as far as this device knows); furniture can repeat. At most 3 presents a day for
  each giver and 5 unopened at one door. The first one of the day gives the giver 10 XP. The same present again within 3 seconds is a double touch: nothing is paid.
- **Wrap.** Eight papers, six ribbons, three bows and a card with one of eight phrases. No free text.
- **Wait.** It is a letter in the Buzón ("¡Un regalo de Sol!") and stands wrapped at the door of the sibling's casita on every device until it is opened. It never expires, cannot
  be thrown away unopened, and stays if the giver leaves the family. If the one who gets it is deleted before opening it, the pearls go back to the giver with a letter.
- **Open.** The thing is theirs. A piece they already had by then becomes its price in pearls (the same for any letter with a gift). If it was one of their wishes, the wish came true.
- **Thanks.** Once for each opened present: a letter back with one of four phrases.
- **The table, giving** (screen `gift`; one panel of paper under the 3D, or at its right when the screen is wide). *¿Para quién es?* only with two or more siblings and no door that says
  who; a full door shows and cannot be chosen. *¿Qué le regalas?*: "Lo que quiere", then "Hoy en las tiendas"; what cannot be given stays and says why ("Te faltan 20", "Ya lo tiene",
  "Ya va en camino", "Nivel 8"). Touching a thing puts it over the open box with its English word. *¡A envolver!* starts with a wrapping chosen for them; paper, ribbon, bow and card wrap it
  again at each touch and say their English (the card, its phrase), the die picks others. "Atrás" keeps everything. Pearls are spent only at "Enviar por 90 perlas", once, and that button is
  deaf for its first 0.7 s. Then the controls go, Mimi takes it, and "¡Listo!" offers another one while today's are not all sent.
- **The table, opening** (screen `present`): three touches, on the present or on the button (¡Desatar!, ¡Abrir el papel!, ¡Destapar!); one eager touch is remembered, not more. It counts as
  opened at the third; leaving before leaves it wrapped. Then "¡Ponérmelo!", or "Ponerlo en mi casita" / "en mi jardín" (no room: it waits in the Mochila and that is said), its pearls if they
  had it, "Dar las gracias" (never needed) and "Abrir otro (2)".
- **The ways in.** The visit card, the sibling's room and the Buzón ("Regalo" beside the Cariñito); under a thing of the Boutique or of Muebles, "Regalárselo a Sol" ("Regalar" with several) when
  it can be given now; the presents at one's own door open the oldest, a parent's before the siblings'. In the Buzón a wrapped present shows as it is wrapped, never what is inside. Nothing of this shows for somebody who plays alone.
- **No pressure.** Nobody is told they got none, nothing counts who gives more, no streak, no last day.

Saved: a present is a letter with `wrap` (`{paper, ribbon, bow, card}`, optional; older versions show a normal letter with a gift); the day's count is the daily counter
`gift`; `stats['gift:sent']`, `stats['gift:opened']`; `stats['gift:thx:<letterId>']` = thanked, gone with the letter. Paper, ribbon and bow ids are forever; one a device does not know shows as the first.

#### Regalo sorpresa

A parent leaves a wrapped present at a child's door, free, from "Papás", Santa, los Reyes Magos, the grandparents or a name they write, today or on a later day.
Rules: `src/core/surprise.ts`, `src/core/arrive.ts`, `CONFIG.gifts.surprise`; givers and their two papers (never offered to the children): `src/data/gifts.ts`.

- **What.** Anything the shops sell for pearls, rides too; the child's wishes first. Never something they have or that is on its way. "Todos" = one for each, or none.
- **The secret.** Until its day (`Letter.day`) nothing in the game tells it: no letter, count, box, notice, nor a word to a sibling who chooses the same. It arrives when the
  family's day starts, also with no internet if the device heard of it before; heard late, it arrives at once. An older version leaves it waiting in the cloud.
- **Arriving.** "¡Santa dejó un regalo en tu puerta!" on the island. It opens like any other; a ride offers "¡Subirme!". The thanks are for the parent to read; no letter is sent.
- **The form** (Zona de papás → Cartas y estrellas): only the thing has to be chosen; the giver brings paper, ribbon, card and usual day unless the parent changed them.
  Under it, "Regalos que dejaste": when it comes, at the door, or opened with its thanks. It cannot be taken back, and the form says so.

## 8b. Mi casita (the inside)

A cozy cut-away room seen from a corner: a square of 8×8 cells (0.5 units each) that grows to
10×10, 12×12, 14×14 and 16×16 with **Ampliar mi casita** at Castor's (400 pearls from level 4;
1200 from level 9; 2000 from level 12; 4000 from level 17). The house on the island grows with
it, one stage per size: **Casita**, **Casita amplia** (a porch), **Casa** (a second floor),
**Casa grande** (a round tower) and **Mansión** (two towers, a balcony, a gold star). It grows
upward on the same lot: the door, the door spot and the paths never move. Siblings see each
other's house at its stage. "Mi casita" stays the name of the place in every menu. Two walls show (a window on one, the door on the other); the light follows the time of
day and lamps glow at night. The owner's animal lives there: it wanders, sits and naps.

- **Muebles** are items (`kind: 'furniture'`, `ItemDef.furniture`): floor pieces block their cells,
  rugs lie under everything, wall pieces hang on the two walls, small things stand on the floor or
  on top of tables and dressers. A piece can be owned several times. **Papel tapiz** and **Piso**
  are items too (`kind: 'wall'` / `'floor'`), owned once and swapped freely.
- **Decorar**: tap a piece in the tray to put it in the room, drag pieces with a finger, a button
  turns the selected piece, **Guardar** puts it back in the Mochila. Every move is saved at once;
  nothing is ever lost. Tapping a piece outside Decorar shows its English word.
- Every new player starts with a bed, a round rug, a little table, a floor lamp and a plant,
  already placed.
- Where furniture comes from: Tito's Tiendita sells 6 pieces a day (**Muebles** tab, same rotation
  for everyone, filtered by level) and, while a season is on, every in-season seasonal piece the
  level allows (up to `room.shopSeasonMax` = 8) on top of those 6 ("De temporada" above "Muebles
  de hoy"), so no fiesta piece can be missed; a card opens a sheet with the piece's size ("Ocupa
  2×1"), where it goes and the buy button; what is bought goes to the Mochila and is put in the
  room with Decorar. **Taller de Castor** has two tabs: "Estilos" (4 wallpapers/floors a
  day, and the garden's below; after buying, "Ponerlo ahora" puts it up at once) and "Ampliar" (the two floors drawn to
  scale, what is needed — level and pearls — each with a tick or "Te faltan…", a confirm, then
  "Ir a mi casita"); it opens on "Ampliar" when the upgrade can be done now. From Decorar the
  shops are one tap away: the end of each furniture shelf reads "Ver Muebles" (Tito's tab), the
  Estilo shelf "Ir al Taller", and the card with the casita's size opens "Ampliar" while the
  casita can still grow. Gift boxes can hold
  furniture (a piece not owned yet); furniture sets are **Colecciones** with a bonus; fiesta
  pieces are sold only in season; the ten **Tesoros del Capitán** only come out of the chests of Mapas del tesoro.
- Two showpieces move: the **Acuario de Arrecife** (fish swim, bubbles rise, its own cool glow at
  night) and the **Carrusel de Feria** (the ponies turn and bob, its bulbs light at night).
- Two themed rooms (`src/data/items/rooms.ts`), a set of 6 each: **Cuarto de Castillo** (bed with
  towers, throne, magic mirror with a sky inside, star candelabra, island shield, sleeping dragon)
  and **Cuarto de Dinosaurios** (egg bed, volcano lamp, footprint chair, fossil, giant plant with
  somebody in the pot, old trunk table). Castor sells what goes with them: Muro de Castillo, Alfombra
  Real, Selva Prehistórica and Piso de Huellas, most of them in a second mood too.

## 8c. Mi jardín (the outside)

Behind the casita, one step through its door: a small floating island of grass with the player's own
house standing on it at its real stage and roof colour. It is the same kind of place as the room and
follows the same rules (cells, drag, Girar, A la Mochila, every move saved at once); this section
says only what differs.

- **In and out**: the round "Jardín" / "Casita" button at the top right, or a tap on the 3D door
  (inside) or on the house (outside). Clouds cover the change. "Jardín" carries "Nuevo" until the
  first visit and a count while there are new outdoor things to place.
- **It grows with the house, for free**: 10, 12, 14, 16 and 18 cells per side, one size per stage of
  **Ampliar mi casita**. The door and the path that leads to it never move, so nothing the player
  placed is ever displaced. Up to `garden.maxPlaced` = 70 pieces, counted apart from the room's.
- **What stands there**: 46 outdoor pieces (trees, flower beds, a pond, fountains, paths, a swing, a
  slide, a trampoline, a treehouse, a kiosk…) and any floor piece, rug or small thing from the house;
  never something that hangs on a wall. Outdoor pieces (`furniture.outdoor`) never go in the house. A
  copy stands in one place at a time: the tray says "En tu jardín" / "En tu casita", and a tap on a
  piece whose copies are all in the other place says so kindly.
- **Estilo**: a **Cerca** (`kind: 'wall'` + `outdoor`; plain = the white picket fence, 7 more) and a
  **Suelo** (`kind: 'floor'` + `outdoor`; plain = grass, 9 more). "Pasto de Luna" lights its stars at
  night, "Cerca con Lucecitas" its bulbs.
- **It is for playing**: a tap on the grass (or the floor of the house) walks the character there; a
  tap on a bench, a chair, the swing or the trampoline sends it up, and a second tap brings it down.
  On a visit the one who came is the one who moves. The owner's pet comes along and has its own
  little house. Butterflies by day, fireflies at night.
- **Welcome garden**: seven starter pieces already placed (three stepping stones, a tree, a bench, a
  lamp and a flower bed). Players from before the garden get it once, with a letter from Castor.
- **Where the pieces come from**: Tito's "Para tu jardín" (4 a day, on top of the furniture, new
  shop tiers first), Castor's "Para tu jardín" (2 fences or grounds a day), and gift boxes.
- **Visits**: the same button takes a visitor to the sibling's garden; nothing can be moved there.

## 9. Parent area (Zona de papás, 4-digit PIN)

- Tasks: create/edit/delete (title, icon, category, effort 1–3, who, schedule, needs approval,
  time of day), add a starter routine in one tap, pause a task.
- Approvals: list of pending quests across profiles, approve / "aún no", approve all.
- Premios: real-life coupons kids buy with pearls; the parent marks them delivered.
- Letters to a child (optional gift), bonus stars with a note (capped per day).
- Regalo sorpresa (§8): first on the letters page from December 1 to January 6; a card on Inicio from December 10 to January 5.
- Estudio: per player, lessons per day (0 = no study quests), questions per lesson, "Refuerzo" (one or two more a day of a subject), a switch per
  subject (at least one stays on while there are lessons), and "Cómo va": per subject what was
  practised, how it is going in words, what comes next, and a few questions to look at together.
- Options: approval default, passes per day, day start hour, quiet hours, sound.
- Profiles: rename, new look, play style (peque / grande), delete (with confirmation). Backup:
  export/import a text code. "Fotos (12)" on a player's card: their photos on this device, and the only way to take one out of the game.
- Remote channel: the app reads `remote/tasks.json` from the site at launch, so tasks and
  letters can also be published as a file. Idempotent by id.
- Forgot the PIN: solve a two-digit × two-digit multiplication to reset it.

## 10. Numbers

**Life quest reward by effort**

| effort | pearls | stars | xp |
| --- | --- | --- | --- |
| 1 quick | 8 | 1 | 10 |
| 2 normal | 14 | 2 | 18 |
| 3 big | 22 | 3 | 30 |

**Other quest rewards**
- Island quest: 10 pearls, 12 XP (+3 friendship with its NPC, if any). Per day: 2 (3 from
  level 5).
- Study quest: 16 pearls, 2 stars, 22 XP; +4 pearls per session star above 1; exam mode
  +1 star. Star-paying study quests per day: `maxStudyQuestsPerDay` (default 3). Extra practice:
  6 pearls + 8 XP, at most 5 paid per day.
- Día completo: 1 Cajita + 10 pearls + 1 star + 20 XP.
- Regalo del día, cycle by number of claims: 8, 10, 12 pearls, Cajita, 12, 15 pearls, Caja.
- Cariñito: receiver 5 pearls + 2 XP by letter; sender 2 XP. Once per day per sender and
  receiver pair (with three siblings each can send two and receive two a day).
- Regalos: the shop's price; 3 a day for each giver, 5 waiting at a door; 10 XP with the first of the day.
- Regalo sorpresa: free; at most 60 days ahead, 6 unopened for each child (they do not count for the siblings' 5), card of 120 letters, name of 24.
- Visiting a sibling's casita: 2 XP for the first visit of the day to each sibling.
- Mis metas (grande players): at most 6 active, at most 3 added per day; rewards by effort like
  any life quest.
- Parent bonus stars: 1–5 per grant, at most 10 per profile per day; each star also pays 5 XP.
- Parent letter gift: up to 100 pearls and/or one Cajita.
- Passes ("Hoy no"): `dailyPasses` default 1 (parent can set 0–3).
- Pending approvals auto-approve after 3 days (`approvalAutoDays`); own goals (Mis metas) never do.

**Levels**: XP needed from level L to L+1 = 50 + 25·(L−1). Max level 30.
Level-up reward: Cajita + 15 pearls; levels 5, 10, 15, 20, 25, 30: Cajota + 40 pearls instead.
**Level gifts** (`levels.gifts` = 15, 20, 25, 30; the pieces are the catalog's `levelGifts`):
Alas, Varita, Jorongo and Corona **de Aurora**, one per gift level, shown on the level-up card.
They come only from levelling up (source `level`: never sold, never in a box) and complete the
collection "Luces de Aurora" (bonus: a Cajota). A player whose level was reached before a gift
existed (an update, a save from another device) receives the missing pieces on coming in, once,
with a letter from Lumi. The menu shows the next gift ("Regalo del nivel 20 · Te faltan 5
niveles"). The level-up card only promises what is true: "cosas nuevas en las tiendas" on the
levels where a shop tier opens.
Shop tiers (`minLevel`): 1, 3, 6, 9, 12, 15, 20. Tiers 15 ("Arrecife": diver clothes, the
aquarium, sea-foam furniture, an aurora wallpaper) and 20 ("Feria": carousel clothes and
furniture) are only ever bought (source `shop`), never found in a gift box, so they stay a reason
to save pearls late in the vacation.

**Islands** (profile lifetime stars): shimu 0 · coral 12 · bosque 40 · cumbre 130 ·
numeros 200.

**Team milestones** (sum of all profiles' lifetime stars; each profile claims its own copy):
20 → Caja · 50 → team outfit piece 1 · 100 → Cajota · 170 → team piece 2 · 260 → team piece 3 +
Caja · 370 → team piece 4 · 500 → Cajota + sticker "Faro encendido" · 700 → team piece 5 ·
950 → Cajota · 1250 → team piece 6 + Caja · 1600 → team piece 7 (Legendario crown) + Cajota +
sticker "Faro dorado". Lighthouse glow = √(team stars / 1600), clamped at 1.

**Streak**: starts with 1 Comodín; +1 every 7 days, at most 2 held. Milestones: 3 days →
Cajita · 7 → Caja · 14 → Caja + sticker · 21 → Cajota · 30 → Cajota · then every 10 days → Caja.

**Boxes**

| tier | pieces | pearls | rarity odds per piece (Común / Especial / Raro / Legendario) |
| --- | --- | --- | --- |
| Cajita | 1 | 6–12 | 72 / 24 / 4 / 0 |
| Caja | 2 | 15–25 | 50 / 36 / 12 / 2 |
| Cajota | 3 | 35–50 | first piece 0 / 0 / 85 / 15; others 35 / 43 / 18 / 4 |

Everything owned → pearls instead: 10 / 20 / 40 / 80 by rarity. `pityBoxes` = 8.

**Prices** (pearls): outfit Común 30–60, Especial 80–140, Raro 180–260; Legendario is never
sold. Seeds 10–20. Treats 12–30. Finds sell for 3 / 6 / 12 / 25 by rarity; **Tito's basket**
buys at most 120 pearls of finds a day (whole pieces; it empties with the new day), so real tasks
stay the main source of pearls. Outfits cannot be sold. Boutique shows 10 pieces a day (and the wished one).
Painting: 15 pearls per part (`CONFIG.dye`). Wishes: 3 (`CONFIG.wishes`).
Furniture Común 20–70, Especial 80–160, Raro 180–320 (Legendario only from boxes or sets);
wallpapers and floors 60–180; furniture cannot be sold. Tito shows 6 furniture pieces a day
(while a season is on, every in-season seasonal piece the level allows is also on sale, up to 8: `shopSeasonMax`), Castor 4 wallpapers/floors a day.

**Mi casita**: room 8×8 cells; "Ampliar mi casita" → 10×10 for 400 pearls from level 4, →
12×12 for 1200 pearls from level 9, → 14×14 for 2000 pearls from level 12, → 16×16 for 4000
pearls from level 17 (about day 8–10 and day 16–20 of playing every day; the mansion is the long
goal of a holiday). At most 70 pieces standing in a room.

**Friendship**: first talk of the day +4 while that friend is below 3 hearts, +2 from 3 hearts on
(and 4 XP); a friend never repeats a line until every line was heard (fiesta season: fiesta lines
join the daily ones, an unheard fiesta line weighs 2 against 1); gift +3, loved gift +6 (one gift per NPC
per day); island quest with the NPC +3. Heart levels at 4, 12, 26, 46, 72 points. Level rewards:
1 → 20 pearls + a letter · 2 → Cajita · 3 → friend piece 1 · 4 → Caja · 5 → friend piece 2 +
sticker.

**World**: first time a find type is collected +5 XP. Tree shake: 80% 1–2 fruit, 15% 3 pearls,
5% a treasure find. Watering +3 XP; flowers ripen after 2 watered days, fruit/vegetables after 3;
harvest gives 2–3 produce. Six plots.

**Pesca**: 3 catches a day at each fishing spot (`perSpot`); +2 XP per catch (`catchXp`, plus
the +5 XP of a first find); 5 different fish → Cajita · 10 → Cajita · 15 → Cajota
(`milestoneBoxes`). Pool weights add up to 100 per place: common 24–30, uncommon 14–16, rare 7–8,
legendary 2, the boot 3–4, the treasure 2–3. Catches sell like any find (3 / 6 / 12 / 25). The
screen's timing (`feel`): the bite comes 1.8–4.2 s after the cast, after 0–2 nibbles; the time to
press ¡Jala! is 2.4 / 2.1 / 1.8 / 1.6 s by rarity and grows ×1.35 after each miss (up to ×2.2);
3 / 4 / 6 / 8 pulls bring it in.

**Juegos de pensar** (`CONFIG.games`): 10 levels per game (`maxLevel`); the first win of each game
on a game day +5 pearls, +5 XP (`daily`); first clear of level 3 → Cajita · 6 → Cajita · 10 → Caja
(`levelBoxes`). Parejas pairs by level 3 / 4 / 5 / 6 / 6 / 8 / 8 / 10 / 10 / 12, picture-and-word
on levels 5, 7, 9 and 10, words of at most 10 letters (`wordMax`). Luces de Lumi: 4 lanterns on
levels 1–3, 5 on 4–6, 6 on 7–10; sequence length 3 / 4 / 5 / 5 / 6 / 7 / 7 / 8 / 9 / 10; 720 ms per
light at level 1 down to 540 at level 10; a round grows from length − 2 (`grow`) and forgives 2
mistakes (`lives`). ¿Qué sigue?: 6 puzzles a round, 5 right to win (`pass`), 3 choices on levels
1–3 and 4 from level 4; numbers stay at most three digits.

**Escondidas** (`CONFIG.hide`; levels and prizes are those of `CONFIG.games`: +5 pearls, +5 XP the first
win of the day, boxes at 3 / 6 / 10): friends by level 3 / 3 / 4 / 4 / 5 / 5 / 6 / 6 / 7 / 7 (`friends`);
how far they hide by level, 1 near la base to 3 across the island (`near`: only 1 on levels 1–2, 1 and 2
on 3–6, 2 and 3 on 7–10); found from 2 units (`reach`); a giggle every 4–7 s each (`wiggleS`); the
sparkle lasts 3 s (`sparkMs`); 1.25 s per number (`countMs`), 2.6 s for "Ready or not" (`callMs`).

**Mapas del tesoro** (`CONFIG.maps`; levels and prizes are those of `CONFIG.games`, as Escondidas): a step is
1 unit (`step`); a hole finds the chest within 1.4 units of the X (`reach`), 2.2 for "between" (`between`);
Hot within 2.6, Warm within 7 (`hot`, `warm`); 3 taps a hole (`taps`); help after 3 and 5 wrong holes
(`simpler`, `stars`); the flag starts the count from 0.75 and the X glints from 5 (`flag`, `glint`); the
map has 6 × 6 squares of 10 units (`grid`); how far each level sends the player is `away`.

**Carrera de Planetitas** (`CONFIG.race`): 3 laps (`laps`), 7 questions (`questions`: 3 sums, 2 of English, 2 of study,
`mix`; sums fill what the others cannot); 2 stars from 5 right and 3 with 7 (`starsAt`); planets open with 0 / 1 / 3 / 6 / 9
stars in all (`planets`). The first race of a day pays 8 pearls and 8 XP (`daily`) and 1 pearl for each right answer
(`perRight`); later ones only the right answers, up to 15 pearls a day (`extraMax`); the first 1st place of a day adds 2
(`winBonus`); the first three stars of each planet a Cajita (`fullBox`). Carts: 0 / 120 / 180 / 260 / 380 / 520 pearls (`carts`).
The answer stays 1.2 s (`answerMs`), 2.3 s when it was missed (`missMs`). A study question has at most 10 words with its three
answers, 13 for the older style (`wordsMax`).

**Mi mascota** (`CONFIG.pet`): 3 quests to hatch (`hatchQuests`); needs start at 70 (`bornNeeds`)
and empty in 40 / 72 / 48 hours (`hours.food` / `clean` / `fun`); moods at 60 and 30 (`happyAt`,
`askBelow`); Croquetas +25, food +40, a favourite +55 (`feed`), no meal at 95 or more (`fullAt`);
bath to 100, not at 90 or more (`cleanAt`); game +45, not at 95 or more (`playedAt`); caress +3
(`pat`). Cariño per day: 2 meals x 4 (favourite 6), 1 bath x 6, 1 game x 6, 4 caresses x 1
(`bond`); levels at 0, 20, 50, 90, 140, 200, 270, 350, 440, 540 (`levels`); gift from level 3,
4-8 Perlas or a common find (`gift`); tricks at levels 2 and 5 (`tricks`); name of at most 12
characters, as a player's.

**Biblioteca** (`CONFIG.library`): a story pays once by level 12 / 16 / 24 pearls, 1 / 1 / 2 stars, 14 / 20 / 30
XP, plus 4 pearls when every answer was right the first time; again 5 pearls and 4 XP, once a day per
story and at most 2 stories a day; a caught book 3 pearls and 8 XP; a finished shelf its prize and a Cajita.
A story in chapters pays 6 pearls and 8 XP for each chapter but the last (`chapter`), then 20 pearls, 3 stars and
24 XP at the end. Marks hold at most page 60 and chapter 20 (`maxPages`, `maxParts`).

**Cine Luciérnaga** (`CONFIG.cinema`): a film pays once 14 pearls, 1 star and 16 XP, plus 4 pearls when every answer
was right the first time; again 4 pearls and 3 XP, once a day per film and at most 2 films a day; all of them, the
shelf's prize and a Cajita.

**El secreto del Faro** (`CONFIG.campaign`): 2 quests of light for a chapter (`light`); a place is reached from 2.6
units (`reach`), standing still counts within 4 (`stillReach`) and empties at 0.6 of the speed it fills (`stillEase`);
a scene starts 0.7 s after the island is calm (`sceneAfterMs`), waits at most 6 s for something to happen in the world
(`cueMaxMs`), and what is said on the way stays 5.2 s (`lineMs`). Chapters pay 30 / 35 / 40 / 40 / 45 / 45 / 50 / 100 / 80 pearls and
20 / 20 / 25 / 25 / 30 / 30 / 35 / 60 / 50 XP with their Farolito (the eighth the Farito con Niebla and a Cajota; the ninth the
Farolito secreto and a medium box).

**Pociones** (`CONFIG.potions`): a potion works 10 minutes (`lastsMs`); at most 5 bottles of each
(`maxEach`); 15 XP the first time a recipe is made (`firstXp`), then 3 XP (`xp`) for up to 3 brews a
day (`xpPerDay`); a whole page gives its prize and a small box (`pageBoxes`).

**Piñata**: 15 pearls + 1 candy per day; fiesta collection pieces on hit days 1, 4, 8 and 12.

**New profile**: 30 pearls, one Cajita ("de bienvenida"), the three starter outfit pieces, and
the five starter furniture pieces already placed in the room.

**Family cloud** (`CONFIG.cloud`, docs/FAMILY_CLOUD.md): messages for a player on another
device wait at most 60 days (`commandDays`) and the outbox holds at most 100 (`outboxMax`, oldest
dropped); each player remembers the last 300 message ids it applied (`receivedMax`), and ids the
server still lists are never forgotten, so a player may remember up to 700 for a while
(`receivedMax` + `serverWaitingMax` 400, the server's own limit); progress set aside by a move is
offered for 60 days (`parkedDays`); parked progress and old outbox entries only age while the
device clock is within a day of the server's (`clockSkewMaxMs`), so changing the date never loses
them; a family document names at most 16 player ids (`docIdsMax`); one approve message holds at
most 50 quests (`approveMax`); a message body is at most 4,000 bytes (`commandBodyMax`). The client: at most 3
rounds in a row (`roundsMax`), 3 tries of the family document after a conflict (`docTries`),
back-off 15 s, 1 min, 5 min (`backoffMs`), a round every 2 min while visible (`intervalMs`) and 3 s
after an important event (`eventDelayMs`), 20 commands per post and 30 ids per confirmation
(`commandsPerPost`, `acksPerPost`), a request gives up after 20 s (`timeoutMs`; 5 s in the last
quick round when the game is hidden, `quickTimeoutMs`), and claiming a player on the server is
tried 3 times when its row changes meanwhile (`claimTries`). A family has at most 4 players (`limits.maxProfiles`), copies
included.

Pacing targets for a typical kid (4 life quests a day of mixed effort, 3 lessons, 2 island
quests, talks to friends, sells finds): about 12 stars, 280 pearls and 195 XP a day → Cayo Coral
on day 2, Bosque Susurro around day 4, Cumbre Estelar around day 11, Laguna Cristal around day 17,
level 9 around day 6 and 15 around day 15, 70–85 box pieces in 21 days (the box pool must hold at
least 90 pieces so it never runs dry in that time). Without lessons: about 9 stars, 265 pearls and
155 XP a day, Bosque around day 5, level 15 around day 21. The team ladder lasts the vacation: a
family of three reaches 500 around day 13 and 1600 around day 41.

## 11. Defaults

- Family options: approvalDefault off, dailyPasses 1, dayStartHour 4, quietHours off
  (21:00–07:00 when enabled), showGradeToChild on, maxStudyQuestsPerDay 3.
- Starter routine "Vacaciones" (parent adds it in one tap, all daily, for everyone): Tender la
  cama (1, mañana) · Lavarme los dientes en la mañana (1, mañana) · Leer 20 minutos (2, tarde) ·
  Recoger mi cuarto (2, tarde) · Ayudar a poner la mesa (1, tarde) · Lavarme los dientes en la
  noche (1, noche). The two tooth tasks carry the moment in the title so a new reader can tell
  them apart in the list.
  More one-tap suggestions by category live in `src/data/routines.ts`.
- Suggested Premios (inactive until the parent turns them on, weekly limit 2): 30 minutos de
  videojuego 200 · Elegir la película 150 · Postre especial 120 · Dormir 30 minutos más tarde
  180 · Salida al parque 250 · Elegir la cena 200.
- Settings: sfx 0.8, music 0.5, voice on, voiceRate 0.95, quality auto.

## 12. Safety and tone

No ads, no purchases, no chat, no links out, no free text shared anywhere, no AI chat for kids.
An older player's own goal titles are free text that stays inside the family (they appear only in
that player's Mi día and in Zona de papás).
No dark patterns: no loss aversion, no timers pressuring play, a clear "ya terminaste por hoy"
state. The island stays playable after the day is complete. Everything stays on the device.
