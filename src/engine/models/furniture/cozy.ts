/**
 * Cozy furniture: lamps and lights, plants, rugs and the fiesta (posada) pieces (26 shapes).
 * Toy look: plump, bevelled, one hero detail per piece. Footprints are w x d cells of 0.5 (usable
 * n * 0.5 - 0.06). `hard` = ceramic, wood, rugs, `soft` = leaves, shades, cushions, fringes.
 * Glowing parts carry the Geo `glow` option so lamps light up at night.
 */
import * as THREE from 'three';
import { Geo, heartShape } from '../../kit/geo';
import { mix } from '../../kit/palette';
import { defineModels, type Model, type Params } from '../types';
import { CREAM, GOLD, INK, LAMP, LEAF, MOSS, TAU, WOOD, WOOD_D, WOOD_L, bead, blossom, colorP, grad, grad2, lbox, lighten, pbox, shade, upTo } from '../props/common';
import { ext, heart5, puff, star5 } from './big_parts';
import { arcPath, circ, flat, flatRing, inset, leaf, pot, ribbon, rrect, smile, unionOutline, type P2 } from './cozy_parts';

const V2 = (x: number, y: number): THREE.Vector2 => new THREE.Vector2(x, y);
const BLUSH = '#FF8FA8';

// ───────────────────────────── lamps and lights ─────────────────────────────

/** Lamp shade: a closed plump drum, bottom radius r0, top r1, height h, base at y = 0. */
function drum(g: Geo, r0: number, r1: number, h: number, c: THREE.Color | string, glow: number, seg = 14): void {
  const k = h / 0.28, a = r0 / 0.2, b = r1 / 0.14;
  g.lathe([[0, 0.015 * k], [0.17 * a, 0.005 * k], [0.2 * a, 0.03 * k], [0.186 * a, 0.15 * k], [0.15 * b, 0.255 * k], [0.13 * b, 0.28 * k], [0.07 * b, 0.286 * k], [0, 0.284 * k]],
    { c: { y: [mix(c, '#FFD9A0', 0.25), lighten(c, 0.22)] }, glow }, seg);
}

/** Floor lamp: chunky round foot, thick stem, big drum shade with a tassel pull. c0 foot, c1 shade. */
function lampFloor(p: Params): Model {
  const pie = colorP(p, 'c0', '#9B84DC'), sc = colorP(p, 'c1', '#FFE9B8');
  const h = new Geo(), s = new Geo();
  bead(h, { at: [0, 0.04, 0], s: [0.2, 0.055, 0.2], c: grad2(pie, 0.28, 0.06) }, 10, 6);
  h.cyl(0.03, 0.045, 0.8, { at: [0, 0.46, 0], c: { y: [shade(pie, 0.2), lighten(pie, 0.12)] } }, 8);
  h.ball(0.058, { at: [0, 0.2, 0], s: [1, 0.75, 1], c: lighten(pie, 0.22) }, 8);
  h.ball(0.058, { at: [0, 0.58, 0], s: [1, 0.75, 1], c: lighten(pie, 0.22) }, 8);
  h.cyl(0.06, 0.06, 0.03, { at: [0, 0.86, 0], c: GOLD }, 8);
  const sh = new Geo();
  drum(sh, 0.2, 0.15, 0.3, sc, 0.75);
  sh.ring(0.2, 0.017, { at: [0, 0.03, 0], c: lighten(sc, 0.5), glow: 0.8 }, 14, 5);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; bead(sh, { at: [Math.cos(a) * 0.187, 0.15, Math.sin(a) * 0.187], s: [0.028, 0.028, 0.02], rot: [0, -a, 0], c: lighten(pie, 0.25), glow: 0.5 }, 5, 3); }
  s.merge(sh, { at: [0, 0.855, 0], rot: [0.04, 0, -0.05] });
  // tassel pull cord with a pom
  h.tube([[0.14, 0.9, 0.12], [0.15, 0.82, 0.14], [0.15, 0.76, 0.14]], 0.01, { c: lighten(pie, 0.3) }, 4, 4);
  s.ball(0.034, { at: [0.15, 0.735, 0.14], s: [1, 1.2, 1], c: { y: [shade(pie, 0.1), lighten(pie, 0.3)] } }, 7);
  h.ball(0.04, { at: [0, 1.17, 0], c: lighten(pie, 0.25) }, 6);
  return { hard: h, soft: s, thumb: { y: 0.6, zoom: 1.2 } };
}

/** Table lamp: round belly base and a shade with a hem of pom-poms. c0 base, c1 shade. */
function lampTable(p: Params): Model {
  const base = colorP(p, 'c0', '#FF9CC0'), sc = colorP(p, 'c1', '#FFF1B8');
  const h = new Geo(), s = new Geo();
  bead(h, { at: [0, 0.03, 0], s: [0.15, 0.04, 0.15], c: grad2(base, 0.28, 0.05) }, 10, 5);
  h.ball(0.1, { at: [0, 0.105, 0], s: [1, 0.95, 1], c: { y: [shade(base, 0.2), lighten(base, 0.14)] } }, 12);
  heart5(h, 0.075, 0.02, { at: [0, 0.105, 0.098], c: lighten(base, 0.55) });
  h.cyl(0.028, 0.038, 0.1, { at: [0, 0.2, 0], c: lighten(base, 0.15) }, 8);
  const sh = new Geo();
  drum(sh, 0.17, 0.11, 0.17, sc, 0.75);
  s.merge(sh, { at: [0, 0.245, 0], rot: [-0.03, 0, 0.04] });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    bead(s, { at: [Math.cos(a) * 0.176, 0.255, Math.sin(a) * 0.176], s: [0.03, 0.032, 0.03], c: lighten(base, 0.2 + (i % 2) * 0.25), glow: 0.6 }, 5, 3);
  }
  h.ball(0.025, { at: [0, 0.42, 0], c: lighten(base, 0.2) }, 6);
  return { hard: h, soft: s, thumb: { y: 0.22, zoom: 1.0 } };
}

/** Star lamp: a chubby star glowing on a round base, with little sparkles. c0 base, c1 star. */
function lampStar(p: Params): Model {
  const base = colorP(p, 'c0', '#C9B4F4'), sc = colorP(p, 'c1', '#FFE27A');
  const h = new Geo(), s = new Geo();
  h.lathe([[0, 0], [0.16, 0], [0.18, 0.03], [0.16, 0.08], [0.09, 0.115], [0.05, 0.14], [0, 0.14]], { c: { y: [shade(base, 0.24), lighten(base, 0.1)] } }, 12);
  h.cyl(0.03, 0.04, 0.1, { at: [0, 0.18, 0], c: lighten(base, 0.2) }, 8);
  const st = new Geo();
  star5(st, 0.185, 0.1, { c: { y: [mix(sc, '#FFD08A', 0.35), lighten(sc, 0.3)] }, glow: 0.85 });
  s.merge(st, { at: [0, 0.255, 0.0], rot: [0, 0, 0.12] });
  // two cheeks and a closed smile make the star friendly
  for (const x of [-1, 1]) bead(s, { at: [x * 0.07 + 0.01, 0.238, 0.05], s: [0.026, 0.016, 0.01], c: BLUSH, glow: 0.6 }, 6, 4);
  bead(s, { at: [-0.032, 0.265, 0.052], s: [0.011, 0.015, 0.008], c: INK }, 5, 4);
  bead(s, { at: [0.052, 0.265, 0.052], s: [0.011, 0.015, 0.008], c: INK }, 5, 4);
  s.hoop(0.026, 0.006, { at: [0.01, 0.262, 0.052], rot: [0, 0, Math.PI], c: INK }, 8, 4, Math.PI);
  for (const [x, y, r] of [[0.19, 0.36, 0.022], [-0.2, 0.3, 0.018], [0.2, 0.22, 0.015]] as const) s.ball(r, { at: [x, y, 0.02], c: lighten(sc, 0.5), glow: 1.5 }, 6);
  return { hard: h, soft: s, thumb: { y: 0.24, zoom: 1.0 } };
}

