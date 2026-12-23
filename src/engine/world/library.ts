/**
 * Biblioteca Mágica, the scene of 'library' mode: the hall under the stars, the stories flying round
 * it with their covers for wings, and the big book that lands on the cloud and opens as a pop-up.
 * The player and Tula sit on their cushions and follow it all with their eyes.
 *
 * Driven by `cue` (src/engine/api.ts LibraryCue); every cue is safe at any moment and in any order.
 */
import * as THREE from 'three';
import { npcDef } from '../../data';
import type { LibraryCue, LibraryShow, LibrarySound } from '../api';
import { Critter } from '../critter/rig';
import { Geo } from '../kit/geo';
import { softMaterial } from '../kit/material';
import { TAU, clamp01, damp, easeInOut, hash01, lerp } from '../kit/math';
import { shade } from '../kit/palette';
import { BOOK_H, BOOK_W, FlyingBook, Q_LIE, Q_SHOW, bookSeed } from '../library/book';
import { Hall, STAND } from '../library/hall';
import { bringModels } from '../library/models';
import { PopupBook } from '../library/popup';
import { wearParts } from './actor';
import type { Particles } from './fx';

/** Far from the island and from the other closed scenes. */
export const LIBRARY_AT = { x: -140, y: 300, z: 0 };

/** The three rings the books fly in: height, how wide, speed (radians a second; the sign is the way round). */
const RINGS = [{ y: 1.42, r: 1, sp: 0.3 }, { y: 2.2, r: 1.16, sp: -0.25 }, { y: 2.95, r: 0.98, sp: 0.22 }] as const;
const CENTRE_Z = -0.35;

const CUSHION = softMaterial({ wrap: 0.6, rim: 0.8, selfGlow: 0.14 });

interface Flyer {
  id: string; book: FlyingBook; read: boolean; key: string;
  /** Its ring, its place in it (`off`, an angle) and how much it keeps above or below its neighbours. */
  ring: number; off: number; up: number; seed: number;
  /** fly = round the hall · front = showing its cover · land = coming down to the cloud · big = it is the pop-up now */
  state: 'fly' | 'front' | 'land' | 'big';
  pos: THREE.Vector3; quat: THREE.Quaternion; scale: THREE.Vector3;
  t: number; from: THREE.Vector3; fromQ: THREE.Quaternion; fromS: THREE.Vector3;
}

interface Seat { critter: Critter; key: string; cushion: THREE.Mesh; side: -1 | 1; x: number; z: number; hop: number; look: THREE.Vector3; gaze: number }

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _f = new THREE.Vector3(), _u = new THREE.Vector3(), _x = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler();

export class LibraryScene {
  readonly group = new THREE.Group();
  readonly popup: PopupBook;
  private hall: Hall;
  private flyers: Flyer[] = [];
  private seats: Seat[] = [];
  private wide = false; private picked: string | null = null; private reading = false;
  private openAt = 1; private spark = 0; private time = 0;
  private geos: THREE.BufferGeometry[] = [];
  /** 0 = the hall … 1 = close to the open book. */
  private near = 0;

  constructor(private particles: Particles, private sound: (what: LibrarySound) => void) {
    this.group.position.set(LIBRARY_AT.x, LIBRARY_AT.y, LIBRARY_AT.z);
    this.group.visible = false;
    this.hall = new Hall();
    this.popup = new PopupBook(particles);
    this.popup.onSound = what => this.sound(what);
    this.group.add(this.hall.group, this.popup.group);
  }

  // ───────── what there is ─────────

