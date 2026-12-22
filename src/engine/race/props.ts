/** What stands on the little planets and is nowhere else in the game. Base at y = 0, front +z, few triangles. */
import { Geo } from '../kit/geo';
import { TAU } from '../kit/math';
import { hsl, lighten, mix, shade, type ColorLike } from '../kit/palette';
import { buildModel, type Model, type Params } from '../models/types';

type Rnd = () => number;
const pick = <T>(a: readonly T[], r: Rnd): T => a[Math.floor(r() * a.length) % a.length]!;

/** A round-topped door and window for the little houses. */
function door(g: Geo, x: number, y: number, z: number, w: number, h: number, c: ColorLike, knob: ColorLike = '#FFE27A'): void {
  const o: [number, number][] = [[-w / 2, 0], [w / 2, 0], [w / 2, h - w / 2]];
  for (let i = 1; i <= 7; i++) { const a = (i / 8) * Math.PI; o.push([Math.cos(a) * (w / 2), h - w / 2 + Math.sin(a) * (w / 2)]); }
  o.push([-w / 2, h - w / 2]);
  g.extrude(o, 0.06, { at: [x, y, z], c: { y: [shade(c, 0.12), c] } }, 0.01, 1);
  g.ball(0.028, { at: [x + w * 0.28, y + h * 0.42, z + 0.05], c: knob }, 6);
}
const pane = (g: Geo, x: number, y: number, z: number, r: number, rim: ColorLike): void => {
  g.cyl(r, r, 0.05, { at: [x, y, z], rot: [Math.PI / 2, 0, 0], c: rim }, 12);
  g.cyl(r * 0.74, r * 0.74, 0.06, { at: [x, y, z + 0.005], rot: [Math.PI / 2, 0, 0], c: '#FFE9A8', glow: 0.9 }, 12);
};

function cottage(r: Rnd): Model {
  const hard = new Geo(), wall = pick(['#FFF1D6', '#FFE3D3', '#E9F3FF'], r), roof = pick(['#F08F7A', '#7DB6F2', '#C9A0E8', '#7FC8A0'], r);
  hard.turned([[0.74, 0], [0.78, 0.1], [0.72, 0.7], [0.66, 0.86]], { c: { y: [shade(wall, 0.12), wall] } }, 18, 3);
  hard.turned([[1.02, 0.74], [1.0, 0.86], [0.6, 1.32], [0.2, 1.74], [0, 1.82]], { c: { y: [shade(roof, 0.14), lighten(roof, 0.16)] } }, 18, 3);
  hard.ball(0.09, { at: [0, 1.86, 0], c: '#FFE27A' }, 8);
  hard.box(0.2, 0.46, 0.2, { at: [0.42, 1.36, -0.18], c: { y: ['#C98F78', '#E2A88F'] } }, 0.03);
  door(hard, 0, 0.02, 0.7, 0.4, 0.62, pick(['#E86A9E', '#5FA8E0', '#F7B94C'], r));
  pane(hard, -0.42, 0.5, 0.6, 0.12, '#FFFDF2'); pane(hard, 0.42, 0.5, 0.6, 0.12, '#FFFDF2');
  return { hard };
}

function windmill(r: Rnd): Model {
  const hard = new Geo(), cap = pick(['#F08F7A', '#7DB6F2', '#E86A9E'], r);
  hard.turned([[0.72, 0], [0.7, 0.2], [0.5, 1.5], [0.44, 1.9]], { c: { y: ['#EAD9C6', '#FFF8EA'] } }, 16, 3);
  hard.turned([[0.56, 1.84], [0.54, 1.96], [0.3, 2.36], [0, 2.5]], { c: { y: [shade(cap, 0.12), lighten(cap, 0.12)] } }, 16, 3);
  door(hard, 0, 0.02, 0.62, 0.36, 0.6, '#9A6B4F'); pane(hard, 0, 1.12, 0.545, 0.12, '#FFFDF2');
  return { hard };
}

/** The sails of a windmill, turned by the scene (at y 1.98, z 0.62 of the mill). */
export function sails(): Geo {
  const g = new Geo();
  g.ball(0.1, { c: '#9A6B4F' }, 8);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU, c = Math.cos(a), s = Math.sin(a);
    g.box(0.07, 1.42, 0.05, { at: [s * 0.72, c * 0.72, 0], rot: [0, 0, -a], c: '#B98A66' }, 0);
    g.box(0.34, 1.0, 0.03, { at: [s * 0.88 + c * 0.17, c * 0.88 - s * 0.17, 0.01], rot: [0, 0, -a], c: { y: ['#FFFFFF', '#FFE3EC'] } }, 0.01);
  }
  return g;
}

