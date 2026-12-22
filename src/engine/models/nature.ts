/**
 * Nature props: trees, bushes, flowers, rocks. Soft, chunky, gradient-shaded.
 */
import { Geo, type V3 } from '../kit/geo';
import { mix, hsl, PAL, type ColorLike } from '../kit/palette';
import { defineModels, num, str, type Model } from './types';

const TRUNK: [ColorLike, ColorLike] = ['#A9745A', '#C99874'];

function trunk(g: Geo, h: number, r: number, lean = 0, c: [ColorLike, ColorLike] = TRUNK): void {
  const path: V3[] = [[0, 0, 0], [lean * 0.35, h * 0.5, 0], [lean, h, 0]];
  g.taper(path, t => r * (1.5 - 0.75 * t) * (t < 0.12 ? 1.35 - t * 2.9 : 1), { c: { y: c }, sway: [0, 0.25] }, 6, 9, false);
}

/** A leafy crown: overlapping puffs, dark below → light above, with highlight puffs on the sun side. */
function crown(g: Geo, at: V3, r: number, rnd: () => number, lo: ColorLike, hi: ColorLike, puffs = 5, sway = 1, glow = 0): void {
  const light = mix(hi, '#FFFFD8', 0.35);
  g.ball(r, { at, s: [1.08, 0.9, 1.05], c: { y: [lo, hi], pow: 0.8 }, sway: [0.35 * sway, sway], glow }, 18);
  for (let i = 0; i < puffs; i++) {
    const a = (i / puffs) * Math.PI * 2 + rnd() * 0.6;
    const e = 0.15 + rnd() * 0.55;
    const d = r * (0.62 + rnd() * 0.16);
    const pr = r * (0.42 + rnd() * 0.2);
    const p: V3 = [at[0] + Math.cos(a) * Math.cos(e) * d, at[1] + Math.sin(e) * d * 0.85 - r * 0.1, at[2] + Math.sin(a) * Math.cos(e) * d];
    g.ball(pr, { at: p, c: { y: [mix(lo, hi, 0.35), i % 2 ? light : hi], pow: 0.8 }, sway: [0.5 * sway, sway], glow }, 14);
  }
  // top highlight
  g.ball(r * 0.5, { at: [at[0] - r * 0.22, at[1] + r * 0.56, at[2] + r * 0.2], s: [1.1, 0.7, 1.1], c: light, sway, glow }, 12);
}

const FRUIT: Record<string, { c: ColorLike; r: number; /** Its little leaves (blossom trees). */ tip?: ColorLike }> = {
  apple: { c: '#F2686A', r: 0.16 }, orange: { c: '#FFA94D', r: 0.16 }, mango: { c: '#FFC04D', r: 0.17 },
  cherry: { c: '#E8486E', r: 0.11 }, pear: { c: '#CFE57A', r: 0.16 }, coconut: { c: '#9A6B4F', r: 0.18 },
  plum: { c: '#9A62C4', r: 0.15 },
  pitaya: { c: '#F2559A', r: 0.16, tip: '#8FD67E' }, tuna: { c: '#E8486E', r: 0.14, tip: '#FF9A7A' },
};

