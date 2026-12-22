/** The two big parties: the ribbon dance (flowers and braids, the widest skirt, a rebozo) and the gala night (diadem, gown, fan, glass shoes). */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { col, lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { TORSO_Z } from '../rig';
import { Q, bow, cloth, cuts, frill, onSkirt, paperFlower, sewnFlower, skirt, soft, type Skirt } from './cloth';
import { SKZ, def, extrudeGeo, onSkull, pick, rAtY, skullR, torsoBand, torsoFront, torsoR, torsoShell } from './fit';

const V = THREE.Vector3, TAU = Math.PI * 2;

// ───────────────────────── Baile de Listones ─────────────────────────

def('head', 'hair_ribbons', colors => {
  const flower = pick(colors, 0, '#E0559A'), r1 = pick(colors, 1, '#FFE27A'), r2 = pick(colors, 2, '#6FD3D8');
  const g = new Geo();
  // a wreath of paper flowers, the big ones in front
  const at = (a: number, y: number, lift: number, size: number, c: ColorLike, heart: ColorLike, layers = 3): void => {
    const s = onSkull(a, y, lift);
    g.merge(paperFlower(c, heart, layers), { at: s.at, q: s.q.clone().multiply(Q(-0.12, 0, a * 2)), s: size });
  };
  const light = lighten(flower, 0.42);
  at(0, 0.158, 0.028, 0.098, flower, r1);
  for (const s of [-1, 1]) {
    at(s * 0.68, 0.145, 0.026, 0.085, s > 0 ? r1 : r2, flower);
    at(s * 1.27, 0.12, 0.024, 0.074, light, r1, 2);
    at(s * 1.86, 0.13, 0.02, 0.066, s > 0 ? r2 : r1, flower, 2);
    at(s * 2.5, 0.145, 0.02, 0.066, flower, r1, 2);
  }
  at(Math.PI, 0.15, 0.022, 0.078, r2, r1);
  // leaves peeping out between them
  for (const a of [0.34, -0.34, 0.98, -0.98, 1.56, -1.56, 2.18, -2.18, 2.83, -2.83]) {
    const s = onSkull(a, 0.108, 0.02);
    g.ball(1, { at: s.at, q: s.q.clone().multiply(Q(0, 0, a > 0 ? 0.9 : -0.9)), s: [0.046, 0.023, 0.012], c: { y: ['#4FAE7B', '#8FDDA0'] } }, 9);
  }
  // the braids: three ribbons, one over the other, that end in a bow
  const B = [col(flower), col(r1), col(r2)];
  for (const s of [-1, 1]) {
    const line = new THREE.CatmullRomCurve3(([[0.285, 0.08, 0.035], [0.338, -0.04, 0.06], [0.342, -0.16, 0.088], [0.322, -0.27, 0.118], [0.318, -0.34, 0.13]] as V3[]).map(p => new V(p[0] * s, p[1], p[2])), false, 'catmullrom', 0.5);
    const n = 13, T = new V();
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), p = line.getPointAt(t), k = 1 - 0.22 * t, w = i % 2 ? 1 : -1;
      line.getTangentAt(t, T);
      g.ball(1, { at: [p.x + w * 0.0165 * k, p.y, p.z], q: new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), T.clone().negate()).multiply(Q(0, 0, w * -0.6)), s: [0.029 * k, 0.041 * k, 0.03 * k], c: { y: [lighten(B[i % 3], 0.14), shade(B[i % 3], 0.1)] }, sway: 0.16 * t }, 10);
    }
    const e = line.getPointAt(1);
    g.merge(bow(flower, 1.0, false), { at: [e.x, e.y - 0.012, e.z + 0.022], rot: [0, s * 0.35, 0] });
    for (const [dx, c, len] of [[-0.022, r1, 0.105], [0.004, flower, 0.125], [0.028, r2, 0.1]] as const) g.blade([[e.x, e.y - 0.015, e.z + 0.006], [e.x + dx * 0.8, e.y - len * 0.55, e.z + 0.012], [e.x + dx * 1.7, e.y - len, e.z + 0.004]], () => 0.0125, 0.005, { c, sway: [0.55, 0.2] }, 7, [0, 0, 1]);
  }
  return { head: g };
});

