/** The ice rink (earmuffs, fluffy coat, cocoa, skates) and three loose toys for the paw: the kite, the bunch of flowers and the toy camera. */
import * as THREE from 'three';
import { Geo, sg, type V3 } from '../../kit/geo';
import { lighten, mix, shade } from '../../kit/palette';
import { Q, bow, cloth, cuts, paperFlower, soft } from './cloth';
import { SK, def, extrudeGeo, longSleeve, pick, qYawUp, softPoly } from './fit';

const TAU = Math.PI * 2;

// ───────────────────────── Patinaje de Invierno ─────────────────────────

def('head', 'earmuffs', colors => {
  const band = pick(colors, 0, '#7FC4EA'), fluff = pick(colors, 1, '#FFFDFB');
  const g = new Geo();
  // the band goes over the head, thicker on top
  const arc: V3[] = Array.from({ length: 25 }, (_, i) => { const a = -Math.PI * 0.54 + (i / 24) * Math.PI * 1.08; return [Math.sin(a) * (SK.a + 0.022), Math.cos(a) * (SK.b + 0.026), -0.012]; });
  g.blade(arc, t => 0.034 - 0.02 * Math.abs(t - 0.5), 0.02, { c: { y: [shade(band, 0.06), lighten(band, 0.16)] } }, 44, [0, 0, 1]);
  for (const s of [-1, 1]) {
    // a big puff of wool with a heart (or two sticks of light) in the middle
    const e = new Geo();
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; e.ball(1, { at: [Math.cos(a) * 0.058, Math.sin(a) * 0.058, 0], s: [0.047, 0.047, 0.043], c: soft(fluff, 0.1, 0.1), fuzz: 1.1 }, 12); }
    e.ball(1, { at: [0, 0, 0.012], s: [0.075, 0.075, 0.045], c: soft(fluff, 0.05, 0.15), fuzz: 1.1 }, 16);
    e.star(0.043, 0.016, { at: [0, 0, 0.058], c: { y: [band, lighten(band, 0.3)] } }, 6, 0.42, 0.2);
    g.merge(e, { at: [s * (SK.a + 0.018), -0.036, -0.008], rot: [0, s * Math.PI / 2, 0] });
  }
  return { head: g };
});

