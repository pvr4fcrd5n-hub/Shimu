/** The other seven planets, all eight in a rainbow, their ways round the Sun, a rocket and a little robot. Their sizes and distances are for looking at, not for measuring (the film says so). */
import * as THREE from 'three';
import type { Geo, Paint, V3 } from '../../kit/geo';
import { TAU, clamp01, hash01, lerp } from '../../kit/math';
import { lighten, shade, type ColorLike } from '../../kit/palette';
import { HALO, LIT, band } from '../lunaria/kit';
import { WHITE, type PaperThing, type PropPainter } from '../paperKit';
import { EARTH, SUN } from './skyBodies';
import { bands, crater, flecks, globe, num, rimCard, shine, spot, turnTo, wash, type GlobeMat, type Skin } from './skyKit';

// ───────────────────────────── their skins ─────────────────────────────

const mercury: Skin = (c, w, h) => {
  wash(c, w, h, ['#B9A79E', '#D8C4B2', '#C9B4A4', '#B09C96']); flecks(c, w, h, 260, ['#A08C88', '#EAD9C8'], 2, w / 200);
  for (let i = 0; i < 60; i++) crater(c, w, h, -180 + ((i * 137.5) % 360), -66 + ((i * 47.3) % 132), 3 + ((i * 7) % 5) * 2.1, i % 3 ? '#A89088' : '#96807E', '#EFE0CE');
};
const venus: Skin = (c, w, h) => {
  bands(c, w, h, [[90, '#F3D9A0'], [60, '#F7C978'], [38, '#FCE2A6'], [18, '#F2B866'], [2, '#FBD991'], [-18, '#EFAE5E'], [-36, '#FAE0A8'], [-58, '#F1C27C']], 6);
  c.lineCap = 'round';
  for (let i = 0; i < 30; i++) { const x = ((i * 0.618) % 1) * w, y = h * (0.12 + 0.76 * ((i * 0.377) % 1)), l = w * (0.06 + 0.08 * hash01(i)); c.strokeStyle = i % 2 ? 'rgba(255,246,214,0.75)' : 'rgba(222,140,64,0.35)'; c.lineWidth = h * 0.018; c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + l * 0.3, y - h * 0.05, x + l * 0.6, y + h * 0.05, x + l, y); c.stroke(); }
};
const mars: Skin = (c, w, h) => {
  wash(c, w, h, ['#F2906A', '#E2694A', '#D95C40', '#E2694A', '#EE8A66']); flecks(c, w, h, 260, ['#C04A38', '#F5A27E'], 7, w / 180);
  for (const [lon, lat, r, f] of [[-70, 8, 24, 0.5], [-110, -20, 16, 0.6], [30, -12, 26, 0.45], [100, 20, 22, 0.5], [160, -24, 20, 0.6], [-20, 34, 16, 0.5]] as const) spot(c, w, h, lon, lat, r, 'rgba(158,58,52,0.45)', f);
  // the long canyon and the tallest mountain of all
  c.lineCap = 'round'; c.strokeStyle = '#8E3430'; c.lineWidth = h * 0.024; c.beginPath(); c.moveTo(w * 0.25, h * 0.545); c.bezierCurveTo(w * 0.29, h * 0.56, w * 0.33, h * 0.52, w * 0.39, h * 0.55); c.stroke();
  crater(c, w, h, -134, 19, 9, '#C8543C', '#FFB792');
  for (let i = 0; i < 18; i++) crater(c, w, h, -180 + ((i * 137.5) % 360), -50 + ((i * 41.3) % 100), 2.4 + (i % 4), '#C04A38', '#F7AE8A');
  c.fillStyle = '#FFFDFA'; c.beginPath(); c.moveTo(0, 0); for (let x = 0; x <= w; x += 6) c.lineTo(x, h * (0.075 + 0.014 * Math.sin((x / w) * TAU * 6))); c.lineTo(w, 0); c.fill();
  c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 6) c.lineTo(x, h * (0.94 + 0.01 * Math.sin((x / w) * TAU * 5))); c.lineTo(w, h); c.fill();
};
const jupiter: Skin = (c, w, h) => {
  bands(c, w, h, [[90, '#D9B596'], [62, '#EBD0AE'], [46, '#C98E68'], [36, '#FBEBD0'], [22, '#B8704E'], [8, '#FFF3DC'], [-7, '#C27A54'], [-20, '#F6DDB8'], [-33, '#D7A078'], [-44, '#F0D6B2'], [-60, '#C99C80']], 1.6);
  c.lineCap = 'round';
  for (let i = 0; i < 46; i++) { const x = ((i * 0.618) % 1) * w, y = h * (0.18 + 0.64 * ((i * 0.377) % 1)), l = w * (0.03 + 0.05 * hash01(i)); c.strokeStyle = i % 2 ? 'rgba(255,250,235,0.6)' : 'rgba(150,80,56,0.4)'; c.lineWidth = h * 0.011; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y + h * 0.018 * (i % 3 - 1), x + l, y); c.stroke(); }
  // the great red storm: a whirl inside another
  for (const [r, f] of [[17, '#FFF0D8'], [14.6, '#E8553C'], [11, '#F2805C'], [7.6, '#D8442E'], [4, '#F59A72']] as const) spot(c, w, h, -90, -21, r, f, 0.56);
};
const saturn: Skin = (c, w, h) => bands(c, w, h, [[90, '#D8B878'], [66, '#EBCF92'], [48, '#F7E2AE'], [30, '#E6C382'], [16, '#FBEBC0'], [0, '#EFD196'], [-16, '#F9E5B4'], [-34, '#E2BE7E'], [-54, '#F0D8A0'], [-70, '#D4B272']], 0.7);
const uranus: Skin = (c, w, h) => bands(c, w, h, [[90, '#E6FFFB'], [64, '#BDF2EE'], [40, '#97E4E4'], [16, '#83D8DE'], [-12, '#97E4E4'], [-38, '#74CCD8'], [-62, '#A6EAE8']], 0.8);
const neptune: Skin = (c, w, h) => {
  bands(c, w, h, [[90, '#3E63D8'], [58, '#4C7CEC'], [34, '#3560D0'], [12, '#5890F4'], [-10, '#3A66DA'], [-32, '#4F84F0'], [-56, '#2F55C0']], 2);
  spot(c, w, h, -84, -20, 13, '#2443A4', 0.5); spot(c, w, h, -84, -20, 8.4, '#1D388E', 0.5);
  c.lineCap = 'round'; for (let i = 0; i < 34; i++) { const x = ((i * 0.618) % 1) * w, y = h * (0.16 + 0.68 * ((i * 0.377) % 1)), l = w * (0.05 + 0.07 * hash01(i)); c.strokeStyle = 'rgba(236,246,255,0.8)'; c.lineWidth = h * 0.012; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - h * 0.02, x + l, y); c.stroke(); }
};
const pluto: Skin = (c, w, h) => {
  wash(c, w, h, ['#E8D2BC', '#D9B79A', '#C79C84', '#A87C70']); flecks(c, w, h, 160, ['#8E6660', '#F6E6D4'], 4, w / 150);
  // the pale heart on it (its real one)
  for (const [lon, lat, r] of [[-101, 6, 17], [-79, 6, 17], [-90, -8, 15], [-90, -18, 8]] as const) spot(c, w, h, lon, lat, r, '#FFF6E8');
};

