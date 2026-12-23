/** Head slot: hats, crowns and headbands (skull space, see ../outfits.ts). */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { col, lighten, shade, type ColorLike } from '../../kit/palette';
import { SPECIES_DEFS } from '../species';
import { SK, SKZ, capShell, def, earsClose, ellipse, extrudeGeo, flowerGeo, softPoly, headBand, knit, latheFn, onSkull, openShell, pick, qYawUp, sectorsY, skullR } from './fit';

/** A fluffy pom-pom: a ball with a few soft bumps. */
function pompom(g: Geo, at: V3, r: number, c: string, sway = 0): void {
  g.ball(r, { at, c: { y: [shade(c, 0.16), lighten(c, 0.1)] }, sway }, 12);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, e = i % 2 ? 0.35 : -0.15;
    g.ball(r * 0.5, { at: [at[0] + Math.cos(a) * Math.cos(e) * r * 0.62, at[1] + Math.sin(e) * r * 0.62, at[2] + Math.sin(a) * Math.cos(e) * r * 0.62], c: { y: [shade(c, 0.1), lighten(c, 0.08)] }, sway }, 8);
  }
}

/** Small 5-point star placed on a surface (facing given by q). */
function starAt(g: Geo, at: V3, q: THREE.Quaternion, r: number, c: string, glow = 0): void {
  g.star(r, r * 0.45, { at, q, c: { y: [shade(c, 0.12), lighten(c, 0.15)] }, glow });
}

// ── beanie ──
def('head', 'hat_beanie', colors => {
  const hat = pick(colors, 0, '#FF9E8A'), fold = pick(colors, 1, '#FFF6E4'), pom = pick(colors, 2, '#FFE27A');
  const g = new Geo();
  // a slightly tall knitted dome
  const th = Math.acos(0.07 / (SK.b + 0.05));
  g.add(new THREE.SphereGeometry(1, 30, 14, 0, Math.PI * 2, 0, th), { s: [SK.a + 0.02, SK.b + 0.05, SK.c + 0.02], c: knit(shade(hat, 0.12), lighten(hat, 0.06), 30, 0.28, 0.07, SK.b + 0.05) });
  // folded cuff hugging the head
  const y0 = 0.055, y1 = 0.14;
  g.lathe([[skullR(y0) + 0.02, y0 - 0.004], [skullR(y0) + 0.034, y0 + 0.008], [skullR((y0 + y1) / 2) + 0.036, (y0 + y1) / 2], [skullR(y1) + 0.034, y1 - 0.008], [skullR(y1) + 0.022, y1 + 0.004]], { s: [1, 1, SKZ], c: knit(shade(fold, 0.1), lighten(fold, 0.2), 30, 0.12, y0, y1) }, 30);
  pompom(g, [0, SK.b + 0.085, -0.01], 0.06, pom);
  const out = new Geo();
  out.merge(g, { rot: [-0.08, 0, 0.05] });
  return { head: out };
});

// ── party hat ──
def('head', 'hat_party', colors => {
  const cone = pick(colors, 0, '#C9B4F4'), stripe = pick(colors, 1, '#FFE27A'), pom = pick(colors, 2, '#FF9CC0');
  const g = new Geo();
  const prof: [number, number][] = [[0.125, 0], [0.11, 0.06], [0.08, 0.15], [0.045, 0.24], [0.016, 0.31], [0, 0.322]];
  // diagonal spiral stripes
  const a = col(cone), b = col(stripe), out = new THREE.Color();
  g.turned(prof, {
    c: { fn: p => { const u = ((p.y * 9 + Math.atan2(p.x, p.z) / (Math.PI * 2) * 2) % 1 + 1) % 1; return out.copy(u < 0.42 ? b : a).lerp(col(shade(cone, 0.3)), Math.max(0, 0.25 - p.y) * 1.2); } },
  }, 20, 4);
  g.ring(0.122, 0.013, { at: [0, 0.006, 0], c: stripe }, 20, 6);
  pompom(g, [0, 0.33, 0], 0.045, pom);
  const h = new Geo();
  h.merge(g, { at: [0.05, 0.215, 0.03], rot: [0.12, 0, -0.2] });
  return { head: h };
});

// ── crown ──
def('head', 'hat_crown', colors => {
  const gold = pick(colors, 0, '#FFD45E'), gem = pick(colors, 1, '#E86A9E');
  const g = new Geo();
  const R = 0.165, y0 = 0.0, h = 0.072;
  g.lathe([[R, y0], [R + 0.012, y0 + 0.01], [R + 0.012, y0 + h - 0.01], [R, y0 + h], [R - 0.012, y0 + h - 0.01], [R - 0.012, y0 + 0.01], [R, y0]], { c: { y: [shade(gold, 0.2), lighten(gold, 0.15)] } }, 28);
  g.disc(R - 0.008, { at: [0, y0 + 0.012, 0], c: shade(gold, 0.35) }, 20);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.sin(a) * R, z = Math.cos(a) * R;
    g.cone(0.04, 0.09, { at: [x, y0 + h + 0.036, z], rot: [Math.cos(a) * 0.12, 0, -Math.sin(a) * 0.12], c: { y: [gold, lighten(gold, 0.2)] } }, 10);
    g.ball(0.02, { at: [x * 1.08, y0 + h + 0.088, z * 1.08], c: lighten(gold, 0.35) }, 8);
    // little gems around the band
    const big = i === 0;
    g.ball(big ? 0.026 : 0.014, { at: [Math.sin(a) * (R + 0.012), y0 + h * 0.5, Math.cos(a) * (R + 0.012)], q: qYawUp(a, 0), s: [1, 1, 0.6], c: { y: [shade(i % 2 ? '#7DB6F2' : gem, 0.1), lighten(i % 2 ? '#7DB6F2' : gem, 0.3)] } }, 10);
  }
  g.ball(0.007, { at: [-0.008, h * 0.5 + 0.01, R + 0.03], c: '#FFFFFF' }, 6);
  const out = new Geo();
  out.merge(g, { at: [0.02, 0.2, 0.0], rot: [-0.08, 0, -0.12] });
  return { head: out };
});