  /** The books on the wing and who is reading. Called again whenever any of it changes. */
  show(s: LibraryShow): void {
    const keep = new Set(s.books.map(b => b.id));
    this.inEnglish = new Set(s.books.filter(b => b.en).map(b => b.id));
    this.flyers = this.flyers.filter(f => { if (keep.has(f.id)) return true; f.book.dispose(); if (this.picked === f.id) this.picked = null; return false; });
    // every ring turns as one and its books keep the same distance, so none ever flies through another; in the narrow
    // rings of an upright screen they also go one higher, one lower, and are smaller the more there are
    const size = (ring: number): number => Math.floor((s.books.length + 2 - ring) / 3);
    this.crowd = 1 / (1 + 0.1 * Math.max(0, size(0) - 5));
    s.books.forEach((b, i) => {
      const seed = bookSeed(b.id), ring = i % 3, k = Math.floor(i / 3), n = size(ring);
      const off = (k / n) * TAU + ring * 0.7 + (seed - 0.5) * 0.08, up = n < 5 || (n % 2 && k === n - 1) ? 0 : k % 2 ? 1 : -1;
      const key = JSON.stringify(b.cover), have = this.flyers.find(f => f.id === b.id);
      // (a book that comes back makes room for itself: the others glide to their new place)
      if (have && (have.ring !== ring || have.off !== off || have.up !== up)) { have.ring = ring; have.off = off; have.up = up; if (have.state === 'fly') this.start(have, 'fly'); }
      if (have && have.key === key) { have.read = b.read; return; }
      if (have) { have.book.dispose(); this.flyers.splice(this.flyers.indexOf(have), 1); }
      const book = new FlyingBook(b.cover, seed);
      this.group.add(book.root);
      const f: Flyer = { id: b.id, book, read: b.read, key, ring, off, up, seed, state: 'fly', pos: new THREE.Vector3(), quat: new THREE.Quaternion(), scale: new THREE.Vector3(1, 1, 1), t: 0, from: new THREE.Vector3(), fromQ: new THREE.Quaternion(), fromS: new THREE.Vector3(1, 1, 1) };
      this.orbit(f);
      f.pos.copy(_v); f.quat.copy(_q);
      this.flyers.push(f);
    });
    this.keeper(this.host);
    if (s.you) { const y = s.you; this.seat(-1, JSON.stringify(y), () => { const c = new Critter(y.avatar, { seed: 0.62, blob: true, shadows: true, bare: true }); wearParts(c, y.outfit); return c; }, '#FF9CB4'); }
    this.you = s.you; this.pet = s.pet; this.family = s.family;
  }
  /** Who keeps the books company: Tula, or Miss Robin while one in English is out. */
  private host: 'tula' | 'robin' = 'tula'; private inEnglish = new Set<string>();
  private keeper(id: 'tula' | 'robin'): void {
    const was = this.host; this.host = id;
    this.seat(1, id, () => { const d = npcDef(id)!; const c = new Critter(d.avatar, { seed: 0.31, blob: true, shadows: true, bare: true }); wearParts(c, d.outfit); return c; }, '#7FC48A');
    if (was === id) return;
    const q = this.seats.find(x => x.side === 1);
    if (!q) return;
    q.critter.boing(); q.critter.play('wave', { hold: false, onEnd: () => q.critter.play('sit', { hold: true }) });
    _v.set(q.x, 0.75, q.z).add(this.group.position); this.particles.sparkle(_v.x, _v.y, _v.z, 12);
  }
  private you: LibraryShow['you'] = null; private pet: LibraryShow['pet'] = null; private family: LibraryShow['family'];

