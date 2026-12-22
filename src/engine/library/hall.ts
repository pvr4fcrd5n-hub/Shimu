/**
 * The hall of the Biblioteca Mágica: a round floor of planks on a cloud, two curved walls of shelves
 * and no roof at all: it is open to the stars. Everything still is merged into a few meshes; what
 * moves (lanterns, globe, twinkling stars, a shooting star, the cloud under the big book) is posed in
 * `update`. The books that fly and the big pop-up book are added by LibraryScene.
 */
import * as THREE from 'three';
import { Geo, rng, starShape, type V3 } from '../kit/geo';
import { softMaterial } from '../kit/material';
import { TAU, clamp01, hash01, lerp, smoothstep } from '../kit/math';
import { col, lighten, mix, shade } from '../kit/palette';
import { emblem } from './book';

/** Lit by the evening, and a little by itself: the hall must read well on a dim phone. */
const HALL = softMaterial({ wrap: 0.5, rim: 0.7, selfGlow: 0.16 });
const GLOW = softMaterial({ wrap: 0.7, rim: 0.3, selfGlow: 0.3 });

const WOOD = '#D99A62', WOOD_D = '#A86B45', WOOD_L = '#F0C08A', GOLD = '#FFD479';
const SPINES = ['#5E86D0', '#8E6BC4', '#D9668F', '#E8806A', '#E9A94A', '#3FA68E', '#7FB6EA', '#F4E4C2', '#B65C8E', '#5B63B8', '#7CC48A'];

/** Where the arcs of shelves stand: angles from the back (−z), in degrees, and each bay's height. */
const BAYS: readonly [number, number][] = [[27, 2.45], [43, 2.95], [59, 3.3], [75, 3.0], [91, 2.5]];
const R_SHELF = 3.75, BAY_W = 1.0, BAY_D = 0.36, ROW = 0.42;
/** The low stand in the middle, and the cloud on it where the big book opens. */
export const STAND = { y: 0.62, z: 0.2 };

const onArc = (deg: number, r: number): [number, number, number] => { const a = (deg * Math.PI) / 180; return [Math.sin(a) * r, -Math.cos(a) * r, a]; };

/** Things that live on a shelf among the books. */
function curio(g: Geo, kind: number, x: number, y: number, z: number): void {
  switch (kind % 6) {
    case 0: // a jar of stars
      g.turned([[0, 0], [0.085, 0.005], [0.095, 0.08], [0.09, 0.17], [0.055, 0.2], [0.055, 0.22]], { at: [x, y, z], c: '#BFE3F5' }, 14, 3);
      g.cyl(0.062, 0.062, 0.035, { at: [x, y + 0.232, z], c: '#C98F5E' }, 12);
      for (const [dx, dy] of [[-0.03, 0.06], [0.035, 0.1], [-0.01, 0.14]] as const) g.star(0.036, 0.03, { at: [x + dx, y + dy, z + 0.085], c: '#FFE27A', glow: 1 });
      break;
    case 1: // a small globe
      g.cyl(0.055, 0.07, 0.03, { at: [x, y + 0.015, z], c: WOOD_D }, 12); g.cyl(0.012, 0.012, 0.06, { at: [x, y + 0.05, z], c: GOLD }, 6);
      g.ball(0.095, { at: [x, y + 0.165, z], c: { fn: p => (Math.sin(p.x * 40 + 1) * Math.sin(p.y * 34) > 0.12 ? col('#8FD67E') : col('#5FB4E8')) } }, 18);
      break;
    case 2: // a potted plant
      g.turned([[0, 0], [0.06, 0], [0.078, 0.1], [0.085, 0.11]], { at: [x, y, z], c: '#E8806A' }, 12, 2);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.blade([[x, y + 0.1, z], [x + Math.cos(a) * 0.06, y + 0.2, z + Math.sin(a) * 0.05], [x + Math.cos(a) * 0.13, y + 0.2 + (i % 2) * 0.05, z + Math.sin(a) * 0.09]], t => 0.03 * Math.sin(Math.PI * Math.min(0.96, t + 0.1)), 0.01, { c: i % 2 ? '#7CC98A' : '#5FB87E' }, 5); }
      break;
    case 3: // a paper-shade lamp
      g.cyl(0.05, 0.06, 0.02, { at: [x, y + 0.01, z], c: GOLD }, 12); g.cyl(0.01, 0.01, 0.12, { at: [x, y + 0.08, z], c: GOLD }, 6);
      g.cyl(0.055, 0.1, 0.12, { at: [x, y + 0.19, z], c: { y: ['#FFE9B0', '#FFC978'] }, glow: 1.1 }, 14);
      break;
    case 4: // an hourglass
      for (const dy of [0.01, 0.23]) g.cyl(0.07, 0.07, 0.022, { at: [x, y + dy, z], c: WOOD_D }, 12);
      g.turned([[0.055, 0.02], [0.055, 0.07], [0.012, 0.12], [0.055, 0.17], [0.055, 0.22]], { at: [x, y, z], c: { y: ['#FFD98A', '#D7EDF7'] } }, 12, 4);
      break;
    default: // a shell and a pebble
      emblem(g, 'shell', '#FFB9C8', 0.2, [x - 0.03, y + 0.09, z + 0.03]); g.ball(0.035, { at: [x + 0.09, y + 0.03, z + 0.04], s: [1.2, 0.8, 1], c: '#C9C0DE' }, 8);
  }
}

