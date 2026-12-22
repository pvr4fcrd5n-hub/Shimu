/** Body slot: clothes (root space torso, arm space sleeves, leg space pant legs). */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { col, lighten, mix, shade } from '../../kit/palette';
import { TORSO_Z } from '../rig';
import { crispLathe, def, ellipse, latheFn, lerpY, stripeBounds, longSleeve, onTorso, pick, sheet, sleeve, stripesY, torsoBand, torsoFront, torsoR, torsoShell } from './fit';

/** A round button lying on the torso at (x, y), lifted by `lift`. */
function button(g: Geo, x: number, y: number, lift: number, r: number, c: string | THREE.Color, glow = 0): void {
  const yaw = Math.atan2(x, torsoFront(x, y) || 0.001);
  const p = onTorso(yaw, y, lift);
  g.ball(1, { at: p.at, q: p.q, s: [r, r, r * 0.45], c, glow }, 10);
}

/** A pant leg (leg space) down to `len` below the hip, with an optional cuff. */
function pantLeg(c: THREE.Color | string | { y: [THREE.Color | string, THREE.Color | string] }, len: number, cuff?: THREE.Color | string, puff = 0): Geo {
  const g = new Geo();
  g.turned([[0.072 + puff, -len], [0.074 + puff, -len * 0.6], [0.071 + puff * 0.6, -len * 0.2], [0.066, 0.02], [0.05, 0.05], [0, 0.056]], { c }, 12, 3);
  if (cuff) g.ring(0.074 + puff, 0.012, { at: [0, -len, 0], c: cuff }, 14, 6);
  return g;
}

/** A tiny bow (two loops and a knot), facing +z. */
function bow(c: string | THREE.Color, size = 1): Geo {
  const b = new Geo();
  for (const s of [-1, 1]) {
    b.ball(1, { at: [s * 0.03 * size, 0.004, 0], rot: [0, 0, s * 0.35], s: [0.03 * size, 0.02 * size, 0.014 * size], c }, 10);
    b.ball(1, { at: [s * 0.016 * size, -0.03 * size, 0], rot: [0, 0, s * 0.3], s: [0.01 * size, 0.024 * size, 0.008 * size], c }, 8);
  }
  b.ball(0.013 * size, { c: shade(c, 0.12) }, 8);
  return b;
}

// ── striped sweater ──
def('body', 'sweater', colors => {
  const base = pick(colors, 0, '#7FD494'), stripe = pick(colors, 1, '#FFF6E4');
  const g = new Geo();
  const body: [number, number][] = [];
  for (let i = 0; i <= 12; i++) { const y = 0.13 + (0.468 - 0.13) * (i / 12); body.push([torsoR(y) + 0.016, y]); }
  crispLathe(g, body, stripeBounds(0.13, 0.468, 0.064, 0.38, 0.012), { s: [1, 1, TORSO_Z], c: stripesY(base, stripe, 0.064, 0.38, 0.012, shade(base, 0.25), 0.13, 0.468) }, 28, 14);
  torsoBand(g, 0.134, 0.017, 0.015, { c: shade(base, 0.08) });
  // rolled collar
  const rx = torsoR(0.458) + 0.02;
  g.tube(ellipse(0.458, rx, rx * TORSO_Z, 20), 0.02, { c: shade(base, 0.05) }, 28, 7, true);
  const len = 0.152;
  const slv: [number, number][] = [[0.067, -len], [0.068, -len * 0.6], [0.064, -len * 0.3], [0.055, 0.006], [0.036, 0.034], [0, 0.04]];
  const sl = stripesY(base, stripe, 0.05, 0.38, 0.0, shade(base, 0.2), -len, 0.04);
  return {
    torso: g,
    arm: () => {
      const a = new Geo();
      crispLathe(a, slv, stripeBounds(-len, 0.03, 0.05, 0.38), { c: sl }, 12, 8);
      a.ring(0.066, 0.012, { at: [0, -len, 0], c: shade(base, 0.08) }, 14, 6);
      return a;
    },
    hideBelly: true,
  };
});

