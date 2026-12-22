/** Back slot: wings, cape, shell, jetpack, guitar (root space, merged into the torso). */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { lighten, shade } from '../../kit/palette';
import { TORSO_Z } from '../rig';
import { def, ellipse, extrudeGeo, latheFn, pick, qYawUp, rAtY, torsoFront, torsoR } from './fit';

/** Two straps over the shoulders (like the backpack's), from the back at height yb. */
export function straps(g: Geo, c: string | THREE.Color, yb = 0.4): void {
  for (const s of [-1, 1]) g.tube([[s * 0.075, yb, -0.15], [s * 0.1, 0.445, -0.03], [s * 0.118, 0.405, 0.078], [s * 0.15, 0.31, 0.108], [s * 0.186, 0.25, 0.02]], 0.014, { c }, 14, 6);
}

/** A wing outline (shape in XY, base at the origin), mirrored for the left side when m = -1. */
function wingShape(pts: [number, number][], m: number): THREE.Shape {
  const v = pts.map(([x, y]) => new THREE.Vector2(x * m, y));
  const sh = new THREE.Shape();
  const curve = new THREE.SplineCurve([...v, v[0]]);
  sh.setFromPoints(curve.getPoints(v.length * 6));
  return sh;
}

function addWing(g: Geo, outline: [number, number][], m: number, at: V3, q: THREE.Quaternion, base: string, rim: string, spots: [number, number, number][] = [], spotC = rim, thick = 0.014, glow = 0, k = 1): void {
  const sh = wingShape(outline, m);
  const w = new Geo();
  w.add(extrudeGeo(sh, thick, 0.005, 6), { c: { y: [shade(base, 0.08), lighten(base, 0.22)] }, sway: [0.05, 0.25], glow });
  const pts = sh.getPoints(4).map(p => [p.x, p.y, 0] as V3);
  w.tube(pts, thick * 0.55, { c: rim, sway: [0.05, 0.25] }, pts.length * 2, 5, true);
  for (const [x, y, r] of spots) for (const z of [-1, 1]) w.ball(1, { at: [x * m, y, z * thick * 0.5], s: [r, r, 0.004], c: spotC, sway: 0.2 }, 10);
  g.merge(w, { at, q, s: k });
}

// ── fairy wings ──
def('back', 'wings_fairy', colors => {
  const wing = pick(colors, 0, '#C9F0F4'), shine = pick(colors, 1, '#FF9CC0');
  const g = new Geo();
  const upper: [number, number][] = [[0, 0], [0.06, 0.1], [0.14, 0.22], [0.22, 0.27], [0.25, 0.23], [0.2, 0.12], [0.1, 0.03]];
  const lower: [number, number][] = [[0, 0], [0.1, -0.02], [0.17, -0.08], [0.16, -0.14], [0.1, -0.13], [0.04, -0.07]];
  const at: V3 = [0, 0.35, -torsoFront(0, 0.35) - 0.03];
  for (const m of [-1, 1]) {
    const q = qYawUp(Math.PI - m * 0.32, 0.12);
    addWing(g, upper, m, [at[0] + m * 0.02, at[1], at[2]], q, wing, shine, [[0.17, 0.2, 0.014], [0.12, 0.12, 0.01], [0.2, 0.24, 0.008]], '#FFFFFF', 0.008, 0.15, 1.75);
    addWing(g, lower, m, [at[0] + m * 0.02, at[1] - 0.02, at[2]], q, wing, shine, [[0.12, -0.08, 0.012]], '#FFFFFF', 0.008, 0.15, 1.5);
  }
  g.ball(0.03, { at: [0, 0.35, at[2] - 0.005], c: shine }, 10);
  return { torso: g };
});