/** One bay of shelves, its back to −z, standing on y = 0 and centred on x. */
function bay(h: number, seed: number): Geo {
  const g = new Geo(), R = rng(seed), W = BAY_W, D = BAY_D, rows = Math.round((h - 0.28) / ROW), top = 0.12 + rows * ROW;
  g.box(W, top + 0.1, 0.03, { at: [0, (top + 0.1) / 2, -D / 2], c: { y: ['#7E4E3E', '#93604A'] } }, 0);
  for (const s of [-1, 1]) g.box(0.06, top + 0.12, D, { at: [s * (W / 2 - 0.03), (top + 0.12) / 2, 0], c: { y: [WOOD_D, WOOD] } }, 0.012);
  g.box(W, 0.12, D + 0.03, { at: [0, 0.06, 0.005], c: WOOD_D }, 0.012);
  // a crown: a rounded board with a small gold star
  g.box(W + 0.07, 0.07, D + 0.07, { at: [0, top + 0.12, 0], c: { y: [WOOD, WOOD_L] } }, 0.02);
  const cr: [number, number][] = [[-W * 0.42, 0], [W * 0.42, 0]];
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI; cr.push([Math.cos(a) * W * 0.42, Math.sin(a) * 0.2]); }
  g.extrude(cr, 0.06, { at: [0, top + 0.15, 0.03], c: { y: [WOOD, WOOD_L] } }, 0.012, 2);
  g.star(0.075, 0.03, { at: [0, top + 0.235, 0.07], c: GOLD, glow: 0.7 });
  for (let r = 0; r < rows; r++) {
    const y = 0.12 + r * ROW;
    if (r) g.box(W - 0.08, 0.035, D - 0.02, { at: [0, y - 0.005, 0], c: { y: [WOOD_D, WOOD] } }, 0.006);
    // books side by side, with a gap where something else stands
    const y0 = y + 0.014, L = W / 2 - 0.075, gap = R() < 0.62 ? lerp(-L + 0.12, L - 0.12, R()) : 9;
    let x = -L;
    while (x < L - 0.05) {
      if (Math.abs(x + 0.1 - gap) < 0.12) { curio(g, Math.floor(R() * 6), gap, y0, 0.03); x = gap + 0.125; continue; }
      const w = 0.045 + R() * 0.05, bh = 0.24 + R() * 0.1, d = 0.2 + R() * 0.05, c = SPINES[Math.floor(R() * SPINES.length)];
      const lean = R() < 0.1 && x + 0.13 < L ? 0.2 : 0;
      if (x + w > L) break;
      g.box(w, bh, d, { at: [x + w / 2 + lean * bh * 0.5, y0 + bh / 2, D / 2 - d / 2 - 0.045 - R() * 0.02], rot: [0, 0, -lean], c: { y: [shade(c, 0.12), lighten(c, 0.06)] } }, 0);
      if (R() < 0.5) g.box(w + 0.003, 0.014, d + 0.003, { at: [x + w / 2 + lean * bh * 0.72, y0 + bh * 0.76, D / 2 - d / 2 - 0.05], rot: [0, 0, -lean], c: GOLD, glow: 0.2 }, 0);
      x += w + 0.004 + (lean ? 0.07 : 0);
    }
  }
  return g;
}

