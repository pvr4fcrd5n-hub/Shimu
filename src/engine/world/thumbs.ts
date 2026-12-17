/**
 * Small PNG pictures of items, avatars and friends, rendered with the game's own renderer into an
 * off-screen target (so the UI shows exactly what the world shows). Queued: a couple per frame.
 */
import * as THREE from 'three';
import type { CritterLook, EquippedOutfit } from '../../core/types';
import { itemColors, itemModel, npcDef } from '../../data';
import type { ThumbRequest } from '../api';
import { Critter } from '../critter/rig';
import { FX } from '../kit/material';
import { rng } from '../kit/geo';
import { buildModel, modelObject } from '../models';
import { wearParts } from './actor';

interface Job { req: ThumbRequest; resolve: (url: string) => void }

export class Thumbs {
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(24, 1, 0.05, 60);
  private targets = new Map<number, THREE.WebGLRenderTarget>();
  private cache = new Map<string, Promise<string>>();
  private queue: Job[] = [];
  private canvas = document.createElement('canvas');

  constructor(private renderer: THREE.WebGLRenderer) {
    this.scene.add(new THREE.HemisphereLight('#E4EEFF', '#FBE6C4', 1.95));
    const sun = new THREE.DirectionalLight('#FFF5E0', 1.5);
    sun.position.set(-3, 6, 5);
    this.scene.add(sun);
  }

  request(req: ThumbRequest): Promise<string> {
    const key = JSON.stringify(req);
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
    if (req.kind === 'item') {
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
