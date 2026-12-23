/**
 * Shimu — shared data model (the contract between core logic, UI, engine and content).
 *
 * Rules for everything in this file:
 *  - Pure types and constants only. No imports from three, preact or the DOM.
 *  - Everything in `SaveFile` must be plain JSON (no Date, Map, Set, undefined-in-arrays).
 *  - Identifiers are English; player-facing text is Spanish and lives in catalogs / content.
 *  - Never rename or repurpose a persisted field without adding a migration (core/save/migrations.ts).
 */

// ───────────────────────────── primitives ─────────────────────────────

export type ProfileId = string;
export type TaskId = string;
export type QuestId = string;
export type ItemId = string;
export type NpcId = string;
export type IslandId = string;
export type CouponId = string;
export type PackId = string;
/** Local calendar day "YYYY-MM-DD" (the day rolls over at `FamilyOptions.dayStartHour`). */
export type DayKey = string;
/** "#RRGGBB" */
export type Hex = string;
/** Epoch milliseconds. */
export type Ms = number;

export type Lang = 'es' | 'en';

export interface Vec2 { x: number; z: number }

// ───────────────────────────── save root ─────────────────────────────

export const SAVE_VERSION = 9;

export interface SaveFile {
  v: number;
  createdAt: Ms;
  updatedAt: Ms;
  deviceId: string;
  family: Family;
  profiles: Record<ProfileId, Profile>;
  /** Display order of profiles. */
  order: ProfileId[];
  activeProfile: ProfileId | null;
  settings: DeviceSettings;
  /** The family cloud (docs/FAMILY_CLOUD.md §3). Absent = not linked: today's game, no network. Never leaves the device. */
  cloud?: CloudState;
}

// ───────────────────────────── family cloud (docs/FAMILY_CLOUD.md) ─────────────────────────────

/** What the server had for one player, as last seen by this device. */
export interface CloudSeen {
  /** Server revision of the player's row. */
  rev: number;
  /** When that revision was written, converted to this device's clock (server `at` + (device now − server now)). */
  at: Ms;
  /** Device id that wrote that revision. */
  device: string;
  /** Fingerprint of our last upload of this player (local players only). */
  sum?: string;
}

export interface CloudState {
  /** The family code, normalized (10 characters). Shown only in the parent area; never logged. */
  code: string;
  /** Players played here; every other profile is a copy (read-only, replaced by the server's version). */
  local: ProfileId[];
  /**
   * This device's id for the family (`device` of every upload), made fresh by each link or join, so
   * a save copied to another device with a backup code never passes for this one. Optional: absent
   * = `SaveFile.deviceId`.
   */
  device?: string;
  /** Revision of the family document last merged. */
  docRev: number;
  /** Its text (base of the next three-way merge; '' before the first). */
  docBase: string;
  seen: Record<ProfileId, CloudSeen>;
  /** Messages for copies, until their device confirms them. */
  outbox: CloudCommand[];
  /** Players a parent deleted here; the server still has to hear it. */
  removed: ProfileId[];
  /** Local progress set aside by a move (§5.4): `data` = the packed player text. */
  parked: Record<ProfileId, { at: Ms; data: string }>;
  lastSyncAt: Ms | null;
  /** 'update': the family uses a newer save version; 'gone': the code is unknown to the server. */
  problem: null | 'update' | 'gone';
  /**
   * Players the last pull saw listed (not deleted) whose data has not arrived yet. Their place in
   * the family document's roster order is kept until it does. Optional: absent = none.
   */
  pending?: ProfileId[];
}

export interface CloudCommand { id: string; to: ProfileId; at: Ms; sent: boolean; body: CommandBody }

/** A message for a player who lives on another device (§6). Sent as `JSON.stringify(body)`. */
export type CommandBody =
  | { t: 'approve'; quests: QuestId[]; approve: boolean }
  | { t: 'coupon'; instance: string }
  | { t: 'letter'; letter: Letter }
  | { t: 'bonus'; stars: number; note?: string }
  | { t: 'profile'; name?: string; avatar?: AvatarSpec; stage?: ProfileStage }
  /** A parent changed the player's study plan (`setStudyPlan`): the same patch, applied where the player lives. */
  | { t: 'study'; packs?: Record<PackId, 'all' | string[]>; sessionsPerDay?: number; questionsPerSession?: number; now?: Record<PackId, boolean>; boost?: SubjectId | 'none'; boostLessons?: 1 | 2 };

export interface DeviceSettings {
  sfxVolume: number;      // 0..1
  musicVolume: number;    // 0..1
  voice: boolean;         // read-aloud (TTS) enabled
  voiceRate: number;      // 0.7..1.2
  quality: 'auto' | 'low' | 'medium' | 'high';
  reducedMotion: boolean;
  haptics: boolean;
  /** UI hints already shown on this device (tutorial tips). */
  seenTips: Record<string, true>;
}

// ───────────────────────────── family (parent side) ─────────────────────────────

export interface Family {
  /** 4-digit kid gate. null = not set yet (parent area asks to create one). */
  pin: string | null;
  setupDone: boolean;
  options: FamilyOptions;
  tasks: Record<TaskId, TaskDef>;
  coupons: Record<CouponId, CouponDef>;
  team: TeamState;
  remote: RemoteState;
}

export interface FamilyOptions {
  /** New life tasks need a parent's OK before paying out. */
  approvalDefault: boolean;
  /** "Pasar" uses per day and profile. */
  dailyPasses: number;
  /** Hour (0-6) at which a new day starts. */
  dayStartHour: number;
  quietHours: { enabled: boolean; from: string; to: string }; // "HH:MM" local
  /** Show the 0-10 grade to the child after a toma de lección (parents always see it). */
  showGradeToChild: boolean;
  /** Daily cap of study quests that pay stars (extra practice still allowed, pays pearls only). */
  maxStudyQuestsPerDay: number;
  /** Goals a 'grande' player adds for themself ("Mis metas") wait for a parent's OK before paying. */
  selfTasksNeedApproval: boolean;
  /** Cuentos de Lunaria: who is who in the family's own stories (v9). Absent = the book's own names. */
  storyFamily?: StoryFamily;
}