// ── dress ──
def('body', 'dress', colors => {
  const dress = pick(colors, 0, '#FF9CC0'), trim = pick(colors, 1, '#FFF6E4'), ribbon = pick(colors, 2, '#C9B4F4');
  const g = new Geo();
  torsoShell(g, 0.255, 0.47, 0.013, { c: { y: [shade(dress, 0.08), lighten(dress, 0.06)] } });
  // flared skirt with soft folds
  const w = torsoR(0.265) + 0.016;
  const prof: [number, number][] = [[0.27, 0.1], [0.255, 0.14], [0.228, 0.19], [w + 0.01, 0.24], [w, 0.27]];
  const folds = 9;
  latheFn(g, prof, { c: { y: [shade(dress, 0.18), dress] } }, 36, (v, phi, t) => {
    const k = (1 - t) * 0.014 * Math.sin(phi * folds);
    v.x += Math.sin(phi) * k; v.z += Math.cos(phi) * k;
    v.z *= lerpY(v.y, 0.1, 0.96, 0.27, TORSO_Z);
  });
  // hem trim following the folds
  const hem: V3[] = [];
  for (let i = 0; i < 54; i++) {
    const phi = (i / 54) * Math.PI * 2, r = 0.27 + 0.014 * Math.sin(phi * folds) + 0.002;
    hem.push([Math.sin(phi) * r, 0.102, Math.cos(phi) * r * 0.96]);
  }
  g.tube(hem, 0.012, { c: trim }, 72, 6, true);
  // ribbon at the waist with a bow at the front side
  torsoBand(g, 0.268, 0.018, 0.013, { c: ribbon });
  const b = onTorso(0.55, 0.268, 0.03);
  g.merge(bow(ribbon, 1.1), { at: b.at, q: b.q });
  // round collar
  for (const s of [-1, 1]) {
    const p = onTorso(s * 0.42, 0.44, 0.018);
    g.ball(1, { at: p.at, q: p.q, rot: [0, 0, s * 0.4], s: [0.048, 0.03, 0.012], c: trim }, 12);
  }
  return {
    torso: g,
    arm: () => {
      const a = sleeve({ y: [shade(dress, 0.1), lighten(dress, 0.05)] }, 0.06, trim);
      a.ball(1, { at: [0, -0.015, 0], s: [0.068, 0.05, 0.068], c: { y: [shade(dress, 0.1), lighten(dress, 0.05)] } }, 12);
      return a;
    },
    outline: [...prof, [torsoR(0.33) + 0.013, 0.33], [torsoR(0.44) + 0.013, 0.44]],
    hideBelly: true,
  };
});

// ── overalls ──
def('body', 'overalls', colors => {
  const denim = pick(colors, 0, '#7DB6F2'), shirt = pick(colors, 1, '#FFF6E4'), btn = pick(colors, 2, '#FFD45E');
  const g = new Geo();
  torsoShell(g, 0.29, 0.468, 0.013, { c: stripesY(shirt, shade(shirt, 0.12), 0.04, 0.3, 0, undefined) });
  torsoBand(g, 0.464, 0.012, 0.011, { c: shade(shirt, 0.15) });
  const dn = { y: [shade(denim, 0.16), denim] as [THREE.Color, string] };
  torsoShell(g, 0.074, 0.305, 0.022, { c: dn });
  torsoBand(g, 0.302, 0.023, 0.01, { c: shade(denim, 0.12) });
  // bib
  const bw = (y: number): number => lerpY(y, 0.3, 0.085, 0.41, 0.072);
  sheet(g, 0.29, 0.41, y => -bw(y), bw, 0.012, 0.02, { c: dn }, { nu: 8, nv: 8, puff: 0.003 });
  // bib pocket
  sheet(g, 0.32, 0.37, () => -0.035, () => 0.035, 0.008, 0.034, { c: shade(denim, 0.1) }, { nu: 4, nv: 4 });
  // straps over the shoulders and down the back
  for (const s of [-1, 1]) {
    const fz = (x: number, y: number): number => torsoFront(x, y) + 0.032;
    g.tube([[s * 0.062, 0.405, fz(0.062, 0.405)], [s * 0.075, 0.44, fz(0.075, 0.44) - 0.005], [s * 0.088, 0.462, 0.02], [s * 0.088, 0.458, -0.04], [s * 0.08, 0.42, -fz(0.08, 0.42)], [s * 0.07, 0.32, -fz(0.07, 0.32)]], 0.013, { s: [1, 1, 1], c: shade(denim, 0.05) }, 20, 6);
    button(g, s * 0.062, 0.398, 0.045, 0.015, btn);
  }
  return {
    torso: g,
    arm: () => sleeve(shirt, 0.07, shade(shirt, 0.15)),
    leg: () => pantLeg(dn, 0.07, lighten(denim, 0.2)),
    hideBelly: true,
  };
});

