/**
 * Carrera de Planetitas: what stands on the island. A little planet on a brass arm turns under two tiny carts,
 * the very thing the game is about, between two chequered flags. Front faces +z.
 */
import * as THREE from 'three';
import { Geo } from '../../kit/geo';
import { MAT } from '../../kit/material';
import { TAU, angleDelta } from '../../kit/math';
import { defineModels, type Dyn, type Model } from '../types';
import { CREAM, GOLD, INK, LAMP, WOOD, WOOD_D, WOOD_L, bead, grad, grad2, lighten, mix, shade } from './common';

/** The planet: its size and how high its middle is. */
const PR = 0.68, PY = 1.46;
const BRASS = '#F2B84B', CORAL = '#F58A72', SKY = '#7FCBEA';

/** A place on the little planet: `a` round it (0 on top, forward is +z), `u` to the side. */
const at = (a: number, u: number, h = 0): [number, number, number] => {
  const r = PR + h; return [Math.sin(u) * r, Math.cos(u) * Math.cos(a) * r, Math.cos(u) * Math.sin(a) * r];
};
const stands = (a: number, u: number): THREE.Quaternion => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...at(a, u)).normalize());

/** Where its lakes are: round it, to the side, and how wide (radians). */
const LAKES = [[0.75, 0.62, 0.27], [2.05, -0.56, 0.25], [3.55, 0.6, 0.28], [5.05, -0.6, 0.26]] as const;

/** The ball with its road, its lakes, trees and houses. */
function ball(): Geo {
  const g = new Geo(), lo = '#7FCB72', hi = '#BDEB8E';
  const road = (a: number): number => 0.1 * Math.sin(a * 2) + 0.05 * Math.sin(a * 3 + 1);
  g.ball(PR, { c: { fn: p => {
    const a = Math.atan2(p.z, p.y), u = Math.asin(Math.max(-1, Math.min(1, p.x / PR))), d = Math.abs(u - road(a));
    if (d < 0.2) return shade('#F6DFA9', 0.02 + 0.05 * (Math.floor((a / TAU + 1) * 30) % 2));
    // three lakes with a sandy shore
    for (const [la, lu, lr] of LAKES) { const k = Math.hypot(angleDelta(la, a) * Math.cos(u), u - lu) / lr; if (k < 0.82) return mix('#A8ECF2', '#5CC3E4', 0.9 - k); if (k < 1) return new THREE.Color('#F8E7B4'); }
    return mix(lo, hi, 0.5 + 0.32 * Math.sin(p.x * 9 + p.y * 4) + 0.2 * Math.sin(p.z * 13 - p.y * 7));
  } } }, 40);
  // kerb stones on both sides of the road
  const n = 34;
  for (let i = 0; i < n; i++) for (const s of [-1, 1] as const) {
    const a = (i / n) * TAU, u = road(a) + s * 0.215;
    bead(g, { at: at(a, u, 0.004), q: stands(a, u), s: [0.018, 0.014, 0.05], c: i % 2 ? '#FFFFFF' : CORAL }, 6, 4);
  }
  // trees, a house, flowers
  const tree = (a: number, u: number, k: number, c: string): void => {
    const T = new Geo(); T.cyl(0.012, 0.018, 0.07, { at: [0, 0.03, 0], c: WOOD_D }, 6); T.ball(0.055, { at: [0, 0.1, 0], c: grad2(c, 0.14, 0.16) }, 9); T.ball(0.036, { at: [0.03, 0.13, 0.01], c: lighten(c, 0.12) }, 7);
    g.merge(T, { at: at(a, u), q: stands(a, u), s: k });
  };
  for (const [a, u, k, c] of [[0.2, 0.5, 1.45, '#63C077'], [0.5, -0.48, 1.3, '#F7A9C4'], [1.28, 0.5, 1.4, '#7FD07E'], [1.5, -0.62, 1.5, '#63C077'], [2.4, 0.5, 1.3, '#F7A9C4'], [2.75, -0.45, 1.4, '#7FD07E'], [4.05, 0.42, 1.45, '#63C077'], [4.3, -0.5, 1.4, '#F7A9C4'], [4.7, 0.62, 1.4, '#7FD07E'], [5.3, 0.45, 1.3, '#F7A9C4'], [5.8, -0.6, 1.5, '#63C077']] as const) tree(a, u, k, c);
  const H = new Geo(); H.box(0.1, 0.08, 0.09, { at: [0, 0.04, 0], c: CREAM }, 0.02); H.cone(0.09, 0.08, { at: [0, 0.115, 0], c: CORAL }, 4); H.box(0.03, 0.045, 0.01, { at: [0, 0.025, 0.046], c: LAMP, glow: 1 });
  for (const [a, u] of [[1.05, -0.4], [3.05, 0.5], [5.35, -0.4]] as const) g.merge(H, { at: at(a, u, -0.004), q: stands(a, u), s: 1.25 });
  return g;
}

