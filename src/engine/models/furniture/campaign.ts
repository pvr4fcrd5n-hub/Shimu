/** The prizes of "El secreto del Faro": the little lanterns of the seven colours, the lamp that snores and a lighthouse with its cloud. */
import * as THREE from 'three';
import { Geo } from '../../kit/geo';
import { MAT } from '../../kit/material';
import { TAU } from '../../kit/math';
import { defineModels, type Model, type Params } from '../types';
import { CREAM, GOLD, INK, colorP, grad2, lighten, mix, shade } from '../props/common';

/** Table lantern, 1 × 1 cells, 0.44 tall: a colour asleep in a round glass, between four curved bars. c0 metal, c1 glass. */
function lantern(p: Params): Model {
  const metal = colorP(p, 'c0', '#F3E3C8'), glass = colorP(p, 'c1', '#F2636B');
  const h = new Geo(), s = new Geo(), m = grad2(metal, 0.2, 0.15);
  h.turned([[0, 0], [0.12, 0.002], [0.132, 0.02], [0.118, 0.045], [0.09, 0.056], [0, 0.058]], { c: m }, 24, 3);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; h.ball(0.02, { at: [Math.sin(a) * 0.105, 0.012, Math.cos(a) * 0.105], c: shade(metal, 0.12) }, 8); }
  // the light: brightest in its heart, like a drop of the colour
  const deep = new THREE.Color(shade(glass, 0.06)), top = new THREE.Color(lighten(glass, 0.5)), out = new THREE.Color();
  s.ball(1, { at: [0, 0.163, 0], s: [0.112, 0.108, 0.112], glow: 0.72, c: { fn: q => out.copy(deep).lerp(top, Math.pow(Math.max(0, q.y * 0.5 + 0.5 + q.z * 0.16), 1.6)) } }, 22);
  s.ball(1, { at: [-0.042, 0.215, 0.088], rot: [-0.5, -0.4, 0.5], s: [0.026, 0.014, 0.006], c: '#FFFFFF', glow: 0.8 }, 8);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + TAU / 8, x = Math.sin(a), z = Math.cos(a);
    h.tube([[x * 0.09, 0.05, z * 0.09], [x * 0.125, 0.11, z * 0.125], [x * 0.125, 0.215, z * 0.125], [x * 0.085, 0.278, z * 0.085]], 0.0075, { c: m }, 12, 6);
  }
  // a hat with a wavy edge, a knob and the ring to carry it
  h.turned([[0.128, 0.268], [0.132, 0.282], [0.1, 0.305], [0.05, 0.338], [0.03, 0.35], [0, 0.354]], { c: m }, 24, 3);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; h.ball(0.0165, { at: [Math.sin(a) * 0.123, 0.274, Math.cos(a) * 0.123], c: mix(metal, glass, 0.45) }, 7); }
  h.ball(0.022, { at: [0, 0.36, 0], c: mix(metal, glass, 0.6) }, 10);
  h.hoop(0.04, 0.007, { at: [0, 0.405, 0], c: m }, 20, 6);
  return { hard: h, soft: s, thumb: { y: 0.2 } };
}

/** The lamp that snored, 1 × 1 cells, 0.5 tall: a round sleepy light under a nightcap. c0 light, c1 cap, c2 base. It breathes. */
function sleepyLamp(p: Params): Model {
  const light = colorP(p, 'c0', '#FFB26B'), cap = colorP(p, 'c1', '#8E7BD0'), base = colorP(p, 'c2', '#FFF0D6');
  const h = new Geo(), wood = grad2(base, 0.18, 0.1);
  h.turned([[0, 0], [0.125, 0.002], [0.14, 0.022], [0.12, 0.05], [0.075, 0.062], [0.06, 0.085], [0, 0.088]], { c: wood }, 24, 3);
  h.ring(0.128, 0.008, { at: [0, 0.03, 0], c: mix(light, '#FFFFFF', 0.25) }, 26, 6);
  return {
    hard: h, thumb: { y: 0.24 },
    dyn: () => {
      const b = new Geo(), c = new Geo(), deep = new THREE.Color(mix(light, '#F0813E', 0.35)), pale = new THREE.Color(lighten(light, 0.45)), out = new THREE.Color();
      b.ball(1, { at: [0, 0.145, 0], s: [0.165, 0.148, 0.16], glow: 0.62, c: { fn: q => out.copy(deep).lerp(pale, Math.max(0, q.y * 0.45 + 0.5)) } }, 26);
      // eyes shut, two cheeks and an open little mouth
      for (const m of [-1, 1]) {
        b.tube([[m * 0.082, 0.158, 0.143], [m * 0.06, 0.144, 0.156], [m * 0.036, 0.156, 0.16]], 0.0062, { c: INK }, 10, 5);
        b.ball(1, { at: [m * 0.095, 0.118, 0.132], rot: [0.1, m * 0.6, 0], s: [0.02, 0.013, 0.006], c: '#FF8E7A', glow: 0.3 }, 8);
      }
      b.ball(1, { at: [0, 0.118, 0.158], s: [0.013, 0.016, 0.007], c: '#B8543C' }, 8);
      // the nightcap, folded to one side, with its pompom
      const stripe = new THREE.Color(lighten(cap, 0.38)), cloth = new THREE.Color(cap);
      c.taper([[0, 0.222, -0.005], [0.012, 0.31, -0.012], [0.07, 0.375, -0.01], [0.145, 0.365, 0.01], [0.178, 0.305, 0.022]], u => 0.122 * Math.pow(1 - u, 0.85) + 0.012, { c: { fn: (_p, _n, u) => out.copy(cloth).lerp(stripe, (u * 5) % 1 < 0.42 ? 1 : 0) } }, 26, 16);
      c.ring(0.122, 0.024, { at: [0, 0.226, -0.002], c: grad2('#FFF8EA', 0.14, 0.1) }, 26, 8);
      c.ball(0.032, { at: [0.182, 0.282, 0.024], c: grad2('#FFF8EA', 0.16, 0.1) }, 10);
      const grp = new THREE.Group(), body = new THREE.Mesh(b.build(), MAT.lit), hat = new THREE.Mesh(c.build(), MAT.soft);
      body.position.y = hat.position.y = 0.02;
      grp.add(body, hat);
      const update = (_dt: number, t: number): void => {
        const k = Math.sin(t * 1.5), q = 1 + k * 0.022;
        body.scale.set(1 + k * 0.014, q, 1 + k * 0.014);
        hat.scale.setScalar(1); hat.position.y = 0.02 + k * 0.006; hat.rotation.z = -0.03 - k * 0.025;
      };
      update(0, 0.4);
      return { obj: grp, update };
    },
  };
}