/** Who a heroine is: a player of this family, or only a name (she plays on a device that is not linked). */
export type Heroine = { id: ProfileId } | { name: string };

/**
 * The people of the Cuentos de Lunaria, as the family named them in Zona de papás. The names live only
 * here, in the family's own save: the stories in the repository say {a}, {b}, {bro}… Absent parts keep
 * the book's own name.
 */
export interface StoryFamily {
  /** The twin who climbs trees; the twin who keeps pretty words; the older cousin with the long braid. */
  a?: Heroine; b?: Heroine; c?: Heroine;
  /** The older brother, the dad, the mom, the crystal fox's new name and the boy of the mirrors. */
  bro?: string; pa?: string; ma?: string; fox?: string; boy?: string;
}

/** One heroine, decided: a player (with their look), only a name, or nobody (`name` ''). */
export interface HeroineView { id: ProfileId | null; name: string; avatar: AvatarSpec | null; outfit: EquippedOutfit }
/** `StoryFamily` decided (src/core/selectors.ts `storyFamily`). Names are '' where the book's own name stays. */
export interface StoryFamilyView { a: HeroineView; b: HeroineView; c: HeroineView; bro: string; pa: string; ma: string; fox: string; boy: string }

export type TaskCategory = 'hogar' | 'estudio' | 'lectura' | 'cuerpo' | 'familia' | 'creatividad' | 'habito' | 'otro';

export type TaskSchedule =
  | { kind: 'once'; day: DayKey }
  | { kind: 'daily' }
  | { kind: 'weekly'; weekdays: number[] }; // 0 = Sunday … 6 = Saturday

/** A real-life task defined by the parent (or received through the remote channel). */
export interface TaskDef {
  id: TaskId;
  title: string;
  note?: string;
  icon: string;                       // icon id from ui/icons
  category: TaskCategory;
  assignees: ProfileId[] | 'all';
  schedule: TaskSchedule;
  /** 1 = quick (2 min), 2 = normal, 3 = big effort. Drives the reward. */
  effort: 1 | 2 | 3;
  needsApproval: boolean;
  active: boolean;
  timeOfDay?: 'manana' | 'tarde' | 'noche';
  startDay?: DayKey;
  endDay?: DayKey;
  createdAt: Ms;
  /** 'self' = a goal a 'grande' player added for themself (always assigned to that one player). */
  source: 'parent' | 'template' | 'remote' | 'self';
}

/** A real-life treat the parent offers; kids buy it with pearls, the parent delivers it. */
export interface CouponDef {
  id: CouponId;
  title: string;
  icon: string;
  price: number;          // pearls
  active: boolean;
  /** Max purchases per profile per week (0 = unlimited). */
  weeklyLimit: number;
}

export interface CouponInstance {
  id: string;
  couponId: CouponId;
  title: string;
  boughtAt: Ms;
  status: 'pending' | 'delivered';
  deliveredAt?: Ms;
}

export interface TeamState {
  /** Team-goal milestone ids already celebrated/claimed, per profile (each twin claims their copy). */
  claimed: Record<ProfileId, string[]>;
}

export interface RemoteState {
  /** Ids of remote tasks/letters already imported (so they are not re-added if the parent deletes them). */
  applied: string[];
  lastFetchAt: Ms | null;
}

// ───────────────────────────── profile (one child) ─────────────────────────────

/**
 * How a player plays. 'peque' (about 5–9): a new reader, things are read aloud and kept very simple.
 * 'grande' (10 and up): more of a to-do list; may add their own goals ("Mis metas").
 * Only the band is stored, never an age.
 */
export type ProfileStage = 'peque' | 'grande';

export const PROFILE_STAGES: readonly ProfileStage[] = ['peque', 'grande'];

export interface Profile {
  id: ProfileId;
  name: string;
  createdAt: Ms;
  stage: ProfileStage;
  avatar: AvatarSpec;
  outfit: EquippedOutfit;
  savedOutfits: SavedOutfit[];
  wallet: Wallet;
  xp: number;
  level: number;
  inventory: Record<ItemId, number>;
  /** Items obtained and not yet looked at (drives "nuevo" dots). */
  fresh: ItemId[];
  boxes: BoxInstance[];
  islands: { unlocked: IslandId[]; visited: IslandId[] };
  day: DayState;
  history: Record<DayKey, DaySummary>;
  streak: StreakState;
  friends: Record<NpcId, FriendState>;
  mailbox: Letter[];
  coupons: CouponInstance[];
  study: StudyPlan;
  learning: LearningState;
  world: WorldState;
  album: AlbumState;
  collectionsClaimed: string[];
  story: StoryState;
  stats: Record<string, number>;
  /** Mi mascota: absent until the player chooses an egg. */
  pet?: PetState;
  /** Pociones de Mora: absent until the player brews the first one. */
  potions?: PotionState;
  /** Biblioteca Mágica: absent until the first story is finished or a runaway book is caught. */
  library?: LibraryState;
  /** Aventuras: island quest template id → the last day it was offered (least recent comes first; v4). */
  questSeen: Record<string, DayKey>;
  /**
   * Ids of family-cloud commands already applied to this player (newest last, capped at
   * CONFIG.cloud.receivedMax); also `feed:letter:<id>` for remote-feed letters received on a linked
   * device. Travels with the uploaded data, so a new device knows what the data already contains.
   */
  received: string[];
}

export type SpeciesId = 'gatito' | 'conejito' | 'osito' | 'zorrito' | 'ajolote' | 'perrito' | 'panda' | 'unicornio';

export const SPECIES: readonly SpeciesId[] = ['gatito', 'conejito', 'osito', 'zorrito', 'ajolote', 'perrito', 'panda', 'unicornio'];