/** Crescent outline (x, y), opening toward +x. */
function crescent(R: number, r: number, d: number, n = 14): THREE.Shape {
  const x0 = (d * d + R * R - r * r) / (2 * d), y0 = Math.sqrt(R * R - x0 * x0);
  const a0 = Math.atan2(y0, x0), phi = Math.atan2(y0, x0 - d);
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (TAU - 2 * a0) * (i / n); pts.push(V2(Math.cos(a) * R, Math.sin(a) * R)); }
  for (let i = 1; i < n; i++) { const a = (TAU - phi) - (TAU - 2 * phi) * (i / n); pts.push(V2(d + Math.cos(a) * r, Math.sin(a) * r)); }
  return new THREE.Shape(pts);
}

/** Moon lamp: a sleepy glowing crescent standing on a round base. c0 base, c1 moon. */
function lampMoon(p: Params): Model {
  const base = colorP(p, 'c0', '#7D8BD0'), mc = colorP(p, 'c1', '#FFF1B8');
  const h = new Geo(), s = new Geo();
  h.lathe([[0, 0], [0.15, 0], [0.17, 0.03], [0.15, 0.07], [0.07, 0.09], [0, 0.09]], { c: { y: [shade(base, 0.24), lighten(base, 0.1)] } }, 12);
  const mo = new Geo();
  ext(mo, crescent(0.19, 0.15, 0.1), 0.1, { c: { y: [mix(mc, '#FFD08A', 0.3), lighten(mc, 0.3)] }, glow: 0.85 }, 0.03, 8);
  s.merge(mo, { at: [0.0, 0.26, 0], rot: [0, 0, 0.2] });
  // sleepy face on the fat part of the moon
  const fx = -0.12, fy = 0.27;
  s.hoop(0.022, 0.006, { at: [fx + 0.0, fy + 0.04, 0.056], rot: [0, 0, Math.PI], c: INK }, 8, 4, Math.PI);
  bead(s, { at: [fx + 0.012, fy - 0.03, 0.055], s: [0.026, 0.016, 0.01], c: BLUSH, glow: 0.6 }, 6, 4);
  s.hoop(0.012, 0.005, { at: [fx + 0.03, fy - 0.025, 0.056], rot: [0, 0, Math.PI], c: INK }, 6, 4, Math.PI);
  for (const [x, y, r] of [[0.1, 0.39, 0.02], [0.17, 0.3, 0.014]] as const) s.ball(r, { at: [x, y, 0.02], c: lighten(mc, 0.5), glow: 1.5 }, 6);
  return { hard: h, soft: s, thumb: { y: 0.26, zoom: 1.0 } };
}

/** Mushroom lamp: glowing spotted cap on a sleepy little stalk. c0 cap, c1 spots, c2 stalk. */
function lampMushroom(p: Params): Model {
  const cap = colorP(p, 'c0', '#FF9E8A'), dots = colorP(p, 'c1', '#FFF6E4'), stalk = colorP(p, 'c2', '#FFE9B8');
  const h = new Geo(), s = new Geo();
  h.lathe([[0, 0], [0.11, 0], [0.12, 0.02], [0.095, 0.07], [0.07, 0.14], [0.08, 0.2], [0, 0.2]], { c: { y: [shade(stalk, 0.2), lighten(stalk, 0.05)] } }, 10);
  const cp = new Geo();
  cp.lathe([[0, 0], [0.17, 0.0], [0.205, 0.025], [0.2, 0.075], [0.15, 0.14], [0.075, 0.175], [0, 0.185]], { c: { y: [mix(cap, '#FFD08A', 0.15), lighten(cap, 0.25)] }, glow: 1.2 }, 14);
  s.merge(cp, { at: [0, 0.19, 0], rot: [0.05, 0, -0.04] });
  const spots: [number, number, number][] = [[0.0, 0.0, 0.052], [-0.11, 0.05, 0.036], [0.11, -0.02, 0.042], [0.03, 0.115, 0.034], [-0.07, -0.1, 0.034], [0.09, 0.09, 0.028]];
  for (const [x, z, r] of spots) {
    const rad = Math.hypot(x, z) / 0.19, y = 0.19 + 0.17 * Math.sqrt(Math.max(0.05, 1 - rad * rad)) * 0.97 + 0.006;
    const nx = x / 0.2, nz = z / 0.2, ny = Math.sqrt(Math.max(0.1, 1 - nx * nx - nz * nz));
    bead(s, { at: [x, y, z], q: upTo([nx * 0.8, ny, nz * 0.8]), s: [r, r * 0.32, r], c: lighten(dots, 0.1), glow: 1.0 }, 7, 4);
  }
  smile(h, [0, 0.105, 0.077], 0.06, BLUSH, true);
  return { hard: h, soft: s, thumb: { y: 0.2, zoom: 1.0 } };
}

/** Jar of stars: frosted glowing jar with pressed stars, a cork lid and a ribbon. c0 jar, c1 stars. */
function starJar(p: Params): Model {
  const jar = colorP(p, 'c0', '#A8DDF5'), sc = colorP(p, 'c1', '#FFE27A');
  const h = new Geo(), s = new Geo();
  s.lathe([[0, 0.004], [0.115, 0], [0.145, 0.03], [0.155, 0.1], [0.14, 0.17], [0.095, 0.205], [0.085, 0.225], [0, 0.225]],
    { c: { y: [mix(jar, '#C9B4F4', 0.25), lighten(jar, 0.5)] }, glow: 0.55 }, 14);
  // glass sheen
  bead(s, { at: [-0.1, 0.13, 0.1], rot: [0, -0.7, 0.1], s: [0.02, 0.05, 0.012], c: '#FFFFFF', glow: 0.5 }, 6, 4);
  // cork lid and ribbon
  h.cyl(0.1, 0.09, 0.05, { at: [0, 0.248, 0], c: { y: [shade(WOOD_L, 0.15), lighten(WOOD_L, 0.1)] } }, 10);
  s.ring(0.092, 0.017, { at: [0, 0.224, 0], c: lighten(sc, 0.2) }, 14, 5);
  // pressed stars (bright, glowing)
  const stars: [number, number, number, number][] = [[-0.045, 0.11, 0.058, 0.2], [0.07, 0.065, 0.04, -0.3], [0.07, 0.15, 0.036, 0.5], [-0.08, 0.05, 0.03, 0.1]];
  for (const [x, y, r, rz] of stars) {
    const R = 0.152 - Math.abs(y - 0.1) * 0.05, z = Math.sqrt(Math.max(0.0001, R * R - x * x)), yaw = Math.atan2(x, z);
    const st = new Geo();
    star5(st, r, 0.03, { c: { y: [mix(sc, '#FFD08A', 0.3), lighten(sc, 0.35)] }, glow: 1.7 });
    s.merge(st, { at: [x, y, z], rot: [0, yaw, rz] });
  }
  // big star on the lid
  const top = new Geo();
  star5(top, 0.058, 0.04, { c: { y: [mix(sc, '#FFD08A', 0.3), lighten(sc, 0.35)] }, glow: 1.7 });
  s.merge(top, { at: [0, 0.305, 0], rot: [0.15, 0.3, 0.15] });
  return { hard: h, soft: s, thumb: { y: 0.16, zoom: 1.0 } };
}

