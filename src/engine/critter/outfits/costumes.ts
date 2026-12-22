/** Costumes: the hoods that frame the face, the one-piece pyjama, the stuffed tail, claws, flippers and the surfboard. */
import * as THREE from 'three';
import { Geo, type Part, type V3 } from '../../kit/geo';
import { col, lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { TORSO_Z } from '../rig';
import type { SpeciesDef } from '../species';
import { SK, bend, def, extrudeGeo, longSleeve, onTorso, pick, qYawUp, sheet, softPoly, torsoBand, torsoFront, torsoR } from './fit';

type Grad = { y: [ColorLike, ColorLike] };
const soft = (c: ColorLike, lo = 0.14, hi = 0.06): Grad => ({ y: [shade(c, lo), lighten(c, hi)] });
const V = THREE.Vector3;

// ───────────────────────── hoods ─────────────────────────

/** A hood that hugs the whole head and leaves an oval for the face (skull space). Angles run round the face: 0 = its left, π/2 = up. */
export interface Hood { at(a: number, t: number, lift?: number): THREE.Vector3; rim: V3[]; }

/**
 * Sew the hood. `side`, `up`, `down` = how far the opening reaches from the middle of the face (rad).
 * `paint` gets a direction from the middle of the head, so two-tone hoods need no seams.
 */
export function sewHood(g: Geo, o: { side: number; up: number; down: number; gap?: number; paint: (d: THREE.Vector3) => THREE.Color; fuzz?: number; seg?: number }): Hood {
  const gap = o.gap ?? 0.036, N = o.seg ?? 44, M = 22, pole = -0.1;
  // the oval opens round a point a little under the eyes, and the hood closes on the point opposite
  const F = new V(0, pole, 1).normalize(), X = new V(1, 0, 0), Y = new V().crossVectors(F, X);
  const edge = (a: number): number => {
    const v = Math.sin(a), h = v > 0 ? o.up : o.down;
    return 1 / Math.hypot(Math.cos(a) / o.side, v / h);
  };
  const dir = (a: number, t: number): THREE.Vector3 => {
    const b = edge(a) + (Math.PI - edge(a)) * t;
    return F.clone().multiplyScalar(Math.cos(b)).addScaledVector(X, Math.sin(b) * Math.cos(a)).addScaledVector(Y, Math.sin(b) * Math.sin(a));
  };
  const surf = (d: THREE.Vector3, lift: number): THREE.Vector3 => {
    // it tucks in at the neck, so a scarf can go over it
    const tuck = Math.min(1, Math.max(0, (-0.7 - d.y) / 0.25)), k = gap * (1 - 1.25 * tuck) + lift + 0.02 * Math.max(0, d.y) ** 2;
    const p = new V(d.x * SK.a, d.y * SK.b, d.z * SK.c), n = new V(d.x / SK.a, d.y / SK.b, d.z / SK.c).normalize();
    return p.addScaledVector(n, k);
  };
  const at = (a: number, t: number, lift = 0): THREE.Vector3 => surf(dir(a, t), lift);
  const pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= M; j++) for (let i = 0; i < N; i++) {
    const p = at((i / N) * Math.PI * 2, Math.pow(j / M, 0.9));
    pos.push(p.x, p.y, p.z);
    if (j < M) { const q = j * N + i, r = j * N + ((i + 1) % N); idx.push(q, q + N, r, r, q + N, r + N); }
  }
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setIndex(idx); b.computeVertexNormals();
  const d = new V();
  g.add(b, { c: { fn: p => o.paint(d.set(p.x / SK.a, p.y / SK.b, p.z / SK.c).normalize()) }, fuzz: o.fuzz });
  const rim: V3[] = [];
  for (let i = 0; i < 40; i++) rim.push(at((i / 40) * Math.PI * 2, 0, -0.008).toArray() as V3);
  return { at, rim };
}