// ── flower crown ──
def('head', 'hat_flower_crown', colors => {
  const f1 = pick(colors, 0, '#FF9CC0'), f2 = pick(colors, 1, '#FFF6E4'), leaf = pick(colors, 2, '#7FD494');
  const g = new Geo();
  // a soft vine wreath, a little higher at the back
  const yAt = (a: number): number => 0.12 + 0.05 * (1 - Math.cos(a)) / 2;
  const path: V3[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, y = yAt(a), r = skullR(y) + 0.012;
    path.push([Math.sin(a) * r, y, Math.cos(a) * r * SKZ]);
  }
  g.tube(path, 0.013, { c: shade(leaf, 0.15) }, 36, 6, true);
  const fl = flowerGeo(5, 15, 5, 0.25, 0.32);
  const flowers = [0, 0.55, -0.55, 1.1, -1.1, 1.7, -1.7, 2.35, -2.35, Math.PI];
  flowers.forEach((a, i) => {
    const big = (i === 0 ? 1.25 : i < 3 ? 1.05 : 0.9) * 1.5;
    const s = onSkull(a, yAt(a), 0.03);
    const c = i % 2 ? f2 : f1;
    g.add(fl.clone(), { at: s.at, q: s.q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, i * 0.7))), s: 0.045 * big, c: { y: [shade(c, 0.12), lighten(c, 0.1)] } });
    const so = onSkull(a, yAt(a), 0.03 + 0.012 * big);
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(so.q).multiplyScalar(0.004);
    g.ball(0.012 * big, { at: [so.at[0] + n.x, so.at[1] + 0.012 * big, so.at[2] + n.z], c: i % 2 ? '#FFD45E' : '#FFF6E4' }, 8);
  });
  fl.dispose();
  // leaves between flowers
  for (let i = 0; i < 10; i++) {
    const a = flowers[i] + 0.28 * (i % 2 ? 1 : -1);
    const s = onSkull(a, yAt(a) - 0.01, 0.018);
    g.ball(1, { at: s.at, q: s.q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.3, 0, 1.2 + i))), s: [0.042, 0.02, 0.01], c: { y: [shade(leaf, 0.1), lighten(leaf, 0.1)] } }, 8);
  }
  return { head: g };
});

// ── big bow ──
def('head', 'hat_bow', colors => {
  const bow = pick(colors, 0, '#FF9CC0'), knot = pick(colors, 1, '#E86A9E');
  const b = new Geo();
  const grad = { y: [shade(bow, 0.15), lighten(bow, 0.12)] as [THREE.Color, THREE.Color] };
  for (const s of [-1, 1]) {
    // a puffy loop: wide at the tip, pinched at the knot
    b.taper([[s * 0.02, 0, 0], [s * 0.06, 0.012, 0.004], [s * 0.11, 0.026, 0.0], [s * 0.135, 0.01, -0.004]], t => 0.018 + 0.05 * Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.62), { c: grad }, 10, 10, false);
    b.ball(1, { at: [s * 0.128, 0.014, -0.002], s: [0.03, 0.05, 0.034], c: grad }, 12);
    b.ball(1, { at: [s * 0.085, 0.016, 0.03], s: [0.03, 0.022, 0.01], c: shade(bow, 0.25) }, 8);
    // short tails
    b.blade([[s * 0.01, -0.012, 0.0], [s * 0.04, -0.06, 0.008], [s * 0.06, -0.085, 0.004]], t => 0.022 - t * 0.004, 0.008, { c: { y: [shade(bow, 0.2), bow] }, sway: [0.15, 0] }, 6, [0, 0, 1]);
  }
  b.ball(1, { s: [0.034, 0.036, 0.034], c: { y: [shade(knot, 0.15), lighten(knot, 0.1)] } }, 12);
  const g = new Geo();
  const s = onSkull(0.35, 0.2, 0.03);
  g.merge(b, { at: [s.at[0], s.at[1] + 0.02, s.at[2]], q: qYawUp(0.3, 0.25, -0.25), s: 1.45 });
  return { head: g };
});

// ── chef hat ──
def('head', 'hat_chef', colors => {
  const hat = pick(colors, 0, '#FDFBFF'), band = pick(colors, 1, '#A8DDF5');
  const g = new Geo();
  // band hugging the forehead
  g.lathe([[skullR(0.12) + 0.006, 0.118], [skullR(0.12) + 0.018, 0.124], [skullR(0.12) + 0.02, 0.15], [skullR(0.12) + 0.024, 0.215], [0.23, 0.222]], { s: [1, 1, SKZ], c: { y: [shade(band, 0.12), band] } }, 28);
  g.ring(skullR(0.12) + 0.02, 0.011, { at: [0, 0.126, 0], s: [1, 1, SKZ], c: lighten(band, 0.3) }, 28, 6);
  // puffy top: a big soft muffin made of puffs
  const soft = { y: [shade(hat, 0.14), hat] as [THREE.Color | string, THREE.Color | string] };
  g.turned([[0.27, 0.2], [0.275, 0.26], [0.29, 0.33], [0.26, 0.39], [0.12, 0.43], [0, 0.44]], { s: [1, 1, SKZ * 1.04], c: soft }, 26, 4);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.2;
    g.ball(0.11, { at: [Math.sin(a) * 0.19, 0.38, Math.cos(a) * 0.19 * SKZ], s: [1, 0.78, 1], c: soft }, 12);
  }
  g.ball(0.13, { at: [0, 0.41, 0], s: [1, 0.7, 1], c: { y: [shade(hat, 0.08), hat] } }, 14);
  const out = new Geo();
  out.merge(g, { rot: [-0.1, 0, 0.06] });
  return { head: out };
});

// ── explorer hat ──
def('head', 'hat_explorer', colors => {
  const hat = pick(colors, 0, '#E3C48E'), band = pick(colors, 1, '#9A6B4F');
  const g = new Geo();
  g.lathe([[0.2, 0.17], [0.3, 0.165], [0.37, 0.15], [0.395, 0.132], [0.392, 0.122], [0.36, 0.13], [0.3, 0.145], [0.2, 0.152]], { s: [1, 1, SKZ * 1.06], c: { y: [shade(hat, 0.2), hat] } }, 30);
  g.turned([[0.244, 0.15], [0.248, 0.24], [0.228, 0.31], [0.16, 0.352], [0, 0.36]], { s: [1, 1, SKZ], c: { y: [hat, lighten(hat, 0.14)] } }, 26, 4);
  g.lathe([[0.25, 0.168], [0.252, 0.205], [0.247, 0.222], [0.24, 0.222]], { s: [1, 1, SKZ], c: { y: [shade(band, 0.1), band] } }, 26);
  // a leaf tucked in the band
  const leaf = '#7FD494';
  g.blade([[0.2, 0.19, -0.13], [0.24, 0.26, -0.15], [0.27, 0.33, -0.15]], t => 0.03 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)), 0.006, { c: { y: [shade(leaf, 0.15), lighten(leaf, 0.1)] }, sway: [0, 0.2] }, 8, [1, 0, -0.6]);
  g.ball(0.016, { at: [0.218, 0.195, -0.142], c: band }, 8);
  return { head: g };
});

