/**
 * One little planet, built from its look: the ground with its lakes, the road with kerbs and pennants, and
 * everything that grows, merged in sectors so what is over the horizon is not drawn. Things that move
 * (sails, clouds) are few and shared.
 */
import * as THREE from 'three';
import { Geo, rng, withDetail } from '../kit/geo';
import { MAT, softMaterial } from '../kit/material';
import { TAU, clamp01, hash01, lerp, smoothstep } from '../kit/math';
import { col, mix, shade, type ColorLike } from '../kit/palette';
import { cloudGeo } from '../render/sky';
import { createPondMaterial } from '../render/water';
import type { Model } from '../models/types';
import { Course, LAP, R, ROAD } from './course';
import { PLANETS, type PlanetId, type PlanetLook } from './planets';
import { racePlant, sails } from './props';

const SECTORS = 16;
/** Rows of ground, from the middle of the road out to the poles. */
const ROWS = [0, 2.2, 3.05, 3.9, 5, 6.6, 8.8, 11.4, 14.4, 17.8, 21.6, 25.8, 30.4, 35.4, 40.8, 46.6, 53, R * Math.PI / 2];

const SKY_VERT = /* glsl */ `varying vec3 vDir; void main() { vDir = position; vec4 p = projectionMatrix * viewMatrix * vec4( position + cameraPosition, 1.0 ); gl_Position = p.xyww; }`;
const SKY_FRAG = /* glsl */ `
uniform vec3 uLow; uniform vec3 uMid; uniform vec3 uTop; uniform float uStars; uniform float uTime; uniform mat3 uTurn; varying vec3 vDir;
float hash3( vec3 p ) { return fract( sin( dot( p, vec3( 12.9898, 78.233, 37.719 ) ) ) * 43758.5453 ); }
void main() {
  vec3 d = normalize( vDir ); float h = d.y;
  vec3 c = mix( uLow, uMid, smoothstep( -0.42, 0.04, h ) ); c = mix( c, uTop, smoothstep( 0.0, 0.62, h ) );
  if ( uStars > 0.01 ) {
    vec3 q = uTurn * d * 64.0, g = floor( q ); float r = hash3( g );
    float star = step( 0.978, r ) * smoothstep( 0.42, 0.06, length( fract( q ) - 0.5 ) ) * ( 0.6 + 0.4 * sin( uTime * ( 1.0 + r * 3.0 ) + r * 90.0 ) );
    c += vec3( 1.0, 0.96, 0.84 ) * star * uStars * smoothstep( -0.35, 0.1, h );
  }
  gl_FragColor = vec4( c, 1.0 );
  #include <colorspace_fragment>
}`;

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _c = new THREE.Color(), Z = new THREE.Vector3(0, 0, 1);

interface Sector { soft: THREE.Mesh | null; hard: THREE.Mesh | null; mid: number }

export class Planet {
  /** The ball: turns under the race. Its children live in the course's space. */
  readonly ball = new THREE.Group();
  /** What stays: the sky and the other little planets in it. */
  readonly around = new THREE.Group();
  readonly look: PlanetLook;
  readonly course: Course;
  private sectors: Sector[] = [];
  private geos: THREE.BufferGeometry[] = []; private mats: THREE.Material[] = []; private maps: THREE.Texture[] = [];
  private mills: THREE.InstancedMesh | null = null; private millAt: { th: number; m: THREE.Matrix4 }[] = [];
  private far = new THREE.Group();
  private sky: THREE.ShaderMaterial;