/** Posada paper lantern: plump ribbed paper ball with a glowing star cut-out and paper caps. c0 paper, c1 caps. */
function lanternPaper(p: Params): Model {
  const paper = colorP(p, 'c0', '#FF9E8A'), edge = colorP(p, 'c1', '#FFE27A');
  const h = new Geo(), s = new Geo();
  const n = 16;
  s.lathe([[0, 0.03], [0.1, 0.03], [0.145, 0.07], [0.175, 0.15], [0.17, 0.2], [0.135, 0.255], [0.09, 0.285], [0, 0.29]], {
    c: {
      fn: (pt, _n, t) => {
        const odd = Math.floor((Math.atan2(pt.z, pt.x) / TAU + 1) * n) % 2 === 0;
        return mix(mix(paper, '#FFD08A', 0.25), lighten(paper, odd ? 0.35 : 0.18), 0.3 + 0.7 * t);
      },
    }, glow: 1.15,
  }, n);
  // paper caps top and bottom, handle ring
  h.cyl(0.105, 0.115, 0.04, { at: [0, 0.02, 0], c: { y: [shade(edge, 0.2), edge] } }, 12);
  h.cyl(0.075, 0.1, 0.045, { at: [0, 0.3, 0], c: { y: [shade(edge, 0.12), lighten(edge, 0.1)] } }, 12);
  h.hoop(0.045, 0.013, { at: [0, 0.35, 0], rot: [0, 0.4, 0], c: lighten(edge, 0.25) }, 10, 5);
  // tissue tassels around the top cap
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    bead(s, { at: [Math.cos(a) * 0.085, 0.328, Math.sin(a) * 0.085], rot: [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], s: [0.016, 0.03, 0.016], c: lighten(paper, 0.3), glow: 0.8 }, 5, 4);
  }
  // star cut-out in warm light
  const st = new Geo();
  star5(st, 0.072, 0.02, { c: lighten(edge, 0.5), glow: 2.0 });
  s.merge(st, { at: [0, 0.165, 0.168], rot: [0.08, 0, 0.1] });
  return { hard: h, soft: s, thumb: { y: 0.17, zoom: 1.0 } };
}

// ───────────────────────────── plants ─────────────────────────────

/** Little potted plant: a ring of fat leaves and a sleepy face on the pot. c0 pot, c1 leaves. */
function plant(p: Params): Model {
  const pc = colorP(p, 'c0', '#FFC9A3'), lc = colorP(p, 'c1', '#7FD494');
  const h = new Geo(), s = new Geo();
  const y = pot(h, [0, 0, 0], 0.145, 0.17, pc);
  const N = 7;
  for (let i = 0; i < N; i++) {
    const yaw = (i / N) * TAU + 0.3, k = 0.85 + (i % 3) * 0.15;
    leaf(s, [Math.sin(yaw) * 0.02, y, Math.cos(yaw) * 0.02], yaw, 0.16 * k, 0.15 * k, 0.085, i % 2 ? lighten(lc, 0.12) : lc, { droop: 0.15, thick: 0.02, seg: 4 });
  }
  leaf(s, [0, y, 0], 0.4, 0.04, 0.17, 0.045, lighten(lc, 0.2), { steep: true, thick: 0.018 });
  smile(h, [0, 0.085, 0.158], 0.075, BLUSH, true);
  return { hard: h, soft: s, thumb: { y: 0.2, zoom: 1.0 } };
}

/** Big friendly plant with wide arching leaves in a roomy pot. c0 pot, c1 leaves. */
function plantBig(p: Params): Model {
  const pc = colorP(p, 'c0', '#E6A877'), lc = colorP(p, 'c1', '#7FD494');
  const h = new Geo(), s = new Geo();
  const y = pot(h, [0, 0, 0], 0.17, 0.27, pc);
  // a thick wrapped band as the pot's hero detail
  h.ring(0.172, 0.022, { at: [0, 0.15, 0], c: lighten(pc, 0.4) }, 14, 5);
  const N = 8;
  for (let i = 0; i < N; i++) {
    const yaw = (i / N) * TAU + 0.5 + (i % 2) * 0.2;
    const tall = 0.34 + ((i * 5) % 4) * 0.07;
    leaf(s, [Math.sin(yaw) * 0.025, y, Math.cos(yaw) * 0.025], yaw, 0.14 + (i % 3) * 0.015, tall, 0.115, i % 3 === 0 ? lighten(lc, 0.1) : i % 3 === 1 ? lc : mix(lc, '#4FAE7B', 0.35), { droop: 0.3, thick: 0.03, seg: 5, steep: true });
  }
  leaf(s, [0, y, 0], 0.4, 0.05, 0.4, 0.07, lighten(lc, 0.15), { steep: true, thick: 0.024 });
  return { hard: h, soft: s, thumb: { y: 0.5, zoom: 1.0 } };
}

/** Happy cactus with a flower on top and a tiny smile. c0 pot, c1 cactus, c2 flower. */
function cactus(p: Params): Model {
  const pc = colorP(p, 'c0', '#FFE9B8'), cc = colorP(p, 'c1', '#7FD494'), fc = colorP(p, 'c2', '#FF9CC0');
  const h = new Geo(), s = new Geo();
  const y = pot(h, [0, 0, 0], 0.13, 0.13, pc);
  const body = { y: [shade(cc, 0.28), lighten(cc, 0.1)] as [THREE.Color, THREE.Color] };
  const ribs = {
    fn: (pt: THREE.Vector3, _n: THREE.Vector3, t: number) => {
      const odd = Math.floor((Math.atan2(pt.z, pt.x) / TAU + 1) * 12) % 2 === 0;
      return mix(shade(cc, 0.28), lighten(cc, odd ? 0.12 : 0.02), 0.25 + 0.75 * t);
    },
  };
  void body;
  s.lathe([[0, 0], [0.08, 0], [0.105, 0.04], [0.108, 0.13], [0.095, 0.2], [0.05, 0.245], [0, 0.255]], { at: [0, y - 0.01, 0], c: ribs }, 12);
  // arms
  for (const sg of [-1, 1]) {
    const hh = sg < 0 ? 0.1 : 0.145, up = sg < 0 ? 0.075 : 0.05;
    s.tube([[sg * 0.09, y + hh - 0.03, 0.0], [sg * 0.135, y + hh, 0.0], [sg * 0.155, y + hh + 0.03, 0.0], [sg * 0.155, y + hh + up, 0.0]], 0.042, { c: { y: [shade(cc, 0.2), lighten(cc, 0.08)] } }, 5, 7);
    s.ball(0.042, { at: [sg * 0.155, y + hh + up, 0], c: lighten(cc, 0.08) }, 7);
  }
  // face on the body
  smile(s, [0, y + 0.115, 0.1], 0.07, BLUSH);
  // spines as cream dots
  for (const [x, yy, z] of [[-0.06, 0.2, 0.07], [0.07, 0.17, 0.06], [-0.07, 0.07, 0.085], [0.075, 0.08, 0.08], [0.0, 0.2, 0.09]] as const) bead(s, { at: [x, y + yy - 0.01, z], s: 0.009, c: CREAM }, 4, 3);
  blossom(s, [0.0, y + 0.255, 0.0], fc, 0.062);
  return { hard: h, soft: s, thumb: { y: 0.24, zoom: 1.0 } };
}