/** Species only friends (NPCs) can be. They share the critter rig with the player species. */
export type NpcSpeciesId = 'tortuga' | 'castor' | 'petirrojo' | 'capibara' | 'mapache' | 'pelicano' | 'colibri' | 'borreguito' | 'zorrillo' | 'armadillo';
/** Species only pets can be (Mi mascota). Small critters on the same rig; one hatches from each kind of egg. */
export type PetSpeciesId = 'pollito' | 'dragoncito' | 'pinguinito' | 'ranita';
export const PET_SPECIES: readonly PetSpeciesId[] = ['pollito', 'dragoncito', 'pinguinito', 'ranita'];
export type AnySpeciesId = SpeciesId | NpcSpeciesId | PetSpeciesId;

export interface AvatarSpec {
  species: SpeciesId;
  /** Main fur colour. */
  fur: Hex;
  /** Belly / muzzle / inner-ear colour. */
  belly: Hex;
  /** Accent (gills, horn, tail tip, paw pads). */
  accent: Hex;
  eyes: 'dot' | 'oval' | 'sparkle' | 'sleepy';
  /** Optional marking set understood by the species builder (e.g. "stripes", "socks", "patch"). */
  marking?: string;
}

/** A critter look for any species (players are limited to `AvatarSpec`). */
export interface CritterLook extends Omit<AvatarSpec, 'species'> { species: AnySpeciesId; /** A pet: 0 just hatched, 1 growing, 2 grown (absent = 1). */ stage?: number }

export type OutfitSlot = 'head' | 'face' | 'neck' | 'body' | 'back' | 'hand' | 'feet' | 'ride';

/** What a pet needs (Mi mascota): Pancita, Limpieza, Alegría. */
export type PetNeed = 'food' | 'clean' | 'fun';
export const PET_NEEDS: readonly PetNeed[] = ['food', 'clean', 'fun'];
/** The slots a pet can wear something in. */
export const PET_SLOTS: readonly OutfitSlot[] = ['head', 'face', 'neck'];
/** Tricks a pet learns as Cariño grows. */
export type PetTrick = 'spin' | 'dance';

/**
 * What a potion does to its player for a while. It only changes how the player looks and moves on the
 * islands (drawn by src/engine/world/potion.ts): never what anything costs, pays or needs.
 */
export type PotionEffect =
  | 'bubbles' | 'tiny' | 'swift' | 'giant' | 'rainbow' | 'flowers'
  | 'butterflies' | 'glow' | 'cloud' | 'snow' | 'colors' | 'stars';

/** Pociones de Mora (rules in src/core/potions.ts, recipes in src/data/potions.ts). The bottles themselves are items in the Mochila. */
export interface PotionState {
  /** How many of each potion were ever brewed: the recipe book. */
  made: Record<ItemId, number>;
  /** The potion working now; one at a time. Over once `until` passed. */
  on: { item: ItemId; until: Ms } | null;
  /** Pages of the recipe book whose prize was paid (indexes). */
  prizes: number[];
  /** Brews that already paid XP on a day. */
  paid: { day: DayKey; n: number } | null;
}

export interface StoryRead {
  /** Times finished. */
  n: number;
  /** Day it was last finished. */
  last: DayKey;
  /** Questions right at the first try the last time, and how many there were. */
  right: number;
  of: number;
}

/** Biblioteca Mágica (rules in src/core/library.ts, covers in src/data/stories). */
export interface LibraryState {
  read: Record<string, StoryRead>;
  /** Runaway books already caught: they live on the shelf now. */
  caught: string[];
  /** Day the last runaway book was caught: the next one flies off tomorrow. */
  caughtDay: DayKey | null;
  /** Shelves whose prize was paid. */
  prizes: string[];
  /** Stories paid again today (re-reading). */
  again: { day: DayKey; ids: string[] } | null;
  /** Stories in chapters left halfway (v9): gone when the story is finished. */
  marks: Record<string, StoryMark>;
  /** Cine Luciérnaga (v9; films seen are in `read`): the last new film finished and its day. The next one is tomorrow's. */
  premiere: { day: DayKey; id: string } | null;
  /** Films paid again today (counted apart from `again`). */
  rewatched: { day: DayKey; ids: string[] } | null;
}

export interface StoryMark {
  /** Page (from 1) to go on from. */
  page: number;
  /** Chapters finished so far (0 … chapters − 1): they were paid, if it was the first reading. */
  done: number;
  /** Questions right at the first try so far, and how many were asked. */
  right: number; of: number;
}

/** A player's pet (rules in src/core/pet.ts, looks in src/data/pets.ts). */
export interface PetState {
  species: PetSpeciesId;
  /** Colour variant of the species: an index into its looks. */
  variant: number;
  /** '' until the player names it. */
  name: string;
  /** 'egg' until it hatches. */
  stage: 'egg' | 'pet';
  /** Egg: how many quests the player had completed when the egg was chosen (it hatches some quests later). */
  eggFrom: number;
  /** The game day it hatched. */
  born?: DayKey;
  /** Needs (0..100) as they were at `at`; they go down with real time. */
  needs: Record<PetNeed, number>;
  at: Ms;
  /** Cariño: points earned by caring. Only goes up. */
  bond: number;
  /** What it wears: items the player owns, in `PET_SLOTS`. */
  outfit: EquippedOutfit;
  /** Care counted on game day `day` (limits what gives Cariño; a new day starts from zero). */
  today: { day: DayKey; feed: number; bath: number; play: number; pat: number; gift: boolean };
}

export const OUTFIT_SLOTS: readonly OutfitSlot[] = ['head', 'face', 'neck', 'body', 'back', 'hand', 'feet', 'ride'];

export type EquippedOutfit = Partial<Record<OutfitSlot, ItemId>>;

export interface SavedOutfit { name: string; outfit: EquippedOutfit }

export interface Wallet {
  pearls: number;
  /** Lifetime effort stars (never spent). */
  stars: number;
}

export interface StreakState {
  current: number;
  best: number;
  lastDay: DayKey | null;
  /** Freezes available (auto-used on a missed day). */
  freezes: number;
  /** Day the weekly freeze was last granted. */
  lastFreezeGrant: DayKey | null;
}

