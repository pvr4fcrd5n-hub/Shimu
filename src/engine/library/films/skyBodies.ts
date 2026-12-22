/** The Sun, the Earth and the Moon of the films, as paper things that turn, light up and go round (docs in src/data/stories/films/sky.ts). */
import * as THREE from 'three';
import type { Geo, V3 } from '../../kit/geo';
import { TAU, clamp01 } from '../../kit/math';
import { HALO, LIT, band } from '../lunaria/kit';
import { WHITE, circle, type PaperThing } from '../paperKit';
import { flecks, glide, globe, num, recall, rimCard, shine, spot, stride, turnTo, wash } from './skyKit';
import { earthDay, earthNight, moonSkin } from './skyMap';

export const EARTH = globe(earthDay, { w: 1024, dark: earthNight, dusk: [0.55, 0.2, 0.08], glow: 0.34 });
const MOON = globe(moonSkin, { w: 1024, tint: [0.085, 0.095, 0.27], glow: 0.52 });
/** The little Moon that goes round has its own light: both can be on the same page. */
const MOON_SMALL = globe(moonSkin, { w: 512, tint: [0.085, 0.095, 0.27], glow: 0.6 });
export const SUN = globe((c, w, h) => {
  wash(c, w, h, ['#FFB03A', '#FFC94A', '#FFD85E', '#FFC94A', '#FFB03A']);
  for (let i = 0; i < 46; i++) spot(c, w, h, -180 + ((i * 137.5) % 360), -62 + ((i * 53.3) % 124), 6 + (i % 5) * 3, i % 3 ? 'rgba(255,238,150,0.5)' : 'rgba(255,150,40,0.30)', 0.45 + (i % 4) * 0.16);
  flecks(c, w, h, 240, ['#FFF6C0', '#FFA83A'], 3, w / 190);
}, { w: 512, glow: 0.85, flow: 0.0025 });

/** A direction on the page from an angle: 180 = from the left, 0 = from the right, 90 = from the reader, 270 = from behind. */
const way = (deg: number, out = new THREE.Vector3()): THREE.Vector3 => out.set(Math.cos((deg * Math.PI) / 180), 0, Math.sin((deg * Math.PI) / 180));
const around = (v: number): number => ((v % 360) + 360) % 360;
/** Where a longitude and latitude are on a ball that is not turned. */
const onBall = (lon: number, lat: number, r: number): V3 => { const p = ((lon + 180) * Math.PI) / 180, k = Math.cos((lat * Math.PI) / 180) * r; return [-Math.cos(p) * k, Math.sin((lat * Math.PI) / 180) * r, Math.sin(p) * k]; };
function pin(g: Geo, lon: number, lat: number, r: number, c: string): void {
  const a = onBall(lon, lat, r), b = onBall(lon, lat, r + 0.12);
  g.taper([a, b], t => 0.008 + t * 0.02, { c: WHITE, glow: 0.4 }, 4, 7);
  g.ball(0.052, { at: b, c, glow: 0.7 }, 14); g.ball(0.018, { at: onBall(lon - 3, lat + 3, r + 0.165), c: WHITE, glow: 0.8 }, 8);
}
const dir = new THREE.Vector3();

// ───────────────────────────── the Earth ─────────────────────────────

const ER = 0.62, EY = 0.72, LEAN = 0.3;
/**
 * `lon` = the longitude that looks at us; `spin` = turns without stopping (degrees a second, 18 when it is
 * `true`); `night` 0 … 1 = how dark the other half is; `sun` = where the light comes from (180, the left);
 * `mx`, `jp` = a pin on Mexico, on Japan; `ring` = an arrow that says which way it turns.
 */