// ── detective cap: soft cloth in six panels, a peak in front and behind, the ear flaps tied on top ──
def('head', 'hat_detective', colors => {
  const cloth = pick(colors, 0, '#D9B48A'), line = pick(colors, 1, '#A8744E'), bow = pick(colors, 2, '#E86A9E');
  const g = new Geo(), a = col(cloth), b = col(line), hi = col(lighten(cloth, 0.3)), out = new THREE.Color();
  // checks: two soft sets of lines, light one way and dark the other
  const check = (u: number, v: number): THREE.Color => {
    const f = (x: number): number => Math.min(1, Math.max(0, 1 - Math.abs(((x % 1) + 1) % 1 - 0.5) * 9));
    return out.copy(a).lerp(b, f(u) * 0.42).lerp(b, f(v) * 0.42).lerp(hi, f(u + 0.5) * 0.4).lerp(hi, f(v + 0.5) * 0.4);
  };
  g.add(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.acos(0.09 / (SK.b + 0.05))), {
    s: [SK.a + 0.026, SK.b + 0.05, SK.c + 0.026],
    c: { fn: p => check((Math.atan2(p.x, p.z) / (Math.PI * 2)) * 12, p.y * 5.5) },
  });
  headBand(g, 0.095, 0.03, 0.014, { c: shade(line, 0.05) });
  // the two peaks: soft half moons that droop a little
  for (const m of [1, -1]) {
    const sh = new THREE.Shape();
    sh.moveTo(-0.155, 0); sh.quadraticCurveTo(-0.15, 0.13, 0, 0.142); sh.quadraticCurveTo(0.15, 0.13, 0.155, 0); sh.quadraticCurveTo(0, 0.06, -0.155, 0);
    const geo = extrudeGeo(sh, 0.018, 0.007, 10).rotateX(Math.PI / 2);
    const z = skullR(0.095) * SKZ;
    g.add(geo, { at: [0, 0.098, m * (z - 0.018)], q: new THREE.Quaternion().setFromEuler(new THREE.Euler(m > 0 ? 0.2 : 0.42, m > 0 ? 0 : Math.PI, 0, 'YXZ')), c: { y: [shade(line, 0.1), lighten(line, 0.12)] } });
  }
  // the flaps go up over the sides and meet in a bow
  for (const m of [-1, 1]) {
    const path: V3[] = [];
    for (let i = 0; i <= 8; i++) { const s = onSkull(m * 1.5, 0.1 + (i / 8) * (SK.b - 0.115), 0.058); path.push(s.at); }
    path.push([m * 0.035, SK.b + 0.066, 0]);
    g.blade(path, t => 0.082 * Math.pow(Math.cos(t * 1.35), 0.6), 0.018, { c: { fn: (_p, _n, t) => out.copy(b).lerp(hi, 0.12 + t * 0.3) } }, 16, [0, 0, 1]);
  }
  const knot: V3 = [0, SK.b + 0.082, 0];
  for (const m of [-1, 1]) {
    g.ball(1, { at: [m * 0.048, knot[1] + 0.014, 0.004], rot: [0, 0, m * 0.35], s: [0.044, 0.027, 0.02], c: { y: [shade(bow, 0.16), lighten(bow, 0.14)] } }, 12);
    g.blade([[m * 0.01, knot[1], 0.008], [m * 0.04, knot[1] - 0.012, 0.05], [m * 0.052, knot[1] - 0.045, 0.092]], t => 0.014 + t * 0.004, 0.007, { c: shade(bow, 0.08), sway: [0.1, 0] }, 8, [0, 1, 0]);
  }
  g.ball(0.018, { at: [knot[0], knot[1] + 0.006, 0.01], c: lighten(bow, 0.2) }, 10);
  const h = new Geo();
  h.merge(g, { rot: [-0.05, 0, 0.03] });
  return { head: h };
});

// ── wizard hat ──
/** A blackberry: a cluster of shiny beads with a little green cap. */
function berryAt(g: Geo, at: V3, r: number, c: ColorLike): void {
  g.ball(r * 0.8, { at, c: shade(c, 0.3) }, 8);
  for (let i = 0; i < 13; i++) {
    const y = 1 - (i + 0.5) / 6.5, a = i * 2.4, k = Math.sqrt(Math.max(0, 1 - y * y));
    g.ball(r * 0.4, { at: [at[0] + Math.cos(a) * k * r * 0.72, at[1] + y * r * 0.8, at[2] + Math.sin(a) * k * r * 0.72], c: i % 3 ? c : lighten(c, 0.22) }, 6);
  }
  for (let i = 0; i < 4; i++) g.ball(1, { at: [at[0] + Math.cos(i * 1.57) * r * 0.42, at[1] + r * 0.92, at[2] + Math.sin(i * 1.57) * r * 0.42], s: [r * 0.36, r * 0.12, r * 0.36], c: '#8FD48A' }, 6);
}

