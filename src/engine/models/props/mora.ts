/**
 * El Claro de Mora: the little skunk witch's hut (its roof is her hat), the big cauldron that stirs
 * itself, her work table, the drying rack and the sign. Front +z. Shapes shared with the bottles and
 * the brewing scene live in ../potionKit.ts.
 */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import type { ColorLike } from '../../kit/palette';
import { MAT, softMaterial } from '../../kit/material';
import { IRON, POT, bottle, cauldronPot, foam, spoon, FLAMES, cauldronHearth, flame, flicker } from '../potionKit';
import { defineModels, type Dyn, type Model, type Params } from '../types';
import {
  CREAM, GOLD, ROPE, STONE, TAU, WOOD, WOOD_D, WOOD_L, bead, blossom, colorP, grad, grad2, lantern, lbox, lighten, mix, pbox, shade,
} from './common';

const PLUM = '#8F7BDC', PLUM_D = '#6B59B8', LEAFY = '#74C98A', BERRY = '#D9568A', BREW = '#7FE3B0';

/** A blackberry with its cap, radius r. */
function berry(g: Geo, at: V3, r: number, c: ColorLike = BERRY): void {
  bead(g, { at, s: r * 0.8, c: shade(c, 0.3) }, 8, 6);
  for (let i = 0; i < 12; i++) {
    const y = 1 - (i + 0.5) / 6, a = i * 2.4, k = Math.sqrt(Math.max(0, 1 - y * y));
    bead(g, { at: [at[0] + Math.cos(a) * k * r * 0.72, at[1] + y * r * 0.8, at[2] + Math.sin(a) * k * r * 0.72], s: r * 0.4, c: i % 3 ? c : lighten(c, 0.22) }, 6, 4);
  }
  for (let i = 0; i < 4; i++) bead(g, { at: [at[0] + Math.cos(i * 1.57) * r * 0.42, at[1] + r * 0.92, at[2] + Math.sin(i * 1.57) * r * 0.42], s: [r * 0.36, r * 0.12, r * 0.36], c: '#8FD48A' }, 6, 4);
}

/** A flat pointed leaf lying along +y from its base, facing +z. */
function leafAt(g: Geo, at: V3, q: THREE.Quaternion, len: number, w: number, c: ColorLike): void {
  g.ball(1, { at, q, s: [w, len / 2, w * 0.22], c: { y: [shade(c, 0.12), lighten(c, 0.18)] }, sway: 0.05 }, 8);
}
const facing = (yaw: number, pitch = 0, roll = 0): THREE.Quaternion => new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch, yaw, roll, 'YXZ'));

/** Puffs that rise from the stove pipe in the colours of her potions. */
function colourPuffs(at: V3, n: number): Dyn {
  const mat = softMaterial({ wrap: 0.7, rim: 1.2, transparent: true, opacity: 0.62, depthWrite: false });
  const grp = new THREE.Group();
  const tints = ['#D9C8FF', '#BFF3D6', '#FFD3E6', '#FFF0B8'];
  const puffs = Array.from({ length: n }, (_, i) => {
    const geo = new Geo();
    geo.ball(1, { c: { y: [tints[i % tints.length]!, '#FFFFFF'], pow: 1.6 } }, 10);
    const m = new THREE.Mesh(geo.build(), mat);
    m.castShadow = false; m.renderOrder = 2;
    grp.add(m);
    return { m, ph: i / n };
  });
  return {
    obj: grp,
    update: (_dt, t) => {
      for (const p of puffs) {
        const u = (t * 0.13 + p.ph) % 1;
        p.m.position.set(at[0] + Math.sin(u * 5 + p.ph * 7) * 0.13 * (0.3 + u), at[1] + u * 1.5, at[2] + Math.cos(u * 4 + p.ph * 5) * 0.07);
        const k = Math.max(0.001, 0.25 * (0.4 + u * 0.8) * Math.sin(u * Math.PI));
        p.m.scale.set(k * 1.1, k, k * 1.1);
      }
    },
  };
}

/**
 * Mora's hut, about 3.4 wide and 4.6 tall: plump cream walls between dark posts, a round door with a
 * moon window, windows full of glowing jars, and a roof that is her hat — leaf eaves, blackberries on
 * the vine, a patch and a tip that flops to the side with a berry hanging from it.
 */
