/** Things of the attic, of the Collector's workshop and of the Weaver. */
import * as THREE from 'three';
import { Geo, roundedPoly, type V3 } from '../../kit/geo';
import { lighten, shade } from '../../kit/palette';
import { PAPER, WHITE, crescent } from '../paperKit';
import { LIT, band } from './kit';
import { CREAM, DARK_WOOD, GOLD, WOOD, dab, flag, fract, halo, line, place, scribble, sheet, soft, star, stick, stripes, twinkle, word, type Things } from './propsKit';

/** Half an oval: the round lid of a trunk seen from its side. */
const arch = (w: number, h: number, e = 0): THREE.Shape => { const s = new THREE.Shape(); s.absellipse(0, 0, w / 2 + e, h + e, 0, Math.PI, false, 0); s.closePath(); return s; };

/** An open book or notebook facing the reader: its foot on y = 0, each page drawn from its own middle and foot. */
export function openBook(g: Geo, w: number, h: number, cover: string, paper: string, left: (g: Geo) => void, right: (g: Geo) => void): void {
  g.box(w * 2 + 0.05, h + 0.045, 0.02, { at: [0, h / 2, -0.012], c: soft(cover) }, 0.008);
  for (const s of [-1, 1]) place(g, { at: [s * 0.004, 0, 0.012], rot: [0, -s * 0.13, 0] }, p => {
    p.box(w, h, 0.026, { at: [(s * w) / 2, h / 2, 0.008], c: { y: [shade(paper, 0.05), paper] } }, 0.004); p.box(w - 0.012, h - 0.012, 0.01, { at: [(s * w) / 2, h / 2, 0.022], c: { y: [shade(paper, 0.08), lighten(paper, 0.4)] } }, 0);
    place(p, { at: [(s * w) / 2, 0, 0.031] }, s < 0 ? left : right);
  });
}