type Name = 'mercury' | 'venus' | 'earth' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune';
const T: V3 = [0.26, 0.24, 0.46];
const MATS: Record<Name, GlobeMat> = {
  mercury: globe(mercury, { tint: T }), venus: globe(venus, { tint: T, flow: 0.0012 }), earth: EARTH, mars: globe(mars, { tint: T }),
  jupiter: globe(jupiter, { w: 1024, tint: T, flow: 0.0008 }), saturn: globe(saturn, { tint: T }), uranus: globe(uranus, { tint: T }), neptune: globe(neptune, { tint: T, flow: 0.004 }),
};
const PLUTO = globe(pluto, { tint: T });
/** Size on their own page; how they lean (to the right); how fast and which way they turn (Venus the other way round). */
const LOOK: Record<Name, { r: number; lean: number; turn: number; halo: string }> = {
  mercury: { r: 0.42, lean: 0, turn: 4, halo: '#FFD9A8' }, venus: { r: 0.56, lean: 0.05, turn: -4, halo: '#FFC86E' }, earth: { r: 0.56, lean: 0.41, turn: 14, halo: '#6FB8FF' }, mars: { r: 0.5, lean: 0.44, turn: 13, halo: '#FF9470' },
  jupiter: { r: 0.8, lean: 0.05, turn: 9, halo: '#FFD0A0' }, saturn: { r: 0.56, lean: 0.4, turn: 26, halo: '#FFE2A0' }, uranus: { r: 0.56, lean: 1.71, turn: 20, halo: '#9CF0F0' }, neptune: { r: 0.56, lean: 0.49, turn: 18, halo: '#6E9CFF' },
};
export const PLANETS = Object.keys(LOOK) as Name[];

