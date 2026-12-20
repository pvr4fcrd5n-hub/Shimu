/**
 * Showpieces: the big toys of the high shop tiers (levels 15 and 20). The only furniture with moving
 * parts: the fish swim and the carousel turns (`dyn`, created per placed piece and freed with it).
 * Same toy look as the rest: plump, bevelled, one hero detail. Front = +z, the footprint is w x d
 * cells of 0.5. A thumbnail shows the moving part as it starts (t = 0), so it is built in place.
 */
import * as THREE from 'three';
import { Geo, type Paint } from '../../kit/geo';
import { MAT, softMaterial } from '../../kit/material';
import { mix, type ColorLike } from '../../kit/palette';
import { defineModels, type Dyn, type Model, type Params } from '../types';
import { CREAM, GOLD, INK, TAU, bead, colorP, grad, grad2, lbox, lighten, pbox, shade, starfish, wedge } from '../props/common';
import { BLUSH, ball, cbox, heart5, star5 } from './small_parts';

const PI = Math.PI;

/** Tinted see-through glass (one shared material: the pieces only own their geometry). */
let glassMat: THREE.Material | null = null;
const glass = (): THREE.Material => (glassMat ??= softMaterial({ wrap: 0.5, transparent: true, opacity: 0.3, depthWrite: false }));

// ───────────────────────────── aquarium ─────────────────────────────

/** One plump fish, nose toward +x, about 0.11 long. */
function fishGeo(c: ColorLike, fin: ColorLike): THREE.BufferGeometry {
  const g = new Geo();
  bead(g, { s: [0.052, 0.04, 0.027], c: { y: [shade(c, 0.12), lighten(c, 0.22)] }, glow: 0.3 }, 9, 6);
  // tail fan and fins
  g.cone(0.04, 0.055, { at: [-0.068, 0, 0], rot: [0, 0, -PI / 2], s: [1, 1, 0.3], c: lighten(fin, 0.1), glow: 0.3 }, 5);
  bead(g, { at: [-0.004, 0.044, 0], rot: [0, 0, -0.35], s: [0.026, 0.02, 0.008], c: lighten(fin, 0.18), glow: 0.3 }, 5, 3);
  bead(g, { at: [0.004, -0.03, 0], rot: [0, 0, 0.5], s: [0.016, 0.012, 0.007], c: lighten(fin, 0.18), glow: 0.3 }, 5, 3);
  // a pale belly stripe, eyes on both sides, blush
  bead(g, { at: [0.0, -0.008, 0], s: [0.03, 0.024, 0.0285], c: lighten(c, 0.5), glow: 0.3 }, 7, 4);
  for (const z of [-1, 1]) {
    bead(g, { at: [0.03, 0.01, z * 0.021], s: [0.0095, 0.0115, 0.007], c: INK }, 5, 4);
    bead(g, { at: [0.032, 0.014, z * 0.0265], s: [0.0035, 0.0035, 0.003], c: '#FFFFFF' }, 4, 3);
    bead(g, { at: [0.016, -0.008, z * 0.0245], s: [0.009, 0.006, 0.004], c: BLUSH }, 4, 3);
  }
  return g.build();
}

/**
 * Aquarium on a plump cabinet: a real see-through tank with sand, seaweed, a coral and three fish
 * that swim from side to side while bubbles rise. c0 cabinet, c1 water, c2 fish.
 */
