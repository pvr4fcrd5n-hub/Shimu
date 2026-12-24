/**
 * Builds a playable island from an `IslandDef`: terrain, props merged into two static meshes,
 * animated props, colliders + nav grid, interactive spots, daily finds and tappable labels.
 */
import * as THREE from 'three';
import type { DeckDef, FindSpawn, IslandDef, PropPlacement, ScatterDef, SpotDef } from '../../data/islandDef';
import type { ItemId } from '../../core/types';
import { itemColors, itemModel } from '../../data';
import { spawnItem } from '../../core/world';
import { Geo, rng } from '../kit/geo';
import { MAT, flatMaterial } from '../kit/material';
import { TAU, clamp01, hash01 } from '../kit/math';
import { buildModel, modelObject, type Model } from '../models';
import { TOWEL } from '../models/props/beach';
import type { BloomAt } from './blooms';
import { Nav, type Collider } from './nav';
import type { ShadeDisc } from './shade';
import { buildTerrain, type Terrain } from './terrain';

/** Something tall enough to get between the camera and a conversation: a circle from `bottom` to `top`. */
/** `of` = which prop it is a piece of (a tree is several rings, a string of flags a row of pieces). */
interface ViewBlocker { x: number; z: number; r: number; top: number; bottom: number; of: number }
/** Nearer to the camera than this (metres), a thing inside the picture is in the way of the picture itself. */
const LENS_NEAR = 2.4;

export interface PropInst {
  def: PropPlacement;
  x: number; y: number; z: number;
  radius: number; height: number;
  /** Own object for props that have an id (they can wobble / be highlighted); null when merged. */
  obj: THREE.Object3D | null;
  wobble: number;
  /** Hidden through setWorldState (`hidden: true`): not drawn, no collider, no view blocker, no label. */
  hidden: boolean;
  /** What this prop added to the colliders, view blockers and tap labels (taken out while hidden). */
  own: { colliders: Collider[]; blockers: ViewBlocker[]; labels: LabelBox[] };
}

export interface SpotInst { def: SpotDef; x: number; y: number; z: number; r: number; prop: PropInst | null; /** False for seasonal spots out of season. */ active: boolean }

export interface FindInst {
  def: FindSpawn;
  item: ItemId | null;
  obj: THREE.Object3D | null;
  x: number; y: number; z: number;
  /** Hover height above the ground. */
  lift: number;
  taken: boolean;
  /** > 0 while the pick-up pop plays. */
  pop: number;
}

/** What the save says about a thing on the island: its model's own parameters, and whether it is there at all. */
export type PropParams = Record<string, string | number | boolean>;

/** A find in the shallows (a water lily) floats on the water. */
const FLOAT_Y = 0.02;

/** Size of the ground tiles static props are merged into. */
const TILE = 12;

export interface LabelBox { box: THREE.Box3; label: { es: string; en: string } }

function strHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) / 4294967296;
}

export function modelBounds(m: Model): THREE.Box3 {
  const b = new THREE.Box3();
  if (m.hard?.vertexCount) b.union(m.hard.bounds());
  if (m.soft?.vertexCount) b.union(m.soft.bounds());
  for (const r of m.viewRings ?? []) b.union(new THREE.Box3(new THREE.Vector3(-r.r, r.bottom, -r.r), new THREE.Vector3(r.r, r.top, r.r)));
  if (b.isEmpty()) b.set(new THREE.Vector3(-0.3, 0, -0.3), new THREE.Vector3(0.3, 0.6, 0.3));
  return b;
}

/**
 * How wide a model is at each height, as a few stacked rings around its upright axis (model units):
 * a tree is a thin trunk under a wide crown, a lamp a thin pole under its head. A camera can then
 * look past the trunk or the pole instead of treating the whole thing as one fat column.
 */
function modelRings(m: Model, bounds: THREE.Box3): { bottom: number; top: number; r: number }[] {
  if (m.viewRings && !m.hard?.vertexCount && !m.soft?.vertexCount) return m.viewRings;
  const y0 = Math.max(0, bounds.min.y), y1 = bounds.max.y, n = 6, h = (y1 - y0) / n;
  if (!(h > 0)) return [];
  const wide = new Array<number>(n).fill(0);
  for (const g of [m.hard, m.soft]) {
    if (!g?.vertexCount) continue;
    const P = g.pos, I = g.idx;
    for (let i = 0; i + 2 < I.length; i += 3) {
      let lo = Infinity, hi = -Infinity, rad = 0;
      for (let k = 0; k < 3; k++) {
        const o = I[i + k]! * 3, y = P[o + 1]!;
        if (y < lo) lo = y;
        if (y > hi) hi = y;
        rad = Math.max(rad, P[o]! * P[o]! + P[o + 2]! * P[o + 2]!);
      }
      if (hi < y0) continue;
      const a = Math.min(n - 1, Math.max(0, Math.floor((lo - y0) / h))), b = Math.min(n - 1, Math.max(0, Math.floor((hi - y0) / h - 1e-6)));
      for (let j = a; j <= b; j++) if (rad > wide[j]!) wide[j] = rad;
    }
  }
  for (let j = 0; j < n; j++) wide[j] = Math.sqrt(wide[j]!);
  // neighbours of about the same width become one ring
  const rings: { bottom: number; top: number; r: number }[] = [];
  for (let j = 0; j < n; j++) {
    const r = wide[j]!;
    if (r <= 0) continue;
    const last = rings[rings.length - 1];
    const bottom = y0 + j * h, top = y0 + (j + 1) * h;
    if (last && Math.abs(last.top - bottom) < 1e-6 && Math.max(last.r, r) <= Math.min(last.r, r) * 1.35) { last.top = top; last.r = Math.max(last.r, r); }
    else rings.push({ bottom, top, r });
  }
  return rings;
}

