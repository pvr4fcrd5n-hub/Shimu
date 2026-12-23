/**
 * Clothes that only exist in the stories of the library (the Collector's beard, the grandmother's shawl).
 * They are not for sale: no item uses them, scenes ask for them by name (`costume` in src/data/stories).
 */
import * as THREE from 'three';
import { Geo, starShape, type V3 } from '../../kit/geo';
import { col, lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { TORSO_Z, headCtx } from '../rig';
import type { SpeciesDef } from '../species';
import { capShell, def, ellipse, faceAt, flowerGeo, latheFn, longSleeve, onSkull, pick, rAtY, torsoFront, torsoR, earsClose } from './fit';

type Grad = { y: [ColorLike, ColorLike] };

/** Closed star of cloth sewn on a gown whose half width at height y is `r`. */
const sewn = (g: Geo, r: (y: number) => number, yaw: number, y: number, s: number, c: ColorLike, turn = 0): void => {
  const R = r(y), slope = (r(y + 0.01) - r(y - 0.01)) / 0.02;
  g.extrude(starShape(s), 0.012, { at: [Math.sin(yaw) * (R + 0.013), y, Math.cos(yaw) * (R + 0.013) * TORSO_Z], q: new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.atan(slope), yaw, turn, 'YXZ')), c, glow: 0.4 }, 0, 2);
};

// ── face: a great grey beard down to the belly ──
def('face', 'long_beard', (colors, sp) => {
  const c = pick(colors, 0, '#D9D7E4'), g = new Geo(), f = sp.face;
  const pale = lighten(c, 0.28), dark = shade(c, 0.24);
  // under the mouth and the chin: the point where it starts, on this face
  const y0 = f.mouthY - 0.036;
  // the body of it: a long soft drop that lies on the chest
  const top = faceAt(sp, 0, y0, -0.03);
  g.turned([[0, -0.4], [0.05, -0.375], [0.115, -0.29], [0.155, -0.18], [0.16, -0.07], [0.11, 0.02], [0, 0.05]], { at: [0, top[1] - 0.03, top[2] - 0.055], rot: [0.02, 0, 0], s: [1.12, 0.9, 0.52], c: { y: [dark, c] } }, 20, 3);
  // locks over it, from cheek to cheek, that meet in a point
  const n = 9;
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * 2 - 1, a = Math.abs(u), side = Math.sign(u);
    const s = faceAt(sp, u * 0.185, y0 + 0.006 + a * a * 0.018 - (a < 0.2 ? 0.012 : 0), 0.0);
    const len = 0.43 - a * 0.2, fat = 0.045 - a * a * 0.015, w = side * 0.02 * Math.sin(i * 2.1);
    const p: V3[] = [s, [s[0] * 1.06 + w, s[1] - len * 0.34, s[2] * 0.7 + 0.085], [s[0] * 0.86 - w, s[1] - len * 0.7, s[2] * 0.62 + 0.09], [s[0] * 0.56 + w, s[1] - len, s[2] * 0.6 + 0.075 + (i % 2) * 0.012]];
    g.taper(p, t => fat * Math.pow(Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.84)), 0.8) + 0.005, { c: { y: [i % 2 ? shade(c, 0.12) : c, i % 2 ? c : pale] } }, 12, 7, false);
  }
  // the moustache, wide and soft, leaves the mouth in sight
  for (const s of [-1, 1]) {
    const pts = ([[0.01, 0.004], [0.055, 0.0], [0.105, -0.018], [0.15, -0.05]] as const).map(([x, dy]) => faceAt(sp, s * x, f.noseY - 0.018 + dy, 0.018));
    g.taper(pts, t => 0.028 * Math.sin(Math.PI * (0.2 + t * 0.68)) + 0.005, { c: { y: [c, lighten(c, 0.42)] } }, 12, 8);
  }
  // kind bushy eyebrows, a little worried
  for (const s of [-1, 1]) g.taper([faceAt(sp, s * (f.eyeX - 0.045), f.eyeY + 0.106, 0.008), faceAt(sp, s * f.eyeX, f.eyeY + 0.098, 0.014), faceAt(sp, s * (f.eyeX + 0.05), f.eyeY + 0.068, 0.006)], t => 0.0075 + 0.0125 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.8)), { c: { y: [c, lighten(c, 0.35)] } }, 8, 7);
  return { head: g };
});