/** Planks laid in rings, light and dark. */
function floor(g: Geo, R: number): void {
  const ringGeo = new THREE.RingGeometry(0.0001, R, 120, 30).rotateX(-Math.PI / 2);
  g.add(ringGeo, { c: { fn: p => {
    const r = Math.hypot(p.x, p.z), i = Math.floor(r / 0.46), a = (Math.atan2(p.z, p.x) / TAU + 0.5) * Math.max(6, i * 7) + i * 0.37, k = hash01(Math.floor(a) * 3.7 + i * 11.3);
    const seam = Math.max(smoothstep(0.93, 0.99, (r / 0.46) % 1), 0);
    return mix(mix('#E3AC74', '#F0C48E', k), '#B98052', seam * 0.55);
  } } });
  g.turned([[R, 0.012], [R + 0.09, 0.0], [R + 0.13, -0.09], [R + 0.05, -0.2], [R - 0.2, -0.3], [R - 0.8, -0.5]], { c: { y: [WOOD_D, WOOD_L] } }, 72, 4);
  g.ring(R + 0.09, 0.018, { at: [0, 0.012, 0], c: GOLD, glow: 0.3 }, 90, 6);
}

/** A round night-blue rug: a gold moon, stars and a fringe. */
function rug(g: Geo, r: number): void {
  g.cyl(r, r, 0.02, { at: [0, 0.012, 0], c: { fn: p => mix('#4C5BB0', '#2F3A86', smoothstep(0, r, Math.hypot(p.x, p.z))) } }, 60);
  g.ring(r - 0.03, 0.026, { at: [0, 0.022, 0], c: '#8E7BC9' }, 64, 6);
  g.ring(r - 0.17, 0.013, { at: [0, 0.024, 0], c: GOLD, glow: 0.25 }, 64, 5);
  for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; g.box(0.02, 0.008, 0.09, { at: [Math.sin(a) * (r + 0.05), 0.012, Math.cos(a) * (r + 0.05)], rot: [0, a, 0], c: '#FFF0CE' }, 0); }
  const R = rng(5);
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU + (R() - 0.5) * 0.2, d = r * (0.68 + (i % 2) * 0.12); g.star(0.045 + R() * 0.05, 0.008, { at: [Math.sin(a) * d, 0.026, Math.cos(a) * d], rot: [-Math.PI / 2, 0, R() * 3], c: GOLD, glow: 0.35 }); }
}

