/**
 * Modo foto ('photo' mode): the player and whoever was invited, in a row that always faces the camera.
 *
 *  - The row stands round one point of the ground with room about it, so a finger can take the camera all the
 *    way round: they turn with it, and what changes is what there is behind them.
 *  - Everybody in the photo is drawn by this scene, fine enough to be looked at from near. Those who walk about on
 *    the island are out of sight meanwhile (`hides`), and so is whoever would stand in the way.
 *  - `near` (0 … 1) goes from the whole place, with the group small in it, to the player's face.
 *
 * The rules (who can be invited, what is kept of a photo) live in the screen; the picture is taken by the world.
 */
import * as THREE from 'three';
import type { CritterLook, EquippedOutfit } from '../../core/types';
import { npcDef } from '../../data';
import type { Feel } from '../../data/campaign/types';
import type { ChatAct } from '../../data/schema';
import { petLook } from '../../data/pets';
import type { PhotoGuest, PhotoPose, PhotoSet } from '../api';
import { Critter, type EmoteId } from '../critter/rig';
import { Geo } from '../kit/geo';
import { MAT } from '../kit/material';
import { angleDelta, clamp, clamp01, damp, lerp, smoothstep, TAU } from '../kit/math';
import { makeSprite, type Sprite } from '../story/sprite';
import { wearParts } from './actor';
import type { Particles } from './fx';
import type { Island } from './island';
import { petScale } from './pet';

const EMOTE: Record<PhotoPose, EmoteId> = {
  smile: 'pSmile', wave: 'pWave', heart: 'pHeart', star: 'pStar', jump: 'pJump', fly: 'pFly', hug: 'pHug', dance: 'dance',
  sit: 'sit', lie: 'pLie', think: 'think', shy: 'pShy', sleep: 'sleep', view: 'pView',
};
/** A tap on somebody goes through these, in this order. */
export const POSES: readonly PhotoPose[] = ['smile', 'wave', 'heart', 'star', 'jump', 'hug', 'dance', 'fly', 'sit', 'lie', 'shy', 'think', 'sleep', 'view'];
/** What a pose does to the room somebody takes: times its height, how far up it goes, how much wider it is on each side. */
const SHAPE: Record<PhotoPose, readonly [tall: number, up: number, wide: number]> = {
  smile: [1, 0, 0.05], wave: [1, 0.02, 0.09], heart: [1, 0, 0.03], star: [1, 0.42, 0.26], jump: [1.08, 0.5, 0.14], fly: [0.72, 0.42, 0.3], hug: [1, 0, -0.06],
  dance: [1, 0.05, 0.16], sit: [0.88, 0, 0.05], lie: [0.66, 0, 0.02], think: [1, 0, 0.04], shy: [1, 0, 0], sleep: [0.86, 0, 0.05], view: [1, 0, 0.04],
};
/** Lumi has no legs to jump with: how a pose feels. */
const FEEL: Record<PhotoPose, Feel> = {
  smile: 'happy', wave: 'happy', heart: 'proud', star: 'cheer', jump: 'cheer', fly: 'cheer', hug: 'happy', dance: 'cheer', sit: 'happy', lie: 'happy', think: 'think', shy: 'shy', sleep: 'sleepy', view: 'wow',
};
/** Poses with a gaze of their own: the others look into the camera. */
const AWAY = new Set<PhotoPose>(['fly', 'lie', 'think', 'sleep', 'view']);

/** The heart held in both paws. */
function heldHeart(): THREE.Mesh {
  const h = new THREE.Mesh(new Geo().heart(0.27, 0.085, { c: { y: ['#F2568A', '#FF9CC0'] }, glow: 0.12 }).build(), MAT.soft);
  h.castShadow = true; h.position.set(0, 0.36, 0.315);
  return h;
}

/** An arrow that goes round somebody's feet, for what turns. */
function turnArrow(): THREE.Mesh {
  const g = new Geo(), R = 0.46, c = '#FFB84D', from = 1.95, to = 6.72, n = 22, tip = to + 0.34;
  for (let i = 0; i < n; i++) {
    const a = from + ((to - from) * (i + 0.5)) / n;
    g.capsule(0.03, 0.075, { at: [Math.sin(a) * R, 0, Math.cos(a) * R], rot: [0, a, Math.PI / 2], c }, 8);
  }
  g.cone(0.085, 0.17, { at: [Math.sin(tip - 0.12) * R, 0, Math.cos(tip - 0.12) * R], rot: [0, tip - 0.12, -Math.PI / 2], c }, 12);
  const m = new THREE.Mesh(g.build(), MAT.soft); m.position.y = 0.05;
  return m;
}