/** The big skirt, shared by everything that dances. */
const FOLK: Skirt = { line: [[0.435, 0.088], [0.418, 0.118], [0.378, 0.16], [0.318, 0.205], [0.256, 0.248], [0.208, 0.284], [0.196, 0.3]], folds: 11, deep: 0.021, round: 1 };

def('body', 'dress_folk', colors => {
  const dress = pick(colors, 0, '#FFFDF4'), a = pick(colors, 1, '#E0559A'), b = pick(colors, 2, '#6FD3D8'), c = pick(colors, 3, '#FFE27A');
  const g = new Geo(), s = new Geo();
  const lo = shade(dress, 0.14), hi = lighten(dress, 0.15), out = new THREE.Color();
  skirt(s, FOLK, v => out.copy(lo).lerp(hi, Math.min(1, v * 1.4)), [[0.108, 0.126, a], [0.142, 0.158, c], [0.174, 0.188, b], [0.204, 0.216, a], [0.231, 0.241, c]], { lining: shade(dress, 0.22) });
  // the flounce at the hem, with a ribbon on its edge
  frill(s, 0.436, 0.097, 0.478, 0.05, 26, 0.0115, v => mix(shade(dress, 0.07), lighten(dress, 0.3), v), { edge: a, lining: shade(dress, 0.2), seg: 130, at: phi => [FOLK.deep * Math.sin(phi * FOLK.folds) * 0.92, 0] });
  // little flowers embroidered between the ribbons
  for (let i = 0; i < 11; i++) {
    const phi = ((i + 0.25) / 11) * TAU, p = onSkirt(FOLK, phi, 0.166, 0.002), q = Q(-0.95, phi, 0);
s.merge(sewnFlower(i % 2 ? a : b, c), { at: p, q, s: 0.0185 });
  }
  // the bodice, and a frill over the shoulders with flowers sewn on it
  torsoShell(g, 0.275, 0.47, 0.014, { c: { y: [shade(dress, 0.1), lighten(dress, 0.1)] } });
  torsoBand(g, 0.294, 0.02, 0.0165, { c: a });
  g.merge(bow(a, 1.35), { at: [0, 0.296, -torsoFront(0, 0.296) - 0.034], rot: [0, Math.PI, 0] });
  const N = 15, FR = { r0: 0.128, y0: 0.462, r1: 0.262, y1: 0.374, z: 0.94 };
  frill(g, FR.r0, FR.y0, FR.r1, FR.y1, N, 0.0125, v => mix(shade(dress, 0.05), lighten(dress, 0.3), v), { edge: b, lining: shade(dress, 0.2), round: FR.z, seg: 90 });
  torsoBand(g, 0.462, 0.022, 0.013, { c: a });
  for (let i = 0; i < 15; i++) {
    const phi = ((i + 0.25) / N) * TAU, k = 0.62, r = FR.r0 + (FR.r1 - FR.r0) * k + 0.007, y = FR.y0 + (FR.y1 - FR.y0) * Math.pow(k, 1.25) + 0.012, q = Q(-0.85, phi, 0), z = i % 3 === 0 ? a : i % 3 === 1 ? c : b;
g.merge(sewnFlower(z, z === c ? a : c), { at: [Math.sin(phi) * r, y, Math.cos(phi) * r * FR.z], q, s: 0.0215 });
  }
  return {
    torso: g, skirt: { g: s, y: 0.294 }, arms: 0.92,
    arm: () => { const m = new Geo(); m.turned([[0.058, -0.062], [0.066, -0.045], [0.066, -0.01], [0.05, 0.026], [0, 0.036]], { c: { y: [shade(dress, 0.08), lighten(dress, 0.2)] } }, 14, 3); m.ring(0.056, 0.009, { at: [0, -0.062, 0], c: b }, 16, 6); return m; },
    outline: [[0.46, 0.05], [0.44, 0.1], ...FOLK.line.slice(2, 6), [0.222, 0.32], [0.272, 0.358], [0.272, 0.376], [0.222, 0.42], [0.14, 0.466]], hideBelly: true, hideTail: true,
  };
});

