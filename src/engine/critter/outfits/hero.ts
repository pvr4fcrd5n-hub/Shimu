/** Two that jump and fly: the hero (mask, suit with the jumping star, cape in the wind, boots) and the busy bee (bubble dress, buzzing wings, honey pot). */
import * as THREE from 'three';
import { Geo, sg, type V3 } from '../../kit/geo';
import { col, lighten, mix, shade } from '../../kit/palette';
import { TORSO_Z } from '../rig';
import { Q, cloth, cuts, soft } from './cloth';
import { def, faceAt, longSleeve, onTorso, pick, rAtY, torsoBand, torsoFront, torsoR } from './fit';

const V = THREE.Vector3, TAU = Math.PI * 2;

// ───────────────────────── Súper Brinco ─────────────────────────

/** The game's own emblem: a fat star caught in the middle of a jump, with the arc of the hop and a puff under it. */
function brinco(g: Geo, at: V3, q: THREE.Quaternion, s: number, star: string, back: string): void {
  const e = new Geo();
  e.ball(1, { s: [0.062, 0.062, 0.012], c: { y: [shade(back, 0.08), lighten(back, 0.18)] } }, 22);
  e.star(0.047, 0.02, { at: [0.004, 0.009, 0.013], rot: [0, 0, -0.2], c: { y: [star, lighten(star, 0.4)] }, glow: 0.3 }, 5, 0.54, 0.24);
  // the hop: two short dashes under its feet
  for (const [x, y, r, l] of [[-0.03, -0.04, 0.5, 0.012], [0.006, -0.05, 0.05, 0.015]] as const) e.ball(1, { at: [x, y, 0.011], rot: [0, 0, r - 0.5], s: [l, 0.0048, 0.006], c: lighten(star, 0.4) }, 8);
  g.merge(e, { at, q, s });
}