/** Somebody at the best moment of a pose, turned as the camera would see them (for the small pictures of the buttons). */
export function strike(c: Critter, pose: PhotoPose | ChatAct): void {
  if (pose === 'turn') { // half way round, with an arrow that goes on
    c.play('pStar', { hold: true });
    for (let i = 0; i < 50; i++) c.update(1 / 30, 1.4 + i / 30);
    c.still(3.1); c.root.rotation.y = -0.85; c.root.add(turnArrow());
    return;
  }
  const p: PhotoPose | null = pose === 'hide' || pose === 'hands_up' ? null : pose;
  c.play(pose === 'hide' ? 'peek' : p === null ? 'cheer' : p === 'hug' ? 'pHugMe' : EMOTE[p], { hold: true });
  if (p === 'heart') c.root.add(heldHeart());
  // ("hands up" is a moment of the cheer, on the ground)
  for (let i = 0, n = pose === 'hands_up' ? 12 : 50; i < n; i++) c.update(1 / 30, 1.4 + i / 30);
  c.still(3.1);
  c.root.rotation.y = p === 'view' ? 2.5 : p === 'fly' ? 0.5 : 0;
}

type Kind = 'me' | 'friend' | 'pet' | 'lumi';
/** Somebody's place in the row: metres to the right of its middle, and towards the camera. */
export interface Place { x: number; z: number }
/** What the row has to know of somebody. `half` = half of how wide the body is. */
export interface Body { kind: Kind; half: number; tall: number; pose: PhotoPose }

interface Member extends Body {
  id: string; key: string;
  critter: Critter | null; sprite: Sprite | null;
  heart: THREE.Mesh | null;
  /** What it is doing (a hug alone is another thing than a hug with somebody beside). */
  doing: EmoteId | null;
  /** Its place now, eased towards where it should be, and how much of it is there already (it pops in). */
  at: Place; to: Place; born: number;
  y: number; turn: number;
}

/**
 * Where each of them stands, in the order they were given (the player first): the player in the middle, friends to
 * the right and to the left of them in turn, pets before the gaps, Lumi over a shoulder. Pure: see tests/app/photo_people.test.ts.
 */
export function rowOf(cast: readonly Body[]): Place[] {
  const out: Place[] = cast.map(() => ({ x: 0, z: 0 }));
  const row: number[] = [];
  let turn = 0;
  cast.forEach((m, i) => { if (m.kind === 'me') row.push(i); else if (m.kind === 'friend') { if (turn++ % 2) row.unshift(i); else row.push(i); } });
  let x = 0;
  row.forEach((i, j) => {
    if (j) {
      const a = cast[row[j - 1]!]!, b = cast[i]!, close = a.pose === 'hug' && b.pose === 'hug';
      x += a.half + b.half + (close ? -0.1 : 0.05 + Math.max(0, SHAPE[a.pose][2]) + Math.max(0, SHAPE[b.pose][2]));
    }
    out[i]!.x = x;
  });
  const mid = x / 2;
  // a shallow curve, open to the camera
  for (const i of row) { const p = out[i]!; p.x -= mid; p.z = 0.05 * p.x * p.x; }
  // pets: before the gap beside the player first, then before the other gaps, then at the ends
  const me = row.findIndex(i => cast[i]!.kind === 'me'), slots: Place[] = [], gaps = row.slice(1).map((i, j) => ({ j, x: (out[i]!.x + out[row[j]!]!.x) / 2 }));
  gaps.sort((a, b) => Math.abs(a.j + 0.5 - me) - Math.abs(b.j + 0.5 - me));
  for (const g of gaps) slots.push({ x: g.x, z: 0.52 });
  const edge = (s: number): Place => { const i = s > 0 ? row[row.length - 1]! : row[0]!, m = cast[i]!; return { x: out[i]!.x + s * (m.half + Math.max(0, SHAPE[m.pose][2])), z: 0.3 }; };
  let k = 0;
  cast.forEach((m, i) => {
    if (m.kind !== 'pet') return;
    const s = slots[k++];
    if (s) { out[i] = { ...s }; return; }
    const side = (k - slots.length) % 2 ? 1 : -1, n = Math.ceil((k - slots.length) / 2), e = edge(side);
    out[i] = { x: e.x + side * (m.half + 0.04 + (n - 1) * 0.5), z: e.z };
  });
  // Lumi: at the free side of the player, or over the gap beside them
  cast.forEach((m, i) => {
    if (m.kind !== 'lumi') return;
    const own = out[row[me]!]!, next = row[me - 1] !== undefined ? out[row[me - 1]!]! : null;
    out[i] = next ? { x: (own.x + next.x) / 2, z: 0.05 } : { x: own.x - cast[row[me]!]!.half - 0.24 - Math.max(0, SHAPE[cast[row[me]!]!.pose][2]), z: 0.12 };
  });
  return out;
}