function witchHut(p: Params): Model {
  const roof = colorP(p, 'roof', PLUM), leaf = colorP(p, 'leaf', LEAFY);
  const g = new Geo(), s = new Geo();
  // stones and walls
  g.cyl(1.58, 1.66, 0.2, { at: [0, 0.1, 0], c: grad(STONE, 0.22) }, 22);
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; bead(g, { at: [Math.sin(a) * 1.6, 0.12, Math.cos(a) * 1.6], rot: [0, a, 0], s: [0.24, 0.13, 0.13], c: { y: [shade(STONE, 0.22), i % 3 ? STONE : lighten(STONE, 0.4)] } }, 8, 5); }
  const wallR = (y: number): number => 1.36 + 0.13 * Math.sin(Math.min(1, Math.max(0, (y - 0.18) / 1.7)) * Math.PI);
  g.turned([[1.36, 0.18], [1.46, 0.6], [1.49, 1.02], [1.44, 1.5], [1.34, 1.92], [0, 1.94]], { c: { y: [mix(CREAM, '#D9C8F0', 0.5), CREAM] } }, 30, 3);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + TAU / 14 + 0.0;
    g.taper([[Math.sin(a) * wallR(0.2), 0.16, Math.cos(a) * wallR(0.2)], [Math.sin(a) * wallR(1), 1.0, Math.cos(a) * wallR(1)], [Math.sin(a) * wallR(1.7), 1.72, Math.cos(a) * wallR(1.7)]], () => 0.075, { c: { y: [WOOD_D, mix(WOOD_D, WOOD, 0.6)] } }, 8, 7);
  }
  // the brim: a big lobed leaf
  const N = 8, RY = 1.86;
  const brim = (r: number, a: number): V3 => {
    const e = Math.min(1, Math.max(0, (r - 1.2) / 0.78)), lobe = Math.pow(Math.abs(Math.cos((a * N) / 2)), 0.65), rr = r * (1 + e * (0.12 * lobe - 0.07));
    return [Math.sin(a) * rr, RY + 0.06 - e * 0.25 + e * 0.1 * lobe, Math.cos(a) * rr];
  };
  const skin = (dy: number, c: string, dark: number, up: boolean): void => {
    const S = 96, R = 7, pos: number[] = [], idx: number[] = [];
    for (let j = 0; j <= R; j++) for (let i = 0; i <= S; i++) { const v = brim(1.1 + (j / R) * 0.88, (i / S) * TAU); pos.push(v[0], v[1] + dy * (1 - (j / R) ** 4), v[2]); }
    for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, b = a + S + 1; if (up) idx.push(a, b, a + 1, a + 1, b, b + 1); else idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setIndex(idx); bg.computeVertexNormals();
    g.add(bg, { c: { y: [shade(c, dark), lighten(c, up ? 0.2 : 0)] } });
  };
  skin(0.07, leaf, 0.1, true);
  skin(-0.05, leaf, 0.34, false);
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, at = (r: number): V3 => { const v = brim(r, a); return [v[0], v[1] + 0.07 * (1 - ((r - 1.1) / 0.88) ** 4) + 0.012, v[2]]; };
    g.tube([at(1.25), at(1.5), at(1.75), at(1.95)], 0.02, { c: lighten(leaf, 0.42) }, 10, 5);
  }
  // the hat itself
  const cone = new Geo();
  const path: V3[] = [[0, 1.84, 0], [0, 2.4, 0], [0.04, 3.0, -0.02], [0.2, 3.62, -0.05], [0.56, 4.08, -0.06], [0.98, 4.18, -0.04], [1.28, 3.96, -0.02]];
  const rad = (t: number): number => 1.3 * Math.pow(1 - t, 0.98) + 0.075;
  cone.taper(path, rad, { c: { y: [shade(roof, 0.12), lighten(roof, 0.2)] } }, 40, 30, false);
  g.merge(cone);
  g.ball(0.078, { at: path[6], c: lighten(roof, 0.12) }, 10);
  // scalloped rows, like shingles, on the straight part
  const curve = new THREE.CatmullRomCurve3(path.map(q => new THREE.Vector3(...q)), false, 'catmullrom', 0.5);
  [0.13, 0.225, 0.32, 0.415].forEach((t, row) => {
    const c = curve.getPointAt(t), r = rad(t) + 0.008, n = 16 - row * 2;
    for (let i = 0; i < n; i++) {
      const a = ((i + (row % 2) * 0.5) / n) * TAU;
      bead(g, { at: [c.x + Math.sin(a) * (r - 0.012), c.y + 0.05, c.z + Math.cos(a) * (r - 0.012)], q: facing(a, 0.3), s: [((r * TAU) / n) * 0.6, 0.2, 0.034], c: { y: [i % 4 === row % 4 ? lighten(roof, 0.3) : lighten(roof, 0.1), shade(roof, 0.12)] } }, 12, 8);
    }
  });
  // folds where it bends, the hanging berry
  g.tube([[-0.22, 3.42, 0.32], [0.08, 3.32, 0.45], [0.38, 3.44, 0.26]], 0.035, { c: shade(roof, 0.14) }, 12, 6);
  g.tube([[0.12, 3.92, 0.18], [0.4, 3.78, 0.27], [0.62, 3.87, 0.12]], 0.03, { c: shade(roof, 0.14) }, 12, 6);
  g.tube([[1.28, 3.96, -0.02], [1.31, 3.8, -0.02], [1.3, 3.68, -0.02]], 0.014, { c: '#7FC98C' }, 6, 5);
  berry(g, [1.3, 3.55, -0.02], 0.13);
  // patch with stitches
  const pa = 0.62, pc = curve.getPointAt(0.27), pr = rad(0.27) + 0.06, pq = facing(pa, 0.45, 0.2), po = new THREE.Vector3(pc.x + Math.sin(pa) * pr, pc.y + 0.05, pc.z + Math.cos(pa) * pr);
  g.box(0.36, 0.36, 0.05, { at: [po.x, po.y, po.z], q: pq, c: lighten(BERRY, 0.42) }, 0.04);
  for (const [x, y, r] of [[-0.19, 0.08, 0], [-0.19, -0.08, 0], [0.19, 0.08, 0], [0.19, -0.08, 0], [0.07, 0.19, 1.57], [-0.07, 0.19, 1.57], [0.07, -0.19, 1.57], [-0.07, -0.19, 1.57]] as V3[]) {
    const v = new THREE.Vector3(x, y, 0.034).applyQuaternion(pq).add(po);
    pbox(g, 0.085, 0.02, 0.012, { at: [v.x, v.y, v.z], q: pq.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, r))), c: '#FFFFFF' });
  }
  // the vine round the hat, leaves and blackberries over the door
  const vr = rad(0.045) + 0.05, vine: V3[] = [];
  for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; vine.push([Math.sin(a) * vr, RY + 0.21 + 0.045 * Math.sin(a * 6), Math.cos(a) * vr]); }
  s.tube(vine, 0.05, { c: shade(leaf, 0.24) }, 80, 6);
  for (let i = 0; i < 13; i++) { const a = (i / 13) * TAU + 0.18; leafAt(s, [Math.sin(a) * (vr + 0.05), RY + 0.26 + 0.05 * Math.sin(i * 2.1), Math.cos(a) * (vr + 0.05)], facing(a, 0.25, i % 2 ? 0.8 : -0.8), 0.32, 0.1, i % 3 ? leaf : '#A5E08E'); }
  berry(g, [-0.2, RY + 0.24, vr + 0.09], 0.15); berry(g, [0.09, RY + 0.18, vr + 0.12], 0.14, lighten(BERRY, 0.1)); berry(g, [-0.04, RY + 0.43, vr + 0.03], 0.13, shade(BERRY, 0.06));
  // stove pipe, crooked
  g.taper([[-0.72, 2.5, -0.5], [-0.98, 2.92, -0.6], [-0.92, 3.36, -0.62]], () => 0.13, { c: { y: [shade(IRON, 0.1), lighten(IRON, 0.2)] } }, 10, 10);
  g.ring(0.15, 0.035, { at: [-0.92, 3.36, -0.62], c: lighten(IRON, 0.32) }, 14, 6);
  g.ring(0.142, 0.026, { at: [-0.965, 2.98, -0.605], rot: [0, 0, -0.1], c: GOLD }, 14, 5);
  // round door with a moon window
  const dz = 1.4;
  g.cyl(0.68, 0.68, 0.16, { at: [0, 0.82, dz], rot: [Math.PI / 2, 0, 0], c: WOOD_D }, 26);
  g.cyl(0.57, 0.57, 0.18, { at: [0, 0.82, dz + 0.03], rot: [Math.PI / 2, 0, 0], c: { fn: q => new THREE.Color(Math.floor((q.x + 3) / 0.19) % 2 ? '#79D3BE' : '#92E0CC') } }, 26);
  for (const y of [0.55, 1.09]) { pbox(g, 0.3, 0.045, 0.03, { at: [-0.33, y, dz + 0.13], c: IRON }); bead(g, { at: [-0.17, y, dz + 0.135], s: [0.045, 0.045, 0.02], c: IRON }, 8, 5); }
  g.ball(0.055, { at: [0.41, 0.74, dz + 0.16], c: GOLD }, 9);
  const moon: [number, number][] = [];
  for (let i = 0; i <= 12; i++) { const a = -2.1 + (i / 12) * 4.2; moon.push([-Math.cos(a) * 0.15, Math.sin(a) * 0.15]); }
  for (let i = 12; i >= 0; i--) { const a = -1.9 + (i / 12) * 3.8; moon.push([-Math.cos(a) * 0.12 + 0.065, Math.sin(a) * 0.12]); }
  g.extrude(moon, 0.05, { at: [0.06, 0.86, dz + 0.13], rot: [0, 0, 0.35], c: '#FFE9A6', glow: 1.2 }, 0.012, 3);
  g.cyl(0.62, 0.68, 0.13, { at: [0, 0.065, dz + 0.42], s: [1, 1, 0.66], c: grad(STONE, 0.2) }, 14);
  g.cyl(0.44, 0.48, 0.1, { at: [0.12, 0.05, dz + 0.98], s: [1, 1, 0.66], c: grad(lighten(STONE, 0.2), 0.2) }, 12);
  // windows full of jars
  const win = (a: number, y: number, r: number, light: string, jars: [string, number][]): void => {
    const w = new Geo();
    w.cyl(r * 1.24, r * 1.24, 0.1, { rot: [Math.PI / 2, 0, 0], c: WOOD_D }, 20);
    w.cyl(r, r, 0.13, { rot: [Math.PI / 2, 0, 0], c: { y: [light, light] }, glow: 1.1 }, 20);
    w.hoop(r * 1.1, r * 0.13, { at: [0, 0, 0.06], c: WOOD }, 20, 6);
    pbox(w, r * 1.7, r * 0.09, 0.05, { at: [0, -r * 0.42, 0.075], c: WOOD_D });
    jars.forEach(([c, x], i) => {
      bead(w, { at: [x * r, -r * 0.2, 0.075], s: [r * 0.17, r * 0.2, 0.05], c: { y: [shade(c, 0.1), lighten(c, 0.3)] }, glow: 1 }, 9, 6);
      pbox(w, r * 0.13, r * 0.18, 0.05, { at: [x * r, r * 0.05 + (i % 2) * r * 0.03, 0.075], c: '#C99B63' });
    });
    lbox(w, r * 2.3, 0.09, 0.24, { at: [0, -r * 1.3, 0.08], c: grad(WOOD, 0.14) }, 0.03);
    const R = wallR(y) + 0.0;
    g.merge(w, { at: [Math.sin(a) * R, y, Math.cos(a) * R], rot: [0, a, 0] });
    return;
  };
  win(0.98, 1.12, 0.33, '#D9FFE4', [['#E8627F', -0.52], ['#5FC6E8', 0], ['#FFC24D', 0.52]]);
  win(-0.98, 1.12, 0.33, '#F1DEFF', [['#6CC58B', -0.5], ['#F27FB2', 0.02], ['#8E7BEA', 0.53]]);
  // a bottle and a little pumpkin on the sills
  const sill = (a: number, x: number): { at: V3; rot: V3 } => { const R = wallR(0.75) + 0.12, c = Math.cos(a), q = Math.sin(a); return { at: [q * R + c * x, 0.74, c * R - q * x], rot: [0, a, 0] }; };
  g.merge(bottle(1, ['#E8627F', '#FFC3C9', '#FFE9A8']), { ...sill(0.98, -0.16), s: 0.62 });
  g.merge(bottle(0, ['#5B8DEF', '#BFE0FF', '#FFFFFF']), { ...sill(0.98, 0.17), s: 0.6 });
  g.merge(bottle(3, ['#C65BD6', '#8FE8D8', '#FFE27A']), { ...sill(-0.98, 0.15), s: 0.6 });
  // lantern on a hook by the door, the broom, a pile of books
  g.tube([[0.86, 1.62, 1.3], [0.92, 1.72, 1.55], [0.92, 1.62, 1.72]], 0.026, { c: IRON }, 10, 5);
  lantern(g, [0.92, 1.4, 1.72], 0.13, 1.5, IRON);
  const broom = new Geo();
  broom.taper([[0, 0.42, 0], [0.01, 0.95, 0], [0, 1.5, 0]], () => 0.032, { c: { y: [WOOD, WOOD_L] } }, 8, 7);
  broom.lathe([[0, 0], [0.17, 0.01], [0.185, 0.12], [0.12, 0.32], [0.055, 0.44], [0, 0.45]], { s: [1, 1, 0.75], c: { y: ['#E9BE58', '#FFE08A'] } }, 14);
  broom.ring(0.075, 0.026, { at: [0, 0.4, 0], s: [1, 1, 0.8], c: BERRY }, 14, 6);
  g.merge(broom, { at: [-0.92, 0.12, 1.55], rot: [-0.2, 0.2, 0.14] });
  for (const [y, c, r] of [[0.09, '#F58F86', 0.35], [0.24, '#7FB8E8', 0.12], [0.38, '#FFE27A', 0.5]] as const) {
    lbox(g, 0.52, 0.13, 0.4, { at: [1.42, y, 1.28], rot: [0, r, 0], c: grad(c, 0.12) }, 0.03);
    pbox(g, 0.49, 0.085, 0.38, { at: [1.435, y, 1.29], rot: [0, r, 0], c: '#FFF8E8' });
  }
  // brambles climbing the west wall
  for (const [a0, h] of [[-1.62, 1.5], [-1.86, 1.15], [-1.42, 0.85]] as const) {
    const w: V3[] = [];
    for (let i = 0; i <= 6; i++) { const y = 0.1 + (i / 6) * h, a = a0 + 0.12 * Math.sin(i * 1.7), r = wallR(y) + 0.06; w.push([Math.sin(a) * r, y, Math.cos(a) * r]); }
    s.tube(w, 0.032, { c: '#5FA777' }, 16, 5);
    w.forEach((q, i) => { if (!i) return; const a = Math.atan2(q[0], q[2]); for (const k of [-1, 1]) leafAt(s, [q[0] + Math.sin(a) * 0.05 + Math.cos(a) * k * 0.1, q[1], q[2] + Math.cos(a) * 0.05 - Math.sin(a) * k * 0.1], facing(a, 0.2, k * -1.1), 0.24, 0.08, (i + k) % 3 ? '#8FD48A' : leaf); if (i % 2) berry(g, [q[0] + Math.sin(a) * 0.1, q[1] - 0.09, q[2] + Math.cos(a) * 0.1], 0.075); });
  }
  return { hard: g, soft: s, radius: 1.72, thumb: { y: 2.1 }, dyn: () => colourPuffs([-0.92, 3.42, -0.62], 4) };
}