// ── apron ──
def('body', 'apron', colors => {
  const apron = pick(colors, 0, '#FFF6E4'), pocket = pick(colors, 1, '#FF9E8A');
  const g = new Geo();
  const hang = (x: number, y: number): number => torsoFront(x, Math.max(y, 0.21));
  const w = (y: number): number => (y > 0.33 ? 0.075 : y > 0.29 ? lerpY(y, 0.29, 0.15, 0.33, 0.075) : lerpY(y, 0.13, 0.172, 0.29, 0.15));
  const paint = { y: [shade(apron, 0.14), apron] as [THREE.Color, string] };
  sheet(g, 0.13, 0.405, y => -w(y), w, 0.012, 0.018, { c: paint }, { nu: 12, nv: 14, surf: hang, puff: 0.004 });
  // frill along the bottom edge
  const fr: V3[] = [];
  for (let i = 0; i <= 18; i++) {
    const x = -0.17 + (i / 18) * 0.34;
    fr.push([x, 0.132 + 0.006 * Math.sin(i * 1.6), hang(x, 0.13) + 0.026]);
  }
  g.tube(fr, 0.012, { c: pocket }, 30, 6);
  // pocket with a heart
  sheet(g, 0.17, 0.235, () => -0.06, () => 0.06, 0.008, 0.032, { c: { y: [shade(pocket, 0.12), pocket] } }, { nu: 6, nv: 4, surf: hang });
  g.heart(0.032, 0.008, { at: [0, 0.205, hang(0, 0.205) + 0.046], c: lighten(pocket, 0.5) });
  // neck strap and waist ties with a bow at the back
  g.tube([[-0.068, 0.402, torsoFront(0.068, 0.402) + 0.028], [-0.085, 0.45, 0.04], [0, 0.468, -0.07], [0.085, 0.45, 0.04], [0.068, 0.402, torsoFront(0.068, 0.402) + 0.028]], 0.01, { c: pocket }, 24, 6);
  const tie: V3[] = [];
  for (let i = 0; i <= 16; i++) {
    const a = Math.PI * 0.42 + (i / 16) * Math.PI * 1.16;
    const r = torsoR(0.29) + 0.02;
    tie.push([Math.sin(a) * r, 0.29, Math.cos(a) * r * TORSO_Z]);
  }
  g.tube(tie, 0.011, { c: pocket }, 24, 6);
  g.merge(bow(pocket, 1.2), { at: [0, 0.29, -(torsoR(0.29) + 0.02) * TORSO_Z - 0.01], rot: [0, Math.PI, 0] });
  return { torso: g, hideBelly: true };
});

