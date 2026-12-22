/** The garage band (beret, jacket, guitar, platform sneakers) and the ranch (hat, fringed vest, boots). */
import * as THREE from 'three';
import { Geo, sg, type Part, type V3 } from '../../kit/geo';
import { col, lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { TORSO_Z } from '../rig';
import { Q, cloth, cuts, soft } from './cloth';
import { SKZ, bend, def, extrudeGeo, longSleeve, onTorso, pick, sheet, skullR, softPoly, torsoBand, torsoFront, torsoR } from './fit';

const TAU = Math.PI * 2;

/** An open jacket or vest: a shell round the back and the sides that leaves the middle of the front free. `half` = half the gap (rad) at a height. */
function openJacket(g: Geo, y0: number, y1: number, gap: number, half: (y: number) => number, c: (u: number, v: number) => THREE.Color, lining: ColorLike, fuzz?: number, wave = 0): (u: number, v: number, lift?: number) => V3 {
  const at = (u: number, v: number, lift = 0): V3 => {
    const y = y0 + (y1 - y0) * v, h = half(y), p = h + u * (TAU - 2 * h), out = 0.012 * Math.pow(1 - v, 3) + wave * Math.sin(p * 9) * (1 - v), r = torsoR(Math.max(0.1, y)) + gap + out + lift;
    return [Math.sin(p) * r, y, Math.cos(p) * r * TORSO_Z];
  };
  cloth(g, cuts(56), cuts(14), at, c, { lining, fuzz, thick: 0.012 });
  // a soft edge down each front, so the cloth has a thickness
  for (const u of [0, 1]) g.tube(Array.from({ length: 13 }, (_, i) => at(u, i / 12, -0.005)), 0.0095, { c: c(u, 0.5).clone() }, 24, 6);
  g.tube(Array.from({ length: 34 }, (_, i) => at(i / 33, 0, -0.005)), 0.0105, { c: c(0.5, 0).clone() }, 60, 6);
  return at;
}

// ───────────────────────── Banda de Garage ─────────────────────────

def('head', 'hat_beret', colors => {
  const c = pick(colors, 0, '#E0559A'), star = pick(colors, 1, '#FFE27A');
  const b = new Geo();
  // a fat disc of felt that falls to one side, over a thin band
  b.turned([[0.2, -0.04], [0.262, -0.016], [0.31, 0.022], [0.326, 0.062], [0.3, 0.1], [0.22, 0.128], [0.1, 0.139], [0, 0.141]], { s: [1, 1, 0.92], c: { y: [shade(c, 0.18), lighten(c, 0.1)] }, fuzz: 0.35 }, 40, 5);
  b.taper([[0, 0.138, 0], [0.004, 0.166, 0.003], [0.016, 0.184, 0.004]], t => 0.013 - t * 0.004, { c: shade(c, 0.08) }, 8, 8);
  const g = new Geo();
  g.merge(b, { at: [0.03, 0.14, -0.03], rot: [-0.14, 0, -0.2] });
  const y = 0.142, line = Array.from({ length: 40 }, (_, i): V3 => { const a = (i / 40) * TAU, yy = y + 0.012 - 0.03 * Math.sin(a) * 0.6 - 0.02 * Math.max(0, -Math.cos(a)), r = skullR(yy) + 0.012; return [Math.sin(a) * r, yy, Math.cos(a) * r * SKZ]; });
  g.tube(line, 0.019, { c: soft(c, 0.24, -0.06), fuzz: 0.2 }, 70, 8, true);
  // the big star, sewn on the side that shows
  g.star(0.082, 0.032, { at: [-0.135, 0.205, 0.215], q: Q(-0.5, -0.52, 0.24), c: { y: [shade(star, 0.06), lighten(star, 0.4)] }, glow: 0.35 }, 5, 0.52, 0.22);
  return { head: g };
});

def('body', 'jacket', colors => {
  const c = pick(colors, 0, '#7B62B8'), shirt = pick(colors, 1, '#FFFDF4'), star = pick(colors, 2, '#FFE27A');
  const g = new Geo(), out = new THREE.Color(), lo = shade(c, 0.18), hi = lighten(c, 0.08), dark = shade(c, 0.26);
  // the shirt, with a lightning-round star on it
  const prof: [number, number][] = []; for (let i = 0; i <= 12; i++) { const y = 0.1 + 0.36 * (i / 12); prof.push([torsoR(y) + 0.011, y]); }
  g.lathe(prof, { s: [1, 1, TORSO_Z], c: { y: [shade(shirt, 0.12), shirt] } }, 30);
  torsoBand(g, 0.45, 0.02, 0.013, { c: shade(shirt, 0.08) });
  for (let k = 0; k < 3; k++) sheet(g, 0.222 + k * 0.05, 0.24 + k * 0.05, () => -0.11, () => 0.11, 0.004, 0.012, { c: mix(star, shirt, 0.15) }, { nu: 12, nv: 2 });
  // the jacket: short, open, with a wide hem
  const at = openJacket(g, 0.15, 0.452, 0.026, y => 0.36 + 0.2 * Math.max(0, (y - 0.2) / 0.25), (_u, v) => out.copy(lo).lerp(hi, v), dark);
  g.tube(Array.from({ length: 36 }, (_, i) => at(i / 35, 0.02, 0.004)), 0.0185, { c: soft(c, 0.24, 0) }, 64, 8);
  for (const s of [-1, 1]) {
    // lapels: fat felt leaves that turn outwards
    const leaf: [number, number][] = [[0, 0], [0.066, -0.026], [0.05, -0.062], [0.07, -0.076], [0.014, -0.16], [-0.012, -0.05]], m = leaf.map(([x, y]): [number, number] => [x * s, y]);
    const lap = bend(extrudeGeo(softPoly(s > 0 ? m : m.reverse(), 0.012), 0.016, 0.007, 4), v => { v.z -= v.x * v.x * 5 + Math.abs(v.y) * 0.02; });
    g.add(lap, { at: [s * 0.066, 0.436, torsoFront(0.075, 0.4) + 0.024], rot: [-0.5, s * 0.4, 0], c: { y: [shade(c, 0.1), lighten(c, 0.16)] } });
    // round buttons and stars scattered over the front
    for (const y of [0.2, 0.25]) { const p = at(s > 0 ? 0.02 : 0.98, (y - 0.15) / 0.302, 0.008); g.ball(1, { at: p, s: [0.013, 0.013, 0.009], c: star, glow: 0.2 }, 9); }
    const q = onTorso(s * 0.98, 0.27, 0.036); g.star(0.03, 0.01, { at: q.at, q: q.q, c: star, glow: 0.3 }, 5, 0.5, 0.2);
  }
  // the big star behind, with two small ones: this is how it reads from the back
  const z = (x: number, y: number): number => -(torsoFront(x, y) + 0.034);
  g.star(0.092, 0.022, { at: [0, 0.31, z(0, 0.3)], rot: [0.42, Math.PI, 0], c: { y: [shade(star, 0.05), lighten(star, 0.35)] }, glow: 0.3 }, 5, 0.52, 0.22);
  for (const s of [-1, 1]) g.star(0.03, 0.012, { at: [s * 0.115, 0.236, z(0.115, 0.236)], rot: [0.05, Math.PI - s * 0.5, s * 0.2], c: star, glow: 0.3 }, 5, 0.5, 0.2);
  return {
    torso: g, outline: [[torsoR(0.15) + 0.05, 0.14], [torsoR(0.2) + 0.032, 0.2], [torsoR(0.3) + 0.028, 0.3], [torsoR(0.44) + 0.028, 0.44]],
    arm: side => { const m = new Geo(), p: Part['c'] = soft(c, 0.16, 0.06); m.merge(longSleeve(p, 0.135, undefined, 0.008)); m.ring(0.0645, 0.0165, { at: [0, -0.14, 0], c: soft(c, 0.24, 0) }, 18, 7); m.star(0.026, 0.01, { at: [side * 0.07, -0.05, 0.012], rot: [0, side * 1.4, 0], c: star, glow: 0.3 }, 5, 0.5, 0.2); return m; },
    hideBelly: true,
  };
});

def('hand', 'guitar_star', colors => {
  const c = pick(colors, 0, '#EC6A5C'), pale = pick(colors, 1, '#FFF6E4'), neck = pick(colors, 2, '#C08A5E');
  const t = new Geo();
  // the body: a fat star with one plate, two pickups and a knob
  t.star(0.168, 0.058, { c: { y: [shade(c, 0.14), lighten(c, 0.12)] } }, 5, 0.56, 0.3);
  const plate = extrudeGeo(softPoly([[-0.09, 0.012], [-0.02, 0.06], [0.055, 0.035], [0.05, -0.05], [-0.04, -0.072]], 0.025), 0.01, 0.004, 5);
  t.add(plate, { at: [0, 0, 0.034], c: { y: [shade(pale, 0.05), lighten(pale, 0.3)] } });
  for (const y of [0.026, -0.022]) t.box(0.066, 0.019, 0.013, { at: [0, y, 0.045], c: shade(c, 0.42) }, 0.006);
  t.ball(1, { at: [-0.055, -0.024, 0.043], s: [0.013, 0.013, 0.009], c: '#FFD36A', glow: 0.2 }, 9);
  t.ball(1, { at: [0.052, -0.052, 0.036], s: [0.013, 0.013, 0.009], c: '#FFD36A', glow: 0.2 }, 9);
  // neck, frets, head with its pegs, and strings
  t.box(0.036, 0.285, 0.026, { at: [0, 0.238, 0.022], c: { y: [shade(neck, 0.06), lighten(neck, 0.14)] } }, 0.01);
  for (let i = 0; i < 6; i++) t.box(0.037, 0.0045, 0.005, { at: [0, 0.15 + i * 0.036, 0.036], c: pale }, 0.002);
  t.add(extrudeGeo(softPoly([[-0.026, 0], [0.026, 0], [0.045, 0.075], [0.008, 0.098], [-0.034, 0.07]], 0.014), 0.026, 0.009, 4), { at: [0, 0.372, 0.016], c: soft(c, 0.06, 0.16) });
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) t.ball(1, { at: [s * (0.042 + i * 0.004), 0.398 + i * 0.03, 0.016], s: [0.013, 0.009, 0.008], c: '#FFD36A' }, 8);
  for (const x of [-0.009, 0, 0.009]) t.tube([[x, -0.05, 0.055], [x, 0.09, 0.05], [x, 0.38, 0.039]], 0.0017, { c: '#FFFFFF' }, 4, 4);
  const g = new Geo();
  // carried by the neck, its body resting low beside the leg, strings to the front
  g.merge(t, { at: [-0.104, -0.012, 0.075], rot: [0.04, 0.12, 0.42], s: 0.96 });
  return { hand: g, hold: 'low' };
});

