/**
 * WorldApi — the only surface the UI and app layers use to talk to the 3D world (lead-owned contract).
 * The engine never mutates the save: it emits events; src/app/bridge.ts turns them into core actions.
 * A no-3D implementation lives in src/engine/stub.ts so UI can be built and tested without WebGL.
 */
import type { GemId } from './kit/cut';
import type { AvatarSpec, CritterLook, EquippedOutfit, IslandId, ItemId, NpcId, PetNeed, PetSpeciesId, PetTrick, PictureSpec, PotionEffect, ProfileId, RoomState, Vec2 } from '../core/types';
import type { SpotService } from '../data/islandDef';
import type { Feel, HiddenId, LightId, SceneCue, SparkId, Voice as StoryVoice } from '../data/campaign/types';
import type { FamilyCast } from '../data/stories/family';
import type { Story, StoryMeta } from '../data/stories/types';
import type { ChatAct, ChatColor, ChatFeel, ChatThing, FireShape, RoscaTop } from '../data/schema';

export type { SpotService };

/**
 * explore   free roaming on the island (default)
 * dialogue  camera frames the player and `opts.target`; input off
 * wardrobe  studio backdrop with the player's avatar on a pedestal (outfits)
 * creator   studio backdrop with the preview avatar set by setPreview (profile creation)
 * lesson    small stage with the teacher NPC (`opts.npc`) and the player reacting to answers
 * cinematic input off, wide slow camera over the island, the player hidden (title screen)
 * room      inside a casita: the room given by `setRoom` (the player's own, or a sibling's on a visit)
 * fishing   at a 'fishing' spot (`opts.target`): the player stands on it with a rod, the camera frames
 *           the player and the water; input off. What happens there is driven by `fishing(cue)`
 * pet       the pet's corner (Mi mascota): the pet given by `setPetScene` on its cushion, close up;
 *           input goes to the pet (`petTouch`). What happens there is driven by `pet(cue)`
 * brew      at Mora's cauldron (`opts.target` = a 'potions' spot): the player walks round to one side of the
 *           pot, the camera comes close; a finger circling the pot stirs (`brewStir`) while the scene lets
 *           it. What happens there is driven by `brew(cue)`
 * library   the Biblioteca Mágica: a hall open to the stars where the stories given by `setLibrary` fly;
 *           taps reach the books and the open page (`libraryTap`). Driven by `library(cue)`
 * cinema    the Cine Luciérnaga: a little picture palace where the paper stage plays a film for the player
 *           and the pet (`setCinema`). Driven by `cinema(cue)`; nothing in it is tapped
 * wheel     la Rueda de la Fortuna over the island: up in a cabin, or a stage of it being built. Driven by
 *           `wheel(cue)`; nothing in it is tapped
 * race      Carrera de Planetitas: soap-box carts round a little planet (`setRace`). The finger steers and the
 *           race runs by itself, telling what happens (`raceAsk`, `raceGate`…). Driven by `race(cue)`
 * story     a scene of "El secreto del Faro" on the island: the player and whoever speaks, side by side, with
 *           room for the words; at the Faro the camera follows the light. Input off. Driven by `story(cue)`
 * spotgame  a game played at a place of the island (`opts.target` = its spot; which one, its service says: see
 *           `SpotGame`): the player and a friend go to their places and the camera comes close. A finger reaches
 *           the crystals, the alley and the sky (`chimeTap`, `bowlGo`). Driven by `spotGame(game, cue)`
 * gift      the wrapping table (Regalos): the player behind it, a present in the middle, made for a sibling or
 *           opened (`setGift`). A tap on it is `giftTouch`. Driven by `gift(cue)`
 * bee       La abejita que deletrea: a garden as a bee sees it, with a flower for each letter, the honeycomb where the
 *           word is written, its picture and the jar of honey (`setBee`). A tap on any of them is `beeTap`. Driven
 *           by `bee(cue)`
 * photo     Modo foto: the player where they stand, and whoever they invite, in a row that always faces the
 *           camera, which comes down to the height of their eyes (`setPhoto`). A finger goes round them, two
 *           fingers come closer, a tap on somebody gives them another pose (`photoTap`). `snapPhoto` takes it
 * paused    stop simulating/rendering (a full-screen panel covers the world)
 */
export type WorldMode = 'explore' | 'dialogue' | 'wardrobe' | 'creator' | 'lesson' | 'cinematic' | 'room' | 'fishing' | 'pet' | 'brew' | 'library' | 'cinema' | 'wheel' | 'race' | 'story' | 'spotgame' | 'gift' | 'bee' | 'photo' | 'paused';

export type InteractTarget =
  | { kind: 'npc'; id: NpcId }
  | { kind: 'visitor'; id: ProfileId }
  /** The runaway book of the Biblioteca Mágica (`setRunaway`), once it is tired of flying. */
  | { kind: 'book'; id: string }
  /** The story (`setStory`): Bruma or a colour that waits, within reach. */
  | { kind: 'story'; id: string }
  /** Escondidas (`setHide`): a friend still hidden, within reach. */
  | { kind: 'hider'; id: NpcId }
  /** The presents that wait at the player's own door (`setDoorGifts`); `id` = the spot of that casita. */
  | { kind: 'gift'; id: string }
  | { kind: 'spot'; id: string; service: SpotService };

/**
 * What the fishing scene shows next. The UI owns the rules and the timing (src/ui/screens/Fishing.tsx);
 * the world only draws it, so every cue is safe to send at any time and in any order.
 *
 *   cast    throw the float out to the spot's `cast` point; `slot` is the fish that will come to it
 *           (one of the slots given to `setFishing`; its shadow swims over)
 *   nibble  the fish noses the float: a small dip and a ring on the water
 *   bite    the float goes under: now is the time to pull
 *   reel    one pull on the line: `pull` 0 … 1 is how far in the fish is (the rod bends, splashes)
 *   catch   it is out: `item` flies up into the player's hands, who holds it high until `idle`
 *   miss    the fish let go and swims off a little; the float bobs back up and stays in the water
 *   idle    the line comes in (empty, or after a catch): standing with the rod at rest
 */
export type FishingCue =
  | { op: 'cast'; slot: number }
  | { op: 'nibble' }
  | { op: 'bite' }
  | { op: 'reel'; pull: number }
  | { op: 'catch'; item: ItemId }
  | { op: 'miss' }
  | { op: 'idle' };

/**
 * What Cuarzo's workbench shows next ('geodes' mode). The screen owns the numbers and the counting.
 *   new    a closed stone falls on the cushion, `gem` asleep in it; `tools` = the hammers on the rail
 *          (10, 5 and 1; 100, 10 and 1 for big numbers); `k` = cracks it already has (0 … 1)
 *   hit    the hammer of `by` leaves its hook and strikes; then the cracks reach `k`
 *   back   a blow is taken back: the cracks shrink to `k`
 *   over   one blow too many: the stone jumps and closes
 *   open   it opens and its gem comes out (and stays there)
 *   keep   the gem flies to the player
 *   idle   nothing happens
 */
export type GeodeCue =
  | { op: 'new'; gem: GemId; seed: number; k?: number; tools?: number[] }
  | { op: 'hit'; by: number; k: number }
  | { op: 'back'; k: number }
  | { op: 'over' } | { op: 'open' } | { op: 'keep' } | { op: 'idle' };

/**
 * What the crystals that sing show next ('chimes' mode). The screen owns the songs, the sound and the counting;
 * a finger on a crystal is told with `chimeTap`.
 *   ring   crystal `n` (1 = the tallest, do … 8 = the smallest, do) sounds: light, a wobble, a note that flies
 *   next   the star hops to crystal `n` and waits on its tip (null = it goes away)
 *   no     crystal `n` was not the one: it shakes its head
 *   party  the song is over: all of them one after the other, and the two dance
 *   idle   nothing happens
 */
export type ChimeCue = { op: 'ring'; n: number } | { op: 'next'; n: number | null } | { op: 'no'; n: number } | { op: 'party' } | { op: 'idle' };

