/**
 * What the Pasaporte de inglés gives for its stamps (docs/CHATS.md): the luggage tag, the aviator's hat and the little suitcase.
 * (The flying suitcase, the last one, is a ride: src/engine/models/rides.ts.)
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { lighten, mix, shade } from '../../kit/palette';
import { luggageTag, stick, suitcase } from '../../models/luggage';
import { TORSO_Z } from '../rig';
import { straps } from './back';
import { SK, SKZ, bend, capShell, def, ellipse, extrudeGeo, headBand, lerpY, onSkull, pick, sheet, skullR, softPoly, torsoFront, torsoR } from './fit';

// ── a ribbon round the neck with a luggage tag ──
def('neck', 'tag_luggage', colors => {
  const ribbon = pick(colors, 0, '#5FC4DA'), tag = pick(colors, 1, '#7C6BD6'), gold = pick(colors, 2, '#FFD25E');
  const g = new Geo(), y0 = 0.31;
  const rx = torsoR(0.415) + 0.0126;
  g.tube(ellipse(0.415, rx, rx * TORSO_Z, 22), 0.011, { c: shade(ribbon, 0.1) }, 30, 7, true);
  for (const s of [-1, 1]) {
    const a = (y: number): number => s * lerpY(y, y0, -0.006, 0.43, 0.072), b = (y: number): number => s * lerpY(y, y0, 0.02, 0.43, 0.104);
    sheet(g, y0, 0.43, s < 0 ? b : a, s < 0 ? a : b, 0.008, 0.012, { c: { y: [shade(ribbon, 0.12), ribbon] } }, { nu: 4, nv: 10 });
  }
  // the clip, and the tag that hangs from it over the tummy
  const z = torsoFront(0, y0) + 0.026;
  g.box(0.034, 0.02, 0.016, { at: [0, y0 + 0.002, z], c: { y: [shade(gold, 0.16), lighten(gold, 0.14)] } }, 0.005);
  g.hoop(0.0125, 0.0042, { at: [0, y0 - 0.016, z + 0.004], c: gold }, 16, 6);
  g.merge(luggageTag(tag, gold), { at: [0.002, y0 - 0.027, z + 0.012], rot: [-0.03, 0, 0.09], s: 1.06 });
  return { torso: g };
});

// ── a leather flying hat, its flaps down and its goggles up ──
def('head', 'hat_aviator', colors => {
  const hide = pick(colors, 0, '#B5714A'), wool = pick(colors, 1, '#FFF1D9'), glass = pick(colors, 2, '#8FD8F2');
  const h = new Geo(), GOLD = '#FFD25E', dark = shade(hide, 0.34);
  capShell(h, 0.045, 0.02, { c: { y: [shade(hide, 0.16), lighten(hide, 0.12)] } }, 36);
  // the cap is sewn from four pieces: a seam to each side of the middle, with its stitches
  const over = (x: number, a: number, up: number): V3 => {
    const k = Math.sqrt(Math.max(0, 1 - (x / (SK.a + 0.02)) ** 2));
    return [x, Math.cos(a) * (SK.b + 0.02 + up) * k, Math.sin(a) * (SK.c + 0.02 + up) * k];
  };
  for (const s of [-1, 1]) {
    const at = (a: number, dx: number, up: number): V3 => over(s * (0.088 + 0.03 * Math.cos(a) + dx), a, up);
    h.tube(Array.from({ length: 13 }, (_, i): V3 => at(-1.32 + i * 0.22, 0, 0.001)), 0.0055, { c: dark }, 34, 6);
    for (let i = 0; i < 13; i++) for (const d of [-0.014, 0.014]) h.ball(1, { at: at(-1.24 + i * 0.155, d, 0.0015), s: [0.0034, 0.0045, 0.0085], c: lighten(hide, 0.42) }, 5);
  }
  h.ball(0.02, { at: [0, SK.b + 0.024, 0], s: [1, 0.5, 1], c: { y: [dark, hide] } }, 12);
  // wool all round the edge
  const fluff = (path: V3[], r: number, n: number, closed: boolean): void => {
    h.tube(path, r, { c: { y: [shade(wool, 0.1), wool] } }, n * 2, 8, closed);
    const curve = new THREE.CatmullRomCurve3(path.map(p => new THREE.Vector3(...p)), closed);
    for (let i = 0; i < n; i++) { const p = curve.getPointAt((i + 0.5) / n), k = 0.82 + 0.3 * Math.abs(Math.sin(i * 2.3)); h.ball(r * k, { at: [p.x, p.y + r * 0.2 * Math.sin(i * 1.7), p.z], s: [1.12, 1.08, 1.12], c: { y: [shade(wool, 0.08), lighten(wool, 0.12)] } }, 8); }
  };
  const ry = 0.05, R = SK.a * Math.sqrt(1 - (ry / SK.b) ** 2) + 0.021;
  fluff(ellipse(ry, R, R * SKZ, 26), 0.0215, 30, true);
  // the flaps over the ears, lined with the same wool, and their straps
  const flap: [number, number][] = [[-0.082, 0.05], [0.082, 0.05], [0.07, -0.062], [0.03, -0.132], [-0.03, -0.132], [-0.07, -0.062]];
  for (const s of [-1, 1]) {
    const Y = -0.03, sh = softPoly(flap, 0.04);
    // it lies along the cheek: (u, v) on the flap goes round the head, a little looser towards its tip
    const lay = (u: number, v: number, up: number): V3 => {
      const y = Y + v, r = skullR(Math.max(y, -0.2)) * 0.66 + SK.a * 0.34 + 0.031 + up, a = s * 1.4 - (s * u) / (r * 0.96);
      return [Math.sin(a) * r, y, Math.cos(a) * r * SKZ];
    };
    // (split into rows, so that it can bend)
    const cut = extrudeGeo(sh, 0.024, 0.009, 6).toNonIndexed();
    h.add(bend(cut, v => { v.set(...lay(v.x, v.y, v.z)); }), { c: { y: [shade(hide, 0.18), lighten(hide, 0.06)] } });
    const edge = sh.getSpacedPoints(40).slice(0, -1).filter(p => p.y < 0.035).sort((p, q) => Math.atan2(p.x, -(p.y - 0.05)) - Math.atan2(q.x, -(q.y - 0.05)));
    for (const [i, p] of edge.entries()) h.ball(0.0165 * (0.9 + 0.26 * Math.abs(Math.sin(i * 2.1))), { at: lay(p.x * 1.03, p.y * 1.02, -0.003), c: { y: [shade(wool, 0.08), lighten(wool, 0.12)] } }, 8);
    const f = lay(0, -0.015, 0.0165);
    h.star(0.03, 0.01, { at: f, q: onSkull(s * 1.4, Y - 0.015).q, c: { y: [shade(GOLD, 0.14), lighten(GOLD, 0.16)] } });
    // the strap swings, its buckle at the end
    const [x, y, z] = lay(0, -0.128, 0.004);
    h.blade([[x, y, z], [x + s * 0.008, y - 0.04, z + 0.006], [x + s * 0.004, y - 0.082, z + 0.012]], () => 0.013, 0.007, { c: { y: [dark, hide] }, sway: [0.08, 0.28] }, 6, [1, 0, 0]);
    h.hoop(0.013, 0.004, { at: [x + s * 0.004, y - 0.09, z + 0.0125], rot: [0, Math.PI / 2, 0], c: GOLD, sway: 0.28 }, 14, 6);
  }
  // goggles pushed up on the forehead
  const gy = 0.142;
  headBand(h, gy, 0.0275, 0.0145, { c: { y: [shade(dark, 0.1), dark] } });
  for (const s of [-1, 1]) {
    const p = onSkull(s * 0.36, gy, 0.034), e = new Geo();
    e.add(new THREE.CylinderGeometry(0.071, 0.066, 0.034, 26, 1, true).rotateX(Math.PI / 2), { c: { y: [shade(GOLD, 0.3), shade(GOLD, 0.05)] } });
    e.hoop(0.0705, 0.0125, { at: [0, 0, 0.016], c: { y: [shade(GOLD, 0.18), lighten(GOLD, 0.18)] } }, 28, 9);
    e.ball(1, { at: [0, 0, 0.007], s: [0.066, 0.066, 0.017], c: { fn: v => new THREE.Color(mix(glass, '#5C8FE0', 0.42)).lerp(new THREE.Color(lighten(glass, 0.3)), Math.min(1, Math.max(0, (v.y + 0.066) / 0.132))) }, glow: 0.22 }, 22);
    e.ball(1, { at: [-0.022, 0.024, 0.0205], rot: [0, 0, 0.7], s: [0.0085, 0.022, 0.003], c: '#FFFFFF', glow: 0.7 }, 8);
    e.ball(1, { at: [0.002, 0.036, 0.0185], s: [0.0065, 0.0065, 0.003], c: '#FFFFFF', glow: 0.7 }, 6);
    h.merge(e, { at: p.at, q: p.q });
  }
  const m = onSkull(0, gy, 0.044);
  h.box(0.05, 0.02, 0.016, { at: m.at, q: m.q, c: { y: [shade(GOLD, 0.2), GOLD] } }, 0.006);
  const g = new Geo();
  g.merge(h, { rot: [-0.07, 0, 0] });
  return { head: g };
});

// ── a little suitcase to carry on the back ──
def('back', 'pack_suitcase', colors => {
  const body = pick(colors, 0, '#5FC9C4'), hide = pick(colors, 1, '#B5714A'), gold = pick(colors, 2, '#FFD25E');
  const g = new Geo(), c = suitcase(0.292, 0.222, 0.108, { body, leather: hide, gold }, { belts: 0.335 });
  stick(c, 0.0545, [['plane', -0.034, 0.05, 0.036, 0.12], ['hi', 0.037, -0.052, 0.036, -0.12], ['heart', -0.047, -0.048, 0.028, 0.28]]);
  // on the sides, where they show as well
  for (const s of [-1, 1]) { const one = new Geo(); stick(one, 0, [[s > 0 ? 'sun' : 'flag', 0, 0.012, 0.031, s * 0.2]]); c.merge(one, { at: [s * 0.1465, 0, 0.0], rot: [0, s * Math.PI / 2, 0] }); }
  // its own tag swings from the handle
  const tag = luggageTag('#F56F9A', gold, [0.06, 0.24]);
  c.tube([[0.03, 0.143, 0.004], [0.052, 0.128, 0.034], [0.06, 0.106, 0.06]], 0.0042, { c: hide }, 8, 5);
  c.merge(tag, { at: [0.0605, 0.1, 0.0635], rot: [0.06, 0.1, 0.16], s: 0.62 });
  g.merge(c, { at: [0, 0.29, -0.243], rot: [0.05, Math.PI, 0] });
  straps(g, hide);
  return { torso: g };
});