// ── butterfly wings ──
def('back', 'wings_butterfly', colors => {
  const wing = pick(colors, 0, '#FFAA5C'), spot = pick(colors, 1, '#FFF6E4');
  const g = new Geo();
  const upper: [number, number][] = [[0, 0], [0.04, 0.1], [0.12, 0.2], [0.21, 0.22], [0.25, 0.16], [0.22, 0.07], [0.12, 0.01]];
  const lower: [number, number][] = [[0, 0], [0.1, -0.01], [0.18, -0.06], [0.18, -0.13], [0.11, -0.16], [0.04, -0.1]];
  const at: V3 = [0, 0.34, -torsoFront(0, 0.34) - 0.03];
  const rim = shade(wing, 0.45).getStyle();
  for (const m of [-1, 1]) {
    const q = qYawUp(Math.PI - m * 0.3, 0.08);
    addWing(g, upper, m, [at[0] + m * 0.02, at[1], at[2]], q, wing, rim, [[0.17, 0.15, 0.035], [0.1, 0.08, 0.02], [0.21, 0.19, 0.014], [0.08, 0.15, 0.012]], spot, 0.009, 0, 1.65);
    addWing(g, lower, m, [at[0] + m * 0.02, at[1] - 0.02, at[2]], q, wing, rim, [[0.11, -0.09, 0.03], [0.16, -0.05, 0.014]], spot, 0.009, 0, 1.45);
  }
  g.capsule(0.026, 0.12, { at: [0, 0.33, at[2] - 0.012], c: shade(wing, 0.5) }, 10);
  return { torso: g };
});

// ── story wings: the pages of a book, open like feathers ──
def('back', 'wings_story', colors => {
  const cover = pick(colors, 0, '#7C62C8'), page = pick(colors, 1, '#FFF4DC'), gold = pick(colors, 2, '#FFD36A');
  const g = new Geo();
  const at: V3 = [0, 0.345, -torsoFront(0, 0.345) - 0.035];
  const leaf: [number, number][] = [[-0.014, 0], [-0.034, 0.08], [-0.042, 0.17], [-0.03, 0.235], [0, 0.255], [0.032, 0.235], [0.044, 0.17], [0.036, 0.08], [0.014, 0]];
  /** One feather standing on the origin: a paper page with its lines of text, or a cover with a gold edge. */
  const feather = (paper: boolean): Geo => {
    const f = new Geo(), sh = wingShape(leaf, 1);
    f.add(extrudeGeo(sh, 0.007, 0.003, 5), { c: paper ? { y: [shade(page, 0.16), page] } : { y: [shade(cover, 0.2), lighten(cover, 0.12)] }, sway: [0.04, 0.22] });
    const edge = sh.getPoints(3).map(q => [q.x, q.y, 0] as V3);
    f.tube(edge, paper ? 0.0028 : 0.0045, { c: paper ? shade(page, 0.3) : gold, sway: [0.04, 0.22] }, edge.length * 2, 4, true);
    if (paper) for (let k = 0; k < 4; k++) for (const z of [-1, 1]) f.box(k === 3 ? 0.028 : 0.046, 0.005, 0.002, { at: [k === 3 ? -0.008 : 0, 0.205 - k * 0.026, z * 0.0062], c: shade(page, 0.34), sway: 0.16 }, 0);
    return f;
  };
  const LONG = [1.5, 1.86, 1.95, 1.8, 1.5, 1.12], SHORT = [0.86, 1.02, 0.98, 0.78];
  for (const m of [-1, 1]) {
    const w = new Geo();
    LONG.forEach((k, i) => w.merge(feather(true), { at: [m * i * 0.006, -i * 0.012, -i * 0.006], rot: [0, 0, -m * (0.42 + i * 0.34)], s: [m * k, k, 1] }));
    SHORT.forEach((k, i) => w.merge(feather(false), { at: [m * i * 0.006, -i * 0.012, 0.016 - i * 0.004], rot: [0, 0, -m * (0.5 + i * 0.42)], s: [m * k, k, 1] }));
    g.merge(w, { at: [at[0] + m * 0.024, at[1], at[2]], q: qYawUp(Math.PI - m * 0.3, 0.1) });
  }
  // the little closed book they grow from
  g.box(0.085, 0.115, 0.034, { at: [0, 0.345, at[2] - 0.012], c: { y: [shade(cover, 0.16), lighten(cover, 0.08)] } }, 0.01);
  g.box(0.074, 0.104, 0.024, { at: [0.008, 0.345, at[2] - 0.01], c: page }, 0.004);
  g.star(0.026, 0.01, { at: [0, 0.347, at[2] - 0.031], rot: [0, Math.PI, 0], c: gold });
  straps(g, shade(cover, 0.1));
  return { torso: g };
});

