/** Fruit and garden produce: simple, juicy, glossy. */
import { Geo, type Paint, type V3 } from '../../kit/geo';
import { mix } from '../../kit/palette';
import { defineModels, type Model } from '../types';
import { C, LEAF, bead, grad, hi, lo, pose, settle, shine } from './common';

/** A small leaf from `at` toward `to` (flat side up-ish). */
function leaf(g: Geo, at: V3, to: V3, w = 0.024, c: [string, string] = LEAF): void {
  const mid: V3 = [(at[0] + to[0]) / 2, (at[1] + to[1]) / 2 + 0.012, (at[2] + to[2]) / 2];
  g.blade([at, mid, to], t => w * Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.04)) ** 0.7, 0.007, {
    c: { fn: (_p, _n, t) => mix(c[0], c[1], 0.25 + t * 0.6) },
  }, 8);
  g.tube([at, mid, to], 0.0035, { c: mix(c[0], '#FFFFFF', 0.25) }, 6, 4);
}

defineModels({
  apple: (p): Model => {
    const c = C(p, 0, '#EE5560');
    const g = new Geo();
    g.turned([[0, 0.012], [0.055, 0], [0.105, 0.035], [0.122, 0.095], [0.11, 0.16], [0.07, 0.19], [0.025, 0.178], [0, 0.168]], { c: grad(c, 0.25, 0.25) }, 14, 4);
    g.taper([[0, 0.165, 0], [0.006, 0.2, 0], [0.018, 0.228, 0]], t => 0.011 - t * 0.003, { c: { y: ['#8A5E45', '#A9745A'] } }, 6, 6);
    leaf(g, [0.014, 0.205, 0], [0.085, 0.235, 0.025], 0.026);
    shine(g, [-0.055, 0.14, 0.075], 0.016);
    bead(g, { at: [-0.075, 0.115, 0.07], s: 0.007, c: '#FFFFFF' }, 6, 4);
    return { soft: settle(g), thumb: { y: 0.11 } };
  },

  orange: (): Model => {
    const g = new Geo();
    const c = '#FFA23E';
    g.ball(0.112, { at: [0, 0.106, 0], s: [1, 0.94, 1], c: grad(c, 0.22, 0.3) }, 12);
    g.cyl(0.012, 0.016, 0.016, { at: [0, 0.21, 0], c: '#7FBF5A' }, 8);
    g.taper([[0, 0.212, 0], [0.004, 0.232, 0]], () => 0.008, { c: '#8A5E45' }, 3, 6);
    leaf(g, [0.004, 0.226, 0], [-0.07, 0.25, 0.03], 0.026);
    leaf(g, [0.004, 0.226, 0], [0.06, 0.245, -0.03], 0.022);
    shine(g, [-0.05, 0.16, 0.07], 0.015);
    return { soft: settle(g), thumb: { y: 0.11 } };
  },

  mango: (): Model => {
    const s = new Geo();
    // a plump kidney: two blended blobs, green at the stem fading to sunny yellow and blush red
    const paint: Paint = { fn: (q) => {
      const t = Math.max(0, Math.min(1, (q.x + 1) / 2));
      const c = t < 0.5 ? mix('#9CCB5A', '#FFC94D', t * 2) : mix('#FFC94D', '#FF8A5C', (t - 0.5) * 2);
      return mix(c, '#FFFFFF', Math.max(0, q.y) * 0.18);
    } };
    s.ball(1, { at: [0, 0.075, 0], rot: [0, 0, 0.12], s: [0.128, 0.088, 0.092], c: paint }, 12);
    s.taper([[-0.118, 0.098, 0], [-0.13, 0.112, 0]], () => 0.009, { c: '#8A5E45' }, 3, 6);
    leaf(s, [-0.128, 0.11, 0], [-0.07, 0.14, 0.06], 0.024);
    shine(s, [0.01, 0.15, 0.05], 0.015);
    bead(s, { at: [0.035, 0.14, 0.065], s: 0.007, c: '#FFFFFF' }, 6, 4);
    return { soft: pose(s, [0, 0.35, 0]), thumb: { y: 0.08 } };
  },

  coconut: (): Model => {
    const g = new Geo();
    const brown: [string, string] = ['#7E543E', '#A9745A'];
    // a whole coconut behind
    g.ball(0.085, { at: [0.04, 0.083, -0.05], c: { y: brown } }, 12);
    for (const [x, z] of [[0.025, -0.012], [0.055, -0.012], [0.04, -0.03]] as const) g.ball(0.011, { at: [x, 0.163, z - 0.03], s: [1, 0.5, 1], c: '#5E3E33' }, 6);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      g.ball(1, { at: [0.04 + Math.cos(a) * 0.06, 0.1, -0.05 + Math.sin(a) * 0.06], rot: [0, -a, 0.9], s: [0.03, 0.004, 0.006], c: '#C79A78' }, 6);
    }
    // an open half in front, tilted to show the white meat
    const h = new Geo();
    h.dome(0.085, { rot: [Math.PI, 0, 0], c: { y: ['#6E4636', '#9A6B4F'] } }, 16);
    h.ring(0.077, 0.012, { at: [0, 0.002, 0], c: '#FFFBF2' }, 16, 6);
    h.disc(0.072, { at: [0, 0.003, 0], c: { fn: (q) => mix('#FFFFFF', '#EFE6D8', Math.min(1, Math.hypot(q.x, q.z) / 0.07)) } }, 16);
    h.ball(0.06, { at: [0, 0.0, 0], s: [1, 0.12, 1], c: '#F3EEE6' }, 12);
    g.merge(h, { at: [-0.04, 0.07, 0.045], rot: [0.95, 0.2, 0.15] });
    shine(g, [0.01, 0.14, -0.02], 0.012);
    return { soft: settle(g), thumb: { y: 0.08 } };
  },

  cherry: (p): Model => {
    const g = new Geo();
    const c = C(p, 0, '#E8486E'); // one colour slot: blue makes the Cumbre's blueberries
    const top: V3 = [0.005, 0.215, -0.01];
    for (const [x, z, r] of [[-0.048, 0.015, 0.056], [0.052, -0.012, 0.054]] as const) {
      g.ball(r, { at: [x, r, z], s: [1.05, 0.95, 1], c: grad(c, 0.3, 0.22) }, 12);
      g.ball(r * 0.25, { at: [x, r * 1.88, z], s: [1, 0.4, 1], c: lo(c, 0.4) }, 8);
      g.tube([[x, r * 1.85, z], [x * 0.7, r * 2.6, z], [top[0], top[1], top[2]]], 0.0075, { c: { y: ['#6FB55A', '#9BD06E'] } }, 8, 5);
      shine(g, [x - r * 0.38, r * 1.45, z + r * 0.55], 0.013);
    }
    g.ball(0.01, { at: top, c: '#6FB55A' }, 6);
    leaf(g, top, [0.08, 0.235, 0.02], 0.026);
    return { soft: settle(g), thumb: { y: 0.1 } };
  },

  strawberry: (): Model => {
    const s = new Geo();
    const prof: [number, number][] = [[0, 0], [0.028, 0.012], [0.066, 0.05], [0.094, 0.105], [0.1, 0.145], [0.085, 0.175], [0.045, 0.192], [0, 0.196]];
    s.turned(prof, { c: { y: ['#E23E5A', '#FF7A86'] } }, 14, 4);
    // seeds on the visible side
    const rAt = (y: number): number => {
      for (let i = 1; i < prof.length; i++) if (y <= prof[i][1]) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; return r0 + (r1 - r0) * ((y - y0) / (y1 - y0)); }
      return 0;
    };
    let k = 0;
    for (let row = 0; row < 5; row++) {
      const y = 0.035 + row * 0.03;
      const n = 3 + Math.min(row, 3);
      for (let i = 0; i < n; i++) {
        const a = -1.6 + ((i + (row % 2) * 0.5) / n) * 3.2;
        const r = rAt(y) + 0.001;
        bead(s, { at: [Math.sin(a) * r, y, Math.cos(a) * r], rot: [0, a, 0], s: [0.007, 0.01, 0.004], c: '#FFE48A' }, 5, 4);
        k++;
      }
    }
    // leafy crown
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const d: V3 = [Math.cos(a), 0, Math.sin(a)];
      s.blade([[d[0] * 0.01, 0.196, d[2] * 0.01], [d[0] * 0.04, 0.2, d[2] * 0.04], [d[0] * 0.07, 0.182, d[2] * 0.07]], t => 0.004 + 0.016 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.1)), 0.007,
        { c: { fn: (_p, _n, t) => mix('#4FAE7B', '#8FD884', t) } }, 6);
    }
    s.taper([[0, 0.195, 0], [0.004, 0.225, 0], [0.012, 0.24, 0]], () => 0.0085, { c: '#6FB55A' }, 5, 6);
    shine(s, [-0.04, 0.15, 0.08], 0.013);
    void k;
    return { soft: pose(s, [0.3, 0, 0.18]), thumb: { y: 0.1 } };
  },

  banana: (): Model => {
    const g = new Geo();
    const path: V3[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8, x = -0.14 + t * 0.28;
      path.push([x, 0.036 + 0.12 * Math.pow((x / 0.14), 2) * (x > 0 ? 1.0 : 0.8), -0.04 * Math.sin(t * Math.PI)]);
    }
    const rAt = (t: number): number => 0.01 + 0.03 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, t * 1.04 - 0.02))), 0.55);
    g.taper(path, rAt, { c: { y: ['#F2BE3C', '#FFE680'] } }, 18, 8);
    // stem end and dark tip
    const a = path[path.length - 1];
    g.cyl(0.011, 0.013, 0.03, { at: [a[0] + 0.008, a[1] + 0.012, a[2]], rot: [0, 0, -0.5], c: { y: ['#9CB858', '#7D9A48'] } }, 8);
    g.ball(0.01, { at: [path[0][0] - 0.004, path[0][1] + 0.001, path[0][2]], c: '#7A5140' }, 8);
    // a soft ridge highlight along the top
    g.tube(path.slice(2, 7).map(q => [q[0], q[1] + 0.028, q[2] + 0.012] as V3), 0.006, { c: '#FFF2B0' }, 8, 4);
    return { soft: pose(g, [0.25, 0.25, 0]), thumb: { y: 0.07 } };
  },

  carrot: (): Model => {
    const s = new Geo();
    const H = 0.22;
    s.taper([[0, H, 0], [0, H * 0.55, 0], [0.004, 0.0, 0]], t => 0.044 * Math.pow(1 - t, 0.75) + 0.008, { c: { y: ['#F0782E', '#FFA458'] } }, 10, 12);
    s.ball(0.053, { at: [0, H, 0], s: [1, 0.42, 1], c: '#FFA458' }, 12);
    for (const [y, r] of [[0.17, 0.04], [0.12, 0.033], [0.075, 0.025], [0.04, 0.019]] as const) {
      s.ring(r + 0.002, 0.004, { at: [0, y, 0], rot: [0.15, 0, 0], c: '#F58A40' }, 12, 4, Math.PI * 1.1);
    }
    for (let i = 0; i < 3; i++) {
      const a = -0.6 + i * 0.6;
      const tip: V3 = [Math.sin(a) * 0.07, H + 0.13 - Math.abs(a) * 0.03, Math.cos(a) * 0.015];
      s.tube([[0, H, 0], [tip[0] * 0.4, H + 0.06, 0], tip], 0.007, { c: '#5DB97A' }, 6, 5);
      s.blade([[tip[0] * 0.5, H + 0.07, 0], tip, [tip[0] * 1.2, tip[1] + 0.03, tip[2]]], t => 0.012 + 0.018 * Math.sin(Math.PI * t), 0.008,
        { c: { fn: (_p, _n, t) => mix('#4FAE7B', '#9BE08A', t) } }, 6, [0, 0, 1]);
    }
    return { soft: pose(s, [0.35, 0, -1.2]), thumb: { y: 0.07 } };
  },

  pumpkin: (): Model => {
    const g = new Geo();
    const c = '#FF9A3C';
    const n = 8;
    g.ball(0.1, { at: [0, 0.1, 0], s: [1, 0.85, 1], c: grad(c, 0.3, 0.2) }, 10);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      g.ball(1, { at: [Math.cos(a) * 0.058, 0.092, Math.sin(a) * 0.058], rot: [0, -a, 0], s: [0.072, 0.088, 0.05], c: grad(i % 2 ? c : mix(c, '#FFB45A', 0.4), 0.3, 0.2) }, 11);
    }
    g.ball(0.04, { at: [0, 0.175, 0], s: [1, 0.35, 1], c: lo(c, 0.3) }, 10);
    g.taper([[0, 0.17, 0], [0.006, 0.205, 0], [0.024, 0.228, 0.004]], t => 0.016 - t * 0.004, { c: { y: ['#7A9A48', '#A7C266'] } }, 6, 7);
    g.tube([[0.01, 0.185, 0], [-0.03, 0.2, 0.02], [-0.05, 0.19, -0.01], [-0.035, 0.18, -0.03]], 0.0045, { c: '#8CC064' }, 10, 4);
    leaf(g, [0.008, 0.19, 0.0], [0.075, 0.205, 0.06], 0.032);
    shine(g, [-0.05, 0.15, 0.08], 0.014);
    return { soft: settle(g), thumb: { y: 0.1 } };
  },
});
