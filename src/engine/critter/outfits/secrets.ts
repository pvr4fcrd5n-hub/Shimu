/** Prizes of the secrets: the disguise (round glasses, a big nose and a moustache) and the rubber duck that sits on your head. */
import { Geo, type V3 } from '../../kit/geo';
import { lighten, shade } from '../../kit/palette';
import { duckGeo, duckWing, mirrored, WING_AT } from '../../models/props/ducks';
import { def, faceAt, pick } from './fit';

def('face', 'glasses_secret', (colors, sp) => {
  const frame = pick(colors, 0, '#4A3B5C'), nose = pick(colors, 1, '#FFC2A8'), hair = pick(colors, 2, '#9A6B4F');
  const g = new Geo(), h = new Geo(), n = sp.face.noseY;
  for (const s of [-1, 1]) {
    // thick round frames, and brows that go up with them
    g.hoop(0.083, 0.0145, { at: [s * 0.112, 0.0, 0.272], rot: [0, s * 0.24, 0], c: { y: [frame, lighten(frame, 0.16)] } }, 26, 8);
    g.tube([[s * 0.19, 0.01, 0.255], [s * 0.255, 0.02, 0.17], [s * 0.285, 0.015, 0.05]], 0.011, { c: frame }, 8, 6);
    g.taper([[s * 0.045, 0.104, 0.277], [s * 0.115, 0.13, 0.268], [s * 0.19, 0.102, 0.238]] as V3[], t => 0.0085 + Math.sin(t * Math.PI) * 0.011, { c: { y: [shade(hair, 0.1), lighten(hair, 0.08)] } }, 10, 7);
  }
  g.tube([[-0.036, 0.018, 0.29], [0, 0.03, 0.3], [0.036, 0.018, 0.29]], 0.0115, { c: frame }, 6, 6);
  // the nose: a potato with two wings
  const p = faceAt(sp, 0, n + 0.012, 0.03);
  h.ball(0.058, { at: p, s: [0.95, 1.02, 1], c: { y: [shade(nose, 0.1), lighten(nose, 0.12)] } }, 18);
  h.ball(0.04, { at: [p[0], p[1] + 0.05, p[2] - 0.014], s: [0.72, 1.2, 0.85], c: lighten(nose, 0.08) }, 12);
  for (const s of [-1, 1]) h.ball(0.029, { at: [p[0] + s * 0.044, p[1] - 0.014, p[2] - 0.012], c: { y: [shade(nose, 0.12), lighten(nose, 0.06)] } }, 10);
  h.ball(1, { at: [p[0] - 0.018, p[1] + 0.022, p[2] + 0.05], s: [0.012, 0.009, 0.005], c: '#FFFFFF' }, 8);
  // a proud moustache
  const y = n - 0.034;
  for (const s of [-1, 1]) {
    const pts = ([[0.004, 0.002], [0.04, -0.01], [0.082, -0.012], [0.116, 0.006], [0.128, 0.03]] as const).map(([x, dy]) => faceAt(sp, s * x, y + dy, 0.02));
    h.taper(pts, t => 0.03 * Math.sin(Math.PI * (0.16 + t * 0.74)) + 0.006, { c: { y: [shade(hair, 0.14), lighten(hair, 0.1)] } }, 16, 9, false);
    h.ball(0.013, { at: faceAt(sp, s * 0.122, y + 0.04, 0.016), c: hair }, 8);
  }
  return { face: g, head: h };
});

def('head', 'hat_duck', colors => {
  const body = pick(colors, 0, '#FFD84F'), beak = pick(colors, 1, '#FF9A4D');
  const d = new Geo(), g = new Geo();
  duckGeo(d, { body, beak, seg: 16 });
  for (const k of [-1, 1]) d.merge(mirrored(duckWing(body), k), { at: [k * WING_AT[0], WING_AT[1], WING_AT[2]], rot: [0, 0, k * 0.25] });
  // it sits a little to one side, very sure of itself
  g.merge(d, { at: [0.012, 0.226, -0.03], rot: [-0.05, 0.12, -0.07], s: 0.36 });
  return { head: g };
});