export interface FriendState {
  points: number;
  level: number;
  met: boolean;
  lastTalkDay: DayKey | null;
  lastGiftDay: DayKey | null;
  /** Dialogue beats already seen (ids from the NPC's dialogue set). */
  seen: string[];
  /**
   * Keys (`lineKey`) of the daily / fiesta lines heard in the current round, oldest first; the last
   * one is the most recent. A line is not repeated until every line of the pool was heard (v4).
   */
  heard: string[];
  /** The day the last entry of `heard` was picked (later talks that day repeat it). */
  heardDay: DayKey | null;
}

export interface Letter {
  id: string;
  from: { kind: 'parent' | 'npc' | 'twin' | 'system'; id?: string; name: string };
  title: string;
  body: string;
  gift?: Reward;
  sentAt: Ms;
  read: boolean;
  claimed: boolean;
  /** A present from another player, still in its paper until it is claimed (core/gifts.ts). Without it: any other letter. An older build drops it and shows a letter with a gift. */
  wrap?: GiftWrap;
  /** It has not arrived yet: it comes when the player's day is this one (core/surprise.ts), and until then nobody hears of it. */
  day?: DayKey;
}

/** How a present is wrapped: ids of src/data/gifts.ts (one this build does not know shows as the first), and which phrase its card carries. */
export interface GiftWrap { paper: string; ribbon: string; bow: string; card: number }

export interface AlbumState {
  /** Times each find (shell, bug, fish…) was collected. */
  finds: Record<ItemId, number>;
  stickers: string[];
}

export interface StoryState {
  introDone: boolean;
  /** Tutorial / story beats completed. */
  beats: Record<string, true>;
}

export interface WorldState {
  island: IslandId;
  pos: Vec2;
  /** spawnId → day it was last collected (finds respawn daily). */
  collected: Record<string, DayKey>;
  /** plotId → plant. */
  plants: Record<string, PlantState>;
  room: RoomState;
  /** "Mi jardín": the player's own place outdoors, decorated like the room (`outdoor: true`). */
  garden: RoomState;
  flags: Record<string, number | string | boolean>;
}

export interface PlantState { seed: ItemId; plantedDay: DayKey; wateredDay: DayKey | null; stage: number }

/** Which of a player's two places: inside the house, or "Mi jardín". */
export type HomePlace = 'house' | 'garden';

/**
 * The inside of a player's casita: a square room of `size` × `size` cells (CONFIG.room.cell world
 * units each). Cell (0,0) is the back corner where the two visible walls meet; +x runs along wall 0,
 * +z along wall 1 (toward the camera on each side).
 *
 * "Mi jardín" has the same shape with `outdoor: true`: a fence runs along wall 0 and wall 1 (the
 * house stands behind wall 1, its door at CONFIG.garden.doorFrom), nothing hangs, and pieces that
 * live outdoors (`FurnitureSpec.outdoor`) may stand there and only there.
 */
export interface RoomState {
  /** Cells per side: one of CONFIG.room.sizes (grows with "Ampliar mi casita"); outdoors one of CONFIG.garden.sizes (grows with the house). */
  size: number;
  /** Wallpaper item (kind 'wall'); outdoors the fence (kind 'fence'); null = the plain default one. */
  wall: ItemId | null;
  /** Floor item (kind 'floor'); outdoors the ground (kind 'ground'); null = the plain default one. */
  floor: ItemId | null;
  placed: PlacedFurniture[];
  /** This is the garden, not the inside of the house. */
  outdoor?: true;
}

/**
 * A piece standing in the room.
 *  - On the floor (furniture kinds 'floor', 'rug', 'surface'): `x`,`z` = the cell of the footprint's
 *    corner nearest (0,0); the footprint is `w`×`d` cells, swapped when `rot` is odd; the model is
 *    turned `rot` quarter turns about the footprint's centre. A 'surface' piece standing on a piece
 *    with a `top` uses the cell it stands over.
 *  - On a wall (kind 'wallhang'): `wall` 0 = the wall along +x (at z = 0), 1 = the wall along +z
 *    (at x = 0); `x` = the first cell it covers along that wall; `z` and `rot` are 0.
 */
export interface PlacedFurniture { uid: string; item: ItemId; x: number; z: number; rot: 0 | 1 | 2 | 3; wall?: 0 | 1 }

// ───────────────────────────── rewards / economy ─────────────────────────────

export interface ItemGrant { item: ItemId; qty: number }

export type BoxTier = 'small' | 'medium' | 'big';

export interface Reward {
  pearls?: number;
  stars?: number;
  xp?: number;
  items?: ItemGrant[];
  boxes?: BoxTier[];
  friendship?: { npc: NpcId; points: number };
}

export interface BoxInstance { id: string; tier: BoxTier; source: string; at: Ms }

export interface BoxLoot { tier: BoxTier; pearls: number; items: ItemGrant[]; duplicatesConverted: ItemGrant[] }

/** Why a reward was given (drives toasts, stats and the parent log). */
export type RewardReason =
  | 'quest_life' | 'quest_study' | 'quest_island' | 'day_complete' | 'level_up' | 'streak'
  | 'collection' | 'friend' | 'find' | 'sell' | 'box' | 'letter' | 'team_goal' | 'daily_gift' | 'parent' | 'other';

// ───────────────────────────── quests ─────────────────────────────

export type QuestKind = 'life' | 'study' | 'island';
export type QuestStatus = 'open' | 'pending' | 'done' | 'passed' | 'rejected';
export type StudyMode = 'learn' | 'review' | 'exam';
export type SubjectId = 'ingles' | 'mate' | 'espanol' | 'ciencias' | 'otros';

interface QuestBase {
  id: QuestId;
  day: DayKey;
  kind: QuestKind;
  title: string;
  subtitle?: string;
  icon: string;
  status: QuestStatus;
  reward: Reward;
  order: number;
  doneAt?: Ms;
}

export interface LifeQuest extends QuestBase {
  kind: 'life';
  taskId: TaskId;
  category: TaskCategory;
  effort: 1 | 2 | 3;
  needsApproval: boolean;
  /** Came from the player's own goal (task source 'self'): never auto-approved, a parent must answer. */
  self?: true;
}