  private seat(side: -1 | 1, key: string, make: () => Critter, color: string): void {
    const have = this.seats.find(q => q.side === side);
    if (have?.key === key) return;
    let cushion = have?.cushion;
    if (have) { have.critter.dispose(); have.critter.root.parent?.remove(have.critter.root); this.seats.splice(this.seats.indexOf(have), 1); }
    if (!cushion) {
      const g = new Geo();
      g.ball(0.46, { at: [0, 0.1, 0], s: [1, 0.36, 1], c: { y: [shade(color, 0.2), color] } }, 26);
      g.ring(0.445, 0.018, { at: [0, 0.1, 0], c: '#FFE9B8' }, 36, 6);
      g.ball(0.045, { at: [0, 0.262, 0], s: [1, 0.4, 1], c: '#FFE9B8' }, 10);
      const geo = g.build(); this.geos.push(geo);
      cushion = new THREE.Mesh(geo, CUSHION); cushion.castShadow = cushion.receiveShadow = true;
      this.group.add(cushion);
    }
    const critter = make();
    critter.play('sit', { hold: true });
    this.group.add(critter.root);
    const [x, z] = this.seatAt(side);
    this.seats.push({ critter, key, cushion, side, x: have?.x ?? x, z: have?.z ?? z, hop: 0, look: new THREE.Vector3(0, 1.5, 0), gaze: side });
  }

  /** Beside the rug; while a story is open they make room for the book. */
  private seatAt(side: -1 | 1): [number, number] {
    if (!this.reading) return this.wide ? [side * 1.65, 0.8] : [side * 1.2, 0.62];
    return this.wide ? [side * 2.02, 0.42] : [side * 1.75, -0.2];
  }

  // ───────── moments ─────────

  enter(wide: boolean): void {
    this.setWide(wide);
    this.picked = null; this.reading = false; this.near = 0;
    this.popup.unload();
    for (const f of this.flyers) { f.state = 'fly'; f.book.root.visible = true; f.scale.setScalar(this.flySize); this.orbit(f); f.pos.copy(_v); f.quat.copy(_q); }
    for (const q of this.seats) { [q.x, q.z] = this.seatAt(q.side); }
  }

  leave(): void { this.popup.unload(); this.picked = null; this.reading = false; this.coming = null; }

  setWide(wide: boolean): void {
    if (wide === this.wide) return;
    this.wide = wide;
    this.popup.setFormat(wide);
  }

  /** A book asked for whose models are still on their way. */
  private coming: Extract<LibraryCue, { op: 'open' }> | null = null;

  cue(c: LibraryCue): void {
    switch (c.op) {
      case 'shelf': this.coming = null; this.toShelf(); break;
      case 'pick': {
        if (this.reading) return;
        for (const f of this.flyers) if (f.state === 'front' && f.id !== c.id) this.start(f, 'fly');
        const f = this.flyers.find(q => q.id === c.id);
        this.picked = f ? c.id : null;
        this.keeper(this.inEnglish.has(c.id) ? 'robin' : 'tula');
        if (f && f.state === 'fly') { this.start(f, 'front'); this.sound('swoop'); }
        break;
      }
      case 'open': {
        const wait = this.coming === c ? null : bringModels(c.story);
        if (wait) { this.coming = c; void wait.then(() => { if (this.coming === c) { this.cue(c); this.coming = null; } }); return; }
        if (this.reading && this.popup.isOpen) this.popup.unload();
        this.reading = true; this.openAt = c.page ?? 1;
        this.keeper(c.story.lang === 'en' ? 'robin' : 'tula');
        this.popup.load(c.story, { you: this.you, pet: this.pet, family: this.family });
        this.popup.group.visible = false;
        for (const f of this.flyers) if (f.id !== c.story.id && f.state !== 'fly') this.start(f, 'fly');
        const f = this.flyers.find(q => q.id === c.story.id);
        this.picked = c.story.id;
        if (f) this.start(f, 'land');
        else { this.popup.group.visible = true; this.popup.open(this.openAt); }
        for (const q of this.seats) q.hop = 1;
        break;
      }
      case 'page': if (this.coming) this.coming.page = c.n; else if (this.reading) { this.openAt = c.n; if (this.popup.group.visible) this.popup.show(c.n); } break;
      case 'point': if (this.reading) this.popup.point(c.word); break;
      case 'cheer':
        if (this.reading) this.popup.cheer();
        for (const q of this.seats) { q.critter.play('cheer', { hold: false, onEnd: () => q.critter.play('sit', { hold: true }) }); q.critter.boing(); }
        break;
    }
  }

