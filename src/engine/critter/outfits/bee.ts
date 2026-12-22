/**
 * The Lentes de Abeja ("El secreto del Faro", chapter 9): thick honey frames with six-sided cells, pearly glass the
 * eyes show through, striped temples and two springy antennae. c0 frame, c1 stripes, c2 glass.
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { lighten, mix, shade } from '../../kit/palette';
import { def, pick, softPoly } from './fit';

const TAU = Math.PI * 2;
/** A cell of the honeycomb standing on a point, its corners just rounded. */
const cell = (r: number, round: number): THREE.Shape => softPoly(Array.from({ length: 6 }, (_, i): [number, number] => { const a = (i / 6) * TAU + TAU / 12; return [Math.cos(a) * r, Math.sin(a) * r]; }), round);
const ringOf = (r: number, round: number): V3[] => cell(r, round).getSpacedPoints(42).slice(0, -1).map((p): V3 => [p.x, p.y, 0]);

def('face', 'glasses_bee', colors => {
  const frame = pick(colors, 0, '#FFC93C'), dark = pick(colors, 1, '#3A2A45'), pearl = pick(colors, 2, '#B7A2FF');
  const g = new Geo(), glass = new Geo(), brown = mix(dark, '#7A4A2E', 0.55);
  const honey = new THREE.Color(frame), stripe = new THREE.Color(brown), out = new THREE.Color();
  const lav = new THREE.Color(mix(pearl, '#FFFFFF', 0.25)), mint = new THREE.Color('#B9F5E2'), pink = new THREE.Color('#FFD3EC');
  for (const s of [-1, 1]) {
    const xf = { at: [s * 0.119, 0.002, 0.276] as V3, rot: [0, s * 0.26, 0] as V3 }, one = new Geo(), pane = new Geo();
    one.tube(ringOf(0.1, 0.03), 0.0185, { c: { y: [shade(frame, 0.09), lighten(frame, 0.24)] } }, 60, 9, true);
    // a thin pearly lip inside the frame, and a glint on its shoulder
    one.tube(ringOf(0.083, 0.024), 0.0065, { c: { fn: p => out.copy(lav).lerp(p.x * s > 0 ? mint : pink, Math.min(1, Math.abs(p.x) * 11)) }, glow: 0.25 }, 48, 6, true);
    one.tube([[-0.066, 0.05, 0.017], [-0.044, 0.068, 0.0185], [-0.02, 0.083, 0.0175]], 0.005, { c: '#FFFFFF', glow: 0.35 }, 8, 6);
    g.merge(one, xf);
    // the pane: lavender above, mint below
    pane.add(new THREE.ShapeGeometry(cell(0.084, 0.024), 6), { c: { fn: p => out.copy(mint).lerp(lav, THREE.MathUtils.clamp(p.y * 7 + 0.45, 0, 1)) } });
    glass.merge(pane, { at: [xf.at[0], xf.at[1], xf.at[2] + 0.004], rot: xf.rot });
    // temples like a bee's tummy
    const arm: V3[] = [[s * 0.212, 0.006, 0.252], [s * 0.27, 0.014, 0.192], [s * 0.308, 0.016, 0.1], [s * 0.314, 0.006, -0.01]];
    g.tube(arm, 0.0215, { c: { fn: (_p, _n, t) => out.copy(Math.floor(t * 7) % 2 ? stripe : honey) } }, 56, 8);
    // a little spring that leans out, with its ball
    const foot: V3 = [s * 0.128, 0.105, 0.272], coil: V3[] = [], turns = 3.5, H = 0.12;
    for (let i = 0; i <= 34; i++) {
      const t = i / 34, a = t * turns * TAU;
      coil.push([foot[0] + s * (0.012 * t + 0.045 * t * t) + Math.cos(a) * 0.0135, foot[1] + t * H, foot[2] + 0.012 * t + Math.sin(a) * 0.0135]);
    }
    g.ball(0.018, { at: foot, c: brown }, 10);
    g.tube(coil, 0.0062, { c: brown, sway: [0.02, 0.35] }, 62, 5);
    g.ball(0.031, { at: [foot[0] + s * 0.06, foot[1] + H + 0.022, foot[2] + 0.014], c: { y: [shade(frame, 0.1), lighten(frame, 0.2)] }, sway: 0.35 }, 14);
    g.ball(0.008, { at: [foot[0] + s * 0.06 - 0.011, foot[1] + H + 0.036, foot[2] + 0.038], c: '#FFFFFF', sway: 0.35, glow: 0.3 }, 7);
  }
  g.tube([[-0.034, 0.02, 0.297], [0, 0.034, 0.304], [0.034, 0.02, 0.297]], 0.0155, { c: { y: [shade(frame, 0.12), lighten(frame, 0.08)] } }, 8, 8);
  return { face: g, glass };
});
