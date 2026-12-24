/**
 * Travel things that several places share: a retro suitcase with its stickers, a toy plane and a luggage tag. They are the
 * prizes of the Pasaporte de inglés (outfits/travel.ts and `ride_suitcase` in rides.ts).
 */
import * as THREE from 'three';
import { Geo, type Part, type V3 } from '../kit/geo';
import { lighten, shade, type ColorLike } from '../kit/palette';

/** Rounded corners for a closed outline. */
export function rounded(pts: [number, number][], r: number): THREE.Shape {
  const sh = new THREE.Shape(), n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i + n - 1) % n]!, p1 = pts[i]!, p2 = pts[(i + 1) % n]!;
    const l0 = Math.hypot(p0[0] - p1[0], p0[1] - p1[1]), l1 = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), a = Math.min(r, l0 / 2) / l0, b = Math.min(r, l1 / 2) / l1;
    const s: [number, number] = [p1[0] + (p0[0] - p1[0]) * a, p1[1] + (p0[1] - p1[1]) * a], e: [number, number] = [p1[0] + (p2[0] - p1[0]) * b, p1[1] + (p2[1] - p1[1]) * b];
    if (i === 0) sh.moveTo(s[0], s[1]); else sh.lineTo(s[0], s[1]);
    sh.quadraticCurveTo(p1[0], p1[1], e[0], e[1]);
  }
  sh.closePath();
  return sh;
}
/** The rim of an outline as a path (for a cord or a seam round it), at depth z. */
export const rim = (sh: THREE.Shape, z = 0, n = 40): V3[] => sh.getSpacedPoints(n).slice(0, -1).map((p): V3 => [p.x, p.y, z]);
const rect = (w: number, h: number, r: number): THREE.Shape => rounded([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r);

/** A chubby toy plane seen from above, its nose up (+y) and its belly to −z; about 1 long and 1 wide. */
export function toyPlane(c: ColorLike, wing: ColorLike = c, glass: ColorLike = '#BFE9FB'): Geo {
  const g = new Geo(), body: Part['c'] = { y: [shade(c, 0.08), lighten(c, 0.12)] }, w: Part['c'] = { y: [shade(wing, 0.1), lighten(wing, 0.08)] };
  g.extrude(rounded([[-0.52, -0.13], [-0.03, -0.02], [0.03, -0.02], [0.52, -0.13], [0.52, -0.01], [0.09, 0.2], [-0.09, 0.2], [-0.52, -0.01]], 0.045), 0.07, { c: w }, 0.024, 4);
  g.extrude(rounded([[-0.22, -0.5], [0, -0.45], [0.22, -0.5], [0.22, -0.42], [0.05, -0.3], [-0.05, -0.3], [-0.22, -0.42]], 0.03), 0.055, { c: w }, 0.018, 3);
  g.taper([[0, -0.47, 0.01], [0, -0.2, 0.012], [0, 0.18, 0.014], [0, 0.46, 0.01]], t => 0.036 + 0.062 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.62)), { c: body }, 14, 12);
  g.ball(1, { at: [0, 0.455, 0.01], s: [0.075, 0.06, 0.072], c: body }, 12);
  g.ball(1, { at: [0, 0.27, 0.075], s: [0.05, 0.085, 0.042], c: glass, glow: 0.2 }, 10);
  g.extrude(rounded([[-0.45, 0], [-0.31, 0], [-0.36, 0.15], [-0.45, 0.15]], 0.02), 0.03, { rot: [Math.PI / 2, 0, Math.PI / 2], at: [0, 0, 0.05], c: w }, 0.01, 3);
  return g;
}

// ───────────── stickers ─────────────

