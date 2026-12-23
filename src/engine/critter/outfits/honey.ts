/**
 * What Abecé gives for her jars of honey (La abejita que deletrea): the Palito de Miel, the Mochila de Miel and the
 * Corona de Panal. c0 is always the thing itself and c1 its honey.
 */
import * as THREE from 'three';
import { Geo, type Paint, type V3 } from '../../kit/geo';
import { lighten, mix, shade } from '../../kit/palette';
import { straps } from './back';
import { SKZ, def, pick, qYawUp, skullR, softPoly } from './fit';

const TAU = Math.PI * 2;
/** Honey: deep where it gathers, light where the sun goes through it. */
const syrup = (c: string): Paint => ({ y: [mix(c, '#F08A1C', 0.34), lighten(c, 0.3)] });
/** A drip: narrow where it starts and round at its end. */
const drip = (g: Geo, pts: V3[], r: number, c: string, sway = 0): void => { g.taper(pts, t => r * (0.62 + 0.5 * t * t), { c: syrup(c), glow: 0.22, ...(sway ? { sway } : {}) }, 9, 9); };
/** A cell of the honeycomb standing on a point. */
const cell = (r: number, round: number): THREE.Shape => softPoly(Array.from({ length: 6 }, (_, i): [number, number] => { const a = (i / 6 + 1 / 12) * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; }), round);
const cellRing = (r: number, round: number): V3[] => cell(r, round).getSpacedPoints(36).slice(0, -1).map((p): V3 => [p.x, p.y, 0]);

/** A daisy that looks at +z. */
function daisy(g: Geo, at: V3, r: number, q?: THREE.Quaternion, petal = '#FFFFFF'): void {
  const f = new Geo();
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; f.ball(1, { at: [Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 0], rot: [0, 0, a], s: [r * 0.42, r * 0.22, r * 0.13], c: { y: [shade(petal, 0.08), petal] } }, 8); }
  f.ball(1, { at: [0, 0, r * 0.08], s: [r * 0.32, r * 0.32, r * 0.2], c: { y: ['#F3A62B', '#FFD95E'] } }, 10);
  g.merge(f, q ? { at, q } : { at });
}

// ── a wooden dipper, dripping ──
def('hand', 'wand_honey', colors => {
  const wood = pick(colors, 0, '#D9A066'), honey = pick(colors, 1, '#FFB938');
  const g = new Geo();
  g.taper([[0, -0.045, 0], [0, 0.06, 0], [0, 0.17, 0]], t => 0.0145 - Math.sin(t * Math.PI) * 0.003, { c: { y: [shade(wood, 0.12), lighten(wood, 0.12)] } }, 10, 10);
  g.ball(0.021, { at: [0, -0.052, 0], c: { y: [shade(wood, 0.16), lighten(wood, 0.16)] } }, 12);
  g.ring(0.0165, 0.005, { at: [0, 0.03, 0], c: lighten(wood, 0.34) }, 14, 6);
  // the head: five round slices, wood below and honey over the rest
  const R = [0.034, 0.049, 0.055, 0.05, 0.036];
  R.forEach((r, i) => g.ball(1, { at: [0, 0.182 + i * 0.0255, 0], s: [r, 0.0155, r], c: { y: [shade(wood, 0.08), lighten(wood, 0.24)] } }, 18));
  g.cyl(0.026, 0.026, 0.1, { at: [0, 0.232, 0], c: shade(wood, 0.2) }, 12);
  R.forEach((r, i) => { if (i) g.ball(1, { at: [0, 0.187 + i * 0.0255, 0], s: [r + 0.007, 0.0165, r + 0.007], c: syrup(honey), glow: 0.24 }, 18); });
  g.ball(1, { at: [0, 0.3, 0], s: [0.031, 0.021, 0.031], c: syrup(honey), glow: 0.26 }, 14);
  // it runs down one side and lets a drop go
  drip(g, [[0.03, 0.262, 0.034], [0.036, 0.224, 0.046], [0.037, 0.182, 0.047], [0.037, 0.146, 0.045]], 0.0165, honey);
  drip(g, [[-0.038, 0.252, 0.026], [-0.046, 0.216, 0.03], [-0.046, 0.184, 0.03]], 0.013, honey);
  g.ball(1, { at: [0.038, 0.102, 0.046], s: [0.0115, 0.0155, 0.0115], c: syrup(honey), glow: 0.3, sway: 0.16 }, 10);
  g.ball(1, { at: [-0.02, 0.268, 0.046], rot: [0, 0, 0.5], s: [0.0075, 0.016, 0.004], c: '#FFFFFF', glow: 0.7 }, 8);
  // a daisy tied under the head
  daisy(g, [0.004, 0.142, 0.021], 0.034);
  for (const [x, y, r] of [[-0.088, 0.318, 0.0095], [0.086, 0.31, 0.012], [0.07, 0.215, 0.0075]] as V3[]) g.ball(r, { at: [x, y, 0.014], c: lighten(honey, 0.42), glow: 0.9, sway: 0.4 }, 8);
  const out = new Geo();
  out.merge(g, { rot: [0.32, 0, 0] });
  return { hand: out, hold: 'front' };
});