/** A tiny cart with somebody in it. */
function mini(body: string, fur: string, ears: 'round' | 'long'): Geo {
  const g = new Geo();
  g.box(0.11, 0.06, 0.16, { at: [0, 0.055, 0], c: grad2(body, 0.12, 0.14) }, 0.024);
  g.ball(0.045, { at: [0, 0.058, 0.085], s: [1, 0.7, 0.8], c: lighten(body, 0.24) }, 8);
  for (const x of [-0.064, 0.064]) for (const z of [-0.052, 0.056]) g.cyl(0.03, 0.03, 0.022, { at: [x, 0.03, z], rot: [0, 0, Math.PI / 2], c: INK }, 10);
  g.ball(0.052, { at: [0, 0.125, -0.012], c: grad2(fur, 0.08, 0.12) }, 10);
  for (const x of [-1, 1]) g.ball(ears === 'long' ? 0.017 : 0.02, { at: [x * 0.028, ears === 'long' ? 0.19 : 0.168, -0.016], s: ears === 'long' ? [1, 2.3, 0.8] : 1, c: fur }, 7);
  for (const x of [-1, 1]) g.ball(0.0075, { at: [x * 0.019, 0.13, 0.036], c: INK }, 5);
  g.cyl(0.004, 0.004, 0.13, { at: [-0.045, 0.14, -0.07], c: CREAM }, 5);
  g.box(0.045, 0.03, 0.006, { at: [-0.068, 0.19, -0.07], c: body });
  return g;
}