/** Flat rings round a planet: [from, to, colour] in planet sizes. */
function rings(g: Geo, r: number, list: readonly (readonly [number, number, ColorLike])[]): void {
  for (const [a, b, c] of list) g.add(new THREE.RingGeometry(r * a, r * b, 72, 1).rotateX(-Math.PI / 2), { c, glow: 0.4 });
}
const SATURN_RINGS = [[1.28, 1.44, '#C9A878'], [1.45, 1.82, '#FBE6B8'], [1.82, 1.87, '#E2C08A'], [1.92, 2.16, '#EBCF9C'], [2.19, 2.23, '#FFF6DC']] as const;
const URANUS_RINGS = [[1.5, 1.53, '#DFFBFF'], [1.62, 1.68, '#FFFFFF']] as const;

const SUNNY = new THREE.Vector3(-0.86, 0.1, 0.55);
/** A planet that turns: its rings lie round its waist, so they lean with it. */
const planet = (id: Name): PaperThing => {
  const { r, lean, turn, halo } = LOOK[id], y = Math.max(r + 0.08, 0.6), at: V3 = [0, y, 0], P: PaperThing['parts'] = [
    { build: g => rimCard(g, r, [0, 0, 0], 0.035), mat: LIT, at },
    { build: g => g.ball(r, { c: WHITE }, 40), mat: MATS[id], at },
    { build: g => shine(g, r * 1.5, [0, 0, -0.04], halo, 0.42, r * 0.85), mat: HALO, at },
  ];
  if (id === 'saturn') P.push({ build: g => { rings(g, r, SATURN_RINGS); }, mat: LIT, at });
  if (id === 'uranus') P.push({ build: g => { rings(g, r, URANUS_RINGS); for (const s of [-1, 1]) { g.cyl(0.016, 0.016, 0.16, { at: [0, s * (r + 0.06), 0], c: WHITE, glow: 0.4 }, 8); g.ball(0.034, { at: [0, s * (r + 0.15), 0], c: '#FFD25E', glow: 0.5 }, 12); } }, mat: LIT, at });
  if (id === 'jupiter') P.push({ build: g => { g.ball(r / 11.2, { c: WHITE }, 18); }, mat: EARTH, at: [r + 0.26, y + 0.3, 0.2] }, { build: g => { g.hoop(r / 11.2 + 0.05, 0.011, { c: '#FFE27A', glow: 0.8 }, 26, 6); }, mat: LIT, at: [r + 0.26, y + 0.3, 0.2] });
  if (id === 'neptune') for (let i = 0; i < 6; i++) P.push({ build: g => { const l = 0.24 + 0.08 * (i % 3); g.extrude(band([[-l, 0], [-l * 0.3, 0.03], [l * 0.4, -0.02], [l, 0.015]], u => 0.02 * Math.sin(Math.PI * clamp01(u * 0.96 + 0.02)), 16), 0.01, { c: i % 2 ? '#FFFFFF' : '#BFE0FF', glow: 0.7 }, 0); }, mat: LIT, at });
  return {
    parts: P,
    move(p, t, o) {
      const still = typeof o.lon === 'number';
      turnTo(p[1]!, still ? num(o.lon, 0) + Math.sin(t * 0.25) * 6 : -90 - t * turn, lean, SUNNY, 0.85);
      if (id === 'saturn') p[3]!.rotation.set(0.36, 0, -lean * 0.75);
      if (id === 'uranus') { p[3]!.rotation.order = 'YZX'; p[3]!.rotation.set(0, 0.55, -lean); p[1]!.rotation.order = 'YZX'; p[1]!.rotation.set(t * 0, 0.55, -lean); p[1]!.rotateY(t * 0.5); sunOn(p[1]!); }
      if (id === 'jupiter') { p[3]!.visible = p[4]!.visible = o.beside === true; p[4]!.scale.setScalar(1 + 0.12 * Math.sin(t * 3)); if (o.beside) turnTo(p[3]!, -100, 0.3, SUNNY, 0); }
      if (id === 'neptune') for (let i = 0; i < 6; i++) { const u = (t * (0.3 + 0.07 * (i % 3)) + i * 0.29) % 1, m = p[3 + i]!, yy = (i - 2.5) * 0.2; m.position.set(lerp(-1.05, 1.05, u), y + yy, Math.sqrt(Math.max(0, r * r - yy * yy)) + 0.07); m.scale.setScalar(Math.max(0.001, Math.sin(Math.PI * u))); }
    },
  };
};
const sunOn = (b: THREE.Object3D, d = SUNNY): void => { const m = (b as THREE.Mesh).material as GlobeMat; m.userData.sun.copy(d).normalize().applyQuaternion(b.quaternion.clone().invert()); };

