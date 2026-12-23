/**
 * Biblioteca Mágica: what a story is (docs/STORIES.md says how to write one).
 *
 *  - `StoryMeta` (src/data/stories/meta.ts) is what the shelf shows and the rules need; it is always
 *    loaded. Ids are forever: saves are keyed by them.
 *  - `StoryBody` (one file per story) is the text, the scenes and the questions; it is only loaded
 *    when somebody opens the library.
 *
 * A page is a few short sentences and a little scene that stands up out of the book, like a pop-up
 * book: a paper background (`set`), things (`props`) and characters (`cast`). Scenes are plain data;
 * src/engine/library/ draws them.
 */
import type { AnySpeciesId, EquippedOutfit, Hex, NpcId } from '../../core/types';
import type { DinoSetId } from './films/dino';
import type { LifeCutoutId, LifeSetId } from './films/life';
import type { PlaySetId } from './films/play';
import type { SkyCutoutId, SkySetId } from './films/sky';
import type { PropId } from './props';

export type StoryId = string;

/** The picture on a book's cover. */
export type EmblemId =
  | 'star' | 'moon' | 'sun' | 'heart' | 'cloud' | 'leaf' | 'flower' | 'shell' | 'snow' | 'drop' | 'key' | 'letter' | 'paw' | 'crown' | 'pixel' | 'print'
  | 'butterfly' | 'volcano' | 'planet' | 'bottle' | 'cup';

export interface StoryMeta {
  id: StoryId;
  title: string;
  /** The title in English, simple words. */
  english: string;
  /**
   * A book in English: `title` and `english` are its English title, `spanish` says what it means, its text and
   * questions are in English and every page brings its Spanish (`StoryPage.es`), shown only when it is asked for.
   */
  lang?: 'en';
  spanish?: string;
  /** Which shelf it lives on (`SHELVES`). */
  shelf: string;
  /** 1 = a new reader, 2 = reads alone, 3 = long and with a mystery, 4 = in chapters, for several days. */
  level: 1 | 2 | 3 | 4;
  cover: { color: Hex; trim: Hex; emblem: EmblemId };
  /** It flew away: it must be caught on the island before it is on the shelf. */
  wild?: boolean;
  /** Level 4: how many chapters it has (`StoryBody.chapters` has as many). Each one pays a little the first time. */
  parts?: number;
  /** Who is in it, under the title: 'Con {a} y {b}' (the family's own names are put in when it is shown). */
  starring?: string;
}

export interface ShelfMeta {
  id: string;
  name: string;
  /** Given once, when every story of the shelf was read. */
  prize: string;
  /** Its stories are films: they are watched in the island's cinema and not on the library's shelves. */
  film?: true;
  /** Its books are in English: Miss Robin keeps this shelf and asks the questions. */
  lang?: 'en';
}

// ───────────── scenes ─────────────

/** The paper background that stands up behind the page. */
export type SetId =
  | 'meadow' | 'forest' | 'beach' | 'sea' | 'underwater' | 'mountain' | 'clouds' | 'room' | 'town' | 'cave'
  /** The room with rain in its window. */
  | 'rainy_room'
  // Cuentos de Lunaria (src/engine/library/lunaria/sets.ts says what each `time` means there)
  | 'attic' | 'lunaria' | 'lunaria_gray' | 'lunaria_snow' | 'whispers' | 'mist' | 'tower' | 'loom' | 'dining' | 'bedroom' | 'silence' | 'lookout'
  // the films of the cinema (./films/)
  | SkySetId | LifeSetId | PlaySetId | DinoSetId;
export type TimeId = 'day' | 'sunset' | 'night';
/** What moves in the air. */
export type SceneFx =
  | 'stars' | 'snow' | 'rain' | 'bubbles' | 'petals' | 'leaves' | 'fireflies' | 'sparkles' | 'hearts' | 'notes' | 'zzz'
  /** Little lights that rise and swirl (stars let out of their jars, names flying home); dust in a ray of light; low mist. */
  | 'lights' | 'dust' | 'mist';

/** What a character is doing. (Paper characters bob, shake, spin or sleep: the nearest thing is used.) */
export type ActId =
  | 'idle' | 'wave' | 'cheer' | 'dance' | 'sit' | 'sleep' | 'think' | 'sad' | 'talk' | 'nod' | 'surprise' | 'eat' | 'hop' | 'spin' | 'give' | 'push';
export type MoodId = 'happy' | 'sad' | 'sleepy' | 'surprise' | 'angry';

/** Paper characters with a face, for things that come alive. */
export type CutoutId =
  | 'star' | 'cloud' | 'moon' | 'sun' | 'drop' | 'seed' | 'seed_root' | 'seedling' | 'bud' | 'sunflower' | 'leaf' | 'snowflake' | 'lighthouse' | 'boat' | 'whale' | 'octopus' | 'book' | 'island' | 'kite' | 'lamp'
  // Cuentos de Lunaria
  | 'spark' | 'spark_out' | 'weaver' | 'swallower' | 'echo' | 'pillow'
  // the books in English
  | 'cupcrab'
  | SkyCutoutId | LifeCutoutId;

