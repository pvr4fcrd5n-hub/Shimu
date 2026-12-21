/** Hand slot: held items (grip at the origin, +y up; held in the right paw, at -x). */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { col, lighten, shade } from '../../kit/palette';
import { def, flowerGeo, latheFn, pick, sectorsY, softPoly, extrudeGeo } from './fit';

/** Lean an item (built upright) a little away from the head: top toward -x. */
function lean(g: Geo, z = 0.12, x = 0): Geo {
  const out = new Geo();
  out.merge(g, { rot: [x, 0, z] });
  return out;
}

// ── star wand ──
// a bubble wand: a twisted stick, a heart-shaped loop with a film of soap, bubbles that just left it
def('hand', 'bubble_wand', colors => {
  const stick = pick(colors, 0, '#C9B4F4'), soap = pick(colors, 1, '#9BE7F0');
  const g = new Geo();
  const a = col(stick), b = col('#FFFFFF');
  g.capsule(0.0125, 0.22, { at: [0, 0.07, 0], c: { fn: p => ((p.y * 26 + Math.atan2(p.x, p.z) / 6.28 + 100) % 1 < 0.42 ? b : a) } }, 12);
  g.ball(0.02, { at: [0, -0.05, 0], c: shade(stick, 0.14) }, 8);
  const heart: V3[] = [];
  for (let i = 0; i <= 28; i++) {
    const t = (i / 28) * Math.PI * 2, x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    heart.push([x * 0.0052, 0.27 + y * 0.0052, 0]);
  }
  g.tube(heart, 0.0115, { c: { y: [shade(stick, 0.06), lighten(stick, 0.2)] } }, 60, 7);
  g.ball(1, { at: [0, 0.275, 0], s: [0.066, 0.062, 0.006], c: { y: [lighten(soap, 0.35), lighten('#FFB3D9', 0.2)] }, glow: 0.35 }, 14);
  g.ball(1, { at: [-0.026, 0.3, 0.006], rot: [0, 0, 0.5], s: [0.008, 0.02, 0.003], c: '#FFFFFF', glow: 0.8 }, 6);
  for (const [x, y, r] of [[0.105, 0.36, 0.03], [0.06, 0.42, 0.019], [-0.09, 0.4, 0.023]] as V3[]) {
    g.ball(r, { at: [x, y, 0.012], c: { y: [lighten(soap, 0.2), lighten('#FFB3D9', 0.45)] }, glow: 0.4, sway: 0.5 }, 12);
    g.ball(r * 0.26, { at: [x - r * 0.36, y + r * 0.42, 0.012 + r * 0.78], c: '#FFFFFF', glow: 0.8, sway: 0.5 }, 6);
  }
  return { hand: lean(g, 0.3), hold: 'front' };
});

def('hand', 'wand_star', colors => {
  const star = pick(colors, 0, '#FFE27A'), stick = pick(colors, 1, '#C9B4F4');
  const g = new Geo();
  const a = col(stick), b = col('#FFFFFF');
  g.capsule(0.012, 0.25, { at: [0, 0.09, 0], c: { fn: p => ((p.y * 30 + 100) % 2 < 0.7 ? b : a) } }, 10);
  g.star(0.072, 0.036, { at: [0, 0.27, 0], rot: [0, 0, 0.12], c: { y: [shade(star, 0.08), lighten(star, 0.25)] }, glow: 0.7 });
  g.ball(0.012, { at: [-0.022, 0.29, 0.02], c: '#FFFFFF', glow: 0.8 }, 6);
  // ribbons under the star
  for (const s of [-1, 1]) g.blade([[0, 0.215, 0.006], [s * 0.03, 0.18, 0.012], [s * 0.045, 0.13, 0.01], [s * 0.04, 0.09, 0.006]], t => 0.011 - t * 0.004, 0.004, { c: s < 0 ? '#FF9CC0' : '#A8DDF5', sway: [0.2, 0.6] }, 8, [0, 0, 1]);
  // floating sparkles
  for (const [x, y, r] of [[0.07, 0.33, 0.012], [-0.08, 0.24, 0.01], [0.05, 0.2, 0.008]] as V3[]) g.ball(r, { at: [x, y, 0.01], c: lighten(star, 0.4), glow: 0.9, sway: 0.4 }, 6);
  return { hand: lean(g, 0.32), hold: 'front' };
});

