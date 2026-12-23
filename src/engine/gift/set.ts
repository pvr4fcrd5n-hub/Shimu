/** Regalos: the wrapping workshop on the clouds: the round table, the papers in their basket, the ribbons, the arch of lights. */
import * as THREE from 'three';
import { GIFT_PAPERS, GIFT_RIBBONS, giftEmblem } from '../../data/gifts';
import { Geo, rng, type V3 } from '../kit/geo';
import { MAT } from '../kit/material';
import { TAU, lerp } from '../kit/math';
import { col, darken, lighten, mix } from '../kit/palette';
import { BOX, Cloth, paperMat, Parcel, rollGeo, SATIN } from './parcel';

/** The floor of the workshop under the top of the table (which is at y = 0). */
export const FLOOR = -0.74;
/** Where the player stands: a stool behind the table. */
export const STOOL: V3 = [-0.62, FLOOR + 0.42, -0.98];
const R = 0.9;

const mesh = (g: Geo, mat: THREE.Material = MAT.soft, cast = true, receive = false): THREE.Mesh => { const m = new THREE.Mesh(g.build(), mat); m.castShadow = cast; m.receiveShadow = receive; return m; };

/** The tablecloth: a round of cream over a longer one of rose, both falling in folds with a scalloped hem. */
function tablecloth(): THREE.Mesh[] {
  const fall = (r: number, drop: number, folds: number, depth: number, colors: [string, string, string]): THREE.Mesh => {
    const c = new Cloth(), n = folds * 8, V = [0, 0.012, 0.04, 0.1, 0.22, 0.4, 0.6, 0.8, 0.93, 1], [top, body, hem] = colors.map(col) as [THREE.Color, THREE.Color, THREE.Color];
    c.patch(n, V.length - 1, (i, j) => {
      const a = -(i / n) * TAU, k = V[j]!, wave = Math.cos(a * folds), down = drop * (0.9 + 0.1 * Math.abs(Math.sin(a * folds * 0.5)));
      const rr = r + 0.012 * Math.min(1, k * 14) + depth * (0.35 + 0.65 * wave) * k ** 0.8 + 0.03 * k;
      return { p: [Math.sin(a) * rr, -0.002 - down * k - 0.01 * Math.min(1, k * 20), Math.cos(a) * rr], c: j === 0 ? top.clone() : k > 0.9 ? hem.clone() : body.clone().lerp(col('#B79AD6'), 0.1 + 0.16 * k * (1 - wave) * 0.5) };
    });
    // the round on top
    c.patch(n, 1, (i, j) => { const a = -(i / n) * TAU, rr = j ? r : 0; return { p: [Math.sin(a) * rr, 0, Math.cos(a) * rr], c: top }; });
    const g = c.build(), m = new THREE.Mesh(g, MAT.solid);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  };
  const under = fall(R - 0.05, 0.62, 12, 0.03, ['#FFB3CB', '#FFA9C4', '#FFE1EA']), over = fall(R, 0.3, 14, 0.035, ['#FFFAF1', '#FFF8EE', '#FFFFFF']);
  under.position.y = -0.006;
  // a stitched ring near its edge, and little hearts round it
  const g = new Geo();
  for (let i = 0; i < 56; i++) { const a = (i / 56) * TAU; g.box(0.05, 0.003, 0.011, { at: [Math.sin(a) * 0.8, 0.0015, Math.cos(a) * 0.8], rot: [0, a, 0], c: '#FFB3CB' }, 0.001); }
  for (let i = 0; i < 14; i++) { const a = ((i + 0.5) / 14) * TAU; g.heart(0.05, 0.004, { at: [Math.sin(a) * 0.853, 0.001, Math.cos(a) * 0.853], rot: [-Math.PI / 2, 0, a], c: '#FF9CC0' }); }
  return [under, over, mesh(g, MAT.solid, false, true)];
}

