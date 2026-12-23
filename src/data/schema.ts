/**
 * Catalog schema (lead-owned contract): the shape of the static game data in src/data.
 * Core logic never imports catalog files directly: it reads `ctx.data: Catalogs`, so logic can be
 * tested with tiny fixture catalogs and must work for any catalog content.
 */
import type { Campaign } from './campaign/types';
export type { AfterLine, Beat, Campaign, Chapter, Clue, HiddenId, LightId, Place, SparkId, Step, StepDoor, StoryGoal } from './campaign/types';
import type { ShelfMeta, StoryMeta } from './stories/types';
export type { ShelfMeta, StoryMeta };
import type {
  CollectionDef, CouponDef, Hex, IslandGoal, IslandId, IslandMeta, ItemDef, ItemId, NpcDef, NpcId,
  TaskCategory, TaskSchedule,
} from '../core/types';

/** An island quest ("Aventura") the daily picker can choose. */
export interface IslandQuestTemplate {
  id: string;
  /** Kid-facing Spanish, short ("Junta 3 conchas"). */
  title: string;
  subtitle?: string;
  /** Icon id from ui/icons. */
  icon: string;
  /** Island where it happens; the profile must have it unlocked. */
  island: IslandId;
  /** The goal; its count (or list length) is the quest's target. */
  goal: IslandGoal;
  /** NPC involved (gets friendship when the quest is finished). */
  npc?: NpcId;
  minLevel?: number;
  /** Only offered between these days (MM-DD, inclusive, may wrap the year). */
  season?: { from: string; to: string };
}

/** What a friend says. Every string is one speech bubble: max ~90 characters, Spanish (Mexico). */
export interface NpcDialogue {
  /** First meeting, 2–4 bubbles. */
  first: string[];
  /** Everyday chats; one is picked per day (rotating, seeded). Each is 1–3 bubbles. */
  daily: string[][];
  /** Said once when a heart level is reached. Keys 1–5. */
  levels: Record<number, string[]>;
  /** Reactions to a gift they love / like. One bubble each; one is picked. */
  giftLoved: string[];
  giftLiked: string[];
  /** Thanks after an island quest with them. */
  thanks: string[];
  /** Encouragement when the kid still has real tasks to do today / when the day is complete. */
  cheerTodo: string[];
  cheerDone: string[];
  /** Fiesta season chats (Dec 16 – Jan 6). */
  fiesta?: string[][];
}

export interface TaskTemplate {
  title: string;
  icon: string;
  category: TaskCategory;
  effort: 1 | 2 | 3;
  timeOfDay?: 'manana' | 'tarde' | 'noche';
  schedule: TaskSchedule | { kind: 'daily' };
}

/** Las doce uvas: a month, how it is asked for, and its grape. */
export interface GrapeMonth { es: string; en: string; clues: string[]; clueEn: string }
/** A picture that a firework can draw in the sky (engine/world/fireShapes.ts paints them). */
export type FireShape =
  | 'heart' | 'hearts' | 'star' | 'flower' | 'cat' | 'smile' | 'spiral' | 'grapes' | 'moon' | 'butterfly'
  | 'book' | 'bike' | 'fish' | 'palette' | 'note' | 'cake' | 'paw' | 'ball' | 'house';
/** A wish for the year that begins, one of the cards. */
export interface GrapeWish { id: string; text: string; icon: string; fire: FireShape; task: { title: string; category: TaskCategory } }
export interface GrapesCatalog {
  /** January to December. */
  months: GrapeMonth[];
  wishes: GrapeWish[];
  /** The prizes: the hat of the first time, and the clock of another day. */
  hat: ItemId; clock: ItemId;
}

/** A set of tasks a parent adds in one tap. */
export interface Routine { id: string; name: string; desc: string; tasks: TaskTemplate[] }