// ── big flower ──
def('hand', 'flower', colors => {
  const petals = pick(colors, 0, '#FF9CC0'), centre = pick(colors, 1, '#FFE27A');
  const g = new Geo();
  const stem = '#4FAE7B';
  g.taper([[0, -0.04, 0], [0.004, 0.06, 0], [-0.006, 0.15, 0.005], [-0.01, 0.22, 0.012]], t => 0.011 - t * 0.003, { c: { y: [shade(stem, 0.1), stem] }, sway: [0, 0.2] }, 10, 7);
  g.blade([[0.0, 0.08, 0.0], [0.04, 0.11, 0.01], [0.075, 0.12, 0.012]], t => 0.024 * Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05)), 0.006, { c: { y: [shade('#7FD494', 0.12), '#7FD494'] }, sway: 0.25 }, 8, [0, 1, 0.4]);
  g.add(flowerGeo(5, 20, 6, 0.32, 0.3), { at: [-0.012, 0.25, 0.016], rot: [-0.35, 0, 0.2], s: 0.09, c: { y: [shade(petals, 0.15), lighten(petals, 0.12)] }, sway: 0.3 });
  g.add(flowerGeo(5, 15, 4, 0.2, 0.3), { at: [-0.012, 0.252, 0.03], rot: [-0.35, 0, 0.83], s: 0.055, c: lighten(petals, 0.35), sway: 0.3 });
  g.ball(1, { at: [-0.012, 0.255, 0.044], rot: [-0.35, 0, 0], s: [0.026, 0.026, 0.016], c: { y: [shade(centre, 0.15), lighten(centre, 0.1)] }, sway: 0.3 }, 12);
  return { hand: lean(g, 0.3), hold: 'front' };
});

// ── umbrella ──
def('hand', 'umbrella', colors => {
  const canopy = pick(colors, 0, '#FF9E8A'), gores = pick(colors, 1, '#FFF6E4');
  const u = new Geo();
  const L = 0.93, ribs = 8;
  u.cyl(0.011, 0.011, L + 0.1, { at: [0, L / 2 - 0.05, 0], c: '#9A6B4F' }, 8);
  // J handle under the grip
  const hook: V3[] = [[0, -0.04, 0], [0, -0.09, 0], [0.012, -0.125, 0], [0.04, -0.135, 0], [0.062, -0.115, 0], [0.064, -0.09, 0]];
  u.tube(hook, 0.015, { c: shade(canopy, 0.3) }, 16, 7);
  u.ball(0.015, { at: [0.064, -0.09, 0], c: shade(canopy, 0.3) }, 8);
  // scalloped canopy with alternating gores, and a lining underneath
  const prof: [number, number][] = [[0.43, 0], [0.4, 0.07], [0.32, 0.15], [0.2, 0.21], [0.08, 0.235], [0, 0.24]];
  const scallop = (v: THREE.Vector3, phi: number, t: number): void => { v.y += (1 - t) * (1 - t) * 0.04 * (1 - Math.abs(Math.cos((phi * ribs) / 2))); };
  latheFn(u, prof, { at: [0, L - 0.05, 0], c: sectorsY(canopy, gores, ribs, 0.5, 0.25) }, 48, scallop);
  latheFn(u, prof.map(([r, y]) => [r - 0.004, y - 0.008] as [number, number]).reverse(), { at: [0, L - 0.05, 0], c: lighten(canopy, 0.35) }, 48, (v, phi, t) => scallop(v, phi, 1 - t));
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * Math.PI * 2;
    u.ball(0.014, { at: [Math.sin(a) * 0.43, L - 0.05, Math.cos(a) * 0.43], c: shade(canopy, 0.25) }, 6);
  }
  u.cyl(0.006, 0.016, 0.06, { at: [0, L + 0.21, 0], c: shade(canopy, 0.3) }, 8);
  u.ball(0.018, { at: [0, L + 0.245, 0], c: shade(canopy, 0.3) }, 8);
  // tilt the canopy over the head (the hand is to the right of the body, at -x)
  return { hand: lean(u, -0.24, -0.05), hold: 'low' };
});

