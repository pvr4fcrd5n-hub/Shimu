/**
 * Every tunable number of the game, mirrored from docs/GAME_DESIGN.md section 10 ("Numbers") and
 * section 11 ("Defaults"). If a number here differs from the design document, the document wins:
 * fix it here. Logic modules must not hard-code game numbers; they read them from CONFIG.
 */
import type { BoxTier, DeviceSettings, FamilyOptions, PetSpeciesId, PetTrick, Rarity, Reward } from './types';

/** Odds in percent per rarity: [Común, Especial, Raro, Legendario]. */
export type RarityOdds = readonly [number, number, number, number];

export interface BoxTierConfig {
  pieces: number;
  pearls: readonly [number, number];
  /** Odds of the first piece. */
  firstOdds: RarityOdds;
  /** Odds of every other piece. */
  odds: RarityOdds;
}

export interface TeamMilestoneConfig {
  id: string;
  stars: number;
  boxes?: BoxTier[];
  /** Index into `ctx.data.teamPieces`. */
  teamPiece?: number;
  /** Key into `ctx.data.stickers`. */
  sticker?: string;
}

export interface StreakMilestoneConfig { days: number; boxes: BoxTier[]; sticker?: string }

/** What a stone of Geodas asks (core/geodes.ts), and one of its levels: kinds, how big the numbers are, those told in English, its own hammers. */
export type GeodeKind = 'plain' | 'tens' | 'part' | 'english' | 'plus' | 'minus' | 'times' | 'bigTimes' | 'over' | 'half' | 'double' | 'quarter' | 'percent';
export interface GeodeLevel { deal: readonly GeodeKind[]; to: readonly [number, number]; english?: readonly [number, number]; tools?: readonly number[] }

