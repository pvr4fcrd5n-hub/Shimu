/**
 * Small PNG pictures of items, avatars and friends, rendered with the game's own renderer into an
 * off-screen target (so the UI shows exactly what the world shows). Queued: a couple per frame.
 */
import * as THREE from 'three';
import type { AnySpeciesId, CritterLook, EquippedOutfit, OutfitSlot } from '../../core/types';
import { itemColors, itemDef, itemModel, npcDef } from '../../data';
import { petLook } from '../../data/pets';
import type { ThumbRequest } from '../api';
import { buildEgg, EGG_H } from '../critter/egg';
import { outfitParts } from '../critter/outfits';
import { Critter, DIM } from '../critter/rig';
import { SPECIES_DEFS } from '../critter/species';
import { FX, MAT } from '../kit/material';
import { Geo, rng } from '../kit/geo';
import { giftSample } from '../gift/samples';
import { coverModel } from '../library/book';
import { Cart } from '../race/cart';
import { buildModel, modelObject } from '../models';
import type { PictureJob } from '../lesson';
import { keepPrograms } from '../render/programs';
import { rideOf, seatOn, wearParts } from './actor';
import { petScale } from './pet';
import { strike } from './photo';
import { actSign } from './actSigns';
import { pieceInfo, roomItem, styleOf } from '../room/catalog';
import { fenceRun } from '../room/garden';
import { grassOf, patternMaterial, setPattern, type Surface } from '../room/patterns';

type LessonArt = typeof import('../lesson');

interface Job {
  req: ThumbRequest;
  resolve: (url: string) => void;
  /** Made and waiting for its materials (null = there is nothing to show). */
  shot?: Shot | null;
  /** The materials the graphics chip is still preparing, and for how many frames they have been waited for. */
  wait?: { isReady(): boolean }[];
  frames?: number;
  /** A scene of a lesson: built a piece a frame. */
  scene?: PictureJob; built?: boolean;
}

/** The scenes of the lessons that are kept: each is a big picture. */
const SCENES_KEPT = 24;

/** What a small picture shows, and from where. */
interface Shot { obj: THREE.Object3D; look: THREE.Vector3; eye: THREE.Vector3; dispose: () => void }

/** A material that takes longer than this many frames is not waited for. */
const WAIT_FRAMES = 120;

/** The plush doll that models outfit pieces in the shop and the wardrobe: pale, so the piece pops. */
export const DOLL = { fur: '#F1ECF8', belly: '#FFFFFF', accent: '#DDD3EE', eyes: 'dot' } as const;

/**
 * Where to point the camera for each outfit slot, in rig units (the critter stands at the origin,
 * about 1 unit tall, facing +z): centre x/y, half-size of the framed square, yaw and pitch of the
 * camera. The frame then grows to take in whatever the piece adds beyond the bare doll (a tall hat,
 * wings, an umbrella).
 */
const SLOT_VIEW: Record<OutfitSlot, { x: number; y: number | 'head'; dy?: number; r: number; yaw: number; pitch: number }> = {
  head: { x: 0, y: 'head', dy: 0.1, r: 0.35, yaw: 0.42, pitch: 0.1 },
  face: { x: 0, y: 'head', dy: -0.03, r: 0.29, yaw: 0.3, pitch: 0.04 },
  neck: { x: 0, y: 0.47, r: 0.26, yaw: 0.4, pitch: 0.1 },
  body: { x: 0, y: 0.264, r: 0.285, yaw: 0.45, pitch: 0.12 },
  back: { x: 0, y: 0.36, r: 0.33, yaw: Math.PI - 0.62, pitch: 0.14 },
  hand: { x: -0.2, y: 0.27, r: 0.25, yaw: -0.35, pitch: 0.1 },
  // (shoes are drawn alone, as a pair: see `shoePair`; this is only the fallback)
  feet: { x: 0, y: 0.09, r: 0.2, yaw: 0.55, pitch: 0.36 },
  // (a ride is drawn by itself, as the thing it is)
  ride: { x: 0, y: 0.3, r: 0.5, yaw: 0.6, pitch: 0.3 },
};

/**
 * World-space box of the meshes hanging directly from each node of a critter, keyed by the node's
 * place in the tree (the same for two critters of one species). Comparing a dressed doll with a
 * bare one tells which parts an outfit piece changed, and how far it reaches.
 */
function partBoxes(root: THREE.Object3D): Map<number, THREE.Box3> {
  const out = new Map<number, THREE.Box3>();
  const tmp = new THREE.Box3();
  let n = 0;
  root.traverse(o => {
    if ((o as THREE.Mesh).isMesh) return;
    const box = new THREE.Box3();
    for (const child of o.children) {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || !mesh.visible) continue;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      box.union(tmp.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld));
    }
    out.set(n++, box);
  });
  return out;
}

/**
 * The doll is framed close to the piece, so its head or its legs may run off the picture: there it melts
 * away instead of ending in a straight cut. (The piece itself always fits: only the doll reaches a side.)
 */
