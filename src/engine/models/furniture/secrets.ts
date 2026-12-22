/** Migaja's present (Secretos): a chair for a very small guest. */
import { Geo } from '../../kit/geo';
import { defineModels, type Model, type Params } from '../types';
import { colorP, lighten, shade } from '../props/common';

/** Spool chair, 1 × 1, 0.3 tall. c0 spool, c1 thread, c2 cushion. */
function mouseChair(p: Params): Model {
  const wood = colorP(p, 'c0', '#D9A774'), thread = colorP(p, 'c1', '#F0697A'), pad = colorP(p, 'c2', '#FFE27A');
  const h = new Geo(), s = new Geo(), w = { y: [shade(wood, 0.16), lighten(wood, 0.12)] as never };
  // the spool: two wheels and the thread wound between them
  h.turned([[0.115, 0], [0.122, 0.012], [0.115, 0.026], [0.07, 0.034]], { c: w }, 24, 2);
  h.turned([[0.07, 0.112], [0.112, 0.12], [0.12, 0.134], [0.112, 0.148], [0, 0.15]], { c: w }, 24, 2);
  for (let i = 0; i < 7; i++) s.ring(0.078 + Math.sin((i / 6) * Math.PI) * 0.012, 0.0085, { at: [0, 0.04 + i * 0.0115, 0], c: i % 2 ? thread : lighten(thread, 0.14) }, 22, 6);
  s.tube([[0.08, 0.05, 0.03], [0.13, 0.03, 0.06], [0.15, 0.007, 0.1], [0.1, 0.006, 0.15], [0.15, 0.006, 0.18]], 0.005, { c: thread }, 18, 5);
  // a cushion with a button sewn in the middle
  s.ball(0.1, { at: [0, 0.166, 0.005], s: [1, 0.34, 1], c: { y: [shade(pad, 0.14), lighten(pad, 0.16)] } }, 18);
  s.ring(0.099, 0.006, { at: [0, 0.166, 0.005], c: lighten(pad, 0.45) }, 24, 5);
  h.cyl(0.022, 0.022, 0.008, { at: [0, 0.2, 0.005], c: '#FFFFFF' }, 14);
  for (const [x, z] of [[-0.007, 0], [0.007, 0]] as const) h.cyl(0.0035, 0.0035, 0.004, { at: [x, 0.205, 0.005 + z], c: thread }, 6);
  // the back: three pins with bead heads, held by a ribbon
  for (let i = 0; i < 3; i++) {
    const a = (i - 1) * 0.62, x = Math.sin(a) * 0.1, z = -Math.cos(a) * 0.1, y = 0.3 - Math.abs(i - 1) * 0.028;
    h.capsule(0.0065, y - 0.14, { at: [x, (y + 0.14) / 2, z], c: '#D8D4EA' }, 7);
    s.ball(0.02, { at: [x, y + 0.012, z], c: { y: [shade([thread, pad, thread][i]!, 0.08), lighten([thread, pad, thread][i]!, 0.18)] } }, 12);
  }
  const arc = Array.from({ length: 7 }, (_, i) => { const a = (i / 6 - 0.5) * 1.6; return [Math.sin(a) * 0.104, 0.236 + Math.cos(a * 1.4) * 0.008, -Math.cos(a) * 0.104] as [number, number, number]; });
  s.tube(arc, 0.014, { s: [1, 1, 1], c: { y: [shade(thread, 0.06), lighten(thread, 0.12)] } }, 18, 6);
  return { hard: h, soft: s, thumb: { y: 0.15 } };
}

defineModels({ fu_mouse_chair: mouseChair });
