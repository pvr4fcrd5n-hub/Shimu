/**
 * A 3D picture of a lesson (`PictureSpec`): the place, its things and its people, framed so that everything that is
 * said about it can be seen, and drawn once with the game's own renderer into an off-screen target. It is built in
 * small steps, one per frame, so the lesson never stops for it.
 */
import * as THREE from 'three';
import type { PictureActor, PictureSpec, PictureThing } from '../../core/types';
import { Geo, rng } from '../kit/geo';
import { FX, MAT } from '../kit/material';
import { clamp01 } from '../kit/math';
import { col, mix } from '../kit/palette';
import { keepPrograms } from '../render/programs';
import { actTurn, person, SEATS, type You } from './acts';
import { Kit, LIGHTS } from './kit';
import { buildMap } from './map';
import { buildPlace, type Place } from './places';
import { thingObject } from './things';

export interface PictureAsk {
  spec: PictureSpec;
  /** Size in pixels. */
  w: number; h: number;
  /** The player, when `who` is 'you'. */
  you?: You;
  /** Fewer details, for slow devices. */
  light?: boolean;
}

/** The distances of a picture are a little shorter than written, so everybody is bigger. */
const NEAR = 0.8;
const DEG = Math.PI / 180;
/** Seen from the front, thin and flat things show little: they stand a little turned. */
const LOOK: Record<string, number> = { log: 32, car: 38, van: 38, truck: 40, bus: 40, ship: 55, helicopter: 40, tractor: 40, bike: 62, train: 48, plane: 40, boat: 24, cow: 38, horse: 40, pig: 38, sheep: 36, goat: 38, deer: 38, dog: 32, cat: 28, fox: 36, wolf: 38, bear: 24, skunk: 40, duck: 34, goose: 36, hen: 36, rooster: 40, rabbit: 26, mouse: 34, turtle: 40, squirrel: 32, snail: 40, sofa: 0, bed: 0 };

interface Placed { obj: THREE.Object3D; is: string; top: THREE.Vector3; box: THREE.Box3; label?: string; people?: boolean; onto?: boolean; wall?: boolean }

const pageFont = (px: number, w = 700): string => `${w} ${px}px 'DynaPuff Variable', 'DynaPuff', ui-rounded, 'Trebuchet MS', sans-serif`;

export class PictureJob {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(30, 1.5, 0.5, 260);
  private kit: Kit;
  private place!: Place;
  private placed: Placed[] = [];
  private trash: (() => void)[] = [];
  /** What gives light. */
  private lamps: THREE.Object3D[] = [];
  private todo: (() => void)[] = [];
  private ray = new THREE.Raycaster();
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight;

  constructor(readonly ask: PictureAsk) {
    const { spec } = ask, L = LIGHTS[spec.time ?? 'day'];
    let seed = 7; for (const ch of spec.id) seed = (seed * 31 + ch.charCodeAt(0)) % 100003;
    this.kit = new Kit(rng(seed), L, spec.time ?? 'day', !ask.light);
    this.scene.fog = new THREE.Fog('#FFFFFF', 20, 80);
    this.hemi = new THREE.HemisphereLight(L.hemi[0], L.hemi[1], L.hemiI);
    this.sun = new THREE.DirectionalLight(L.sun, L.sunI);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(ask.light ? 1024 : 2048);
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.hemi, this.sun, this.sun.target);