// ── body: a long gown of night with stars and a rope ──
def('body', 'star_robe', colors => {
  const robe = pick(colors, 0, '#4C5A9C'), star = pick(colors, 1, '#FFDF8A'), rope = pick(colors, 2, '#E3C48E');
  const g = new Geo();
  const prof: [number, number][] = [[0.278, 0.022], [0.272, 0.05], [0.252, 0.12], [0.232, 0.19], [0.217, 0.245], [0.212, 0.29], [torsoR(0.35) + 0.026, 0.35], [torsoR(0.41) + 0.022, 0.41], [torsoR(0.465) + 0.018, 0.465]];
  const r = (y: number): number => rAtY(prof, y);
  const paint: Grad = { y: [shade(robe, 0.24), lighten(robe, 0.1)] };
  latheFn(g, prof, { c: paint }, 40, (v, phi) => {
    const k = Math.max(0, 0.24 - v.y) * 0.075 * Math.sin(phi * 9);
    v.x += Math.sin(phi) * k; v.z = (v.z + Math.cos(phi) * k) * TORSO_Z;
  });
  // hem and neck in the colour of the stars
  const hem: V3[] = [];
  for (let i = 0; i < 54; i++) { const a = (i / 54) * Math.PI * 2, R = 0.28 + 0.0165 * Math.sin(a * 9); hem.push([Math.sin(a) * R, 0.026, Math.cos(a) * R * TORSO_Z]); }
  g.tube(hem, 0.012, { c: star }, 60, 5, true);
  g.tube(ellipse(0.462, r(0.462) + 0.004, (r(0.462) + 0.004) * TORSO_Z, 20), 0.018, { c: { y: [shade(robe, 0.1), lighten(robe, 0.2)] } }, 26, 6, true);
  for (const [yaw, y, s, t] of [[0.62, 0.13, 0.034, 0.2], [-0.5, 0.09, 0.03, -0.3], [-0.95, 0.17, 0.026, 0.4], [1.2, 0.085, 0.026, 0], [0.08, 0.065, 0.024, 0.5], [0.72, 0.335, 0.024, 0.1], [-0.72, 0.36, 0.026, -0.2], [2.1, 0.15, 0.036, 0], [-2.0, 0.1, 0.032, 0.3], [3.0, 0.2, 0.038, 0], [2.7, 0.34, 0.03, 0.4], [-2.6, 0.3, 0.026, 0]] as const) sewn(g, r, yaw, y, s, star, t);
  // the rope: two turns, a knot to one side and two tails
  const at = (yaw: number, y: number, lift: number): V3 => { const R = r(y) + lift; return [Math.sin(yaw) * R, y, Math.cos(yaw) * R * TORSO_Z]; };
  for (const y of [0.262, 0.286]) g.tube(ellipse(y, r(y) + 0.008, (r(y) + 0.008) * TORSO_Z, 24), 0.0135, { c: { y: [shade(rope, 0.18), rope] } }, 26, 5, true);
  g.ball(0.026, { at: at(0.7, 0.272, 0.022), c: rope }, 10);
  for (const [w, len] of [[0.6, 0.12], [0.82, 0.15]] as const) {
    g.taper([at(0.7, 0.265, 0.03), at(w, 0.265 - len * 0.5, 0.026), at(w, 0.265 - len, 0.02)], () => 0.01, { c: rope, sway: [0.3, 0] }, 8, 6);
    g.ball(1, { at: at(w, 0.258 - len, 0.022), s: [0.016, 0.026, 0.016], c: lighten(rope, 0.2), sway: 0.3 }, 8);
  }
  return { torso: g, arm: () => longSleeve(paint, 0.145, star, 0.012), outline: prof, hideBelly: true, hideTail: true };
});