type Sticker = 'star' | 'heart' | 'hi' | 'plane' | 'sun' | 'flag';
/** A flat sticker with its white border, facing +z; about `r` in radius. */
export function sticker(what: Sticker, r: number): Geo {
  const g = new Geo(), T = 0.0045, on = (z: number): number => T / 2 + z * T;
  const base = (sh: THREE.Shape, c: ColorLike): void => { g.extrude(sh, T, { at: [0, 0, on(0)], s: [1.16, 1.16, 1], c: '#FFFDF6' }, 0.0015, 7); g.extrude(sh, T, { at: [0, 0, on(0.8)], c }, 0.0015, 7); };
  const circle = (q: number): THREE.Shape => { const s = new THREE.Shape(); s.absarc(0, 0, q, 0, Math.PI * 2, false); return s; };
  const line = (x0: number, y0: number, x1: number, y1: number, k: number, c: ColorLike): void => { g.tube([[x0 * r, y0 * r, on(1.5)], [x1 * r, y1 * r, on(1.5)]], k * r, { c }, 1, 6); };
  if (what === 'star') { base(circle(r), '#F56F9A'); g.star(r * 0.72, T, { at: [0, 0, on(1.6)], c: '#FFE27A', glow: 0.15 }); }
  else if (what === 'heart') { g.heart(r * 2.15, T, { at: [0, 0, on(0)], c: '#FFFDF6' }); g.heart(r * 1.75, T, { at: [0, 0, on(0.8)], c: { y: ['#EE4F72', '#FF8AA6'] } }); }
  else if (what === 'hi') {
    base(rounded([[-r * 1.05, -r * 0.72], [-r * 0.5, -r * 0.72], [r * 1.05, -r * 0.72], [r * 1.05, r * 0.72], [-r * 1.05, r * 0.72]], r * 0.34), '#7C6BD6');
    line(-0.62, -0.4, -0.62, 0.4, 0.1, '#FFFFFF'); line(-0.16, -0.4, -0.16, 0.4, 0.1, '#FFFFFF'); line(-0.62, 0, -0.16, 0, 0.1, '#FFFFFF');
    line(0.2, -0.4, 0.2, 0.1, 0.1, '#FFFFFF'); line(0.2, 0.36, 0.2, 0.38, 0.12, '#FFFFFF'); line(0.6, -0.1, 0.6, 0.4, 0.11, '#FFE27A'); line(0.6, -0.4, 0.6, -0.38, 0.12, '#FFE27A');
  } else if (what === 'plane') { base(circle(r), '#5FC4DA'); g.merge(toyPlane('#FFFFFF', '#EAF7FF', '#7FC6E6'), { at: [0, 0, on(2)], rot: [0, 0, -0.75], s: [r * 1.5, r * 1.5, r * 0.3] }); }
  else if (what === 'sun') { // the sea with the sun going down
    base(circle(r), '#FFB45E'); g.ball(1, { at: [0, r * 0.12, on(1.3)], s: [r * 0.42, r * 0.42, T], c: '#FFE98F', glow: 0.2 }, 14);
    const sea = new THREE.Shape(); sea.absarc(0, 0, r * 0.98, Math.PI + 0.12, Math.PI * 2 - 0.12, false); sea.closePath(); g.extrude(sea, T, { at: [0, 0, on(1.7)], c: '#3FB3C6' }, 0.0015, 6);
    line(-0.45, -0.42, 0.1, -0.42, 0.055, '#D8F6F4'); line(-0.05, -0.66, 0.4, -0.66, 0.055, '#D8F6F4');
  } else { // a pennant
    base(rounded([[-r * 1.1, -r * 0.62], [r * 1.2, 0], [-r * 1.1, r * 0.62]], r * 0.14), '#6CC48A'); line(-0.72, -0.32, -0.72, 0.32, 0.08, '#FFFFFF'); g.ball(1, { at: [-r * 0.22, 0, on(1.5)], s: [r * 0.17, r * 0.17, T], c: '#FFFFFF' }, 10);
  }
  return g;
}

// ───────────── the suitcase ─────────────

export interface CaseColors { body: ColorLike; leather: ColorLike; gold?: ColorLike }
/**
 * A suitcase standing on its long side, its centre at the origin: `w` wide (x), `h` tall, `d` deep; its front looks at +z and its
 * handle is on top. Leather corners, two belts with their buckles and a gold seam round the middle.
 */