// ── butterfly net ──
def('hand', 'net', colors => {
  const hoop = pick(colors, 0, '#FFAA5C'), net = pick(colors, 1, '#FDFBFF');
  const g = new Geo();
  g.cyl(0.012, 0.012, 0.68, { at: [0, 0.27, 0], c: { y: ['#8A5E45', '#C9976B'] } }, 8);
  g.capsule(0.017, 0.07, { at: [0, -0.02, 0], c: hoop }, 8);
  const top: V3 = [0, 0.7, 0];
  const R = 0.11;
  const head = new Geo();
  head.ring(R, 0.012, { c: hoop }, 24, 7);
  latheFn(head, [[0, -0.2], [0.04, -0.19], [0.08, -0.15], [0.104, -0.08], [R, 0]], { c: sectorsY(lighten(net, 0.1), shade(net, 0.12), 14, 0.35) }, 28, (v, _phi, t) => { v.z -= (1 - t) * 0.04; });
  head.cyl(0.012, 0.012, 0.05, { at: [0, 0, -R - 0.012], rot: [Math.PI / 2, 0, 0], c: hoop }, 6);
  g.merge(head, { at: [top[0], top[1], top[2] + R + 0.01], rot: [0.55, 0, 0] });
  return { hand: lean(g, 0.26), hold: 'low' };
});

// ── watering can ──
def('hand', 'watering_can', colors => {
  const can = pick(colors, 0, '#6FD3D8'), det = pick(colors, 1, '#FFE27A');
  const g = new Geo();
  const body = { y: [shade(can, 0.2), lighten(can, 0.1)] as [THREE.Color, THREE.Color] };
  g.turned([[0, -0.2], [0.07, -0.2], [0.082, -0.18], [0.084, -0.12], [0.078, -0.085], [0.05, -0.068], [0, -0.064]], { c: body }, 20, 4);
  g.ring(0.084, 0.01, { at: [0, -0.15, 0], c: det }, 20, 6);
  // handle arching over the top (the grip)
  g.tube([[0, -0.072, -0.06], [0, -0.01, -0.05], [0, 0.012, 0], [0, -0.01, 0.045], [0, -0.07, 0.05]], 0.013, { c: shade(can, 0.15) }, 18, 7);
  // spout with a rose
  g.taper([[0, -0.17, 0.07], [0, -0.13, 0.13], [0, -0.09, 0.18]], t => 0.018 - t * 0.006, { c: body }, 10, 8);
  g.cyl(0.032, 0.014, 0.03, { at: [0, -0.08, 0.195], rot: [0.7, 0, 0], c: det }, 12);
  g.ball(1, { at: [0, -0.07, 0.206], rot: [0.7, 0, 0], s: [0.032, 0.006, 0.032], c: lighten(det, 0.3) }, 10);
  // a flower on the side
  for (const s of [-1, 1]) {
    g.add(flowerGeo(5, 15, 4, 0.1, 0.3), { at: [s * 0.084, -0.12, 0], rot: [0, s * Math.PI / 2, 0], s: 0.03, c: det });
    g.ball(0.008, { at: [s * 0.09, -0.12, 0], c: '#FFFFFF' }, 6);
  }
  return { hand: g, hold: 'front' };
});

// ── lollipop ──
def('hand', 'lollipop', colors => {
  const candy = pick(colors, 0, '#FF9CC0'), swirl = pick(colors, 1, '#FFFFFF');
  const g = new Geo();
  g.cyl(0.009, 0.009, 0.22, { at: [0, 0.07, 0], c: '#FFF6E4' }, 8);
  const a = col(candy), b = col(swirl);
  g.ball(1, {
    at: [0, 0.24, 0], s: [0.088, 0.088, 0.03],
    c: { fn: p => { const r = Math.hypot(p.x, p.y); const u = ((Math.atan2(p.y, p.x) / (Math.PI * 2)) * 2 + r * 2.4 + 10) % 1; return u < 0.5 ? b : a; } },
  }, 40);
  g.ball(1, { at: [-0.035, 0.27, 0.026], rot: [0, 0, 0.7], s: [0.014, 0.008, 0.004], c: '#FFFFFF', glow: 0.3 }, 8);
  // a little bow on the stick
  for (const s of [-1, 1]) g.ball(1, { at: [s * 0.02, 0.15, 0.004], rot: [0, 0, s * 0.4], s: [0.02, 0.013, 0.01], c: lighten(candy, 0.1) }, 8);
  g.ball(0.009, { at: [0, 0.15, 0.006], c: shade(candy, 0.1) }, 6);
  return { hand: lean(g, 0.32), hold: 'front' };
});

