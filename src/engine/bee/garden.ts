/**
 * The garden seen by a bee: the world behind out of focus, all light; a mound of moss with a mushroom, clover, dew and
 * a strawberry as big as a chair; grass in front. By day, and at dusk with little lamps for the Gran Concurso.
 */
import * as THREE from 'three';
import { Geo, rng, type V3 } from '../kit/geo';
import { flatMaterial, MAT, softMaterial } from '../kit/material';
import { clamp01, lerp, smoothstep, TAU } from '../kit/math';
import { col, darken, lighten, mix, type ColorLike } from '../kit/palette';

const DEW = softMaterial({ wrap: 0.8, rim: 2.4, selfGlow: 0.15, transparent: true, opacity: 0.6 });

/** What is far behind, as a lens so near to a flower sees it: washes of colour and round lights. */
function blur(night: boolean): THREE.CanvasTexture {
  const W = 1024, H = 1024, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d')!, r = rng(night ? 41 : 23);
  const sky = c.createLinearGradient(0, 0, 0, H);
  for (const [k, q] of (night ? [[0, '#2A2A66'], [0.34, '#4C3F8C'], [0.6, '#6E4E98'], [0.78, '#3F5F86'], [1, '#25505A']] : [[0, '#FFEFB4'], [0.24, '#E9F0A0'], [0.5, '#B9E394'], [0.74, '#8FD08A'], [1, '#5FB47A']]) as [number, string][]) sky.addColorStop(k, q);
  c.fillStyle = sky; c.fillRect(0, 0, W, H);
  const spot = (x: number, y: number, R: number, hex: string, a: number, soft = 0): void => {
    const g = c.createRadialGradient(x, y, R * soft, x, y, R), v = col(hex).getStyle().replace('rgb(', '').replace(')', '');
    g.addColorStop(0, `rgba(${v},${a})`); g.addColorStop(1, `rgba(${v},0)`);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
  };
  // the sun through the leaves (or the moon), and big soft masses of green
  spot(W * 0.24, H * 0.1, W * 0.46, night ? '#B9B4F2' : '#FFFBE6', night ? 0.4 : 0.8);
  for (let i = 0; i < 16; i++) spot(r() * W, H * (0.42 + r() * 0.6), W * (0.13 + r() * 0.16), night ? ['#2E4F7C', '#39427E', '#2C6470'][i % 3]! : ['#7FCB74', '#A9DE86', '#5FB56E', '#C6E98F'][i % 4]!, 0.34);
  // flowers far away: only their colour is left
  const far = night ? ['#A56BC8', '#6E7BE0', '#D079B0'] : ['#FF9FC4', '#FFC1D8', '#C6A8F5', '#FFD27A', '#FF9E86', '#A9CCFF'];
  for (let i = 0; i < 20; i++) { const x = r() * W, y = H * (0.36 + r() * 0.5), R = W * (0.045 + r() * 0.06), q = far[i % far.length]!; for (let k = 0; k < 5; k++) spot(x + Math.cos((k / 5) * TAU) * R * 0.6, y + Math.sin((k / 5) * TAU) * R * 0.6, R, q, night ? 0.24 : 0.34, 0.15); spot(x, y, R * 0.7, night ? '#FFD98A' : '#FFF1B0', 0.4); }
  // round lights, each with its edge a little brighter, as a lens draws them
  for (let i = 0; i < (night ? 74 : 58); i++) {
    const x = r() * W, y = H * (0.02 + Math.pow(r(), 1.3) * 0.86), R = W * (0.011 + Math.pow(r(), 2) * 0.05), a = (night ? 0.32 : 0.34) * (0.4 + r() * 0.6), v = col(night ? ['#FFD27A', '#FF9CC0', '#9FD8FF', '#FFE9B0'][i % 4]! : ['#FFFFFF', '#FFFBD0', '#FFE9F2', '#F4FFE0'][i % 4]!).getStyle().replace('rgb(', '').replace(')', '');
    c.fillStyle = `rgba(${v},${a})`; c.beginPath(); c.arc(x, y, R, 0, TAU); c.fill();
    c.strokeStyle = `rgba(${v},${a * 0.9})`; c.lineWidth = Math.max(1.5, R * 0.08); c.beginPath(); c.arc(x, y, R * 0.95, 0, TAU); c.stroke();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Light that comes down in wide, soft bands. */
function rays(): THREE.Mesh {
  const pos: number[] = [], c: number[] = [], idx: number[] = [];
  for (const [x, w, l, k] of [[0, 0.6, 11, 0.085], [1.5, 0.4, 12, 0.06], [2.7, 0.8, 12.5, 0.075], [4.4, 0.5, 13, 0.05]] as const) {
    const b = pos.length / 3, a = -0.95, dx = Math.cos(a), dy = Math.sin(a);
    pos.push(x - w, 0, 0, x + w, 0, 0, x + dx * l - w * 2.6, dy * l, 0, x + dx * l + w * 2.6, dy * l, 0, x, 0, 0, x + dx * l, dy * l, 0);
    for (const q of [0, 0, 0, 0, k, 0]) c.push(q, q * 0.95, q * 0.7);
    idx.push(b, b + 2, b + 4, b + 2, b + 5, b + 4, b + 4, b + 5, b + 1, b + 5, b + 3, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, flatMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  m.renderOrder = 8;
  return m;
}

const leafW = (w: number) => (t: number): number => w * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, t * 0.94 + 0.05))), 0.8);
/** A blade of grass that bends over. */
function grass(g: Geo, x: number, y: number, z: number, h: number, lean: number, c: [ColorLike, ColorLike], w = 0.07, sway = 0.6): void {
  g.blade([[x, y, z], [x + lean * h * 0.22, y + h * 0.52, z + 0.03], [x + lean * h * 0.72, y + h * 0.96, z + 0.1]], t => w * (1 - Math.pow(t, 2.2)) + 0.004, 0.012, { c: { fn: p => col(c[0]).clone().lerp(col(c[1]), clamp01((p.y - y) / h)) }, sway: [0, sway] }, 8, [0, 0.2, 1]);
}
function clover(g: Geo, x: number, y: number, z: number, h: number, s: number, turn: number): void {
  g.taper([[x, y, z], [x + 0.04, y + h * 0.6, z + 0.02], [x, y + h, z + 0.05]], () => 0.022, { c: { y: ['#4E9A52', '#86CC6C'] } }, 8, 6);
  for (let i = 0; i < 3; i++) {
    const a = turn + (i / 3) * TAU, f = new Geo();
    f.heart(s, 0.03, { c: { fn: p => col('#58A957').clone().lerp(col('#A6E08C'), smoothstep(-0.4 * s, 0.4 * s, p.y)).lerp(col('#DFF6C6'), smoothstep(0.05, 0.02, Math.abs(Math.hypot(p.x, p.y + s * 0.25) - s * 0.42)) * 0.65) } });
    g.merge(f, { at: [x + Math.cos(a) * s * 0.42, y + h + 0.03, z + 0.05 - Math.sin(a) * s * 0.42], rot: [-Math.PI / 2 + 0.5, 0, a - Math.PI / 2] });
  }
}
/** A mushroom with a flat cap to stand on: its top at the height `h`. */
export function mushroom(h: number, r: number, c: string): Geo {
  const g = new Geo();
  g.turned([[r * 0.5, 0], [r * 0.42, h * 0.2], [r * 0.36, h * 0.6], [r * 0.42, h * 0.9]], { c: { y: ['#EADCC4', '#FFF8EA'] } }, 20);
  g.turned([[r * 0.3, h - r * 0.34], [r * 0.92, h - r * 0.36], [r * 1.02, h - r * 0.22], [r * 0.9, h - r * 0.06], [r * 0.5, h], [0.01, h + 0.006]], { c: { y: [darken(c, 0.12), lighten(c, 0.14)] } }, 32, 6);
  for (const [a, d, s] of [[0.4, 0.93, 0.12], [1.35, 0.96, 0.09], [2.4, 0.93, 0.13], [3.6, 0.95, 0.1], [5.1, 0.94, 0.12]] as const) g.ball(1, { at: [Math.sin(a) * r * d, h - r * 0.14, Math.cos(a) * r * d], rot: [0, a, 0], s: [s * r * 1.5, s * r * 1.05, 0.03], c: '#FFFDF6' }, 12);
  return g;
}
function strawberry(g: Geo, at: V3, s: number, lean: number): void {
  const b = new Geo();
  b.turned([[0.01, 0], [0.2, 0.08], [0.36, 0.34], [0.4, 0.58], [0.3, 0.8], [0.06, 0.88]], { c: { y: ['#E8334F', '#FF6E7C'] } }, 28, 6);
  for (let row = 0; row < 5; row++) for (let i = 0; i < 11; i++) { const y = 0.16 + row * 0.14, r = [0.262, 0.342, 0.392, 0.402, 0.355][row]!, a = ((i + (row % 2) * 0.5) / 11) * TAU; b.ball(1, { at: [Math.cos(a) * r, y, Math.sin(a) * r], s: [0.016, 0.024, 0.016], c: '#FFE08A' }, 6); }
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; b.blade([[Math.cos(a) * 0.04, 0.87, Math.sin(a) * 0.04], [Math.cos(a) * 0.24, 0.9, Math.sin(a) * 0.24], [Math.cos(a) * 0.36, 0.78, Math.sin(a) * 0.36]], leafW(0.085), 0.014, { c: { y: ['#5DAE55', '#93D378'] } }, 7); }
  b.taper([[0, 0.88, 0], [0.03, 1.02, 0], [0.12, 1.1, 0]], () => 0.026, { c: '#6DB85D' }, 7, 6);
  g.merge(b, { at, s, rot: [0, 0.4, lean] });
}
/** A ladybug on her way: she walks along the mound. */
function ladybug(): THREE.Mesh {
  const g = new Geo();
  g.ball(1, { at: [0, 0.1, 0], s: [0.2, 0.15, 0.17], c: { fn: p => (Math.abs(p.z) < 0.055 && p.y > -0.2 ? col('#3B2440') : col('#E8334F').clone().lerp(col('#FF7A7E'), clamp01(p.y * 0.7 + 0.2))) } }, 26);
  for (const [x, z] of [[0.05, 0.1], [-0.08, 0.1], [0.05, -0.1], [-0.08, -0.1], [-0.02, 0.055], [-0.02, -0.055]] as const) g.ball(1, { at: [x, 0.1 + 0.15 * Math.sqrt(Math.max(0, 1 - (x / 0.2) ** 2 - (z / 0.17) ** 2)), z], s: [0.03, 0.012, 0.03], c: '#3B2440' }, 9);
  g.ball(1, { at: [0.2, 0.09, 0], s: [0.09, 0.09, 0.1], c: '#3B2440' }, 16);
  for (const s of [-1, 1]) { g.ball(0.026, { at: [0.265, 0.115, s * 0.045], c: '#FFFFFF' }, 9); g.ball(0.014, { at: [0.285, 0.115, s * 0.045], c: '#3B2440' }, 7); g.taper([[0.22, 0.16, s * 0.03], [0.27, 0.23, s * 0.06], [0.31, 0.24, s * 0.09]], () => 0.009, { c: '#3B2440' }, 6, 5); for (const x of [0.08, -0.02, -0.11]) g.capsule(0.013, 0.04, { at: [x, 0.02, s * 0.16], rot: [s * 0.5, 0, 0], c: '#3B2440' }, 6); }
  const m = new THREE.Mesh(g.build(), MAT.soft); m.castShadow = true;
  return m;
}