function deck(): THREE.Mesh[] {
  const g = new Geo(), W = 2.25, n = 15, rnd = rng(4);
  // planks cut round
  for (let i = 0; i < n; i++) {
    const z = lerp(-W, W, (i + 0.5) / n), half = Math.sqrt(Math.max(0, W * W - z * z)), tone = mix('#E9C194', '#F6DDB6', rnd());
    if (half < 0.3) continue;
    g.box(half * 2, 0.07, (W * 2) / n - 0.018, { at: [0, FLOOR - 0.035, z], c: { fn: p => tone.clone().lerp(col('#B98A6B'), Math.abs(((p.x * 3.1 + i * 1.7) % 1) - 0.5) < 0.02 ? 0.3 : 0) } }, 0.014);
  }
  g.ring(W + 0.01, 0.075, { at: [0, FLOOR - 0.045, 0], c: '#FFF1DC' }, 48, 8);
  g.cyl(W - 0.03, W - 0.5, 0.36, { at: [0, FLOOR - 0.26, 0], c: { y: ['#A9785A', '#CFA078'] } }, 40);
  // a braided rug
  const rug = new Geo(), tones = ['#FFF3DC', '#FFC9DA', '#FFE9B8', '#C9B4F4', '#FFF3DC', '#A8DDF5', '#FFC9DA'];
  tones.forEach((c, k) => rug.ring(1.42 - k * 0.095, 0.05, { at: [0, FLOOR + 0.006, 0.02], s: [1, 0.42, 1], c: { fn: p => col(c).clone().multiplyScalar(0.93 + 0.07 * Math.sign(Math.sin(Math.atan2(p.z, p.x) * (64 - k * 4)))) } }, 72, 6));
  rug.disc(0.86, { at: [0, FLOOR + 0.012, 0.02], c: '#FFF3DC' }, 36);
  return [mesh(g, MAT.solid, false, true), mesh(rug, MAT.solid, false, true)];
}

/** The arch behind: two posts with cut-paper flags and little lights between them. */
function arch(): THREE.Mesh[] {
  const g = new Geo(), lit = new Geo(), Z = -1.12, X = 1.42, H = 1.32, tones = ['#FF9CC0', '#FFE27A', '#A8DDF5', '#B6ECC4', '#C9B4F4', '#FFAA5C'];
  for (const s of [-1, 1]) {
    g.cyl(0.036, 0.046, H - FLOOR, { at: [s * X, (H + FLOOR) / 2, Z], c: { y: ['#C9976B', '#EBC79A'] } }, 10);
    g.ball(0.07, { at: [s * X, H + 0.03, Z], c: '#FF9CC0' }, 12);
    for (let i = 0; i < 9; i++) { const y = lerp(FLOOR + 0.1, H - 0.08, i / 8), a = i * 1.9; g.ball(0.05, { at: [s * X + Math.cos(a) * 0.045, y, Z + Math.sin(a) * 0.045], s: [1.25, 0.55, 0.8], rot: [0, a, 0.5], c: i % 2 ? '#8ED79A' : '#6CC587' }, 7); if (i % 3 === 1) g.ball(0.036, { at: [s * X + Math.cos(a) * 0.07, y + 0.03, Z + Math.sin(a) * 0.07], c: '#FFD0DF' }, 8); }
  }
  const rope = (top: number, sag: number, z: number) => (k: number): V3 => [lerp(-X, X, k), top - Math.sin(k * Math.PI) * sag, z];
  const flags = rope(H, 0.24, Z + 0.02), lights = rope(H + 0.02, 0.44, Z + 0.07);
  g.tube(Array.from({ length: 15 }, (_, i) => flags(i / 14)), 0.008, { c: '#FFF6E4' }, 40, 5);
  g.tube(Array.from({ length: 15 }, (_, i) => lights(i / 14)), 0.007, { c: '#8A6BB8' }, 40, 5);
  for (let i = 0; i < 13; i++) {
    const [x, y, z] = flags((i + 0.5) / 13), c = tones[i % tones.length]!, hole = mix(c, '#FFFFFF', 0.72);
    g.box(0.17, 0.15, 0.008, { at: [x, y - 0.08, z], c }, 0.003);
    for (let k = 0; k < 4; k++) g.ball(0.0215, { at: [x - 0.064 + k * 0.0425, y - 0.155, z], s: [1, 1, 0.2], c }, 8);
    if (i % 2) g.heart(0.062, 0.012, { at: [x, y - 0.072, z], c: hole }); else g.star(0.04, 0.012, { at: [x, y - 0.076, z], c: hole });
    for (const s of [-1, 1]) g.ball(0.011, { at: [x + s * 0.058, y - 0.075, z], s: [1, 2, 0.6], c: hole }, 6);
  }
  for (let i = 0; i < 15; i++) {
    const [x, y, z] = lights((i + 0.5) / 15), c = ['#FFE9A8', '#FFD0DF', '#D6F0FF'][i % 3]!;
    g.cyl(0.012, 0.015, 0.024, { at: [x, y - 0.012, z], c: '#8A6BB8' }, 7);
    lit.ball(0.03, { at: [x, y - 0.046, z], s: [0.9, 1.15, 0.9], c }, 10);
  }
  return [mesh(g), mesh(lit, MAT.lit, false)];
}