export interface Catalogs {
  items: Record<ItemId, ItemDef>;
  itemList: ItemDef[];
  collections: CollectionDef[];
  npcs: Record<NpcId, NpcDef>;
  npcList: NpcDef[];
  islands: IslandMeta[];
  questTemplates: IslandQuestTemplate[];
  dialogue: Record<NpcId, NpcDialogue>;
  /** Each friend's own outfit pieces, paid at heart levels 3 and 5. */
  friendGifts: Record<NpcId, { piece1: ItemId; piece2: ItemId }>;
  /** The four team-collection pieces, in milestone order. */
  teamPieces: ItemId[];
  /** The four fiesta-collection pieces, in piñata hit-day order. */
  fiestaPieces: ItemId[];
  reyesCrown: ItemId;
  /**
   * The level-gift pieces ("Luces de Aurora"), indexed by CONFIG.levels.gifts[].piece. Optional only
   * so older fixture catalogs keep compiling; without it a level gives no gift piece.
   */
  levelGifts?: ItemId[];
  /** The three outfit pieces every new profile owns. */
  starterOutfit: ItemId[];
  /**
   * The five furniture pieces every new profile owns (docs/GAME_DESIGN.md §8b). Optional only so
   * older fixture catalogs keep compiling; the real catalog always has it.
   */
  starterFurniture?: ItemId[];
  /**
   * Where those pieces stand in a new profile's 8×8 room, in placing order (each passes
   * core/room.canPlace after the ones before it). Optional for the same reason.
   */
  starterRoom?: { item: ItemId; x: number; z: number; rot: 0 | 1 | 2 | 3; wall?: 0 | 1 }[];
  /**
   * The welcome garden (docs/GAME_DESIGN.md §8c): the pieces every player owns there (an item listed
   * n times = n copies) and where they stand, in placing order. The spots hold at every garden size
   * (the door never moves). Optional for the same reason.
   */
  starterGarden?: ItemId[];
  starterGardenSpots?: { item: ItemId; x: number; z: number; rot: 0 | 1 | 2 | 3 }[];
  /** Fixed stock of the Tiendita (seeds and treats). */
  tiendita: ItemId[];
  /** Small treasures a shaken tree may drop. */
  treeTreasures: ItemId[];
  candy: ItemId;
  /** Milestone stickers by key: 'streak14', 'faro', and `friend:<npcId>`. */
  stickers: Record<string, ItemId>;
  routines: Routine[];
  /** One-tap task ideas for the parent, by category. */
  taskSuggestions: TaskTemplate[];
  /** Suggested Premios (created inactive). */
  coupons: Omit<CouponDef, 'id' | 'active'>[];
  /**
   * The Gran Telescopio's constellations (Cumbre Estelar), in discovery order. Optional only so
   * older fixture catalogs keep compiling; without it the telescope offers nothing.
   */
  constellations?: ConstellationDef[];
  /**
   * Where the player can fish and what swims there (docs/GAME_DESIGN.md "Pesca"). Optional only so
   * older fixture catalogs keep compiling; without it nobody fishes.
   */
  fishing?: FishingSpotDef[];
  /** Las doce uvas (src/data/grapes.ts). Optional only so older fixture catalogs keep compiling. */
  grapes?: GrapesCatalog;
  /** Secretos: the hidden surprises, the rubber ducks and their prizes (src/data/secrets.ts). */
  secrets?: SecretCatalog;
  /**
   * Mora's recipe book (docs/GAME_DESIGN.md "Pociones"). Optional only so older fixture catalogs keep
   * compiling; without it nobody brews.
   */
  potions?: PotionCatalog;
  /**
   * The Biblioteca Mágica's covers and shelves. Optional only so older fixture catalogs keep
   * compiling; without it there is nothing to read.
   */
  library?: { stories: StoryMeta[]; shelves: ShelfMeta[] };
  /** "El secreto del Faro", the story told over the islands. Optional like the others: without it there is no story. */
  campaign?: Campaign;
  /** The paints of the Taller de color, in the tray's order. Optional only so older fixture catalogs keep compiling. */
  dyes?: DyeDef[];
  /** Regalos: papers, ribbons, bows and phrases (src/data/gifts.ts). Optional like the others: without it a present has no words. */
  gifts?: GiftCatalog;
  /** The frames of the Modo foto (src/data/photo.ts). Optional like the others: without it there are none. */
  photoFrames?: readonly PhotoFrameDef[];
}