/**
 * A long thin model cut into `n` pieces along its length: how low and how high each piece reaches
 * (model units; null where it has nothing). A string of paper flags sags between its poles, so its
 * middle hangs lower than its ends and nothing of it stands where the flags are not.
 */
function modelSpans(m: Model, bounds: THREE.Box3, alongX: boolean, n: number): ({ bottom: number; top: number } | null)[] {
  const a0 = alongX ? bounds.min.x : bounds.min.z, len = (alongX ? bounds.max.x : bounds.max.z) - a0;
  const out = new Array<{ bottom: number; top: number } | null>(n).fill(null);
  if (!(len > 0)) return out;
  const piece = (u: number): number => Math.min(n - 1, Math.max(0, Math.floor(((u - a0) / len) * n)));
  for (const g of [m.hard, m.soft]) {
    if (!g?.vertexCount) continue;
    const P = g.pos, I = g.idx;
    for (let i = 0; i + 2 < I.length; i += 3) {
      let lo = Infinity, hi = -Infinity, u0 = Infinity, u1 = -Infinity;
      for (let k = 0; k < 3; k++) {
        const o = I[i + k]! * 3, y = P[o + 1]!, u = P[o + (alongX ? 0 : 2)]!;
        if (y < lo) lo = y;
        if (y > hi) hi = y;
        if (u < u0) u0 = u;
        if (u > u1) u1 = u;
      }
      for (let j = piece(u0), b = piece(u1 - 1e-6); j <= b; j++) {
        const span = out[j];
        if (!span) out[j] = { bottom: lo, top: hi };
        else { if (lo < span.bottom) span.bottom = lo; if (hi > span.top) span.top = hi; }
      }
    }
  }
  return out;
}

/** Where a placed thing cannot be walked through. */
function collidersOf(p: PropPlacement, m: Model): Collider[] {
  const s = p.s ?? 1, rot = p.rot ?? 0, cos = Math.cos(rot), sin = Math.sin(rot), out: Collider[] = [];
  const solid = p.solid ?? (m.radius ?? 0) * s;
  if (solid > 0) out.push({ x: p.x, z: p.z, r: solid });
  if (p.solid !== 0) for (const [cx, cz, cr] of m.colliders ?? []) out.push({ x: p.x + (cx * cos + cz * sin) * s, z: p.z + (-cx * sin + cz * cos) * s, r: cr * s });
  return out;
}

/** How the sand lies under a parasol's towel, for its model: its height there and how it climbs each way, clear of every bump. */
function towelOn(terrain: Terrain, p: PropPlacement): { ty: number; tx: number; tz: number } {
  const s = p.s ?? 1, cos = Math.cos(p.rot ?? 0), sin = Math.sin(p.rot ?? 0), base = p.y ?? terrain.heightAt(p.x, p.z) - 0.01;
  const at = (i: number, j: number): number => {
    const x = (TOWEL.x + i * TOWEL.rx) * s, z = (TOWEL.z + j * TOWEL.rz) * s;
    return (terrain.heightAt(p.x + x * cos + z * sin, p.z - x * sin + z * cos) - base) / s;
  };
  const tx = (at(1, 0) - at(-1, 0)) / (2 * TOWEL.rx), tz = (at(0, 1) - at(0, -1)) / (2 * TOWEL.rz);
  let ty = -Infinity;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) ty = Math.max(ty, at(i, j) - tx * i * TOWEL.rx - tz * j * TOWEL.rz);
  return { ty: ty + 0.006, tx, tz };
}

export class Island {
  readonly group = new THREE.Group();
  readonly terrain: Terrain;
  nav!: Nav;
  readonly props: PropInst[] = [];
  readonly spots: SpotInst[] = [];
  readonly finds: FindInst[] = [];
  readonly labels: LabelBox[] = [];
  readonly dyn: ((dt: number, t: number) => void)[] = [];
  /** Flowery places (butterflies and fireflies hover here). */
  readonly meadows: { x: number; y: number; z: number }[] = [];
  readonly colliders: Collider[] = [];
  /** Every flower that has a drawing in the light nobody sees (./blooms.ts), where it stands. */
  readonly blooms: BloomAt[] = [];
  /** Counts the times they change (a prop built again with other flowers). */
  bloomsV = 0;
  private festColliders: Collider[] = [];
  /** Every placed prop as a rough upright cylinder: what can stand between a camera and a character. */
  private blockers: ViewBlocker[] = [];
  private festBlockers: ViewBlocker[] = [];
  /** What is too low to hide a conversation, but not somebody small seen from low down (Modo foto). */
  private low: { x: number; z: number; r: number; top: number; fest: boolean; of: PropInst }[] = [];
  private blockerProps = 0;
  private season: 'none' | 'fiesta' = 'none';
  private festive = new THREE.Group();
  private findGroup = new THREE.Group();
  private hushed: { x: number; z: number; r: number } | null = null;
  private hushOn = false;
  private hushK = 0;
  private decks: { d: DeckDef; cos: number; sin: number }[] = [];
  private rnd: () => number = Math.random;
  private beam: { cone: THREE.Mesh; halo: THREE.Mesh; level: number } | null = null;
  private owned: THREE.BufferGeometry[] = [];
  private day = '';
  private hiddenColliders = new Set<Collider>();