// Mora's hat: a brim like a big leaf, a soft plum cone that flops to one side, blackberries on the vine
def('head', 'hat_mora', colors => {
  const hat = pick(colors, 0, '#B49CF2'), leaf = pick(colors, 1, '#74C98A'), berry = pick(colors, 2, '#D9568A');
  const g = new Geo();
  const N = 6;
  const wave = (v: THREE.Vector3, phi: number): void => {
    const r = Math.hypot(v.x, v.z), edge = Math.min(1, Math.max(0, (r - 0.24) / 0.2)), lobe = Math.pow(Math.abs(Math.cos((phi * N) / 2)), 0.7);
    const k = 1 + edge * (0.13 * lobe - 0.07);
    v.x *= k; v.z *= k * SKZ * 1.03;
    v.y += edge * (0.03 * lobe - 0.012);
  };
  latheFn(g, [[0.2, 0.162], [0.29, 0.158], [0.38, 0.142], [0.436, 0.122], [0.434, 0.111], [0.38, 0.124], [0.29, 0.142], [0.2, 0.148]], { c: { y: [shade(leaf, 0.16), lighten(leaf, 0.16)] } }, 60, wave);
  // the ribs of the leaf
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, dir = (r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r * SKZ * 1.03];
    g.tube([dir(0.262, 0.163), dir(0.35, 0.154), dir(0.446, 0.1415)], 0.0052, { c: lighten(leaf, 0.42) }, 8, 5);
  }
  // the cone: up, over, and down again at the tip
  const cone = new Geo();
  const path: V3[] = [[0, 0.145, 0], [0, 0.28, -0.004], [0.012, 0.41, -0.022], [0.055, 0.525, -0.05], [0.135, 0.585, -0.07], [0.215, 0.565, -0.075], [0.262, 0.495, -0.07]];
  cone.taper(path, t => 0.244 * Math.pow(1 - t, 0.95) + 0.016, { c: { y: [shade(hat, 0.08), lighten(hat, 0.16)] } }, 26, 20, false);
  g.merge(cone, { s: [1, 1, SKZ] });
  // soft folds where it bends
  g.tube([[-0.09, 0.42, 0.1 * SKZ], [0.0, 0.405, 0.125 * SKZ], [0.09, 0.42, 0.085 * SKZ]], 0.009, { c: shade(hat, 0.14) }, 10, 6);
  g.tube([[-0.035, 0.52, 0.06 * SKZ], [0.05, 0.488, 0.078 * SKZ], [0.12, 0.505, 0.03 * SKZ]], 0.008, { c: shade(hat, 0.14) }, 10, 6);
  berryAt(g, [0.268, 0.452, -0.07 * SKZ], 0.032, berry);
  // the vine round the cone, leaves and three berries at the front
  const vine: V3[] = [];
  for (let i = 0; i <= 26; i++) { const a = (i / 26) * Math.PI * 2; vine.push([Math.sin(a) * 0.243, 0.196 + 0.01 * Math.sin(a * 5), Math.cos(a) * 0.243 * SKZ]); }
  g.tube(vine, 0.013, { c: shade(leaf, 0.22) }, 52, 6);
  const on = (a: number, y: number, r = 0.25): V3 => [Math.sin(a) * r, y, Math.cos(a) * r * SKZ];
  for (const [a, y, roll] of [[-0.62, 0.215, 0.7], [0.3, 0.225, -0.8], [1.5, 0.205, 0.5], [-1.6, 0.21, -0.4], [2.6, 0.205, 0.6], [-2.7, 0.21, -0.5]] as const)
    g.ball(1, { at: on(a, y, 0.255), q: qYawUp(a, 0.15, roll), s: [0.03, 0.055, 0.012], c: { y: [shade(leaf, 0.1), lighten(leaf, 0.2)] } }, 10);
  berryAt(g, on(-0.34, 0.2, 0.27), 0.036, berry);
  berryAt(g, on(-0.08, 0.186, 0.278), 0.034, lighten(berry, 0.12));
  berryAt(g, on(-0.2, 0.243, 0.262), 0.031, shade(berry, 0.08));
  // a patch she sewed herself
  const patchAt = on(0.95, 0.31, 0.195);
  g.box(0.075, 0.075, 0.014, { at: patchAt, q: qYawUp(0.95, 0.42, 0.18), c: lighten(berry, 0.45) }, 0.012);
  for (const [x, y] of [[-0.03, 0.03], [0.03, 0.03], [0.03, -0.03], [-0.03, -0.03]] as const) {
    const v = new THREE.Vector3(x, y, 0.009).applyQuaternion(qYawUp(0.95, 0.42, 0.18));
    g.ball(0.0055, { at: [patchAt[0] + v.x, patchAt[1] + v.y, patchAt[2] + v.z], c: '#FFFFFF' }, 5);
  }
  const out = new Geo();
  out.merge(g, { rot: [-0.09, 0, 0.04] });
  return { head: out };
});

def('head', 'hat_wizard', colors => {
  const hat = pick(colors, 0, '#9B84DC'), band = pick(colors, 1, '#FFE27A'), star = pick(colors, 2, '#FFE27A');
  const g = new Geo();
  g.lathe([[0.2, 0.165], [0.3, 0.16], [0.4, 0.145], [0.442, 0.128], [0.44, 0.118], [0.39, 0.126], [0.3, 0.142], [0.2, 0.15]], { s: [1, 1, SKZ * 1.04], c: { y: [shade(hat, 0.25), hat] } }, 30);
  // tall cone that flops back at the tip
  const path: V3[] = [[0, 0.15, 0], [0, 0.3, -0.005], [0.01, 0.45, -0.03], [0.03, 0.57, -0.09], [0.06, 0.62, -0.17]];
  const cone = new Geo();
  cone.taper(path, t => 0.245 * Math.pow(1 - t, 1.15) + 0.018, { c: { y: [shade(hat, 0.1), lighten(hat, 0.12)] } }, 18, 18, false);
  g.merge(cone, { s: [1, 1, SKZ] });
  g.ball(0.024, { at: [0.062, 0.622, -0.172 * SKZ], c: band, glow: 0.4 }, 10);
  g.lathe([[0.25, 0.15], [0.262, 0.158], [0.262, 0.205], [0.254, 0.215], [0.24, 0.218]], { s: [1, 1, SKZ], c: { y: [shade(band, 0.12), band] } }, 26);
  // stars on the cone and the band
  starAt(g, [0, 0.183, 0.262 * SKZ + 0.01], qYawUp(0, 0), 0.03, star, 0.5);
  starAt(g, [-0.11, 0.33, 0.13], qYawUp(-0.7, 0.15), 0.035, star, 0.4);
  starAt(g, [0.1, 0.42, 0.08], qYawUp(0.75, 0.2), 0.026, star, 0.4);
  starAt(g, [0.15, 0.26, -0.08], qYawUp(2.0, 0.1), 0.03, star, 0.4);
  g.ball(0.011, { at: [0.04, 0.29, 0.16], c: lighten(star, 0.4), glow: 0.4 }, 6);
  g.ball(0.009, { at: [-0.06, 0.48, 0.05], c: lighten(star, 0.4), glow: 0.4 }, 6);
  const out = new Geo();
  out.merge(g, { rot: [-0.06, 0, 0.05] });
  return { head: out };
});