// ───────────────────────────── all of them ─────────────────────────────

const ROW: Record<Name, number> = { mercury: 0.13, venus: 0.19, earth: 0.2, mars: 0.16, jupiter: 0.34, saturn: 0.25, uranus: 0.23, neptune: 0.22 };
/** The eight, in order from the left, on a rainbow over the Sun: they hop one after the other. */
const rainbow = (() => {
  const angle: number[] = []; let a = 0; const gap = 0.08;
  PLANETS.forEach((n, i) => { a += (i ? gap : 0) + ROW[n]! * (n === 'saturn' ? 1.35 : 1); angle.push(a); a += ROW[n]! * (n === 'saturn' ? 1.35 : 1); });
  return { at: (i: number): [number, number] => { const u = angle[i]! / a, th = Math.PI * lerp(0.99, 0.01, u); return [Math.cos(th) * 1.86, 0.42 + Math.sin(th) * 1.42]; } };
})();
const planetRow: PaperThing = {
  parts: [
    { build: g => g.ball(0.42, { c: WHITE }, 32), mat: SUN, at: [0, 0.6, 0] },
    { build: g => { for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; g.extrude([[-0.075, 0], [0.075, 0], [0, 0.2]], 0.012, { at: [Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0], rot: [0, 0, a - Math.PI / 2], c: i % 2 ? '#FFB648' : '#FFE27A', glow: 0.6 }, 0); } }, mat: LIT, at: [0, 0.6, -0.08] },
    { build: g => shine(g, 1.0, [0, 0, 0], '#FFB648', 0.5, 0.3), mat: HALO, at: [0, 0.6, -0.12] },
    ...PLANETS.flatMap((n, i): PaperThing['parts'] => { const [x, y] = rainbow.at(i), at: V3 = [x, y, 0]; return [{ build: g => g.ball(ROW[n], { c: WHITE }, 20), mat: MATS[n], at }, { build: g => { rimCard(g, ROW[n], [0, 0, 0], 0.025); if (n === 'saturn') { const q = new THREE.RingGeometry(ROW[n] * 1.3, ROW[n] * 2, 48, 1).rotateX(-Math.PI / 2); g.add(q, { rot: [0.45, 0, -0.3], c: '#FBE6B8', glow: 0.4 }); } if (n === 'uranus') g.add(new THREE.RingGeometry(ROW[n] * 1.5, ROW[n] * 1.62, 40, 1).rotateX(-Math.PI / 2), { rot: [0, 0.6, -1.71], c: '#E6FCFF', glow: 0.4 }); }, mat: LIT, at }]; }),
  ],
  move(p, t) {
    p[1]!.rotation.z = t * 0.1; p[0]!.rotation.y = t * 0.06;
    PLANETS.forEach((n, i) => {
      const [x, y] = rainbow.at(i), u = (t * 1.25 - i * 0.62) % (PLANETS.length * 0.62 + 1.6), hop = u > 0 && u < 0.62 ? Math.sin((u / 0.62) * Math.PI) : 0, b = p[3 + i * 2]!, c = p[4 + i * 2]!;
      b.position.set(x, y + hop * 0.17, 0); c.position.copy(b.position); b.scale.setScalar(1 + hop * 0.24); c.scale.copy(b.scale);
      turnTo(b, n === 'jupiter' ? -84 : -90 - t * LOOK[n].turn, n === 'uranus' ? 1.7 : LOOK[n].lean, SUNNY, n === 'earth' ? 0 : 0.7);
    });
  },
};