function fadeCut(img: ImageData, px: number): void {
  const d = img.data, long = Math.round(px * 0.2), at = (x: number, y: number): number => (y * px + x) * 4 + 3;
  const side = (alpha: (i: number) => number): boolean => { let n = 0; for (let i = 0; i < px; i++) if (d[alpha(i)] > 40) n++; return n > px * 0.03; };
  const top = side(i => at(i, 0)), bottom = side(i => at(i, px - 1)), left = side(i => at(0, i)), right = side(i => at(px - 1, i));
  if (!(top || bottom || left || right)) return;
  const soft = (n: number): number => { const k = Math.min(1, Math.max(0, (n + 0.5) / long)); return k * k * (3 - 2 * k); };
  for (let y = 0; y < px; y++) {
    const ky = (top ? soft(y) : 1) * (bottom ? soft(px - 1 - y) : 1);
    if (ky === 1 && !left && !right) continue;
    for (let x = 0; x < px; x++) d[at(x, y)] *= ky * (left ? soft(x) : 1) * (right ? soft(px - 1 - x) : 1);
  }
}

/** Rounded rectangle centred on the origin, in the xy plane. */
function roundRect(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** A stretch of fence on a strip of grass, built like the garden's own. */
export function fenceSample(style: { pattern: string; colors: string[] }): { obj: THREE.Object3D; dispose: () => void } {
  const g = new THREE.Group(), L = 1.7, run = fenceRun(style, L, 5);
  const land = new Geo();
  land.box(L + 0.2, 0.16, 0.66, { at: [L / 2, -0.08, 0.02], c: { y: ['#7CC987', '#A6DC8E'] } }, 0.08);
  land.box(L + 0.14, 0.14, 0.6, { at: [L / 2, -0.2, 0.02], c: '#C08A62' }, 0.06);
  const geos: THREE.BufferGeometry[] = [];
  for (const [geo, mat] of [[land, MAT.soft], [run.hard, MAT.solid], [run.soft, MAT.soft]] as const) {
    if (!geo.vertexCount) continue;
    const b = geo.build();
    geos.push(b);
    const m = new THREE.Mesh(b, mat);
    m.position.x = -L / 2;
    g.add(m);
  }
  return { obj: g, dispose: () => geos.forEach(x => x.dispose()) };
}

/**
 * A little sample of a wallpaper (a standing panel with a baseboard on a floor ledge), a floor (a thick
 * rounded tile) or a garden's ground (the same tile, of earth), drawn with the room's own pattern
 * shader, so it looks just like the room.
 */
export function swatch(surface: Surface, style: { pattern: string; colors: string[] }): { obj: THREE.Object3D; dispose: () => void } {
  const g = new THREE.Group();
  const mats: THREE.Material[] = [], geos: THREE.BufferGeometry[] = [];
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, f?: (m: THREE.Mesh) => void): THREE.Mesh => {
    const m = new THREE.Mesh(geo, mat); f?.(m); g.add(m); geos.push(geo); if (!mats.includes(mat)) mats.push(mat); return m;
  };
  const pat = patternMaterial(surface);
  setPattern(pat.userData.u, surface, style);
  mats.push(pat);
  const c0 = new THREE.Color(style.colors[0] ?? (surface === 'wall' ? '#FFF0DA' : '#F0CD9C'));
  const side = new THREE.MeshLambertMaterial({ color: c0.clone().multiplyScalar(0.86).lerp(new THREE.Color('#B9A6D8'), 0.12) });
  /** The pattern coordinates (in cells) are taken far from the room's corner, where its soft shade lives. */
  const face = (w: number, h: number, r: number, cells: number, off: [number, number]): THREE.BufferGeometry => {
    const geo = new THREE.ShapeGeometry(roundRect(w, h, r), 6);
    const pos = geo.getAttribute('position');
    const a = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) { a[i * 2] = off[0] + (pos.getX(i) / w + 0.5) * cells; a[i * 2 + 1] = off[1] + (pos.getY(i) / h + 0.5) * cells * (h / w); }
    geo.setAttribute('aPat', new THREE.BufferAttribute(a, 2));
    return geo;
  };
  const body = (w: number, h: number, r: number, depth: number): THREE.BufferGeometry =>
    new THREE.ExtrudeGeometry(roundRect(w - 0.06, h - 0.06, Math.max(0.01, r - 0.03)), { depth, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 6 });
  if (surface === 'ground') {
    // a tiny garden: the edge of grass shows around sand, planks and stones
    const W = 1.6, N = 4.4, grass = new THREE.Color(grassOf(style));
    (pat.userData.u.uN as { value: number }).value = N;
    const edge = new THREE.MeshLambertMaterial({ color: grass.multiplyScalar(0.9) });
    const soil = new THREE.MeshLambertMaterial({ color: '#C08A62' });
    add(face(W, W, 0.3, N + 0.4, [-0.3, -0.3]), pat, m => { m.rotation.x = -Math.PI / 2; m.position.y = 0.0015; });
    add(body(W, W, 0.3, 0.07), edge, m => { m.rotation.x = -Math.PI / 2; m.position.y = -0.1; });
    add(body(W - 0.06, W - 0.06, 0.28, 0.13), soil, m => { m.rotation.x = -Math.PI / 2; m.position.y = -0.25; });
  } else if (surface === 'floor') {
    const W = 1.5;
    add(face(W, W, 0.2, 3, [2, 2]), pat, m => { m.rotation.x = -Math.PI / 2; m.position.y = 0.0015; });
    add(body(W, W, 0.2, 0.14), side, m => { m.rotation.x = -Math.PI / 2; m.position.y = -0.17; });
  } else {
    const W = 1.3, H = 1.5;
    add(face(W, H, 0.18, 2.0, [3, 0.7]), pat, m => { m.position.set(0, 0.72, 0.0015); });
    add(body(W, H, 0.18, 0.1), side, m => { m.position.set(0, 0.72, -0.13); });
    const white = new THREE.MeshLambertMaterial({ color: '#FFF8F1' });
    add(new THREE.BoxGeometry(W - 0.1, 0.12, 0.05), white, m => { m.position.set(0, 0.03, 0.02); });
  }
  return { obj: g, dispose: () => { geos.forEach(x => x.dispose()); mats.forEach(x => x.dispose()); } };
}