/** Things to work with: the ribbon spools in two towers, scissors, a roll of tape, pencils in a cup. */
function tools(): THREE.Mesh[] {
  const g = new Geo(), satin = new Cloth(), rnd = rng(9);
  const spot: V3[] = [[0.62, 0, -0.44], [0.62, 0.072, -0.44], [0.63, 0.144, -0.435], [0.44, 0, -0.62], [0.445, 0.072, -0.62], [0.44, 0.144, -0.625]];
  GIFT_RIBBONS.forEach((r, i) => {
    const [x, y, z] = spot[i % spot.length]!, a = rnd() * TAU;
    for (const s of [0, 1]) g.cyl(0.078, 0.078, 0.01, { at: [x, y + 0.006 + s * 0.06, z], c: '#FFF3DC' }, 22);
    g.cyl(0.02, 0.02, 0.0725, { at: [x, y + 0.0365, z], c: '#C9976B' }, 10);
    const lo = darken(r.color, 0.06), hi = lighten(r.color, 0.26);
    satin.patch(26, 4, (u, v) => { const q = -(u / 26) * TAU, rr = 0.066 + 0.002 * Math.sin(v * 3); return { p: [x + Math.sin(q) * rr, y + 0.012 + (v / 4) * 0.05, z + Math.cos(q) * rr], c: v === 0 || v === 4 ? hi : v === 2 ? hi.clone().lerp(col(r.color), 0.5) : u % 9 === 0 ? lo : col(r.color) }; });
    // its loose end lies on the cloth, or hangs from the tower
    const len = 0.13 + rnd() * 0.05;
    satin.patch(1, 8, (u, v) => { const k = v / 8, d = 0.066 + k * len * 0.55, bend = a + k * 0.7; return { p: [x + Math.sin(bend) * d, Math.max(0.006, y + 0.012 + u * 0.05 * (1 - k * 0.9) + 0.004 - (y + 0.01) * Math.min(1, k * 1.6) ** 2) + (k > 0.6 ? 0.004 * Math.sin(k * 18) : 0), z + Math.cos(bend) * d], c: mix(r.color, '#FFFFFF', 0.12) }; });
  });
  // scissors with berry handles
  const S: V3 = [-0.62, 0.012, 0.3];
  for (const s of [-1, 1]) {
    g.extrude([[-0.012, 0], [0.014, 0], [0.004, 0.16], [-0.004, 0.165]], 0.008, { at: [S[0], S[1] + (s > 0 ? 0.008 : 0), S[2]], rot: [-Math.PI / 2, 0, 0.7 + s * 0.16], c: '#DCE6F2' }, 0.003);
    const a = 0.7 + s * 0.42 + Math.PI;
    g.ring(0.034, 0.0105, { at: [S[0] - Math.sin(a) * 0.068, S[1] + 0.003, S[2] - Math.cos(a) * 0.068], s: [0.86, 1, 1.15], c: '#E86A9E' }, 18, 7);
  }
  g.cyl(0.009, 0.009, 0.02, { at: [S[0], S[1] + 0.006, S[2]], c: '#FFE27A' }, 10);
  // a roll of washi tape
  for (let k = 0; k < 2; k++) { const at: V3 = [0.66 - k * 0.05, 0.022 + k * 0.002, 0.27 + k * 0.13]; g.ring(0.05 - k * 0.006, 0.021, { at, s: [1, 1.05, 1], c: k ? '#A8DDF5' : '#FFC46B' }, 24, 8); g.ring(0.037 - k * 0.006, 0.013, { at, s: [1, 1.5, 1], c: '#FFF3DC' }, 20, 6); }
  return [mesh(g, MAT.solid, true, true), Object.assign(new THREE.Mesh(satin.build(), SATIN), { castShadow: false })];
}