/**
 * The big cauldron (rim about 0.95 high): stones and embers under it, a brew that glows and bubbles,
 * a spoon that stirs by itself. c0 = the brew.
 */
function cauldronBig(p: Params): Model {
  const brew = colorP(p, 'c0', BREW);
  const g = new Geo();
  g.merge(cauldronHearth());
  g.merge(cauldronPot(), { at: [0, 0.1, 0] });
  const top = POT.y + 0.1;
  const st = new THREE.Color(shade(brew, 0.02)), hi = new THREE.Color(lighten(brew, 0.4)), out = new THREE.Color();
  // a spiral of light in the brew
  g.add(new THREE.RingGeometry(0.001, POT.r - 0.01, 48, 12).rotateX(-Math.PI / 2), { at: [0, top, 0], c: { fn: q => { const r = Math.hypot(q.x, q.z), a = Math.atan2(q.x, q.z); return out.copy(st).lerp(hi, 0.5 + 0.5 * Math.sin(a * 2 + r * 15)); } }, glow: 0.9 });
  g.merge(foam(POT.r, brew), { at: [0, top, 0] });
  return {
    hard: g, radius: 0.95, thumb: { y: 0.6 },
    dyn: () => {
      const grp = new THREE.Group();
      const sp = new THREE.Mesh(spoon(1.25, WOOD_L).build(), MAT.solid);
      sp.castShadow = true;
      grp.add(sp);
      const bub = new Geo(); bub.ball(1, { c: { y: [mix(brew, '#FFFFFF', 0.35), '#FFFFFF'] }, glow: 0.7 }, 12);
      const bg = bub.build();
      const bubbles = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(bg, MAT.lit); m.castShadow = false; grp.add(m); return { m, ph: i / 7, a: i * 2.4, r: 0.12 + (i % 3) * 0.13 }; });
      const flames = FLAMES.map(f => { const m = new THREE.Mesh(flame(f).build(), MAT.lit); m.castShadow = false; grp.add(m); return m; });
      return {
        obj: grp,
        update: (_dt, t) => {
          const a = t * 0.9;
          sp.position.set(Math.sin(a) * 0.24, top - 0.2, Math.cos(a) * 0.24);
          sp.rotation.set(Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3);
          for (const b of bubbles) {
            const u = (t * 0.32 + b.ph) % 1, k = u < 0.55 ? u / 0.55 : 1;
            const s = 0.055 * k * (u > 0.9 ? 1.25 : 1) * (u > 0.96 ? 0.001 : 1);
            b.m.position.set(Math.sin(b.a) * b.r, top + (u < 0.55 ? 0 : (u - 0.55) * 1.5), Math.cos(b.a) * b.r);
            b.m.scale.setScalar(Math.max(0.001, s));
          }
          flames.forEach((f, i) => flicker(f, i, t));
        },
      };
    },
  };
}

