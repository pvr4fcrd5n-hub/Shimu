/**
 * Geodas: Cuarzo's workbench seen from close. A closed stone sits on the cushion; a hammer leaves its hook,
 * strikes, and light shows through the cracks. At exactly its number the stone opens like a book and the gem
 * comes out. The screen counts; this only draws what `cue` tells it, in any order and as fast as fingers go.
 */
import * as THREE from 'three';
import type { GeodeCue } from '../api';
import { Geo, type V3 } from '../kit/geo';
import { GEM_LOOK, gemCut, type GemId } from '../kit/cut';
import { MAT, softMaterial } from '../kit/material';
import { TAU, clamp01, damp, easeOutBack, lerp, smoothstep } from '../kit/math';
import { CUSHION, HOOKS, HAMMERS, benchTable, hammer, stoneHalf, stoneSkin } from '../models/props/laguna';
import type { Actor } from './actor';
import type { Particles } from './fx';
import type { Island, PropInst, SpotInst } from './island';
import { glints, halo, lightMaterial, rand, rays, type ShowView, type SpotShow } from './spotShow';

/** Half the stone's height, and where its middle rests over the cushion. */
const R = 0.48, REST = CUSHION[1] + R * 0.86;
/** Places at the bench, in its own space: the player on the left, Cuarzo on the right. */
const LEFT: [number, number] = [-0.86, 1.2], RIGHT: [number, number] = [0.92, 1.16];
/** A blow: how long the hammer takes to get ready, to fall and to go home (s). */
const READY = 0.1, FALL = 0.085, STAY = 0.12, HOME = 0.3;
const OPEN = 1.1;

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _x = new THREE.Vector3(1, 0, 0);

const CRACK_VERT = /* glsl */ `
attribute vec2 aC;
varying vec2 vC;
varying float vSide;
attribute float aSide;
void main() { vC = aC; vSide = aSide; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }
`;
const CRACK_FRAG = /* glsl */ `
varying vec2 vC;
varying float vSide;
uniform float uK;
uniform float uTime;
uniform float uFlash;
uniform vec3 uLight;
uniform vec3 uDark;
void main() {
  if ( vC.x > uK ) discard;
  float head = smoothstep( 0.1, 0.0, uK - vC.x ), e = abs( vSide );
  float beat = 0.86 + 0.14 * sin( uTime * 5.0 + vC.y * 9.0 );
  float core = smoothstep( 0.86, 0.3, e ) * ( 0.35 + 0.65 * smoothstep( 0.0, 0.5, uK ) );
  vec3 c = mix( uDark, mix( uLight, vec3( 1.0 ), 0.28 + 0.4 * head + 0.5 * uFlash ) * beat, core );
  gl_FragColor = vec4( c, 1.0 );
  #include <colorspace_fragment>
}
`;