def('feet', 'sneakers_high', colors => {
  const c = pick(colors, 0, '#7B62B8'), sole = pick(colors, 1, '#FFFDF4'), lace = pick(colors, 2, '#FFE27A');
  return {
    leg: side => {
      const g = new Geo();
      // a thick wavy platform with a stripe
      g.turned([[0, -0.134], [0.082, -0.133], [0.09, -0.122], [0.086, -0.112], [0.091, -0.102], [0.084, -0.09], [0, -0.088]], { at: [0, 0, 0.03], s: [0.96, 1, 1.22], c: { y: [shade(sole, 0.12), lighten(sole, 0.2)] } }, 26, 4);
      g.turned([[0.0885, -0.1165], [0.0905, -0.112], [0.0885, -0.1075]], { at: [0, 0, 0.03], s: [0.97, 1, 1.23], c: lace }, 26, 2);
      g.ball(1, { at: [0, -0.078, 0.028], s: [0.076, 0.044, 0.096], c: soft(c, 0.12, 0.1) }, 18);
      g.ball(1, { at: [0, -0.083, 0.088], s: [0.06, 0.033, 0.047], c: { y: [shade(sole, 0.08), lighten(sole, 0.25)] } }, 14);
      g.turned([[0.074, -0.082], [0.076, -0.056], [0.079, -0.034], [0.073, -0.022]], { c: soft(c, 0.06, 0.12) }, 18, 3);
      // laces, tied in a loop, and a star at the ankle
      for (const [y, z] of [[-0.05, 0.106], [-0.038, 0.088]] as const) for (const k of [-1, 1]) g.blade([[k * -0.03, y, z - 0.004], [0, y + 0.007, z + 0.006], [k * 0.03, y + 0.012, z - 0.006]], () => 0.0075, 0.006, { c: lace }, 5, [0, 1, 0.6]);
      for (const k of [-1, 1]) g.ball(1, { at: [k * 0.022, -0.026, 0.084], rot: [0.4, 0, k * 0.5], s: [0.02, 0.0125, 0.008], c: lace }, 9);
      g.star(0.025, 0.012, { at: [side * 0.077, -0.055, 0.02], rot: [0, side * 1.45, 0], c: lace, glow: 0.3 }, 5, 0.5, 0.2);
      return g;
    },
  };
});