// ── body: a dark coat too long for whoever wears it, with the collar up ──
def('body', 'long_coat', colors => {
  const coat = pick(colors, 0, '#3D4670'), button = pick(colors, 1, '#C9A86A'), lining = pick(colors, 2, '#7A5C86');
  const g = new Geo();
  const prof: [number, number][] = [[0.262, 0.016], [0.254, 0.06], [0.238, 0.13], [0.222, 0.2], [0.212, 0.27], [torsoR(0.33) + 0.028, 0.33], [torsoR(0.4) + 0.026, 0.4], [torsoR(0.455) + 0.026, 0.455]];
  const r = (y: number): number => rAtY(prof, y);
  const paint: Grad = { y: [shade(coat, 0.22), lighten(coat, 0.13)] }, gap = 0.12, zk = TORSO_Z;
  const fold = (v: THREE.Vector3, phi: number): void => { const k = Math.max(0, 0.22 - v.y) * 0.05 * Math.sin(phi * 6); v.x += Math.sin(phi) * k; v.z = (v.z + Math.cos(phi) * k) * zk; };
  latheFn(g, prof, { c: paint }, 36, fold, gap, Math.PI * 2 - gap * 2);
  latheFn(g, prof.map(([a, y]): [number, number] => [a - 0.006, y]).reverse(), { c: lining }, 24, fold, gap, Math.PI * 2 - gap * 2);
  const P = (yaw: number, y: number, lift = 0): V3 => { const R = r(y) + lift; return [Math.sin(yaw) * R, y, Math.cos(yaw) * R * zk]; };
  // edges in front, hem, and one flap over the other
  for (const s of [-1, 1]) g.tube([0.02, 0.1, 0.18, 0.26, 0.34, 0.42].map(y => P(s * gap * (y < 0.2 ? 1.25 : 0.9), y, 0.002)), 0.0095, { c: lighten(coat, 0.26) }, 16, 5);
  const hem: V3[] = [];
  for (let i = 0; i <= 34; i++) { const a = gap + (i / 34) * (Math.PI * 2 - gap * 2), R = 0.262 + 0.0102 * Math.sin(a * 6); hem.push([Math.sin(a) * R, 0.02, Math.cos(a) * R * zk]); }
  g.tube(hem, 0.0095, { c: lighten(coat, 0.26) }, 44, 5);
  for (const y of [0.2, 0.275, 0.35]) for (const s of [-1, 1]) g.ball(1, { at: P(s * (0.3 - (0.35 - y) * 0.25), y, 0.008), s: [0.02, 0.02, 0.012], c: { y: [shade(button, 0.2), lighten(button, 0.2)] } }, 9);
  // deep pockets
  for (const s of [-1, 1]) { const p = P(s * 0.86, 0.165, 0.006); g.box(0.085, 0.024, 0.018, { at: p, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.18, s * 0.86, s * 0.12, 'YXZ')), c: lighten(coat, 0.2) }, 0.008); }
  // the collar stands up round the chin and the ears
  const open = 0.62, cp: [number, number][] = [[0.15, 0.425], [0.208, 0.445], [0.258, 0.468], [0.292, 0.502]];
  const up = (v: THREE.Vector3, phi: number, t: number): void => { const d = Math.cos(phi); v.y += t * (0.02 - 0.05 * Math.max(0, d)); v.z *= 0.92; };
  latheFn(g, cp, { c: paint }, 30, up, open, Math.PI * 2 - open * 2);
  latheFn(g, cp.map(([a, y]): [number, number] => [a - 0.008, y + 0.003]).reverse(), { c: lining }, 30, (v, phi, t) => up(v, phi, 1 - t), open, Math.PI * 2 - open * 2);
  const rim: V3[] = [];
  for (let i = 0; i <= 28; i++) { const a = open + (i / 28) * (Math.PI * 2 - open * 2), d = Math.max(0, Math.cos(a)); rim.push([Math.sin(a) * 0.289, 0.523 - 0.05 * d, Math.cos(a) * 0.289 * 0.92]); }
  g.tube(rim, 0.012, { c: lighten(coat, 0.26) }, 40, 6);
  // sleeves that swallow the hands
  return { torso: g, arm: () => longSleeve(paint, 0.188, lighten(coat, 0.26), 0.008), outline: prof, hideBelly: true, hideTail: true };
});

/** A lock of hair combed over the skull: from (yaw, y) to (yaw, y), lifted off the fur. */
function lock(g: Geo, pts: [number, number][], w: number, lift: number, c: ColorLike | Grad): void {
  const mid = onSkull(pts[1][0], pts[1][1]), up = new THREE.Vector3(0, 0, 1).applyQuaternion(mid.q);
  g.blade(pts.map(([yaw, y], i) => onSkull(yaw, y, lift - (i === pts.length - 1 ? 0.004 : 0)).at), t => w * Math.pow(Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.78)), 0.8) + 0.002, 0.02, { c }, 12, [up.x, up.y, up.z]);
}