  /** `params`: how the things that change with the save look now (as in `setPropParams`), so they are built once. */
  constructor(readonly def: IslandDef, opts: { texSize?: number; params?: Readonly<Record<string, PropParams>> } = {}) {
    const terrain = (this.terrain = buildTerrain(def, opts.texSize ?? 2048));
    this.group.add(terrain.mesh, ...terrain.ponds);
    this.decks = (def.decks ?? []).map(d => ({ d, cos: Math.cos(d.rot ?? 0), sin: Math.sin(d.rot ?? 0) }));
    // static props are merged per ground tile, so the renderer can skip the tiles out of view
    const tiles = new Map<string, { hard: Geo; soft: Geo }>();
    const tileAt = (x: number, z: number): { hard: Geo; soft: Geo } => {
      const key = Math.floor(x / TILE) + ',' + Math.floor(z / TILE);
      let t = tiles.get(key);
      if (!t) tiles.set(key, (t = { hard: new Geo(), soft: new Geo() }));
      return t;
    };
    const fest = { hard: new Geo(), soft: new Geo() };
    const rnd = (this.rnd = rng(def.seed * 101 + 7));

    const place = (p: PropPlacement, festive = false, list: Collider[] = this.colliders): void => {
      const into = festive ? fest : tileAt(p.x, p.z);
      const told = p.id ? opts.params?.[p.id] : undefined, { hidden: _, ...now } = told ?? {};
      const m = buildModel(p.model, { ...p.params, ...now, ...(p.model === 'parasol' ? towelOn(terrain, p) : null) }, rnd);
      const s = p.s ?? 1, y = p.y ?? terrain.heightAt(p.x, p.z) - 0.01;
      const rot = p.rot ?? 0, cos = Math.cos(rot), sin = Math.sin(rot);
      const xf = { at: [p.x, y, p.z] as [number, number, number], rot: [0, rot, 0] as [number, number, number], s };
      const bounds = modelBounds(m);
      const inst: PropInst = { def: p, x: p.x, y, z: p.z, radius: (m.radius ?? 0) * s, height: bounds.max.y * s, obj: null, wobble: 0, hidden: false, own: { colliders: [], blockers: [], labels: [] } };
      if (p.id) {
        const obj = modelObject(m);
        obj.position.set(p.x, y, p.z); obj.rotation.y = p.rot ?? 0; obj.scale.setScalar(s);
        (festive ? this.festive : this.group).add(obj);
        inst.obj = obj;
        if (told) obj.userData.paramsKey = JSON.stringify(now);
        if (obj.userData.update) this.dyn.push(obj.userData.update as (dt: number, t: number) => void);
        this.props.push(inst);
      } else {
        if (m.hard?.vertexCount) into.hard.merge(m.hard, xf);
        if (m.soft?.vertexCount) into.soft.merge(m.soft, xf);
        if (m.dyn) {
          const d = m.dyn();
          d.obj.position.set(p.x, y, p.z); d.obj.rotation.y = p.rot ?? 0; d.obj.scale.setScalar(s);
          (festive ? this.festive : this.group).add(d.obj);
          if (d.update) this.dyn.push(d.update);
        }
      }
      this.addBlooms(m, inst, festive);
      const wide = Math.max(bounds.max.x, -bounds.min.x, bounds.max.z, -bounds.min.z) * s;
      const own = inst.own;
      if (inst.height > 0.14 && inst.height <= 0.45) this.low.push({ x: p.x, z: p.z, r: wide, top: y + inst.height, fest: festive, of: inst });
      if (inst.height > 0.45) {
        // What can get between the camera and a conversation. A round thing is one circle; a long thin
        // one (a string of lights, a fence) is a row of circles; a hanging one lets the view pass under.
        const ex = ((bounds.max.x - bounds.min.x) / 2) * s, ez = ((bounds.max.z - bounds.min.z) / 2) * s;
        const long = Math.max(ex, ez), thin = Math.max(0.3, Math.min(ex, ez));
        const row = long > 1.2 && long > thin * 2.2 ? Math.min(24, Math.ceil(long / thin)) : 1;
        const mx = ((bounds.max.x + bounds.min.x) / 2) * s, mz = ((bounds.max.z + bounds.min.z) / 2) * s;
        const top = y + inst.height, bottom = y + Math.max(0, bounds.min.y) * s;
        const of = ++this.blockerProps;
        const add = (q: Omit<ViewBlocker, 'of'>): void => { const b = { ...q, of }; (festive ? this.festBlockers : this.blockers).push(b); own.blockers.push(b); };
        if (row === 1) {
          // as wide as it really is at each height (a thin trunk or pole, a wide crown or head)
          const rings = modelRings(m, bounds);
          if (rings.length) for (const ring of rings) add({ x: p.x, z: p.z, r: Math.max(0.1, ring.r * s), top: y + ring.top * s, bottom: y + ring.bottom * s });
          else add({ x: p.x, z: p.z, r: Math.max(0.2, wide), top, bottom });
        } else {
          // each piece of the row only as high and as low as the thing is there
          const spans = modelSpans(m, bounds, ex >= ez, row);
          const known = spans.some(Boolean);
          for (let i = 0; i < row; i++) {
            const span = spans[i];
            if (known && !span) continue;
            const u = (((i + 0.5) / row) * 2 - 1) * long;
            const lx = mx + (ex >= ez ? u : 0), lz = mz + (ex >= ez ? 0 : u);
            add({ x: p.x + lx * cos + lz * sin, z: p.z - lx * sin + lz * cos, r: thin,
              top: span ? y + span.top * s : top, bottom: span ? y + Math.max(0, span.bottom) * s : bottom });
          }
        }
      }
      own.colliders = collidersOf(p, m);
      list.push(...own.colliders);
      this.resting.push({ inst, wide, festive });
      if (p.label) {
        const r = Math.max(bounds.max.x, -bounds.min.x, bounds.max.z, -bounds.min.z, 0.35) * s;
        const l = { box: new THREE.Box3(new THREE.Vector3(p.x - r, y, p.z - r), new THREE.Vector3(p.x + r, y + Math.max(0.5, inst.height), p.z + r)), label: p.label };
        this.labels.push(l); own.labels.push(l);
      }
      if (/flower|tulip|meadow/.test(p.model)) this.meadows.push({ x: p.x, y, z: p.z });
    };

    for (const p of def.props) if (!p.late) place(p);
    for (const p of def.festive ?? []) place(p, true, this.festColliders);

    // scatter (never on reserved ground: spots, spawn, NPC homes, in front of doors)
    const reserved: Collider[] = [
      ...def.spots.filter(s => !s.late).map(s => ({ x: s.x, z: s.z, r: (s.r ?? 1.6) })),
      ...def.npcs.map(n => ({ x: n.x, z: n.z, r: 1.5 })),
      ...def.finds.map(f => ({ x: f.x, z: f.z, r: 0.9 })),
      ...(def.festive ?? []).map(f => ({ x: f.x, z: f.z, r: 1.3 })),
      { x: def.spawn.x, z: def.spawn.z, r: 2.4 },
      ...(def.keepClear ?? []),
    ];
    // what came later takes its ground without moving anything else: the rest stays as it was
    const late: Collider[] = [
      ...def.spots.filter(s => s.late).map(s => ({ x: s.x, z: s.z, r: s.r ?? 1.6 })),
      ...def.props.filter(p => p.late).map(p => ({ x: p.x, z: p.z, r: p.late! })),
    ];
    // (the shape of each thing comes from the dice all of them share: one left out still throws its own)
    for (const sd of def.scatter) this.scatter(sd, reserved, late, (p, there) => { if (there) place(p); else buildModel(p.model, p.params ?? {}, rnd); });
    for (const p of def.props) if (p.late) place(p);

    const addStatic = (g: Geo, mat: THREE.Material, parent: THREE.Object3D, receive: boolean): void => {
      if (!g.vertexCount) return;
      const geom = g.build();
      this.owned.push(geom);
      const mesh = new THREE.Mesh(geom, mat);
      mesh.castShadow = true; mesh.receiveShadow = receive;
      parent.add(mesh);
    };
    for (const t of tiles.values()) {
      addStatic(t.hard, MAT.solid, this.group, true);
      addStatic(t.soft, MAT.soft, this.group, false);
    }
    addStatic(fest.hard, MAT.solid, this.festive, true);
    addStatic(fest.soft, MAT.soft, this.festive, false);
    this.festive.visible = false;
    this.group.add(this.festive, this.findGroup);

    this.buildNav();
    this.paintShade();

    for (const s of def.spots) {
      const prop = s.prop ? this.props.find(p => p.def.id === s.prop) ?? null : null;
      this.spots.push({ def: s, x: s.x, y: this.heightAt(s.x, s.z), z: s.z, r: s.r ?? 1.6, prop, active: !s.season });
    }
    for (const f of def.finds) {
      const lift = f.kind === 'air' ? 0.75 : f.kind === 'tree' ? 0.25 : 0.06, [x, z] = f.aside ?? [f.x, f.z];
      this.finds.push({ def: f, item: null, obj: null, x, y: Math.max(FLOAT_Y, this.heightAt(x, z)), z, lift, taken: false, pop: 0 });
    }
    this.buildBeam();
  }