/** The cracks of one half: `front` = the side of the cut that looks at the camera (rad). They grow with uK. */
function cracks(seed: number, front: number): THREE.BufferGeometry {
  const pos: number[] = [], c: number[] = [], sd: number[] = [], ix: number[] = [], rnd = (n: number): number => { const s = Math.sin((n + seed * 3.7) * 127.1) * 43758.5453; return s - Math.floor(s); };
  const a3 = new THREE.Vector3(), b3 = new THREE.Vector3(), n3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const line = (pts: [number, number, number][], w0: number, w1: number, key: number): void => {
    const P = pts.map(([a, t]) => new THREE.Vector3(...stoneSkin(R, seed, a, t, 1.006))), base = pos.length / 3;
    P.forEach((p, i) => {
      a3.copy(P[Math.max(0, i - 1)]!); b3.copy(P[Math.min(P.length - 1, i + 1)]!); s3.crossVectors(b3.sub(a3), n3.copy(p).normalize()).normalize();
      const w = lerp(w0, w1, i / (P.length - 1)) * (0.75 + 0.5 * rnd(key * 31 + i));
      for (const k of [-1, 1]) { pos.push(p.x + s3.x * w * k + n3.x * 0.004, p.y + s3.y * w * k + n3.y * 0.004, p.z + s3.z * w * k + n3.z * 0.004); c.push(pts[i]![2], key); sd.push(k); }
      if (i) ix.push(base + i * 2 - 2, base + i * 2 - 1, base + i * 2 + 1, base + i * 2 - 2, base + i * 2 + 1, base + i * 2);
    });
  };
  // the seam, from the top down both ways
  for (const way of [1, -1]) line(Array.from({ length: 27 }, (_, i) => { const a = way * (i / 26) * Math.PI; return [a, 0.004, 0.04 + (i / 26) * 0.7]; }), 0.012, 0.012, 1);
  // and the cracks that leave it, forking on their way
  [0.12, 0.5, 0.84, 1.16, -0.3].forEach((q, i) => {
    const a0 = front * (1 - q) * 1.05, t0 = 0.06 + i * 0.13, n = 9; let a = a0;
    const pts: [number, number, number][] = [];
    for (let j = 0; j <= n; j++) { pts.push([a, 0.01 + (j / n) * (0.5 + rnd(i) * 0.28), t0 + (j / n) * 0.42]); a += (j % 2 ? 1 : -1) * (0.05 + rnd(i * 7 + j) * 0.12) + (rnd(i + 40) - 0.5) * 0.09; }
    line(pts, 0.017, 0.004, 2 + i);
    const f = pts[3 + (i % 3)]!; let b = f[0]; const twig: [number, number, number][] = [];
    for (let j = 0; j <= 5; j++) { twig.push([b, f[1] + j * 0.035, f[2] + 0.06 + j * 0.055]); b += (i % 2 ? 1 : -1) * (0.06 + rnd(i * 5 + j + 80) * 0.08) * (j % 2 ? 0.3 : 1); }
    line(twig, 0.01, 0.003, 9 + i);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 2)); g.setAttribute('aSide', new THREE.Float32BufferAttribute(sd, 1)); g.setIndex(ix);
  return g;
}

interface Tool { by: number; obj: THREE.Mesh; hook: THREE.Vector3; t: number; from: THREE.Vector3; fromA: number }

export class GeodeShow implements SpotShow {
  readonly group = new THREE.Group();
  private built = false;
  private prop: PropInst | null = null; private spot: SpotInst | null = null; private isl: Island | null = null;
  private actor: Actor | null = null; private friend: Actor | null = null;