// ── head: hair that falls over the eyes ──
def('head', 'fringe', colors => {
  const c = pick(colors, 0, '#3A4166'), g = new Geo();
  const lit: Grad = { y: [c, lighten(c, 0.2)] }, deep: Grad = { y: [shade(c, 0.1), lighten(c, 0.08)] };
  capShell(g, 0.165, 0.012, { c: lit }, 22);
  for (const [a, y] of [[1.2, 0.0], [1.65, -0.03], [2.1, -0.05], [2.6, -0.06], [3.14, -0.07], [-2.6, -0.06], [-2.1, -0.05], [-1.65, -0.03], [-1.25, 0.0]] as const) lock(g, [[a, 0.22], [a, 0.16], [a * 1.01, 0.08], [a * 1.03, y]], 0.082, 0.014, a > 0 && a < 2 ? lit : deep);
  // everything is combed from one side to the other; the last locks reach an eye
  lock(g, [[0.55, 0.235], [0.5, 0.17], [0.62, 0.095], [0.86, 0.045]], 0.055, 0.016, deep);
  lock(g, [[0.4, 0.245], [0.3, 0.18], [0.34, 0.105], [0.5, 0.05]], 0.06, 0.019, lit);
  lock(g, [[0.35, 0.25], [0.1, 0.19], [0.02, 0.105], [0.1, 0.032]], 0.062, 0.022, deep);
  lock(g, [[0.3, 0.25], [-0.08, 0.2], [-0.24, 0.1], [-0.27, 0.0]], 0.066, 0.026, lit);
  lock(g, [[0.2, 0.252], [-0.25, 0.205], [-0.5, 0.1], [-0.55, 0.004]], 0.066, 0.023, lit);
  lock(g, [[0.0, 0.254], [-0.6, 0.2], [-0.86, 0.1], [-0.98, 0.02]], 0.056, 0.017, deep);
  // the crown never lies down
  for (const [x, h, k] of [[0.02, 0.06, 0.4], [-0.045, 0.045, -0.5]] as const) g.taper([[x, 0.262, -0.02], [x + k * 0.05, 0.262 + h * 0.8, -0.03], [x + k * 0.14, 0.262 + h, -0.03]], t => 0.022 * (1 - t * 0.7), { c }, 8, 6);
  return { head: g };
});


// ── head: a grandmother's bun with a little flower ──
def('head', 'hair_bun', (colors, sp) => {
  const c = pick(colors, 0, '#E4E1EE'), petal = pick(colors, 1, '#E86A8E'), g = new Geo();
  const lit: Grad = { y: [shade(c, 0.14), lighten(c, 0.25)] }, deep: Grad = { y: [shade(c, 0.24), c] };
  // hair combed up from a parting
  capShell(g, 0.15, 0.01, { c: deep }, 24);
  for (const s of [-1, 1]) {
    lock(g, [[s * 0.06, 0.252], [s * 0.2, 0.205], [s * 0.52, 0.155], [s * 0.98, 0.1]], 0.05, 0.015, lit);
    lock(g, [[s * 0.1, 0.256], [s * 0.5, 0.222], [s * 0.95, 0.17], [s * 1.35, 0.11]], 0.05, 0.013, deep);
  }
  const near = earsClose(sp), b = new Geo();
  b.ball(1, { at: [0, 0.07, 0], s: [0.118, 0.098, 0.112], c: deep }, 18);
  // three turns of hair, one over the other
  b.ring(0.082, 0.034, { at: [0, 0.03, 0], rot: [0.05, 0, 0.05], c: lit }, 20, 7);
  b.ring(0.074, 0.034, { at: [0, 0.078, 0.004], rot: [0.12, 0, -0.1], c: lit }, 20, 7);
  b.ring(0.04, 0.032, { at: [0.004, 0.128, 0.008], rot: [0.2, 0, 0.12], c: lit }, 16, 7);
  b.ball(0.028, { at: [0.006, 0.15, 0.012], c: lighten(c, 0.3) }, 9);
  // the flower
  b.add(flowerGeo(5, 20, 6), { at: [0.07, 0.03, 0.118], rot: [-0.15, 0.45, 0.2], s: 0.064, c: { y: [shade(petal, 0.08), lighten(petal, 0.2)] } });
  b.ball(0.02, { at: [0.078, 0.032, 0.135], c: '#FFD86A' }, 8);
  b.ball(1, { at: [0.128, -0.006, 0.09], rot: [0, 0.6, -0.8], s: [0.036, 0.017, 0.013], c: '#7FC58A' }, 8);
  g.merge(b, near ? { at: [0, 0.232, 0.055], rot: [0.26, 0, 0], s: 0.8 } : { at: [0, 0.222, -0.03], rot: [0.02, 0, 0], s: 0.98 });
  return { head: g };
});

