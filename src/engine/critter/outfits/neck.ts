/** Neck slot: bandanas, ties, necklaces (neck space or root space, see ../outfits.ts). */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { col, lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { TORSO_Z } from '../rig';
import { def, ellipse, flowerGeo, lerpY, onTorso, pick, sheet, torsoFront, torsoR } from './fit';

/** A soft collar band around the neck (root space), at root height y. */
function collar(g: Geo, y: number, r: number, c: THREE.Color | string, gap = 0.008): void {
  const rx = torsoR(y) + gap + r * 0.6;
  g.tube(ellipse(y, rx, rx * TORSO_Z, 22), r, { c }, 30, 7, true);
}

/** Point lying on the chest (root space) at lateral x, height y, lifted by `lift`. */
const chest = (x: number, y: number, lift: number): V3 => [x, y, torsoFront(x, y) + lift];

// ── paliacate (bandana) ──
def('neck', 'paliacate', colors => {
  const cloth = pick(colors, 0, '#F0606A'), dots = pick(colors, 1, '#FFF6E4');
  const g = new Geo();
  collar(g, 0.418, 0.02, shade(cloth, 0.1), 0.004);
  // the triangle, a little rounded at the tip
  const w = (y: number): number => { const t = (y - 0.29) / (0.435 - 0.29); return 0.135 * t + 0.012 * Math.sqrt(Math.max(0, 1 - t)) * Math.min(1, t * 8); };
  sheet(g, 0.29, 0.435, y => -w(y), w, 0.012, 0.014, { c: { y: [shade(cloth, 0.14), cloth] } }, { nu: 12, nv: 10, puff: 0.004 });
  // dots and a little border
  const spots: [number, number][] = [[0, 0.33], [-0.04, 0.37], [0.04, 0.37], [0, 0.405], [-0.08, 0.405], [0.08, 0.405], [-0.025, 0.3 + 0.05], [0.025, 0.35]];
  for (const [x, y] of spots.slice(0, 6)) {
    const p = chest(x, y, 0.03);
    g.ball(1, { at: p, rot: [-0.3, x * 3, 0], s: [0.011, 0.011, 0.004], c: dots }, 8);
  }
  for (const [x, y] of [[-0.02, 0.35], [0.02, 0.35], [-0.06, 0.39], [0.06, 0.39], [-0.1, 0.425], [0.1, 0.425]] as [number, number][]) {
    const p = chest(x, y, 0.03);
    g.ball(1, { at: p, rot: [-0.3, x * 3, 0], s: [0.005, 0.005, 0.003], c: dots }, 6);
  }
  // the knot at the side with two little ends
  const k = onTorso(-0.9, 0.42, 0.03);
  g.ball(1, { at: k.at, q: k.q, s: [0.03, 0.026, 0.022], c: shade(cloth, 0.05) }, 10);
  for (const s of [-1, 1]) g.ball(1, { at: [k.at[0] - 0.01 + s * 0.006, k.at[1] - 0.03, k.at[2] + s * 0.01], q: k.q, rot: [0, 0, s * 0.4], s: [0.016, 0.03, 0.008], c: { y: [shade(cloth, 0.12), cloth] } }, 8);
  return { torso: g };
});

// ── bow tie ──
def('neck', 'bowtie', colors => {
  const bow = pick(colors, 0, '#E86A9E'), knot = pick(colors, 1, '#C24E80');
  const g = new Geo();
  collar(g, 0.41, 0.012, shade(bow, 0.15), 0.004);
  const y = 0.395, z = torsoFront(0, y) + 0.022;
  const b = new Geo();
  const grad = { y: [shade(bow, 0.15), lighten(bow, 0.1)] as [THREE.Color, THREE.Color] };
  for (const s of [-1, 1]) {
    b.taper([[s * 0.008, 0, 0], [s * 0.04, 0.004, 0], [s * 0.07, 0.002, 0]], t => 0.012 + 0.03 * Math.pow(t, 0.7), { c: grad, s: [1, 1, 0.55] }, 8, 10, false);
    b.ball(1, { at: [s * 0.07, 0.002, 0], s: [0.016, 0.042, 0.023], c: grad }, 10);
    b.ball(1, { at: [s * 0.04, 0.0, 0.016], s: [0.02, 0.006, 0.004], c: shade(bow, 0.25) }, 6);
  }
  b.ball(1, { s: [0.02, 0.024, 0.017], c: { y: [shade(knot, 0.1), lighten(knot, 0.1)] } }, 10);
  g.merge(b, { at: [0, y, z], rot: [-0.25, 0, 0.04] });
  return { torso: g };
});

// ── tie ──
def('neck', 'tie', colors => {
  const tie = pick(colors, 0, '#7DB6F2'), stripe = pick(colors, 1, '#FFE27A');
  const g = new Geo();
  collar(g, 0.41, 0.012, shade(tie, 0.2), 0.004);
  const a = col(tie), b = col(stripe), out = new THREE.Color();
  const paint = { fn: (p: THREE.Vector3) => { const u = (((p.y + p.x * 0.9) / 0.052) % 1 + 1) % 1; return out.copy(u < 0.36 ? b : a); } };
  const w = (y: number): number => (y > 0.28 ? lerpY(y, 0.28, 0.046, 0.39, 0.026) : 0.046 * Math.sqrt(Math.max(0, (y - 0.236) / 0.044)));
  sheet(g, 0.236, 0.39, y => -w(y), w, 0.012, 0.014, { c: paint }, { nu: 6, nv: 12, puff: 0.004 });
  const y = 0.395;
  g.ball(1, { at: [0, y, torsoFront(0, y) + 0.024], rot: [-0.3, 0, 0], s: [0.03, 0.024, 0.018], c: { y: [shade(tie, 0.12), tie] } }, 10);
  return { torso: g };
});

// ── bead necklace ──
def('neck', 'necklace', colors => {
  const bead = pick(colors, 0, '#C9B4F4'), charm = pick(colors, 1, '#FF9CC0');
  const g = new Geo();
  const n = 22;
  let bottom: V3 = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const f = Math.pow((1 + Math.cos(a)) / 2, 1.6);
    const y = 0.428 - 0.07 * f;
    const r = torsoR(y) + 0.02;
    const at: V3 = [Math.sin(a) * r, y, Math.cos(a) * r * TORSO_Z];
    if (i === 0) bottom = at;
    const c = i % 2 ? bead : lighten(bead, 0.45);
    g.ball(i % 2 ? 0.015 : 0.012, { at, c: { y: [shade(c, 0.12), c] } }, 7);
  }
  // heart charm
  g.heart(0.06, 0.018, { at: [0, bottom[1] - 0.04, bottom[2] + 0.008], rot: [-0.32, 0, 0], c: { y: [shade(charm, 0.15), lighten(charm, 0.12)] } });
  g.ball(0.009, { at: [0, bottom[1] - 0.012, bottom[2] + 0.004], c: lighten(bead, 0.3) }, 6);
  g.ball(0.006, { at: [-0.012, bottom[1] - 0.03, bottom[2] + 0.02], c: '#FFFFFF', glow: 0.3 }, 6);
  return { torso: g };
});

