/** Prizes of the holidays: the Moon Clock of "Las doce uvas". */
import * as THREE from 'three';
import { Geo } from '../../kit/geo';
import { MAT } from '../../kit/material';
import { TAU, damp } from '../../kit/math';
import { defineModels, type Model, type Params } from '../types';
import { DOLLS, keepsake } from '../reyesBits';
import { INK, colorP, grad2, lighten, mix, shade } from '../props/common';

/**
 * Standing clock, 1 × 1 cells, 1.05 tall: the moon of the grapes on a curvy little tower, with a star for a pendulum.
 * c0 wood, c1 moon, c2 lights and metal. Its hands tell the real time, the light of the hour is on, and like any moon
 * it is awake by night and asleep by day. (Until it is told the time it says midnight: that is its picture.)
 */
function moonClock(p: Params): Model {
  const wood = colorP(p, 'c0', '#8E7FD2'), moon = colorP(p, 'c1', '#FFF1C9'), gold = colorP(p, 'c2', '#F7C85B');
  const h = new Geo(), s = new Geo(), W = grad2(wood, 0.16, 0.14), G = grad2(gold, 0.18, 0.2), CY = 0.77, R = 0.158, HOOP = 0.213;
  // the tower: feet, a round plinth, a waist and a shoulder like a bell
  for (const x of [-1, 1]) for (const z of [-1, 1]) h.ball(1, { at: [x * 0.13, 0.022, z * 0.08], s: [0.032, 0.022, 0.032], c: shade(wood, 0.24) }, 10);
  h.box(0.36, 0.05, 0.25, { at: [0, 0.056, 0], c: W }, 0.022); h.box(0.31, 0.035, 0.215, { at: [0, 0.094, 0], c: G }, 0.014);
  const half = new THREE.CatmullRomCurve3([[0.14, 0], [0.137, 0.035], [0.114, 0.1], [0.103, 0.2], [0.112, 0.3], [0.137, 0.358], [0.132, 0.392], [0.096, 0.414], [0.05, 0.42]].map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(26).map(v => [v.x, v.y] as [number, number]);
  h.extrude([...half, ...half.map(([x, y]) => [-x, y] as [number, number]).reverse()], 0.165, { at: [0, 0.105, 0], c: W }, 0.016);
  // gold on the shoulders and a star at each side
  for (const m of [-1, 1]) { h.star(0.019, 0.008, { at: [m * 0.094, 0.462, 0.098], rot: [0, 0, m * 0.2], c: G, glow: 0.2 }); h.ball(0.008, { at: [m * 0.098, 0.165, 0.096], c: G }, 8); h.ball(0.008, { at: [m * 0.079, 0.31, 0.1], c: G }, 8); }
  // the little window where the star swings
  const arch = (w: number, y0: number, y1: number): [number, number][] => { const o: [number, number][] = [[-w, y0], [w, y0]]; for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI; o.push([Math.cos(a) * w, y1 + Math.sin(a) * w]); } return o; };
  h.extrude(arch(0.071, 0.165, 0.375), 0.012, { at: [0, 0, 0.09], c: G }, 0.005);
  h.extrude(arch(0.057, 0.179, 0.375), 0.012, { at: [0, 0, 0.0945], c: { y: ['#2B2C70', '#4A4DA6'] } }, 0.003);
  for (const [x, y, r] of [[-0.034, 0.39, 0.005], [0.03, 0.365, 0.0036], [-0.034, 0.29, 0.0034], [0.038, 0.262, 0.0046], [-0.036, 0.206, 0.0036], [0.012, 0.413, 0.0034]] as const) s.ball(r, { at: [x, y, 0.104], c: '#FFFFFF', glow: 0.7 }, 5);
  // the moon on top, with its craters and its cheeks
  const pale = new THREE.Color(lighten(moon, 0.55)), low = new THREE.Color(mix(moon, '#F2C27A', 0.45)), out = new THREE.Color();
  h.turned([[0.075, 0.52], [0.06, 0.532], [0.038, 0.556], [0.034, 0.585], [0.05, 0.622]], { c: G }, 20, 3);
  s.ball(1, { at: [0, CY, 0], s: [R, R, 0.092], glow: 0.16, c: { fn: q => out.copy(low).lerp(pale, Math.pow(Math.max(0, q.y * 0.5 + 0.55), 0.8)) } }, 32);
  const face = (x: number, y: number, up = 0): [number, number, number] => [x, CY + y, 0.092 * Math.sqrt(Math.max(0, 1 - (x * x + y * y) / (R * R))) + up];
  for (const [x, y, r] of [[-0.098, 0.066, 0.02], [-0.062, 0.112, 0.012], [0.104, -0.062, 0.017], [0.07, -0.106, 0.011], [-0.112, -0.034, 0.012]] as const) s.ball(1, { at: face(x, y, -0.001), rot: [-y * 3, x * 4, 0], s: [r, r, 0.004], c: mix(moon, '#E0A95A', 0.4) }, 12);
  for (const m of [-1, 1]) s.ball(1, { at: face(m * 0.09, -0.018, -0.001), rot: [0, m * 0.5, 0], s: [0.021, 0.014, 0.005], c: '#FF9FB4', glow: 0.15 }, 10);
  s.tube([-1, -0.6, 0, 0.6, 1].map(k => face(k * 0.021, -0.048 - (1 - k * k) * 0.0125, 0.003)), 0.0044, { c: '#B2486A' }, 16, 6);
  // the hoop with its twelve lights (the quarters are bigger), and the star
  h.hoop(HOOP, 0.0105, { at: [0, CY, 0], c: G }, 44, 7);
  for (const a of [0.5, 2.64, -0.5, -2.64]) h.tube([[Math.sin(a) * (R - 0.01), CY + Math.cos(a) * (R - 0.01), 0], [Math.sin(a) * HOOP, CY + Math.cos(a) * HOOP, 0]], 0.0062, { c: G }, 3, 5);
  const seat = (i: number): [number, number] => [Math.sin((i / 12) * TAU) * HOOP, CY + Math.cos((i / 12) * TAU) * HOOP];
  const VIOLET = '#A87BEA', GREEN = '#A6DD6A';
  for (let i = 0; i < 12; i++) { const [x, y] = seat(i), r = i % 3 ? 0.0165 : 0.0225, c = i % 2 ? GREEN : VIOLET; s.ball(r, { at: [x, y, 0.006], c: { y: [shade(c, 0.12), lighten(c, 0.25)] }, glow: 0.22 }, 11); s.ball(r * 0.28, { at: [x - r * 0.35, y + r * 0.4, 0.006 + r * 0.8], c: '#FFFFFF', glow: 0.7 }, 5); }
  s.star(0.03, 0.014, { at: [0, CY + HOOP + 0.045, 0.004], c: { y: [gold, lighten(gold, 0.45)] }, glow: 0.5 });
  return {
    hard: h, soft: s, thumb: { y: 0.54 },
    dyn: () => {
      const grp = new THREE.Group(), mesh = (g: Geo, m: THREE.Material, y = 0, z = 0): THREE.Mesh => { const o = new THREE.Mesh(g.build(), m); o.position.set(0, y, z); grp.add(o); return o; };
      const eyes = new Geo(), lids = new Geo();
      for (const m of [-1, 1]) {
        eyes.ball(1, { at: [m * 0.054, 0.03, 0.088], rot: [0, m * 0.32, 0], s: [0.0165, 0.022, 0.006], c: INK }, 12);
        eyes.ball(0.0062, { at: [m * 0.054 - 0.005, 0.039, 0.0945], c: '#FFFFFF', glow: 0.8 }, 6); eyes.ball(0.0032, { at: [m * 0.054 + 0.006, 0.0225, 0.0942], c: '#FFFFFF', glow: 0.8 }, 5);
        lids.tube([[m * 0.076, 0.031, 0.083], [m * 0.056, 0.0175, 0.091], [m * 0.034, 0.029, 0.093]], 0.0048, { c: INK }, 10, 5);
      }
      const open = mesh(eyes, MAT.soft, CY), shut = mesh(lids, MAT.soft, CY); shut.visible = false;
      // hands of dark wood on the pale moon, easy to read: the short one ends in a heart, the long one in a star
      const dark = shade(wood, 0.42), pink = '#E2517F', long = new Geo(), short = new Geo(), nose = new Geo();
      long.box(0.0095, 0.108, 0.005, { at: [0, 0.048, 0], c: dark }, 0.002); long.star(0.0215, 0.007, { at: [0, 0.114, 0.001], c: gold, glow: 0.2 });
      short.box(0.0135, 0.062, 0.005, { at: [0, 0.026, 0], c: pink }, 0.002); short.heart(0.026, 0.009, { at: [0, 0.07, 0.001], c: pink, glow: 0.12 });
      nose.ball(0.0125, { c: G }, 10);
      const minute = mesh(long, MAT.soft, CY, 0.112), hour = mesh(short, MAT.soft, CY, 0.104); mesh(nose, MAT.soft, CY, 0.114);
      // the star of the pendulum, and the light of the hour
      const swing = new Geo(), lamp = new Geo();
      swing.box(0.006, 0.12, 0.003, { at: [0, -0.06, 0], c: G }, 0.001); swing.star(0.034, 0.009, { at: [0, -0.142, 0.002], c: { y: [gold, lighten(gold, 0.4)] }, glow: 0.55 });
      lamp.ball(0.026, { c: '#FFF6B8', glow: 1 }, 12); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; lamp.ball(0.0055, { at: [Math.sin(a) * 0.04, Math.cos(a) * 0.04, 0.004], c: gold, glow: 0.9 }, 5); }
      const star = mesh(swing, MAT.soft, 0.392, 0.106), light = mesh(lamp, MAT.lit, CY + HOOP, 0.016);
      let next = 0, a = 0, b = 0, first = true, awake = true, blink = 2;
      const update = (dt: number, t: number): void => {
        star.rotation.z = Math.sin(t * Math.PI) * 0.17;
        if ((next -= dt) <= 0) {
          next = 1;
          const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, H = d.getHours();
          a = -(m / 60) * TAU; b = -(((H % 12) + m / 60) / 12) * TAU; awake = H >= 19 || H < 7;
          const [x, y] = seat((H % 12) || 0); light.position.set(x, y, 0.016);
        }
        // (the first time it runs to the hour from midnight)
        if (first) { minute.rotation.z = a; hour.rotation.z = b; first = false; } else { minute.rotation.z = Math.abs(a - minute.rotation.z) > 3 ? a : damp(minute.rotation.z, a, 8, dt); hour.rotation.z = Math.abs(b - hour.rotation.z) > 3 ? b : damp(hour.rotation.z, b, 8, dt); }
        if ((blink -= dt) < -0.13) blink = 2.6 + ((t * 5.7) % 2);
        open.visible = awake && blink > 0; shut.visible = !open.visible;
        light.rotation.z = t * 0.6; light.scale.setScalar(1 + Math.sin(t * 2.4) * 0.08);
      };
      return { obj: grp, update };
    },
  };
}

/** The porcelain doll of the Rosca de Reyes, in a tiny rosca of its own; which one it is goes by its blanket. */
function roscaDoll(p: Params): Model {
  const n = Math.max(0, DOLLS.findIndex(d => d.wrap === colorP(p, 'c0', DOLLS[0].wrap))) as 0 | 1 | 2;
  return { ...keepsake(n), radius: 0.18, thumb: { y: 0.17 } };
}

defineModels({ fu_moon_clock: moonClock, fu_rosca_doll: roscaDoll });