/** A frame for a photo, and how it is got: from the start, by opening an island, with pearls, by ending the story, or while the holidays last. */
export interface PhotoFrameDef { id: string; name: string; en: string; from: 'start' | { island: IslandId } | { pearls: number } | 'story' | 'fiesta' }

export type PaperPattern = 'rayas' | 'lunares' | 'estrellas' | 'corazones' | 'flores' | 'olas' | 'cuadros' | 'papel_picado' | 'copos' | 'coronas';
/** A wrapping paper. Its id travels between devices and stays in saves: never rename or reuse one (ribbons and bows the same). */
export interface GiftPaper {
  id: string;
  name: string;
  /** What the speaker says ("light pink"). */
  en: string;
  pattern: PaperPattern;
  /** The ground first, then the drawing (one or two colours). */
  colors: [Hex, Hex] | [Hex, Hex, Hex];
  /** Only for the presents a parent sends: the children's wrapping table never shows it. */
  parents?: boolean;
}
export interface GiftRibbon { id: string; name: string; en: string; color: Hex }
export interface GiftBow { id: 'mono' | 'rosa' | 'rizos'; name: string; en: string }

/** Whoever a parent's present comes from ("Regalo sorpresa"). Its id travels in the letter (`from.id`) and stays in the saves. */
export interface GiftGiver {
  id: 'papas' | 'santa' | 'reyes' | 'abuelos' | 'otro';
  /** The parent's button, and who signs the letter. '' = the parent writes it. */
  name: string;
  /** "Un regalo de …" */
  of: string;
  icon: string;
  /** "… un regalo en tu puerta": what the notice says they did. */
  left: 'dejó' | 'dejaron';
  /** How it is wrapped until the parent chooses something else. */
  paper: string; ribbon: string; bow: GiftBow['id'];
  /** What the card says when the parent writes nothing, and the little drawing of the card (`GIFT_EMBLEMS`). */
  note: string; card: number;
  /** Once the child says thank you. */
  thanked: string;
  /** The day they usually come ('12-25'). */
  day?: string;
}

export interface GiftCatalog {
  papers: GiftPaper[];
  givers: GiftGiver[];
  ribbons: GiftRibbon[];
  bows: GiftBow[];
  /** What the card can say (a wrap keeps the index: add new ones at the end). */
  cards: string[];
  /** What a thank-you can say (`{cosa}` = the name of the present). */
  thanks: string[];
}

/** One paint pot (src/data/dyes.ts). */
export interface DyeDef {
  /** Its number in the saves (1..99): never change it or use it again; new colours take new numbers. */
  n: number;
  name: string;
  /** What the speaker says ("light blue"). */
  en: string;
  hex: Hex;
}

export interface PotionCatalog {
  /** The ingredients recipes ask for. */
  parts: PotionPartDef[];
  /** The book's pages, in order; `PotionRecipeDef.page` is an index here. */
  pages: PotionPageDef[];
  recipes: PotionRecipeDef[];
}

/** An ingredient: any of its finds will do ("2 conchas"). Never an animal: Mora does not cook her friends. */
export interface PotionPartDef {
  id: string;
  /** "concha" / "conchas". */
  one: string;
  many: string;
  /** "shell" / "shells". */
  english: [string, string];
  /** Finds that count as this ingredient, most common first (the first one is its picture). */
  items: ItemId[];
}

export interface PotionPageDef {
  /** "Para empezar", "Del mar"… */
  name: string;
  /** The page opens with this island. */
  island: IslandId;
  /** Given once, when every recipe of the page was brewed. */
  prize: ItemId;
}

export interface PotionRecipeDef {
  /** The potion it makes (kind 'potion'; never rename: saves are keyed by it). */
  item: ItemId;
  page: number;
  /** What goes into the cauldron, in this order. Each part appears once. */
  parts: { part: string; n: number }[];
  /** How to stir: whole turns, and to which side the spoon goes. */
  stir: { turns: number; dir: 'right' | 'left' };
  /** The magic word in English, what it means, and two other words to choose from. */
  word: { en: string; es: string; others: [{ en: string; es: string }, { en: string; es: string }] };
}