// ── headphones ──
def('head', 'hat_headphones', colors => {
  const band = pick(colors, 0, '#7DB6F2'), cup = pick(colors, 1, '#FFFFFF');
  const g = new Geo();
  const path: V3[] = [];
  for (let i = 0; i <= 16; i++) {
    const p = -Math.PI / 2 + (i / 16) * Math.PI;
    path.push([Math.sin(p) * (SK.a + 0.03), Math.cos(p) * (SK.b + 0.03) + 0.02 * Math.cos(p), 0]);
  }
  g.tube(path, 0.018, { s: [1, 1, 1.4], c: { y: [shade(band, 0.15), band] } }, 32, 8);
  // padded top
  g.capsule(0.028, 0.13, { at: [0, SK.b + 0.055, 0], rot: [0, 0, Math.PI / 2], s: [1, 0.85, 1], c: { y: [shade(cup, 0.12), cup] } }, 12);
  for (const s of [-1, 1]) {
    const x = s * (SK.a + 0.02);
    g.cyl(0.082, 0.082, 0.05, { at: [x + s * 0.012, -0.01, 0], rot: [0, 0, Math.PI / 2], c: { y: [shade(band, 0.12), band] } }, 20);
    g.ball(1, { at: [x + s * 0.04, -0.01, 0], s: [0.016, 0.074, 0.074], c: { y: [shade(cup, 0.1), cup] } }, 16);
    g.ring(0.07, 0.022, { at: [x - s * 0.012, -0.01, 0], rot: [0, 0, Math.PI / 2], c: { y: [shade(cup, 0.2), cup] } }, 18, 8);
    // little heart on each cup
    g.heart(0.05, 0.012, { at: [x + s * 0.057, -0.012, 0], rot: [0, s * Math.PI / 2, 0], c: lighten(band, 0.35) });
    g.cyl(0.02, 0.02, 0.04, { at: [x - s * 0.002, 0.07, 0], c: shade(band, 0.1) }, 8);
  }
  return { head: g };
});

// ── sprout ──
def('head', 'hat_sprout', colors => {
  const leaf = pick(colors, 0, '#7FD494'), stem = pick(colors, 1, '#4FAE7B');
  const g = new Geo();
  g.ball(1, { at: [0, SK.b - 0.005, 0.02], s: [0.026, 0.014, 0.026], c: shade(stem, 0.1) }, 10);
  g.taper([[0, SK.b - 0.01, 0.02], [0.004, SK.b + 0.04, 0.02], [-0.004, SK.b + 0.08, 0.026], [0, SK.b + 0.105, 0.03]], t => 0.012 - t * 0.003, { c: { y: [shade(stem, 0.1), stem] }, sway: [0, 0.3] }, 10, 8);
  const top = SK.b + 0.105;
  for (const s of [-1, 1]) {
    g.blade([[0, top, 0.03], [s * 0.05, top + 0.035, 0.03], [s * 0.1, top + 0.05, 0.035], [s * 0.135, top + 0.035, 0.035]], t => 0.035 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06)) + 0.004, 0.01, { c: { y: [shade(leaf, 0.12), lighten(leaf, 0.14)] }, sway: [0.3, 0.55] }, 10, [0, 1, 0.3]);
    g.blade([[s * 0.01, top + 0.012, 0.038], [s * 0.06, top + 0.04, 0.042], [s * 0.11, top + 0.045, 0.045]], () => 0.0035, 0.003, { c: lighten(leaf, 0.3), sway: [0.3, 0.55] }, 6, [0, 1, 0.3]);
  }
  const out = new Geo();
  out.merge(g, { at: [0, -SK.b * 0.3, 0.0], s: 1.3 });
  return { head: out };
});

// ── star antennae ──
def('head', 'hat_antennae', colors => {
  const band = pick(colors, 0, '#E86A9E'), star = pick(colors, 1, '#FFE27A');
  const g = new Geo();
  const path: V3[] = [];
  for (let i = 0; i <= 16; i++) {
    const p = -Math.PI / 2 * 0.92 + (i / 16) * Math.PI * 0.92;
    path.push([Math.sin(p) * (SK.a + 0.012), Math.cos(p) * (SK.b + 0.012), 0]);
  }
  const bandG = new Geo();
  bandG.tube(path, 0.016, { s: [1, 1, 1.3], c: { y: [shade(band, 0.12), band] } }, 32, 8);
  for (const s of [-1, 1]) {
    const p = s * 0.55;
    const base: V3 = [Math.sin(p) * (SK.a + 0.02), Math.cos(p) * (SK.b + 0.02), 0];
    // springy coil, then a star
    const coil: V3[] = [];
    const turns = 3.5, h = 0.13, R = 0.014;
    for (let i = 0; i <= 28; i++) {
      const t = i / 28, a = t * turns * Math.PI * 2;
      coil.push([base[0] + s * 0.05 * t + Math.cos(a) * R, base[1] + t * h, base[2] + Math.sin(a) * R]);
    }
    bandG.tube(coil, 0.0055, { c: shade(band, 0.05), sway: [0.05, 0.5] }, 56, 5);
    bandG.ball(0.014, { at: base, c: band }, 8);
    const tip: V3 = [base[0] + s * 0.05, base[1] + h + 0.04, base[2]];
    bandG.star(0.048, 0.024, { at: tip, rot: [0, 0, -s * 0.2], c: { y: [shade(star, 0.12), lighten(star, 0.2)] }, sway: 0.6, glow: 0.35 });
  }
  g.merge(bandG, { rot: [-0.18, 0, 0] });
  return { head: g };
});