const earth: PaperThing = {
  parts: [
    { build: g => rimCard(g, ER, [0, 0, 0]), mat: LIT, at: [0, EY, 0] },
    { build: g => g.ball(ER, { c: WHITE }, 40), mat: EARTH, at: [0, EY, 0] },
    { build: g => pin(g, -102, 23, ER, '#FFD23E'), mat: LIT, at: [0, EY, 0] },
    { build: g => pin(g, 138, 37, ER, '#FF6FB0'), mat: LIT, at: [0, EY, 0] },
    { build: g => shine(g, ER * 1.5, [0, 0, -0.03], '#6FB8FF', 0.55, ER * 0.9), mat: HALO, at: [0, EY, 0] },
    { build: g => { for (const s of [-1, 1]) { g.cyl(0.017, 0.017, 0.17, { at: [0, s * (ER + 0.07), 0], c: WHITE, glow: 0.4 }, 10); g.ball(0.036, { at: [0, s * (ER + 0.16), 0], c: '#FFD25E', glow: 0.5 }, 12); } }, mat: LIT, at: [0, EY, 0] },
    { build: g => arrowRound(g, ER * 1.24, '#FFE27A'), mat: LIT, at: [0, EY, 0] },
  ],
  move(p, t, o) {
    const to = num(o.lon, -100), spin = o.spin ? num(o.spin === true ? 18 : o.spin, 18) : 0;
    const { v, dt } = recall('earth', t, [to, num(o.night, 1), o.ring ? 1 : 0]);
    if (spin) v[0] = v[0]! - spin * dt;
    else { const d = around(v[0]! - to); v[0] = v[0]! - (d > 330 ? glide(0, d - 360, 3, dt) : glide(0, d, 1.5, dt, 80)); } // it only ever turns to the east
    v[1] = glide(v[1]!, num(o.night, 1), 2.2, dt); v[2] = glide(v[2]!, o.ring ? 1 : 0, 4, dt);
    turnTo(p[1]!, v[0]!, LEAN, way(num(o.sun, 180), dir), v[1]!);
    for (const i of [2, 3]) { p[i]!.rotation.order = 'ZYX'; p[i]!.rotation.copy(p[1]!.rotation); p[i]!.scale.setScalar(1); }
    p[2]!.visible = o.mx === true; p[3]!.visible = o.jp === true;
    p[5]!.rotation.z = -LEAN;
    p[6]!.visible = v[2]! > 0.03; p[6]!.rotation.order = 'ZYX'; p[6]!.rotation.set(0.12, Math.sin(t * 1.5) * 0.12 + 0.1, -LEAN); p[6]!.scale.setScalar(0.85 + 0.15 * v[2]!);
  },
};
/** An arrow that goes round the front of a ball, to the east. */
function arrowRound(g: Geo, r: number, c: string): void {
  const n = 26, a0 = 2.5, a1 = 0.72, P = (a: number, y: number, k = 1): V3 => [Math.cos(a) * r * k, y, Math.sin(a) * r * k];
  const strip = (w: number, col: string, k: number, ah: number, l: number): void => {
    const pts: V3[] = []; for (let i = 0; i <= n; i++) pts.push(P(a0 + ((a1 - a0) * i) / n, 0, k));
    g.blade(pts, () => w, 0.012, { c: col, glow: 0.7 }, n, [0, 1, 0]);
    g.blade([P(a1 + 0.02, 0, k), P(a1 - l * 0.5, 0, k), P(a1 - l, 0, k)], t => ah * (1 - t) + 0.002, 0.012, { c: col, glow: 0.7 }, 6, [0, 1, 0]);
  };
  strip(0.062, WHITE, 0.985, 0.15, 0.36); strip(0.04, c, 1.005, 0.115, 0.3);
}

// ───────────────────────────── the Sun ─────────────────────────────

