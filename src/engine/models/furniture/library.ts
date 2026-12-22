/** The library's prizes for the casita: a lamp that is an open book, and the Moon Mirror of the Cuentos de Lunaria. */
import * as THREE from 'three';
import { Geo } from '../../kit/geo';
import { CY, RX, RY, frame, moons, plates } from '../../library/lunaria/mirrorShapes';
import { MAT } from '../../kit/material';
import { TAU } from '../../kit/math';
import { defineModels, type Model, type Params } from '../types';
import { GOLD, colorP, grad2, lighten, mix, shade } from '../props/common';

/** Story lamp, 1 × 1 cells, 0.5 tall: a thick open book, a moon on a gold stem and stars that go round it. c0 cover, c1 light. */
function bookLamp(p: Params): Model {
  const cover = colorP(p, 'c0', '#7C62C8'), light = colorP(p, 'c1', '#FFE9A0');
  const h = new Geo(), s = new Geo(), lift = 0.17;
  // the pages are warm and bright in the middle, where the light comes out
  const inner = new THREE.Color(lighten(light, 0.35)), outer = new THREE.Color(mix('#F3DDB4', light, 0.4)), out = new THREE.Color();
  // two covers and two fans of pages that open like a flower; the page edges are gold
  for (const m of [-1, 1]) {
    h.box(0.235, 0.02, 0.3, { at: [m * 0.117, 0.028, 0], rot: [0, 0, m * lift], c: grad2(cover, 0.22, 0.1) }, 0.009);
    for (const z of [-1, 1]) h.star(0.02, 0.01, { at: [m * 0.212, 0.057, z * 0.128], rot: [-Math.PI / 2, 0, 0], c: GOLD });
    for (let i = 0; i < 5; i++) {
      const a = lift + 0.05 + i * 0.13, L = 0.205 - i * 0.008;
      s.box(L, 0.012, 0.268, { at: [m * Math.cos(a) * L * 0.5, 0.04 + Math.sin(a) * L * 0.5 + i * 0.003, 0], rot: [0, 0, m * a], c: { fn: q => out.copy(inner).lerp(outer, Math.min(1, Math.max(0, 0.5 + (m * q.x) / L))) }, glow: 0.22 + i * 0.05 }, 0.004);
    }
  }
  h.capsule(0.016, 0.3, { at: [0, 0.022, 0], rot: [Math.PI / 2, 0, 0], c: shade(cover, 0.24) }, 8);
  // a ribbon that hangs out of the front
  h.taper([[0.03, 0.05, 0.12], [0.035, 0.035, 0.17], [0.05, 0.008, 0.2]], () => 0.009, { c: '#FF7F9E' }, 8, 5);
  // the stem and the moon
  h.taper([[0, 0.05, 0], [0.012, 0.14, 0], [0, 0.25, 0]], u => 0.011 - u * 0.004, { c: GOLD }, 10, 6);
  const moon = new THREE.Shape(), a = 0.7, R = 0.1, kx = 0.055, r2 = Math.hypot(R * Math.cos(a) - kx, R * Math.sin(a)), b = Math.atan2(R * Math.sin(a), R * Math.cos(a) - kx);
  moon.absarc(0, 0, R, a, TAU - a, false); moon.absarc(kx, 0, r2, -b, b, true);
  s.extrude(moon, 0.04, { at: [-0.01, 0.35, 0], rot: [0, 0, 0.35], c: { y: [mix(light, '#FFC27A', 0.4), lighten(light, 0.35)] }, glow: 0.85 }, 0.014, 14);
  return {
    hard: h, soft: s, thumb: { y: 0.22 },
    dyn: () => {
      const grp = new THREE.Group(), g = new Geo();
      g.star(0.032, 0.02, { c: lighten(light, 0.3), glow: 0.95 });
      const geo = g.build();
      const stars = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(geo, MAT.lit); m.castShadow = false; grp.add(m); return m; });
      const update = (_dt: number, t: number): void => stars.forEach((m, i) => {
        const q = t * 0.45 + (i / 4) * TAU, y = 0.24 + ((t * 0.05 + i * 0.27) % 1) * 0.2;
        m.position.set(Math.sin(q) * 0.15, y, Math.cos(q) * 0.13);
        m.rotation.set(0, q + Math.sin(t + i) * 0.4, Math.sin(t * 1.3 + i) * 0.3);
        m.scale.setScalar(0.75 + 0.3 * Math.sin(t * 1.7 + i * 2.1));
      });
      update(0, 0.6);
      return { obj: grp, update };
    },
  };
}