function raceGlobe(): Model {
  const g = new Geo(), s = new Geo();
  // ── a round step with a chequered edge ──
  g.cyl(0.92, 0.98, 0.1, { at: [0, 0.05, 0], c: grad(WOOD_L, 0.18) }, 36);
  const n = 28;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; g.box(0.17, 0.05, 0.03, { at: [Math.sin(a) * 0.94, 0.055, Math.cos(a) * 0.94], rot: [0, a, 0], c: i % 2 ? CREAM : CORAL }, 0.012); }
  g.cyl(0.8, 0.84, 0.05, { at: [0, 0.122, 0], c: { y: [shade(CREAM, 0.12), CREAM] } }, 36);
  // little bulbs round it that shine at night
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * TAU, c = ['#FFE27A', '#FF9CC0', '#8FE6E0'][i % 3]!;
    bead(g, { at: [Math.sin(a) * 0.72, 0.17, Math.cos(a) * 0.72], s: 0.044, c: lighten(c, 0.25), glow: 1.7 }, 10, 8);
    // (and the light each one throws on the step)
    g.cyl(0.105, 0.105, 0.002, { at: [Math.sin(a) * 0.72, 0.149, Math.cos(a) * 0.72], s: [1, 1, 0.72], rot: [0, a, 0], c: mix(CREAM, c, 0.5), glow: 0.5 }, 16);
  }
  // the step's edge has a line of light of its own
  g.ring(0.865, 0.012, { at: [0, 0.128, 0], c: '#FFF3C4', glow: 1.2 }, 48, 5);
  // ── the foot and the brass arm that holds the planet by its poles ──
  g.turned([[0.3, 0.14], [0.31, 0.2], [0.2, 0.27], [0.11, 0.42], [0.1, 0.52], [0.15, 0.58], [0.15, 0.62], [0, 0.64]], { c: { y: [shade(WOOD, 0.12), lighten(WOOD, 0.14)] } }, 22, 3);
  g.ring(0.2, 0.024, { at: [0, 0.27, 0], c: BRASS }, 24, 6);
  const arm: [number, number, number][] = [];
  for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (i / 12) * Math.PI; arm.push([Math.sin(a) * (PR + 0.13), PY - Math.cos(a) * (PR + 0.13), 0]); }
  g.tube(arm, 0.035, { c: { y: [shade(BRASS, 0.1), lighten(BRASS, 0.22)] } }, 26, 8);
  for (const x of [-1, 1]) { g.ball(0.07, { at: [x * (PR + 0.13), PY, 0], c: grad2(BRASS, 0.1, 0.3) }, 12); g.cyl(0.03, 0.03, 0.12, { at: [x * (PR + 0.05), PY, 0], rot: [0, 0, Math.PI / 2], c: BRASS }, 10); }
  // ── two chequered flags ──
  for (const x of [-1, 1] as const) {
    const lean = -x * 0.2, F = new Geo();
    F.cyl(0.02, 0.026, 1.75, { at: [0, 0.875, 0], c: { y: [shade(CREAM, 0.14), CREAM] } }, 8); F.ball(0.045, { at: [0, 1.78, 0], c: GOLD }, 9);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) F.box(0.1, 0.1, 0.02, { at: [x * (0.075 + i * 0.1), 1.68 - j * 0.1 - i * 0.012, 0.012 * Math.sin(i * 1.7)], c: (i + j) % 2 ? '#FFFFFF' : '#6B5A86', sway: 0.02 + i * 0.022 });
    s.merge(F, { at: [x * 0.74, 0.1, -0.42], rot: [0.06, 0, lean] });
  }
  // ── a wooden plate with a wheel and a star, leaning on the step ──
  const P = new Geo();
  P.box(0.5, 0.3, 0.05, { c: grad2(SKY, 0.1, 0.12) }, 0.05); P.box(0.56, 0.36, 0.03, { at: [0, 0, -0.022], c: grad(WOOD, 0.14) }, 0.05);
  P.ring(0.078, 0.024, { at: [-0.11, 0, 0.034], rot: [Math.PI / 2, 0, 0], c: INK }, 18, 6); P.cyl(0.03, 0.03, 0.02, { at: [-0.11, 0, 0.036], rot: [Math.PI / 2, 0, 0], c: GOLD }, 10);
  P.star(0.1, 0.05, { at: [0.12, 0, 0.026], c: grad2(GOLD, 0.06, 0.2) });
  g.merge(P, { at: [0, 0.3, 0.78], rot: [-0.24, 0, 0] });

  return {
    hard: g, soft: s, radius: 0.86, thumb: { y: 1.1 },
    dyn: (): Dyn => {
      const obj = new THREE.Group(), turn = new THREE.Group(), make = (q: Geo): THREE.Mesh => { const m = new THREE.Mesh(q.build(), MAT.soft); m.castShadow = true; return m; };
      turn.add(make(ball())); turn.position.y = PY; obj.add(turn);
      const carts = [make(mini('#F58F86', '#FFD9A8', 'round')), make(mini('#8FB8F2', '#F6E9FF', 'long'))];
      carts.forEach(c => obj.add(c));
      return {
        obj,
        update: (_dt, t) => {
          turn.rotation.x = -t * 0.5;
          // they stay near the top, now one ahead and now the other
          carts.forEach((c, i) => {
            const a = 0.34 + (i ? -1 : 1) * (0.22 + 0.2 * Math.sin(t * 0.37)), u = (i ? 0.075 : -0.075) + 0.02 * Math.sin(t * 1.3 + i * 2);
            c.scale.setScalar(1.4); c.position.set(Math.sin(u) * PR, PY + Math.cos(a) * (PR + 0.004) + Math.abs(Math.sin(t * 9 + i)) * 0.008, Math.sin(a) * (PR + 0.004));
            c.rotation.set(a, 0, -u + 0.03 * Math.sin(t * 11 + i * 2));
          });
        },
      };
    },
  };
}

defineModels({ race_globe: raceGlobe });