export const CONFIG = {
  // ── §10 Life quest reward by effort ──
  lifeReward: {
    1: { pearls: 8, stars: 1, xp: 10 },
    2: { pearls: 14, stars: 2, xp: 18 },
    3: { pearls: 22, stars: 3, xp: 30 },
  } as Record<1 | 2 | 3, { pearls: number; stars: number; xp: number }>,

  // ── §10 Other quest rewards: island quests ──
  islandQuest: {
    pearls: 10,
    xp: 12,
    /** Friendship with the quest's NPC, if any. */
    friendship: 3,
    perDay: 2,
    perDayBoosted: 3,
    /** Level from which `perDayBoosted` applies. */
    boostLevel: 5,
  },

  // ── §10 Other quest rewards: study (later layer; plumbing only) ──
  study: {
    pearls: 16,
    stars: 2,
    xp: 22,
    pearlsPerExtraStar: 4,
    examBonusStars: 1,
    extraPearls: 6,
    extraXp: 8,
    maxPaidExtraPerDay: 5,
    /** Not in the design: defaults of a new profile's StudyPlan. */
    defaultSessionsPerDay: 3,
    defaultQuestionsPerSession: 8,
    /** Parent pages (`setStudyPlan`): study sessions per day and questions per session are clamped to these. */
    sessionsPerDayMin: 0,
    sessionsPerDayMax: 5,
    questionsMin: 4,
    questionsMax: 20,
    /** At most this many pack keys per `setStudyPlan` call, and unit ids per pack. */
    planPacksMax: 40,
    planUnitsMax: 40,
    /** "Refuerzo" (one or two lessons more a day of one subject): the place of the first in the list, after every lesson of the plan. */
    boostOrder: 1000,
    /** Longest item key / skill ref the lesson actions accept. */
    keyMax: 160,
  },

  // ── §10 Día completo ──
  dayComplete: { boxes: ['small'] as BoxTier[], pearls: 10, stars: 1, xp: 20 },

  // ── §10 Regalo del día (cycle by number of claims) ──
  dailyGift: [
    { pearls: 8 }, { pearls: 10 }, { pearls: 12 }, { boxes: ['small'] },
    { pearls: 12 }, { pearls: 15 }, { boxes: ['medium'] },
  ] as Reward[],

  // ── §10 Cariñito ──
  carinito: { receiverPearls: 5, receiverXp: 2, senderXp: 2 },

  // ── §10 Parent bonus stars and letter gifts ──
  parentBonus: { minStars: 1, maxStars: 5, maxPerDay: 10, xpPerStar: 5 },
  parentLetter: { maxPearls: 100, maxBoxes: 1, boxTier: 'small' as BoxTier },
  /** The PIN pad of the Zona de papás: wrong PINs in a row before it rests, and for how long (again after every further miss). Kept only while the page lives. */
  pinPad: { wrongMax: 5, restMs: 30_000 },

  // ── §10 Passes and approvals ──
  passes: { default: 1, min: 0, max: 3 },
  approvalAutoDays: 3,

  // ── §10 Levels ──
  levels: {
    /** XP from level L to L+1 = base + step·(L−1). */
    base: 50,
    step: 25,
    max: 30,
    reward: { boxes: ['small'] as BoxTier[], pearls: 15 },
    bigLevels: [5, 10, 15, 20, 25, 30] as number[],
    bigReward: { boxes: ['big'] as BoxTier[], pearls: 40 },
    /**
     * Gift pieces on top of the big-level reward ("Luces de Aurora"): `piece` is an index into
     * `ctx.data.levelGifts`. Only levels nobody had reached when they were added, so no player missed one.
     */
    gifts: [{ level: 15, piece: 0 }, { level: 20, piece: 1 }, { level: 25, piece: 2 }, { level: 30, piece: 3 }] as { level: number; piece: number }[],
    /** Shop tiers (`ItemDef.minLevel` values used by the catalog): reaching one opens new things in the three shops. */
    shopTiers: [1, 3, 6, 9, 12, 15, 20] as number[],
  },

  // ── §10 Islands (profile lifetime stars). The catalog's IslandMeta.stars is what logic reads;
  //    these mirror the design so a catalog test can compare. ──
  islandStars: { shimu: 0, coral: 12, bosque: 40, cumbre: 130, numeros: 200 } as Record<string, number>,

  // ── §10 Team milestones (family lifetime stars) ──
  team: {
    /** Glow = min(1, sqrt(familyStars / glowFull)): full when the last milestone is reached. */
    glowFull: 1600,
    milestones: [
      { id: 'team20', stars: 20, boxes: ['medium'] },
      { id: 'team50', stars: 50, teamPiece: 0 },
      { id: 'team100', stars: 100, boxes: ['big'] },
      { id: 'team170', stars: 170, teamPiece: 1 },
      { id: 'team260', stars: 260, teamPiece: 2, boxes: ['medium'] },
      { id: 'team370', stars: 370, teamPiece: 3 },
      { id: 'team500', stars: 500, boxes: ['big'], sticker: 'faro' },
      // Added after release (the first seven are stored by id and never change):
      { id: 'team700', stars: 700, teamPiece: 4 },
      { id: 'team950', stars: 950, boxes: ['big'] },
      { id: 'team1250', stars: 1250, teamPiece: 5, boxes: ['medium'] },
      { id: 'team1600', stars: 1600, teamPiece: 6, boxes: ['big'], sticker: 'faro_oro' },
    ] as TeamMilestoneConfig[],
  },

  // ── §10 Streak ──
  streak: {
    startFreezes: 1,
    freezeEveryDays: 7,
    maxFreezes: 2,
    milestones: [
      { days: 3, boxes: ['small'] },
      { days: 7, boxes: ['medium'] },
      { days: 14, boxes: ['medium'], sticker: 'streak14' },
      { days: 21, boxes: ['big'] },
      { days: 30, boxes: ['big'] },
    ] as StreakMilestoneConfig[],
    /** After the last listed milestone, every N days pays `repeatBoxes`. */
    repeatEvery: 10,
    repeatBoxes: ['medium'] as BoxTier[],
    /** Not in the design: longest gap of unopened days the rollover walks day by day. */
    maxGapDays: 400,
    /** A streak at least this long that ends gets one kind toast ("Tu racha descansó…"). */
    restWordMinDays: 2,
  },

  // ── §10 Boxes ──
  boxes: {
    tiers: {
      small: { pieces: 1, pearls: [6, 12], firstOdds: [72, 24, 4, 0], odds: [72, 24, 4, 0] },
      medium: { pieces: 2, pearls: [15, 25], firstOdds: [50, 36, 12, 2], odds: [50, 36, 12, 2] },
      big: { pieces: 3, pearls: [35, 50], firstOdds: [0, 0, 85, 15], odds: [35, 43, 18, 4] },
    } as Record<BoxTier, BoxTierConfig>,
    /** Pearls paid instead of a piece when the profile owns everything, by rarity 1–4. */
    ownedAllPearls: [10, 20, 40, 80] as number[],
    pityBoxes: 8,
  },

  // ── §10 Prices ──
  prices: {
    /** Outfit buy price ranges by rarity 1–3 (Legendario is never sold). */
    outfit: { 1: [30, 60], 2: [80, 140], 3: [180, 260] } as Record<number, [number, number]>,
    /** Furniture buy price ranges by rarity 1–3 (Legendario is never sold). */
    furniture: { 1: [20, 70], 2: [80, 160], 3: [180, 320] } as Record<number, [number, number]>,
    /** Wallpaper and floor prices. */
    roomStyle: [60, 180],
    seeds: [10, 20],
    treats: [12, 30],
    /** Find sell price by rarity 1–4 (used when the item has no `sell`). */
    findSell: [3, 6, 12, 25] as number[],
    /** Tito's daily basket: most pearls a player earns by selling in one game day (whole units only). */
    sellPearlsPerDay: 120,
    boutiqueSize: 10,
    /**
     * "Lo nuevo primero": the first places of a shop's shelf go to pieces of the player's newest shop
     * tier that the player does not own yet (so a tier that just opened shows the same day).
     */
    boutiqueNewFirst: 2,
  },

  // ── §10 Friendship ──
  friendship: {
    talkPoints: 2,
    /** First talk of the day while the friend's heart level is below `earlyBelowLevel`. */
    talkPointsEarly: 4,
    earlyBelowLevel: 3,
    /** In the fiesta season an unheard fiesta line weighs this much against 1 for a daily line. */
    fiestaLineWeight: 2,
    talkXp: 4,
    giftPoints: 3,
    lovedGiftPoints: 6,
    questPoints: 3,
    /** Points needed for heart levels 1..5. */
    levels: [4, 12, 26, 46, 72] as number[],
    /** Heart level rewards. `piece` = the friend's own outfit piece (1 or 2, from ctx.data.friendGifts);
     *  `sticker` = the `friend:<npcId>` sticker; `letter` = a thank-you letter from the friend. */
    levelRewards: {
      1: { pearls: 20, letter: true },
      2: { boxes: ['small'] },
      3: { piece: 1 },
      4: { boxes: ['medium'] },
      5: { piece: 2, sticker: true },
    } as Record<number, { pearls?: number; boxes?: BoxTier[]; piece?: 1 | 2; sticker?: boolean; letter?: boolean }>,
  },

  // ── §10 World ──
  world: {
    firstFindXp: 5,
    tree: {
      /** Weights of the shake drop table. */
      fruit: 80, pearls: 15, treasure: 5,
      fruitQty: [1, 2] as [number, number],
      pearlsAmount: 3,
    },
    waterXp: 3,
    flowerDays: 2,
    produceDays: 3,
    harvestQty: [2, 3] as [number, number],
    plots: 6,
  },

  // ── §7 / §10 Mi casita por dentro (the room) ──
  room: {
    /** World units per room cell (the engine draws with the same number). */
    cell: 0.5,
    /**
     * Cells per side: the starting room and its "Ampliar mi casita" upgrades. The house outside grows
     * with it, one stage per size (core/home.HOUSE_NAMES): casita, casita amplia, casa, casa grande,
     * mansión.
     */
    sizes: [8, 10, 12, 14, 16] as number[],
    /** Price and level of each upgrade at Castor's: expansions[i] takes the room to sizes[i + 1]. */
    expansions: [{ pearls: 400, level: 4 }, { pearls: 1200, level: 9 }, { pearls: 2000, level: 12 }, { pearls: 4000, level: 17 }] as { pearls: number; level: number }[],
    /** Most pieces standing in one room. */
    maxPlaced: 70,
    /** Furniture pieces in Tito's daily "Muebles" stock. */
    shopSize: 6,
    /** Of those, places kept for unowned pieces of the player's newest shop tier (CONFIG.prices.boutiqueNewFirst). */
    shopNewFirst: 2,
    /** Wallpapers and floors Castor shows every day. */
    styleShopSize: 4,
    /** Of those, places kept for unowned wallpapers and floors of the player's newest shop tier. */
    styleShopNewFirst: 1,
    /**
     * While a season is on, Tito sells every in-season seasonal piece the player's level allows (at
     * most this many, listed first) on top of the usual daily rotation of `shopSize` pieces.
     */
    shopSeasonMax: 8,
    /** The friend who sells "Ampliar mi casita" and the wallpapers/floors (not a number: a catalog NPC id). */
    builderNpc: 'castor',
  },

  // ── §8c Mi jardín ──
  garden: {
    /**
     * Cells per side, one per house stage (the order of room.sizes): the garden grows for free with
     * "Ampliar mi casita".
     */
    sizes: [10, 12, 14, 16, 18] as number[],
    /**
     * First of the two cells along wall 1 where the door of the house opens. The house stands behind
     * that wall and only grows upward, so the door (and the path that leads to it) never moves.
     */
    doorFrom: 4,
    /** Most pieces standing in one garden (counted apart from the room's). */
    maxPlaced: 70,
    /** Garden pieces in Tito's daily "Para tu jardín", on top of the furniture. */
    shopSize: 4,
    /** Of those, places kept for unowned pieces of the player's newest shop tier. */
    shopNewFirst: 1,
    /** Fences and grounds Castor shows every day, on top of the wallpapers and floors. */
    styleShopSize: 2,
    /** Of those, places kept for unowned ones of the player's newest shop tier. */
    styleShopNewFirst: 1,
  },

  // ── §8 Brothers and sisters ──
  siblings: {
    /** XP for the first visit of the day to each sibling's casita. */
    visitXp: 2,
    /** Goals a 'grande' player may keep active at once, and add per day ("Mis metas"). */
    selfTasksMaxActive: 6,
    selfTasksMaxNewPerDay: 3,
  },

  // ── §7 / §10 Piñata ──
  fiesta: {
    season: { from: '12-16', to: '01-06' },
    pinataPearls: 15,
    pinataCandy: 1,
    /** Piñata hit counts (per season) that pay the fiesta pieces, in order. */
    pieceHitDays: [1, 4, 8, 12] as number[],
  },

  // ── Las doce uvas (Dec 31 – Jan 6): a grape for each month, in English; three wishes; fireworks. ──
  grapes: {
    season: { from: '12-31', to: '01-06' },
    /** The first twelve of the season, and those of another day (once a day). */
    first: { pearls: 40, xp: 25 }, again: { pearls: 10 },
    /** On which day of eating them each prize comes. */
    prizeDays: { hat: 1, clock: 3 },
    /** Sticker (key into `ctx.data.stickers`) of the first time. */
    sticker: 'uvas',
    wishes: 3,
    /** From this day on Mimi brings the wishes back, once, with a little something. */
    remind: { from: '02-01', pearls: 10 },
    /** Wrong grapes, or seconds without a touch, before the right one glows. */
    hint: { misses: 2, seconds: 7 },
  },

  // ── La Rosca de Reyes (Jan 5 – Jan 10): patterns, equal parts, three little dolls; tamales in February. ──
  rosca: {
    season: { from: '01-05', to: '01-10' },
    /** Places for toppings round the ring. */
    places: 16,
    /** How long the piece that repeats in a pattern may be. */
    unit: { min: 2, max: 5 },
    /** Marks round the ring, and the people at the table at each step; the days take turns. */
    plans: { halves: { of: 16, people: [2, 4, 8] as number[] }, thirds: { of: 12, people: [3, 6] as number[] } },
    /** The first one of the year, and those of another day (once a day). */
    first: { pearls: 40, xp: 25 }, again: { pearls: 10 },
    /** Slices to share, with the first. */
    slices: 2,
    /** Sticker (key into `ctx.data.stickers`) of the first time. */
    sticker: 'rosca',
    /** How often a doll is found after the first round ever, and the paid days without one after which it is certain. */
    luck: 0.5, dry: 2,
    /** The letter with the tamales, for who shared a rosca that year. */
    tamales: { from: '02-02', to: '02-15', qty: 4 },
    /** Wrong cuts, or seconds without a touch, before the right marks glow. */
    hint: { misses: 2, seconds: 9 },
  },

  // ── Gran Telescopio (Cumbre Estelar): the "Constelación del día". Pearls and XP, never stars. ──
  telescope: {
    /** A NEW constellation (the first not yet discovered, one a day). */
    discoverPearls: 8,
    discoverXp: 10,
    /** Extra boxes by how many constellations have been discovered (the 4th, the 8th, the 12th). */
    milestoneBoxes: { 4: ['small'], 8: ['small'], 12: ['big'] } as Record<number, BoxTier[]>,
    /** Sticker (key into `ctx.data.stickers`) for discovering them all. */
    allSticker: 'constelaciones',
    /** Once all are discovered: the daily "repaso" of one of them. */
    repeatPearls: 3,
  },

  // ── Pociones de Mora: finds become a potion; a potion changes how the player looks and moves for a while. ──
  potions: {
    /** How long a potion works, in real time. Drinking another one takes its place. */
    lastsMs: 10 * 60_000,
    /** Most bottles of one potion a player can have. */
    maxEach: 5,
    /** XP the first time a recipe is brewed; after that `xp`, for up to `xpPerDay` brews a day. */
    firstXp: 15,
    xp: 3,
    xpPerDay: 3,
    /** Extra box with the prize of a whole page. */
    pageBoxes: ['small'] as BoxTier[],
  },

  // ── Biblioteca Mágica: reading a story pays; re-reading pays a little; a runaway book is caught on the island. ──
  library: {
    /** The first time a story is finished, by its level. */
    first: {
      1: { pearls: 12, stars: 1, xp: 14 },
      2: { pearls: 16, stars: 1, xp: 20 },
      3: { pearls: 24, stars: 2, xp: 30 },
      4: { pearls: 20, stars: 3, xp: 24 },
    } as Record<1 | 2 | 3 | 4, { pearls: number; stars: number; xp: number }>,
    /** A story in chapters also pays each chapter, once, the first time it is read. */
    chapter: { pearls: 6, xp: 8 },
    /** On top the first time when every question was right at the first try. */
    perfect: { pearls: 4 },
    /** Re-reading: once a day per story, and at most `againPerDay` stories a day. */
    again: { pearls: 5, xp: 4 },
    againPerDay: 2,
    /** Catching a runaway book. */
    caught: { pearls: 3, xp: 8 },
    /** Extra box with the prize of a whole shelf. */
    shelfBoxes: ['small'] as BoxTier[],
    /** Most times read that are counted, and most questions a story can report. */
    maxCount: 999,
    maxQuestions: 12,
    /** Longest story, in pages and in chapters (a mark further on is not a real one). */
    maxPages: 60,
    maxParts: 20,
  },

  // ── Cine Luciérnaga: one new film a day; the ones already seen are always open. (Shelf box and limits: `library`.) ──
  cinema: {
    /** The first time a film is finished. */
    first: { pearls: 14, stars: 1, xp: 16 },
    /** On top the first time when every question was right at the first try. */
    perfect: { pearls: 4 },
    /** Watching it again: once a day per film, and at most `againPerDay` films a day (apart from stories). */
    again: { pearls: 4, xp: 3 },
    againPerDay: 2,
  },

  // ── Pesca: each fishing spot has a small school a day; a catch is a find (Mochila + Álbum). ──
  fishing: {
    /** Catches each spot holds per day (the same ones for every player, like finds). */
    perSpot: 3,
    /** XP for every catch (a NEW find also pays `world.firstFindXp`, as any find). */
    catchXp: 2,
    /** Extra boxes by how many different fish (tag 'pez') are in the Álbum. */
    milestoneBoxes: { 5: ['small'], 10: ['small'], 15: ['big'] } as Record<number, BoxTier[]>,
    /** The mini-game's feel, read by the fishing screen (ms). Nothing here can make a catch fail for good. */
    feel: {
      /** From the cast to the bite. */
      wait: [1800, 4200] as [number, number],
      /** Little dips before the bite: how many, and the pause after each. */
      nibbles: [0, 2] as [number, number],
      nibbleGap: [700, 1300] as [number, number],
      /** How long the float stays under, by the catch's rarity: the time to press "¡Jala!". */
      bite: { 1: 2400, 2: 2100, 3: 1800, 4: 1600 } as Record<Rarity, number>,
      /** Pulls needed to bring it in, by rarity. */
      reel: { 1: 3, 2: 4, 3: 6, 4: 8 } as Record<Rarity, number>,
      /** A missed bite makes the next one easier: the time to press grows by this factor each miss, up to `assistMax`. */
      assist: 1.35,
      assistMax: 2.2,
      /** How long the world takes to show a cast (the float lands) and a catch (the fish reaches the hands). */
      castMs: 900,
      catchMs: 1100,
    },
  },

  // ── Juegos de pensar: short thinking games at Doctora Luna's games table (memory, sequences, patterns). ──
  games: {
    /** Levels of every game: a win at level N opens level N + 1. */
    maxLevel: 10,
    /** The first win of each game on a game day pays this; after it, playing is for the fun and the levels. */
    daily: { pearls: 5, xp: 5 },
    /** Clearing these levels of a game for the first time pays a box. */
    levelBoxes: { 3: ['small'], 6: ['small'], 10: ['medium'] } as Record<number, BoxTier[]>,
    /** Parejas: pairs on the table by level, and the levels whose pairs are a picture and its English word. */
    parejas: {
      pairs: [3, 4, 5, 6, 6, 8, 8, 10, 10, 12],
      words: [false, false, false, false, true, false, true, false, true, true],
      /** Longest English word that fits on a card. */
      wordMax: 10,
    },
    /** Luces de Lumi: lanterns, sequence length and pace (ms per light) by level. */
    luces: {
      lamps: [4, 4, 4, 5, 5, 5, 6, 6, 6, 6],
      length: [3, 4, 5, 5, 6, 7, 7, 8, 9, 10],
      stepMs: [720, 700, 680, 660, 640, 620, 600, 580, 560, 540],
      /** A round shows the sequence growing from (length - grow) lights to the whole of it. */
      grow: 2,
      /** Mistakes a round forgives (the same lights play again). */
      lives: 2,
    },
    /** ¿Qué sigue?: puzzles in a round, how many must be right to win, and choices offered by level. */
    patron: {
      puzzles: 6,
      pass: 5,
      options: [3, 3, 3, 4, 4, 4, 4, 4, 4, 4],
    },
  },

  // ── Escondidas: hide-and-seek with Miss Robin on Isla Shimu. Levels, daily prize and boxes are those of `games`. ──
  hide: {
    /** Friends who hide, by level. */
    friends: [3, 3, 4, 4, 5, 5, 6, 6, 7, 7],
    /** How far (and how well hidden) they may be, by level: 1 close to the base, 3 across the island. */
    near: [[1], [1], [1, 2], [1, 2], [1, 2], [2, 1], [2, 3], [2, 3], [3, 2], [3, 2]] as (1 | 2 | 3)[][],
    /** From how far a hidden friend can be found (world units). */
    reach: 2,
    /** A hidden friend wiggles and giggles after this many seconds, at random in between. */
    wiggleS: [4, 7] as [number, number],
    /** How long a hiding place sparkles when its hint is asked for a second time. */
    sparkMs: 3000,
    /** Counting to ten: how long each number stays (a tap brings the next one sooner), and the call after it. */
    countMs: 1250,
    callMs: 2600,
  },

  // ── Mapas del tesoro: treasure maps with Capitán Brisa on Isla Shimu. Levels, daily prize and boxes are those of `games`. ──
  maps: {
    /** One counted step, in world units. */
    step: 1,
    /** How far from the X (or from the middle of "between") a hole still finds the chest. */
    reach: 1.4,
    between: 2.2,
    /** Beyond that, a hole this near is "Hot", then "Warm"; farther is "Cold". */
    hot: 2.6,
    warm: 7,
    /** Taps to dig a hole. */
    taps: 3,
    /** Wrong holes before the clue is said in a simpler way, and before the stars lead to the X. */
    simpler: 3,
    stars: 5,
    /** How far the player walks to the treasure (or to the flag), by level: from, to. */
    away: [[3.5, 10], [12, 22], [8, 26], [6, 60], [6, 60], [5, 26], [5, 30], [5, 40], [8, 60], [10, 60]] as [number, number][],
    /** Standing this near, the flag starts the count; and on a map with squares the X glints on the ground. */
    flag: 0.75,
    glint: 5,
    /** The squares of the map: how many each way, and how wide (world units). */
    grid: { side: 6, cell: 10 },
    /** Once the ten are solved: a new map of one of these levels, every time. */
    surprise: [6, 10] as [number, number],
    /** What the chest of each level holds the first time ("Tesoros del Capitán"). */
    treasures: ['fu_cap_coin', 'fu_cap_spyglass', 'fu_cap_compass', 'fu_cap_bottle', 'fu_cap_globe', 'fu_cap_music', 'fu_cap_hourglass', 'fu_cap_crown', 'fu_cap_lantern', 'fu_cap_chest'],
  },

  // ── Carrera de Planetitas: soap-box races with Castor, answering by the lane one drives in. ──
  race: {
    laps: 3,
    /** Questions of a race, and how many of each kind (what a kind cannot fill, sums do). */
    questions: 7,
    mix: { sums: 3, english: 2, study: 2 },
    /** Longest text of a bubble and of a question: they are read while driving. */
    optionMax: 12,
    promptMax: 58,
    /** Most words of a study question with its three answers, by age: there are about seven seconds to read them. */
    wordsMax: { peque: 10, grande: 13 },
    /** Right answers for two and for three stars (one is for finishing). */
    starsAt: [5, 7] as [number, number],
    /** The planets in order, and the stars (of all planets together) that open each. */
    planets: [
      { id: 'pradera', stars: 0 }, { id: 'playa', stars: 1 }, { id: 'dulce', stars: 3 }, { id: 'nieve', stars: 6 }, { id: 'luna', stars: 9 },
    ] as { id: 'pradera' | 'playa' | 'dulce' | 'nieve' | 'luna'; stars: number }[],
    /** The first race of a day; every right answer pays on top. */
    daily: { pearls: 8, xp: 8 },
    perRight: 1,
    /** Later races of the day pay only the right answers, up to this many pearls a day. */
    extraMax: 15,
    /** The first 1st place of a day. */
    winBonus: 2,
    /** Three stars on a planet, the first time. */
    fullBox: 'small' as BoxTier,
    /** Carts: only a look, all equally fast. `stats['race:on']` is a place in this list: add at the end, never reorder. */
    carts: [
      { id: 'cajon', price: 0 }, { id: 'taza', price: 120 }, { id: 'tenis', price: 180 }, { id: 'sandia', price: 260 }, { id: 'nube', price: 380 }, { id: 'cohete', price: 520 },
    ] as { id: 'cajon' | 'taza' | 'sandia' | 'tenis' | 'nube' | 'cohete'; price: number }[],
    /** How long an answer stays on the screen after the bubbles (ms), and the right one after a miss: there is more to read. */
    answerMs: 1200,
    missMs: 2300,
  },

  // ── El secreto del Faro: the story (src/data/campaign, core/campaign.ts). ──
  campaign: {
    /** Tasks, lessons or Aventuras done since a chapter ended that light the next one (a whole day finished counts as enough). */
    light: 2,
    /** How near its place a step counts as reached (world units), and how near is near enough to stand still. */
    reach: 2.6,
    stillReach: 4,
    /** `still`: moving empties the ring at this share of the pace standing fills it: gently, never back to zero at once. */
    stillEase: 0.6,
    /** A scene that is waiting starts this long after nothing else is on screen. */
    sceneAfterMs: 700,
    /** The longest a scene waits for the world to finish what a cue shows. */
    cueMaxMs: 16000,
    /** How long a line said on the island stays (Lumi's while a step is done, Bruma's of the day). */
    lineMs: 5200,
    /** Whoever wears these sees the secret drawings of the flowers near them. */
    specs: 'o_camp_specs',
  },

  // ── Mi mascota: one pet per player, hatched from an egg by doing quests (docs/GAME_DESIGN.md "Mi mascota"). ──
  pet: {
    /** Quests of any kind completed after choosing the egg that hatch it. */
    hatchQuests: 3,
    /** Every need of a pet that just hatched. */
    bornNeeds: 70,
    /** The top of every need (a bath brings Limpieza back to it). */
    full: 100,
    /** Hours a need takes to go from full to empty (a straight line with real time, never below 0). */
    hours: { food: 40, clean: 72, fun: 48 },
    /** Mood by the lowest need: at least `happyAt` "feliz", at least `askBelow` "tranquila"; under it, it asks for that need. */
    happyAt: 60,
    askBelow: 30,
    /** Pancita a meal gives: Croquetas (free, always there), a food from the Mochila, a favourite food. */
    feed: { croquetas: 25, food: 40, favourite: 55 },
    /** No meal while Pancita is at least this ("está llenito"). */
    fullAt: 95,
    /** No bath while Limpieza is at least this. */
    cleanAt: 90,
    /** Alegría a game of ball gives; no game while Alegría is at least `playedAt`. */
    play: 45,
    playedAt: 95,
    /** Alegría a caress gives (at any time). */
    pat: 3,
    /** Cariño per care, and how many of each give it per game day (meals, baths, games, caresses). */
    bond: {
      feed: 4, favourite: 6, bath: 6, play: 6, pat: 1,
      perDay: { feed: 2, bath: 1, play: 1, pat: 4 },
    },
    /** Cariño where levels 1 … 10 start. */
    levels: [0, 20, 50, 90, 140, 200, 270, 350, 440, 540],
    /** What reaching a level pays (once). */
    levelBoxes: {
      2: ['small'], 3: ['small'], 4: ['small'], 5: ['medium'], 6: ['small'], 7: ['small'], 8: ['medium'], 9: ['small'], 10: ['big'],
    } as Record<number, BoxTier[]>,
    /** Tricks learned on reaching a level. */
    tricks: { 2: 'spin', 5: 'dance' } as Record<number, PetTrick>,
    /** Daily gift, from level `level`: with chance `pearlsChance` some Perlas, else a find of `rarity` with one of `tags` from an opened island. */
    gift: { level: 3, pearlsChance: 0.5, pearls: [4, 8] as [number, number], tags: ['concha', 'flor', 'fruta'] as string[], rarity: 1 as Rarity },
    /** The find tag each species loves most (+`feed.favourite`, "¡le encanta!"). */
    favourite: { pollito: 'fruta', dragoncito: 'flor', pinguinito: 'pez', ranita: 'bicho' } as Record<PetSpeciesId, string>,
    /** Find tags any pet eats. */
    food: ['fruta', 'pez'] as string[],
    /** Colour variants of each species (drawn when the egg is chosen). */
    variants: 3,
    /** Longest pet name (cleaned like a player's name). */
    nameMax: 12,
    /** Selectors see the time in steps of this (the game's selector environment is rebuilt at most this often). */
    clockStepMs: 60_000,
  },

  // ── §10 Pacing targets (for balance tests and catalog checks; logic does not read them) ──
  // A typical child WITH lessons (4 home tasks of mixed effort at ~85%, 3 lessons a day at ~80%
  // right, 2 Aventuras, finds sold): the six-week simulation of the released game (days 1–21),
  // checked by hand. Islands use the thresholds in `islandStars`.
  pacing: {
    lifeQuestsPerDay: 4,
    lessonsPerDay: 3,
    islandQuestsPerDay: 2,
    starsPerDay: 12,
    pearlsPerDay: 280,
    xpPerDay: 195,
    coralByDay: 2,
    bosqueAroundDay: 4,
    cumbreAroundDay: 11,
    lagunaAroundDay: 17,
    level9AroundDay: 6,
    level15AroundDay: 15,
    boxPiecesIn21Days: [70, 85] as [number, number],
    /**
     * The same child on home tasks only (no lessons: every task done, Día completo daily): what the
     * 21-day test simulation (tests/integration/sim.ts) plays.
     */
    tasksOnly: {
      starsPerDay: 9,
      pearlsPerDay: 265,
      xpPerDay: 155,
      bosqueAroundDay: 5,
      level9AroundDay: 7,
      level15AroundDay: 21,
    },
    /** The box pool must hold at least this many pieces. */
    boxPoolMin: 90,
  },

  // ── §10 New profile ──
  newProfile: { pearls: 30, boxes: ['small'] as BoxTier[] },

  // ── §11 Defaults ──
  familyOptions: {
    approvalDefault: false,
    dailyPasses: 1,
    dayStartHour: 4,
    quietHours: { enabled: false, from: '21:00', to: '07:00' },
    showGradeToChild: true,
    maxStudyQuestsPerDay: 3,
    selfTasksNeedApproval: true,
  } as FamilyOptions,
  couponWeeklyLimit: 2,
  settings: {
    sfxVolume: 0.8,
    musicVolume: 0.5,
    voice: true,
    voiceRate: 0.95,
    quality: 'auto',
    reducedMotion: false,
    haptics: true,
    seenTips: {},
  } as DeviceSettings,

  // ── Implementation limits (not game balance; not in the design) ──
  limits: {
    maxProfiles: 4,
    nameMax: 16,
    /** A name in the Cuentos de Lunaria (`FamilyOptions.storyFamily`). */
    storyNameMax: 18,
    taskTitleMax: 60,
    letterTitleMax: 60,
    letterBodyMax: 600,
    /** Letters with the game's own news (feed ids `novedades-…`) a player gets in one day; the rest wait for the next days. */
    newsPerDay: 2,
    savedOutfits: 6,
    outfitNameMax: 20,
    /** Read and claimed letters beyond this count are dropped, oldest first. */
    mailboxMax: 150,
    dayStartHourMax: 6,
    maxStudyQuestsPerDayMax: 5,
    voiceRate: [0.7, 1.2] as [number, number],
    /** Longest play-time tick counted at once (a sleeping device must not count as play). */
    playTickMaxSeconds: 120,
    /** Most finds sold in one "vender todo" tap (sanity cap). */
    sellManyMax: 200,
    /**
     * A built day may be this many days ahead of the device clock and still be trusted (time-zone
     * travel, a lowered `dayStartHour`, a clock nudged back a little): the game stays on it.
     */
    futureDayToleranceDays: 1,
    /**
     * A built day further ahead than that is trusted only until the clock has stayed behind it this
     * long; then it is treated as a clock error and the profile goes back to the clock's day (so a
     * clock that jumped forward by mistake cannot freeze the game). Short glitches (a phone that
     * boots with a wrong date and fixes it from the network) change nothing.
     */
    clockBackGraceMs: 30 * 60 * 1000,
  },

  // ── §10 Family cloud (docs/FAMILY_CLOUD.md). The client numbers are read by src/app/cloud.ts. ──
  cloud: {
    /** Messages for players on other devices kept in the outbox until confirmed (oldest dropped beyond). */
    outboxMax: 100,
    /** A message older than this is dropped (the server drops it too). */
    commandDays: 60,
    /** Command ids remembered per player (`Profile.received`, newest last). */
    receivedMax: 300,
    /**
     * Messages the server keeps waiting per family (its own limit). Ids still listed there are never
     * forgotten from `received`, so a player may hold up to receivedMax + this many for a while.
     */
    serverWaitingMax: 400,
    /** Progress set aside by a move is offered to the parent this long. */
    parkedDays: 60,
    /**
     * Parked progress and queued messages only age while the device clock is within this of the
     * server's (a date set months ahead must not make them expire).
     */
    clockSkewMaxMs: 86_400_000,
    /** Player ids a family document may name (order, task assignees, claims: twice the server's 8 rows); more is a broken text. */
    docIdsMax: 16,
    /** Most quests in one approve message (approveAll on a busy day). */
    approveMax: 50,
    /** Client: sync rounds in a row at most (a round that changed nothing ends the chain). */
    roundsMax: 3,
    /** Client: tries of the family document upload after a conflict. */
    docTries: 3,
    /** Client: wait after a failed round, then the next ones (ms). */
    backoffMs: [15_000, 60_000, 300_000] as readonly number[],
    /** Client: a round every this long while the game is visible (ms). */
    intervalMs: 120_000,
    /** Client: a round this long after an important event (ms). */
    eventDelayMs: 3_000,
    /** Client: commands per POST and ids per ack (the server's limits). */
    commandsPerPost: 20,
    acksPerPost: 30,
    /** The server's size limit of one command body (UTF-8 bytes); a longer message is never sent. */
    commandBodyMax: 4_000,
    /** Client: one request gives up after this long (ms). */
    timeoutMs: 20_000,
    /** Client: the last quick round when the page is hidden gives up sooner (ms per request). */
    quickTimeoutMs: 5_000,
    /** Client: tries of "Traer aquí" / "Usar este avance" / joining when the server row changes meanwhile. */
    claimTries: 3,
  },

  // ── Paseos (docs/GAME_DESIGN.md §7b): things to ride about the islands ──
  ride: {
    /** Walking speed on any of them (all alike; what changes is how they look and move). */
    speed: 1.25,
    /** Prices by rarity 1–3 (always in the Boutique's "Para pasear"; never in the daily eight nor in a gift box). */
    prices: { 1: [200, 300], 2: [380, 520], 3: [700, 950] } as Record<number, [number, number]>,
    /** Levels they open at: from … to. */
    levels: [2, 15] as [number, number],
  },

  // ── El pueblo (docs/GAME_DESIGN.md §7c): what the family builds together ──
  town: {
    /** What each stage of a project costs, in order. The Rueda: cimientos, armazón, cabinas, luces (2,400 in all). */
    projects: { wheel: [300, 600, 700, 800] as readonly number[] },
    /** Pearls a player can put in at a time (and always exactly what is missing). */
    steps: [10, 50, 100] as readonly number[],
  },

  // ── Persistence (ARCHITECTURE "Persistence") ──
  persist: {
    mainKey: 'shimu.save.v1',
    backupKey: 'shimu.save.v1.backup',
    backupAtKey: 'shimu.save.v1.backupAt',
    corruptKey: 'shimu.save.v1.corrupt',
    /** Minimum time between backup rotations. */
    backupEveryMs: 5 * 60 * 1000,
    /** Autosave waits this long after the last change (important events save at once). */
    saveDebounceMs: 1500,
    codePrefix: 'SHIMU1',
  },

  // ── Boutique: Taller de color, Catálogo and wishes (core/dye.ts, core/wishes.ts, core/catalogue.ts) ──
  /** `perPart`: pearls for each part that gets a new colour (trying and going back to the original are free). `base` and `maxParts` are how the paint is packed in a saved number: never change them. */
  dye: { perPart: 15, base: 100, maxParts: 6 },
  /** `max`: hearts at a time. The rest is only for the words "como 4 tareas" / "como 2 días": about what a task and a day of playing give, and from how many tasks on it is said in days. */
  wishes: { max: 3, pearlsPerTask: 16, pearlsPerDay: 250, tasksMax: 12 },
  // ── Secretos: the hidden surprises and the twelve rubber ducks (GAME_DESIGN "Secretos") ──
  secrets: {
    /** What a secret pays, once. Seeing it again is free fun. */
    reward: { pearls: 25, xp: 15 },
    /** Secrets found → a box. (All of them: the glasses; all the ducks: the hat. See src/data/secrets.ts.) */
    boxes: [{ found: 5, box: 'small' }, { found: 10, box: 'big' }] as readonly { found: number; box: 'small' | 'medium' | 'big' }[],
    /** Riddles shown at a time, of the ones not found yet. */
    riddles: 3,
    /** Old boots Don Pulpo is waiting for. */
    boots: 8,
    /** Pearls a wish at the fountain costs. */
    wishPearls: 1,
  },
  // ── Geodas: Cuarzo's stones and the twelve gems (Laguna Cristal, core/geodes.ts). Levels, daily prize and boxes are those of `games`. ──
  geodes: {
    /** Stones in a round. */
    stones: 3,
    /** What each stone takes at its best: fewer is no puzzle, more is tiring. */
    minBlows: 2,
    maxBlows: 14,
    /** Blows too many on one stone before the missing blocks are drawn as ghosts. */
    help: 3,
    /** The hammers, by how big the number is (up to 100, up to 999, thousands). */
    tools: { small: [10, 5, 1], big: [100, 10, 1], huge: [1000, 100, 10] } as { small: readonly number[]; big: readonly number[]; huge: readonly number[] },
    /** A stone that already has some blows has at least these. */
    partFrom: 12,
    /** Percentages asked, and the numbers they are taken of (multiples of `step`, up to `percentOf`). */
    percents: [{ of: 10, step: 10 }, { of: 25, step: 20 }, { of: 50, step: 10 }, { of: 20, step: 50 }, { of: 75, step: 20 }],
    percentOf: 800,
    /**
     * What each level asks, by play style: the kinds of its three stones (more kinds than stones: the first one always,
     * the others by turns), how big the numbers are (`english`: those told in English), and its hammers when they are not the usual ones.
     */
    levels: {
      peque: [
        { deal: ['plain'], to: [11, 20], tools: [10, 1] },
        { deal: ['plain'], to: [21, 50], tools: [10, 1] },
        { deal: ['plain'], to: [16, 50] },
        { deal: ['plain'], to: [51, 100] },
        { deal: ['part'], to: [28, 50] },
        { deal: ['part'], to: [55, 100] },
        { deal: ['english'], to: [13, 50] },
        { deal: ['plus'], to: [21, 60] },
        { deal: ['plain'], to: [101, 500] },
        { deal: ['english', 'plain', 'plain'], to: [201, 999], english: [21, 100] },
      ],
      grande: [
        { deal: ['plain'], to: [41, 100] },
        { deal: ['plain'], to: [201, 999] },
        { deal: ['part'], to: [250, 990] },
        { deal: ['times'], to: [12, 81] },
        { deal: ['english'], to: [21, 100] },
        { deal: ['minus'], to: [45, 700] },
        { deal: ['half', 'double', 'quarter'], to: [20, 999] },
        { deal: ['over', 'bigTimes', 'over'], to: [12, 144] },
        { deal: ['tens'], to: [1010, 9990] },
        { deal: ['percent', 'part', 'times', 'english', 'minus', 'half', 'quarter', 'over', 'bigTimes', 'tens'], to: [15, 990], english: [21, 100] },
      ],
    } as Record<'peque' | 'grande', readonly GeodeLevel[]>,
    /** The twelve gems. This list only grows at its end (it is also the ring round the Great Crystal). */
    gems: ['ruby', 'emerald', 'sapphire', 'amethyst', 'topaz', 'diamond', 'amber', 'turquoise', 'jade', 'opal', 'rose_quartz', 'moonstone'] as const,
    /** What the two small stones hold while the player has no gem at all. */
    firstGems: ['rose_quartz', 'amethyst', 'topaz'] as const,
    /** For the twelve (given once the catalogue has it). */
    prize: 'o_gem_crown',
  },

  // ── Cristales que cantan (core/chimes.ts) ──
  chimes: {
    /** The songs of src/data/songs.ts in the order they open. */
    songs: ['buns', 'pollitos', 'luna', 'estrellita', 'corderito', 'martinillo', 'abc', 'bote', 'puente', 'viejo', 'cascabeles', 'granja', 'alegria', 'cuna'],
    /** Songs open from the start; every other song finished opens one more. */
    open: 3,
    /** Most misses for two and for three stars (one is for finishing). */
    missesAt: [3, 0] as [number, number],
    /** Songs finished (different ones) → a box, the first time. The first song of a day pays `games.daily`. */
    songBoxes: { 4: ['small'], 8: ['small'], 14: ['medium'] } as Record<number, BoxTier[]>,
    /** Without a touch for this long, the crystal that comes next calls again. */
    idleMs: 10_000,
    /** Two crystals touched within this long are one touch of a hand: the wrong one of them is no miss. */
    togetherMs: 80,
    echo: {
      from: 2, to: 9,
      /** The crystals of the short melodies of the small ones; from `allFrom` notes on, all eight. */
      first: [1, 3, 5, 8], allFrom: 5,
      /** Notes in a row that count as today's prize when no song did. */
      prizeAt: 4,
      /** Ms per note, and how much slower it is played again after a mistake. */
      stepMs: 620, slower: 1.5,
      /** Mistakes of a round that are only listened to again. */
      again: 1,
    },
    /** Notes of a recording ("Tocar libre"), and its longest silence (ms). */
    record: { notes: 40, gapMs: 3000 },
  },

  // ── Boliche de Cuarzo (core/bowling.ts); levels and prizes as every small game (`games`). ──
  bowling: {
    turns: 5,
    /** Right answers of the five that win the level. */
    pass: 4,
    /**
     * What each level asks. `worth`: points of a pin (several = one of them each turn, told on a board); `rolls` of a turn.
     *   left   how many stand      sum      how many fell in the two rolls    points  what this turn is worth
     *   so_far the points so far    to_goal  how many are missing for `goal`   english how many stand, in English
     *   part   what fraction fell, or its decimal    percent  what percentage fell or stands, or the points
     */
    levels: {
      peque: [
        { ask: 'left', rolls: 1, worth: [1] }, { ask: 'sum', rolls: 2, worth: [1] }, { ask: 'points', rolls: 1, worth: [2] }, { ask: 'so_far', rolls: 1, worth: [1] },
        { ask: 'points', rolls: 1, worth: [10] }, { ask: 'points', rolls: 1, worth: [5] }, { ask: 'to_goal', rolls: 1, worth: [1] }, { ask: 'english', rolls: 1, worth: [1] },
        { ask: 'points', rolls: 1, worth: [2, 5, 10] }, { ask: 'so_far', rolls: 1, worth: [2] },
      ],
      grande: [
        { ask: 'points', rolls: 1, worth: [3] }, { ask: 'points', rolls: 1, worth: [4] }, { ask: 'points', rolls: 2, worth: [6] }, { ask: 'so_far', rolls: 1, worth: [6] },
        { ask: 'points', rolls: 1, worth: [7] }, { ask: 'points', rolls: 1, worth: [8] }, { ask: 'points', rolls: 1, worth: [9] }, { ask: 'points', rolls: 1, worth: [12] },
        { ask: 'part', rolls: 1, worth: [1] }, { ask: 'percent', rolls: 1, worth: [25] },
      ],
    } as Record<'peque' | 'grande', { ask: 'left' | 'sum' | 'points' | 'so_far' | 'to_goal' | 'english' | 'part' | 'percent'; rolls: 1 | 2; worth: number[] }[]>,
    goal: 50,
  },

  // ── Puesto de Aguas Frescas (core/aguas.ts); levels and prizes as every small game (`games`). ──
  aguas: {
    /** Customers of a game, and of the last level (the rush hour). */
    clients: 5, rush: 6,
    /** Two hearts each: the drink and the money, right the first time. This share of all of them wins the level. */
    pass: 0.7,
    /** Jars on the counter: two at each side of the player. */
    jars: 4,
    /** What fits in a glass. */
    ice: 5, slices: 3,
    /** How many waters are known at each level (in the order of `FLAVORS`). */
    pool: [4, 5, 6, 7, 8, 9, 10, 11, 12, 12],
    /**
     * What each level asks for.
     *   parts   marks of the glass            mix    waters in one glass (at most)
     *   less    some want a glass that is not full     ice, slices  from … to         extras  straw and little umbrella too: so many extras at most (0: only slices)
     *   lang    of the orders ('both' = some of each)  tell   "mitad", "¾" or "0.75"
     *   money   none    they pay, nothing is asked       count   how much is on the plate       take    take the price out of their purse
     *           change  give the change                  sum     add up what it costs           times   several equal glasses
     *           off     with a discount                  english the change, in English
     *   cost    in pretend pesos (`glass`: one of them each game)    pay   coins and notes they may pay with ('change', 'english')
     */
    levels: {
      peque: [
        { parts: 2, mix: 1, less: false, ice: [0, 0], slices: [0, 0], extras: 0, lang: 'es', tell: 'words', money: ['none'], cost: { glass: [5], ice: 1, slice: 2, straw: 1, umbrella: 3 }, pay: [] },
        { parts: 2, mix: 1, less: false, ice: [1, 5], slices: [0, 0], extras: 0, lang: 'es', tell: 'words', money: ['count'], cost: { glass: [3, 4, 5], ice: 1, slice: 2, straw: 1, umbrella: 3 }, pay: [] },
        { parts: 2, mix: 1, less: true, ice: [0, 3], slices: [0, 2], extras: 0, lang: 'es', tell: 'words', money: ['count'], cost: { glass: [6, 8, 10], ice: 1, slice: 2, straw: 1, umbrella: 3 }, pay: [] },
        { parts: 2, mix: 2, less: false, ice: [0, 3], slices: [0, 0], extras: 0, lang: 'es', tell: 'words', money: ['take'], cost: { glass: [5, 6, 7], ice: 1, slice: 2, straw: 1, umbrella: 3 }, pay: [] },
        { parts: 2, mix: 1, less: false, ice: [1, 5], slices: [0, 0], extras: 0, lang: 'en', tell: 'words', money: ['take'], cost: { glass: [5, 6], ice: 1, slice: 2, straw: 1, umbrella: 3 }, pay: [] },
        { parts: 2, mix: 2, less: false, ice: [0, 2], slices: [0, 1], extras: 0, lang: 'es', tell: 'words', money: ['change'], cost: { glass: [3, 4, 5], ice: 1, slice: 2, straw: 1, umbrella: 3 }, pay: [10] },
        { parts: 2, mix: 2, less: false, ice: [1, 4], slices: [1, 3], extras: 0, lang: 'es', tell: 'words', money: ['sum'], cost: { glass: [5, 8, 10], ice: 1, slice: 2, straw: 1, umbrella: 3 }, pay: [] },
        { parts: 2, mix: 2, less: true, ice: [0, 2], slices: [0, 2], extras: 2, lang: 'es', tell: 'words', money: ['change'], cost: { glass: [6, 8], ice: 1, slice: 2, straw: 1, umbrella: 3 }, pay: [20] },
        { parts: 2, mix: 2, less: false, ice: [0, 4], slices: [0, 3], extras: 1, lang: 'en', tell: 'words', money: ['take', 'change'], cost: { glass: [4, 5], ice: 1, slice: 2, straw: 1, umbrella: 3 }, pay: [20] },
        { parts: 2, mix: 2, less: true, ice: [0, 5], slices: [0, 3], extras: 2, lang: 'both', tell: 'words', money: ['change', 'sum', 'take'], cost: { glass: [12, 14, 16], ice: 1, slice: 2, straw: 1, umbrella: 3 }, pay: [50] },
      ],
      grande: [
        { parts: 4, mix: 2, less: false, ice: [0, 3], slices: [0, 0], extras: 0, lang: 'es', tell: 'fraction', money: ['change'], cost: { glass: [18, 24, 27], ice: 2, slice: 3, straw: 2, umbrella: 6 }, pay: [50] },
        { parts: 4, mix: 3, less: false, ice: [0, 4], slices: [0, 2], extras: 0, lang: 'es', tell: 'fraction', money: ['change'], cost: { glass: [34, 38, 46], ice: 2, slice: 3, straw: 2, umbrella: 6 }, pay: [100] },
        { parts: 4, mix: 2, less: true, ice: [0, 4], slices: [0, 3], extras: 1, lang: 'en', tell: 'fraction', money: ['change'], cost: { glass: [20, 24, 28], ice: 2, slice: 3, straw: 2, umbrella: 6 }, pay: [50] },
        { parts: 4, mix: 2, less: false, ice: [0, 0], slices: [0, 0], extras: 1, lang: 'es', tell: 'fraction', money: ['times'], cost: { glass: [12, 14, 16, 18], ice: 2, slice: 3, straw: 2, umbrella: 6 }, pay: [] },
        { parts: 3, mix: 3, less: true, ice: [1, 5], slices: [1, 3], extras: 2, lang: 'es', tell: 'fraction', money: ['sum'], cost: { glass: [24, 27, 36], ice: 3, slice: 4, straw: 2, umbrella: 6 }, pay: [] },
        { parts: 4, mix: 3, less: false, ice: [0, 3], slices: [0, 2], extras: 0, lang: 'es', tell: 'fraction', money: ['change'], cost: { glass: [12.5, 14.5], ice: 1.5, slice: 2.5, straw: 2, umbrella: 6 }, pay: [50] },
        { parts: 4, mix: 2, less: true, ice: [0, 4], slices: [0, 0], extras: 1, lang: 'es', tell: 'decimal', money: ['times'], cost: { glass: [10, 14, 18], ice: 0.5, slice: 2.5, straw: 1.5, umbrella: 6 }, pay: [] },
        { parts: 4, mix: 3, less: false, ice: [0, 3], slices: [0, 2], extras: 1, lang: 'es', tell: 'decimal', money: ['off'], cost: { glass: [20, 40, 60, 80], ice: 0, slice: 0, straw: 0, umbrella: 0 }, pay: [] },
        { parts: 4, mix: 3, less: false, ice: [0, 5], slices: [0, 3], extras: 2, lang: 'en', tell: 'fraction', money: ['english'], cost: { glass: [22, 31, 36], ice: 2, slice: 3, straw: 2, umbrella: 6 }, pay: [50, 100] },
        { parts: 4, mix: 3, less: true, ice: [0, 5], slices: [0, 3], extras: 2, lang: 'both', tell: 'fraction', money: ['change', 'sum', 'times', 'off'], cost: { glass: [40, 60], ice: 2, slice: 3, straw: 2, umbrella: 6 }, pay: [100, 200] },
      ],
    },
    /** Discounts ('off'), and how many equal glasses ('times'). */
    offs: [10, 20, 25, 50], times: [2, 6],
    /** The coins and notes there are, and the biggest one of the till for each style of play. */
    coins: [0.5, 1, 2, 5, 10, 20, 50, 100, 200], till: { peque: 20, grande: 100 },
    /** Most pretend pesos one customer can leave (a check on what is told). */
    most: 600,
    /**
     * What the stand can get, paid with the pretend pesos it earned. The older one's prices are higher, and so is
     * what a customer leaves: both need about the same games.
     */
    stand: {
      papel: { peque: 30, grande: 90 }, macetas: { peque: 45, grande: 130 }, letrero: { peque: 60, grande: 180 }, luces: { peque: 80, grande: 240 },
      mesitas: { peque: 100, grande: 300 }, toldo: { peque: 125, grande: 380 }, azulejos: { peque: 150, grande: 450 }, fuente: { peque: 200, grande: 600 },
    },
    /** Glasses, paid with pearls. The first is everybody's. */
    glasses: { clasico: 0, rayas: 60, tarro: 80, tulipan: 100, estrellas: 120, gatito: 150 },
    /** Inventing a water: a secret recipe found for the first time pays this. */
    recipe: { pearls: 4, xp: 5 },
  },

  // ── Regalos: wrapped presents between siblings (core/gifts.ts) ──
  gifts: {
    /** Presents a player can send in a day, to anyone. */
    perDay: 3,
    /** Presents that can wait unopened at one door (as far as the sender's device knows). */
    waiting: 5,
    /** XP for the sender, with the first present of the day. */
    xp: 10,
    /** Presents drawn at a door at most (all of them wait there). */
    atDoor: 3,
    /** The same present to the same sibling again within this time is a double touch, not a second one. */
    againMs: 3000,
    /** Regalo sorpresa: what a parent leaves at a door (core/surprise.ts). */
    surprise: {
      /** How far ahead its day can be. */
      daysAhead: 60,
      /** Presents of a parent that one child can have unopened, on their way or at the door. */
      onTheWay: 6,
      /** Letters of the card, and of a name the parent writes. */
      noteMax: 120,
      nameMax: 24,
      /** A special day (Christmas Eve, the day Santa or the Reyes come) has its own button when it is this near, in days. */
      near: 40,
      eve: '12-24',
      /** The form is the first thing of its page, and opens with Santa or the Reyes chosen. */
      season: { from: '12-01', to: '01-06' },
      /** The card on the parents' Inicio. */
      card: { from: '12-10', to: '01-05' },
    },
  },

  // ── Modo foto (core/photo.ts; what each frame costs is with the frames, src/data/photo.ts) ──
  photo: {
    /** Most who can stand beside the player: friends and siblings (the pet and Lumi do not count). */
    guests: 3,
    /** Friendship for each friend in a photo that is kept, once a day (a talk gives 2 or 4, a gift 3). */
    friendPoints: 1,
    /** Sticker (key into `ctx.data.stickers`) for this many kept photos. */
    sticker: 'fotos',
    stickerAt: 20,
    /** Company a "group" Aventura asks for: friends, siblings, the pet and Lumi all count. */
    group: 3,
    /** The light of the picture is a night's from this hour on, and until this one. */
    night: { from: 19.4, to: 5.6 },
  },

  // ── La abejita que deletrea (core/bee.ts); levels and prizes as every small game (`games`). ──
  bee: {
    /** Words that fill a jar, and those of the Gran Concurso (each from another jar). */
    words: 5,
    contestWords: 8,
    /** Flowers by level, and in the contest. A long word gets more: always `minWrong` wrong ones, never over `maxPetals`. */
    petals: [6, 7, 7, 7, 7, 8, 8, 8, 9, 9],
    contestPetals: 9,
    minWrong: 2,
    maxPetals: 10,
    /** Wrong flowers for each word of the round, at most, for three stars and for two (one is always won). */
    stars: { three: 0.4, two: 1.2 },
    /** The thing that comes with these jars, the first time they are full (once the catalogue has it). */
    prizes: { 4: 'o_wand_honey', 8: 'o_pack_honeypot', 10: 'o_crown_comb' } as Readonly<Record<number, string>>,
    /** What looks or sounds like each letter: wrong flowers, after those of the level. */
    alike: {
      a: 'eo', b: 'dpv', c: 'ksg', d: 'btp', e: 'iao', f: 'tvs', g: 'jcq', h: 'njb', i: 'eyl', j: 'gyi', k: 'cqg', l: 'itr', m: 'nwu',
      n: 'mhu', o: 'uae', p: 'bqd', q: 'pgk', r: 'lnv', s: 'zcx', t: 'dfl', u: 'oav', v: 'buw', w: 'vmu', x: 'szk', y: 'ijv', z: 'sxc',
    } as Readonly<Record<string, string>>,
  },

  // ── Pláticas en inglés (core/chats.ts) ──
  chats: {
    /** Friends who wear the "Hi!" sign each day. */
    perDay: 2,
    /** The first time a chat is had to its end: its stamp, and this. */
    first: { pearls: 12, xp: 10, friendship: 3 },
    /** One of today's two, had again. */
    again: { pearls: 3, xp: 3 },
    /** Wrong answers in a chat, at most, for its stamp in gold ink. */
    goldMisses: 1,
  },
} as const;

export type Config = typeof CONFIG;
