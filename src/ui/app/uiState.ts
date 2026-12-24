/**
 * Non-persistent UI state (lead-owned contract): the stack of open screens, the queue of
 * celebration "moments", and what the 3D world tells the HUD (nearby target, joystick, tapped word).
 * Screens never talk to each other: they open/close through this API.
 */
import type { GameEvent, HomePlace, IslandId, ItemId, NpcId, PackId, ProfileId, QuestId, StudyMode } from '../../core/types';
import type { MusicTrack } from '../../audio';
import type { InteractTarget, ViewInsets } from '../../engine/api';

/** Every screen of the game and the props it takes. A screen module registers itself with `defineScreen`. */
export interface ScreenProps {
  /** Who is playing? Profile picker shown at launch and from the menu. */
  title: { reason?: 'launch' | 'switch' };
  /** Create (or re-look) a profile: name + species + colours. `profile` set = edit that profile's look. */
  creator: { profile?: ProfileId };
  /** Small menu behind the avatar chip: switch player, settings, Zona de papás. */
  menu: Record<string, never>;
  /** Mi día: Tareas de hoy / Aventuras / Estudio, Regalo del día, ¡Día completo! */
  quests: { tab?: 'life' | 'island' | 'study' };
  /** Ropero: dress the avatar (3D studio behind). */
  /** `item`: its piece shown first (the story's hat). */
  wardrobe: { slot?: string; item?: ItemId };
  /** Mochila: finds, gifts, seeds, gift boxes. */
  bag: { tab?: 'finds' | 'seeds' | 'boxes' | 'potions' | 'other' };
  /** Álbum: finds by kind with their English word, collections, stickers. */
  album: { tab?: 'finds' | 'photos' | 'collections' | 'stickers' | 'secrets'; /** Hallazgos: scroll to this find tag's section ('constelacion'). */ section?: string };
  /** Opening one gift box (interactive shake → loot). No boxId = the next unopened box. */
  box: { boxId?: string };
  /** Globo de Capitán Brisa: travel between islands. */
  /** `mark`: the island the story goes on, pointed out. */
  map: { mark?: IslandId };
  /** Tiendita de Tito: buy seeds/treats, buy furniture (Muebles), sell finds. */
  /** `section: 'garden'` = Muebles, scrolled to "Para tu jardín". */
  shop: { tab?: 'buy' | 'furniture' | 'sell'; section?: 'garden' };
  /** Taller de Castor: Estilos (wallpapers, floors, fences, grounds) and Ampliar mi casita. No `tab` = Ampliar when it can be done now. */
  workshop: { tab?: 'styles' | 'expand' };
  /** Boutique: buy outfit pieces with pearls. */
  boutique: { tab?: 'today' | 'catalogue' | 'paint' };
  /** Taller de color (bare, world creator): paint one owned piece of clothing. */
  dye: { item: ItemId };
  /** Premios: real-life coupons the parents offer (bought with pearls). */
  premios: Record<string, never>;
  /** Buzón: letters and the Cariñito for the twin. */
  mail: { compose?: boolean };
  /** Faro de Estrellas: family stars and shared milestones. */
  lighthouse: Record<string, never>;
  /** Amigos: the island friends and their hearts. */
  friends: Record<string, never>;
  /** Talking to an island friend (dialogue, daily chat, gifts, services). */
  talk: { npc: NpcId };
  /** Tapping the twin's avatar on the island. */
  visitor: { profile: ProfileId };
  /** One garden plot: plant / water / harvest. */
  garden: { plot: string };
  /**
   * Inside a casita (bare, world mode 'room'). No `owner` = the active player's own room;
   * `owner` = visiting that sibling's room (read-only). `edit` opens straight into "Decorar".
   * `place: 'garden'` starts out in the garden instead of inside the house.
   */
  room: { owner?: ProfileId; edit?: boolean; place?: HomePlace; /** with `edit`: this piece from "Mis muebles" in hand. */ item?: ItemId };
  /** Fiesta: the piñata and the Rosca de Reyes. */
  pinata: Record<string, never>;
  rosca: Record<string, never>;
  /** Sound, voice, quality. */
  settings: Record<string, never>;
  /**
   * Gran Telescopio (Cumbre Estelar): today's "Constelación del día", joined star by star, and
   * "Mis constelaciones". `preview` (debug only, never pays): show that constellation complete.
   */
  telescope: { preview?: string };
  /** Pesca at the fishing spot `spot` (a spot id with service 'fishing'). */
  fishing: { spot: string };
  /** Mi mascota (bare, world mode 'pet'): choose an egg, wait for it to open, care for the pet. */
  pet: Record<string, never>;
  /** Pociones (bare, world mode 'brew'): Mora's recipe book and her cauldron. */
  potions: Record<string, never>;
  /** Biblioteca Mágica (bare, world mode 'library'): the shelf of stories and reading them. `story`: go straight to that book; `caught`: it was just caught on the island. */
  library: { story?: string; caught?: boolean };
  /** Cine Luciérnaga (bare, world mode 'cinema'): today's film and the ones already seen. `film`: play that one at once (it must be open). */
  cinema: { film?: string };
  /** Juegos de pensar (Doctora Luna's games table): the hub, or straight into `game`. */
  games: { game?: 'parejas' | 'luces' | 'patron' };
  /**
   * Escondidas (bare, over the island): Miss Robin's card, counting, looking for the friends, the party.
   * `level` (debug): play that level at once, if it is open.
   */
  hide: { level?: number };
  /** La Rueda de la Fortuna: putting pearls in while it is built (sheet); a stage being built (bare, world mode 'wheel'); riding it (the same mode). */
  wheel: Record<string, never>;
  wheelShow: { stage: number };
  wheelRide: Record<string, never>;
  /**
   * Mapas del tesoro (bare, over the island): Capitán Brisa's maps on their string, the map, the hunt,
   * the chest. `level` (debug): open that map at once, if it can be played.
   */
  maps: { level?: number };
  /**
   * Carrera de Planetitas (bare, world mode 'race'): the planets and carts seen from space, the race with its
   * questions, and how it went. `planet`: show that one first.
   */
  race: { planet?: 'pradera' | 'playa' | 'dulce' | 'nieve' | 'luna' };
  /**
   * Laguna Cristal's three games (bare, world mode 'spotgame'): Cuarzo's geodes, the crystals that sing and his
   * bowling alley. Each stands at its own spot (`SPOT_GAMES` in src/app/bridge.ts).
   */
  geodes: Record<string, never>;
  chimes: Record<string, never>;
  bowling: Record<string, never>;
  /** Puesto de Aguas Frescas (bare, world mode 'spotgame'): Nana Coco's stand on Cayo Coral. */
  aguas: Record<string, never>;
  /** Las doce uvas (bare, world mode 'spotgame'): the table on the beach, from Dec 31 to Jan 6. */
  uvas: Record<string, never>;
  /** La Rosca de Reyes (bare, world mode 'spotgame'): the long table on the plaza, from Jan 5 to Jan 10. */
  reyes: Record<string, never>;
  /** La abejita que deletrea (bare, world mode 'bee'): Abecé's jars, spelling, and how it went. `level`: start with that jar at once. Opened with `enterBee` (screens/abeja/enter.ts). */
  bee: { level?: number | 'concurso' };
  /** Una plática en inglés (bare, world mode 'dialogue' with that friend): `id` = that one ("robin-1"); else the one this friend has for today, or its next. */
  chat: { npc: NpcId; id?: string };
  /** Pasaporte de inglés (full): a page for each friend with the stamps of the chats. `npc`: open at that page; `stamp`: the one that has just been won falls on it. */
  passport: { npc?: NpcId; stamp?: string };
  /** El cuaderno del Faro (full): the story's chapters, its clues and the rainbow of the colours that came home. */
  story: Record<string, never>;
  /** One scene of the story (bare, world mode 'story'): the one that waits, or with `opening` Lumi's words that begin a chapter. */
  scene: { opening?: boolean };
  /**
   * A study lesson (full screen). `quest` = one of today's study quests; `practice` = extra practice without a quest.
   * `practice.skills` are skill refs ("packId/unitId/skillId"); `questions` how many questions.
   */
  lesson: { quest?: QuestId; practice?: { packId: PackId; skills: string[]; mode: StudyMode; questions: number } };
  /** Regalos (bare, world mode 'gift'): a present for a sibling. `to`: for them; `item`: that thing, when it can be given today. */
  gift: { to?: ProfileId; item?: ItemId };
  /** Modo foto (bare, world mode 'photo'): the camera, then decorating the photo. */
  photo: Record<string, never>;
  /** Opening the present of that letter in three touches (the same table). */
  present: { letter: string };
  /** Zona de papás (PIN gate inside). */
  parent: { page?: 'home' | 'tasks' | 'approvals' | 'premios' | 'letters' | 'family' | 'options' | 'backup' };
}