/** The arch between the two walls of shelves: a moon gate with a crescent hanging in it. */
function gate(g: Geo, half: number, y0: number, z: number): void {
  const H = 1.42, pts = (k: number): V3[] => Array.from({ length: 25 }, (_, i) => { const a = Math.PI * (i / 24); return [-Math.cos(a) * half * k, y0 + Math.sin(a) * H * k, z] as V3; });
  g.taper(pts(1), () => 0.075, { c: { y: [WOOD, WOOD_L] } }, 36, 9);
  g.taper(pts(1.085), () => 0.028, { c: GOLD, glow: 0.3 }, 36, 6);
  for (const s of [-1, 1]) { g.cyl(0.085, 0.1, y0 + 0.02, { at: [s * half, y0 / 2, z], c: { y: [WOOD_D, WOOD] } }, 12); g.ball(0.12, { at: [s * half, y0 + 0.02, z], c: GOLD, glow: 0.25 }, 12); g.cyl(0.13, 0.15, 0.1, { at: [s * half, 0.05, z], c: WOOD_D }, 12); }
  for (let i = 1; i < 8; i++) { const a = Math.PI * (i / 8); g.star(i === 4 ? 0.15 : 0.075, 0.04, { at: [-Math.cos(a) * half * 1.06, y0 + Math.sin(a) * H * 1.06 + (i === 4 ? 0.08 : 0), z + 0.07], c: '#FFE79A', glow: 0.9 }); }
  // a low balustrade across the opening
  for (let i = 1; i < 9; i++) { const x = lerp(-half, half, i / 9); g.turned([[0.03, 0], [0.045, 0.1], [0.022, 0.2], [0.045, 0.32], [0.028, 0.42]], { at: [x, 0, z + 0.02], c: { y: [WOOD_D, WOOD_L] } }, 8, 3); }
  g.box(half * 2, 0.07, 0.14, { at: [0, 0.45, z + 0.02], c: { y: [WOOD, WOOD_L] } }, 0.02);
}

/** A round paper lantern hanging from y = 0. */
function lantern(c: string): Geo {
  const g = new Geo();
  g.cyl(0.006, 0.006, 0.12, { at: [0, -0.06, 0], c: '#8E7BC9' }, 5);
  g.cyl(0.045, 0.045, 0.025, { at: [0, -0.13, 0], c: GOLD }, 10);
  g.ball(0.135, { at: [0, -0.265, 0], s: [1, 0.92, 1], c: { y: [shade(c, 0.1), mix(c, '#FFF0C4', 0.3)] }, glow: 0.42 }, 16);
  for (const y of [-0.2, -0.265, -0.33]) g.ring(0.128 - Math.abs(y + 0.265) * 0.35, 0.004, { at: [0, y, 0], c: lighten(c, 0.45), glow: 0.4 }, 18, 4);
  g.cyl(0.04, 0.03, 0.02, { at: [0, -0.4, 0], c: GOLD }, 10);
  g.cyl(0.004, 0.018, 0.09, { at: [0, -0.455, 0], c }, 6);
  return g;
}

interface Hanging { mesh: THREE.Mesh; ph: number; base: THREE.Vector3 }

export class Hall {
  readonly group = new THREE.Group();
  /** The cloud on the stand; the big book lies on it. */
  readonly cloud = new THREE.Group();
  private geos: THREE.BufferGeometry[] = []; private mats: THREE.Material[] = [];
  private hanging: Hanging[] = [];
  private twinkle: THREE.MeshBasicMaterial[] = [];
  private globe!: THREE.Object3D; private rim: THREE.Mesh; private comet: THREE.Mesh; private cometMat: THREE.MeshBasicMaterial;
  private halo: THREE.MeshBasicMaterial;

  constructor() {
    const mesh = (g: Geo, m: THREE.Material, cast = false): THREE.Mesh => { const geo = g.build(); this.geos.push(geo); const o = new THREE.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = m === HALL; this.group.add(o); return o; };
    const basic = (o: THREE.MeshBasicMaterialParameters): THREE.MeshBasicMaterial => { const m = new THREE.MeshBasicMaterial({ fog: false, ...o }); this.mats.push(m); return m; };

    // ── the night: a dome from deep blue to rose, a pale moon with its halo, stars in three beats
    const domeGeo = new THREE.SphereGeometry(60, 40, 24), P = domeGeo.getAttribute('position') as THREE.BufferAttribute, cs = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) {
      const t = P.getY(i) / 60, c = t > 0.3 ? mix('#4F4FA8', '#262C6E', clamp01((t - 0.3) / 0.45)) : t > 0.02 ? mix('#B689CC', '#4F4FA8', clamp01((t - 0.02) / 0.28)) : mix('#8E7BC9', '#B689CC', clamp01((t + 0.35) / 0.37));
      cs.set([c.r, c.g, c.b], i * 3);
    }
    domeGeo.setAttribute('color', new THREE.BufferAttribute(cs, 3));
    this.geos.push(domeGeo);
    const dome = new THREE.Mesh(domeGeo, basic({ vertexColors: true, side: THREE.BackSide, depthWrite: false }));
    dome.renderOrder = -10; this.group.add(dome);