def('neck', 'rebozo', colors => {
  const base = pick(colors, 0, '#9B84DC'), s1 = pick(colors, 1, '#FFC9A3'), s2 = pick(colors, 2, '#FFF6E4');
  const make = (under?: [number, number][]): Geo => {
  const g = new Geo();
  // how far out it must lie to clear what is under it: cloth hangs straight from the widest point above
  const clear = (y: number): number => { if (!under) return 0; let r = 0; for (let k = y; k < 0.47; k += 0.012) r = Math.max(r, rAtY(under, k)); return r + 0.02; };
  // stripes along the cloth, by how far across it: [from, to, colour]
  const bands: [number, number, ColorLike][] = [[0.1, 0.18, s1], [0.24, 0.28, s2], [0.44, 0.56, s1], [0.72, 0.76, s2], [0.82, 0.9, s1]], out = new THREE.Color();
  const D = shade(base, 0.24);
  const paint = (u: number, v: number, k = 14): THREE.Color => {
    const b = bands.find(x => v > x[0] && v < x[1]);
    out.copy(col(b ? b[2] : base));
    // the weave: small light and dark steps
    return out.lerp(col(D), 0.12 + 0.1 * Math.sin(u * TAU * k) + 0.1 * (1 - v));
  };
  const vs = cuts(8, bands.flatMap(b => [b[0], b[1]]));
  // over the shoulders and the back
  const open = 0.42, low = (p: number): number => 0.325 - 0.075 * Math.pow(Math.max(0, -Math.cos(p)), 2) + 0.05 * Math.pow(Math.max(0, Math.cos(p)), 2);
  const over = (u: number, v: number, lift = 0): V3 => {
    const p = open + u * (TAU - open * 2), k = 1 - v, r = 0.126 + 0.128 * Math.pow(k, 0.62) * (1 - 0.14 * Math.max(0, -Math.cos(p)) * k) + 0.004 * Math.sin(p * 13) * k, y = 0.474 - (0.474 - low(p)) * Math.pow(k, 1.2), R = Math.max(r, clear(y)) + lift;
    return [Math.sin(p) * R, y + (under ? 0.012 : 0), Math.cos(p) * R * 0.95];
  };
  cloth(g, cuts(44), vs, over, (u, v) => paint(u, v, 26), { lining: D });
  // its two ends hang in front
  for (const s of [-1, 1]) {
    const end = (u: number, v: number): V3 => {
      const y0 = under ? 0.225 : 0.165, y = y0 + (0.43 - y0) * u, x = s * (0.052 + (0.094 + 0.012 * u) * (s > 0 ? v : 1 - v) - 0.012 * (1 - u));
      const R = clear(y) + 0.006;
      if (under) return [x, y, Math.sqrt(Math.max(0.01, R * R - x * x)) * 0.97 + 0.008 * Math.sin(Math.PI * v)];
      return [x, y, torsoFront(x, Math.max(0.2, y)) + 0.034 + 0.012 * Math.sin(Math.PI * v) + 0.014 * (1 - u)];
    };
    cloth(g, cuts(12), vs, (u, v) => end(1 - u, v), (u, v) => paint(u, v, 7), { lining: D });
    for (let i = 0; i <= 8; i++) { const p = end(0, i / 8); g.cyl(0.0052, 0.0072, 0.05, { at: [p[0], p[1] - 0.022, p[2] - 0.002], rot: [0, 0, s * (i - 4) * 0.02], c: i % 2 ? s1 : { y: [shade(base, 0.1), base] }, sway: [0.35, 0] }, 6); }
  }
  // a fringe along the back
  for (let i = 0; i <= 26; i++) { const u = 0.13 + (i / 26) * 0.74, p = over(u, 0, 0); g.cyl(0.005, 0.007, 0.04, { at: [p[0], p[1] - 0.016, p[2]], c: i % 2 ? s1 : { y: [shade(base, 0.1), base] }, sway: [0.35, 0] }, 5); }
  g.tube(Array.from({ length: 19 }, (_, i) => over(i / 18, 1, 0.004)), 0.0165, { c: soft(base, 0.12, 0.12) }, 30, 7);
  return g;
  };
  return { torso: make(), over: make };
});