// ── space helmet ──
def('head', 'hat_astro', colors => {
  const shell = pick(colors, 0, '#FDFBFF'), visor = pick(colors, 1, '#7DB6F2'), ant = pick(colors, 2, '#F0606A');
  const g = new Geo();
  const R: V3 = [SK.a + 0.055, SK.b + 0.06, SK.c + 0.05];
  const cy = -0.01;
  // the face opening (direction space) and the bottom cut
  const ox = 0.74, oy0 = -0.16, oyr = 0.6;
  const inHole = (d: THREE.Vector3): boolean => d.z > 0.1 && (d.x / ox) ** 2 + ((d.y - oy0) / oyr) ** 2 < 1;
  const cutY = -0.78;
  const part = { at: [0, cy, 0] as V3, c: { y: [shade(shell, 0.18), shell] as [THREE.Color, string] } };
  openShell(g, R, d => inHole(d) || d.y < cutY, part, shade(shell, 0.3), 34, 22);
  // visor rim around the opening
  const rim: V3[] = [];
  for (let i = 0; i < 40; i++) {
    const t = (i / 40) * Math.PI * 2;
    const dx = Math.cos(t) * ox * 0.985, dy = oy0 + Math.sin(t) * oyr * 0.985;
    const dz = Math.sqrt(Math.max(0.01, 1 - dx * dx - dy * dy));
    rim.push([dx * R[0], cy + dy * R[1], dz * R[2]]);
  }
  g.tube(rim, 0.024, { c: { y: [shade(visor, 0.2), lighten(visor, 0.1)] } }, 60, 8, true);
  // collar ring at the bottom
  const cr = Math.sqrt(1 - cutY * cutY);
  g.tube(ellipse(cy + cutY * R[1], cr * R[0] + 0.005, cr * R[2] + 0.005, 24), 0.03, { c: { y: [shade(visor, 0.2), visor] } }, 32, 8, true);
  // side lights and antenna
  for (const s of [-1, 1]) {
    g.cyl(0.045, 0.05, 0.03, { at: [s * (R[0] - 0.01), cy + 0.02, -0.02], rot: [0, 0, s * Math.PI / 2], c: { y: [shade(visor, 0.15), visor] } }, 16);
    g.ball(0.022, { at: [s * (R[0] + 0.012), cy + 0.02, -0.02], s: [0.6, 1, 1], c: s < 0 ? ant : '#FFE27A', glow: 0.8 }, 10);
  }
  g.tube([[0.12, 0.27, -0.05], [0.15, 0.36, -0.06], [0.17, 0.42, -0.06]], 0.007, { c: shade(shell, 0.3), sway: [0, 0.3] }, 8, 5);
  g.ball(0.026, { at: [0.17, 0.43, -0.06], c: ant, glow: 0.7, sway: 0.3 }, 10);
  // a little star badge
  g.star(0.036, 0.014, { at: [-0.19, 0.2, 0.17], q: qYawUp(-0.8, 0.6), c: ant });
  return { head: g, tuckEars: true };
});

// ── fiesta sombrero ──
def('head', 'hat_sombrero', colors => {
  const hat = pick(colors, 0, '#F7B94C'), emb = pick(colors, 1, '#E86A9E'), tas = pick(colors, 2, '#6FD3D8');
  const g = new Geo();
  // wide brim curling up at the edge
  const brim: [number, number][] = [[0.2, 0.172], [0.3, 0.16], [0.38, 0.162], [0.44, 0.185], [0.485, 0.232], [0.5, 0.262], [0.488, 0.262], [0.43, 0.175], [0.38, 0.15], [0.3, 0.148], [0.2, 0.158]];
  g.lathe(brim, { s: [1, 1, SKZ * 1.04], c: { y: [shade(hat, 0.22), lighten(hat, 0.05)] } }, 36);
  g.ring(0.496, 0.014, { at: [0, 0.264, 0], s: [1, 1, SKZ * 1.04], c: emb }, 40, 6);
  // tall crown with a rounded top
  g.turned([[0.24, 0.155], [0.226, 0.28], [0.19, 0.4], [0.13, 0.47], [0.05, 0.49], [0, 0.492]], { s: [1, 1, SKZ], c: { y: [hat, lighten(hat, 0.15)] } }, 26, 4);
  g.lathe([[0.241, 0.17], [0.24, 0.215], [0.232, 0.235], [0.226, 0.235]], { s: [1, 1, SKZ], c: emb }, 26);
  // embroidery dots: brim ring and crown
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 0.37, x = Math.sin(a) * r, z = Math.cos(a) * r * SKZ * 1.04;
    g.ball(1, { at: [x, 0.163, z], s: [0.02, 0.008, 0.02], c: i % 2 ? emb : tas }, 8);
    const r2 = 0.425, x2 = Math.sin(a + 0.22) * r2, z2 = Math.cos(a + 0.22) * r2 * SKZ * 1.04;
    g.ball(1, { at: [x2, 0.164, z2], s: [0.011, 0.006, 0.011], c: lighten(hat, 0.5) }, 6);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    g.ball(1, { at: [Math.sin(a) * 0.217, 0.32, Math.cos(a) * 0.217 * SKZ], q: qYawUp(a, 0.2), s: [0.022, 0.022, 0.008], c: i % 2 ? emb : tas }, 8);
  }
  // tassels hanging from the brim
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.31;
    const x = Math.sin(a) * 0.494, z = Math.cos(a) * 0.494 * SKZ * 1.04;
    g.cyl(0.004, 0.004, 0.05, { at: [x, 0.235, z], c: tas, sway: 0.3 }, 5);
    g.ball(0.019, { at: [x, 0.205, z], s: [1, 1.25, 1], c: { y: [shade(tas, 0.15), lighten(tas, 0.1)] }, sway: 0.45 }, 8);
  }
  const out = new Geo();
  out.merge(g, { rot: [-0.1, 0, 0.06] });
  return { head: out };
});

