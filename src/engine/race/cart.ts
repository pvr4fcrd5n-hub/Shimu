/**
 * The carts: soap-box racers made of whatever was at hand. Front +z, wheels on y = 0; whoever drives sits at
 * `seat`. Four shapes of mesh each: the body, the two axles and (some) a part that glows.
 */
import * as THREE from 'three';
import type { RaceCart } from '../api';
import { Geo } from '../kit/geo';
import { MAT } from '../kit/material';
import { TAU, damp } from '../kit/math';
import { col, lighten, mix, shade, type ColorLike } from '../kit/palette';

export type CartId = RaceCart;
export const CARTS: readonly CartId[] = ['cajon', 'taza', 'sandia', 'tenis', 'nube', 'cohete'];

interface Shape { body: Geo; wheel: ColorLike; hub: ColorLike; r: number; track: number; front: number; back: number; seat: [number, number, number] }

const two = (a: ColorLike, b: ColorLike): [THREE.Color, THREE.Color] => [mix(a, a, 0), mix(b, b, 0)];

function flag(g: Geo, x: number, y: number, z: number, c: ColorLike): void {
  g.cyl(0.014, 0.014, 0.72, { at: [x, y + 0.36, z], c: '#FFFDF6' }, 5).ball(0.03, { at: [x, y + 0.73, z], c: '#FFE27A' }, 6);
  g.extrude([[0, 0], [0, 0.22], [0.36, 0.11]], 0.015, { at: [x, y + 0.48, z], rot: [0, 1.35, 0], c, sway: 0.9 }, 0, 1);
}
/** A round plate with a star, on the back. */
function plate(g: Geo, y: number, z: number, rim: ColorLike): void {
  g.cyl(0.15, 0.15, 0.035, { at: [0, y, z], rot: [Math.PI / 2, 0, 0], c: rim }, 18).cyl(0.122, 0.122, 0.04, { at: [0, y, z - 0.004], rot: [Math.PI / 2, 0, 0], c: '#FFFDF6' }, 18);
  g.star(0.085, 0.03, { at: [0, y, z - 0.022], c: '#F7B94C' });
}
function lamps(g: Geo, x: number, y: number, z: number, s = 1): void {
  for (const k of [-1, 1]) g.ball(0.075 * s, { at: [k * x, y, z], c: '#FFF3C4', glow: 1.2 }, 10).ring(0.075 * s, 0.018, { at: [k * x, y, z], c: '#F7B94C' }, 14, 5);
}