export interface StudyQuest extends QuestBase {
  kind: 'study';
  subject: SubjectId;
  packId: PackId;
  /** Skills ("packId/unitId/skillId" refs) the session draws from. */
  skills: string[];
  mode: StudyMode;
  questions: number;
  /** Teacher NPC who gives the session. */
  npc: NpcId;
  result?: SessionResult;
}

export type IslandGoal =
  | { type: 'collect'; tag: string; count: number }        // collect finds with a tag (e.g. "concha")
  | { type: 'deliver'; item: ItemId; npc: NpcId }
  | { type: 'talk'; npcs: NpcId[] }
  | { type: 'water'; count: number }
  | { type: 'shake'; count: number }
  | { type: 'visit'; spot: string }
  | { type: 'emote'; npc: NpcId }
  | { type: 'wear'; slot?: OutfitSlot }
  | { type: 'decorate' }                                    // put any piece of furniture in your room
  | { type: 'visit_home' }                                  // visit a sibling's casita
  | { type: 'brew'; count: number }                         // brew potions at Mora's cauldron
  | { type: 'story'; count: number }                        // finish stories in the Biblioteca Mágica
  | { type: 'book'; count: number }                         // catch a runaway book
  | { type: 'film'; count: number }                         // watch films at the Cine Luciérnaga
  | { type: 'race'; right: number }                         // finish a race of the Carrera de Planetitas with at least this many right answers
  /** Keep a photo in the Álbum: any, or one with that company, at night, or on that island. */
  | { type: 'photo'; with?: 'friend' | 'group' | 'pet' | 'sibling'; night?: true; island?: IslandId };

export interface IslandQuest extends QuestBase {
  kind: 'island';
  template: string;
  island: IslandId;
  goal: IslandGoal;
  progress: number;
  target: number;
  npc?: NpcId;
}

export type Quest = LifeQuest | StudyQuest | IslandQuest;

export interface DayState {
  day: DayKey;
  quests: Quest[];
  passesUsed: number;
  /** "Día completo" celebrated and paid. */
  completeClaimed: boolean;
  dailyGiftClaimed: boolean;
  /** Extra free-practice sessions done today (pay pearls only). */
  extraSessions: number;
  /** Pearls earned by selling to Tito today (capped by CONFIG.prices.sellPearlsPerDay; v5). */
  soldPearls: number;
}

export interface DaySummary {
  lifeDone: number;
  lifeTotal: number;
  studyDone: number;
  studyTotal: number;
  islandDone: number;
  stars: number;
  pearls: number;
  minutes: number;
  complete: boolean;
}

// ───────────────────────────── learning content (packs) ─────────────────────────────

/** Something the app can say aloud. */
export interface Speak { text: string; lang: Lang }

/** A small picture built in code (no image files). */
export type Visual =
  | { kind: 'emoji'; value: string }
  | { kind: 'text'; value: string }
  | { kind: 'clock'; h: number; m: number }
  | { kind: 'fraction'; shape: 'circle' | 'bar' | 'square'; parts: number; filled: number }
  | { kind: 'dots'; rows: number; cols: number }
  | { kind: 'numberline'; min: number; max: number; step: number; mark?: number }
  /**
   * A sum or subtraction written the school way: one number under the other, a column per place
   * value (C D U). `solved` also shows the answer and the little carried / borrowed numbers
   * (for teach cards); without it the answer row is empty.
   */
  | { kind: 'column'; op: 'add' | 'sub'; a: number; b: number; solved?: boolean }
  | { kind: 'icon'; id: string }
  /** One thing, animal or friend as a small 3D picture, by its name in `LESSON_THINGS` (src/data/lessonThings.ts). */
  | { kind: 'thing'; is: string }
  /** A whole 3D scene of the pack (`ContentPack.pictures`). */
  | { kind: 'picture'; id: string }
  /**
   * A week for always / usually / sometimes / never: `on` = the days it is done (0 = Sunday … 6 = Saturday),
   * `is` = what is done (a name of `LESSON_THINGS`).
   */
  | { kind: 'week'; on: number[]; is: string };

// ── 3D pictures of the study packs (src/engine/lesson/ draws them; docs/CONTENT_FORMAT.md says how to write one) ──

/** Where a picture happens. */
export type PicturePlace =
  | 'park' | 'forest' | 'farm' | 'beach' | 'street' | 'bedroom' | 'living' | 'kitchen' | 'classroom' | 'stage' | 'map' | 'plain' | 'bathroom' | 'snow';

/** What a character does in a picture (its pose, its face and, for most, what it holds). */
export type PictureAct =
  | 'stand' | 'wave' | 'cheer' | 'point' | 'walk' | 'run' | 'jump' | 'sit' | 'sleep' | 'think' | 'sad' | 'angry' | 'laugh' | 'surprise'
  | 'read' | 'write' | 'paint' | 'sing' | 'dance' | 'guitar' | 'drum' | 'eat' | 'drink' | 'kick' | 'catch' | 'swim' | 'fish' | 'water' | 'kite'
  | 'photo' | 'phone' | 'carry' | 'climb' | 'cook' | 'raise' | 'clap' | 'listen' | 'shh' | 'brush' | 'wash'
  | 'yawn' | 'scared' | 'hungry' | 'look' | 'draw' | 'play' | 'me';

/**
 * Units: a character is about 1 tall. A picture shows x −4 (left) … 4 (right) and z −2 (back) … 2 (front);
 * y is the height from the floor.
 */
