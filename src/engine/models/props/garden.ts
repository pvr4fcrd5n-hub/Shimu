/**
 * Garden props: the growing plot (stages 0–3), a friendly scarecrow and a watering can.
 */
import { Geo } from '../../kit/geo';
import { defineModels, type Model, type Params } from '../types';
import {
  GOLD, INK, LEAF, TAU, WOOD, WOOD_D, WOOD_L, bead, blossom, colorP, grad, grad2, lbox, lighten, numP, pbox, shade, shine,
} from './common';

const SOIL = '#9A6B4F', SOIL_D = '#7E5440', STRAW = '#F5D98B';

/** 1.2 × 1.2 tilled plot with a low wooden border. stage 0 furrows, 1 sprouts, 2 leafy, 3 grown (c0 produce). */
function gardenPlot(p: Params): Model {
  const stage = Math.max(0, Math.min(3, Math.round(numP(p, 'stage', 0))));
  const prod = colorP(p, 'c0', '#F0606A');
  const g = new Geo(), s = new Geo();
  // soil bed and border
  lbox(g, 1.12, 0.1, 1.12, { at: [0, 0.03, 0], c: { y: [SOIL_D, SOIL] } }, 0.03);
  for (const k of [-1, 1]) {
    lbox(g, 1.3, 0.13, 0.1, { at: [0, 0.065, k * 0.6], c: grad(WOOD_L, 0.18) }, 0.03);
    lbox(g, 0.1, 0.13, 1.1, { at: [k * 0.6, 0.065, 0], c: grad(WOOD_L, 0.18) }, 0.03);
  }
  for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) g.cyl(0.07, 0.07, 0.17, { at: [x, 0.085, z], c: WOOD }, 6);
  // three furrows (rows run along x)
  const rows = [-0.3, 0, 0.3];
  for (const z of rows) g.cyl(0.09, 0.09, 1.0, { at: [0, 0.08, z], rot: [0, 0, Math.PI / 2], s: [1, 1, 0.55], c: { y: [SOIL, lighten(SOIL, 0.12)] } }, 7);
  const cols = [-0.33, 0, 0.33];
  if (stage === 0) {
    for (const z of rows) for (const x of cols) bead(g, { at: [x, 0.125, z], s: [0.03, 0.015, 0.03], c: SOIL_D }, 5, 3);
  }
  const lc = { y: [shade(LEAF, 0.25), lighten(LEAF, 0.15)] as [ReturnType<typeof shade>, ReturnType<typeof lighten>] };
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    if (stage === 0) break;
    const x = cols[c] + (r % 2 ? 0.04 : -0.03), z = rows[r], y = 0.12, yaw = (r * 3 + c) * 1.3;
    if (stage === 1) {
      g.cyl(0.014, 0.018, 0.08, { at: [x, y + 0.04, z], c: '#5DB97A' }, 4);
      for (const k of [-1, 1]) bead(s, { at: [x + Math.cos(yaw) * k * 0.04, y + 0.09, z + Math.sin(yaw) * k * 0.04], rot: [0, -yaw, k * 0.5], s: [0.045, 0.016, 0.028], c: lc, sway: 0.15 }, 5, 3);
    } else {
      const big = stage === 3 ? 1.25 : 1;
      for (let k = 0; k < 4; k++) {
        const a = yaw + (k / 4) * TAU;
        bead(s, { at: [x + Math.cos(a) * 0.07 * big, y + 0.08 * big, z + Math.sin(a) * 0.07 * big], rot: [0, -a, 0.55], s: [0.09 * big, 0.026, 0.055 * big], c: lc, sway: 0.15 }, 6, 3);
      }
      bead(s, { at: [x, y + 0.13 * big, z], s: [0.05 * big, 0.06 * big, 0.05 * big], c: lighten(LEAF, 0.1), sway: 0.2 }, 6, 4);
      if (stage === 3) {
        const n = (r + c) % 3 === 1 ? 1 : 2;
        for (let f = 0; f < n; f++) {
          const a = yaw + f * 2.5;
          const at: [number, number, number] = [x + Math.cos(a) * 0.09, y + 0.15 + f * 0.03, z + Math.sin(a) * 0.09 + 0.03];
          s.ball(0.055, { at, c: { y: [shade(prod, 0.2), lighten(prod, 0.12)] }, sway: 0.1 }, 7);
          shine(s, [at[0] - 0.015, at[1] + 0.03, at[2] + 0.04], 0.013);
        }
        if ((r + c) % 2 === 0) blossom(s, [x - 0.05, y + 0.22, z - 0.02], '#FFFFFF', 0.045, 0.1);
      }
    }
  }
  return { hard: g, soft: s, thumb: { y: 0.1 } };
}