/** Round vase with a heart on its belly and four flowers. c0 vase, c1 and c2 flowers. */
function vase(p: Params): Model {
  const vc = colorP(p, 'c0', '#A8DDF5'), f1 = colorP(p, 'c1', '#FF9CC0'), f2 = colorP(p, 'c2', '#FFE27A');
  const h = new Geo(), s = new Geo();
  h.lathe([[0, 0.002], [0.07, 0], [0.11, 0.03], [0.14, 0.09], [0.13, 0.15], [0.08, 0.2], [0.065, 0.235], [0.085, 0.255], [0.08, 0.262], [0.05, 0.25], [0.05, 0.2], [0, 0.2]],
    { c: { y: [shade(vc, 0.22), lighten(vc, 0.1)] } }, 12);
  const hr = new Geo();
  heart5(hr, 0.1, 0.03, { c: '#FFF6E4' });
  h.merge(hr, { at: [0, 0.1, 0.13], rot: [-0.1, 0, 0.1] });
  const stem = mix(LEAF, '#4FAE7B', 0.4);
  const heads: [number, number, number, string, number][] = [[-0.07, 0.38, 0.0, f1, 0.06], [0.07, 0.36, 0.02, f2, 0.055], [0.0, 0.41, -0.03, f2, 0.058], [-0.01, 0.34, 0.07, f1, 0.052]];
  for (const [x, y, z, c, r] of heads) {
    s.tube([[0, 0.24, 0], [x * 0.6, 0.3, z * 0.6], [x, y - 0.03, z]], 0.013, { c: stem }, 4, 4);
    blossom(s, [x, y, z], c, r);
    bead(s, { at: [x, y + 0.012, z], s: [r * 0.38, r * 0.3, r * 0.38], c: lighten(c, 0.55) }, 5, 3);
  }
  for (const sx of [-1, 1]) bead(s, { at: [sx * 0.07, 0.275, 0.0], rot: [0, 0, -sx * 0.7], s: [0.05, 0.016, 0.03], c: { y: [shade(LEAF, 0.2), lighten(LEAF, 0.1)] } }, 6, 4);
  return { hard: h, soft: s, thumb: { y: 0.22, zoom: 1.0 } };
}

/** Little round tree in a pot with a bumpy crown and berries. c0 pot, c1 crown, c2 trunk. */
function treePot(p: Params): Model {
  const pc = colorP(p, 'c0', '#FF9E8A'), cc = colorP(p, 'c1', '#7FD494'), tc = colorP(p, 'c2', '#C9976B');
  const h = new Geo(), s = new Geo();
  const y = pot(h, [0, 0, 0], 0.165, 0.2, pc);
  h.ring(0.168, 0.02, { at: [0, 0.11, 0], c: lighten(pc, 0.38) }, 14, 5);
  h.tube([[0, y - 0.02, 0], [0.012, y + 0.15, 0.008], [-0.004, y + 0.3, -0.006], [0.0, y + 0.42, 0]], 0.045, { c: { y: [shade(tc, 0.25), lighten(tc, 0.05)] } }, 6, 7);
  h.tube([[0.0, y + 0.22, 0.0], [0.06, y + 0.3, 0.02], [0.1, y + 0.36, 0.02]], 0.026, { c: tc }, 4, 5);
  const cr = (c: THREE.Color | string) => ({ y: [shade(cc, 0.28), lighten(cc, 0.16)] as [THREE.Color, THREE.Color], c }).y;
  void cr;
  const crown = { y: [shade(cc, 0.3), lighten(cc, 0.16)] as [THREE.Color, THREE.Color] };
  const cy = 0.78;
  puff(s, [0, cy, 0], [0.2, 0.19, 0.195], crown, { sway: [0, 0.05] }, 12, 8);
  puff(s, [0.1, cy - 0.08, 0.05], [0.11, 0.11, 0.11], crown, {}, 9, 6);
  puff(s, [-0.1, cy - 0.06, -0.03], [0.11, 0.11, 0.11], crown, {}, 9, 6);
  puff(s, [0.03, cy + 0.12, -0.04], [0.13, 0.12, 0.13], { y: [shade(cc, 0.12), lighten(cc, 0.22)] }, {}, 9, 6);
  puff(s, [-0.05, cy - 0.1, 0.12], [0.11, 0.1, 0.1], crown, {}, 9, 6);
  const berry = '#FF8FA8';
  for (const [x, yy, z] of [[0.09, 0.12, 0.17], [-0.1, 0.0, 0.17], [0.18, -0.06, 0.02], [-0.02, 0.2, 0.12], [-0.17, 0.1, -0.02]] as const) {
    s.ball(0.03, { at: [x, cy + yy, z], c: { y: [shade(berry, 0.1), lighten(berry, 0.2)] } }, 6);
  }
  return { hard: h, soft: s, thumb: { y: 0.6, zoom: 1.1 } };
}

/** Wall planter: a round pot hung from a hook by ropes, with a bush of leaves and trailing vines. c0 pot, c1 leaves. */
function plantHang(p: Params): Model {
  const pc = colorP(p, 'c0', '#FFC9A3'), lc = colorP(p, 'c1', '#7FD494');
  const h = new Geo(), s = new Geo();
  const zc = 0.125;
  // hook plate on the wall and ropes
  h.cyl(0.05, 0.055, 0.025, { at: [0, 0.27, 0.0125], rot: [Math.PI / 2, 0, 0], c: grad2(WOOD, 0.2, 0.1) }, 10);
  h.ball(0.03, { at: [0, 0.27, 0.04], c: GOLD }, 7);
  for (const sx of [-1, 1]) h.tube([[0, 0.265, 0.04], [sx * 0.07, 0.15, zc * 0.9], [sx * 0.12, 0.02, zc]], 0.011, { c: '#E9C98F' }, 5, 4);
  const y = pot(h, [0, -0.12, zc], 0.115, 0.15, pc);
  h.ring(0.116, 0.017, { at: [0, y - 0.045, zc], c: lighten(pc, 0.4) }, 12, 5);
  // bush on top
  for (let i = 0; i < 6; i++) {
    const yaw = (i / 6) * TAU + 0.4;
    leaf(s, [Math.sin(yaw) * 0.03, y, zc + Math.cos(yaw) * 0.03], yaw, 0.1, 0.09, 0.05, i % 2 ? lighten(lc, 0.12) : lc, { droop: 0.2, thick: 0.017, seg: 3 });
  }
  // trailing vines with round leaves
  const stem = mix(lc, '#4FAE7B', 0.4);
  const vines: [number, number, number][] = [[-0.09, 0.12, 0.28], [0.08, 0.14, 0.2], [0.0, 0.14, 0.16]];
  for (const [x, z, len] of vines) {
    s.tube([[x, y - 0.03, zc + z * 0.9], [x * 1.1, y - 0.1 - len * 0.3, zc + z], [x * 1.0, y - 0.1 - len, zc + z * 0.9]], 0.01, { c: stem }, 4, 4);
    for (let k = 0; k < 3; k++) {
      const t = (k + 1) / 3.2, xx = x * 1.05 + (k % 2 ? 0.035 : -0.035);
      bead(s, { at: [xx, y - 0.08 - len * t, zc + z * 0.95], rot: [0, 0, k % 2 ? -0.5 : 0.5], s: [0.036, 0.025, 0.02], c: { y: [shade(lc, 0.2), lighten(lc, 0.1 + 0.05 * k)] } }, 6, 4);
    }
  }
  // squash toward the wall: the piece stays within about 0.16 of it
  const sq = { s: [1, 1, 0.5] as [number, number, number] };
  return { hard: new Geo().merge(h, sq), soft: new Geo().merge(s, sq), thumb: { y: 0.0, zoom: 1.0 } };
}

