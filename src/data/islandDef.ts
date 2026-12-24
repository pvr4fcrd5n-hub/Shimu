/**
 * Island layout schema (lead-owned contract). Islands are pure data: the engine builds terrain,
 * places props, NPCs, interactive spots and collectible finds from an `IslandDef`.
 *
 * Coordinates: x grows east, z grows SOUTH (toward the camera). The gameplay camera looks north
 * (toward -z), so "far/up on screen" is -z and building fronts should face +z.
 * Units: see docs/ART_BIBLE.md (critter = 1 unit tall). Sea level is y = 0, flat land is y ≈ 1.
 * Angles (`rot`, `face`) are radians around +y; 0 means the model's front faces +z (the camera).
 */
import type { Hex, IslandId, ItemId, NpcId } from '../core/types';

/** What an interactive spot does when used. */
export type SpotService =
  | 'questboard' | 'shop' | 'boutique' | 'mailbox' | 'balloon' | 'home' | 'lighthouse'
  | 'tree' | 'plot' | 'flower' | 'bench' | 'sign' | 'pinata' | 'rosca' | 'cafe'
  /** The Gran Telescopio on Cumbre Estelar: opens the constellation of the day. */
  | 'telescope'
  /** Mora's cauldron (Pociones): opens the recipe book. */
  | 'potions'
  /** The Biblioteca Mágica: the stories that fly, and reading them. */
  | 'library'
  /** The Cine Luciérnaga: one short film a day. */
  | 'cinema'
  /** A place to fish (Pesca): the player stands on the spot and casts to `cast`. */
  | 'fishing'
  /** Laguna Cristal: Cuarzo's workbench, the crystals that sing, and his alley. */
  | 'geodes' | 'chimes' | 'bowling'
  /** Nana Coco's drinks stand (Puesto de Aguas Frescas): orders, pouring, and the money. */
  | 'aguas'
  /** The table of the twelve grapes (Las doce uvas), under its paper moon: Dec 31 – Jan 6. */
  | 'uvas'
  /** The long table of the Rosca de Reyes (Jan 5 – Jan 10): adorn it, cut it in equal parts, look for the little doll. */
  | 'reyes'
  /** Abecé's hive (La abejita que deletrea): spelling English words, in a garden of its own (world mode 'bee'). */
  | 'bee'
  /** Doctora Luna's games table (Juegos de pensar). */
  | 'games'
  /** Miss Robin's base (Escondidas): hide-and-seek with the island's friends. */
  | 'hide'
  /** Capitán Brisa's chart table (Mapas del tesoro): read a map, dig up its treasure. */
  | 'maps'
  /** The town's big project (la Rueda de la Fortuna): put in pearls, and ride it once built. */
  | 'wheel'
  /** Castor's little planet (Carrera de Planetitas): soap-box races that are won by answering. */
  | 'race'
  /** A place to visit: walking into it counts for "visit" Aventuras, but there is nothing to press. */
  | 'none';

export interface IslandDef {
  id: IslandId;
  /** Half-size of the square world area. The island must fit inside with a few units of sea margin. */
  half: number;
  seed: number;
  /** Land shape = union of soft discs. `h` is the land height at the disc centre (default 1). */
  land: LandBlob[];
  /** Hills / plateaus raised on top of the land. */
  hills?: Hill[];
  /** Ponds carved into the land (water inside the island). */
  ponds?: { x: number; z: number; r: number }[];
  /** Width of the sandy beach band at the shoreline. */
  beach: number;
  /** Areas that stay flat sand even far from the shore (big beaches). */
  beachZones?: { x: number; z: number; r: number }[];
  colors: IslandColors;
  paths: PathDef[];
  /** Paved discs (plazas, decks). */
  pads?: {
    x: number; z: number; r: number; kind: 'plaza' | 'wood' | 'stone';
    /** Level the ground under the pad to the highest point it covers (a flat stage on a slope), easing back over 1.6 u. */
    level?: boolean;
  }[];
  /** Walkable platforms above the ground or the sea (piers, bridges): rectangle centred on x,z. */
  decks?: DeckDef[];
  props: PropPlacement[];
  /** Extra props shown only during the fiesta season (Dec 16 – Jan 6). They never block walking. */
  festive?: PropPlacement[];
  scatter: ScatterDef[];
  spots: SpotDef[];
  npcs: NpcPlacement[];
  finds: FindSpawn[];
  /** Ground the scatter leaves free (the hiding places of Escondidas). */
  keepClear?: { x: number; z: number; r: number }[];
  spawn: { x: number; z: number; face?: number };
  ambient: AmbientDef;
}

export interface DeckDef { x: number; z: number; w: number; d: number; rot?: number; /** Height of the walking surface. */ y: number }