const WAYS: readonly [Name, number, number, number][] = [['mercury', 0.42, 0.045, 1], ['venus', 0.6, 0.065, 0.72], ['earth', 0.79, 0.07, 0.55], ['mars', 0.97, 0.055, 0.42], ['jupiter', 1.24, 0.14, 0.24], ['saturn', 1.52, 0.115, 0.17], ['uranus', 1.77, 0.09, 0.12], ['neptune', 1.99, 0.09, 0.09]];
/** The ways of the eight round the Sun, seen from above and in front. The nearer, the faster. `far` = with Pluto, further out. */
const solar: PaperThing = {
  parts: [
    { build: g => { WAYS.forEach(([, R], i) => g.ring(R, 0.0085, { c: i % 2 ? '#C9B4F4' : '#FFE9B8', glow: 0.7 }, 60, 3)); }, mat: LIT, at: [0, 1.12, 0] },
    { build: g => g.ball(0.25, { c: WHITE }, 30), mat: SUN, at: [0, 1.12, 0] },
    { build: g => shine(g, 0.7, [0, 0, 0], '#FFB648', 0.6, 0.18), mat: HALO, at: [0, 1.12, 0] },
    ...WAYS.map(([n, , r]): PaperThing['parts'][number] => ({ build: g => { g.ball(r, { c: WHITE }, 16); }, mat: MATS[n] })),
    { build: g => { g.add(new THREE.RingGeometry(0.15, 0.23, 40, 1).rotateX(-Math.PI / 2), { c: '#FBE6B8', glow: 0.5 }); }, mat: LIT },
  ],
  move(p, t) {
    const tilt = 0.86, cy = 1.12;
    p[0]!.rotation.x = tilt; p[1]!.rotation.y = t * 0.07;
    WAYS.forEach(([n, R, , v], i) => {
      const a = -t * v * 0.75 + i * 2.3 + 0.6, x = Math.cos(a) * R, zz = Math.sin(a) * R, b = p[3 + i]!; // the same way round for all: from above, against the clock
      b.position.set(x, cy - zz * Math.sin(tilt), zz * Math.cos(tilt));
      turnTo(b, n === 'jupiter' ? -84 : -90 - t * 20, 0.2, SUNNY, 0);
      if (n === 'saturn') { p[11]!.position.copy(b.position); p[11]!.rotation.set(0.5, 0, -0.3); }
    });
  },
};

const plutoBall: PaperThing = {
  parts: [{ build: g => rimCard(g, 0.34, [0, 0, 0], 0.03), mat: LIT, at: [0, 0.5, 0] }, { build: g => g.ball(0.34, { c: WHITE }, 36), mat: PLUTO, at: [0, 0.5, 0] }, { build: g => shine(g, 0.56, [0, 0, -0.04], '#FFE0C8', 0.35, 0.28), mat: HALO, at: [0, 0.5, 0] }],
  move: (p, t) => turnTo(p[1]!, -90 + Math.sin(t * 0.4) * 14, 0.1, SUNNY, 0.8),
};

// ───────────────────────────── how to get there ─────────────────────────────