// ───────────────────────────── rugs ─────────────────────────────

const RB = 0.014, RF = 0.018, RM = 0.024;

/** Border layer, field layer: outline `pts` with a border of width `bw`. */
function rugBase(g: Geo, pts: P2[], bw: number, field: THREE.Color | string, border: THREE.Color | string): P2[] {
  flat(g, pts, 0, RB, border);
  const inner = inset(pts, bw);
  flat(g, inner, 0, RF, field);
  return inner;
}

/** Round rug with a border, a thin ring and a rosette in the middle. c0 rug, c1 border. */
function rugRound(p: Params): Model {
  const rc = colorP(p, 'c0', '#FFC9A3'), bc = colorP(p, 'c1', '#FF9CC0');
  const g = new Geo();
  const R = 0.72;
  rugBase(g, circ(0, 0, R, 32), 0.075, rc, bc);
  flatRing(g, 0, 0, 0.4, 0.45, RB, RM, lighten(bc, 0.2), 28);
  // rosette: eight petals
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    flat(g, circ(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.085, 9), RB, RM, i % 2 ? lighten(bc, 0.25) : bc);
  }
  flat(g, circ(0, 0, 0.075, 9), RB, RM + 0.002, lighten(rc, 0.45));
  // dots between the ring and the border
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.13; flat(g, circ(Math.cos(a) * 0.565, Math.sin(a) * 0.565, 0.026, 7), RB, RM, lighten(rc, 0.4)); }
  return { hard: g, thumb: { y: 0.0, zoom: 1.4 } };
}

/** Striped rectangular rug with fringes at both ends. c0 rug, c1 stripes. */
function rugRect(p: Params): Model {
  const rc = colorP(p, 'c0', '#E7D8FF'), sc = colorP(p, 'c1', '#FF9CC0');
  const g = new Geo();
  const W = 1.66, D = 1.44;
  rugBase(g, rrect(W, D, 0.12, 0, 0, 3), 0.06, rc, shade(rc, 0.18));
  const bands: [number, number, number, number][] = [[-0.62, 0.11, 0, 0], [-0.4, 0.04, 1, 1], [-0.16, 0.2, 0, 0], [0.16, 0.2, 0, 0], [0.4, 0.04, 1, 1], [0.62, 0.11, 0, 0]];
  void bands;
  const stripe = (x: number, w: number, c: THREE.Color | string): void => flat(g, [[x - w / 2, -D / 2 + 0.07], [x + w / 2, -D / 2 + 0.07], [x + w / 2, D / 2 - 0.07], [x - w / 2, D / 2 - 0.07]], RB, RM, c);
  stripe(-0.6, 0.13, sc); stripe(-0.4, 0.04, lighten(sc, 0.5));
  stripe(-0.1, 0.09, lighten(sc, 0.3)); stripe(0.1, 0.09, lighten(sc, 0.3));
  stripe(0.4, 0.04, lighten(sc, 0.5)); stripe(0.6, 0.13, sc);
  // a row of little dots in the plain middle
  for (let i = 0; i < 5; i++) flat(g, circ(0, -0.46 + i * 0.23, 0.04, 8), RB, RM, lighten(sc, 0.55));
  // fringes
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const z = -D / 2 + 0.1 + i * ((D - 0.2) / 7);
      pbox(g, 0.11, 0.016, 0.05, { at: [sx * (W / 2 + 0.03), 0.009, z], c: i % 2 ? lighten(sc, 0.4) : lighten(rc, 0.45) });
    }
  }
  return { hard: g, thumb: { y: 0.0, zoom: 1.4 } };
}

/** Star-shaped rug with a border and a small star in the middle. c0 rug, c1 border. */
function rugStar(p: Params): Model {
  const rc = colorP(p, 'c0', '#FFE27A'), bc = colorP(p, 'c1', '#FFC9A3');
  const g = new Geo();
  const outline: P2[] = [];
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * TAU, k = (1 + Math.cos(5 * (a - Math.PI / 2))) / 2;
    const r = 0.75 * (0.56 + 0.44 * Math.pow(k, 1.5));
    outline.push([Math.cos(a) * r, Math.sin(a) * r - 0.04]);
  }
  flat(g, outline, 0, RB, bc);
  flat(g, outline.map(q => [q[0] * 0.84, (q[1] + 0.04) * 0.84 - 0.04] as P2), 0, RF, rc);
  const mid = outline.map(q => [q[0] * 0.4, (q[1] + 0.04) * 0.4 - 0.02] as P2);
  flat(g, mid, RB, RM, bc);
  flat(g, mid.map(q => [q[0] * 0.68, (q[1] + 0.02) * 0.68 - 0.02] as P2), RB, RM + 0.002, lighten(rc, 0.35));
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + (i / 5) * TAU + 0.31;
    flat(g, circ(Math.cos(a) * 0.5, Math.sin(a) * 0.5 - 0.04, 0.03, 7), RB, RM, lighten(bc, 0.35));
  }
  return { hard: g, thumb: { y: 0.0, zoom: 1.4 } };
}

/** Heart-shaped rug with a border and a smaller heart. c0 rug, c1 border. */
function rugHeart(p: Params): Model {
  const rc = colorP(p, 'c0', '#FF9CC0'), bc = colorP(p, 'c1', '#FFF6E4');
  const g = new Geo();
  const hp = (size: number, dy = 0): P2[] => heartShape(size).getPoints(10).map(v => [v.x, v.y + dy] as P2);
  const outline = hp(1.46, 0.02);
  outline.pop();
  rugBase(g, outline, 0.075, rc, bc);
  const mid = hp(0.62, 0.08);
  mid.pop();
  flat(g, mid, RB, RM, bc);
  flat(g, inset(mid, 0.05), RB, RM + 0.002, lighten(rc, 0.3));
  for (const [x, u, r] of [[-0.43, 0.38, 0.04], [0.43, 0.38, 0.04], [0, -0.36, 0.04], [-0.3, -0.1, 0.03], [0.3, -0.1, 0.03]] as const) flat(g, circ(x, u, r, 8), RB, RM, lighten(bc, 0.2));
  return { hard: g, thumb: { y: 0.0, zoom: 1.4 } };
}