export type ScreenId = keyof ScreenProps;

export interface ScreenEntry<K extends ScreenId = ScreenId> { key: number; id: K; props: ScreenProps[K] }

/** Game events that deserve a full-screen celebration, shown one at a time over everything. */
export type MomentEvent = Extract<GameEvent, { type: 'level_up' | 'day_complete' | 'island_unlocked' | 'collection_complete' | 'friend_level' | 'streak' | 'team_goal' | 'story_chapter' }>;
export interface Moment { key: number; event: MomentEvent }

export interface UiState {
  /** Open screens, the last one is on top. Empty = exploring the island with the HUD. */
  stack: ScreenEntry[];
  moments: Moment[];
  /** Nearest usable thing in the world (drives the HUD action button). */
  near: { target: InteractTarget; label: string } | null;
  /** Floating joystick to draw (canvas px), null = hidden. */
  stick: { x: number; y: number; dx: number; dy: number } | null;
  /** Word bubble for a tapped world object (ambient English). `id` changes on every tap. */
  word: { id: number; es: string; en: string } | null;
  /** The player is walking (the HUD may fade a little). */
  moving: boolean;
  /** Full-screen cloud transition text ("Volando a Cayo Coral…"), null = none. */
  curtain: string | null;
  /** False until the first island frame is on screen. */
  worldReady: boolean;
  /**
   * Inside a casita (the `room` screen is open; null = no room open). The screen writes `edit`
   * (decorating or not) and `insets` (the screen area its controls cover, so the 3D room is framed
   * in the free part); the bridge writes `selected` (the piece picked in the 3D room while decorating).
   */
  room: RoomUi | null;
  /**
   * More of the scene is covered right now than the top screen's fixed `insets` say (a card slid in
   * over a `bare` screen): the 3D picture is framed in what is left. The screen that sets it clears it.
   */
  cover?: Partial<ViewInsets> | null;
  /** The top screen is a game played by walking about the island (Escondidas, Mapas del tesoro) or by steering in it (Carreras): fingers reach the world. That screen clears it. */
  walk?: boolean;
  /** A tune that the top screen asks for instead of its own (the contest at dusk). The screen that sets it clears it. */
  tune?: MusicTrack | null;
  /** What the story does on the island now (src/app/story.ts writes it, src/ui/hud/StoryHud.tsx shows it). */
  story?: StoryUi;
}