/** Felt teeth along the brim, from angle a0 to a1, pointing at the face. */
function teeth(g: Geo, h: Hood, a0: number, a1: number, n: number, w: number, len: number, c: ColorLike): void {
  const tooth = softPoly([[-w, 0.012], [w, 0.012], [0, -len]], Math.min(w, len) * 0.42);
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * (i + 0.5)) / n, p = h.at(a, 0, -0.004), back = h.at(a, 0.09, -0.004), side = h.at(a + 0.06, 0, -0.004);
    // its own frame: down = into the opening, across = along the brim
    const up = back.sub(p).normalize(), across = p.clone().sub(side).normalize();
    across.addScaledVector(up, -across.dot(up)).normalize();
    const out = new V().crossVectors(across, up);
    g.add(extrudeGeo(tooth, 0.018, 0.006, 4), { at: [p.x, p.y, p.z], q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, out)), c: { y: [lighten(c, 0.3), shade(c, 0.06)] } });
  }
}

/** A soft flat spike standing on a point: base half width w, height h, thickness d (the flat side looks along x). */
function felt(g: Geo, at: V3, q: THREE.Quaternion, w: number, h: number, d: number, c: Part['c']): void {
  g.add(extrudeGeo(softPoly([[-w, -0.02], [w, -0.02], [0, h]], w * 0.55), d, d * 0.42, 6).rotateY(Math.PI / 2), { at, q, c });
}

/** Turns +y to the direction `n`, keeping the flat of a spike along the middle of the back. */
const standOn = (n: THREE.Vector3): THREE.Quaternion => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V(1, 0, 0), n, new V().crossVectors(new V(1, 0, 0), n)));

/** A frog's eyes stand on top of its head: its hoods open wide behind them, and its own eyes do for the hood's. */
const highEyes = (sp: SpeciesDef): boolean => sp.face.eyeY > 0.1;

def('head', 'hood_dino', (colors, sp) => {
  const hood = pick(colors, 0, '#8FDDA0'), spike = pick(colors, 1, '#FFAA5C'), felts = pick(colors, 2, '#FFF6E4');
  const g = new Geo();
  const lo = shade(hood, 0.16), hi = lighten(hood, 0.08), out = new THREE.Color();
  const h = sewHood(g, { side: 1.0, up: highEyes(sp) ? 1.62 : 0.66, down: 0.9, fuzz: 0.42, paint: d => out.copy(lo).lerp(hi, Math.min(1, Math.max(0, d.y * 0.5 + 0.55))) });
  g.tube(h.rim, 0.027, { c: { y: [shade(hood, 0.08), lighten(hood, 0.18)] }, fuzz: 0.3 }, 64, 9, true);
  teeth(g, h, 0.22, Math.PI - 0.22, 9, 0.03, 0.05, felts);
  // the eyes: two puffs on top, half asleep
  if (!highEyes(sp)) for (const s of [-1, 1]) {
    const at: V3 = [s * 0.148, 0.232, 0.142], tilt = new THREE.Euler(-0.12, s * 0.22, -s * 0.12);
    const e = new Geo();
    e.ball(0.076, { at: [0, -0.012, -0.016], c: soft(hood, 0.1, 0.1), fuzz: 0.35 }, 18);
    e.ball(1, { at: [0, 0, 0.012], s: [0.058, 0.06, 0.056], c: '#FFFDF4' }, 18);
    e.ball(1, { at: [-s * 0.004, -0.01, 0.045], s: [0.037, 0.042, 0.026], c: '#4A3B5C' }, 14);
    e.ball(1, { at: [-0.012, 0.0, 0.069], s: [0.0085, 0.009, 0.004], c: '#FFFFFF', glow: 0.4 }, 7);
    // the lid: the upper half of a slightly larger ball
    e.add(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), { at: [0, 0.002, 0.012], rot: [-0.24, 0, -s * 0.26], s: [0.065, 0.067, 0.066], c: soft(hood, 0.02, 0.2), fuzz: 0.3 });
    g.merge(e, { at, q: new THREE.Quaternion().setFromEuler(tilt) });
  }
  // nostrils on the brim, between the eyes
  for (const s of [-1, 1]) { const p = h.at(Math.PI / 2 - s * 0.16, 0.055, 0.005); g.ball(1, { at: [p.x, p.y, p.z], rot: [-0.9, 0, s * 0.4], s: [0.011, 0.015, 0.006], c: shade(hood, 0.42) }, 8); }
  // spikes from the crown to the nape
  const n = 6;
  for (let i = highEyes(sp) ? 1 : 0; i < n; i++) {
    const a = 0.12 + (i / (n - 1)) * 2.05, k = Math.sin(Math.PI * (0.24 + (i / (n - 1)) * 0.6));
    const d = new V(0, Math.cos(a), -Math.sin(a)), p = new V(0, d.y * (SK.b + 0.04), d.z * (SK.c + 0.03)), nn = new V(0, d.y / SK.b, d.z / SK.c).normalize();
    felt(g, [0, p.y, p.z], standOn(nn), 0.058 + 0.026 * k, 0.05 + 0.062 * k, 0.05, { y: [shade(spike, 0.08), lighten(spike, 0.2)] });
  }
  return { head: g, hood: true };
});