/**
 * What Cuarzo's alley shows next ('bowling' mode). The world rolls him and says what fell (`bowlRolled`); the
 * screen counts. While he aims, a finger on the lane moves the arrow and lifting it says `bowlGo`.
 *   set     all ten pins stand up (`up` = only these of the ten)
 *   aim     the arrow swings by itself, or waits where the finger left it
 *   roll    he curls up and rolls where the arrow points (`to` = −1 … 1 instead of the arrow)
 *   clear   the fallen ones go away; he is back at the line
 *   party   confetti
 *   idle    nothing happens
 */
export type BowlCue = { op: 'set'; up?: boolean[] } | { op: 'aim' } | { op: 'roll'; to?: number } | { op: 'clear' } | { op: 'party' } | { op: 'idle' };

/** Somebody who comes to the drinks stand: a friend of the islands, or an animal of the family. */
export type AguaGuest = { npc: NpcId } | { look: AvatarSpec; outfit: EquippedOutfit };
/** One of the four jars: what its water looks like (`light` = where the sun goes through it) and which fruit floats in it. */
export interface AguaJar { flavor: string; color: string; light: string }
/**
 * What the drinks stand shows next ('aguas', in 'spotgame' mode). The screen owns the orders, the counting and the
 * money; the world pours. A finger held on a jar opens its tap (in the picture, or with `open`/`close` from a button);
 * when it is lifted the water runs on to the next mark (each quick touch is one mark), and `aguaPour` says how many
 * marks went in.
 *   set     a new game: the four jars, everybody who will come (they line up), the glass that is used.
 *           With nobody in `guests` while somebody waits or a glass stands there: only other fruits in the jars
 *   come    the next one of the line walks up (`aguaAt` 'here'), or none is left
 *   glass   a clean glass with so many marks waits in the middle (`parts`; `line`: they are drawn)
 *   open    jar `n` (0 … 3) opens as if a finger held it   ·   close   the finger was lifted
 *   hold    false: touching the jars does nothing (while the customer talks, or pays)
 *   put     what the glass has besides water, all of it: what is new falls in, what is gone hops out
 *   empty   the glass is poured over the flowers and comes back clean ('clean')
 *   serve   the glass goes to the customer. `ok`: they drink it and are happy ('drunk'); if not they look at it, shake
 *           their head and it comes back as it was ('back')
 *   pay     `n` coins hop into the piggy bank
 *   leave   the customer waves and goes ('gone')
 *   party   the game was won: everybody jumps
 *   idle    nobody in front, no glass
 */
export type AguaCue =
  | { op: 'set'; jars: AguaJar[]; guests: AguaGuest[]; glass: string } | { op: 'come' } | { op: 'glass'; parts: number; line?: boolean }
  | { op: 'open'; n: number } | { op: 'close' } | { op: 'hold'; on: boolean } | { op: 'put'; ice: number; slices: number; straw: boolean; umbrella: boolean }
  | { op: 'empty' } | { op: 'serve'; ok: boolean } | { op: 'pay'; n: number } | { op: 'leave' } | { op: 'party' } | { op: 'idle' };
export type AguaMoment = 'here' | 'drunk' | 'back' | 'gone' | 'clean';
/** What is heard at the stand: the glass slides, a tap opens (`hard` = how full the glass is) and closes, a mark is reached, … */
export type AguaSound = 'slide' | 'open' | 'close' | 'mark' | 'full' | 'ice' | 'slice' | 'straw' | 'umbrella' | 'out' | 'pour' | 'grab' | 'gulp' | 'ahh' | 'no' | 'coin' | 'step' | 'hop';

/**
 * What the party of the twelve grapes shows next ('uvas', in 'spotgame' mode). The screen owns the months, the counting
 * and the wishes; the world has the table on the beach, a paper moon tied over it with a lamp for each month, whoever
 * came (Miss Robin, the player, the sisters who are on the island) and the sky over the lighthouse. It is night there.
 *   idle      at the table: the lamps out and the moon asleep (`awake`: today's grapes were eaten: all lit, its eyes open)
 *   grape     the right one: a bell, the lamp of `month` (0 – 11) lights up and everybody eats a grape
 *   no        that was another month: the moon mumbles in its sleep and Miss Robin shakes her head
 *   midnight  all twelve are eaten: the moon wakes up, its ribbon comes loose and it rises to the sky, everybody turns
 *             round to look, the `year` is written up there and the fireworks begin (`uvasAt`: 'awake', 'up', 'year', 'done')
 *   wish      a wish goes up like a rocket and opens in its shape (`uvasAt` 'open' when it can be seen)
 *   sky       the sky is the player's: every finger on the picture sends a rocket there, several at a time
 *   shape     what the next rockets of the fingers look like when they open (null = a surprise each time)
 * 'wish' and 'sky' straight from the table send the moon up first, quickly and without the show.
 */
export type GrapeCue =
  | { op: 'idle'; awake?: boolean } | { op: 'grape'; month: number } | { op: 'no' } | { op: 'midnight'; year: number }
  | { op: 'wish'; shape: FireShape } | { op: 'sky' } | { op: 'shape'; shape: FireShape | null };
export type GrapeMoment = 'awake' | 'up' | 'year' | 'done' | 'open';
/** What is heard there: a bell, a bite, the moon mumbles, wakes up and comes loose; a rocket leaves, opens, crackles, or rains gold. */
export type GrapeSound = 'bell' | 'munch' | 'mumble' | 'wake' | 'loose' | 'launch' | 'burst' | 'crackle' | 'willow';

/** Somebody at the table: a friend of the islands, or an animal of the family. */
export type RoscaGuest = { npc: NpcId } | { look: AvatarSpec; outfit: EquippedOutfit };
/**
 * What the party of the Rosca de Reyes shows next ('reyes', in 'spotgame' mode). The screen owns the asking and the counting;
 * the world has the long table, the ring of bread, the knife and everybody round it. Whatever is counted round the ring (places
 * for toppings, marks where it can be cut) begins at the far side with 0 and goes clockwise, `of` of them all round. Once it is
 * cut, piece `n` goes from the n-th cut to the next one, clockwise (the cuts counted round the ring, not in the order they were
 * made). Seat 0 is the player, seat `n` is `who[n − 1]`: friends stand along the far side and both ends, the near side is open.
 *   dough    raw dough on its tray, with the toppings it already has (one entry for each place)
 *   top      a topping falls on place `at`, or the one that is there hops off (null)
 *   hide     `dolls` little porcelain dolls hop into the dough and it spins, so that nobody can tell where they are ('hidden')
 *   bake     it goes into the oven, grows and turns golden ('baked')
 *   bread    at once, without any show: baked, with these toppings and cuts (numbers of `of`)
 *   marks    where it can be cut: `of` little sugar marks all round (0 = none); those in `glow` shine
 *   cut      the knife falls on mark `at`. `ok`: the bread opens there ('cut'); if not, it wobbles and closes again ('healed')
 *   guests   everybody at the table besides the player: the new ones come walking and sit down ('seated')
 *   choose   the pieces can be chosen: they breathe under the finger
 *   mine     piece `piece` hops onto the player's plate, and one onto everybody else's ('served')
 *   turn     it is their turn, and nothing happens yet: the camera goes to them (the player's own bite waits for a finger)
 *   bite     whoever sits at `seat` bites. `doll`: which one was inside (0, 1, 2), it pops out and shines; null = only bread ('bitten')
 *   party    confetti, everybody jumps
 *   idle     nothing happens
 * A finger on the picture tells what it touched with `reyesTouch`, always and at once: the screen decides what it means.
 */
export type RoscaCue =
  | { op: 'dough'; tops: (RoscaTop | null)[] } | { op: 'top'; at: number; top: RoscaTop | null } | { op: 'hide'; dolls: number } | { op: 'bake' }
  | { op: 'bread'; tops: (RoscaTop | null)[]; cuts: number[]; of: number } | { op: 'marks'; of: number; glow?: number[] } | { op: 'cut'; at: number; of: number; ok: boolean }
  | { op: 'guests'; who: RoscaGuest[] } | { op: 'choose' } | { op: 'mine'; piece: number } | { op: 'turn'; seat: number } | { op: 'bite'; seat: number; doll: number | null } | { op: 'party' } | { op: 'idle' };