def('face', 'mask_hero', (colors, sp) => {
  const c = pick(colors, 0, '#EC6A5C'), rim = pick(colors, 1, '#FFD36A');
  // eyes that stand on top of the head (a frog's) wear it like glasses, across the two of them
  const high = sp.face.eyeY > 0.1, g = new Geo(), X = high ? 0.118 : sp.face.eyeX, Y = high ? 0 : sp.face.eyeY;
  const at = (x: number, y: number, lift: number): V3 => (high ? [x, y, 0.226 + lift - 1.3 * x * x] : faceAt(sp, x, y, lift));
  // big rounded holes for the eyes (room for lashes and winks), corners that flick up, and the nose left free
  const ew = 0.066, eh = 0.076, outX = X + 0.118, k3 = (x: number): number => Math.min(1, Math.abs(x) / outX);
  const topAt = (x: number): number => Y + 0.088 + 0.058 * k3(x) ** 3 - 0.034 * Math.exp(-((x / 0.04) ** 2));
  const lowAt = (x: number): number => Y - 0.092 + 0.078 * Math.exp(-((x / 0.05) ** 2)) + 0.07 * k3(x) ** 4;
  const N = 40;
  for (const s of [-1, 1]) {
    // rings of points between the hole and the edge, so both are clean curves
    const hole = (a: number): [number, number] => [X * s + Math.cos(a) * ew, Y + Math.sin(a) * eh];
    const edge = (a: number): [number, number] => {
      const dx = Math.cos(a), dy = Math.sin(a); let lo = 0, hi = 0.3;
      const inside = (t: number): boolean => { const x = X * s + dx * t, y = Y + dy * t, k = Math.max(0, x * s - outX + 0.03) / 0.03; return x * s >= -0.0005 && x * s <= outX && y <= topAt(x) - 0.012 * k * k && y >= lowAt(x) + 0.03 * k * k; };
      for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (inside(m)) lo = m; else hi = m; }
      lo = Math.max(lo, 0.013 + 1 / Math.hypot(dx / ew, dy / eh));
      return [X * s + dx * lo, Y + dy * lo];
    };
    const base = col(c), light = lighten(c, 0.14);
    cloth(g, cuts(N), cuts(4), (u, v) => {
      const a = u * TAU, [hx, hy] = hole(a), [ex, ey] = edge(a), x = ex + (hx - ex) * v, y = ey + (hy - ey) * v;
      return at(x, y, 0.013 + 0.006 * Math.sin(Math.PI * v));
    }, (_u, v) => (v > 0.99 ? base.clone() : light.clone().lerp(base, 1 - v * 0.6)), { lining: shade(c, 0.2), thick: 0.009 });
    const ring: V3[] = [], out: V3[] = [];
    for (let i = 0; i < 30; i++) { const [x, y] = hole((i / 30) * TAU); ring.push(at(x, y, 0.014)); }
    g.tube(ring, 0.0058, { c: shade(c, 0.22) }, 44, 6, true);
    // a gold piping along the outer edge
    for (let i = 0; i <= 60; i++) { const [x, y] = edge((i / 60) * TAU); if (x * s > 0.004) out.push(at(x, y, 0.014)); }
    const cut = out.findIndex((p, i) => i > 0 && Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]) > 0.06), line = cut > 0 ? [...out.slice(cut), ...out.slice(0, cut)] : out;
    g.tube(line, 0.0068, { c: { y: [shade(rim, 0.08), lighten(rim, 0.25)] } }, 90, 6);
    // the strap that goes round the head
    if (high) { g.blade([at(s * (outX - 0.01), 0.03, 0.004), [s * 0.232, 0.026, 0.1], [s * 0.225, 0.01, 0.0]], () => 0.02, 0.011, { c: soft(c, 0.1, 0.06) }, 10, [0, 1, 0]); continue; }
    const strap: V3[] = [], x0 = outX - 0.014, y0 = Y + 0.03, R = (y: number): number => Math.sqrt(1 - (y / 0.262) ** 2), a0 = Math.asin(Math.min(0.98, x0 / (0.3 * R(y0))));
    for (let i = 0; i <= 14; i++) { const t = i / 14, a = a0 + t * (Math.PI - a0 + 0.04), y = y0 + 0.02 * t; strap.push([s * Math.sin(a) * (0.3 * R(y) + 0.007), y, Math.cos(a) * (0.268 * R(y) + 0.009)]); }
    g.blade(strap, () => 0.02, 0.011, { c: soft(c, 0.1, 0.06) }, 26, [0, 1, 0]);
  }
  // the bridge over the nose hides the seam between the two halves
  const mid: V3[] = []; for (let i = 0; i <= 6; i++) { const y = lowAt(0) + 0.006 + ((topAt(0) - lowAt(0) - 0.012) * i) / 6; mid.push(at(0, y, 0.015)); }
  g.tube(mid, 0.0085, { c: lighten(c, 0.08) }, 10, 7);
  return high ? { face: g } : { head: g };
});