    this.todo.push(() => {
      this.place = spec.place === 'map' ? buildMap(this.kit, spec) : buildPlace(this.kit, spec);
      this.scene.add(this.kit.finish());
      const b = this.place.bright ?? 1; this.hemi.intensity *= b; this.sun.intensity *= 1 + (b - 1) * 0.5;
      const f = this.scene.fog as THREE.Fog; f.color.copy(col(this.place.fog)); f.near = this.place.near; f.far = this.place.far;
    });
    const things = spec.things ?? [], cast = spec.cast ?? [];
    // what stands on the floor first, then what stands on it
    const late = (t: { on?: string }): boolean => !!t.on;
    for (const t of [...things.filter(x => !late(x)), ...things.filter(late)]) this.todo.push(() => this.thing(t));
    for (const a of cast) this.todo.push(() => this.actor(a));
    this.todo.push(() => this.frame());
  }

  /** One more piece of it; true when it is all there. */
  step(): boolean { this.todo.shift()?.(); return !this.todo.length; }

  private named(ref: string): Placed | undefined {
    const [is, n] = ref.split('#');
    return this.placed.filter(p => p.is === is)[Number(n ?? 1) - 1];
  }

  /** Where something ends up: over the floor, on a thing, or on the wall. */
  private spot(t: PictureThing | PictureActor, wall = false): { x: number; y: number; z: number; under?: Placed } {
    if (t.on) {
      const under = this.named(t.on);
      if (under) {
        const c = under.obj.position, x = c.x + t.x * NEAR, z = c.z + t.z * NEAR;
        this.ray.set(new THREE.Vector3(x, 9, z), new THREE.Vector3(0, -1, 0));
        const hit = this.ray.intersectObject(under.obj, true).find(h => (h.object as THREE.Mesh).visible);
        return { x, z, y: (hit?.point.y ?? under.box.max.y) + (t.y ?? 0), under };
      }
    }
    const x = t.x * (this.ask.spec.place === 'map' ? 1 : NEAR);
    if (wall) return { x, y: t.y ?? 1.7, z: (this.place.wall ?? -2.2) + 0.06 };
    // (the grass of a map is a step higher than its streets)
    if (this.ask.spec.place === 'map') return { x, y: t.y ?? (Math.abs(x) > 0.5 && Math.abs(t.z) > 0.5 ? 0.047 : 0), z: t.z };
    return { x, y: t.y ?? 0, z: t.z * 0.95 };
  }

  private keep(obj: THREE.Object3D, is: string, o: Partial<Placed>, y?: number): void {
    obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj);
    this.placed.push({ obj, is, box, top: new THREE.Vector3((box.min.x + box.max.x) / 2, y ?? box.max.y, (box.min.z + box.max.z) / 2), ...o });
  }

  private thing(t: PictureThing): void {
    const made = thingObject(t.is, { color: t.color, how: t.how, seed: 3 + this.placed.length });
    if (!made) return;
    const at = this.spot(t, made.def.wall), o = made.obj;
    // somebody sleeps in this bed: it is seen from its side
    const sleeper = t.is === 'bed' && this.ask.spec.cast?.some(c => c.does === 'sleep' && c.on?.startsWith('bed'));
    const turn = t.turn ?? (sleeper ? 90 : made.def.wall || this.ask.spec.place === 'map' ? 0 : (LOOK[t.is] ?? 0) * (t.x > 0.3 ? -1 : 1));
    o.position.set(at.x, at.y, at.z); o.rotation.y = turn * DEG;
    if (t.size) o.scale.multiplyScalar(t.size);
    this.scene.add(o); this.trash.push(made.dispose);
    if (made.def.lamp) this.lamps.push(o);
    this.keep(o, t.is, { label: t.label, onto: !!at.under, wall: made.def.wall });
  }

  private actor(a: PictureActor): void {
    const at = this.spot(a), seated = !!at.under && SEATS.has(at.under.is);
    const who = person({ who: a.who, does: a.does, holds: a.holds, seated, you: this.ask.you, seed: (this.placed.length * 0.37 + 0.13) % 1 });
    if (!who) return;
    const inBed = a.does === 'sleep' && at.under?.is === 'bed', turn = a.turn ?? (seated ? (at.under!.obj.rotation.y / DEG) : actTurn(a.does) * (a.x > 0.6 ? -1 : 1));
    who.root.position.set(at.x, at.y, at.z); who.root.rotation.y = turn * DEG;
    if (a.size) who.root.scale.setScalar(a.size);
    if (inBed) this.tuckIn(who.root, at.under!);
    this.scene.add(who.root); this.trash.push(who.dispose);
    if (who.lamp) this.lamps.push(who.lamp);
    this.keep(who.root, a.who, { label: a.label, people: true, onto: !!at.under });
    // its name goes over its head, not over the kite it flies
    if (a.label && !inBed) { const b = new THREE.Box3().setFromObject(a.does === 'catch' ? who.root : who.critter.root); this.placed[this.placed.length - 1]!.top.set(at.x, b.max.y, at.z); }
  }

  /** On its side in the bed, its face to us and its head on the pillow, under a quilt. */
  private tuckIn(o: THREE.Object3D, bed: Placed): void {
    const yaw = bed.obj.rotation.y, px = -Math.sin(yaw), pz = -Math.cos(yaw), a = Math.atan2(-px, -pz), flip = Math.cos(a) - Math.sin(a) >= -1e-6, B = bed.obj.position;
    this.ray.set(new THREE.Vector3(B.x, 9, B.z), new THREE.Vector3(0, -1, 0));
    const y = this.ray.intersectObject(bed.obj, true)[0]?.point.y ?? 0.4;
    o.rotation.set(0, flip ? a + Math.PI / 2 : a - Math.PI / 2, flip ? -Math.PI / 2 : Math.PI / 2, 'YXZ');
    o.position.set(B.x - px * 0.36, y + 0.25, B.z - pz * 0.36);
    // the quilt: over it up to the chin, with its hem turned back
    const g = new Geo(), hem = 0.06;
    g.ball(1, { at: [0, 0, 0.45], s: [0.45, 0.33, 0.45], c: { fn: (p, n) => mix('#7FC4EA', '#C5E8FA', clamp01(n.y * 0.7 + 0.3)).lerp(col('#FFFFFF'), Math.sin(p.x * 21) * Math.sin(p.z * 19) > 0.72 ? 0.55 : 0) } }, 40);
    g.tube([[-0.44, 0.01, hem + 0.2], [-0.36, 0.19, hem + 0.07], [0, 0.31, hem], [0.36, 0.19, hem + 0.07], [0.44, 0.01, hem + 0.2]], 0.05, { c: { y: ['#E9F6FD', '#FFFFFF'] } }, 26, 10);
    const m = new THREE.Mesh(g.build(), MAT.soft); m.castShadow = m.receiveShadow = true;
    m.position.set(B.x, y, B.z); m.rotation.y = yaw; this.scene.add(m); this.trash.push(() => m.geometry.dispose());
  }

  /** The camera: from the front, as near as everything fits, with a little more sky than floor. */
  private frame(): void {
    const { spec, w, h } = this.ask, v = spec.view ?? {}, cam = this.camera, map = spec.place === 'map';
    cam.aspect = w / h; cam.fov = map ? 26 : 30; cam.updateProjectionMatrix();
    const pitch = (v.high ?? this.place.high) * DEG, dir = new THREE.Vector3(0, Math.sin(pitch), Math.cos(pitch));
    // what has to be in the picture: people and small things whole, of a tall tree its lower part
    const pts: THREE.Vector3[] = [];
    for (const p of this.placed) {
      const top = p.people || p.onto || p.wall ? p.box.max.y + (p.label ? 0.42 : 0.08) : Math.min(p.box.max.y + (p.label ? 0.42 : 0.05), 2.5);
      for (const x of [p.box.min.x, p.box.max.x]) for (const z of [p.box.min.z, p.box.max.z]) for (const y of [Math.min(p.box.min.y, top), top]) pts.push(new THREE.Vector3(x, y, z));
    }
    const S = this.place.sign; if (S) for (const s of [-1, 1]) pts.push(new THREE.Vector3((S.at ?? 0) + s * S.x, S.y, S.z));
    if (map) for (const s of [-1, 1]) pts.push(new THREE.Vector3(s * 5.2, 0, 3.1), new THREE.Vector3(s * 5.2, 0.1, -3.1));
    if (!pts.length) pts.push(new THREE.Vector3(-2, 0, 0), new THREE.Vector3(2, 1.6, 0));
    const target = new THREE.Vector3(0, 0.7, 0), tan = Math.tan((cam.fov * DEG) / 2), q = new THREE.Vector3();
    let dist = 9;
    const put = (): void => { cam.position.copy(target).addScaledVector(dir, dist); cam.lookAt(target); cam.updateMatrixWorld(); };
    for (let i = 0; i < 9; i++) {
      put();
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (const p of pts) { q.copy(p).project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
      // margins: a little floor below, more air above
      const right = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3().crossVectors(dir, right);
      const L = map ? -0.97 : -0.93, R = -L, B = map ? -0.93 : -0.86, T = map ? 0.93 : S && S.at === undefined ? 0.95 : 0.76, k = Math.max((x1 - x0) / (R - L), (y1 - y0) / (T - B));
      target.addScaledVector(right, ((x0 + x1) / 2 - (L + R) / 2) * tan * cam.aspect * dist);
      // what is low and wide stands on the lower part, with the air over it
      const mid = map || (S && S.at === undefined) ? (B + T) / 2 : B + Math.max(0, T - B - (y1 - y0)) * 0.3 + (y1 - y0) / 2;
      target.addScaledVector(up, ((y0 + y1) / 2 - mid) * tan * dist);
      dist = Math.max(dist * k, map ? 6 : 5.4);
    }
    dist /= v.zoom ?? 1;
    if (v.x !== undefined) target.x = v.x * (map ? 1 : NEAR);
    if (v.y !== undefined) target.y = v.y;
    if (v.z !== undefined) target.z = v.z;
    put();
    // the camera is never under the ground
    if (cam.position.y < 0.5) { cam.position.y = 0.5; cam.lookAt(target); }
    if (spec.time === 'night') for (const l of this.lamps) this.halo(l);
    const L = LIGHTS[spec.time ?? 'day'], el = L.el * DEG, az = L.az * DEG, r = Math.min(12, dist * tan * cam.aspect + 2.4), s = this.sun;
    s.target.position.set(target.x, 0, 0); s.position.set(target.x + Math.sin(az) * Math.cos(el) * 30, Math.sin(el) * 30, Math.cos(az) * Math.cos(el) * 30);
    const c = s.shadow.camera; c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 1; c.far = 70; c.updateProjectionMatrix();
    s.target.updateMatrixWorld();
  }

  /** The warm light round a lamp in the night, facing us. */
  private halo(lamp: THREE.Object3D): void {
    lamp.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(lamp), c = box.getCenter(new THREE.Vector3()), R = 1.05, n = 48, rings = 10, g = new Geo();
    c.y -= (box.max.y - box.min.y) * 0.13;
    const disc = new THREE.RingGeometry(0.0001, R, n, rings);
    g.add(disc, { c: { fn: p => { const k = 1 - Math.min(1, Math.hypot(p.x, p.y) / R); return mix('#000000', '#FFAE57', k ** 2.2 * 0.62); } } });
    const m = new THREE.Mesh(g.build(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false }));
    m.position.copy(c).addScaledVector(this.camera.position.clone().sub(c).normalize(), 0.24); m.quaternion.copy(this.camera.quaternion);
    this.scene.add(m); this.trash.push(() => { m.geometry.dispose(); (m.material as THREE.Material).dispose(); });
  }

  /** Draws it. The renderer is left as it was. */
  draw(r: THREE.WebGLRenderer): string {
    const { w, h, spec } = this.ask, L = LIGHTS[spec.time ?? 'day'];
    const rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, depthBuffer: true });
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    const buf = new Uint8Array(w * h * 4);
    this.within(r, rt, () => {
      FX.uGlow.value = L.glow; FX.uRim.value = L.rimI; FX.uRimColor.value.set(L.rim); FX.uTime.value = 1.7;
      r.clear(); r.render(this.scene, this.camera);
      r.readRenderTargetPixels(rt, 0, 0, w, h, buf);
    });
    rt.dispose(); this.sun.shadow.map?.dispose();
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d')!, img = c.createImageData(w, h), row = w * 4;
    for (let y = 0; y < h; y++) img.data.set(buf.subarray((h - 1 - y) * row, (h - y) * row), y * row);
    for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
    c.putImageData(img, 0, 0);
    this.labels(c);
    return cv.toDataURL('image/jpeg', 0.92);
  }

  /** Asks for the materials it needs, without waiting; what is not ready yet comes back. */
  prepare(r: THREE.WebGLRenderer): { isReady(): boolean }[] {
    const rt = new THREE.WebGLRenderTarget(8, 8, { samples: 4 }), out = new Set<{ isReady(): boolean }>();
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    this.within(r, rt, () => {
      for (const m of r.compile(this.scene, this.camera)) {
        const p = (r.properties.get(m) as { currentProgram?: { isReady(): boolean } }).currentProgram;
        if (p && !p.isReady()) out.add(p);
      }
      keepPrograms(r);
    });
    rt.dispose();
    return [...out];
  }

  private within(r: THREE.WebGLRenderer, rt: THREE.WebGLRenderTarget, f: () => void): void {
    const target = r.getRenderTarget(), clear = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha(), shadows = r.shadowMap.enabled, always = r.shadowMap.autoUpdate;
    const fx = { glow: FX.uGlow.value, rim: FX.uRim.value, rimC: FX.uRimColor.value.clone(), hole: FX.uHole.value.z, ultra: FX.uUltraOn.value, time: FX.uTime.value };
    FX.uHole.value.z = 0; FX.uUltraOn.value = 0;
    r.shadowMap.enabled = true; r.shadowMap.autoUpdate = true; r.setRenderTarget(rt); r.setClearColor((this.scene.fog as THREE.Fog).color, 1);
    try { f(); } finally {
      r.setRenderTarget(target); r.setClearColor(clear, alpha); r.shadowMap.enabled = shadows; r.shadowMap.autoUpdate = always;
      FX.uGlow.value = fx.glow; FX.uRim.value = fx.rim; FX.uRimColor.value.copy(fx.rimC); FX.uHole.value.z = fx.hole; FX.uUltraOn.value = fx.ultra; FX.uTime.value = fx.time;
    }
  }

  /**
   * The little signs over things and people: none covers another, nor a face, nor the roof of another building. On a map
   * the houses of the front row have theirs on the grass before them, so the street between the rows is clear.
   */
  private labels(c: CanvasRenderingContext2D): void {
    const { w, h, spec } = this.ask, map = spec.place === 'map', px = Math.max(15, Math.round(h * (map ? 0.056 : 0.066))), q = new THREE.Vector3(), tip = px * 0.4;
    const flat = (x: number, y: number, z: number): [number, number] => { q.set(x, y, z).project(this.camera); return [((q.x + 1) / 2) * w, ((1 - q.y) / 2) * h]; };
    type Rect = [x0: number, y0: number, x1: number, y1: number];
    const over = (a: Rect, b: Rect): number => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
    // what a sign should leave free: the upper half of everybody and of every building
    const seen = this.placed.filter(p => p.people || p.label).map(p => {
      const at = [p.box.min.x, p.box.max.x].flatMap(x => [p.box.min.z, p.box.max.z].flatMap(z => [p.box.min.y, p.box.max.y].map(y => flat(x, y, z)))), xs = at.map(a => a[0]), ys = at.map(a => a[1]), y0 = Math.min(...ys);
      return { p, r: [Math.min(...xs), y0, Math.max(...xs), y0 + (Math.max(...ys) - y0) * (map ? 0.8 : 0.5)] as Rect };
    });
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.font = pageFont(px);
    const list = this.placed.filter(p => p.label).map(p => {
      const down = map && !p.people && p.obj.position.z > 0, [tx, ty] = down ? flat(p.obj.position.x, 0.04, p.box.max.z) : flat(p.top.x, p.top.y, p.top.z);
      const lines = map ? p.label!.split(' ') : [p.label!], lh = px * 1.06, bw = Math.max(...lines.map(l => c.measureText(l).width), px * 0.7) + px * (map ? 0.62 : 0.95), bh = lh * lines.length + px * 0.44;
      return { p, down, tx, ty, lines, lh, bw, bh, x: tx, y: 0 };
    });
    type Sign = (typeof list)[number];
    const rect = (l: Sign, x = l.x, y = l.y, m = 0): Rect => [x - l.bw / 2 - m, y - l.bh / 2 - m, x + l.bw / 2 + m, y + l.bh / 2 + m];
    const at = (l: Sign, k: number): number => l.ty + (l.down ? 1 : -1) * (tip + l.bh / 2 + px * 0.1 + k * px * 0.35);
    for (const l of list) l.y = at(l, 0);
    for (let turn = 0; turn < 5; turn++) for (const l of list) {
      let best = Infinity, bx = l.x, by = l.y;
      for (let k = 0; k <= 9; k++) for (const d of [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3, 0.4, -0.4]) {
        const x = Math.min(w - l.bw / 2 - 5, Math.max(l.bw / 2 + 5, l.tx + d * l.bw)), y = at(l, k), r = rect(l, x, y);
        let cost = k * px * 0.3 + Math.abs(x - l.tx) * 0.35 + (Math.max(0, 4 - r[1]) + Math.max(0, r[3] - h + 4)) * 60;
        for (const o of list) if (o !== l) cost += over(rect(l, x, y, 3), rect(o)) * 0.9;
        for (const o of seen) if (o.p !== l.p) cost += over(r, o.r) * (map ? 0.02 : 0.05);
        if (cost < best) { best = cost; bx = x; by = y; }
      }
      l.x = bx; l.y = by;
    }
    const paint = (l: Sign): void => {
      const [L, T, R, B] = rect(l), rr = Math.min(l.bh * 0.42, px * 0.6), tx = Math.min(R - rr - tip * 0.6, Math.max(L + rr + tip * 0.6, l.tx)), end = l.down ? Math.min(T - tip, l.ty + px * 0.05) : Math.max(B + tip, l.ty - px * 0.1);
      c.beginPath();
      c.moveTo(L + rr, T); c.arcTo(R, T, R, B, rr); c.arcTo(R, B, L, B, rr); c.arcTo(L, B, L, T, rr); c.arcTo(L, T, R, T, rr); c.closePath();
      if (l.down) { c.moveTo(tx - tip * 0.75, T + 1); c.lineTo(tx, end); c.lineTo(tx + tip * 0.75, T + 1); } else { c.moveTo(tx + tip * 0.75, B - 1); c.lineTo(tx, end); c.lineTo(tx - tip * 0.75, B - 1); }
      c.closePath(); c.fill();
    };
    for (const l of list) {
      c.save(); c.shadowColor = 'rgba(70,50,110,.32)'; c.shadowBlur = px * 0.4; c.shadowOffsetY = px * 0.12; c.fillStyle = '#FFFDF6'; paint(l); c.restore();
    }
    for (const l of list) {
      c.fillStyle = '#FFFDF6'; paint(l); c.fillStyle = '#5B4C7A';
      l.lines.forEach((s, i) => c.fillText(s, l.x, l.y + (i - (l.lines.length - 1) / 2) * l.lh + px * 0.05));
    }
  }

  dispose(): void { for (const f of this.trash) f(); this.trash.length = 0; this.kit.dispose(); }
}