/** Mora's work table, 1.5 wide: bottles, mortar, a jar of feathers and the open recipe book. */
function potionTable(p: Params): Model {
  const cloth = colorP(p, 'c0', '#B49CF2');
  const g = new Geo(), s = new Geo();
  for (const x of [-0.5, 0.5]) {
    g.cyl(0.19, 0.23, 0.5, { at: [x, 0.25, 0], c: { y: [WOOD_D, WOOD] } }, 12);
    g.disc(0.17, { at: [x, 0.502, 0], c: WOOD_L }, 12);
  }
  lbox(g, 1.52, 0.09, 0.66, { at: [0, 0.55, 0], c: grad(WOOD_L, 0.14) }, 0.035);
  for (const z of [-0.11, 0.11]) pbox(g, 1.46, 0.006, 0.012, { at: [0, 0.597, z], c: shade(WOOD_L, 0.2) });
  // a runner with a scalloped edge
  pbox(g, 0.46, 0.012, 0.68, { at: [-0.42, 0.6, 0], c: cloth });
  for (const x of [-0.57, -0.42, -0.27]) g.cyl(0.078, 0.078, 0.014, { at: [x, 0.53, 0.342], rot: [Math.PI / 2, 0, 0], s: [1, 1, 1], c: x === -0.42 ? lighten(cloth, 0.25) : cloth }, 14);
  // the book, open
  for (const k of [-1, 1]) {
    lbox(g, 0.25, 0.035, 0.34, { at: [-0.42 + k * 0.125, 0.632, 0.04], rot: [0.0, 0, k * 0.1], c: '#FFF8E8' }, 0.012);
    pbox(g, 0.27, 0.014, 0.37, { at: [-0.42 + k * 0.128, 0.612, 0.04], rot: [0, 0, k * 0.1], c: BERRY });
    for (let i = 0; i < 4; i++) pbox(g, 0.15 - (i % 2) * 0.03, 0.003, 0.014, { at: [-0.42 + k * 0.125, 0.653, -0.05 + i * 0.055], rot: [0, 0, k * 0.1], c: '#B9A7C9' });
  }
  g.star(0.045, 0.006, { at: [-0.3, 0.664, 0.13], rot: [-Math.PI / 2, 0, 0.2], c: '#FFC24D' });
  // bottles
  g.merge(bottle(0, ['#5FC6E8', '#C6F1FF', '#FFFFFF']), { at: [0.12, 0.594, -0.16], s: 0.95 });
  g.merge(bottle(2, ['#F27FB2', '#FFDCEB', '#FFE27A']), { at: [0.38, 0.594, -0.18], rot: [0, -0.25, 0], s: 0.95 });
  g.merge(bottle(3, ['#8E7BEA', '#C9F2E6', '#FFE27A']), { at: [0.62, 0.594, -0.1], rot: [0, -0.4, 0], s: 0.95 });
  // mortar and pestle
  g.turned([[0, 0], [0.07, 0.004], [0.075, 0.03], [0.115, 0.1], [0.125, 0.16], [0.1, 0.162], [0.08, 0.1], [0, 0.085]], { at: [0.26, 0.594, 0.13], c: grad2(STONE, 0.2, 0.1) }, 18, 3);
  g.capsule(0.022, 0.18, { at: [0.32, 0.77, 0.12], rot: [0, 0, -0.6], c: lighten(STONE, 0.3) }, 8);
  // jar of feathers
  g.cyl(0.075, 0.068, 0.15, { at: [0.6, 0.67, 0.17], c: { y: ['#9FD8EA', '#D8F3FB'] } }, 14);
  g.ring(0.075, 0.01, { at: [0.6, 0.745, 0.17], c: '#FFFFFF' }, 14, 5);
  ([['#FF9CC0', -0.3], ['#8FC7F2', 0.12], ['#FFE27A', 0.42]] as const).forEach(([c, r], i) => s.ball(1, { at: [0.6 + r * 0.16, 0.86, 0.17 + (i - 1) * 0.02], rot: [0, 0.3, -r], s: [0.035, 0.14, 0.012], c: { y: ['#FFFFFF', c] }, sway: [0, 0.12] }, 8));
  // a candle stub, lit
  g.cyl(0.045, 0.05, 0.1, { at: [-0.06, 0.645, 0.2], c: '#FFF3DA' }, 10);
  g.ball(1, { at: [-0.06, 0.735, 0.2], s: [0.02, 0.038, 0.02], c: '#FFC75A', glow: 1.5 }, 8);
  return { hard: g, soft: s, radius: 0.62, colliders: [[-0.5, 0, 0.36], [0.5, 0, 0.36]], thumb: { y: 0.55 } };
}