export type RoscaMoment = 'hidden' | 'baked' | 'cut' | 'healed' | 'seated' | 'served' | 'bitten';
/** What a finger touched: a place for toppings (while it is dough), a mark, a piece (once it is cut and before it is served), or somebody at the table. */
export interface RoscaTouch { what: 'place' | 'mark' | 'piece' | 'seat'; at: number }
/** What is heard there: a topping lands or hops off, a doll hops in, the ring spins, the oven door, its bell, the knife, the bread opens, a wrong cut, a step, a piece lands on a plate, a bite, a doll, everybody. */
export type RoscaSound = 'land' | 'off' | 'doll' | 'spin' | 'oven' | 'ding' | 'knife' | 'crack' | 'no' | 'step' | 'plate' | 'bite' | 'found' | 'cheer';

/** The games of 'spotgame' mode, by the service of their spot, and what each one is told. */
export interface SpotCues { geodes: GeodeCue; chimes: ChimeCue; bowling: BowlCue; aguas: AguaCue; uvas: GrapeCue; reyes: RoscaCue }
export type SpotGame = keyof SpotCues;
/** What is heard in the alley: he rolls away, a pin is hit, the edge, the cushion, the pins land on their feet. */
export type BowlSound = 'curl' | 'pin' | 'wall' | 'stop' | 'stand';

/**
 * What Mora's cauldron shows next ('brew' mode). The UI owns the rules, the counting and the timing
 * (src/ui/screens/Potions.tsx); the world only draws, so every cue is safe at any time and in any order.
 *
 *   start   clear water in the pot, ready for `drops` finds; the brew will end in `colors`
 *           [deep, light, sparkle], the bottle in shape `kind` (0 round, 1 drop, 2 heart, 3 star)
 *   drop    `item` flies into the pot (from `from`, CSS px, when it was tapped on the screen): plop, and
 *           the colour comes 1/`drops` closer to the recipe's
 *   stir    the finger may turn the spoon; arrows show which way. `dir: null` = no more stirring
 *   turn    the spoon turns by itself: `by` turns, + to the right (a tap instead of a finger)
 *   power   0 … 1: how much the brew sparkles
 *   word    the magic word was right: a wave of sparks
 *   finish  the bottle rises out of the pot and stays, turning; everybody cheers
 *   idle    the cauldron at rest, with whatever colour it has
 */
export type BrewCue =
  | { op: 'start'; colors: [string, string, string]; kind: 0 | 1 | 2 | 3; drops: number }
  | { op: 'drop'; item: ItemId; from?: { x: number; y: number } }
  | { op: 'stir'; dir: 'left' | 'right' | null }
  | { op: 'turn'; by: number }
  | { op: 'power'; to: number }
  | { op: 'word' }
  | { op: 'finish' }
  | { op: 'idle' };

/**
 * How a pet looks right now. Plain data made from the save (`PetState`) by the app: the same shape for
 * the player's own pet, a sibling's, and the eggs shown while choosing.
 */
export interface PetLook {
  stage: 'egg' | 'pet';
  species: PetSpeciesId;
  /** Colour variant of the species (an index into its looks in src/data/pets.ts). */
  variant: number;
  /** Egg: 0 … 1 how close it is to hatching (cracks). Pet: 0 … 1 how grown it is (drawn a little bigger). */
  grow: number;
  /** What it wears (head, face and neck). */
  outfit: EquippedOutfit;
  /** What it asks for, shown as a small thought bubble over it (absent or null = content). */
  asks?: PetNeed | null;
}

/** Who is on the reader's cushion, and in the stories' "you" and "pet". */
export interface LibraryShow {
  /** The stories on the shelf: they fly round the hall. */
  books: { id: string; cover: StoryMeta['cover']; read: boolean; /** It is in English. */ en?: boolean }[];
  you: { avatar: AvatarSpec; outfit: EquippedOutfit } | null;
  pet: { look: CritterLook; outfit: EquippedOutfit } | null;
  /** Who plays the family of the Cuentos de Lunaria (their stories say 'a', 'b', 'bro'…). */
  family?: FamilyCast;
}

/**
 * What the Biblioteca Mágica shows next ('library' mode). The UI owns the rules and the pace
 * (src/ui/screens/Library.tsx); the world only draws, so every cue is safe at any time.
 *   shelf   the open book closes and flies off; every book goes round the hall
 *   pick    this book comes to the front and shows its cover
 *   open    it lands on the cloud and opens, as a pop-up book, at `page` (1 when absent)
 *   page    a leaf turns and another scene stands up
 *   point   a word of the text was tapped (`word`: in English): whatever it names on the page jumps
 *   cheer   the page, the player and Tula celebrate
 * With a book in English, Miss Robin takes Tula's cushion.
 */
export type LibraryCue =
  | { op: 'shelf' }
  | { op: 'pick'; id: string }
  | { op: 'open'; story: Story; page?: number }
  | { op: 'page'; n: number }
  | { op: 'point'; word: string }
  | { op: 'cheer' };

/** Who sits in the cinema (and plays "you" and "pet" in the films). */
export type CinemaShow = Omit<LibraryShow, 'books'>;

/** 'wheel' mode: up in a cabin until the mode ends, or the show of `stage` (1–4) being built. */
export type WheelCue = { op: 'ride' } | { op: 'show'; stage: number };
export type WheelSound = 'hammer' | 'built' | 'top';

/**
 * What the Cine Luciérnaga shows next ('cinema' mode). The UI owns the rules and the pace
 * (src/ui/screens/Cinema.tsx); the world only draws, so every cue is safe at any time.
 *   lobby     the curtains close and the lights come back; the film is put away
 *   load      the lights go down; the film waits behind the closed curtains
 *   lead      3, 2 or 1 thrown on the curtains
 *   page      this scene of the film; the first one opens the curtains, another place comes through an iris
 *   end       the curtains close, the lights come back, the film stays loaded (`page` opens them again)
 *   popcorn   somebody eats popcorn
 *   cheer     the audience and whoever is on the stage celebrate
 */
export type CinemaCue =
  | { op: 'lobby' }
  | { op: 'load'; story: Story }
  | { op: 'lead'; n: 3 | 2 | 1 }
  | { op: 'page'; n: number }
  | { op: 'end' }
  | { op: 'popcorn' }
  | { op: 'cheer' };

/**
 * A game of Escondidas on the island: who hides where, and who waits at the base. While it lasts these
 * friends are not at their usual place, and nothing else on the island can be used.
 */
export interface HideShow {
  hiders: {
    id: NpcId; x: number; z: number; face: number;
    /** Feet this much over the ground, or at this height. */
    up?: number; y?: number;
    sit?: boolean;
    /** What they hide in moves up and down a little (the balloon's basket). */
    bob?: boolean;
    /** Leans out this far along x when it giggles. */
    peek?: number;
    /** From how far they can be found. */
    reach: number;
    /** What flies when they wiggle, and the prop that shakes. */
    fx: 'leaves' | 'sand' | 'splash' | 'dust';
    prop?: string;
  }[];
  host: { id: NpcId; x: number; z: number; face: number };
  /** Seconds between two wiggles of a hidden friend (at random in between). */
  wiggleS: [number, number];
  /** Less movement ("Menos movimiento"). */
  calm?: boolean;
}

/**
 * What Escondidas shows next. The UI owns the rules (src/ui/screens/Hide.tsx); the world only draws.
 *   seek    the player opened their eyes: hidden friends wiggle, giggle (`hideRustle`) and can be found
 *   found   this one jumps out and joins the line behind the player
 *   spark   the hiding place of this one sparkles for `ms`, and stars run off toward it
 *   party   everybody meets round the player at `at`
 */
export type HideCue =
  | { op: 'seek' }
  | { op: 'found'; id: NpcId }
  | { op: 'spark'; id: NpcId; ms: number }
  | { op: 'party'; at: Vec2 };

/** A hunt of Mapas del tesoro on this island: where the X is, and the flag the steps are counted from. */
export interface MapsShow {
  at: Vec2;
  flag?: Vec2;
  /** Standing this near the flag starts the count; one step is this long (world units). */
  flagReach: number;
  step: number;
  /** Blows of the shovel that dig a hole. */
  taps: number;
  /** The X shines on the ground when the player is this near (always, once the stars lead there). */
  glint: boolean;
  near: number;
  /** Less movement ("Menos movimiento"). */
  calm?: boolean;
}