def('body', 'coat_fluffy', colors => {
  const c = pick(colors, 0, '#F29CB7'), fluff = pick(colors, 1, '#FFFDFB'), btn = pick(colors, 2, '#C9698C');
  const g = new Geo();
  // an A-line coat to the knees, quilted in soft waves
  const line: [number, number][] = [[0.272, 0.125], [0.266, 0.16], [0.248, 0.205], [0.23, 0.26], [0.2, 0.33], [0.166, 0.39], [0.128, 0.445], [0.105, 0.47]];
  g.lathe([[0.2, 0.12], ...line], { s: [1, 1, 0.94], c: soft(c, 0.18, 0.08), fuzz: 0.45 }, 40);
  // (a plain lining inside, so its shadow on the ground is one clean round)
  g.lathe([[0.02, 0.13], [0.24, 0.132], [0.235, 0.17], [0.2, 0.26], [0.02, 0.3]], { s: [1, 1, 0.94], c: shade(c, 0.24) }, 24);
  const R = (y: number): number => { for (let i = 1; i < line.length; i++) if (y <= line[i][1]) { const [r0, y0] = line[i - 1], [r1, y1] = line[i]; return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); } return 0.105; };
  // rolls of wool: the hem, the front, the collar
  const roll = (n: number, at: (i: number) => V3, r: number): void => { for (let i = 0; i < n; i++) g.ball(1, { at: at(i), s: [r * 1.12, r, r * 1.05], c: soft(fluff, 0.12, 0.12), fuzz: 1.1 }, 9); };
  roll(26, i => { const a = (i / 26) * TAU; return [Math.sin(a) * 0.272, 0.128, Math.cos(a) * 0.272 * 0.94]; }, 0.036);
  roll(9, i => { const y = 0.158 + i * 0.0325; return [0, y, R(y) * 0.94 + 0.004]; }, 0.027);
  roll(16, i => { const a = ((i + 0.5) / 16) * TAU; return [Math.sin(a) * 0.148, 0.44 - 0.024 * Math.max(0, Math.cos(a)), Math.cos(a) * 0.14 + 0.004]; }, 0.043);
  // big buttons beside the front, and a pocket each side with its cuff of wool
  for (const y of [0.225, 0.29, 0.352]) { const x = 0.052, r = R(y), z = Math.sqrt(r * r - x * x) * 0.94; g.ball(1, { at: [x, y, z + 0.006], q: qYawUp(0.24, 0.24), s: [0.0235, 0.0235, 0.011], c: soft(btn, 0.08, 0.2) }, 14); for (const k of [-1, 1]) g.ball(1, { at: [x + k * 0.006, y, z + 0.018], s: [0.0035, 0.0035, 0.002], c: shade(btn, 0.3) }, 5); }
  for (const s of [-1, 1]) { const a = s * 0.82, r = 0.256, y = 0.196; for (let i = -2; i <= 2; i++) g.ball(1, { at: [Math.sin(a + i * 0.075) * r, y, Math.cos(a + i * 0.075) * r * 0.94], s: [0.023, 0.017, 0.018], c: soft(fluff), fuzz: 1 }, 8); }
  // a belt behind with a bow of its own cloth
  g.merge(bow(btn, 1.5, false), { at: [0, 0.275, -R(0.275) * 0.94 - 0.022], rot: [0, Math.PI, 0] });
  return {
    torso: g, arms: 0.4, hideBelly: true, hideTail: true, outline: [[0.31, 0.1], [0.306, 0.14], ...line.slice(2, 6), [0.17, 0.42], [0.17, 0.455]],
    arm: () => { const m = new Geo(); m.merge(longSleeve(soft(c, 0.14, 0.08), 0.128, undefined, 0.014)); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; m.ball(0.0275, { at: [Math.sin(a) * 0.058, -0.137, Math.cos(a) * 0.058], c: soft(fluff), fuzz: 1 }, 9); } return m; },
    leg: () => { const m = new Geo(); m.turned([[0.07, -0.09], [0.076, -0.06], [0.074, -0.01], [0.055, 0.03], [0, 0.04]], { c: soft(mix(btn, c, 0.3)) }, 14, 3); return m; },
  };
});

def('hand', 'cocoa_mug', colors => {
  const cup = pick(colors, 0, '#EC6A5C'), dot = pick(colors, 1, '#FFFDF4');
  const m = new Geo();
  m.turned([[0, -0.06], [0.06, -0.059], [0.07, -0.05], [0.073, -0.01], [0.073, 0.05], [0.078, 0.06], [0.07, 0.063], [0.062, 0.052], [0, 0.05]], { c: { y: [shade(cup, 0.16), lighten(cup, 0.12)] } }, 28, 3);
  // a wide handle at the side that shows
  m.tube([[0.068, 0.036, 0], [0.108, 0.034, 0], [0.122, 0, 0], [0.106, -0.032, 0], [0.068, -0.034, 0]], 0.0125, { c: soft(cup, 0.06, 0.16) }, 20, 9);
  // snowflakes round it
  for (const a of [-0.55, 0.25, 1.05]) m.star(0.023, 0.007, { at: [Math.sin(a) * 0.0745, a === 0.25 ? 0.008 : -0.012, Math.cos(a) * 0.0745], rot: [0, a, 0.2], c: dot }, 6, 0.36, 0.2);
  // the cocoa, two marshmallows and a swirl of cream
  m.ball(1, { at: [0, 0.05, 0], s: [0.064, 0.008, 0.064], c: '#A8694A' }, 18);
  m.capsule(0.02, 0.013, { at: [-0.022, 0.066, 0.022], rot: [0.5, 0.4, 1.3], c: { y: ['#FBE4EA', '#FFFFFF'] } }, 12);
  m.capsule(0.019, 0.012, { at: [0.026, 0.066, 0.012], rot: [0.2, 0, 0.5], c: { y: ['#FBE4EA', '#FFFFFF'] } }, 12);
  m.capsule(0.018, 0.012, { at: [-0.002, 0.067, -0.026], rot: [1.2, 0, 0.2], c: { y: ['#FBE4EA', '#FFFFFF'] } }, 12);
  // three curls of steam that sway
  for (const [x, z, h] of [[-0.022, 0, 0.1], [0.02, 0.008, 0.125]] as const) m.taper([[x, 0.088, z], [x + 0.017, 0.088 + h * 0.33, z], [x - 0.013, 0.088 + h * 0.68, z], [x + 0.008, 0.088 + h, z]], t => 0.0115 * Math.sin(Math.PI * (0.12 + t * 0.8)) + 0.002, { c: { y: ['#FFF6F0', '#FFFFFF'] }, glow: 0.35, sway: [0, 0.7] }, 16, 8);
  const g = new Geo();
  g.merge(m, { at: [-0.012, 0.035, 0.064], rot: [0, 0.35, 0.03] });
  return { hand: g, hold: 'front' };
});