function aquarium(p: Params): Model {
  const wood = colorP(p, 'c0', '#FFF6E4'), water = colorP(p, 'c1', '#6FD3D8'), fish = colorP(p, 'c2', '#FFAA5C');
  const h = new Geo(), s = new Geo();
  const frame = lighten(wood, 0.35);

  // ── cabinet: feet, body, two doors with round knobs, top slab ──
  for (const x of [-0.38, 0.38]) for (const z of [-0.13, 0.13]) h.cyl(0.04, 0.046, 0.06, { at: [x, 0.03, z], c: grad(shade(wood, 0.12), 0.2) }, 8);
  lbox(h, 0.9, 0.32, 0.38, { at: [0, 0.21, 0], c: grad2(wood, 0.2, 0.06) }, 0.06);
  for (const x of [-0.215, 0.215]) {
    const sx = Math.sign(x);
    lbox(h, 0.39, 0.23, 0.03, { at: [x, 0.205, 0.182], c: grad2(lighten(wood, 0.12), 0.08, 0.08) }, 0.014);
    lbox(h, 0.31, 0.16, 0.012, { at: [x, 0.205, 0.196], c: grad2(shade(wood, 0.07), 0.05, 0.04) }, 0.005);
    ball(h, 0.021, { at: [x - sx * 0.172, 0.215, 0.203], c: GOLD }, 7, 5);
    // a little fish pressed on each door, nose toward the middle
    bead(h, { at: [x + sx * 0.012, 0.203, 0.202], s: [0.045, 0.029, 0.005], c: lighten(water, 0.12) }, 8, 4);
    h.cone(0.03, 0.04, { at: [x + sx * 0.068, 0.203, 0.202], rot: [0, 0, sx * PI / 2], s: [1, 1, 0.14], c: lighten(water, 0.12) }, 4);
    bead(h, { at: [x - sx * 0.012, 0.21, 0.207], s: [0.006, 0.006, 0.003], c: INK }, 4, 3);
  }
  lbox(h, 0.94, 0.05, 0.42, { at: [0, 0.385, 0], c: grad2(lighten(wood, 0.16), 0.08, 0.1) }, 0.02);

  // ── tank: tray, corner posts, top rails, the water wall at the back ──
  const Y0 = 0.41, Y1 = 0.83, HX = 0.42, HZ = 0.16;
  lbox(h, 0.88, 0.05, 0.36, { at: [0, Y0 + 0.015, 0], c: grad2(frame, 0.12, 0.05) }, 0.02);
  for (const x of [-HX, HX]) for (const z of [-HZ, HZ]) h.cyl(0.017, 0.017, Y1 - Y0, { at: [x, (Y0 + Y1) / 2, z], c: frame }, 6);
  for (const z of [-HZ, HZ]) lbox(h, 0.88, 0.036, 0.04, { at: [0, Y1, z], c: grad2(frame, 0.1, 0.05) }, 0.014);
  for (const x of [-HX, HX]) lbox(h, 0.04, 0.036, 0.36, { at: [x, Y1, 0], c: grad2(frame, 0.1, 0.05) }, 0.014);
  const deep = mix(water, '#7B62B8', 0.38), pale = lighten(water, 0.42);
  pbox(h, 0.83, Y1 - Y0 - 0.03, 0.012, { at: [0, (Y0 + Y1) / 2 + 0.01, -HZ + 0.004], c: { y: [deep, pale] }, glow: 0.45 });
  // light rays painted on the back wall
  for (const [x, w, a] of [[-0.2, 0.05, 0.2], [0.02, 0.035, 0.16], [0.24, 0.06, 0.22]] as const) {
    pbox(h, w, 0.36, 0.004, { at: [x, 0.635, -HZ + 0.012], rot: [0, 0, a], c: { y: [mix(deep, pale, 0.35), lighten(pale, 0.3)] }, glow: 0.45 });
  }

  // ── sand bed, pebbles, a starfish and a little shell ──
  const sand = '#FFE9B8';
  lbox(h, 0.83, 0.035, 0.31, { at: [0, Y0 + 0.045, 0], c: grad2(sand, 0.1, 0.05) }, 0.012);
  for (const [x, z, r] of [[-0.24, -0.04, 0.09], [0.1, 0.03, 0.11], [0.3, -0.05, 0.07]] as const) {
    bead(h, { at: [x, Y0 + 0.055, z], s: [r, 0.022, r * 0.7], c: lighten(sand, 0.1) }, 8, 4);
  }
  for (const [x, z, r, c] of [[-0.06, 0.08, 0.022, '#C9B4F4'], [0.02, 0.1, 0.016, '#FF9CC0'], [-0.34, 0.07, 0.018, '#A8DDF5'], [0.36, 0.07, 0.02, '#FFFFFF']] as const) {
    ball(h, r, { at: [x, Y0 + 0.07, z], s: [1, 0.7, 1], c }, 6, 4);
  }
  starfish(h, [-0.17, Y0 + 0.068, 0.07], 0.045, '#FF9E8A', 0.4);

  // ── seaweed (soft): two bunches of wavy blades at the back corners ──
  const blade = (x: number, z: number, len: number, lean: number, c: string): void => {
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push([x + lean * t * t + Math.sin(t * 5 + x * 9) * 0.014, Y0 + 0.055 + len * t, z]); }
    s.taper(pts, t => 0.02 * (1 - t * 0.75), { c: { y: [shade(c, 0.2), lighten(c, 0.2)] }, glow: 0.3 }, 5, 5);
  };
  blade(-0.34, -0.09, 0.3, 0.04, '#4FAE7B'); blade(-0.29, -0.11, 0.22, -0.03, '#7FD494'); blade(-0.37, -0.06, 0.16, 0.02, '#7FD494');
  blade(0.33, -0.1, 0.26, -0.05, '#4FAE7B'); blade(0.37, -0.07, 0.17, 0.02, '#7FD494');

  // ── a coral: chubby pink branches ──
  const coral = '#FF8FA8';
  for (const [dx, dy, a, len] of [[0, 0, 0, 0.12], [-0.03, 0.02, 0.6, 0.09], [0.035, 0.02, -0.55, 0.1], [0.012, 0.07, -0.25, 0.07]] as const) {
    s.capsule(0.017, len, { at: [0.2 + dx - Math.sin(a) * len * 0.5, Y0 + 0.075 + dy + Math.cos(a) * len * 0.5, -0.07], rot: [0, 0, a], c: { y: [shade(coral, 0.15), lighten(coral, 0.3)] }, glow: 0.3 }, 6);
  }

  const dyn = (): Dyn => {
    const grp = new THREE.Group();
    // glass: front and sides, and the water surface seen from above
    const gg = new Geo();
    const tint = lighten(water, 0.55);
    gg.quad(0.83, Y1 - Y0 - 0.02, { at: [0, (Y0 + Y1) / 2, HZ], c: { y: [lighten(water, 0.3), tint] } });
    for (const sx of [-1, 1]) gg.quad(HZ * 2, Y1 - Y0 - 0.02, { at: [sx * HX, (Y0 + Y1) / 2, 0], rot: [0, sx * PI / 2, 0], c: { y: [lighten(water, 0.3), tint] } });
    gg.quad(0.83, HZ * 2 - 0.01, { at: [0, Y1 - 0.035, 0], rot: [-PI / 2, 0, 0], c: lighten(water, 0.7) });
    // sheen: two slanted streaks on the front glass (drawn twice so they read on the tint)
    for (const dz of [0.002, 0.004]) {
      gg.quad(0.03, 0.2, { at: [-0.29, 0.69, HZ + dz], rot: [0, 0, -0.6], c: '#FFFFFF' });
      gg.quad(0.016, 0.1, { at: [-0.225, 0.725, HZ + dz], rot: [0, 0, -0.6], c: '#FFFFFF' });
    }
    const pane = new THREE.Mesh(gg.build(), glass());
    pane.renderOrder = 2;
    grp.add(pane);

    // three fish: [colour, fin, y, z, reach, speed, phase, size]
    const second = mix(fish, '#FFE27A', 0.55), third = mix(fish, '#FF9CC0', 0.6);
    const school: [ColorLike, ColorLike, number, number, number, number, number, number][] = [
      [fish, lighten(fish, 0.25), 0.665, 0.03, 0.25, 0.42, 0.5, 1.15],
      [second, fish, 0.565, -0.06, 0.28, 0.33, 3.74, 0.95],
      [third, lighten(third, 0.2), 0.735, 0.085, 0.2, 0.5, 6.0, 0.72],
    ];
    const fishes = school.map(([c, fin, y, z, reach, speed, ph, size]) => {
      const m = new THREE.Mesh(fishGeo(c, fin), MAT.soft);
      m.scale.setScalar(size);
      m.position.set(Math.sin(ph) * reach, y, z);
      m.rotation.y = Math.cos(ph) >= 0 ? 0 : PI;
      grp.add(m);
      return { m, y, reach, speed, ph };
    });

    // bubbles from the coral
    const bg = new Geo();
    ball(bg, 0.012, { c: { y: [lighten(water, 0.6), '#FFFFFF'] }, glow: 0.6 }, 6, 4);
    const bubbleGeo = bg.build();
    const bubbles = [0, 1, 2, 3, 4].map(i => {
      const m = new THREE.Mesh(bubbleGeo, MAT.soft);
      grp.add(m);
      return { m, ph: i / 5 };
    });
    const rise = (t: number): void => {
      for (const b of bubbles) {
        const u = (t * 0.22 + b.ph) % 1;
        b.m.position.set(0.215 + Math.sin(u * 9 + b.ph * 20) * 0.014, Y0 + 0.2 + u * (Y1 - Y0 - 0.25), -0.045 + b.ph * 0.05);
        b.m.scale.setScalar((0.55 + u * 0.75) * Math.min(1, (1 - u) * 8));
      }
    };
    rise(0);

    return {
      obj: grp,
      update: (_dt, t) => {
        for (const f of fishes) {
          const a = t * f.speed + f.ph;
          const dir = Math.max(-1, Math.min(1, Math.cos(a) * 5)); // +1 swimming toward +x, −1 back; turns through the front
          f.m.position.x = Math.sin(a) * f.reach;
          f.m.position.y = f.y + Math.sin(t * 0.9 + f.ph * 3) * 0.014;
          f.m.rotation.y = (1 - dir) * 0.5 * PI + Math.sin(t * 5 + f.ph) * 0.16;
        }
        rise(t);
      },
    };
  };

  return { hard: h, soft: s, dyn, thumb: { y: 0.44, zoom: 1.12, yaw: 0.42 } };
}

