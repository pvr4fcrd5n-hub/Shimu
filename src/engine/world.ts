/**
 * The 3D world behind `WorldApi`: islands, the player, friends, camera, touch controls, effects.
 * It never touches the save: it reports what happened through events (see src/engine/api.ts).
 */
import * as THREE from 'three';
import type { AvatarSpec, CritterLook, EquippedOutfit, IslandId, ItemId, NpcId, ProfileId, Vec2 } from '../core/types';
import { npcDef } from '../data';
import { islandLayout } from '../data/islands';
import type {
  BeeCue, ChatCue, BeeTable, BrewCue, CelebrateKind, CinemaCue, CinemaShow, DoorGifts, EmoteName, FishShadow, FishingCue, GiftCue, GiftTable, HideCue, HideShow, InteractTarget, LibraryCue, LibraryShow, MapsCue, MapsShow, MarkerKind, PetCue, PetLook, PhotoSet, PictureInfo, RaceCue, RaceShow, RoomScene, RoscaTouch,
  SecretLook, SpotCues, SpotGame, StoryCue, StoryShow, ThumbRequest, ViewInsets, WheelCue, WorldApi, WorldEvents, WorldMode,
} from './api';
import { Critter } from './critter/rig';
import type { GemId } from './kit/cut';
import { Geo } from './kit/geo';
import { FX, MAT } from './kit/material';
import { TAU, angleDelta, clamp, damp, lerp, smoothstep } from './kit/math';
import { DetailKeeper, readDetail } from './render/detail';
import { Stage, type Quality } from './render/stage';
import { Actor, rideOf, seatOn, wearParts } from './world/actor';
import type { Ride } from './world/ride';
import { FishingScene } from './world/fishing';
import { WheelScene } from './world/wheel';
import { BrewScene } from './world/brew';
import { ChatShow } from './world/chat';
import { AguaShow } from './world/aguas';
import { GrapeShow } from './world/uvas';
import { RoscaShow } from './world/reyes';
import { BowlShow } from './world/bowling';
import { ChimeShow } from './world/chimes';
import { noteAt, noteTop } from './models/props/laguna';
import { GeodeShow } from './world/geodes';
import { GemRing } from './world/gemRing';
import { tiltOf, type SpotShow } from './world/spotShow';
import type { CinemaScene } from './world/cinema';
import type { GiftScene } from './gift/scene';
import type { BeeScene } from './bee/scene';
import { DoorPresents } from './gift/doors';
import type { Visitor, Visitors } from './world/visitors';
import type { RaceScene } from './world/race';
import type { LibraryScene } from './world/library';
import { Runaway } from './world/runaway';
import { StoryWorld } from './world/story';
import { HideGame } from './world/hide';
import { MapsGame } from './world/maps';
import type { StoryMeta } from '../data/schema';
import { PET_AT, PetFollower, PetScene } from './world/pet';
import { PhotoShoot } from './world/photo';
import { SecretsWorld } from './world/secrets';
import { PotionFx, type PotionLook } from './world/potion';
import { Ambient, Markers, Particles, Rings, SNOW_FLAKES, Snow } from './world/fx';
import { Island } from './world/island';
import { Thumbs } from './world/thumbs';
import { RoomView } from './room/view';

interface Friend {
  kind: 'npc' | 'visitor';
  id: string;
  name: string;
  actor: Actor;
  homeX: number; homeZ: number; homeYaw: number;
  wander: number;
  wait: number;
  greet: number;
  hours?: [number, number];
  /** A visiting sibling's pet, trotting behind them. */
  pet?: PetFollower;
}

interface TargetInfo { x: number; y: number; z: number; reach: number; label: string; top: number; friend: Friend | null }

export interface World extends WorldApi {
  /** Dev / test hooks (not part of the app contract). */
  debug: {
    stage(): Stage | null;
    island(): Island | null;
    player(): Actor;
    /** Stop the game camera so a test can place the camera itself. */
    freeCam(on: boolean): void;
    friends(): { id: string; x: number; z: number }[];
    /** Escondidas: who is still hidden and can be found. */
    hidden(): { id: string; x: number; z: number; reach: number }[];
    /** The inside of a casita ('room' mode). */
    hunt(): MapsShow | null;
    room(): RoomView | null;
  };
}

const STUDIO = new THREE.Vector3(0, 300, 0);
const DEFAULT_LOOK: AvatarSpec = { species: 'gatito', fur: '#FFD9A8', belly: '#FFF6E4', accent: '#FF9CC0', eyes: 'dot' };
/** Modes shown on the studio pedestal. ('room' has its own scene: see src/engine/room/.) */
/** Strength of the night lantern at full dark. */
const LANTERN = 3.4;
const STUDIO_MODES: WorldMode[] = ['wardrobe', 'creator'];
/** Modes where the island is not shown. */
const AWAY_MODES: WorldMode[] = ['wardrobe', 'creator', 'room', 'pet', 'library', 'cinema', 'race', 'gift', 'bee'];
/** The middle of what throws a shadow in a race: a little ahead of the carts. */
const RACE_SHADE = new THREE.Vector3(0, 0, -5);
/** In the library and in the cinema it is always early night. */
const LIBRARY_HOUR = 20.5;
/** A conversation needs this much room between the two (the player hops back to it). */
const TALK_ROOM = 1.2;
/** How steeply a conversation is filmed: nearly level when the view is clear, from higher up to look over things. */
const TALK_PITCH: readonly number[] = [0.3, 0.46, 0.62];
/** Two taps this close in time are a double tap (measured by the events' own times). */
const DOUBLE_TAP_MS = 500;
/** Room view: how close two fingers can bring the camera, and how close two quick taps bring it. */
const ROOM_ZOOM_MAX = 2.6, ROOM_ZOOM_TAP = 1.9;

const localDay = (): string => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const realHour = (): number => { const d = new Date(); return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600; };
const inHours = (h: number, r: [number, number]): boolean => (r[0] <= r[1] ? h >= r[0] && h < r[1] : h >= r[0] || h < r[1]);
const pick = <T>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];
/** ms an island waits at most for its materials. */
const PREPARE_LIMIT = 2500;

export interface WorldOptions {
  preserveDrawingBuffer?: boolean;
  /** Where this device keeps what was settled about the detail of its picture. */
  memory?: { read(): string | null; write(text: string): void };
}
export function createWorld(opts: WorldOptions = {}): World { return new WorldImpl(opts); }

/** How big the scenes of the lessons are drawn on a device of each quality. */
const SCENES = { high: { w: 1200, light: false }, medium: { w: 1000, light: false }, low: { w: 760, light: true } } as const;

class WorldImpl implements World {
  private stage: Stage | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private isl: Island | null = null;
  private islId: IslandId | null = null;
  private player = new Actor(DEFAULT_LOOK, undefined, 1);
  private playerHead = new THREE.Vector3();
  private friends: Friend[] = [];
  private visitorDefs: { id: ProfileId; name: string; avatar: AvatarSpec; outfit: EquippedOutfit; pet?: PetLook }[] = [];
  private particles = new Particles();
  private fish = new FishingScene(this.particles);
  /** La Rueda de la Fortuna: riding it, and the show of each stage. */
  private wheelNext: WheelCue | null = null;
  private wheelScene = new WheelScene(this.particles, what => this.emit('wheelSound', what));
  /** Mi mascota: the pet's corner ('pet' mode), and the player's own pet walking behind them. */
  private petScene = new PetScene(this.particles);
  private petLook: PetLook | null = null;
  /** Biblioteca Mágica: built the first time somebody goes in (its code is a file of its own). */
  private lib: LibraryScene | null = null;
  private libShow: LibraryShow | null = null;
  private libCues: LibraryCue[] = [];
  private libLoading = false;
  /** The Cine Luciérnaga, built the first time somebody goes in; and the same as above for it. */
  private cine: CinemaScene | null = null;
  /** Regalos: the wrapping table (built the first time it is needed), and the presents at the doors. */
  private wrapping: GiftScene | null = null;
  /** The night of the 24th of December and that of the 5th of January: whoever crosses the sky (loaded only then). */
  private sky: Visitors | null = null;
  private skyAsked = false;
  private giftTable: GiftTable | null = null;
  private giftCues: GiftCue[] = [];
  private giftLoading = false;
  private giftFrames: number | null = null;
  private doors = new DoorPresents(this.particles);
  /** Pláticas en inglés: what the two do while they talk. */
  private chatting = new ChatShow(this.particles, m => this.emit('chatMoment', m));
  /** The garden where Abecé spells (built the first time somebody goes in), and the same as above for it. */
  private spelling: BeeScene | null = null;
  private beeTable: BeeTable | null = null;
  private beeCues: BeeCue[] = [];
  private beeLoading = false;
  private beeFrames: number | null = null;
  private cineShow: CinemaShow | null = null;
  private cineCues: CinemaCue[] = [];
  private cineLoading = false;
  private cineFrames: number | null = null;
  /** Carrera de Planetitas: its code comes the first time somebody races. */
  private racing: RaceScene | null = null;
  private raceShow: RaceShow | null = null;
  private raceLoading = false;
  private raceFrames: number | null = null;
  /** The race waits while the player is asked something; its clock stops too, so that nothing jumps when it goes on. */
  private raceHeld = false;
  private raceTime = 0;
  /** Frames of the hall still to draw before saying it is ready (null = said). */
  private libFrames: number | null = null;
  /** The story that flew away and is somewhere on this island today. */
  private runaway: Runaway | null = null;
  /** Escondidas: the game on this island now. */
  private hideGame: HideGame | null = null;
  /** Mapas del tesoro: the hunt on this island now. */
  private hunt: MapsGame | null = null;
  /** A game that is played walking about: the rest of the island waits. */
  private get playing(): boolean { return !!(this.hideGame || this.hunt); }
  /** Pociones: Mora's cauldron ('brew' mode) and what a potion does to the player. */
  private brewScene = new BrewScene(this.particles);
  /** Laguna Cristal's three games and Nana Coco's drinks stand ('spotgame' mode), and the gems round the Great Crystal. */
  private shows = { geodes: new GeodeShow(this.particles), chimes: new ChimeShow(this.particles), bowling: new BowlShow(this.particles), aguas: new AguaShow(this.particles), uvas: new GrapeShow(this.particles), reyes: new RoscaShow(this.particles) };
  private show: SpotShow | null = null;
  private gems: readonly GemId[] = []; private gemRing = new GemRing();
  private potion = new PotionFx(this.particles);
  /** Secretos: what the islands hide from this player. */
  private secrets = new SecretsWorld(this.particles, c => this.emit('secret', c));
  private follower: PetFollower | null = null;
  /** Modo foto: whoever is in the photo, and where the camera is (the lens it had, in degrees, goes back to the usual one afterwards). */
  private photo = new PhotoShoot(this.particles);
  private lens: number | null = null;
  private taleShow: StoryShow | null = null;
  /** "El secreto del Faro": what the story has on this island. */
  private tale = new StoryWorld(this.particles, (ev, payload) => this.emit(ev, payload), () => this.friends);
  /** Where round the pot the stirring finger was last (rad; null = too near the middle to tell). */
  private stirA: number | null = null;
  /** px a finger has moved over the pet since the last 'rub'. */
  private rubbed = 0;
  private markers = new Markers();
  private rings = new Rings();
  private ambient: Ambient | null = null;
  private snow: Snow | null = null;
  private thumbs: Thumbs | null = null;
  private thumbSpecies: AvatarSpec['species'] = 'gatito';
  private thumbWait: (() => void)[] = [];
  private handlers = new Map<string, Set<(p: never) => void>>();
  private modeV: WorldMode = 'explore';
  private talk: InteractTarget | null = null;
  /** The conversation the camera angle was last chosen for, and that angle. */
  private talkPick: InteractTarget | null = null;
  private talkYaw = 0;
  /** How much closer than the full two-shot the conversation is filmed (1 = both fit side by side). */
  private talkZoom = 1;
  private talkPitch: number = TALK_PITCH[0]!;
  /** Where the two stood when the side was picked (a step by either one picks again). */
  private talkAt = [0, 0, 0, 0];
  /** Seconds spent hopping back to make room in this conversation (it gives up against a wall). */
  private roomT = 0;
  private insets: ViewInsets = { top: 0, right: 0, bottom: 0, left: 0 };
  private inputOn = true;
  private clock: { mode: 'real' } | { mode: 'fixed'; hour: number } = { mode: 'real' };
  private clockT = 99;
  private time = 0; private last = 0; private raf = 0; private frames = 0; private readyPending = false;
  private near: InteractTarget | null = null; private nearKey = '';
  private nearLook = new THREE.Vector3();
  private collected: string[] = [];
  private day = localDay();
  private markerList: { target: InteractTarget; kind: MarkerKind }[] = [];
  private state: { lighthouse: number; season: 'none' | 'fiesta' } = { lighthouse: 0.3, season: 'none' };
  private propParams: Record<string, Record<string, string | number | boolean>> = {};
  private spotOv: Record<string, { off?: boolean; label?: string }> = {};
  private room: RoomView | null = null;
  private roomScene: RoomScene | null = null;
  private inside = new Set<string>();
  private timers: { t: number; fn: () => void }[] = [];
  // camera
  /** From where the open chest is filmed: pitch and yaw, and for which place that was chosen. */
  private chestView: [number, number] = [0.42, 0]; private chestAt = '';
  private camT = new THREE.Vector3(); private camD = 18; private camP = 0.66; private camSnap = true;
  private camOff = new THREE.Vector2(); private shadowR = 0; private free = false; private camYaw = 0;
  /** 0–1: how far the window through things that hide the player is open. */
  private hole = 0;
  private holeV = new THREE.Vector3();
  private holeSize = new THREE.Vector2();
  /** A warm pool of light that walks with the player after dark, so faces stay readable at night. */
  private lantern = new THREE.PointLight('#FFD6A8', 0, 9, 1.4);
  // studio
  private studio = new THREE.Group(); private studioCritter: Critter | null = null; private studioRide: Ride | null = null; private rideShown = false; private studioYaw = 0; private studioKey = '';
  private playerLook: { avatar: CritterLook; outfit: EquippedOutfit } = { avatar: DEFAULT_LOOK, outfit: {} };
  private previewNear = { y: 0.56, tall: 1.95 };
  private previewLook: { avatar: CritterLook; outfit: EquippedOutfit } = { avatar: DEFAULT_LOOK, outfit: {} };
  // input
  private ptr: { id: number; x0: number; y0: number; x: number; y: number; t0: number; stick: boolean; grab?: 'critter' | 'drag' | 'piece' | 'none'; pan?: { x: number; y: number; px: number; py: number }; dead?: boolean } | null = null;
  // room view: two fingers zoom and move the view; one finger on an empty place moves it when zoomed in
  private roomZoom = 1; private roomZoomTo = 1;
  /** How far the view is moved, in world units along the camera's right and up. */
  private roomPan = new THREE.Vector2(); private roomPanTo = new THREE.Vector2();
  private pinch: { id: number; x: number; y: number; d0: number; z0: number; cx: number; cy: number; px: number; py: number } | null = null;
  private roomTap = { t: 0, x: 0, y: 0 };
  /** Half the room's size as the camera sees it (world units on the plane it looks at). */
  private roomHalf = new THREE.Vector2(3, 3);
  private camLook = new THREE.Vector3();
  private keys = new Set<string>();
  private stickX = 0; private stickY = 0;
  private ray = new THREE.Raycaster();
  // misc
  private fps = 60; private forceHour = false;
  /** The detail of the picture: chosen by itself (`auto`), or by hand in the settings. */
  private detail: DetailKeeper; private auto = true; private asked: Quality | 'auto' = 'auto';
  /** The canvas may have another size (it is asked only then: asking makes the browser lay the page out). */
  private resized = true; private sizes: ResizeObserver | null = null;
  /** The materials of an island are getting ready: nothing is drawn until they are. */
  private preparing = false;
  /** Counts the islands asked for: a newer one takes the place of one still being made. */
  private loads = 0;
  private w = 0; private h = 0;
  private stepT = 0; private twinkleT = 0; private wasMoving = false;

  constructor(private opts: WorldOptions) {
    let kept: string | null = null;
    try { kept = opts.memory?.read() ?? null; } catch { /* a device that keeps nothing starts from the top each time */ }
    this.detail = new DetailKeeper(readDetail(kept), () => Date.now());
    const { chimes, bowling, aguas, uvas, reyes } = this.shows;
    chimes.onTap = (n, slide) => this.emit('chimeTap', { n, slide });
    bowling.onGo = () => this.emit('bowlGo', undefined);
    bowling.onRolled = (fell, up) => this.emit('bowlRolled', { fell, up });
    bowling.onSound = (what, hard) => this.emit('bowlSound', { what, hard });
    aguas.onPour = (jar, marks) => this.emit('aguaPour', { jar, marks });
    aguas.onFull = () => this.emit('aguaFull', undefined);
    aguas.onAt = what => this.emit('aguaAt', what);
    aguas.onSound = (what, hard) => this.emit('aguaSound', { what, hard });
    uvas.onAt = what => this.emit('uvasAt', what);
    uvas.onSound = (what, at, hard) => this.emit('uvasSound', { what, at, hard });
    reyes.onAt = what => this.emit('reyesAt', what);
    reyes.onTouch = what => this.emit('reyesTouch', what);
    reyes.onSound = (what, at, hard) => this.emit('reyesSound', { what, at, hard });
  }