export interface PictureThing {
  /** Its name in `LESSON_THINGS`. */
  is: string;
  x: number; z: number; y?: number;
  /** Stands on another thing of the picture, by its name (`table`) or, when there are several, `table#2`; x and z then count from its middle. */
  on?: string;
  /** Degrees; 0 = its front looks at the reader. */
  turn?: number;
  /** Times its usual size. */
  size?: number;
  /** Animals: what it is doing (standing when left out). */
  how?: 'sleep' | 'sit' | 'eat';
  /** Main colour, for things that can be of several colours ("the red ball"). */
  color?: Hex;
  /** A little sign over it: a word, or a number. */
  label?: string;
}
export interface PictureActor {
  /** One of the children of the lessons (`LESSON_KIDS`), an island friend's id, or 'you' (the player's own character). */
  who: string;
  x: number; z: number; y?: number;
  on?: string;
  turn?: number;
  does?: PictureAct;
  /** Held in the hand instead of what the act brings: a name of `LESSON_THINGS` that can be held. */
  holds?: string;
  size?: number;
  label?: string;
}
export interface PictureSpec {
  id: string;
  /** One sentence in English that says what is in it (for screen readers, and for whoever checks the pack). */
  alt: string;
  place: PicturePlace;
  time?: 'day' | 'sunset' | 'night';
  /** Written on the classroom's board, over the stage or on the park's sign. */
  sign?: string;
  things?: PictureThing[];
  cast?: PictureActor[];
  /** Where the camera looks (x, y, z), how near (1 = the whole scene … 2) and from how high (degrees, 12–70). */
  view?: { x?: number; y?: number; z?: number; zoom?: number; high?: number };
}

export interface Choice { text?: string; visual?: Visual; say?: Speak }
export type ChoiceLike = string | Choice;

interface QuestionBase {
  /** Unique inside the pack. Stable forever (mastery is keyed by it). */
  id: string;
  /** Instruction / question shown to the child. */
  prompt: string;
  /** Language the prompt is written in (for read-aloud). Defaults to the pack's `promptLang`. */
  lang?: Lang;
  /** Audio stimulus (e.g. the English word to listen to). Played automatically when `autoSay`. */
  say?: Speak;
  autoSay?: boolean;
  visual?: Visual;
  hint?: string;
  /** Shown after a miss: the why. */
  explain?: string;
  /** 1 easy … 3 hard. */
  level?: 1 | 2 | 3;
  tags?: string[];
  /** Id of a text in `ContentPack.passages` this question is about (shown above the question). */
  passage?: string;
  /** It asks for the word that goes in gap `{gap}` of its passage (the text is shown with that gap open). */
  gap?: number;
}

/**
 * A short text several questions are about: a reading, a dialogue, a word problem's story. With numbered gaps in
 * its text (`I {1} a dog.`) it is a sheet to complete: one 'mcq' question per gap (`Question.gap`).
 */
export interface Passage {
  id: string; title?: string; text: string; lang?: Lang; visual?: Visual;
  /** 'chat': each line is `Name: what they say`, shown as speech bubbles (names of `LESSON_KIDS` and island friends have their face). 'note': a note or a message on paper. */
  style?: 'chat' | 'note';
}

export interface McqQuestion extends QuestionBase { type: 'mcq'; options: ChoiceLike[]; answer: number; shuffle?: boolean }
export interface TrueFalseQuestion extends QuestionBase {
  type: 'tf'; answer: boolean;
  /** 'yes': the two cards say Yes and No (Sí / No) instead of True and False. */
  words?: 'yes';
}
export interface MatchQuestion extends QuestionBase { type: 'match'; pairs: { left: ChoiceLike; right: ChoiceLike }[] }
export interface OrderQuestion extends QuestionBase { type: 'order'; tokens: string[]; distractors?: string[] }
export interface FillQuestion extends QuestionBase {
  type: 'fill';
  /** Text with one or more "___" blanks. */
  text: string;
  /** Accepted answers per blank. */
  answers: string[][];
  /** If given, the child taps words from this bank; otherwise types. */
  bank?: string[];
}
export interface SpellQuestion extends QuestionBase { type: 'spell'; word: string; extraLetters?: number }
export interface NumberQuestion extends QuestionBase { type: 'number'; answer: number; unit?: string }
export interface SortQuestion extends QuestionBase { type: 'sort'; groups: { label: string; items: ChoiceLike[] }[] }
export interface MemoryQuestion extends QuestionBase { type: 'memory'; pairs: { a: ChoiceLike; b: ChoiceLike }[] }

export type Question =
  | McqQuestion | TrueFalseQuestion | MatchQuestion | OrderQuestion | FillQuestion
  | SpellQuestion | NumberQuestion | SortQuestion | MemoryQuestion;

export type QuestionType = Question['type'];

/** A teaching card shown before first practice ("Descubre"). */
export interface TeachCard {
  title?: string; text: string; lang?: Lang; say?: Speak; visual?: Visual; example?: string;
  /** The words it teaches, each with its picture and its meaning: a tile that says it when it is touched. */
  words?: TeachWord[];
  /** How many of them side by side on a phone (2, 3 or 4), when they come in pairs or in columns; left out, the card decides. */
  perRow?: number;
}
export interface TeachWord {
  /** In the language of the lesson; `means`: the same in the language of the explanations. */
  text: string; means?: string;
  visual?: Visual;
  /** How it is read, when its letters are not enough ("T-shirt"). */
  say?: string;
}

/** Procedural exercise families. Each enumerates a finite set of facts with stable ids. */
export type GeneratorSpec =
  | { kind: 'times_table'; id: string; tables: number[]; max?: number; forms?: ('product' | 'missing' | 'groups')[] }
  | { kind: 'add_sub'; id: string; op: 'add' | 'sub' | 'mixed'; max: number; carry?: boolean }
  | { kind: 'clock'; id: string; lang: Lang; step: 60 | 30 | 15 | 5; ask?: ('read' | 'choose_clock')[] }
  | { kind: 'fraction'; id: string; denominators: number[]; shapes?: ('circle' | 'bar' | 'square')[] }
  | { kind: 'number_words'; id: string; lang: Lang; min: number; max: number }
  | { kind: 'compare'; id: string; max: number }
  /**
   * Sums or subtractions of two numbers with `digits` digits each, shown in columns. `regroup`
   * (default true): every fact needs carrying / borrowing ("de transformación"); false: none does.
   */
  | { kind: 'column_op'; id: string; op: 'add' | 'sub'; digits: 2 | 3; regroup?: boolean }
  /** Number series counting on by `step` ("de 5 en 5"), with every number ≤ `max`. */
  | { kind: 'series'; id: string; step: number; max: number };