/**
 * What the hunt shows next. The UI owns the rules (src/ui/screens/Maps.tsx); the world only draws.
 *   dig     one blow of the shovel beside the player; the last one sends `mapsHole`
 *   silly   something silly (a model) jumps out of that hole, with a ring of the heat's colour
 *   stars   from now on a string of stars runs from the player to the X
 *   chest   the treasure: the chest hops out of that hole and opens (`mapsMoment`), with `item` inside
 */
export type MapsCue =
  | { op: 'dig' }
  | { op: 'silly'; model: string; heat: 'cold' | 'warm' | 'hot' }
  | { op: 'stars' }
  | { op: 'chest'; item: string };

export type RacePlanet = 'pradera' | 'playa' | 'dulce' | 'nieve' | 'luna';
export type RaceCart = 'cajon' | 'taza' | 'sandia' | 'tenis' | 'nube' | 'cohete';

/** A Carrera de Planetitas: who runs, on which planet, and what the bubbles say. */
export interface RaceShow {
  planet: RacePlanet; laps: number;
  /** The same number lays out the same road. */ seed: number;
  cart: RaceCart; you: { avatar: AvatarSpec; outfit: EquippedOutfit }; pet?: PetLook;
  rivals: { npc: NpcId; cart: RaceCart }[];
  /** One question each: what the bubbles of the left, middle and right lane say (short), and which one is right. */
  gates: { options: [string, string, string]; right: 0 | 1 | 2 }[];
  /** Less movement: no lines of air. */ calm?: boolean;
}

/**
 * What the player does in a race besides steering with the finger. The world runs the race by itself.
 *
 *   go      leave the view of the whole planet: down to the start line, 3, 2, 1
 *   skip    straight to the start line
 *   lane    one lane to a side (keys)
 *   turbo   spend the full bar of little bolts
 *   hold    everything waits (the player is being asked whether to leave), and goes on with `on: false`
 */
export type RaceCue = { op: 'go' } | { op: 'skip' } | { op: 'lane'; by: -1 | 1 } | { op: 'turbo' } | { op: 'hold'; on: boolean };

/** Moments of a race worth a sound. */
export type RaceSound = 'count' | 'go' | 'bolt' | 'full' | 'turbo' | 'pad' | 'jump' | 'land' | 'bump' | 'right' | 'wrong' | 'lap' | 'pass' | 'finish';

/** Moments of the cinema worth a sound. */
export type CinemaSound = 'curtain' | 'turn' | 'pop';

/** Moments of the library worth a sound. */
export type LibrarySound = 'swoop' | 'land' | 'open' | 'turn' | 'pop' | 'close' | 'magic';

/**
 * What the pet's corner shows next ('pet' mode). The UI owns the rules and the timing
 * (src/ui/screens/Pet.tsx); the world only draws, so every cue is safe at any time and in any order.
 *
 *   idle    back to the cushion, at rest (also ends a bath or a game)
 *   eat     `item` (or kibble when absent) lands in the bowl and the pet eats it; `love` adds hearts
 *   bath    the tub comes in and the pet hops into it
 *   scrub   one rub: more foam (0 … 1 with `foam`, how soapy it is by now)
 *   rinse   water rains down, the foam goes, the pet shakes itself dry and sparkles
 *   throw   the ball flies off; the pet runs after it and brings it back
 *   pat     a happy wiggle and a heart
 *   trick   it shows a trick
 *   cheer   a little jump of joy (a new Cariño level, a gift)
 *   wobble  egg: it rocks (somebody is keeping it warm)
 *   hatch   egg: it cracks open and the pet inside pops out (then call `setPetScene` with the pet)
 */
export type PetCue =
  | { op: 'idle' }
  | { op: 'eat'; item?: ItemId; love?: boolean }
  | { op: 'bath' }
  | { op: 'scrub'; foam: number }
  | { op: 'rinse' }
  | { op: 'throw' }
  | { op: 'pat' }
  | { op: 'trick'; name: PetTrick }
  | { op: 'cheer' }
  | { op: 'wobble' }
  | { op: 'hatch' };

/** A fish still in the water at a fishing spot: its slot in today's school and how big its shadow is. */
export interface FishShadow { slot: number; size: 1 | 2 | 3 }

export type EmoteName = 'wave' | 'cheer' | 'dance' | 'sit' | 'think' | 'sad' | 'spin' | 'talk' | 'nod' | 'surprise';

export type CelebrateKind = 'confetti' | 'hearts' | 'sparkle' | 'levelup' | 'stars';

/** 'party' is a rosette: somebody finished their whole day (shown over a sibling's casita). 'story' is a little lamp: El secreto del Faro goes on here. */
export type MarkerKind = 'study' | 'island' | 'life' | 'mail' | 'gift' | 'new' | 'party' | 'story' | 'english';


/**
 * "El secreto del Faro" on the islands: everything the story has in the world, as it should be now
 * (the rules say what, src/engine/world/story.ts draws it).
 */
export interface StoryShow {
  /** The colours back in the lamp, in the order of the rainbow (red first): 7 flags. Lit on Isla Shimu. */
  lamp: boolean[];
  /** The Faro shines again: the beam crosses the sky and Bruma lives there (use her: kind 'story', id 'bruma'). More story may still be going on. */
  over: boolean;
  /** The one nobody sees is home in the lamp too: at night the flowers and stones round the Faro keep some of her light. */
  hidden: boolean;
  /** She goes about unseen among these points of this island: whatever she passes lights up (null = she does not). */
  haunts: Vec2[] | null;
  /** The player wears the Lentes de Abeja: the flowers near them show their secret drawings, and she can be seen whole. */
  sees: boolean;
  /** Who goes along with the player, floating behind, until they get to the Faro. */
  along: LightId | null;
  /** Who waits at a place of this island, to be seen from afar. */
  waits: { who: LightId; at: Vec2 } | null;
  /** Things of the story to pick up on this island (`storyPick`); `id` is their index in the step. */
  things: { id: number; model: string; label: string; at: Vec2 }[];
  /** Bruma, who flits from point to point when the player comes near (`storyHop`) and stays at the last one, where she can be used. */
  flees: { id: string; at: Vec2[] } | null;
  /** A trail of dew on the ground from the player to here (null = none): it shows the way to little ones. */
  trail: Vec2 | null;
}

/**
 * A moment of a scene. The screen owns the words and the timing; every cue is safe at any time.
 *   open    a scene begins at `at` (null = where the player stands): the camera frames the player and whoever speaks
 *   say     this one speaks now, feeling so: a friend of the island turns and talks, a colour or Bruma floats in beside the player
 *   cue     see `SceneCue` in src/data/campaign/types.ts; resolves for the screen as `storyDone` when it has been seen
 *   close   the scene is over: whoever floated in goes
 */
export type StoryCue =
  | { op: 'open'; at: { npc: NpcId } | { spot: string } | { at: Vec2 } | null }
  | { op: 'say'; who: StoryVoice; feel: Feel }
  | { op: 'cue'; cue: SceneCue; spark?: SparkId | HiddenId }
  | { op: 'close' };