  private start(f: Flyer, state: Flyer['state']): void {
    f.state = state; f.t = 0; f.from.copy(f.pos); f.fromQ.copy(f.quat); f.fromS.copy(f.scale);
    f.book.root.visible = true;
  }

  private toShelf(): void {
    const back = (): void => {
      this.reading = false;
      const f = this.flyers.find(q => q.state === 'big' || q.state === 'land');
      if (f) { if (f.state === 'big') { this.bigPose(f); } this.start(f, 'fly'); }
      this.popup.unload();
      for (const q of this.seats) q.hop = 1;
    };
    this.picked = null; this.keeper('tula');
    for (const f of this.flyers) if (f.state === 'front') this.start(f, 'fly');
    if (!this.reading) return;
    if (this.popup.group.visible && this.popup.isOpen) this.popup.close(back); else back();
  }

  // ───────── poses ─────────

  /** How far each ring has turned, and how big its books are on an upright screen (1 = up to five in a ring). */
  private turn = RINGS.map(() => 0); private crowd = 1;
  private get flySize(): number { return this.wide ? 1 : this.crowd; }

  /** Where a book on its round is now → `_v`, `_q`. */
  private orbit(f: Flyer): void {
    const R = RINGS[f.ring], dir = Math.sign(R.sp), wide = this.wide;
    const a = this.turn[f.ring] + f.off;
    // while somebody reads they keep behind the open book and a little higher
    const n = this.near, rx = R.r * (wide ? 2.5 : 1.12), rz = R.r * (wide ? 1.5 : 1.25) * (1 - n * 0.6);
    const y = R.y + (wide ? 0 : 0.12) + Math.sin(this.time * 0.7 + f.seed * 40) * (wide ? 0.1 : 0.04) + (wide ? 0 : f.up * 0.15) + f.book.lift * 2 + n * 0.5;
    _v.set(Math.sin(a) * rx, y, CENTRE_Z + Math.cos(a) * rz - n * 1.75);
    // nose along the way, leaning into the turn, and a little up so its cover shows from below
    _f.set(Math.cos(a) * rx * dir, Math.cos(this.time * 0.7 + f.seed * 40) * 0.12, -Math.sin(a) * rz * dir).normalize();
    _u.set(-Math.sin(a) * 0.42, 1, -Math.cos(a) * 0.42 - 0.3).normalize();
    _x.crossVectors(_u, _w.copy(_f).negate()).normalize();
    _u.crossVectors(_w, _x).normalize();
    _q.setFromRotationMatrix(_m.makeBasis(_x, _u, _w));
  }

  /** Closed on the cloud, as big as the pop-up it becomes. */
  private bigPose(f: Flyer): void {
    const P = this.popup.format;
    f.pos.set(0, this.bookY() - 0.05, STAND.z);
    f.quat.copy(Q_LIE);
    f.scale.set(P.hw / BOOK_W, 1.15, (2 * P.hd) / BOOK_H);
  }

  private bookY(): number { return this.hall.cloud.position.y + 0.27; }

  /** What the camera frames (the world adds the room the screen's panels take). */
  view(): { x: number; y: number; z: number; yaw: number; pitch: number; across: number; tall: number; range: number } {
    const at = LIBRARY_AT, P = this.popup.format;
    if (this.reading) return { x: at.x, y: at.y + STAND.y + 0.16 + P.back * 0.42, z: at.z + STAND.z, yaw: 0, pitch: 0.34, across: 2 * P.hw + 0.2, tall: P.back + 0.86, range: 3 };
    return this.wide
      ? { x: at.x, y: at.y + 1.95, z: at.z, yaw: 0, pitch: 0.05, across: 7.2, tall: 4.0, range: 6 }
      : { x: at.x, y: at.y + 1.88, z: at.z, yaw: 0, pitch: 0.06, across: 3.5, tall: 4.15, range: 6 };
  }