function hay(): Model {
  const g = new Geo();
  g.cyl(0.42, 0.42, 0.66, { at: [0, 0.42, 0], rot: [0, 0, Math.PI / 2], c: { fn: (p, n) => (Math.abs(n.y) > 0.8 ? mix('#EFC46A', '#F8DE9A', 0.5 + 0.5 * Math.sin(Math.hypot(p.x, p.z) * 40)) : mix('#E8BB5E', '#F7D98C', 0.5 + 0.5 * Math.sin(p.y * 60))) } }, 14);
  return { soft: g };
}

function gingerHouse(r: Rnd): Model {
  const hard = new Geo(), w = 1.3, d = 1.0, h = 0.86, icing = '#FFFDF7';
  hard.box(w, h, d, { at: [0, h / 2, 0], c: { y: ['#B9743F', '#D3904F'] } }, 0.06);
  // a steep roof in two slabs, icing on the edges and buttons on it
  for (const s of [-1, 1]) {
    hard.box(1.02, 0.12, d + 0.34, { at: [s * 0.36, h + 0.34, 0], rot: [0, 0, -s * 0.78], c: { y: ['#8E5230', '#A9683C'] } }, 0.03);
    hard.box(1.04, 0.07, 0.1, { at: [s * 0.36, h + 0.38, d / 2 + 0.16], rot: [0, 0, -s * 0.78], c: icing }, 0.03);
    for (let i = 0; i < 3; i++) hard.ball(0.085, { at: [s * (0.16 + i * 0.2), h + 0.61 - i * 0.2, (i % 2 ? 0.22 : -0.12)], s: [1, 0.7, 1], c: pick(['#F0606A', '#7FD494', '#7DB6F2', '#FFE27A'], r) }, 8);
  }
  hard.capsule(0.07, d + 0.3, { at: [0, h + 0.72, 0], rot: [Math.PI / 2, 0, 0], c: icing }, 8);
  door(hard, 0, 0.0, d / 2 - 0.01, 0.38, 0.6, '#F59CC4', icing);
  for (const x of [-0.44, 0.44]) pane(hard, x, 0.5, d / 2 + 0.01, 0.11, icing);
  for (const x of [-0.6, 0.6]) hard.cyl(0.05, 0.05, h, { at: [x, h / 2, d / 2 + 0.02], c: { fn: p => (Math.sin((p.y + Math.atan2(p.z, p.x) * 0.06) * 30) > 0 ? mix('#F0606A', '#F0606A', 0) : mix('#FFFFFF', '#FFFFFF', 0)) } }, 8);
  return { hard };
}

function lollipop(r: Rnd): Model {
  const g = new Geo(), [a, b] = pick([['#F0606A', '#FFFFFF'], ['#9B84DC', '#FFE9F4'], ['#5BC1D6', '#FFFFFF'], ['#F7A94C', '#FFF1C9'], ['#6CC98A', '#F4FFE0']] as const, r), h = 1.25 + r() * 0.5;
  g.cyl(0.055, 0.055, h, { at: [0, h / 2, 0], c: '#FFFDF7' }, 7);
  const ca = mix(a, a, 0), cb = mix(b, b, 0);
  // a swirl: the colour turns with the angle and the distance
  g.ball(0.5, { at: [0, h + 0.36, 0], s: [1, 1, 0.3], c: { fn: p => (Math.sin(Math.atan2(p.y, p.x) * 3 + Math.hypot(p.x, p.y) * 13) > 0 ? ca : cb) } }, 24);
  g.ring(0.5, 0.045, { at: [0, h + 0.36, 0], c: a }, 20, 6);
  return { soft: g };
}

function cottonTree(r: Rnd): Model {
  const g = new Geo(), [lo, hi] = pick([['#F48FB6', '#FFD9E8'], ['#8FC3F0', '#DDF1FF'], ['#C3A2EC', '#F0E2FF']] as const, r), h = 1.1 + r() * 0.3;
  g.cyl(0.09, 0.13, h, { at: [0, h / 2, 0], c: { fn: p => (Math.sin(p.y * 22) > 0 ? mix('#FFFFFF', '#FFFFFF', 0) : mix('#F7B6C9', '#F7B6C9', 0)) } }, 8);
  for (const [x, y, z, s] of [[0, 0.5, 0, 0.72], [-0.48, 0.32, 0.1, 0.46], [0.5, 0.36, -0.06, 0.48], [0.08, 0.98, 0.04, 0.5], [0, 0.3, 0.46, 0.4]] as const)
    g.ball(s, { at: [x, h + y, z], c: { y: [lo, hi] }, sway: 0.25 }, 11);
  return { soft: g };
}