def('body', 'suit_hero', colors => {
  const suit = pick(colors, 0, '#6FA8F0'), belt = pick(colors, 1, '#EC6A5C'), star = pick(colors, 2, '#FFE27A');
  const g = new Geo(), paint = soft(suit, 0.15, 0.06);
  const prof: [number, number][] = []; for (let i = 0; i <= 14; i++) { const y = 0.075 + (0.47 - 0.075) * (i / 14); prof.push([torsoR(y) + 0.015, y]); }
  g.lathe(prof, { s: [1, 1, TORSO_Z], c: paint }, 34);
  torsoBand(g, 0.452, 0.024, 0.017, { c: soft(belt, 0.1, 0.14) });
  // the shorts, with their curved edge, and the belt over them
  const zone: [number, number][] = []; for (let i = 0; i <= 8; i++) { const y = 0.072 + 0.108 * (i / 8); zone.push([torsoR(y) + 0.021, y]); }
  g.lathe(zone, { s: [1, 1, TORSO_Z], c: soft(belt, 0.16, 0.02) }, 34);
  torsoBand(g, 0.19, 0.03, 0.019, { c: { y: [shade(star, 0.14), lighten(star, 0.1)] } });
  const b = onTorso(0, 0.19, 0.036);
  g.box(0.074, 0.058, 0.02, { at: b.at, q: b.q, c: { y: [shade(star, 0.2), lighten(star, 0.35)] } }, 0.014);
  g.ball(1, { at: [b.at[0], b.at[1], b.at[2] + 0.012], q: b.q, s: [0.02, 0.015, 0.006], c: belt }, 10);
  const e = onTorso(0, 0.325, 0.026);
  brinco(g, e.at, Q(-0.52, 0, 0), 1.2, star, belt);
  return {
    torso: g,
    arm: () => { const m = new Geo(); m.merge(longSleeve(paint, 0.13, undefined, 0.002)); m.turned([[0.06, -0.152], [0.072, -0.146], [0.071, -0.12], [0.066, -0.112], [0.058, -0.11]], { c: soft(belt, 0.1, 0.14) }, 16, 3); return m; },
    leg: () => { const m = new Geo(); m.turned([[0.07, -0.092], [0.077, -0.07], [0.078, -0.03], [0.07, 0.01], [0.055, 0.045], [0, 0.056]], { c: paint }, 16, 3); return m; },
    hideBelly: true,
  };
});

def('back', 'cape_hero', colors => {
  const c = pick(colors, 0, '#EC6A5C'), inner = pick(colors, 1, '#FFD36A');
  const build = (under?: [number, number][]): Geo => {
    const g = new Geo(), out = new THREE.Color(), top = 0.446, L = 0.35;
    // blown back by its own wind: it leaves the shoulders, streams behind and curls at the hem
    const at = (u: number, v: number): V3 => {
      const t = 1 - v, x = u * 2 - 1, half = 0.118 + 0.17 * Math.pow(t, 0.85), a = x * 1.05 * (1 - t * 0.5);
      const wave = 0.024 * Math.sin(x * 5.2 + t * 4.4) * t, drop = 0.86 - 0.32 * t;
      const y = top - L * t * drop + 0.036 * t * t * Math.cos(x * 5 + 0.6) - 0.018 * x * x, base = Math.max(torsoR(Math.max(0.2, y)), under ? rAtY(under, y) + 0.012 : 0);
      const wrap = 1 - t * 0.55, back = (base + 0.022) * TORSO_Z * (1 - (1 - Math.cos(a)) * wrap) + 0.245 * Math.pow(t, 1.35) * (1 - 0.18 * x * x) + wave;
      return [Math.sin(a) * half * 1.24, y + wave * 0.4, -back];
    };
    const base = col(c), hi = lighten(c, 0.2), lo = shade(c, 0.1), edge = lighten(inner, 0.12);
    cloth(g, cuts(24, [0.045, 0.955]), cuts(16, [0.06]), (u, v) => at(1 - u, v), (u, v) => {
      if (v < 0.06 || u < 0.045 || u > 0.955) return out.copy(edge);
      return out.copy(lo).lerp(base, Math.min(1, v * 2)).lerp(hi, 0.5 + 0.5 * Math.sin((u * 2 - 1) * -5.2 + (1 - v) * 4.4));
    }, { lining: inner, thick: 0.008, sway: [0.95, 0] });
    // a fat jumping star in the middle of the back
    const p = new V(...at(0.5, 0.52)), a = new V(...at(0.53, 0.52)).sub(new V(...at(0.47, 0.52))), b = new V(...at(0.5, 0.58)).sub(new V(...at(0.5, 0.46)));
    a.negate().normalize(); b.normalize(); const n = new V().crossVectors(a, b).normalize(); b.crossVectors(n, a);
    p.addScaledVector(n, 0.004);
    g.star(0.078, 0.018, { at: [p.x, p.y, p.z], q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(a, b, n)).multiply(Q(0, 0, -0.2)), c: { y: [inner, lighten(inner, 0.35)] }, sway: 0.42 }, 5, 0.54, 0.22);
    // the collar, and the two round clasps in front
    torsoBand(g, top + 0.006, 0.03, 0.022, { c: soft(c, 0.06, 0.18) });
    for (const s of [-1, 1]) { const q = onTorso(s * 0.42, top - 0.004, 0.032); g.ball(1, { at: q.at, q: q.q, s: [0.021, 0.021, 0.011], c: { y: [shade(inner, 0.1), lighten(inner, 0.3)] } }, 12); }
    return g;
  };
  return { torso: build(), over: build, hideTail: true };
});