  /** The hall's warm lamp, or the light of the page. */
  lamp(l: THREE.PointLight): void {
    const k = this.near, at = LIBRARY_AT;
    l.position.set(at.x + lerp(0, -0.35, k), at.y + lerp(3.1, STAND.y + 1.75, k), at.z + lerp(2.1, STAND.z + 2.05, k));
    l.color.set('#FFD9A8').lerp(this.popup.light, k);
    l.intensity = lerp(5.4, 5.6 * this.popup.lightPower, k);
    l.distance = 11;
  }

  /** What was tapped: a book on the wing, or something on the open page. */
  tap(ray: THREE.Ray): { kind: 'book'; id: string } | { kind: 'word'; es: string; en: string } | null {
    if (this.reading) { const w = this.popup.tap(ray); return w ? { kind: 'word', ...w } : null; }
    let best: Flyer | null = null, bd = 0.5;
    for (const f of this.flyers) {
      _v.copy(f.pos).add(this.group.position);
      const along = _w.copy(_v).sub(ray.origin).dot(ray.direction);
      const d = ray.closestPointToPoint(_v, _w).distanceTo(_v) / (f.state === 'front' ? 1.6 : 1) + along * 0.006;
      if (d < bd) { bd = d; best = f; }
    }
    if (best) return { kind: 'book', id: best.id };
    for (const q of this.seats) { _v.set(q.x, 0.55, q.z).add(this.group.position); if (ray.closestPointToPoint(_v, _w).distanceTo(_v) < 0.5) { q.critter.boing(); q.critter.play('wave', { hold: false, onEnd: () => q.critter.play('sit', { hold: true }) }); } }
    return null;
  }

  // ───────── every frame ─────────

  update(dt: number, t: number): void {
    this.time = t;
    this.near = damp(this.near, this.reading ? 1 : 0, 3.2, dt);
    this.hall.update(dt, t);
    this.popup.group.position.set(0, this.bookY(), STAND.z);
    const cloudK = this.popup.group.visible || this.reading ? this.popup.format.hw : 1;
    this.hall.cloud.scale.x = damp(this.hall.cloud.scale.x, cloudK, 5, dt); this.hall.cloud.scale.z = damp(this.hall.cloud.scale.z, this.reading ? 1.35 : 1, 5, dt);
    this.popup.update(dt, t);
    let gaze: Flyer | null = null;
    RINGS.forEach((R, i) => { this.turn[i] += R.sp * dt; });
    for (const f of this.flyers) {
      f.t += dt;
      const r = f.book;
      if (f.state === 'big') { r.root.visible = false; continue; }
      if (f.state === 'fly') {
        this.orbit(f);
        const k = easeInOut(clamp01(f.t / 0.9));
        if (k < 1) { f.pos.lerpVectors(f.from, _v, k); f.quat.slerpQuaternions(f.fromQ, _q, k); f.scale.lerpVectors(f.fromS, _s.setScalar(this.flySize), k); }
        else { f.pos.copy(_v); f.quat.copy(_q); f.scale.setScalar(damp(f.scale.x, this.flySize, 4, dt)); }
        r.flap(dt, k < 1 ? 0.9 : 0.15 + 0.25 * Math.max(0, Math.sin(t * 0.6 + f.seed * 30)));
      } else if (f.state === 'front') {
        const k = easeInOut(clamp01(f.t / 0.7));
        // (a closed book turns about its spine, so it is moved half its width to stand in the middle)
        const S = this.wide ? 2.1 : 2.2, sway = Math.sin(t * 0.9) * 0.2;
        _v.set(Math.sin(t * 0.8) * 0.03 - Math.cos(sway) * BOOK_W * 0.5 * S, (this.wide ? 1.75 : 1.86) + Math.sin(t * 1.5) * 0.035, 2.5 + Math.sin(sway) * BOOK_W * 0.5 * S);
        _q.copy(Q_SHOW).premultiply(new THREE.Quaternion().setFromEuler(_e.set(0.02, sway, Math.sin(t * 0.7) * 0.03)));
        f.pos.lerpVectors(f.from, _v, k); f.quat.slerpQuaternions(f.fromQ, _q, k); f.scale.lerpVectors(f.fromS, _s.setScalar(S), k);
        r.ease(0, dt, k > 0.35 ? 8 : 2);
        gaze = f;
      } else { // coming down to the cloud
        const k = easeInOut(clamp01(f.t / 0.75));
        this.bigPose(f);
        const to = [f.pos.clone(), f.quat.clone(), f.scale.clone()] as const;
        f.pos.lerpVectors(f.from, to[0], k); f.pos.y += Math.sin(k * Math.PI) * 0.35;
        f.quat.slerpQuaternions(f.fromQ, to[1], k); f.scale.lerpVectors(f.fromS, to[2], k);
        r.ease(0, dt, 9);
        gaze = f;
        if (f.t >= 0.75) {
          f.state = 'big'; r.root.visible = false;
          this.popup.group.visible = true; this.popup.open(this.openAt);
          this.sound('land');
          _v.set(0, this.bookY(), STAND.z).add(this.group.position);
          this.particles.sparkle(_v.x, _v.y, _v.z, 12);
        }
      }
      r.root.position.copy(f.pos); r.root.quaternion.copy(f.quat); r.root.scale.copy(f.scale);
    }
    // a trail of light behind the books
    this.spark -= dt;
    if (this.spark < 0 && this.flyers.length) {
      this.spark = 0.28;
      const f = this.flyers[Math.floor(hash01(t * 7.3) * this.flyers.length)];
      if (f.state === 'fly' && !this.reading) { _v.copy(f.pos).add(this.group.position); this.particles.sparkle(_v.x, _v.y - 0.05, _v.z, 1); }
    }
    for (const q of this.seats) this.sit(q, dt, t, gaze);
  }