/** Cloud-shaped rug with a sleepy face. c0 rug, c1 border. */
function rugCloud(p: Params): Model {
  const rc = colorP(p, 'c0', '#FDFBFF'), bc = colorP(p, 'c1', '#A8DDF5');
  const g = new Geo();
  const discs: [number, number, number][] = [[-0.52, -0.08, 0.38], [-0.12, 0.08, 0.5], [0.4, -0.06, 0.44], [0.56, -0.2, 0.26], [-0.62, -0.3, 0.2], [-0.2, -0.2, 0.46], [0.18, -0.26, 0.42], [0.0, 0.1, 0.5], [0.46, 0.18, 0.28], [-0.5, 0.2, 0.26]];
  const outer = unionOutline(discs, 0, 30);
  flat(g, outer, 0, RB, bc);
  flat(g, unionOutline(discs, 0.065, 30), 0, RF, rc);
  // sleepy face
  const ink = shade(bc, 0.45);
  for (const sx of [-1, 1]) {
    flat(g, ribbon(arcPath(sx * 0.2, 0.08, 0.075, Math.PI * 1.1, Math.PI * 1.9, 5), 0.02), RB, RM, ink);
    flat(g, circ(sx * 0.33, -0.04, 0.06, 9, 1.3, 0.8), RB, RM, lighten('#FF9CC0', 0.2));
  }
  flat(g, ribbon(arcPath(0, -0.0, 0.07, Math.PI * 1.15, Math.PI * 1.85, 5), 0.018), RB, RM, ink);
  for (const [x, u, r] of [[-0.62, 0.0, 0.03], [0.65, -0.1, 0.03], [0.2, -0.4, 0.035], [-0.3, -0.42, 0.035]] as const) flat(g, circ(x, u, r, 8), RB, RM, lighten(bc, 0.45));
  return { hard: g, thumb: { y: 0.0, zoom: 1.4 } };
}

/** Flower-shaped rug: six petals and a round heart. c0 petals, c1 centre. */
function rugFlower(p: Params): Model {
  const pc = colorP(p, 'c0', '#FF9CC0'), cc = colorP(p, 'c1', '#FFE27A');
  const g = new Geo();
  const discs: [number, number, number][] = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + Math.PI / 6; discs.push([Math.cos(a) * 0.43, Math.sin(a) * 0.43, 0.29]); }
  discs.push([0, 0, 0.36]);
  flat(g, unionOutline(discs, 0, 24), 0, RB, shade(pc, 0.2));
  flat(g, unionOutline(discs, 0.05, 24), 0, RF, pc);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + Math.PI / 6;
    flat(g, circ(Math.cos(a) * 0.46, Math.sin(a) * 0.46, 0.14, 10, 1, 1.25), RB, RM, lighten(pc, 0.3));
  }
  flat(g, circ(0, 0, 0.27, 20), RB, RM, shade(cc, 0.12));
  flat(g, circ(0, 0, 0.22, 20), RB, RM + 0.002, cc);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; flat(g, circ(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.03, 7), RB, RM + 0.004, lighten(cc, 0.5)); }
  flat(g, circ(0, 0, 0.04, 7), RB, RM + 0.004, lighten(cc, 0.5));
  return { hard: g, thumb: { y: 0.0, zoom: 1.4 } };
}

/** Wave rug: a sea-coloured mat with three rows of foamy waves. c0 water, c1 foam. */
function rugWave(p: Params): Model {
  const wc = colorP(p, 'c0', '#6FD3D8'), fc = colorP(p, 'c1', '#FDFBFF');
  const g = new Geo();
  const W = 1.88, D = 0.88;
  rugBase(g, rrect(W, D, 0.3, 0, 0, 5), 0.055, wc, fc);
  for (let r = 0; r < 3; r++) {
    const u = -0.24 + r * 0.24, path: P2[] = [];
    const x0 = r === 1 ? -0.66 : -0.56, x1 = r === 1 ? 0.66 : 0.56;
    for (let i = 0; i <= 16; i++) { const t = i / 16, x = x0 + (x1 - x0) * t; path.push([x, u + Math.sin(t * Math.PI * 4 + r * 1.4) * 0.05]); }
    flat(g, ribbon(path, 0.03, 2), RB, RM, r === 1 ? lighten(wc, 0.5) : fc);
  }
  for (const [x, u, rr] of [[-0.78, 0.1, 0.03], [0.78, -0.1, 0.03], [0.72, 0.2, 0.022], [-0.72, -0.2, 0.022]] as const) flat(g, circ(x, u, rr, 8), RB, RM, fc);
  return { hard: g, thumb: { y: 0.0, zoom: 1.4 } };
}

/** Leaf rug: a pointed leaf with veins and a short stem. c0 leaf, c1 veins. */
function rugLeaf(p: Params): Model {
  const lc = colorP(p, 'c0', '#7FD494'), vc = colorP(p, 'c1', '#E8FFE0');
  const g = new Geo();
  const L = 1.2, x0 = -0.5;
  const wAt = (t: number): number => 0.45 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.7);
  const top: P2[] = [], bot: P2[] = [];
  for (let i = 0; i <= 14; i++) { const t = i / 14; top.push([x0 + L * t, wAt(t)]); bot.push([x0 + L * t, -wAt(t)]); }
  const outline = [...top, ...bot.reverse().slice(1, -1)];
  const tilt = (pts: P2[]): P2[] => pts;
  const leafPts = tilt(outline);
  flat(g, leafPts, 0, RB, shade(lc, 0.2));
  flat(g, inset(leafPts, 0.055), 0, RF, lc);
  // stem
  flat(g, ribbon([[-0.72, -0.08], [-0.6, -0.03], [x0 + 0.02, 0.0]], 0.045), 0, RF, shade(lc, 0.2));
  // midrib and veins
  flat(g, ribbon([[-0.5, 0], [-0.1, 0], [0.3, 0], [0.56, 0]], 0.028), RB, RM, vc);
  for (const sg of [-1, 1]) for (let k = 0; k < 3; k++) {
    const sx = -0.38 + k * 0.28, ln = 0.28 - k * 0.04;
    flat(g, ribbon([[sx, 0], [sx + ln * 0.5, sg * ln * 0.55], [sx + ln * 0.95, sg * ln * 0.75]], 0.02), RB, RM, lighten(vc, 0.1));
  }
  return { hard: g, thumb: { y: 0.0, zoom: 1.4 } };
}

/** Welcome mat: woolly rectangle with a heart and a stitched border. c0 mat, c1 drawing. */
function doormat(p: Params): Model {
  const mc = colorP(p, 'c0', '#E6BE8E'), hc = colorP(p, 'c1', '#FF9CC0');
  const g = new Geo();
  rugBase(g, rrect(0.9, 0.4, 0.13, 0, 0, 4), 0.035, mc, shade(mc, 0.22));
  // stitched border: a row of dashes
  for (let i = 0; i < 7; i++) {
    const x = -0.34 + i * 0.113;
    for (const u of [-0.135, 0.135]) flat(g, [[x - 0.03, u - 0.01], [x + 0.03, u - 0.01], [x + 0.03, u + 0.01], [x - 0.03, u + 0.01]], RB, RM, lighten(mc, 0.4));
  }
  const hp = heartShape(0.24).getPoints(8).map(v => [v.x, v.y + 0.01] as P2);
  hp.pop();
  flat(g, hp, RB, RM + 0.002, hc);
  flat(g, circ(-0.28, 0, 0.04, 8), RB, RM, lighten(hc, 0.3));
  flat(g, circ(0.28, 0, 0.04, 8), RB, RM, lighten(hc, 0.3));
  return { hard: g, thumb: { y: 0.0, zoom: 1.6 } };
}