// ───────────────────────────── carousel ─────────────────────────────

/** A toy pony on its pole, nose toward +x, the pole through the origin. */
function ponyGeo(body: ColorLike, mane: ColorLike, saddle: ColorLike): THREE.BufferGeometry {
  const g = new Geo();
  const coat: Paint = { y: [shade(body, 0.14), lighten(body, 0.1)] };
  // legs first (a little gallop: front legs forward, back legs back), hooves
  for (const [hx, phi, z] of [[0.052, 0.38, 0.03], [0.06, 0.16, -0.03], [-0.052, -0.38, 0.03], [-0.06, -0.16, -0.03]] as const) {
    const L = 0.088, dx = Math.sin(phi), dy = -Math.cos(phi);
    g.cyl(0.021, 0.019, L, { at: [hx + dx * L * 0.5, -0.034 + dy * L * 0.5, z], rot: [0, 0, phi], c: coat }, 6);
    bead(g, { at: [hx + dx * (L + 0.004), -0.034 + dy * (L + 0.004), z], rot: [0, 0, phi], s: [0.024, 0.015, 0.022], c: mane }, 6, 4);
  }
  // body, neck, head, snout
  bead(g, { s: [0.1, 0.066, 0.06], c: coat }, 9, 6);
  bead(g, { at: [0.078, 0.058, 0], rot: [0, 0, -0.6], s: [0.04, 0.068, 0.044], c: coat }, 7, 5);
  bead(g, { at: [0.112, 0.118, 0], s: [0.054, 0.046, 0.046], c: coat }, 8, 6);
  bead(g, { at: [0.152, 0.102, 0], rot: [0, 0, -0.25], s: [0.034, 0.027, 0.031], c: lighten(body, 0.2) }, 7, 5);
  for (const z of [-1, 1]) {
    bead(g, { at: [0.1, 0.165, z * 0.024], rot: [z * 0.25, 0, -0.15], s: [0.013, 0.024, 0.011], c: coat }, 5, 4);
    bead(g, { at: [0.128, 0.128, z * 0.041], s: [0.008, 0.011, 0.006], c: INK }, 5, 4);
    bead(g, { at: [0.118, 0.1, z * 0.0445], s: [0.011, 0.007, 0.004], c: BLUSH }, 4, 3);
  }
  // mane, forelock and tail
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    ball(g, 0.024 - t * 0.004, { at: [0.085 - t * 0.075, 0.15 - t * 0.085, 0], s: [0.85, 1, 0.75], c: { y: [shade(mane, 0.15), lighten(mane, 0.2)] } }, 6, 4);
  }
  ball(g, 0.02, { at: [0.125, 0.165, 0], c: lighten(mane, 0.15) }, 6, 4);
  for (const [dx, dy, r] of [[-0.105, 0.02, 0.03], [-0.132, -0.015, 0.026], [-0.146, -0.055, 0.021]] as const) {
    ball(g, r, { at: [dx, dy, 0], s: [0.85, 1.1, 0.8], c: { y: [shade(mane, 0.15), lighten(mane, 0.15)] } }, 6, 4);
  }
  // saddle with a heart on each side
  cbox(g, 0.085, 0.03, 0.124, { at: [-0.005, 0.058, 0], c: grad2(saddle, 0.12, 0.18) }, 0.012);
  heart5(g, 0.036, 0.008, { at: [-0.005, 0.03, 0.062], c: lighten(saddle, 0.55) });
  heart5(g, 0.036, 0.008, { at: [-0.005, 0.03, -0.062], rot: [0, PI, 0], c: lighten(saddle, 0.55) });
  return g.build();
}