export interface LandBlob { x: number; z: number; r: number; h?: number }

export interface Hill {
  x: number; z: number; r: number; h: number;
  /** 0 = cliff-like, 1 = very soft slope */
  soft?: number;
  /** Flat top: this share of the radius (0–0.95) stays level and the whole rise happens in the rim outside it (a terrace with a riser). */
  flat?: number;
}

export interface IslandColors {
  grass: Hex;
  grass2: Hex;
  sand: Hex;
  path: Hex;
  cliff: Hex;
  shallow: Hex;
  deep: Hex;
  plaza?: Hex;
  /**
   * Mountain bands (optional): above `rockAt` the ground turns to bare rock, above `snowAt` to snow
   * (heights in world units; flat land is y ≈ 1). The painted grass blades and flowers stop at the rock.
   */
  high?: { rockAt: number; rock: Hex; snowAt: number; snow: Hex };
  /** 'clouds': the sea around the island is a floor of soft clouds (shallow = billow tops, deep = hollows). */
  sea?: 'water' | 'clouds';
  /** The colour of a sea that shines by itself at night, most of all where it is shallow. */
  glow?: Hex;
  /** Pond water colours, when they should differ from the sea's (default: shallow and deep). */
  pond?: { shallow: Hex; deep: Hex };
}

export interface PathDef { pts: [number, number][]; w: number; kind: 'sand' | 'stone' | 'plank' }

export interface PropPlacement {
  /** Optional id so spots can attach to this prop. */
  id?: string;
  /** Prop model id registered in the engine's prop registry. */
  model: string;
  x: number;
  z: number;
  /** Absolute height of the model's base (default: the ground height; use 0 for things floating on the sea). */
  y?: number;
  rot?: number;
  /** Uniform scale (default 1). */
  s?: number;
  params?: Record<string, string | number | boolean>;
  /** Collision radius. 0 = walk-through. Default: the model's own footprint. */
  solid?: number;
  /** Name shown/spoken when tapped (ambient English). */
  label?: { es: string; en: string };
  /**
   * For what comes to an island that is already played on: the ground it needs free (radius). Nothing
   * else there moves or changes its shape for it; only what was scattered on that ground is left out.
   */
  late?: number;
}

export interface ScatterDef {
  models: string[];
  count: number;
  area: 'grass' | 'beach' | 'all' | { x: number; z: number; r: number };
  minDist?: number;
  avoidPaths?: boolean;
  /** Scale range. */
  s?: [number, number];
  seed?: number;
  /** Scattered props block walking (default false: grass, flowers and pebbles are walk-through). */
  solid?: boolean;
}

export interface SpotDef {
  id: string;
  service: SpotService;
  x: number;
  z: number;
  /** Reach radius (default 1.6). */
  r?: number;
  /** Kid-facing Spanish label ("Tablón de misiones"). */
  label: string;
  /** Id of the PropPlacement this spot belongs to (it wobbles when used; its height places the marker). */
  prop?: string;
  /** Height of the quest marker above the ground (default: the prop's height, or 1.15). */
  top?: number;
  icon?: string;
  /** Item the spot gives: the fruit of a 'tree' spot. */
  item?: ItemId;
  /** 'fishing' spots: where the float lands, in the water (the player stands on the spot, facing it). */
  cast?: { x: number; z: number };
  /** Only usable during the fiesta season (piñata, Rosca de Reyes). */
  season?: 'fiesta';
  /** It came later: nothing on the island moves for it (see `PropPlacement.late`). */
  late?: boolean;
}

export interface NpcPlacement {
  npc: NpcId;
  x: number;
  z: number;
  face?: number;
  /** Wander radius around the placement (0 = stays put). */
  wander?: number;
  /** Local hours [from, to) when the NPC is out; default always. */
  hours?: [number, number];
}

export interface FindSpawn {
  id: string;
  x: number;
  z: number;
  /** Where it lies now, if something was built on its place later. (x, z) still keeps the plants away: with other numbers every bush of the island would grow somewhere else. */
  aside?: [x: number, z: number];
  tag: 'concha' | 'bicho' | 'pez' | 'fruta' | 'flor' | 'tesoro';
  /** Candidate items; one is chosen per day (seeded by day + spawn id). */
  items: ItemId[];
  /** Chance of being present on a given day (default 1). */
  chance?: number;
  kind?: 'ground' | 'air' | 'tree' | 'dig';
  /** Only there at these hours (local, may wrap midnight): a night butterfly. Nothing an Aventura or a collection needs may depend on it. */
  hours?: [number, number];
}

export interface AmbientDef {
  music: { day: string; evening: string; night: string };
  butterflies?: number;
  birds?: number;
  fireflies?: boolean;
  snow?: boolean;
}