/** A pair of shoes on their own (as they would stand on the doll's feet), or null when the piece adds nothing to the legs. */
export function shoePair(item: string, species: AnySpeciesId): THREE.Group | null {
  const model = itemModel(item);
  if (!model) return null;
  const def = SPECIES_DEFS[species];
  const parts = outfitParts({ [model]: itemColors(item) }, def);
  const group = new THREE.Group();
  for (const side of [1, -1] as const) {
    const g = parts.feet?.leg?.(side);
    if (!g || !g.vertexCount) continue;
    const mesh = new THREE.Mesh(g.build(), MAT.soft);
    mesh.position.set(side * DIM.hipX, DIM.hipY, 0);
    group.add(mesh);
  }
  if (!group.children.length) return null;
  group.scale.setScalar(def.scale);
  group.updateMatrixWorld(true);
  return group;
}

export class Thumbs {
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(24, 1, 0.05, 60);
  private targets = new Map<number, THREE.WebGLRenderTarget>();
  private cache = new Map<string, Promise<string>>();
  private queue: Job[] = [];
  private canvas = document.createElement('canvas');
  /** Outfit pieces are shown on a doll of the player's own species (a hat sits differently on a bunny). */
  private species: AnySpeciesId = 'gatito';
  private bare = new Map<string, Map<number, THREE.Box3>>();

  constructor(private renderer: THREE.WebGLRenderer) {
    this.scene.add(new THREE.HemisphereLight('#E4EEFF', '#FBE6C4', 1.95));
    const sun = new THREE.DirectionalLight('#FFF5E0', 1.5);
    sun.position.set(-3, 6, 5);
    this.scene.add(sun);
  }

  setSpecies(species: AnySpeciesId): void { this.species = species; }

  /** How wide the scenes of the lessons are drawn (pixels), and whether with less detail: the device's quality. */
  scenes = { w: 1200, light: false };
  /** What draws the lessons: a chunk of its own, brought by the first picture that needs it. */
  private lesson: Promise<LessonArt> | null = null;
  private art: LessonArt | null = null;
  private lately: string[] = [];

  private async fromLesson(req: ThumbRequest & { kind: 'thing' | 'picture' }): Promise<string> {
    const art = this.art = await (this.lesson ??= import('../lesson').catch((e: unknown) => { this.lesson = null; throw e; }));
    if (req.kind === 'thing') {
      const known = (req.n ?? 1) > 1 || req.color ? null : art.sameAs(req.is, req.size); // several of them, or painted, are never the item's own picture
      if (known) return this.request(known);
      if (!art.LESSON_THINGS[req.is]) return '';
    }
    return new Promise<string>(resolve => this.queue.push({ req, resolve }));
  }

  private isOutfit(req: ThumbRequest): boolean {
    return req.kind === 'item' && itemDef(req.item)?.kind === 'outfit';
  }

  request(req: ThumbRequest): Promise<string> {
    const key = JSON.stringify(req) + (this.isOutfit(req) ? '@' + this.species : '');
    let p = this.cache.get(key);
    if (!p) {
      p = req.kind === 'thing' || req.kind === 'picture' ? this.fromLesson(req) : new Promise<string>(resolve => this.queue.push({ req, resolve }));
      this.cache.set(key, p);
      if (req.kind === 'thing' || req.kind === 'picture') p.catch(() => this.cache.delete(key)); // no network for its chunk: another day
    }
    if (req.kind === 'picture') {
      this.lately = [...this.lately.filter(k => k !== key), key];
      while (this.lately.length > SCENES_KEPT) this.cache.delete(this.lately.shift()!);
    }
    return p;
  }