  private sit(q: Seat, dt: number, t: number, gaze: Flyer | null): void {
    const [x, z] = this.seatAt(q.side);
    q.x = damp(q.x, x, 5, dt); q.z = damp(q.z, z, 5, dt); q.hop = damp(q.hop, 0, 3, dt);
    const far = Math.hypot(x - q.x, z - q.z), up = far > 0.02 ? Math.abs(Math.sin(t * 9)) * Math.min(0.14, far) : 0;
    q.cushion.position.set(q.x, up, q.z);
    const c = q.critter;
    c.root.position.set(q.x, 0.16 + up, q.z);
    // turned to the middle of the hall, or to the book
    const face = this.reading ? Math.atan2(-q.x, STAND.z + 0.55 - q.z) : -q.side * 0.42;
    c.root.rotation.y = damp(c.root.rotation.y, face, 5, dt);
    if (this.reading) _v.set(0, STAND.y + 0.5, STAND.z);
    else if (gaze) _v.copy(gaze.pos);
    else if (this.flyers.length) {
      if (Math.floor(t / 3.4 + q.side) !== q.gaze) q.gaze = Math.floor(t / 3.4 + q.side);
      const f = this.flyers[Math.floor(hash01(q.gaze * 3.1 + q.side) * this.flyers.length)];
      _v.copy(f.pos); _v.z = Math.max(_v.z, 0.4) + 1.4;
    }
    q.look.lerp(_v, 1 - Math.exp(-3 * dt));
    c.lookAt(_w.copy(q.look).add(this.group.position));
    c.update(dt, t + q.side);
  }

  dispose(): void {
    for (const f of this.flyers) f.book.dispose();
    for (const q of this.seats) q.critter.dispose();
    for (const g of this.geos) g.dispose();
    this.popup.dispose(); this.hall.dispose();
    this.group.parent?.remove(this.group);
  }
}