def('feet', 'boots_hero', colors => {
  const c = pick(colors, 0, '#EC6A5C'), fold = pick(colors, 1, '#FFD36A');
  return {
    leg: side => {
      const g = new Geo();
      g.ball(1, { at: [0, -0.092, 0.036], s: [0.081, 0.05, 0.106], c: soft(c, 0.14, 0.1) }, 18);
      g.turned([[0.074, -0.1], [0.075, -0.07], [0.073, -0.03], [0.078, -0.006]], { c: soft(c, 0.12, 0.06) }, 18, 3);
      g.ball(1, { at: [0, -0.122, 0.036], s: [0.084, 0.018, 0.109], c: shade(fold, 0.12) }, 16);
      // the fold: it opens like a cup under the leg, with a point at the side
      const us = cuts(sg(30, 20));
      cloth(g, us, cuts(3), (u, v) => { const a = u * TAU, tip = Math.pow(Math.max(0, Math.cos(a - side * 1.2)), 4) * 0.026, r = 0.08 + 0.024 * v + tip * 0.5 * v; return [Math.sin(a) * r, -0.084 + (0.034 + tip) * v, Math.cos(a) * r]; }, (_u, v) => mix(shade(fold, 0.08), lighten(fold, 0.22), v), { lining: shade(fold, 0.2), thick: 0.01 });
      // little wings at the heel: they help to jump
      for (let i = 0; i < 2; i++) g.ball(1, { at: [side * (0.084 + i * 0.004), -0.098 + i * 0.02, -0.022 - i * 0.012], rot: [0.55 - i * 0.2, 0, 0], s: [0.012, 0.011, 0.034 - i * 0.008], c: lighten(fold, 0.35) }, 9);
      return g;
    },
  };
});

// ───────────────────────── Abejita Trabajadora ─────────────────────────