function cane(r: Rnd): Model {
  const g = new Geo(), c = pick(['#F0606A', '#6CC98A', '#5BA8E8'], r), a = mix(c, c, 0), b = mix('#FFFFFF', '#FFFFFF', 0);
  const path: [number, number, number][] = [[0, 0, 0], [0, 0.7, 0], [0, 1.15, 0], [0.08, 1.42, 0], [0.28, 1.52, 0], [0.47, 1.4, 0], [0.52, 1.2, 0]];
  g.tube(path, 0.09, { c: { fn: p => (Math.sin((p.y * 1.4 + p.x * 2.2) * 13) > 0 ? a : b) } }, 26, 8);
  return { soft: g };
}

function gumdrops(r: Rnd): Model {
  const g = new Geo(), cs = ['#F0606A', '#FFC24D', '#7FD494', '#7DB6F2', '#C99BF0'];
  const n = 1 + Math.floor(r() * 3);
  for (let i = 0; i < n; i++) {
    const c = pick(cs, r), s = 0.2 + r() * 0.12, a = (i / n) * TAU + r();
    g.turned([[s, 0], [s * 1.02, s * 0.3], [s * 0.78, s * 1.2], [s * 0.3, s * 1.62], [0, s * 1.68]], { at: [Math.cos(a) * 0.24 * (n > 1 ? 1 : 0), 0, Math.sin(a) * 0.24 * (n > 1 ? 1 : 0)], c: { y: [shade(c, 0.1), lighten(c, 0.35)] } }, 10, 2);
  }
  return { soft: g };
}

function cupcake(r: Rnd): Model {
  const g = new Geo(), cup = pick(['#7DB6F2', '#F59CC4', '#7FD494'], r), cream = pick(['#FFF6E4', '#FFD0E0', '#D9C8FB'], r), ca = mix(cup, cup, 0), cb = lighten(cup, 0.3);
  g.cyl(0.42, 0.3, 0.42, { at: [0, 0.21, 0], c: { fn: p => (Math.sin(Math.atan2(p.z, p.x) * 12) > 0 ? ca : cb) } }, 24);
  g.turned([[0.5, 0.4], [0.5, 0.52], [0.4, 0.66], [0.38, 0.7], [0.26, 0.88], [0.22, 0.92], [0.08, 1.08], [0, 1.1]], { c: { y: [shade(cream, 0.06), cream] } }, 16, 2);
  g.ball(0.11, { at: [0, 1.16, 0], c: '#F0606A' }, 8);
  return { soft: g };
}

function igloo(): Model {
  const g = new Geo();
  g.dome(1, { s: [1, 0.86, 1], c: { fn: p => { const row = Math.floor(p.y * 5.2), a = Math.atan2(p.z, p.x) * 3.2 + row * 0.5; return Math.abs(((p.y * 5.2) % 1) - 0.5) > 0.41 || Math.abs((((a % 1) + 1) % 1) - 0.5) > 0.44 ? mix('#BBD3F2', '#BBD3F2', 0) : mix('#EAF3FF', '#FFFFFF', p.y); } } }, 30);
  g.cyl(0.44, 0.44, 0.6, { at: [0, 0.3, 0.95], rot: [Math.PI / 2, 0, 0], c: { y: ['#D8E8FB', '#FFFFFF'] } }, 16);
  g.cyl(0.3, 0.3, 0.02, { at: [0, 0.28, 1.255], rot: [Math.PI / 2, 0, 0], c: '#FFDD9A', glow: 1 }, 14);
  return { hard: g };
}