// ── winter hat with ear flaps ──
def('head', 'hat_winter', colors => {
  const hat = pick(colors, 0, '#7DB6F2'), edge = pick(colors, 1, '#FFF6E4'), pom = pick(colors, 2, '#FFF6E4');
  const g = new Geo();
  capShell(g, 0.04, 0.018, { c: knit(shade(hat, 0.12), hat, 30, 0.14, 0.04, SK.b) }, 30);
  // two stripes with a row of dots between them
  headBand(g, 0.135, 0.019, 0.009, { c: edge });
  headBand(g, 0.205, 0.016, 0.008, { c: edge });
  for (let i = 0; i < 14; i++) {
    const s = onSkull((i / 14) * Math.PI * 2, 0.17, 0.021);
    g.ball(1, { at: s.at, q: s.q, s: [0.012, 0.012, 0.005], c: edge }, 6);
  }
  headBand(g, 0.06, 0.022, 0.022, { c: { y: [shade(edge, 0.12), edge] } });
  // ear flaps (rounded triangles) with braided ties
  const flap = softPoly([[-0.085, 0.06], [0.085, 0.06], [0, -0.115]], 0.045);
  for (const s of [-1, 1]) {
    const f = onSkull(s * 1.32, -0.02, 0.022);
    g.add(extrudeGeo(flap, 0.026, 0.01), { at: f.at, q: f.q, c: knit(shade(hat, 0.14), hat, 14, 0.14, -0.1, 0.05) });
    const e = onSkull(s * 1.32, -0.02, 0.038);
    g.ball(1, { at: [e.at[0], e.at[1] - 0.005, e.at[2]], q: e.q, s: [0.02, 0.02, 0.006], c: edge }, 8);
    const bx = f.at[0] + s * 0.005, by = f.at[1] - 0.095, bz = f.at[2];
    g.tube([[bx, by + 0.01, bz], [bx + s * 0.004, by - 0.04, bz + 0.01], [bx - s * 0.004, by - 0.08, bz + 0.02]], 0.008, { c: edge, sway: [0.1, 0.3] }, 8, 5);
    pompom(g, [bx - s * 0.004, by - 0.095, bz + 0.02], 0.022, pom, 0.35);
  }
  pompom(g, [0, SK.b + 0.06, -0.01], 0.065, pom);
  return { head: g };
});

// ── shell & pearl tiara ──
def('head', 'hat_tiara', colors => {
  const tiara = pick(colors, 0, '#FFC9A3'), pearl = pick(colors, 1, '#FFF6E4');
  const g = new Geo();
  // band over the head, leaning forward
  const lean = 0.42;
  const pts: V3[] = [];
  for (let i = 0; i <= 18; i++) {
    const p = -Math.PI / 2 * 0.86 + (i / 18) * Math.PI * 0.86;
    pts.push([Math.sin(p) * (SK.a + 0.01), Math.cos(p) * (SK.b + 0.01), 0]);
  }
  const band = new Geo();
  band.tube(pts, 0.013, { c: { y: [shade(tiara, 0.2), tiara] } }, 32, 7);
  // pearls along the band
  for (let i = 1; i < 18; i++) {
    if (Math.abs(i - 9) < 3) continue;
    const p = -Math.PI / 2 * 0.86 + (i / 18) * Math.PI * 0.86;
    band.ball(0.019, { at: [Math.sin(p) * (SK.a + 0.028), Math.cos(p) * (SK.b + 0.026), 0.004], c: { y: [shade(pearl, 0.15), lighten(pearl, 0.4)] } }, 8);
  }
  // centre scallop shell, standing up
  const shellG = new Geo();
  const nRib = 7;
  for (let i = 0; i < nRib; i++) {
    const a = -1.1 + (i / (nRib - 1)) * 2.2;
    shellG.ball(1, { at: [Math.sin(a) * 0.045, Math.cos(a) * 0.045, 0], rot: [0, 0, -a], s: [0.019, 0.05, 0.016], c: { y: [shade(tiara, 0.12), lighten(tiara, 0.25)] } }, 10);
  }
  shellG.ball(1, { at: [0, 0.035, -0.006], s: [0.07, 0.05, 0.014], c: shade(tiara, 0.1) }, 12);
  shellG.ball(1, { at: [0, -0.004, 0.004], s: [0.022, 0.014, 0.014], c: shade(tiara, 0.2) }, 8);
  shellG.ball(0.02, { at: [0, 0.035, 0.022], c: { y: [shade(pearl, 0.1), lighten(pearl, 0.5)] } }, 10);
  band.merge(shellG, { at: [0, SK.b + 0.012, 0.012], s: 1.45 });
  for (const s of [-1, 1]) band.ball(0.024, { at: [s * 0.1, SK.b + 0.0, 0.012], c: { y: [shade(pearl, 0.15), lighten(pearl, 0.45)] } }, 10);
  g.merge(band, { rot: [lean, 0, 0] });
  return { head: g };
});

// ── mushroom cap ──
def('head', 'hat_mushroom', colors => {
  const cap = pick(colors, 0, '#F0606A'), spot = pick(colors, 1, '#FFF6E4');
  const g = new Geo();
  const y0 = 0.1, A = 0.39, B = 0.27, C = 0.37;
  // cap: half ellipsoid with a curled lip
  g.add(new THREE.SphereGeometry(1, 30, 12, 0, Math.PI * 2, 0, Math.PI / 2), { at: [0, y0, 0], s: [A, B, C], c: { y: [shade(cap, 0.12), lighten(cap, 0.08)] } });
  g.tube(ellipse(y0, A - 0.006, C - 0.006, 28), 0.026, { s: [1, 0.9, 1], c: shade(cap, 0.12) }, 40, 8, true);
  // underside with gills
  latheFn(g, [[A - 0.02, y0 - 0.012], [0.33, y0 - 0.006], [0.27, y0 + 0.02]], { c: sectorsY('#FFF0D6', '#EAD3B4', 40, 0.3) }, 40, (v) => { v.z *= C / A; });
  // spots
  const spots: [number, number, number][] = [[0, 0.92, 0.055], [0.85, 0.45, 0.06], [-0.9, 0.5, 0.05], [0.5, 0.15, 0.045], [-0.4, 0.2, 0.05], [1.9, 0.35, 0.055], [-2.0, 0.4, 0.06], [3.1, 0.3, 0.06], [2.6, 0.75, 0.045], [-2.7, 0.8, 0.045], [1.4, 0.78, 0.04], [-1.3, 0.8, 0.045]];
  for (const [yaw, el, r] of spots) {
    const ce = Math.cos(el), se = Math.sin(el);
    const d = new THREE.Vector3(Math.sin(yaw) * ce, se, Math.cos(yaw) * ce);
    const p: V3 = [d.x * A, y0 + d.y * B, d.z * C];
    const n = new THREE.Vector3(d.x / A, d.y / B, d.z / C).normalize();
    g.ball(1, { at: [p[0] + n.x * 0.004, p[1] + n.y * 0.004, p[2] + n.z * 0.004], q: qYawUp(Math.atan2(n.x, n.z), Math.asin(n.y)), s: [r, r * 0.9, 0.012], c: { y: [shade(spot, 0.1), spot] } }, 12);
  }
  const out = new Geo();
  out.merge(g, { rot: [-0.08, 0, 0.07] });
  return { head: out };
});