/** A little shoe with a heel: the foot, the opening and the heel. */
function pump(g: Geo, c: ColorLike, sole: ColorLike, glow = 0): void {
  g.ball(1, { at: [0, -0.098, 0.044], s: [0.071, 0.039, 0.095], c: { y: [shade(c, 0.12), lighten(c, 0.12)] }, glow }, 18);
  g.turned([[0.069, -0.11], [0.068, -0.09], [0.066, -0.068], [0.06, -0.06]], { c: { y: [shade(c, 0.12), c] }, glow }, 18, 3);
  g.ball(1, { at: [0, -0.121, 0.05], s: [0.07, 0.017, 0.09], c: sole }, 16);
  // the heel stands out behind
  g.turned([[0.021, -0.132], [0.02, -0.12], [0.028, -0.1], [0.045, -0.078]], { at: [0, 0, -0.044], c: sole }, 12, 3);
}

def('feet', 'shoes_dance', colors => {
  const c = pick(colors, 0, '#E0559A'), bowC = pick(colors, 1, '#FFE27A');
  return {
    leg: side => {
      const g = new Geo();
      pump(g, c, shade(c, 0.34));
      // the strap over the instep, its button and a bow on the toe
      g.ring(0.066, 0.0105, { at: [0, -0.052, 0.0], rot: [0.16, 0, 0], c: soft(c, 0.1, 0.1) }, 20, 7);
      g.ball(1, { at: [side * 0.066, -0.052, 0.006], s: [0.008, 0.013, 0.013], c: bowC }, 8);
      g.merge(bow(bowC, 0.92, false), { at: [0, -0.066, 0.112], rot: [-0.72, 0, 0] });
      return g;
    },
  };
});

// ───────────────────────── Noche de Gala ─────────────────────────

/** A crescent that lies on its back like a boat (points up), radius r. */
function crescent(r: number, fat = 0.62): THREE.Shape {
  const sh = new THREE.Shape(), n = 22, a0 = -Math.PI * 1.08, a1 = Math.PI * 0.08, d = r * fat;
  for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n, x = Math.cos(a) * r, y = Math.sin(a) * r; if (i) sh.lineTo(x, y); else sh.moveTo(x, y); }
  // the inner curve: a rounder arc, higher up
  const x1 = Math.cos(a1) * r, y1 = Math.sin(a1) * r, low = -r + d;
  sh.quadraticCurveTo(x1 * 0.72, low, 0, low); sh.quadraticCurveTo(-x1 * 0.72, low, -x1, y1);
  return sh;
}