    const MOON: V3 = [0.5, 4.6, -30], mr = 3.5, face = new THREE.Vector3(0, 2, 9);
    const haloGeo = new THREE.RingGeometry(mr * 0.9, mr * 2.3, 64, 6), H = haloGeo.getAttribute('position') as THREE.BufferAttribute, ha = new Float32Array(H.count * 4);
    for (let i = 0; i < H.count; i++) { const r = Math.hypot(H.getX(i), H.getY(i)), k = clamp01((r - mr * 0.9) / (mr * 1.4)); ha.set([1, 0.93, 0.8, Math.pow(1 - k, 2.2) * 0.55], i * 4); }
    haloGeo.setAttribute('color', new THREE.BufferAttribute(ha, 4));
    this.geos.push(haloGeo);
    this.halo = basic({ vertexColors: true, transparent: true, depthWrite: false });
    const halo = new THREE.Mesh(haloGeo, this.halo); halo.position.set(...MOON); halo.lookAt(face); halo.renderOrder = -9; this.group.add(halo);
    const moon = new THREE.Group();
    const disc = (r: number, x: number, y: number, c: string, z: number): void => { const g = new THREE.CircleGeometry(r, 36); this.geos.push(g); const m = new THREE.Mesh(g, basic({ color: c, depthWrite: false })); m.position.set(x, y, z); m.renderOrder = -8; moon.add(m); };
    disc(mr, 0, 0, '#FFF1C9', 0);
    for (const [x, y, r] of [[-1.2, 0.9, 0.62], [0.95, 1.5, 0.4], [1.5, -0.5, 0.75], [-0.5, -1.3, 0.85], [0.3, 0.35, 0.34], [-2.2, -0.6, 0.38]] as const) disc(r, x, y, '#F7E3B2', 0.02);
    moon.position.set(...MOON); moon.lookAt(face); this.group.add(moon);

    const R = rng(77);
    for (let k = 0; k < 3; k++) {
      const g = new Geo();
      for (let i = 0; i < 62; i++) {
        const az = (R() - 0.5) * (i % 3 ? 1.5 : 2.9), el = 0.04 + Math.pow(R(), 1.1) * 0.95, d = 46, x = Math.sin(az) * Math.cos(el) * d, y = Math.sin(el) * d, z = -Math.cos(az) * Math.cos(el) * d;
        if (Math.hypot(x / 1.5 - MOON[0], y / 1.5 - MOON[1]) < 5) continue;
        const s = 0.13 + R() * R() * 0.5;
        g.add(new THREE.ShapeGeometry(starShape(s, R() < 0.35 ? 4 : 5, 0.42, 0.05), 1), { at: [x, y, z], rot: [-el, -az, R()], c: '#FFFFFF' });
      }
      const m = basic({ color: k ? '#FFF0BE' : '#FFFFFF', transparent: true, depthWrite: false, side: THREE.DoubleSide });
      this.twinkle.push(m);
      const o = mesh(g, m); o.renderOrder = -7;
    }
    const cg = new Geo();
    cg.taper([[0, 0, 0], [-2.4, 0.9, 0], [-5.4, 2, 0]], t => 0.13 * (1 - t) + 0.004, { c: '#FFFFFF' }, 10, 5);
    this.cometMat = basic({ color: '#FFF6D0', transparent: true, opacity: 0, depthWrite: false });
    this.comet = mesh(cg, this.cometMat); this.comet.renderOrder = -6;

