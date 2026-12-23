/**
 * The catches of the Pesca activity: sea fish of the pier, reef fish of Cayo Coral, pond fish of
 * Bosque Susurro, and an old boot. Built from the fish kit; colour slots c0, c1, c2 as in modelKit.
 * Every fish is posed a little toward the viewer, nose up, so its thumbnail shows the flank and the face.
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { col, mix } from '../../kit/palette';
import { defineModels, type Model } from '../types';
import { C, hi, lo, INK, WHITE, pose, bead, add } from './common';
import { anal, body, dorsal, dots, face, fin, gloss, ramp, shaded, shades, sideFins, step, tail, type Body } from './fishKit';

/** Lay the finished fish for its picture: turned a little toward the viewer, nose slightly up. */
const show = (g: Geo, yaw = 0.42, up = 0.14, roll = 0): Geo => pose(g, [roll, yaw, -up]);
const BLUSH = '#FF9FB5';

defineModels({
  // ───────── the pier (sea) ─────────

  fish_sardine: (p): Model => {
    const back = C(p, 0, '#4F9FDB'), silver = C(p, 1, '#E6F1F8');
    const g = new Geo();
    const flank = shaded(back, silver, WHITE);
    const b = body(g, {
      len: 0.34, belly: 0.1, swish: 0.016,
      h: [[0, 0], [0.04, 0.02], [0.14, 0.036], [0.4, 0.045], [0.7, 0.034], [0.9, 0.017], [1, 0.012]],
      w: [[0, 0], [0.05, 0.012], [0.2, 0.021], [0.5, 0.023], [0.8, 0.013], [1, 0.005]],
      // a thin golden line where the blue back meets the silver flank
      paint: (u, v, s) => { const c = flank(u, v, s); const k = step(0.2, 0.3, v) * (1 - step(0.34, 0.46, v)); return c.lerp(col('#FFE08A'), k * 0.7); },
    });
    const finC = mix(back, '#DDEBFA', 0.55);
    tail(g, b, { len: 0.085, spread: 0.07, notch: 0.62, paint: (r) => ramp(mix(back, silver, 0.3), finC)(r), rays: 6 });
    dorsal(g, b, { t0: 0.42, t1: 0.6, height: 0.04, rise: [0.5, 1, 0.5, 0.2], lean: 0.7, paint: (r) => ramp(back, finC)(r), rays: 4 });
    anal(g, b, { t0: 0.66, t1: 0.82, height: 0.022, rise: [0.4, 1, 0.4], lean: 0.6, paint: (r) => ramp(silver, finC)(r), rays: 3 });
    sideFins(g, b, { t: 0.24, v: -0.35, len: 0.05, wid: 0.03, down: 0.55, flare: 0.3, paint: (r) => ramp(silver, finC)(r), rays: 3 });
    dots(g, b, [[0.3, 0.16], [0.4, 0.16], [0.5, 0.16], [0.6, 0.15]], 0.0065, lo(back, 0.35));
    gloss(g, b, 0.3, 0.72, 0.035, 0.007);
    face(g, b, { t: 0.085, v: 0.12, r: 0.0145, smile: 0.075, blush: BLUSH });
    return { soft: show(g), thumb: { y: 0.07, zoom: 0.95 } };
  },

  fish_bream: (p): Model => {
    const silver = C(p, 0, '#DCE8F2'), fins = C(p, 1, '#FFD45E');
    const g = new Geo();
    const base = shaded(mix(silver, '#7C93C9', 0.5), silver, WHITE);
    const b = body(g, {
      len: 0.26, belly: 0.12, swish: 0.014,
      h: [[0, 0], [0.04, 0.03], [0.16, 0.066], [0.42, 0.082], [0.7, 0.058], [0.9, 0.024], [1, 0.016]],
      w: [[0, 0], [0.06, 0.016], [0.25, 0.027], [0.5, 0.028], [0.8, 0.015], [1, 0.006]],
      // five soft grey bars
      paint: (u, v, s) => { const c = base(u, v, s); const bar = Math.pow(Math.max(0, Math.sin((u - 0.2) * Math.PI * 9)), 2.2); return c.lerp(col('#8C9AC2'), bar * 0.34 * step(0.16, 0.24, u) * (1 - step(0.84, 0.92, u)) * step(-0.5, 0.2, v)); },
    });
    tail(g, b, { len: 0.075, spread: 0.07, notch: 0.42, paint: (r) => ramp(mix(fins, silver, 0.2), hi(fins, 0.35))(r), rays: 6 });
    dorsal(g, b, { t0: 0.22, t1: 0.8, height: 0.05, rise: [0.5, 1, 0.9, 0.75, 0.6, 0.35], lean: 0.35, scallop: 0.16, paint: (r) => ramp(mix(silver, fins, 0.45), fins)(r), rays: 8 });
    anal(g, b, { t0: 0.56, t1: 0.84, height: 0.034, rise: [0.7, 1, 0.5], lean: 0.5, paint: (r) => ramp(mix(silver, fins, 0.5), fins)(r), rays: 4 });
    sideFins(g, b, { t: 0.27, v: -0.3, len: 0.06, wid: 0.034, down: 0.5, flare: 0.3, paint: (r) => ramp(mix(silver, fins, 0.5), hi(fins, 0.3))(r), rays: 4 });
    gloss(g, b, 0.3, 0.74, 0.03, 0.009);
    face(g, b, { t: 0.11, v: 0.2, r: 0.0165, smile: 0.09, blush: BLUSH });
    return { soft: show(g), thumb: { y: 0.09, zoom: 0.95 } };
  },

  fish_snapper: (p): Model => {
    const red = C(p, 0, '#F2575A'), rose = C(p, 1, '#FF9C8E');
    const g = new Geo();
    const b = body(g, {
      len: 0.33, belly: 0.12, swish: 0.02,
      h: [[0, 0], [0.035, 0.026], [0.13, 0.055], [0.34, 0.07], [0.62, 0.056], [0.88, 0.024], [1, 0.016]],
      w: [[0, 0], [0.06, 0.018], [0.25, 0.031], [0.5, 0.031], [0.8, 0.016], [1, 0.006]],
      paint: shaded(red, rose, '#FFE3D6'),
    });
    const finA = mix(red, '#FF7A4D', 0.4), finB = hi(finA, 0.35);
    tail(g, b, { len: 0.09, spread: 0.08, notch: 0.34, paint: (r) => ramp(finA, finB)(r), rays: 6 });
    dorsal(g, b, { t0: 0.2, t1: 0.8, height: 0.052, rise: [0.6, 1, 0.9, 0.7, 0.75, 0.4], lean: 0.4, scallop: 0.22, paint: (r) => ramp(red, finB)(r), rays: 8 });
    anal(g, b, { t0: 0.6, t1: 0.82, height: 0.034, rise: [0.7, 1, 0.5], lean: 0.5, paint: (r) => ramp(rose, finB)(r), rays: 4 });
    sideFins(g, b, { t: 0.27, v: -0.32, len: 0.07, wid: 0.036, down: 0.55, flare: 0.3, paint: (r) => ramp(rose, finB)(r), rays: 4 });
    sideFins(g, b, { t: 0.36, v: -0.92, len: 0.045, wid: 0.026, down: 1.0, flare: 0.2, paint: (r) => ramp(rose, finB)(r), rays: 3 });
    gloss(g, b, 0.3, 0.72, 0.036, 0.009);
    face(g, b, { t: 0.1, v: 0.22, r: 0.0175, ring: '#FFE27A', smile: 0.095, blush: '#FFC2B0' });
    return { soft: show(g), thumb: { y: 0.08, zoom: 0.95 } };
  },

  fish_puffer: (p): Model => {
    const sand = C(p, 0, '#F4C95F'), spots = C(p, 1, '#B9783F');
    const g = new Geo();
    const b = body(g, {
      len: 0.23, belly: 0.16, swish: 0.01, rings: 40, radial: 22,
      h: [[0, 0], [0.03, 0.04], [0.14, 0.078], [0.42, 0.092], [0.72, 0.066], [0.9, 0.026], [1, 0.015]],
      w: [[0, 0], [0.04, 0.036], [0.16, 0.072], [0.44, 0.088], [0.72, 0.06], [0.9, 0.02], [1, 0.007]],
      paint: shaded(lo(sand, 0.1), sand, '#FFF6E2'),
    });
    // soft little spikes with cream tips, all over except the face
    const spike = (t: number, v: number, s: number): void => {
      const at = b.skin(t, v, s), n = b.out(t, v, s);
      g.cone(0.008, 0.02, { at: add(at, n, 0.007), q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...n)), c: { y: [mix(sand, '#FFF6E2', 0.4), '#FFFDF4'] } }, 6);
    };
    for (const s of [1, -1]) for (let i = 0; i < 6; i++) for (let k = 0; k < 6; k++) {
      const t = 0.24 + i * 0.105 + (k % 2) * 0.05, v = -0.86 + k * 0.345;
      if (t < 0.86) spike(t, v, s);
    }
    dots(g, b, [[0.3, 0.62], [0.44, 0.74], [0.58, 0.6], [0.4, 0.4], [0.54, 0.34], [0.68, 0.42]], 0.011, spots);
    const finA = mix(sand, '#FFE9A8', 0.4), finB = '#FFF3C9';
    tail(g, b, { len: 0.05, spread: 0.034, notch: -0.2, paint: (r) => ramp(finA, finB)(r), rays: 5 });
    dorsal(g, b, { t0: 0.7, t1: 0.86, height: 0.03, rise: [0.5, 1, 0.5], lean: 0.6, paint: (r) => ramp(finA, finB)(r), rays: 3 });
    anal(g, b, { t0: 0.72, t1: 0.86, height: 0.024, rise: [0.5, 1, 0.5], lean: 0.6, paint: (r) => ramp(finA, finB)(r), rays: 3 });
    sideFins(g, b, { t: 0.36, v: -0.05, len: 0.04, wid: 0.04, down: 0.2, flare: 0.75, paint: (r) => ramp(finA, finB)(r), rays: 4 });
    // puckered mouth
    g.hoop(0.0085, 0.0045, { at: [-0.117, -0.012, 0], rot: [0, Math.PI / 2, 0], c: '#FF8FA8' }, 12, 6);
    face(g, b, { t: 0.13, v: 0.3, r: 0.021, smile: 0, blush: BLUSH });
    return { soft: show(g, 0.5, 0.1), thumb: { y: 0.1, zoom: 0.95 } };
  },

  fish_flying: (p): Model => {
    const back = C(p, 0, '#3F86E0'), wing = C(p, 1, '#BFE6FF');
    const g = new Geo();
    const b = body(g, {
      len: 0.32, belly: 0.08, swish: 0.012,
      h: [[0, 0], [0.04, 0.02], [0.15, 0.036], [0.4, 0.042], [0.7, 0.03], [0.9, 0.015], [1, 0.011]],
      w: [[0, 0], [0.05, 0.015], [0.2, 0.026], [0.5, 0.026], [0.8, 0.013], [1, 0.005]],
      paint: shaded(back, mix(back, '#E9F4FF', 0.72), WHITE),
    });
    const finB = hi(wing, 0.4);
    tail(g, b, { len: 0.09, spread: 0.06, notch: 0.6, lower: 1.35, paint: (r) => ramp(mix(back, wing, 0.4), finB)(r), rays: 6 });
    dorsal(g, b, { t0: 0.66, t1: 0.82, height: 0.026, rise: [0.6, 1, 0.4], lean: 0.6, paint: (r) => ramp(back, finB)(r), rays: 3 });
    anal(g, b, { t0: 0.68, t1: 0.82, height: 0.02, rise: [0.6, 1, 0.4], lean: 0.6, paint: (r) => ramp(wing, finB)(r), rays: 3 });
    // the wings: long side fins opened wide, tinted at the root
    sideFins(g, b, { t: 0.25, v: 0.3, len: 0.2, wid: 0.115, down: -0.5, flare: 0.86, thick: 0.004, scallop: 0.08, paint: (r) => ramp(mix(back, wing, 0.55), finB, 0.8)(r), rays: 7 });
    sideFins(g, b, { t: 0.52, v: -0.75, len: 0.075, wid: 0.045, down: 0.5, flare: 0.5, thick: 0.004, paint: (r) => ramp(wing, finB)(r), rays: 4 });
    gloss(g, b, 0.3, 0.72, 0.032, 0.007);
    face(g, b, { t: 0.09, v: 0.12, r: 0.0155, smile: 0.08, blush: BLUSH });
    return { soft: show(g, 0.5, 0.2), thumb: { y: 0.1, zoom: 1 } };
  },

  fish_sail: (p): Model => {
    const back = C(p, 0, '#2F5FC4'), sail = C(p, 1, '#4C7FF0');
    const g = new Geo();
    const b = body(g, {
      len: 0.36, belly: 0.06, swish: 0.02,
      h: [[0, 0], [0.03, 0.014], [0.12, 0.034], [0.34, 0.046], [0.62, 0.036], [0.88, 0.014], [1, 0.009]],
      w: [[0, 0], [0.05, 0.012], [0.2, 0.024], [0.5, 0.024], [0.8, 0.012], [1, 0.004]],
      paint: shaded(back, mix(back, '#DDEBFF', 0.75), WHITE),
    });
    // the bill
    const nose = b.mid(0.01);
    g.taper([[nose[0] + 0.012, nose[1] + 0.002, 0], [nose[0] - 0.05, nose[1] + 0.006, 0], [nose[0] - 0.105, nose[1] + 0.012, 0]], t => 0.0095 * (1 - t) + 0.0015, { c: { y: [mix(back, '#DDEBFF', 0.5), back] } }, 8, 7, false);
    // the sail: tall, spotted, a little wavy edge
    const sailPaint = (r: number, s: number): THREE.Color => {
      const c = ramp(mix(sail, back, 0.35), hi(sail, 0.25))(r);
      const spots = Math.pow(Math.max(0, Math.sin(s * Math.PI * 9) * Math.sin(r * Math.PI * 3.2)), 3);
      return c.lerp(col(lo(back, 0.3)), spots * 0.75);
    };
    dorsal(g, b, { t0: 0.1, t1: 0.74, height: 0.15, rise: [0.5, 0.95, 1, 0.92, 0.8, 0.62, 0.3], lean: 0.2, scallop: 0.1, thick: 0.005, paint: sailPaint, rays: 12 });
    const finB = hi(sail, 0.45);
    tail(g, b, { len: 0.1, spread: 0.1, notch: 0.72, paint: (r) => ramp(back, mix(sail, finB, 0.5))(r), rays: 6 });
    anal(g, b, { t0: 0.64, t1: 0.8, height: 0.03, rise: [0.6, 1, 0.4], lean: 0.7, paint: (r) => ramp(back, finB)(r), rays: 3 });
    sideFins(g, b, { t: 0.2, v: -0.4, len: 0.085, wid: 0.03, down: 0.75, flare: 0.3, paint: (r) => ramp(back, finB)(r), rays: 3 });
    gloss(g, b, 0.3, 0.7, 0.04, 0.007);
    face(g, b, { t: 0.1, v: 0.15, r: 0.0155, smile: 0.085, blush: BLUSH });
    return { soft: show(g, 0.4, 0.16), thumb: { y: 0.11, zoom: 1.05 } };
  },

  // ───────── the reef (Cayo Coral) ─────────

  fish_clown: (p): Model => {
    const orange = C(p, 0, '#FF8A3D'), band = C(p, 1, '#FFFDF6');
    const g = new Geo();
    const base = shaded(lo(orange, 0.12), orange, hi(orange, 0.4));
    const edge = col(mix(INK, orange, 0.12)), white = col(band);
    // three white bands with a dark edge; [from, to]
    const bands: [number, number][] = [[0.2, 0.31], [0.5, 0.63], [0.87, 0.96]];
    const e = 0.014;
    const b = body(g, {
      len: 0.25, belly: 0.14, swish: 0.014, rings: 48,
      h: [[0, 0], [0.035, 0.03], [0.14, 0.056], [0.4, 0.066], [0.7, 0.05], [0.9, 0.026], [1, 0.02]],
      w: [[0, 0], [0.05, 0.022], [0.22, 0.036], [0.5, 0.037], [0.8, 0.02], [1, 0.008]],
      cuts: bands.flatMap(([a, z]) => [a - e, a, z, z + e]),
      paint: (u, v, s) => {
        for (const [a, z] of bands) {
          if (u >= a && u <= z) return white.clone();
          if ((u >= a - e && u < a) || (u > z && u <= z + e)) return edge.clone();
        }
        return base(u, v, s);
      },
    });
    // rounded fins with a dark rim
    const rim = (r: number): THREE.Color => (r > 0.86 ? edge.clone() : ramp(orange, hi(orange, 0.25))(r / 0.86));
    tail(g, b, { len: 0.06, spread: 0.05, notch: -0.25, paint: rim, rays: 6 });
    dorsal(g, b, { t0: 0.24, t1: 0.82, height: 0.04, rise: [0.5, 1, 0.75, 0.55, 0.85, 0.5], lean: 0.3, paint: rim, rays: 8 });
    anal(g, b, { t0: 0.6, t1: 0.84, height: 0.032, rise: [0.6, 1, 0.5], lean: 0.4, paint: rim, rays: 4 });
    sideFins(g, b, { t: 0.36, v: -0.25, len: 0.055, wid: 0.045, down: 0.45, flare: 0.5, paint: rim, rays: 5 });
    sideFins(g, b, { t: 0.42, v: -0.95, len: 0.04, wid: 0.03, down: 1.0, flare: 0.2, paint: rim, rays: 3 });
    gloss(g, b, 0.4, 0.72, 0.022, 0.008);
    face(g, b, { t: 0.105, v: 0.2, r: 0.0175, smile: 0.09, blush: '#FFB4A0' });
    if (p.shades) shades(g, b, { t: 0.115, v: 0.22, r: 0.0175 });
    return { soft: show(g), thumb: { y: 0.08, zoom: 0.95 } };
  },

  fish_angel: (p): Model => {
    const yellow = C(p, 0, '#FFD75E'), stripe = C(p, 1, '#5B6FE0');
    const g = new Geo();
    const base = shaded(mix(yellow, '#FFB03D', 0.35), yellow, '#FFF6CF');
    const st = col(stripe), stEdge = col('#FFFFFF');
    const bars: [number, number][] = [[0.085, 0.15], [0.44, 0.54]];
    const e = 0.012;
    const b = body(g, {
      len: 0.2, belly: 0.05, swish: 0.01, rings: 46,
      h: [[0, 0], [0.04, 0.03], [0.16, 0.078], [0.42, 0.108], [0.7, 0.085], [0.9, 0.03], [1, 0.016]],
      w: [[0, 0], [0.06, 0.013], [0.25, 0.021], [0.5, 0.022], [0.8, 0.012], [1, 0.005]],
      cuts: bars.flatMap(([a, z]) => [a - e, a, z, z + e]),
      paint: (u, v, s) => {
        for (const [a, z] of bars) {
          if (u >= a && u <= z) return st.clone();
          if ((u >= a - e && u < a) || (u > z && u <= z + e)) return stEdge.clone();
        }
        return base(u, v, s);
      },
    });
    // long swept fins ending in trailing points
    const fp = (r: number): THREE.Color => ramp(mix(yellow, stripe, 0.12), mix(stripe, '#C8D2FF', 0.25), 1.4)(r);
    dorsal(g, b, { t0: 0.3, t1: 0.92, height: 0.12, rise: [0.25, 0.5, 0.62, 0.8, 1], lean: 0.75, paint: fp, rays: 8 });
    anal(g, b, { t0: 0.34, t1: 0.92, height: 0.12, rise: [0.2, 0.42, 0.6, 0.8, 1], lean: 0.75, paint: fp, rays: 8 });
    tail(g, b, { len: 0.06, spread: 0.05, notch: 0.25, paint: (r) => ramp(yellow, '#FFF3B8')(r), rays: 6 });
    sideFins(g, b, { t: 0.33, v: -0.2, len: 0.05, wid: 0.03, down: 0.4, flare: 0.5, paint: (r) => ramp(yellow, '#FFF3B8')(r), rays: 4 });
    gloss(g, b, 0.32, 0.6, 0.016, 0.01);
    face(g, b, { t: 0.118, v: 0.16, r: 0.0165, smile: 0.085, blush: BLUSH });
    return { soft: show(g, 0.38, 0.06), thumb: { y: 0.13, zoom: 1.05 } };
  },

  fish_parrot: (p): Model => {
    const teal = C(p, 0, '#2EC4B6'), pink = C(p, 1, '#FF7FA6');
    const g = new Geo();
    const cT = col(teal), cP = col(pink), cV = col('#8A7BE8'), cY = col('#FFE066');
    const b = body(g, {
      len: 0.3, belly: 0.12, swish: 0.018,
      h: [[0, 0], [0.025, 0.036], [0.1, 0.062], [0.34, 0.072], [0.64, 0.058], [0.88, 0.028], [1, 0.02]],
      w: [[0, 0], [0.04, 0.024], [0.2, 0.036], [0.5, 0.036], [0.8, 0.018], [1, 0.007]],
      // pink cheeks and belly, teal flank, violet toward the tail, a sunny line along the back
      paint: (u, v) => {
        const c = cT.clone().lerp(cV, step(0.6, 0.98, u) * 0.85);
        c.lerp(cP, Math.max(step(0.3, 0.04, u) * step(0.5, -0.2, v), step(-0.25, -0.85, v) * 0.9));
        c.lerp(cY, step(0.72, 0.95, v) * step(0.1, 0.25, u) * 0.9);
        return c.lerp(col('#FFFFFF'), v < 0 ? Math.pow(-v, 2) * 0.25 : 0);
      },
    });
    const fp = (r: number): THREE.Color => (r > 0.8 ? cP.clone() : ramp(teal, hi(teal, 0.3))(r / 0.8));
    tail(g, b, { len: 0.085, spread: 0.07, notch: 0.3, paint: (r) => (r > 0.82 ? cP.clone() : ramp(cV, hi(teal, 0.25))(r / 0.82)), rays: 6 });
    dorsal(g, b, { t0: 0.2, t1: 0.86, height: 0.036, rise: [0.6, 1, 0.95, 0.9, 0.7], lean: 0.3, paint: fp, rays: 9 });
    anal(g, b, { t0: 0.58, t1: 0.86, height: 0.03, rise: [0.7, 1, 0.6], lean: 0.4, paint: fp, rays: 5 });
    sideFins(g, b, { t: 0.3, v: -0.2, len: 0.065, wid: 0.04, down: 0.45, flare: 0.45, paint: (r) => ramp(pink, hi(pink, 0.4))(r), rays: 4 });
    // the beak
    const n = b.mid(0.012);
    g.ball(0.019, { at: [n[0] + 0.004, n[1] - 0.008, 0], s: [0.9, 0.8, 0.95], c: { y: ['#FFE9C8', '#FFFDF4'] } }, 10);
    gloss(g, b, 0.3, 0.7, 0.03, 0.009);
    face(g, b, { t: 0.115, v: 0.3, r: 0.017, smile: 0, blush: '#FFD0DC' });
    return { soft: show(g), thumb: { y: 0.08, zoom: 0.95 } };
  },

  fish_tang: (p): Model => {
    const blue = C(p, 0, '#3D7BEA'), yellow = C(p, 1, '#FFD23F');
    const g = new Geo();
    const base = shaded(lo(blue, 0.1), blue, hi(blue, 0.35));
    const navy = col('#27336E');
    const b = body(g, {
      len: 0.27, belly: 0.08, swish: 0.016, rings: 52, radial: 22,
      h: [[0, 0], [0.035, 0.03], [0.14, 0.064], [0.4, 0.08], [0.7, 0.06], [0.9, 0.024], [1, 0.016]],
      w: [[0, 0], [0.05, 0.016], [0.22, 0.026], [0.5, 0.027], [0.8, 0.014], [1, 0.006]],
      // the dark mark: along the back from behind the eye, and the whole tail base
      cuts: [0.2, 0.8],
      paint: (u, v, s) => {
        const c = base(u, v, s);
        const along = u > 0.2 ? step(0.5, 0.6, v) : 0;
        return c.lerp(navy, Math.max(along, u > 0.8 ? 1 : 0) * 0.95);
      },
    });
    tail(g, b, { len: 0.075, spread: 0.065, notch: 0.3, paint: (r, s) => (Math.abs(s - 0.5) > 0.4 ? navy.clone() : ramp(yellow, hi(yellow, 0.3))(r)), rays: 6 });
    dorsal(g, b, { t0: 0.2, t1: 0.88, height: 0.03, rise: [0.7, 1, 1, 0.95, 0.7], lean: 0.3, paint: (r) => (r > 0.78 ? navy.clone() : ramp(blue, hi(blue, 0.2))(r / 0.78)), rays: 9 });
    anal(g, b, { t0: 0.5, t1: 0.88, height: 0.026, rise: [0.7, 1, 0.9, 0.6], lean: 0.3, paint: (r) => (r > 0.78 ? navy.clone() : ramp(blue, hi(blue, 0.2))(r / 0.78)), rays: 6 });
    sideFins(g, b, { t: 0.3, v: -0.25, len: 0.06, wid: 0.036, down: 0.45, flare: 0.45, paint: (r) => ramp(blue, yellow, 0.7)(r), rays: 4 });
    gloss(g, b, 0.26, 0.5, 0.02, 0.007);
    face(g, b, { t: 0.11, v: 0.18, r: 0.0175, smile: 0.09, blush: '#9FC0FF' });
    return { soft: show(g), thumb: { y: 0.09, zoom: 0.95 } };
  },

  seahorse: (p): Model => {
    const base = C(p, 0, '#FFC24A'), fins = C(p, 1, '#FF9E6B');
    const g = new Geo();
    // the spine, from the curled tail tip up to the neck (seen from the side, facing −x)
    const path: V3[] = [];
    const cx = 0.012, cy = 0.05;
    for (let i = 0; i <= 10; i++) { const a = -0.4 + (i / 10) * Math.PI * 1.75; const r = 0.011 + 0.021 * (i / 10); path.push([cx + Math.cos(a) * r, cy - Math.sin(a) * r, 0]); }
    path.push([0.035, 0.105, 0], [0.022, 0.15, 0], [-0.002, 0.19, 0], [0.004, 0.235, 0], [0.014, 0.262, 0]);
    const rAt = (t: number): number => 0.005 + 0.011 * step(0, 0.42, t) + 0.024 * step(0.42, 0.7, t) * (1 - step(0.78, 1, t) * 0.55);
    g.taper(path, rAt, { s: [1, 1, 0.82], c: { fn: (q) => mix(lo(base, 0.12), hi(base, 0.25), Math.max(0, Math.min(1, 0.5 - q.x * 9))) } }, 46, 12, true);
    // belly ridges
    const curveP = new THREE.CatmullRomCurve3(path.map(v => new THREE.Vector3(...v)), false, 'catmullrom', 0.5);
    for (let i = 0; i < 9; i++) {
      const t = 0.44 + i * 0.05, c = curveP.getPointAt(t), d = curveP.getTangentAt(t);
      g.ring(rAt(t) * 0.98, 0.0028, { at: [c.x, c.y, 0], q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d), s: [1, 1, 0.82], c: hi(base, 0.45) }, 12, 4);
    }
    // head: a ball tipped forward, a long snout, a little crown
    const head: V3 = [-0.006, 0.276, 0];
    g.ball(0.034, { at: head, rot: [0, 0, 0.45], s: [1.12, 0.92, 0.84], c: { y: [lo(base, 0.1), hi(base, 0.25)] } }, 14);
    g.taper([[-0.028, 0.268, 0], [-0.056, 0.252, 0], [-0.082, 0.24, 0]], t => 0.013 - 0.004 * t, { c: { y: [base, hi(base, 0.2)] } }, 8, 8, false);
    g.ball(0.0105, { at: [-0.084, 0.239, 0], s: [0.7, 1, 1], c: hi(base, 0.5) }, 8);
    for (const [dx, dy, r] of [[-0.006, 0.034, 0.011], [0.008, 0.036, 0.0125], [0.022, 0.03, 0.0105]] as [number, number, number][]) g.ball(r, { at: [head[0] + dx, head[1] + dy, 0], c: fins }, 8);
    // back fin and little cheek fins
    fin(g, { root: [[0.047, 0.2, 0], [0.05, 0.158, 0]], tip: [[0.07, 0.212, 0], [0.086, 0.18, 0], [0.074, 0.15, 0]], paint: (r) => ramp(fins, hi(fins, 0.5))(r), rays: 5, rows: 4, scallop: 0.2 });
    for (const s of [1, -1]) {
      fin(g, { root: [[0.012, 0.262, s * 0.024], [0.012, 0.25, s * 0.024]], tip: [[0.03, 0.272, s * 0.034], [0.036, 0.256, s * 0.04], [0.03, 0.242, s * 0.034]], paint: (r) => ramp(fins, hi(fins, 0.5))(r), rays: 3, rows: 3 });
      // eye and blush
      const e: V3 = [-0.018, 0.283, s * 0.0275];
      g.ball(0.0115, { at: e, s: [1, 1, 0.5], c: WHITE }, 10);
      g.ball(0.0072, { at: [e[0] - 0.0015, e[1], e[2] + s * 0.004], s: [1, 1.06, 0.5], c: INK }, 9);
      bead(g, { at: [e[0] - 0.0035, e[1] + 0.003, e[2] + s * 0.007], s: 0.0026, c: WHITE }, 6, 4);
      g.add(new THREE.SphereGeometry(0.008, 8, 5), { at: [-0.012, 0.268, s * 0.027], s: [1, 0.8, 0.3], c: BLUSH });
    }
    return { soft: pose(g, [0, 0.45, 0]), thumb: { y: 0.15, zoom: 1.05 } };
  },

  manta_ray: (p): Model => {
    const back = C(p, 0, '#3F5FA8'), belly = C(p, 1, '#FFFFFF');
    const g = new Geo();
    const cB = col(back), cW = col(belly), cL = col(hi(back, 0.45));
    const span: [number, number][] = [[0, 0.012], [0.06, 0.05], [0.2, 0.1], [0.36, 0.2], [0.44, 0.235], [0.52, 0.19], [0.7, 0.085], [0.88, 0.02], [1, 0.006]];
    const b = body(g, {
      len: 0.26, rings: 46, radial: 24,
      h: [[0, 0], [0.05, 0.016], [0.25, 0.028], [0.5, 0.026], [0.8, 0.012], [1, 0.005]],
      w: span,
      // dark back with two pale shoulder marks, white underneath
      paint: (u, v, s) => {
        if (v < -0.05) return cW.clone();
        const c = cB.clone().lerp(cW, step(0.05, -0.05, v));
        const mark = 1 - step(0.05, 0.085, Math.hypot(u - 0.3, 0)) ;
        return c.lerp(cL, mark * step(0.2, 0.5, v) * (1 - step(0.86, 0.97, v)) * 0.85 + 0 * s);
      },
      // wing tips curl up, like a slow flap
      warp: (q) => [q[0], q[1] + 0.9 * q[2] * q[2] + 0.0, q[2]],
    });
    // head lobes and a whip tail
    for (const s of [1, -1]) g.taper([[-0.118, 0.004, s * 0.03], [-0.146, 0.002, s * 0.036], [-0.165, -0.004, s * 0.03]], t => 0.011 - 0.006 * t, { s: [1, 0.6, 1], c: cB }, 6, 7, true);
    g.taper([[0.125, 0.002, 0], [0.2, 0.004, 0.006], [0.28, 0.012, -0.004], [0.34, 0.022, 0.004]], t => 0.0055 * (1 - t) + 0.0012, { c: cB }, 10, 6, false);
    // eyes on the sides of the head, looking forward
    for (const s of [1, -1]) {
      const e: V3 = [-0.098, 0.016, s * 0.047];
      g.ball(0.0105, { at: e, s: [1, 1, 0.9], c: WHITE }, 10);
      g.ball(0.0068, { at: [e[0] - 0.004, e[1] + 0.001, e[2] + s * 0.003], c: INK }, 9);
      bead(g, { at: [e[0] - 0.0085, e[1] + 0.004, e[2] + s * 0.004], s: 0.0024, c: WHITE }, 6, 4);
      g.add(new THREE.SphereGeometry(0.0085, 8, 5), { at: [-0.08, 0.02, s * 0.06], s: [1, 0.3, 1], c: BLUSH });
    }
    void b;
    // banked toward the viewer so the picture shows the whole back
    return { soft: pose(g, [0.95, 0.5, -0.2]), thumb: { y: 0.13, zoom: 1.05 } };
  },

  // ───────── the pond (Bosque Susurro) ─────────

  fish_gold: (p): Model => {
    const gold = C(p, 0, '#FF9A2E'), veil = C(p, 1, '#FFD9A0');
    const g = new Geo();
    const b = body(g, {
      len: 0.19, belly: 0.2, swish: 0.012, radial: 20,
      h: [[0, 0], [0.04, 0.036], [0.16, 0.064], [0.4, 0.074], [0.7, 0.05], [0.9, 0.022], [1, 0.016]],
      w: [[0, 0], [0.05, 0.03], [0.2, 0.05], [0.45, 0.054], [0.75, 0.03], [1, 0.008]],
      paint: shaded(lo(gold, 0.08), gold, '#FFE9B0'),
    });
    const vp = (r: number): THREE.Color => ramp(mix(gold, veil, 0.25), hi(veil, 0.45), 0.8)(r);
    // a double, flowing tail
    tail(g, b, { len: 0.12, spread: 0.095, notch: 0.34, turn: 0.42, curl: 0.03, scallop: 0.1, paint: vp, rays: 7, thick: 0.005 });
    tail(g, b, { len: 0.12, spread: 0.095, notch: 0.34, turn: -0.42, curl: -0.03, scallop: 0.1, paint: vp, rays: 7, thick: 0.005 });
    dorsal(g, b, { t0: 0.26, t1: 0.8, height: 0.07, rise: [0.5, 1, 0.9, 0.8, 0.6], lean: 0.45, scallop: 0.08, paint: vp, rays: 7 });
    anal(g, b, { t0: 0.62, t1: 0.86, height: 0.04, rise: [0.6, 1, 0.6], lean: 0.6, paint: vp, rays: 4 });
    sideFins(g, b, { t: 0.33, v: -0.3, len: 0.06, wid: 0.04, down: 0.6, flare: 0.5, paint: vp, rays: 4 });
    sideFins(g, b, { t: 0.5, v: -0.9, len: 0.055, wid: 0.034, down: 0.95, flare: 0.3, paint: vp, rays: 3 });
    gloss(g, b, 0.34, 0.7, 0.02, 0.009);
    face(g, b, { t: 0.13, v: 0.22, r: 0.0195, smile: 0.1, blush: '#FFB0A0' });
    return { soft: show(g, 0.45, 0.1), thumb: { y: 0.09, zoom: 1 } };
  },

  fish_trout: (p): Model => {
    const green = C(p, 0, '#86A85C'), rose = C(p, 1, '#FF8FA8');
    const g = new Geo();
    const base = shaded(green, '#E9E6C8', '#FFFDF2');
    const cR = col(rose);
    const b = body(g, {
      len: 0.34, belly: 0.1, swish: 0.02,
      h: [[0, 0], [0.035, 0.022], [0.13, 0.042], [0.38, 0.052], [0.66, 0.042], [0.9, 0.022], [1, 0.018]],
      w: [[0, 0], [0.05, 0.016], [0.22, 0.027], [0.5, 0.028], [0.8, 0.016], [1, 0.007]],
      // the rosy stripe along the flank
      paint: (u, v, s) => base(u, v, s).lerp(cR, step(-0.42, -0.1, v) * (1 - step(0.14, 0.42, v)) * step(0.1, 0.2, u) * 0.8),
    });
    const finA = mix(green, '#F1E3B0', 0.5), finB = '#FFF3CF';
    tail(g, b, { len: 0.075, spread: 0.065, notch: 0.16, paint: (r) => ramp(finA, finB)(r), rays: 6 });
    dorsal(g, b, { t0: 0.4, t1: 0.58, height: 0.042, rise: [0.6, 1, 0.75, 0.4], lean: 0.5, paint: (r) => ramp(green, finB)(r), rays: 5 });
    dorsal(g, b, { t0: 0.8, t1: 0.87, height: 0.014, rise: [0.6, 1, 0.5], lean: 1.2, paint: (r) => ramp(green, finA)(r), rays: 2 });
    anal(g, b, { t0: 0.68, t1: 0.82, height: 0.03, rise: [0.6, 1, 0.5], lean: 0.6, paint: (r) => ramp(rose, finB)(r), rays: 4 });
    sideFins(g, b, { t: 0.23, v: -0.4, len: 0.055, wid: 0.03, down: 0.6, flare: 0.3, paint: (r) => ramp(rose, finB)(r), rays: 4 });
    sideFins(g, b, { t: 0.5, v: -0.95, len: 0.04, wid: 0.026, down: 1.0, flare: 0.2, paint: (r) => ramp(rose, finB)(r), rays: 3 });
    // freckles on the back
    const fr: [number, number][] = [];
    for (let i = 0; i < 11; i++) fr.push([0.2 + i * 0.062, 0.46 + ((i * 7) % 5) * 0.1]);
    dots(g, b, fr, 0.0052, lo(green, 0.45));
    gloss(g, b, 0.3, 0.76, 0.035, 0.007);
    face(g, b, { t: 0.09, v: 0.16, r: 0.0155, smile: 0.09, blush: BLUSH });
    return { soft: show(g), thumb: { y: 0.07, zoom: 0.95 } };
  },

  fish_catfish: (p): Model => {
    const plum = C(p, 0, '#8E7BB0'), cream = C(p, 1, '#FFF1DC');
    const g = new Geo();
    const b = body(g, {
      len: 0.32, belly: 0.1, swish: 0.03, radial: 20,
      h: [[0, 0], [0.03, 0.026], [0.12, 0.042], [0.36, 0.046], [0.66, 0.034], [0.9, 0.018], [1, 0.014]],
      // a broad, flat head
      w: [[0, 0], [0.03, 0.036], [0.12, 0.05], [0.3, 0.04], [0.6, 0.024], [0.85, 0.012], [1, 0.005]],
      paint: shaded(lo(plum, 0.1), plum, cream),
    });
    const finA = mix(plum, '#C8B8E8', 0.4), finB = '#E6DBFA';
    tail(g, b, { len: 0.08, spread: 0.06, notch: 0.1, paint: (r) => ramp(finA, finB)(r), rays: 6 });
    dorsal(g, b, { t0: 0.32, t1: 0.46, height: 0.045, rise: [0.8, 1, 0.5, 0.2], lean: 0.6, paint: (r) => ramp(plum, finB)(r), rays: 4 });
    dorsal(g, b, { t0: 0.72, t1: 0.86, height: 0.016, rise: [0.5, 1, 0.6], lean: 1.0, paint: (r) => ramp(plum, finA)(r), rays: 3 });
    anal(g, b, { t0: 0.6, t1: 0.86, height: 0.026, rise: [0.7, 1, 0.8, 0.5], lean: 0.4, paint: (r) => ramp(finA, finB)(r), rays: 5 });
    sideFins(g, b, { t: 0.24, v: -0.35, len: 0.06, wid: 0.034, down: 0.5, flare: 0.6, paint: (r) => ramp(finA, finB)(r), rays: 4 });
    // whiskers: two long ones from the lip, two short under the chin
    for (const s of [1, -1]) {
      const a = b.skin(0.03, -0.1, s);
      g.taper([a, [a[0] - 0.03, a[1] + 0.012, a[2] + s * 0.03], [a[0] - 0.02, a[1] + 0.03, a[2] + s * 0.065], [a[0] + 0.02, a[1] + 0.02, a[2] + s * 0.085]], t => 0.0042 * (1 - t) + 0.0012, { c: lo(plum, 0.2) }, 10, 5, false);
      const c2 = b.skin(0.05, -0.8, s * 0.5 > 0 ? 1 : -1);
      g.taper([[c2[0], c2[1], s * 0.014], [c2[0] - 0.014, c2[1] - 0.02, s * 0.022], [c2[0] - 0.006, c2[1] - 0.04, s * 0.03]], t => 0.003 * (1 - t) + 0.001, { c: lo(plum, 0.2) }, 8, 5, false);
    }
    gloss(g, b, 0.3, 0.76, 0.03, 0.007);
    face(g, b, { t: 0.1, v: 0.42, r: 0.013, smile: 0.12, blush: '#FFB9C6' });
    return { soft: show(g, 0.5, 0.1), thumb: { y: 0.07, zoom: 0.95 } };
  },

  fish_koi: (p): Model => {
    const white = C(p, 0, '#FFF7EC'), patch = C(p, 1, '#FF7A3D'), ink = C(p, 2, '#4A3B5C');
    const glow = typeof p.glow === 'number' ? p.glow : 0;
    const g = new Geo();
    const base = shaded(mix(white, '#E9D6C0', 0.35), white, '#FFFFFF');
    const cP = col(patch), cI = col(ink);
    // painted patches: [u, v, radius, side (0 = both)]
    const P1: [number, number, number, number][] = [[0.12, 0.75, 0.085, 0], [0.4, 0.7, 0.12, 0], [0.5, 0.15, 0.07, 1], [0.72, 0.6, 0.1, 0], [0.62, 0.0, 0.06, -1], [0.9, 0.5, 0.06, 0]];
    const hit = (list: [number, number, number, number][], u: number, v: number, s: number): number => {
      let k = 0;
      for (const [pu, pv, r, side] of list) if (side === 0 || side === s) k = Math.max(k, 1 - step(r * 0.5, r * 1.2, Math.hypot(u - pu, (v - pv) * 0.32)));
      return k;
    };
    const b = body(g, {
      len: 0.34, belly: 0.1, swish: 0.03, rings: 64, radial: 28, glow,
      h: [[0, 0], [0.03, 0.026], [0.12, 0.05], [0.36, 0.06], [0.66, 0.046], [0.9, 0.022], [1, 0.016]],
      w: [[0, 0], [0.04, 0.024], [0.2, 0.04], [0.45, 0.042], [0.75, 0.024], [1, 0.008]],
      paint: (u, v, s) => base(u, v, s).lerp(cP, hit(P1, u, v, s)),
    });
    const fp = (r: number): THREE.Color => ramp(mix(white, patch, 0.3), '#FFFFFF', 0.7)(r);
    tail(g, b, { len: 0.095, spread: 0.075, notch: 0.26, curl: 0.012, paint: fp, rays: 7, glow });
    dorsal(g, b, { t0: 0.3, t1: 0.72, height: 0.04, rise: [0.6, 1, 0.9, 0.75, 0.5], lean: 0.4, paint: fp, rays: 7, glow });
    anal(g, b, { t0: 0.66, t1: 0.82, height: 0.026, rise: [0.6, 1, 0.5], lean: 0.6, paint: fp, rays: 3, glow });
    sideFins(g, b, { t: 0.24, v: -0.35, len: 0.07, wid: 0.045, down: 0.5, flare: 0.65, paint: fp, rays: 5, glow });
    sideFins(g, b, { t: 0.5, v: -0.92, len: 0.045, wid: 0.03, down: 1.0, flare: 0.3, paint: fp, rays: 3, glow });
    // a few ink marks
    dots(g, b, [[0.27, 0.62], [0.56, 0.9]], 0.013, cI, [1]);
    dots(g, b, [[0.33, 0.8], [0.66, 0.45]], 0.012, cI, [-1]);
    // two little barbels
    for (const s of [1, -1]) { const a = b.skin(0.035, -0.3, s); g.taper([a, [a[0] - 0.012, a[1] - 0.014, a[2] + s * 0.008], [a[0] - 0.008, a[1] - 0.028, a[2] + s * 0.012]], t => 0.003 * (1 - t) + 0.001, { c: mix(white, patch, 0.4) }, 6, 5, false); }
    gloss(g, b, 0.3, 0.8, 0.03, 0.007);
    face(g, b, { t: 0.095, v: 0.3, r: 0.015, smile: 0.1, blush: BLUSH });
    return { soft: show(g, 0.5, 0.1), thumb: { y: 0.08, zoom: 0.95 } };
  },

  tadpole: (p): Model => {
    const skin = C(p, 0, '#6E6A8E'), tailC = C(p, 1, '#B9B4D6');
    const g = new Geo();
    const b = body(g, {
      len: 0.2, belly: 0.14, swish: 0.03, radial: 18,
      h: [[0, 0], [0.04, 0.03], [0.16, 0.046], [0.32, 0.042], [0.46, 0.02], [0.7, 0.011], [1, 0.005]],
      w: [[0, 0], [0.04, 0.03], [0.16, 0.046], [0.32, 0.04], [0.46, 0.016], [0.7, 0.008], [1, 0.003]],
      paint: (u, v, s) => shaded(lo(skin, 0.1), skin, mix(skin, '#FFF3E0', 0.6))(u, v, s).lerp(col(tailC), step(0.4, 0.7, u) * 0.6),
    });
    // a soft see-through fin all along the tail, above and below
    const fp = (r: number): THREE.Color => ramp(mix(skin, tailC, 0.6), hi(tailC, 0.5))(r);
    dorsal(g, b, { t0: 0.4, t1: 0.99, height: 0.03, rise: [0.3, 1, 0.9, 0.5, 0.1], lean: 0.3, paint: fp, rays: 8, thick: 0.004 });
    anal(g, b, { t0: 0.44, t1: 0.99, height: 0.024, rise: [0.3, 1, 0.9, 0.5, 0.1], lean: 0.3, paint: fp, rays: 8, thick: 0.004 });
    dots(g, b, [[0.2, 0.7], [0.3, 0.55], [0.26, 0.85]], 0.0045, hi(skin, 0.4));
    gloss(g, b, 0.18, 0.62, 0.014, 0.007);
    face(g, b, { t: 0.1, v: 0.25, r: 0.0165, smile: 0.11, blush: BLUSH });
    return { soft: show(g, 0.55, 0.1), thumb: { y: 0.06, zoom: 0.9 } };
  },

  // ───────── and sometimes… ─────────

  old_boot: (p): Model => {
    const leather = C(p, 0, '#A9744F'), sole = C(p, 1, '#6B4A3A');
    const g = new Geo();
    // sole and heel, a round toe, the shaft with a floppy cuff
    g.capsule(0.036, 0.13, { at: [-0.025, 0.012, 0], rot: [0, 0, Math.PI / 2], s: [0.34, 1, 1], c: sole }, 10);
    g.box(0.06, 0.026, 0.07, { at: [0.045, 0.02, 0], c: lo(sole, 0.15) }, 0.01);
    g.ball(1, { at: [-0.055, 0.056, 0], s: [0.082, 0.046, 0.041], c: { y: [lo(leather, 0.15), hi(leather, 0.15)] } }, 14);
    g.ball(1, { at: [-0.105, 0.045, 0], s: [0.04, 0.034, 0.04], c: { y: [lo(leather, 0.25), leather] } }, 12);
    g.turned([[0.042, 0], [0.045, 0.03], [0.041, 0.08], [0.044, 0.125], [0.048, 0.14]], { at: [0.035, 0.03, 0], rot: [0, 0, 0.1], s: [1.1, 1, 0.9], c: { y: [lo(leather, 0.2), hi(leather, 0.12)] } }, 14, 3);
    g.ring(0.048, 0.011, { at: [0.021, 0.168, 0], rot: [0, 0, 0.1], s: [1.1, 1, 0.9], c: hi(leather, 0.25) }, 14, 6);
    g.disc(0.04, { at: [0.021, 0.166, 0], rot: [0, 0, 0.1], s: [1.1, 1, 0.9], c: lo(sole, 0.3) }, 12);
    // a patch and laces
    g.box(0.034, 0.034, 0.006, { at: [0.05, 0.09, 0.041], rot: [0, 0.1, 0.2], c: '#F2C866' }, 0.005);
    for (let i = 0; i < 3; i++) g.capsule(0.004, 0.04, { at: [-0.02 - i * 0.02, 0.092 - i * 0.008, 0], rot: [Math.PI / 2, 0, 0], c: '#FFF1DC' }, 6);
    // seaweed over the toe, a drop of water
    g.blade([[-0.11, 0.015, 0.05], [-0.1, 0.07, 0.03], [-0.085, 0.094, 0], [-0.075, 0.07, -0.035], [-0.07, 0.03, -0.05]], t => 0.004 + 0.016 * Math.sin(Math.PI * Math.min(0.98, t + 0.02)), 0.005, { c: { y: ['#3FAE7B', '#8BE0A0'] } }, 12, [1, 0, 0]);
    g.ball(0.009, { at: [0.09, 0.12, 0.03], s: [1, 1.3, 1], c: '#BFEFFF' }, 8);
    return { soft: pose(g, [0, -0.5, 0]), thumb: { y: 0.09, zoom: 0.95 } };
  },
});