/** Friendly straw doll: big hat, patched shirt, stitched smile. 1.7 tall. c0 = shirt, c1 = hat band. */
function scarecrowFriend(p: Params): Model {
  const shirt = colorP(p, 'c0', '#A8DDF5'), band = colorP(p, 'c1', '#FF9CC0');
  const g = new Geo(), s = new Geo();
  g.cyl(0.05, 0.06, 1.25, { at: [0, 0.62, 0], c: grad(WOOD, 0.15) }, 6);
  g.cyl(0.14, 0.16, 0.06, { at: [0, 0.03, 0], c: grad(WOOD_D, 0.1) }, 8);
  // shirt body and sleeves (arms out)
  s.turned([[0.18, 0.66], [0.21, 0.74], [0.2, 0.95], [0.19, 1.1], [0.12, 1.17], [0.0, 1.18]], { c: grad2(shirt, 0.18, 0.08), sway: [0.04, 0] }, 10, 2);
  for (const k of [-1, 1]) {
    s.cyl(0.075, 0.095, 0.42, { at: [k * 0.36, 1.08, 0], rot: [0, 0, k * (Math.PI / 2 + 0.12)], c: grad(shirt, 0.12), sway: 0.04 }, 8);
    // straw tufts at the wrists
    for (let i = 0; i < 3; i++) s.cone(0.03, 0.13, { at: [k * 0.62, 1.05 - 0.035 + i * 0.035, (i - 1) * 0.03], rot: [0, 0, k * (-Math.PI / 2 + (i - 1) * 0.35)], c: { y: [STRAW, lighten(STRAW, 0.3)] }, sway: 0.15 }, 4);
  }
  // patch with stitches, buttons
  pbox(s, 0.11, 0.11, 0.02, { at: [0.08, 0.84, 0.205], rot: [0, 0.3, 0.15], c: '#FFE27A' });
  for (const [x, y] of [[0.035, 0.89], [0.125, 0.8]]) pbox(s, 0.04, 0.008, 0.024, { at: [x, y, 0.21], rot: [0, 0.3, 0.9], c: INK });
  for (const y of [0.95, 1.05]) s.ball(0.018, { at: [-0.04, y, 0.2], c: '#FFFFFF' }, 5);
  // straw skirt below the shirt
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    s.cone(0.045, 0.16, { at: [Math.sin(a) * 0.16, 0.6, Math.cos(a) * 0.16], rot: [Math.PI + Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3], c: { y: [lighten(STRAW, 0.25), STRAW] }, sway: 0.1 }, 4);
  }
  // head: soft cloth ball
  const H = 1.38, HC = '#F6E3C0';
  s.ball(0.2, { at: [0, H, 0.01], s: [1, 0.95, 0.95], c: { y: [shade(HC, 0.14), lighten(HC, 0.2)] } }, 12);
  for (const k of [-1, 1]) {
    s.ball(0.032, { at: [k * 0.075, H + 0.03, 0.17], c: INK }, 6);
    s.ball(0.01, { at: [k * 0.075 - 0.01, H + 0.045, 0.198], c: '#FFFFFF' }, 4);
    bead(s, { at: [k * 0.12, H - 0.03, 0.15], rot: [0, k * 0.6, 0], s: [0.035, 0.022, 0.012], c: '#FF9CB0' }, 6, 4);
  }
  s.tube([[-0.06, H - 0.04, 0.168], [-0.03, H - 0.075, 0.18], [0.03, H - 0.075, 0.18], [0.06, H - 0.04, 0.168]], 0.011, { c: INK }, 8, 4);
  for (const x of [-0.045, 0, 0.045]) pbox(s, 0.006, 0.03, 0.006, { at: [x, H - 0.068 + Math.abs(x) * 0.5, 0.183], c: INK });
  bead(s, { at: [0, H - 0.005, 0.195], s: [0.025, 0.02, 0.018], c: '#F2B98A' }, 5, 3);
  // straw hair peeking out
  for (let i = 0; i < 5; i++) {
    const a = -0.9 + i * 0.45;
    s.cone(0.03, 0.12, { at: [Math.sin(a) * 0.19, H + 0.06, Math.cos(a) * 0.08 - 0.06], rot: [0.6, 0, -Math.sin(a) * 1.4], c: STRAW }, 4);
  }
  // big hat
  s.cyl(0.36, 0.38, 0.035, { at: [0, H + 0.16, 0], rot: [-0.12, 0, 0.06], c: grad(STRAW, 0.16) }, 16);
  s.turned([[0.18, H + 0.16], [0.17, H + 0.24], [0.14, H + 0.3], [0.0, H + 0.315]], { rot: [-0.12, 0, 0.06], c: grad2(STRAW, 0.12, 0.15) }, 12, 2);
  s.cyl(0.181, 0.184, 0.05, { at: [0, H + 0.2, 0], rot: [-0.12, 0, 0.06], c: band }, 12);
  blossom(s, [0.13, H + 0.24, 0.12], '#FFFFFF', 0.06);
  // a little round bird resting on the arm
  const bx = 0.5, by = 1.18;
  s.ball(0.06, { at: [bx, by, 0.02], s: [1, 0.9, 1.1], c: { y: [shade('#FFC9A3', 0.15), '#FFE0C4'] } }, 8);
  s.ball(0.045, { at: [bx, by + 0.06, 0.05], c: '#FFE0C4' }, 8);
  s.cone(0.014, 0.03, { at: [bx, by + 0.055, 0.1], rot: [Math.PI / 2, 0, 0], c: GOLD }, 4);
  for (const k of [-1, 1]) s.ball(0.009, { at: [bx + k * 0.02, by + 0.075, 0.088], c: INK }, 4);
  return { hard: g, soft: s, radius: 0.25, thumb: { y: 1.0 } };
}

