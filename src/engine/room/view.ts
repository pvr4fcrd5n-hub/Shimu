/**
 * RoomView: the inside of a casita and its garden, behind WorldApi's 'room' mode (docs/GAME_DESIGN.md
 * §8b, §8c). A dollhouse corner, or a floating piece of meadow with the house on it, in soft space;
 * pieces placed by the room rules (src/core/room.ts); the owner's critter and pet living there, a guest
 * on visits; finger-driven decorating in edit mode.
 * It never keeps changes: it emits `roomPlace` / `roomSelect` / `roomTap` / `label` and shows what
 * the next `setScene` says (a pending move is shown until then).
 */
import * as THREE from 'three';
import type { ItemId, PlacedFurniture, RoomState } from '../../core/types';
import { canPlace, cellsOf, firstFreeSpot, footprint, freeCells, roomFeatures, seats, surfaceHeight, type Placement } from '../../core/room';
import { petLook } from '../../data/pets';
import type { RoomScene, ViewInsets, WorldEvents } from '../api';
import { FX } from '../kit/material';
import { clamp } from '../kit/math';
import { Ambient, Rings } from '../world/fx';
import { petScale } from '../world/pet';
import { Backdrop } from './backdrop';
import { pieceInfo, roomItems, styleOf, type PieceInfo } from './catalog';
import { Decals, Lay } from './decals';
import { Dweller, type DwellCtx, type SeatSpot } from './dwellers';
import { GardenShell } from './garden';
import { Piece, outlineMat, poseOf, samePlace } from './pieces';
import { CELL, SLAB_H, Shell, WALL_H, WALL_T, type PlaceShell } from './shell';
import { panesTex, radialTex, softRectTex, tileTex } from './textures';

/** Where rooms live in the world (far from islands and the studio). */
export const ROOM_ORIGIN = new THREE.Vector3(0, 600, 0);
/** The camera looks in from the open corner (+x +z) toward the back corner. */
export const ROOM_YAW = Math.PI / 4;

type Emit = <K extends keyof WorldEvents>(ev: K, payload: WorldEvents[K]) => void;
type Burst = (kind: 'hearts' | 'sparkle', x: number, y: number, z: number, floor: number) => void;

/** `halfW`/`halfH`: half the room's size as seen, in world units on the plane the camera looks at. */
export interface RoomCam { tx: number; ty: number; tz: number; dist: number; pitch: number; yaw: number; range: number; halfW: number; halfH: number }

const BEDS = new Set(['fu_bed', 'fu_bed_cloud', 'fu_bed_canopy', 'fu_bed_shell', 'fu_hammock', 'fu_bed_castle', 'fu_bed_egg']);
/** Seat height of each sittable shape (world units); others: half their height, at most 0.42. */
const SEAT_Y: Record<string, number> = {
  fu_chair: 0.36, fu_pouf: 0.33, fu_armchair: 0.37, fu_sofa: 0.37, fu_beanbag: 0.3, fu_rocker: 0.38, fu_mushroom_stool: 0.39,
  fu_cushion: 0.13, fu_tent: 0.03, fu_rocking_horse: 0.43, fu_hammock: 0.5, fu_bed: 0.42, fu_bed_cloud: 0.44, fu_bed_canopy: 0.44, fu_bed_shell: 0.4,
  ga_swing: 0.4, ga_trampoline: 0.34, ga_bench: 0.38,
  fu_bed_castle: 0.44, fu_bed_egg: 0.44, fu_throne: 0.45, fu_chair_print: 0.39, fu_reading_nest: 0.31,
};

const C_SHADOW = new THREE.Color('#5E4C9C'), C_GLOW = new THREE.Color('#FFB866'), C_GLOW2 = new THREE.Color('#FFD89A');
/** Night glow of a shape that is not a lamp: its own tint and a smaller pool (the default is warm lamp light). */
const GLOW_LOOK: Record<string, { pool: THREE.Color; halo: THREE.Color; size: number }> = {
  fu_camp_lamp: { pool: new THREE.Color('#D98A4A'), halo: new THREE.Color('#B87A48'), size: 0.55 },
  fu_camp_faro: { pool: new THREE.Color('#C98F6A'), halo: new THREE.Color('#A88C74'), size: 0.55 },
  fu_farol_ultra: { pool: new THREE.Color('#8E6BE0'), halo: new THREE.Color('#7A5CC8'), size: 0.5 },
  fu_aquarium: { pool: new THREE.Color('#3FC4D6'), halo: new THREE.Color('#8FE6EE'), size: 0.62 },
  fu_lamp_volcano: { pool: new THREE.Color('#FF9A5E'), halo: new THREE.Color('#FFC48A'), size: 0.9 },
  fu_lamp_geode: { pool: new THREE.Color('#9A6FD0'), halo: new THREE.Color('#7E5CA8'), size: 0.75 },
};
/** The seven little lanterns give the light of their own glass, in a small pool: all together they make a rainbow, not a white patch. */
const lanternLook = new Map<string, (typeof GLOW_LOOK)[string]>();
function glowLook(info: PieceInfo): (typeof GLOW_LOOK)[string] | undefined {
  if (info.shape !== 'fu_farol') return GLOW_LOOK[info.shape];
  const glass = info.colors[1] ?? '#FFD54A';
  let look = lanternLook.get(glass);
  if (!look) lanternLook.set(glass, look = { pool: new THREE.Color(glass).multiplyScalar(0.7), halo: new THREE.Color(glass).multiplyScalar(0.5), size: 0.42 });
  return look;
}
const C_OK = new THREE.Color('#6FE0A8'), C_BAD = new THREE.Color('#FF8C7A'), C_SEL = new THREE.Color('#7FE8B8');
const C_DAYSUN = new THREE.Color('#FFE6B0'), C_MOON = new THREE.Color('#9DB0FF');

const GRID_VERT = /* glsl */ `
varying vec2 vP;
uniform float uN;
void main() { vP = uv * uN; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }
`;
const GRID_FRAG = /* glsl */ `
varying vec2 vP;
uniform float uA;
void main() {
  vec2 f = abs( fract( vP + 0.5 ) - 0.5 );
  float w = fwidth( vP.x ) * 1.2;
  float line = 1.0 - smoothstep( 0.0, w, min( f.x, f.y ) - 0.012 );
  float dotv = 1.0 - smoothstep( 0.055, 0.055 + w, length( f ) );
  float a = max( dotv * 0.85, line * 0.28 );
  gl_FragColor = vec4( 1.0, 0.99, 0.96, a * uA );
}
`;

interface Drag {
  uid: string;
  piece: Piece;
  home: Placement;
  cand: Placement;
  ok: boolean;
  x0: number; y0: number;
  moved: boolean;
  /** Finger-to-piece offset on the grab plane (floor kinds) or along the wall. */
  ox: number; oz: number; ou: number; gy: number;
  /** What was selected before this finger landed (a cancelled touch that never moved gives it back). */
  before: string | null;
}

const _ray = new THREE.Ray(), _inv = new THREE.Matrix4(), _hit = new THREE.Vector3(), _box = new THREE.Box3(), _v = new THREE.Vector3();
const _sph = new THREE.Sphere();