// ── cape ──
def('back', 'cape', colors => {
  const cape = pick(colors, 0, '#E86A9E'), lining = pick(colors, 1, '#FFE27A'), clasp = pick(colors, 2, '#FFD45E');
  const build = (outline?: [number, number][]): Geo => {
    const g = new Geo();
    const plain: [number, number][] = [[0.255, 0.08], [0.24, 0.17], [0.222, 0.26], [0.195, 0.34], [0.16, 0.405], [0.125, 0.448], [0.112, 0.462]];
    // over a skirt or a coat it opens out: always a little wider than what is under it
    const prof: [number, number][] = outline ? [0.08, 0.13, 0.18, 0.23, 0.28, 0.33, 0.38, 0.42, 0.448, 0.462].map(y => [Math.max(rAtY(plain, y), y < 0.44 ? rAtY(outline, y) + 0.062 - 0.048 * Math.min(1, y / 0.42) : 0), y]) : plain;
    const zk = (y: number): number => (outline ? TORSO_Z + (0.99 - TORSO_Z) * Math.min(1, Math.max(0, (0.36 - y) / 0.2)) : TORSO_Z);
    const open = 0.42, start = Math.PI / 2 + open, len = Math.PI - open * 2;
    const fold = (v: THREE.Vector3, phi: number, t: number): void => {
      const k = (1 - t) * 0.012 * Math.sin((phi - start) * 7);
      v.x += Math.sin(phi) * k; v.z += Math.cos(phi) * k;
      v.z *= zk(v.y);
    };
    latheFn(g, prof, { c: { y: [shade(cape, 0.15), cape] }, sway: [0.55, 0] }, 30, fold, start, len);
    const lin = prof.map(([r, y]) => [r - 0.006, y] as [number, number]).reverse();
    latheFn(g, lin, { c: { y: [shade(lining, 0.2), lining] }, sway: [0.55, 0] }, 30, (v, phi, t) => fold(v, phi, 1 - t), start, len);
    // bottom hem and side edges
    const hem: V3[] = [];
    for (let i = 0; i <= 30; i++) {
      const phi = start + (i / 30) * len, r = prof[0][0] - 0.003 + 0.012 * Math.sin((phi - start) * 7);
      hem.push([Math.sin(phi) * r, 0.08, Math.cos(phi) * r * zk(0.08)]);
    }
    g.tube(hem, 0.009, { c: lining, sway: 0.55 }, 40, 5);
    for (const phi of [start, start + len]) {
      const e: V3[] = prof.map(([r, y]) => [Math.sin(phi) * (r - 0.003), y, Math.cos(phi) * (r - 0.003) * zk(y)]);
      g.tube(e, 0.008, { c: lining, sway: [0.5, 0] }, 16, 5);
    }
    // collar round the front of the neck with a round clasp
    const col: V3[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = -Math.PI / 2 - open + (i / 12) * (Math.PI + 2 * open), r = torsoR(0.44) + 0.016;
      col.push([Math.sin(a) * r, 0.44 - 0.01 * Math.cos(a), Math.cos(a) * r * TORSO_Z]);
    }
    g.tube(col, 0.019, { c: { y: [shade(cape, 0.15), cape] } }, 20, 7);
    const z = torsoFront(0, 0.428) + 0.034;
    g.cyl(0.034, 0.034, 0.014, { at: [0, 0.428, z], rot: [Math.PI / 2 - 0.3, 0, 0], c: { y: [shade(clasp, 0.2), lighten(clasp, 0.2)] } }, 14);
    g.star(0.022, 0.009, { at: [0, 0.43, z + 0.01], rot: [-0.3, 0, 0], c: lighten(clasp, 0.4) });
    return g;
  };
  return { torso: build(), over: build, hideTail: true };
});