export interface StoryUi {
  /** Standing still: how full the ring is (0 … 1); null = not that kind of step, or not there yet. */
  still: number | null;
  /** Something Lumi says while a step is being done. */
  line: { key: number; who: 'lumi' | 'bruma' | 'ultra'; text: string } | null;
  /** The step (`stepKey`) whose way is shown on the ground: it began just now, or "¡Vamos!" was tapped. */
  way: string | null;
  /** `follow`: the point of the step where Bruma is now. */
  hop: number;
}

export interface RoomUi {
  /** Inside the house or out in its garden (the screen's button and the 3D door switch it: screens/room/place.ts). */
  place: HomePlace;
  edit: boolean;
  selected: { uid: string; item: ItemId } | null;
  insets: Partial<ViewInsets>;
}

/** Nothing going on. */
export const STORY_QUIET: StoryUi = { still: null, line: null, way: null, hop: 0 };

export interface UiApi {
  get(): UiState;
  subscribe(fn: (s: UiState) => void): () => void;
  set(patch: Partial<UiState>): void;
  /** Push a screen on top. */
  open<K extends ScreenId>(id: K, props?: ScreenProps[K]): void;
  /** Replace the top screen (or open if none). */
  replace<K extends ScreenId>(id: K, props?: ScreenProps[K]): void;
  /** Close the top screen. */
  close(): void;
  /** Close every screen (back to the island). */
  home(): void;
  top(): ScreenEntry | null;
  isOpen(id: ScreenId): boolean;
  pushMoment(event: MomentEvent): void;
  /** Dismiss the current moment. */
  nextMoment(): void;
}

export function createUi(): UiApi {
  let state: UiState = { stack: [], moments: [], near: null, stick: null, word: null, moving: false, curtain: null, worldReady: false, room: null };
  let seq = 1;
  const subs = new Set<(s: UiState) => void>();
  const set = (patch: Partial<UiState>): void => {
    let changed = false;
    for (const k of Object.keys(patch) as (keyof UiState)[]) if (state[k] !== patch[k]) changed = true;
    if (!changed) return;
    state = { ...state, ...patch };
    for (const fn of [...subs]) { try { fn(state); } catch (err) { console.error('[ui] listener failed', err); } }
  };
  const entry = <K extends ScreenId>(id: K, props?: ScreenProps[K]): ScreenEntry => ({ key: seq++, id, props: (props ?? {}) as ScreenProps[K] });
  return {
    get: () => state,
    subscribe(fn) { subs.add(fn); return () => { subs.delete(fn); }; },
    set,
    open(id, props) { set({ stack: [...state.stack, entry(id, props)] }); },
    replace(id, props) { set({ stack: [...state.stack.slice(0, -1), entry(id, props)] }); },
    close() { if (state.stack.length) set({ stack: state.stack.slice(0, -1) }); },
    home() { if (state.stack.length) set({ stack: [] }); },
    top: () => state.stack[state.stack.length - 1] ?? null,
    isOpen: id => state.stack.some(e => e.id === id),
    pushMoment(event) { set({ moments: [...state.moments, { key: seq++, event }] }); },
    nextMoment() { if (state.moments.length) set({ moments: state.moments.slice(1) }); },
  };
}