  private stone = new THREE.Group(); private left = new THREE.Group(); private right = new THREE.Group();
  private halves: THREE.Mesh[] = [];
  private gemObj: THREE.Mesh | null = null; private gemMat = softMaterial({ wrap: 0.5, selfGlow: 0.25 });
  private u = { uK: { value: 0 }, uTime: { value: 0 }, uFlash: { value: 0 }, uLight: { value: new THREE.Color('#FFFFFF') }, uDark: { value: new THREE.Color('#5B3F78') } };
  private crackMat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: CRACK_VERT, fragmentShader: CRACK_FRAG, side: THREE.DoubleSide });
  private rayMat = lightMaterial(); private haloMat = lightMaterial(); private rayMesh!: THREE.Mesh; private haloMesh!: THREE.Mesh;
  private tools: Tool[] = [];
  private gem: GemId = 'ruby';
  private kTo = 0; private flash = 0;
  /** Seconds since the stone fell, opened, was let go; -1 = not now. */
  private dropT = -1; private openT = -1; private keepT = -1; private overT = -1;
  private wob = 0; private wobV = 0; private tilt = 0; private tiltV = 0; private shake = 0;
  private spark = 0; private there = false;

  constructor(private particles: Particles) { this.group.visible = false; }

  get active(): boolean { return this.group.visible; }
  /** What everybody looks at. */
  get focus(): THREE.Vector3 { return this.at(_w.set(0, this.openT > 0 ? REST + 0.5 : REST, 0.5)); }
  private at(p: THREE.Vector3): THREE.Vector3 { return p.applyAxisAngle(_v.set(0, 1, 0), this.group.rotation.y).add(this.group.position); }

  private build(): void {
    if (this.built) return;
    this.built = true;
    const table = new THREE.Mesh(benchTable(0.86).build(), MAT.solid); table.castShadow = table.receiveShadow = true;
    this.group.add(table, this.stone);
    this.stone.add(this.left, this.right);
    this.left.position.z = this.right.position.z = -R;
    this.rayMesh = new THREE.Mesh(rays(), this.rayMat); this.haloMesh = new THREE.Mesh(halo(), this.haloMat);
    this.rayMesh.visible = this.haloMesh.visible = false; this.group.add(this.haloMesh, this.rayMesh);
    this.hang([10, 5, 1]);
  }

  /** The hammers of this round, on their hooks. */
  private hang(by: number[]): void {
    if (this.tools.length === by.length && this.tools.every((q, i) => q.by === by[i])) return;
    for (const q of this.tools) { this.group.remove(q.obj); q.obj.geometry.dispose(); }
    this.tools = by.map((n, i) => {
      const obj = new THREE.Mesh(hammer(n).build(), MAT.solid), hook = new THREE.Vector3(HOOKS[i % HOOKS.length]!, 1.6, -0.31);
      obj.castShadow = true; obj.position.copy(hook); this.group.add(obj);
      return { by: n, obj, hook, t: 9, from: hook.clone(), fromA: 0 };
    });
  }

  enter(spot: SpotInst, isl: Island | null, player: Actor | null, friend: Actor | null): void {
    if (this.active && this.spot === spot && this.actor === player) return;
    this.build();
    if (this.active) this.exit();
    this.spot = spot; this.isl = isl; this.actor = player; this.friend = friend; this.there = false;
    const p = (this.prop = spot.prop);
    this.group.position.set(p?.x ?? spot.x, p?.y ?? spot.y, p?.z ?? spot.z);
    this.group.rotation.y = p?.def.rot ?? 0;
    if (p?.obj) p.obj.visible = false;
    this.group.visible = true;
    this.cue({ op: 'idle' });
    for (const [a, side] of [[player, LEFT], [friend, RIGHT]] as const) {
      if (!a || !isl) continue;
      const g = this.at(_w.set(side[0], 0, side[1])), path = isl.nav.path(a.x, a.z, g.x, g.z);
      a.critter.stop();
      if (path?.length) a.follow(path, 3.6);
    }
  }

  exit(): void {
    if (!this.active) return;
    if (this.prop?.obj) this.prop.obj.visible = !this.prop.hidden;
    this.group.visible = false;
    const a = this.actor, s = this.spot;
    if (a && s && this.isl) { const path = this.isl.nav.path(a.x, a.z, s.x, s.z); if (path?.length) a.follow(path, 4.2); }
    this.clear();
    this.prop = null; this.spot = null; this.isl = null; this.actor = null; this.friend = null;
  }

  private clear(): void {
    for (const h of this.halves) { h.parent?.remove(h); h.geometry.dispose(); }
    this.halves.length = 0;
    if (this.gemObj) { this.group.remove(this.gemObj); this.gemObj.geometry.dispose(); this.gemObj = null; }
    this.dropT = this.openT = this.keepT = this.overT = -1;
    this.rayMesh.visible = this.haloMesh.visible = false;
  }

  private stoneOf(gem: GemId, seed: number): void {
    this.clear();
    this.gem = gem;
    const [lo, hi, light] = GEM_LOOK[gem];
    this.u.uLight.value.set(light); this.rayMat.color.set(light); this.haloMat.color.set(light);
    for (const [grp, x, front, s] of [[this.left, -R, -Math.PI / 2, seed], [this.right, R, Math.PI / 2, seed + 2.3]] as const) {
      const m = new THREE.Mesh(stoneHalf(R, [lo, hi], s).build(), MAT.solid), k = new THREE.Mesh(cracks(s, front), this.crackMat);
      m.castShadow = m.receiveShadow = true;
      m.position.x = k.position.x = x;
      grp.add(m, k); this.halves.push(m, k);
    }
    const g = new Geo(); gemCut(g, gem, { s: 0.62, rot: gem === 'amethyst' ? [0.2, 0, 0] : [0.98, 0, 0], glow: 0.8 });
    this.gemObj = new THREE.Mesh(g.build(), this.gemMat); this.gemObj.castShadow = true; this.gemObj.visible = false;
    this.group.add(this.gemObj);
    this.fold(0);
  }

  /** How far the halves are open: 0 = one stone, 1 = both faces to the camera. */
  private fold(k: number): void {
    const a = lerp(Math.PI / 2, 0.3, k);
    this.left.rotation.y = a; this.right.rotation.y = -a;
  }

  cue(c: GeodeCue): void {
    if (!this.active) return;
    switch (c.op) {
      case 'new':
        this.hang(c.tools ?? [10, 5, 1]);
        this.stoneOf(c.gem, 1 + ((c.seed * 0.618) % 1) * 9);
        this.kTo = c.k ?? 0; this.u.uK.value = 0; this.dropT = 0; this.flash = 0;
        break;
      case 'hit': {
        const q = this.tools.find(x => x.by === c.by) ?? this.tools[0]!;
        if (q.t < READY + FALL) this.land(q); // the last blow was still on its way: it counts now
        q.from.copy(q.obj.position); q.fromA = q.obj.rotation.z; q.t = q.t < READY + FALL + STAY ? READY * 0.4 : 0;
        this.next = c.k;
        break;
      }
      case 'back': this.kTo = c.k; this.wobV -= 1.4; break;
      case 'over': this.kTo = 0; this.next = null; this.overT = 0; this.wobV = 4.5; break;
      case 'open': this.next = null; this.kTo = 1; this.openT = 0; break;
      case 'keep': if (this.openT >= 0) this.keepT = 0; break;
      case 'idle': this.kTo = 0; this.next = null; if (!this.halves.length) this.stoneOf('ruby', 1); break;
    }
  }
  /** How far the cracks reach when the hammer that is on its way lands. */
  private next: number | null = null;

  private land(q: Tool): void {
    if (this.next !== null) { this.kTo = this.next; this.next = null; }
    const s = HAMMERS[q.by]?.s ?? 1, p = this.at(_w.set(0.2, REST + 0.32, 0.26));
    this.flash = Math.max(this.flash, 0.5 + s * 0.4); this.wobV += 2.6 * s; this.tiltV -= 2.4 * s; this.shake = Math.max(this.shake, 0.012 * s * s);
    this.particles.crumbs(p.x, p.y, p.z, Math.round(4 * s * s), '#D9C3DE'); this.particles.crumbs(p.x, p.y, p.z, Math.round(2 * s), '#A98DB8');
    glints(this.particles, p, Math.round(4 + 7 * s * this.kTo), GEM_LOOK[this.gem][2]);
  }

  update(dt: number, t: number): void {
    if (!this.active) return;
    const { actor: a, friend: f } = this, look = this.focus.clone();
    if (a && !a.walking) { a.face(look.x, look.z); a.critter.lookAt(look); }
    this.u.uTime.value = t;
    this.u.uK.value = damp(this.u.uK.value, this.kTo, this.kTo < this.u.uK.value ? 5 : 11, dt);
    this.flash = Math.max(0, this.flash - dt * 3.4); this.u.uFlash.value = clamp01(this.flash);
    this.shake = damp(this.shake, 0, 9, dt);

    // the stone falls on the cushion, trembles with every blow, and jumps when it was one too many
    let y = REST;
    if (this.dropT >= 0) {
      this.dropT += dt; const q = this.dropT / 0.34;
      if (q < 1) y += 1.5 * (1 - q * q);
      else { this.dropT = -1; this.wobV += 4.2; const p = this.at(_w.set(0, CUSHION[1], 0.3)); this.particles.puff(p.x, p.y, p.z, '#F3DDEE'); this.particles.crumbs(p.x, p.y + 0.05, p.z, 5, '#E3CDE6'); }
    }
    if (this.overT >= 0) {
      this.overT += dt; const q = this.overT / 0.62;
      if (q < 1) { y += Math.abs(Math.sin(q * Math.PI * 2)) * 0.2 * (1 - q); this.stone.rotation.y = Math.sin(q * TAU * 2.5) * 0.3 * (1 - q); } else { this.overT = -1; this.stone.rotation.y = 0; }
    }
    this.wobV += (-this.wob * 260 - this.wobV * 13) * dt; this.wob += this.wobV * dt;
    this.tiltV += (-this.tilt * 210 - this.tiltV * 12) * dt; this.tilt += this.tiltV * dt;
    const w = Math.max(-0.16, Math.min(0.16, this.wob));

    // it opens like a book
    let k = 0, up = 0;
    if (this.openT >= 0) {
      const was = this.openT; this.openT += dt;
      if (was < 0.22 && this.openT >= 0.22) this.burst();
      k = easeOutBack(clamp01((this.openT - 0.2) / 0.62)); up = clamp01((this.openT - 0.34) / OPEN);
      if (this.openT < 0.22) { const e = this.openT / 0.22; this.stone.scale.set(1 + 0.05 * Math.sin(e * 40), 1 + 0.05 * Math.sin(e * 40 + 1), 1); }
    }
    this.fold(Math.max(0, k));
    this.stone.position.set(0, y - 0.05 * clamp01(k) + R * 0.94 * (-w * 0.5), CUSHION[2] + (k > 0 ? 0.3 * k : 0));
    if (this.openT < 0 || this.openT > 0.22) this.stone.scale.set(1 + w * 0.6, 1 - w, 1 + w * 0.6);
    this.stone.rotation.z = this.tilt * 0.35;

    this.hammers(dt);
    this.jewel(dt, t, up);

    // light escapes through the cracks before it opens
    this.spark -= dt;
    if (this.openT < 0 && this.u.uK.value > 0.3 && this.spark <= 0) {
      this.spark = lerp(0.7, 0.16, this.u.uK.value);
      const p = this.at(_w.set(rand(-0.3, 0.3), REST + rand(0, 0.36), 0.42)); glints(this.particles, p, 1, GEM_LOOK[this.gem][2], 0.6);
    }
    if (!this.there && f && !f.walking) this.there = true;
  }

  private burst(): void {
    const p = this.at(_w.set(0, REST + 0.1, 0.3)), [, hi, light] = GEM_LOOK[this.gem];
    this.flash = 1.4; this.shake = 0.03;
    glints(this.particles, p, 46, light, 1.9); glints(this.particles, p, 16, hi, 1.4);
    this.particles.crumbs(p.x, p.y, p.z, 12, '#D9C3DE'); this.particles.crumbs(p.x, p.y, p.z, 8, hi);
    this.actor?.critter.play('cheer'); this.friend?.critter.play('cheer');
  }

  private hammers(dt: number): void {
    for (const q of this.tools) {
      const o = q.obj, s = HAMMERS[q.by]?.s ?? 1, L = 0.44 * s, was = q.t;
      if (q.t > 8) continue;
      q.t += dt;
      // the hand's place: from there the hammer turns; it strikes the stone's right shoulder
      const gx = R * 0.86 + 0.14 * s * 0.8 + Math.sin(0.62) * L, gy = REST + R * 0.62 + 0.1 * s - Math.cos(0.62) * L, gz = 0.24;
      const pose = (a: number, v: THREE.Vector3): THREE.Vector3 => v.set(gx - Math.sin(a) * L, gy + Math.cos(a) * L, gz);
      if (q.t < READY) { const e = smoothstep(0, 1, q.t / READY); o.position.lerpVectors(q.from, pose(-0.62, _v), e); o.rotation.z = lerp(q.fromA, -0.62, e); }
      else if (q.t < READY + FALL) { const e = (q.t - READY) / FALL, a = lerp(-0.62, 0.62, e * e); o.position.copy(pose(a, _v)); o.rotation.z = a; }
      else {
        if (was < READY + FALL) this.land(q);
        const e = q.t - READY - FALL;
        if (e < STAY) { const a = 0.62 - 0.4 * Math.sin((e / STAY) * Math.PI / 2); o.position.copy(pose(a, _v)); o.rotation.z = a; }
        else { const h = smoothstep(0, 1, clamp01((e - STAY) / HOME)); o.position.lerpVectors(pose(0.22, _v).clone(), q.hook, h); o.position.y += Math.sin(h * Math.PI) * 0.16; o.rotation.z = lerp(0.22, 0, h); if (h >= 1) { q.t = 9; o.position.copy(q.hook); o.rotation.z = 0; } }
      }
    }
  }

  private jewel(dt: number, t: number, up: number): void {
    const g = this.gemObj; if (!g) return;
    if (this.openT < 0 || up <= 0) { g.visible = this.rayMesh.visible = this.haloMesh.visible = false; return; }
    const e = 1 - (1 - up) ** 3, still = up >= 1; let s = 0.25 + 0.75 * easeOutBack(clamp01(up * 1.3));
    g.visible = true;
    _w.set(0, REST + 0.02 + 0.72 * e + (still ? Math.sin(t * 1.9) * 0.035 : 0), 0.5 + 0.16 * e);
    if (this.keepT >= 0) {
      this.keepT += dt; const q = clamp01(this.keepT / 0.55), a = this.actor;
      if (a) { const to = _v.set(a.x, a.y + 0.62, a.z).sub(this.group.position).applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.group.rotation.y); _w.lerp(to, q * q); _w.y += Math.sin(q * Math.PI) * 0.45; }
      s *= 1 - q * q * 0.9;
      if (q >= 1) { g.visible = false; this.rayMesh.visible = this.haloMesh.visible = false; this.openT = -1; this.keepT = -1; const p = this.at(_w); glints(this.particles, p, 16, GEM_LOOK[this.gem][2]); this.actor?.critter.play('hop'); this.clear(); return; }
    }
    g.position.copy(_w); g.scale.setScalar(s); g.rotation.y = (1 - e) * 11 + Math.sin(t * 0.8) * 0.5;
    this.rayMesh.visible = this.haloMesh.visible = true;
    this.rayMesh.position.set(_w.x, _w.y, _w.z - 0.4); this.haloMesh.position.copy(this.rayMesh.position);
    const lit = clamp01((up - 0.15) / 0.4) * (this.keepT >= 0 ? 1 - clamp01(this.keepT / 0.3) : 1);
    this.rayMat.opacity = lit * 0.5; this.haloMat.opacity = lit * 0.55;
    this.spark -= dt;
    if (this.spark <= 0) { this.spark = still ? 0.3 : 0.05; const p = this.at(_x.set(_w.x + rand(-0.4, 0.4), _w.y + rand(-0.36, 0.4), _w.z)); glints(this.particles, p, still ? 1 : 2, GEM_LOOK[this.gem][2], 0.5); }
  }

  billboard(cam: THREE.Camera, t: number): void {
    if (!this.rayMesh?.visible) return;
    for (const m of [this.rayMesh, this.haloMesh]) m.quaternion.copy(this.group.quaternion).invert().multiply(cam.quaternion);
    this.rayMesh.rotateZ(t * 0.25); this.rayMesh.scale.setScalar(1.3 + Math.sin(t * 2.2) * 0.05); this.haloMesh.scale.setScalar(1.05);
  }

  view(portrait: boolean): ShowView {
    const open = this.openT > 0, p = this.at(_w.set(0, open ? 1.42 : 1.26, 0.1)), j = this.shake;
    return { x: p.x + rand(-j, j), y: p.y + rand(-j, j), z: p.z, yaw: this.group.rotation.y, pitch: portrait ? 0.4 : 0.34, across: portrait ? (open ? 3.1 : 3.3) : 4.5, tall: open ? 2.2 : 2.1, range: 7 };
  }

  /** Cuarzo looks at his stone while somebody works on it. */
  watch(a: Actor, dt: number): boolean {
    if (!this.active || a !== this.friend) return false;
    const l = this.focus; if (!a.walking) a.face(l.x, l.z); a.critter.lookAt(l); a.critter.happy = damp(a.critter.happy, this.openT > 0 ? 1 : 0.35, 3, dt);
    return true;
  }
}

export type { V3 };