// ── neck: a crocheted shawl with a point behind, closed with a brooch ──
def('neck', 'granny_shawl', colors => {
  const wool = pick(colors, 0, '#8E7BC9'), light = pick(colors, 1, '#F7D9EC'), stone = pick(colors, 2, '#E86A8E');
  const g = new Geo();
  const A = col(wool), B = col(light), M = mix(wool, light, 0.45), D = shade(wool, 0.26), out = new THREE.Color();
  // how low it hangs, all round: two ends that part in front, the elbows covered, a point at the back
  const low = (phi: number): number => { const f = Math.cos(phi); return f > 0 ? 0.255 + 0.075 * Math.pow(f, 6) - 0.0 : 0.255 - 0.125 * Math.pow(-f, 3); };
  const R = (t: number): number => 0.112 + 0.172 * Math.pow(t, 0.62), Y = (t: number, phi: number): number => 0.472 - (0.472 - low(phi)) * Math.pow(t, 1.25);
  const rows = 15, prof: [number, number][] = Array.from({ length: rows }, (_, i) => [1, i / (rows - 1)]);
  const at = (phi: number, t: number, lift = 0): V3 => { const r = (R(t) + lift) * (1 - 0.1 * Math.max(0, -Math.cos(phi)) * t); return [Math.sin(phi) * r, Y(t, phi), Math.cos(phi) * r * 0.93]; };
  const paint = { fn: (p: THREE.Vector3): THREE.Color => {
    const phi = Math.atan2(p.x, p.z), t = Math.min(1, Math.pow(Math.max(0, (0.472 - p.y) / (0.472 - low(phi))), 0.8));
    // rows of stitches: light and dark, with holes that let the shade through
    const row = t * 6.5, k = Math.floor(row), u = row - k, hole = Math.cos((phi * 13 + k * 1.57) * 2);
    out.copy(k === 2 || k === 5 ? B : k === 3 ? col(M) : A);
    return u > 0.25 && u < 0.8 && hole > 0.45 ? out.lerp(col(D), 0.6) : out;
  } };
  latheFn(g, prof, { c: paint }, 60, (v, phi) => { const p = at(phi, 1 - v.y); v.set(p[0], p[1], p[2]); });
  // scallops along the edge
  const n = 30;
  for (let i = 0; i < n; i++) { const phi = (i / n) * Math.PI * 2 + 0.1, p = at(phi, 1, 0.002); g.ball(1, { at: [p[0], p[1] - 0.004, p[2]], rot: [0, phi, 0], s: [0.03, 0.022, 0.013], c: i % 2 ? light : lighten(light, 0.35), sway: 0.12 }, 8); }
  g.tube(ellipse(0.47, 0.115, 0.108, 20), 0.021, { c: { y: [shade(wool, 0.1), lighten(wool, 0.12)] } }, 26, 6, true);
  // the brooch
  const z = Math.max(torsoFront(0, 0.4) + 0.05, at(0, 0.34)[2] + 0.014), y = Y(0.34, 0);
  g.ball(1, { at: [0, y, z], rot: [-0.55, 0, 0], s: [0.04, 0.034, 0.014], c: { y: ['#D9A648', '#FFE59A'] } }, 14);
  g.ball(1, { at: [0, y + 0.006, z + 0.01], rot: [-0.55, 0, 0], s: [0.026, 0.021, 0.013], c: { y: [shade(stone, 0.15), lighten(stone, 0.25)] } }, 12);
  g.ball(0.006, { at: [-0.008, y + 0.017, z + 0.019], c: '#FFFFFF', glow: 0.4 }, 6);
  return { torso: g };
});