// ───────────────────────── Rancho Feliz ─────────────────────────

def('head', 'hat_cowboy', colors => {
  const c = pick(colors, 0, '#D9A06B'), band = pick(colors, 1, '#EC6A5C'), star = pick(colors, 2, '#FFE27A');
  const h = new Geo(), lo = shade(c, 0.16), hi = lighten(c, 0.12), out = new THREE.Color();
  // the brim: turned up at the sides, dipping in front and behind
  const N = sg(60, 36), brim = (u: number, k: number, lift: number): V3 => {
    const a = u * TAU, sx = Math.sin(a), cz = Math.cos(a), rx = 0.235 + 0.185 * k, rz = 0.212 + 0.15 * k;
    return [sx * rx, 0.115 * Math.pow(Math.abs(sx), 2.4) * Math.pow(k, 1.5) - 0.04 * Math.pow(Math.abs(cz), 3) * k + lift, cz * rz];
  };
  cloth(h, cuts(N), cuts(6), (u, v) => brim(u, 1 - v, 0.009), (_u, v) => out.copy(hi).lerp(lo, v * 0.7), { lining: shade(c, 0.2), thick: 0.02 });
  h.tube(Array.from({ length: N }, (_, i) => brim(i / N, 1, 0)), 0.013, { c: lighten(c, 0.22) }, N * 2, 7, true);
  // the crown: a tall dome with a pinch in front and a valley on top
  const crown = bend(new THREE.SphereGeometry(1, sg(36, 22), 16, 0, TAU, 0, Math.PI * 0.5), v => {
    const top = Math.max(0, v.y), a = Math.atan2(v.x, v.z), box = 1 + 0.16 * Math.sin(Math.min(1, top) * Math.PI);
    const pinch = 1 - 0.24 * Math.exp(-(((Math.abs(a) - 0.55) / 0.34) ** 2)) * top;
    const x = v.x * 0.238 * box * pinch, z = v.z * 0.214 * box * pinch;
    v.set(x, Math.pow(top, 0.8) * 0.235 - 0.062 * Math.exp(-((x / 0.055) ** 2)) * Math.pow(top, 3) + 0.018 * Math.max(0, z) * 3 * top, z);
  });
  h.add(crown, { c: { y: [shade(c, 0.1), lighten(c, 0.16)] } });
  h.ring(1, 0.075, { at: [0, 0.034, 0], s: [0.246, 0.26, 0.222], c: { y: [shade(band, 0.1), lighten(band, 0.12)] } }, 40, 8);
  h.star(0.052, 0.022, { at: [0, 0.05, 0.236], rot: [-0.12, 0, 0], c: { y: [star, lighten(star, 0.4)] }, glow: 0.3 }, 5, 0.52, 0.22);
  const g = new Geo();
  g.merge(h, { at: [0, 0.147, -0.016], rot: [-0.13, 0, 0.03] });
  return { head: g };
});