// ── raincoat ──
def('body', 'raincoat', colors => {
  const coat = pick(colors, 0, '#FFE27A'), btn = pick(colors, 1, '#7DB6F2');
  const g = new Geo();
  const prof: [number, number][] = [];
  const rAt = (y: number): number => (y < 0.22 ? 0.192 + 0.018 + 0.07 * Math.pow((0.22 - y) / 0.145, 1.2) : torsoR(y) + 0.018);
  for (let i = 0; i <= 14; i++) { const y = 0.075 + (0.468 - 0.075) * (i / 14); prof.push([rAt(y), y]); }
  const paint = { y: [shade(coat, 0.18), lighten(coat, 0.06)] as [THREE.Color, THREE.Color] };
  g.lathe(prof, { s: [1, 1, TORSO_Z], c: paint }, 30);
  g.tube(ellipse(0.076, rAt(0.076), rAt(0.076) * TORSO_Z, 24), 0.014, { c: shade(coat, 0.12) }, 32, 7, true);
  // front placket and buttons
  const zf = (x: number, y: number): number => TORSO_Z * Math.sqrt(Math.max(0, rAt(y) ** 2 - x * x));
  g.tube([[0.012, 0.08, zf(0.012, 0.08) + 0.004], [0.012, 0.2, zf(0.012, 0.2) + 0.004], [0.012, 0.33, zf(0.012, 0.33) + 0.004], [0.012, 0.44, zf(0.012, 0.44) + 0.004]], 0.006, { c: shade(coat, 0.2) }, 20, 5);
  for (const y of [0.15, 0.24, 0.33, 0.41]) {
    const z = zf(0, y);
    g.ball(1, { at: [-0.014, y, z + 0.008], rot: [-0.2, 0, 0], s: [0.019, 0.019, 0.009], c: { y: [shade(btn, 0.15), lighten(btn, 0.1)] } }, 10);
  }
  // pocket flaps
  for (const s of [-1, 1]) {
    const x = s * 0.12, y = 0.17;
    g.box(0.07, 0.024, 0.016, { at: [x, y, zf(x, y) + 0.004], rot: [-0.25, s * 0.6, 0], c: shade(coat, 0.08) }, 0.008);
  }
  // collar and a hood bunched at the back
  for (const s of [-1, 1]) {
    const p = onTorso(s * 0.5, 0.445, 0.026);
    g.ball(1, { at: p.at, q: p.q, rot: [0, 0, s * 0.5], s: [0.052, 0.034, 0.014], c: { y: [shade(coat, 0.12), coat] } }, 12);
  }
  g.ball(1, { at: [0, 0.45, -0.1], s: [0.13, 0.06, 0.06], c: { y: [shade(coat, 0.2), coat] } }, 14);
  return {
    torso: g,
    arm: () => longSleeve(paint, 0.15, shade(coat, 0.12), 0.004),
    outline: prof,
    hideBelly: true,
    hideTail: true,
  };
});

// ── poncho (jorongo) ──
def('body', 'poncho', colors => {
  const base = pick(colors, 0, '#FF9E8A'), stripe = pick(colors, 1, '#6FD3D8'), fringe = pick(colors, 2, '#FFE27A');
  const g = new Geo();
  const prof: [number, number][] = [[0.29, 0.2], [0.287, 0.235], [0.278, 0.27], [0.255, 0.34], [0.205, 0.405], [0.15, 0.443], [0.112, 0.468], [0.1, 0.478]];
  const dip = (phi: number): number => 0.045 * Math.pow(Math.cos(phi), 2);
  const A = col(base), B = col(stripe), C = col(fringe), W = col('#FFF6E4'), out = new THREE.Color();
  const paint = {
    fn: (p: THREE.Vector3) => {
      const h1 = p.y + dip(Math.atan2(p.x, p.z)), h = p.y;
      if (h1 < 0.222) out.copy(B);
      else if (h1 < 0.232) out.copy(W);
      else if (h > 0.262 && h < 0.282) out.copy(C);
      else if (h > 0.31 && h < 0.326) out.copy(B);
      else if (h > 0.326 && h < 0.334) out.copy(W);
      else if (h > 0.375 && h < 0.39) out.copy(C);
      else out.copy(A);
      return out.lerp(col(shade(base, 0.4)), Math.max(0, 0.3 - h1) * 1.2);
    },
  };
  const f = (y: number): number => Math.min(1, Math.max(0, (0.262 - y) / 0.026));
  crispLathe(g, prof, [0.222, 0.232, 0.262, 0.282, 0.31, 0.326, 0.334, 0.375, 0.39], { c: paint }, 36, 18, v => { v.y -= dip(Math.atan2(v.x, v.z)) * f(v.y); v.z *= 0.95; });
  // neck opening trim
  g.tube(ellipse(0.474, 0.105, 0.105 * 0.95, 20), 0.014, { c: stripe }, 28, 6, true);
  // fringe
  const n = 40;
  for (let i = 0; i < n; i++) {
    const phi = (i / n) * Math.PI * 2;
    const r = 0.29, y = 0.2 - dip(phi);
    g.cyl(0.009, 0.006, 0.042, { at: [Math.sin(phi) * r, y - 0.018, Math.cos(phi) * r * 0.95], c: { y: [shade(fringe, 0.15), fringe] }, sway: [0.35, 0] }, 5);
  }
  return { torso: g, outline: prof, hideBelly: true };
});