def('body', 'dress_bubble', colors => {
  const a = pick(colors, 0, '#FFD36A'), b = pick(colors, 1, '#8A6350'), trim = pick(colors, 2, '#FFF6E4');
  const g = new Geo(), out = new THREE.Color(), A = lighten(a, 0.06), A2 = shade(a, 0.12), B = col(b), B2 = lighten(b, 0.1);
  // a balloon of quilted rolls, honey and cocoa, gathered at the knees
  const prof: [number, number][] = [], rolls = 5, y0 = 0.066, y1 = 0.302;
  for (let i = 0; i <= 60; i++) {
    const t = i / 60, y = y0 + (y1 - y0) * t, belly = Math.sqrt(Math.max(0, 1 - ((t - 0.4) / 0.72) ** 2)), roll = Math.abs(Math.sin(t * rolls * Math.PI));
    prof.push([0.142 + 0.152 * belly + 0.017 * Math.sqrt(roll), y]);
  }
  g.lathe(prof, { s: [1, 1, 0.97], c: { fn: p => { const t = (p.y - y0) / (y1 - y0), k = Math.floor(t * rolls - 1e-4), f = Math.abs(Math.sin(t * rolls * Math.PI)); return k % 2 === 0 ? out.copy(A2).lerp(A, f) : out.copy(B).lerp(B2, f); } }, fuzz: 0.35 }, 48);
  // a plain lining inside, so its shadow on the ground is one clean round
  g.lathe([[0.02, 0.07], [0.15, 0.072], [0.245, 0.11], [0.262, 0.16], [0.24, 0.215], [0.17, 0.27], [0.02, 0.29]], { c: B }, 28);
  // frill of petticoat under it
  cloth(g, cuts(64), cuts(3), (u, v) => { const p = u * TAU, w = Math.sin(p * 16) * 0.01 * (1 - v), r = 0.232 - 0.03 * v + w; return [Math.sin(p) * r, 0.045 + 0.04 * v, Math.cos(p) * r * 0.96]; }, (_u, v) => mix(lighten(trim, 0.4), shade(trim, 0.08), v), { lining: shade(trim, 0.2) });
  // bodice and round collar with a bee-stripe button
  const top: [number, number][] = []; for (let i = 0; i <= 8; i++) { const y = 0.285 + 0.17 * (i / 8); top.push([torsoR(y) + 0.015, y]); }
  g.lathe(top, { s: [1, 1, TORSO_Z], c: { y: [B, B2] }, fuzz: 0.3 }, 30);
  torsoBand(g, 0.3, 0.03, 0.022, { c: soft(a, 0.1, 0.16), fuzz: 0.3 });
  // a scalloped collar
  for (let i = 0; i < 12; i++) { const p = onTorso(((i + 0.5) / 12) * TAU, 0.42, 0.016); g.ball(1, { at: p.at, q: p.q, s: [0.034, 0.028, 0.011], c: { y: [shade(trim, 0.06), lighten(trim, 0.4)] } }, 10); }
  torsoBand(g, 0.45, 0.026, 0.018, { c: lighten(trim, 0.3) });
  // honeycomb cells sewn on the front
  for (const [x, y, r] of [[-0.028, 0.35, 0.021], [0.012, 0.35, 0.021], [-0.008, 0.384, 0.021]] as const) g.cyl(r, r, 0.012, { at: [x, y, torsoFront(x, y) + 0.018], rot: [Math.PI / 2 - 0.42, 0, 0], c: lighten(a, 0.2), flat: true }, 6);
  return {
    torso: g, arms: 0.44, hideTail: true, hideBelly: true, outline: [[0.25, 0.06], [0.306, 0.14], [0.312, 0.18], [0.29, 0.23], [0.215, 0.29], [torsoR(0.4) + 0.03, 0.4], [torsoR(0.44) + 0.02, 0.44]],
    arm: () => { const m = new Geo(); m.ball(1, { at: [0, -0.02, 0], s: [0.077, 0.063, 0.077], c: soft(a, 0.12, 0.12), fuzz: 0.35 }, 16); m.ring(0.056, 0.012, { at: [0, -0.072, 0], c: b }, 16, 7); return m; },
  };
});

