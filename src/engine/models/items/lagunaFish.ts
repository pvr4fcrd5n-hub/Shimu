/**
 * The catches of Laguna Cristal: five fish of fresh water with a colour of their own, and one legend.
 * Built from the fish kit, posed like all the others (fish.ts): nose to the left, a little toward the viewer.
 */
import { Geo, type V3 } from '../../kit/geo';
import { crystal } from '../../kit/gem';
import { col, mix } from '../../kit/palette';
import { defineModels, type Model } from '../types';
import { C, add, hi, lo, pose, qFrom, WHITE } from './common';
import { anal, body, dorsal, dots, face, fin, gloss, ramp, shaded, sideFins, step, tail, type Body } from './fishKit';

const show = (g: Geo, yaw = 0.42, up = 0.14): Geo => pose(g, [0, yaw, -up]);
const BLUSH = '#FF9FB5';
/** A line on both flanks, along the points [t, v]. */
const line = (g: Geo, b: Body, pts: [number, number][], r: number, c: string, glow = 0, lift = 0.35): void => {
  for (const s of [1, -1]) g.tube(pts.map(([t, v]): V3 => add(b.skin(t, v, s), b.out(t, v, s), r * lift)), r, { c, glow }, Math.max(4, pts.length * 3), 5);
};

defineModels({
  // slim, with its two stripes of light
  fish_neon: (p): Model => {
    const blue = C(p, 0, '#38C6FF'), red = C(p, 1, '#FF5470'), g = new Geo(), pale = shaded('#7F8FD0', '#E9F0FF', WHITE), cR = col(red), cB = col(blue);
    const b = body(g, {
      len: 0.29, belly: 0.16, swish: 0.016, rings: 48,
      h: [[0, 0], [0.04, 0.022], [0.16, 0.044], [0.4, 0.052], [0.68, 0.036], [0.9, 0.018], [1, 0.013]],
      w: [[0, 0], [0.05, 0.016], [0.2, 0.026], [0.5, 0.027], [0.8, 0.014], [1, 0.005]],
      paint: (u, v, s) => { const c = pale(u, v, s); c.lerp(cR, step(0.42, 0.52, u) * (1 - step(-0.02, 0.1, v)) * 0.95); return c.lerp(cB, step(0.03, 0.14, v) * (1 - step(0.5, 0.64, v)) * step(0.05, 0.12, u) * 0.9); },
    });
    const clear = (r: number): ReturnType<typeof col> => ramp('#D9E6FF', '#F8FBFF')(r);
    tail(g, b, { len: 0.075, spread: 0.06, notch: 0.5, paint: (r) => ramp(mix(red, WHITE, 0.15), '#FFE3E8')(r), rays: 6 });
    dorsal(g, b, { t0: 0.42, t1: 0.62, height: 0.045, rise: [0.6, 1, 0.45], lean: 0.6, paint: clear, rays: 4 });
    anal(g, b, { t0: 0.58, t1: 0.82, height: 0.03, rise: [0.8, 1, 0.4], lean: 0.6, paint: (r) => ramp(red, '#FFE3E8')(r), rays: 4 });
    sideFins(g, b, { t: 0.27, v: -0.4, len: 0.05, wid: 0.03, down: 0.5, flare: 0.4, paint: clear, rays: 3 });
    line(g, b, [[0.13, 0.3], [0.3, 0.32], [0.5, 0.32], [0.7, 0.32], [0.9, 0.36]], 0.0075, blue, 0.95);
    line(g, b, [[0.2, 0.4], [0.45, 0.43], [0.7, 0.45]], 0.0028, '#E2FBFF', 1, 2.2);
    face(g, b, { t: 0.1, v: 0.16, r: 0.0175, ring: '#C9F4FF', smile: 0.085, blush: BLUSH });
    return { soft: show(g), thumb: { y: 0.08, zoom: 0.95 } };
  },

  // so clear that its little bones show, like a drawing made with light
  fish_glass: (p): Model => {
    const tint = C(p, 0, '#CFE9FF'), bone = C(p, 1, '#6E9BE8'), g = new Geo(), base = shaded(mix(tint, '#B9A4F0', 0.35), hi(tint, 0.35), '#FFFFFF');
    const b = body(g, {
      len: 0.29, belly: 0.1, swish: 0.014, rings: 40, glow: 0.3,
      h: [[0, 0], [0.04, 0.024], [0.15, 0.05], [0.38, 0.062], [0.68, 0.044], [0.9, 0.02], [1, 0.013]],
      w: [[0, 0], [0.05, 0.014], [0.2, 0.023], [0.5, 0.023], [0.8, 0.012], [1, 0.005]],
      // what a clear fish keeps in a little silver bag, behind its head
      paint: (u, v, s) => base(u, v, s).lerp(col('#F7D9F0'), 0.9 * (1 - step(0.055, 0.13, Math.hypot(u - 0.235, (v + 0.3) * 0.17)))),
    });
    line(g, b, [[0.2, 0.12], [0.4, 0.1], [0.6, 0.1], [0.8, 0.12], [0.97, 0.15]], 0.0046, bone, 0.35);
    for (let i = 0; i < 9; i++) { const t = 0.3 + i * 0.068, k = 1 - i * 0.055; line(g, b, [[t, 0.12], [t + 0.022, 0.12 + 0.3 * k], [t + 0.05, 0.12 + 0.6 * k]], 0.0024, bone, 0.35); line(g, b, [[t, 0.08], [t + 0.022, 0.08 - 0.32 * k], [t + 0.05, 0.08 - 0.66 * k]], 0.0024, bone, 0.35); }
    const f = (r: number): ReturnType<typeof col> => ramp(mix(tint, bone, 0.15), '#FAFDFF')(r);
    tail(g, b, { len: 0.08, spread: 0.065, notch: 0.5, paint: f, rays: 6, glow: 0.3 });
    dorsal(g, b, { t0: 0.34, t1: 0.52, height: 0.05, rise: [0.5, 1, 0.4], lean: 0.6, paint: f, rays: 4, glow: 0.3 });
    anal(g, b, { t0: 0.46, t1: 0.9, height: 0.036, rise: [0.8, 1, 0.7, 0.4], lean: 0.5, paint: f, rays: 7, glow: 0.3 });
    sideFins(g, b, { t: 0.27, v: -0.35, len: 0.05, wid: 0.03, down: 0.5, flare: 0.45, paint: f, rays: 3, glow: 0.3 });
    face(g, b, { t: 0.1, v: 0.18, r: 0.0175, ring: '#FFE9A8', smile: 0.09, blush: BLUSH });
    return { soft: show(g), thumb: { y: 0.09, zoom: 0.95 } };
  },

  // round as a plate, with waves painted on it
  fish_discus: (p): Model => {
    const sun = C(p, 0, '#FF9A4D'), sea = C(p, 1, '#2FC4CF'), g = new Geo(), base = shaded(mix(sun, '#E8607A', 0.4), sun, '#FFDFA8'), cS = col(sea);
    const b = body(g, {
      len: 0.23, belly: 0.03, swish: 0.008, rings: 60, radial: 34,
      h: [[0, 0], [0.04, 0.04], [0.15, 0.086], [0.42, 0.118], [0.7, 0.098], [0.9, 0.04], [1, 0.018]],
      w: [[0, 0], [0.06, 0.014], [0.25, 0.025], [0.5, 0.026], [0.8, 0.013], [1, 0.005]],
      paint: (u, v, s) => { const w = Math.sin(v * 9.5 + Math.sin(u * 11) * 0.8 + u * 2); return base(u, v, s).lerp(cS, step(0.0, 0.75, w) * step(0.22, 0.32, u) * 0.95); },
    });
    const f = (r: number): ReturnType<typeof col> => (r > 0.8 ? col('#FFE9B0') : ramp(mix(sun, sea, 0.55), sea)(r / 0.8));
    dorsal(g, b, { t0: 0.2, t1: 0.94, height: 0.05, rise: [0.35, 0.8, 1, 1, 0.85], lean: 0.45, paint: f, rays: 11, scallop: 0.08 });
    anal(g, b, { t0: 0.26, t1: 0.94, height: 0.05, rise: [0.35, 0.8, 1, 1, 0.85], lean: 0.45, paint: f, rays: 10, scallop: 0.08 });
    tail(g, b, { len: 0.055, spread: 0.048, notch: 0, paint: (r) => ramp(sea, '#E2FBF6')(r), rays: 6 });
    sideFins(g, b, { t: 0.34, v: -0.12, len: 0.055, wid: 0.034, down: 0.35, flare: 0.5, paint: (r) => ramp(sun, '#FFEFC4')(r), rays: 4 });
    for (const s of [1, -1]) g.taper([b.skin(0.3, -0.92, s), [b.skin(0.3, -0.92, s)[0] + 0.03, -0.155, s * 0.012], [b.skin(0.3, -0.92, s)[0] + 0.062, -0.188, s * 0.016]], t => 0.0045 * (1 - t) + 0.0012, { c: { y: [hi(sea, 0.4), sun] } }, 6, 5, false);
    gloss(g, b, 0.34, 0.6, 0.014, 0.01);
    face(g, b, { t: 0.13, v: 0.12, r: 0.019, ring: '#FFE07A', smile: 0.09, blush: '#FFC2B0' });
    return { soft: show(g, 0.38, 0.06), thumb: { y: 0.15, zoom: 1.05 } };
  },

  // a small body and a dress of fins
  fish_betta: (p): Model => {
    const wine = C(p, 0, '#7B4FE0'), rose = C(p, 1, '#FF6FB0'), g = new Geo();
    const b = body(g, {
      len: 0.22, belly: 0.08, swish: 0.02, rings: 38,
      h: [[0, 0], [0.04, 0.022], [0.16, 0.041], [0.42, 0.047], [0.7, 0.037], [0.9, 0.025], [1, 0.021]],
      w: [[0, 0], [0.05, 0.017], [0.22, 0.029], [0.5, 0.029], [0.8, 0.016], [1, 0.007]],
      paint: shaded(lo(wine, 0.12), mix(wine, '#5AA8F5', 0.35), mix(wine, rose, 0.4)),
    });
    const f = (r: number, s = 0.5): ReturnType<typeof col> => ramp(mix(wine, '#4F9CF0', 0.35), rose, 0.9)(r).lerp(col('#FFE0EF'), step(0.72, 1, r) * 0.75).lerp(col('#58C9F2'), 0.22 * (1 - r) * Math.abs(Math.sin(s * 9)));
    tail(g, b, { len: 0.15, spread: 0.125, notch: -0.12, curl: 0.028, paint: f, rays: 11, scallop: 0.13, thick: 0.006 });
    dorsal(g, b, { t0: 0.4, t1: 0.92, height: 0.115, rise: [0.35, 0.8, 1, 1.05, 0.95], lean: 0.75, paint: f, rays: 9, scallop: 0.13 });
    anal(g, b, { t0: 0.34, t1: 0.94, height: 0.125, rise: [0.3, 0.7, 0.95, 1.05, 1.05], lean: 0.7, paint: f, rays: 10, scallop: 0.13 });
    sideFins(g, b, { t: 0.32, v: -0.1, len: 0.055, wid: 0.045, down: 0.3, flare: 0.62, paint: (r) => ramp(rose, '#FFE6F1')(r), rays: 5 });
    for (const s of [1, -1]) { const a = b.skin(0.27, -0.94, s); fin(g, { root: [a, add(a, [0.018, 0, 0])], tip: [add(a, [0.028, -0.1, s * 0.014]), add(a, [0.052, -0.088, s * 0.014])], paint: r => f(r), rays: 2, thick: 0.004 }); }
    dots(g, b, [[0.36, 0.3], [0.48, 0.05], [0.5, 0.5], [0.62, 0.25], [0.74, 0.0]], 0.0058, '#A9E4FF');
    gloss(g, b, 0.3, 0.7, 0.026, 0.0065);
    face(g, b, { t: 0.125, v: 0.18, r: 0.0175, ring: '#BFEFFF', smile: 0.1, blush: BLUSH });
    return { soft: show(g, 0.36, 0.05), thumb: { y: 0.15, zoom: 1.05 } };
  },

  // the long one with a snout like a flute: it has been here since the dinosaurs
  fish_gar: (p): Model => {
    const moss = C(p, 0, '#7FA65A'), sand = C(p, 1, '#F3E3A6'), g = new Geo(), base = shaded(lo(moss, 0.12), mix(moss, sand, 0.42), hi(sand, 0.45)), dark = col(lo(moss, 0.42));
    const blots: [number, number][] = [[0.42, 0.55], [0.5, 0.1], [0.57, 0.6], [0.64, 0.12], [0.71, 0.55], [0.78, 0.1], [0.85, 0.5], [0.93, 0.15], [0.35, 0.2]];
    const b = body(g, {
      len: 0.44, belly: 0.1, swish: 0.03, rings: 84, radial: 24,
      h: [[0, 0.0], [0.012, 0.0105], [0.1, 0.0115], [0.2, 0.0155], [0.29, 0.031], [0.42, 0.041], [0.68, 0.041], [0.88, 0.026], [1, 0.02]],
      w: [[0, 0.0], [0.012, 0.0125], [0.1, 0.0115], [0.2, 0.0145], [0.29, 0.027], [0.42, 0.032], [0.68, 0.03], [0.88, 0.015], [1, 0.007]],
      paint: (u, v, s) => {
        const c = base(u, v, s); let k = 0; for (const [a, z] of blots) k = Math.max(k, 1 - step(0.013, 0.026, Math.hypot(u - a, (v - z) * 0.085)));
        // its scales are small diamonds
        const net = Math.pow(Math.abs(Math.sin((u * 58 + v * 5)) * Math.sin((u * 58 - v * 5))), 0.4); c.lerp(col(hi(sand, 0.2)), u > 0.3 ? (1 - net) * 0.4 : 0);
        return c.lerp(dark, k * 0.72);
      },
    });
    const f = (r: number): ReturnType<typeof col> => ramp(mix(moss, '#E8A65A', 0.35), '#FFE2A8')(r);
    tail(g, b, { len: 0.075, spread: 0.056, notch: -0.28, paint: f, rays: 7 });
    dorsal(g, b, { t0: 0.76, t1: 0.93, height: 0.055, rise: [0.6, 1, 0.8, 0.4], lean: 0.75, paint: f, rays: 6 });
    anal(g, b, { t0: 0.74, t1: 0.92, height: 0.045, rise: [0.6, 1, 0.8, 0.4], lean: 0.75, paint: f, rays: 6 });
    sideFins(g, b, { t: 0.34, v: -0.5, len: 0.05, wid: 0.034, down: 0.7, flare: 0.4, paint: f, rays: 4 });
    sideFins(g, b, { t: 0.56, v: -0.85, len: 0.042, wid: 0.028, down: 1.0, flare: 0.3, paint: f, rays: 3 });
    // the long smile, with a few round teeth that hurt nobody
    line(g, b, [[0.012, -0.12], [0.08, -0.12], [0.16, -0.1], [0.215, 0.1]], 0.0021, '#6B5A4A', 0, 0.8);
    dots(g, b, [[0.04, -0.3], [0.075, -0.3], [0.11, -0.28], [0.145, -0.28]], 0.0034, '#FFFDF6');
    for (const s of [1, -1]) g.ball(0.0028, { at: add(b.skin(0.02, 0.5, s), [0, 0.001, 0]), c: '#6B5A4A' }, 5);
    gloss(g, b, 0.36, 0.72, 0.024, 0.0065);
    face(g, b, { t: 0.262, v: 0.42, r: 0.0155, ring: '#FFD36B', smile: 0, blush: BLUSH });
    return { soft: show(g, 0.46, 0.2), thumb: { y: 0.1, zoom: 0.92 } };
  },

  // the legend: a carp whose scales are small diamonds and whose crown is of crystal
  fish_diamond: (p): Model => {
    const ice = C(p, 0, '#BFE3FF'), rose = C(p, 1, '#FFB8DC'), g = new Geo(), base = shaded(mix(ice, '#8A7BE8', 0.45), mix(ice, WHITE, 0.35), '#FFFFFF'), cR = col(rose);
    const b = body(g, {
      len: 0.36, belly: 0.12, swish: 0.034, rings: 54, radial: 24, glow: 0.3,
      h: [[0, 0], [0.03, 0.03], [0.12, 0.057], [0.36, 0.07], [0.66, 0.053], [0.9, 0.025], [1, 0.018]],
      w: [[0, 0], [0.04, 0.026], [0.2, 0.043], [0.45, 0.045], [0.75, 0.026], [1, 0.009]],
      paint: (u, v, s) => base(u, v, s).lerp(cR, 0.75 * Math.pow(Math.max(0, Math.sin(u * 6 + v * 1.6)), 2)),
    });
    const f = (r: number): ReturnType<typeof col> => ramp(mix(ice, rose, 0.4), '#FFFFFF', 0.8)(r).lerp(col('#A98BEA'), 0.35 * (1 - r));
    tail(g, b, { len: 0.135, spread: 0.105, notch: 0.22, curl: 0.026, paint: f, rays: 9, scallop: 0.1, glow: 0.5 });
    anal(g, b, { t0: 0.62, t1: 0.86, height: 0.052, rise: [0.6, 1, 0.8], lean: 0.75, paint: f, rays: 5, glow: 0.5 });
    sideFins(g, b, { t: 0.26, v: -0.35, len: 0.095, wid: 0.062, down: 0.42, flare: 0.62, paint: f, rays: 6, scallop: 0.1, glow: 0.5 });
    sideFins(g, b, { t: 0.5, v: -0.9, len: 0.055, wid: 0.036, down: 0.95, flare: 0.3, paint: f, rays: 4, glow: 0.5 });
    // a crest of crystals instead of a fin
    const gems: [string, string][] = [['#7FC4FF', '#F1FBFF'], ['#C79BFF', '#F8EEFF'], ['#FF9CCB', '#FFF0F7']];
    [0.62, 0.86, 1, 0.92, 0.76, 0.6, 0.44].forEach((k, i) => { const t = 0.27 + i * 0.075, at = add(b.skin(t, 1, 1), [0, -0.007, 0]); crystal(g, { h: 0.048 * k, r: 0.0125 * (0.6 + k * 0.4), c: gems[i % 3]!, at, rot: [0, 0, -0.35 - i * 0.05], seed: 5 + i, tip: 1.9, gem: 2, glow: 0.85 }); });
    // diamonds on the flanks: flat points that catch the light
    for (const s of [1, -1]) for (let i = 0; i < 9; i++) {
      const row = i % 3, t = 0.33 + Math.floor(i / 3) * 0.145 + row * 0.045, v = [0.52, 0.08, -0.4][row]!, n = b.out(t, v, s);
      const k = new Geo(); k.cone(0.0155, 0.012, { flat: true, glow: 0.75, c: { y: [gems[i % 3]![0], '#FFFFFF'] } }, 4); g.merge(k, { at: add(b.skin(t, v, s), n, 0.003), q: qFrom([0, 1, 0], n), s: [1, 1, 1.15] });
    }
    for (const s of [1, -1]) { const a = b.skin(0.035, -0.3, s); g.taper([a, [a[0] - 0.016, a[1] - 0.016, a[2] + s * 0.01], [a[0] - 0.01, a[1] - 0.036, a[2] + s * 0.016]], t => 0.0036 * (1 - t) + 0.001, { c: '#FFE3F1', glow: 0.4 }, 6, 5, false); }
    // three points of a small crown
    for (const [t, h] of [[0.12, 0.02], [0.16, 0.03], [0.2, 0.022]] as const) crystal(g, { h, r: 0.0078, c: ['#FFC64A', '#FFF6CF'], at: add(b.skin(t, 1, 1), [0, -0.004, 0]), rot: [0, 0, 0.35 - (t - 0.12) * 5], seed: 2 + t * 40, tip: 1.6, gem: 2, glow: 0.8 });
    gloss(g, b, 0.3, 0.6, 0.028, 0.0065);
    face(g, b, { t: 0.1, v: 0.26, r: 0.0185, ring: '#FFE9A8', smile: 0.1, blush: BLUSH });
    return { hard: show(g, 0.44, 0.1), thumb: { y: 0.11, zoom: 0.85 } };
  },
});