def('feet', 'ice_skates', colors => {
  const c = pick(colors, 0, '#FFFDFB'), blade = pick(colors, 1, '#A9D9F2'), lace = pick(colors, 2, '#F29CB7');
  return {
    leg: side => {
      const g = new Geo();
      g.ball(1, { at: [0, -0.072, 0.034], s: [0.077, 0.04, 0.1], c: soft(c, 0.14, 0.12) }, 18);
      g.turned([[0.075, -0.08], [0.076, -0.055], [0.078, -0.034], [0.072, -0.024]], { c: soft(c, 0.1, 0.12) }, 18, 3);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; g.ball(0.023, { at: [Math.sin(a) * 0.07, -0.05, Math.cos(a) * 0.07], c: soft(lace, 0.04, 0.3), fuzz: 0.9 }, 8); }
      // the sole, and the runner: longer than the boot, with a curl in front like a sleigh's
      g.ball(1, { at: [0, -0.099, 0.036], s: [0.072, 0.0125, 0.098], c: shade(lace, 0.12) }, 16);
      for (const z of [-0.022, 0.09]) g.cyl(0.0135, 0.0165, 0.024, { at: [0, -0.111, z], c: shade(blade, 0.12) }, 8);
      g.blade([[0, -0.123, -0.085], [0, -0.123, 0.0], [0, -0.123, 0.09], [0, -0.121, 0.145], [0, -0.103, 0.176], [0, -0.079, 0.172], [0, -0.074, 0.15]], t => (t > 0.66 ? 0.0105 : 0.0125), 0.0125, { c: { y: [shade(blade, 0.16), lighten(blade, 0.4)] }, glow: 0.15 }, 30, [1, 0, 0]);
      // laces and a small bow
      for (let i = 0; i < 2; i++) for (const k of [-1, 1]) g.blade([[k * -0.026, -0.058 + i * 0.009, 0.111 - i * 0.014], [0, -0.049 + i * 0.009, 0.112 - i * 0.012], [k * 0.026, -0.044 + i * 0.009, 0.104 - i * 0.014]], () => 0.0065, 0.005, { c: lace }, 4, [0, 1, 0.8]);
      g.merge(bow(lace, 0.6, false), { at: [0, -0.034, 0.094], rot: [-0.6, side * 0.1, 0] });
      return g;
    },
    raise: 0.03,
  };
});

// ───────────────────────── loose toys ─────────────────────────