    // ── the floor, its rug and what stands on it
    const RAD = 4.55, still = new Geo();
    floor(still, RAD);
    rug(still, 1.75);
    gate(still, 1.5, 2.42, -R_SHELF + 0.32);
    for (const side of [-1, 1]) BAYS.forEach(([deg, h], i) => { const [x, z, a] = onArc(side * deg, R_SHELF); still.merge(bay(h, 11 + i * 7 + (side > 0 ? 100 : 0)), { at: [x, 0, z], rot: [0, -a, 0] }); });
    // a ladder on the right, piles of books, a big globe on the left
    const [lx, lz, la] = onArc(51, R_SHELF - 0.62);
    const lad = new Geo();
    for (const s of [-1, 1]) lad.box(0.045, 2.75, 0.05, { at: [s * 0.19, 1.36, 0], c: { y: [WOOD_D, WOOD_L] } }, 0.01);
    for (let i = 0; i < 8; i++) lad.cyl(0.018, 0.018, 0.38, { at: [0, 0.28 + i * 0.32, 0], rot: [0, 0, Math.PI / 2], c: WOOD_L }, 7);
    still.merge(lad, { at: [lx, 0, lz], rot: [-0.17, -la, 0] });
    const pile = (x: number, z: number, n: number, sd: number): void => { const Q = rng(sd); let y = 0; for (let i = 0; i < n; i++) { const c = SPINES[Math.floor(Q() * SPINES.length)], h = 0.06 + Q() * 0.03, a = (Q() - 0.5) * 0.9; still.box(0.32, h, 0.42, { at: [x + (Q() - 0.5) * 0.05, y + h / 2, z + (Q() - 0.5) * 0.04], rot: [0, a, 0], c }, 0.01); still.box(0.29, h * 0.62, 0.425, { at: [x + 0.004, y + h / 2, z], rot: [0, a, 0], c: '#FFF4DC' }, 0); y += h; } };
    pile(-2.15, -1.75, 5, 3); pile(2.35, -1.15, 4, 9); pile(-1.55, -2.35, 3, 21); pile(3.05, 0.55, 6, 14);
    // the stand: a round table with a gold edge
    still.turned([[0.36, 0], [0.4, 0.03], [0.16, 0.09], [0.13, 0.22], [0.5, 0.3], [0.62, 0.32], [0.62, 0.36], [0, 0.365]], { at: [0, 0.02, STAND.z], c: { y: [WOOD_D, WOOD_L] } }, 40, 4);
    still.ring(0.62, 0.014, { at: [0, 0.36, STAND.z], c: GOLD, glow: 0.3 }, 44, 6);
    mesh(still, HALL, true);

    const gl = new Geo();
    gl.ball(0.4, { c: { fn: p => (Math.sin(p.x * 9 + 1.3) * Math.cos(p.y * 7.5 + p.z * 4) + 0.35 * Math.sin(p.z * 15) > 0.18 ? col('#8FD67E') : col('#58AEE6')) } }, 34);
    this.globe = mesh(gl, HALL, true); this.globe.position.set(-2.55, 0.98, -0.6); this.globe.rotation.z = 0.35;
    const gs = new Geo();
    gs.turned([[0, 0], [0.26, 0], [0.24, 0.05], [0.06, 0.1], [0.045, 0.42], [0.09, 0.5]], { c: { y: [WOOD_D, WOOD] } }, 20, 4);
    gs.hoop(0.45, 0.022, { at: [0, 0.98, 0], rot: [0, 0.4, 0], c: GOLD, glow: 0.15 }, 40, 7, TAU);
    const stand = mesh(gs, HALL, true); stand.position.set(-2.55, 0, -0.6);