export class RoomView {
  readonly group = new THREE.Group();
  private house = new Shell();
  private garden: GardenShell | null = null;
  /** Out in the garden (false = inside the house). */
  private outdoor = false;
  /** Butterflies by day, fireflies by night (garden). */
  private life: Ambient | null = null;
  /** The soft ring where a tap sends my character, as on the island. */
  private rings = new Rings();
  private backdrop = new Backdrop();
  private pieceGroup = new THREE.Group();
  private pieces = new Map<string, Piece>();
  private dying: Piece[] = [];
  private scene: RoomScene | null = null;
  private eff: RoomState | null = null;
  private overrides = new Map<string, Placement>();
  private pending: { piece: Piece; place: Placement } | null = null;
  private selected: string | null = null;
  private drag: Drag | null = null;
  private down: { kind: 'piece' | 'critter' | 'door' | 'none'; who?: Dweller; piece?: Piece; x0: number; y0: number; moved: boolean } | null = null;
  private owner: Dweller | null = null;
  private guest: Dweller | null = null;
  private pet: Dweller | null = null;
  private petKey = '';
  private ctx: DwellCtx;
  private walkDirty = true;
  private shown = false;
  private shadows = new Decals(softRectTex(), 96, { opacity: 0.26, renderOrder: 1 });
  private glows = new Decals(radialTex(), 96, { additive: true, renderOrder: 3 });
  private tiles = new Decals(tileTex(), 32, { opacity: 0.9, renderOrder: 4 });
  /** The same footprint, faintly seen through the piece that stands on it (so a big piece never hides it). */
  private tilesX = new Decals(tileTex(), 32, { opacity: 0.38, renderOrder: 5, depthTest: false });
  private sun: THREE.Mesh;
  private grid: THREE.Mesh;
  private gridU = { uA: { value: 0 }, uN: { value: 8 } };
  private hour = 12;
  private night = 0;
  private camera: THREE.PerspectiveCamera | null = null;
  private view = { w: 1, h: 1, ins: { top: 0, right: 0, bottom: 0, left: 0 } as ViewInsets };
  private camKey = '';
  private cam: RoomCam = { tx: 0, ty: 0, tz: 0, dist: 10, pitch: 0.6, yaw: ROOM_YAW, range: 6, halfW: 3, halfH: 3 };
  private raycaster = new THREE.Raycaster();
  private look = new THREE.Vector3();
  private time = 0;