/** Two posts and a line where flowers, herbs and little mushrooms dry upside down. About 1.7 wide. */
function herbRack(): Model {
  const g = new Geo(), s = new Geo();
  for (const x of [-0.8, 0.8]) {
    g.taper([[x, 0, 0], [x * 1.02, 0.8, 0], [x * 0.98, 1.55, 0]], t => 0.062 - t * 0.012, { c: { y: [WOOD_D, WOOD] } }, 8, 8);
    g.taper([[x * 0.99, 1.2, 0], [x * 0.99 + Math.sign(x) * 0.1, 1.38, 0], [x * 0.99 + Math.sign(x) * 0.13, 1.56, 0]], () => 0.034, { c: { y: [WOOD_D, WOOD] } }, 6, 7);
    bead(g, { at: [x, 0.04, 0], s: [0.13, 0.07, 0.13], c: grad(STONE, 0.2) }, 8, 5);
  }
  const line = (u: number): V3 => [-0.79 + u * 1.58, 1.46 - Math.sin(u * Math.PI) * 0.13, 0];
  s.tube([line(0), line(0.25), line(0.5), line(0.75), line(1)], 0.012, { c: ROPE, sway: 0.03 }, 20, 5);
  const hues = ['#B7A5F2', '#FFE27A', '#FF9CC0', '#8FC7F2'];
  [0.14, 0.38, 0.62, 0.86].forEach((u, i) => {
    const [x, y] = line(u), sw: [number, number] = [0.35, 0.05];
    if (i === 2) {
      // a string of little mushrooms
      for (let k = 0; k < 4; k++) { bead(s, { at: [x, y - 0.1 - k * 0.12, 0], s: [0.032, 0.05, 0.032], c: '#FFF0DC', sway: sw }, 7, 5); g.dome(0.066, { at: [x, y - 0.09 - k * 0.12, 0], s: [1, 0.8, 1], c: k % 2 ? '#F58F86' : '#FFB88A', sway: sw }, 10); }
      return;
    }
    for (let k = -2; k <= 2; k++) {
      const a = k * 0.2;
      s.tube([[x, y - 0.02, 0], [x + a * 0.16, y - 0.2, (k % 2) * 0.02], [x + a * 0.36, y - 0.38, (k % 2) * 0.03]], 0.011, { c: '#7DBE84', sway: sw }, 6, 4);
      if (i === 3) for (const h of [0.2, 0.28, 0.36]) s.ball(1, { at: [x + a * (h * 0.95), y - h, (k % 2) * 0.03], rot: [0, 0, a * 2], s: [0.018, 0.045, 0.012], c: k % 2 ? '#8FD48A' : '#6FBF85', sway: sw }, 6);
      else blossom(s, [x + a * 0.36, y - 0.41 + Math.abs(a) * 0.13, (k % 2) * 0.045], hues[(i + Math.abs(k)) % 4]!, 0.062, 0.35);
    }
    bead(g, { at: [x, y - 0.075, 0], s: [0.034, 0.03, 0.034], c: BERRY, sway: sw }, 8, 5);
  });
  return { hard: g, soft: s, radius: 0, colliders: [[-0.8, 0, 0.14], [0.8, 0, 0.14]], thumb: { y: 0.95 } };
}

