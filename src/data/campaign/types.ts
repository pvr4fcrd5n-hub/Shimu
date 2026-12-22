/**
 * The format of "El secreto del Faro", the story that goes through every island and every activity
 * (docs/GAME_DESIGN.md "El secreto del Faro"). The text is in ./chapters.ts, the rules in
 * src/core/campaign.ts, what it looks like on the islands in src/engine/world/story.ts.
 *
 * Only data: a chapter is a list of steps, a step is something to do on the islands and the scene that
 * follows. Ids are saved in profiles as counts of what was finished, so chapters and steps are only ever
 * added at the end, never moved or taken out.
 */
import type { Hex, IslandId, ItemId, NpcId, Reward, Vec2 } from '../../core/types';

/** The seven colours of the Faro, in the order of the rainbow. */
export type SparkId = 'rojo' | 'naranja' | 'amarillo' | 'verde' | 'azul' | 'anil' | 'violeta';
/** The eighth, whom nobody sees: ultraviolet light. Not a colour of the lamp's: she has no band of her own. */
export type HiddenId = 'ultra';
/** Everybody small who floats and is not Lumi. */
export type LightId = SparkId | HiddenId | 'bruma';
/** Who can speak in a scene. Friends stand on their island; the others come floating in. */
export type Voice = NpcId | 'lumi' | LightId;
export type Feel = 'happy' | 'cheer' | 'wow' | 'think' | 'sad' | 'shy' | 'sleepy' | 'proud';

/**
 * Something that happens in a scene besides words.
 *   gift    the items of the step fly into the bag (`Step.gift`), with their card
 *   pop     the colour of the chapter jumps out of where it was hiding
 *   lamp    the colour flies up into the lamp of the Faro: a flash, and one more band of light
 *   peek    far away, Bruma looks out from behind something and is gone
 *   puff    Bruma vanishes in a puff of mist
 *   dance   the player dances
 *   snore   a long snore (the lamp of chapter 2)
 *   dark    the lamp is lit and nothing is seen: the sky stays dark
 *   beam    Bruma wraps the Faro and the seven colours cross the sky; everybody comes out to look
 *   glint   somebody nobody sees goes by: the stones light up where she passes, one after another
 *   bloom   the light that cannot be seen comes out of the Faro in a ring that runs over the whole island: flowers
 *           show their secret drawings, stones and all that is bright shine, and it stays until the scene is over
 */
export type SceneCue = 'gift' | 'pop' | 'lamp' | 'peek' | 'puff' | 'dance' | 'snore' | 'dark' | 'beam' | 'glint' | 'bloom';

/** `as`: the name on their tag while it is not yet theirs (somebody who has not said who they are). */
export type Beat =
  | { who: Voice; as?: string; say: string; feel?: Feel; cue?: SceneCue; clue?: string }
  | { cue: SceneCue }
  | { who: Voice; as?: string; ask: string; feel?: Feel; options: Answer[] };

/** What the player can answer. `again`: after the reply the question comes back (a wrong name, a wrong guess). */
export interface Answer { text: string; reply: Beat[]; again?: true }

/** Where a step happens: the marker stands there and "¡Vamos!" walks there. */
export type Place = { npc: NpcId } | { spot: string } | { at: Vec2 };

/**
 * What finishes a step. None of them may ever have to wait for the next day.
 *   meet    use the friend: the scene plays instead of the chat
 *   go      walk to the place (a place with a screen of its own: use it, and the scene plays first)
 *   home    bring the colour (or Bruma, or the guest of the chapter) that goes along to the Faro
 *   find    pick up the things that lie at `at`; they are there only for this step
 *   still   stand still near the place for some seconds, without touching anything
 *   follow  Bruma flits from point to point as the player comes near; at the last one she stays: use her
 *   catch   the colour is what bites at that fishing place, whatever was caught there today
 *   wear    put on this piece · decorate: put this piece in the house
 *   shake   shake trees (a tree that already gave its fruit today counts too)
 *   event   one of the things the islands already tell the Aventuras
 *   count   one of the player's counters grows by `n` from where it was when the step began
 */
export type StoryGoal =
  | { type: 'meet' }
  | { type: 'go' }
  | { type: 'home' }
  | { type: 'find'; model: string; one: string; at: Vec2[] }
  | { type: 'still'; seconds: number }
  | { type: 'follow'; at: Vec2[] }
  | { type: 'catch' }
  | { type: 'wear'; item: ItemId }
  | { type: 'decorate'; item: ItemId }
  | { type: 'shake'; n: number }
  | { type: 'event'; event: 'story' | 'film' | 'brew'; n: number }
  | { type: 'count'; stat: 'hides' | 'games' | 'maps' | 'songs' | 'bowl:ends'; n: number };

/** A button of the tracker when the step is done in a screen, not at a place. */
export type StepDoor = 'wardrobe' | 'room';

export interface Step {
  /** What to do, for a new reader: "Sacude 3 árboles". */
  todo: string;
  goal: StoryGoal;
  place?: Place;
  /** The island it happens on, when it is not the chapter's. */
  island?: IslandId;
  door?: StepDoor;
  /** Who can be seen waiting at the place while the step is open. */
  shows?: LightId;
  /** Given when the step begins (what it needs) … */
  start?: Reward;
  /** … or at the `gift` cue of its scene. */
  gift?: Reward;
  /** Said while it is being done, after the first, the second… (a line of Lumi in a small bubble). */
  meanwhile?: string[];
  scene: Beat[];
}

/** A clue in the detective's notebook. `icon` is a name of the icon set (src/ui/kit/icons). */
export interface Clue { id: string; icon: string; text: string }

export interface Chapter {
  id: string;
  title: string;
  /** One line under the title. Never tells how it ends. */
  teaser: string;
  island: IslandId;
  /** The colour that comes home at the end of it. */
  spark?: SparkId;
  /** Or who comes home without being a colour of the lamp … */
  guest?: HiddenId;
  /** … and goes about unseen among these points of the chapter's island during its first `steps` steps: things light up as she passes. */
  haunts?: { at: Vec2[]; steps: number };
  /** Lumi's words when the chapter opens. */
  opening: Beat[];
  steps: Step[];
  clues: Clue[];
  /** Paid with the card at the end. Never stars: those come from the real day. */
  reward: Reward;
  /** What the notebook says of it once it is finished. */
  recap: string;
}

/** A colour of the Faro. */
export interface SparkDef {
  id: SparkId;
  name: string;
  english: string;
  /** Main colour, light, deep. */
  colors: [Hex, Hex, Hex];
  /** One word about them, for the notebook. */
  is: string;
}

/** The one nobody sees, told as the colours are. */
export type HiddenDef = Omit<SparkDef, 'id'> & { id: HiddenId };

/** What is said at the Faro on a day like any other. */
export interface AfterLine { who: 'bruma' | HiddenId; say: string }

export interface Campaign {
  title: string;
  sparks: SparkDef[];
  /** The one nobody sees. */
  hidden: HiddenDef;
  chapters: Chapter[];
  /** With this many chapters finished the Faro shines again and Bruma lives there, whatever comes after. */
  lit: number;
  /** What Bruma says when greeted once she lives at the Faro: one a day, in order … */
  after: string[];
  /** … and, once the whole story is over, these first. */
  last: AfterLine[];
}