// ───────────────────────────── fiesta ─────────────────────────────

/** Plump pine tier (lathe), base radius r, from y0 to y0 + h. */
function tier(g: Geo, r: number, y0: number, h: number, c: THREE.Color | string): void {
  g.lathe([[0, y0 + 0.01], [r * 0.7, y0], [r * 0.95, y0 + h * 0.06], [r, y0 + h * 0.16], [r * 0.82, y0 + h * 0.4], [r * 0.52, y0 + h * 0.68], [r * 0.2, y0 + h * 0.92], [0, y0 + h]],
    { c: { y: [shade(c, 0.32), lighten(c, 0.1)] }, sway: [0, 0.03] }, 12);
}

/** Holiday tree: three plump tiers, round baubles, glowing lights and a star. c0 tree, c1 baubles, c2 star. */
function fiestaTree(p: Params): Model {
  const tc = colorP(p, 'c0', '#4FAE7B'), bc = colorP(p, 'c1', '#FF9CC0'), sc = colorP(p, 'c2', '#FFE27A');
  const h = new Geo(), s = new Geo();
  // tub and skirt
  h.cyl(0.17, 0.2, 0.15, { at: [0, 0.075, 0], c: grad2(WOOD_D, 0.2, 0.1) }, 10);
  h.ring(0.19, 0.018, { at: [0, 0.1, 0], c: GOLD }, 14, 5);
  s.cyl(0.4, 0.41, 0.035, { at: [0, 0.02, 0], c: { y: [shade(CREAM, 0.12), CREAM] } }, 16);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; puff(s, [Math.cos(a) * 0.41, 0.022, Math.sin(a) * 0.41], [0.055, 0.022, 0.055], lighten(bc, 0.5), {}, 5, 3); }
  const tiers: [number, number, number][] = [[0.4, 0.12, 0.52], [0.31, 0.48, 0.46], [0.22, 0.82, 0.4]];
  tiers.forEach(([r, y0, hh], i) => tier(s, r, y0, hh, i === 1 ? mix(tc, '#7FD494', 0.25) : i === 2 ? mix(tc, '#7FD494', 0.5) : tc));
  // baubles on the hems
  const cols = [bc, lighten(bc, 0.45), mix(bc, '#FFE27A', 0.5), '#FFFFFF', mix(bc, '#A8DDF5', 0.5)];
  const spots: [number, number, number, number][] = [[0.0, 0.28, 0.4, 0.04], [2.2, 0.2, 0.38, 0.036], [4.2, 0.22, 0.4, 0.04], [5.3, 0.32, 0.36, 0.034], [0.7, 0.58, 0.31, 0.036], [2.9, 0.6, 0.3, 0.04], [4.9, 0.56, 0.3, 0.034], [1.0, 0.9, 0.22, 0.032], [3.9, 0.93, 0.2, 0.034]];
  spots.forEach(([a, y, r, br], i) => {
    const c = cols[i % cols.length];
    bead(s, { at: [Math.sin(a) * r, y, Math.cos(a) * r], s: br, c: { y: [shade(c, 0.12), lighten(c, 0.15)] } }, 6, 4);
  });
  // string of lights spiralling up
  const lc = ['#FFE27A', '#FFF6E4', '#FFC9A3', '#FFF1B8'];
  for (let i = 0; i < 24; i++) {
    const t = i / 23, y = 0.2 + t * 0.9, ang = t * Math.PI * 5.2;
    const rr = (y < 0.5 ? 0.4 - (y - 0.14) * 0.25 : y < 0.84 ? 0.3 - (y - 0.5) * 0.32 : 0.21 - (y - 0.84) * 0.5) * 1.02;
    bead(s, { at: [Math.sin(ang) * rr, y, Math.cos(ang) * rr], s: 0.021, c: lc[i % 4], glow: 2.0 }, 5, 3);
  }
  // star on top
  const st = new Geo();
  star5(st, 0.105, 0.07, { c: { y: [mix(sc, '#FFD08A', 0.3), lighten(sc, 0.3)] }, glow: 1.3 });
  s.merge(st, { at: [0, 1.255, 0], rot: [0, 0.2, 0.08] });
  return { hard: h, soft: s, thumb: { y: 0.65, zoom: 1.2 } };
}

/** A small gift box with a ribbon cross (box centred, base at y = 0). */
function giftBox(w: number, hh: number, d: number, c: THREE.Color | string, rib: THREE.Color | string): Geo {
  const b = new Geo();
  lbox(b, w, hh, d, { at: [0, hh / 2, 0], c: grad2(c, 0.2, 0.08) }, Math.min(w, hh, d) * 0.28);
  pbox(b, w + 0.02, hh * 0.28, d + 0.02, { at: [0, hh * 0.86, 0], c: lighten(c, 0.1) });
  pbox(b, 0.06, hh + 0.012, d + 0.014, { at: [0, hh / 2, 0], c: { y: [shade(rib, 0.1), rib] } });
  pbox(b, w + 0.014, hh * 0.3, 0.06, { at: [0, hh * 0.86, 0], c: rib });
  pbox(b, w + 0.014, hh + 0.012, 0.06, { at: [0, hh / 2, 0], c: { y: [shade(rib, 0.1), rib] } });
  return b;
}

/** Bow: two puffy loops, two tails and a knot, lying on y = 0. */
function bow(g: Geo, at: [number, number, number], r: number, c: THREE.Color | string, rotY = 0): void {
  const grd = { y: [shade(c, 0.12), lighten(c, 0.18)] as [THREE.Color, THREE.Color] };
  for (const sx of [-1, 1]) {
    bead(g, { at: [at[0] + Math.cos(rotY) * sx * r * 0.9, at[1] + r * 0.45, at[2] - Math.sin(rotY) * sx * r * 0.9], rot: [0, rotY, sx * 0.5], s: [r * 0.95, r * 0.55, r * 0.55], c: grd }, 8, 5);
    bead(g, { at: [at[0] + Math.cos(rotY) * sx * r * 0.45, at[1] + r * 0.12, at[2] + r * 0.8 - Math.sin(rotY) * sx * r * 0.45], rot: [0.5, rotY, sx * 0.4], s: [r * 0.33, r * 0.15, r * 0.6], c: shade(c, 0.1) }, 5, 4);
  }
  g.ball(r * 0.48, { at: [at[0], at[1] + r * 0.35, at[2]], c: lighten(c, 0.12) }, 7);
}