// ── a backpack that is a pot of honey ──
def('back', 'pack_honeypot', colors => {
  const pot = pick(colors, 0, '#FFE3A6'), honey = pick(colors, 1, '#FFB938'), belt = pick(colors, 2, '#9A6B4F');
  const g = new Geo(), p = new Geo();
  // the pot, fat in the middle, with a band of cells
  p.turned([[0, 0], [0.06, 0.001], [0.098, 0.014], [0.124, 0.052], [0.131, 0.1], [0.121, 0.146], [0.097, 0.178], [0.086, 0.19], [0.086, 0.202]], { c: { y: [shade(pot, 0.2), lighten(pot, 0.16)] } }, 34, 4);
  p.ring(0.088, 0.0165, { at: [0, 0.2, 0], c: { y: [shade(pot, 0.08), lighten(pot, 0.3)] } }, 30, 10);
  // honey over the brim, all round
  p.ball(1, { at: [0, 0.207, 0], s: [0.094, 0.021, 0.094], c: syrup(honey), glow: 0.22 }, 26);
  const down = (a: number, len: number, r: number): void => {
    const at = (y: number, q: number): V3 => [Math.sin(a) * q, y, Math.cos(a) * q];
    drip(p, [at(0.21, 0.08), at(0.198, 0.103), at(0.198 - len * 0.5, 0.117 + len * 0.1), at(0.198 - len, 0.128 + Math.min(0.006, len * 0.06))], r, honey);
  };
  for (const [a, len, r] of [[Math.PI, 0.082, 0.0215], [Math.PI - 0.5, 0.042, 0.0175], [Math.PI + 0.46, 0.056, 0.0185], [Math.PI + 0.95, 0.032, 0.015], [Math.PI - 1.0, 0.064, 0.0165], [1.35, 0.036, 0.015], [-1.3, 0.05, 0.016]] as const) down(a, len, r);
  // its lid, put on askew, with a flower for a knob
  const lid = new Geo();
  lid.ball(1, { at: [0, 0.006, 0], s: [0.098, 0.03, 0.098], c: { y: [shade(belt, 0.06), lighten(belt, 0.24)] } }, 28);
  lid.ring(0.09, 0.0105, { at: [0, 0, 0], c: lighten(belt, 0.1) }, 30, 8);
  lid.ball(0.022, { at: [0, 0.043, 0], c: { y: [shade(pot, 0.1), lighten(pot, 0.3)] } }, 14);
  p.merge(lid, { at: [0.012, 0.234, 0.0], rot: [-0.08, 0, -0.17] });
  // a label with a heart: a cell of comb
  const tag = new Geo();
  tag.extrude(cell(0.052, 0.014), 0.012, { c: { y: ['#FFF3D6', '#FFFDF6'] } }, 0.005, 3);
  tag.tube(cellRing(0.051, 0.014), 0.0062, { at: [0, 0, 0.007], c: { y: [mix(honey, '#F08A1C', 0.3), honey] } }, 44, 7, true);
  tag.heart(0.029, 0.012, { at: [0, 0.001, 0.011], c: { y: ['#F0608A', '#FF9CC0'] } });
  p.merge(tag, { at: [0, 0.07, -0.132], q: qYawUp(Math.PI, 0.02) });
  for (const s of [-1, 1]) p.ball(1, { at: [s * 0.056 + 0.01, 0.145, -0.113], rot: [0, 0, s * 0.3], s: [0.011, 0.02, 0.006], c: '#FFFFFF', glow: s > 0 ? 0.4 : 0.2 }, 8);
  g.merge(p, { at: [0, 0.178, -0.246], rot: [-0.07, 0, 0], s: 1.06 });
  straps(g, belt);
  return { torso: g };
});