/** What has to be inside the photo: from left to right, and how high. */
export function sizeOf(cast: readonly Body[], at: readonly Place[]): { left: number; right: number; high: number } {
  let left = Infinity, right = -Infinity, high = 0;
  cast.forEach((m, i) => {
    const [tall, up, wide] = SHAPE[m.pose], w = m.half + Math.max(0, m.kind === 'lumi' ? 0 : wide);
    left = Math.min(left, at[i]!.x - w); right = Math.max(right, at[i]!.x + w);
    high = Math.max(high, m.kind === 'lumi' ? m.tall : m.tall * tall + up);
  });
  return { left, right, high };
}

/** An open place near a point, with room for the row on every side: the nearest that is good enough. */
function roomy(isl: Island, x: number, z: number, r: number): [number, number] {
  let best: [number, number] = [x, z], most = -Infinity;
  for (let ring = 0; ring <= 4; ring++) {
    const d = ring * 0.55, n = ring ? 10 : 1;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + ring * 0.31, cx = x + Math.sin(a) * d, cz = z + Math.cos(a) * d;
      if (!isl.nav.open(cx, cz)) continue;
      const y = isl.heightAt(cx, cz);
      let ok = 0;
      for (let j = 0; j < 12; j++) for (const q of [0.55, 1]) {
        const b = (j / 12) * TAU, px = cx + Math.sin(b) * r * q, pz = cz + Math.cos(b) * r * q;
        if (isl.nav.open(px, pz) && Math.abs(isl.heightAt(px, pz) - y) < 0.35) ok++;
      }
      const score = ok / 24 - d * 0.05;
      if (score > most) { most = score; best = [cx, cz]; }
    }
    if (most > 0.96 - d * 0.05) break;
  }
  return best;
}

const _v = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const _box = new THREE.Box3(), UP = new THREE.Vector3(0, 1, 0);

export class PhotoShoot {
  readonly group = new THREE.Group();
  active = false;
  /** Where the camera looks from (rad, 0 = from the south), and how much more from above than usual. */
  yaw = 0;
  private tilt = 0;
  private near = 0.42; private nearTo = 0.42;
  private set: PhotoSet = { pose: 'smile', face: 'auto', guests: [], hour: null };
  private cast: Member[] = [];
  private me: { look: CritterLook; outfit: EquippedOutfit; grow: number } | null = null;
  private isl: Island | null = null;
  /** The middle of the row, eased (it moves when somebody comes in and needs room). */
  private mid = new THREE.Vector3(); private midTo = new THREE.Vector2();
  private size = { left: -0.5, right: 0.5, high: 1.1 };
  /** The player's face, eased; and where it is at the best moment of the pose (from their feet; null = to be looked at again). */
  private face = new THREE.Vector3(); private faced = false; private faceBest: THREE.Vector3 | null = null;
  private hourNow: number | null = null;
  /** Seconds since it began: the camera glides down at first, and follows the finger at once later. */
  private t = 0;
  private detail = 1;

  constructor(private fx: Particles) { this.group.visible = false; }

  /** Before the mode begins or during it. */
  setSet(set: PhotoSet): void {
    const again = set.pose !== this.set.pose;
    this.set = set;
    if (this.active) this.gather(again);
  }