// ── pinwheel ──
def('hand', 'pinwheel', colors => {
  const c1 = pick(colors, 0, '#7DB6F2'), c2 = pick(colors, 1, '#FFE27A');
  const g = new Geo();
  g.cyl(0.009, 0.009, 0.28, { at: [0, 0.1, 0], c: { y: ['#8A5E45', '#C9976B'] } }, 8);
  const wheel = new Geo();
  const blade = softPoly([[0, 0], [0.1, 0.0], [0.0, 0.1]], 0.012);
  for (let i = 0; i < 4; i++) {
    const c = i % 2 ? c2 : c1;
    const b = new Geo();
    b.add(extrudeGeo(blade, 0.008, 0.003, 4), { rot: [0.5, -0.25, 0], c: { y: [shade(c, 0.15), lighten(c, 0.1)] } });
    wheel.merge(b, { rot: [0, 0, (i * Math.PI) / 2] });
  }
  wheel.ball(0.018, { at: [0, 0, 0.012], c: '#F0606A' }, 10);
  g.merge(wheel, { at: [0, 0.25, 0.02], rot: [0, 0, 0.3] });
  return { hand: lean(g, 0.32), hold: 'front' };
});

// ── glowing lantern ──
def('hand', 'lantern', colors => {
  const frame = pick(colors, 0, '#E86A9E'), light = pick(colors, 1, '#FFE27A');
  const g = new Geo();
  g.cyl(0.01, 0.01, 0.06, { at: [0, 0.0, 0], rot: [0, 0, Math.PI / 2], c: '#8A5E45' }, 8);
  g.tube([[0, 0, 0], [0, -0.04, 0], [0, -0.07, 0]], 0.004, { c: shade(frame, 0.3), sway: 0.1 }, 6, 4);
  const cy = -0.15;
  g.ball(1, { at: [0, cy, 0], s: [0.078, 0.088, 0.078], c: { fn: (() => { const a = col(light), b = col(lighten(light, 0.35)); return (p: THREE.Vector3) => (Math.cos(Math.atan2(p.x, p.z) * 10) > 0.6 ? a : b); })() }, glow: 1, sway: 0.15 }, 30);
  g.cyl(0.042, 0.05, 0.022, { at: [0, cy + 0.088, 0], c: { y: [shade(frame, 0.15), frame] }, sway: 0.12 }, 14);
  g.cyl(0.05, 0.042, 0.022, { at: [0, cy - 0.088, 0], c: { y: [shade(frame, 0.2), frame] }, sway: 0.18 }, 14);
  g.ring(0.03, 0.005, { at: [0, cy + 0.1, 0], c: shade(frame, 0.3), sway: 0.12 }, 10, 4);
  g.tube([[0, cy - 0.1, 0], [0, cy - 0.13, 0.004]], 0.006, { c: frame, sway: 0.3 }, 4, 4);
  g.cone(0.016, 0.05, { at: [0, cy - 0.15, 0.004], rot: [Math.PI, 0, 0], c: frame, sway: 0.35 }, 8);
  return { hand: g, hold: 'up' };
});

// ── maraca ──
def('hand', 'maraca', colors => {
  const m = pick(colors, 0, '#F0606A'), stripes = pick(colors, 1, '#FFE27A');
  const g = new Geo();
  g.taper([[0, -0.05, 0], [0, 0.02, 0], [0, 0.07, 0]], t => 0.017 - t * 0.004, { c: { y: [shade(m, 0.3), shade(m, 0.1)] } }, 6, 8);
  g.ring(0.018, 0.008, { at: [0, 0.07, 0], c: stripes }, 12, 5);
  const cy = 0.14;
  g.ball(1, { at: [0, cy, 0], s: [0.07, 0.078, 0.07], c: { y: [shade(m, 0.15), lighten(m, 0.1)] } }, 20);
  for (const [dy, r] of [[-0.03, 0.066], [0.0, 0.071], [0.03, 0.066]] as [number, number][]) g.ring(r, 0.0075, { at: [0, cy + dy, 0], c: dy === 0 ? '#7FD494' : stripes }, 24, 5);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    g.ball(0.008, { at: [Math.sin(a) * 0.05, cy + 0.052, Math.cos(a) * 0.05], c: '#FFFFFF' }, 6);
  }
  return { hand: lean(g, 0.25), hold: 'front' };
});