/** The basket of papers; every roll is a mesh of its own, so the chosen one can hop. */
function basket(): { group: THREE.Group; rolls: Map<string, THREE.Object3D> } {
  const group = new THREE.Group(), g = new Geo(), rolls = new Map<string, THREE.Object3D>();
  g.turned([[0, 0], [0.25, 0], [0.29, 0.05], [0.32, 0.3], [0.335, 0.33], [0.32, 0.34], [0.29, 0.31], [0.26, 0.06], [0, 0.05]], { c: { fn: p => mix('#D9A874', '#F0CFA0', (Math.sin(Math.atan2(p.z, p.x) * 15) * Math.sin(p.y * 62) + 1) / 2) } }, 40, 4);
  g.ring(0.325, 0.022, { at: [0, 0.335, 0], c: '#C4915F' }, 36, 7);
  for (const s of [-1, 1]) g.hoop(0.075, 0.016, { at: [s * 0.335, 0.31, 0], rot: [0, Math.PI / 2, 0], c: '#C4915F' }, 14, 6, Math.PI);
  g.heart(0.13, 0.02, { at: [0, 0.18, 0.305], rot: [-0.1, 0, 0], c: '#FF9CC0' });
  group.add(mesh(g, MAT.soft));
  // (the parents' own papers are not here: whoever wraps a present for a sibling must not see them)
  const len = 0.86, r = 0.046, { paper, ends } = rollGeo(len, r), papers = GIFT_PAPERS.filter(p => !p.parents);
  papers.forEach((p, i) => {
    const a = (i / papers.length) * TAU + 0.35, inner = i % 2 ? 0.1 : 0.19, roll = new THREE.Group(), body = new THREE.Mesh(paper, paperMat(p.id)), cap = new THREE.Mesh(ends, MAT.soft);
    body.castShadow = true;
    // stood on its end: its length, that lies along x, goes up
    const up = new THREE.Group();
    body.position.y = cap.position.y = -r;
    up.add(body, cap); up.rotation.z = Math.PI / 2; up.position.y = len / 2;
    roll.add(up);
    roll.position.set(Math.cos(a) * inner, 0.05, Math.sin(a) * inner);
    roll.rotation.set(Math.sin(a) * 0.2, a * 1.7, -Math.cos(a) * 0.2);
    roll.userData.y = roll.position.y;
    group.add(roll); rolls.set(p.id, roll);
  });
  return { group, rolls };
}

function clouds(): THREE.Mesh[] {
  const c = new Geo(), far = new Geo(), stars = new Geo();
  const puffs: [number, number, number, number][] = [[-2.5, -1.15, -0.5, 0.85], [-2.0, -1.3, 0.9, 0.7], [2.5, -1.2, -0.4, 0.9], [2.0, -1.35, 1.0, 0.72], [0, -1.5, 1.9, 0.9], [-1.1, -1.5, 1.7, 0.7], [1.15, -1.5, 1.75, 0.75], [-1.7, -1.3, -1.8, 0.9], [1.6, -1.3, -1.9, 0.95], [0, -1.35, -2.4, 1]];
  for (const [x, y, z, r] of puffs) c.ball(r, { at: [x, y, z], s: [1.25, 0.8, 1], c: { y: ['#E6EEFF', '#FFFFFF'] } }, 16);
  for (const [x, y, z, r] of [[-3, 1.1, -6.2, 0.95], [-1.9, 1.35, -6.6, 0.7], [-4, 1.0, -6.2, 0.65], [2.6, 1.9, -6.8, 0.85], [3.6, 1.75, -6.6, 0.62], [1.5, 2.05, -7, 0.6], [0.1, 0.4, -7.2, 0.8], [-0.9, 0.3, -7, 0.55]] as const) far.ball(r, { at: [x, y, z], s: [1.5, 0.62, 0.8], c: { y: ['#DCEEFC', '#FFFFFF'] } }, 14);
  for (const [x, y, z, r] of [[-2.2, 1.7, -2.6, 0.1], [2.1, 1.9, -2.8, 0.12], [-1.2, 2.3, -3.2, 0.08], [1.1, 2.4, -3, 0.07], [0.2, 2.0, -3.4, 0.09]] as const) stars.star(r, r * 0.45, { at: [x, y, z], rot: [0, 0, x * 0.4], c: '#FFE27A' });
  return [mesh(c, MAT.plush, false), mesh(far, MAT.lit, false), mesh(stars, MAT.lit, false)];
}