/** Toy lighthouse, 1 × 1 cells, 0.66 tall, whose light turns inside a little cloud. c0 tower, c1 stripes, c2 cloud. */
function mistyFaro(p: Params): Model {
  const tower = colorP(p, 'c0', '#FFF6E4'), band = colorP(p, 'c1', '#F08FB4'), mist = colorP(p, 'c2', '#E6EEFC');
  const h = new Geo(), s = new Geo();
  // the rock it stands on
  h.ball(1, { at: [0, 0.03, 0], s: [0.16, 0.06, 0.15], c: grad2('#CDBFE0', 0.2, 0.2) }, 14);
  for (const [x, z, r] of [[-0.12, 0.06, 0.05], [0.11, 0.08, 0.042], [0.08, -0.1, 0.05]] as const) h.ball(1, { at: [x, r * 0.45, z], s: [r, r * 0.8, r], c: grad2('#CDBFE0', 0.2, 0.2) }, 9);
  const a = new THREE.Color(tower), b = new THREE.Color(band), out = new THREE.Color();
  h.lathe([[0.1, 0.06], [0.094, 0.12], [0.088, 0.18], [0.0881, 0.1805], [0.082, 0.24], [0.0821, 0.2405], [0.077, 0.3], [0.0771, 0.3005], [0.071, 0.375]], { c: { fn: q => out.copy(Math.floor((q.y - 0.06) / 0.0606) % 2 ? b : a).lerp(new THREE.Color(shade(tower, 0.3)), Math.max(0, -q.x * 1.6)) } }, 26);
  h.box(0.05, 0.075, 0.02, { at: [0, 0.095, 0.097], rot: [-0.09, 0, 0], c: '#9A6B4F' }, 0.016);
  h.ball(0.006, { at: [0.014, 0.095, 0.11], c: GOLD }, 6);
  s.ball(1, { at: [0, 0.27, 0.079], s: [0.017, 0.02, 0.008], c: '#FFE9A0', glow: 0.7 }, 10);
  // the balcony and the lamp room
  h.cyl(0.095, 0.085, 0.022, { at: [0, 0.383, 0], c: grad2(band, 0.18, 0.1) }, 24);
  for (let i = 0; i < 10; i++) { const q = (i / 10) * TAU; h.capsule(0.0045, 0.03, { at: [Math.sin(q) * 0.086, 0.41, Math.cos(q) * 0.086], c: CREAM }, 5); }
  h.ring(0.086, 0.005, { at: [0, 0.43, 0], c: CREAM }, 24, 5);
  s.ball(1, { at: [0, 0.445, 0], s: [0.05, 0.056, 0.05], c: { y: ['#FFD98A', '#FFFBE6'] }, glow: 0.95 }, 16);
  h.turned([[0.074, 0.488], [0.078, 0.498], [0.052, 0.53], [0.02, 0.56], [0, 0.563]], { c: grad2(band, 0.14, 0.14) }, 22, 3);
  h.ball(0.016, { at: [0, 0.572, 0], c: GOLD }, 8);
  return {
    hard: h, soft: s, thumb: { y: 0.33 },
    dyn: () => {
      const grp = new THREE.Group(), ray = new Geo(), puff = new Geo();
      // two short rays that turn inside the ring of mist
      const from = new THREE.Color('#FFF3B8'), to = new THREE.Color(mix('#FFF3B8', mist, 0.6)), k = new THREE.Color();
      for (const m of [-1, 1]) ray.taper([[m * 0.04, 0, 0], [m * 0.1, 0, 0], [m * 0.155, 0, 0]], u => 0.012 + u * 0.026, { c: { fn: (_p, _n, u) => k.copy(from).lerp(to, u) }, glow: 0.9 }, 8, 10);
      const soft = grad2(mist, 0.1, 0.35);
      for (let i = 0; i < 9; i++) { const q = (i / 9) * TAU, r = 0.034 + (i % 3) * 0.008; puff.ball(1, { at: [Math.sin(q) * 0.175, Math.sin(i * 2.2) * 0.014, Math.cos(q) * 0.175], s: [r * 1.25, r, r * 1.1], c: soft, glow: 0.18 }, 10); }
      const light = new THREE.Mesh(ray.build(), MAT.lit), cloud = new THREE.Mesh(puff.build(), MAT.soft);
      light.castShadow = false;
      grp.position.y = 0.445; grp.add(light, cloud);
      const update = (_dt: number, t: number): void => { light.rotation.y = t * 0.9; cloud.rotation.y = -t * 0.16; cloud.position.y = Math.sin(t * 0.9) * 0.012 - 0.02; };
      update(0, 0.7);
      return { obj: grp, update };
    },
  };
}

defineModels({ fu_farol: lantern, fu_camp_lamp: sleepyLamp, fu_camp_faro: mistyFaro });
