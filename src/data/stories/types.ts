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
import type { PropId } from './props';

export type StoryId = string;

/** The picture on a book's cover. */
export type EmblemId =
  | 'star' | 'moon' | 'sun' | 'heart' | 'cloud' | 'leaf' | 'flower' | 'shell' | 'snow' | 'drop' | 'key' | 'letter' | 'paw' | 'crown';

export interface StoryMeta {
  id: StoryId;
  title: string;
  /** The title in English, simple words. */
  english: string;
  /** Which shelf it lives on (`SHELVES`). */
  shelf: string;
  /** 1 = a new reader, 2 = reads alone, 3 = long and with a mystery. */
  level: 1 | 2 | 3;
  cover: { color: Hex; trim: Hex; emblem: EmblemId };
  /** It flew away: it must be caught on the island before it is on the shelf. */
  wild?: boolean;
}

export interface ShelfMeta {
  id: string;
  name: string;
  /** Given once, when every story of the shelf was read. */
  prize: string;
}

// ───────────── scenes ─────────────

/** The paper background that stands up behind the page. */
export type SetId = 'meadow' | 'forest' | 'beach' | 'sea' | 'underwater' | 'mountain' | 'clouds' | 'room' | 'town' | 'cave';
export type TimeId = 'day' | 'sunset' | 'night';
/** What moves in the air. */
export type SceneFx = 'stars' | 'snow' | 'rain' | 'bubbles' | 'petals' | 'leaves' | 'fireflies' | 'sparkles' | 'hearts' | 'notes' | 'zzz';

/** What a character is doing. (Paper characters bob, shake, spin or sleep: the nearest thing is used.) */
export type ActId =
  | 'idle' | 'wave' | 'cheer' | 'dance' | 'sit' | 'sleep' | 'think' | 'sad' | 'talk' | 'nod' | 'surprise' | 'eat' | 'hop' | 'spin' | 'give' | 'push';
export type MoodId = 'happy' | 'sad' | 'sleepy' | 'surprise' | 'angry';

/** Paper characters with a face, for things that come alive. */
export type CutoutId =
  | 'star' | 'cloud' | 'moon' | 'sun' | 'drop' | 'seed' | 'seed_root' | 'seedling' | 'bud' | 'sunflower' | 'leaf' | 'snowflake' | 'lighthouse' | 'boat' | 'whale' | 'octopus' | 'book' | 'island' | 'kite' | 'lamp';

/** How a story's own character looks. Island friends, 'lumi', 'you' and 'pet' need no entry. */
export type CastLook =
  | { critter: AnySpeciesId; fur?: Hex; belly?: Hex; accent?: Hex; eyes?: 'dot' | 'oval' | 'sparkle' | 'sleepy'; outfit?: EquippedOutfit; size?: number; es: string; en: string }
  | { cutout: CutoutId; color: Hex; size?: number; es: string; en: string };

/**
 * Places on the page: `x` −1 (left edge) … 1 (right edge), `z` −1 (back) … 1 (front), `y` how high it
 * floats (0 = on the ground, 1 = as high as a character is tall). `size` 1 = its usual size.
 */
interface At { x: number; z: number; y?: number; size?: number }

export interface CastAt extends At {
  /** An island friend's id ('mora'), 'lumi', 'you' (the player), 'pet' (their pet), or a key of the story's `cast`. */
  who: NpcId | 'lumi' | 'you' | 'pet' | string;
  /** Where it looks. 'front' = at the reader (default). */
  look?: 'left' | 'right' | 'front' | 'back';
  does?: ActId;
  mood?: MoodId;
}

export interface PropAt extends At {
  is: PropId;
  /** Turn, in degrees. */
  turn?: number;
  /** Main colour, for props that take one (house roof, balloon, moon…). */
  color?: Hex;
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
   * `{nombre}` is the player's name.
   */
  text: string;
  scene: SceneSpec;
}

export interface StoryQuestion {
  ask: string;
  right: string;
  wrong: [string, string];
  /** Page (from 1) where the answer is: the book opens there again after a wrong answer. */
  page: number;
}

export interface StoryBody {
  id: StoryId;
  cast?: Record<string, CastLook>;
  pages: StoryPage[];
  /** Two or three questions whose answer is said on a page. */
  quiz: StoryQuestion[];
}

export type Story = StoryMeta & StoryBody;