/** The paper kite with its face and its tail, flat, looking at +z (also flown high in the lesson pictures). */
export function paperKite(colors: string[]): Geo {
  const a = pick(colors, 0, '#EC6A5C'), b = pick(colors, 1, '#FFE27A'), c = pick(colors, 2, '#6FD3D8');
  const k = new Geo(), W = 0.145, T = 0.15, B = 0.23;
  // four panels of paper, two and two, over a cross of sticks: cushioned a little by the wind
  const corner: [number, number][] = [[0, T], [W, 0], [0, -B], [-W, 0]];
  for (let i = 0; i < 4; i++) {
    const p = corner[i], q = corner[(i + 1) % 4], col = i % 2 ? b : a;
    for (const z of [1, -1]) cloth(k, cuts(6), cuts(6), (u, v) => {
      // u runs along the edge, v from the middle to the edge
      const e: [number, number] = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u], w = z > 0 ? 1 - v : v;
      return [e[0] * w, e[1] * w, 0.03 * (1 - w * w) - 0.03 * Math.abs(e[0] * w / W) + 0.02 * Math.sin(Math.PI * u) * w * (1 - w) * 4 + z * 0.003];
    }, () => (z > 0 ? lighten(col, 0.06) : shade(col, 0.06)));
  }
  k.tube([...corner, corner[0]].flatMap(([x, y], i, l): V3[] => { const n = l[i + 1]; return n ? [[x, y, -0.03 * Math.abs(x / W)], [(x + n[0]) / 2, (y + n[1]) / 2, -0.03 * Math.abs((x + n[0]) / 2 / W)]] : []; }), 0.0068, { c }, 60, 6, true);
  k.tube([[0, T, 0.004], [0, 0, 0.034], [0, -B, 0.004]], 0.0062, { c: lighten('#C08A5E', 0.1) }, 10, 6);
  k.tube([[-W, 0, -0.026], [0, 0, 0.034], [W, 0, -0.026]], 0.0062, { c: lighten('#C08A5E', 0.1) }, 12, 6);
  // a smiling face
  for (const s of [-1, 1]) { k.ball(1, { at: [s * 0.043, 0.026, 0.031], s: [0.0115, 0.0145, 0.006], c: '#4A3B5C' }, 9); k.ball(1, { at: [s * 0.066, -0.006, 0.026], s: [0.0155, 0.009, 0.005], c: mix(a, '#FFFFFF', 0.35) }, 8); }
  k.tube([[-0.021, 0.0, 0.037], [0, -0.013, 0.04], [0.021, 0.0, 0.037]], 0.0042, { c: '#4A3B5C' }, 8, 5);
  // the tail: a long wave with three bows
  const tail: V3[] = [[0, -B, 0], [0.034, -B - 0.075, 0.012], [-0.028, -B - 0.15, -0.012], [0.026, -B - 0.225, 0.012], [-0.012, -B - 0.29, 0]];
  k.tube(tail, 0.0046, { c, sway: 0.5 }, 26, 5);
  tail.slice(1).forEach((p, i) => { const t = new Geo(); for (const s of [-1, 1]) t.add(extrudeGeo(softPoly([[0, 0], [s * 0.044, 0.023], [s * 0.044, -0.023]].slice() as [number, number][], 0.006), 0.012, 0.004, 3), { c: i % 2 ? a : b, sway: 0.5 }); t.ball(0.0095, { c, sway: 0.5 }, 8); k.merge(t, { at: p, rot: [0, 0, 0.5 - i * 0.35] }); });
  return k;
}

def('hand', 'kite', colors => {
  const g = new Geo();
  // it floats up and behind the shoulder; the string runs down to the paw, wound on a stick
  const at: V3 = [-0.3, 0.72, -0.13];
  g.merge(paperKite(colors), { at, rot: [-0.16, 0.22, 0.3], s: 0.98 });
  g.tube([[0, 0.0, 0.008], [-0.04, 0.2, -0.02], [-0.14, 0.45, -0.06], [at[0] + 0.006, at[1] - 0.01, at[2]]], 0.0034, { c: '#FFFDF4', sway: [0, 0.1] }, 24, 5);
  g.cyl(0.0115, 0.0115, 0.095, { at: [0, 0, 0.008], rot: [0, 0, Math.PI / 2], c: '#D9A06B' }, 10);
  g.ball(1, { at: [0, 0, 0.008], s: [0.026, 0.02, 0.02], c: '#FFFDF4' }, 12);
  return { hand: g, hold: 'up' };
});

