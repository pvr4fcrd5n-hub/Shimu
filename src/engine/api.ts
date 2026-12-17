/**
 * WorldApi — the only surface the UI and app layers use to talk to the 3D world (lead-owned contract).
 * The engine never mutates the save: it emits events; src/app/bridge.ts turns them into core actions.
 * A no-3D implementation lives in src/engine/stub.ts so UI can be built and tested without WebGL.
 */
import type { AvatarSpec, CritterLook, EquippedOutfit, IslandId, ItemId, NpcId, ProfileId, Vec2 } from '../core/types';
import type { SpotService } from '../data/islandDef';

export type { SpotService };

/**
 * explore   free roaming on the island (default)
 * dialogue  camera frames the player and `opts.target`; input off
 * wardrobe  studio backdrop with the player's avatar on a pedestal (outfits)
 * creator   studio backdrop with the preview avatar set by setPreview (profile creation)
 * lesson    small stage with the teacher NPC (`opts.npc`) and the player reacting to answers
 * cinematic input off, wide slow camera over the island, the player hidden (title screen)
 * room      inside the player's room (decorating)
 * paused    stop simulating/rendering (a full-screen panel covers the world)
 */
export type WorldMode = 'explore' | 'dialogue' | 'wardrobe' | 'creator' | 'lesson' | 'cinematic' | 'room' | 'paused';

export type InteractTarget =
  | { kind: 'npc'; id: NpcId }
  | { kind: 'visitor'; id: ProfileId }
  | { kind: 'spot'; id: string; service: SpotService };

export type EmoteName = 'wave' | 'cheer' | 'dance' | 'sit' | 'think' | 'sad' | 'spin' | 'talk' | 'nod' | 'surprise';

export type CelebrateKind = 'confetti' | 'hearts' | 'sparkle' | 'levelup' | 'stars';

export type MarkerKind = 'study' | 'island' | 'life' | 'mail' | 'gift' | 'new';

export interface WorldEvents {
  /** First frame of the current island/mode is on screen. */
  ready: undefined;
  /** The nearest usable thing in reach changed (null = nothing). `label` is kid-facing Spanish. */
  near: { target: InteractTarget | null; label: string };
  /** The player used a target (tapped it, or pressed the action button while near). */
  interact: { target: InteractTarget };
  /** Picked up a collectible find. */
  collect: { spawn: string; item: ItemId };
  /** Shook a tree spot. */
  shake: { spot: string };
  /** The player walked into a spot's reach (once per entry; feeds "visit" Aventuras). */
  visit: { spot: string };
  /** Finished arriving on an island. */
  arrive: { island: IslandId };
  /** Tapped a labelled world object (ambient English). */
  label: { es: string; en: string };
  /** The floating joystick changed (for drawing it in the HUD). null = hidden. */
  stick: { x: number; y: number; dx: number; dy: number } | null;
  /** Player started/stopped moving (HUD can fade while walking). */
  moving: { moving: boolean };
}

export type ThumbRequest =
  | { kind: 'item'; item: ItemId; size?: number }
  | { kind: 'avatar'; avatar: CritterLook; outfit?: EquippedOutfit; size?: number; pose?: 'bust' | 'full' }
  | { kind: 'npc'; npc: NpcId; size?: number };

export interface ViewInsets { top: number; right: number; bottom: number; left: number }

export interface WorldApi {
  /** Attach to a canvas and start the render loop. Resolves when the engine is initialised. */
  mount(canvas: HTMLCanvasElement): Promise<void>;
  dispose(): void;
  setQuality(q: 'low' | 'medium' | 'high'): void;

  /** Load and show an island. `spawn`: a spot id or 'default'. Resolves when it is playable. */
  loadIsland(id: IslandId, opts?: { spawn?: string; at?: Vec2; instant?: boolean }): Promise<void>;
  island(): IslandId | null;

  /** The player's look. Applies live in every mode. */
  setPlayer(avatar: AvatarSpec, outfit: EquippedOutfit): void;
  /** Avatar shown in 'creator' mode. */
  setPreview(avatar: AvatarSpec, outfit?: EquippedOutfit): void;
  /** Other profiles strolling on the island (the twin). */
  setVisitors(list: { id: ProfileId; name: string; avatar: AvatarSpec; outfit: EquippedOutfit }[]): void;
  /** Find spawn ids already collected today (hidden). */
  setCollected(spawnIds: string[]): void;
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

  setMode(mode: WorldMode, opts?: { target?: InteractTarget; npc?: NpcId }): void;
  mode(): WorldMode;
  /** Screen area (CSS px from each edge) covered by UI, so the subject is framed in the free area. */
  setViewInsets(insets: Partial<ViewInsets>): void;
  /** Rotate the studio avatar (wardrobe/creator) by a horizontal drag delta in px. */
  turn(dx: number): void;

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

  on<K extends keyof WorldEvents>(ev: K, fn: (payload: WorldEvents[K]) => void): () => void;
  stats(): { fps: number; drawCalls: number; triangles: number };
}