/** The sign at the start of her path: a wooden bottle hanging from a crooked post. */
function potionSign(p: Params): Model {
  const c = colorP(p, 'c0', '#8E7BEA');
  const g = new Geo(), s = new Geo();
  g.taper([[-0.3, 0, 0], [-0.35, 0.6, 0], [-0.28, 1.36, 0]], t => 0.075 - t * 0.015, { c: { y: [WOOD_D, WOOD] } }, 10, 8);
  g.taper([[-0.3, 1.2, 0], [0.05, 1.3, 0], [0.42, 1.26, 0]], t => 0.045 - t * 0.012, { c: { y: [WOOD_D, WOOD] } }, 8, 7);
  bead(g, { at: [-0.3, 0.035, 0], s: [0.15, 0.07, 0.15], c: grad(STONE, 0.2) }, 9, 5);
  // a tiny hat on the post
  g.cyl(0.13, 0.14, 0.02, { at: [-0.28, 1.38, 0], c: LEAFY }, 14);
  g.taper([[-0.28, 1.37, 0], [-0.27, 1.5, 0], [-0.19, 1.6, 0], [-0.1, 1.57, 0]], t => 0.085 * (1 - t) + 0.012, { c: { y: [PLUM_D, PLUM] } }, 12, 10);
  const hang: [number, number] = [0.45, 0.08];
  for (const x of [0.06, 0.26]) s.cyl(0.0075, 0.0075, 0.17, { at: [x, 1.19, 0], c: ROPE, sway: [0.16, 0.06] }, 5);
  const shape: [number, number][] = [];
  for (let i = 0; i <= 22; i++) { const a = -Math.PI / 2 + 0.0 + (i / 22) * TAU; const x = Math.cos(a) * 0.2, y = Math.sin(a) * 0.185; if (y > 0.15 && Math.abs(x) < 0.09) continue; shape.push([x, y]); }
  s.extrude(shape, 0.055, { at: [0.16, 0.87, 0], c: { y: [shade(c, 0.12), lighten(c, 0.3)] }, sway: hang }, 0.014, 4);
  lbox(s, 0.11, 0.12, 0.06, { at: [0.16, 1.065, 0], c: '#EAF6FF', sway: hang }, 0.02);
  lbox(s, 0.13, 0.05, 0.07, { at: [0.16, 1.125, 0], c: '#D9A66B', sway: hang }, 0.02);
  for (const z of [0.036, -0.036]) {
    s.star(0.075, 0.016, { at: [0.17, 0.86, z], c: GOLD, glow: 0.7, sway: hang });
    bead(s, { at: [0.08, 0.93, z], s: [0.02, 0.05, 0.008], c: '#FFFFFF', sway: hang }, 7, 5);
    for (const [x, y, r] of [[0.255, 0.79, 0.018], [0.09, 0.79, 0.014], [0.26, 0.93, 0.013]] as V3[]) bead(s, { at: [x, y, z], s: [r, r, 0.008], c: lighten(c, 0.55), sway: hang }, 7, 5);
  }
  return { hard: g, soft: s, radius: 0.14, thumb: { y: 0.8, zoom: 1.05 } };
}

defineModels({ witch_hut: witchHut, cauldron_big: cauldronBig, potion_table: potionTable, herb_rack: herbRack, potion_sign: potionSign });