export interface GiftSet { group: THREE.Group; rolls: Map<string, THREE.Object3D>; dispose(): void }

export function buildSet(): GiftSet {
  const group = new THREE.Group(), { group: basketG, rolls } = basket();
  basketG.position.set(0.7, FLOOR + 0.34, -1.0);
  const g = new Geo();
  // the foot of the table shows under the cloth; the stool
  g.cyl(0.5, 0.58, 0.05, { at: [0, FLOOR + 0.03, 0], c: '#E0B183' }, 28);
  g.cyl(0.27, 0.27, 0.05, { at: [STOOL[0], STOOL[1] - 0.026, STOOL[2]], c: '#F0C79A' }, 24);
  g.ring(0.265, 0.024, { at: [STOOL[0], STOOL[1] - 0.026, STOOL[2]], c: '#FF9CC0' }, 28, 7);
  for (let k = 0; k < 4; k++) { const a = k * (TAU / 4) + 0.5; g.cyl(0.024, 0.03, STOOL[1] - FLOOR - 0.04, { at: [STOOL[0] + Math.cos(a) * 0.18, (STOOL[1] + FLOOR) / 2 - 0.02, STOOL[2] + Math.sin(a) * 0.18], rot: [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12], c: '#C9976B' }, 8); }
  // a crate for the basket
  for (let k = 0; k < 3; k++) g.box(0.66, 0.092, 0.56, { at: [0.7, FLOOR + 0.052 + k * 0.108, -1.0], c: { fn: (_p, n) => col(k % 2 ? '#EBC79A' : '#E0B686').clone().multiplyScalar(n.y > 0.5 ? 1.05 : 1) } }, 0.016);
  group.add(...tablecloth(), ...deck(), ...arch(), ...tools(), ...clouds(), mesh(g, MAT.soft), basketG);
  // presents already done, on the floor behind
  const done: [string, string, string, V3, V3, number][] = [['mar', 'oro', 'mono', [0.6, 0.46, 0.52], [1.5, FLOOR, -0.62], -0.35], ['picnic', 'cereza', 'rosa', [0.46, 0.34, 0.4], [-1.42, FLOOR, -0.5], 0.5], ['noche', 'menta', 'rizos', [0.4, 0.3, 0.36], [1.5, FLOOR + 0.46, -0.62], 0.2]];
  for (const [paper, ribbon, bow, size, at, yaw] of done) { const p = new Parcel({ paper, ribbon, bow }, size); p.root.position.set(...at); p.root.rotation.y = yaw; group.add(p.root); }
  return {
    group, rolls,
    dispose: () => group.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !m.geometry.userData.shared) m.geometry.dispose(); }),
  };
}