def('head', 'hat_moon', colors => {
  const metal = pick(colors, 0, '#FFD36A'), gem = pick(colors, 1, '#A8DDF5');
  const g = new Geo(), shine = { y: [shade(metal, 0.12), lighten(metal, 0.35)] as [THREE.Color, THREE.Color] };
  // a thin band that dips to a point on the brow
  const yAt = (a: number): number => 0.142 - 0.05 * Math.pow(Math.max(0, Math.cos(a)), 6) + 0.022 * Math.max(0, -Math.cos(a));
  const line = (dy: number, r: number): V3[] => Array.from({ length: 44 }, (_, i) => { const a = (i / 44) * TAU, y = yAt(a) + dy, R = skullR(y) + 0.013; return [Math.sin(a) * R, y, Math.cos(a) * R * SKZ + r]; });
  g.tube(line(0, 0), 0.0105, { c: shine, glow: 0.2 }, 88, 7, true);
  // beads along it, bigger towards the front
  for (let i = 1; i < 6; i++) for (const s of [-1, 1]) { const a = s * i * 0.36, p = onSkull(a, yAt(a) + 0.003, 0.02); g.ball(0.0155 - i * 0.0014, { at: p.at, c: i % 2 ? { y: [shade(gem, 0.1), lighten(gem, 0.55)] } : lighten(metal, 0.45), glow: 0.3 }, 9); }
  // the moon stands on the brow with a small star in its arms
  const m = new Geo();
  m.add(extrudeGeo(crescent(0.112, 0.66), 0.034, 0.013, 6), { c: { y: [shade(metal, 0.06), lighten(metal, 0.45)] }, glow: 0.5 });
  m.star(0.043, 0.026, { at: [0, 0.018, 0.004], c: { y: [gem, lighten(gem, 0.6)] }, glow: 0.7 }, 5, 0.5, 0.2);
  const f = onSkull(0, 0.2, 0.05);
  g.merge(m, { at: [0, 0.212, f.at[2]], rot: [-0.32, 0, 0] });
  // drops that hang and tremble
  for (const [a, len, k] of [[0, 0.036, 1.25], [0.24, 0.028, 1], [-0.24, 0.028, 1], [0.48, 0.02, 0.86], [-0.48, 0.02, 0.86]] as const) {
    const y = yAt(a), p = onSkull(a, y, 0.02), z = onSkull(a, y - len - 0.02, 0.022).at;
    g.tube([p.at, z], 0.0032, { c: metal }, 3, 5);
    g.turned([[0, -0.017], [0.0105, -0.009], [0.0095, 0.001], [0.003, 0.014], [0, 0.017]], { at: [z[0], z[1] - 0.004, z[2]], s: k, c: { y: [shade(gem, 0.06), lighten(gem, 0.55)] }, glow: 0.4 }, 10, 3);
  }
  return { head: g };
});

const GOWN: Skirt = { line: [[0.318, 0.022], [0.306, 0.06], [0.28, 0.12], [0.25, 0.18], [0.222, 0.235], [0.203, 0.28], [0.193, 0.306]], folds: 8, deep: 0.012, round: 1 };