def('head', 'hood_shark', (colors, sp) => {
  const hood = pick(colors, 0, '#8FB4E8'), belly = pick(colors, 1, '#FDFBFF'), fin = pick(colors, 2, '#6E93D2');
  const g = new Geo(), out = new THREE.Color();
  const lo = shade(hood, 0.12), hi = lighten(hood, 0.1), be = mix(belly, '#FFFFFF', 0.2);
  const h = sewHood(g, { side: 1.06, up: highEyes(sp) ? 1.62 : 0.7, down: 0.94, gap: 0.04, fuzz: 0.3, paint: d => {
    out.copy(lo).lerp(hi, Math.min(1, Math.max(0, d.y * 0.6 + 0.4)));
    // a pale throat and jaw, up to the corners of the mouth
    const w = THREE.MathUtils.smoothstep(-0.12 + 0.2 * d.z - d.y, 0, 0.2);
    return out.lerp(be, w);
  } });
  // the lips, and teeth all round the smile
  g.tube(h.rim, 0.026, { c: { fn: p => (p.y < -0.055 ? col(be) : col(hi)) }, fuzz: 0.2 }, 72, 9, true);
  teeth(g, h, 0.12, Math.PI - 0.12, 10, 0.022, 0.044, belly);
  teeth(g, h, Math.PI + 0.62, Math.PI * 2 - 0.62, 6, 0.019, 0.03, belly);
  // small happy eyes, high on the sides, and a snout that points up a little
  for (const s of [-1, 1]) {
    const p = h.at(Math.PI / 2 - s * 0.66, 0.145, 0.004), q = qYawUp(s * 0.62, 0.6);
    if (!highEyes(sp)) g.ball(1, { at: [p.x, p.y, p.z], q, s: [0.03, 0.036, 0.014], c: '#4A3B5C' }, 14);
    if (!highEyes(sp)) g.ball(1, { at: [p.x - 0.006, p.y + 0.016, p.z + 0.012], q, s: [0.009, 0.01, 0.005], c: '#FFFFFF', glow: 0.4 }, 7);
    const r = h.at(Math.PI / 2 - s * 0.2, 0.06, 0.005);
    g.ball(1, { at: [r.x, r.y, r.z], rot: [-0.9, 0, s * 0.5], s: [0.008, 0.013, 0.005], c: shade(hood, 0.4) }, 8);
    // gills
    for (let i = 0; i < 3; i++) {
      const a = s > 0 ? 0.02 : Math.PI - 0.02, pts: V3[] = [];
      for (let k = 0; k <= 5; k++) { const u = k / 5 - 0.5; pts.push(h.at(a + s * u * 0.52, 0.2 + i * 0.085 + u * u * 0.09, 0.003).toArray() as V3); }
      g.tube(pts, 0.0085, { c: shade(hood, 0.34) }, 10, 6);
    }
  }
  // the fin: swept back, fat and soft
  const f = bend(extrudeGeo(softPoly([[-0.13, -0.03], [0.1, -0.03], [-0.12, 0.2]], 0.05), 0.07, 0.03, 8), v => {
    const k = 1 - 0.45 * Math.max(0, v.y / 0.2); v.z *= k; v.x -= Math.max(0, v.y) ** 2 * 1.4;
  });
  f.rotateY(-Math.PI / 2);
  g.add(f, { at: [0, SK.b + 0.03 - (highEyes(sp) ? 0.03 : 0), highEyes(sp) ? -0.12 : -0.035], rot: [highEyes(sp) ? -0.4 : -0.12, 0, 0], c: { y: [hood, lighten(fin, 0.05)] }, fuzz: 0.2 });
  return { head: g, hood: true };
});