/** The box itself (open) with its tissue paper, and its lid. Both stand with their foot at y = 0. */
export function buildBox(): { box: THREE.Mesh; lid: THREE.Mesh; tissue: THREE.Mesh } {
  const [W, H, D] = BOX, w = W - 0.03, h = H - 0.02, d = D - 0.03, t = 0.012, g = new Geo(), out = '#FFF7EC', inn = '#FFC2D4', rnd = rng(3);
  for (const s of [-1, 1]) {
    g.box(w, h, t, { at: [0, h / 2, s * (d / 2 - t / 2)], c: { fn: (_p, n) => col(n.z * s > 0.5 ? out : inn) } }, 0.004);
    g.box(t, h, d, { at: [s * (w / 2 - t / 2), h / 2, 0], c: { fn: (_p, n) => col(n.x * s > 0.5 ? out : inn) } }, 0.004);
  }
  g.box(w - t, t, d - t, { at: [0, t / 2 + 0.002, 0], c: inn }, 0.002);
  // a band of colour and a heart on its front
  for (const s of [-1, 1]) g.box(w + 0.003, 0.03, 0.003, { at: [0, 0.05, s * (d / 2)], c: '#FFD9A8' }, 0.001);
  for (const s of [-1, 1]) g.box(0.003, 0.03, d + 0.003, { at: [s * (w / 2), 0.05, 0], c: '#FFD9A8' }, 0.001);
  g.heart(0.1, 0.008, { at: [0, 0.17, d / 2 + 0.002], c: '#FF9CC0' });
  // tissue paper, all crumpled: leaves standing round the inside
  const tissue = new Cloth(), pale = [col('#FFFFFF'), col('#FFE3EC'), col('#FFF3D6')];
  for (let k = 0; k < 14; k++) {
    const a = (k / 14) * TAU + rnd() * 0.2, rx = w / 2 - 0.045, rz = d / 2 - 0.045, q = Math.max(Math.abs(Math.cos(a)) / rx, Math.abs(Math.sin(a)) / rz), cx = Math.cos(a) / q, cz = Math.sin(a) / q, wide = 0.085 + rnd() * 0.03, high = 0.05 + rnd() * 0.045, tone = pale[k % 3]!, ph = rnd() * 6;
    const nx = Math.abs(cx) / rx > Math.abs(cz) / rz ? Math.sign(cx) : 0, nz = nx ? 0 : Math.sign(cz);
    tissue.patch(6, 4, (i, j) => {
      const s = i / 3 - 1, v = j / 4, out2 = 0.028 * v * v + 0.012 * Math.sin(s * 5 + ph) * (0.3 + v), y = h - 0.1 + v * (0.1 + high * (1 - 0.55 * s * s) + 0.016 * Math.sin(s * 9 + ph));
      return { p: [cx + (nx ? nx * out2 : s * wide) - (nx ? nx * 0.012 * k % 0.01 : 0), y, cz + (nz ? nz * out2 : s * wide)], c: tone.clone().lerp(col('#E5B8D8'), 0.28 * (1 - v)) };
    });
  }
  const box = new THREE.Mesh(g.build(), MAT.soft);
  box.castShadow = true;
  const crumple = tissue.build().translate(0, -h + 0.1, 0), paper = new THREE.Mesh(crumple, MAT.thin);
  paper.position.y = h - 0.1;
  box.add(paper);
  const l = new Geo(), lw = W - 0.004, ld = D - 0.004, lh = 0.085;
  l.box(lw, 0.014, ld, { at: [0, lh - 0.007, 0], c: '#FFB3CB' }, 0.006);
  for (const s of [-1, 1]) { l.box(lw, lh, 0.011, { at: [0, lh / 2, s * (ld / 2 - 0.0055)], c: { y: ['#FF9CBB', '#FFB3CB'] } }, 0.004); l.box(0.011, lh, ld, { at: [s * (lw / 2 - 0.0055), lh / 2, 0], c: { y: ['#FF9CBB', '#FFB3CB'] } }, 0.004); }
  l.star(0.085, 0.012, { at: [0, lh + 0.002, 0], rot: [-Math.PI / 2, 0, 0.2], c: '#FFF3DC' });
  const lid = new THREE.Mesh(l.build(), MAT.soft);
  lid.castShadow = true;
  return { box, lid, tissue: paper };
}
/** How high the lid sits when the box is closed (its foot). */
export const LID_Y = BOX[1] - 0.085;

