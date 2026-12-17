/**
 * Small PNG pictures of items, avatars and friends, rendered with the game's own renderer into an
 * off-screen target (so the UI shows exactly what the world shows). Queued: a couple per frame.
 */
import * as THREE from 'three';
import type { AnySpeciesId, CritterLook, EquippedOutfit, OutfitSlot } from '../../core/types';
import { itemColors, itemDef, itemModel, npcDef } from '../../data';
import type { ThumbRequest } from '../api';
import { Critter, DIM } from '../critter/rig';
import { FX } from '../kit/material';
import { rng } from '../kit/geo';
import { buildModel, modelObject } from '../models';
import { wearParts } from './actor';

interface Job { req: ThumbRequest; resolve: (url: string) => void }

/** The plush doll that models outfit pieces in the shop and the wardrobe: pale, so the piece pops. */
const DOLL = { fur: '#F1ECF8', belly: '#FFFFFF', accent: '#DDD3EE', eyes: 'dot' } as const;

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
  body: { x: 0, y: 0.3, r: 0.31, yaw: 0.45, pitch: 0.12 },
  back: { x: 0, y: 0.36, r: 0.33, yaw: Math.PI - 0.62, pitch: 0.14 },
  hand: { x: -0.2, y: 0.27, r: 0.25, yaw: -0.35, pitch: 0.1 },
  feet: { x: 0, y: 0.09, r: 0.2, yaw: 0.55, pitch: 0.36 },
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

  private isOutfit(req: ThumbRequest): boolean {
    return req.kind === 'item' && itemDef(req.item)?.kind === 'outfit';
  }

  request(req: ThumbRequest): Promise<string> {
    const key = JSON.stringify(req) + (this.isOutfit(req) ? '@' + this.species : '');
    let p = this.cache.get(key);
    if (!p) {
      p = new Promise<string>(resolve => this.queue.push({ req, resolve }));
      this.cache.set(key, p);
    }
    return p;
  }

  /** Render a few queued thumbnails (call once per frame before the main render). */
  pump(max = 2): void {
    for (let i = 0; i < max && this.queue.length; i++) {
      const job = this.queue.shift()!;
      let url = '';
      try { url = this.render(job.req); } catch (err) { console.warn('thumb failed', job.req, err); }
      job.resolve(url);
      if (this.isOutfit(job.req)) break; // a dressed doll is the heavy kind: one per frame
    }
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

  private render(req: ThumbRequest): string {
    const px = Math.round((req.size ?? 96) * 2);
    let obj: THREE.Object3D, dispose: () => void;
    const look = new THREE.Vector3(), eye = new THREE.Vector3();
    const piece = req.kind === 'item' ? itemDef(req.item)?.outfit : undefined;
    if (req.kind === 'item' && piece) {
      // an outfit piece, worn by the doll
      const doll: CritterLook = { species: this.species, ...DOLL };
      const critter = new Critter(doll, { blob: false, shadows: false, seed: 2 });
      const settle = (): void => { for (let i = 0; i < 12; i++) critter.update(1 / 30, 3.2); critter.root.updateMatrixWorld(true); };
      let bare = this.bare.get(this.species);
      if (!bare) {
        settle();
        bare = partBoxes(critter.root);
        this.bare.set(this.species, bare);
      }
      wearParts(critter, { [piece.slot]: req.item });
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
    } else {
      let avatar: CritterLook, outfit: EquippedOutfit | undefined;
      if (req.kind === 'npc') { const d = npcDef(req.npc); if (!d) return ''; avatar = d.avatar; outfit = d.outfit; }
      else { avatar = req.avatar; outfit = req.outfit; }
      const critter = new Critter(avatar, { blob: false, shadows: false, seed: 2 });
      wearParts(critter, outfit);
      for (let i = 0; i < 12; i++) critter.update(1 / 30, 3.2);
      obj = critter.root;
      const sc = critter.def.scale;
      const bust = req.kind === 'npc' || req.pose !== 'full';
      const hover = critter.def.hover ?? 0;
      if (bust) { look.set(0, (0.7 + hover) * sc, 0); const d = 2.5 * sc; eye.set(0.5 * d * 0.5, look.y + 0.1 * d, d); }
      else { look.set(0, (0.52 + hover) * sc, 0); const d = 4.3 * sc; eye.set(0.42 * d * 0.5, look.y + 0.16 * d, d); }
      dispose = () => critter.dispose();
    }
    this.scene.add(obj);
    this.cam.position.copy(eye); this.cam.lookAt(look); this.cam.updateMatrixWorld();

    const r = this.renderer, rt = this.target(px);
    const prevTarget = r.getRenderTarget(), prevClear = r.getClearColor(new THREE.Color()), prevAlpha = r.getClearAlpha(), prevShadow = r.shadowMap.enabled;
    const glow = FX.uGlow.value, rim = FX.uRim.value, rimC = FX.uRimColor.value.clone();
    FX.uGlow.value = 0; FX.uRim.value = 0.55; FX.uRimColor.value.set(1, 1, 1);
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
    FX.uGlow.value = glow; FX.uRim.value = rim; FX.uRimColor.value.copy(rimC);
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
    ctx.putImageData(img, 0, 0);
    return cv.toDataURL('image/png');
  }

  dispose(): void {
    for (const t of this.targets.values()) t.dispose();
    this.targets.clear();
    this.cache.clear();
  }
}
