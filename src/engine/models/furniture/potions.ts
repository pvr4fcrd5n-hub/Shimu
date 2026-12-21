/** Mora's prizes for the casita: a little cauldron that bubbles and a shelf of glowing bottles (page prizes of her recipe book). */
import * as THREE from 'three';
import { Geo, type V3 } from '../../kit/geo';
import { MAT } from '../../kit/material';
import { POT, bottle, cauldronPot, foam, spoon, type BottleKind } from '../potionKit';
import { defineModels, type Model, type Params } from '../types';
import { GOLD, bead, colorP, grad, grad2, lbox, lighten, mix, pbox, shade } from '../props/common';

/** Little cauldron, 1 × 1 cells, about 0.62 tall with its spoon at 0.8. */
function cauldron(p: Params): Model {
  const iron = colorP(p, 'c0', '#5B4A86'), brew = colorP(p, 'c1', '#8CE0B0'), pop = colorP(p, 'c2', '#F6FF9E');
  const g = new Geo(), K = 0.35;
  // a round mat, so it does not stand on the floor
  g.cyl(0.235, 0.24, 0.018, { at: [0, 0.009, 0], c: mix(iron, '#FFFFFF', 0.55) }, 24);
  g.ring(0.215, 0.012, { at: [0, 0.018, 0], c: lighten(brew, 0.2) }, 26, 5);
  g.merge(cauldronPot(iron), { at: [0, 0.015, 0], s: K });
  const top = POT.y * K + 0.045, lo = new THREE.Color(brew), hi = new THREE.Color(lighten(brew, 0.45)), out = new THREE.Color();
  g.add(new THREE.RingGeometry(0.001, POT.r * K, 32, 8).rotateX(-Math.PI / 2), { at: [0, top, 0], c: { fn: q => out.copy(lo).lerp(hi, 0.5 + 0.5 * Math.sin(Math.atan2(q.x, q.z) * 2 + Math.hypot(q.x, q.z) * 44)) }, glow: 0.9 });
  g.merge(foam(POT.r, brew, 14), { at: [0, top, 0], s: K });
  return {
    hard: g, thumb: { y: 0.27 },
    dyn: () => {
      const grp = new THREE.Group();
      const sp = new THREE.Mesh(spoon(1.2).build(), MAT.solid);
      sp.scale.setScalar(K); sp.castShadow = true;
      grp.add(sp);
      const b = new Geo(); b.ball(1, { c: { y: [pop, '#FFFFFF'] }, glow: 0.7 }, 10);
      const bg = b.build();
      const dots = [0, 1, 2, 3].map(i => { const m = new THREE.Mesh(bg, MAT.lit); m.castShadow = false; grp.add(m); return m; });
      const update = (_dt: number, t: number): void => {
        const a = t * 0.8 + 0.6;
        sp.position.set(Math.sin(a) * 0.075, top - 0.06, Math.cos(a) * 0.075);
        sp.rotation.set(Math.cos(a) * 0.32, 0, -Math.sin(a) * 0.32);
        dots.forEach((m, i) => {
          const u = (t * 0.3 + i / 4 + 0.12) % 1, q = i * 2.4 + 1;
          m.position.set(Math.sin(q) * 0.09, top + Math.max(0, u - 0.5) * 0.42, Math.cos(q) * 0.09);
          m.scale.setScalar(Math.max(0.0005, 0.02 * Math.min(1, u * 2) * (u > 0.95 ? 0.01 : 1)));
        });
      };
      update(0, 0);
      return { obj: grp, update };
    },
  };
}

/** Shelf of potions, 2 × 1 cells, 1.3 tall: three boards with scalloped edges and nine bottles. */
function shelf(p: Params): Model {
  const wood = colorP(p, 'c0', '#A9714B'), a = colorP(p, 'c1', '#8E7BEA'), b = colorP(p, 'c2', '#8CE0B0');
  const g = new Geo(), s = new Geo();
  for (const x of [-0.45, 0.45]) {
    lbox(g, 0.06, 1.16, 0.32, { at: [x, 0.6, 0], c: grad2(wood, 0.2, 0.08) }, 0.022);
    bead(g, { at: [x, 1.2, 0.1], s: 0.042, c: GOLD }, 9, 6);
  }
  pbox(g, 0.86, 1.1, 0.02, { at: [0, 0.6, -0.14], c: { y: [shade(wood, 0.26), shade(wood, 0.12)] } });
  // a crescent moon carved on top
  const moon: [number, number][] = [];
  for (let i = 0; i <= 12; i++) { const q = -2.1 + (i / 12) * 4.2; moon.push([-Math.cos(q) * 0.11, Math.sin(q) * 0.11]); }
  for (let i = 12; i >= 0; i--) { const q = -1.9 + (i / 12) * 3.8; moon.push([-Math.cos(q) * 0.09 + 0.047, Math.sin(q) * 0.088]); }
  g.taper([[-0.42, 1.16, -0.05], [-0.2, 1.24, -0.05], [0, 1.2, -0.05], [0.2, 1.24, -0.05], [0.42, 1.16, -0.05]], () => 0.035, { c: grad(wood, 0.1) }, 18, 8);
  g.extrude(moon, 0.04, { at: [0, 1.3, -0.03], rot: [0, 0, 0.3], c: { y: ['#FFC94F', '#FFF0B0'] }, glow: 0.7 }, 0.01, 3);
  const boards = [0.12, 0.47, 0.82];
  boards.forEach((y, row) => {
    lbox(g, 0.88, 0.045, 0.32, { at: [0, y, 0.0], c: grad2(lighten(wood, 0.14), 0.12, 0.06) }, 0.016);
    for (let i = 0; i < 9; i++) g.cyl(0.048, 0.048, 0.014, { at: [-0.384 + i * 0.096, y - 0.018, 0.158], rot: [Math.PI / 2, 0, 0], c: i % 2 ? lighten(wood, 0.3) : lighten(wood, 0.16) }, 10);
    const line: [BottleKind, string][] = row === 0 ? [[1, a], [0, b], [2, '#F27FB2']] : row === 1 ? [[3, b], [1, '#FFB45A'], [0, a]] : [[0, '#5FC6E8'], [2, a], [3, '#FFD25E']];
    line.forEach(([kind, c], i) => g.merge(bottle(kind, [c, lighten(c, 0.55), '#FFFFFF'], { glow: 0.8 }), { at: [-0.275 + i * 0.275, y + 0.022, 0.02], rot: [0, (i - 1) * -0.16 + 0.05 * row, 0], s: 0.68 }));
  });
  // a trailing plant on one side
  const vine: V3[] = [[0.47, 1.18, 0.12], [0.53, 1.04, 0.15], [0.5, 0.86, 0.17], [0.54, 0.7, 0.16]];
  s.tube(vine, 0.011, { c: '#5FA777' }, 14, 5);
  vine.forEach((q, i) => { for (const k of [-1, 1]) s.ball(1, { at: [q[0] + k * 0.035, q[1] - 0.02 * i, q[2] + 0.012], rot: [0, 0, k * -0.9], s: [0.02, 0.042, 0.01], c: (i + k) % 2 ? '#8FD48A' : '#74C98A' }, 7); });
  return { hard: g, soft: s, thumb: { y: 0.66 } };
}

defineModels({ fu_cauldron: cauldron, fu_potions: shelf });