const SR = 0.56, SY = 0.86;
const greatSun: PaperThing = {
  parts: [
    { build: g => { for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, tri = (e: number): [number, number][] => [[-0.115 - e, 0], [0.115 + e, 0], [0, 0.31 + e * 1.8]]; for (const [e, z, c] of [[0.02, -0.02, WHITE], [0, 0, i % 2 ? '#FF9C3A' : '#FFB648']] as const) g.extrude(tri(e), 0.014, { at: [Math.cos(a) * SR * 0.9, Math.sin(a) * SR * 0.9, z], rot: [0, 0, a - Math.PI / 2], c, glow: 0.6 }, 0); } }, mat: LIT, at: [0, SY, -0.12] },
    { build: g => { for (let i = 0; i < 14; i++) { const a = ((i + 0.5) / 14) * TAU; g.extrude([[-0.075, 0], [0.075, 0], [0, 0.19]], 0.014, { at: [Math.cos(a) * SR * 0.95, Math.sin(a) * SR * 0.95, 0], rot: [0, 0, a - Math.PI / 2], c: '#FFE27A', glow: 0.7 }, 0); } }, mat: LIT, at: [0, SY, -0.08] },
    { build: g => g.ball(SR, { c: WHITE }, 40), mat: SUN, at: [0, SY, 0] },
    { build: g => shine(g, SR * 1.62, [0, 0, 0.02], '#FFA83E', 0.5, SR * 0.8), mat: HALO, at: [0, SY, -0.2] },
  ],
  move(p, t) {
    const b = Math.sin(t * 1.3) * 0.025;
    p[0]!.rotation.set(-0.2, 0, t * 0.09); p[0]!.scale.setScalar(1 + b); p[1]!.rotation.set(-0.2, 0, -t * 0.07); p[1]!.scale.setScalar(1 - b);
    p[2]!.rotation.y = t * 0.06; p[3]!.scale.setScalar(1.02 + b * 1.6);
  },
};

// ───────────────────────────── the Moon ─────────────────────────────

const MR = 0.5, MY = 0.6;
/**
 * `phase` as we see it from Mexico: 0 new, 0.25 first quarter (its right half), 0.5 full, 0.75 last quarter;
 * or `sun`: where the light comes from (180 = the left, 270 = behind it: all dark). `go` = one phase after another,
 * at the pace of `moon_orbit`. `frame` = seen through a spyglass.
 */
const moonBall: PaperThing = {
  parts: [
    { build: (g, _c, o) => { if (!o?.frame) return; g.extrude(ringShape(MR * 1.42, MR * 1.1), 0.02, { at: [0, 0, -0.02], c: WHITE }, 0, 44); g.extrude(ringShape(MR * 1.36, MR * 1.14), 0.03, { c: { y: ['#E9A94A', '#FFD98A'] }, glow: 0.4 }, 0.006, 44); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; g.ball(1, { at: [Math.cos(a) * MR * 1.25, Math.sin(a) * MR * 1.25, 0.022], s: [0.018, 0.018, 0.008], c: '#A86A2E' }, 6); } }, mat: LIT, at: [0, MY, 0] },
    { build: (g, _c, o) => { if (o?.frame) g.extrude(circle(MR * 1.16), 0.01, { c: { y: ['#3A3C8E', '#23235E'] }, glow: 0.2 }, 0, 36); }, mat: LIT, at: [0, MY, -0.02] },
    { build: g => g.ball(MR, { c: WHITE }, 40), mat: MOON, at: [0, MY, 0] },
    { build: (g, _c, o) => { if (!o?.frame) shine(g, MR * 1.75, [0, 0, -0.05], '#FFE9B0', 0.42, MR * 0.8); }, mat: HALO, at: [0, MY, 0] },
  ],
  move(p, t, o) {
    const to = typeof o.sun === 'number' ? o.sun : num(o.phase, o.go ? 0 : 0.5) * 360 - 90, { v, dt } = recall('moon', t, [to]), d = around(to - v[0]!);
    v[0] = o.go ? v[0]! + 0.13 * 360 * dt : v[0]! + (d > 300 ? glide(0, d - 360, 3, dt) : glide(0, d, 1.6, dt, 70)); // it only ever goes forward
    turnTo(p[2]!, 0, 0.1, way(v[0]!, dir), 1);
    p[3]!.scale.setScalar(0.72 + 0.28 * clamp01(0.5 + 0.5 * dir.set(Math.cos((v[0]! * Math.PI) / 180), 0, Math.sin((v[0]! * Math.PI) / 180)).z));
    p[3]!.visible = Math.sin((v[0]! * Math.PI) / 180) > -0.97;
  },
};
const ringShape = (R: number, r: number): THREE.Shape => { const s = new THREE.Shape(); s.absarc(0, 0, R, 0, TAU, false); const h = new THREE.Path(); h.absarc(0, 0, r, 0, TAU, true); s.holes.push(h); return s; };