// ───────────────────────── the pyjama ─────────────────────────

/** A leg of the pyjama: puffy, gathered in a cuff over the foot. */
function legging(c: Part['c'], cuff: ColorLike): Geo {
  const g = new Geo();
  g.turned([[0.074, -0.09], [0.084, -0.07], [0.086, -0.035], [0.078, 0.01], [0.06, 0.045], [0, 0.056]], { c, fuzz: 0.4 }, 16, 3);
  g.ring(0.073, 0.0155, { at: [0, -0.088, 0], c: cuff }, 18, 7);
  return g;
}

def('body', 'onesie', colors => {
  const suit = pick(colors, 0, '#8FDDA0'), belly = pick(colors, 1, '#FFF3C9'), btn = pick(colors, 2, '#FFAA5C');
  const g = new Geo(), paint = soft(suit, 0.16, 0.06);
  const prof: [number, number][] = [];
  for (let i = 0; i <= 14; i++) { const y = 0.075 + (0.47 - 0.075) * (i / 14); prof.push([torsoR(y) + 0.022 + 0.008 * Math.sin(Math.PI * Math.min(1, (y - 0.075) / 0.26)), y]); }
  g.lathe(prof, { s: [1, 1, TORSO_Z], c: paint, fuzz: 0.42 }, 32);
  torsoBand(g, 0.45, 0.026, 0.021, { c: soft(suit, 0.02, 0.2), fuzz: 0.3 });
  // the tummy: a paler oval, quilted across
  const yc = 0.215, H = 0.112, W = 0.118, a = col(belly), b = shade(belly, 0.16), out = new THREE.Color();
  const w = (y: number): number => W * Math.sqrt(Math.max(0.0004, 1 - ((y - yc) / H) ** 2));
  sheet(g, yc - H, yc + H, y => -w(y), w, 0.01, 0.03, { c: { fn: p => out.copy(a).lerp(b, Math.pow(0.5 + 0.5 * Math.cos((p.y - yc) * 128), 6) * 0.9) }, fuzz: 0.3 }, { nu: 12, nv: 34, puff: 0.007 });
  // buttons down the chest
  for (const y of [0.36, 0.4]) { const p = onTorso(0, y, 0.031); g.ball(1, { at: p.at, q: p.q, s: [0.0165, 0.0165, 0.009], c: soft(btn, 0.14, 0.14) }, 12); }
  // the flap behind, with its two buttons
  sheet(g, 0.12, 0.265, y => -0.088 - 0.012 * Math.sin((y - 0.12) * 21), y => 0.088 + 0.012 * Math.sin((y - 0.12) * 21), 0.011, 0.03, { c: soft(suit, 0.05, 0.16), fuzz: 0.3 }, { nu: 10, nv: 8, back: true, puff: 0.004 });
  for (const s of [-1, 1]) { const x = s * 0.072, z = torsoFront(x, 0.245) + 0.046; g.ball(1, { at: [x, 0.245, -z], rot: [0, Math.PI - s * 0.4, 0], s: [0.0165, 0.0165, 0.009], c: soft(btn, 0.14, 0.14) }, 12); }
  return {
    torso: g,
    arm: () => { const m = new Geo(); m.merge(longSleeve(paint, 0.14, undefined, 0.009)); m.ring(0.064, 0.0165, { at: [0, -0.142, 0], c: lighten(suit, 0.24) }, 18, 7); return m; },
    leg: () => legging(paint, lighten(suit, 0.24)),
    hideBelly: true,
  };
});

// ───────────────────────── a tail with spikes ─────────────────────────