def('back', 'wings_bee', colors => {
  const film = pick(colors, 0, '#D3F0FA'), vein = pick(colors, 1, '#F2B24A');
  const base = new Geo();
  base.ball(1, { at: [0, 0.345, -torsoFront(0, 0.345) - 0.026], s: [0.05, 0.055, 0.03], c: soft(vein, 0.1, 0.16), fuzz: 0.4 }, 14);
  return {
    torso: base,
    wing: side => {
      const g = new Geo();
      for (const [len, w, rot, y] of [[0.36, 0.15, 0.62, 0.014], [0.235, 0.11, -0.42, -0.02]] as const) {
        const W = new Geo(), n = 30, sh = new THREE.Shape(), P = (i: number, k = 1): [number, number] => { const a = (i / n) * TAU, x = 0.5 - 0.5 * Math.cos(a); return [x * len, Math.sin(a) * w * 0.5 * Math.pow(x, 0.42) * (1.12 - 0.2 * x) * k]; };
        for (let i = 0; i <= n; i++) { const [x, z] = P(i); if (i) sh.lineTo(x, z); else sh.moveTo(x, z); }
        W.add(new THREE.ShapeGeometry(sh, 6), { c: { fn: p => mix(film, '#FFFFFF', 0.55 * Math.min(1, p.x / len)) }, glow: 0.18 });
        const rim: V3[] = []; for (let i = 0; i < n; i++) { const [x, z] = P(i); rim.push([x, z, 0]); }
        W.tube(rim, 0.0072, { c: mix(vein, film, 0.35) }, 48, 5, true);
        for (const k of [-0.42, 0.1, 0.5]) W.tube([[0.03, 0, 0], [len * 0.42, k * w * 0.36, 0.001], [len * 0.8, k * w * 0.72, 0]], 0.0038, { c: mix(vein, film, 0.5) }, 8, 4);
        g.merge(W, { at: [0, y, 0], rot: [0, 0, rot] });
      }
      const m = new Geo(); m.merge(g, side === 1 ? {} : { rot: [0, Math.PI, 0] });
      return { g: m, at: [side * 0.022, 0.352, -torsoFront(0, 0.352) - 0.05], rot: [0, side * 0.42, 0] };
    },
  };
});

def('hand', 'honey_pot', colors => {
  const pot = pick(colors, 0, '#E8B07A'), honey = pick(colors, 1, '#FFB938'), rag = pick(colors, 2, '#FFF6E4');
  const p = new Geo();
  p.turned([[0, -0.066], [0.05, -0.064], [0.078, -0.03], [0.083, 0.004], [0.07, 0.044], [0.053, 0.06], [0.053, 0.072]], { c: { y: [shade(pot, 0.2), lighten(pot, 0.1)] } }, 24, 4);
  p.ring(0.056, 0.0125, { at: [0, 0.071, 0], c: lighten(pot, 0.24) }, 24, 8);
  // honey to the brim, one long drip and two short ones
  p.ball(1, { at: [0, 0.074, 0], s: [0.05, 0.013, 0.05], c: { y: [honey, lighten(honey, 0.3)] }, glow: 0.25 }, 16);
  for (const [a, len, w] of [[0.35, 0.074, 0.016], [-0.35, 0.04, 0.013], [0.95, 0.034, 0.012]] as const) {
    const d = (y: number, r: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r];
    p.taper([d(0.076, 0.052), d(0.066, 0.069), d(0.066 - len * 0.55, 0.0785), d(0.066 - len, 0.087)], t => w * (0.72 + 0.4 * t * t), { c: { y: [shade(honey, 0.06), lighten(honey, 0.2)] }, glow: 0.25 }, 12, 9);
  }
  // the label: a heart
  p.heart(0.029, 0.01, { at: [0.0, -0.02, 0.083], rot: [0.08, 0, 0], c: { y: [shade(rag, 0.05), lighten(rag, 0.4)] } });
  // the dipper
  const w = new Geo();
  w.taper([[0, 0, 0], [0, 0.09, 0], [0, 0.15, 0]], () => 0.0085, { c: { y: ['#C08A5E', '#E2B48A'] } }, 6, 8);
  w.ball(0.013, { at: [0, 0.152, 0], c: '#E2B48A' }, 10);
  for (let i = 0; i < 3; i++) w.ball(1, { at: [0, -0.012 + i * 0.017, 0], s: [0.021 - Math.abs(i - 1) * 0.004, 0.0105, 0.021 - Math.abs(i - 1) * 0.004], c: { y: [honey, lighten(honey, 0.3)] }, glow: 0.2 }, 10);
  p.merge(w, { at: [-0.014, 0.082, -0.006], rot: [-0.14, 0, 0.42] });
  const g = new Geo();
  g.merge(p, { at: [0.006, 0.045, 0.062], rot: [0.04, 0.12, 0.04] });
  return { hand: g, hold: 'front' };
});