  readonly debug = {
    stage: (): Stage | null => this.stage,
    island: (): Island | null => this.isl,
    player: (): Actor => this.player,
    freeCam: (on: boolean): void => { this.free = on; if (on) this.stage?.camera.clearViewOffset(); },
    friends: (): { id: string; x: number; z: number }[] => this.friends.map(f => ({ id: f.id, x: f.actor.x, z: f.actor.z })),
    hidden: (): { id: string; x: number; z: number; reach: number }[] => (this.hideGame?.open() ?? []).map(h => ({ id: h.friend.id, x: h.def.x, z: h.def.z, reach: h.def.reach })),
    hunt: (): MapsShow | null => this.hunt?.show ?? null,
    room: (): RoomView | null => this.room,
  };

  // ───────────────────────── lifecycle ─────────────────────────

  async mount(canvas: HTMLCanvasElement): Promise<void> {
    this.canvas = canvas;
    const stage = (this.stage = new Stage(canvas, { preserveDrawingBuffer: this.opts.preserveDrawingBuffer }));
    this.setQuality(this.asked);
    this.sizes = new ResizeObserver(() => { this.resized = true; });
    this.sizes.observe(canvas);
    this.thumbs = new Thumbs(stage.renderer);
    this.thumbs.setSpecies(this.thumbSpecies);
    for (const f of this.thumbWait.splice(0)) f();
    this.buildStudio();
    stage.scene.add(this.player.critter.root, this.particles.group, this.markers.group, this.rings.group, this.fish.group, this.petScene.group, this.brewScene.group, this.photo.group, ...Object.values(this.shows).map(q => q.group), this.gemRing.group, this.potion.group, this.secrets.group, this.tale.group, this.doors.group, this.chatting.group, this.studio, this.lantern);
    this.room = new RoomView((ev, payload) => this.emit(ev, payload), (kind, x, y, z, floor) => this.particles.burst(kind, x, y, z, floor));
    this.room.attach(stage.camera);
    this.room.group.visible = this.modeV === 'room';
    stage.scene.add(this.room.group);
    if (this.roomScene) this.room.setScene(this.roomScene);
    this.syncFollower();
    canvas.addEventListener('pointerdown', this.onDown);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.sizes?.disconnect(); this.sizes = null;
    const c = this.canvas;
    c?.removeEventListener('pointerdown', this.onDown);
    c?.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.clearIsland();
    this.fish.dispose();
    this.secrets.dispose();
    this.follower?.dispose(); this.follower = null;
    this.photo.exit();
    this.petScene.dispose();
    this.lib?.dispose(); this.lib = null;
    this.cine?.dispose(); this.cine = null;
    this.wrapping?.dispose(); this.wrapping = null; this.spelling?.dispose(); this.spelling = null; this.doors.dispose(); this.sky?.dispose(); this.sky = null;
    this.racing?.dispose(); this.racing = null;
    this.particles.dispose();
    this.thumbs?.dispose();
    this.player.dispose();
    this.studioCritter?.dispose(); this.studioRide?.dispose();
    this.room?.dispose();
    this.room = null;
    this.stage?.dispose();
    this.stage = null;
  }

  setQuality(q: Quality | 'auto'): void {
    this.asked = q; this.auto = q === 'auto';
    const want = q === 'auto' ? this.detail.q : q;
    if (this.stage && this.stage.quality !== want) this.stage.setQuality(want);
  }

  picture(): PictureInfo {
    const { ms, floor } = this.detail;
    return { fps: ms ? Math.round(1000 / ms) : 0, detail: this.stage?.quality ?? 'high', auto: this.auto, limit: floor ? Math.round(1000 / floor) : 0 };
  }

  /** One drawn frame took `ms`: the detail follows. */
  private tune(ms: number): void {
    if (this.detail.frame(ms, this.auto)) this.stage!.setQuality(this.detail.q);
    const m = this.detail.settled();
    if (m) try { this.opts.memory?.write(JSON.stringify(m)); } catch { /* it is found out again next time */ }
  }

  private loop = (now: number): void => {
    this.raf = requestAnimationFrame(this.loop);
    const stage = this.stage, canvas = this.canvas;
    if (!stage || !canvas) return;
    const ms = now - this.last, dt = Math.min(0.05, Math.max(0.001, ms / 1000));
    this.last = now;
    if (this.resized) {
      this.resized = false;
      const cw = canvas.clientWidth, ch = canvas.clientHeight;
      if (cw !== this.w || ch !== this.h) { this.w = cw; this.h = ch; if (cw && ch) stage.resize(cw, ch); }
    }
    this.thumbs?.pump(2);
    if (this.modeV === 'paused' || this.preparing || !this.w || !this.h) return;
    this.time += dt;
    this.fps = damp(this.fps, 1 / dt, 2, dt);
    this.update(dt);
    stage.frame(dt, this.time);
    if (this.readyPending && ++this.frames >= 2) { this.readyPending = false; this.emit('ready', undefined); }
    if (this.isl && !this.readyPending) this.tune(ms);
  };

  // ───────────────────────── islands ─────────────────────────

  private clearIsland(): void {
    this.hideGame?.end(); this.hideGame = null;
    this.hunt?.end(); this.hunt = null;
    for (const f of this.friends) { f.actor.dispose(); f.pet?.dispose(); }
    this.show?.exit(); this.show = null;
    this.friends = [];
    this.wheelScene.forget();
    if (this.ambient) { this.ambient.group.parent?.remove(this.ambient.group); this.ambient.dispose(); this.ambient = null; }
    if (this.snow) { this.snow.group.parent?.remove(this.snow.group); this.snow.dispose(); this.snow = null; }
    this.fish.setIsland(null);
    this.secrets.setIsland(null);
    this.tale.setIsland(null);
    this.runaway?.dispose(); this.runaway = null;
    this.doors.build(null);
    this.isl?.dispose();
    this.isl = null; this.islId = null;
    this.near = null; this.nearKey = '';
    this.inside.clear();
    this.rings.setTarget(null);
  }

  async loadIsland(id: IslandId, opts: { spawn?: string; at?: Vec2; instant?: boolean } = {}): Promise<void> {
    const stage = this.stage;
    if (!stage) throw new Error('world: mount() first');
    const def = islandLayout(id);
    if (!def) throw new Error(`world: no layout for island "${id}"`);
    this.player.cancel(false);
    this.clearIsland();
    const load = ++this.loads;
    this.preparing = false;
    if (!opts.instant) { await new Promise<void>(r => setTimeout(r, 0)); if (load !== this.loads) return; }
    if (this.auto && this.detail.scene()) stage.setQuality(this.detail.q);
    const isl = (this.isl = new Island(def, { texSize: stage.quality === 'low' ? 1024 : 2048, params: this.propParams }));
    this.islId = id;
    stage.scene.add(isl.group);
    stage.sea.setIsland(isl.terrain.sdf, isl.terrain.half);
    stage.setSeaColors(def.colors.shallow, def.colors.deep, def.colors.sea === 'clouds', def.colors.glow);
    isl.setState(this.state);
    for (const [pid, params] of Object.entries(this.propParams)) isl.setPropParams(pid, params);
    isl.setFinds(this.day, this.collected);
    this.gemRing.set(this.gems, isl);
    this.fish.setIsland(isl);
    this.secrets.setIsland(isl);
    this.tale.setIsland(isl);
    if (this.taleShow) this.tale.set(this.taleShow);
    this.doors.build(isl, this.propParams);
    let seed = 11;
    for (const n of def.npcs) {
      const d = npcDef(n.npc);
      if (!d) continue;
      const actor = new Actor(d.avatar, d.outfit, seed++);
      actor.place(n.x, n.z, n.face ?? 0, isl);
      stage.scene.add(actor.critter.root);
      this.friends.push({ kind: 'npc', id: n.npc, name: d.name, actor, homeX: n.x, homeZ: n.z, homeYaw: n.face ?? 0, wander: n.wander ?? 0, wait: 2 + Math.random() * 6, greet: 0, hours: n.hours });
    }
    this.spawnVisitors();
    const homes = isl.meadows.length ? isl.meadows : [{ x: def.spawn.x, y: isl.heightAt(def.spawn.x, def.spawn.z), z: def.spawn.z }];
    this.ambient = new Ambient(homes, def.ambient.butterflies ?? 0, !!def.ambient.fireflies);
    stage.scene.add(this.ambient.group);
    const high = def.colors.high;
    if (def.ambient.snow && high) {
      this.snow = new Snow((x, z) => isl.heightAt(x, z), high.rockAt, high.snowAt);
      stage.scene.add(this.snow.group);
    }
    let sx = def.spawn.x, sz = def.spawn.z;
    const face = def.spawn.face ?? Math.PI;
    if (opts.at) { sx = opts.at.x; sz = opts.at.z; }
    else if (opts.spawn && opts.spawn !== 'default') { const s = isl.spots.find(q => q.def.id === opts.spawn); if (s) { sx = s.x; sz = s.z; } }
    const open = isl.nav.nearestOpen(sx, sz, 6);
    if (open) { sx = open[0]; sz = open[1]; }
    this.player.place(sx, sz, face, isl);
    this.follower?.place(this.player, isl);
    this.camSnap = true;
    this.readyPending = true; this.frames = 0;
    this.clockT = 99;
    this.setMarkers(this.markerList);
    this.emit('arrive', { island: id });
    if (!opts.instant) {
      // every material gets its program while the clouds still cover the screen (on other threads, where the browser can):
      // nothing stutters the first time it is seen
      this.preparing = true;
      try { await Promise.race([stage.renderer.compileAsync(stage.scene, stage.camera), new Promise<void>(r => setTimeout(r, PREPARE_LIMIT))]); }
      catch { /* they are made when they are first seen */ }
      if (load === this.loads) { this.preparing = false; this.last = performance.now(); }
    }
  }

  island(): IslandId | null { return this.islId; }

  private spawnVisitors(): void {
    const isl = this.isl, stage = this.stage;
    if (!isl || !stage) return;
    const keep = new Set(this.visitorDefs.map(v => v.id));
    this.friends = this.friends.filter(f => {
      if (f.kind === 'visitor' && !keep.has(f.id)) { f.actor.dispose(); f.pet?.dispose(); return false; }
      return true;
    });
    // a visitor's pet comes along once it has hatched
    const petOf = (f: Friend, look: PetLook | undefined, seed: number): void => {
      if (!look || look.stage !== 'pet') { f.pet?.dispose(); f.pet = undefined; return; }
      if (!f.pet) {
        f.pet = new PetFollower(look, seed);
        stage.scene.add(f.pet.actor.critter.root, f.pet.bubble.group);
        f.pet.place(f.actor, isl);
      } else if (f.pet.setLook(look)) stage.scene.add(f.pet.actor.critter.root);
    };
    const cx = isl.def.spawn.x, cz = isl.def.spawn.z;
    this.visitorDefs.forEach((v, i) => {
      const have = this.friends.find(f => f.kind === 'visitor' && f.id === v.id);
      if (have) { have.actor.setLook(v.avatar, v.outfit); have.name = v.name; petOf(have, v.pet, 60 + i); return; }
      const a = (i + 1) * 2.4, spot = isl.nav.nearestOpen(cx + Math.cos(a) * 3.2, cz - 4 + Math.sin(a) * 2.2, 6) ?? [cx, cz];
      const actor = new Actor(v.avatar, v.outfit, 40 + i);
      actor.place(spot[0], spot[1], 0, isl);
      stage.scene.add(actor.critter.root);
      const friend: Friend = { kind: 'visitor', id: v.id, name: v.name, actor, homeX: spot[0], homeZ: spot[1], homeYaw: 0, wander: 5, wait: 2 + Math.random() * 4, greet: 0 };
      this.friends.push(friend);
      petOf(friend, v.pet, 60 + i);
    });
  }

  // ───────────────────────── looks and state ─────────────────────────

  setPlayer(avatar: AvatarSpec, outfit: EquippedOutfit): void {
    this.playerLook = { avatar, outfit };
    this.thumbSpecies = avatar.species;
    this.thumbs?.setSpecies(avatar.species);
    this.player.setLook(avatar, outfit);
    this.syncStudio();
  }

  setPreview(avatar: AvatarSpec, outfit: EquippedOutfit = {}, near?: { y: number; tall: number }): void {
    this.previewLook = { avatar, outfit };
    this.previewNear = near ?? { y: 0.56, tall: 1.95 };
    this.syncStudio();
  }

  setVisitors(list: { id: ProfileId; name: string; avatar: AvatarSpec; outfit: EquippedOutfit; pet?: PetLook }[]): void {
    this.visitorDefs = list.slice();
    this.spawnVisitors();
  }

  // ── Mi mascota ──
  setPet(pet: PetLook | null): void {
    this.petLook = pet && pet.stage === 'pet' ? pet : null;
    this.syncFollower();
  }

  /** The player's pet on the island: made, changed or taken away to match `petLook`. */
  private syncFollower(): void {
    const stage = this.stage, look = this.petLook;
    if (!stage) return;
    if (!look) { this.follower?.dispose(); this.follower = null; return; }
    if (!this.follower) {
      this.follower = new PetFollower(look, 77);
      stage.scene.add(this.follower.actor.critter.root, this.follower.bubble.group);
      if (this.isl) this.follower.place(this.player, this.isl);
    } else if (this.follower.setLook(look)) stage.scene.add(this.follower.actor.critter.root);
  }

  setPetScene(pet: PetLook | null): void { this.petScene.setPet(pet); }

  pet(cue: PetCue): void { if (this.modeV === 'pet') this.petScene.cue(cue); }

  setRunaway(def: { id: string; cover: StoryMeta['cover']; label: string; at: Vec2[] } | null): void {
    const isl = this.isl, stage = this.stage, was = this.runaway;
    if (!isl || !stage) return;
    if (def && was?.def.id === def.id) return;
    if (was) {
      // caught: a puff of light where it sat
      if (was.tired) { this.particles.sparkle(was.x, was.y, was.z, 16, was.def.cover.trim); this.particles.hearts(was.x, was.y + 0.2, was.z, 2); }
      was.dispose(); this.runaway = null;
    }
    if (!def) return;
    const at = def.at.map(q => { const o = isl.nav.nearestOpen(q.x, q.z, 4); return o ? { x: o[0], z: o[1] } : q; });
    this.runaway = new Runaway(def, at, (x, z) => isl.heightAt(x, z), this.particles, left => this.emit('bookHop', { left }));
    stage.scene.add(this.runaway.book.root);
  }

  // ── El secreto del Faro ──
  setStory(show: StoryShow | null): void { this.taleShow = show; this.tale.set(show); this.nearKey = '#'; }

  story(cue: StoryCue): void {
    // the friend of the scene turns to the player, and talks when it is their line
    if (cue.op === 'open') this.talk = cue.at && 'npc' in cue.at ? { kind: 'npc', id: cue.at.npc } : null;
    else if (cue.op === 'close') this.talk = null;
    else if (cue.op === 'say' && this.friends.some(f => f.kind === 'npc' && f.id === cue.who)) this.npcEmote(cue.who as NpcId, cue.feel === 'cheer' || cue.feel === 'wow' ? 'cheer' : cue.feel === 'think' ? 'think' : 'talk');
    this.tale.cue(cue, this.player);
  }

  // ── Escondidas ──
  setHide(game: HideShow | null): void {
    const isl = this.isl;
    if (this.hideGame) {
      this.hideGame.end(); this.hideGame = null;
      for (const f of this.friends) f.greet = Math.max(f.greet, 6);
    }
    if (game && isl) {
      this.player.cancel(false);
      this.hideGame = new HideGame(game, this.friends.filter(f => f.kind === 'npc'), isl, this.player, this.particles, (id, near) => this.emit('hideRustle', { id, near }));
    }
    this.nearKey = '#'; // announce `near` again: other things can be used now
  }

  hide(cue: HideCue): void {
    const g = this.hideGame;
    if (!g) return;
    if (cue.op === 'seek') g.seek();
    else if (cue.op === 'found') g.find(cue.id);
    else if (cue.op === 'spark') g.spark(cue.id, cue.ms);
    else { g.gather(cue.at); if (this.follower && this.isl) this.follower.place(this.player, this.isl); this.camSnap = true; }
  }

  // ── Mapas del tesoro ──
  setMaps(hunt: MapsShow | null): void {
    this.hunt?.end(); this.hunt = null;
    if (hunt && this.isl && this.stage) {
      this.player.cancel(false);
      this.hunt = new MapsGame(hunt, this.isl, this.player, this.particles, (ev, p) => this.emit(ev, p));
      this.stage.scene.add(this.hunt.group);
    }
    this.nearKey = '#'; // announce `near` again: other things can be used now
  }

  maps(cue: MapsCue): void { this.hunt?.cue(cue); }

  setLibrary(show: LibraryShow): void { this.libShow = show; this.lib?.show(show); }

  library(cue: LibraryCue): void {
    if (this.modeV !== 'library') return;
    if (this.lib) this.lib.cue(cue); else this.libCues.push(cue); // said while the hall is still being built
  }