// ── the midnight hat (Las doce uvas): a velvet top hat, its clock at twelve and a rocket going off behind the ribbon ──
def('head', 'hat_midnight', (colors, sp) => {
  const night = pick(colors, 0, '#3B3F92'), gold = pick(colors, 1, '#F7C85B'), lilac = pick(colors, 2, '#C9B4F4');
  const g = new Geo(), goldP = { y: [shade(gold, 0.2), lighten(gold, 0.22)] as [ColorLike, ColorLike] };
  // the brim, curled up at both sides
  latheFn(g, [[0.12, 0.004], [0.2, 0], [0.236, 0.014], [0.243, 0.027], [0.232, 0.034], [0.196, 0.02], [0.12, 0.022]], { c: { y: [shade(night, 0.2), lighten(night, 0.2)] } }, 40, v => { const k = Math.min(1, Math.max(0, (Math.hypot(v.x, v.z) - 0.15) / 0.09)); v.y += k * k * Math.pow(Math.abs(v.x) / 0.24, 2) * 0.05; v.z *= 0.95; });
  // the tall part, a little wider at the top
  g.turned([[0.138, 0.012], [0.131, 0.05], [0.129, 0.1], [0.136, 0.165], [0.153, 0.226], [0.155, 0.238], [0.146, 0.247], [0.08, 0.243], [0, 0.243]], { c: { y: [shade(night, 0.16), lighten(night, 0.24)], pow: 1.3 } }, 30, 3);
  // stars sewn all over it
  for (const [a, y, r] of [[-0.95, 0.185, 0.02], [-1.75, 0.125, 0.016], [1.95, 0.19, 0.021], [2.75, 0.13, 0.017], [-2.6, 0.19, 0.019], [0.78, 0.21, 0.013]] as const) { const R = 0.13 + Math.max(0, y - 0.1) * 0.17; starAt(g, [Math.sin(a) * (R + 0.004), y, Math.cos(a) * (R + 0.004)], qYawUp(a, -0.14, a * 3), r, gold, 0.45); }
  for (const [a, y] of [[-0.6, 0.145], [-1.3, 0.215], [1.45, 0.14], [2.35, 0.215], [-2.15, 0.13], [3.1, 0.205], [1.1, 0.165]] as const) { const R = 0.132 + Math.max(0, y - 0.1) * 0.17; g.ball(0.0062, { at: [Math.sin(a) * R, y, Math.cos(a) * R], c: '#FFFFFF', glow: 0.5 }, 5); }
  // the ribbon
  g.lathe([[0.134, 0.022], [0.143, 0.026], [0.1405, 0.066], [0.137, 0.07], [0.128, 0.07]], { c: goldP }, 34);
  g.lathe([[0.1425, 0.041], [0.1455, 0.0435], [0.1448, 0.0485], [0.1415, 0.051]], { c: lighten(gold, 0.5) }, 34);
  // the rocket behind it: curled wires with a star or a bead at each tip
  const spray: [number, number, number, string, boolean][] = [[0.95, 0.19, 0.085, gold, true], [0.55, 0.245, 0.03, lilac, false], [1.4, 0.135, 0.13, lilac, true], [0.2, 0.205, -0.05, '#FFFFFF', false], [1.05, 0.275, 0.12, gold, false], [1.75, 0.07, 0.145, gold, false]];
  for (const [dx, dy, dz, c, star] of spray) {
    const from: V3 = [0.122, 0.055, 0.052], to: V3 = [0.13 + dx * 0.085, 0.06 + dy * 0.86, 0.05 + dz * 0.55];
    g.tube([from, [from[0] + (to[0] - from[0]) * 0.3, from[1] + (to[1] - from[1]) * 0.55, from[2] + (to[2] - from[2]) * 0.4], to], 0.0042, { c: lighten(gold, 0.3), sway: 0.25 }, 10, 5);
    if (star) g.star(0.03, 0.013, { at: to, q: qYawUp(0.5, 0.15, dx), c: { y: [shade(c, 0.1), lighten(c, 0.25)] }, glow: 0.5, sway: 0.25 });
    else g.ball(0.0135, { at: to, c: { y: [c, lighten(c, 0.3)] }, glow: 0.45, sway: 0.25 }, 9);
  }
  // the clock at the front, both hands on the twelve
  const q = qYawUp(-0.12, 0.05), at = (x: number, y: number, z: number): V3 => { const v = new THREE.Vector3(x, y, z).applyQuaternion(q); return [v.x - 0.018, v.y + 0.088, v.z + 0.137]; };
  g.ball(1, { at: at(0, 0, 0), q, s: [0.066, 0.066, 0.017], c: goldP }, 24);
  g.ball(1, { at: at(0, 0, 0.007), q, s: [0.054, 0.054, 0.014], c: { y: ['#FFF1C9', '#FFFFFF'] }, glow: 0.3 }, 24);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, r = i % 3 ? 0.0038 : 0.0062; g.ball(r, { at: at(Math.sin(a) * 0.041, Math.cos(a) * 0.041, 0.0165), c: i % 3 ? night : shade(gold, 0.25) }, 6); }
  g.box(0.0075, 0.036, 0.004, { at: at(-0.0016, 0.014, 0.0215), q, c: night }, 0.0015); g.box(0.0105, 0.024, 0.004, { at: at(0.0014, 0.009, 0.0235), q, c: shade(night, 0.12) }, 0.0015);
  g.ball(0.0074, { at: at(0, 0, 0.0245), c: gold }, 8);
  const out = new Geo();
  // (ears that stand close together keep it in front of them, small and jaunty)
  if (earsClose(sp)) out.merge(g, { at: [0.012, 0.226, 0.108], rot: [0.16, 0, -0.1], s: 0.84 }); else out.merge(g, { at: [0.03, 0.212, 0.012], rot: [-0.05, sp === SPECIES_DEFS.unicornio ? -0.62 : 0, -0.17], s: 1.12 }); // (the horn beside the clock)
  return { head: out };
});