  /** Walkable grid: the ground rules plus every collider (festive ones only in season). */
  private buildNav(): void {
    const { def, terrain } = this;
    const ponds = def.ponds ?? [];
    const both = this.season === 'fiesta' ? [...this.colliders, ...this.festColliders] : this.colliders;
    const all = this.hiddenColliders.size ? both.filter(c => !this.hiddenColliders.has(c)) : both;
    this.nav = new Nav({
      half: def.half,
      ground: (x, z) => {
        if (Math.abs(x) > def.half - 1 || Math.abs(z) > def.half - 1) return false;
        if (this.deckAt(x, z, 0.32)) return true;
        if (terrain.heightAt(x, z) < 0.15) return false;
        for (const p of ponds) if (Math.hypot(x - p.x, z - p.z) < p.r + 0.3) return false;
        return true;
      },
    }, all, 0.3);
  }

  /** The deck under a point (shrunk by `inset` from its edges), or null. */
  private deckAt(x: number, z: number, inset = 0): DeckDef | null {
    for (const { d, cos, sin } of this.decks) {
      const dx = x - d.x, dz = z - d.z;
      const lx = dx * cos - dz * sin, lz = dx * sin + dz * cos;
      if (Math.abs(lx) <= d.w / 2 - inset && Math.abs(lz) <= d.d / 2 - inset) return d;
    }
    return null;
  }