  /** Builds the hall the first time; it is ready at once after that. */
  private enterLibrary(): void {
    const go = (): void => {
      if (this.modeV !== 'library' || !this.lib) return;
      this.lib.enter(this.w - this.insets.left - this.insets.right > 1.18 * (this.h - this.insets.top - this.insets.bottom)); this.camSnap = true;
      for (const c of this.libCues.splice(0)) this.lib.cue(c);
      this.libFrames = 3;
    };
    if (this.lib) { go(); return; }
    if (this.libLoading) return;
    this.libLoading = true;
    void import('./world/library').then(m => {
      this.libLoading = false;
      if (!this.stage) return; // the world was thrown away meanwhile
      this.lib = new m.LibraryScene(this.particles, what => this.emit('librarySound', what));
      this.stage.scene.add(this.lib.group);
      if (this.libShow) this.lib.show(this.libShow);
      go();
    }, () => { this.libLoading = false; });
  }

  setCinema(show: CinemaShow): void { this.cineShow = show; this.cine?.show(show); }

  wheel(cue: WheelCue): void {
    // (the screen may ask a moment before the mode is on)
    if (this.modeV !== 'wheel' || !this.isl) { this.wheelNext = cue; return; }
    this.wheelNext = null;
    this.wheelScene.cue(cue, this.isl, this.player, this.friends, this.follower, this.time);
  }

  cinema(cue: CinemaCue): void {
    if (this.modeV !== 'cinema') return;
    if (this.cine) this.cine.cue(cue); else this.cineCues.push(cue);
  }

  /** Is what is left of the screen wide enough for the wide stage? */
  private wideRoom(): boolean { return this.w - this.insets.left - this.insets.right > 1.18 * (this.h - this.insets.top - this.insets.bottom); }

  // ───────────────────────── Regalos ─────────────────────────

  setGift(table: GiftTable): void { this.giftTable = table; this.wrapping?.show(table); }
  gift(cue: GiftCue): void {
    if (this.modeV !== 'gift') return;
    if (this.wrapping) this.wrapping.cue(cue); else this.giftCues.push(cue);
  }
  private enterGift(): void {
    const go = (): void => {
      if (this.modeV !== 'gift' || !this.wrapping) return;
      if (this.giftTable) this.wrapping.show(this.giftTable);
      this.wrapping.enter(); this.camSnap = true;
      for (const c of this.giftCues.splice(0)) this.wrapping.cue(c);
      this.giftFrames = 3;
    };
    if (this.wrapping) { go(); return; }
    if (this.giftLoading) return;
    this.giftLoading = true;
    void import('./gift/scene').then(m => {
      this.giftLoading = false;
      if (!this.stage) return; // the world was thrown away meanwhile
      this.wrapping = new m.GiftScene(this.particles, { sound: what => this.emit('giftSound', what), moment: what => this.emit('giftMoment', what) });
      this.stage.scene.add(this.wrapping.group);
      go();
    }, () => { this.giftLoading = false; });
  }
  setDoorGifts(doors: readonly DoorGifts[]): void { this.doors.set(doors); }

  // ───────────────────────── La abejita que deletrea ─────────────────────────