/** An open rocket that flies to the right: whoever travels in it stands at the same place (`y` 0.16 more), and its side hides their feet. */
const rocket: PaperThing = {
  parts: [
    { build: (g, c = '#FF8F7A') => {
      const hull = (z: number, col: Paint, lo: number, hi: number, e = 0): Geo => g.extrude([[-0.62 - e, lo + 0.06], [-0.5, lo - e], [0.4, lo - e], [0.78 + e, lo + 0.17], [0.86 + e * 2, (lo + hi) / 2 + 0.03], [0.74 + e, hi - 0.06], [0.4, hi + e], [-0.62 - e, hi + e]], 0.03, { at: [0, 0, z], c: col }, 0.012);
      hull(-0.22, shade(c, 0.12), 0.14, 0.6); hull(0.205, WHITE, 0.12, 0.5, 0.025); hull(0.22, { y: [shade(c, 0.05), lighten(c, 0.2)] }, 0.12, 0.5);
      for (const x of [-0.22, 0.12, 0.44]) { g.ball(1, { at: [x, 0.31, 0.245], s: [0.088, 0.088, 0.012], c: WHITE }, 18); g.ball(1, { at: [x, 0.31, 0.255], s: [0.062, 0.062, 0.012], c: { y: ['#6FC0F2', '#D4F4FF'] }, glow: 0.5 }, 16); }
      g.box(1.0, 0.035, 0.014, { at: [-0.1, 0.455, 0.243], c: '#FFE27A', glow: 0.3 }, 0.006);
      g.box(0.1, 0.05, 0.44, { at: [-0.56, 0.5, 0], c: shade(c, 0.12) }, 0.012); g.box(0.12, 0.05, 0.42, { at: [0.52, 0.48, 0], c: shade(c, 0.12) }, 0.012);
      for (const [z, k] of [[-0.24, 0.12], [0.26, 0]] as const) for (const s of [1, -1]) g.extrude([[-0.4, 0.3 + s * 0.12], [-0.7, 0.3 + s * 0.4], [-0.84, 0.3 + s * 0.4], [-0.64, 0.3 + s * 0.05]], 0.02, { at: [0, 0, z], c: shade('#7EC8F0', k) }, 0.008);
      g.cyl(0.13, 0.17, 0.12, { at: [-0.7, 0.31, 0], rot: [0, 0, -Math.PI / 2], c: '#8E84B8' }, 16);
    }, mat: LIT },
    { build: g => { g.extrude(band([[0, 0], [-0.24, 0.02], [-0.5, 0]], u => 0.13 * (1 - u) * (0.7 + u), 12), 0.05, { c: '#FF9C3A', glow: 0.8 }, 0); g.extrude(band([[0, 0], [-0.16, -0.01], [-0.3, 0]], u => 0.075 * (1 - u) * (0.7 + u), 12), 0.07, { c: '#FFF0A0', glow: 0.9 }, 0); }, mat: LIT, at: [-0.76, 0.31, 0] },
  ],
  move(p, t) { const b = Math.sin(t * 2.1) * 0.03; p[0]!.position.y = b * 0.3; p[1]!.position.y = 0.31 + b * 0.3; p[1]!.scale.set(1 + 0.22 * Math.sin(t * 17) + 0.1 * Math.sin(t * 31), 1 + 0.08 * Math.sin(t * 23), 1); },
};
/** The robot that explores Mars. */
const rover = (g: Geo): void => {
  for (const z of [-0.17, 0.17]) for (const x of [-0.27, 0, 0.27]) { g.cyl(0.095, 0.095, 0.075, { at: [x, 0.095, z], rot: [Math.PI / 2, 0, 0], c: '#5E5680' }, 16); g.cyl(0.045, 0.045, 0.085, { at: [x, 0.095, z], rot: [Math.PI / 2, 0, 0], c: '#E9E4F8' }, 12); }
  g.box(0.62, 0.15, 0.3, { at: [0, 0.27, 0], c: { y: ['#D9D2EA', '#FFFDF6'] } }, 0.03); g.box(0.5, 0.02, 0.34, { at: [-0.03, 0.36, 0], c: '#6E8FE0' }, 0.006);
  for (const x of [-0.2, -0.03, 0.14]) g.box(0.008, 0.024, 0.34, { at: [x, 0.361, 0], c: '#DCE6FF' }, 0);
  g.taper([[0.2, 0.34, 0], [0.21, 0.5, 0], [0.22, 0.66, 0]], () => 0.022, { c: '#B9AFD6' }, 6, 8); g.box(0.24, 0.13, 0.13, { at: [0.24, 0.72, 0], c: '#FFFDF6' }, 0.03);
  for (const z of [-0.05, 0.05]) { g.ball(1, { at: [0.3, 0.725, 0.03 + z], s: [0.04, 0.042, 0.042], c: '#3E3A66' }, 14); }
  for (const x of [0.17, 0.29]) { g.ball(1, { at: [x, 0.73, 0.066], s: [0.034, 0.038, 0.012], c: '#4A3B5C' }, 12); g.ball(1, { at: [x + 0.01, 0.742, 0.076], s: [0.011, 0.012, 0.005], c: WHITE }, 8); }
  g.taper([[-0.24, 0.34, 0], [-0.27, 0.5, 0], [-0.25, 0.58, 0]], () => 0.013, { c: '#B9AFD6' }, 6, 6); g.ball(0.035, { at: [-0.25, 0.6, 0], c: '#F0606A', glow: 0.6 }, 10);
  g.taper([[0.3, 0.27, 0.1], [0.44, 0.34, 0.12], [0.52, 0.2, 0.13]], () => 0.018, { c: '#B9AFD6' }, 8, 7); g.ball(0.035, { at: [0.52, 0.18, 0.13], c: '#FFB648' }, 10);
};

export const PLANET_PROPS: Record<string, PaperThing | PropPainter> = {
  ...Object.fromEntries(PLANETS.filter(n => n !== 'earth').map(n => [n, planet(n)])),
  pluto: plutoBall, planet_row: planetRow, solar_system: solar, rocket, rover,
};