// ── medal ──
def('neck', 'medal', colors => {
  const ribbon = pick(colors, 0, '#7DB6F2'), gold = pick(colors, 1, '#FFD45E');
  const g = new Geo();
  collar(g, 0.415, 0.011, shade(ribbon, 0.1), 0.006);
  for (const s of [-1, 1]) {
    const xa = (y: number): number => s * lerpY(y, 0.295, -0.004, 0.43, 0.07), xb = (y: number): number => s * lerpY(y, 0.295, 0.03, 0.43, 0.108);
    sheet(g, 0.295, 0.43, s < 0 ? xb : xa, s < 0 ? xa : xb, 0.008, 0.012, { c: { y: [shade(ribbon, 0.12), ribbon] } }, { nu: 4, nv: 10 });
  }
  const y = 0.275, z = torsoFront(0, y) + 0.032;
  const m = new Geo();
  m.cyl(0.05, 0.05, 0.016, { rot: [Math.PI / 2, 0, 0], c: { y: [shade(gold, 0.2), lighten(gold, 0.15)] } }, 22);
  m.ring(0.05, 0.008, { rot: [Math.PI / 2, 0, 0], c: lighten(gold, 0.1) }, 22, 6);
  m.star(0.03, 0.01, { at: [0, 0, 0.01], c: { y: [shade(gold, 0.1), lighten(gold, 0.35)] } });
  m.ball(0.007, { at: [-0.022, 0.024, 0.012], c: '#FFFFFF', glow: 0.3 }, 6);
  m.box(0.03, 0.02, 0.012, { at: [0, 0.055, -0.002], c: shade(gold, 0.15) }, 0.005);
  g.merge(m, { at: [0, y, z], rot: [-0.12, 0, 0.05] });
  return { torso: g };
});