/** The Moon Mirror, 2 × 1 cells, 1.3 tall, with its seven moons. c0 silver, c1 glass. Every now and then the glass moves like a pond. */
function moonMirror(p: Params): Model {
  const silver = colorP(p, 'c0', '#D9DAF0'), water = colorP(p, 'c1', '#8FB4EC'), K = 0.94;
  const h = new Geo(), s = new Geo(), a = new Geo(), b = new Geo();
  frame(a, silver); plates(a, 7, silver);
  moons(b, 7, { foxes: true });
  const deep = new THREE.Color(shade(water, 0.12)), top = new THREE.Color(lighten(water, 0.62)), out = new THREE.Color(), white = new THREE.Color('#FFFFFF');
  b.add(new THREE.RingGeometry(0.0001, 1, 48, 12), { at: [0, CY, 0.022], s: [RX + 0.004, RY + 0.004, 1], glow: 0.35, c: { fn: q => {
    const u = Math.min(1, Math.max(0, (q.y + q.x * 0.4 + 1) / 2)), w = Math.abs(q.x * 0.8 + q.y * 0.6 - 0.18); // a slanted gleam across the glass
    return out.copy(deep).lerp(top, u).lerp(white, w < 0.14 ? 0.6 : w < 0.2 ? 0.25 : 0);
  } } });
  h.merge(a, { s: K }); s.merge(b, { s: K });
  return {
    hard: h, soft: s, thumb: { y: 0.66 },
    dyn: () => {
      const grp = new THREE.Group(), ring = new Geo(), star = new Geo();
      ring.add(new THREE.TorusGeometry(1, 0.05, 5, 40), { c: '#F3F0FF', glow: 0.7 });
      star.star(0.03, 0.012, { c: '#FFF3C0', glow: 0.95 });
      const rg = ring.build(), sg = star.build();
      const make = (g: THREE.BufferGeometry): THREE.Mesh => { const m = new THREE.Mesh(g, MAT.lit); m.castShadow = false; m.visible = false; grp.add(m); return m; };
      const rings = [0, 1, 2].map(() => make(rg)), stars = [0, 1, 2, 3, 4].map(() => make(sg));
      grp.position.set(0, CY * K, 0.03 * K);
      const update = (_dt: number, t: number): void => {
        const u = (t % 13) / 4.5; // it wakes for a few seconds and goes back to sleep
        rings.forEach((m, i) => { const k = u * 1.5 - i * 0.28; m.visible = k > 0.02 && k < 1; if (m.visible) m.scale.set(RX * K * k * 0.94, RY * K * k * 0.94, Math.max(0.03, 0.22 * (1 - k))); });
        stars.forEach((m, i) => { const k = u * 1.3 - 0.15 - i * 0.09, q = i * 2.4; m.visible = k > 0 && k < 1; if (m.visible) { m.position.set(Math.sin(q) * RX * (0.2 + k * 0.45), Math.cos(q) * RY * (0.2 + k * 0.45), 0.03 + k * 0.12); m.rotation.z = t + i; m.scale.setScalar(Math.sin(k * Math.PI)); } });
      };
      update(0, 2.2);
      return { obj: grp, update };
    },
  };
}

defineModels({ fu_book_lamp: bookLamp, fu_moon_mirror: moonMirror });