export function suitcase(w: number, h: number, d: number, { body, leather, gold = '#FFD25E' }: CaseColors, o: { belts?: number; handle?: boolean } = {}): Geo {
  const g = new Geo(), k = Math.min(w, h) / 0.2, bevel = Math.min(d * 0.3, 0.026 * k), belts = o.belts ?? 0.29;
  g.box(w, h, d, { c: { fn: p => shade(body, 0.16).lerp(new THREE.Color(lighten(body, 0.14)), Math.min(1, Math.max(0, p.y / h + 0.5))) } }, bevel);
  const L: Part['c'] = { y: [shade(leather, 0.14), lighten(leather, 0.1)] };
  // the seam where it opens
  g.tube(rim(rect(w + 0.004, h + 0.004, bevel * 1.25), 0, 44), 0.0052 * k, { c: gold }, 60, 7, true);
  // leather on the eight corners
  const q = 0.05 * k, out = 0.0055 * k;
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    const e = Math.min(q, d * 0.42);
    g.box(q, q, e, { at: [x * (w / 2 - q / 2 + out), y * (h / 2 - q / 2 + out), z * (d / 2 - e / 2 + out)], c: L }, Math.min(e * 0.45, 0.02 * k));
    g.ball(0.0048 * k, { at: [x * (w / 2 - q * 0.42), y * (h / 2 - q * 0.42), z * (d / 2 + out * 1.1)], c: gold }, 7);
  }
  // two belts all the way round, each with its buckle in front
  for (const s of [-1, 1]) {
    const x = s * w * belts;
    g.box(0.027 * k, h + 0.0125 * k, d + 0.0125 * k, { at: [x, 0, 0], c: L }, bevel * 0.9);
    const z = d / 2 + 0.0085 * k;
    g.tube(rim(rect(0.042 * k, 0.032 * k, 0.009 * k), z, 20).map(([a, b, c]): V3 => [a + x, b + h * 0.24, c]), 0.0046 * k, { c: gold, glow: 0.12 }, 26, 6, true);
    g.capsule(0.0036 * k, 0.026 * k, { at: [x, h * 0.24, z + 0.003 * k], c: gold }, 6);
    g.box(0.031 * k, 0.01 * k, 0.006 * k, { at: [x, h * 0.24 - 0.031 * k, z], c: lighten(leather, 0.12) }, 0.0025 * k);
  }
  if (o.handle !== false) {
    const y = h / 2;
    g.tube([[-0.04 * k, y, 0], [-0.037 * k, y + 0.026 * k, 0], [0, y + 0.039 * k, 0], [0.037 * k, y + 0.026 * k, 0], [0.04 * k, y, 0]], 0.0105 * k, { c: L }, 22, 9);
    for (const s of [-1, 1]) g.box(0.024 * k, 0.013 * k, 0.03 * k, { at: [s * 0.04 * k, y + 0.004 * k, 0], c: gold }, 0.004 * k);
  }
  return g;
}

/** Puts stickers on a face that looks at +z: [which, x, y, radius, turn]. */
export function stick(g: Geo, z: number, list: readonly (readonly [Sticker, number, number, number, number])[]): void {
  for (const [what, x, y, r, turn] of list) g.merge(sticker(what, r), { at: [x, y, z], rot: [0, 0, turn] });
}

/** A luggage tag hanging from its hole (the origin), 0.14 long, looking at +z. */
export function luggageTag(c: ColorLike, gold: ColorLike, sway?: [number, number]): Geo {
  const g = new Geo(), S = sway ? { sway } : {};
  const sh = rounded([[-0.053, -0.137], [0.053, -0.137], [0.053, -0.014], [0.026, 0.014], [-0.026, 0.014], [-0.053, -0.014]], 0.016);
  g.extrude(sh, 0.015, { c: { y: [shade(c, 0.12), lighten(c, 0.12)] }, ...S }, 0.005, 4);
  g.tube(rim(rounded([[-0.046, -0.13], [0.046, -0.13], [0.046, -0.017], [0.022, 0.007], [-0.022, 0.007], [-0.046, -0.017]], 0.013), 0.0078, 44), 0.0022, { c: lighten(c, 0.42), ...S }, 60, 5, true);
  // the card inside: a golden plane on its way, and two lines written
  g.extrude(rect(0.077, 0.098, 0.011), 0.005, { at: [0, -0.073, 0.0085], c: { y: ['#FFF3DC', '#FFFEFA'] }, ...S }, 0.0018, 4);
  g.merge(toyPlane(gold, lighten(gold, 0.16), '#FFFFFF'), { at: [0.001, -0.056, 0.0165], rot: [0, 0, -0.72], s: [0.068, 0.068, 0.075] });
  for (const [y, l, x] of [[-0.099, 0.044, -0.004], [-0.1115, 0.028, -0.012]] as const) g.capsule(0.0032, l, { at: [x, y, 0.0125], rot: [0, 0, Math.PI / 2], s: [1, 1, 0.6], c: '#8E7BE0', ...S }, 6);
  g.hoop(0.0095, 0.0036, { at: [0, -0.003, 0.0085], c: gold, ...S }, 16, 6);
  return g;
}