def('body', 'gown', colors => {
  const night = pick(colors, 0, '#7B62B8'), light = pick(colors, 1, '#E7D9FF'), star = pick(colors, 2, '#FFE9A8');
  const g = new Geo(), s = new Geo(), out = new THREE.Color();
  skirt(s, GOWN, v => out.copy(shade(night, 0.18)).lerp(col(night), v), [[0.022, 0.034, star]], { lining: shade(night, 0.34), rows: 8, seg: 72 });
  // four rows of petals, from the darkest at the hem to the lightest at the waist
  const rows: [number, number, number, number][] = [[9, 0.21, 0.042, 0.24], [8, 0.262, 0.1, 0.5], [7, 0.292, 0.158, 0.76], [6, 0.306, 0.212, 1]];
  rows.forEach(([n, top, tip, k], j) => {
    const c = mix(night, light, k), edge = lighten(c, 0.42), deep = shade(c, 0.16), w = (TAU / n) * 0.62, lift = 0.008 + j * 0.0055;
    for (let i = 0; i < n; i++) {
      const mid = ((i + (j % 2) * 0.5) / n) * TAU;
      cloth(s, cuts(6), cuts(5), (u, v) => {
        const t = 1 - v, half = w * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.42) / 0.58), 2.2))), x = u * 2 - 1, y = top + (tip - top) * t - 0.006 * (1 - x * x) * t;
        return onSkirt({ ...GOWN, deep: 0 }, mid + x * half, y, lift + 0.021 * t * t + 0.01 * (1 - x * x) * t);
      }, (u, v) => { const x = Math.abs(u * 2 - 1), t = 1 - v, rim = Math.max(0, x - 0.72) / 0.28 + Math.max(0, t - 0.84) / 0.16; return out.copy(deep).lerp(c, Math.min(1, t * 1.5)).lerp(edge, Math.min(1, rim) * 0.8); }, { lining: deep, thick: 0.004 });
    }
  });
  // tiny stars caught in the petals
  for (const [phi, y, r] of [[0.3, 0.075, 0.017], [-0.42, 0.12, 0.014], [0.95, 0.13, 0.015], [-1.1, 0.07, 0.017], [1.7, 0.08, 0.016], [-1.8, 0.14, 0.014], [2.4, 0.12, 0.016], [-2.5, 0.075, 0.017], [3.1, 0.15, 0.015], [-0.12, 0.19, 0.012], [0.66, 0.2, 0.011], [-0.82, 0.21, 0.011], [2.9, 0.06, 0.014]] as const) {
    const p = onSkirt({ ...GOWN, deep: 0 }, phi, y, 0.042); s.star(r, 0.008, { at: p, q: Q(-0.35, phi, phi * 3), c: star, glow: 0.8 }, 5, 0.46, 0.14);
  }
  // the bodice: light, crossed in front, with a star where it closes
  const top = mix(light, night, 0.12);
  torsoShell(g, 0.285, 0.455, 0.015, { c: { y: [shade(top, 0.1), lighten(top, 0.2)] } });
  for (const q of [-1, 1]) {
    const pts: V3[] = []; for (let i = 0; i <= 10; i++) { const t = i / 10, x = q * (0.1 - 0.15 * t), y = 0.435 - 0.115 * t; pts.push([x, y, torsoFront(x, y) + 0.018 + (q > 0 ? 0.004 : 0)]); }
    g.tube(pts, 0.016, { c: { y: [night, mix(night, light, 0.5)] }, s: [1, 1, 1] }, 20, 7);
  }
  torsoBand(g, 0.305, 0.019, 0.0165, { c: { y: [shade(night, 0.1), lighten(night, 0.16)] } });
  g.star(0.034, 0.016, { at: [0, 0.31, torsoFront(0, 0.31) + 0.042], rot: [-0.2, 0, 0], c: { y: [star, lighten(star, 0.5)] }, glow: 0.7 });
  g.merge(bow(night, 1.7), { at: [0, 0.312, -torsoFront(0, 0.312) - 0.036], rot: [0, Math.PI, 0] });
  return {
    torso: g, skirt: { g: s, y: 0.306 }, arms: 0.52,
    arm: () => {
      const m = new Geo(), n = 9;
      // a puffed sleeve, gathered at both ends
      const b = new THREE.SphereGeometry(1, 27, 14), P = b.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getX(i), P.getZ(i)), k = 1 + 0.07 * Math.cos(a * n) * (1 - P.getY(i) ** 2); P.setXYZ(i, P.getX(i) * k, P.getY(i), P.getZ(i) * k); }
      b.computeVertexNormals();
      m.add(b, { at: [0, -0.022, 0], s: [0.083, 0.07, 0.083], c: { y: [shade(top, 0.1), lighten(top, 0.25)] } });
      m.ring(0.055, 0.0125, { at: [0, -0.082, 0], c: night }, 18, 7);
      return m;
    },
    outline: [[0.345, 0.03], ...GOWN.line.slice(1).map(([r, y]): [number, number] => [r + 0.03, y]), [torsoR(0.44) + 0.016, 0.45]], hideBelly: true, hideTail: true,
  };
});