function snowman(r: Rnd): Model {
  const g = new Geo(), scarf = pick(['#F0606A', '#7DB6F2', '#7FD494', '#F7A94C'], r), snow = { y: ['#D6E4F7', '#FFFFFF'] as [ColorLike, ColorLike] };
  g.ball(0.42, { at: [0, 0.36, 0], s: [1, 0.9, 1], c: snow }, 14).ball(0.3, { at: [0, 0.94, 0], c: snow }, 14);
  g.ring(0.24, 0.075, { at: [0, 0.71, 0], rot: [Math.PI / 2, 0, 0], c: scarf }, 14, 6);
  g.box(0.12, 0.3, 0.05, { at: [0.16, 0.56, 0.3], rot: [-0.25, 0, -0.15], c: scarf }, 0.02);
  g.cone(0.05, 0.24, { at: [0, 0.94, 0.38], rot: [Math.PI / 2, 0, 0], c: '#F7A04C' }, 8);
  for (const s of [-1, 1]) { g.ball(0.04, { at: [s * 0.11, 1.02, 0.27], c: '#4A3B5C' }, 6); g.taper([[s * 0.36, 0.56, 0], [s * 0.62, 0.78, 0.04], [s * 0.74, 0.76, 0.06]], () => 0.022, { c: '#8A5E45' }, 5, 5); }
  for (let i = 0; i < 2; i++) g.ball(0.035, { at: [0, 0.5 - i * 0.17, 0.4 - i * 0.0], c: '#4A3B5C' }, 6);
  g.ball(0.1, { at: [-0.22, 1.12, 0], c: scarf }, 8).ball(0.1, { at: [0.22, 1.12, 0], c: scarf }, 8); // ear muffs
  g.hoop(0.25, 0.022, { at: [0, 1.0, 0], c: scarf }, 12, 5, Math.PI);
  return { soft: g };
}

function ice(r: Rnd): Model {
  const g = new Geo();
  const n = 2 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) { const a = r() * TAU, h = 0.6 + r() * 0.9, w = 0.16 + r() * 0.1; g.cone(w, h, { at: [Math.cos(a) * 0.2, h / 2 - 0.05, Math.sin(a) * 0.2], rot: [Math.sin(a) * 0.22, r() * 3, -Math.cos(a) * 0.22], c: { y: ['#8EC4F0', '#EAF8FF'] }, flat: true, glow: 0.3 }, 5); }
  return { soft: g };
}

function snowHeap(r: Rnd): Model {
  const g = new Geo();
  g.ball(0.5, { at: [0, 0.02, 0], s: [1.2, 0.55, 1], c: { y: ['#CFDEF5', '#FFFFFF'] } }, 12);
  if (r() < 0.6) g.ball(0.32, { at: [0.44, 0, 0.16], s: [1.1, 0.6, 1], c: { y: ['#CFDEF5', '#FFFFFF'] } }, 10);
  return { soft: g };
}

function crystal(r: Rnd): Model {
  const g = new Geo(), c = pick(['#8FE6E0', '#FF9CC0', '#C9B4F4', '#FFE27A', '#9CC6FF'], r), n = 3 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r(), h = (i ? 0.45 : 0.95) + r() * 0.35, w = 0.13 + r() * 0.06, k = i ? 0.24 : 0;
    g.cyl(w * 0.72, w, h, { at: [Math.cos(a) * k, h / 2 - 0.04, Math.sin(a) * k], rot: [Math.sin(a) * 0.3 * (i ? 1 : 0), r() * 3, -Math.cos(a) * 0.3 * (i ? 1 : 0)], c: { y: [shade(c, 0.2), lighten(c, 0.35)] }, flat: true, glow: 0.75 }, 6);
    g.cone(w * 0.72, w * 1.3, { at: [Math.cos(a) * k + (i ? Math.cos(a) * h * 0.16 : 0), h + w * 0.55 - 0.04, Math.sin(a) * k + (i ? Math.sin(a) * h * 0.16 : 0)], c: lighten(c, 0.5), flat: true, glow: 0.9 }, 6);
  }
  return { soft: g };
}

function crater(): Model {
  const g = new Geo();
  g.turned([[0.98, 0.0], [0.8, 0.13], [0.62, 0.15], [0.46, 0.04], [0, 0.02]], { c: { fn: (_p, n, t) => mix('#5A52A6', '#B3A8EE', Math.min(1, t * 1.1 + (n.y < 0.6 ? 0.2 : 0))) } }, 18, 3);
  return { hard: g };
}

function starLamp(r: Rnd): Model {
  const g = new Geo(), c = pick(['#FFE27A', '#FFC3DB', '#BFF0EC'], r);
  g.cyl(0.05, 0.07, 1.35, { at: [0, 0.675, 0], c: { y: ['#4B4596', '#7D74C9'] } }, 7);
  g.cyl(0.13, 0.17, 0.1, { at: [0, 0.05, 0], c: '#4B4596' }, 10);
  g.star(0.32, 0.14, { at: [0, 1.62, 0], c, glow: 1.5 });
  return { soft: g };
}

