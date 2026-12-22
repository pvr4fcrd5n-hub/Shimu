/**
 * The Farolito secreto ("El secreto del Faro", chapter 9), a sister of the seven little lanterns: its pearl glass looks
 * almost empty by day. Inside turns a six-petal flower of light, and the drawing on it glows when night comes.
 * Table lantern, 1 × 1 cells, 0.44 tall. c0 metal, c1 glass, c2 drawing.
 */
import * as THREE from 'three';
import { Geo } from '../../kit/geo';
import { MAT, softMaterial } from '../../kit/material';
import { TAU } from '../../kit/math';
import { defineModels, type Model, type Params } from '../types';
import { colorP, grad2, lighten, mix, shade } from '../props/common';

/** The bubble of glass, thin as a soap film: its colours slide from lavender to mint, pink and gold. */
const FILM = softMaterial({ wrap: 0.7, rim: 2.2, transparent: true, opacity: 0.34, depthWrite: false, selfGlow: 0.12 });
const MID = 0.166, PETALS = 6;

function secretLantern(p: Params): Model {
  const metal = colorP(p, 'c0', '#F3E3C8'), glass = colorP(p, 'c1', '#E6DDFF'), ink = colorP(p, 'c2', '#7A5CFF');
  const h = new Geo(), m = grad2(metal, 0.2, 0.15);
  h.turned([[0, 0], [0.12, 0.002], [0.132, 0.02], [0.118, 0.045], [0.09, 0.056], [0, 0.058]], { c: m }, 24, 3);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; h.ball(0.02, { at: [Math.sin(a) * 0.105, 0.012, Math.cos(a) * 0.105], c: shade(metal, 0.12) }, 8); }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + TAU / 8, x = Math.sin(a), z = Math.cos(a);
    h.tube([[x * 0.09, 0.05, z * 0.09], [x * 0.125, 0.11, z * 0.125], [x * 0.125, 0.215, z * 0.125], [x * 0.085, 0.278, z * 0.085]], 0.0075, { c: m }, 12, 6);
  }
  // the hat of its sisters, with drops of mother-of-pearl
  const pearls = ['#D9C8FF', '#C9F5E6', '#FFD9EC', '#FFF0C2'];
  h.turned([[0.128, 0.268], [0.132, 0.282], [0.1, 0.305], [0.05, 0.338], [0.03, 0.35], [0, 0.354]], { c: m }, 24, 3);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; h.ball(0.0165, { at: [Math.sin(a) * 0.123, 0.274, Math.cos(a) * 0.123], c: mix(metal, pearls[i % 4]!, 0.8) }, 7); }
  h.ball(0.022, { at: [0, 0.36, 0], c: mix(metal, glass, 0.75) }, 10);
  h.hoop(0.04, 0.007, { at: [0, 0.405, 0], c: m }, 20, 6);
  return {
    hard: h, thumb: { y: 0.2 },
    dyn: () => {
      const f = new Geo(), draw = new Geo(), film = new Geo();
      const heart = new THREE.Color('#FFFFFF'), tip = new THREE.Color(mix(glass, ink, 0.3)), out = new THREE.Color();
      const line = mix(lighten(ink, 0.55), '#FFC9F4', 0.45), pale = mix(lighten(ink, 0.5), '#C9F5FF', 0.35);
      for (let i = 0; i < PETALS; i++) {
        const one = new Geo(), pen = new Geo();
        one.ball(1, { at: [0, 0.047, 0], s: [0.0255, 0.036, 0.0085], c: { fn: q => out.copy(heart).lerp(tip, THREE.MathUtils.clamp(q.y * 0.6 + 0.35, 0, 1)) }, glow: 0.05 }, 14);
        // its drawing, on both sides: two paths to the heart, a line of dots and an arch at the tip
        for (const s of [-1, 1]) {
          pen.tube([[0, 0.02, s * 0.007], [0, 0.045, s * 0.0102], [0, 0.066, s * 0.0085]], 0.0032, { c: line, glow: 1 }, 6, 5);
          for (const k of [-1, 1]) pen.tube([[k * 0.005, 0.021, s * 0.007], [k * 0.012, 0.04, s * 0.0095], [k * 0.0125, 0.058, s * 0.0085]], 0.0026, { c: pale, glow: 1 }, 6, 5);
          pen.tube([[-0.0125, 0.0665, s * 0.007], [0, 0.0745, s * 0.0062], [0.0125, 0.0665, s * 0.007]], 0.0029, { c: line, glow: 1 }, 6, 5);
        }
        const a = (i / PETALS) * TAU;
        f.merge(one, { rot: [0, 0, a] }); draw.merge(pen, { rot: [0, 0, a] });
      }
      f.ball(0.0165, { s: [1, 1, 0.85], c: '#FFF3B8', glow: 0.8 }, 12);
      const lav = new THREE.Color(mix(glass, '#C3AEFF', 0.45)), tones = ['#C9F5E6', '#FFD3EC', '#FFF0C2'].map(c => new THREE.Color(c));
      film.ball(1, { s: [0.112, 0.108, 0.112], c: { fn: q => {
        out.copy(lav);
        tones.forEach((c, k) => out.lerp(c, 0.6 * Math.max(0, Math.sin(q.y * 3.1 + q.x * 2 + q.z * 1.3 + k * 2.1))));
        return out;
      } } }, 26);
      film.ball(1, { at: [-0.042, 0.052, 0.088], rot: [-0.5, -0.4, 0.5], s: [0.026, 0.014, 0.006], c: '#FFFFFF', glow: 0.8 }, 8);
      const grp = new THREE.Group(), flower = new THREE.Group(), body = new THREE.Mesh(f.build(), MAT.soft), pen = new THREE.Mesh(draw.build(), MAT.soft), ball = new THREE.Mesh(film.build(), FILM);
      flower.add(body, pen); flower.scale.setScalar(1.18); grp.add(flower, ball); grp.position.y = MID;
      body.castShadow = pen.castShadow = ball.castShadow = false; ball.renderOrder = 3;
      const update = (_dt: number, t: number): void => { flower.rotation.set(0.12, t * 0.5, 0); flower.position.y = Math.sin(t * 1.1) * 0.005; ball.rotation.y = -t * 0.13; };
      update(0, 0.35);
      return { obj: grp, update };
    },
  };
}

defineModels({ fu_farol_ultra: secretLantern });