export const WORKSHOP: Things = {
  trunk: (g, c = '#4FB3AE', o) => {
    const open = flag(o, 'open'), strap = '#A35C42', D = 0.48;
    for (const x of [-0.38, 0.38]) for (const z of [-0.18, 0.18]) g.ball(0.045, { at: [x, 0.036, z], s: [1, 0.8, 1], c: shade(GOLD, 0.2) }, 7);
    g.box(0.92, 0.33, D, { at: [0, 0.205, 0], c: soft(c, 0.2, 0.08) }, 0.03);
    for (const x of [-0.27, 0.27]) g.box(0.1, 0.342, D + 0.025, { at: [x, 0.205, 0], c: soft(strap, 0.1, 0.1) }, 0.012);
    for (const x of [-0.425, 0.425]) { g.box(0.12, 0.11, D + 0.03, { at: [x, 0.09, 0], c: soft(GOLD) }, 0.02); g.ball(0.018, { at: [x, 0.09, D / 2 + 0.016], c: '#FFF0B8' }, 7); }
    g.box(0.95, 0.045, D + 0.03, { at: [0, 0.365, 0], c: soft(GOLD) }, 0.014);
    // the stickers of two journeys
    dab(g, -0.1, 0.17, D / 2 + 0.004, 0.088, 0.088, WHITE, 0, 0, 22); dab(g, -0.1, 0.17, D / 2 + 0.008, 0.073, 0.073, '#5B62B8', 0, 0, 22);
    g.extrude(crescent(0.044), 0.008, { at: [-0.1, 0.17, D / 2 + 0.014], rot: [0, 0, 0.5], c: '#FFE58A', glow: 0.3 }, 0, 10);
    place(g, { at: [0.09, 0.2, D / 2 + 0.006], rot: [0, 0, -0.2] }, s => { s.box(0.17, 0.115, 0.006, { c: WHITE }, 0); s.box(0.145, 0.09, 0.006, { at: [0, 0, 0.004], c: { y: ['#FF9C7A', '#FFD08A'] } }, 0); s.extrude([[-0.07, -0.042], [0.07, -0.042], [0.03, 0.02], [0, -0.008], [-0.03, 0.03]], 0.004, { at: [0, 0, 0.01], c: '#8E6BC4' }, 0); });
    const lid = new Geo(), turn: V3 = [0, Math.PI / 2, 0], mid = D / 2;
    lid.extrude(arch(D, 0.2), 0.9, { at: [0, 0, mid], rot: turn, c: soft(c, 0.02, 0.2) }, 0.02, 16);
    for (const x of [-0.27, 0.27]) { lid.extrude(arch(D, 0.2, 0.014), 0.1, { at: [x, 0, mid], rot: turn, c: soft(strap, 0.02, 0.2) }, 0.008, 16); lid.box(0.08, 0.075, 0.03, { at: [x, 0.03, D + 0.012], c: GOLD }, 0.012); lid.box(0.036, 0.034, 0.03, { at: [x, 0.03, D + 0.018], c: strap }, 0); }
    for (const x of [-0.435, 0.435]) lid.extrude(arch(D, 0.2, 0.016), 0.055, { at: [x, 0, mid], rot: turn, c: soft(GOLD) }, 0.012, 16);
    if (!open) { lid.box(0.12, 0.1, 0.035, { at: [0, -0.005, D + 0.018], c: soft(GOLD) }, 0.02); dab(lid, 0, 0.004, D + 0.038, 0.017, 0.017, '#7A4A3C'); lid.box(0.015, 0.035, 0.004, { at: [0, -0.016, D + 0.038], c: '#7A4A3C' }, 0); }
    else {
      lid.box(0.8, 0.012, 0.38, { at: [0, -0.024, mid], c: '#FFB3C6' }, 0);
      for (let i = 0; i < 12; i++) lid.ball(1, { at: [-0.4 + (i % 4) * 0.23 + (Math.floor(i / 4) % 2) * 0.115, -0.031, mid - 0.13 + Math.floor(i / 4) * 0.13], s: [0.02, 0.005, 0.02], c: '#FFF3DC' }, 6);
      g.box(0.8, 0.02, D - 0.12, { at: [0, 0.385, 0], c: '#6B4668' }, 0);
      for (const [x, z, sx, k] of [[-0.27, 0.02, 0.15, '#FFE08A'], [0.0, -0.03, 0.19, '#F58FB0'], [0.28, 0.03, 0.14, '#B99CF0']] as const) g.ball(1, { at: [x, 0.39, z], s: [sx, 0.085, 0.15], c: soft(k, 0.12, 0.2) }, 10);
      // a corner of cloth that got away
      g.blade([[0.2, 0.44, 0.02], [0.25, 0.42, 0.2], [0.28, 0.33, D / 2 + 0.05], [0.3, 0.2, D / 2 + 0.045]], t => 0.12 - t * 0.075, 0.014, { c: soft('#F58FB0', 0.06, 0.2) }, 10, [0, 0.3, 1]);
      star(g, 0.035, 0.014, { at: [0.285, 0.32, D / 2 + 0.07], c: '#FFF3C4' });
    }
    g.merge(lid, { at: [0, 0.388, -mid], rot: [open ? -1.25 : 0, 0, 0] });
  },

  hat_boxes: g => {
    const box = (x: number, y: number, r: number, h: number, a: string, b: string, top: string, tilt: number): void => place(g, { at: [x, y, 0], rot: [0, 0.3 + x * 4, tilt] }, s => {
      stripes(s, r, h, [0, 0, 0], a, b, 16);
      s.cyl(r + 0.022, r + 0.022, 0.07, { at: [0, h + 0.005, 0], c: soft(top, 0.12, 0.05) }, 26); s.cyl(r - 0.005, r + 0.022, 0.02, { at: [0, h + 0.05, 0], c: lighten(top, 0.2) }, 26);
    });
    box(0, 0, 0.33, 0.22, '#FF8FB0', CREAM, '#F0648E', 0);
    box(-0.035, 0.275, 0.28, 0.19, '#6CCBD0', CREAM, '#3FAAB4', 0.05);
    box(0.03, 0.52, 0.23, 0.16, '#FFD25E', '#B99CF0', '#8E6BC4', -0.07);
    // a bow on the big one
    for (const s of [-1, 1]) g.ball(1, { at: [s * 0.075, 0.12, 0.33], rot: [0, 0, s * 0.35], s: [0.075, 0.048, 0.03], c: soft('#8E6BC4') }, 12);
    g.ball(0.032, { at: [0, 0.12, 0.355], c: '#B99CF0' }, 10);
    // the hat nobody wears any more
    place(g, { at: [0.05, 0.745, 0], rot: [0.1, 0, -0.16] }, s => {
      s.ball(1, { at: [0, 0.02, 0], s: [0.26, 0.032, 0.22], c: soft('#7C6AD0', 0.1, 0.12) }, 24);
      s.turned([[0.155, 0.02], [0.165, 0.09], [0.145, 0.17], [0.12, 0.215], [0.06, 0.2], [0, 0.185]], { c: soft('#7C6AD0', 0.05, 0.25) }, 22, 3);
      s.cyl(0.167, 0.163, 0.055, { at: [0, 0.062, 0], c: '#FF9CB8' }, 22);
      s.blade([[0.1, 0.05, 0.14], [0.24, 0.17, 0.13], [0.27, 0.32, 0.09], [0.16, 0.44, 0.07]], t => 0.062 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.86)), 0.012, { c: { y: ['#FF8A6E', '#FFD98A'] } }, 12, [0, 0, 1]);
      s.tube([[0.1, 0.05, 0.158], [0.24, 0.17, 0.148], [0.27, 0.32, 0.108], [0.18, 0.42, 0.09]], 0.007, { c: CREAM }, 10, 5);
      s.ball(0.03, { at: [0.1, 0.06, 0.155], c: GOLD }, 9);
    });
  },

  lunaria_sign: g => {
    g.taper([[0.02, 0.05, 0], [0, 0.4, 0], [-0.025, 0.88, 0]], t => 0.055 - t * 0.01, { c: soft(DARK_WOOD, 0.2, 0.1) }, 8, 10); g.ball(0.055, { at: [-0.026, 0.88, 0], c: lighten(DARK_WOOD, 0.2) }, 12);
    for (const [x, z, r, k] of [[-0.12, 0.06, 0.075, '#B7A6E6'], [0.13, 0.05, 0.095, '#9C8AD8'], [0.02, 0.12, 0.055, '#D3C6F4']] as const) g.ball(1, { at: [x, r * 0.5, z], s: [r, r * 0.72, r * 0.8], c: soft(k) }, 12);
    for (const [x, h, a] of [[-0.21, 0.15, 0.4], [-0.17, 0.2, 0.05], [0.23, 0.16, -0.35]] as const) g.blade([[x, 0, 0.04], [x - a * 0.06, h * 0.6, 0.04], [x - a * 0.24, h, 0.05]], t => 0.02 * (1 - t * 0.85), 0.008, { c: soft('#6FD0A8') }, 5, [0, 0, 1]);
    place(g, { at: [0.03, 0.62, 0.075], rot: [0.03, -0.06, 0.085] }, s => {
      const p = (e: number): THREE.Shape => roundedPoly([[-0.42 - e, -0.165 - e], [0.29 + e * 0.4, -0.175 - e], [0.47 + e * 1.4, -0.01], [0.3 + e * 0.4, 0.165 + e], [-0.4 - e, 0.155 + e]].map(q => new THREE.Vector2(q[0], q[1])), 0.045);
      s.extrude(p(0.012), 0.05, { at: [0, 0, -0.012], c: shade(DARK_WOOD, 0.1) }, 0.012, 5); s.extrude(p(-0.012), 0.06, { c: { y: ['#E0A263', '#FBD49A'] } }, 0.012, 5);
      for (const [x0, x1, y] of [[-0.36, 0.02, 0.105], [0.08, 0.33, -0.12], [-0.3, -0.08, -0.13]] as const) line(s, [[x0, y], [(x0 + x1) / 2, y + 0.008], [x1, y]], 0.009, 0.034, '#D08F55', 0, 6);
      s.extrude(crescent(0.115), 0.016, { at: [-0.22, 0.0, 0.034], rot: [0, 0, 0.45], c: '#B2713F' }, 0, 16); s.extrude(crescent(0.092), 0.02, { at: [-0.217, -0.001, 0.042], rot: [0, 0, 0.45], c: { y: ['#FFD766', '#FFF4C6'] }, glow: 0.5 }, 0, 16);
      for (const [x0, x1, y] of [[-0.04, 0.27, 0.06], [-0.04, 0.34, -0.005], [-0.04, 0.2, -0.07]] as const) scribble(s, x0, x1, y, 0.036, 0.021, '#8A4F3A', 0.013, 0.07);
      for (const [x, y] of [[-0.36, 0.11], [0.31, 0.1]] as const) star(s, 0.038, 0.024, { at: [x, y, 0.036], rot: [0, 0, 0.3], c: '#DCE6FF', glow: 0.5 });
    });
  },

  work_table: g => {
    const top = 0.55;
    for (const x of [-0.5, 0.5]) for (const z of [-0.17, 0.17]) g.turned([[0.055, 0], [0.07, 0.03], [0.045, 0.075], [0.075, 0.17], [0.085, 0.27], [0.05, 0.37], [0.07, 0.42], [0.06, 0.46]], { at: [x, 0, z], c: soft('#B9714A', 0.2, 0.12) }, 12, 2);
    g.box(1.12, 0.06, 0.36, { at: [0, 0.42, 0], c: soft('#A8623F', 0.1, 0.06) }, 0.014); g.box(1.3, 0.085, 0.52, { at: [0, top - 0.042, 0], c: { y: ['#C27A4C', '#F0B67C'] } }, 0.035);
    g.ball(0.026, { at: [0.28, 0.42, 0.19], c: GOLD }, 9);
    // the cloth: over the edge, with a star
    g.box(0.36, 0.014, 0.5, { at: [-0.12, top + 0.006, 0.025], c: '#A9B8FF' }, 0);
    const hem: [number, number][] = [[-0.3, top + 0.01], [-0.3, 0.33]]; for (let i = 1; i <= 24; i++) { const u = i / 24; hem.push([-0.3 + u * 0.36, 0.33 - 0.028 * Math.abs(Math.sin(u * Math.PI * 4))]); } hem.push([0.06, top + 0.01]);
    g.extrude(hem, 0.014, { at: [0, 0, 0.275], c: { y: ['#8C93F0', '#B9C6FF'] } }, 0); line(g, [[-0.29, 0.355], [-0.12, 0.35], [0.05, 0.355]], 0.014, 0.286, '#FFFFFF', 0, 4); star(g, 0.055, 0.012, { at: [-0.12, 0.435, 0.288], c: '#FFF3C4' });
    // corks
    for (const [x, z, a, r] of [[-0.5, 0.06, 0, 0.055], [-0.38, 0.12, 0, 0.045]] as const) { g.cyl(r, r * 0.8, r * 1.9, { at: [x, top + r * 0.95, z], rot: [0, a, 0], c: soft('#E0AC74', 0.12, 0.22) }, 14); dab(g, x + 0.012, top + r, z + r + 0.001, r * 0.16, r * 0.12, '#B87C4E', 0, 0, 7); }
    g.cyl(0.048, 0.038, 0.095, { at: [-0.46, top + 0.045, 0.2], rot: [0, 0.5, Math.PI / 2 - 0.05], c: soft('#D09A62', 0.12, 0.22) }, 14); g.cyl(0.045, 0.036, 0.09, { at: [-0.455, top + 0.155, 0.08], rot: [0, 0, 0.12], c: soft('#EBBE88', 0.12, 0.2) }, 14);
    // the rack with his tools
    place(g, { at: [0.36, top, -0.12] }, s => {
      for (const x of [-0.22, 0.22]) s.box(0.045, 0.4, 0.05, { at: [x, 0.2, 0], c: soft('#A8623F') }, 0.014);
      s.box(0.5, 0.29, 0.03, { at: [0, 0.25, -0.012], c: { y: ['#8E78D0', '#B4A2EC'] } }, 0.012); s.box(0.52, 0.04, 0.06, { at: [0, 0.4, 0], c: soft(WOOD) }, 0.014);
      s.box(0.03, 0.2, 0.03, { at: [-0.14, 0.21, 0.025], c: WOOD }, 0.01); s.box(0.115, 0.055, 0.05, { at: [-0.14, 0.32, 0.03], c: soft('#C9D4F6', 0.2) }, 0.016);
      for (const d of [-1, 1]) { s.hoop(0.026, 0.011, { at: [0.01 + d * 0.032, 0.315, 0.028], c: '#FF7D8C' }, 12, 5); s.extrude([[-0.016, 0], [0.016, 0], [0, -0.16]], 0.012, { at: [0.01 + d * 0.012, 0.29, 0.024 + d * 0.004], rot: [0, 0, d * 0.16], c: '#E8EEFF' }, 0); }
      s.box(0.032, 0.14, 0.028, { at: [0.145, 0.27, 0.025], c: '#FFC24A' }, 0.01); s.box(0.044, 0.03, 0.034, { at: [0.145, 0.192, 0.025], c: '#D7DEFA' }, 0); s.ball(1, { at: [0.145, 0.155, 0.025], s: [0.026, 0.045, 0.018], c: '#5FC9C4' }, 10);
    });
  },

  notebook: (g, c = '#5BA8E0') => {
    place(g, { at: [0, 0.05, 0.1], rot: [-0.72, 0, 0.1] }, s => {
      openBook(s, 0.26, 0.33, c, '#FFF8E4', p => { for (const [i, w] of [[0, 0.17], [1, 0.19], [2, 0.14], [3, 0.18]] as const) scribble(p, -0.095, -0.095 + w, 0.27 - i * 0.045, 0, 0.013, '#7A6AB0', 0.007, 0.045); star(p, 0.04, 0.008, { at: [0.045, 0.065, 0.002], rot: [0, 0, 0.2], c: '#FFC23C' }); }, p => { p.extrude(crescent(0.05), 0.006, { at: [-0.02, 0.245, 0], rot: [0, 0, 0.5], c: '#F7B53C' }, 0, 12); for (const [i, w] of [[0, 0.18], [1, 0.15], [2, 0.19]] as const) scribble(p, -0.095, -0.095 + w, 0.155 - i * 0.045, 0, 0.013, '#7A6AB0', 0.007, 0.045); });
      s.blade([[0, 0.33, 0.045], [0.004, 0.18, 0.05], [0.006, 0.02, 0.05], [0.03, -0.045, 0.04]], () => 0.013, 0.005, { c: soft('#F0506E', 0.05, 0.1) }, 8, [0, 0, 1]);
    });
  },

  big_loom: {
    parts: [
      { build: g => {
        for (const s of [-1, 1]) {
          g.box(0.1, 1.2, 0.1, { at: [s * 0.46, 0.62, 0], c: soft('#C07E50', 0.2, 0.12) }, 0.03); g.box(0.13, 0.08, 0.46, { at: [s * 0.46, 0.045, 0.02], c: soft(DARK_WOOD) }, 0.03);
          g.ball(0.06, { at: [s * 0.46, 1.25, 0], c: soft(GOLD) }, 12); g.cyl(0.075, 0.06, 0.03, { at: [s * 0.46, 1.2, 0], c: DARK_WOOD }, 14);
          g.cyl(0.08, 0.08, 0.06, { at: [s * 0.53, 0.34, 0.09], rot: [0, 0, Math.PI / 2], c: soft(DARK_WOOD) }, 14); for (let i = 0; i < 3; i++) stick(g, [s * 0.565, 0.34, 0.09], [s * 0.565, 0.34 + 0.11 * Math.cos(i * 2.1), 0.09 + 0.11 * Math.sin(i * 2.1)], 0.014, WOOD, 0, 6);
        }
        g.cyl(0.055, 0.055, 0.94, { at: [0, 1.1, 0.0], rot: [0, 0, Math.PI / 2], c: { y: ['#E6AE74', '#C98A5A'] } }, 14); g.box(0.96, 0.07, 0.07, { at: [0, 0.86, -0.03], c: soft(DARK_WOOD, 0.05, 0.2) }, 0.02); g.cyl(0.06, 0.06, 0.94, { at: [0, 0.34, 0.06], rot: [0, 0, Math.PI / 2], c: { y: ['#E6AE74', '#C98A5A'] } }, 14);
        // the board on top, with the moon
        const crown: [number, number][] = [[-0.4, 1.15]]; for (let i = 0; i <= 16; i++) { const x = -0.4 + i * 0.05; crown.push([x, 1.2 + 0.15 * Math.pow(Math.cos((x / 0.4) * Math.PI / 2), 1.3)]); } crown.push([0.4, 1.15]);
        g.extrude(crown, 0.06, { at: [0, 0, -0.01], c: { y: ['#B9714A', '#E0A067'] } }, 0.012); g.extrude(crescent(0.058), 0.016, { at: [0, 1.255, 0.026], rot: [0, 0, 0.5], c: '#FFE07A', glow: 0.4 }, 0, 12); for (const s of [-1, 1]) star(g, 0.026, 0.014, { at: [s * 0.13, 1.225, 0.026], c: '#FFF0B8' });
      } },
      { mat: PAPER, build: (g, _c, o) => {
        const kind = word(o, 'cloth', 'grey'), silver = kind === 'silver', none = kind === 'none';
        for (let i = 0; i < 17; i++) stick(g, [-0.36 + i * 0.045, none ? 0.36 : 0.6, 0.035], [-0.36 + i * 0.045, 1.09, 0.035], 0.0065, i % 2 ? '#F4F0FF' : '#D9D0F2', 0, 4);
        if (none) return;
        const base = silver ? ['#C3D0FA', '#F6F8FF', '#AFC0F4'] : ['#A19DBC', '#B7B3CE', '#8D88AC'], tone = (v: number): string => { const k = fract(v * 6.5); return k < 0.16 ? base[2] : k < 0.3 ? base[1] : base[0]; };
        // woven part, still uneven on top, and the piece that already falls to the ground
        sheet(g, 16, 12, (u, v) => [-0.375 + u * 0.75, 0.34 + v * (0.35 + 0.018 * Math.sin(u * 17) + 0.03 * u), 0.055 + 0.03 * (1 - v)], (_u, v) => tone(v * 0.6 + 0.02), silver ? 0.4 : 0);
        sheet(g, 18, 18, (u, v) => { const f = 1 - v, fold = 0.026 * Math.sin(u * 19 + 0.6) * Math.min(1, f * 1.6), y = Math.max(0.012 + 0.012 * (1 + Math.sin(u * 19 + 0.6)), 0.4 - f * 0.52); return [-0.375 + u * 0.75 + (f > 0.7 ? (f - 0.7) * (u - 0.4) * 0.5 : 0), y, 0.125 + fold + Math.max(0, f - 0.7) * 0.55]; }, (_u, v) => tone(v), silver ? 0.4 : 0);
        if (silver) for (const [x, y, s] of [[-0.2, 0.22, 0.045], [0.05, 0.14, 0.036], [0.23, 0.26, 0.05]] as const) star(g, s, 0.01, { at: [x, y, 0.168], rot: [0, 0, x], c: '#FFE58A', glow: 0.7 });
      } },
      { at: [0, 0.755, 0.075], build: (g, c = '#F28A9E') => { g.extrude([[-0.13, 0], [-0.07, 0.034], [0.07, 0.034], [0.13, 0], [0.07, -0.034], [-0.07, -0.034]], 0.045, { c: soft(c) }, 0.012); g.box(0.09, 0.026, 0.012, { at: [0, 0, 0.024], c: '#FFF8E6' }, 0.004); } },
      halo([0, 0.45, -0.09], 0.72, '#A9BCFF', 0.45, o => word(o, 'cloth', 'grey') === 'silver'),
    ],
    move: (p, t) => { p[2].position.x = 0.27 * Math.sin(t * 1.1); p[2].rotation.z = 0.06 * Math.cos(t * 1.1); },
  },

  yarn: (g, c = '#FF8FB0') => {
    const y = 0.142;
    g.ball(0.136, { at: [0, y, 0], c: soft(c, 0.22, 0) }, 20);
    for (const [rx, ry, n] of [[0.5, 0.5, 5], [-0.4, -0.7, 4], [1.45, 0.2, 4]] as const) for (let i = 0; i < n; i++) { const d = (i - (n - 1) / 2) * 0.034, R = Math.sqrt(0.14 * 0.14 - d * d), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), v = new THREE.Vector3(0, 0, d).applyQuaternion(q); g.add(new THREE.TorusGeometry(R, 0.014, 4, 20), { at: [v.x, y + v.y, v.z], q, c: i % 2 ? lighten(c, 0.12) : lighten(c, 0.34) }); }
    g.tube([[0.1, 0.06, 0.09], [0.17, 0.016, 0.12], [0.25, 0.014, 0.06], [0.31, 0.014, 0.12], [0.26, 0.014, 0.18], [0.37, 0.014, 0.2]], 0.013, { c: lighten(c, 0.24) }, 22, 6);
  },

  silver_net: {
    parts: [
      { build: g => { for (const s of [-1, 1]) { g.taper([[s * 0.56, 0.04, 0], [s * 0.53, 0.45, 0], [s * 0.55, 0.86, 0]], () => 0.036, { c: soft('#8E78D0', 0.2, 0.2) }, 6, 9); g.ball(1, { at: [s * 0.56, 0.02, 0], s: [0.1, 0.035, 0.09], c: soft('#7C6AC0') }, 14); g.extrude(crescent(0.075), 0.03, { at: [s * 0.55, 0.945, 0], rot: [0, 0, Math.PI / 2], c: { y: ['#FFD25E', '#FFF1B4'] }, glow: 0.4 }, 0.006, 12); } } },
      { mat: LIT, build: g => {
        const N = 10, M = 6, P = (i: number, j: number): V3 => { const u = i / N, k = 4 * u * (1 - u), top = 0.8 - 0.1 * k, low = 0.2 - 0.09 * k; return [-0.53 + u * 1.06, low + (top - low) * (j / M), 0.09 * k * Math.sin((j / M) * Math.PI)]; };
        for (let i = 0; i < N; i++) for (let j = 0; j <= M; j++) if ((i + j) % 2 === 0) { if (j < M) stick(g, P(i, j), P(i + 1, j + 1), 0.008, '#C9D3F6', 0, 4); if (j > 0) stick(g, P(i, j), P(i + 1, j - 1), 0.008, '#C9D3F6', 0, 4); }
        for (const j of [0, M]) for (let i = 0; i < N; i++) stick(g, P(i, j), P(i + 1, j), 0.014, '#B4BFEA', 0, 6);
        for (const [i, j] of [[1, 3], [2, 4], [3, 1], [4, 4], [5, 3], [5, 1], [6, 2], [7, 5], [8, 2], [9, 3], [3, 5]] as const) { const p = P(i, j); g.ball(0.023, { at: p, c: '#FFE27A' }, 6); }
        for (const [i, j] of [[4, 2], [7, 3], [2, 2]] as const) { const p = P(i, j); twinkle(g, [p[0], p[1], p[2] + 0.03], 0.05, '#FFFFFF'); }
      } },
      halo([0, 0.45, -0.08], 0.6, '#B4C4FF', 0.36),
    ],
    move: (p, t) => { p[1].scale.z = 1 + 0.9 * Math.sin(t * 1.1); p[2].scale.setScalar(1 + 0.05 * Math.sin(t * 1.7)); },
  },

  hammock: {
    parts: [
      { build: g => { for (const s of [-1, 1]) {
        const pts: [number, number][] = [[s * 0.5, 0.98], [s * 0.68, 0.86], [s * 0.745, 0.52], [s * 0.68, 0.18], [s * 0.5, 0.075]];
        g.extrude(band(pts, t => 0.125 * Math.sin(Math.PI * t), 30), 0.09, { c: { y: ['#D9B8F0', '#FFE79A'] } }, 0.012); g.ball(1, { at: [s * 0.66, 0.06, 0], s: [0.18, 0.06, 0.16], c: soft('#8E78D0') }, 18);
        for (const [x, y, r] of [[0.74, 0.66, 0.032], [0.79, 0.49, 0.022], [0.72, 0.36, 0.042]] as const) dab(g, s * x, y, 0.05, r, r, '#F0CFA8');
        stick(g, [s * 0.52, 0.965, 0], [s * 0.52, 0.86, 0.05], 0.006, '#D3DCFA'); star(g, 0.045, 0.018, { at: [s * 0.52, 0.83, 0.06], c: '#DCE6FF', glow: 0.6 });
      } } },
      { mat: PAPER, build: g => {
        const y = (x: number): number => 0.21 + 1.3 * x * x, half = (x: number): number => 0.26 - 0.6 * x * x;
        sheet(g, 28, 10, (u, v) => { const x = -0.48 + u * 0.96, w = v * 2 - 1; return [x, y(x) + 0.17 * w * w * (1 - 1.6 * x * x), w * half(x)]; }, u => { const k = Math.floor(u * 14); return k % 2 ? '#F1F4FF' : '#B9C6F6'; });
        for (const s of [-1, 1]) for (const z of [-0.09, -0.03, 0.03, 0.09]) stick(g, [s * 0.47, y(0.47) + 0.03, z], [s * 0.545, 0.94, 0], 0.007, '#E4EAFF', 0, 4);
        for (let i = 0; i < 13; i++) { const x = -0.39 + i * 0.065, e = y(x) + 0.17 * (1 - 1.6 * x * x), z = half(x); stick(g, [x, e, z], [x, e - 0.075, z + 0.018], 0.009, i % 2 ? '#8FA2EE' : '#FFFFFF', 0, 5); }
      } },
    ],
    move: (p, t) => { p[1].rotation.x = 0.07 * Math.sin(t * 1.2); p[1].position.z = -0.03 * Math.sin(t * 1.2); },
  },

  silver_thread: { // on its spool
    parts: [
      { build: g => { for (const [y, r] of [[0.018, 0.088], [0.212, 0.08]] as const) { g.cyl(r * 0.94, r, 0.034, { at: [0, y, 0], c: soft('#A07CE0', 0.1, 0.2) }, 20); } g.cyl(0.02, 0.02, 0.006, { at: [0, 0.231, 0], c: '#5E4A9A' }, 10); for (const s of [-1, 1]) star(g, 0.017, 0.008, { at: [s * 0.045, 0.02, 0.078], rot: [0, s * 0.5, 0], c: '#FFE07A' }); } },
      { mat: PAPER, build: g => {
        for (let i = 0; i < 9; i++) g.ring(0.056 + 0.012 * Math.sin(((i + 0.5) / 9) * Math.PI), 0.0125, { at: [0, 0.046 + i * 0.0182, 0], rot: [0.05 * (i % 2 ? 1 : -1), 0, 0.09], c: i % 2 ? '#8FA2EC' : '#EDF1FF' }, 22, 6);
        g.tube([[0.055, 0.06, 0.035], [0.12, 0.05, 0.05], [0.17, 0.02, 0.05], [0.24, 0.03, 0.04], [0.255, 0.1, 0.035], [0.205, 0.13, 0.03], [0.185, 0.085, 0.035]], 0.0095, { c: '#C3CFFB' }, 22, 5);
      } },
      { mat: LIT, build: g => { twinkle(g, [-0.045, 0.15, 0.09], 0.04); twinkle(g, [0.04, 0.085, 0.09], 0.028); twinkle(g, [0.225, 0.165, 0.04], 0.03); } },
      halo([0.03, 0.12, -0.09], 0.32, '#9FB4FF', 0.5),
    ],
    move: (p, t) => { p[3].scale.setScalar(1 + 0.12 * Math.sin(t * 1.9)); },
  },
};