/** The little card on the front, with the drawing of its phrase (`GIFT_EMBLEMS`), held by a strip of tape. It faces +z, hung from its top edge. */
export function buildTag(card: number): THREE.Mesh {
  const g = new Geo(), e = giftEmblem(card), W = 0.15, H = 0.116, Y = -H / 2 + 0.006, pink = '#FF7FA8', gold = '#F7B94C', at = (x: number, y: number, z = 0.006): V3 => [x, Y + y, z];
  g.box(W, H, 0.006, { at: [0, Y, 0], c: '#FFFDF6' }, 0.003);
  g.box(W - 0.016, 0.0022, 0.002, { at: [0, Y - H / 2 + 0.009, 0.0032], c: '#FFC9DA' }, 0.0005); g.box(W - 0.016, 0.0022, 0.002, { at: [0, Y + H / 2 - 0.009, 0.0032], c: '#FFC9DA' }, 0.0005);
  g.box(0.062, 0.024, 0.002, { at: [0.002, 0.004, 0.0052], rot: [0, 0, 0.06], c: '#8FD8E8' }, 0.0008);
  for (let k = -1; k < 2; k++) g.ball(0.0042, { at: [0.002 + k * 0.019, 0.004 + k * 0.001, 0.0062], s: [1, 1, 0.3], c: '#FFFFFF' }, 6);
  if (e === 'flower') { for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + 0.26; g.ball(0.0155, { at: at(Math.sin(a) * 0.0205, Math.cos(a) * 0.0205), s: [1, 1, 0.34], c: k % 2 ? '#FF9CC0' : '#FF86AE' }, 12); } g.ball(0.0125, { at: at(0, 0, 0.011), s: [1, 1, 0.42], c: '#FFD25E' }, 12); }
  else if (e === 'sun') { for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; g.capsule(0.0042, 0.011, { at: at(Math.sin(a) * 0.0315, Math.cos(a) * 0.0315), rot: [0, 0, -a], s: [1, 1, 0.6], c: '#FFB547' }, 6); } g.ball(0.02, { at: at(0, 0), s: [1, 1, 0.42], c: { y: ['#FFC23D', '#FFE27A'] } }, 16); }
  else if (e === 'star') { g.star(0.035, 0.01, { at: at(0, 0), c: gold }); for (const [x, y] of [[-0.044, 0.02], [0.044, -0.02]] as const) g.star(0.0095, 0.006, { at: at(x, y), c: pink }); }
  else if (e === 'heart') { g.heart(0.066, 0.011, { at: at(0, 0), c: '#F2557F' }); }
  else if (e === 'cake') { g.box(0.062, 0.028, 0.01, { at: at(0, -0.017), c: '#FFB3CB' }, 0.004); for (let k = 0; k < 4; k++) g.ball(0.0092, { at: at(-0.0225 + k * 0.015, -0.002, 0.007), s: [1, 1, 0.6], c: '#FFF3DC' }, 8); g.box(0.006, 0.024, 0.006, { at: at(0, 0.013), c: '#8FD8E8' }, 0.002); g.ball(0.0062, { at: at(0, 0.031), s: [0.8, 1.35, 0.6], c: '#FFA53D' }, 8); }
  else if (e === 'ball') { const tones = ['#FF9CC0', '#FFFFFF', '#FFE27A', '#FFFFFF', '#8FD8E8', '#FFFFFF'].map(c => col(c)); g.ball(0.034, { at: at(0, 0), s: [1, 1, 0.36], c: { fn: p => tones[Math.floor(((Math.atan2(p.y, p.x) + Math.PI) / TAU) * 6) % 6]! } }, 24); g.ball(0.007, { at: at(0, 0, 0.018), s: [1, 1, 0.4], c: pink }, 8); }
  else if (e === 'pearl') { g.ball(0.031, { at: at(0, 0), s: [1, 1, 0.42], c: { y: ['#C9B4F4', '#FFF6FF'] } }, 18); g.ball(0.008, { at: at(-0.011, 0.012, 0.016), s: [1, 0.8, 0.4], c: '#FFFFFF' }, 8); for (const [x, y, r] of [[0.036, -0.02, 0.012], [-0.037, -0.021, 0.01]] as const) g.ball(r, { at: at(x, y), s: [1, 1, 0.45], c: { y: ['#A8DDF5', '#F4FBFF'] } }, 10); }
  else { g.heart(0.05, 0.01, { at: at(-0.016, 0.002), rot: [0, 0, 0.2], c: pink }); g.heart(0.042, 0.012, { at: at(0.022, -0.006, 0.009), rot: [0, 0, -0.22], c: '#C39BF0' }); }
  const m = new THREE.Mesh(g.build(), MAT.soft);
  m.castShadow = false;
  return m;
}