/** Watering can, 0.45 tall. c0 = body. */
function wateringCan(p: Params): Model {
  const c = colorP(p, 'c0', '#A8DDF5');
  const g = new Geo();
  g.turned([[0.0, 0.0], [0.15, 0.0], [0.165, 0.04], [0.165, 0.22], [0.15, 0.27], [0.08, 0.3], [0.0, 0.3]], { c: grad2(c, 0.2, 0.12) }, 14, 2);
  g.ring(0.165, 0.018, { at: [0, 0.14, 0], c: lighten(c, 0.35) }, 14, 4);
  g.cyl(0.06, 0.07, 0.04, { at: [-0.02, 0.31, 0], c: shade(c, 0.12) }, 8);
  // spout and rose
  g.taper([[0.12, 0.08, 0], [0.24, 0.18, 0], [0.33, 0.3, 0]], t => 0.035 - t * 0.012, { c: grad(c, 0.1) }, 6, 6, false);
  g.cyl(0.055, 0.03, 0.06, { at: [0.35, 0.33, 0], rot: [0, 0, -0.65], c: lighten(c, 0.1) }, 8);
  g.cyl(0.056, 0.056, 0.008, { at: [0.369, 0.354, 0], rot: [0, 0, -0.65], c: lighten(c, 0.4) }, 8);
  // handle over the top
  g.tube([[-0.16, 0.12, 0], [-0.22, 0.3, 0], [-0.12, 0.43, 0], [0.04, 0.4, 0], [0.08, 0.29, 0]], 0.022, { c: shade(c, 0.1) }, 10, 5);
  g.heart(0.08, 0.02, { at: [0, 0.15, 0.162], c: '#FFFFFF' });
  shine(g, [-0.06, 0.24, 0.13], 0.022);
  return { soft: g, thumb: { y: 0.2 } };
}

defineModels({ garden_plot: gardenPlot, scarecrow_friend: scarecrowFriend, watering_can: wateringCan });