    // ── clouds hold the floor up
    const cl = new Geo(), Rc = rng(31);
    for (let i = 0; i < 34; i++) { const a = (i / 34) * TAU, d = RAD + 0.35 + Rc() * 0.7, r = 0.55 + Rc() * 0.55; cl.ball(r, { at: [Math.sin(a) * d, -0.55 - Rc() * 0.35, Math.cos(a) * d], s: [1.25, 0.72, 1.1], c: { y: ['#9C8FD6', '#E6DCFA'] } }, 14); }
    this.rim = mesh(cl, HALL);
    const pc = new Geo();
    for (const [x, z, r] of [[0, 0, 0.44], [-0.42, 0.04, 0.32], [0.42, 0.02, 0.33], [-0.2, 0.26, 0.3], [0.22, 0.25, 0.29], [0.1, -0.26, 0.3], [-0.26, -0.22, 0.28], [-0.72, 0.02, 0.2], [0.73, 0.05, 0.2]] as const) pc.ball(r, { at: [x, 0, z], s: [1, 0.42, 1], c: { y: ['#B4A6E6', '#F4EEFF'] } }, 16);
    const puff = pc.build(); this.geos.push(puff);
    const pm = new THREE.Mesh(puff, HALL); pm.receiveShadow = true; this.cloud.add(pm);
    this.cloud.position.set(0, STAND.y - 0.12, STAND.z); this.group.add(this.cloud);

    // ── strings of paper lanterns from the gate to the front, and paper moons
    const strings = new Geo(), cols = ['#FF9A5C', '#FF7FAE', '#FFC94F', '#6FC0F0', '#B08CF0', '#7FD69A'];
    const lanGeo = cols.map(c => { const g = lantern(c).build(); this.geos.push(g); return g; });
    let n = 0;
    const string = (a: V3, b: V3, sag: number, count: number): void => {
      const at = (t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)];
      strings.tube(Array.from({ length: 9 }, (_, i) => at(i / 8)), 0.009, { c: '#6A5AA8' }, 24, 4);
      for (let i = 0; i < count; i++) {
        const p = at((i + 0.7) / (count + 0.4)), m = new THREE.Mesh(lanGeo[n % 6], GLOW); n++;
        m.position.set(...p); this.group.add(m);
        this.hanging.push({ mesh: m, ph: n * 1.7, base: new THREE.Vector3(...p) });
      }
    };
    for (const s of [-1, 1]) {
      string([s * 1.45, 3.35, -3.2], [s * 3.5, 4.1, 1.4], 0.42, 5);
      string([s * 0.7, 3.95, -3.3], [s * 1.65, 4.75, 2.6], 0.36, 5);
    }
    mesh(strings, HALL);
  }

  update(dt: number, t: number): void {
    for (const h of this.hanging) { h.mesh.rotation.set(Math.sin(t * 0.9 + h.ph) * 0.07, 0, Math.sin(t * 1.15 + h.ph * 1.3) * 0.09); }
    this.twinkle.forEach((m, i) => { m.opacity = 0.62 + 0.38 * Math.sin(t * (0.9 + i * 0.35) + i * 2.1); });
    this.globe.rotation.y += dt * 0.35;
    this.rim.position.y = Math.sin(t * 0.5) * 0.05;
    this.cloud.position.y = STAND.y - 0.12 + Math.sin(t * 1.1) * 0.014;
    this.halo.opacity = 0.85 + 0.15 * Math.sin(t * 0.7);
    // a shooting star now and then
    const u = (t % 11) / 1.1, k = Math.floor(t / 11);
    this.cometMat.opacity = u < 1 ? Math.sin(u * Math.PI) : 0;
    this.comet.visible = u < 1;
    if (u < 1) { const x = lerp(-9, 11, hash01(k * 3.3)), s = hash01(k * 7.1) > 0.5 ? 1 : -1; this.comet.position.set(x + s * u * 7, 15 - u * 2.6, -42); this.comet.scale.set(s, 1, 1); }
  }

  dispose(): void {
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    this.group.parent?.remove(this.group);
  }
}