// ── a crown of honeycomb ──
def('head', 'crown_comb', colors => {
  const wax = pick(colors, 0, '#FFC93C'), honey = pick(colors, 1, '#FF9F2E');
  const g = new Geo();
  // the cells of the first row share their walls all round the head; a cell is as wide as its place on the ring
  const N = 11, y0 = 0.158, r0 = skullR(y0) + 0.02, R = (TAU * r0 * 0.965) / N / Math.sqrt(3), step = TAU / N, up = R * 1.5;
  /** The crown opens a little towards the top. */
  const out = (y: number): number => r0 + (y - y0) * 0.2;
  const spot = (a: number, y: number, lift = 0): V3 => { const r = out(y) + lift; return [Math.sin(a) * r, y, Math.cos(a) * r * SKZ]; };
  const put = (a: number, y: number, fill: 'honey' | 'empty' | 'daisy'): void => {
    const one = new Geo();
    one.tube(cellRing(R, 0.014), 0.0135, { c: { y: [mix(wax, '#E88A1E', 0.36), lighten(wax, 0.32)] } }, 48, 9, true);
    one.extrude(cell(R * 0.95, 0.013), 0.01, { at: [0, 0, -0.01], c: { y: [mix(wax, '#D97A14', 0.44), mix(wax, '#E88A1E', 0.26)] } }, 0.003, 2);
    if (fill === 'honey') {
      one.ball(1, { at: [0, 0, 0.005], s: [R * 0.76, R * 0.8, 0.0125], c: { y: [mix(honey, '#E8661A', 0.34), lighten(honey, 0.36)] }, glow: 0.42 }, 18);
      one.ball(1, { at: [-R * 0.25, R * 0.3, 0.0155], rot: [0, 0, 0.7], s: [0.006, 0.0115, 0.003], c: '#FFFFFF', glow: 0.8 }, 8);
    }
    if (fill === 'daisy') daisy(one, [0, 0, 0.012], R * 0.92);
    g.merge(one, { at: spot(a, y), q: qYawUp(Math.atan2(Math.sin(a) * SKZ, Math.cos(a)), -0.16) });
  };
  for (let i = 0; i < N; i++) put(i * step, y0, i % 3 === 1 ? 'empty' : 'honey');
  // four above, in front, and one more on top of them
  for (const k of [-1.5, -0.5, 0.5, 1.5]) put(k * step, y0 + up, Math.abs(k) < 1 ? 'honey' : 'empty');
  put(0, y0 + up * 2, 'daisy');
  // honey that runs down from three cells
  for (const [k, row, len] of [[1.42, 1, 0.052], [-2, 0, 0.036], [0.12, 0, 0.03]] as const) {
    const a = k * step, y = y0 + up * row - R * 0.86;
    drip(g, [spot(a, y + 0.014, 0.008), spot(a, y - len * 0.45, 0.013), spot(a, y - len, 0.012)], 0.0125, honey);
  }
  // and a very small bee resting on it
  const b = new Geo(), rest = spot(1.5 * step, y0 + up + R + 0.026, 0);
  b.ball(1, { s: [0.0215, 0.02, 0.028], c: { fn: q => (Math.floor((q.z + 1.02) * 2.5) % 2 ? new THREE.Color('#6B4438') : new THREE.Color('#FFD34F')) } }, 18);
  b.ball(0.0185, { at: [0, 0.009, 0.028], c: '#FFDC78' }, 14);
  for (const s of [-1, 1]) {
    b.ball(0.0038, { at: [s * 0.0078, 0.012, 0.0445], c: '#4A3040' }, 8);
    b.taper([[s * 0.006, 0.024, 0.032], [s * 0.012, 0.038, 0.036]], () => 0.0017, { c: '#6B4438' }, 4, 5); b.ball(0.0036, { at: [s * 0.012, 0.039, 0.036], c: '#6B4438' }, 6);
    b.ball(1, { at: [s * 0.021, 0.024, -0.004], rot: [0.3, 0, s * 0.62], s: [0.021, 0.0035, 0.0135], c: '#F2FAFF', glow: 0.3 }, 10);
  }
  g.merge(b, { at: rest, rot: [0.08, 0.3, 0], s: 1.3 });
  return { head: g, open: true };
});