  enter(isl: Island, p: { x: number; y: number; z: number; yaw: number; grow: number }, look: CritterLook, outfit: EquippedOutfit, camYaw: number, fine: boolean): void {
    this.active = true; this.isl = isl; this.t = 0; this.detail = fine ? 1 : 0.75;
    this.me = { look, outfit, grow: p.grow };
    this.tilt = 0; this.near = this.nearTo = 0.42; this.faced = false; this.faceBest = null; this.hourNow = null;
    this.mid.set(p.x, p.y, p.z); this.midTo.set(p.x, p.z);
    this.gather(true);
    this.mid.set(this.midTo.x, isl.heightAt(this.midTo.x, this.midTo.y), this.midTo.y);
    // from where they are best seen, not far from where the camera was
    let least = Infinity;
    for (const d of [0, 0.4, -0.4, 0.8, -0.8, 1.25, -1.25, 1.8, -1.8]) {
      const yaw = camYaw + d, D = 5.4, cx = this.mid.x + Math.sin(yaw) * D, cz = this.mid.z + Math.cos(yaw) * D, cy = this.mid.y + 1.5;
      const cost = isl.blockedView(cx, cy, cz, this.mid.x, this.mid.y + 0.7, this.mid.z, true) + Math.max(0, isl.heightAt(cx, cz) - this.mid.y - 0.8) * 1.5 + Math.abs(d) * 0.16;
      if (cost < least) { least = cost; this.yaw = yaw; }
    }
    // the player starts from where they were standing
    const m = this.cast[0]!, dx = p.x - this.mid.x, dz = p.z - this.mid.z;
    m.at = { x: dx * Math.cos(camYaw) - dz * Math.sin(camYaw), z: dx * Math.sin(camYaw) + dz * Math.cos(camYaw) }; m.born = 1; m.turn = angleDelta(camYaw, p.yaw);
    this.group.visible = true;
  }

  exit(): void {
    if (!this.active) return;
    this.active = false; this.group.visible = false; this.isl = null; this.me = null;
    for (const m of this.cast) this.drop(m);
    this.cast = [];
  }

  // ───────────────────────── who is in it ─────────────────────────

  private gather(again: boolean): void {
    const me = this.me!, isl = this.isl!, was = new Map(this.cast.map(m => [m.id, m]));
    const list: { id: string; kind: Kind; key: string; make(): Critter | Sprite }[] = [{
      id: 'me', kind: 'me', key: JSON.stringify([me.look, me.outfit, me.grow]), make: () => this.body(me.look, me.outfit, me.grow, 1),
    }];
    this.set.guests.forEach((g: PhotoGuest, i) => {
      const id = g.id;
      if ('npc' in g) { const d = npcDef(g.npc); if (d) list.push({ id, kind: 'friend', key: g.npc, make: () => this.body(d.avatar, d.outfit, 1, 11 + i) }); }
      else if ('look' in g) list.push({ id, kind: 'friend', key: JSON.stringify([g.look, g.outfit]), make: () => this.body(g.look, g.outfit, 1, 40 + i) });
      else if ('pet' in g) list.push({ id, kind: 'pet', key: JSON.stringify([g.pet.species, g.pet.variant, g.pet.grow, g.pet.outfit]), make: () => this.body(petLook(g.pet.species, g.pet.variant, g.pet.grow), g.pet.outfit, petScale(g.pet.grow), 70 + i) });
      else list.push({ id, kind: 'lumi', key: 'lumi', make: () => makeSprite('lumi', 0.17) });
    });
    const next: Member[] = [];
    for (const q of list) {
      const old = was.get(q.id);
      if (old && old.key === q.key && old.kind === q.kind) { next.push(old); was.delete(q.id); continue; }
      const made = q.make(), critter = made instanceof Critter ? made : null, sprite = critter ? null : (made as Sprite);
      const m: Member = { id: q.id, kind: q.kind, key: q.key, critter, sprite, heart: null, doing: null, pose: this.set.pose, half: 0.3, tall: 1, at: { x: 0, z: 0 }, to: { x: 0, z: 0 }, born: old ? 1 : 0, y: 0, turn: 0 };
      if (critter) {
        const root = critter.root;
        critter.update(1 / 60, 0);
        root.updateMatrixWorld(true);
        _box.setFromObject(root);
        m.half = clamp((_box.max.x - _box.min.x) / 2, 0.24 * root.scale.y, 0.4 * root.scale.y); m.tall = _box.max.y - root.position.y;
        this.group.add(root);
      } else if (sprite) { sprite.k = 0; m.half = 0.2; m.tall = 1.2; this.group.add(sprite.root, ...sprite.lights); }
      if (old) { m.at = old.at; m.pose = old.pose; }
      next.push(m);
    }
    for (const m of was.values()) this.drop(m);
    this.cast = next;
    for (const m of next) { if (again) m.pose = this.set.pose; m.critter?.wearFace(this.set.face === 'auto' ? null : this.set.face); }
    this.act();
    this.arrange();
    // room for the longest of them on every side
    const r = Math.max(0.5, Math.max(-this.size.left, this.size.right) - 0.2), [x, z] = roomy(isl, this.midTo.x, this.midTo.y, r);
    this.midTo.set(x, z);
  }

