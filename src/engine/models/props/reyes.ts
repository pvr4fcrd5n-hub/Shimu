/**
 * La Rosca de Reyes (Jan 5 – Jan 10): the long table on the plaza, and the pictures of what goes on its bread. Its game is
 * world/reyes.ts. Until somebody has shared one the dough waits on its platter among the bowls; then the bread stays the way
 * that player adorned it (`tops`: sixteen characters, 0 = nothing, n = the n-th of ROSCA_TOPS), cut and with some of it gone (`cut`).
 */
import { ROSCA_TOPS } from '../../../data/rosca';
import { Geo } from '../../kit/geo';
import { PLACES, PLATE_COLORS, RING, SEATS, TABLE, across, bowlsGeo, breadGeo, crest, onRing, placeAt, plateGeo, platterGeo, tableGeo, toppingOn } from '../rosca';
import { toppingGeo } from '../reyesBits';
import { defineModels, type Model, type Params } from '../types';
import { bead } from './common';

function reyesTable(p: Params): Model {
  const hard = tableGeo(), soft = new Geo(), tops = typeof p.tops === 'string' && /[1-8]/.test(p.tops) ? p.tops : '', cut = p.cut === true, k = tops ? 1 : 0;
  hard.merge(platterGeo()).merge(bowlsGeo());
  const pieces = cut ? [0, 1, 2, 4, 6, 7].map(i => [i / 8, (i + 1) / 8] as const) : [[0, 1] as const], cuts = cut ? Array.from({ length: 8 }, (_, i) => i / 8) : [];
  for (const [from, to] of pieces) {
    const m = (from + to) / 2, out = cut ? 0.055 : 0, at = onRing(m, out, 0), g = new Geo().merge(breadGeo(from + (cut ? 0.002 : 0), to - (cut ? 0.002 : 0), k));
    for (let n = 0; n < PLACES; n++) { const what = ROSCA_TOPS[Number(tops[n] ?? 0) - 1], f = placeAt(n, cuts); if (what && f > from && f < to) g.merge(toppingOn(what.id), { at: onRing(f, RING.R, crest(f, k) - 0.004), rot: [0, across(f), 0], s: 1.12 }); }
    soft.merge(g, { at: [at[0], RING.y, at[2]] });
  }
  if (tops) SEATS.slice(0, 6).forEach((s, i) => hard.merge(plateGeo(PLATE_COLORS[i]!, i % 2 ? 1 : -1), { at: [s.plate[0], s.plate[1] + 0.003, s.plate[2]] }));
  if (cut) for (let i = 0; i < 14; i++) { const f = 0.375 + 0.125 * ((i * 0.37) % 1) + (i % 2 ? 0.25 : 0); bead(soft, { at: [onRing(f, 0.52 + ((i * 0.61) % 1) * 0.2, 0)[0], RING.y + 0.004, onRing(f, 0.52 + ((i * 0.61) % 1) * 0.2, 0)[2]], s: 0.006 + (i % 3) * 0.003, c: i % 2 ? '#E0A257' : '#F9DFA6' }, 5, 4); }
  return { hard, soft, radius: 1.2, colliders: [[-0.72, 0, 1.18], [0.72, 0, 1.18]], thumb: { y: 0.6, zoom: 0.9, yaw: 0 } };
}

defineModels({
  reyes_table: reyesTable,
  // one of each, for the buttons that put them on the bread
  ...Object.fromEntries(ROSCA_TOPS.map(t => [t.model, (): Model => ({ hard: new Geo().merge(toppingGeo(t.id), { rot: [0.62, -0.5, 0] }), radius: 0.1, thumb: { y: 0.03 } })])),
});