// ── cape of seven colours: mist outside, the rainbow inside, a hem of little clouds ──
const RAINBOW = ['#F2636B', '#FF9A4D', '#FFD54A', '#7BCB6B', '#4FA8E8', '#5560C8', '#A673E0'];
def('back', 'cape_rainbow', colors => {
  const mist = pick(colors, 0, '#DDE6FB'), puff = pick(colors, 1, '#FFFFFF'), clasp = pick(colors, 2, '#FFD45E');
  const g = new Geo();
  const prof: [number, number][] = [[0.29, 0.085], [0.262, 0.17], [0.236, 0.26], [0.202, 0.34], [0.163, 0.405], [0.127, 0.448], [0.113, 0.462]];
  const open = 0.4, start = Math.PI / 2 + open, len = Math.PI - open * 2;
  const fold = (v: THREE.Vector3, phi: number, t: number): void => {
    const k = (1 - t) * 0.014 * Math.sin((phi - start) * 7);
    v.x += Math.sin(phi) * k; v.z = (v.z + Math.cos(phi) * k) * TORSO_Z;
  };
  const bands = RAINBOW.map(c => new THREE.Color(c)), out = new THREE.Color(), pale = new THREE.Color(lighten(mist, 0.4)), deep = new THREE.Color(shade(mist, 0.12));
  /** The band at a height of the cloth, with a soft edge between one and the next. */
  const band = (y: number): THREE.Color => {
    const u = Math.min(6.999, Math.max(0, (1 - (y - 0.085) / 0.375) * 7)), i = Math.floor(u), k = Math.min(1, Math.max(0, (u - i - 0.8) / 0.2));
    return out.copy(bands[i]!).lerp(bands[Math.min(6, i + 1)]!, k);
  };
  // outside: mist, with the seven colours showing through along the bottom
  const fine: [number, number][] = [];
  for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < 5; k++) { const t = k / 5; fine.push([prof[i]![0] + (prof[i + 1]![0] - prof[i]![0]) * t, prof[i]![1] + (prof[i + 1]![1] - prof[i]![1]) * t]); }
  fine.push(prof[prof.length - 1]!);
  latheFn(g, fine, { c: { fn: p => {
    const u = (p.y - 0.1) / 0.13;
    if (u < 0 || u > 1) return out.copy(deep).lerp(pale, Math.min(1, Math.max(0, (p.y - 0.08) * 2.6)));
    return out.copy(bands[Math.min(6, Math.floor((1 - u) * 7))]!).lerp(pale, 0.35);
  } }, sway: [0.55, 0] }, 34, fold, start, len);
  latheFn(g, fine.map(([r, y]): [number, number] => [r - 0.006, y]).reverse(), { c: { fn: p => band(p.y) }, sway: [0.55, 0] }, 34, (v, phi, t) => fold(v, phi, 1 - t), start, len);
  // the hem: a row of small clouds; a line of mist up each side
  for (let i = 0; i <= 15; i++) {
    const phi = start + (i / 15) * len, r = 0.288 + 0.014 * Math.sin((phi - start) * 7), k = 0.024 + (i % 3) * 0.006;
    g.ball(1, { at: [Math.sin(phi) * r, 0.084 + (i % 2) * 0.008, Math.cos(phi) * r * TORSO_Z], s: [k * 1.15, k * 0.85, k], c: { y: [mist, lighten(puff, 0.2)] }, sway: 0.55 }, 9);
  }
  for (const phi of [start, start + len]) g.tube(prof.map(([r, y]): V3 => [Math.sin(phi) * (r - 0.003), y, Math.cos(phi) * (r - 0.003) * TORSO_Z]), 0.0085, { c: puff, sway: [0.5, 0] }, 16, 5);
  // a soft collar of mist, closed with a star
  for (let i = 0; i <= 12; i++) {
    const a = -Math.PI / 2 - open + (i / 12) * (Math.PI + 2 * open), r = torsoR(0.44) + 0.02, k = 0.026 + (i % 2) * 0.005;
    g.ball(1, { at: [Math.sin(a) * r, 0.441 - 0.01 * Math.cos(a), Math.cos(a) * r * TORSO_Z], s: [k, k * 0.82, k], c: { y: [mist, puff] } }, 8);
  }
  g.star(0.036, 0.014, { at: [0, 0.426, torsoFront(0, 0.428) + 0.05], rot: [-0.3, 0, 0], c: { y: [shade(clasp, 0.12), lighten(clasp, 0.3)] }, glow: 0.3 });
  return { torso: g, hideTail: true };
});

