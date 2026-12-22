/** What the player looks for in "El secreto del Faro": a shell that rings and a flower full of dew. Never in the bag. */
import { Geo, type V3 } from '../../kit/geo';
import { defineModels, type Model } from '../types';
import { grad, hi, lo, pose, settle, shine, spiralShell } from './common';

/** A drop of water that catches the light. */
function drop(g: Geo, at: V3, r: number): void {
  g.ball(1, { at, s: [r, r * 1.12, r], c: { y: ['#7CC4F0', '#EAFBFF'] }, glow: 0.35 }, 10);
  g.ball(r * 0.3, { at: [at[0] - r * 0.35, at[1] + r * 0.5, at[2] + r * 0.72], c: '#FFFFFF', glow: 0.8 }, 6);
}

defineModels({
  // a snail shell that sounds like a telephone: three little waves of sound come out of it
  story_shell: (): Model => {
    const base = '#8FD8E8', s = new Geo(), w = new Geo();
    const mouth = spiralShell(s, { r0: 0.014, r1: 0.1, turns: 2.6, fat: 0.62, rise: 0.06, c: grad(base, 0.18, 0.4), stripe: '#FF9CC0', start: -2.2 });
    s.ball(0.05, { at: [mouth[0], mouth[1], mouth[2] + 0.014], s: [1.05, 0.8, 0.6], c: { y: ['#FF9CC0', hi('#FFD3E2', 0.6)] } }, 12);
    shine(s, [-0.035, 0.06, 0.075], 0.014);
    const g = pose(s, [-0.35, 0.2, 0.15]);
    for (let i = 0; i < 3; i++) w.ring(0.045 + i * 0.032, 0.0075 - i * 0.0012, { at: [0, 0, 0], rot: [Math.PI / 2, 0, -0.85], c: hi('#FFE27A', i * 0.2), glow: 0.7 }, 12, 5, 1.7);
    g.merge(w, { at: [0.075, 0.13, 0.05], rot: [0, 0, 0.35] });
    return { soft: g, thumb: { y: 0.12 } };
  },

  // a round white-blue flower bowed under its drops
  story_dewflower: (): Model => {
    const g = new Geo(), top: V3 = [0.02, 0.3, 0.05];
    g.ball(0.06, { at: [0, 0.008, 0], s: [1.35, 0.42, 1.25], c: { y: ['#5FBE80', '#A5E28C'] } }, 12);
    g.taper([[0, 0.005, 0], [-0.02, 0.17, 0], [0, 0.285, 0.015], top], t => 0.013 - t * 0.004, { c: { y: ['#4FAE7B', '#86D68C'] }, sway: [0, 0.4] }, 12, 7, false);
    for (const [y, a] of [[0.06, 0.8], [0.1, -1.7]] as const) {
      const d: V3 = [Math.sin(a), 0, Math.cos(a)];
      g.blade([[0, y, 0], [d[0] * 0.07, y + 0.05, d[2] * 0.07], [d[0] * 0.14, y + 0.05, d[2] * 0.14]], u => 0.03 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.05)), 0.7), 0.008, { c: { y: ['#4FAE7B', '#A5E28C'] }, sway: [0.1, 0.4] }, 8);
      drop(g, [d[0] * 0.11, y + 0.062, d[2] * 0.11], 0.016);
    }
    const f = new Geo(), petal = '#C9D6FF';
    for (let layer = 0; layer < 2; layer++) for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + layer * 0.52, r = 0.058 - layer * 0.02;
      f.ball(1, { at: [Math.cos(a) * r, 0.012 + layer * 0.016, Math.sin(a) * r], rot: [0, -a, 0.32 + layer * 0.3], s: [0.05 - layer * 0.008, 0.013, 0.036 - layer * 0.006], c: { y: [lo(petal, 0.14), hi(petal, 0.45 + layer * 0.2)] } }, 12);
    }
    f.ball(0.024, { at: [0, 0.032, 0], c: { y: ['#F7B94C', '#FFF0A8'] }, glow: 0.3 }, 10);
    drop(f, [0.062, 0.034, 0.02], 0.0175); drop(f, [-0.034, 0.036, 0.056], 0.014); drop(f, [-0.052, 0.036, -0.036], 0.0155);
    g.merge(f, { at: top, rot: [0.75, 0, -0.1], s: 1.25 });
    drop(g, [0.03, 0.232, 0.135], 0.02);
    return { soft: settle(g), thumb: { y: 0.2 } };
  },
});