  constructor(readonly id: PlanetId, private seed = 1) {
    const L = this.look = PLANETS[id];
    this.course = new Course(L.bends, L.hills, p => L.rise * (0.35 + 0.65 * Math.sin(p.x * 0.19 + p.y * 0.12 + p.z * 0.05 + this.seed) * Math.sin(p.z * 0.16 - p.x * 0.09 + p.y * 0.04 + 1) + 0.42 * Math.sin(p.y * 0.23 + p.z * 0.19 - p.x * 0.26 + 2)));
    this.sky = new THREE.ShaderMaterial({
      uniforms: { uLow: { value: new THREE.Color(L.sky[0]) }, uMid: { value: new THREE.Color(L.sky[1]) }, uTop: { value: new THREE.Color(L.sky[2]) }, uStars: { value: L.stars }, uTime: { value: 0 }, uTurn: { value: new THREE.Matrix3() } },
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
    });
    const domeGeo = new THREE.SphereGeometry(1, 24, 16), skyMesh = new THREE.Mesh(domeGeo, this.sky);
    skyMesh.frustumCulled = false; skyMesh.renderOrder = -100;
    this.geos.push(domeGeo); this.mats.push(this.sky);
    this.around.add(skyMesh, this.far);
    this.ground(); this.water(); this.plants(); this.clouds(); this.neighbours();
  }

  // ───────── the ground and the road ─────────