// ── turtle shell ──
def('back', 'shell', colors => {
  const shellC = pick(colors, 0, '#7FD494'), plates = pick(colors, 1, '#E3F5C8');
  const g = new Geo();
  const C: V3 = [0, 0.275, -0.12], R: V3 = [0.21, 0.205, 0.13];
  g.add(new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2), { at: C, s: R, c: { y: [shade(shellC, 0.15), shellC] } });
  // rim
  g.tube(ellipse(0, R[0] + 0.004, R[1] + 0.004, 28).map(([x, , z]) => [C[0] + x, C[1] + z, C[2] - 0.008] as V3), 0.02, { c: { y: [shade(shellC, 0.25), shade(shellC, 0.1)] } }, 40, 7, true);
  // plates: a centre hexagon and a ring of six
  const hex = (r: number): THREE.Shape => { const sh = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + Math.PI / 6; const p = [Math.cos(a) * r, Math.sin(a) * r]; if (i) sh.lineTo(p[0], p[1]); else sh.moveTo(p[0], p[1]); } sh.closePath(); return sh; };
  const place = (u: number, v: number, r: number): void => {
    // u, v: direction on the dome (x, y) in -1..1
    const dz = Math.sqrt(Math.max(0.05, 1 - u * u - v * v));
    const p: V3 = [C[0] + u * R[0], C[1] + v * R[1], C[2] - dz * R[2]];
    const n = new THREE.Vector3(u / R[0], v / R[1], -dz / R[2]).normalize();
    g.add(extrudeGeo(hex(r), 0.014, 0.005, 2), { at: [p[0] + n.x * 0.004, p[1] + n.y * 0.004, p[2] + n.z * 0.004], q: qYawUp(Math.atan2(n.x, n.z), Math.asin(n.y)), c: { y: [shade(plates, 0.12), plates] } });
  };
  place(0, 0, 0.055);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; place(Math.cos(a) * 0.66, Math.sin(a) * 0.66, 0.042); }
  straps(g, shade(shellC, 0.35), 0.39);
  return { torso: g, hideTail: true };
});