// ── tutu ──
def('body', 'tutu', colors => {
  const skirt = pick(colors, 0, '#FF9CC0'), body = pick(colors, 1, '#C9B4F4');
  const g = new Geo();
  torsoShell(g, 0.24, 0.468, 0.013, { c: { y: [shade(body, 0.1), lighten(body, 0.08)] } });
  torsoBand(g, 0.464, 0.012, 0.011, { c: lighten(body, 0.4) });
  // a little heart on the bodice
  g.heart(0.04, 0.012, { at: [0, 0.37, torsoFront(0, 0.37) + 0.02], rot: [-0.4, 0, 0], c: lighten(skirt, 0.2) });
  // three ruffled layers of tulle
  for (let k = 0; k < 3; k++) {
    const y0 = 0.262 - k * 0.018, r0 = torsoR(y0) + 0.014;
    const r1 = 0.34 - k * 0.025, y1 = y0 - 0.05 - k * 0.01;
    const prof: [number, number][] = [[r0, y0 - 0.012], [r1 * 0.75, y1 - 0.004], [r1, y1 - 0.012], [r1 + 0.012, y1], [r1, y1 + 0.01], [r1 * 0.75, y1 + 0.02], [r0, y0 + 0.012]];
    const c = mix(skirt, '#FFFFFF', 0.08 + k * 0.12);
    latheFn(g, prof, { c: { y: [shade(c, 0.12), c] } }, 48, (v, phi, t) => {
      const rr = Math.hypot(v.x, v.z);
      const w = Math.max(0, (rr - r0) / (r1 - r0));
      v.y += Math.sin(phi * 12 + k * 1.7) * 0.014 * w;
      v.z *= TORSO_Z + (1 - TORSO_Z) * w * 0.8;
      void t;
    });
  }
  torsoBand(g, 0.262, 0.016, 0.013, { c: body });
  return { torso: g, arm: () => sleeve({ y: [shade(body, 0.1), body] }, 0.05, lighten(body, 0.4)), outline: [[0.3, 0.08], [0.36, 0.17], [0.36, 0.2], [torsoR(0.27) + 0.016, 0.275], [torsoR(0.44) + 0.013, 0.44]], hideBelly: true };
});

// ── spacesuit ──
def('body', 'spacesuit', colors => {
  const suit = pick(colors, 0, '#FDFBFF'), det = pick(colors, 1, '#7DB6F2'), light = pick(colors, 2, '#FF9E8A');
  const g = new Geo();
  const paint = { y: [shade(suit, 0.18), suit] as [THREE.Color, string] };
  // puffy suit: a shell with soft bulges between quilting seams
  const prof: [number, number][] = [];
  for (let i = 0; i <= 20; i++) {
    const y = 0.074 + (0.468 - 0.074) * (i / 20);
    const bump = 0.008 * Math.abs(Math.sin(((y - 0.074) / 0.1) * Math.PI));
    prof.push([torsoR(y) + 0.02 + bump, y]);
  }
  g.lathe(prof, { s: [1, 1, TORSO_Z], c: paint }, 30);
  for (const y of [0.174, 0.274]) torsoBand(g, y, 0.022, 0.007, { c: shade(suit, 0.18) });
  torsoBand(g, 0.21, 0.03, 0.014, { c: det });
  g.box(0.05, 0.034, 0.02, { at: [0, 0.21, torsoFront(0, 0.21) + 0.046], c: lighten(det, 0.3) }, 0.008);
  // collar ring
  torsoBand(g, 0.458, 0.026, 0.024, { c: { y: [shade(det, 0.15), det] } });
  // chest panel with a glowing light and buttons
  sheet(g, 0.29, 0.385, () => -0.07, () => 0.07, 0.018, 0.034, { c: { y: [shade(det, 0.15), det] } }, { nu: 6, nv: 5, puff: 0.004 });
  button(g, -0.032, 0.34, 0.06, 0.02, light, 0.9);
  button(g, 0.022, 0.355, 0.056, 0.011, '#FFE27A', 0.7);
  button(g, 0.042, 0.355, 0.056, 0.011, '#B6ECC4', 0.7);
  button(g, 0.032, 0.318, 0.056, 0.014, lighten(det, 0.5));
  return {
    torso: g,
    arm: (side) => {
      const a = longSleeve(paint, 0.152, det, 0.01);
      a.ring(0.074, 0.006, { at: [0, -0.06, 0], c: shade(suit, 0.18) }, 14, 5);
      if (side === 1) a.star(0.022, 0.008, { at: [0.072, -0.03, 0], rot: [0, Math.PI / 2, 0], c: light });
      return a;
    },
    leg: () => {
      const l = pantLeg(paint, 0.072, det, 0.008);
      l.ring(0.08, 0.006, { at: [0, -0.025, 0], c: shade(suit, 0.18) }, 14, 5);
      return l;
    },
    hideBelly: true,
    hideTail: true,
  };
});