/**
 * Toy carousel: a striped tent roof with a scalloped edge and a glowing star, a round platform with
 * little lights, and four ponies that go round and up and down. c0 roof, c1 platform, c2 saddles.
 */
function carousel(p: Params): Model {
  const roof = colorP(p, 'c0', '#FF9CC0'), base = colorP(p, 'c1', '#A8DDF5'), saddle = colorP(p, 'c2', '#FFE27A');
  const h = new Geo(), s = new Geo();
  const R = 0.455;

  // ── platform: plinth, deck, a ring of little lights ──
  h.cyl(R, R - 0.012, 0.05, { at: [0, 0.025, 0], c: grad(shade(base, 0.1), 0.18) }, 24);
  h.cyl(R - 0.03, R - 0.03, 0.05, { at: [0, 0.07, 0], c: grad2(base, 0.1, 0.12) }, 24);
  h.disc(R - 0.085, { at: [0, 0.0955, 0], c: lighten(base, 0.3) }, 24);
  h.ring(R - 0.058, 0.012, { at: [0, 0.094, 0], c: GOLD }, 28, 5);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ball(h, 0.021, { at: [Math.sin(a) * (R - 0.004), 0.058, Math.cos(a) * (R - 0.004)], c: i % 2 ? '#FFF6C8' : lighten(roof, 0.35), glow: 1.5 }, 6, 4);
  }

  // ── centre post: candy stripes, collars, a mirror band ──
  const POST = 0.065, TOP = 0.84;
  for (let i = 0; i < 6; i++) {
    const y0 = 0.095 + (i * (TOP - 0.095)) / 6, hh = (TOP - 0.095) / 6;
    h.cyl(POST, POST, hh, { at: [0, y0 + hh / 2, 0], c: i % 2 ? grad(CREAM, 0.08) : grad2(roof, 0.08, 0.12) }, 12);
  }
  h.cyl(POST + 0.03, POST + 0.045, 0.045, { at: [0, 0.118, 0], c: GOLD }, 12);
  h.cyl(POST + 0.045, POST + 0.02, 0.05, { at: [0, TOP - 0.02, 0], c: GOLD }, 12);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.26;
    star5(h, 0.024, 0.008, { at: [Math.sin(a) * (POST + 0.003), 0.47, Math.cos(a) * (POST + 0.003)], rot: [0, a, 0], c: '#FFF6C8', glow: 1.2 });
  }

  // ── roof: twelve gores in two colours, a soft underside, a gold rim ──
  const RIM = 0.86, PEAK = 1.085, N = 12;
  for (let i = 0; i < N; i++) {
    const c = i % 2 ? CREAM : roof;
    wedge(h, 0.035, R + 0.012, PEAK - RIM, (i / N) * TAU, TAU / N, { at: [0, (RIM + PEAK) / 2, 0], c: { y: [shade(c, 0.1), lighten(c, 0.1)] } }, 2);
  }
  h.add(new THREE.CircleGeometry(R + 0.008, 24).rotateX(PI / 2), { at: [0, RIM + 0.001, 0], c: mix(roof, '#7B62B8', 0.3) });
  h.ring(R + 0.012, 0.016, { at: [0, RIM, 0], c: GOLD }, 28, 5);
  // scalloped edge (soft): a half round of cloth under each gore, colours swapped, a tiny light between
  const scallop = new THREE.Shape();
  scallop.moveTo(-0.112, 0);
  scallop.absellipse(0, 0, 0.112, 0.078, PI, TAU, false);
  scallop.lineTo(-0.112, 0);
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * TAU, c = i % 2 ? roof : CREAM;
    s.extrude(scallop, 0.018, { at: [Math.sin(a) * (R + 0.004), RIM - 0.004, Math.cos(a) * (R + 0.004)], rot: [0, a, 0], c: { y: [lighten(c, 0.06), shade(c, 0.08)] } }, 0.006, 5);
    const b = (i / N) * TAU;
    ball(h, 0.017, { at: [Math.sin(b) * (R + 0.02), RIM - 0.012, Math.cos(b) * (R + 0.02)], c: '#FFF6C8', glow: 1.5 }, 6, 4);
  }
  // crown: a little dome, a ball and a glowing star
  h.dome(0.06, { at: [0, PEAK - 0.025, 0], c: GOLD }, 10, false);
  ball(h, 0.03, { at: [0, PEAK + 0.045, 0], c: lighten(roof, 0.2) }, 8, 6);
  star5(h, 0.062, 0.022, { at: [0, PEAK + 0.115, 0], c: { y: ['#FFD25E', '#FFF2B0'] }, glow: 1.7 });

  const dyn = (): Dyn => {
    const grp = new THREE.Group();
    const ring = 0.285;
    // poles: gold, with a little ball where the pony holds on
    const pg = new Geo();
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + TAU / 8;
      pg.cyl(0.0095, 0.0095, RIM - 0.095, { at: [Math.sin(a) * ring, (RIM + 0.095) / 2, Math.cos(a) * ring], c: { y: [shade(GOLD, 0.1), lighten(GOLD, 0.25)] } }, 6);
    }
    const poles = new THREE.Mesh(pg.build(), MAT.solid);
    poles.castShadow = true;
    grp.add(poles);
    // ponies: cream and a soft tint of the platform, saddles in the saddle colour and the roof colour
    const coats = [CREAM, mix(CREAM, base, 0.35)], manes = [roof, lighten(saddle, 0.05)], saddles = [saddle, roof];
    const geos = [0, 1].map(k => ponyGeo(coats[k]!, manes[k]!, saddles[k]!));
    const MID = 0.41, BOB = 0.045;
    const ponies = [0, 1, 2, 3].map(i => {
      const a = (i / 4) * TAU + TAU / 8;
      const m = new THREE.Mesh(geos[i % 2]!, MAT.soft);
      m.castShadow = true;
      m.scale.setScalar(1.3);
      m.rotation.y = a;
      m.position.set(Math.sin(a) * ring, MID + Math.sin(i * PI) * BOB, Math.cos(a) * ring);
      grp.add(m);
      return m;
    });
    return {
      obj: grp,
      update: (_dt, t) => {
        grp.rotation.y = t * 0.42;
        for (let i = 0; i < 4; i++) ponies[i]!.position.y = MID + Math.sin(t * 1.7 + i * PI) * BOB;
      },
    };
  };

  return { hard: h, soft: s, dyn, thumb: { y: 0.56, zoom: 1.08 } };
}

defineModels({
  fu_aquarium: aquarium,
  fu_carousel: carousel,
});