const SHAPES: Record<CartId, () => Shape> = {
  cajon: () => {
    const g = new Geo(), [a, b] = two('#D69B62', '#E9BB82');
    const planks = { fn: (p: THREE.Vector3): THREE.Color => (Math.abs(((p.y * 9) % 1 + 1) % 1 - 0.5) > 0.42 ? shade('#B87B4A', 0.1) : Math.sin(p.y * 28 + p.z * 1.7) > 0 ? a : b) };
    for (const s of [-1, 1]) g.box(0.07, 0.36, 1.16, { at: [s * 0.41, 0.42, -0.04], c: planks }, 0.03);
    g.box(0.86, 0.4, 0.07, { at: [0, 0.44, -0.6], c: planks }, 0.03).box(0.84, 0.08, 1.2, { at: [0, 0.26, -0.02], c: '#B87B4A' }, 0.03);
    // a painted nose with a bumper
    g.turned([[0.43, 0], [0.42, 0.14], [0.3, 0.3], [0.12, 0.38], [0, 0.4]], { at: [0, 0.42, 0.5], rot: [Math.PI / 2, 0, 0], s: [1, 1, 0.5], c: { y: ['#FF9CC0', '#FFC3DB'] } }, 18, 3);
    g.capsule(0.05, 0.86, { at: [0, 0.27, 0.72], rot: [0, 0, Math.PI / 2], c: '#FFFDF6' }, 8);
    lamps(g, 0.24, 0.5, 0.74); plate(g, 0.46, -0.64, '#FF9CC0'); flag(g, -0.34, 0.58, -0.56, '#FF9CC0');
    g.hoop(0.13, 0.022, { at: [0, 0.68, 0.36], rot: [-0.7, 0, 0], c: '#8A5E45' }, 14, 6);
    return { body: g, wheel: '#8A5E45', hub: '#FFE27A', r: 0.23, track: 0.55, front: 0.46, back: -0.44, seat: [0, 0.3, -0.16] };
  },
  taza: () => {
    const g = new Geo();
    g.turned([[0, 0.26], [0.62, 0.27], [0.68, 0.32], [0.64, 0.34]], { c: { y: ['#8FD3EE', '#FFFFFF'] } }, 26, 2);
    g.turned([[0.3, 0.32], [0.46, 0.42], [0.56, 0.66], [0.58, 0.86], [0.545, 0.86], [0.52, 0.66], [0.4, 0.44], [0, 0.4]], { c: { fn: (p, n) => (p.y > 0.8 ? col('#7FCBEA') : n.y > 0.5 || p.x * n.x + p.z * n.z < 0 ? col('#FFF3E2') : Math.abs(p.y - 0.6) < 0.05 ? col('#7FCBEA') : col('#FFFFFF')) } }, 28, 3);
    g.tube([[0.52, 0.78, -0.1], [0.74, 0.76, -0.16], [0.78, 0.6, -0.18], [0.66, 0.5, -0.14], [0.5, 0.52, -0.1]], 0.045, { c: '#FFFFFF' }, 14, 7);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.5; g.heart(0.13, 0.03, { at: [Math.sin(a) * 0.56, 0.68, Math.cos(a) * 0.56], rot: [-0.08, a, 0], c: '#FF9CC0' }); }
    plate(g, 0.62, -0.57, '#7FCBEA'); flag(g, -0.36, 0.8, -0.36, '#7FCBEA'); lamps(g, 0.24, 0.52, 0.52, 0.9);
    g.hoop(0.12, 0.02, { at: [0, 0.94, 0.34], rot: [-0.7, 0, 0], c: '#F7B94C' }, 14, 6);
    return { body: g, wheel: '#7FB4E0', hub: '#FFFFFF', r: 0.22, track: 0.58, front: 0.42, back: -0.42, seat: [0, 0.42, -0.08] };
  },
  sandia: () => {
    const g = new Geo(), [a, b] = two('#3FA86A', '#9BDD7C');
    g.turned([[0, 0], [0.34, 0.05], [0.56, 0.22], [0.64, 0.46], [0.57, 0.47], [0.5, 0.26], [0.3, 0.14], [0, 0.12]], { at: [0, 0.24, 0], s: [0.86, 1, 1.18], c: { fn: (p, n) => (n.y > 0.7 && p.y > 0.42 ? col('#F4FFE0') : p.x * n.x + p.z * n.z < 0 ? col('#FF6F7D') : Math.sin(Math.atan2(p.z, p.x) * 11 + Math.sin(p.y * 16) * 0.6) > 0 ? a : b) } }, 40, 4);
    for (let i = 0; i < 9; i++) { const q = (i / 9) * TAU; g.ball(0.026, { at: [Math.cos(q) * 0.42, 0.56 - (i % 2) * 0.05, Math.sin(q) * 0.58], s: [0.6, 1, 0.6], c: '#4A3B5C' }, 6); }
    plate(g, 0.52, -0.72, '#3FA86A'); flag(g, -0.32, 0.66, -0.56, '#FF6F7D'); lamps(g, 0.22, 0.46, 0.7);
    g.taper([[0, 0.66, 0.72], [0.05, 0.82, 0.78], [-0.03, 0.92, 0.84]], t => 0.035 - t * 0.018, { c: '#6FB45A' }, 6, 6);
    g.hoop(0.12, 0.02, { at: [0, 0.8, 0.4], rot: [-0.7, 0, 0], c: '#FFFDF6' }, 14, 6);
    return { body: g, wheel: '#4FAE7B', hub: '#FF9E8A', r: 0.23, track: 0.55, front: 0.44, back: -0.44, seat: [0, 0.38, -0.12] };
  },
  tenis: () => {
    const g = new Geo(), sole: [number, number][] = [];
    for (let i = 0; i <= 40; i++) { const q = (i / 40) * TAU, z = Math.cos(q) * 0.78, x = Math.sin(q) * (0.4 + 0.04 * Math.cos(q)); sole.push([x, z]); }
    g.extrude(sole, 0.14, { at: [0, 0.32, 0], rot: [Math.PI / 2, 0, 0], c: '#FFFDF6' }, 0.03, 1);
    g.extrude(sole.map(([x, z]) => [x * 0.96, z * 0.97] as [number, number]), 0.04, { at: [0, 0.3, 0], rot: [Math.PI / 2, 0, 0], c: '#FF9CC0' }, 0, 1);
    // the toe, the sides and the high back, open on top
    g.dome(0.4, { at: [0, 0.32, 0.36], s: [0.95, 0.82, 1.02], c: { fn: p => (p.z > 0.17 ? col('#FFFDF6') : col('#A98BEA')) } }, 22);
    for (const s of [-1, 1]) g.box(0.09, 0.4, 0.82, { at: [s * 0.35, 0.5, -0.2], rot: [0, 0, -s * 0.08], c: { y: ['#9B84DC', '#B9A3F2'] } }, 0.04);
    g.box(0.68, 0.56, 0.1, { at: [0, 0.58, -0.64], rot: [0.1, 0, 0], c: { y: ['#9B84DC', '#B9A3F2'] } }, 0.05);
    for (let i = 0; i < 3; i++) g.capsule(0.026, 0.42, { at: [0, 0.7 - i * 0.03, 0.16 + i * 0.12], rot: [0, (i % 2 ? 1 : -1) * 0.2, Math.PI / 2], c: '#FFFFFF' }, 6);
    for (const s of [-1, 1]) g.star(0.12, 0.02, { at: [s * 0.41, 0.52, -0.22], rot: [0, s * Math.PI / 2, 0], c: '#FFE27A' });
    plate(g, 0.6, -0.71, '#FFE27A'); flag(g, -0.28, 0.82, -0.6, '#FFE27A');
    return { body: g, wheel: '#FF9CC0', hub: '#FFFDF6', r: 0.22, track: 0.5, front: 0.44, back: -0.44, seat: [0, 0.36, -0.24] };
  },
  nube: () => {
    const g = new Geo(), puff = { y: ['#DCD2F8', '#FFFFFF'] as [ColorLike, ColorLike] };
    for (const [x, y, z, s] of [[0, 0.42, 0, 0.44], [-0.36, 0.42, 0.22, 0.3], [0.36, 0.42, 0.22, 0.3], [-0.38, 0.44, -0.26, 0.32], [0.38, 0.44, -0.26, 0.32], [0, 0.42, 0.52, 0.34], [0, 0.48, -0.52, 0.36], [-0.24, 0.6, -0.5, 0.22], [0.24, 0.6, -0.5, 0.22]] as const) g.ball(s, { at: [x, y, z], s: [1, 0.78, 1], c: puff }, 14);
    g.ball(0.05, { at: [-0.13, 0.5, 0.83], c: '#4A3B5C' }, 8).ball(0.05, { at: [0.13, 0.5, 0.83], c: '#4A3B5C' }, 8);
    for (const s of [-1, 1]) g.ball(0.055, { at: [s * 0.24, 0.42, 0.78], s: [1, 0.6, 0.5], c: '#FF9CC0' }, 8);
    plate(g, 0.52, -0.87, '#C9B4F4');
    const cs = ['#FF9CC0', '#FFD98A', '#B6ECC4', '#A8DDF5'];
    cs.forEach((c, i) => g.tube([[-0.36 + i * 0.045, 0.62, -0.62], [-0.3 + i * 0.045, 1.02 - i * 0.05, -0.68], [0, 1.2 - i * 0.055, -0.7], [0.3 - i * 0.045, 1.02 - i * 0.05, -0.68], [0.36 - i * 0.045, 0.62, -0.62]], 0.028, { c }, 16, 6));
    return { body: g, wheel: '#F7C95C', hub: '#FFFFFF', r: 0.21, track: 0.54, front: 0.42, back: -0.42, seat: [0, 0.5, -0.08] };
  },
  cohete: () => {
    const g = new Geo();
    // a lying rocket with an open top
    g.turned([[0.2, -0.74], [0.36, -0.6], [0.44, -0.2], [0.42, 0.2], [0.3, 0.56], [0.1, 0.84], [0, 0.9]], { at: [0, 0.5, 0], rot: [Math.PI / 2, 0, 0], c: { fn: p => (p.y > 0.42 ? col('#F0606A') : Math.abs(p.y + 0.34) < 0.05 ? col('#F0606A') : col('#F7F3FF')) } }, 24, 3);
    g.ball(0.34, { at: [0, 0.8, -0.14], s: [1, 0.35, 1.15], c: '#6C5BB5' }, 18).ring(0.35, 0.035, { at: [0, 0.83, -0.14], rot: [Math.PI / 2, 0, 0], s: [1, 1.15, 1], c: '#FFE27A' }, 24, 6);
    for (const s of [-1, 1]) g.extrude([[0, 0], [0.34, -0.16], [0.36, -0.42], [0, -0.42]], 0.05, { at: [s * 0.36, 0.52, -0.3], rot: [Math.PI / 2, 0, 0], s: [s, 1, 1], c: '#F0606A' }, 0.015, 1);
    g.extrude([[0, 0], [0.3, 0.3], [0.44, 0.3], [0.44, 0]], 0.05, { at: [-0.02, 0.82, -0.4], rot: [0, Math.PI / 2, 0], c: '#F0606A' }, 0.015, 1);
    g.cyl(0.2, 0.26, 0.16, { at: [0, 0.5, -0.8], rot: [Math.PI / 2, 0, 0], c: '#8B80C8' }, 16).cyl(0.17, 0.17, 0.03, { at: [0, 0.5, -0.885], rot: [Math.PI / 2, 0, 0], c: '#FFC24D', glow: 1.4 }, 16);
    for (const s of [-1, 1]) g.cyl(0.1, 0.1, 0.04, { at: [s * 0.4, 0.54, 0.16], rot: [0, 0, Math.PI / 2], c: '#8FD8F5', glow: 0.4 }, 12);
    return { body: g, wheel: '#6C5BB5', hub: '#FFE27A', r: 0.22, track: 0.54, front: 0.44, back: -0.42, seat: [0, 0.46, -0.16] };
  },
};