  constructor(private emit: Emit, private burst: Burst) {
    this.group.position.copy(ROOM_ORIGIN);
    this.group.add(this.backdrop.group, this.house.group, this.rings.group, this.pieceGroup, this.shadows.mesh, this.glows.mesh, this.tiles.mesh, this.tilesX.mesh);
    // the patch of light the window throws on the floor
    const sg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const p = sg.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + (p.getZ(i) + 0.5) * 0.38); // leaning: the sun comes in from the left
    this.sun = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ map: panesTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.sun.renderOrder = 2;
    this.grid = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.gridU, vertexShader: GRID_VERT, fragmentShader: GRID_FRAG, transparent: true, depthWrite: false }));
    this.grid.renderOrder = 3;
    this.group.add(this.sun, this.grid);
    const toWorld = (v: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 => out.copy(v).add(ROOM_ORIGIN);
    this.ctx = { size: 8, walk: new Uint8Array(64), seats: [], night: false, edit: false, look: null, toWorld, other: null };
  }

  attach(camera: THREE.PerspectiveCamera): void { this.camera = camera; }

  // ───────────────────────── scene ─────────────────────────

  get active(): RoomScene | null { return this.scene; }
  get selection(): string | null { return this.selected; }
  /** The place on screen: the inside of the house, or the garden. */
  private get shell(): PlaceShell { return this.outdoor ? this.garden! : this.house; }

  /** Through the door: the other place, with its own pieces. */
  private changePlace(outdoor: boolean): void {
    for (const p of [...this.pieces.values(), ...this.dying]) p.dispose();
    this.pieces.clear(); this.dying = [];
    this.pending?.piece.dispose(); this.pending = null;
    this.drag = null; this.down = null;
    this.setSelected(null);
    this.outdoor = outdoor;
    if (outdoor && !this.garden) { this.garden = new GardenShell(); this.group.add(this.garden.group); }
    this.house.group.visible = !outdoor;
    if (this.garden) this.garden.group.visible = outdoor;
    this.sun.visible = !outdoor;
    this.shown = false;
    this.camKey = '';
  }

  setScene(scene: RoomScene | null): void {
    const moved = !!scene && !!scene.room.outdoor !== this.outdoor;
    if (moved) this.changePlace(!!scene.room.outdoor);
    const first = !this.scene || !this.shown;
    this.scene = scene;
    this.overrides.clear();
    if (!scene) {
      for (const p of this.pieces.values()) p.dispose();
      this.pieces.clear();
      this.killPending();
      this.drag = null;
      this.setSelected(null);
      this.owner?.dispose(); this.owner = null;
      this.guest?.dispose(); this.guest = null;
      this.pet?.dispose(); this.pet = null; this.petKey = '';
      this.eff = null;
      this.shown = false;
      return;
    }
    const room = scene.room;
    const resized = moved || room.size !== this.shell.size;
    this.shell.setSize(room.size);
    if (this.outdoor) this.garden!.setHouse(scene.owner.avatar.accent);
    this.shell.setStyles(styleOf(room.wall), styleOf(room.floor));
    if (resized) {
      const S = this.shell.S;
      this.backdrop.layout(S, ROOM_YAW, this.outdoor);
      if (this.outdoor && this.life?.group.userData.S !== S) {
        if (this.life) { this.group.remove(this.life.group); this.life.dispose(); }
        this.life = new Ambient([[0.3, 0.32], [0.72, 0.5], [0.42, 0.8]].map(([x, z]) => ({ x: x * S, y: 0.15, z: z * S })), 5, true);
        this.life.group.userData.S = S;
        this.group.add(this.life.group);
      }
      this.grid.scale.set(S, 1, S);
      this.grid.position.set(S / 2, 0.024, S / 2);
      this.gridU.uN.value = room.size;
      const w = this.house.windowRect();
      this.sun.position.set(w.x - 0.05, 0.027, 0.95);
      this.sun.scale.set(w.w * 1.05, 1, 1.25);
      this.camKey = '';
    }
    const items = roomItems();
    this.eff = room;
    const before = new Set(this.pieces.keys());
    const seen = new Set<string>();
    let adopt: string | null = null;
    for (const p of room.placed) {
      const info = pieceInfo(p.item);
      if (!info || seen.has(p.uid)) continue;
      seen.add(p.uid);
      const base = this.baseY(info, p);
      let piece = this.pieces.get(p.uid);
      if (piece && piece.item !== p.item) { piece.dispose(); this.pieces.delete(p.uid); piece = undefined; }
      if (!piece) {
        const pend = this.pending;
        if (pend && pend.piece.item === p.item && samePlace(pend.place, p) && !before.has(p.uid)) {
          piece = pend.piece; piece.uid = p.uid; this.pending = null; adopt = p.uid;
        } else {
          piece = new Piece(p.uid, p.item, info, p, base, !first);
          this.pieceGroup.add(piece.root);
          if (!first) piece.bounce(0.1);
        }
        this.pieces.set(p.uid, piece);
      } else if (this.drag?.uid === p.uid) {
        this.drag.home = { ...p };
      } else if (!samePlace(piece.place, p) || Math.abs(poseOf(info, p, base).y - piece.pose.y) > 0.001) {
        piece.moveTo(p, base, first);
      }
    }
    for (const [uid, piece] of this.pieces) {
      if (seen.has(uid)) continue;
      this.pieces.delete(uid);
      if (this.drag?.uid === uid) this.drag = null;
      piece.dying = true;
      this.dying.push(piece);
    }
    this.killPending();
    if (this.selected && (!seen.has(this.selected) || !scene.edit)) this.setSelected(null);
    if (adopt && scene.edit) this.setSelected(adopt);
    if (!scene.edit) this.drag = null;
    this.walkDirty = true;
    this.syncDwellers(scene, first);
    this.shown = true;
  }

  private killPending(): void {
    if (!this.pending) return;
    this.pending.piece.dying = true;
    this.dying.push(this.pending.piece);
    this.pending = null;
  }

  /** The room as shown: the data plus pending moves and a pending new piece. */
  private shownRoom(): RoomState {
    const room = this.scene!.room;
    if (!this.overrides.size && !this.pending) return room;
    const placed: PlacedFurniture[] = room.placed.map(p => { const o = this.overrides.get(p.uid); return o ? { ...o, uid: p.uid } : p; });
    if (this.pending) placed.push({ ...this.pending.place, uid: this.pending.piece.uid });
    return { ...room, placed };
  }

  private baseY(info: PieceInfo, p: Placement, room = this.eff): number {
    if (info.spec.kind !== 'surface' || !room) return 0;
    return surfaceHeight(room, roomItems(), p.x, p.z);
  }

  private refreshEff(): void {
    if (!this.scene) return;
    this.eff = this.shownRoom();
    // small things follow what is under them now
    for (const piece of this.pieces.values()) {
      if (piece.info.spec.kind !== 'surface' || this.drag?.piece === piece) continue;
      const base = this.baseY(piece.info, piece.place);
      if (Math.abs(base - piece.pose.y) > 0.001) piece.moveTo(piece.place, base);
    }
    this.walkDirty = true;
  }

  // ───────────────────────── characters ─────────────────────────

  private syncDwellers(scene: RoomScene, first: boolean): void {
    if (!this.owner) {
      this.owner = new Dweller(scene.owner.avatar, scene.owner.outfit, 'owner', 3);
      this.group.add(this.owner.critter.root);
      first = true;
    } else this.owner.setLook(scene.owner.avatar, scene.owner.outfit);
    if (scene.guest) {
      if (!this.guest) { this.guest = new Dweller(scene.guest.avatar, scene.guest.outfit, 'guest', 9); this.group.add(this.guest.critter.root); first = true; }
      else this.guest.setLook(scene.guest.avatar, scene.guest.outfit);
    } else if (this.guest) { this.guest.dispose(); this.guest = null; }
    // the pet that lives here (a new look or a new size makes it again)
    const look = scene.pet?.stage === 'pet' ? scene.pet : null;
    const key = look ? `${look.species}:${look.variant}:${petScale(look.grow).toFixed(3)}` : '';
    if (key !== this.petKey) {
      const old = this.pet;
      this.petKey = key;
      this.pet = look ? new Dweller(petLook(look.species, look.variant, look.grow), look.outfit, 'pet', 17, petScale(look.grow)) : null;
      if (this.pet) { this.group.add(this.pet.critter.root); if (old) this.pet.place(old.x, old.z, old.yaw); else if (!first) this.placePet(); }
      old?.dispose();
    } else if (look && this.pet) this.pet.setLook(petLook(look.species, look.variant, look.grow), look.outfit);
    if (first) this.placeDwellers();
  }

  /** The pet waits a step from its owner. */
  private placePet(): void {
    const o = this.owner, p = this.pet;
    if (!o || !p) return;
    this.updateWalk();
    const spot = this.nearestFree(o.x + 0.62, o.z - 0.28, o) ?? this.nearestFree(o.x, o.z);
    if (spot) p.place(spot[0], spot[1], o.yaw);
  }

  /** Put the critters where a room opens: the owner in the middle, a guest just inside the door. */
  private placeDwellers(): void {
    const scene = this.scene;
    if (!scene || !this.owner) return;
    this.updateWalk();
    const n = scene.room.size, door = roomFeatures(n, this.outdoor).door;
    const dz = ((door.from + door.to) / 2) * CELL;
    if (this.guest) {
      const gx = this.outdoor ? 0.78 : 0.42;
      this.guest.place(gx, dz, Math.PI / 2);
      this.guest.home = { x: gx, z: dz, yaw: Math.PI / 2 };
      const spot = this.nearestFree(gx + 1.13, dz - 0.15) ?? this.nearestFree(n * CELL * 0.5, n * CELL * 0.5);
      if (spot) this.owner.place(spot[0], spot[1], -Math.PI / 2);
      this.greet();
    } else if (this.outdoor) {
      // out of the door and into the garden
      const spot = this.nearestFree(0.85, dz), to = this.nearestFree(n * CELL * 0.46, n * CELL * 0.62);
      if (spot) this.owner.place(spot[0], spot[1], Math.PI / 2);
      if (to) this.owner.walkTo(this.ctx, Math.floor(to[0] / CELL), Math.floor(to[1] / CELL));
    } else {
      const spot = this.nearestFree(n * CELL * 0.55, n * CELL * 0.58);
      if (spot) this.owner.place(spot[0], spot[1], ROOM_YAW);
      this.tuck = true;
    }
    this.placePet();
  }

  private greet(): void {
    const o = this.owner, g = this.guest;
    if (!o || !g) return;
    o.greet(g.x, g.z, 0.5);
    g.greet(o.x, o.z, 0.9);
  }

  /** The room just came on screen (mode switched to 'room'). */
  enter(): void {
    this.camKey = '';
    if (this.guest) this.placeDwellers();
    else this.tuck = !this.outdoor;
  }
  /** At night the owner is already asleep in bed when the room opens. */
  private tuck = false;
  private decalList: Piece[] = [];

  private nearestFree(x: number, z: number, not?: { x: number; z: number }): [number, number] | null {
    const n = this.ctx.size, w = this.ctx.walk;
    let best: [number, number] | null = null, bd = Infinity;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      if (!w[j * n + i]) continue;
      const cx = (i + 0.5) * CELL, cz = (j + 0.5) * CELL, d = (cx - x) ** 2 + (cz - z) ** 2;
      if (not && Math.abs(cx - not.x) + Math.abs(cz - not.z) < 0.4) continue;
      if (d < bd) { bd = d; best = [cx, cz]; }
    }
    return best;
  }

  /** Walkable cells and seats for the critters (after any change). */
  private updateWalk(): void {
    if (!this.walkDirty || !this.eff) return;
    this.walkDirty = false;
    const room = this.eff, items = roomItems(), n = room.size;
    const walk = new Uint8Array(n * n);
    for (const c of freeCells(room, items)) walk[c.z * n + c.x] = 1;
    for (const p of room.placed) {
      const info = pieceInfo(p.item);
      if (info?.spec.kind === 'surface' && p.x >= 0 && p.z >= 0 && p.x < n && p.z < n && surfaceHeight(room, items, p.x, p.z) === 0) walk[p.z * n + p.x] = 0;
    }
    const list: SeatSpot[] = [];
    for (const s of seats(room, items)) {
      const info = pieceInfo(s.piece.item);
      if (!info) continue;
      const pose = poseOf(info, s.piece, 0);
      const fx = Math.round(Math.sin(pose.yaw)), fz = Math.round(Math.cos(pose.yaw));
      const f = footprint(info.spec, s.piece.rot);
      const bed = BEDS.has(info.shape);
      const sy = SEAT_Y[info.shape] ?? Math.min(0.42, (info.model?.h ?? 0.6) * 0.5);
      const fwd = bed ? (Math.abs(fx) ? f.w : f.d) * CELL * 0.5 - 0.32 : (Math.abs(fx) ? f.w : f.d) * CELL * 0.06;
      const sx = pose.x + fx * fwd, sz = pose.z + fz * fwd;
      const inside = new Set(s.cells.map(c => c.x + ',' + c.z));
      const cand: { x: number; z: number; d: number; front: boolean }[] = [];
      for (const c of s.cells) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = c.x + dx, z = c.z + dz;
        if (x < 0 || z < 0 || x >= n || z >= n || inside.has(x + ',' + z) || !walk[z * n + x]) continue;
        cand.push({ x, z, d: ((x + 0.5) * CELL - sx) ** 2 + ((z + 0.5) * CELL - sz) ** 2, front: dx === fx && dz === fz });
      }
      cand.sort((a, b) => Number(b.front) - Number(a.front) || a.d - b.d);
      if (!cand.length) continue;
      const ride = this.pieces.get(s.piece.uid)?.ride;
      list.push({ uid: s.piece.uid, x: ride ? pose.x : sx, y: sy, z: ride ? pose.z : sz, yaw: pose.yaw, bed, cx: pose.x, cz: pose.z, px: -Math.sin(pose.yaw), pz: -Math.cos(pose.yaw), from: cand, ride });
    }
    this.ctx.size = n; this.ctx.walk = walk; this.ctx.seats = list;
  }

  /** What the critters do next when they have nothing to do. */
  private plan = (d: Dweller): void => {
    const ctx = this.ctx, scene = this.scene;
    if (!scene) return;
    if (d.who === 'pet') { this.planPet(d); return; }
    if (d.who === 'guest') {
      const h = d.home;
      if (h && Math.hypot(d.x - h.x, d.z - h.z) > 0.2) { const c = this.cellAt(h.x, h.z); if (c) d.walkTo(ctx, c[0], c[1]); return; }
      if (this.owner) d.face(this.owner.x, this.owner.z);
      const r = Math.random();
      if (r < 0.25) d.critter.play('wave'); else if (r < 0.4) d.critter.play('think'); else if (r < 0.5) d.critter.play('dance');
      return;
    }
    if (ctx.edit) {
      const spot = this.watchSpot();
      if (spot && Math.hypot(d.x - (spot[0] + 0.5) * CELL, d.z - (spot[1] + 0.5) * CELL) > 0.1) d.walkTo(ctx, spot[0], spot[1]);
      d.face(ctx.look ? ctx.look.x : this.shell.S / 2, ctx.look ? ctx.look.z : this.shell.S / 2);
      return;
    }
    if (d.sitting) return;
    if (this.guest) {
      // on a visit, stay near the guest and chat
      const g = this.guest;
      if (Math.hypot(d.x - g.x, d.z - g.z) > 1.6) { const c = this.cellAt(g.x + 1.0, g.z); if (c && d.walkTo(ctx, c[0], c[1])) return; }
      d.face(g.x, g.z);
      if (Math.random() < 0.5) d.critter.play(Math.random() < 0.5 ? 'talk' : 'wave');
      return;
    }
    if (ctx.night) {
      const bed = ctx.seats.find(s => s.bed);
      if (bed && d.sitOn(ctx, bed)) return;
    }
    const r = Math.random();
    const chairs = ctx.seats.filter(s => !s.bed || Math.random() < 0.25);
    if (r < (this.outdoor ? 0.5 : 0.32) && chairs.length && d.sitOn(ctx, chairs[Math.floor(Math.random() * chairs.length)])) return;
    if (r < 0.85 && d.wander(ctx, 4)) return;
    d.face(this.shell.S * 1.2, this.shell.S * 1.2);
    d.critter.play((['think', 'dance', 'spin', 'wave'] as const)[Math.floor(Math.random() * 4)]);
  };

  /** The pet keeps near its owner, plays on its own, and at night curls up by the bed or by its little house. */
  private planPet(d: Dweller): void {
    const ctx = this.ctx, o = this.owner, c = d.critter;
    if (!o) return;
    if (ctx.night && !ctx.edit) {
      if (c.emoting === 'sleep') return;
      const home = [...this.pieces.values()].find(p => p.info.shape === 'ga_pethouse');
      const by = home ? { x: home.pose.x + Math.sin(home.pose.yaw) * 0.7, z: home.pose.z + Math.cos(home.pose.yaw) * 0.7 } : ctx.seats.find(s => s.bed) ?? o;
      const at = this.nearestFree(by.x + (home ? 0 : 0.5), by.z + (home ? 0 : 0.5), o);
      if (at && Math.hypot(at[0] - d.x, at[1] - d.z) > 0.3 && d.walkTo(ctx, Math.floor(at[0] / CELL), Math.floor(at[1] / CELL))) return;
      d.face(d.x + 1, d.z + 1);
      c.play('sleep', { hold: true });
      return;
    }
    if (c.emoting === 'sleep') c.stop();
    if (Math.hypot(o.x - d.x, o.z - d.z) > 1.7) {
      const at = this.nearestFree(o.x + (Math.random() - 0.5) * 1.6, o.z + (Math.random() - 0.5) * 1.6, o);
      if (at && d.walkTo(ctx, Math.floor(at[0] / CELL), Math.floor(at[1] / CELL))) return;
    }
    const r = Math.random();
    if (r < 0.42 && d.wander(ctx, 3)) return;
    d.face(o.x, o.z);
    if (r > 0.6) { c.play(r > 0.8 ? 'spin' : 'hop'); c.boing(0.08); }
  }

  private cellAt(x: number, z: number): [number, number] | null {
    const p = this.nearestFree(x, z);
    return p ? [Math.floor(p[0] / CELL), Math.floor(p[1] / CELL)] : null;
  }

  /** While decorating, the owner watches from a free spot near a side corner, away from the selection. */
  private watchSpot(): [number, number] | null {
    const n = this.ctx.size, w = this.ctx.walk;
    const sel = this.selected ? this.pieces.get(this.selected) : null;
    let best: [number, number] | null = null, bs = -Infinity;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      if (!w[j * n + i]) continue;
      const toCorner = Math.min(Math.hypot(i - (n - 1), j), Math.hypot(i, j - (n - 3.5)));
      let s = -toCorner;
      if (sel) s += Math.min(3, Math.hypot((i + 0.5) * CELL - sel.pose.x, (j + 0.5) * CELL - sel.pose.z)) * 0.8;
      if (s > bs) { bs = s; best = [i, j]; }
    }
    return best;
  }

  tapCritter(d: Dweller): void {
    const kind = d.react();
    if (kind === 'hearts' || Math.random() < 0.5) this.burst('hearts', ROOM_ORIGIN.x + d.x, ROOM_ORIGIN.y + d.y, ROOM_ORIGIN.z + d.z, ROOM_ORIGIN.y + d.y);
    else this.burst('sparkle', ROOM_ORIGIN.x + d.x, ROOM_ORIGIN.y + d.y, ROOM_ORIGIN.z + d.z, ROOM_ORIGIN.y);
    this.emit('roomTap', { who: d.who });
  }

  /** The owner's critter cheers (celebrate in room mode). */
  cheer(kind: 'hearts' | 'cheer'): { x: number; y: number; z: number } | null {
    const o = this.owner;
    if (!o) return null;
    if (!o.sitting) o.critter.play(kind === 'hearts' ? 'wave' : 'cheer');
    o.critter.happy = 1;
    return { x: ROOM_ORIGIN.x + o.x, y: ROOM_ORIGIN.y + o.y, z: ROOM_ORIGIN.z + o.z };
  }

  // ───────────────────────── selection and editing ─────────────────────────

  private setSelected(uid: string | null): void {
    if (uid === this.selected) return;
    const prev = this.selected ? this.pieces.get(this.selected) : null;
    prev?.setOutline(false);
    this.selected = uid;
    const p = uid ? this.pieces.get(uid) : null;
    if (p) p.setOutline(true);
    this.emit('roomSelect', p ? { uid: p.uid, item: p.item } : null);
  }

  select(uid: string | null): void {
    if (!this.scene?.edit) { if (this.selected) this.setSelected(null); return; }
    this.setSelected(uid && this.pieces.has(uid) ? uid : null);
  }

  add(item: ItemId): boolean {
    const scene = this.scene;
    if (!scene || !scene.edit || this.pending) return false;
    const info = pieceInfo(item);
    if (!info) return false;
    const room = this.shownRoom();
    const near = this.viewCentreCell();
    const spot = firstFreeSpot(room, roomItems(), item, near ?? undefined);
    if (!spot) return false;
    const piece = new Piece('pending:' + item, item, info, spot, this.baseY(info, spot, room), true);
    this.pieceGroup.add(piece.root);
    piece.bounce(0.12);
    this.pending = { piece, place: spot };
    this.refreshEff();
    this.emit('roomPlace', { uid: null, item, x: spot.x, z: spot.z, rot: spot.rot, ...(spot.wall !== undefined ? { wall: spot.wall } : {}) });
    return true;
  }

  rotate(): boolean {
    const scene = this.scene, uid = this.selected;
    const piece = uid ? this.pieces.get(uid) : null;
    if (!scene?.edit || !piece || this.drag) return false;
    const spec = piece.info.spec, items = roomItems(), room = this.shownRoom();
    if (spec.kind !== 'wallhang') {
      const at = piece.place;
      const nudges: [number, number][] = [[0, 0], [-1, 0], [0, -1], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]];
      for (let k = 1; k < 4; k++) {
        const rot = ((at.rot + k) % 4) as 0 | 1 | 2 | 3;
        for (const [dx, dz] of nudges) {
          const p: Placement = { item: piece.item, x: at.x + dx, z: at.z + dz, rot };
          if (!canPlace(room, items, p, uid!).ok) continue;
          this.overrides.set(uid!, p);
          this.refreshEff();
          piece.moveTo(p, this.baseY(piece.info, p));
          this.emit('roomPlace', { uid, item: piece.item, x: p.x, z: p.z, rot: p.rot });
          return true;
        }
      }
    }
    piece.shake = 1;
    return false;
  }

  /** The floor cell under the middle of the free screen area. */
  private viewCentreCell(): { x: number; z: number } | null {
    const cam = this.camera;
    if (!cam || !this.scene) return null;
    const { w, h, ins } = this.view;
    const cx = ins.left + (w - ins.left - ins.right) / 2, cy = ins.top + (h - ins.top - ins.bottom) / 2;
    this.raycaster.setFromCamera(new THREE.Vector2((cx / w) * 2 - 1, -((cy / h) * 2 - 1)), cam);
    _ray.copy(this.raycaster.ray);
    _ray.origin.sub(ROOM_ORIGIN);
    if (_ray.direction.y >= -1e-4) return null;
    const t = -_ray.origin.y / _ray.direction.y;
    _ray.at(t, _hit);
    const n = this.scene.room.size;
    return { x: clamp(Math.floor(_hit.x / CELL), 0, n - 1), z: clamp(Math.floor(_hit.z / CELL), 0, n - 1) };
  }

  // ───────────────────────── pointer ─────────────────────────

  /**
   * Nearest piece or critter under a room-local ray. While decorating (`piecesFirst`) a piece under the finger
   * always wins: the critter watches from a corner, often right in front of the piece a child reaches for.
   */
  private pick(ray: THREE.Ray, piecesFirst = false): { piece?: Piece; who?: Dweller; d: number } | null {
    let best: { piece?: Piece; who?: Dweller; d: number } | null = null;
    let critter: { who: Dweller; d: number } | null = null;
    for (const d of [this.owner, this.guest, this.pet]) {
      if (!d) continue;
      const small = d.who === 'pet';
      _sph.center.set(d.x, d.y + (small ? 0.27 : d.sitting ? 0.35 : 0.5), d.z); _sph.radius = small ? 0.32 : 0.4;
      if (ray.intersectSphere(_sph, _hit)) { const dist = _hit.distanceTo(ray.origin); if (!critter || dist < critter.d) critter = { who: d, d: dist }; }
    }
    const pieces = [...this.pieces.values()];
    if (this.pending) pieces.push(this.pending.piece);
    for (const p of pieces) {
      p.root.updateMatrix();
      _inv.copy(p.root.matrix).invert();
      const local = _ray.copy(ray).applyMatrix4(_inv);
      _box.copy(p.bounds);
      // forgiving targets for small fingers
      const grow = (lo: number, hi: number, min: number): [number, number] => { const m = (lo + hi) / 2, h = Math.max((hi - lo) / 2, min / 2); return [m - h, m + h]; };
      [_box.min.x, _box.max.x] = grow(_box.min.x, _box.max.x, 0.34);
      [_box.min.z, _box.max.z] = grow(_box.min.z, _box.max.z, p.wall ? 0.06 : 0.34);
      [_box.min.y, _box.max.y] = grow(_box.min.y, _box.max.y, p.wall ? 0.34 : 0.06);
      if (!local.intersectBox(_box, _hit)) continue;
      _hit.applyMatrix4(p.root.matrix);
      const dist = _hit.distanceTo(ray.origin);
      // a rug under something loses to the thing on it
      const adj = p.info.spec.kind === 'rug' ? dist + 0.3 : dist;
      if (!best || adj < best.d) best = { piece: p, d: adj };
    }
    if (critter && (!best || (!piecesFirst && critter.d < best.d))) return critter;
    return best;
  }

  private localRay(world: THREE.Ray): THREE.Ray {
    const r = new THREE.Ray().copy(world);
    r.origin.sub(ROOM_ORIGIN);
    return r;
  }

  /** How far along a room-local ray the door (or, outside, the house) is; null = not there. */
  private doorHit(ray: THREE.Ray): number | null {
    let best: number | null = null;
    for (const b of this.shell.doorBoxes()) if (ray.intersectBox(b, _hit)) { const d = _hit.distanceTo(ray.origin); if (best === null || d < best) best = d; }
    return best;
  }

  /** A finger lands. Says what it got: a critter, a piece it now drags (edit mode), a piece to tap, or nothing. */
  pointerDown(world: THREE.Ray, px: number, py: number): 'critter' | 'drag' | 'piece' | 'none' {
    const scene = this.scene;
    if (!scene) return 'none';
    const ray = this.localRay(world);
    const hit = this.pick(ray, scene.edit);
    const door = scene.edit ? null : this.doorHit(ray);
    if (door !== null && (!hit || door < hit.d)) { this.down = { kind: 'door', x0: px, y0: py, moved: false }; return 'none'; }
    if (hit?.who) { this.down = { kind: 'critter', who: hit.who, x0: px, y0: py, moved: false }; return 'critter'; }
    if (hit?.piece && scene.edit && hit.piece !== this.pending?.piece) {
      const p = hit.piece;
      const before = this.selected, already = before === p.uid;
      this.setSelected(p.uid);
      if (already) p.wiggle = 0.6;
      const d: Drag = { uid: p.uid, piece: p, home: { ...p.place }, cand: { ...p.place }, ok: true, x0: px, y0: py, moved: false, ox: 0, oz: 0, ou: 0, gy: p.pose.y, before };
      if (p.wall) {
        const u = this.wallHit(ray);
        if (u) d.ou = (p.place.wall === 1 ? p.pose.z : p.pose.x) - u.u;
      } else if (ray.direction.y < -1e-4) {
        ray.at((d.gy - ray.origin.y) / ray.direction.y, _hit);
        d.ox = p.pose.x - _hit.x; d.oz = p.pose.z - _hit.z;
      }
      this.drag = d;
      this.down = { kind: 'piece', x0: px, y0: py, moved: false };
      return 'drag';
    }
    this.down = { kind: hit?.piece ? 'piece' : 'none', piece: hit?.piece, x0: px, y0: py, moved: false };
    return hit?.piece ? 'piece' : 'none';
  }

  pointerMove(world: THREE.Ray, px: number, py: number): void {
    const dn = this.down;
    if (!dn) return;
    if (!dn.moved && Math.hypot(px - dn.x0, py - dn.y0) > 9) dn.moved = true;
    const d = this.drag;
    if (!d || !dn.moved || !this.scene?.edit) return;
    if (!d.moved) { d.moved = true; d.piece.liftT = 1; }
    const ray = this.localRay(world);
    const cand = this.dragPlace(d, ray);
    if (!cand) return;
    if (!samePlace(cand, d.cand) || !d.moved) {
      d.cand = cand;
      d.ok = canPlace(this.eff!, roomItems(), cand, d.uid).ok;
      d.piece.moveTo(cand, this.baseY(d.piece.info, cand));
    }
  }

  pointerUp(world: THREE.Ray | null, cancelled: boolean): void {
    const dn = this.down, d = this.drag, scene = this.scene;
    this.down = null; this.drag = null;
    if (!dn || !scene) return;
    // a finger that only landed on its way to a two-finger zoom: nothing was chosen
    if (cancelled && d && !d.moved && d.before !== d.uid) { this.setSelected(d.before && this.pieces.has(d.before) ? d.before : null); return; }
    if (d && d.moved) {
      d.piece.liftT = 0;
      if (!cancelled && d.ok && !samePlace(d.cand, d.home)) {
        this.overrides.set(d.uid, d.cand);
        this.refreshEff();
        d.piece.bounce(0.16);
        const c = d.cand;
        this.emit('roomPlace', { uid: d.uid, item: d.piece.item, x: c.x, z: c.z, rot: c.rot, ...(c.wall !== undefined ? { wall: c.wall } : {}) });
      } else {
        d.piece.moveTo(d.home, this.baseY(d.piece.info, d.home));
        if (!samePlace(d.cand, d.home)) d.piece.shake = 0.7;
      }
      return;
    }
    if (dn.moved || cancelled) return;
    if (dn.kind === 'door') { this.emit('roomDoor', { to: this.outdoor ? 'house' : 'garden' }); return; }
    if (dn.kind === 'critter' && dn.who) { this.tapCritter(dn.who); return; }
    const piece = dn.piece;
    if (dn.kind === 'piece' && piece && !scene.edit) {
      piece.wiggle = 1;
      this.emit('label', { es: piece.info.es, en: piece.info.en });
      // something to sit or play on: my character goes (on a visit, the one who came)
      const seat = this.ctx.seats.find(s => s.uid === piece.uid), me = this.guest ?? this.owner;
      const other = this.guest ? this.owner : null;
      if (seat && me && other?.seatUid !== seat.uid) me.goSit(this.ctx, seat);
      return;
    }
    if (dn.kind === 'none' && scene.edit) { this.setSelected(null); return; }
    if (dn.kind === 'none' && world) this.walkMe(world);
  }

  /** A tap on the floor or the grass: my character walks there, as on the island. */
  private walkMe(world: THREE.Ray): void {
    const ray = this.localRay(world), me = this.guest ?? this.owner, S = this.shell.S;
    if (!me || ray.direction.y > -1e-4) return;
    ray.at(-ray.origin.y / ray.direction.y, _hit);
    const x = _hit.x, z = _hit.z;
    if (x < -0.1 || z < -0.1 || x > S + 0.1 || z > S + 0.1 || !me.goTo(this.ctx, x, z)) return;
    if (me === this.guest) me.home = { x, z, yaw: me.home?.yaw ?? 0 };
    this.rings.tapAt(x, 0, z);
  }

  /** Which wall a room-local ray points at, and how far along it. */
  private wallHit(ray: THREE.Ray): { wall: 0 | 1; u: number } | null {
    const o = ray.origin, dir = ray.direction, S = this.shell.S;
    if (dir.y < -1e-4) {
      const t = -o.y / dir.y, x = o.x + dir.x * t, z = o.z + dir.z * t;
      if (x >= 0 && z >= 0 && x <= S && z <= S) return z < x ? { wall: 0, u: x } : { wall: 1, u: z };
    }
    if (Math.abs(dir.z) > 1e-4) {
      const t = -o.z / dir.z, x = o.x + dir.x * t;
      if (t > 0 && x >= 0) return { wall: 0, u: x };
    }
    if (Math.abs(dir.x) > 1e-4) {
      const t = -o.x / dir.x, z = o.z + dir.z * t;
      if (t > 0) return { wall: 1, u: z };
    }
    return null;
  }

  private dragPlace(d: Drag, ray: THREE.Ray): Placement | null {
    const spec = d.piece.info.spec, n = this.scene!.room.size;
    if (spec.kind === 'wallhang') {
      const h = this.wallHit(ray);
      if (!h) return null;
      const u = h.u + clamp(d.ou, -0.5, 0.5);
      return { item: d.piece.item, x: clamp(Math.round(u / CELL - spec.w / 2), 0, n - spec.w), z: 0, rot: 0, wall: h.wall };
    }
    if (ray.direction.y > -1e-4) return null;
    ray.at((d.gy - ray.origin.y) / ray.direction.y, _hit);
    const f = footprint(spec, d.cand.rot);
    const cx = _hit.x + d.ox, cz = _hit.z + d.oz;
    return { item: d.piece.item, x: clamp(Math.round(cx / CELL - f.w / 2), 0, n - f.w), z: clamp(Math.round(cz / CELL - f.d / 2), 0, n - f.d), rot: d.cand.rot };
  }

  // ───────────────────────── camera ─────────────────────────

  /** Camera that keeps the whole room (slab, walls) inside the free screen area with a margin. */
  cameraFor(fov: number, aspect: number, w: number, h: number, ins: ViewInsets): RoomCam {
    this.view.w = w; this.view.h = h; this.view.ins = ins;
    const edit = !!this.scene?.edit;
    const key = [fov, aspect.toFixed(3), w, h, ins.top, ins.right, ins.bottom, ins.left, edit, this.outdoor, this.shell.S].join(',');
    if (key === this.camKey) return this.cam;
    this.camKey = key;
    const S = this.shell.S || 4;
    const pitch = edit ? 0.72 : 0.6, yaw = ROOM_YAW;
    const freeW = Math.max(120, w - ins.left - ins.right), freeH = Math.max(120, h - ins.top - ins.bottom);
    const tanH = Math.tan((fov * Math.PI) / 360);
    const m = 0.92;
    const tanX = tanH * aspect * (freeW / w) * m, tanY = tanH * (freeH / h) * m;
    const b = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const r = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const u = new THREE.Vector3().crossVectors(b, r);
    const x0 = -WALL_T, x1 = S + 0.13, top = WALL_H + 0.1, bot = -SLAB_H - 0.02;
    const pts: [number, number, number][] = this.outdoor && this.garden ? this.garden.frame(edit) : [
      [x0, bot, x1], [x1, bot, x0], [x1, bot, x1], [x1, 0, x1], [x0, top, x0], [x1 - 0.1, top, x0], [x0, top, x1 - 0.1],
    ];
    const C = new THREE.Vector3(S / 2, 0.8, S / 2);
    const rel = pts.map(p => { _v.set(p[0], p[1], p[2]).sub(C); return [_v.dot(r), _v.dot(u), _v.dot(b)]; });
    let ox = 0, oy = 0, dist = 10;
    for (let it = 0; it < 6; it++) {
      dist = 0;
      for (const [x, y, z] of rel) dist = Math.max(dist, Math.abs(x - ox) / tanX + z, Math.abs(y - oy) / tanY + z);
      let xl = Infinity, xh = -Infinity, yl = Infinity, yh = -Infinity;
      for (const [x, y, z] of rel) {
        const k = 1 / (dist - z);
        xl = Math.min(xl, (x - ox) * k); xh = Math.max(xh, (x - ox) * k);
        yl = Math.min(yl, (y - oy) * k); yh = Math.max(yh, (y - oy) * k);
      }
      ox += ((xl + xh) / 2) * dist; oy += ((yl + yh) / 2) * dist;
    }
    const tgt = C.clone().addScaledVector(r, ox).addScaledVector(u, oy).add(ROOM_ORIGIN);
    let halfW = 0, halfH = 0;
    for (const [x, y, z] of rel) {
      const k = dist / (dist - z);
      halfW = Math.max(halfW, Math.abs(x - ox) * k); halfH = Math.max(halfH, Math.abs(y - oy) * k);
    }
    this.cam = { tx: tgt.x, ty: tgt.y, tz: tgt.z, dist, pitch, yaw, range: S * 0.85 + (this.outdoor ? 2.8 : 1.6), halfW, halfH };
    return this.cam;
  }

  // ───────────────────────── light ─────────────────────────

  /** After the stage set the hour: colours of the backdrop and window, the key light from the open side. */
  light(hour: number, stage: { sunDir: THREE.Vector3; sun: THREE.DirectionalLight; hemi: THREE.HemisphereLight; sky: { uniforms: { uTop: { value: THREE.Color }; uHorizon: { value: THREE.Color }; uStars: { value: number } } } }): void {
    this.hour = hour;
    const night = (this.night = FX.uGlow.value);
    const sky = stage.sky.uniforms;
    this.backdrop.setColors(sky.uTop.value, sky.uHorizon.value, night, sky.uStars.value);
    this.house.setSky(sky.uTop.value, sky.uHorizon.value, night);
    this.ctx.night = hour >= 21 || hour < 6.5;
    if (this.outdoor) {
      // out in the open: the sun or the moon of the hour, from the open side so that shadows fall away from the camera
      stage.sunDir.set(0.86, 1.0, 0.6).normalize();
      stage.sun.intensity *= 1.12;
      stage.hemi.intensity = Math.max(stage.hemi.intensity, 1.62);
      return;
    }
    // a warm key light from the open front-right, high enough that shadows tuck under the pieces
    stage.sunDir.set(0.5, 1.15, 0.72).normalize();
    stage.sun.intensity = 1.05 + (stage.sun.intensity - 1.05) * 0.6;
    // indoors at night: a little dim and blue, never dark
    stage.hemi.intensity = Math.max(stage.hemi.intensity, 1.7);
    if (night > 0.01) stage.hemi.color.lerp(new THREE.Color('#B5B4F0'), 0.45 * night);
  }

  // ───────────────────────── frame ─────────────────────────

  update(dt: number, t: number, aspect: number): void {
    this.time = t;
    const scene = this.scene;
    this.backdrop.update(t, aspect);
    this.glows.camYaw = ROOM_YAW; this.glows.camPitch = this.cam.pitch;
    for (const p of this.pieces.values()) p.update(dt, t);
    if (this.pending) this.pending.piece.update(dt, t);
    for (let i = this.dying.length - 1; i >= 0; i--) if (!this.dying[i].update(dt, t)) { this.dying[i].dispose(); this.dying.splice(i, 1); }
    // dying and pending pieces are drawn but not part of the room
    for (const p of this.dying) if (!p.root.parent) this.pieceGroup.add(p.root);
    const edit = !!scene?.edit;
    this.gridU.uA.value += ((edit ? 1 : 0) - this.gridU.uA.value) * Math.min(1, dt * 6);
    this.grid.visible = this.gridU.uA.value > 0.01;
    // selection colour: white while resting, mint / coral while dragging
    const d = this.drag;
    (outlineMat.uniforms.uC.value as THREE.Color).copy(d?.moved ? (d.ok ? C_OK : C_BAD) : C_SEL);
    outlineMat.uniforms.uW.value = 0.026 + Math.sin(t * 4.5) * 0.008;
    this.updateDecals();
    if (scene && this.owner) {
      this.updateWalk();
      const ctx = this.ctx;
      ctx.edit = edit;
      const sel = this.selected ? this.pieces.get(this.selected) : null;
      ctx.look = sel ? this.look.set(sel.pose.x, sel.pose.y + 0.3, sel.pose.z) : null;
      ctx.other = this.guest;
      if (this.tuck) {
        this.tuck = false;
        const bed = ctx.night && !edit && !this.guest ? ctx.seats.find(s => s.bed) : undefined;
        if (bed && !this.owner.sitting) this.owner.tuckIn(bed);
      }
      this.owner.update(dt, t, ctx, this.plan);
      if (this.guest || this.pet) {
        ctx.other = this.owner;
        ctx.look = this.look.set(this.owner.x, this.owner.y + 0.6, this.owner.z);
        this.pet?.update(dt, t, ctx, this.plan);
        ctx.edit = false;
        this.guest?.update(dt, t, ctx, this.plan);
      }
    }
    this.rings.update(dt, t);
    if (this.life) { this.life.group.visible = this.outdoor && !!scene; if (this.life.group.visible) this.life.update(t); }
  }

  private updateDecals(): void {
    const sh = this.shadows, gl = this.glows, ti = this.tiles;
    const tx = this.tilesX;
    sh.begin(); gl.begin(); ti.begin(); tx.begin();
    const night = this.night;
    // reused list (no per-frame allocation)
    const all = this.decalList;
    all.length = 0;
    for (const p of this.pieces.values()) all.push(p);
    if (this.pending) all.push(this.pending.piece);
    for (const p of all) {
      const spec = p.info.spec, pos = p.root.position, s = p.inner.scale.y;
      if (s < 0.05) continue;
      const b = p.bounds;
      if (spec.kind === 'wallhang') {
        const wx = (b.max.x - b.min.x) * 1.02, wy = (b.max.y - b.min.y) * 0.95;
        if (p.pose.yaw > 0.1) sh.push(0.004, pos.y - 0.05, pos.z, wx, wy, Lay.Wall1, C_SHADOW);
        else sh.push(pos.x, pos.y - 0.05, 0.004, wx, wy, Lay.Wall0, C_SHADOW);
      } else if (spec.kind !== 'rug') {
        const f = footprint(spec, 0);
        const surf = spec.kind === 'surface';
        const w = surf ? Math.min(0.42, (b.max.x - b.min.x) * 1.15) : f.w * CELL * 0.98, dd = surf ? Math.min(0.42, (b.max.z - b.min.z) * 1.15) : f.d * CELL * 0.98;
        const k = 1 - p.lift * 0.35;
        sh.push(pos.x, p.pose.y + (p.pose.y > 0.01 ? 0.004 : 0.026), pos.z, w * k * s, dd * k * s, Lay.Floor, C_SHADOW, p.root.rotation.y);
      }
      if (spec.glow && night > 0.02) {
        const h = p.info.model?.h ?? 0.5;
        if (spec.kind === 'wallhang') {
          const big = spec.w * CELL * 1.6;
          if (p.pose.yaw > 0.1) { gl.push(0.01, pos.y, pos.z, big, 1.3, Lay.Wall1, C_GLOW); gl.push(0.6, 0.03, pos.z, big, 1.2, Lay.Floor, C_GLOW); }
          else { gl.push(pos.x, pos.y, 0.01, big, 1.3, Lay.Wall0, C_GLOW); gl.push(pos.x, 0.03, 0.6, big, 1.2, Lay.Floor, C_GLOW); }
        } else {
          const look = glowLook(p.info);
          const pool = look?.pool ?? C_GLOW, k = look?.size ?? 1;
          const r = (spec.kind === 'surface' ? 1.9 : 2.5) * k;
          gl.push(pos.x, 0.03, pos.z, r, r, Lay.Floor, pool);
          gl.push(pos.x, pos.y + h * 0.75, pos.z, 0.95 * k, 0.95 * k, Lay.Camera, look?.halo ?? C_GLOW2);
          // a wash of the same light on the nearest wall
          if (this.outdoor) continue;
          if (pos.z < 1.4) gl.push(pos.x, Math.min(1.6, pos.y + h), 0.01, r * 0.9, r * 0.75, Lay.Wall0, pool);
          if (pos.x < 1.4) gl.push(0.01, Math.min(1.6, pos.y + h), pos.z, r * 0.9, r * 0.75, Lay.Wall1, pool);
        }
      }
    }
    if (this.outdoor && night > 0.02) for (const [x, z, r] of this.garden!.glows()) gl.push(x, 0.028, z, r, r, Lay.Floor, C_GLOW);
    gl.mat.opacity = Math.min(1, night * 1.05) * 0.85;
    // footprint tiles of the selected / dragged piece
    const sel = this.selected ? this.pieces.get(this.selected) : null;
    if (sel && this.scene?.edit) {
      const d = this.drag?.piece === sel && this.drag.moved ? this.drag : null;
      const c = d ? (d.ok ? C_OK : C_BAD) : C_OK;
      const at = d ? d.cand : sel.place, spec = sel.info.spec;
      if (spec.kind === 'wallhang') {
        const hh = (sel.bounds.max.y - sel.bounds.min.y) + 0.26, y = sel.pose.y;
        for (let i = 0; i < spec.w; i++) {
          const u = (at.x + i + 0.5) * CELL;
          if (at.wall === 1) { ti.push(0.012, y, u, CELL * 0.96, hh, Lay.Wall1, c); tx.push(0.012, y, u, CELL * 0.96, hh, Lay.Wall1, c); }
          else { ti.push(u, y, 0.012, CELL * 0.96, hh, Lay.Wall0, c); tx.push(u, y, 0.012, CELL * 0.96, hh, Lay.Wall0, c); }
        }
      } else {
        const y = this.baseY(sel.info, at) + 0.03;
        for (const cell of cellsOf(spec, at)) {
          ti.push((cell.x + 0.5) * CELL, y, (cell.z + 0.5) * CELL, CELL * 0.94, CELL * 0.94, Lay.Floor, c);
          tx.push((cell.x + 0.5) * CELL, y, (cell.z + 0.5) * CELL, CELL * 0.94, CELL * 0.94, Lay.Floor, c);
        }
      }
    }
    sh.end(); gl.end(); ti.end(); tx.end();
    // sun patch: warm by day, a faint moonlit one at night
    const sm = this.sun.material as THREE.MeshBasicMaterial;
    sm.color.copy(C_DAYSUN).lerp(C_MOON, night);
    sm.opacity = 0.42 * (1 - night) + 0.2 * night;
  }

  /** Dev / test: what is where (pieces in room-local units, critters, selection). */
  debugInfo(): { outdoor: boolean; door: { x: number; y: number; z: number }; pet: { x: number; z: number } | null; pieces: { uid: string; item: string; x: number; y: number; z: number }[]; owner: { x: number; z: number; sitting: boolean } | null; selected: string | null; camera: RoomCam } {
    const door = this.shell.doorBoxes()[0].getCenter(new THREE.Vector3());
    return {
      outdoor: this.outdoor, door: { x: door.x, y: door.y, z: door.z }, pet: this.pet ? { x: this.pet.x, z: this.pet.z } : null,
      pieces: [...this.pieces.values()].map(p => ({ uid: p.uid, item: p.item, x: p.pose.x, y: p.pose.y, z: p.pose.z })),
      owner: this.owner ? { x: this.owner.x, z: this.owner.z, sitting: this.owner.sitting } : null,
      selected: this.selected, camera: this.cam,
    };
  }

  /** Screen position (CSS px) of a room-local point, for tests that drive real touches. */
  screenOf(x: number, y: number, z: number): { x: number; y: number } | null {
    const cam = this.camera;
    if (!cam) return null;
    _v.set(x, y, z).add(ROOM_ORIGIN).project(cam);
    return { x: (_v.x * 0.5 + 0.5) * this.view.w, y: (-_v.y * 0.5 + 0.5) * this.view.h };
  }

  dispose(): void {
    this.setScene(null);
    for (const p of this.dying) p.dispose();
    this.dying = [];
    this.house.dispose(); this.garden?.dispose(); this.life?.dispose(); this.backdrop.dispose();
    this.shadows.dispose(); this.glows.dispose(); this.tiles.dispose(); this.tilesX.dispose();
    this.sun.geometry.dispose(); (this.sun.material as THREE.Material).dispose();
    this.grid.geometry.dispose(); (this.grid.material as THREE.Material).dispose();
    this.group.parent?.remove(this.group);
  }
}