const OR = 1.28, OY = 1.0, OT = 0.62, OE = 0.36, OM = 0.17;
/** The Moon's way round the Earth, seen from above and in front, with the Sun on the left. `phase` = where it is (0 = towards the Sun); `go` = round and round. */
const moonOrbit: PaperThing = {
  parts: [
    { build: g => { const n = 44; for (let i = 0; i < n; i++) if (i % 2 === 0) { const a = (i / n) * TAU, b = ((i + 1) / n) * TAU; g.tube([[Math.cos(a) * OR, 0, Math.sin(a) * OR], [Math.cos((a + b) / 2) * OR * 1.003, 0, Math.sin((a + b) / 2) * OR * 1.003], [Math.cos(b) * OR, 0, Math.sin(b) * OR]], 0.013, { c: '#FFF1C6', glow: 0.8 }, 3, 5); } }, mat: LIT, at: [0, OY, 0] },
    { build: g => { rimCard(g, OE, [0, 0, 0], 0.03); }, mat: LIT, at: [0, OY, 0] },
    { build: g => g.ball(OE, { c: WHITE }, 40), mat: EARTH, at: [0, OY, 0] },
    { build: g => g.ball(OM, { c: WHITE }, 30), mat: MOON_SMALL },
    { build: g => shine(g, OM * 2.1, [0, 0, 0], '#FFE9B0', 0.5, OM * 0.7), mat: HALO },
    { build: g => { for (let i = 0; i < 3; i++) for (const y of [-0.2, 0, 0.2]) g.extrude(band([[i * 0.3 + (y ? 0 : 0.12), y], [i * 0.3 + 0.07 + (y ? 0 : 0.12), y], [i * 0.3 + 0.14 + (y ? 0 : 0.12), y]], u => 0.017 * Math.sin(Math.PI * Math.min(0.97, u + 0.06)), 8), 0.01, { c: '#FFE27A', glow: 0.9 }, 0); }, mat: LIT, at: [-1.42, OY, -0.05] },
  ],
  move(p, t, o) {
    const to = num(o.phase, 0), { v, dt } = recall('orbit', t, [to]);
    if (o.go) v[0] = v[0]! + 0.13 * dt;
    else { const d = (((to - v[0]!) % 1) + 1) % 1; v[0] = v[0]! + (d > 0.93 ? glide(0, d - 1, 3, dt) : stride(0, d, 0.2, dt)); }
    const a = v[0]! * TAU, x = -Math.cos(a) * OR, zz = Math.sin(a) * OR;
    p[0]!.rotation.x = OT;
    turnTo(p[2]!, -100 - t * 14, 0.3, way(180, dir), 1);
    p[3]!.position.set(x, OY - zz * Math.sin(OT), zz * Math.cos(OT)); p[4]!.position.copy(p[3]!.position); p[4]!.position.z -= 0.04;
    p[3]!.rotation.set(0, Math.atan2(zz, -x), 0); // always the same face to the Earth
    const m = (p[3] as THREE.Mesh).material as typeof MOON_SMALL; m.userData.sun.set(-1, 0, 0).applyQuaternion(p[3]!.quaternion.clone().invert()); m.userData.night.value = 1;
    p[5]!.position.x = -1.42 + ((t * 0.22) % 0.3);
  },
};

export const BODY_PROPS: Record<string, PaperThing> = { film_earth: earth, film_sun: greatSun, film_moon: moonBall, moon_orbit: moonOrbit };