export interface WorldEvents {
  /** First frame of the current island/mode is on screen. */
  ready: undefined;
  /** The nearest usable thing in reach changed (null = nothing). `label` is kid-facing Spanish. */
  near: { target: InteractTarget | null; label: string };
  /** The player used a target (tapped it, or pressed the action button while near). */
  interact: { target: InteractTarget };
  /** Picked up a collectible find. */
  collect: { spawn: string; item: ItemId };
  /** The player's ride makes its sound (every so often while it moves; 'ring' now and then): the model it is. */
  ride: { ride: string; sound: 'go' | 'ring' };
  /** Shook a tree spot. */
  shake: { spot: string };
  /** The player walked into a spot's reach (once per entry; feeds "visit" Aventuras). */
  visit: { spot: string };
  /** Finished arriving on an island. */
  arrive: { island: IslandId };
  /** The story: one of `things` was picked up. */
  storyPick: { id: number };
  /** The story: Bruma flitted to her next point; `left` = how many she still has (0 = she stays there). */
  storyHop: { left: number };
  /** The story: a `cue` of a scene has been seen to the end. */
  storyDone: { cue: SceneCue };
  /** Tapped a labelled world object (ambient English). */
  label: { es: string; en: string };
  /** The floating joystick changed (for drawing it in the HUD). null = hidden. */
  stick: { x: number; y: number; dx: number; dy: number } | null;
  /** Player started/stopped moving (HUD can fade while walking). */
  moving: { moving: boolean };
  /**
   * Room, edit mode: a piece was put down in a valid place (dragged there, turned, or added from the
   * tray: then `uid` is null). The engine does not keep it: the bridge saves it through the rules and
   * calls `setRoom` again with the new room.
   */
  roomPlace: { uid: string | null; item: ItemId; x: number; z: number; rot: 0 | 1 | 2 | 3; wall?: 0 | 1 };
  /** Room, edit mode: the selected piece changed (null = nothing selected). */
  roomSelect: { uid: string; item: ItemId } | null;
  /** Room: a character was tapped (the engine already plays a little reaction). */
  roomTap: { who: 'owner' | 'guest' | 'pet' };
  /** 'room' mode, never while decorating: the door between the house and its garden was tapped (or the house itself, from the garden). */
  roomDoor: { to: 'house' | 'garden' };
  /** 'pet' mode: the pet (or the egg) was tapped, or rubbed with a finger (one event per short stroke). */
  petTouch: { kind: 'tap' | 'rub' };
  /** 'explore': the player's own pet, walking behind them, was tapped. */
  petTap: undefined;
  /** 'library' mode: a book on the wing, something on the open page (its name), or a swipe that turns the page. */
  libraryTap: { kind: 'book'; id: string } | { kind: 'word'; es: string; en: string } | { kind: 'swipe'; by: 1 | -1 };
  librarySound: LibrarySound;
  /** The library's hall is on the screen (sent each time it opens; the first time it has to be built). */
  libraryReady: void;
  cinemaSound: CinemaSound;
  /** 'wheel' mode: a hammer blow, the new stage stands ('built'), the cabin is at the very top ('top'). */
  wheelSound: WheelSound;
  /** The cinema is on the screen (sent each time it opens; the first time it has to be built). */
  cinemaReady: void;
  raceSound: RaceSound;
  /** The planet is on the screen, seen from space (sent for each race; the first time it has to be built). */
  raceReady: void;
  /** 3, 2, 1 and 0 = go. */
  raceCount: { n: 0 | 1 | 2 | 3 };
  /** Question `gate` shows now; its bubbles come in about `secs`. */
  raceAsk: { gate: number; secs: number };
  /** The player drove through the bubble of this lane. */
  raceGate: { gate: number; lane: 0 | 1 | 2; ok: boolean };
  /** Little bolts in the bar now; `full` = the turbo is ready. */
  racePick: { n: number; full: boolean };
  /** Lap 2, 3… begins. */
  raceLap: { lap: number };
  /** 1 = first. */
  racePlace: { place: number };
  /** How far each one is, 0 … 1 of the race (about five times a second). */
  raceAt: { me: number; rivals: number[] };
  /** It is over, and the camera has come round to the front. */
  raceDone: { place: number; right: number; asked: number; bolts: number; secs: number; order: (NpcId | 'me')[] };
  /** The runaway book saw the player and flew off to another place (`left` more hops before it is tired). */
  bookHop: { left: number };
  /** Escondidas: a hidden friend wiggled and giggled; `near` 0 (far away) … 1 (right here). */
  hideRustle: { id: NpcId; near: number };
  /**
   * Mapas del tesoro: the player took another step (`x`, `z`: the point of that step while they are
   * counted from the flag, `count`), stepped on the flag (`start`), or can or cannot dig here now.
   */
  mapsAt: { x: number; z: number; dig: boolean; count: boolean; start: boolean };
  /** A hole is dug: where it is, and where the player stands. */
  mapsHole: { x: number; z: number; px: number; pz: number };
  /** The chest: the earth glows, it hops out, lands, opens, the treasure is up, all is told. */
  mapsMoment: 'glow' | 'pop' | 'land' | 'open' | 'rise' | 'told';
  /** 'spotgame' at the crystals that sing: crystal `n` (1–8) was touched; `slide` = the finger came from another. */
  chimeTap: { n: number; slide: boolean };
  /** 'spotgame' at the alley: the finger that was aiming was lifted; the pins that fell with a roll (0–9) and how
   *  many are still standing; and what is heard (`hard` 0 … 1). */
  bowlGo: undefined;
  bowlRolled: { fell: number[]; up: number };
  bowlSound: { what: BowlSound; hard: number };
  /** 'spotgame' at the drinks stand: the tap of a jar has closed (`marks` went into the glass with it, 1 or more), a
   *  finger was put on a jar that cannot pour now (the glass is full), what happened, and what is heard (`hard` 0 … 1). */
  aguaPour: { jar: number; marks: number };
  aguaFull: undefined;
  aguaAt: AguaMoment;
  aguaSound: { what: AguaSound; hard: number };
  /** 'spotgame' at the twelve grapes: how far the show in the sky is, and what is heard: from the left or the right
   *  (`at` −1 … 1), and how strong (`hard` 0 … 1; for a bell, how many of the twelve lamps are lit). */
  uvasAt: GrapeMoment;
  uvasSound: { what: GrapeSound; at: number; hard: number };
  /** 'spotgame' at the Rosca de Reyes: a cue is over, what a finger touched, and what is heard (`at` −1 left … 1 right, `hard` 0 … 1). */
  reyesAt: RoscaMoment;
  reyesTouch: RoscaTouch;
  reyesSound: { what: RoscaSound; at: number; hard: number };
  /** 'gift' mode: the present (or the open box) was tapped; what a cue started is over; and what is heard. */
  giftTouch: void;
  giftMoment: GiftMoment;
  giftSound: GiftSound;
  /** Somebody crosses the sky (24 December, 5 January), or says hello to a finger: for the audio. */
  visitor: { what: 'sleigh' | 'kings' | 'hello' };
  /** The wrapping table is on the screen (sent each time it opens; the first time it has to be built). */
  giftReady: void;
  /** 'bee' mode: what was touched (told at once, when the finger comes down); what a cue started is over; and what is heard. */
  beeTap: BeeTap;
  beeMoment: BeeMoment;
  chatMoment: ChatMoment;
  beeSound: { what: BeeNoise; /** From the left or the right, −1 … 1. */ at: number; step: number; of: number };
  /** The garden is on the screen (sent each time it opens; the first time it has to be built). */
  beeReady: void;
  /** 'brew' mode, while stirring: the finger went round the pot by `by` turns (+ = to the right). */
  brewStir: { by: number };
  /** Secretos: something of a hidden surprise happened (see `SecretCue`). */
  secret: SecretCue;
  /** 'photo' mode: somebody was touched and took another pose; and two fingers (or the wheel) changed how close it is, 0 … 1. */
  photoTap: { id: string; pose: PhotoPose };
  photoNear: { k: number };
}

// ───────────── La abejita que deletrea (src/engine/bee/*, src/core/bee.ts, src/data/beeWords.ts) ─────────────

/** Who spells, and where: the garden by day, or at dusk with its lamps for the Gran Concurso. */
export interface BeeTable { player: { avatar: AvatarSpec; outfit: EquippedOutfit }; contest: boolean }

/**
 * What the garden shows next. The UI owns the rules (src/ui/screens/Abeja.tsx); the world only shows, and tells with
 * `beeMoment` when something that takes a while is over:
 *   rest    nobody spells: flowers closed, comb empty, Abecé plays about. `jar`: what the jar holds, 0 … 1 (its lid off)
 *   word    the next word: its picture comes up (behind a little curtain when `hidden`), its cells (with the letters
 *           faint in them when `ghost`), and its flowers open, `petals[i]` on flower i → 'open' (about 1 s)
 *   right   flower `petal` was the right one: it gives its pollen at once and Abecé takes it to cell `cell`. May be
 *           sent faster than she flies: she hurries
 *   wrong   flower `petal` shakes its head
 *   hint    flower `petal` glows until it is touched or another cue comes (null = none does)
 *   done    sent right after the last 'right' of a word. When its last letter is in its cell → 'spelled' (say the word
 *           now); the cells shine, the picture dances (its curtain opens), and the honey goes into the jar up to `jar`
 *           (0 … 1) → 'poured' (about 2 s after 'spelled')
 *   full    the lid comes down on the jar and everybody is glad → 'full' (about 1.6 s)
 *   say     the word is said again: its picture hops and Miss Robin says it
 *   cheer   a little jump of joy of the player and Miss Robin
 */