function moonTree(r: Rnd): Model {
  const g = new Geo(), h = 0.9 + r() * 0.4, [lo, hi] = pick([['#7F6FD6', '#CBBBFF'], ['#4FA6C8', '#A8F0EC'], ['#C46FB8', '#FFC3E6']] as const, r);
  g.taper([[0, 0, 0], [0.06, h * 0.5, 0], [0, h, 0]], t => 0.13 - t * 0.05, { c: { y: ['#4B4080', '#7A6BB8'] } }, 5, 7);
  g.ball(0.62, { at: [0, h + 0.4, 0], s: [1, 0.92, 1], c: { y: [lo, hi] }, glow: 0.35, sway: 0.2 }, 14);
  g.ball(0.4, { at: [0.4, h + 0.1, 0.15], c: { y: [lo, hi] }, glow: 0.35, sway: 0.2 }, 10);
  for (let i = 0; i < 5; i++) { const a = r() * TAU, y = r() * 0.8 - 0.1; g.ball(0.06, { at: [Math.cos(a) * 0.58, h + 0.35 + y * 0.6, Math.sin(a) * 0.58], c: '#FFF3C4', glow: 1.6 }, 6); }
  return { soft: g };
}

function dome(r: Rnd): Model {
  const g = new Geo(), c = pick(['#C9B4F4', '#8FE6E0', '#FF9CC0'], r);
  g.cyl(0.95, 1.02, 0.34, { at: [0, 0.17, 0], c: { y: ['#B9B2E6', '#F4F0FF'] } }, 20);
  g.dome(0.88, { at: [0, 0.32, 0], c: { y: [c, '#FFFFFF'] }, glow: 0.35 }, 20);
  g.ring(0.92, 0.05, { at: [0, 0.35, 0], rot: [Math.PI / 2, 0, 0], c: '#FFE27A', glow: 0.8 }, 22, 6);
  door(g, 0, 0.02, 0.96, 0.44, 0.7, '#6C5BB5');
  g.cyl(0.025, 0.025, 0.5, { at: [0, 1.4, 0], c: '#F4F0FF' }, 6).ball(0.09, { at: [0, 1.68, 0], c: '#FFE27A', glow: 1.5 }, 8);
  return { hard: g };
}

const OWN: Record<string, (r: Rnd) => Model> = {
  cottage, windmill, hay, ginger_house: gingerHouse, lollipop, cotton_tree: cottonTree, cane, gumdrops, cupcake, igloo, snowman, ice, snow_heap: snowHeap,
  crystal, crater, star_lamp: starLamp, moon_tree: moonTree, dome,
};

/** A plant of a planet: one of these, or any prop of the islands. */
export const racePlant = (id: string, p: Params | undefined, r: Rnd): Model => (OWN[id] ? OWN[id]!(r) : buildModel(id, p, r));

/** The things that roll about on the road, 0.9 across. */
export function roadBall(id: string): Geo {
  const g = new Geo(), R = 0.45;
  if (id === 'hay') return hay().soft!;
  if (id === 'beach_ball') {
    const cs = ['#F0606A', '#FFFFFF', '#FFD24D', '#FFFFFF', '#5BA8E8', '#FFFFFF'].map(c => mix(c, c, 0));
    return g.ball(R, { at: [0, R, 0], c: { fn: p => (Math.abs(p.y) > R * 0.93 ? cs[1]! : cs[Math.floor(((Math.atan2(p.z, p.x) / TAU + 1) % 1) * 6)]!) } }, 24);
  }
  if (id === 'gumball') return g.ball(R, { at: [0, R, 0], c: { y: ['#5BC1D6', '#C8F3F2'] } }, 18).ball(0.09, { at: [-0.14, R + 0.3, 0.24], s: [1.3, 0.8, 0.6], c: '#FFFFFF', glow: 0.4 }, 8);
  if (id === 'snowball') return g.ball(R, { at: [0, R, 0], c: { y: ['#C9DAF3', '#FFFFFF'] } }, 14).ball(0.14, { at: [0.3, R + 0.16, 0.2], c: '#FFFFFF' }, 8).ball(0.12, { at: [-0.32, R - 0.05, 0.18], c: '#F2F7FF' }, 8);
  g.ball(R, { at: [0, R, 0], c: { y: ['#8F85D8', '#E6DEFF'] }, glow: 0.5 }, 18);
  for (const [x, y, z, s] of [[0.2, 0.2, 0.32, 0.11], [-0.22, 0.05, 0.36, 0.08], [0.02, -0.18, 0.4, 0.09], [-0.1, 0.36, 0.2, 0.07]] as const) g.ball(s, { at: [x, R + y, z], s: [1, 1, 0.35], c: hsl('#8F85D8', 0, 0, -0.06) }, 8);
  return g;
}