  private body(look: CritterLook, outfit: EquippedOutfit | undefined, scale: number, seed: number): Critter {
    const worn: EquippedOutfit = { ...outfit };
    delete worn.ride;
    const c = new Critter(look, { seed: (seed * 0.137) % 1, shadows: true, detail: this.detail, scale, bare: true });
    wearParts(c, worn);
    const s = c.def.scale * scale;
    c.root.scale.setScalar(s);
    return c;
  }

  private drop(m: Member): void {
    if (m.critter) { this.group.remove(m.critter.root); m.critter.dispose(); }
    if (m.sprite) { this.group.remove(m.sprite.root, ...m.sprite.lights); m.sprite.dispose(); }
    m.heart?.geometry.dispose();
  }

  /** Everybody does what their pose says, if they were not doing it already. */
  private act(): void {
    const alone = this.cast.filter(q => q.kind === 'me' || q.kind === 'friend').length < 2;
    for (const m of this.cast) {
      if (m.sprite) { m.sprite.feel(FEEL[m.pose]); continue; }
      const c = m.critter!, does: EmoteId = m.pose === 'hug' && (alone || m.kind === 'pet') ? 'pHugMe' : EMOTE[m.pose];
      if (does === m.doing) continue;
      m.doing = does; if (m.kind === 'me') this.faceBest = null;
      c.play(does, { hold: true });
      // the heart it holds
      if (m.pose === 'heart' && !m.heart) {
        const h = heldHeart();
        c.root.add(h); m.heart = h;
      }
      if (m.heart) m.heart.visible = m.pose === 'heart';
    }
  }

  /** Places, and which arms go round somebody. */
  private arrange(): void {
    const at = rowOf(this.cast);
    this.cast.forEach((m, i) => { m.to = at[i]!; if (!m.born) m.at = { ...at[i]! }; });
    const people = this.cast.filter(m => m.kind === 'me' || m.kind === 'friend').sort((a, b) => a.to.x - b.to.x);
    // (facing us, its left arm is on our right)
    people.forEach((m, i) => { m.critter!.hugs.l = i < people.length - 1 ? 1 : 0; m.critter!.hugs.r = i > 0 ? 1 : 0; });
    const lumi = this.cast.find(m => m.kind === 'lumi');
    if (lumi) lumi.tall = people.length > 1 ? Math.max(...people.map(m => m.tall)) + 0.42 : this.cast[0]!.tall * 0.86 + 0.2;
    this.size = sizeOf(this.cast, at);
  }

  // ───────────────────────── fingers ─────────────────────────

  drag(dx: number, dy: number): void { this.yaw -= dx * 0.0085; this.tilt = clamp(this.tilt + dy * 0.0042, -0.16, 0.8); }
  /** 0 … 1: see `near`. */
  come(k: number): void { this.nearTo = clamp01(k); }
  get closeness(): number { return this.nearTo; }

  /** Whoever is under the finger takes another pose. */
  tap(ray: THREE.Ray): { id: string; pose: PhotoPose } | null {
    let hit: Member | null = null, near = Infinity;
    for (const m of this.cast) {
      const o = m.critter?.root ?? m.sprite!.root, h = m.sprite ? 0.2 : m.tall * SHAPE[m.pose][0];
      _a.copy(o.position); _b.copy(o.position); _b.y += h; if (m.sprite) _a.y -= 0.2;
      const d = Math.sqrt(ray.distanceSqToSegment(_a, _b, _v, _c)), r = m.half * 1.1 + 0.06;
      if (d > r) continue;
      const far = _v.distanceTo(ray.origin);
      if (far < near) { near = far; hit = m; }
    }
    if (!hit) return null;
    const list = POSES.filter(p => p !== 'hug' || hit!.kind === 'pet' || this.cast.length > 1), pose = list[(list.indexOf(hit.pose) + 1) % list.length]!;
    hit.pose = pose;
    this.act(); this.arrange();
    hit.critter?.boing(0.1);
    const at = (hit.critter?.root ?? hit.sprite!.root).position;
    this.fx.sparkle(at.x, at.y + hit.tall * 0.7, at.z, 6);
    return { id: hit.id, pose };
  }