export type BeeCue =
  | { op: 'rest'; jar?: number }
  | { op: 'word'; word: string; /** Its picture: a name of `LESSON_THINGS`. */ is: string; petals: readonly string[]; ghost: boolean; hidden: boolean }
  | { op: 'right'; petal: number; cell: number }
  | { op: 'wrong'; petal: number }
  | { op: 'hint'; petal: number | null }
  | { op: 'done'; jar: number }
  | { op: 'full' }
  | { op: 'say' }
  | { op: 'cheer' };
export type BeeMoment = 'open' | 'spelled' | 'poured' | 'full';
/** A flower (only while it is open), the picture, Miss Robin or Abecé herself. */
export type BeeTap = { what: 'petal'; petal: number } | { what: 'thing' | 'host' | 'abece' };
/** Names of `audio.bee` (src/audio/sfxBee.ts). */
export type BeeNoise = 'fly' | 'pluck' | 'place' | 'no' | 'hint' | 'up' | 'word' | 'loop' | 'drip' | 'lid' | 'shelf' | 'curtain';

// ───────────── Pláticas en inglés (src/engine/world/chat.ts, src/data/chats, src/ui/screens/Chat.tsx) ─────────────

/**
 * A chat in English happens in 'dialogue' mode with that friend. The screen owns the words, the questions and the order;
 * the world only shows, so any cue is safe at any moment and a new one ends the one before:
 *   feel   `who` shows once how they feel (talk, wave, laugh…)
 *   act    the player's character does what was chosen, over and over, until another cue comes
 *   give   the thing appears in the player's hands and flies in an arc to the friend's → 'given' when it is there (about
 *          0.9 s). `ok`: the friend is glad and puts it away. Not `ok`: the friend shakes the head and it flies back and
 *          is gone → 'back' (about 1.6 s after 'given')
 *   rest   both stand as usual
 */
export type ChatCue =
  | { op: 'feel'; who: 'friend' | 'you'; feel: ChatFeel }
  | { op: 'act'; act: ChatAct }
  | { op: 'give'; thing: ChatThing; ok: boolean }
  | { op: 'rest' };
export type ChatMoment = 'given' | 'back';

// ───────────── Modo foto (src/engine/world/photo.ts) ─────────────

/** How everybody stands for a photo. 'view' = with their backs to us, looking at what there is to see. */
export type PhotoPose = 'smile' | 'wave' | 'heart' | 'star' | 'jump' | 'fly' | 'hug' | 'dance' | 'sit' | 'lie' | 'think' | 'shy' | 'sleep' | 'view';
/** The face they make: 'auto' = the one that goes with the pose. */
export type PhotoFace = 'auto' | 'smile' | 'laugh' | 'wink' | 'silly' | 'love' | 'wow' | 'surprise' | 'grumpy' | 'sad' | 'sleepy';
/** Somebody invited to a photo; `id` is the screen's own name for them (`photoTap` tells it back). */
export type PhotoGuest =
  | { id: string; npc: NpcId }
  | { id: string; look: AvatarSpec; outfit: EquippedOutfit }
  | { id: string; pet: PetLook }
  | { id: string; lumi: true };
/** What the photo shows. The player is always in it (id 'me'); at most three who stand, and besides them pets and Lumi. */
export interface PhotoSet {
  pose: PhotoPose;
  face: PhotoFace;
  guests: readonly PhotoGuest[];
  /** The light of another hour of the day, or null = the one there is. */
  hour: number | null;
}

// ───────────── Regalos (src/engine/gift/*, src/data/gifts.ts) ─────────────

/** How a present looks from outside: ids of src/data/gifts.ts (one this build does not know shows as the first). */
export interface GiftLook { paper: string; ribbon: string; bow: string }

/** The wrapping table ('gift' mode): who is behind it and what stands on it. */
export interface GiftTable {
  /** 'wrap': a present is being made (the box is open). 'open': one that came stands closed, waiting for its first touch. */
  side: 'wrap' | 'open';
  player: { avatar: AvatarSpec; outfit: EquippedOutfit };
  /** What it is, or null while nothing is chosen. Over the open box while it is being made; inside once it is wrapped. */
  item: ItemId | null;
  /** The species of whoever will get it: a piece of clothing is shown on a little doll like them. */
  doll: AvatarSpec['species'];
  look: GiftLook;
  /** Which phrase the card carries (its little drawing goes with it). */
  card: number;
}

/**
 * What the wrapping table shows next. The UI owns the rules (src/ui/screens/Gift.tsx, Present.tsx); the world only
 * draws it, so every cue is safe to send at any time and in any order (one that comes in the middle of
 * another finishes it first).
 *
 *   thing    another thing pops up over the open box (null = the box waits empty). Wrapped already: it comes out first
 *   wrap     the thing hops in, the lid lands, the paper folds up round it, the ribbon runs and the bow pops
 *            (about 3 s, then `giftMoment` 'wrapped'). Wrapped already: it spins once and has the new look (half a
 *            second, no `giftMoment`), so it may be sent for every paper, ribbon or bow that is touched
 *   unwrap   back to the open box with the thing over it (quick)
 *   send     Mimi flies in, takes it by the bow and flies away with it (about 4 s, then 'gone'); the player waves
 *   open     the three touches: 1 the bow comes undone ('bow'), 2 the paper falls open ('paper'), 3 the lid flies
 *            off and the thing rises, turning, with rays of light ('thing')
 *   pearls   it was a piece they already had: the thing becomes its pearls
 *   cheer    the player jumps for joy (a thank-you was sent, somebody was chosen)
 */
export type GiftCue =
  | { op: 'thing'; item: ItemId | null }
  | { op: 'wrap'; look: GiftLook; card: number }
  | { op: 'unwrap' }
  | { op: 'send' }
  | { op: 'open'; step: 1 | 2 | 3 }
  | { op: 'pearls' }
  | { op: 'cheer' };
export type GiftMoment = 'wrapped' | 'gone' | 'bow' | 'paper' | 'thing';
/**
 * Moments of the wrapping table worth a sound: a thing shows up (`pop`), lands in the box (`in`), the lid closes
 * (`lid`), the paper folds (`paper`), the ribbon runs round (`ribbon`), the bow (`bow`), another look (`puff`), Mimi's
 * wings (`wings`), up it goes (`lift`); the bow comes undone (`untie`), the paper opens (`rip`), the lid trembles
 * (`tremble`) and flies off (`lidoff`), the thing is up (`tada`), it became pearls (`pearls`), a present that hops
 * because it wants to be opened (`hop`).
 */
export type GiftSound = 'pop' | 'in' | 'lid' | 'paper' | 'ribbon' | 'bow' | 'puff' | 'wings' | 'lift' | 'untie' | 'rip' | 'tremble' | 'lidoff' | 'tada' | 'pearls' | 'hop';

/** The presents at one casita's door: the spot of that casita, whether it is the player's own, and up to three (the oldest first). */
export interface DoorGifts { spot: string; mine: boolean; gifts: (GiftLook & { id: string; /** Who left it: they leave their tracks at the door too. */ mark?: DoorMark })[] }
export type DoorMark = 'santa' | 'reyes';

/** A character shown inside a room. */
export interface RoomActor { name: string; avatar: AvatarSpec; outfit: EquippedOutfit }

/**
 * Everything 'room' mode shows. Plain data: the same shape for my own room and for a visit. A room with
 * `outdoor` is the garden: the owner's house stands in it, in the owner's own roof colour, as grown as the garden is big.
 */