// ── neck: a thick braid from the nape, over one shoulder and down to the waist ──
def('neck', 'long_braid', colors => {
  const c = pick(colors, 0, '#C98F62'), ribbon = pick(colors, 1, '#F2768F');
  const g = new Geo();
  // (it goes round the outside of the head and hangs clear of a skirt or a coat, so it needs no other fitting)
  const line = new THREE.CatmullRomCurve3(([[-0.03, 0.57, -0.15], [0.09, 0.5, -0.215], [0.24, 0.45, -0.1], [0.268, 0.41, 0.05], [0.215, 0.35, 0.175], [0.172, 0.27, 0.235], [0.162, 0.19, 0.258]] as V3[]).map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.5);
  const S = new THREE.Vector3(), N = new THREE.Vector3(), m = new THREE.Matrix4(), roll = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
  const frame = (t: number): { p: THREE.Vector3; q: THREE.Quaternion } => {
    const p = line.getPointAt(t), T = line.getTangentAt(t).negate();
    N.set(p.x, 0.02, p.z).addScaledVector(T, -N.dot(T)).normalize(); S.crossVectors(T, N).normalize(); N.crossVectors(S, T);
    return { p, q: new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(S, T, N)) };
  };
  // three strands: fat drops of hair that lean in from one side and then from the other
  const n = 17, dark = shade(c, 0.16), light = lighten(c, 0.16);
  g.tube(line.getPoints(8).map((p): V3 => [p.x, p.y, p.z]), 0.028, { c: dark }, 22, 6);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, s = i % 2 ? 1 : -1, { p, q } = frame(t), k = 1.34 - 0.36 * t;
    const x = s * 0.019 * k;
    g.ball(1, { at: [p.x + S.x * x + N.x * 0.008, p.y + S.y * x + N.y * 0.008, p.z + S.z * x + N.z * 0.008], q: q.multiply(roll.setFromAxisAngle(Z, s * -0.62)), s: [0.027 * k, 0.046 * k, 0.031 * k], c: { y: [dark, light] } }, 10);
  }
  // the ribbon, and the hair that is left over
  const e = line.getPointAt(1);
  g.ball(1, { at: [e.x, e.y - 0.045, e.z], s: [0.034, 0.05, 0.028], c: { y: [light, dark] }, sway: [0.15, 0] }, 12);
  g.ring(0.027, 0.013, { at: [e.x, e.y - 0.004, e.z], c: ribbon }, 14, 6);
  for (const s of [-1, 1]) {
    g.ball(1, { at: [e.x + s * 0.034, e.y + 0.006, e.z + 0.027], rot: [0, 0, s * 0.42], s: [0.034, 0.022, 0.014], c: { y: [shade(ribbon, 0.1), lighten(ribbon, 0.14)] } }, 10);
    g.blade([[e.x, e.y, e.z + 0.03], [e.x + s * 0.02, e.y - 0.03, e.z + 0.036], [e.x + s * 0.034, e.y - 0.062, e.z + 0.034]], () => 0.012, 0.005, { c: ribbon, sway: [0.2, 0] }, 5, [0, 0, 1]);
  }
  g.ball(0.0135, { at: [e.x, e.y + 0.003, e.z + 0.036], c: lighten(ribbon, 0.25) }, 8);
  return { torso: g };
});

// ── back: a medal tied to the tail of a raccoon (it is the tail that won it) ──
def('back', 'tail_medal', colors => {
  const gold = pick(colors, 0, '#FFC94A'), band = pick(colors, 1, '#5E8FE0'), g = new Geo(), x = 0.045;
  g.ring(0.082, 0.026, { at: [x, 0.23, -0.236], rot: [-0.25, 0, 0], s: [1, 1.4, 1], c: band }, 24, 8);
  for (const s of [-1, 1]) g.blade([[x + s * 0.02, 0.2, -0.31], [x + s * 0.03, 0.13, -0.345], [x + s * 0.012, 0.07, -0.36]], () => 0.024, 0.01, { c: s > 0 ? band : lighten(band, 0.25) }, 6);
  g.cyl(0.092, 0.092, 0.03, { at: [x, 0.0, -0.37], rot: [0, 0, Math.PI / 2], c: { y: [shade(gold, 0.1), lighten(gold, 0.25)] } }, 26);
  for (const s of [-1, 1]) { g.hoop(0.082, 0.012, { at: [x + s * 0.016, 0.0, -0.37], rot: [0, Math.PI / 2, 0], c: lighten(gold, 0.35) }, 26, 6); g.star(0.055, 0.016, { at: [x + s * 0.018, 0.0, -0.37], rot: [0, s * Math.PI / 2, 0], c: '#FFF6D8', glow: 0.3 }); }
  return { onTail: g };
});