// ── collar with a jingle bell ──
def('neck', 'bell', colors => {
  const band = pick(colors, 0, '#F0606A'), bell = pick(colors, 1, '#FFD45E');
  const g = new Geo();
  collar(g, 0.412, 0.018, shade(band, 0.05), 0.004);
  const y = 0.37, z = torsoFront(0, y) + 0.042;
  const b = new Geo();
  b.ball(0.04, { c: { y: [shade(bell, 0.22), lighten(bell, 0.2)] } }, 16);
  b.ring(0.0405, 0.005, { c: shade(bell, 0.2) }, 20, 5);
  b.capsule(0.006, 0.026, { at: [0, -0.02, 0.036], rot: [0.5, 0, Math.PI / 2], c: shade(bell, 0.45) }, 6);
  b.ball(0.008, { at: [0, -0.012, 0.038], c: shade(bell, 0.45) }, 6);
  b.hoop(0.012, 0.005, { at: [0, 0.045, 0], c: shade(bell, 0.1) }, 10, 5);
  b.ball(0.008, { at: [-0.014, 0.02, 0.032], c: '#FFFFFF', glow: 0.3 }, 6);
  g.merge(b, { at: [0, y, z + 0.008], s: 1.25 });
  return { torso: g };
});

// ── flower lei ──
def('neck', 'lei', colors => {
  const f1 = pick(colors, 0, '#FF9CC0'), f2 = pick(colors, 1, '#FFE27A');
  const g = new Geo();
  const fl = flowerGeo(5, 15, 4, 0.3, 0.32);
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const f = Math.pow((1 + Math.cos(a)) / 2, 1.4);
    const y = 0.425 - 0.09 * f;
    const p = onTorso(a, y, 0.032);
    const c = i % 2 ? f2 : f1;
    const q = p.q.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, 0, i * 1.3)));
    g.add(fl.clone(), { at: p.at, q, s: 0.056, c: { y: [shade(c, 0.12), lighten(c, 0.12)] } });
    const n2 = new THREE.Vector3(0, 0, 1).applyQuaternion(q).multiplyScalar(0.012);
    g.ball(0.013, { at: [p.at[0] + n2.x, p.at[1] + n2.y, p.at[2] + n2.z], c: i % 2 ? '#FF9E8A' : '#FFF6E4' }, 5);
  }
  fl.dispose();
  return { torso: g };
});

// a shawl of overlapping leaves over the shoulders, closed with a berry (leaves the tail in view)
def('neck', 'leaf_shawl', colors => {
  const leaf = pick(colors, 0, '#74C98A'), light = pick(colors, 1, '#B7E89A'), berry = pick(colors, 2, '#D9568A');
  const g = new Geo();
  const on = (a: number, r: number, y: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r * TORSO_Z];
  const row = (n: number, off: number, neck: [number, number], mid: [number, number], tip: [number, number], w: number, tint: (i: number) => ColorLike): void => {
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * Math.PI * 2, out: V3 = [Math.sin(a) * 0.75, 0.66, Math.cos(a) * 0.75];
      const path: V3[] = [on(a, ...neck), on(a, ...mid), on(a, ...tip)];
      g.blade(path, t => 0.012 + w * Math.pow(Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)), 0.72), 0.0085, { c: { y: [lighten(tint(i), 0.12), shade(tint(i), 0.14)] }, sway: [0.25, 0] }, 12, out);
      g.tube(path.map((p, k): V3 => [p[0] + out[0] * 0.0095, p[1] + out[1] * 0.0095 - (k === 2 ? 0.004 : 0), p[2] + out[2] * 0.0095]), 0.0032, { c: lighten(tint(i), 0.4), sway: [0.25, 0] }, 8, 4);
    }
  };
  row(9, Math.PI / 9, [0.118, 0.452], [0.2, 0.402], [0.254, 0.312], 0.074, () => leaf);
  row(8, 0, [0.112, 0.462], [0.168, 0.428], [0.208, 0.366], 0.058, i => (i % 2 ? light : mix(light, leaf, 0.35)));
  // the berry that closes it, on two tiny leaves
  const z = torsoFront(0, 0.43) + 0.05;
  for (const s of [-1, 1]) g.ball(1, { at: [s * 0.036, 0.432, z - 0.004], rot: [-0.4, 0, s * -1.1], s: [0.016, 0.036, 0.009], c: shade(leaf, 0.2) }, 8);
  g.ball(0.021, { at: [0, 0.43, z], c: shade(berry, 0.25) }, 8);
  for (let i = 0; i < 11; i++) {
    const y = 1 - (i + 0.5) / 5.5, a = i * 2.4, k = Math.sqrt(Math.max(0, 1 - y * y));
    g.ball(0.0115, { at: [Math.cos(a) * k * 0.019, 0.43 + y * 0.021, z + Math.sin(a) * k * 0.019], c: i % 3 ? berry : lighten(berry, 0.25) }, 6);
  }
  return { torso: g };
});