  /**
   * Render a few queued thumbnails (call once per frame before the main render). A picture is made first and its
   * materials are prepared in the background: the first ones used to stop the game for a moment each.
   */
  pump(max = 2): void {
    for (let i = 0; i < max && this.queue.length; i++) {
      const job = this.queue[0]!, heavy = job.req.kind !== 'item' || this.isOutfit(job.req);
      let url = '';
      try {
        if (job.req.kind === 'picture') {
          if (!job.scene) { job.scene = new this.art!.PictureJob({ spec: job.req.spec, w: this.scenes.w, h: Math.round(this.scenes.w / 1.6), you: job.req.you, light: this.scenes.light }); return; }
          if (!job.built) { if ((job.built = job.scene.step())) job.wait = job.scene.prepare(this.renderer); return; }
          if (job.wait && (job.wait = job.wait.filter(p => !p.isReady())).length && (job.frames = (job.frames ?? 0) + 1) < WAIT_FRAMES) return;
          url = job.scene.draw(this.renderer);
        } else if (job.shot === undefined) { job.shot = this.make(job.req); if (job.shot) job.wait = this.prepare(job.shot.obj); }
        if (job.wait && (job.wait = job.wait.filter(p => !p.isReady())).length && (job.frames = (job.frames ?? 0) + 1) < WAIT_FRAMES) return;
        if (job.shot) url = this.draw(job.req, job.shot);
      } catch (err) { console.warn('thumb failed', job.req, err); }
      job.scene?.dispose();
      this.queue.shift();
      job.resolve(url);
      if (heavy) break; // somebody, a house, a cart: one per frame
    }
  }

  /** Asks for the materials of `obj` as a small picture needs them, without waiting; what is not ready yet comes back. */
  private prepare(obj: THREE.Object3D): { isReady(): boolean }[] {
    const r = this.renderer, before = r.getRenderTarget(), shadows = r.shadowMap.enabled, out = new Set<{ isReady(): boolean }>();
    r.shadowMap.enabled = false;
    r.setRenderTarget(this.target(192));
    this.scene.add(obj);
    for (const m of r.compile(this.scene, this.cam)) {
      const p = (r.properties.get(m) as { currentProgram?: { isReady(): boolean } }).currentProgram;
      if (p && !p.isReady()) out.add(p);
    }
    keepPrograms(r); // (a picture's materials go with it)
    this.scene.remove(obj);
    r.setRenderTarget(before);
    r.shadowMap.enabled = shadows;
    return [...out];
  }

  private target(px: number): THREE.WebGLRenderTarget {
    let t = this.targets.get(px);
    if (!t) {
      t = new THREE.WebGLRenderTarget(px, px, { samples: 4, depthBuffer: true });
      t.texture.colorSpace = THREE.SRGBColorSpace;
      this.targets.set(px, t);
    }
    return t;
  }