/** A strip of fringe along a line of points: soft strings that swing. */
function fringe(g: Geo, line: V3[], len: number, c: ColorLike, out: (p: V3) => V3): void {
  line.forEach((p, i) => {
    const [nx, , nz] = out(p), L = len * (i % 2 ? 1 : 0.86);
    g.taper([[p[0], p[1] + 0.004, p[2]], [p[0] + nx * 0.008, p[1] - L * 0.5, p[2] + nz * 0.008], [p[0] + nx * 0.004, p[1] - L, p[2] + nz * 0.004]], t => 0.0082 - t * 0.002, { c: { y: [shade(c, 0.12), lighten(c, 0.08)] }, sway: [0.3, 0] }, 2, 4);
  });
}

def('body', 'vest_fringe', colors => {
  const c = pick(colors, 0, '#C98B5E'), shirt = pick(colors, 1, '#8FC5F0'), stitch = pick(colors, 2, '#FFF1D6');
  const g = new Geo(), out = new THREE.Color(), lo = shade(c, 0.16), hi = lighten(c, 0.1);
  // a checked shirt under it: two sets of soft bands
  const prof: [number, number][] = []; for (let i = 0; i <= 30; i++) { const y = 0.1 + 0.36 * (i / 30); prof.push([torsoR(y) + 0.011, y]); }
  const pale = lighten(shirt, 0.42), mid = mix(shirt, pale, 0.45), deep = col(shirt);
  g.lathe(prof, { s: [1, 1, TORSO_Z], c: { fn: p => { const a = Math.floor((Math.atan2(p.x, p.z / TORSO_Z) / TAU) * 24 + 0.25) & 1, b = Math.floor(p.y / 0.03) & 1; return out.copy(a && b ? deep : a || b ? mid : pale); } } }, 72);
  for (const s of [-1, 1]) g.ball(1, { at: [s * 0.036, 0.438, torsoFront(0.036, 0.438) + 0.018], rot: [-0.5, s * 0.3, s * -0.5], s: [0.036, 0.019, 0.011], c: soft(shirt, 0.04, 0.2) }, 10);
  for (const y of [0.24, 0.3, 0.36]) { const q = onTorso(0, y, 0.014); g.ball(1, { at: q.at, q: q.q, s: [0.01, 0.01, 0.006], c: stitch }, 8); }
  // the vest
  const at = openJacket(g, 0.176, 0.452, 0.027, y => 0.42 + 0.14 * Math.sin(Math.min(1, Math.max(0, (y - 0.2) / 0.24)) * Math.PI) + 0.1 * Math.max(0, (0.2 - y) / 0.03), (_u, v) => out.copy(lo).lerp(hi, v), shade(c, 0.26));
  // a big yoke with a fringe across the chest and the back, and another along the hem
  const n = 40, nn = (p: V3): V3 => { const l = Math.hypot(p[0], p[2]) || 1; return [p[0] / l, 0, p[2] / l]; };
  fringe(g, Array.from({ length: n + 1 }, (_, i) => at(i / n, 0.02, 0.0)), 0.054, c, nn);
  const yoke = (u: number): number => 0.6 - 0.12 * Math.pow(Math.max(0, Math.cos((u - 0.5) * TAU)), 1.5);
  fringe(g, Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return at(u, yoke(u), 0.007); }), 0.05, lighten(c, 0.12), nn);
  g.tube(Array.from({ length: 41 }, (_, i) => at(i / 40, yoke(i / 40) + 0.012, 0.004)), 0.008, { c: stitch }, 70, 6);
  // a star sewn on the back, and one on the chest like a badge
  const y = 0.385; g.star(0.047, 0.016, { at: [0, y, -(torsoFront(0, y) + 0.04)], rot: [0.62, Math.PI, 0], c: { y: [stitch, lighten(stitch, 0.4)] } }, 5, 0.52, 0.22);
  const b = at(0.1, 0.44, 0.02); g.star(0.029, 0.013, { at: b, rot: [-0.2, 0.85, 0.1], c: '#FFD36A', glow: 0.3 }, 5, 0.52, 0.22);
  return {
    torso: g, outline: [[torsoR(0.16) + 0.055, 0.12], [torsoR(0.2) + 0.04, 0.2], [torsoR(0.3) + 0.036, 0.3], [torsoR(0.44) + 0.028, 0.44]],
    arm: () => { const m = new Geo(); m.merge(longSleeve(soft(shirt, 0.02, 0.24), 0.12, undefined, 0.002)); m.ring(0.0615, 0.013, { at: [0, -0.124, 0], c: lighten(shirt, 0.36) }, 16, 7); return m; },
    hideBelly: true,
  };
});