  chat(cue: ChatCue): void {
    if (this.modeV !== 'dialogue') return;
    const who = this.talk?.kind === 'npc' ? this.talk.id : null;
    this.chatting.cue(cue, this.player, this.friends.find(f => f.kind === 'npc' && f.id === who)?.actor ?? null);
  }
  chatHeads(): Record<'friend' | 'you', { x: number; y: number; r: number }> | null {
    const f = this.modeV === 'dialogue' && this.talk ? this.info(this.talk)?.friend : null, cam = this.stage?.camera;
    if (!f || !cam) return null;
    const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
    const at = (a: Actor): { x: number; y: number; r: number } => {
      const v = a.critter.spot('head', 1, new THREE.Vector3()), top = v.clone().addScaledVector(up, a.critter.def.head.b * a.critter.def.scale).project(cam);
      v.project(cam);
      return { x: (v.x * 0.5 + 0.5) * this.w, y: (0.5 - v.y * 0.5) * this.h, r: (top.y - v.y) * 0.5 * this.h };
    };
    return { friend: at(f.actor), you: at(this.player) };
  }
  meet(id: NpcId): boolean {
    const f = this.friends.find(q => q.kind === 'npc' && q.id === id)?.actor, isl = this.isl, p = this.player;
    if (!f || !isl) return false;
    if (Math.hypot(p.x - f.x, p.z - f.z) > 2.6) {
      // in front of them, or at whichever side there is room
      const turn = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI].find(q => isl.nav.open(f.x + Math.sin(f.yaw + q) * 1.35, f.z + Math.cos(f.yaw + q) * 1.35)) ?? 0;
      const open = isl.nav.nearestOpen(f.x + Math.sin(f.yaw + turn) * 1.35, f.z + Math.cos(f.yaw + turn) * 1.35, 3), x = open?.[0] ?? p.x, z = open?.[1] ?? p.z;
      p.place(x, z, Math.atan2(f.x - x, f.z - z), isl);
      this.camSnap = true;
    }
    return true;
  }
  setBee(table: BeeTable): void { this.beeTable = table; this.spelling?.show(table); this.clockT = 99; }
  bee(cue: BeeCue): void {
    if (this.modeV !== 'bee') return;
    if (this.spelling) this.spelling.cue(cue); else this.beeCues.push(cue);
  }
  private enterBee(): void {
    const go = (): void => {
      if (this.modeV !== 'bee' || !this.spelling) return;
      if (this.beeTable) this.spelling.show(this.beeTable);
      this.spelling.enter(); this.camSnap = true; this.clockT = 99;
      for (const c of this.beeCues.splice(0)) this.spelling.cue(c);
      this.beeFrames = 3;
    };
    if (this.spelling) { go(); return; }
    if (this.beeLoading) return;
    this.beeLoading = true;
    void import('./bee/scene').then(m => {
      this.beeLoading = false;
      if (!this.stage) return; // the world was thrown away meanwhile
      this.spelling = new m.BeeScene(this.particles, { sound: (what, o) => this.emit('beeSound', { what, at: o?.at ?? 0, step: o?.step ?? 0, of: o?.of ?? 0 }), moment: what => this.emit('beeMoment', what) });
      this.stage.scene.add(this.spelling.group);
      go();
    }, () => { this.beeLoading = false; });
  }

  private enterCinema(): void {
    const go = (): void => {
      if (this.modeV !== 'cinema' || !this.cine) return;
      this.cine.enter(this.wideRoom()); this.camSnap = true;
      for (const c of this.cineCues.splice(0)) this.cine.cue(c);
      this.cineFrames = 3;
    };
    if (this.cine) { go(); return; }
    if (this.cineLoading) return;
    this.cineLoading = true;
    void import('./world/cinema').then(m => {
      this.cineLoading = false;
      if (!this.stage) return; // the world was thrown away meanwhile
      this.cine = new m.CinemaScene(this.particles, what => this.emit('cinemaSound', what));
      this.stage.scene.add(this.cine.group);
      if (this.cineShow) this.cine.show(this.cineShow);
      go();
    }, () => { this.cineLoading = false; });
  }

  setRace(show: RaceShow): void {
    this.raceShow = show; this.raceHeld = false;
    if (this.racing && this.modeV === 'race') { this.racing.set(show); this.clockT = 99; this.raceFrames = 3; }
  }

  race(cue: RaceCue): void {
    if (this.modeV !== 'race') return;
    if (cue.op === 'hold') this.raceHeld = cue.on;
    this.racing?.cue(cue);
  }

  private enterRace(): void {
    const go = (): void => {
      if (this.modeV !== 'race' || !this.racing || !this.raceShow) return;
      this.racing.set(this.raceShow); this.racing.enter(); this.clockT = 99; this.raceFrames = 3;
    };
    if (this.racing) { go(); return; }
    if (this.raceLoading) return;
    this.raceLoading = true;
    void import('./world/race').then(m => {
      this.raceLoading = false;
      if (!this.stage) return; // the world was thrown away meanwhile
      this.racing = new m.RaceScene((ev, payload) => this.emit(ev, payload));
      this.stage.scene.add(this.racing.group);
      go();
    }, () => { this.raceLoading = false; });
  }

  spotGame<G extends SpotGame>(game: G, cue: SpotCues[G]): void {
    if (this.modeV === 'spotgame' && this.show === this.shows[game]) (this.shows[game] as unknown as { cue(c: SpotCues[G]): void }).cue(cue);
  }

  crystalTips(): { x: number; y: number }[] | null {
    const g = this.shows.chimes.group;
    if (this.modeV !== 'spotgame' || this.show !== this.shows.chimes || !this.stage) return null;
    return Array.from({ length: 8 }, (_, i) => {
      const [x, y, z] = noteAt(i), v = new THREE.Vector3(x, y + noteTop(i), z).applyAxisAngle(new THREE.Vector3(0, 1, 0), g.rotation.y).add(g.position).project(this.stage!.camera);
      return { x: (v.x * 0.5 + 0.5) * this.w, y: (0.5 - v.y * 0.5) * this.h };
    });
  }

  jarTags(): { x: number; y: number; w: number }[] | null {
    const s = this.shows.aguas;
    if (this.modeV !== 'spotgame' || this.show !== s || !this.stage) return null;
    const cam = this.stage.camera, side = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0).multiplyScalar(s.jarWidth / 2), at = (v: THREE.Vector3): THREE.Vector3 => v.project(cam);
    return s.tags().map(p => {
      const l = at(p.clone().sub(side)), r = at(p.clone().add(side)), c = at(p);
      return { x: (c.x * 0.5 + 0.5) * this.w, y: (0.5 - c.y * 0.5) * this.h, w: (r.x - l.x) * 0.5 * this.w };
    });
  }

  roscaAt(what: RoscaTouch, of?: number): { x: number; y: number; r: number } | null {
    const s = this.shows.reyes, cam = this.stage?.camera;
    const at = this.modeV === 'spotgame' && this.show === s && cam ? s.where(what, of) : null; if (!at || !cam) return null;
    const side = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0).multiplyScalar(at.r).add(at.p).project(cam), c = at.p.clone().project(cam);
    return c.z > 1 ? null : { x: (c.x * 0.5 + 0.5) * this.w, y: (0.5 - c.y * 0.5) * this.h, r: Math.abs(side.x - c.x) * 0.5 * this.w };
  }

  setGems(gems: readonly GemId[]): void { this.gems = gems; this.gemRing.set(gems, this.isl); }

  brew(cue: BrewCue): void {
    if (this.modeV !== 'brew') return;
    // a find thrown from a chip on the screen starts where the finger was, a little in front of the pot
    if (cue.op === 'drop' && cue.from) {
      const r = this.rayAt(cue.from.x, cue.from.y);
      if (r) this.brewScene.setHand(r.at(this.camD * 0.62, new THREE.Vector3()));
    }
    this.brewScene.cue(cue);
  }

  setPotion(potion: PotionLook | null, opts: { puff?: boolean } = {}): void {
    this.potion.set(potion, this.player);
    if (potion && opts.puff) { this.potion.puff(this.player, potion.colors); this.player.critter.play('spin'); }
  }

  // ── spot overrides (casita lots) and the inside of a casita ──
  setSpots(overrides: Record<string, { off?: boolean; label?: string }>): void {
    this.spotOv = { ...overrides };
    this.nearKey = '#'; // re-announce `near` with the new labels
  }
  private spotOn(s: { def: { id: string }; active: boolean }): boolean { return s.active && !this.spotOv[s.def.id]?.off; }

  setRoom(scene: RoomScene | null): void {
    // out of the door or back in: the light of the other place, at once
    if (!!scene?.room.outdoor !== !!this.roomScene?.room.outdoor) this.clockT = 99;
    this.roomScene = scene;
    this.room?.setScene(scene);
  }
  roomAdd(item: ItemId): boolean { return this.room?.add(item) ?? false; }
  roomSelect(uid: string | null): void { this.room?.select(uid); }
  roomRotate(): boolean { return this.room?.rotate() ?? false; }

  setCollected(spawnIds: string[]): void {
    this.collected = spawnIds.slice();
    this.isl?.setFinds(this.day, this.collected);
  }

  setMarkers(list: { target: InteractTarget; kind: MarkerKind }[]): void {
    this.markerList = list.slice();
    this.markers.set(list.map(m => ({
      kind: m.kind,
      pos: () => {
        const i = this.info(m.target);
        if (!i || (i.friend && !i.friend.actor.critter.root.visible)) return null;
        return { x: i.x, y: i.top + 0.42, z: i.z };
      },
    })));
  }

  setWorldState(state: { lighthouse?: number; season?: 'none' | 'fiesta'; day?: string; props?: Record<string, Record<string, string | number | boolean>> }): void {
    if (state.lighthouse !== undefined) this.state.lighthouse = state.lighthouse;
    if (state.season !== undefined) this.state.season = state.season;
    this.isl?.setState(this.state);
    if (state.props) {
      let house = false;
      for (const [pid, params] of Object.entries(state.props)) {
        if (this.doors.stands(pid) && JSON.stringify(params) !== JSON.stringify(this.propParams[pid])) house = true;
        this.propParams[pid] = params; this.isl?.setPropParams(pid, params);
      }
      if (house) this.doors.build(this.isl, this.propParams); // (a house that grew: its presents stand somewhere else)
    }
    if (state.day !== undefined && state.day !== this.day) { this.day = state.day; this.isl?.setFinds(this.day, this.collected); }
  }

  /** Who crosses the sky tonight: the eve of Christmas and that of the Kings, once it is dark. */
  private visitor(): Visitor | null {
    const h = this.stage?.hour ?? 12, eve = this.day.slice(5);
    return h > 5 && h < 18.4 ? null : eve === '12-24' ? 'sleigh' : eve === '01-05' ? 'kings' : null;
  }
  private updateSky(dt: number, t: number, isl: Island): void {
    const who = this.visitor(), p = this.player;
    if (who && !this.sky && !this.skyAsked) {
      this.skyAsked = true;
      void import('./world/visitors').then(m => {
        if (!this.stage || this.sky) return;
        this.sky = new m.Visitors(this.particles, what => this.emit('visitor', { what }));
        this.stage.scene.add(this.sky.group);
      }, () => { this.skyAsked = false; });
    }
    this.sky?.update(dt, t, who, p, this.modeV === 'explore' && !this.playing && this.inputOn && !this.secrets.shot, this.stage!.camera, {
      // (no roof, no tree and nothing else that is tall near their way)
      clear: (x, y, z) => !isl.props.some(q => q.y + q.height > y - 0.35 && Math.hypot(q.x - x, q.z - z) < q.radius + 0.75),
    });
  }

  // ───────────────────────── modes ─────────────────────────

  setMode(mode: WorldMode, opts: { target?: InteractTarget; npc?: NpcId } = {}): void {
    const prev = this.modeV;
    this.modeV = mode;
    this.talk = opts.target ?? (opts.npc ? { kind: 'npc', id: opts.npc } : null);
    if (mode !== 'dialogue' && mode !== 'lesson') this.talkPick = null;
    if (mode !== 'dialogue' && prev === 'dialogue') this.chatting.end();
    // (walking round to their side of the cauldron goes on when only the covered area changed)
    if (mode !== 'explore') this.secrets.stop();
    if (mode !== 'explore') { this.releaseStick(); if (mode !== 'brew' || prev !== 'brew') this.player.cancel(false); }
    if (mode === 'dialogue' || mode === 'lesson') {
      const i = this.talk ? this.info(this.talk) : null;
      if (i) this.player.face(i.x, i.z);
    }
    const studio = STUDIO_MODES.includes(mode);
    if (studio !== STUDIO_MODES.includes(prev)) { this.camSnap = true; this.clockT = 99; if (studio) this.studioYaw = 0; }
    if ((mode === 'room') !== (prev === 'room')) {
      this.camSnap = true; this.clockT = 99; this.forceHour = true;
      if (prev === 'room') { this.room?.pointerUp(null, true); this.ptr = null; }
      if (mode === 'room') this.room?.enter();
      this.pinch = null; this.roomZoom = this.roomZoomTo = 1; this.roomPan.set(0, 0); this.roomPanTo.set(0, 0);
    }
    if ((mode === 'pet') !== (prev === 'pet')) {
      this.camSnap = true; this.clockT = 99; this.ptr = null;
      if (mode === 'pet') this.petScene.enter();
    }
    if ((mode === 'library') !== (prev === 'library')) {
      this.camSnap = true; this.clockT = 99; this.ptr = null; this.libCues.length = 0;
      if (mode === 'library') this.enterLibrary(); else this.lib?.leave();
    }
    if ((mode === 'cinema') !== (prev === 'cinema')) {
      this.camSnap = true; this.clockT = 99; this.ptr = null; this.cineCues.length = 0;
      if (mode === 'cinema') this.enterCinema(); else this.cine?.leave();
    }
    if ((mode === 'gift') !== (prev === 'gift')) {
      this.camSnap = true; this.clockT = 99; this.ptr = null; this.giftCues.length = 0;
      if (mode === 'gift') this.enterGift(); else this.wrapping?.leave();
    }
    if ((mode === 'bee') !== (prev === 'bee')) {
      this.camSnap = true; this.clockT = 99; this.ptr = null; this.beeCues.length = 0;
      if (mode === 'bee') this.enterBee(); else this.spelling?.leave();
    }
    if (mode === 'wheel' && this.wheelNext) this.wheel(this.wheelNext);
    if (mode !== 'wheel') this.wheelNext = null;
    if (mode !== 'wheel' && prev === 'wheel') { const up = this.wheelScene.state === 'ride'; this.wheelScene.exit(this.isl, this.player); if (up) this.camSnap = true; }
    if ((mode === 'race') !== (prev === 'race')) {
      this.camSnap = true; this.clockT = 99; this.ptr = null; this.raceHeld = false;
      if (mode === 'race') this.enterRace(); else { this.racing?.leave(); this.shadowR = 0; }
    }
    if ((mode === 'cinematic') !== (prev === 'cinematic') && this.frames < 2) this.camSnap = true;
    if ((mode === 'photo') !== (prev === 'photo')) {
      this.clockT = 99; this.ptr = null; this.pinch = null;
      if (mode === 'photo' && this.isl) { this.secrets.stop(); this.photo.enter(this.isl, this.player, this.playerLook.avatar, this.playerLook.outfit, this.camYaw, this.stage?.quality !== 'low'); }
      else this.photo.exit();
    }
    // Pociones: Mora's cauldron comes to life, and goes back to its own when the mode ends
    const pot = mode === 'brew' ? this.isl?.spots.find(q => q.def.service === 'potions' && (this.talk?.kind !== 'spot' || q.def.id === this.talk.id)) : undefined;
    if (pot && this.isl) { if (prev !== 'brew') this.ptr = null; this.brewScene.enter(pot, this.isl, this.player, this.friends.find(f => f.kind === 'npc' && f.id === 'mora')?.actor ?? null); }
    else if (this.brewScene.active) this.brewScene.exit();
    // a game at its spot (Laguna Cristal's, Nana Coco's stand) takes the place of the thing that stands there
    const play = mode === 'spotgame' && this.talk?.kind === 'spot' ? this.isl?.spots.find(q => q.def.id === this.talk!.id) : undefined;
    const show = play ? this.shows[play.def.service as SpotGame] ?? null : null;
    if (this.show && this.show !== show) this.show.exit();
    this.show = show;
    const calm = show && play ? { x: play.def.x, z: play.def.z, r: 6.5 } : null;
    this.isl?.hush(calm); if (this.ambient) this.ambient.hushed = calm;
    if (show && play && this.isl) { if (prev !== 'spotgame') this.ptr = null; show.enter(play, this.isl, this.player, this.friends.find(f => f.kind === 'npc' && f.id === (show === this.shows.aguas || show === this.shows.reyes ? 'coco' : show === this.shows.uvas ? 'robin' : 'cuarzo'))?.actor ?? null); }
    if (show === this.shows.uvas) this.shows.uvas.family(this.friends.filter(f => f.kind === 'visitor').map(f => f.actor));
    // Pesca: the player takes the rod out on the spot, and puts it away when the mode ends
    const spot = mode === 'fishing' && this.talk?.kind === 'spot' ? this.isl?.spots.find(q => q.def.id === this.talk!.id && q.def.service === 'fishing') : undefined;
    if (spot && this.isl) { this.player.critter.stop(); this.fish.enter(spot, this.isl, this.player); }
    else if (this.fish.active) this.fish.exit();
    this.syncStudio();
    if (prev === 'paused') this.last = performance.now();
  }

  mode(): WorldMode { return this.modeV; }

  setViewInsets(insets: Partial<ViewInsets>): void { Object.assign(this.insets, insets); }

  setPhoto(set: PhotoSet): void { this.photo.setSet(set); }

  photoNear(k: number): void { this.photo.come(k); }

  snapPhoto(frame: { x: number; y: number; size: number }, size: number): HTMLCanvasElement | null {
    const stage = this.stage, canvas = this.canvas, out = document.createElement('canvas'), c = out.getContext('2d');
    if (!stage || !canvas || !c || !this.photo.active || !this.w || !(frame.size > 0)) return null;
    const cam = stage.camera, r = stage.renderer, rect = canvas.getBoundingClientRect();
    const dpr = r.getPixelRatio(), was = r.getSize(new THREE.Vector2()), hole = FX.uHole.value.clone(), view = cam.view?.enabled ? { ...cam.view } : null;
    out.width = out.height = size;
    this.photo.still(this.time);
    // the square inside the frame, as if it were the whole screen: drawn on the game's own canvas, which takes that size
    // for a moment (the same shaders and the same smooth edges), and copied before anybody sees it
    cam.setViewOffset(this.w, this.h, frame.x - rect.left - this.camOff.x, frame.y - rect.top - this.camOff.y, frame.size, frame.size);
    if (hole.z > 0.5) FX.uHole.value.set(size / 2, size / 2, size * 3, hole.w);
    r.shadowMap.needsUpdate = true;
    try {
      r.setPixelRatio(1); r.setSize(size, size, false);
      r.render(stage.scene, cam);
      c.drawImage(r.domElement, 0, 0, size, size);
    } finally {
      FX.uHole.value.copy(hole);
      if (view) cam.setViewOffset(view.fullWidth, view.fullHeight, view.offsetX, view.offsetY, view.width, view.height); else cam.clearViewOffset();
      r.setPixelRatio(dpr); r.setSize(was.x, was.y, false);
      r.render(stage.scene, cam);
    }
    return out;
  }

  fishing(cue: FishingCue): void { if (this.modeV === 'fishing') this.fish.cue(cue); }

  setFishing(schools: Record<string, FishShadow[]>): void { this.fish.setSchools(schools); }

  turn(dx: number): void { this.studioYaw += dx * 0.011; }

  showRide(on: boolean): void { if (on !== this.rideShown) { this.rideShown = on; this.syncStudio(); } }

  private syncStudio(): void {
    if (!this.stage) return;
    const trying = this.modeV === 'creator', look = trying ? this.previewLook : this.playerLook;
    const rides = trying ? !!look.outfit.ride : this.rideShown; // (what is tried on is there to be seen)
    const key = JSON.stringify([look, rides]);
    if (key === this.studioKey && this.studioCritter) return;
    this.studioKey = key;
    if (!this.studioCritter) {
      this.studioCritter = new Critter(look.avatar, { seed: 5, bare: true });
      this.studio.add(this.studioCritter.root);
    } else if (JSON.stringify(this.studioCritter.look) !== JSON.stringify(look.avatar)) {
      this.studioCritter.setLook(look.avatar);
      this.studioCritter.boing(0.12);
    } else this.studioCritter.boing(0.08);
    wearParts(this.studioCritter, look.outfit);
    // Paseos: the preview shows the character on what it is trying
    this.studioRide?.dispose();
    this.studioRide = rides ? rideOf(look.outfit, this.studioCritter.def.scale, 1) : null;
    if (this.studioRide) { this.studioRide.show(); this.studio.add(this.studioRide.group); }
    else { this.studioCritter.ridePose.w = 0; this.studioCritter.float = 0; this.studioCritter.root.position.set(0, 0, 0); this.studioCritter.root.rotation.set(0, this.studioYaw, 0); }
  }

  private buildStudio(): void {
    const g = new Geo();
    g.cyl(1.3, 1.42, 0.34, { at: [0, -0.17, 0], c: { y: ['#E9D8FB', '#FFF6E4'] } }, 40);
    g.ring(1.33, 0.07, { at: [0, -0.01, 0], c: '#FFFFFF' }, 40, 8);
    g.ring(0.92, 0.028, { at: [0, 0.004, 0], c: '#FFE3A8' }, 40, 6);
    const base = new THREE.Mesh(g.build(), MAT.solid);
    base.receiveShadow = true;
    const c = new Geo();
    const puffs: [number, number, number, number][] = [[-1.9, -0.5, -0.6, 0.75], [-1.3, -0.62, 0.5, 0.6], [1.7, -0.55, -0.4, 0.8], [1.25, -0.66, 0.6, 0.55], [0, -0.75, -1.5, 0.9], [-2.6, -0.7, 0.2, 0.5], [2.55, -0.72, 0.3, 0.52], [0.2, -0.8, 1.2, 0.6]];
    for (const [x, y, z, r] of puffs) c.ball(r, { at: [x, y, z], s: [1.25, 0.8, 1], c: { y: ['#EAF3FF', '#FFFFFF'] } }, 16);
    const clouds = new THREE.Mesh(c.build(), MAT.plush);
    const s = new Geo();
    const stars: [number, number, number, number][] = [[-2.3, 1.5, -1.6, 0.16], [2.2, 1.9, -1.9, 0.2], [-1.6, 2.4, -2.4, 0.12], [1.5, 0.9, -2.2, 0.1], [2.9, 0.6, -1.2, 0.13], [-3, 0.5, -1, 0.11], [0.3, 2.7, -2.8, 0.14]];
    for (const [x, y, z, r] of stars) s.star(r, r * 0.45, { at: [x, y, z], rot: [0, 0, x * 0.4], c: '#FFE27A', glow: 0.5 });
    const deco = new THREE.Mesh(s.build(), MAT.lit);
    this.studio.add(base, clouds, deco);
    this.studio.position.copy(STUDIO);
    this.studio.visible = false;
    this.studio.userData.deco = deco;
  }

  // ───────────────────────── actions ─────────────────────────

  walkTo(target: InteractTarget | Vec2, opts: { interact?: boolean } = {}): Promise<boolean> {
    return new Promise<boolean>(resolve => {
      const isl = this.isl, p = this.player;
      if (!isl) { resolve(false); return; }
      let gx: number, gz: number;
      let tgt: InteractTarget | null = null;
      if ('kind' in target) {
        const i = this.info(target);
        if (!i) { resolve(false); return; }
        tgt = target;
        const d = Math.hypot(p.x - i.x, p.z - i.z);
        if (d < i.reach * 0.85) { p.face(i.x, i.z); if (opts.interact) this.interact(target); resolve(true); return; }
        if (i.friend) { const k = 1.25 / Math.max(d, 0.001); gx = i.x + (p.x - i.x) * k; gz = i.z + (p.z - i.z) * k; }
        else { gx = i.x; gz = i.z; }
      } else { gx = target.x; gz = target.z; }
      const path = isl.nav.path(p.x, p.z, gx, gz);
      if (!path) { resolve(false); return; }
      if (p.critter.emoting) p.critter.stop();
      p.follow(path, 4.8 * this.potion.speed, ok => {
        if (ok && tgt) {
          const i = this.info(tgt);
          if (i) p.face(i.x, i.z);
          if (opts.interact && i && Math.hypot(p.x - i.x, p.z - i.z) < i.reach + 0.6) this.interact(tgt);
        }
        resolve(ok);
      });
    });
  }

  playerPos(): Vec2 { return { x: this.player.x, z: this.player.z }; }

  teleport(pos: Vec2): void {
    const open = this.isl?.nav.nearestOpen(pos.x, pos.z, 8);
    this.player.place(open ? open[0] : pos.x, open ? open[1] : pos.z, this.player.yaw, this.isl);
    this.camSnap = true;
  }

  emote(name: EmoteName): void { this.player.critter.play(name); }

  npcEmote(id: NpcId, name: EmoteName): void { this.friends.find(f => f.kind === 'npc' && f.id === id)?.actor.critter.play(name); }

  celebrate(kind: CelebrateKind): void {
    if (this.modeV === 'room') {
      const at = this.room?.cheer(kind === 'hearts' ? 'hearts' : 'cheer');
      if (at) this.particles.burst(kind, at.x, at.y, at.z, at.y);
      return;
    }
    if (STUDIO_MODES.includes(this.modeV)) {
      this.particles.burst(kind, STUDIO.x, STUDIO.y, STUDIO.z, STUDIO.y);
      this.studioCritter?.play(kind === 'hearts' ? 'wave' : 'cheer');
      return;
    }
    if (this.modeV === 'library') { this.lib?.cue({ op: 'cheer' }); return; }
    if (this.modeV === 'cinema') { this.cine?.cue({ op: 'cheer' }); return; }
    if (this.modeV === 'gift') { this.wrapping?.cheer(kind); return; }
    if (this.modeV === 'bee') { this.spelling?.cheer(kind); return; }
    if (this.modeV === 'pet') { this.particles.burst(kind, PET_AT.x, PET_AT.y + 0.1, PET_AT.z, PET_AT.y); return; }
    const p = this.player;
    this.particles.burst(kind, p.x, p.y, p.z, p.y);
    if (kind !== 'sparkle' && !p.walking && p.speed < 0.5) p.critter.play(kind === 'hearts' ? 'wave' : 'cheer');
    p.critter.happy = 1;
  }

  setSecrets(look: SecretLook | null): void { this.secrets.set(look); }

  playSecret(id: string, step = 0): void {
    if (this.isl && this.modeV === 'explore' && !this.playing) this.secrets.play(id, step, { dt: 0, t: this.time, a: this.player, isl: this.isl, night: false, potion: this.potion });
  }

  setClock(c: { mode: 'real' } | { mode: 'fixed'; hour: number }): void { this.clock = c; this.clockT = 99; }

  setInputEnabled(on: boolean): void { this.inputOn = on; if (!on) this.releaseStick(); }

  useNearest(): void { if (this.near && this.modeV === 'explore') this.interact(this.near); }

  renderThumb(req: ThumbRequest): Promise<string> {
    if (this.thumbs) {
      if (req.kind === 'picture') this.thumbs.scenes = SCENES[this.stage?.quality ?? 'high'];
      return this.thumbs.request(req);
    }
    return new Promise<string>(resolve => this.thumbWait.push(() => { void this.thumbs!.request(req).then(resolve); }));
  }

  on<K extends keyof WorldEvents>(ev: K, fn: (payload: WorldEvents[K]) => void): () => void {
    let set = this.handlers.get(ev);
    if (!set) { set = new Set(); this.handlers.set(ev, set); }
    set.add(fn as (p: never) => void);
    return () => { set!.delete(fn as (p: never) => void); };
  }

  private emit<K extends keyof WorldEvents>(ev: K, payload: WorldEvents[K]): void {
    const set = this.handlers.get(ev);
    if (set) for (const fn of [...set]) (fn as (p: WorldEvents[K]) => void)(payload);
  }

  stats(): { fps: number; drawCalls: number; triangles: number } {
    const i = this.stage?.renderer.info.render;
    return { fps: Math.round(this.fps), drawCalls: i?.calls ?? 0, triangles: i?.triangles ?? 0 };
  }

  // ───────────────────────── targets ─────────────────────────

  private info(t: InteractTarget): TargetInfo | null {
    if (t.kind === 'spot') {
      const s = this.isl?.spots.find(q => q.def.id === t.id);
      if (!s || !this.spotOn(s)) return null;
      const label = this.spotOv[s.def.id]?.label ?? s.def.label;
      return { x: s.x, y: s.y, z: s.z, reach: s.r, label, top: s.y + (s.def.top ?? (s.prop ? s.prop.height : 1.15)), friend: null };
    }
    if (t.kind === 'book') {
      const b = this.runaway;
      return b?.def.id === t.id ? { x: b.x, y: this.isl!.heightAt(b.x, b.z), z: b.z, reach: 2.1, label: b.def.label, top: b.top, friend: null } : null;
    }
    if (t.kind === 'gift') return this.doors.info(t.id);
    if (t.kind === 'story') return this.tale.info(t.id);
    if (t.kind === 'hider') {
      const h = this.hideGame?.open().find(q => q.friend.id === t.id);
      return h ? { x: h.def.x, y: h.friend.actor.y, z: h.def.z, reach: h.def.reach, label: h.friend.name, top: h.friend.actor.y + 1, friend: null } : null;
    }
    const f = this.friends.find(q => q.kind === t.kind && q.id === t.id);
    if (!f) return null;
    const a = f.actor, sc = a.critter.def.scale;
    return { x: a.x, y: a.y, z: a.z, reach: 2.1, label: f.name, top: a.y + (1.0 + (a.critter.def.hover ?? 0)) * sc, friend: f };
  }

  private interact(target: InteractTarget): void {
    const i = this.info(target), p = this.player;
    if (i) p.face(i.x, i.z);
    if (target.kind === 'spot' && target.service === 'tree') {
      const s = this.isl?.spots.find(q => q.def.id === target.id);
      p.critter.play('push');
      this.timers.push({ t: 0.3, fn: () => {
        if (!s) return;
        if (s.prop) s.prop.wobble = 1;
        const px = s.prop?.x ?? s.x, pz = s.prop?.z ?? s.z;
        this.particles.leaves(px, s.y + (s.prop ? s.prop.height * 0.72 : 1.8), pz, s.y);
        this.emit('shake', { spot: target.id });
      } });
      return;
    }
    if (target.kind === 'book') {
      if (!this.runaway?.tired) return; // still too quick for you
      p.critter.play('push');
    }
    this.emit('interact', { target });
  }

  // ───────────────────────── frame update ─────────────────────────

  private update(dt: number): void {
    const stage = this.stage!, isl = this.isl, t = this.time, p = this.player;
    const inRoom = this.modeV === 'room';
    const studio = STUDIO_MODES.includes(this.modeV);
    const petMode = this.modeV === 'pet';
    const libMode = this.modeV === 'library';
    const cineMode = this.modeV === 'cinema';
    const giftMode = this.modeV === 'gift';
    const beeMode = this.modeV === 'bee';
    const raceMode = this.modeV === 'race';
    const away = studio || inRoom || petMode || libMode || cineMode || raceMode || giftMode || beeMode;
    this.clockT += dt;
    // (a scene of the story may ask for the night: the clock takes over again as soon as it lets go)
    // (and the party of the twelve grapes is always at midnight, whatever the time is)
    const realNow = this.clock.mode === 'fixed' ? this.clock.hour : realHour(), party = away ? null : this.shows.uvas.hour(realNow, dt);
    if (away) this.shows.uvas.dawn();
    const taleHour = away || this.playing ? null : this.tale.hour(this.clock.mode === 'fixed' ? this.clock.hour : realHour());
    const inPhoto = this.modeV === 'photo' && this.photo.active, photoHour = inPhoto ? this.photo.hour(realNow, dt) : null;
    if (photoHour !== null) { if (Math.abs(photoHour - stage.hour) > 0.002) stage.setHour(photoHour); this.clockT = 5; }
    else if (party !== null) { stage.setHour(party); this.shows.uvas.tint(stage); this.clockT = 99; this.forceHour = true; }
    else if (taleHour !== null) { if (Math.abs(taleHour - stage.hour) > 0.002) stage.setHour(taleHour); this.clockT = 5; }
    else if (this.clockT > 4) {
      this.clockT = 0;
      const h = studio || petMode || giftMode ? 11.5 : beeMode ? this.spelling?.hour ?? 10.6 : raceMode ? this.racing?.hour ?? 11 : libMode || cineMode ? LIBRARY_HOUR : this.clock.mode === 'fixed' ? this.clock.hour : realHour();
      if (Math.abs(h - stage.hour) > 0.002 || this.forceHour || inRoom) { stage.setHour(h); this.forceHour = false; }
      // the room keeps its own key light and backdrop colours for the hour
      if (inRoom) this.room?.light(h, stage);
    }
    stage.portrait(inPhoto ? this.photo.yaw : null);
    for (let i = this.timers.length - 1; i >= 0; i--) { const tm = this.timers[i]; tm.t -= dt; if (tm.t <= 0) { this.timers.splice(i, 1); tm.fn(); } }
    if (isl) isl.group.visible = !away;
    stage.sea.mesh.visible = !away;
    stage.sky.group.visible = !inRoom && !libMode && !cineMode && !raceMode && !beeMode;
    this.studio.visible = studio;
    this.petScene.group.visible = petMode;
    if (this.lib) this.lib.group.visible = libMode;
    if (this.cine) this.cine.group.visible = cineMode;
    if (this.wrapping) this.wrapping.group.visible = giftMode;
    if (this.spelling) this.spelling.group.visible = beeMode;
    if (this.room) this.room.group.visible = inRoom;
    p.visible = !away && this.modeV !== 'cinematic' && !inPhoto;
    this.markers.group.visible = !away && this.modeV === 'explore' && !this.playing;
    this.rings.group.visible = !away && !inPhoto;
    this.photo.group.visible = inPhoto && !!isl;
    if (this.ambient) this.ambient.group.visible = !away;
    if (this.runaway) this.runaway.book.root.visible = !away && !this.playing;
    this.doors.group.visible = !away;
    if (this.sky && away) this.sky.group.visible = false;
    if (this.hunt) this.hunt.group.visible = !away;
    this.tale.group.visible = !away && !this.playing; if (away || this.playing) this.tale.unseen.off();
    if (this.snow) this.snow.group.visible = !away;
    if (away) {
      this.secrets.group.visible = false; this.secrets.stop();
      for (const f of this.friends) { f.actor.visible = false; f.pet?.hide(); }
      this.follower?.hide();
    }
    if (inRoom) {
      this.room?.update(dt, t, stage.camera.aspect);
    } else if (petMode) {
      this.petScene.update(dt, t, stage.camera);
    } else if (giftMode) {
      this.wrapping?.update(dt, t);
      if (this.giftFrames !== null && --this.giftFrames <= 0) { this.giftFrames = null; this.emit('giftReady', undefined); }
    } else if (beeMode) {
      this.spelling?.update(dt, t);
      if (this.beeFrames !== null && --this.beeFrames <= 0) { this.beeFrames = null; this.emit('beeReady', undefined); }
    } else if (libMode) {
      this.lib?.update(dt, t);
      if (this.libFrames !== null && --this.libFrames <= 0) { this.libFrames = null; this.emit('libraryReady', undefined); }
    } else if (raceMode) {
      if (!this.raceHeld) this.racing?.update(dt, this.raceTime += dt);
      if (this.raceFrames !== null && --this.raceFrames <= 0) { this.raceFrames = null; this.emit('raceReady', undefined); }
    } else if (cineMode) {
      this.cine?.update(dt, t);
      if (this.cineFrames !== null && --this.cineFrames <= 0) { this.cineFrames = null; this.emit('cinemaReady', undefined); }
    } else if (studio) {
      const c = this.studioCritter;
      if (c && this.studioRide) { this.studioRide.update(dt, t, 0, 0, 0, this.studioYaw, 0, true, null); seatOn(c, this.studioRide, 0, 0, 0, this.studioYaw, 1); c.update(dt, t); }
      else if (c) { c.root.rotation.y = this.studioYaw; c.update(dt, t); }
      const deco = this.studio.userData.deco as THREE.Object3D | undefined;
      if (deco) deco.position.y = Math.sin(t * 0.8) * 0.06;
    } else if (isl) {
      this.applyInput();
      // on foot for everything that is not walking about (Paseos): it hops off by itself, and on again when it walks on
      p.rideOff = this.modeV !== 'explore' || this.playing || !!p.critter.emoting || this.potion.effect === 'cloud' || this.potion.effect === 'tiny';
      p.quick = this.potion.speed; p.fx = this.particles;
      const up = this.wheelScene.state === 'ride';
      if (!up) p.update(dt, t, isl);
      if (p.ride?.sound) { this.emit('ride', { ride: p.ride.id, sound: p.ride.sound }); p.ride.sound = null; }
      this.makeRoom(dt);
      this.playerHead.set(p.x, p.critter.root.position.y + 0.66 * p.critter.def.scale, p.z);
      this.updateFriends(dt);
      if (this.hideGame) { this.hideGame.petAhead = !!this.follower; this.hideGame.update(dt, t); }
      if (!up) this.follower?.update(dt, t, isl, p, stage.camera, this.modeV !== 'cinematic' && !inPhoto);
      for (const f of this.friends) if (!this.wheelScene.has(f.actor)) f.pet?.update(dt, t, isl, f.actor, stage.camera, f.actor.critter.root.visible);
      this.hunt?.update(dt, t);
      if (!this.playing) { this.updateFinds(dt); this.runaway?.update(dt, t, p.x, p.z); } // both wait while there is a game
      this.doors.update(dt, t, p.x, p.z);
      this.chatting.update(dt, t);
      if (this.modeV === 'dialogue' && this.insets.close) this.turnToUs();
      this.updateSky(dt, t, isl);
      if (!this.playing) this.tale.update(dt, t, p, this.modeV === 'explore', stage.camera.position);
      this.updateNear();
      if (this.tale.gaze) p.critter.lookAt(this.tale.gaze);
      else if (this.sky?.gaze && this.modeV === 'explore') p.critter.lookAt(this.sky.gaze);
      if (inPhoto) this.photo.update(dt, t, this.camYaw, stage.camera.position);
      isl.update(dt, t, FX.uGlow.value);
      this.wheelScene.update(dt, t, isl, p);
      this.ambient?.update(t);
      this.snow?.update(t, p.x, p.y, p.z, SNOW_FLAKES[stage.quality], stage.camera.position);
      this.markers.update(t);
      this.rings.update(dt, t);
      this.fish.update(dt, t, stage.camera, this.camYaw, FX.uGlow.value);
      this.brewScene.update(dt, t);
      this.brewScene.billboard(stage.camera, t);
      this.show?.update(dt, t);
      this.show?.billboard?.(stage.camera, t);
      this.gemRing.update(t);
      this.potion.update(dt, t, p, isl, this.modeV === 'explore', p.critter.root.visible);
      this.secrets.update({ dt, t, a: p, isl, night: false, potion: this.potion, hour: stage.hour }, this.modeV === 'explore' && !this.playing && this.inputOn, true);
      const moving = p.speed > 0.4;
      if (moving !== this.wasMoving) { this.wasMoving = moving; this.emit('moving', { moving }); }
      if (p.speed > 3.6 && !p.mounted) {
        this.stepT -= dt;
        if (this.stepT <= 0) { this.stepT = 0.24; this.particles.puff(p.x, p.y, p.z, isl.terrain.kindAt(p.x, p.z) === 'grass' ? '#D9F5C4' : '#FFF1D0'); }
      }
      p.critter.happy = damp(p.critter.happy, 0, 0.6, dt);
    }
    this.particles.update(dt);
    this.updateCamera(dt);
    // a window through the house or tree the player has walked behind
    const cam = stage.camera;
    // while fishing the camera stands where the spot was planned for: only something that really hides
    // the player opens the window (a post that grazes the view does not)
    const fishing = this.modeV === 'fishing';
    const walkCam = this.modeV === 'explore' || fishing;
    // (when a treasure comes out, the window is for it and the player together)
    const w = this.hunt?.shot ?? { x: p.x, y: p.y + 0.55, z: p.z }, wide = this.hunt?.shot ? 1.9 : 1.25;
    const behind = (x: number, y: number, z: number): number => isl!.blockedView(cam.position.x, cam.position.y, cam.position.z, x, y, z, fishing || !!this.hunt);
    const hidden = !!isl && walkCam && !this.free && Math.max(behind(w.x, w.y, w.z), wide > 1.5 ? Math.max(behind(w.x - 0.8, w.y, w.z), behind(w.x + 0.8, w.y, w.z)) : 0) > (fishing ? 0.6 : this.hunt ? 0.3 : 0);
    // Modo foto: whatever stands before them goes away altogether, except the ground (a hole in a tree would be in the photo)
    if (inPhoto) {
      const tan = Math.tan((cam.fov * Math.PI) / 360), size = stage.renderer.getDrawingBufferSize(this.holeSize), g = this.photo.ground;
      this.hole = damp(this.hole, this.photo.covered(cam.position, tan * cam.aspect, tan) ? 1 : 0, 6, dt);
      cam.updateMatrixWorld();
      const deep = -this.holeV.set(g.x, g.y + 0.6, g.z).applyMatrix4(cam.matrixWorldInverse).z;
      FX.uHole.value.set(size.x / 2, size.y / 2, this.hole > 0.02 ? this.hole * this.hole * Math.hypot(size.x, size.y) * 1.1 : 0, deep + 0.5);
      FX.uHoleY.value = g.y + 0.035;
    } else { FX.uHoleY.value = -1000; this.hole = walkCam ? damp(this.hole, hidden ? 1 : 0, hidden ? 7 : 4, dt) : 0; } // only while walking or fishing
    if (inPhoto) { /* (done) */ } else if (this.hole > 0.02) {
      cam.updateMatrixWorld();
      const v = this.holeV.set(w.x, w.y, w.z);
      const depth = cam.position.distanceTo(v);
      v.project(cam);
      const size = stage.renderer.getDrawingBufferSize(this.holeSize);
      const pxPerUnit = size.y / (2 * Math.tan((cam.fov * Math.PI) / 360) * depth);
      FX.uHole.value.set((v.x * 0.5 + 0.5) * size.x, (v.y * 0.5 + 0.5) * size.y, this.hole * wide * pxPerUnit, depth);
    } else FX.uHole.value.z = 0;
    // the lantern: off by day and indoors; at night it hangs a little in front of the player (camera
    // side, so the faces we look at catch it), or between the two in a conversation
    const lit = away || this.modeV === 'cinematic' || !isl ? 0 : FX.uGlow.value * LANTERN;
    const lamp = this.lantern;
    // in the library it is the hall's lamp, and the light over the open page
    if (libMode && this.lib) { this.lib.lamp(lamp); return; }
    if (cineMode && this.cine) { this.cine.lamp(lamp); return; }
    if (raceMode && this.racing) { this.racing.lamp(lamp); return; }
    if (this.show && this.show === this.shows.uvas) { this.shows.uvas.lamp(lamp, lit, dt); return; }
    if (lamp.distance !== 9) { lamp.distance = 9; lamp.color.set('#FFD6A8'); lamp.intensity = 0; }
    lamp.intensity = damp(lamp.intensity, lit, 3, dt); // stays in the scene at 0 by day: turning a light on recompiles every shader
    if (lamp.intensity > 0.01) {
      const talk = (this.modeV === 'dialogue' || this.modeV === 'lesson') && this.talk ? this.info(this.talk) : null;
      const near = talk && Math.hypot(talk.x - p.x, talk.z - p.z) < 5 ? talk : null;
      const lx = near ? (p.x + near.x) / 2 : p.x, lz = near ? (p.z + near.z) / 2 : p.z;
      if (inPhoto) { const g = this.photo.ground; lamp.position.set(g.x + Math.sin(this.camYaw) * 1.7, g.y + 1.9, g.z + Math.cos(this.camYaw) * 1.7); }
      else if (this.wheelScene.state === 'ride') { const q = this.wheelScene.at; lamp.position.set(q.x + Math.sin(this.camYaw) * 1.5, q.y + 0.3, q.z + Math.cos(this.camYaw) * 1.5); }
      else lamp.position.set(lx + Math.sin(this.camYaw) * 1.2, p.y + 2.1, lz + Math.cos(this.camYaw) * 1.2);
    }
  }

  /**
   * A conversation needs a little room: when it starts with the two almost touching, the player
   * hops a small step back (still facing the friend), so both fit in the picture side by side.
   */
  private makeRoom(dt: number): void {
    const p = this.player, isl = this.isl;
    if (!isl || (this.modeV !== 'dialogue' && this.modeV !== 'lesson') || !this.talk) { this.roomT = 0; return; }
    const f = this.info(this.talk);
    if (!f || !f.friend || p.walking || this.roomT > 0.7) return;
    const dx = p.x - f.x, dz = p.z - f.z, sep = Math.hypot(dx, dz);
    if (sep >= TALK_ROOM - 0.02 || sep < 0.05) return;
    if (this.roomT === 0) p.critter.play('hop');
    this.roomT += dt;
    const step = Math.min(TALK_ROOM - sep, 2.6 * dt);
    isl.nav.move(p, (dx / sep) * step, (dz / sep) * step);
    p.face(f.x, f.z);
  }

  /**
   * In a chat the player is an actor too. The camera is behind their shoulder, so they stand half turned to us, as on a
   * stage, looking at the friend: their face is seen while they answer, and all of them while they do what was asked.
   */
  private turnToUs(): void {
    const p = this.player, f = this.talk ? this.info(this.talk) : null;
    if (!f || p.walking) return;
    const to = Math.atan2(f.x - p.x, f.z - p.z), us = angleDelta(to, this.camYaw), what = this.chatting.busy;
    const [stay, most] = what === 'act' ? [0.45, 2.6] : what === 'give' ? [1.9, 0.5] : [1.2, 1.05];
    p.faceYaw = to + Math.sign(us) * clamp(Math.abs(us) - stay, 0, most);
    this.nearLook.set(f.x, f.friend ? f.top - 0.3 : f.y + 0.7, f.z);
    p.critter.lookAt(what === 'act' ? null : this.nearLook);
  }

  private applyInput(): void {
    const p = this.player;
    let sx = this.stickX, sy = this.stickY;
    const k = this.keys;
    if (k.size) {
      const kx = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
      const ky = (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0);
      if (kx || ky) { const l = Math.hypot(kx, ky), m = k.has('shift') ? 0.45 : 1; sx = (kx / l) * m; sy = (ky / l) * m; }
    }
    const mag = this.inputOn && this.modeV === 'explore' ? Math.min(1, Math.hypot(sx, sy)) : 0;
    if (mag > 0.14) {
      const sp = (2.3 + 2.9 * smoothstep(0.4, 0.85, mag)) * this.potion.speed * (this.hunt?.pace ?? 1);
      p.wishX = (sx / mag) * sp; p.wishZ = (sy / mag) * sp;
    } else { p.wishX = 0; p.wishZ = 0; }
  }

  private updateFriends(dt: number): void {
    const isl = this.isl!, p = this.player, hour = this.stage!.hour, t = this.time;
    for (const f of this.friends) {
      const a = f.actor;
      if (this.hideGame?.has(f)) continue; // hiding, or hopping behind the player
      if (this.wheelScene.has(a)) continue; // up in a cabin
      if (this.tale.holds(f, !!this.talk && this.talk.kind === f.kind && this.talk.id === f.id, dt, t)) continue; // here to see the light of the Faro
      if (this.show?.watch(a, dt)) { a.update(dt, t, isl); continue; } // playing at one of the place's games
      if (this.show?.hides?.(f.kind === 'npc' ? f.id : '', a)) { a.visible = false; continue; } // (they are in the line at the stand)
      const out = (!f.hours || inHours(hour, f.hours) || this.wheelScene.keeps(f)) && !(this.photo.active && this.photo.hides(f.kind, f.id, a.x, a.z));
      a.visible = out;
      if (a.ride) a.rideOff = (this.talk?.kind === f.kind && this.talk.id === f.id && this.modeV !== 'explore') || !!this.hideGame || (!!a.critter.emoting && a.critter.emoting !== 'wave');
      if (!out) continue;
      const dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz);
      const talking = !!this.talk && this.talk.kind === f.kind && this.talk.id === f.id && this.modeV !== 'explore';
      if (this.brewScene.watch(a, dt)) { a.update(dt, t, isl); continue; }
      if (d < 2.9 || talking) {
        if (a.walking) a.cancel(false);
        if (a.critter.emoting === 'sit') a.critter.stop();
        a.face(p.x, p.z);
        a.critter.lookAt(this.playerHead);
        if (f.greet <= 0 && d < 2.6 && this.modeV === 'explore' && !a.critter.emoting) { a.critter.play('wave'); f.greet = 45; }
        a.critter.happy = damp(a.critter.happy, 1, 4, dt);
        // do not let the player walk through a friend
        if (d < 0.62 && d > 0.001) { const nx = a.x + (dx / d) * 0.62, nz = a.z + (dz / d) * 0.62; if (isl.nav.free(nx, nz)) { p.x = nx; p.z = nz; } }
      } else {
        a.critter.lookAt(null);
        a.critter.happy = damp(a.critter.happy, 0, 2, dt);
        f.wait -= dt;
        if (!a.walking && f.wait <= 0) {
          f.wait = 4 + Math.random() * 8;
          const roll = Math.random();
          if (f.wander > 0 && roll < 0.7) {
            const ang = Math.random() * TAU, r = Math.sqrt(Math.random()) * f.wander;
            const tx = f.homeX + Math.cos(ang) * r, tz = f.homeZ + Math.sin(ang) * r;
            if (isl.nav.open(tx, tz) && isl.nav.clear(a.x, a.z, tx, tz)) {
              if (a.critter.emoting) a.critter.stop();
              a.follow([[tx, tz]], f.kind === 'visitor' ? 2.5 : 1.7);
            }
          } else if (f.kind === 'visitor' && roll < 0.9) a.critter.play(pick(['dance', 'wave', 'sit', 'think', 'spin'] as const));
          else if (f.kind === 'npc' && Math.hypot(a.x - f.homeX, a.z - f.homeZ) < 0.6) a.faceYaw = f.homeYaw;
        }
      }
      if (f.greet > 0) f.greet -= dt;
      a.update(dt, t, isl);
    }
  }

  private updateFinds(dt: number): void {
    const isl = this.isl!, p = this.player;
    for (const f of isl.finds) {
      if (f.taken || !f.obj || !f.item) continue;
      if (f.def.hours && !(f.obj.visible = inHours(this.stage!.hour, f.def.hours))) continue;
      if (this.modeV === 'explore' && Math.hypot(p.x - f.x, p.z - f.z) < 0.9) {
        f.taken = true; f.pop = 1;
        this.particles.sparkle(f.x, f.y + f.lift + 0.35, f.z, 12);
        p.critter.boing(0.16); p.critter.happy = 1;
        this.emit('collect', { spawn: f.def.id, item: f.item });
      }
    }
    this.twinkleT -= dt;
    if (this.twinkleT <= 0) {
      this.twinkleT = 0.35;
      const live = isl.finds.filter(f => !f.taken && f.obj?.visible && Math.hypot(p.x - f.x, p.z - f.z) < 20);
      // (only while walking: before a camera that stands close to two who talk, it is a huge white star)
      if (live.length && this.modeV === 'explore') { const f = pick(live); this.particles.sparkle(f.x + (Math.random() - 0.5) * 0.3, f.y + f.lift + 0.3, f.z + (Math.random() - 0.5) * 0.3, 1, Math.random() < 0.7 ? '#FFE27A' : '#FFF6D2'); }
    }
  }

  private updateNear(): void {
    const isl = this.isl!, p = this.player;
    let best: { target: InteractTarget; info: TargetInfo; score: number } | null = null;
    if (this.modeV === 'explore' && this.hideGame) {
      // hide-and-seek: the button only finds friends
      for (const h of this.hideGame.open()) {
        const d = Math.hypot(p.x - h.def.x, p.z - h.def.z), score = d / h.def.reach;
        if (score < 1 && (!best || score < best.score)) { const target: InteractTarget = { kind: 'hider', id: h.friend.id }; best = { target, info: this.info(target)!, score }; }
      }
    } else if (this.modeV === 'explore' && !this.hunt) {
      for (const f of this.friends) {
        if (!f.actor.critter.root.visible) continue;
        const d = Math.hypot(p.x - f.actor.x, p.z - f.actor.z);
        if (d >= 2.1) continue;
        const score = d / 2.1;
        if (!best || score < best.score) { const target = { kind: f.kind, id: f.id } as InteractTarget; best = { target, info: this.info(target)!, score }; }
      }
      for (const id of this.tale.usable()) {
        const i = this.tale.info(id), d = i ? Math.hypot(p.x - i.x, p.z - i.z) : 99;
        if (i && d < i.reach) { const score = (d / i.reach) * 0.4; if (!best || score < best.score) best = { target: { kind: 'story', id }, info: i, score }; }
      }
      const run = this.runaway;
      if (run?.tired) {
        const d = Math.hypot(p.x - run.x, p.z - run.z);
        if (d < 2.1) { const target: InteractTarget = { kind: 'book', id: run.def.id }; const score = (d / 2.1) * 0.5; if (!best || score < best.score) best = { target, info: this.info(target)!, score }; }
      }
      const own = this.doors.near(p.x, p.z);
      if (own && (!best || own.score < best.score)) { const target: InteractTarget = { kind: 'gift', id: own.id }; best = { target, info: this.info(target)!, score: own.score }; }
      for (const s of isl.spots) {
        if (!this.spotOn(s)) continue;
        const d = Math.hypot(p.x - s.x, p.z - s.z);
        if (d >= s.r) { if (d > s.r + 0.6) this.inside.delete(s.def.id); continue; }
        if (!this.inside.has(s.def.id)) { this.inside.add(s.def.id); this.emit('visit', { spot: s.def.id }); }
        if (s.def.service === 'none') continue; // a place to visit: nothing to press
        const score = d / s.r + 0.08;
        if (!best || score < best.score) { const target: InteractTarget = { kind: 'spot', id: s.def.id, service: s.def.service }; best = { target, info: this.info(target)!, score }; }
      }
    }
    const key = best ? `${best.target.kind}:${best.target.id}` : '';
    if (key !== this.nearKey) {
      this.nearKey = key;
      this.near = best?.target ?? null;
      this.emit('near', { target: this.near, label: best?.info.label ?? '' });
    }
    if (best) {
      const i = best.info;
      this.rings.setTarget({ x: i.x, y: i.y, z: i.z, r: i.friend ? 1 : 1.25 });
      this.nearLook.set(i.x, i.friend ? i.top - 0.3 : i.y + 0.7, i.z);
      p.critter.lookAt(p.speed < 3 ? this.nearLook : null);
    } else {
      // on a hunt, the flag calls
      const w = this.hunt?.waiting;
      this.rings.setTarget(w ? { x: w.x, y: isl.heightAt(w.x, w.z), z: w.z, r: 1.1 } : null);
      p.critter.lookAt(null);
    }
  }

  /**
   * How to film a conversation: the side, and how close. `a` is the player and `b` the friend, who
   * face each other. The camera stands behind the player's shoulder, off to one side, so the friend's
   * face shows and the two do not hide each other: `ideal` is the angle between the friend's nose and
   * the camera, `full` the distance from which both fit side by side.
   *
   * Of the candidates it takes one with as little as possible in the way (a lamp post, a tree, a
   * house; something that only grazes a foot or the top of a head counts for little), with nothing
   * right at the lens (a string of lights that crosses the picture) and where the player does not
   * cover the friend; then the nearest to `ideal`; then the one the camera has to
   * travel least to reach. Something in the way from every side? It first looks from higher up, over
   * a planter or a table, and only then comes closer and turns to the friend (the player is then
   * partly out of the picture): a close friend beats a tree trunk.
   */
  private pickTalkView(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, fullAt: (pitch: number) => number, ideal: number, alone: number): { yaw: number; zoom: number; pitch: number } {
    const isl = this.isl;
    if (!isl) return { yaw: 0, zoom: 1, pitch: TALK_PITCH[0]! };
    const sep = Math.hypot(a.x - b.x, a.z - b.z);
    // the way the friend looks: at the player (or at the usual camera when the player is right on top)
    const front = sep > 0.05 ? Math.atan2(a.x - b.x, a.z - b.z) : 0;
    let best: { yaw: number; zoom: number; pitch: number } = { yaw: 0, zoom: 1, pitch: TALK_PITCH[0]! }, bestCost = Infinity;
    const cam = this.stage?.camera, tanH = Math.tan(((cam?.fov ?? 32) * Math.PI) / 360), tanW = tanH * (cam?.aspect ?? 1);
    // Something in the way? First another side, or a look from higher up (over a planter, a table, a
    // bush) with both still in the picture; coming closer, which pushes the player out of it, is last.
    for (const zoom of [1, 0.82, 0.68]) {
      const t = this.talkTarget(a, b, alone, zoom);
      for (const pitch of TALK_PITCH) {
        const d = Math.max(3.4, fullAt(pitch) * zoom), flat = Math.cos(pitch) * d, cy = t.y + Math.sin(pitch) * d;
        const fixed = (1 - zoom) * 5 + (pitch - TALK_PITCH[0]!) * 1.5;
        for (const off of [0, 0.18, -0.15, 0.36, 0.55, 0.75, 0.95]) {
          const delta = clamp(ideal + off, 0.45, 1.6);
          for (const side of [1, -1]) {
            const yaw = angleDelta(0, front + side * delta);
            const cx = t.x + Math.sin(yaw) * flat, cz = t.z + Math.cos(yaw) * flat;
            let cost = fixed + Math.abs(delta - ideal) * 0.7 + Math.abs(angleDelta(this.camYaw, yaw)) * 0.2;
            cost += (isl.blockedView(cx, cy, cz, a.x, t.y, a.z, true) * (zoom < 1 ? 0.5 : 1) + isl.blockedView(cx, cy, cz, b.x, t.y, b.z, true)) * 1.2;
            cost += isl.blockedView(cx, cy, cz, t.x, t.y, t.z, true) * 0.5;
            // nothing right at the lens either, even when it covers nobody (a string of lights, a post)
            cost += Math.min(2, isl.nearLens(cx, cy, cz, t.x, t.y, t.z, tanW, tanH)) * 0.9;
            // the one in front must not cover the other (least of all the friend's face); from higher up it covers less
            const ax = a.x - cx, az = a.z - cz, bx = b.x - cx, bz = b.z - cz;
            const da = Math.max(0.5, Math.hypot(ax, az)), db = Math.max(0.5, Math.hypot(bx, bz));
            const between = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
            const over = clamp((0.46 / da + 0.4 / db - between) / (0.8 / db), 0, 1);
            cost += over * (da < db ? 2.5 : 0.8) * (1 - alone) * (1 - (pitch - TALK_PITCH[0]!) * 1.2);
            if (cost < bestCost - 1e-6) { bestCost = cost; best = { yaw, zoom, pitch }; }
          }
        }
      }
    }
    return best;
  }

  /** Where a conversation's camera looks: between the two, nearer the friend the closer it films. */
  private talkTarget(a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, alone: number, zoom: number): { x: number; y: number; z: number } {
    // a little past the middle, toward the friend: it is the friend the child came to see
    const lean = Math.min(0.94, 0.56 + 0.44 * alone + (1 - zoom) * 1.1);
    return { x: a.x + (b.x - a.x) * lean, y: a.y + (b.y - a.y) * lean + 0.58, z: a.z + (b.z - a.z) * lean };
  }

  private updateCamera(dt: number): void {
    const stage = this.stage!, cam = stage.camera, p = this.player;
    if (this.free || !this.w || !this.h) return;
    if (this.modeV === 'race') {
      if (!this.racing) return;
      this.racing.film(dt, cam, this.w, this.h, this.insets);
      if (this.shadowR !== 17) { this.shadowR = 17; stage.setShadowRange(17); }
      stage.focusShadow(this.camT.copy(this.racing.group.position).add(RACE_SHADE));
      this.camSnap = true;
      return;
    }
    const aspect = cam.aspect, portrait = aspect < 1;
    const plain = portrait ? 40 : 32, shot = this.modeV === 'photo' && this.photo.active ? this.photo.view() : null;
    if (shot) this.lens = damp(this.lens ?? cam.fov, shot.fov, this.photo.quick, dt);
    else if (this.lens !== null) { this.lens = damp(this.lens, plain, 5, dt); if (this.camSnap || Math.abs(this.lens - plain) < 0.05) this.lens = null; }
    const fov = this.lens ?? plain;
    const tanH = Math.tan((fov * Math.PI) / 360);
    const ins = this.insets;
    const freeW = Math.max(120, this.w - ins.left - ins.right), freeH = Math.max(120, this.h - ins.top - ins.bottom);
    let tx: number, ty: number, tz: number, dist: number, pitch: number, offY = 0, range = 16, yaw = 0;
    const mode = this.modeV;
    const stage2 = mode === 'story' ? this.tale.stage() : null;
    const talk = (mode === 'dialogue' || mode === 'lesson') && this.talk ? this.info(this.talk) : stage2 ? ('npc' in stage2 ? this.info({ kind: 'npc', id: stage2.npc }) : stage2) : null;
    if (shot) {
      // the photo is a square in the middle of the free part of the screen
      tx = shot.x; ty = shot.y; tz = shot.z; yaw = shot.yaw; range = 11;
      dist = (shot.size * this.h) / (2 * tanH * Math.min(freeW, freeH));
      pitch = this.photo.over(tx, ty, tz, yaw, shot.pitch, dist);
    } else if (mode === 'room' && this.room) {
      const rc = this.room.cameraFor(fov, aspect, this.w, this.h, ins);
      tx = rc.tx; ty = rc.ty; tz = rc.tz; dist = rc.dist; pitch = rc.pitch; yaw = rc.yaw; range = rc.range;
      this.roomHalf.set(rc.halfW, rc.halfH);
    } else if (STUDIO_MODES.includes(mode)) {
      const near = mode === 'creator' ? this.previewNear : { y: 0.56, tall: 1.95 }, up = this.studioRide ? 0.42 : 0; // (a character on its ride is taller)
      tx = STUDIO.x; ty = STUDIO.y + near.y + up * 0.45; tz = STUDIO.z;
      dist = Math.max(((near.tall + up) * (this.h / freeH)) / (2 * tanH), (near.tall * 0.975 * (this.w / freeW)) / (2 * tanH * aspect));
      pitch = 0.12; range = 5;
    } else if (mode === 'pet') {
      const v = this.petScene.view(portrait, this.h < 700);
      tx = v.x; ty = v.y; tz = v.z; yaw = v.yaw; pitch = v.pitch; range = 5;
      dist = Math.max((v.across * (this.w / freeW)) / (2 * tanH * aspect), (v.tall * (this.h / freeH)) / (2 * tanH));
    } else if (mode === 'gift' && this.wrapping) {
      const v = this.wrapping.view(freeW / freeH);
      tx = v.x; ty = v.y; tz = v.z; yaw = v.yaw; pitch = v.pitch; range = 5;
      dist = Math.max((v.across * (this.w / freeW)) / (2 * tanH * aspect), (v.tall * (this.h / freeH)) / (2 * tanH));
    } else if (mode === 'bee' && this.spelling) {
      const v = this.spelling.view(freeW / freeH);
      tx = v.x; ty = v.y; tz = v.z; yaw = v.yaw; pitch = v.pitch; range = 8;
      dist = Math.max((v.across * (this.w / freeW)) / (2 * tanH * aspect), (v.tall * (this.h / freeH)) / (2 * tanH));
    } else if (mode === 'library' && this.lib) {
      this.lib.setWide(freeW > 1.18 * freeH); // (a phone's shelves leave a square: the near view is the pretty one there)
      const v = this.lib.view();
      tx = v.x; ty = v.y; tz = v.z; yaw = v.yaw; pitch = v.pitch; range = v.range;
      dist = Math.max((v.across * (this.w / freeW)) / (2 * tanH * aspect), (v.tall * (this.h / freeH)) / (2 * tanH));
    } else if (mode === 'cinema' && this.cine) {
      this.cine.setWide(freeW > 1.18 * freeH);
      const v = this.cine.view();
      tx = v.x; ty = v.y; tz = v.z; yaw = v.yaw; pitch = v.pitch; range = v.range;
      dist = Math.max((v.across * (this.w / freeW)) / (2 * tanH * aspect), (v.tall * (this.h / freeH)) / (2 * tanH));
    } else if (mode === 'cinematic' && this.isl) {
      const sp = this.isl.def.spawn;
      tx = sp.x; tz = sp.z - 7; ty = 1.4;
      dist = portrait ? 34 : 27; pitch = 0.5; range = 26;
      yaw = Math.sin(this.time * 0.07) * 0.5;
    } else if (mode === 'brew' && this.brewScene.active) {
      const v = this.brewScene.view(portrait);
      tx = v.x; ty = v.y; tz = v.z; yaw = v.yaw; pitch = v.pitch; range = 9;
      dist = Math.max((v.across * (this.w / freeW)) / (2 * tanH * aspect), (v.tall * (this.h / freeH)) / (2 * tanH));
    } else if (mode === 'spotgame' && this.show?.active) {
      const v = this.show.view(portrait, freeW / freeH);
      tx = v.x; ty = v.y; tz = v.z; yaw = v.yaw; range = v.range;
      dist = Math.max((v.across * (this.w / freeW)) / (2 * tanH * aspect), (v.tall * (this.h / freeH)) / (2 * tanH));
      pitch = tiltOf(v, dist);
    } else if (mode === 'wheel' && this.wheelScene.state !== 'off') {
      const v = this.wheelScene.view(this.time, portrait);
      tx = v.x; ty = v.y; tz = v.z; yaw = v.yaw; pitch = v.pitch; range = v.range;
      dist = Math.max((v.across * (this.w / freeW)) / (2 * tanH * aspect), (v.tall * (this.h / freeH)) / (2 * tanH));
    } else if (mode === 'fishing' && this.fish.active) {
      // Pesca: the player on one side and the float on the other, seen from the side the rod is on
      const v = this.fish.view(portrait);
      tx = v.x; ty = v.y; tz = v.z; yaw = v.yaw; pitch = v.pitch; range = 11;
      dist = clamp(Math.max((v.across * (this.w / freeW)) / (2 * tanH * aspect), (v.tall * (this.h / freeH)) / (2 * tanH)), 5, 17);
    } else if (talk) {
      // A two-shot from behind the player's shoulder: the two side by side on the screen, the friend's
      // face toward us. A narrow (upright) screen looks more along the pair so it can come in close; a
      // wide one looks more from the side. The closer the two stand, the more from the side.
      const real = Math.hypot(talk.x - p.x, talk.z - p.z);
      // two who stand almost touching: the player is about to hop back (makeRoom), so the picture is
      // planned for where they will stand
      const hop = talk.friend && real > 0.05 && real < TALK_ROOM && this.roomT <= 0.7 ? TALK_ROOM / real : 1;
      const me = hop === 1 ? p : { x: talk.x + (p.x - talk.x) * hop, y: p.y, z: talk.z + (p.z - talk.z) * hop };
      const sep = real * hop;
      // a friend who is far away (a talk opened from a list) is filmed alone
      const alone = smoothstep(3.2, 5, sep);
      const base = portrait ? 0.62 : 1.05;
      const pair = clamp(Math.asin(Math.min(1, 0.92 / Math.max(sep, 0.3))), base, 1.5);
      const ideal = pair * (1 - alone) + 0.42 * alone;
      const across = sep * Math.sin(ideal) * (1 - alone), deep = sep * Math.cos(ideal) * (1 - alone);
      range = 9;
      const tale = mode === 'story' ? 0.42 : 0; // (room over their heads for whoever floats)
      // from how far both fit: side by side across the screen, and (seen from above) one behind the other
      const [beside, tall, least] = ins.close ? [portrait ? 0.78 : 1.18, 1.42, 3.5] : portrait ? [0.78, 1.95, 4.2] : [1.2, 1.8, 4.2];
      const fullAt = (pt: number): number => clamp(Math.max(((across + beside) * (this.w / freeW)) / (2 * tanH * aspect), ((tall + tale + deep * Math.sin(pt)) * (this.h / freeH)) / (2 * tanH)), least, 15);
      const at = this.talkAt;
      const stepped = (me.x - at[0]!) ** 2 + (me.z - at[1]!) ** 2 + (talk.x - at[2]!) ** 2 + (talk.z - at[3]!) ** 2 > 0.2;
      if ((this.talkPick !== this.talk && mode !== 'story') || stepped) {
        this.talkPick = this.talk; this.talkAt = [me.x, me.z, talk.x, talk.z];
        const view = this.pickTalkView(me, talk, fullAt, ideal, alone);
        this.talkYaw = view.yaw; this.talkZoom = view.zoom; this.talkPitch = view.pitch;
      }
      const t = this.talkTarget(me, talk, alone, this.talkZoom);
      tx = t.x; ty = t.y + tale * 0.5; tz = t.z;
      pitch = this.talkPitch;
      dist = Math.max(3.4, fullAt(pitch) * this.talkZoom);
      yaw = this.talkYaw;
    } else if (this.hunt?.shot) {
      // the chest is out: the player and the treasure, close, over the card
      const s = this.hunt.shot;
      tx = s.x; ty = s.y; tz = s.z; range = 9;
      dist = clamp(Math.max((3.0 * (this.w / freeW)) / (2 * tanH * aspect), (3.0 * (this.h / freeH)) / (2 * tanH)), 5, 17);
      // from low when nothing is in the way; else from a side, or from above the roof that stands there
      const key = `${s.x.toFixed(1)},${s.z.toFixed(1)},${Math.round(dist)}`, isl = this.isl;
      if (isl && this.chestAt !== key) {
        this.chestAt = key;
        let least = Infinity;
        for (const [pt, yw] of [[0.42, 0], [0.42, 0.45], [0.42, -0.45], [0.66, 0], [0.66, 0.4], [0.66, -0.4], [0.9, 0], [1.1, 0]] as const) {
          const cx = tx + Math.sin(yw) * Math.cos(pt) * dist, cy = ty + Math.sin(pt) * dist, cz = tz + Math.cos(yw) * Math.cos(pt) * dist;
          const cost = Math.max(...[-0.8, 0, 0.8].map(o => isl.blockedView(cx, cy, cz, tx + o, ty - 0.4, tz, true)));
          if (cost < least - 0.01) { least = cost; this.chestView = [pt, yw]; }
        }
      }
      [pitch, yaw] = this.chestView;
    } else if (mode === 'explore' && this.secrets.shot) {
      // Secretos: while a surprise goes on the camera frames it (and cuts instead of sweeping with reduced motion)
      const v = this.secrets.shot;
      tx = v.x; ty = v.y; tz = v.z; yaw = v.yaw; pitch = v.pitch; range = v.range;
      dist = Math.max((v.across * (this.w / freeW)) / (2 * tanH * aspect), (v.tall * (this.h / freeH)) / (2 * tanH));
      if (this.secrets.calm && Math.abs(angleDelta(this.camYaw, yaw)) > 0.8) this.camSnap = true;
    } else {
      // how many world units fit across the screen: a phone held upright is narrow, so it comes in closer
      const W = portrait ? 5.4 : clamp(11 + aspect * 2.6, 13, 17);
      dist = clamp(W / (2 * tanH * aspect), 12, 26) * (1 + (this.potion.size - 1) * 0.24); // a giant gets more room, a tiny one is seen closer
      tx = p.x + p.vx * 0.22; tz = p.z + p.vz * 0.22; ty = p.y + 0.6;
      pitch = 0.68; offY = 0.07; range = clamp(dist * 0.8, 14, 20);
      // next to la Rueda de la Fortuna: further back and looking up, so all of it is in the picture
      const big = this.isl ? this.wheelScene.near(dt, this.isl, p, Number(this.propParams.town_wheel?.stage ?? 0), this.camSnap) : 0;
      if (big > 0.002) { pitch = lerp(pitch, 0.3, big); ty += 1.3 * big; dist *= 1 + (portrait ? 0.75 : 0.8) * big; offY = lerp(offY, portrait ? 0.05 : 0.01, big); } // (and the player stays above the cards of the HUD)
    }
    const k = this.camSnap ? 1 : 1 - Math.exp(-(shot ? this.photo.quick : mode === 'explore' ? 7 : 4.5) * dt);
    const ks = this.camSnap ? 1 : 1 - Math.exp(-(shot ? this.photo.quick : 3.6) * dt);
    this.camT.x += (tx - this.camT.x) * k; this.camT.z += (tz - this.camT.z) * k; this.camT.y += (ty - this.camT.y) * ks;
    this.camD += (dist - this.camD) * ks; this.camP += (pitch - this.camP) * ks; this.camYaw = angleDelta(0, this.camYaw + angleDelta(this.camYaw, yaw) * ks);
    const ox = (ins.left - ins.right) / 2, oy = (ins.top - ins.bottom) / 2 + offY * this.h;
    this.camOff.x += (ox - this.camOff.x) * ks; this.camOff.y += (oy - this.camOff.y) * ks;
    this.camSnap = false;
    let D = this.camD;
    const look = this.camLook.copy(this.camT);
    if (mode === 'room') {
      // the child's own zoom and move, on top of the framing (never eased while a finger holds it)
      this.roomEdgePan(dt);
      this.clampRoomPan();
      const kz = 1 - Math.exp(-14 * dt);
      this.roomZoom += (this.roomZoomTo - this.roomZoom) * kz; this.roomPan.lerp(this.roomPanTo, kz);
      if (this.roomZoom > 1.0005 || this.roomPan.lengthSq() > 1e-7) {
        D = this.camD / this.roomZoom;
        const cy = Math.cos(this.camYaw), sy = Math.sin(this.camYaw), cp = Math.cos(this.camP), sp = Math.sin(this.camP);
        look.x += cy * this.roomPan.x - sy * sp * this.roomPan.y;
        look.y += cp * this.roomPan.y;
        look.z += -sy * this.roomPan.x - cy * sp * this.roomPan.y;
      }
    }
    const flat = Math.cos(this.camP) * D;
    cam.position.set(look.x + Math.sin(this.camYaw) * flat, look.y + Math.sin(this.camP) * D, look.z + Math.cos(this.camYaw) * flat);
    const film = this.tale.film(dt, { w: this.w, h: this.h, freeW, freeH, open: to => !this.isl?.crosses(cam.position.x, cam.position.y, cam.position.z, to[0], to[1], to[2]) });
    const filmFov = film.on ? fov + (film.fov - fov) * film.weight : fov;
    if (film.on) { cam.position.lerp(film.pos, film.weight); look.lerp(film.look, film.weight); }
    if (Math.abs(cam.fov - filmFov) > 0.01) { cam.fov = filmFov; cam.updateProjectionMatrix(); }
    cam.lookAt(look);
    if (Math.abs(this.camOff.x) > 0.5 || Math.abs(this.camOff.y) > 0.5) cam.setViewOffset(this.w, this.h, -this.camOff.x, -this.camOff.y, this.w, this.h);
    else if (cam.view && cam.view.enabled) cam.clearViewOffset();
    if (Math.abs(range - this.shadowR) > 0.5) { this.shadowR = range; stage.setShadowRange(range); }
    stage.focusShadow(this.camT);
  }

  // ───────────────────────── input ─────────────────────────

  private releaseStick(): void {
    if (this.ptr?.stick) this.emit('stick', null);
    this.ptr = null;
    this.stickX = this.stickY = 0;
    this.keys.clear();
  }

  /** World ray under a screen point (client px). */
  private rayAt(cx: number, cy: number): THREE.Ray | null {
    const stage = this.stage, canvas = this.canvas;
    if (!stage || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -(((cy - rect.top) / rect.height) * 2 - 1)), stage.camera);
    return this.ray.ray;
  }

  private onDown = (e: PointerEvent): void => {
    if (this.modeV === 'room' && this.ptr && !this.pinch && e.pointerId !== this.ptr.id && this.inputOn && this.room) {
      // a second finger: whatever the first one held goes back, and the two of them zoom and move the view
      const q = this.ptr;
      this.room.pointerUp(null, true);
      q.dead = true; q.pan = undefined;
      this.pinch = {
        id: e.pointerId, x: e.clientX, y: e.clientY, d0: Math.max(24, Math.hypot(e.clientX - q.x, e.clientY - q.y)), z0: this.roomZoomTo,
        cx: (e.clientX + q.x) / 2, cy: (e.clientY + q.y) / 2, px: this.roomPanTo.x, py: this.roomPanTo.y,
      };
      try { this.canvas?.setPointerCapture(e.pointerId); } catch { /* not capturable (synthetic event) */ }
      return;
    }
    if (this.modeV === 'photo' && this.ptr && !this.pinch && e.pointerId !== this.ptr.id && this.inputOn) {
      // a second finger: the two of them come closer or go further
      const q = this.ptr;
      this.pinch = { id: e.pointerId, x: e.clientX, y: e.clientY, d0: Math.max(24, Math.hypot(e.clientX - q.x, e.clientY - q.y)), z0: this.photo.closeness, cx: 0, cy: 0, px: 0, py: 0 };
      q.stick = true;
      try { this.canvas?.setPointerCapture(e.pointerId); } catch { /* not capturable (synthetic event) */ }
      return;
    }
    const hands = this.modeV === 'spotgame' ? this.show?.hands : undefined;
    if (hands) {
      const r = this.inputOn && (e.pointerType !== 'mouse' || e.button === 0) ? this.rayAt(e.clientX, e.clientY) : null;
      if (r && hands.down(r, e.pointerId)) try { this.canvas?.setPointerCapture(e.pointerId); } catch { /* not capturable (synthetic event) */ }
      return;
    }
    if (this.modeV === 'bee') {
      // every finger is a tap, the moment it comes down: whoever knows the word goes faster than the bee
      const r = this.inputOn && (e.pointerType !== 'mouse' || e.button === 0) ? this.rayAt(e.clientX, e.clientY) : null, hit = r && this.spelling?.hit(r);
      if (hit) { this.spelling!.nudge(hit); this.emit('beeTap', hit); }
      return;
    }
    if (this.ptr || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (this.modeV === 'room') {
      if (!this.inputOn || !this.room) return;
      this.ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: e.timeStamp, stick: false };
      try { this.canvas?.setPointerCapture(e.pointerId); } catch { /* not capturable (synthetic event) */ }
      const r = this.rayAt(e.clientX, e.clientY);
      this.ptr.grab = r ? this.room.pointerDown(r, e.clientX, e.clientY) : 'none';
      return;
    }
    if (this.modeV === 'race') {
      if (!this.inputOn || !this.racing) return;
      this.ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: e.timeStamp, stick: false };
      this.racing.down(e.clientX);
      try { this.canvas?.setPointerCapture(e.pointerId); } catch { /* not capturable (synthetic event) */ }
      return;
    }
    const studio = STUDIO_MODES.includes(this.modeV);
    const petMode = this.modeV === 'pet';
    if (this.modeV === 'brew') {
      // a finger going round the pot turns the spoon
      if (!this.inputOn || !this.brewScene.canStir) return;
      const r = this.rayAt(e.clientX, e.clientY);
      this.ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: e.timeStamp, stick: false };
      this.stirA = r ? this.brewScene.angleAt(r) : null;
      try { this.canvas?.setPointerCapture(e.pointerId); } catch { /* not capturable (synthetic event) */ }
      return;
    }
    if (this.modeV === 'spotgame') {
      const r = this.inputOn ? this.rayAt(e.clientX, e.clientY) : null;
      if (!r || !this.show?.down?.(r)) return;
      this.ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: e.timeStamp, stick: false };
      try { this.canvas?.setPointerCapture(e.pointerId); } catch { /* not capturable (synthetic event) */ }
      return;
    }
    const libMode = this.modeV === 'library' || this.modeV === 'gift' || this.modeV === 'photo';
    if (!studio && !petMode && !libMode && (!this.inputOn || this.modeV !== 'explore')) return;
    if ((petMode || libMode) && !this.inputOn) return;
    this.rubbed = 0;
    this.ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: e.timeStamp, stick: false };
    try { this.canvas?.setPointerCapture(e.pointerId); } catch { /* not capturable (synthetic event) */ }
  };

  private onMove = (e: PointerEvent): void => {
    const hands = this.modeV === 'spotgame' ? this.show?.hands : undefined;
    if (hands) {
      const steps = e.getCoalescedEvents?.() ?? [];
      for (const m of steps.length ? steps : [e]) { const r = this.rayAt(m.clientX, m.clientY); if (r) hands.move(r, e.pointerId); }
      return;
    }
    const q = this.ptr;
    const pin = this.pinch;
    if (pin && q && (e.pointerId === pin.id || e.pointerId === q.id)) {
      if (e.pointerId === pin.id) { pin.x = e.clientX; pin.y = e.clientY; } else { q.x = e.clientX; q.y = e.clientY; }
      const d = Math.hypot(pin.x - q.x, pin.y - q.y);
      if (this.modeV === 'photo') { this.photo.come(pin.z0 + Math.log2(d / pin.d0) * 0.36); this.emit('photoNear', { k: this.photo.closeness }); return; }
      this.roomZoomAt(pin.z0 * (d / pin.d0), pin.z0, pin.px, pin.py, pin.cx, pin.cy, (pin.x + q.x) / 2, (pin.y + q.y) / 2, true);
      return;
    }
    if (!q || e.pointerId !== q.id) return;
    if (this.modeV === 'room') {
      q.x = e.clientX; q.y = e.clientY;
      if (q.dead) return;
      const r = this.rayAt(e.clientX, e.clientY);
      if (r && this.room) this.room.pointerMove(r, e.clientX, e.clientY);
      // zoomed in: a finger that did not pick up a piece moves the view
      if (q.grab !== 'drag' && this.roomZoomTo > 1.02) {
        if (!q.pan && Math.hypot(q.x - q.x0, q.y - q.y0) > 9) q.pan = { x: q.x, y: q.y, px: this.roomPanTo.x, py: this.roomPanTo.y };
        if (q.pan) this.roomZoomAt(this.roomZoomTo, this.roomZoomTo, q.pan.px, q.pan.py, q.pan.x, q.pan.y, q.x, q.y, true);
      }
      return;
    }
    if (STUDIO_MODES.includes(this.modeV)) { this.turn(e.clientX - q.x); q.x = e.clientX; q.stick = true; return; }
    if (this.modeV === 'brew') {
      // every point the finger went through, not only one per frame: on a slow device a quick stir
      // covers more than half a turn between two frames, and its direction could not be told
      const steps = e.getCoalescedEvents?.() ?? [];
      for (const m of steps.length ? steps : [e]) {
        q.x = m.clientX; q.y = m.clientY;
        const r = this.rayAt(q.x, q.y), a = r ? this.brewScene.angleAt(r) : null;
        if (a !== null && this.stirA !== null && this.brewScene.canStir) {
          const d = angleDelta(this.stirA, a);
          if (d) { this.brewScene.push(d); this.emit('brewStir', { by: -d / TAU }); }
        }
        this.stirA = a;
      }
      return;
    }
    if (this.modeV === 'spotgame') {
      // every point the finger went through: a quick slide along the crystals plays each of them
      const steps = e.getCoalescedEvents?.() ?? [];
      for (const m of steps.length ? steps : [e]) { q.x = m.clientX; q.y = m.clientY; const r = this.rayAt(q.x, q.y); if (r) this.show?.move?.(r); }
      return;
    }
    if (this.modeV === 'library') { q.x = e.clientX; q.y = e.clientY; return; }
    if (this.modeV === 'gift') {
      // a finger moving sideways turns the present round
      if (Math.abs(e.clientX - q.x0) > 12) q.stick = true;
      if (q.stick) this.wrapping?.turn(e.clientX - q.x);
      q.x = e.clientX; q.y = e.clientY;
      return;
    }
    if (this.modeV === 'race') { q.x = e.clientX; q.y = e.clientY; this.racing?.move(e.clientX, this.w); return; }
    if (this.modeV === 'photo') {
      if (!q.stick && Math.hypot(e.clientX - q.x0, e.clientY - q.y0) > 9) q.stick = true;
      if (q.stick) this.photo.drag(e.clientX - q.x, e.clientY - q.y);
      q.x = e.clientX; q.y = e.clientY;
      return;
    }
    if (this.modeV === 'pet') {
      // a finger moving over the pet rubs it (soap in the bath, a caress any other time)
      const step = Math.hypot(e.clientX - q.x, e.clientY - q.y);
      q.x = e.clientX; q.y = e.clientY;
      if (Math.hypot(q.x - q.x0, q.y - q.y0) > 12) q.stick = true;
      const r = this.rayAt(q.x, q.y);
      if (r && this.petScene.hit(r)) {
        this.rubbed += step;
        if (this.rubbed > 34) { this.rubbed = 0; this.petScene.nudge(); this.emit('petTouch', { kind: 'rub' }); }
      }
      return;
    }
    q.x = e.clientX; q.y = e.clientY;
    let dx = q.x - q.x0, dy = q.y - q.y0, d = Math.hypot(dx, dy);
    if (!q.stick && d > 12) q.stick = true;
    if (!q.stick) return;
    const R = 58;
    if (d > R * 1.4) { q.x0 = q.x - (dx / d) * R * 1.4; q.y0 = q.y - (dy / d) * R * 1.4; dx = q.x - q.x0; dy = q.y - q.y0; d = R * 1.4; }
    const kk = d > R ? R / d : 1;
    this.stickX = (dx * kk) / R; this.stickY = (dy * kk) / R;
    const rect = this.canvas!.getBoundingClientRect();
    this.emit('stick', { x: q.x0 - rect.left, y: q.y0 - rect.top, dx: dx * kk, dy: dy * kk });
  };

  private onUp = (e: PointerEvent): void => {
    if (this.modeV === 'spotgame' && this.show?.hands) { this.show.hands.up(e.pointerId); return; }
    const q = this.ptr;
    const pin = this.pinch;
    if (pin && q && (e.pointerId === pin.id || e.pointerId === q.id)) {
      // one of the two fingers left: the other one stays down and does nothing more
      if (e.pointerId === q.id) { q.id = pin.id; q.x = pin.x; q.y = pin.y; }
      this.pinch = null;
      return;
    }
    if (!q || e.pointerId !== q.id) return;
    this.ptr = null;
    if (this.modeV === 'room') {
      if (q.dead) return;
      const still = Math.hypot(e.clientX - q.x0, e.clientY - q.y0) <= 9 && !q.pan;
      this.room?.pointerUp(this.rayAt(e.clientX, e.clientY), e.type === 'pointercancel' || !!q.pan);
      // two quick taps on an empty place: come close there, or back to the whole room
      if (still && e.type === 'pointerup' && q.grab === 'none') {
        // the events' own times: a slow frame between two taps must not count against the child
        const now = e.timeStamp, tp = this.roomTap;
        if (now - tp.t < DOUBLE_TAP_MS && Math.hypot(e.clientX - tp.x, e.clientY - tp.y) < 40) {
          tp.t = 0;
          if (this.roomZoomTo > 1.05) { this.roomZoomTo = 1; this.roomPanTo.set(0, 0); }
          else this.roomZoomAt(ROOM_ZOOM_TAP, this.roomZoomTo, this.roomPanTo.x, this.roomPanTo.y, e.clientX, e.clientY, e.clientX, e.clientY, false);
        } else { tp.t = now; tp.x = e.clientX; tp.y = e.clientY; }
      }
      return;
    }
    if (this.modeV === 'brew') return;
    if (this.modeV === 'spotgame') { this.show?.up?.(e.type === 'pointercancel'); return; }
    if (this.modeV === 'race') { this.racing?.up(e.clientX - (this.canvas?.getBoundingClientRect().left ?? 0), this.w); return; }
    if (this.modeV === 'library') {
      if (e.type !== 'pointerup' || !this.lib) return;
      const dx = e.clientX - q.x0, dy = e.clientY - q.y0;
      // a sideways swipe turns the page; anything shorter is a tap
      if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.4) { this.emit('libraryTap', { kind: 'swipe', by: dx < 0 ? 1 : -1 }); return; }
      const r = Math.hypot(dx, dy) < 24 ? this.rayAt(e.clientX, e.clientY) : null, hit = r && this.lib.tap(r);
      if (hit) this.emit('libraryTap', hit);
      return;
    }
    if (this.modeV === 'photo') {
      const r = !q.stick && e.type === 'pointerup' && e.timeStamp - q.t0 < 600 ? this.rayAt(e.clientX, e.clientY) : null, hit = r && this.photo.tap(r);
      if (hit) this.emit('photoTap', hit);
      return;
    }
    if (this.modeV === 'gift') {
      const r = !q.stick && e.type === 'pointerup' && Math.hypot(e.clientX - q.x0, e.clientY - q.y0) < 24 ? this.rayAt(e.clientX, e.clientY) : null;
      if (r && this.wrapping?.hit(r)) { this.wrapping.nudge(); this.emit('giftTouch', undefined); }
      return;
    }
    if (this.modeV === 'pet') {
      if (!q.stick && e.type === 'pointerup' && e.timeStamp - q.t0 < 600) {
        const r = this.rayAt(q.x, q.y);
        if (r && this.petScene.hit(r)) { this.petScene.nudge(); this.emit('petTouch', { kind: 'tap' }); }
      }
      return;
    }
    if (q.stick) { this.stickX = this.stickY = 0; if (!STUDIO_MODES.includes(this.modeV)) this.emit('stick', null); return; }
    if (e.type === 'pointerup' && e.timeStamp - q.t0 < 600 && this.inputOn && this.modeV === 'explore') this.tap(q.x, q.y);
  };

  private onWheel = (e: WheelEvent): void => {
    if ((this.modeV !== 'room' && this.modeV !== 'photo') || !this.inputOn || this.pinch) return;
    e.preventDefault();
    if (this.modeV === 'photo') { this.photo.come(this.photo.closeness - e.deltaY * 0.0011); this.emit('photoNear', { k: this.photo.closeness }); return; }
    this.roomZoomAt(this.roomZoomTo * Math.exp(-e.deltaY * 0.0016), this.roomZoomTo, this.roomPanTo.x, this.roomPanTo.y, e.clientX, e.clientY, e.clientX, e.clientY, false);
  };

  /** Room view: where a screen point (client px) lies on the plane the camera looks at, per unit of camera distance. */
  private roomPlane(cx: number, cy: number): { x: number; y: number } {
    const cam = this.stage!.camera, rect = this.canvas!.getBoundingClientRect();
    const tanH = Math.tan((cam.fov * Math.PI) / 360);
    const sx = ((cx - rect.left - this.camOff.x) / this.w) * 2 - 1, sy = ((cy - rect.top - this.camOff.y) / this.h) * 2 - 1;
    return { x: sx * tanH * cam.aspect, y: -sy * tanH };
  }

  /**
   * Room view: zoom to `z` so that what was under the screen point (x0, y0) at zoom `z0` and pan
   * (px, py) is now under (x1, y1). `now` = no easing (a finger is holding the view).
   */
  private roomZoomAt(z: number, z0: number, px: number, py: number, x0: number, y0: number, x1: number, y1: number, now: boolean): void {
    if (!this.stage || !this.canvas) return;
    z = clamp(z, 1, ROOM_ZOOM_MAX);
    const a = this.roomPlane(x0, y0), b = this.roomPlane(x1, y1);
    const d0 = this.camD / z0, d1 = this.camD / z;
    this.roomZoomTo = z;
    this.roomPanTo.set(px + a.x * d0 - b.x * d1, py + a.y * d0 - b.y * d1);
    this.clampRoomPan();
    if (now) { this.roomZoom = z; this.roomPan.copy(this.roomPanTo); }
  }

  /**
   * Zoomed in and carrying a piece: a finger near the edge of the free screen area slides the view
   * that way, and the piece keeps following the finger over the moving floor.
   */
  private roomEdgePan(dt: number): void {
    const q = this.ptr, canvas = this.canvas;
    if (!q || q.grab !== 'drag' || q.dead || this.pinch || this.roomZoomTo <= 1.02 || !this.room || !canvas) return;
    if (Math.hypot(q.x - q.x0, q.y - q.y0) < 12) return;
    const rect = canvas.getBoundingClientRect(), ins = this.insets, M = 46;
    const l = rect.left + ins.left, r = rect.left + this.w - ins.right, t = rect.top + ins.top, b = rect.top + this.h - ins.bottom;
    const fx = clamp(q.x < l + M ? (q.x - l) / M - 1 : q.x > r - M ? 1 - (r - q.x) / M : 0, -1, 1);
    const fy = clamp(q.y < t + M ? (q.y - t) / M - 1 : q.y > b - M ? 1 - (b - q.y) / M : 0, -1, 1);
    if (!fx && !fy) return;
    const speed = (this.camD / this.roomZoomTo) * 0.22;
    const px = this.roomPanTo.x, py = this.roomPanTo.y;
    this.roomPanTo.set(px + fx * speed * dt, py - fy * speed * dt);
    this.clampRoomPan();
    if (this.roomPanTo.x === px && this.roomPanTo.y === py) return;
    this.roomPan.copy(this.roomPanTo);
    const ray = this.rayAt(q.x, q.y);
    if (ray) this.room.pointerMove(ray, q.x, q.y);
  }

  /** The view never leaves the room: its edge can go a little past the room's edge, no further. */
  private clampRoomPan(): void {
    const stage = this.stage;
    if (!stage || !this.w || !this.h) return;
    const cam = stage.camera, ins = this.insets, z = this.roomZoomTo;
    const tanH = Math.tan((cam.fov * Math.PI) / 360);
    const freeW = Math.max(120, this.w - ins.left - ins.right), freeH = Math.max(120, this.h - ins.top - ins.bottom);
    // half of what the free screen area shows at this zoom
    const vx = (tanH * cam.aspect * (freeW / this.w) * this.camD) / z, vy = (tanH * (freeH / this.h) * this.camD) / z;
    const keep = 0.8 + 0.2 / z;
    const mx = Math.max(0, this.roomHalf.x - vx * keep), my = Math.max(0, this.roomHalf.y - vy * keep);
    this.roomPanTo.set(clamp(this.roomPanTo.x, -mx, mx), clamp(this.roomPanTo.y, -my, my));
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const el = document.activeElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) return;
    const key = e.key.toLowerCase();
    if (this.modeV === 'race' && this.inputOn && !this.raceHeld) {
      if (key === 'arrowleft' || key === 'a' || key === 'arrowright' || key === 'd') { if (!e.repeat) this.racing?.cue({ op: 'lane', by: key === 'arrowleft' || key === 'a' ? -1 : 1 }); e.preventDefault(); }
      return;
    }
    if (!this.inputOn || this.modeV !== 'explore') return;
    if (key === 'e' || key === 'enter' || key === ' ') { if (!e.repeat) this.useNearest(); return; }
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(key)) { this.keys.add(key); if (key.startsWith('arrow')) e.preventDefault(); }
  };
  private onKeyUp = (e: KeyboardEvent): void => { this.keys.delete(e.key.toLowerCase()); };
  private onBlur = (): void => { this.keys.clear(); };

  private tap(cx: number, cy: number): void {
    const isl = this.isl, stage = this.stage, canvas = this.canvas;
    if (!isl || !stage || !canvas) return;
    const rect = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -(((cy - rect.top) / rect.height) * 2 - 1));
    this.ray.setFromCamera(ndc, stage.camera);
    const ray = this.ray.ray, hit = new THREE.Vector3(), sphere = new THREE.Sphere();
    let best: { d: number; target: InteractTarget } | null = null;
    const test = (x: number, y: number, z: number, r: number, target: InteractTarget): void => {
      sphere.center.set(x, y, z); sphere.radius = r;
      if (!ray.intersectSphere(sphere, hit)) return;
      const d = hit.distanceTo(ray.origin);
      if (!best || d < best.d) best = { d, target };
    };
    const game = this.playing;
    if (game) {
      for (const h of this.hideGame?.open() ?? []) { const a = h.friend.actor; test(a.x, a.y + 0.5, a.z, 0.8, { kind: 'hider', id: h.friend.id }); }
    }
    for (const f of game ? [] : this.friends) {
      const a = f.actor;
      if (!a.critter.root.visible) continue;
      const sc = a.critter.def.scale;
      test(a.x, a.y + (0.55 + (a.critter.def.hover ?? 0)) * sc, a.z, 0.62, { kind: f.kind, id: f.id } as InteractTarget);
    }
    if (this.runaway && !game) { const b = this.runaway; test(b.x, b.y, b.z, 0.8, { kind: 'book', id: b.def.id }); }
    if (!game && this.modeV === 'explore' && this.sky?.touch(ray)) return;
    if (!game && this.modeV === 'explore') { const own = this.doors.hit(ray); if (own) best = own; }
    for (const s of game ? [] : isl.spots) {
      if (!this.spotOn(s) || s.def.service === 'none') continue;
      const target: InteractTarget = { kind: 'spot', id: s.def.id, service: s.def.service };
      test(s.x, s.y + 0.5, s.z, 0.8, target);
      if (s.prop) test(s.prop.x, s.prop.y + s.prop.height * 0.5, s.prop.z, Math.max(0.5, Math.min(s.prop.height * 0.5, s.prop.radius + 0.4)), target);
    }
    if (!game && this.modeV === 'explore' && this.secrets.tap(ray)) return;
    const found = best as { d: number; target: InteractTarget } | null;
    // the player's own pet, unless a friend or a place is in front of it
    if (!game && this.follower?.hit(ray)) {
      const a = this.follower.actor;
      if (!found || found.d > Math.hypot(a.x - ray.origin.x, a.y - ray.origin.y, a.z - ray.origin.z) - 0.3) {
        a.critter.boing(0.12); a.critter.happy = 1;
        this.emit('petTap', undefined);
        return;
      }
    }
    if (found) { void this.walkTo(found.target, { interact: true }); return; }
    let label: { d: number; l: { es: string; en: string } } | null = null;
    for (const l of game ? [] : isl.labels) {
      if (!ray.intersectBox(l.box, hit)) continue;
      const d = hit.distanceTo(ray.origin);
      if (!label || d < label.d) label = { d, l: l.label };
    }
    // ground point under the finger
    let ground: THREE.Vector3 | null = null;
    const pt = new THREE.Vector3();
    let prev = 0;
    for (let s = 2; s < 160; s += 0.5) {
      pt.copy(ray.origin).addScaledVector(ray.direction, s);
      if (pt.y < isl.heightAt(pt.x, pt.z)) {
        let lo = prev, hi = s;
        for (let i = 0; i < 7; i++) { const mid = (lo + hi) / 2; pt.copy(ray.origin).addScaledVector(ray.direction, mid); if (pt.y < isl.heightAt(pt.x, pt.z)) hi = mid; else lo = mid; }
        ground = pt.clone();
        break;
      }
      prev = s;
    }
    const lab = label as { d: number; l: { es: string; en: string } } | null;
    if (lab && (!ground || lab.d < ground.distanceTo(ray.origin) - 0.2)) { this.emit('label', lab.l); return; }
    if (!ground) return;
    const open = isl.nav.nearestOpen(ground.x, ground.z, 3);
    if (!open) return;
    const path = isl.nav.path(this.player.x, this.player.z, open[0], open[1]);
    if (!path) return;
    this.rings.tapAt(open[0], isl.heightAt(open[0], open[1]), open[1]);
    if (this.player.critter.emoting) this.player.critter.stop();
    this.player.follow(path, 4.8 * this.potion.speed * (this.hunt?.pace ?? 1));
  }
}