export interface RoomScene {
  room: RoomState;
  /** Who lives here: idles, wanders between free cells, sits on seats. */
  owner: RoomActor;
  /** The visiting player, standing near the door (visits only). */
  guest?: RoomActor;
  /** The owner's pet once it hatched: it follows, plays and naps on its own. */
  pet?: PetLook;
  /** The player may move things (their own room while decorating). */
  edit: boolean;
}

export type ThumbRequest =
  | { kind: 'item'; item: ItemId; size?: number }
  | { kind: 'avatar'; avatar: CritterLook; outfit?: EquippedOutfit; size?: number; pose?: 'bust' | 'full' }
  /** Somebody at the best moment of a pose of the Modo foto, whole; or, with `mood`, their head with that face. `act`: a movement of a chat, with what tells it from the others. */
  | { kind: 'posing'; avatar: CritterLook; outfit?: EquippedOutfit; size?: number; pose?: PhotoPose; act?: ChatAct; mood?: Exclude<PhotoFace, 'auto'> }
  | { kind: 'npc'; npc: NpcId; size?: number }
  | { kind: 'pet'; pet: PetLook; size?: number }
  /** A story's book, closed, its cover to the front. */
  | { kind: 'book'; cover: StoryMeta['cover']; size?: number }
  /** Any model by its id (the notebook of secrets, portraits of who speaks in one). */
  | { kind: 'model'; model: string; size?: number }
  /** A thing, an animal or somebody of the lessons, by its name (src/data/lessonThings.ts) or a friend's id. */
  /** `n` of them together (1 – 5), painted in a colour (a chat in English asks for "two red apples"). */
  | { kind: 'thing'; is: string; size?: number; n?: number; color?: ChatColor }
  /** A whole 3D scene of a lesson, 16 : 10 (`you`: the player's own character, when the scene has it). */
  | { kind: 'picture'; spec: PictureSpec; you?: { avatar: AvatarSpec; outfit?: EquippedOutfit } }
  /** A cart of the Carrera de Planetitas, empty. */
  | { kind: 'cart'; cart: RaceCart; size?: number }
  /** For the wrapping table: a roll of a paper, a spool of a ribbon, a bow in its ribbon's colour, or a whole present. */
  | { kind: 'gift'; part: 'paper' | 'ribbon' | 'bow' | 'present'; look: GiftLook; size?: number }
  /** A player's house at a stage of its growth (0 casita … 4 mansión); `frame`: the stage whose size sets the picture's scale, so two pictures compare. */
  | { kind: 'house'; stage: number; roof: string; door?: string; variant?: number; frame?: number; size?: number };

// ───────────── Secretos (src/engine/world/secrets.ts, src/data/secrets.ts) ─────────────

/** What the player's secrets change on the islands. */
export interface SecretLook {
  /** Secrets seen at least once, and the ducks that are home (in the pond of Isla Shimu). */
  seen: string[];
  ducks: string[];
  /** The Pato Enorme: not yet, about to arrive in front of the player, or in its place for ever. */
  bigDuck: 'none' | 'new' | 'here';
  /** Old boots Don Pulpo has, and whether there is one in the Mochila. */
  boots: number;
  hasBoot: boolean;
  /** What the giant shell tells next (null = nothing left to tell). */
  whisper: string | null;
  /** Reduced motion: the camera cuts instead of sweeping, and the big shows are calmer. */
  calm: boolean;
}

export type SecretCue =
  /** The player stands where something can be pressed or answered (`pulpo` = he asks for the boot), or left (null). */
  | { what: 'near'; id: 'deseo' | 'ocupado' | 'raton' | 'concha' | 'pulpo' | null }
  /** Somebody speaks (`who`: SPEAKERS in src/data/secrets.ts) for `hold` seconds; `hush` ends it early. */
  | { what: 'say'; who: string; text: string; hold: number }
  | { what: 'hush' }
  /** A surprise starts or ends. */
  | { what: 'scene'; on: boolean }
  | { what: 'sound'; name: string; pitch?: number; gain?: number }
  /** A secret was seen to its end: count it. */
  | { what: 'done'; id: string }
  /** A duck was found and flew to the pond; the Pato Enorme finished arriving. */
  | { what: 'duck'; id: string }
  | { what: 'bigDuck' };

export interface PictureInfo {
  /** Frames a second in the last seconds of play (0 = not known yet). */
  fps: number;
  detail: 'low' | 'medium' | 'high';
  /** It chooses the detail by itself. */
  auto: boolean;
  /** The device gives these frames a second whatever is drawn (it is saving its battery); 0 = no such limit. */
  limit: number;
}

export interface ViewInsets {
  top: number; right: number; bottom: number; left: number;
  /** A conversation filmed close: the two of them fill what is free. */
  close?: boolean;
}

export interface WorldApi {
  /** Attach to a canvas and start the render loop. Resolves when the engine is initialised. */
  mount(canvas: HTMLCanvasElement): Promise<void>;
  dispose(): void;
  /** How much detail the picture has. 'auto': as much as this device moves smoothly (src/engine/render/detail.ts). */
  setQuality(q: 'auto' | 'low' | 'medium' | 'high'): void;

  /** Load and show an island. `spawn`: a spot id or 'default'. Resolves when it is playable. */
  loadIsland(id: IslandId, opts?: { spawn?: string; at?: Vec2; instant?: boolean }): Promise<void>;
  island(): IslandId | null;

  /** The player's look. Applies live in every mode. */
  setPlayer(avatar: AvatarSpec, outfit: EquippedOutfit): void;
  /** Avatar shown in 'creator' mode. `near`: look closer, at the height `y` (metres), with `tall` metres in the free area (left out = the whole avatar). */
  setPreview(avatar: AvatarSpec, outfit?: EquippedOutfit, near?: { y: number; tall: number }): void;
  /** Other profiles strolling on the island (the twin), each with their pet if it has hatched. */
  setVisitors(list: { id: ProfileId; name: string; avatar: AvatarSpec; outfit: EquippedOutfit; pet?: PetLook }[]): void;
  /** The player's own pet: once hatched it walks behind the player in 'explore'. null = none. */
  setPet(pet: PetLook | null): void;
  /**
   * The potion at work on the player: how it shows and moves on the islands (null = none). `puff` = it
   * was drunk just now, so it starts with a puff of its colours.
   */
  setPotion(potion: { effect: PotionEffect; colors: [string, string, string] } | null, opts?: { puff?: boolean }): void;
  /** What 'pet' mode shows on the cushion: the player's pet or egg, or an egg being looked at while choosing. */
  setPetScene(pet: PetLook | null): void;
  /** Find spawn ids already collected today (hidden). */
  setCollected(spawnIds: string[]): void;
  /**
   * The fish in the water today, by fishing spot id (spots not listed have none): their shadows swim
   * around the spot's `cast` point, in 'explore' as much as in 'fishing'. Replaces the previous list.
   */
  setFishing(schools: Record<string, FishShadow[]>): void;
  /** Floating markers above targets (quest givers, mail…). Replaces the previous list. */
  setMarkers(list: { target: InteractTarget; kind: MarkerKind }[]): void;
  /**
   * Seasonal dressing, progress landmarks (lighthouse 0..1), the game day (finds re-roll when `day`
   * changes) and per-prop model parameters by prop id (garden plots grow, casita colours):
   * `props: { plot_1: { stage: 2, c0: '#F58F86' }, home: { roof: '#FF9CC0' } }`.
   */
  setWorldState(state: {
    lighthouse?: number; season?: 'none' | 'fiesta'; day?: string;
    props?: Record<string, Record<string, string | number | boolean>>;
  }): void;

  /**
   * Per-spot overrides by spot id: `off` hides the spot from `near`/`interact` (an empty casita lot),
   * `label` replaces its kid-facing label ("Casita de Sol"). Replaces the previous overrides.
   * (A prop is hidden, with its collider, through `setWorldState({ props: { id: { hidden: true } } })`.)
   */
  setSpots(overrides: Record<string, { off?: boolean; label?: string }>): void;