/**
 * How a story's own character looks. Island friends, 'lumi', 'you' and 'pet' need no entry, and neither
 * do the family of the Cuentos de Lunaria (`RoleId`, src/data/stories/family.ts).
 */
export type CastLook =
  | {
    critter: AnySpeciesId; fur?: Hex; belly?: Hex; accent?: Hex; eyes?: 'dot' | 'oval' | 'sparkle' | 'sleepy'; outfit?: EquippedOutfit;
    /** Clothes that only exist in stories: model id → colours (src/engine/critter/outfits/story.ts). */
    costume?: Record<string, Hex[]>;
    /** Made of crystal, as the foxes of Lunaria are: clear, or clouded over when nobody says its name. */
    skin?: 'crystal' | 'clouded';
    size?: number; es: string; en: string;
  }
  /** An island friend in other clothes, for one book: `wear` in place of theirs ({} = none), `costume` over them. A touch says who they are, or `es` / `en`. */
  | { friend: NpcId; wear?: EquippedOutfit; costume?: Record<string, Hex[]>; size?: number; es?: string; en?: string }
  | { cutout: CutoutId; color: Hex; size?: number; es: string; en: string };

/**
 * Places on the page: `x` −1 (left edge) … 1 (right edge), `z` −1 (back) … 1 (front), `y` how high it
 * floats (0 = on the ground, 1 = as high as a character is tall). `size` 1 = its usual size. `tilt` = how far
 * it leans to its side round its own middle, in degrees: 30 falls to the right, 180 is upside down.
 */
interface At { x: number; z: number; y?: number; size?: number; tilt?: number }

export interface CastAt extends At {
  /** An island friend's id ('mora'), 'lumi', 'you' (the player), 'pet' (their pet), or a key of the story's `cast`. */
  who: NpcId | 'lumi' | 'you' | 'pet' | string;
  /** Where it looks. 'front' = at the reader (default). */
  look?: 'left' | 'right' | 'front' | 'back';
  /** In a `theatre` story: it comes in from beyond that side instead of standing up out of the page. */
  from?: 'left' | 'right' | 'above' | 'below';
  does?: ActId;
  mood?: MoodId;
  /** Its tail beats this many times, rests and beats again, whatever else it is doing. */
  taps?: number;
}

export interface PropAt extends At {
  is: PropId;
  /** Turn, in degrees. */
  turn?: number;
  /** Main colour, for props that take one (house roof, balloon, moon…). */
  color?: Hex;
  /** How it is right now, for props that change ({ moons: 3, cloth: true } on the Moon Mirror). */
  with?: Record<string, string | number | boolean>;
}

export interface SceneSpec {
  set: SetId;
  time?: TimeId;
  fx?: SceneFx;
  props?: PropAt[];
  cast?: CastAt[];
}

// ───────────── text ─────────────

export interface StoryPage {
  /**
   * One to four short sentences. `[luna|moon]` marks a word the child can tap to hear in English.
   * `{nombre}` is the player's name; the Cuentos de Lunaria use the family's (`FamilyNames`).
   * A line break starts a new paragraph and `*…*` is said in a whisper (slanted letters).
   */
  text: string;
  /** In a book in English: the same page in Spanish, for whoever asks what it says. (Its marks are `[drum|tambor]`.) */
  es?: string;
  scene: SceneSpec;
  /**
   * Films only: where the camera drifts to while the page is told. `x` −1 … 1 across, `y` 0 (the ground)
   * … 1 (the top), `zoom` 1 = the whole stage … 1.8 = close. Without it, the whole stage.
   */
  shot?: { x?: number; y?: number; zoom?: number };
}

export interface StoryQuestion {
  ask: string;
  right: string;
  wrong: [string, string];
  /** Page (from 1) where the answer is: the book opens there again after a wrong answer. */
  page: number;
  /** In a book in English: the question in Spanish. */
  es?: string;
}

export interface StoryChapter { /** Page (from 1) where it starts. */ from: number; title: string }

export interface StoryBody {
  id: StoryId;
  cast?: Record<string, CastLook>;
  pages: StoryPage[];
  /** Two or three questions whose answer is said on a page. In a story with chapters, one or two of each. */
  quiz: StoryQuestion[];
  /** Level 4: where each chapter starts. Its questions (those whose page is in it) are asked at its end. */
  chapters?: StoryChapter[];
  /**
   * Told like a puppet theatre: while the place is the same the paper stays up, and what changes from
   * one page to the next moves there on its own (characters walk, things appear and go).
   */
  theatre?: true;
}

export type Story = StoryMeta & StoryBody;