/** Three stacked presents with ribbons and a bow. c0 box, c1 ribbon, c2 box 2. */
function gifts(p: Params): Model {
  const c0 = colorP(p, 'c0', '#FF9E8A'), rib = colorP(p, 'c1', '#FFF6E4'), c2 = colorP(p, 'c2', '#A8DDF5');
  const h = new Geo(), s = new Geo();
  h.merge(giftBox(0.38, 0.18, 0.32, c0, rib), { at: [0, 0, 0.0], rot: [0, 0.1, 0] });
  h.merge(giftBox(0.27, 0.14, 0.24, c2, lighten(c0, 0.35)), { at: [-0.02, 0.18, 0.0], rot: [0, -0.5, 0.02] });
  h.merge(giftBox(0.16, 0.1, 0.15, lighten(rib, 0), c0), { at: [0.03, 0.32, 0.0], rot: [0, 0.7, -0.03] });
  bow(s, [0.03, 0.42, 0.0], 0.05, c0, 0.7);
  bow(s, [0.0, 0.18, 0.17], 0.045, rib, 0.1);
  return { hard: h, soft: s, thumb: { y: 0.22, zoom: 1.0 } };
}

/** Poinsettia in a pot: two rings of pointed red bracts, green leaves and a golden heart. c0 pot, c1 flower, c2 leaves. */
function nochebuena(p: Params): Model {
  const pc = colorP(p, 'c0', '#FFF6E4'), fc = colorP(p, 'c1', '#F0606A'), lc = colorP(p, 'c2', '#4FAE7B');
  const h = new Geo(), s = new Geo();
  const y = pot(h, [0, 0, 0], 0.13, 0.15, pc);
  h.ring(0.134, 0.016, { at: [0, 0.095, 0], c: GOLD }, 12, 5);
  const seg = 3;
  for (let i = 0; i < 5; i++) leaf(s, [0, y + 0.0, 0], (i / 5) * TAU + 0.2, 0.17, 0.07, 0.055, lc, { droop: 0.3, thick: 0.014, seg });
  for (let i = 0; i < 5; i++) leaf(s, [0, y + 0.04, 0], (i / 5) * TAU + 0.5, 0.2, 0.09, 0.075, mix(fc, '#FFFFFF', 0.0), { droop: 0.28, thick: 0.014, seg });
  for (let i = 0; i < 4; i++) leaf(s, [0, y + 0.085, 0], (i / 4) * TAU + 0.4, 0.14, 0.09, 0.065, lighten(fc, 0.12), { droop: 0.2, thick: 0.014, seg });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; bead(s, { at: [Math.cos(a) * 0.025, y + 0.15, Math.sin(a) * 0.025], s: 0.022, c: i % 2 ? '#FFE27A' : '#F7B94C' }, 5, 3); }
  bead(s, { at: [0, y + 0.16, 0], s: 0.025, c: '#FFE27A' }, 5, 3);
  return { hard: h, soft: s, thumb: { y: 0.18, zoom: 1.0 } };
}

/** Star pinata: seven chunky ruffled cones around a round body, hanging from a little stand. c0 body, c1 cones, c2 fringe. */
function pinata(p: Params): Model {
  const body = colorP(p, 'c0', '#FFE27A'), c1 = colorP(p, 'c1', '#FF9CC0'), c2 = colorP(p, 'c2', '#A8DDF5');
  const h = new Geo(), s = new Geo();
  // stand: plump base, post and a hooked arm
  h.cyl(0.19, 0.21, 0.05, { at: [0, 0.025, 0.0], c: grad2(WOOD_L, 0.22, 0.08) }, 12);
  h.cyl(0.03, 0.04, 1.1, { at: [0, 0.6, -0.17], c: { y: [shade(WOOD, 0.2), lighten(WOOD, 0.1)] } }, 8);
  h.ball(0.055, { at: [0, 1.17, -0.17], c: lighten(WOOD, 0.2) }, 8);
  h.tube([[0, 1.12, -0.17], [0, 1.16, -0.08], [0, 1.15, 0.0]], 0.026, { c: WOOD }, 5, 6);
  h.ball(0.03, { at: [0, 1.15, 0.0], c: GOLD }, 6);
  const cy = 0.7, tilt = 0.12;
  // one cone built along +y, in two colourways
  const cone = (a: THREE.Color | string, b: THREE.Color | string): Geo => {
    const g = new Geo();
    const sk: [number, number, number, number, THREE.Color | string][] = [[0.062, 0.088, 0.07, 0.06, a], [0.044, 0.07, 0.065, 0.12, b], [0.026, 0.05, 0.06, 0.185, a], [0.008, 0.03, 0.05, 0.25, b]];
    for (const [rt, rb, hh, y, c] of sk) g.cyl(rt, rb, hh, { at: [0, y, 0], c: { y: [shade(c, 0.18), lighten(c, 0.1)] } }, 6, y > 0.2);
    g.ball(0.026, { at: [0, 0.285, 0], c: lighten(a, 0.2) }, 6);
    return g;
  };
  const A = cone(c1, c2), B = cone(c2, c1);
  for (let k = 0; k < 7; k++) {
    const th = (k / 7) * TAU;
    s.merge(k % 2 === 0 ? A : B, { at: [Math.sin(th) * 0.03, cy + Math.cos(th) * 0.03, 0], rot: [0, 0, -th], s: 0.66 });
  }
  s.ball(0.085, { at: [0, cy, 0], s: [1, 1, 0.95], c: { y: [shade(body, 0.2), lighten(body, 0.15)] } }, 12);
  // smile on the body
  smile(s, [0, cy, 0.078], 0.05, BLUSH);
  // rope
  h.tube([[0, cy + 0.22, 0], [0, cy + 0.3, 0.0], [0, 1.12, 0.0]], 0.009, { c: ROPE_C }, 4, 4);
  // confetti on the floor
  const cf = [c1, c2, body, '#FFFFFF'];
  for (let i = 0; i < 6; i++) { const a = i * 1.7 + 0.3; bead(s, { at: [Math.cos(a) * 0.17, 0.052 + 0.002, 0.08 + Math.sin(a) * 0.1], s: [0.022, 0.006, 0.014], rot: [0, a, 0], c: cf[i % 4] }, 5, 3); }
  void tilt;
  return { hard: h, soft: s, thumb: { y: 0.65, zoom: 1.2 } };
}
const ROPE_C = '#E9C98F';

defineModels({
  fu_lamp_floor: lampFloor,
  fu_lamp_table: lampTable,
  fu_lamp_star: lampStar,
  fu_lamp_moon: lampMoon,
  fu_lamp_mushroom: lampMushroom,
  fu_star_jar: starJar,
  fu_lantern_paper: lanternPaper,
  fu_plant: plant,
  fu_plant_big: plantBig,
  fu_cactus: cactus,
  fu_vase: vase,
  fu_tree_pot: treePot,
  fu_plant_hang: plantHang,
  fu_rug_round: rugRound,
  fu_rug_rect: rugRect,
  fu_rug_star: rugStar,
  fu_rug_heart: rugHeart,
  fu_rug_cloud: rugCloud,
  fu_rug_flower: rugFlower,
  fu_rug_wave: rugWave,
  fu_rug_leaf: rugLeaf,
  fu_doormat: doormat,
  fu_fiesta_tree: fiestaTree,
  fu_gifts: gifts,
  fu_nochebuena: nochebuena,
  fu_pinata: pinata,
});

void LAMP; void MOSS; void WOOD_D; void grad;