export interface Skill {
  id: string;
  title: string;
  /** One line the parent sees ("Verbo to be en afirmativo"). */
  goal?: string;
  teach?: TeachCard[];
  items?: Question[];
  generators?: GeneratorSpec[];
}

export interface Unit { id: string; title: string; description?: string; skills: Skill[] }

export interface ContentPack {
  id: PackId;
  /** Bump when items change; item ids must stay stable. */
  version: number;
  title: string;
  subject: SubjectId;
  /** Language prompts are written in. */
  promptLang: Lang;
  /** Language being learned / of the answers (for TTS of options when not specified). */
  targetLang: Lang;
  grade?: string;
  description?: string;
  icon?: string;
  color?: Hex;
  /** Who it is written for: a play style, or everyone (default 'all'). */
  audience?: ProfileStage | 'all';
  /**
   * Offered automatically: the first time a player it fits meets this pack, it is added to their
   * study plan. A parent can turn it off (the plan then keeps it as `[]`, so it is not offered again).
   */
  default?: boolean;
  /**
   * School work moves on faster than brand-new material (LEARNING_CONFIG `…School` numbers): one lesson
   * opens a skill and reviews keep bringing fresh exercises. 'repaso': the child already saw it (a holiday
   * review), so every lesson brings the next skill while one is left to open, two when the lesson before
   * went well. 'clase': the class is on it now (a book just begun): one lesson to learn, one to practise.
   * Unset: the pace for brand-new material.
   */
  pace?: 'repaso' | 'clase';
  /**
   * It waits its turn: while that other pack is in the player's plan and still has a skill to open, no lesson
   * of this one is dealt (the book that comes next, after the review of the one before).
   */
  after?: PackId;
  /** Texts that questions point at with `passage`. */
  passages?: Passage[];
  /** 3D scenes that visuals point at with `{ "kind": "picture", "id": … }`. */
  pictures?: PictureSpec[];
  /**
   * More words of `targetLang` that the explanations use and no exercise does ("chips empieza con CH"), so they are
   * read aloud in that language. The words of the pack's own texts are known without this.
   */
  words?: string[];
  units: Unit[];
}

/** `public/content/index.json` */
export interface ContentIndex {
  updated: string;
  packs: {
    id: PackId; file: string; version: number; title: string; subject: SubjectId;
    default?: boolean; audience?: ProfileStage | 'all'; grade?: string;
  }[];
}

/** `public/remote/tasks.json` — tasks and letters published by the parent without touching the device. */
export interface RemoteFeed {
  updated: string;
  tasks?: (Omit<TaskDef, 'createdAt' | 'source' | 'assignees' | 'active'> & { assignees?: 'all' | number[] })[];
  letters?: { id: string; to?: 'all' | number[]; from: string; title: string; body: string; gift?: Reward }[];
}

// ───────────────────────────── learning state ─────────────────────────────

/** Leitner box 0 (new/missed) … 4 (mastered). Mastery level shown to kids is 0–3. */
export interface ItemMastery {
  box: 0 | 1 | 2 | 3 | 4;
  due: DayKey;
  seen: number;
  right: number;
  wrong: number;
  /** Consecutive first-try correct answers. */
  run: number;
  last: Ms;
}

export interface StudyPlan {
  /** packId → which units are active ("all" or unit ids; `[]` = the pack is known but turned off). */
  packs: Record<PackId, 'all' | string[]>;
  sessionsPerDay: number;
  questionsPerSession: number;
  /** "Refuerzo": the subject of the lessons more a day. Missing or unknown = the default of the play style (`boostWish`). */
  boost?: SubjectId | 'none';
  /** How many lessons more a day. Missing or unknown = the default of the play style (`boostCount`). */
  boostLessons?: 1 | 2;
}

export interface AnswerRecord { key: string; ok: boolean; tries: number; ms: number; hint: boolean }

export interface SessionResult {
  id: string;
  packId: PackId;
  skills: string[];
  mode: StudyMode;
  startedAt: Ms;
  endedAt: Ms;
  total: number;
  firstTry: number;
  /** 1–3 for the child. */
  stars: 1 | 2 | 3;
  /** 0–10, only for exam mode. */
  grade?: number;
  answers: AnswerRecord[];
}

export interface LearningState {
  /** key = "packId/itemId" (generator facts use "packId/genId:factId"). */
  items: Record<string, ItemMastery>;
  /** Skills whose teach cards were already seen: "packId/unitId/skillId". */
  taught: Record<string, true>;
  /** Most recent sessions (capped). */
  sessions: SessionResult[];
  /** Best exam grade per skill ref. */
  bestGrade: Record<string, number>;
}

/** One question ready to be shown in a session. */
export interface SessionItem { key: string; skill: string; question: Question; review: boolean }

export interface SessionPlan {
  id: string;
  packId: PackId;
  packTitle: string;
  subject: SubjectId;
  mode: StudyMode;
  skills: string[];
  teach: TeachCard[];
  /** Before which item each card of `teach` comes (missing: all at the start): a lesson with two new skills teaches the second one half-way. */
  teachAt?: number[];
  items: SessionItem[];
  promptLang: Lang;
  targetLang: Lang;
  /** The texts its questions point at (`Question.passage`). */
  passages?: Passage[];
  /** Sheets with gaps: passage id → gap → its right word (`sheetOf` fills in the ones this lesson does not ask). */
  gaps?: Record<string, Record<number, string>>;
}

// ───────────────────────────── catalogs (static game data, not saved) ─────────────────────────────

export type ItemKind = 'outfit' | 'furniture' | 'wall' | 'floor' | 'fence' | 'ground' | 'find' | 'seed' | 'gift' | 'material' | 'sticker' | 'potion';
export type Rarity = 1 | 2 | 3 | 4; // común, especial, raro, legendario
export type ItemSource = 'starter' | 'shop' | 'box' | 'quest' | 'friend' | 'collection' | 'event' | 'find' | 'level';