// ── explorer vest ──
def('body', 'vest', colors => {
  const vest = pick(colors, 0, '#DDBF86'), pockets = pick(colors, 1, '#9A6B4F');
  const g = new Geo();
  const open = 0.5;
  const prof: [number, number][] = [];
  for (let i = 0; i <= 10; i++) { const y = 0.19 + (0.455 - 0.19) * (i / 10); prof.push([torsoR(y) + 0.022, y]); }
  const paint = { y: [shade(vest, 0.15), vest] as [THREE.Color, string] };
  latheFn(g, prof, { c: paint }, 28, v => { v.z *= TORSO_Z; }, open, Math.PI * 2 - open * 2);
  // lining (inside faces)
  const lin = prof.map(([r, y]) => [r - 0.004, y] as [number, number]).reverse();
  latheFn(g, lin, { c: shade(vest, 0.3) }, 28, v => { v.z *= TORSO_Z; }, open, Math.PI * 2 - open * 2);
  // thick edges along the opening and the hem
  for (const s of [-1, 1]) {
    const edge: V3[] = prof.map(([r, y]) => [s * Math.sin(open) * (r - 0.002), y, Math.cos(open) * (r - 0.002) * TORSO_Z]);
    g.tube(edge, 0.008, { c: shade(vest, 0.2) }, 16, 6);
  }
  const hem: V3[] = [];
  for (let i = 0; i <= 24; i++) {
    const a = open + (i / 24) * (Math.PI * 2 - open * 2), r = torsoR(0.19) + 0.02;
    hem.push([Math.sin(a) * r, 0.19, Math.cos(a) * r * TORSO_Z]);
  }
  g.tube(hem, 0.009, { c: shade(vest, 0.2) }, 36, 6);
  // pockets with flaps and buttons
  const pk = { y: [shade(pockets, 0.1), pockets] as [THREE.Color, string] };
  for (const s of [-1, 1]) {
    const x0 = s * 0.11;
    sheet(g, 0.215, 0.27, () => x0 - 0.035, () => x0 + 0.035, 0.012, 0.034, { c: pk }, { nu: 4, nv: 4, puff: 0.004 });
    sheet(g, 0.262, 0.282, () => x0 - 0.038, () => x0 + 0.038, 0.008, 0.046, { c: shade(pockets, 0.1) }, { nu: 4, nv: 2 });
    button(g, x0, 0.268, 0.058, 0.008, lighten(vest, 0.4));
  }
  // chest pocket on one side, a compass badge on the other
  sheet(g, 0.335, 0.375, () => 0.065, () => 0.115, 0.01, 0.032, { c: pk }, { nu: 3, nv: 3 });
  const bp = onTorso(-0.6, 0.36, 0.034);
  g.cyl(0.024, 0.024, 0.01, { at: bp.at, q: bp.q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0))), c: '#FFD45E' }, 14);
  const bp2 = onTorso(-0.6, 0.36, 0.041);
  g.ball(1, { at: bp2.at, q: bp2.q, s: [0.017, 0.017, 0.004], c: '#FFF6E4' }, 10);
  const bp3 = onTorso(-0.6, 0.364, 0.045);
  g.ball(1, { at: bp3.at, q: bp3.q, s: [0.004, 0.013, 0.003], c: '#F0606A' }, 6);
  return { torso: g };
});