  private ground(): void {
    const L = this.look, C = this.course, g = new Geo(), N = 252, M = ROWS.length * 2 - 1;
    const lo = col(L.ground.lo), hi = col(L.ground.hi), edge = col(L.ground.edge), spot = col(L.ground.spot);
    const pos = new Float32Array((N + 1) * M * 3), idx: number[] = [], where: [number, number][] = [];
    for (let i = 0; i <= N; i++) {
      const th = (i / N) * TAU, mid = C.mid(th);
      for (let j = 0; j < M; j++) {
        const k = j - (ROWS.length - 1), e = Math.sign(k) * ROWS[Math.abs(k)]!, u = e + mid * (1 - smoothstep(22, 58, Math.abs(e)));
        C.at(th, u, C.ground(th, u) - (Math.abs(e) < ROAD / 2 ? 0.12 : 0.02), _v);
        pos.set([_v.x, _v.y, _v.z], (i * M + j) * 3); where.push([th, u]);
        if (i < N && j < M - 1) { const a = i * M + j, b = a + M; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      }
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); bg.setIndex(idx); bg.computeVertexNormals();
    // the first and the last column are the same place: one normal for both
    const nor = bg.getAttribute('normal') as THREE.BufferAttribute;
    for (let j = 0; j < M; j++) { const a = j, b = N * M + j; _v.set(nor.getX(a) + nor.getX(b), nor.getY(a) + nor.getY(b), nor.getZ(a) + nor.getZ(b)).normalize(); nor.setXYZ(a, _v.x, _v.y, _v.z); nor.setXYZ(b, _v.x, _v.y, _v.z); }
    let n = 0;
    g.add(bg, { c: { fn: () => {
      const [th, u] = where[n++]!, d = Math.abs(u - C.mid(th)), h = C.ground(th, u);
      C.at(th, u, 0, _v);
      const t = clamp01(0.5 + 0.32 * Math.sin(_v.x * 0.42 + _v.y * 0.21 + _v.z * 0.13) + 0.26 * Math.sin(_v.z * 0.61 - _v.x * 0.5 + _v.y * 0.3 + 1) + h * 0.12);
      _c.copy(lo).lerp(hi, t);
      if (hash01(n * 0.37) > 0.93) _c.lerp(spot, 0.4);
      _c.lerp(edge, (1 - smoothstep(ROAD / 2 + 0.2, ROAD / 2 + 1.7, d)) * 0.85);
      if (L.water) _c.lerp(edge, 1 - smoothstep(L.water.level - 0.05, L.water.level + 0.55, h));
      return _c;
    } } });
    this.road(g);
    this.add(g, MAT.solid, false, true);
  }

  /** The road: flat stones, dashes between the lanes, a striped kerb on each side and the start line. */
  private road(g: Geo): void {
    const L = this.look, C = this.course, N = 252, half = ROAD / 2, ca = col(L.road[0]), cb = col(L.road[1]), dash = col(L.dash), k0 = col(L.kerb[0]), k1 = col(L.kerb[1]);
    const quad = (th0: number, th1: number, e0: number, e1: number, h0: number, h1: number, c: THREE.Color): void => {
      const base = g.vertexCount;
      for (const [th, e, h] of [[th0, e0, h0], [th0, e1, h1], [th1, e0, h0], [th1, e1, h1]] as const) {
        const u = C.mid(th) + e; C.at(th, u, C.road(th) + h, _v); g.pos.push(_v.x, _v.y, _v.z);
        C.up(th, u, _v); if (h1 !== h0) { C.at(th, u + Math.sign(h0 - h1) * 1.2, 1 - R, _s); _v.add(_s).normalize(); } g.nor.push(_v.x, _v.y, _v.z);
        g.colr.push(c.r, c.g, c.b); g.fx.push(0, 0);
      }
      g.idx.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
    };
    const step = TAU / N;
    for (let i = 0; i < N; i++) {
      const a = i * step, b = a + step;
      for (let k = 0; k < 6; k++) quad(a, b, -half + (k * ROAD) / 6, -half + ((k + 1) * ROAD) / 6, 0, 0, _c.copy(ca).lerp(cb, 0.15 + 0.75 * hash01(i * 7.1 + k * 3.7 + (k % 2 ? i % 2 : 0))).clone());
      if (i % 4 < 2) for (const e of [-0.9, 0.9]) quad(a + step * (i % 4 ? 0 : 0.35), b - step * (i % 4 ? 0.35 : 0), e - 0.07, e + 0.07, 0.022, 0.022, dash);
      const c = i % 2 ? k0 : k1;
      for (const s of [-1, 1] as const) {
        const e = [half - 0.05, half + 0.06, half + 0.26, half + 0.4], h = [0, 0.13, 0.13, -0.06];
        for (let k = 0; k < 3; k++) { if (s > 0) quad(a, b, e[k]!, e[k + 1]!, h[k]!, h[k + 1]!, c); else quad(a, b, -e[k + 1]!, -e[k]!, h[k + 1]!, h[k]!, c); }
      }
    }
    // a chequered line at the start
    const ink = col('#5A4A72'), white = col('#FFFFFF'), sq = ROAD / 12;
    for (let r = 0; r < 3; r++) for (let k = 0; k < 12; k++) quad((r * sq) / R, ((r + 1) * sq) / R, -half + k * sq, -half + (k + 1) * sq, 0.03, 0.03, (r + k) % 2 ? ink : white);
  }

  private water(): void {
    const w = this.look.water; if (!w) return;
    const geo = new THREE.SphereGeometry(R + w.level, 90, 60), mat = createPondMaterial(w.shallow, w.deep);
    this.geos.push(geo); this.mats.push(mat);
    this.ball.add(new THREE.Mesh(geo, mat));
  }

  // ───────── what grows ─────────

  private plants(): void {
    const L = this.look, C = this.course, r = rng(97 + this.seed * 31 + this.id.length * 7);
    const parts = Array.from({ length: SECTORS }, () => ({ soft: new Geo(), hard: new Geo() }));
    const put = (m: Model, th: number, u: number, s: number, yaw: number, back = false, sink = 0.05): void => {
      const p = parts[Math.floor((((th / TAU) % 1) + 1) % 1 * SECTORS) % SECTORS]!;
      C.at(th, u, C.ground(th, u) - sink * s, _v); C.stand(th, u, yaw, 0, _q, back);
      const x = { at: [_v.x, _v.y, _v.z] as [number, number, number], q: _q, s };
      if (m.soft) p.soft.merge(m.soft, x);
      if (m.hard) p.hard.merge(m.hard, x);
    };
    const taken: [number, number, number][] = [];
    for (const P of L.plants) {
      // a few of each kind, set down many times
      const kinds = withDetail(0.62, () => Array.from({ length: 4 }, () => racePlant(P.model, P.params, r)));
      for (let i = 0, tries = 0; i < P.n && tries < P.n * 9; tries++) {
        const th = r() * TAU, side = r() < 0.5 ? -1 : 1, off = ROAD / 2 + P.from + (P.to - P.from) * r() ** 1.25, u = C.mid(th) + side * off, s = lerp(P.size[0], P.size[1], r());
        if (P.dry && L.water && C.ground(th, u) < L.water.level + 0.12) continue;
        const along = th * R;
        if (taken.some(([a, b, g]) => { let d = Math.abs(a - along); d = Math.min(d, LAP - d); return d * d + (b - u) ** 2 < (Math.max(g, P.gap) * 0.5 + P.gap * 0.5) ** 2 * 0.72; })) continue;
        // the start arch keeps its place
        if ((along < 6 || along > LAP - 6) && off < ROAD / 2 + 2.6) continue;
        taken.push([along, u, P.gap]);
        // houses look at the road and a little at whoever comes
        const yaw = P.faces ? side * 0.7 + (r() - 0.5) * 0.3 : r() * TAU;
        const kind = kinds[Math.floor(r() * kinds.length)]!;
        put(kind, th, u, s, yaw, !!P.faces);
        if (P.model === 'windmill') { C.at(th, u, C.ground(th, u) - 0.05 * s, _v); C.stand(th, u, yaw, 0, _q, true); this.millAt.push({ th, m: new THREE.Matrix4().compose(_s.set(0, 1.98 * s, 0.62 * s).applyQuaternion(_q).add(_v), _q, new THREE.Vector3(s, s, s)) }); }
        i++;
      }
    }
    this.pennants(put);
    parts.forEach((p, i) => {
      const s: Sector = { soft: null, hard: null, mid: ((i + 0.5) / SECTORS) * TAU };
      if (p.soft.vertexCount) s.soft = this.add(p.soft, MAT.soft, true, false);
      if (p.hard.vertexCount) s.hard = this.add(p.hard, MAT.solid, true, true);
      this.sectors.push(s);
    });
    if (this.millAt.length) {
      const geo = sails().build(); this.geos.push(geo);
      this.mills = new THREE.InstancedMesh(geo, MAT.soft, this.millAt.length); this.mills.frustumCulled = false;
      this.ball.add(this.mills);
    }
  }

  /** Little flags on canes along both sides: they tell how fast you go. */
  private pennants(put: (m: Model, th: number, u: number, s: number, yaw: number, back?: boolean, sink?: number) => void): void {
    const L = this.look, C = this.course;
    const kinds = L.pennants.map(c => {
      const g = new Geo();
      g.cyl(0.03, 0.035, 1.02, { at: [0, 0.5, 0], c: '#FFFDF6' }, 6).ball(0.05, { at: [0, 1.04, 0], c: '#FFE27A' }, 6);
      g.extrude([[0, 0], [0, 0.36], [0.52, 0.18]], 0.02, { at: [0.02, 0.62, -0.01], c: { y: [shade(c, 0.08), c] }, sway: 0.7 }, 0, 1);
      return { soft: g } as Model;
    });
    const n = 42;
    for (let i = 0; i < n; i++) for (const side of [-1, 1] as const) {
      const th = ((i + (side > 0 ? 0.5 : 0.06)) / n) * TAU;
      if (th * R < 3 || th * R > LAP - 3) continue;
      put(kinds[(i * 2 + (side > 0 ? 1 : 0)) % kinds.length]!, th, C.mid(th) + side * (ROAD / 2 + 0.72), 1, side > 0 ? 0 : Math.PI, true, 0);
    }
  }

  private clouds(): void {
    const r = rng(this.seed * 13 + 5), mat = softMaterial({ wrap: 0.75, rim: 0.5, selfGlow: 0.12, color: this.look.cloud });
    mat.fog = false; this.mats.push(mat);
    const geos = [cloudGeo(3), cloudGeo(8)]; this.geos.push(...geos);
    for (const [i, geo] of geos.entries()) {
      const n = 9, mesh = new THREE.InstancedMesh(geo, mat, n); mesh.frustumCulled = false;
      for (let k = 0; k < n; k++) {
        const th = ((k + i * 0.5 + r() * 0.4) / n) * TAU, u = (r() < 0.5 ? -1 : 1) * (7 + r() * 19);
        this.course.at(th, u, 8.5 + r() * 6, _v); this.course.stand(th, u, 0, 0, _q); const s = 0.9 + r() * 1.1;
        mesh.setMatrixAt(k, _m.compose(_v, _q, _s.set(s, s, s)));
      }
      this.ball.add(mesh);
    }
  }

  /** Other little planets, far away. */
  private neighbours(): void {
    const g = new Geo(), r = rng(this.seed + 40), others = (Object.keys(PLANETS) as PlanetId[]).filter(p => p !== this.id);
    others.forEach((p, i) => {
      const L = PLANETS[p], a = -0.95 + (i / (others.length - 1)) * 1.9 + (r() - 0.5) * 0.2, d = 150, y = 22 + (i % 2 ? 34 : 8) + r() * 12, at: [number, number, number] = [Math.sin(a) * d, y, -Math.cos(a) * d], R0 = 5.5 + r() * 3.5;
      const lo = mix(L.ground.lo, this.look.sky[1], 0.3), hi = mix(L.ground.hi, this.look.sky[1], 0.2), sea = mix(L.water?.shallow ?? L.ground.spot, this.look.sky[1], 0.25);
      g.ball(R0, { at, c: { fn: q => { const w = Math.sin(q.x * 0.55 + i) + Math.sin(q.y * 0.7 + i * 2) + Math.sin(q.z * 0.6); return w < -0.35 ? sea : w > 0.8 ? hi : lo; } }, glow: 0.4 }, 26);
      if (i % 2 === 0) { g.ring(R0 * 1.62, R0 * 0.11, { at, rot: [1.25, 0.25, 0], s: [1, 1, 0.25], c: mix('#FFE9B8', this.look.sky[1], 0.2), glow: 0.4 }, 40, 6); }
    });
    const mat = softMaterial({ wrap: 0.7, rim: 0.8, selfGlow: 0.18 }); mat.fog = false; this.mats.push(mat);
    const geo = g.build(); this.geos.push(geo);
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; this.far.add(m);
  }

  private add(g: Geo, mat: THREE.Material, cast: boolean, receive: boolean): THREE.Mesh {
    const geo = g.build(); this.geos.push(geo);
    const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive;
    this.ball.add(m);
    return m;
  }

  // ───────── every frame ─────────

  /** `th` = where the race is; `whole` = the planet is seen from afar, so all of it is drawn. */
  update(t: number, th: number, whole: boolean): void {
    for (const s of this.sectors) {
      let d = (s.mid - th) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
      const on = whole || (d > -0.5 && d < 1.06);
      if (s.soft) s.soft.visible = on;
      if (s.hard) s.hard.visible = on;
    }
    if (this.mills) {
      this.millAt.forEach((q, i) => this.mills!.setMatrixAt(i, _m.copy(q.m).multiply(new THREE.Matrix4().makeRotationFromQuaternion(_q2.setFromAxisAngle(Z, t * 0.9 + i)))));
      this.mills.instanceMatrix.needsUpdate = true;
    }
    this.sky.uniforms.uTime!.value = t;
    // the far sky turns a little as you go round
    const a = th * 0.12;
    this.far.rotation.set(0, Math.sin(a) * 0.12, 0); this.far.position.y = Math.sin(th * 0.5) * 3;
    (this.sky.uniforms.uTurn!.value as THREE.Matrix3).set(1, 0, 0, 0, Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a));
  }

  tris(): number { let n = 0; for (const g of this.geos) n += (g.index?.count ?? g.getAttribute('position').count) / 3; return n; }

  dispose(): void {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    for (const m of this.maps) m.dispose();
    this.ball.parent?.remove(this.ball); this.around.parent?.remove(this.around);
  }
}

export type { ColorLike };
