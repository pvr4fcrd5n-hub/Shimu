# tools/sim: six-week pacing simulation

Plays one family of three (Luna and Sol, the peques; Mar, the grande) through a 42-day vacation
(from Dec 18), 5 seeds per scenario. It measures how fast stars, pearls and XP come in and when
the staged moments happen:
- islands, levels, room sizes, team goals, ¡Día completo!;
- box pieces, shop supply against what is bought, collections, friend hearts;
- first repeat of an Aventura and of a dialogue line;
- lessons per subject and new material ("Aprende") per week;
- the day nothing new is left to want.

It drives the real game: `createGame` (the façade the app uses), the real catalogs, island
layouts and learning engine with the shipped packs in `public/content`. So it measures the rules
as they are in `src/core` and `src/data` right now. Not part of `npm test`.

## Run

```
npm run sim:pacing                                   # about a minute on one core
SHIMU_SIM_OUT=/some/dir npm run sim:pacing           # write somewhere else
```

Output goes to `tools/sim/out/` (not committed):
- `tables.md`: the summary tables. Read this one.
- `data.json`: every run day by day, plus the summaries.
- `catalog.json`: static catalog numbers for hand arithmetic (finds and their sell value, shop
  counts by level, the box pool by rarity, dialogue lines per friend).

The test also checks that every run reconciles (wallet = previous + earned − spent, every day) and
is deterministic by seed.

## Files

- `pacing.ts`: the engine, the player profiles (`PlayerSpec`) and the scenario type.
- `pacing.sim.test.ts`: the scenario list; writes the output.
- `analyze.ts`: medians, weekly tables, milestone days, the markdown.
- `catalog.ts`: the static numbers.

## Scenarios

| id | what it is |
|---|---|
| `real` | **Read first; future balance work starts here.** Base players, but: answers get better with practice (`learnCurve` 0.75), up to 3 shop purchases a day (`buysPerDay`), a Cariñito to every sibling (`carinitoAll`), and Luna explores her newest side island (4 of her 8 finds there; she talks to its friend). |
| `base` | The original policy. Luna typical, Sol eager, Mar grande on a 2-lesson plan. One purchase a day, flat accuracy. |
| `light` | Luna plays 4 days a week, tasks at 0.6, a plan of 1 lesson. |
| `premios` | The Premios are on; each child buys one 200-pearl Premio a week first. |
| `greedy` | Buys every new affordable thing each day. This bounds how fast the shops run dry. |
| `pass` | Luna uses "Hoy no" when one quest is all that stops ¡Día completo!. |
| `mar3` | Mar keeps the default plan (3 lessons a day) and does all three. |
| `collector` | `real`, but Luna collects everything: every find on every island she has, every tree, every day. Tito's daily basket decides how much of it becomes pearls. |
| `collector_nobasket` | Counterfactual: `collector` with the basket switched off for its runs only (the rule before the basket). It sizes the basket; it is not the game. |

Behaviour options of a `PlayerSpec` (all off by default; off reproduces `base` exactly):
- `learnCurve`
- `explore` and `exploreFinds`
- `carinitoAll`
- `buysPerDay`
- `exploreAll` (with `explore`: every side island she has, its trees too)

To try a variant, add a scenario in `pacing.sim.test.ts`. Do not change an existing scenario:
its numbers are the comparison point for earlier reports.

## Reading tables.md

- Every value is **median (min–max) over the 5 seeds**.
- "[k/5 never]" means it did not happen within 42 days in k seeds.
- A milestone shows the **day number** (1 = Dec 18) when it was first reached.
- Each scenario section starts with the team goals (family stars). Then, per player:
  - **Rates**: days played, Día completo days, stars/XP per day, level and wallet at day 42, box
    pieces, refusals.
  - **Pearls per day by source**.
  - **By week**: earned and spent per sink, wallet, stars and XP at the week's end.
  - **Milestone days**: islands, levels, room sizes, friend hearts.
  - **Supply against demand**.
  - **Study**: lessons done per subject per week, "Aprende" per week, unseen items.
  - **"Nothing left to want" day**.
  - **Aventuras** and **Dialogue**: first repeat day, distinct templates and lines seen.
  - **Design pacing paragraph** measured.
- Scenarios do not share random numbers: the seed includes the scenario id. A difference between
  two scenarios that is smaller than the seed range (for example Día completo ±3 days) is noise.

## Modelling assumptions and known limits

- **Daily order:**
  1. 8:00: `tick`. The parent approves everything pending and delivers Premios. No bonus stars,
     no letter gifts.
  2. Luna plays at 9:00, Sol at 12:00, Mar at 16:00. Each one shops right after their own turn.
- **Stand-ins for the 3D world:** walking is replaced by calling the real core actions with real
  ids from `ISLAND_DEFS`: `collectFind`, `shakeTree`, `visitSpot`, `emoteNear`, `travel`, plots.
  The core still decides what is open, respawned or shaken out. The lesson screen is replaced by
  answering with `correctAnswer(q)` or a wrong string through the real session run, with 4 s per
  step.
- **Selling:** after each turn she sells every find she does not keep through `sellMany`; the core
  stops at Tito's daily basket (`CONFIG.prices.sellPearlsPerDay`) and the rest stays in the bag. Units
  left are recorded as the refusal `sell:units_left_in_bag` (the bag's leftover that day, not a sum).
- **Dialogue repeats:** "first repeated line" counts a second talk the same day (the day's line again);
  "heard again on a later day" ignores those.
- **Spending:**
  1. Seeds when she has none.
  2. (`premios`) one Premio a week.
  3. The next room size as soon as the level allows it; she saves for it first.
  4. The most expensive new offer she can afford, keeping 30 pearls.
- **Known limits** (from the independent review of the first report):
  1. **Without `learnCurve`, answers are right at a flat rate forever.** Nobody learns, so the
     review backlog never clears, and per-subject lesson counts are skewed.
  2. **One purchase a day (`base`) makes wallets pile up.** With up to 3 a day (`real`) they stay
     low. With 3, "a new thing she can afford" is true almost every day, so the
     affordability-based "nothing left to want" day hardly fires. The moments-based view in the
     report is the better measure.
  3. **Each task is done independently** (p 0.85 for Luna). Real days are correlated (good days,
     bad days), so Día completo days are close to a floor.
  4. **Only `real` Luna explores side islands for fun.** Sol visits the side-island friends every
     day; Mar never does.
  5. **The shopper ignores collections**, while most missing pieces are also sold. Finished
     collections are under-counted.
  6. **Parents never give bonus stars.** These would pull star thresholds (islands, team goals)
     earlier.
  7. **Mis metas** titles are generic ("Mi meta N").
  8. **The Cariñito:** one a day, rotating, unless `carinitoAll`.

## The one rule

**The simulation never writes save fields directly.** Every change goes through a real action of
the game façade (`game.actions.*`). The core's refusals (limits, levels, pearls) are counted in
the records, never bypassed. If a new behaviour needs something the façade cannot do, add it to
the game properly (with its own tests), not as a shortcut here. Otherwise the numbers measure the
shortcut, not the game.