  private make(req: ThumbRequest): Shot | null {
    let obj: THREE.Object3D, dispose: () => void;
    const look = new THREE.Vector3(), eye = new THREE.Vector3();
    const piece = req.kind === 'item' ? itemDef(req.item)?.outfit : undefined;
    const pair = req.kind === 'item' && piece?.slot === 'feet' ? shoePair(req.item, this.species) : null;
    if (pair) {
      // shoes are small under a big round body: the pair is shown alone, so its shape reads
      obj = pair;
      const b = new THREE.Box3().setFromObject(obj);
      const yaw = 0.62, pitch = 0.5;
      const fwd = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const up = new THREE.Vector3().crossVectors(fwd, right);
      const c = b.getCenter(new THREE.Vector3());
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      const corner = new THREE.Vector3();
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(c);
        const px = corner.dot(right), py = corner.dot(up);
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
      const r = Math.max(x1 - x0, y1 - y0, 0.05) * 0.5;
      look.copy(c).addScaledVector(right, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2);
      eye.copy(look).addScaledVector(fwd, (r / Math.tan((this.cam.fov * Math.PI) / 360)) * 1.3);
      dispose = () => pair.traverse(o => { const me = o as THREE.Mesh; if (me.isMesh) me.geometry.dispose(); });
    } else if (req.kind === 'item' && piece && piece.slot !== 'ride') {
      // an outfit piece, worn by the doll
      const doll: CritterLook = { species: this.species, ...DOLL };
      let bare = this.bare.get(this.species);
      const critter = new Critter(doll, { blob: false, shadows: false, seed: 2, bare: !!bare });
      const settle = (): void => { for (let i = 0; i < 12; i++) critter.update(1 / 30, 3.2); critter.root.updateMatrixWorld(true); };
      if (!bare) {
        settle();
        bare = partBoxes(critter.root);
        this.bare.set(this.species, bare);
      }
      wearParts(critter, { [piece.slot]: req.item });
      if (piece.slot === 'back') critter.tuckTail(); // (it would stand in front of what is shown)
      settle();
      obj = critter.root;
      const sc = critter.def.scale, hover = critter.def.hover ?? 0;
      const v = SLOT_VIEW[piece.slot];

      // the camera looks along -fwd; `right`/`up` span the picture
      const fwd = new THREE.Vector3(Math.sin(v.yaw) * Math.cos(v.pitch), Math.sin(v.pitch), Math.cos(v.yaw) * Math.cos(v.pitch));
      const right = new THREE.Vector3(Math.cos(v.yaw), 0, -Math.sin(v.yaw));
      const up = new THREE.Vector3().crossVectors(fwd, right);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, zSum = 0, zN = 0;
      const corner = new THREE.Vector3();
      const take = (b: THREE.Box3): void => {
        for (let i = 0; i < 8; i++) {
          corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z);
          const px = corner.dot(right), py = corner.dot(up);
          x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
          zSum += corner.dot(fwd); zN++;
        }
      };
      // the slot's usual spot on the body...
      const cy = ((v.y === 'head' ? DIM.neckY + critter.def.head.y : v.y) + (v.dy ?? 0) + hover) * sc;
      const r0 = v.r * sc;
      take(new THREE.Box3(new THREE.Vector3(v.x * sc - r0, cy - r0, -r0 * 0.5), new THREE.Vector3(v.x * sc + r0, cy + r0, r0 * 0.5)));
      // ...and every body part the piece changed (a tall hat, wings, a held umbrella)
      const dressed = partBoxes(critter.root);
      const eps = 0.006 * sc;
      dressed.forEach((box, key) => {
        if (box.isEmpty()) return;
        const was = bare!.get(key);
        const same = was && !was.isEmpty() && box.min.distanceTo(was.min) < eps && box.max.distanceTo(was.max) < eps;
        if (!same) take(box);
      });
      const r = Math.max(x1 - x0, y1 - y0) * 0.5;
      look.copy(right).multiplyScalar((x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2).addScaledVector(fwd, zN ? zSum / zN : 0);
      const d = (r / Math.tan((this.cam.fov * Math.PI) / 360)) * 1.1;
      eye.copy(look).addScaledVector(fwd, d);
      dispose = () => critter.dispose();
    } else if (req.kind === 'item' && pieceInfo(req.item)) {
      // a piece of furniture: its own model and colours, in a friendly 3/4 view
      const info = pieceInfo(req.item)!;
      const params: Record<string, string> = {};
      info.colors.forEach((c, i) => { params['c' + i] = c; });
      const m = buildModel(info.shape, params, rng(3));
      obj = modelObject(m, false);
      const b = new THREE.Box3().setFromObject(obj);
      const size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      const kind = info.spec.kind;
      // wall pieces face the camera; rugs are seen from high up so their shape reads
      const yaw = m.thumb?.yaw ?? (kind === 'wallhang' ? 0.32 : kind === 'rug' ? 0.4 : 0.55);
      const pitch = kind === 'wallhang' ? 0.14 : kind === 'rug' ? 1.0 : 0.45;
      const fwd = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      // frame the box as the camera sees it
      const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const up = new THREE.Vector3().crossVectors(fwd, right);
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      const corner = new THREE.Vector3();
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(c);
        const px = corner.dot(right), py = corner.dot(up);
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
      const r = Math.max(x1 - x0, y1 - y0, 0.2) * 0.5;
      look.copy(c).addScaledVector(right, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2);
      if (m.thumb?.y !== undefined) look.y = m.thumb.y;
      const d = (r / Math.tan((this.cam.fov * Math.PI) / 360)) * 1.16 * (m.thumb?.zoom ?? 1) + Math.max(size.x, size.z) * 0.3;
      eye.copy(look).addScaledVector(fwd, d);
      dispose = () => obj.traverse(o => { const me = o as THREE.Mesh; if (me.isMesh) me.geometry.dispose(); });
    } else if (req.kind === 'item' && styleOf(req.item)) {
      // a wallpaper, a floor or a garden's ground: a small rounded swatch of the pattern; a fence: a stretch of it
      const kind = roomItem(req.item)?.kind, wall = kind === 'wall', fence = kind === 'fence';
      const sw = fence ? fenceSample(styleOf(req.item)!) : swatch(wall ? 'wall' : kind === 'ground' ? 'ground' : 'floor', styleOf(req.item)!);
      obj = sw.obj;
      if (fence) { look.set(0, 0.24, 0); eye.set(Math.sin(0.42) * 5.3, 0.24 + 5.3 * Math.sin(0.3), Math.cos(0.42) * 5.3); }
      else if (wall) { look.set(0, 0.72, 0); eye.set(Math.sin(0.36) * 5.4, 0.72 + 5.4 * Math.sin(0.12), Math.cos(0.36) * 5.4); }
      else { look.set(0, 0.04, 0); eye.set(Math.sin(0.5) * 3.9, 3.9 * 1.05, Math.cos(0.5) * 3.9); }
      dispose = sw.dispose;
    } else if (req.kind === 'item') {
      const colors = itemColors(req.item);
      const params: Record<string, string> = {};
      colors.forEach((c, i) => { params['c' + i] = c; });
      const model = itemModel(req.item) ?? '?';
      const m = buildModel(model, params, rng(3));
      obj = modelObject(m, false);
      const b = new THREE.Box3().setFromObject(obj);
      const size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      const r = Math.max(size.x, size.y, size.z) * 0.5 || 0.3;
      look.set(c.x, m.thumb?.y ?? c.y, c.z);
      const d = (r / Math.tan((this.cam.fov * Math.PI) / 360)) * 1.28 * (m.thumb?.zoom ?? 1);
      const yaw = m.thumb?.yaw ?? 0.5;
      eye.set(look.x + Math.sin(yaw) * d * 0.92, look.y + d * 0.42, look.z + Math.cos(yaw) * d * 0.92);
      dispose = () => obj.traverse(o => { const me = o as THREE.Mesh; if (me.isMesh) me.geometry.dispose(); });
    } else if (req.kind === 'thing') {
      // a thing of the lessons, as big as it fits: measured by its own points, so round and thin things fill the frame too
      const many = (req.n ?? 1) > 1 || !!req.color, set = many ? this.art!.thingSet(req.is, req.n, req.color, false) : null;
      const t = many ? set?.first : this.art!.thingObject(req.is, { shadows: false });
      if (!t) return null;
      obj = set?.obj ?? t.obj; dispose = set?.dispose ?? t.dispose;
      const yaw = t.model.thumb?.yaw ?? 0.45, pitch = 0.26, fwd = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), up = new THREE.Vector3().crossVectors(fwd, right), v = new THREE.Vector3();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z1 = -Infinity;
      if (set && set.obj.children.length > 2) this.art!.asOnADie(set, right, up);
      obj.updateMatrixWorld(true);
      const measure = (from: number, to = Infinity): void => obj!.traverse(o => {
        const m = o as THREE.Mesh, P = m.isMesh ? m.geometry.getAttribute('position') : null;
        if (!P) return;
        for (let i = 0; i < P.count; i += 2) {
          v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld);
          const a = v.dot(right), b = v.dot(up);
          if (b < from || b > to) continue;
          x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); z1 = Math.max(z1, v.dot(fwd));
        }
      });
      measure(-Infinity);
      if (x0 > x1) return null;
      if (t.def.top) { const from = y1 - (y1 - y0) * t.def.top; x0 = y0 = Infinity; x1 = y1 = z1 = -Infinity; measure(from); }
      if (t.def.low) { const to = y0 + (y1 - y0) * t.def.low; x0 = y0 = Infinity; x1 = y1 = z1 = -Infinity; measure(-Infinity, to); }
      const r = Math.max(x1 - x0, y1 - y0) * 0.5 || 0.3;
      look.set(0, 0, 0).addScaledVector(right, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2);
      eye.copy(look).addScaledVector(fwd, (r / Math.tan((this.cam.fov * Math.PI) / 360)) * 1.08 * (t.model.thumb?.zoom ?? 1) + z1);
    } else if (req.kind === 'model') {
      // any model by its id, a little from above (its `thumb` says how near and from which side)
      const m = buildModel(req.model, {}, rng(3));
      obj = modelObject(m, false);
      const b = new THREE.Box3().setFromObject(obj), size = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      look.set(c.x, c.y, c.z);
      const d = ((Math.max(size.x, size.y, size.z * 0.8) * 0.5 || 0.3) / Math.tan((this.cam.fov * Math.PI) / 360)) * 1.2 * (m.thumb?.zoom ?? 1), yaw = m.thumb?.yaw ?? 0.4;
      eye.set(look.x + Math.sin(yaw) * d * 0.95, look.y + d * 0.24, look.z + Math.cos(yaw) * d * 0.95);
      dispose = () => obj.traverse(o => { const me = o as THREE.Mesh; if (me.isMesh) me.geometry.dispose(); });
    } else if (req.kind === 'book') {
      obj = coverModel(req.cover);
      const b = new THREE.Box3().setFromObject(obj), c = b.getCenter(new THREE.Vector3()), h = b.max.y - b.min.y;
      look.copy(c);
      const d = (h * 0.5 / Math.tan((this.cam.fov * Math.PI) / 360)) * 1.12;
      eye.set(c.x + d * 0.3, c.y + d * 0.1, c.z + d);
      dispose = () => obj.traverse(o => { const me = o as THREE.Mesh; if (me.isMesh) me.geometry.dispose(); });
    } else if (req.kind === 'house') {
      // a player's house, from the door's side; framed by the size of its `frame` stage, feet on the same line
      const mirror = req.variant ? -1 : 1;
      const at = (stage: number): THREE.Object3D => modelObject(buildModel('casita', { stage, roof: req.roof, variant: req.variant ?? 0, ...(req.door ? { door: req.door } : {}) }, rng(3)), false);
      const free = (o: THREE.Object3D): void => o.traverse(x => { const me = x as THREE.Mesh; if (me.isMesh) me.geometry.dispose(); });
      obj = at(req.stage);
      const ruler = req.frame !== undefined && req.frame !== req.stage ? at(req.frame) : obj;
      const b = new THREE.Box3().setFromObject(ruler);
      if (ruler !== obj) free(ruler);
      const yaw = -0.42 * mirror, pitch = 0.2;
      const fwd = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const up = new THREE.Vector3().crossVectors(fwd, right);
      const c = b.getCenter(new THREE.Vector3()), corner = new THREE.Vector3();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < 8; i++) {
        corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(c);
        const px = corner.dot(right), py = corner.dot(up);
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
      }
      const r = Math.max(x1 - x0, y1 - y0) * 0.5;
      // the feet near the bottom edge of the picture, whatever the height of the house
      look.copy(c).addScaledVector(right, (x0 + x1) / 2).addScaledVector(up, y0 + r);
      eye.copy(look).addScaledVector(fwd, (r / Math.tan((this.cam.fov * Math.PI) / 360)) * 1.06 + (b.max.z - b.min.z) * 0.3);
      dispose = () => free(obj);
    } else if (req.kind === 'gift') {
      // a roll of paper, a spool of ribbon, a bow, or the whole present: big in the frame
      obj = giftSample(req.part, req.look);
      obj.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(obj), size = b.getSize(new THREE.Vector3()), pitch = req.part === 'bow' ? 0.62 : req.part === 'paper' ? 0.3 : 0.36;
      b.getCenter(look);
      const fwd = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch));
      eye.copy(look).addScaledVector(fwd, (Math.max(size.x, size.y * Math.cos(pitch) + size.z * Math.sin(pitch)) * 0.55) / Math.tan((this.cam.fov * Math.PI) / 360) + size.z * 0.35);
      dispose = () => obj.traverse(o => { const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined; if (g && !g.userData.shared) g.dispose(); });
    } else if (req.kind === 'cart') {
      // a race cart, empty, seen from the front a little to one side
      const cart = new Cart(req.cart, false);
      cart.update(0, 0, 0, 0.3, false);
      obj = cart.root; obj.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(obj), size = b.getSize(new THREE.Vector3());
      b.getCenter(look);
      const fwd = new THREE.Vector3(Math.sin(0.72) * Math.cos(0.34), Math.sin(0.34), Math.cos(0.72) * Math.cos(0.34));
      eye.copy(look).addScaledVector(fwd, (Math.max(size.y, (size.x + size.z) * 0.62) * 0.56) / Math.tan((this.cam.fov * Math.PI) / 360));
      dispose = () => cart.dispose();
    } else if (req.kind === 'pet') {
      // a player's pet: its egg (with the cracks it has so far) or the little one, whole, with what it wears
      const pet = req.pet;
      if (pet.stage === 'egg') {
        const egg = buildEgg(pet.species, pet.grow);
        obj = egg.root;
        look.set(0, EGG_H * 0.5, 0);
        const d = 1.36;
        eye.set(Math.sin(0.32) * d, look.y + 0.2 * d, Math.cos(0.32) * d);
        dispose = () => egg.dispose();
      } else {
        const critter = new Critter(petLook(pet.species, pet.variant, pet.grow), { blob: false, shadows: false, seed: 2, scale: petScale(pet.grow), bare: true });
        wearParts(critter, pet.outfit);
        for (let i = 0; i < 12; i++) critter.update(1 / 30, 3.2);
        obj = critter.root;
        const sc = critter.def.scale * petScale(pet.grow);
        const hover = critter.def.hover ?? 0;
        look.set(0, (0.55 + hover) * sc, 0);
        const d = 3.5 * sc;
        eye.set(0.42 * d * 0.5, look.y + 0.14 * d, d);
        dispose = () => critter.dispose();
      }
    } else if (req.kind === 'picture') {
      return null; // (a scene draws itself: `pump`)
    } else if (req.kind === 'posing') {
      const critter = new Critter(req.avatar, { blob: false, shadows: false, seed: 2, bare: true }), worn: EquippedOutfit = { ...req.outfit };
      delete worn.ride;
      wearParts(critter, worn);
      if (req.mood) critter.wearFace(req.mood);
      const pose = req.act ?? req.pose, set = new THREE.Group();
      if (pose) strike(critter, pose); else for (let i = 0; i < 12; i++) critter.update(1 / 30, 3.2);
      if (req.act === 'sit') critter.root.rotation.y = -0.62; // (its legs, seen from the front, are two soles)
      const sign = req.act ? actSign(req.act, critter) : null;
      set.add(critter.root); if (sign) set.add(sign);
      if (req.act === 'lie') set.rotation.y = -0.95; // (from the front it is only a head)
      obj = set;
      const sc = critter.def.scale, up = critter.def.hover ?? 0, half = Math.tan((this.cam.fov * Math.PI) / 360);
      if (pose) {
        obj.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(obj), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
        // (what lies on the ground is looked at from a little higher)
        const d = (Math.max(s.x * 0.5, s.y * 0.5, 0.46 * sc) + (sign ? 0.035 * sc : 0)) / half + s.z * 0.24, high = pose === 'lie' || pose === 'sleep' ? 0.34 : 0.13;
        look.copy(c); eye.set(c.x + 0.1 * d, c.y + high * d, c.z + d);
      } else { look.set(0, (0.76 + up) * sc, 0); const d = 0.43 * sc / half; eye.set(0.05 * d, look.y + 0.05 * d, d); }
      dispose = () => { sign?.geometry.dispose(); critter.root.traverse(o => { if ((o as THREE.Mesh).isMesh && !(o as THREE.Mesh).geometry.userData.shared && o.parent === critter.root) (o as THREE.Mesh).geometry.dispose(); }); critter.dispose(); };
    } else {
      let avatar: CritterLook, outfit: EquippedOutfit | undefined;
      if (req.kind === 'npc') { const d = npcDef(req.npc); if (!d) return null; avatar = d.avatar; outfit = d.outfit; }
      else { avatar = req.avatar; outfit = req.outfit; }
      const critter = new Critter(avatar, { blob: false, shadows: false, seed: 2, bare: true });
      wearParts(critter, outfit);
      // a whole-body picture shows the character on its ride
      const ride = req.kind === 'avatar' && req.pose === 'full' ? rideOf(outfit, critter.def.scale, 1) : null;
      if (ride) { ride.show(); for (let i = 0; i < 8; i++) ride.update(1 / 30, 3 + i / 30, 0, 0, 0, 0.55, 0, true, null); seatOn(critter, ride, 0, 0, 0, 0.55, 1); }
      for (let i = 0; i < 12; i++) critter.update(1 / 30, 3.2);
      obj = critter.root;
      if (ride) { obj = new THREE.Group(); obj.add(critter.root, ride.group); }
      const sc = critter.def.scale;
      const bust = req.kind === 'npc' || req.pose !== 'full';
      const hover = critter.def.hover ?? 0;
      if (bust) { look.set(0, (0.7 + hover) * sc, 0); const d = 2.5 * sc; eye.set(0.5 * d * 0.5, look.y + 0.1 * d, d); }
      else { look.set(0, (0.52 + hover) * sc, 0); const d = 4.3 * sc; eye.set(0.42 * d * 0.5, look.y + 0.16 * d, d); }
      if (ride) {
        const b = new THREE.Box3().setFromObject(obj), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
        look.copy(c); const d = (Math.max(s.y * 0.5, s.x * 0.5) / Math.tan((this.cam.fov * Math.PI) / 360)) * 1.12 + s.z * 0.4; eye.set(c.x, c.y + 0.2 * d, c.z + d);
      }
      dispose = () => { critter.dispose(); ride?.dispose(); };
    }
    return { obj, look, eye, dispose };
  }

  private draw(req: ThumbRequest, { obj, look, eye, dispose }: Shot): string {
    const px = Math.round((('size' in req ? req.size : 0) || 96) * 2);
    this.scene.add(obj);
    this.cam.position.copy(eye); this.cam.lookAt(look); this.cam.updateMatrixWorld();

    const r = this.renderer, rt = this.target(px);
    const prevTarget = r.getRenderTarget(), prevClear = r.getClearColor(new THREE.Color()), prevAlpha = r.getClearAlpha(), prevShadow = r.shadowMap.enabled;
    const glow = FX.uGlow.value, rim = FX.uRim.value, rimC = FX.uRimColor.value.clone(), hole = FX.uHole.value.z, ultra = FX.uUltraOn.value;
    FX.uGlow.value = 0; FX.uRim.value = 0.55; FX.uRimColor.value.set(1, 1, 1); FX.uHole.value.z = 0; FX.uUltraOn.value = 0;
    r.shadowMap.enabled = false;
    r.setRenderTarget(rt);
    r.setClearColor(0x000000, 0);
    r.clear();
    r.render(this.scene, this.cam);
    const buf = new Uint8Array(px * px * 4);
    r.readRenderTargetPixels(rt, 0, 0, px, px, buf);
    r.setRenderTarget(prevTarget);
    r.setClearColor(prevClear, prevAlpha);
    r.shadowMap.enabled = prevShadow;
    FX.uGlow.value = glow; FX.uRim.value = rim; FX.uRimColor.value.copy(rimC); FX.uHole.value.z = hole; FX.uUltraOn.value = ultra;
    this.scene.remove(obj);
    dispose();

    const cv = this.canvas;
    cv.width = px; cv.height = px;
    const ctx = cv.getContext('2d')!;
    const img = ctx.createImageData(px, px);
    for (let y = 0; y < px; y++) {
      const src = (px - 1 - y) * px * 4, dst = y * px * 4;
      for (let x = 0; x < px * 4; x += 4) {
        const a = buf[src + x + 3];
        if (a === 0) continue;
        const k = 255 / a; // un-premultiply the anti-aliased edge
        img.data[dst + x] = Math.min(255, buf[src + x] * k);
        img.data[dst + x + 1] = Math.min(255, buf[src + x + 1] * k);
        img.data[dst + x + 2] = Math.min(255, buf[src + x + 2] * k);
        img.data[dst + x + 3] = a;
      }
    }
    if (this.isOutfit(req)) fadeCut(img, px);
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL('image/png');
  }

  dispose(): void {
    for (const job of this.queue) job.shot?.dispose();
    for (const t of this.targets.values()) t.dispose();
    this.targets.clear();
    this.cache.clear();
  }
}