def('hand', 'flower_bunch', colors => {
  const a = pick(colors, 0, '#FF9CC0'), b = pick(colors, 1, '#FFE27A'), paper = pick(colors, 2, '#C9EBD6');
  const f = new Geo();
  // a cone of paper with a wavy edge, tied with a bow
  const us = cuts(sg(36, 24));
  for (const [k, c] of [[0, paper], [1, lighten(paper, 0.3)]] as const) cloth(f, us, cuts(6), (u, v) => { const p = u * TAU + k * 0.4, w = Math.sin(p * 6) * 0.012 * v * v, r = (0.016 + 0.1 * Math.pow(v, 1.15)) * (1 - k * 0.1) + w; return [Math.sin(p) * r, -0.07 + (0.165 + k * 0.022) * v + w, Math.cos(p) * r]; }, (_u, v) => mix(shade(c, 0.12), lighten(c, 0.24), v), { lining: shade(c, 0.12) });
  f.turned([[0.0, -0.115], [0.022, -0.112], [0.017, -0.085], [0.016, -0.06]], { c: '#7CC48A' }, 10, 3);
  f.merge(bow(a, 1.05, true, shade(a, 0.2)), { at: [0, -0.034, 0.036], rot: [-0.2, 0, 0] });
  // seven flowers in a dome, with leaves between them
  const kinds = [a, b, lighten(a, 0.45), b, a, lighten(b, 0.4), a];
  [[0, 0], [0.95, 0], [0.95, 1.05], [0.95, 2.1], [0.95, 3.14], [0.95, 4.2], [0.95, 5.24]].forEach(([tilt, yaw], i) => {
    const d = new THREE.Vector3(Math.sin(tilt) * Math.sin(yaw), Math.cos(tilt), Math.sin(tilt) * Math.cos(yaw)), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
    f.merge(paperFlower(kinds[i], i % 2 ? a : '#FFD36A', 2, 6), { at: [d.x * 0.077, 0.082 + d.y * 0.062, d.z * 0.077], q, s: i ? 0.046 : 0.054 });
    if (i) { const p = yaw + 0.52; f.ball(1, { at: [Math.sin(p) * 0.103, 0.093, Math.cos(p) * 0.103], q: Q(-0.5, p, 0), s: [0.019, 0.034, 0.008], c: { y: ['#5FB87F', '#9BE0A8'] } }, 8); }
  });
  const g = new Geo();
  g.merge(f, { at: [0.004, 0.05, 0.05], rot: [0.32, 0, 0.12], s: 1.06 });
  return { hand: g, hold: 'front' };
});

/** The toy camera, its lens at +z. */
export function toyCamera(colors: string[]): Geo {
  const c = pick(colors, 0, '#7FC4EA'), top = pick(colors, 1, '#FFF6E4'), btn = pick(colors, 2, '#FF9E8A');
  const k = new Geo();
  k.box(0.18, 0.112, 0.07, { c: { y: [shade(c, 0.14), lighten(c, 0.12)] } }, 0.026);
  k.box(0.182, 0.036, 0.073, { at: [0, 0.052, 0], c: soft(top, 0.06, 0.2) }, 0.015);
  // the lens: rings, a deep glass and its glint
  k.add(new THREE.CylinderGeometry(0.05, 0.054, 0.036, sg(28, 18)), { at: [0, -0.004, 0.045], rot: [Math.PI / 2, 0, 0], c: top });
  k.hoop(0.045, 0.0085, { at: [0, -0.004, 0.064], c: btn }, 28, 8);
  k.ball(1, { at: [0, -0.004, 0.058], s: [0.038, 0.038, 0.018], c: { y: ['#5C5590', '#8F9BE0'] } }, 18);
  k.ball(1, { at: [-0.013, 0.011, 0.074], s: [0.0105, 0.008, 0.004], c: '#FFFFFF', glow: 0.7 }, 8);
  // flash, finder and the button
  k.box(0.042, 0.027, 0.018, { at: [0.056, 0.052, 0.036], c: '#FFFFFF', glow: 0.35 }, 0.007);
  k.ball(1, { at: [-0.058, 0.052, 0.037], s: [0.011, 0.011, 0.006], c: '#6A5A84' }, 9);
  k.cyl(0.0165, 0.0185, 0.019, { at: [-0.055, 0.077, 0], c: btn }, 14);
  k.box(0.058, 0.026, 0.044, { at: [0.012, 0.079, 0], c: soft(c, 0.02, 0.2) }, 0.01);
  k.heart(0.0145, 0.006, { at: [0.066, -0.026, 0.037], c: btn });
  // the strap hangs in a loop
  k.tube([[-0.092, 0.036, 0], [-0.122, -0.03, 0.01], [-0.088, -0.115, 0.014], [0, -0.148, 0.012], [0.088, -0.115, 0.014], [0.122, -0.03, 0.01], [0.092, 0.036, 0]], 0.0072, { c: btn, sway: 0.12 }, 40, 7);
  return k;
}

def('hand', 'camera_toy', colors => {
  const g = new Geo();
  g.merge(toyCamera(colors), { at: [0.02, 0.052, 0.062], rot: [-0.1, 0.1, 0.06] });
  return { hand: g, hold: 'front' };
});