function axle(s: Shape): Geo {
  const g = new Geo(), [a, b] = [col(s.wheel), lighten(s.wheel, 0.3)];
  g.cyl(0.035, 0.035, s.track * 2, { rot: [0, 0, Math.PI / 2], c: '#B3A9C4' }, 6);
  for (const k of [-1, 1]) {
    g.cyl(s.r, s.r, 0.13, { at: [k * s.track, 0, 0], rot: [0, 0, Math.PI / 2], c: { fn: (p, n) => (Math.abs(n.y) > 0.8 ? (Math.hypot(p.x, p.z) > s.r * 0.72 ? a : Math.sin(Math.atan2(p.z, p.x) * 5) > -0.2 ? b : a) : a) } }, 18);
    g.ball(0.07, { at: [k * (s.track + 0.07), 0, 0], s: [0.6, 1, 1], c: s.hub }, 8);
  }
  return g;
}

export class Cart {
  readonly root = new THREE.Group();
  /** What leans, hops and squashes; the driver sits in it. */
  readonly body = new THREE.Group();
  readonly seat = new THREE.Group();
  private front = new THREE.Group(); private back = new THREE.Group();
  private geos: THREE.BufferGeometry[] = []; private s: Shape; private roll = 0; private steer = 0;

  constructor(readonly id: CartId, shadows = true) {
    const s = this.s = SHAPES[id](), body = s.body.build(), ax = axle(s).build();
    this.geos.push(body, ax);
    const mesh = (g: THREE.BufferGeometry, p: THREE.Object3D): void => { const m = new THREE.Mesh(g, MAT.soft); m.castShadow = shadows; p.add(m); };
    mesh(body, this.body); mesh(ax, this.front); mesh(ax, this.back);
    this.front.position.set(0, s.r, s.front); this.back.position.set(0, s.r, s.back);
    this.front.rotation.order = 'YXZ';
    this.seat.position.set(...s.seat);
    this.body.add(this.seat);
    this.root.add(this.body, this.front, this.back);
  }

  /** `v` = units a second; `turn` = where the front wheels point; `air` = off the ground. */
  update(dt: number, t: number, v: number, turn: number, air: boolean): void {
    this.roll += (v * dt) / this.s.r;
    this.steer = damp(this.steer, turn, 12, dt);
    this.front.rotation.set(this.roll, this.steer, 0); this.back.rotation.x = this.roll;
    // it rattles a little on its springs
    const shake = air ? 0 : Math.min(1, v / 8);
    this.body.position.y = Math.sin(t * 31) * 0.009 * shake + Math.sin(t * 17 + 1) * 0.007 * shake;
  }

  dispose(): void { for (const g of this.geos) g.dispose(); this.root.parent?.remove(this.root); }
}