// ── jetpack ──
def('back', 'jetpack', colors => {
  const body = pick(colors, 0, '#D9D2E0'), det = pick(colors, 1, '#F0606A'), fire = pick(colors, 2, '#FFAA5C');
  const g = new Geo();
  const bz = -torsoFront(0, 0.3) - 0.04;
  g.box(0.13, 0.16, 0.07, { at: [0, 0.31, bz], c: { y: [shade(body, 0.2), body] } }, 0.03);
  g.ball(0.018, { at: [0, 0.34, bz - 0.037], c: det, glow: 0.6 }, 8);
  for (const s of [-1, 1]) {
    const x = s * 0.092, z = bz - 0.03;
    g.cyl(0.05, 0.05, 0.17, { at: [x, 0.3, z], c: { y: [shade(body, 0.15), lighten(body, 0.15)] } }, 16);
    g.cone(0.05, 0.075, { at: [x, 0.422, z], c: { y: [det, lighten(det, 0.2)] } }, 16);
    g.ball(0.018, { at: [x, 0.46, z], c: det }, 8);
    g.ring(0.051, 0.009, { at: [x, 0.33, z], c: det }, 16, 5);
    g.ball(1, { at: [x, 0.37, z - 0.045], s: [0.016, 0.016, 0.006], c: '#A8DDF5' }, 8);
    // fin
    g.box(0.012, 0.06, 0.05, { at: [x + s * 0.052, 0.235, z], rot: [0, 0, -s * 0.15], c: det }, 0.005);
    g.cyl(0.036, 0.044, 0.03, { at: [x, 0.2, z], c: shade(body, 0.35) }, 14);
    // flames
    g.cone(0.034, 0.1, { at: [x, 0.14, z], rot: [Math.PI, 0, 0], c: { y: [lighten(fire, 0.1), '#FFE27A'] }, glow: 1, sway: 0.15 }, 12);
    g.cone(0.018, 0.055, { at: [x, 0.165, z], rot: [Math.PI, 0, 0], c: '#FFF6E4', glow: 1 }, 8);
  }
  straps(g, shade(body, 0.4), 0.39);
  return { torso: g };
});

// ── little guitar slung on the back ──
// a flying broom across the back, bristles up, with a bow and a little star
def('back', 'broom', colors => {
  const stick = pick(colors, 0, '#A9714B'), straw = pick(colors, 1, '#FFE27A'), bow = pick(colors, 2, '#B7A5F2');
  const b = new Geo();
  // modelled upright: handle down, bristles up
  b.taper([[0.006, -0.3, 0], [-0.006, -0.12, 0.004], [0.004, 0.06, -0.003], [0, 0.2, 0]], () => 0.0145, { c: { y: [shade(stick, 0.18), lighten(stick, 0.1)] } }, 14, 8);
  b.ball(0.021, { at: [0.006, -0.305, 0], c: shade(stick, 0.2) }, 8);
  b.lathe([[0.02, 0.17], [0.034, 0.2], [0.075, 0.27], [0.094, 0.35], [0.09, 0.4], [0.06, 0.415], [0, 0.42]], { s: [1, 1, 0.72], c: { y: [shade(straw, 0.24), lighten(straw, 0.12)] } }, 18);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a) * 0.72;
    b.tube([[x * 0.032, 0.2, z * 0.032], [x * 0.08, 0.29, z * 0.08], [x * 0.093, 0.37, z * 0.093], [x * 0.085, 0.435 + (i % 3) * 0.012, z * 0.085]], 0.0085, { c: i % 2 ? shade(straw, 0.12) : lighten(straw, 0.2) }, 8, 5);
  }
  b.cyl(0.037, 0.03, 0.05, { at: [0, 0.198, 0], s: [1, 1, 0.8], c: bow }, 14);
  for (const s of [-1, 1]) {
    b.ball(1, { at: [s * 0.05, 0.2, -0.034], rot: [0, 0, s * 0.35], s: [0.042, 0.028, 0.014], c: { y: [shade(bow, 0.12), lighten(bow, 0.12)] } }, 10);
    b.blade([[s * 0.012, 0.19, -0.034], [s * 0.034, 0.13, -0.036], [s * 0.028, 0.075, -0.03]], t => 0.014 - t * 0.005, 0.005, { c: bow, sway: 0.4 }, 8);
  }
  b.ball(0.017, { at: [0, 0.2, -0.04], c: lighten(bow, 0.25) }, 8);
  b.star(0.036, 0.017, { at: [0.02, 0.33, -0.078], rot: [0, Math.PI, 0.2], c: '#FFF3B8', glow: 0.7 });
  const g = new Geo();
  const bz = -torsoFront(0, 0.25) - 0.05;
  g.merge(b, { at: [0.015, 0.22, bz], rot: [0.03, 0, -0.62], s: 1.12 });
  // the ribbon that holds it, from shoulder to hip
  const fz = (x: number, y: number): number => torsoFront(x, y) + 0.016;
  g.tube([[0.07, 0.36, bz + 0.03], [0.1, 0.43, -0.05], [0.1, 0.44, 0.04], [0.06, 0.39, fz(0.06, 0.39)], [-0.05, 0.29, fz(0.05, 0.29)], [-0.15, 0.2, fz(0.15, 0.2)], [-0.19, 0.17, -0.03], [-0.12, 0.15, bz + 0.04]], 0.0135, { c: bow }, 40, 7);
  return { torso: g };
});