export interface ItemDef {
  id: ItemId;
  kind: ItemKind;
  name: string;
  desc?: string;
  rarity: Rarity;
  /** Buy price in pearls (absent = not sold). */
  price?: number;
  /** Sell price in pearls (absent = cannot be sold). */
  sell?: number;
  sources: ItemSource[];
  /** Level needed for it to appear in the shop. */
  minLevel?: number;
  /** Only obtainable/visible between these days (MM-DD, inclusive), e.g. seasonal items. */
  season?: { from: string; to: string };
  outfit?: { slot: OutfitSlot; collection?: string; model: string; colors?: Hex[] };
  furniture?: FurnitureSpec;
  /** Wallpaper / floor / fence / garden ground look (kinds 'wall', 'floor', 'fence', 'ground'): a procedural pattern and its colours. */
  style?: { pattern: string; colors: Hex[] };
  /** 'constelacion' = a constellation of the Gran Telescopio: Álbum only, never spawned, never in the Mochila. */
  find?: {
    tag: 'concha' | 'bicho' | 'pez' | 'fruta' | 'flor' | 'tesoro' | 'constelacion'; model: string; islands: IslandId[]; english?: string;
    /** Catches of the Pesca activity: how big its shadow is in the water (1 small, 2 medium, 3 big). */
    size?: 1 | 2 | 3;
  };
  seed?: { grows: ItemId; days: number; model: string };
  /** Pociones de Mora (kind 'potion'): what it does, its English name and the colours of the brew (deep, light, sparkle). */
  potion?: { effect: PotionEffect; english: string; colors: [Hex, Hex, Hex] };
  /** 3D model id used for thumbnails / world display when not covered above. */
  model?: string;
}

/**
 * How a furniture item stands in a room.
 *  floor     stands on the floor and blocks its cells (beds, tables, shelves, plants, lamps)
 *  rug       lies flat on the floor under everything; other pieces and characters can be on it
 *  wallhang  hangs on one of the two walls (`w` cells wide; `d` is ignored)
 *  surface   a small thing: stands on a free floor cell, or on top of a 'floor' piece that has `top`
 */
export interface FurnitureSpec {
  model: string;
  /** Footprint in room cells at rot 0. */
  w: number;
  d: number;
  kind: 'floor' | 'rug' | 'wallhang' | 'surface';
  /** Height in world units of the flat top where 'surface' pieces can stand (tables, dressers, shelves). */
  top?: number;
  /** Colours for the model's colour slots (like `outfit.colors`). */
  colors?: Hex[];
  /** Furniture set this piece belongs to (a Colección). */
  collection?: string;
  /** Glows warm at night (lamps, garlands, the little tree). */
  glow?: boolean;
  /** A character can sit or lie on it (chairs, sofas, poufs, beds). */
  seat?: boolean;
  /** Lives outdoors: stands in the garden and only there (trees, ponds, swings, paths). */
  outdoor?: boolean;
}

export interface CollectionDef { id: string; name: string; pieces: ItemId[]; bonus: Reward; theme?: string }

export interface NpcDef {
  id: NpcId;
  name: string;
  role: string;              // "Bibliotecaria", "Piloto del globo"…
  subject?: SubjectId;       // teachers
  island: IslandId;
  /** Critter look. NPCs may use player species or the NPC-only ones. */
  avatar: CritterLook;
  outfit?: EquippedOutfit;
  /** Items this friend loves (extra friendship when gifted). */
  loves: ItemId[];
  /** Short personality note for dialogue writers. */
  voice: string;
  service?: 'shop' | 'boutique' | 'balloon' | 'mail' | 'quests' | 'cafe' | 'potions' | 'library' | 'cinema' | 'geodes';
}

export interface IslandMeta {
  id: IslandId;
  name: string;
  tagline: string;
  /** Lifetime stars needed (0 = open from the start). */
  stars: number;
  subject?: SubjectId;
  /** Only open between these days (MM-DD), for seasonal islands. */
  season?: { from: string; to: string };
  /** Announced but not built yet: shown as "Próximamente", can never be unlocked. */
  soon?: boolean;
  accent: Hex;
}

// ───────────────────────────── events (core → UI / engine) ─────────────────────────────

export type GameEvent =
  | { type: 'reward'; profile: ProfileId; reward: Reward; reason: RewardReason; label?: string }
  | { type: 'level_up'; profile: ProfileId; level: number; reward: Reward }
  | { type: 'quest_done'; profile: ProfileId; quest: Quest }
  | { type: 'quest_pending'; profile: ProfileId; quest: Quest }
  | { type: 'day_complete'; profile: ProfileId; reward: Reward }
  | { type: 'island_unlocked'; profile: ProfileId; island: IslandId }
  | { type: 'collection_complete'; profile: ProfileId; collection: string }
  | { type: 'friend_level'; profile: ProfileId; npc: NpcId; level: number }
  | { type: 'streak'; profile: ProfileId; days: number; milestone: boolean }
  | { type: 'letter'; profile: ProfileId; letter: Letter }
  | { type: 'team_goal'; profile: ProfileId; milestone: string; reward: Reward }
  | { type: 'box_opened'; profile: ProfileId; loot: BoxLoot }
  | { type: 'room_expanded'; profile: ProfileId; size: number }
  | { type: 'item_new'; profile: ProfileId; item: ItemId }
  /** El secreto del Faro: the chapter at `chapter` (its place in the story) was finished; `reward` is what it paid. */
  | { type: 'story_chapter'; profile: ProfileId; chapter: number; reward: Reward }
  | { type: 'new_day'; profile: ProfileId; day: DayKey }
  | { type: 'save_error'; message: string }
  /** Family cloud: this player now plays on another device (it became a copy here). If it was playing, `activeProfile` is now null. */
  | { type: 'cloud_moved'; profile: ProfileId; name: string }
  /** Family cloud: a parent deleted this player on another device; it left this save. */
  | { type: 'cloud_removed'; profile: ProfileId; name: string }
  | { type: 'toast'; text: string; icon?: string; tone?: 'info' | 'good' | 'warn' };