  /** What 'room' mode shows; call again whenever the room or the characters change. null = nothing. */
  setRoom(scene: RoomScene | null): void;
  /**
   * Room, edit mode: put a new piece from the tray in the free place nearest the middle of the view
   * (wall pieces: nearest free stretch of wall) and emit `roomPlace` with `uid: null`. False = it does
   * not fit anywhere.
   */
  roomAdd(item: ItemId): boolean;
  /** Room, edit mode: select a piece (null = none). Emits `roomSelect`. */
  roomSelect(uid: string | null): void;
  /** Room, edit mode: turn the selected piece a quarter turn. False = it cannot turn where it stands. */
  roomRotate(): boolean;

  setMode(mode: WorldMode, opts?: { target?: InteractTarget; npc?: NpcId }): void;
  mode(): WorldMode;
  /** Screen area (CSS px from each edge) covered by UI, so the subject is framed in the free area. */
  setViewInsets(insets: Partial<ViewInsets>): void;
  /** 'fishing' mode: show the next moment of the catch (see `FishingCue`). Ignored in other modes. */
  fishing(cue: FishingCue): void;
  /** 'pet' mode: show the next moment of caring for the pet (see `PetCue`). Ignored in other modes. */
  pet(cue: PetCue): void;
  /**
   * The story that flies round the island today, or null. It waits at the first of `at`; when the player
   * comes near it hops to the next ones, and at the last it rests: then it can be used (`interact` with
   * kind 'book'). Calling again with the same id changes nothing.
   */
  setRunaway(book: { id: string; cover: StoryMeta['cover']; label: string; at: Vec2[] } | null): void;
  /**
   * Escondidas: the friends hide on this island (null = the game is over and everybody is back where they
   * were, which leaving the island also does). While there is a game, `near` and `interact` only know the
   * hidden friends (kind 'hider'); markers, finds, visits and the runaway book wait.
   */
  setHide(game: HideShow | null): void;
  /** The next moment of the game (see `HideCue`). Ignored without one. */
  hide(cue: HideCue): void;
  /**
   * Mapas del tesoro: a hunt on this island (null = over, which leaving the island also does). While it
   * lasts nothing on the island can be used, and markers, finds, visits and the runaway book wait.
   */
  setMaps(hunt: MapsShow | null): void;
  /** The next moment of the hunt (see `MapsCue`). Ignored without one. */
  maps(cue: MapsCue): void;
  /** The story's things on the islands. Safe to call again whenever it changes; null = no story. */
  setStory(show: StoryShow | null): void;
  /** The next moment of a scene of the story (see `StoryCue`). */
  story(cue: StoryCue): void;
  /** Who reads and which books fly in 'library' mode. Safe to call again whenever it changes. */
  setLibrary(show: LibraryShow): void;
  /** 'library' mode: the next moment (see `LibraryCue`). Ignored in other modes. */
  library(cue: LibraryCue): void;
  /** Who sits in the cinema. Safe to call again whenever it changes. */
  setCinema(show: CinemaShow): void;
  /** 'wheel' mode (la Rueda de la Fortuna): get into the cabin passing by, or watch a stage being built (see `WheelCue`). */
  wheel(cue: WheelCue): void;
  /** 'cinema' mode: the next moment (see `CinemaCue`). Ignored in other modes. */
  cinema(cue: CinemaCue): void;
  /** The next race: who, where and what the bubbles say. A new one starts with the view from space. */
  setRace(show: RaceShow): void;
  /** 'race' mode (see `RaceCue`). Ignored in other modes. */
  race(cue: RaceCue): void;
  /** 'spotgame' mode: show the next moment of the game that is being played. Ignored for any other. */
  spotGame<G extends SpotGame>(game: G, cue: SpotCues[G]): void;
  /** While the crystals that sing are played: where the tip of each one is on the screen (CSS px), to write its name over it. Null otherwise. */
  crystalTips(): { x: number; y: number }[] | null;
  /** While the drinks stand is played: where the label of each of its four jars is on the screen (CSS px, its middle) and how wide a jar is. Null otherwise. */
  jarTags(): { x: number; y: number; w: number }[] | null;
  /** While the Rosca de Reyes is played: where that is on the screen (CSS px; of somebody at the table, their head, `r` = how big it is). Null when it cannot be seen. */
  roscaAt(what: RoscaTouch, of?: number): { x: number; y: number; r: number } | null;
  /** The gems the player has found: they float on the ring round the Great Crystal of Laguna Cristal. */
  setGems(gems: readonly GemId[]): void;
  /**
   * What stands on the wrapping table and who is behind it. The present starts again as `side` says, except when
   * only `player` changed (they put on what came out): then only the player does, and what is on the table stays as it is.
   */
  setGift(table: GiftTable): void;
  /** 'gift' mode: the next moment (see `GiftCue`). Ignored in other modes. */
  gift(cue: GiftCue): void;
  /** Who spells in the garden, and by day or at dusk. Before 'bee' mode or during it. */
  setBee(table: BeeTable): void;
  /** 'bee' mode: the next moment (see `BeeCue`). Ignored in other modes. */
  bee(cue: BeeCue): void;
  /** 'dialogue' mode, a chat in English: what the player and the friend do next (see `ChatCue`). Ignored in other modes. */
  chat(cue: ChatCue): void;
  /** While the two of them talk ('dialogue' mode): where each head is on the screen (CSS px; `r` = half of its height), so that a bubble can point at who speaks. Null otherwise. */
  chatHeads(): Record<'friend' | 'you', { x: number; y: number; r: number }> | null;
  /** A chat needs the two of them side by side: a friend who is far away gets the player in front (at once, nobody walks). False: not on this island. */
  meet(id: NpcId): boolean;
  /** Modo foto: who is in the photo and how they stand. Before 'photo' mode or during it; a new pose or face is for everybody. */
  setPhoto(set: PhotoSet): void;
  /** How close: 0 = everybody small, with the place around them … 0.5 = the group fills it … 1 = the player's face. The camera eases to it. */
  photoNear(k: number): void;
  /**
   * Take it: what is inside `frame` on the screen (a square, CSS px of the page), drawn again at `size` × `size` px
   * with everybody at the best moment of their pose. Null when there is nothing to draw ('photo' mode only).
   */
  snapPhoto(frame: { x: number; y: number; size: number }, size: number): HTMLCanvasElement | null;
  /** The presents that wait at the doors of the casitas of Isla Shimu. Safe to call again whenever it changes. */
  setDoorGifts(doors: readonly DoorGifts[]): void;
  /** 'brew' mode: show the next moment at the cauldron (see `BrewCue`). Ignored in other modes. */
  brew(cue: BrewCue): void;
  /** Rotate the studio avatar (wardrobe/creator) by a horizontal drag delta in px. */
  turn(dx: number): void;
  /** Studio (Ropa): show the character on the ride it wears (Paseos), or on its own feet. Starts off. */
  showRide(on: boolean): void;

  /** Walk the player to a target or point (pathfinding). Resolves true on arrival, false if interrupted. */
  walkTo(target: InteractTarget | Vec2, opts?: { interact?: boolean }): Promise<boolean>;
  playerPos(): Vec2;
  teleport(pos: Vec2): void;
  emote(name: EmoteName): void;
  npcEmote(id: NpcId, name: EmoteName): void;
  celebrate(kind: CelebrateKind): void;

  setClock(c: { mode: 'real' } | { mode: 'fixed'; hour: number }): void;
  setInputEnabled(on: boolean): void;
  /** Trigger "use the nearest target" (the HUD action button). */
  useNearest(): void;

  /** Render a small PNG of an item / avatar / NPC. Cached. Returns a data: or blob: URL. */
  renderThumb(req: ThumbRequest): Promise<string>;

  /** Secretos: what this player has found (null = no secrets on this world). Safe to call again whenever it changes. */
  setSecrets(look: SecretLook | null): void;
  /**
   * Play what a press or an answer starts: 'deseo' (step = the wish, by its order), 'ocupado', 'raton',
   * 'concha', 'pulpo' (step = boots he has now; −1 = "Hoy no"). Ignored while another surprise is on.
   */
  playSecret(id: string, step?: number): void;

  on<K extends keyof WorldEvents>(ev: K, fn: (payload: WorldEvents[K]) => void): () => void;
  stats(): { fps: number; drawCalls: number; triangles: number };
  /** How the picture is doing on this device, for the parents. */
  picture(): PictureInfo;
}
