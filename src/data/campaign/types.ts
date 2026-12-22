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
/** Who can speak in a scene. Friends stand on their island; the others come floating in. */
export type Voice = NpcId | 'lumi' | 'bruma' | SparkId;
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
 */
export type SceneCue = 'gift' | 'pop' | 'lamp' | 'peek' | 'puff' | 'dance' | 'snore' | 'dark' | 'beam';

export type Beat =
  | { who: Voice; say: string; feel?: Feel; cue?: SceneCue; clue?: string }
  | { cue: SceneCue }
  | { who: Voice; ask: string; feel?: Feel; options: Answer[] };

/** What the player can answer. `again`: after the reply the question comes back (a wrong name, a wrong guess). */
export interface Answer { text: string; reply: Beat[]; again?: true }

/** Where a step happens: the marker stands there and "¡Vamos!" walks there. */
export type Place = { npc: NpcId } | { spot: string } | { at: Vec2 };

/**
 * What finishes a step. None of them may ever have to wait for the next day.
 *   meet    use the friend: the scene plays instead of the chat
 *   go      walk to the place (a place with a screen of its own: use it, and the scene plays first)
 *   home    bring the colour (or Bruma) that goes along to the Faro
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
  | { type: 'count'; stat: 'hides' | 'games' | 'maps'; n: number };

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
  shows?: SparkId | 'bruma';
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

export interface Campaign {
  title: string;
  sparks: SparkDef[];
  chapters: Chapter[];
  /** What Bruma says when greeted once she lives at the Faro: one a day, in order. */
  after: string[];
}