  /**
   * How much stands in the way between a camera at (cx, cy, cz) and a character whose middle is at
   * (tx, ty, tz): 0 = a clear view. Props count more the closer they are to the camera (they look
   * bigger there).
   *
   * `graded` (for choosing among camera spots): a thing that only grazes the character's side, feet or
   * the top of the head counts for little, one that stands right in front counts in full, and a low
   * thing (a planter) counts by how much of the body behind it it hides from where the camera is.
   * Without it the answer only means "something is in the way or not" (is the player behind a house
   * or a tree at all?): compare it with 0, the size of the number says little.
   */
  blockedView(cx: number, cy: number, cz: number, tx: number, ty: number, tz: number, graded = false): number {
    const dx = tx - cx, dz = tz - cz, len2 = dx * dx + dz * dz || 1, len = Math.sqrt(len2);
    let cost = 0;
    const scan = (list: ViewBlocker[]): void => {
      // the pieces of one prop follow each other in the list: the worst of them counts, not their sum
      let of = 0, most = 0;
      for (const b of list) {
        const t = ((b.x - cx) * dx + (b.z - cz) * dz) / len2;
        if (t < 0.02 || t > 0.96) continue;
        // the character is about 0.45 to each side of the line where it stands, and a point at the camera
        const side = Math.hypot(cx + dx * t - b.x, cz + dz * t - b.z);
        const reach = b.r * 0.85 + 0.15 + 0.4 * t;
        if (side > reach) continue;
        const h = cy + (ty - cy) * t;
        const over = h + 0.25 + 0.6 * t;
        if (b.bottom > over) continue; // it hangs above the view of the head
        // a thin pole beside the character hides a sliver, a trunk or a wall hides the friend; the
        // same pole close to the lens is as wide on the screen as the character behind it
        let c = (1 + (1 - t) * 1.5) * Math.min(1, Math.max(0.3, b.r / Math.max(t, 0.2) / 0.35));
        if (graded) {
          // How far up the one behind it does the thing reach, seen from this camera? (Its far edge
          // reaches highest.) Under a fifth of the body (the feet) is nothing; three fifths is all.
          const up = cy + (b.top - cy) / Math.min(1, t + b.r / len) - (ty - 0.58);
          const low = Math.min(1, (up / 1.2 - 0.2) / 0.4);
          if (low <= 0) continue; // the view passes over it
          c *= Math.min(1, (reach - side) / 0.35) * low * Math.min(1, (over - b.bottom) / 0.4);
        } else if (b.top < h - 0.25) continue; // the view passes over it
        if (b.of === of) { if (c > most) { cost += c - most; most = c; } }
        else { cost += c; of = b.of; most = c; }
      }
    };
    // a camera standing inside something (a house, the crown of a tree) sees nothing at all
    const inside = (list: ViewBlocker[]): void => {
      let of = 0;
      for (const b of list) if (b.of !== of && cy < b.top + 0.2 && cy > b.bottom - 0.2 && Math.hypot(cx - b.x, cz - b.z) < b.r * 0.9 + 0.2) { cost += 3; of = b.of; }
    };
    scan(this.blockers); inside(this.blockers);
    if (this.season === 'fiesta') { scan(this.festBlockers); inside(this.festBlockers); }
    return cost;
  }

  /** Is a low thing (a flower, a stone: `blockedView` does not know them) on the line from the camera to a point? */
  lowInView(cx: number, cy: number, cz: number, tx: number, ty: number, tz: number): boolean {
    const dx = tx - cx, dz = tz - cz, len2 = dx * dx + dz * dz || 1;
    return this.low.some(b => {
      if (b.of.hidden || (b.fest && this.season !== 'fiesta')) return false;
      const t = ((b.x - cx) * dx + (b.z - cz) * dz) / len2;
      return t > 0.02 && t < 0.95 && b.top > cy + (ty - cy) * t - 0.05 && Math.hypot(cx + dx * t - b.x, cz + dz * t - b.z) < b.r * 0.8 + 0.06 + 0.24 * t;
    });
  }

  /**
   * How much stands right at the lens, inside the picture, whoever it covers: a string of lights, a
   * post or a branch one step from the camera crosses half the screen. 0 with nothing nearer than
   * `LENS_NEAR`, about 1 for one thing at the lens. The camera is at `c` and looks at `t`; `tanW` and
   * `tanH` are half the picture's width and height per metre of distance.
   */
  nearLens(cx: number, cy: number, cz: number, tx: number, ty: number, tz: number, tanW: number, tanH: number): number {
    const dx = tx - cx, dz = tz - cz, len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len;
    const fall = (ty - cy) / len;
    let cost = 0;
    const scan = (list: ViewBlocker[]): void => {
      // the pieces of one prop follow each other in the list: the nearest of them counts, not their sum
      let of = 0, most = 0;
      for (const b of list) {
        const rx = b.x - cx, rz = b.z - cz, along = rx * ux + rz * uz;
        if (along < 0.1 || along - b.r > LENS_NEAR) continue;
        if (Math.abs(rx * uz - rz * ux) - b.r > along * tanW) continue; // beside the picture
        const mid = cy + fall * along, half = along * tanH + 0.15;
        if (b.bottom > mid + half || b.top < mid - half) continue; // above or below it
        const c = 1 - Math.max(0, along - b.r) / LENS_NEAR;
        if (b.of === of) { if (c > most) { cost += c - most; most = c; } }
        else { cost += c; of = b.of; most = c; }
      }
    };
    scan(this.blockers);
    if (this.season === 'fiesta') scan(this.festBlockers);
    return cost;
  }