  // ───────────────────────── every frame ─────────────────────────

  /** Out of sight while there is a photo: whoever is in it already, and whoever stands before the lens or among them. */
  hides(kind: 'npc' | 'visitor', id: string, x: number, z: number): boolean {
    for (const g of this.set.guests) if (kind === 'npc' ? 'npc' in g && g.npc === id : 'look' in g && g.id === id) return true;
    const dx = x - this.mid.x, dz = z - this.mid.z, across = Math.abs(dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw)), ahead = dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw);
    const w = Math.max(-this.size.left, this.size.right);
    return Math.hypot(dx, dz) < w + 0.55 || (ahead > 0 && ahead < 9 && across < w + 0.7);
  }

  /** The hour of the day the photo asks for: the light goes there quickly but not at once. Null = the one there is. */
  hour(now: number, dt: number): number | null {
    const want = this.set.hour ?? now;
    if (this.hourNow === null) { if (this.set.hour === null) return null; this.hourNow = now; }
    let d = ((want - this.hourNow + 36) % 24) - 12;
    if (Math.abs(d) < 0.02) { this.hourNow = want; if (this.set.hour === null) this.hourNow = null; return this.hourNow; }
    d = Math.sign(d) * Math.min(Math.abs(d), (3 + Math.abs(d) * 2.4) * dt);
    this.hourNow = (this.hourNow + d + 24) % 24;
    return this.hourNow;
  }

  update(dt: number, t: number, camYaw: number, cam: THREE.Vector3): void {
    const isl = this.isl;
    if (!this.active || !isl) return;
    this.t += dt;
    this.near = damp(this.near, this.nearTo, 9, dt);
    this.mid.x = damp(this.mid.x, this.midTo.x, 6, dt); this.mid.z = damp(this.mid.z, this.midTo.y, 6, dt);
    this.mid.y = damp(this.mid.y, Math.max(0.02, isl.heightAt(this.mid.x, this.mid.z)), 8, dt);
    const c = Math.cos(camYaw), s = Math.sin(camYaw);
    for (const m of this.cast) {
      m.born = Math.min(1, m.born + dt * 3.2);
      m.at.x = damp(m.at.x, m.to.x, 8, dt); m.at.z = damp(m.at.z, m.to.z, 8, dt);
      let x = this.mid.x + c * m.at.x + s * m.at.z, z = this.mid.z - s * m.at.x + c * m.at.z;
      if (m.sprite) {
        _v.set(x, this.mid.y + m.tall - 0.2, z);
        m.sprite.on = m.born > 0.3;
        m.sprite.update(dt, t, _v, cam, cam, null);
        continue;
      }
      // (a step aside where there is no ground to stand on)
      if (!isl.nav.open(x, z)) { const q = isl.nav.nearestOpen(x, z, 1.1); if (q) [x, z] = q; }
      const k = m.critter!, root = k.root, g = Math.max(0.02, isl.heightAt(x, z));
      m.y = m.y ? damp(m.y, g, 14, dt) : g;
      const turn = m.pose === 'view' ? Math.PI + m.at.x * 0.06 : m.pose === 'fly' ? (m.at.x > 0.1 ? -0.62 : 0.62) : -clamp(m.at.x * (m.pose === 'hug' ? 0.08 : 0.17), -0.36, 0.36);
      m.turn += angleDelta(m.turn, turn) * (1 - Math.exp(-9 * dt));
      root.position.set(x, m.y, z); root.rotation.y = camYaw + m.turn;
      const pop = m.born >= 1 ? 1 : 1 + 0.18 * Math.sin(m.born * Math.PI) - (1 - m.born) * (1 - m.born);
      root.scale.setScalar(k.def.scale * k.scale * Math.max(0.01, pop));
      k.lookAt(AWAY.has(m.pose) ? null : cam);
      k.speed = 0;
      k.update(dt, t);
      if (m.heart?.visible) { const b = 1 + 0.08 * Math.max(0, Math.sin(t * 5)); m.heart.scale.set(b, b, b); m.heart.rotation.z = Math.sin(t * 2.1) * 0.08; }
    }
    // (what is framed is the face as it will be in the picture: a jump goes in and out of it meanwhile)
    const me = this.cast[0]!.critter!, best = (this.faceBest ??= me.headBest(new THREE.Vector3(), t));
    _v.copy(best).multiplyScalar(me.def.scale * me.scale).applyAxisAngle(UP, me.root.rotation.y).add(me.root.position);
    if (this.faced) this.face.lerp(_v, 1 - Math.exp(-3.4 * dt)); else { this.face.copy(_v); this.faced = true; }
  }

  /** Everybody at the best moment of their pose, for the picture. */
  still(t: number): void { for (const m of this.cast) m.critter?.still(t); }

  // ───────────────────────── the camera ─────────────────────────

  /** Where they stand: the middle of the row, on the ground. */
  get ground(): THREE.Vector3 { return this.mid; }

  /** Is there something between the camera and them, or right before the lens? */
  covered(cam: THREE.Vector3, tanW: number, tanH: number): boolean {
    const isl = this.isl; if (!isl) return false;
    for (const m of this.cast) {
      if (!m.critter) continue;
      const p = m.critter.root.position, y = p.y + m.tall * 0.55;
      if (isl.blockedView(cam.x, cam.y, cam.z, p.x, y, p.z) > 0 || isl.lowInView(cam.x, cam.y, cam.z, p.x, y, p.z)) return true;
    }
    return isl.nearLens(cam.x, cam.y, cam.z, this.mid.x, this.mid.y + 0.5, this.mid.z, tanW, tanH) > 0.2;
  }

  /** How much from above it has to look so that no hill or roof comes between: never less than `pitch`. */
  over(x: number, y: number, z: number, yaw: number, pitch: number, dist: number): number {
    const isl = this.isl; if (!isl) return pitch;
    const s = Math.sin(yaw), c = Math.cos(yaw), feet = this.mid.y + 0.05, flat = dist * Math.cos(pitch);
    // how high the camera has to be to see their feet over the ground there is on the way
    let high = y + Math.sin(pitch) * dist;
    for (const k of [0.15, 0.3, 0.45, 0.6, 0.8, 1]) {
      const g = Math.max(0, isl.heightAt(x + s * flat * k, z + c * flat * k));
      high = Math.max(high, k < 1 ? feet + (g + 0.04 - feet) / k : g + 0.32);
    }
    return Math.max(pitch, Math.asin(clamp((high - y) / dist, -0.5, 0.95)));
  }
  /** How fast the camera goes where it is asked to. */
  get quick(): number { return lerp(3.4, 15, smoothstep(0.5, 1.4, this.t)); }

  /** Where to look, and how many metres the side of the photo (a square) is. */
  view(): { x: number; y: number; z: number; size: number; yaw: number; pitch: number; fov: number } {
    const { left, right, high } = this.size, a = clamp01(this.near / 0.5), b = clamp01((this.near - 0.5) / 0.5);
    const group = Math.max(right - left + 0.42, high + 0.44, 1.5), place = Math.max(group * 2, 5.6), own = 0.98 * (this.cast[0]?.critter?.root.scale.y ?? 1);
    const size = b > 0 ? Math.exp(lerp(Math.log(group), Math.log(own), b)) : Math.exp(lerp(Math.log(place), Math.log(group), a));
    const cx = (left + right) / 2, c = Math.cos(this.yaw), s = Math.sin(this.yaw), e = b * b * (3 - 2 * b);
    // their feet stay near the lower edge, and the sky is over them
    const y = this.mid.y + size * lerp(0.33, 0.37, a), x = this.mid.x + c * cx, z = this.mid.z - s * cx;
    return {
      x: lerp(x, this.face.x, e), y: lerp(y, this.face.y, e), z: lerp(z, this.face.z, e), size, yaw: this.yaw,
      pitch: lerp(lerp(0.15, 0.09, a), 0.05, b) + this.tilt, fov: lerp(lerp(48, 40, a), 33, b),
    };
  }
}