def('back', 'tail_dino', colors => {
  const c = pick(colors, 0, '#8FDDA0'), spike = pick(colors, 1, '#FFAA5C'), under = pick(colors, 2, '#FFF3C9');
  const g = new Geo();
  const path: V3[] = [[0, 0, 0.03], [0, -0.022, -0.1], [0, -0.022, -0.22], [0, 0.035, -0.33], [0, 0.13, -0.395], [0, 0.215, -0.39]];
  const r = (t: number): number => 0.112 * Math.pow(1 - t, 0.72) + 0.026;
  const top = col(c), lo = mix(under, c, 0.1), out = new THREE.Color(), curve = new THREE.CatmullRomCurve3(path.map(p => new V(...p)), false, 'catmullrom', 0.5);
  g.taper(path, r, { c: { fn: (_p, n) => out.copy(top).lerp(lo, THREE.MathUtils.smoothstep(-n.y + n.z * 0.4, 0.25, 0.75)).lerp(col('#FFFFFF'), 0.08 * Math.max(0, n.y)) }, fuzz: 0.42 }, 26, 18);
  // felt spikes along the ridge, smaller to the tip
  const T = new V(), N = new V(), X = new V(1, 0, 0);
  for (let i = 0; i < 6; i++) {
    const t = 0.13 + i * 0.152, p = curve.getPointAt(t); curve.getTangentAt(t, T);
    N.crossVectors(X, T).normalize(); if (N.y < 0 && t < 0.5) N.negate(); if (t >= 0.5 && N.z > 0) N.negate();
    const k = 1 - i * 0.115; p.addScaledVector(N, r(t) - 0.006);
    felt(g, [p.x, p.y, p.z], new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, N, new V().crossVectors(X, N))), 0.052 * k, 0.086 * k, 0.046 * k, { y: [shade(spike, 0.08), lighten(spike, 0.2)] });
  }
  return { tail: { g, at: [0, 0.17, -0.14] }, hideTail: true };
});

// ───────────────────────── feet ─────────────────────────

def('feet', 'slippers_claw', colors => {
  const c = pick(colors, 0, '#8FDDA0'), claw = pick(colors, 1, '#FFF6E4');
  return {
    leg: () => {
      const g = new Geo();
      g.ball(1, { at: [0, -0.09, 0.04], s: [0.09, 0.06, 0.118], c: soft(c, 0.12, 0.1), fuzz: 0.5 }, 18);
      g.ball(1, { at: [0, -0.123, 0.04], s: [0.088, 0.017, 0.115], c: shade(c, 0.3) }, 16);
      g.ring(0.066, 0.022, { at: [0, -0.052, 0], c: lighten(c, 0.24), fuzz: 0.5 }, 18, 8);
      for (const i of [-1, 0, 1]) {
        // a round toe with a soft claw that curls down
        const x = i * 0.047, z = 0.134 - Math.abs(i) * 0.02, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i * 0.34, 0));
        const t = new Geo();
        t.ball(1, { s: [0.031, 0.033, 0.034], c: soft(c, 0.1, 0.14), fuzz: 0.4 }, 12);
        t.taper([[0, 0.002, 0.018], [0, 0.004, 0.044], [0, -0.012, 0.066]], u => 0.0185 * (1 - u * 0.72), { c: { y: [shade(claw, 0.1), claw] } }, 8, 9);
        g.merge(t, { at: [x, -0.099, z], q });
      }
      return g;
    },
  };
});

def('feet', 'flippers', colors => {
  const c = pick(colors, 0, '#FFE27A'), strap = pick(colors, 1, '#6FD3D8');
  return {
    leg: side => {
      const g = new Geo(), f = new Geo();
      // the paddle: wide, wavy at its edge, with ribs
      const fan = new THREE.Shape(), W = 0.108, L = 0.225;
      fan.moveTo(-0.055, 0); fan.bezierCurveTo(-0.07, 0.07, -W, 0.13, -W, L - 0.03);
      fan.quadraticCurveTo(-W, L, -W * 0.78, L + 0.004); fan.quadraticCurveTo(-W * 0.38, L - 0.028, 0, L + 0.012); fan.quadraticCurveTo(W * 0.38, L - 0.028, W * 0.78, L + 0.004);
      fan.quadraticCurveTo(W, L, W, L - 0.03); fan.bezierCurveTo(W, 0.13, 0.07, 0.07, 0.055, 0);
      const flat = bend(extrudeGeo(fan, 0.026, 0.011, 8).rotateX(Math.PI / 2), v => { const u = Math.max(0, v.z - 0.08); v.y += u * u * 1.1; });
      f.add(flat, { at: [0, -0.112, 0.045], c: { fn: p => mix(c, '#FFFFFF', 0.24 * Math.max(0, p.z / L)) } });
      for (const k of [-0.7, 0, 0.7]) f.tube([[k * 0.05, -0.1, 0.06], [k * 0.075, -0.093, 0.14], [k * 0.1, -0.076, 0.245]], 0.0095, { c: shade(c, 0.16) }, 10, 6);
      // the foot pocket and the strap behind the heel
      f.ball(1, { at: [0, -0.094, 0.05], s: [0.078, 0.046, 0.088], c: soft(c, 0.14, 0.12) }, 16);
      f.ring(0.069, 0.0135, { at: [0, -0.074, 0.002], rot: [0.32, 0, 0], c: strap }, 20, 7);
      f.ball(1, { at: [side * 0.07, -0.078, 0.012], s: [0.012, 0.02, 0.02], c: lighten(strap, 0.4) }, 8);
      g.merge(f, { rot: [0, side * 0.24, 0] });
      return g;
    },
  };
});