defineModels({
  tree_round: (p, rnd): Model => {
    const g = new Geo();
    const h = num(p, 'h', 1.25 + rnd() * 0.35);
    const hueShift = (rnd() - 0.5) * 0.04;
    trunk(g, h, 0.17, (rnd() - 0.5) * 0.2);
    crown(g, [0, h + 0.8, 0], 1.12 + rnd() * 0.16, rnd, hsl('#58B981', hueShift, 0, 0), hsl('#A6E08A', hueShift, 0, 0), 6);
    return { soft: g, radius: 0.42 };
  },

  tree_puff: (p, rnd): Model => {
    // blossom tree: pink cloud tiers
    const g = new Geo();
    const h = 1.5 + rnd() * 0.3;
    const lo = str(p, 'lo', '#F48FB6'), hi = str(p, 'hi', '#FFC8DE'), glow = num(p, 'glow', 0); // some keep a little light at night
    trunk(g, h, 0.15, (rnd() - 0.5) * 0.3, ['#9C6B5A', '#C0907A']);
    crown(g, [0, h + 0.55, 0], 0.98, rnd, lo, hi, 5, 1, glow);
    crown(g, [0.1, h + 1.45, 0.05], 0.66, rnd, mix(lo, hi, 0.3), mix(hi, '#FFFFFF', 0.3), 4, 1, glow);
    // a tree that gives fruit shows it (Laguna Cristal: pitaya, tuna); the others are as they always were
    const f = FRUIT[str(p, 'fruit', 'none')];
    if (f) for (let i = 0; i < 8; i++) {
      const top = i > 4, a = (i / (top ? 3 : 5)) * Math.PI * 2 + (top ? 1.3 : 0.5), e = 0.05 + rnd() * 0.35, d = top ? 0.72 : 1.04, y = h + (top ? 1.4 : 0.42);
      const at: V3 = [Math.cos(a) * Math.cos(e) * d + (top ? 0.1 : 0), y + Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d];
      g.ball(f.r, { at, s: [1, 1.25, 1], c: { y: [mix(f.c, '#7A2C4A', 0.16), mix(f.c, '#FFFFFF', 0.12)] }, sway: 0.8 }, 9);
      g.cone(f.r * 0.62, f.r * 0.7, { at: [at[0], at[1] + f.r * 1.35, at[2]], c: f.tip ?? '#8FD67E', sway: 0.8 }, 7);
      g.ball(f.r * 0.3, { at: [at[0] - f.r * 0.35, at[1] + f.r * 0.5, at[2] + f.r * 0.72], c: '#FFFFFF', sway: 0.8 }, 5);
    }
    return { soft: g, radius: 0.4 };
  },

  tree_pine: (_p, rnd): Model => {
    const g = new Geo();
    const s = 0.9 + rnd() * 0.25;
    g.cyl(0.13 * s, 0.2 * s, 0.7 * s, { at: [0, 0.35 * s, 0], c: { y: TRUNK } }, 9);
    const lo = '#3FA08A', hi = '#8FDDB0';
    const tiers = 3;
    for (let i = 0; i < tiers; i++) {
      const r = (1.02 - i * 0.26) * s, hgt = (1.05 - i * 0.12) * s, y = (0.55 + i * 0.66) * s;
      g.turned([[0, 0], [r * 0.7, 0.02], [r, 0.2 * hgt], [r * 0.62, 0.52 * hgt], [r * 0.2, 0.9 * hgt], [0, hgt]], {
        at: [0, y, 0], c: { y: [mix(lo, hi, i * 0.12), mix(hi, '#F2FFC8', i * 0.18)], pow: 0.9 }, sway: [0.2, 0.55 + i * 0.2],
      }, 14, 3);
    }
    return { soft: g, radius: 0.38 };
  },

  tree_fruit: (p, rnd): Model => {
    const g = new Geo();
    const kind = str(p, 'fruit', 'apple');
    const f = FRUIT[kind] ?? FRUIT.apple;
    const h = 1.1 + rnd() * 0.2;
    trunk(g, h, 0.18, (rnd() - 0.5) * 0.15);
    const R = 1.08;
    const cy = h + 0.72;
    crown(g, [0, cy, 0], R, rnd, '#5DBB7B', '#B2E58C', 6);
    if (p.fruit !== 'none') {
      const n = num(p, 'count', 7);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.4 + rnd() * 0.3;
        const e = -0.25 + rnd() * 0.8;
        const d = R * 1.02;
        const at: V3 = [Math.cos(a) * Math.cos(e) * d * 1.08, cy + Math.sin(e) * d * 0.9, Math.sin(a) * Math.cos(e) * d * 1.05];
        g.ball(f.r, { at, c: { y: [mix(f.c, '#7A2C4A', 0.18), mix(f.c, '#FFFFFF', 0.18)] }, sway: 0.8 }, 8);
        g.ball(f.r * 0.32, { at: [at[0] - f.r * 0.35, at[1] + f.r * 0.45, at[2] + f.r * 0.5], c: '#FFFFFF', sway: 0.8 }, 5);
      }
    }
    return { soft: g, radius: 0.45 };
  },

  palm: (_p, rnd): Model => {
    const g = new Geo();
    const h = 2.5 + rnd() * 0.5;
    const lean = 0.5 + rnd() * 0.35;
    const path: V3[] = [[0, 0, 0], [lean * 0.25, h * 0.35, 0], [lean * 0.7, h * 0.72, 0], [lean, h, 0]];
    g.taper(path, t => 0.2 - 0.08 * t + (t < 0.1 ? 0.07 - t * 0.7 : 0), { c: { y: ['#C79668', '#E8C690'] }, sway: [0, 0.5] }, 10, 9, false);
    for (let i = 1; i < 7; i++) {
      const t = i / 7.5;
      g.ring(0.2 - 0.08 * t + 0.012, 0.022, { at: [lean * (0.3 * t + 0.7 * t * t), h * t, 0], c: '#B58258', sway: 0.5 * t }, 10, 5);
    }
    const top: V3 = [lean, h, 0];
    const fronds = 8;
    for (let i = 0; i < fronds; i++) {
      const a = (i / fronds) * Math.PI * 2 + rnd() * 0.25;
      const len = 1.5 + rnd() * 0.3;
      const droop = 0.9 + rnd() * 0.3;
      const ca = Math.cos(a), sa = Math.sin(a);
      const pt = (t: number): V3 => [top[0] + ca * len * t, top[1] + 0.1 + 0.42 * Math.sin(t * 2.0) - droop * t * t, top[2] + sa * len * t];
      g.blade([pt(0), pt(0.3), pt(0.65), pt(1)], t => 0.05 + 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.08 + 0.06)) ** 0.8, 0.03,
        { c: { fn: (_p, _n, t) => mix(i % 2 ? '#58B981' : '#6CC98A', '#C8F08A', 0.2 + t * 0.5) }, sway: [0.5, 1.6] }, 9);
    }
    g.ball(0.16, { at: [top[0] - 0.12, top[1] - 0.1, top[2] + 0.1], c: '#9A6B4F', sway: 0.5 }, 8);
    g.ball(0.15, { at: [top[0] + 0.13, top[1] - 0.12, top[2] + 0.02], c: '#8A5E45', sway: 0.5 }, 8);
    g.ball(0.2, { at: top, c: '#6DC084', sway: 0.5 }, 8);
    return { soft: g, radius: 0.3 };
  },

  bush: (p, rnd): Model => {
    const g = new Geo();
    const lo = str(p, 'lo', '#57B77E'), hi = str(p, 'hi', '#A9E38D');
    const n = 3 + Math.floor(rnd() * 2);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd();
      const d = i === 0 ? 0 : 0.3 + rnd() * 0.12;
      const r = i === 0 ? 0.46 : 0.3 + rnd() * 0.1;
      g.ball(r, { at: [Math.cos(a) * d, r * 0.82, Math.sin(a) * d], s: [1.1, 0.9, 1.1], c: { y: [lo, i % 2 ? mix(hi, '#FFFFD8', 0.3) : hi], pow: 0.8 }, sway: [0.05, 0.4] }, 12);
    }
    return { soft: g, radius: 0.45 };
  },

  bush_berry: (p, rnd): Model => {
    const g = new Geo();
    const c = str(p, 'c', '#F2688C');
    const n = 4;
    const centres: V3[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd();
      const d = i === 0 ? 0 : 0.32;
      const r = i === 0 ? 0.48 : 0.33;
      const at: V3 = [Math.cos(a) * d, r * 0.82, Math.sin(a) * d];
      centres.push([at[0], at[1], r] as V3);
      g.ball(r, { at, s: [1.1, 0.9, 1.1], c: { y: ['#4FAE7B', '#9BDB8C'], pow: 0.8 }, sway: [0.05, 0.4] }, 12);
    }
    for (let i = 0; i < 12; i++) {
      const a = rnd() * Math.PI * 2, e = 0.1 + rnd() * 1.1;
      const R = 0.5;
      g.ball(0.055, { at: [Math.cos(a) * Math.cos(e) * R * 1.05, 0.4 + Math.sin(e) * R * 0.8, Math.sin(a) * Math.cos(e) * R * 1.05], c: i % 3 ? c : mix(c, '#FFFFFF', 0.4), sway: 0.4 }, 5);
    }
    return { soft: g, radius: 0.45 };
  },

  flower_patch: (p, rnd): Model => {
    const g = new Geo();
    const colors = [str(p, 'c', ''), PAL.rose, PAL.lemon, PAL.cloud, PAL.lilac, PAL.coral].filter(Boolean);
    const single = typeof p.c === 'string';
    const n = num(p, 'n', 5), blooms: Model['blooms'] = [];
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * 0.42;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      const h = 0.22 + rnd() * 0.16;
      const c = single ? colors[0] : colors[Math.floor(rnd() * colors.length)];
      const r = 0.13 + rnd() * 0.04;
      flower(g, [x, 0, z], h, c, r, rnd);
      blooms.push({ at: [x, h, z], r, kind: i });
    }
    // a couple of leaves at the base
    for (let i = 0; i < 4; i++) {
      const a = rnd() * 6.28, d = rnd() * 0.35;
      g.ball(1, { at: [Math.cos(a) * d, 0.05, Math.sin(a) * d], rot: [0, a, 0.5], s: [0.12, 0.02, 0.055], c: '#7FD494', sway: 0.2 }, 5);
    }
    return { soft: g, blooms };
  },

  tulips: (p, rnd): Model => {
    const g = new Geo(), blooms: Model['blooms'] = [];
    const cols = [str(p, 'c', PAL.coral), PAL.rose, PAL.lemon, PAL.violet];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.28 + rnd(), d = i === 0 ? 0 : 0.2 + rnd() * 0.12;
      const x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.3 + rnd() * 0.12;
      const c = typeof p.c === 'string' ? cols[0] : cols[i % cols.length];
      g.cyl(0.015, 0.02, h, { at: [x, h / 2, z], c: '#62BF7F', sway: [0, 0.6] }, 4, true);
      g.turned([[0, 0], [0.06, 0.02], [0.075, 0.08], [0.05, 0.15], [0.035, 0.17]], { at: [x, h - 0.02, z], c: { y: [mix(c, '#7A2C4A', 0.15), mix(c, '#FFFFFF', 0.25)] }, sway: 0.7 }, 7, 2);
      g.ball(1, { at: [x + 0.05, h * 0.4, z], rot: [0, a, 1.0], s: [0.1, 0.015, 0.035], c: '#7FD494', sway: 0.3 }, 5);
      blooms.push({ at: [x, h + 0.075, z], r: 0.082, kind: i, cup: 0.62 }); // (its light opens over the cup)
    }
    return { soft: g, blooms };
  },

  mushrooms: (p, rnd): Model => {
    const g = new Geo();
    const cap = str(p, 'c', '#F27A7A');
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 6.28 + rnd(), d = i === 0 ? 0 : 0.2;
      const s = (i === 0 ? 1 : 0.6 + rnd() * 0.2) * 1.7;
      const x = Math.cos(a) * d * 1.6, z = Math.sin(a) * d * 1.6;
      g.turned([[0.05, 0], [0.06, 0.02], [0.045, 0.1], [0.04, 0.16]], { at: [x, 0, z], s, c: { y: ['#F1E4D0', '#FFFAF0'] } }, 7, 1);
      g.turned([[0.0, 0.0], [0.12, 0.0], [0.15, 0.03], [0.1, 0.1], [0, 0.13]], { at: [x, 0.14 * s, z], s, c: { y: [mix(cap, '#7A2C4A', 0.2), mix(cap, '#FFFFFF', 0.15)] } }, 10, 2);
      g.ball(0.022 * s, { at: [x + 0.06 * s, 0.14 * s + 0.085 * s, z + 0.05 * s], c: '#FFFFFF' }, 5);
      g.ball(0.018 * s, { at: [x - 0.05 * s, 0.14 * s + 0.095 * s, z + 0.03 * s], c: '#FFFFFF' }, 5);
    }
    return { soft: g };
  },

  rock: (_p, rnd): Model => {
    const g = new Geo();
    const s = 0.8 + rnd() * 0.5;
    g.ball(0.3 * s, { at: [0, 0.17 * s, 0], s: [1.25, 0.75, 1], rot: [0, rnd() * 3, 0], c: { y: ['#B9AFCB', '#E9E3F0'] } }, 9);
    g.ball(0.17 * s, { at: [0.26 * s, 0.1 * s, 0.1 * s], s: [1.1, 0.75, 1], c: { y: ['#B3A9C4', '#DDD6E8'] } }, 8);
    return { soft: g, radius: 0.3 * s };
  },

  rock_big: (_p, rnd): Model => {
    const g = new Geo();
    g.ball(0.75, { at: [0, 0.45, 0], s: [1.2, 0.8, 1], rot: [0, rnd() * 3, 0.1], c: { y: ['#B3A9C4', '#EBE5F2'] } }, 12);
    g.ball(0.45, { at: [0.6, 0.27, 0.3], s: [1.1, 0.8, 1], c: { y: ['#B3A9C4', '#E2DBEC'] } }, 10);
    g.ball(0.3, { at: [-0.65, 0.18, 0.35], s: [1.1, 0.8, 1], c: { y: ['#B9AFCB', '#E2DBEC'] } }, 8);
    // moss cap
    g.ball(0.5, { at: [-0.05, 0.72, 0], s: [1.2, 0.3, 1], c: '#9BDB8C' }, 10);
    return { soft: g, radius: 0.85 };
  },

  grass_tuft: (_p, rnd): Model => {
    const g = new Geo();
    const n = 5 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const a = rnd() * 6.28, d = rnd() * 0.12, h = 0.2 + rnd() * 0.2, lean = 0.25 + rnd() * 0.3;
      g.cone(0.035, h, { at: [Math.cos(a) * d, h / 2, Math.sin(a) * d], rot: [Math.sin(a) * lean, 0, -Math.cos(a) * lean], c: { y: ['#5FBE80', '#B4E88E'] }, sway: [0, 1] }, 5);
    }
    return { soft: g };
  },

  reeds: (_p, rnd): Model => {
    const g = new Geo();
    for (let i = 0; i < 5; i++) {
      const a = rnd() * 6.28, d = rnd() * 0.22, h = 0.7 + rnd() * 0.5;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      g.cyl(0.012, 0.02, h, { at: [x, h / 2, z], c: { y: ['#5FBE80', '#A9E38D'] }, sway: [0, 1] }, 4, true);
      if (i < 3) g.ball(1, { at: [x, h + 0.04, z], s: [0.036, 0.1, 0.036], c: '#9A6B4F', sway: 1 }, 6);
      else g.ball(1, { at: [x + 0.06, h * 0.5, z], rot: [0, a, 1.1], s: [0.2, 0.012, 0.03], c: '#7FD494', sway: 0.6 }, 5);
    }
    return { soft: g };
  },

  lily_pads: (_p, rnd): Model => {
    const g = new Geo();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 6.28 + rnd(), d = i === 0 ? 0 : 0.42;
      const r = 0.22 + rnd() * 0.08;
      g.cyl(r, r, 0.02, { at: [Math.cos(a) * d, 0.012, Math.sin(a) * d], c: i % 2 ? '#7FD494' : '#9BDB8C' }, 12);
    }
    flower(g, [0.03, 0.0, 0.02], 0.06, '#FFD0E2', 0.085, rnd, false);
    return { soft: g, blooms: [{ at: [0.03, 0.06, 0.02], r: 0.085, kind: 0 }] };
  },

  log: (): Model => {
    const g = new Geo();
    g.cyl(0.22, 0.22, 1.3, { at: [0, 0.22, 0], rot: [0, 0, Math.PI / 2], c: '#B58258' }, 12);
    g.cyl(0.19, 0.19, 1.32, { at: [0, 0.22, 0], rot: [0, 0, Math.PI / 2], c: '#F1D2A2' }, 12);
    g.ball(0.07, { at: [0.2, 0.42, 0.06], c: '#9BDB8C' }, 6);
    return { soft: g, radius: 0.5 };
  },

  stump: (): Model => {
    const g = new Geo();
    g.turned([[0.3, 0], [0.27, 0.05], [0.22, 0.2], [0.22, 0.32]], { c: { y: ['#A9745A', '#C99874'] } }, 12, 3);
    g.cyl(0.215, 0.215, 0.02, { at: [0, 0.325, 0], c: '#F1D2A2' }, 12);
    g.ring(0.11, 0.008, { at: [0, 0.337, 0], c: '#D9B080' }, 12, 4);
    return { soft: g, radius: 0.3 };
  },
});

/** One daisy-like flower on a stem. */
export function flower(g: Geo, at: V3, h: number, c: ColorLike, r: number, rnd: () => number, stem = true): void {
  if (stem) g.cyl(0.012, 0.016, h, { at: [at[0], at[1] + h / 2, at[2]], c: '#62BF7F', sway: [0, 0.7] }, 4, true);
  const top: V3 = [at[0], at[1] + h, at[2]];
  const petals = 6;
  const tilt = (rnd() - 0.5) * 0.5;
  for (let k = 0; k < petals; k++) {
    const a = (k / petals) * Math.PI * 2;
    g.ball(1, { at: [top[0] + Math.cos(a) * r * 0.75, top[1] + 0.005, top[2] + Math.sin(a) * r * 0.75], rot: [tilt * 0.3, -a, 0], s: [r * 0.62, r * 0.26, r * 0.42], c, sway: 0.7 }, 5);
  }
  g.ball(r * 0.42, { at: [top[0], top[1] + r * 0.12, top[2]], s: [1, 0.7, 1], c: c === PAL.lemon ? '#F7A54C' : '#FFD75E', sway: 0.7 }, 6);
}