/** One fishing place: an island spot with service 'fishing' and the catches of its water. */
export interface FishingSpotDef {
  /** Id of the island spot (never rename: the day's catches are remembered under it). */
  spot: string;
  island: IslandId;
  /** Kid-facing name of the place ("Muelle", "Estanque"). */
  label: string;
  /**
   * What can be caught here and how often (relative weights). Mostly finds with tag 'pez'; a few
   * surprises (an old boot, a bottle) may ride along. At least `CONFIG.fishing.perSpot` entries.
   */
  pool: { item: ItemId; weight: number }[];
}

/**
 * One constellation of the "Constelación del día" (src/data/constellations.ts). Its Álbum entry is
 * the find item `item` (tag 'constelacion').
 */
export interface ConstellationDef {
  /** Stable id (never rename). */
  id: string;
  /** The find item recorded in the Álbum (never rename: saves are keyed by it). */
  item: ItemId;
  /** Kid name in Spanish, shown big ("El Cazador"). */
  name: string;
  /** The proper name, shown small, only when it differs ("Orión"). */
  proper?: string;
  /** The English learning name ("The Hunter"). */
  english: string;
  /** Stars as [x, y] in a 0–1 box (y down), in the order the child joins them (1 → 2 → … → n). */
  stars: [number, number][];
  /** Extra lines (pairs of star indexes) drawn when the chain is complete. */
  lines?: [number, number][];
  /** One short true fact (Spanish, at most 90 characters). */
  fact: string;
}

/** A hidden surprise (Secretos). `id` is remembered in saves as `stats['sec:<id>']`: never rename or reuse one. */
export interface SecretDef {
  id: string;
  title: string;
  /** The clue, shown in the notebook while it is not found. */
  riddle: string;
  /** What the notebook remembers once it is found (one short line). */
  line: string;
  /** Where it lives: its clue waits until this island is open (none = anywhere). */
  island?: IslandId;
  /** An item it gives the first time. */
  gift?: ItemId;
}

/** A hidden rubber duck, remembered as `stats['duck:<id>']`: never rename or reuse one. */
export interface DuckDef {
  id: string;
  name: string;
  /** What it wears (kid-facing). */
  costume: string;
  riddle: string;
  island: IslandId;
  /** Where it hides and which way it looks (radians, 0 = +z). */
  x: number;
  z: number;
  yaw: number;
  /** Lift over the ground (a duck in a shallow pool floats). */
  y?: number;
}

/** What the fountain answers to a pearl, always in this order. */
export interface WishDef {
  id: string;
  /** What the notebook card says when it is over (kid-facing). */
  line: string;
  /** The pearl comes back. */
  back?: boolean;
  /** Something for the Mochila. */
  item?: ItemId;
}

export interface SecretCatalog {
  secrets: SecretDef[];
  ducks: DuckDef[];
  wishes: WishDef[];
  /** The prize for every secret, and for every duck. */
  prizes: { secrets: ItemId; ducks: ItemId };
  /** The secret that is counted in boots, and what a boot is. */
  boots: { secret: string; item: ItemId };
}

// ───────────── La abejita que deletrea (src/data/beeWords.ts) ─────────────

export interface BeeWord {
  /** As it is spelled, lower case, letters only. It is also what the voice says. */
  w: string;
  /** What it means. */
  es: string;
  /** Its picture: a name of LESSON_THINGS. */
  is: string;
}

export interface BeeLevel {
  level: number;
  /** On the jar's label, up to 22 letters. */
  name: string;
  /** One line for the list, up to 60 letters: what to listen for. */
  tip: string;
  words: BeeWord[];
  /** Letters a child mixes up here, the likeliest first: they become the wrong flowers. */
  near: string;
  /** The letters are printed faintly in the cells (only to match them). */
  ghost?: true;
}