def('hand', 'fan', colors => {
  const paper = pick(colors, 0, '#C9B4F4'), rib = pick(colors, 1, '#FFD36A'), lace = pick(colors, 2, '#FFF6E4');
  const f = new Geo(), n = 11, span = 2.35, R0 = 0.082, R1 = 0.26, out = new THREE.Color();
  // pleats: every step goes in or out
  const at = (u: number, r: number): V3 => { const a = (u - 0.5) * span; return [Math.sin(a) * r, Math.cos(a) * r, 0.0075 * Math.cos(u * n * TAU) * (0.4 + r * 2.4)]; };
  const vs = cuts(6, [0.8, 0.87]);
  cloth(f, cuts(n * 4), vs, (u, v) => at(u, R0 + (R1 - R0) * v), (u, v) => {
    out.copy(shade(paper, 0.2)).lerp(lighten(paper, 0.18), v);
    if (v > 0.87) out.copy(col(lace)); else if (v > 0.8) out.copy(col(rib));
    return out.multiplyScalar(0.93 + 0.07 * Math.cos(u * n * TAU));
  }, { lining: shade(paper, 0.12), thick: 0.004 });
  // scallops of lace at the edge
  for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n, R1 + 0.004), a = ((i + 0.5) / n - 0.5) * span; f.ball(1, { at: p, rot: [0, 0, -a], s: [0.029, 0.019, 0.008], c: { y: [shade(lace, 0.06), lighten(lace, 0.4)] } }, 9); }
  for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * span, e = i === 0 || i === n, L = e ? R1 : R0 + 0.03; f.taper([[0, -0.012, 0.008], [Math.sin(a) * L * 0.5, Math.cos(a) * L * 0.5, 0.01], [Math.sin(a) * L, Math.cos(a) * L, 0.012]], () => (e ? 0.0085 : 0.0062), { c: rib }, 5, 6); }
  // a sprig of stars painted across it
  for (const [u, r, s] of [[0.5, 0.17, 0.03], [0.27, 0.165, 0.021], [0.73, 0.165, 0.021]] as const) for (const z of [1, -1]) { const p = at(u, r); f.star(s, 0.007, { at: [p[0], p[1], z * 0.015], rot: [0, z < 0 ? Math.PI : 0, -(u - 0.5) * span * z], c: lighten(rib, 0.3), glow: 0.4 }); }
  f.ball(1, { at: [0, -0.004, 0.012], s: [0.017, 0.017, 0.013], c: lighten(rib, 0.3) }, 10);
  // the tassel
  f.tube([[0, -0.012, 0.006], [0.008, -0.05, 0.01], [0.004, -0.075, 0.012]], 0.0036, { c: rib, sway: 0.15 }, 6, 5);
  f.turned([[0.017, -0.045], [0.013, -0.015], [0.008, 0], [0, 0.006]], { at: [0.004, -0.078, 0.012], c: soft(paper, 0.2, 0.05), sway: [0.35, 0.2] }, 10, 3);
  const g = new Geo();
  g.merge(f, { at: [0, 0.01, 0.02], rot: [-0.12, 0.12, 0.34] });
  return { hand: g, hold: 'front' };
});

def('feet', 'shoes_glass', colors => {
  const ice = pick(colors, 0, '#BFE9F7'), gem = pick(colors, 1, '#FF9CC0');
  return {
    leg: side => {
      const g = new Geo();
      pump(g, lighten(ice, 0.12), mix(ice, '#7FB6E6', 0.45), 0.22);
      // lights that run along the glass, and a cut stone on the toe
      g.ball(1, { at: [-0.026, -0.074, 0.092], rot: [0.6, 0, 0.5], s: [0.011, 0.005, 0.026], c: '#FFFFFF', glow: 0.7 }, 8);
      g.ball(1, { at: [0.041, -0.08, 0.07], rot: [0.4, 0, -0.7], s: [0.005, 0.004, 0.013], c: '#FFFFFF', glow: 0.7 }, 7);
      g.ring(0.0665, 0.0085, { at: [0, -0.061, 0], c: lighten(ice, 0.6), glow: 0.3 }, 20, 7);
      const s = new Geo();
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; s.ball(0.0085, { at: [Math.cos(a) * 0.0235, Math.sin(a) * 0.0235, 0], c: '#FFFFFF', glow: 0.5 }, 7); }
      s.add(new THREE.OctahedronGeometry(0.021, 1), { s: [1, 1, 0.75], c: { y: [shade(gem, 0.08), lighten(gem, 0.5)] }, flat: true, glow: 0.5 });
      g.merge(s, { at: [side * 0.004, -0.062, 0.118], rot: [-0.75, 0, 0] });
      return g;
    },
  };
});