/** Where the middle of the mound is: behind the flowers. */
export const MOUND_Z = -1.2;

export interface GardenPlace {
  /** Half of what is seen across, and the height of what is seen, at the depth of the flowers. */
  half: number; tall: number;
  /** The top of the mound. */
  mound: number;
  /** Where the branch goes by. */
  branch: number;
}

export class Garden {
  readonly root = new THREE.Group();
  private back: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; private day: THREE.CanvasTexture | null = null; private dusk: THREE.CanvasTexture | null = null;
  private light = rays(); private bug = ladybug(); private hill: THREE.Mesh | null = null; private life: THREE.Mesh | null = null; private dew: THREE.Mesh | null = null; private front: THREE.Mesh | null = null; private bough: THREE.Mesh | null = null; private lamps: THREE.Mesh | null = null; private flags: THREE.Mesh | null = null;
  private bend = 0.035; private fit: [number, number] = [1, 1]; private night = false; private p: GardenPlace = { half: 2.5, tall: 9.6, mound: 3.2, branch: 9 };

  constructor() {
    this.back = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, toneMapped: false }));
    this.back.renderOrder = -20; this.back.position.z = -7;
    this.root.add(this.back, this.light, this.bug);
  }

  /** The mound's height at a place across. */
  ground(x: number): number { return this.p.mound - this.bend * x * x + 0.04 * Math.sin(x * 1.7); }

  dress(night: boolean): void {
    this.night = night;
    const t = night ? (this.dusk ??= blur(true)) : (this.day ??= blur(false));
    t.repeat.set(...this.fit); t.offset.set((1 - this.fit[0]) / 2, (1 - this.fit[1]) * 0.55);
    this.back.material.map = t; this.back.material.needsUpdate = true;
    this.light.visible = !night;
    if (this.lamps) this.lamps.visible = night; if (this.flags) this.flags.visible = night;
  }

  place(p: GardenPlace): void {
    this.p = p;
    // (flatter on a wide screen, or whoever stands at its ends would be behind the flowers)
    this.bend = p.half > 5 ? 0.013 : p.half > 3.4 ? 0.024 : 0.035;
    const { half, tall, mound } = p, W = (half + 1.2) * 2 * 1.8, H = tall * 2.4;
    this.back.scale.set(W, H, 1); this.back.position.y = tall * 0.56;
    this.fit = [Math.min(1, W / H), Math.min(1, H / W)];
    this.light.position.set(-half - 2.6, tall + 3.1, -3.4); // (its upper end out of sight) this.light.scale.setScalar(Math.max(1, tall / 8));
    const swap = (old: THREE.Mesh | null, g: Geo, m: THREE.Material, shade = false): THREE.Mesh => { if (old) { old.geometry.dispose(); this.root.remove(old); } const n = new THREE.Mesh(g.build(), m); n.castShadow = shade; n.receiveShadow = shade; this.root.add(n); return n; };
    const r = rng(77), wide = half > 3.4;

    // the mound of moss: its front is a slope that goes down behind the flowers
    const h = new Geo(), n = 46, SIDE: readonly (readonly [number, number])[] = [[0.86, -5], [0.84, -2.6], [0.8, -1.5], [0.74, -0.85], [0.64, -0.42], [0.5, -0.17], [0.3, -0.05], [0, 0], [-0.5, 0], [-1.1, -0.06], [-1.7, -0.35], [-2.2, -0.9]], m = SIDE.length - 1, pos: number[] = [], idx: number[] = [], L = half + 2.2;
    for (const [z, d] of SIDE) for (let i = 0; i <= n; i++) { const x = lerp(-L, L, i / n), lump = 0.022 * Math.sin(x * 5 + z * 7) + 0.016 * Math.sin(x * 11 - z * 5); pos.push(x, this.ground(x) + d - 0.03 + lump, z + (d < -0.1 ? 0.05 * Math.sin(x * 2.3 + d) : 0)); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); f.setIndex(idx); f.computeVertexNormals();
    h.add(f, { c: { fn: q => { const k = 0.5 + 0.5 * Math.sin(q.x * 3.1 + q.z * 2.3) * Math.sin(q.x * 1.3 - q.z * 4.1), d = this.ground(q.x) - q.y; return col('#74C060').clone().lerp(col('#B4E68A'), 0.35 + k * 0.45).lerp(col('#4E9F5E'), smoothstep(0.1, 0.8, d)).lerp(col('#2C7A62'), smoothstep(0.7, 2.6, d)); } } });
    this.hill = swap(this.hill, h, MAT.solid, true); this.hill.castShadow = false;

    // what grows on it
    const g = new Geo(), d = new Geo();
    for (let i = 0; i < 110; i++) { const x = (r() * 2 - 1) * L, edge = i % 2 === 0, z = edge ? 0.46 + r() * 0.2 : 0.4 - r() * 1.4; g.ball(1, { at: [x, this.ground(x) - (edge ? 0.12 + (z - 0.46) * 1.2 : 0.02), z], s: [0.05 + r() * 0.07, 0.035 + r() * 0.045, 0.05 + r() * 0.05], c: mix('#7CC765', '#C6EE98', r()) }, 7); }
    // tufts that hang over the edge
    for (let i = 0; i < (wide ? 40 : 24); i++) { const x = (r() * 2 - 1) * L, y = this.ground(x) - 0.12, l = 0.22 + r() * 0.26, s = r() - 0.5; g.blade([[x, y, 0.55], [x + s * 0.16, y - l * 0.3, 0.84], [x + s * 0.3, y - l, 0.94]], t => 0.036 * (1 - t * t) + 0.003, 0.01, { c: { y: ['#5AAE5C', '#B4E68A'] } }, 6, [0, 0.6, 1]); }
    for (let i = 0; i < (wide ? 34 : 20); i++) { const x = (r() * 2 - 1) * L, tallish = 0.8 + r() * 1.5; grass(g, x, this.ground(x) - 0.2, -1.5 - r() * 0.7, tallish * (Math.abs(x) > half * 0.6 ? 1.35 : 0.8), r() - 0.5, [mix('#7CC46A', '#A8DC93', r()), '#D9F2B4'], 0.05 + r() * 0.05, 0.5); }
    const edge = half - 0.1;
    if (!wide) clover(g, edge * 0.18, this.ground(0.4) - 0.05, -1.5, 1.3, 0.4, 0.5);
    clover(g, -edge * 0.98, this.ground(-edge) - 0.05, -0.7, 1.55, 0.56, 0.3); clover(g, -edge * 0.7, this.ground(-edge * 0.7) - 0.05, -1.15, 1.1, 0.42, 1.2); clover(g, edge * 1.02, this.ground(edge) - 0.05, -0.9, 1.75, 0.6, 0.9);
    if (wide) { clover(g, edge * 0.55, this.ground(edge * 0.55) - 0.05, -1.3, 1.15, 0.44, 0.1); strawberry(g, [-edge * 0.93, this.ground(-edge * 0.93) - 0.04, -0.05], 0.92, 0.16); strawberry(g, [edge * 0.97, this.ground(edge * 0.97) - 0.04, -0.1], 0.8, -0.2); }
    for (const [x, z, s] of [[-0.42, 0.34, 0.075], [half * 0.56, 0.4, 0.1], [-half * 0.5, 0.42, 0.06], [half * 0.34, 0.44, 0.05]] as const) d.ball(s, { at: [x, this.ground(x) + s * 0.72, z], c: { y: ['#A9E0F5', '#F4FDFF'] } }, 16);
    this.life = swap(this.life, g, MAT.thin, true); this.life.receiveShadow = false;
    this.dew = swap(this.dew, d, DEW); this.dew.renderOrder = 3;
    this.hill.position.z = this.life.position.z = this.dew.position.z = MOUND_Z;

    // the grass the flowers come out of
    const q = new Geo();
    for (let i = 0; i < (wide ? 60 : 36); i++) { const x = (r() * 2 - 1) * (half + 0.7), low = r(); grass(q, x, -0.75, 0.62 - low * 0.9, 0.7 + r() * 0.6, (r() - 0.5) * 1.2, [mix('#2F7F56', '#4E9F5A', low), mix('#7CC765', '#B4E389', r())], 0.055 + r() * 0.05, 0.7); }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) grass(q, s * (half + 0.36 - i * 0.16), -0.9, -0.12 + i * 0.03, 2.3 + i * 0.4 - (wide ? 0.4 : 0), -s * (0.2 + i * 0.1), ['#1F6B52', '#6FBE6C'], 0.13 - i * 0.016, 0.8);
    this.front = swap(this.front, q, MAT.thin);

    // the branch the comb hangs from
    const b = new Geo(), y = p.branch, E = half + 1.6;
    b.taper([[-E, y + 0.35, -0.62], [-half * 0.5, y + 0.02, -0.56], [half * 0.35, y + 0.1, -0.58], [E, y - 0.18, -0.7]], t => 0.17 - t * 0.075, { c: { fn: v => mix('#9A6B4C', '#C99A6E', clamp01((v.y - y + 0.2) * 2.4)) } }, 34, 12);
    for (let i = 0; i < (wide ? 17 : 11); i++) {
      const x = lerp(-half - 0.4, half + 0.5, (i + r() * 0.5) / (wide ? 17 : 11)), s = i % 2 ? 1 : -1, l = 0.5 + r() * 0.3, y0 = y + 0.05 + 0.1 * r();
      b.blade([[x, y0, -0.56], [x + s * l * 0.42, y0 - 0.02 - r() * 0.18, -0.46], [x + s * l * 0.86, y0 - 0.2 - r() * 0.22, -0.42]], leafW(0.15 + r() * 0.05), 0.016, { c: { fn: v => col('#5AAE5C').clone().lerp(col('#B9E88F'), clamp01(Math.abs(v.x - x) / l)) }, sway: [0, 0.4] }, 9, [0, 0.5, 0.86]);
      if (i % 3 === 1) for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU, bx = x - s * 0.16, by = y0 - 0.06; b.ball(1, { at: [bx + Math.cos(a) * 0.075, by + Math.sin(a) * 0.075, -0.42], s: [0.062, 0.062, 0.025], c: '#FFD3E4' }, 10); if (!k) b.ball(0.035, { at: [bx, by, -0.4], c: '#FFC83D' }, 9); }
    }
    this.bough = swap(this.bough, b, MAT.thin, true); this.bough.receiveShadow = false;

    // for the contest: lamps on a string, and pennants
    const e = new Geo(), fl = new Geo(), N = wide ? 13 : 9, yy = mound + (y - mound) * 0.34;
    const line = (k: number): V3 => { const u = k * 2 - 1; return [u * (half + 0.4), yy + 1.15 * u * u - 0.2, -1.05]; };
    fl.tube(Array.from({ length: 13 }, (_, i) => line(i / 12)), 0.014, { c: '#F6E7D0' }, 40, 5);
    for (let i = 0; i <= N; i++) {
      const [x, y2, z] = line((i + 0.5) / (N + 1)), c = ['#FF9CC0', '#FFE27A', '#8FD3F5', '#B6ECC4', '#C9B4F4'][i % 5]!;
      if (i % 2) { fl.extrude([[-0.13, 0], [0.13, 0], [0, -0.3]], 0.02, { at: [x, y2 - 0.01, z], c: { y: [darken(c, 0.08), c] } }, 0.008, 3); }
      else { e.ball(1, { at: [x, y2 - 0.13, z], s: [0.095, 0.11, 0.095], c: { y: ['#FFB347', '#FFE59A'] }, glow: 1 }, 14); fl.cyl(0.04, 0.05, 0.05, { at: [x, y2 - 0.02, z], c: '#7A5C86' }, 10); }
    }
    this.lamps = swap(this.lamps, e, MAT.lit); this.flags = swap(this.flags, fl, MAT.thin);
    this.dress(this.night);
  }

  update(dt: number, t: number): void {
    void dt;
    // the ladybug walks along the mound, stops to look, and comes back
    const half = this.p.half, u = (t * 0.035) % 2, k = u < 1 ? u : 2 - u, w = smoothstep(0.04, 0.96, k), x = lerp(-half - 0.5, half + 0.5, w);
    this.bug.position.set(x, this.ground(x) - 0.02, 0.36 + MOUND_Z); this.bug.rotation.set(0, u < 1 ? -0.12 : Math.PI + 0.12, Math.sin(t * 9) * 0.03); this.bug.scale.setScalar(0.95);
    (this.light.material as THREE.MeshBasicMaterial).opacity = 0.75 + 0.25 * Math.sin(t * 0.5);
  }
  dispose(): void {
    for (const m of [this.hill, this.life, this.dew, this.front, this.bough, this.lamps, this.flags, this.bug, this.light, this.back]) m?.geometry.dispose();
    this.day?.dispose(); this.dusk?.dispose();
  }
}