// ── book ──
def('hand', 'book', colors => {
  const cover = pick(colors, 0, '#7DB6F2'), det = pick(colors, 1, '#FFE27A');
  const b = new Geo();
  const W = 0.15, H = 0.19, D = 0.045;
  b.box(W - 0.01, H - 0.012, D - 0.012, { c: '#FFF6E4' }, 0.006);
  for (const s of [-1, 1]) b.box(W, H, 0.01, { at: [0, 0, s * (D / 2 - 0.004)], c: { y: [shade(cover, 0.12), cover] } }, 0.005);
  b.box(0.02, H, D, { at: [-W / 2 + 0.006, 0, 0], c: shade(cover, 0.2) }, 0.009);
  // cover art: a label and a star
  b.box(0.09, 0.04, 0.006, { at: [0.008, 0.05, D / 2 + 0.002], c: lighten(det, 0.4) }, 0.004);
  b.star(0.03, 0.008, { at: [0.008, -0.025, D / 2 + 0.003], c: det });
  for (const y of [0.056, 0.044]) b.box(0.06, 0.004, 0.004, { at: [0.008, y, D / 2 + 0.006], c: shade(cover, 0.3) }, 0.0015);
  // bookmark ribbon
  b.blade([[0.03, H / 2 - 0.004, 0], [0.034, H / 2 + 0.01, 0.004], [0.036, H / 2 - 0.03, 0.03]], () => 0.007, 0.002, { c: '#F0606A', sway: 0.3 }, 6, [0, 0, 1]);
  const g = new Geo();
  g.merge(b, { at: [0.0, 0.085, 0.02], rot: [-0.2, 0.25, 0.06] });
  return { hand: g, hold: 'front' };
});

// ── ice cream cone ──
def('hand', 'ice_cream', colors => {
  const s1 = pick(colors, 0, '#FF9CC0'), s2 = pick(colors, 1, '#FFF6E4');
  const g = new Geo();
  const wa = col('#F2C27E'), wb = col('#D9A05E');
  const prof: [number, number][] = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; prof.push([0.004 + 0.048 * t, -0.08 + 0.15 * t]); }
  latheFn(g, prof, { c: { fn: p => { const a = Math.atan2(p.x, p.z) / (Math.PI * 2) * 12; const u = ((a + p.y * 40) % 1 + 1) % 1, v = ((a - p.y * 40) % 1 + 1) % 1; return u < 0.22 || v < 0.22 ? wb : wa; } } }, 24, () => {});
  g.ring(0.053, 0.009, { at: [0, 0.07, 0], c: wb }, 16, 5);
  const sc = (c: string): { y: [THREE.Color, THREE.Color] } => ({ y: [shade(c, 0.14), lighten(c, 0.12)] });
  g.ball(0.06, { at: [0, 0.11, 0], s: [1, 0.9, 1], c: sc(s1) }, 16);
  // drips around the first scoop
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    g.ball(1, { at: [Math.sin(a) * 0.052, 0.082 - (i % 3) * 0.008, Math.cos(a) * 0.052], s: [0.018, 0.024 + (i % 2) * 0.01, 0.018], c: shade(s1, 0.05) }, 8);
  }
  g.ball(0.052, { at: [0.004, 0.18, 0.004], s: [1, 0.92, 1], c: sc(s2) }, 16);
  // cherry and sprinkles
  g.ball(0.02, { at: [0.008, 0.238, 0.01], c: { y: ['#C8404E', '#F0606A'] } }, 10);
  g.tube([[0.008, 0.255, 0.01], [0.014, 0.275, 0.006], [0.026, 0.285, 0.0]], 0.003, { c: '#4FAE7B' }, 5, 3);
  const spr = ['#7DB6F2', '#FFE27A', '#7FD494', '#E86A9E'];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39, e = 0.35 + (i % 3) * 0.25;
    const d = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    g.capsule(0.004, 0.01, { at: [0.004 + d.x * 0.052, 0.18 + d.y * 0.048, 0.004 + d.z * 0.052], rot: [a, e, i], c: spr[i % 4] }, 4);
  }
  return { hand: lean(g, 0.28), hold: 'front' };
});