  /** Would a camera that goes straight from one place to the other pass through something? (The crown of a tree fills the lens before it is touched.) */
  crosses(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay, bz - az) / 0.4));
    const hit = (list: ViewBlocker[]): boolean => list.some(b => {
      for (let i = 1; i < n; i++) {
        const k = i / n, y = ay + (by - ay) * k;
        if (y > b.bottom - 0.3 && y < b.top + 0.3 && Math.hypot(ax + (bx - ax) * k - b.x, az + (bz - az) * k - b.z) < b.r + 0.55) return true;
      }
      return false;
    });
    return hit(this.blockers) || (this.season === 'fiesta' && hit(this.festBlockers));
  }

  /** Height of the surface a critter stands on: the ground, or a deck above it. */
  heightAt(x: number, z: number): number {
    const y = this.terrain.heightAt(x, z);
    const d = this.decks.length ? this.deckAt(x, z) : null;
    return d && d.y > y ? d.y : y;
  }

  /**
   * Can a hole be dug here (Mapas del tesoro)? On grass or sand one can walk on, never a path, a
   * plaza or a deck, nor among things that lie flat (a garden plot, a flower patch, cushions).
   */
  canDig(x: number, z: number): boolean {
    const k = this.terrain.kindAt(x, z);
    if (k !== 'grass' && k !== 'sand' && k !== 'bank') return false;
    if (this.deckAt(x, z) || !this.nav.free(x, z)) return false;
    return !this.def.props.some(p => p.solid === 0 && Math.hypot(p.x - x, p.z - z) < 0.95);
  }

  /**
   * Rebuild a prop that has an id with new model parameters (garden plots grow, signs change).
   * `hidden: true` takes the prop away (drawn, collider, view blocker, tap label); `hidden: false` brings it back.
   */
  setPropParams(id: string, all: PropParams): void {
    const inst = this.props.find(p => p.def.id === id);
    if (!inst || !inst.obj) return;
    const { hidden, ...params } = all;
    this.setHidden(inst, hidden === true);
    const key = JSON.stringify(params);
    if (inst.obj.userData.paramsKey === key) return;
    const m = buildModel(inst.def.model, { ...(inst.def.params ?? {}), ...params }, this.rnd);
    const next = modelObject(m);
    next.position.copy(inst.obj.position); next.rotation.copy(inst.obj.rotation); next.scale.copy(inst.obj.scale);
    next.userData.paramsKey = key;
    const old = inst.obj;
    const oldUpdate = old.userData.update as ((dt: number, t: number) => void) | undefined;
    if (oldUpdate) { const i = this.dyn.indexOf(oldUpdate); if (i >= 0) this.dyn.splice(i, 1); }
    old.traverse(o => { const mesh = o as THREE.Mesh; if (mesh.isMesh) mesh.geometry.dispose(); });
    const parent = old.parent ?? this.group;
    parent.remove(old);
    parent.add(next);
    if (next.userData.update) this.dyn.push(next.userData.update as (dt: number, t: number) => void);
    inst.obj = next;
    this.addBlooms(m, inst, inst.obj.parent === this.festive);
    next.visible = !inst.hidden;
    const bounds = modelBounds(m), sc = inst.def.s ?? 1;
    inst.height = bounds.max.y * sc;
    this.shadeStale = true;
    // What the camera has to look around changes with the model (a house that grew a floor and a
    // tower). Only round things: a row (a fence, a string of lights) never changes its model.
    const own = inst.own, first = own.blockers[0];
    const rings = first && own.blockers.every(b => b.x === inst.x && b.z === inst.z) ? modelRings(m, bounds) : [];
    if (first && rings.length) {
      const list = this.festBlockers.includes(first) ? this.festBlockers : this.blockers;
      for (const b of own.blockers) { const i = list.indexOf(b); if (i >= 0) list.splice(i, 1); }
      own.blockers = rings.map(ring => ({ x: inst.x, z: inst.z, r: Math.max(0.1, ring.r * sc), top: inst.y + ring.top * sc, bottom: inst.y + ring.bottom * sc, of: first.of }));
      if (!inst.hidden) list.push(...own.blockers);
    }
    // and what is solid (flower pots that were bought)
    const solid = collidersOf(inst.def, m);
    if (JSON.stringify(solid) !== JSON.stringify(own.colliders)) {
      const list = own.colliders.some(c => this.festColliders.includes(c)) ? this.festColliders : this.colliders;
      for (const c of own.colliders) { this.hiddenColliders.delete(c); const i = list.indexOf(c); if (i >= 0) list.splice(i, 1); }
      own.colliders = solid;
      list.push(...solid);
      if (inst.hidden) for (const c of solid) this.hiddenColliders.add(c);
      this.buildNav();
    }
  }

  /** The flowers of a prop, in their place: neighbours never wear the same drawing, and each one always wears its own. */
  private addBlooms(m: Model, inst: PropInst, festive: boolean): void {
    for (let i = this.blooms.length - 1; i >= 0; i--) if (this.blooms[i]!.of === inst) this.blooms.splice(i, 1); // (built again: its flowers are others)
    if (!m.blooms?.length) return;
    this.bloomsV++;
    const p = inst.def, s = p.s ?? 1, yaw = p.rot ?? 0, cos = Math.cos(yaw), sin = Math.sin(yaw), first = ((Math.floor(p.x * 3.7) * 2 + Math.floor(p.z * 2.9) * 3) % 5 + 5) % 5;
    const shown = p.id || festive ? (): boolean => !inst.hidden && (!festive || this.festive.visible) : undefined;
    for (const b of m.blooms) this.blooms.push({ x: p.x + (b.at[0] * cos + b.at[2] * sin) * s, y: inst.y + b.at[1] * s, z: p.z + (-b.at[0] * sin + b.at[2] * cos) * s, r: b.r * s, yaw, kind: (first + b.kind) % 5, cup: b.cup ?? 0, of: inst, shown });
  }

  private setHidden(inst: PropInst, hidden: boolean): void {
    if (inst.hidden === hidden) return;
    inst.hidden = hidden;
    this.shadeStale = true;
    if (inst.obj) inst.obj.visible = !hidden;
    const own = inst.own;
    const blockers = this.festBlockers.includes(own.blockers[0]) ? this.festBlockers : this.blockers;
    for (const b of own.blockers) {
      const i = blockers.indexOf(b);
      if (hidden && i >= 0) blockers.splice(i, 1);
      else if (!hidden && i < 0) blockers.push(b);
    }
    for (const l of own.labels) {
      const i = this.labels.indexOf(l);
      if (hidden && i >= 0) this.labels.splice(i, 1);
      else if (!hidden && i < 0) this.labels.push(l);
    }
    for (const c of own.colliders) { if (hidden) this.hiddenColliders.add(c); else this.hiddenColliders.delete(c); }
    if (own.colliders.length) this.buildNav();
  }

  /** Is the prop with this id hidden? */
  isHidden(id: string): boolean { return !!this.props.find(p => p.def.id === id)?.hidden; }

  private scatter(sd: ScatterDef, reserved: Collider[], late: Collider[], place: (p: PropPlacement, there: boolean) => void): void {
    const { terrain, def } = this;
    const rnd = rng((sd.seed ?? 1) * 7919 + def.seed);
    const pts: [number, number][] = [];
    const [s0, s1] = sd.s ?? [0.85, 1.15];
    let tries = 0;
    while (pts.length < sd.count && tries++ < sd.count * 60) {
      let x: number, z: number;
      if (typeof sd.area === 'object') { const a = rnd() * TAU, r = Math.sqrt(rnd()) * sd.area.r; x = sd.area.x + Math.cos(a) * r; z = sd.area.z + Math.sin(a) * r; }
      else { x = (rnd() * 2 - 1) * def.half; z = (rnd() * 2 - 1) * def.half; }
      const kind = terrain.kindAt(x, z);
      if (kind === 'sea' || kind === 'pond' || kind === 'wet') continue;
      if (sd.area === 'grass' && kind !== 'grass') continue;
      if (sd.area === 'beach' && kind !== 'sand') continue;
      if ((sd.avoidPaths ?? true) && (kind === 'path' || kind === 'pad' || terrain.pathDist(x, z) < 0.45)) continue;
      const pad = sd.solid ? 0.7 : 0.25;
      if (reserved.some(c => Math.hypot(c.x - x, c.z - z) < c.r + pad)) continue;
      if (this.colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + pad + 0.2)) continue;
      if (sd.minDist && pts.some(p => Math.hypot(p[0] - x, p[1] - z) < sd.minDist!)) continue;
      pts.push([x, z]);
      const p: PropPlacement = { model: sd.models[Math.floor(rnd() * sd.models.length)], x, z, rot: rnd() * TAU, s: s0 + (s1 - s0) * rnd(), solid: sd.solid ? undefined : 0 };
      place(p, !late.some(c => Math.hypot(c.x - x, c.z - z) < c.r + pad));
    }
  }

  /** Today's finds (the same the rules give, core/world.ts `spawnItem`) and hide the collected ones. */
  setFinds(day: string, collected: string[]): void {
    const taken = new Set(collected);
    const rebuild = day !== this.day;
    this.day = day;
    for (const f of this.finds) {
      if (rebuild) {
        if (f.obj) { this.findGroup.remove(f.obj); f.obj = null; }
        f.item = spawnItem(day, f.def.id, f.def.items, f.def.chance ?? 1); // the rules' own answer: what is seen is what is given
        f.pop = 0;
        if (f.item) {
          const model = itemModel(f.item);
          const colors = itemColors(f.item);
          const params: Record<string, string> = {};
          colors.forEach((c, i) => { params['c' + i] = c; });
          const m = buildModel(model ?? '?', params, rng(7));
          const b = modelBounds(m), size = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z);
          const obj = modelObject(m, true);
          const holder = new THREE.Group();
          obj.scale.setScalar(Math.min(3.2, Math.max(1, 0.5 / Math.max(0.05, size))));
          holder.add(obj);
          holder.position.set(f.x, f.y + f.lift, f.z);
          holder.rotation.y = strHash(f.def.id) * TAU;
          this.findGroup.add(holder);
          f.obj = holder;
        }
      }
      f.taken = taken.has(f.def.id) || !f.item;
      if (f.obj && f.pop <= 0) f.obj.visible = !f.taken;
    }
  }

  /** While a game is played at its table nothing flies or lies before its camera: the finds of this place step aside, and come back with `null`. */
  hush(at: { x: number; z: number; r: number } | null): void { this.hushOn = !!at; if (at) this.hushed = at; }

  /** Decoration that depends on progress and season. */
  setState(s: { lighthouse?: number; season?: 'none' | 'fiesta' }): void {
    if (s.season !== undefined && s.season !== this.season) {
      this.season = s.season;
      this.festive.visible = s.season === 'fiesta';
      this.shadeStale = true;
      for (const sp of this.spots) sp.active = !sp.def.season || sp.def.season === s.season;
      if (this.festColliders.length) this.buildNav();
    }
    if (s.lighthouse !== undefined && this.beam) this.beam.level = s.lighthouse;
  }

  private buildBeam(): void {
    const lh = this.def.props.find(p => p.model === 'lighthouse');
    if (!lh) return;
    const y = this.terrain.heightAt(lh.x, lh.z) + (0.5 + 6.4 + 0.85) * (lh.s ?? 1);
    const mat = flatMaterial({ transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const cg = new Geo();
    // (light added to the sky: black at its far end, so that it fades away instead of ending in a disc)
    cg.cyl(2.6, 0.25, 22, { at: [0, 0, 11.2], rot: [Math.PI / 2, 0, 0], c: { y: ['#FFF3B0', '#000000'] } }, 20, true);
    const cone = new THREE.Mesh(cg.build(), mat);
    cone.position.set(lh.x, y, lh.z);
    const hg = new Geo();
    hg.ball(1.5, { c: '#FFF3B0' }, 14);
    const halo = new THREE.Mesh(hg.build(), flatMaterial({ transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    halo.position.copy(cone.position);
    cone.renderOrder = 5; halo.renderOrder = 5;
    this.group.add(cone, halo);
    this.owned.push(cone.geometry, halo.geometry);
    this.beam = { cone, halo, level: 0.3 };
  }

  /** The lamp of the Faro is the story's now (./story.ts): it lights it, or not, its own way. */
  storyLamp = false;
  /** How far the family has lit the Faro (0 … 1). */
  get lightLevel(): number { return this.beam?.level ?? 0; }

  /** What stands on the ground, for the shade it leaves there (`wide` = how far it reaches from its middle). */
  private readonly resting: { inst: PropInst; wide: number; festive: boolean }[] = [];
  private shadeStale = false;
  private paintShade(): void {
    this.shadeStale = false;
    const discs: ShadeDisc[] = [];
    for (const { inst, wide, festive } of this.resting) {
      if (inst.hidden || (festive && !this.festive.visible)) continue;
      const { blockers, colliders } = inst.own;
      for (const c of colliders) discs.push({ x: c.x, z: c.z, r: c.r + 0.34, k: 0.85 });
      // a foot is dark; a crown, a roof or an arch lighter the higher it is
      for (const b of blockers) {
        const up = b.bottom - inst.y, foot = up < 0.2;
        if (!foot && b.r < 0.35) continue;
        discs.push({ x: b.x, z: b.z, r: foot ? b.r + 0.3 : b.r * 1.08 + 0.15, k: foot ? 0.85 : 0.66 * Math.max(0.3, 1 - up / 6) });
      }
      if (!blockers.length && inst.height > 0.06) discs.push({ x: inst.x, z: inst.z, r: wide * 0.95 + 0.12, k: Math.min(0.6, 0.15 + inst.height * 1.2) });
    }
    this.terrain.shade.paint(discs);
  }

  update(dt: number, t: number, night: number): void {
    if (this.shadeStale) this.paintShade();
    for (const f of this.dyn) f(dt, t);
    for (const p of this.props) {
      if (p.wobble > 0 && p.obj) {
        p.wobble = Math.max(0, p.wobble - dt * 1.4);
        const k = p.wobble * p.wobble;
        p.obj.rotation.z = Math.sin(t * 28) * 0.085 * k;
        p.obj.rotation.x = Math.cos(t * 23) * 0.05 * k;
      }
    }
    if (this.hushed) { this.hushK = clamp01(this.hushK + (this.hushOn ? dt : -dt) * 4); if (!this.hushOn && !this.hushK) this.hushed = null; }
    const h = this.hushed;
    for (const f of this.finds) {
      if (!f.obj) continue;
      if (f.pop > 0) {
        f.pop -= dt * 2.6;
        const k = Math.max(0, f.pop);
        f.obj.position.y = f.y + f.lift + (1 - k) * 1.2;
        f.obj.scale.setScalar(k < 0.5 ? k * 2 : 1 + (1 - k) * 0.6);
        f.obj.rotation.y += dt * 14;
        if (f.pop <= 0) f.obj.visible = false;
      } else if (f.obj.visible) {
        const ph = t * 2 + hash01(f.x * 3.1 + f.z) * 6;
        f.obj.position.y = f.y + f.lift + (f.def.kind === 'air' ? Math.sin(ph) * 0.12 : Math.abs(Math.sin(ph)) * 0.05);
        if (f.def.kind === 'air') { f.obj.position.x = f.x + Math.cos(ph * 0.6) * 0.3; f.obj.position.z = f.z + Math.sin(ph * 0.45) * 0.3; }
        f.obj.rotation.y += dt * 0.9;
        f.obj.scale.setScalar(h && Math.hypot(f.x - h.x, f.z - h.z) < h.r ? Math.max(0.0001, 1 - this.hushK) : 1);
      }
    }
    if (this.beam && this.storyLamp) this.beam.cone.visible = this.beam.halo.visible = false;
    else if (this.beam) {
      const on = Math.max(0, night - 0.25) / 0.75, lv = 0.35 + this.beam.level * 0.65;
      this.beam.cone.visible = on > 0.02;
      this.beam.cone.rotation.y = t * 0.35;
      (this.beam.cone.material as THREE.MeshBasicMaterial).opacity = 0.3 * on * lv;
      this.beam.halo.visible = true;
      (this.beam.halo.material as THREE.MeshBasicMaterial).opacity = (0.05 + 0.3 * on) * lv;
      this.beam.halo.scale.setScalar(0.8 + this.beam.level * 0.5 + Math.sin(t * 2) * 0.04);
    }
  }

  dispose(): void {
    this.terrain.dispose();
    for (const g of this.owned) g.dispose();
    this.group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !this.owned.includes(m.geometry) && m.geometry !== this.terrain.mesh.geometry) m.geometry.dispose(); });
    this.group.parent?.remove(this.group);
  }
}