def('back', 'guitar', colors => {
  const wood = pick(colors, 0, '#E39A5C'), top = pick(colors, 1, '#F6D9A0');
  const gt = new Geo();
  // modelled flat in XY with the top facing +z, neck up
  gt.ball(1, { at: [0, 0, 0], s: [0.105, 0.1, 0.035], c: { y: [shade(wood, 0.2), wood] } }, 16);
  gt.ball(1, { at: [0, 0.105, 0], s: [0.082, 0.075, 0.033], c: { y: [shade(wood, 0.15), wood] } }, 16);
  gt.ball(1, { at: [0, 0, 0.012], s: [0.095, 0.09, 0.028], c: top }, 16);
  gt.ball(1, { at: [0, 0.105, 0.012], s: [0.073, 0.066, 0.026], c: top }, 16);
  gt.cyl(0.028, 0.028, 0.006, { at: [0, 0.07, 0.038], rot: [Math.PI / 2, 0, 0], c: '#5A3E3A' }, 16);
  gt.ring(0.032, 0.004, { at: [0, 0.07, 0.037], rot: [Math.PI / 2, 0, 0], c: shade(wood, 0.2) }, 16, 4);
  gt.box(0.06, 0.016, 0.01, { at: [0, -0.04, 0.04], c: shade(wood, 0.4) }, 0.004);
  gt.box(0.034, 0.2, 0.02, { at: [0, 0.25, 0.012], c: { y: [shade(wood, 0.35), shade(wood, 0.2)] } }, 0.008);
  gt.box(0.05, 0.06, 0.02, { at: [0, 0.37, 0.008], c: shade(wood, 0.25) }, 0.01);
  for (const s of [-1, 1]) for (const k of [0, 1]) gt.ball(0.009, { at: [s * 0.03, 0.355 + k * 0.025, 0.012], c: '#FFF6E4' }, 6);
  for (const x of [-0.009, 0, 0.009]) gt.tube([[x, -0.04, 0.046], [x, 0.17, 0.026], [x, 0.345, 0.024]], 0.0018, { c: '#FFF6E4' }, 4, 3);
  const g = new Geo();
  const bz = -torsoFront(0, 0.25) - 0.045;
  g.merge(gt, { at: [-0.01, 0.2, bz - 0.01], q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, -0.6, 'YXZ')), s: 1.25 });
  // strap across the chest: right shoulder to left hip
  const fz = (x: number, y: number): number => torsoFront(x, y) + 0.018;
  g.tube([[-0.07, 0.36, bz + 0.03], [-0.1, 0.43, -0.05], [-0.1, 0.44, 0.04], [-0.06, 0.39, fz(0.06, 0.39)], [0.05, 0.29, fz(0.05, 0.29)], [0.15, 0.2, fz(0.15, 0.2)], [0.19, 0.17, -0.03], [0.12, 0.15, bz + 0.04]], 0.012, { c: shade(top, 0.45) }, 32, 6);
  return { torso: g };
});