def('feet', 'boots_cowboy', colors => {
  const c = pick(colors, 0, '#B5714A'), stitch = pick(colors, 1, '#FFE27A'), sole = pick(colors, 2, '#8A5640');
  return {
    leg: side => {
      const g = new Geo();
      // the foot narrows to a point that lifts a little
      const f = bend(new THREE.SphereGeometry(1, sg(22, 14), 14), v => { const t = Math.max(0, v.z); v.x *= 1 - 0.42 * t * t; v.y += 0.36 * t * t * t; v.z *= 1 + 0.14 * t; });
      g.add(f, { at: [0, -0.092, 0.036], s: [0.076, 0.044, 0.108], c: soft(c, 0.12, 0.12) });
      const s = bend(new THREE.SphereGeometry(1, 20, 8), v => { const t = Math.max(0, v.z); v.x *= 1 - 0.42 * t * t; v.y += 1.0 * t * t * t; v.z *= 1 + 0.14 * t; });
      g.add(s, { at: [0, -0.121, 0.036], s: [0.08, 0.019, 0.113], c: sole });
      g.turned([[0, -0.133], [0.042, -0.133], [0.045, -0.12], [0.056, -0.098]], { at: [0, 0, -0.026], c: sole }, 14, 3);
      // the shaft opens above, with the dip in front that these boots have
      cloth(g, cuts(sg(30, 20)), cuts(5), (u, v) => { const a = u * TAU, dip = 0.016 * Math.pow(Math.abs(Math.sin(a)), 2), r = 0.077 + 0.012 * v * v; return [Math.sin(a) * r, -0.096 + (0.036 + dip) * v, Math.cos(a) * r]; }, (_u, v) => mix(shade(c, 0.1), lighten(c, 0.14), v), { lining: shade(c, 0.26), thick: 0.01 });
      g.tube(Array.from({ length: 30 }, (_, i): V3 => { const a = (i / 30) * TAU; return [Math.sin(a) * 0.087, -0.06 + 0.016 * Math.pow(Math.abs(Math.sin(a)), 2), Math.cos(a) * 0.087]; }), 0.0068, { c: stitch }, 48, 6, true);
      // a star on the outside and two stitched waves over the toe
      g.star(0.028, 0.013, { at: [side * 0.084, -0.08, 0.018], rot: [0, side * 1.4, 0], c: { y: [stitch, lighten(stitch, 0.3)] }, glow: 0.25 }, 5, 0.52, 0.22);
      for (const [z, w] of [[0.096, 0.036], [0.114, 0.027]] as const) g.tube([[-w, -0.074, z - 0.012], [0, -0.054, z + 0.004], [w, -0.074, z - 0.012]], 0.0036, { c: stitch }, 10, 5);
      return g;
    },
  };
});