// ───────────────────────── the surfboard ─────────────────────────

def('hand', 'surfboard', colors => {
  const board = pick(colors, 0, '#FFF3D6'), wave = pick(colors, 1, '#6FD3D8'), sun = pick(colors, 2, '#FF9E8A');
  const b = new Geo(), H = 0.47, W = 0.128, wAt = (y: number): number => { const t = (y + H) / (2 * H); return W * Math.pow(Math.sin(Math.PI * Math.min(1, 0.035 + t * 0.945)), 0.6); };
  const N = 40, sh = new THREE.Shape();
  for (let i = 0; i <= N; i++) { const y = -H + (2 * H * i) / N; if (i) sh.lineTo(wAt(y), y); else sh.moveTo(wAt(y), y); }
  for (let i = N; i >= 0; i--) { const y = -H + (2 * H * i) / N; sh.lineTo(-wAt(y), y); }
  // the picture: bands of colour between two wavy lines, so every edge is clean
  const low = (x: number): number => -0.2 + 0.03 * Math.sin(x * 30 + 2), crest = (x: number): number => -0.055 + 0.045 * Math.sin(x * 26 + 0.4);
  const band = (z: number, y0: (x: number) => number, y1: (x: number) => number, c: Part['c'], lift = 0): void => {
    const nu = 20, nv = 14, pos: number[] = [], idx: number[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = (i / nu) * 2 - 1; let x = u * W, y = 0;
      for (let k = 0; k < 3; k++) { y = y0(x) + ((y1(x) - y0(x)) * j) / nv; x = u * wAt(y) * 0.95; }
      pos.push(x, y, z * (0.0205 + lift + 0.004 * (1 - u * u)));
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = j * (nu + 1) + i; if (z > 0) idx.push(q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1); else idx.push(q, q + nu + 2, q + 1, q, q + nu + 1, q + nu + 2); }
    const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); s.setIndex(idx); s.computeVertexNormals();
    b.add(s, { c });
  };
  for (const z of [1, -1]) {
    band(z, () => -H * 0.985, low, { y: [shade(wave, 0.3), shade(wave, 0.18)] });
    band(z, low, x => crest(x) - 0.03, { y: [wave, lighten(wave, 0.12)] });
    band(z, x => crest(x) - 0.03, crest, '#FFFFFF');
    band(z, crest, () => H * 0.985, { y: [board, lighten(board, 0.2)] });
    b.ball(1, { at: [z * 0.012, 0.17, z * 0.0225], s: [0.062, 0.062, 0.006], c: { y: [sun, lighten(sun, 0.25)] } }, 26);
  }
  b.add(extrudeGeo(sh, 0.044, 0.019, 4), { c: { y: [shade(wave, 0.12), shade(board, 0.08)] } });
  // two little fins behind
  for (const s of [-1, 1]) b.add(extrudeGeo(softPoly([[0, -0.03], [0, 0.05], [0.055, -0.045]], 0.012), 0.014, 0.005, 4).rotateY(-Math.PI / 2), { at: [s * 0.045, -0.33, -0.022], c: sun });
  const g = new Geo();
  g.merge(b, { at: [-0.2, 0.28, -0.01], rot: [0, -0.32, 0.27] });
  return { hand: g, hold: 'low' };
});
